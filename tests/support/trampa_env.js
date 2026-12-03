// Runs apps-script-trampa/Code.gs in a Node vm with in-memory fakes of the Google services it uses:
// PropertiesService, CacheService, LockService, Utilities, SpreadsheetApp, MailApp, UrlFetchApp (a fake ZeptoMail email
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
      REGISTRATION: 'open', SENDER_ADDRESS: 'remitente@example.test', ZEPTOMAIL_TOKEN: 'Zoho-enczapikey fake-agent-key-0123456789abcdef',
    }, opts.props),
    book: {}, mails: [], cache: {}, lockHeld: false, mailError: null, mailQuota: 100, sheetError: null, triggers: [],
    fetches: [], zeptoCreditsExpired: false,
    // The agent key ZeptoMail actually issued (independent of what the script is configured with).
    zeptoIssuedKey: 'fake-agent-key-0123456789abcdef',
  };
  // Fake ZeptoMail (Zoho CPaaS) email API: accepts only the configured agent key and a sender on the verified domain,
  // records the mail like a mailbox would, and answers the documented error shapes (invalid key, credits expired).
  const fetchApi = {
    fetch: (url, o) => {
      env.fetches.push({ url, method: o.method, auth: o.headers && o.headers.Authorization ? 'present' : 'absent' });
      const resp = (code, body) => ({ getResponseCode: () => code, getContentText: () => JSON.stringify(body) });
      if (url !== 'https://cpaas.zoho.com/v1.1/email') return resp(404, {});
      if (o.headers.Authorization !== 'Zoho-enczapikey ' + env.zeptoIssuedKey) return resp(401, { error: { code: 'TM_3601', sub_code: 'SERR_157' } });
      if (env.zeptoCreditsExpired) return resp(400, { error: { code: 'TM_5001', sub_code: 'LE_101', message: 'Credits expired' } });
      if (env.mailError) return resp(500, { error: { message: env.mailError } });
      const m = JSON.parse(o.payload);
      if (!m.from || !/@example\.test$/.test(m.from.address) || !m.subject || !m.htmlbody) return resp(400, { error: { code: 'TM_3201' } });
      env.mails.push({ to: m.to[0].email_address.address, from: m.from.address, fromName: m.from.name, replyTo: m.reply_to ? m.reply_to[0].address : '',
        subject: m.subject, htmlBody: m.htmlbody, body: m.textbody, trackOpens: m.track_opens, trackClicks: m.track_clicks, transport: 'zeptomail' });
      return resp(200, { data: [{ code: 'EM_104', additional_info: [], message: 'OK' }], message: 'OK', request_id: 'req-fake' });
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
      newTrigger: (h) => ({ timeBased: () => ({ everyDays: () => ({ atHour: () => ({ create: () => env.triggers.push(h) }) }) }) }),
    },
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(SOURCE_PATH, 'utf8'), ctx, { filename: 'Code.gs' });
  env.ctx = ctx;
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
