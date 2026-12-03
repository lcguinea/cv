// Runs apps-script-trampa/Code.gs in a Node vm with in-memory fakes of the Google services it uses:
// PropertiesService, CacheService, LockService, Utilities, SpreadsheetApp, MailApp, UrlFetchApp (a fake Brevo transactional
// API), ContentService and ScriptApp.
// Shared by tests/support/trampa_scenarios.js and tools/trampa_dev_server.js. No network, no account, no secrets.
// Fakes follow the documented behaviour the code depends on: a leading apostrophe stores a cell as text and is not
// returned by getValues(); MailApp throws when the quota is exhausted; LockService.tryLock fails while held.
'use strict';
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const crypto = require('crypto');

const SOURCE_PATH = path.join(__dirname, '..', '..', 'apps-script-trampa', 'Code.gs');
const clone = (o) => JSON.parse(JSON.stringify(o));
const signed = (buf) => Array.from(buf).map((b) => (b > 127 ? b - 256 : b));
const store = (v) => (typeof v === 'string' && v.startsWith("'") ? v.slice(1) : v);

function makeEnv(opts = {}) {
  const env = {
    now: opts.now || Date.parse('2026-12-03T09:00:00Z'),
    props: Object.assign({
      SHEET_ID: 'sheet-trampa', HMAC_SECRET: 'f'.repeat(16) + crypto.randomBytes(24).toString('hex'),
      FILE_A4_ID: 'FAKE-A4-ID-000000000000000', FILE_MOVIL_ID: 'FAKE-MOVIL-ID-0000000000000',
      FILE_IMPRIMIR_ID: 'FAKE-IMPRIMIR-ID-0000000000', FILE_RELLENABLE_ID: 'FAKE-RELLENABLE-ID-00000000', MAIL_MODE: 'live',
      REGISTRATION: 'open', SENDER_ADDRESS: 'remitente@example.test', BREVO_API_KEY: 'xkeysib-fakekey0123456789abcdef0123456789-FAKE',
    }, opts.props),
    book: {}, mails: [], cache: {}, lockHeld: false, mailError: null, mailQuota: 100, sheetError: null, triggers: [],
    fetches: [], brevoDailyLimitReached: false, logs: [], onMail: null,
    // Brevo's transactional blocklist (GET /v3/smtp/blockedContacts): {email, reason: {code}, blockedAt}.
    brevoBlocked: [], brevoBlockedStatus: 200,
    // The key Brevo actually issued (independent of what the script is configured with).
    brevoIssuedKey: 'xkeysib-fakekey0123456789abcdef0123456789-FAKE',
  };
  // Fake Brevo transactional API: accepts only the issued API key and a sender on the authenticated domain, records the
  // mail like a mailbox would, and answers the documented failure shapes (unauthorised key or IP, daily limit).
  const fetchApi = {
    fetch: (url, o) => {
      env.fetches.push({ url, method: o.method, auth: o.headers && o.headers['api-key'] ? 'present' : 'absent' });
      const resp = (code, body) => ({ getResponseCode: () => code, getContentText: () => JSON.stringify(body) });
      if (url.startsWith('https://api.brevo.com/v3/smtp/blockedContacts')) {
        if (o.headers['api-key'] !== env.brevoIssuedKey) return resp(401, { code: 'unauthorized', message: 'Key not found' });
        if (o.method !== 'get') return resp(405, {});
        if (env.brevoBlockedStatus !== 200) return resp(env.brevoBlockedStatus, { code: 'internal_error' });
        const q = new URL(url).searchParams; const off = Number(q.get('offset') || 0); const lim = Number(q.get('limit') || 50);
        return resp(200, { contacts: env.brevoBlocked.slice(off, off + lim), count: env.brevoBlocked.length });
      }
      if (url !== 'https://api.brevo.com/v3/smtp/email') return resp(404, {});
      if (o.headers['api-key'] !== env.brevoIssuedKey) return resp(401, { code: 'unauthorized', message: 'Key not found' });
      if (env.brevoDailyLimitReached) return resp(402, { code: 'not_enough_credits', message: 'Daily sending limit reached' });
      if (env.mailError) return resp(500, { code: 'internal_error', message: env.mailError });
      const m = JSON.parse(o.payload);
      if (!m.sender || !/@example\.test$/.test(m.sender.email) || !m.subject || !m.htmlContent) return resp(400, { code: 'invalid_parameter' });
      env.mails.push({ to: m.to[0].email, trackingConsent: m.to[0].contactPixelTrackingConsent, replyToName: m.replyTo ? m.replyTo.name : undefined, removePixel: m.to[0].removeTrackingPixel, from: m.sender.email, fromName: m.sender.name, replyTo: m.replyTo ? m.replyTo.email : '',
        subject: m.subject, htmlBody: m.htmlContent, body: m.textContent, tags: m.tags, transport: 'brevo' });
      if (env.onMail) env.onMail(env.mails[env.mails.length - 1]);
      return resp(201, { messageId: '<fake.' + env.mails.length + '@smtp-relay.mailin.fr>' });
    },
  };
  const sheetApi = (name) => ({
    appendRow: (row) => { if (env.sheetError) throw new Error(env.sheetError); env.book[name].push(row.map((v) => (v === undefined ? '' : store(v)))); },
    getLastRow: () => env.book[name].length,
    getDataRange: () => ({ getValues: () => clone(env.book[name].length ? env.book[name] : [[]]) }),
    getRange: (r, c, nr, nc) => ({
      setValues: (vals) => {
        if (env.sheetError) throw new Error(env.sheetError);
        if (vals.length !== nr || vals.some((row) => row.length !== nc)) throw new Error('The number of rows or columns in the data does not match the range');
        for (let i = 0; i < nr; i++) {
          while (env.book[name].length < r + i) env.book[name].push([]);
          const row = env.book[name][r - 1 + i];
          for (let j = 0; j < nc; j++) row[c - 1 + j] = store(vals[i][j]);
        }
      },
    }),
    clearContents: () => { env.book[name] = []; },
  });
  const cacheApi = {
    get: (k) => (k in env.cache ? env.cache[k] : null),
    put: (k, v, ttl) => { if (k.length > 250) throw new Error('key too long'); if (ttl > 21600) throw new Error('Invalid expiration'); env.cache[k] = v; },
  };
  const propsApi = { getProperty: (k) => (k in env.props ? env.props[k] : null), setProperty: (k, v) => { env.props[k] = String(v); return propsApi; } };
  const FakeDate = class extends Date {
    constructor(...a) { if (a.length) super(...a); else super(env.now); }
    static now() { return env.now; }
  };
  const ctx = {
    console: { error: (m) => env.logs.push(String(m)), log: (m) => env.logs.push(String(m)), warn: (m) => env.logs.push(String(m)) },
    Date: FakeDate, JSON, Math, Number, String, Object, Array, Boolean, isFinite, Error, RegExp, encodeURIComponent,
    PropertiesService: { getScriptProperties: () => propsApi },
    CacheService: { getScriptCache: () => cacheApi },
    LockService: { getScriptLock: () => ({
      tryLock: () => { if (env.lockHeld) return false; env.lockHeld = true; return true; },
      releaseLock: () => { env.lockHeld = false; } }) },
    Utilities: {
      formatDate: (d, tz, fmt) => {
        const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit',
          day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(d).map((x) => [x.type, x.value]));
        return fmt === 'yyyy-MM-dd' ? `${p.year}-${p.month}-${p.day}` : `${p.year}-${p.month}-${p.day} ${p.hour}.${p.minute}`;
      },
      getUuid: () => crypto.randomUUID(),
      DigestAlgorithm: { SHA_256: 'SHA_256' },
      Charset: { UTF_8: 'UTF_8' },
      computeDigest: (alg, text) => signed(crypto.createHash('sha256').update(text, 'utf8').digest()),
      computeHmacSha256Signature: (value, key) => signed(crypto.createHmac('sha256', key).update(value, 'utf8').digest()),
    },
    SpreadsheetApp: { openById: (id) => {
      if (id !== env.props.SHEET_ID) throw new Error('Spreadsheet not found');
      return {
        getSheetByName: (n) => (env.book[n] ? sheetApi(n) : null),
        insertSheet: (n) => { if (env.book[n]) throw new Error('A sheet with the name already exists'); env.book[n] = []; return sheetApi(n); },
      };
    } },
    MailApp: {
      sendEmail: (m) => {
        if (env.mailError) throw new Error(env.mailError);
        if (env.mailQuota < 1) throw new Error('Service invoked too many times for one day: email.');
        env.mailQuota--; env.mails.push(clone(m));
      },
      getRemainingDailyQuota: () => env.mailQuota,
    },
    UrlFetchApp: fetchApi,
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (s) => ({ content: s, setMimeType() { return this; } }) },
    ScriptApp: {
      getProjectTriggers: () => env.triggers.map((t) => ({ getHandlerFunction: () => t })),
      newTrigger: (h) => ({ timeBased: () => ({ everyDays: () => ({ atHour: () => ({ create: () => env.triggers.push(h) }) }),
        everyHours: () => ({ create: () => env.triggers.push(h) }) }) }),
    },
  };
  const services = Object.fromEntries(Object.keys(ctx).map((k) => [k, true]));
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(SOURCE_PATH, 'utf8'), ctx, { filename: 'Code.gs' });
  env.ctx = ctx;
  /** Another Apps Script execution: fresh globals, same Script Properties, cache, lock, spreadsheet and mail provider. */
  env.newExecution = () => {
    const other = Object.assign({}, ctx);
    for (const k of Object.keys(other)) if (!(k in services)) delete other[k];
    vm.createContext(other);
    vm.runInContext(fs.readFileSync(SOURCE_PATH, 'utf8'), other, { filename: 'Code.gs' });
    return { ctx: other, post: (body) => JSON.parse(other.doPost({ postData: { contents: JSON.stringify(body) } }).content) };
  };
  env.post = (body) => JSON.parse(ctx.doPost({ postData: { contents: typeof body === 'string' ? body : JSON.stringify(body) } }).content);
  /** Rows of a sheet as objects keyed by the header row. */
  env.table = (name) => {
    const rows = env.book[name] || [];
    if (!rows.length) return [];
    return rows.slice(1).map((r) => Object.fromEntries(rows[0].map((h, i) => [h, r[i] === undefined ? '' : r[i]])));
  };
  env.events = () => env.table('Eventos').map((r) => r.event);
  env.advance = (ms) => { env.now += ms; };
  /** Link inside the last mail sent to `to` whose fragment starts with `key=`. */
  env.linkFrom = (to, key) => {
    const m = env.mails.filter((x) => x.to === to).pop();
    if (!m) return null;
    const re = new RegExp('#' + key + '=([0-9a-f]{32}\\.[0-9a-f]{64})');
    const hit = re.exec(m.body);
    return hit ? hit[1] : null;
  };
  return env;
}

module.exports = { makeEnv };
