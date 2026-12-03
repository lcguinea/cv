// Scenarios for workers/meta-dm (worker.js + account.js + lib.js). Driven by tests/test_meta_dm.py.
//
// The Durable Object runs on a real SQLite database (node:sqlite) behind the same ctx.storage.sql / transactionSync /
// alarm API Cloudflare provides; one instance per account name, as on the platform. Time is a fake clock, the Graph API
// a fake fetch, and webhook signatures are made exactly as Meta documents (sha256= + HMAC of the raw body with the app
// secret). Prints {scenario: "ok" | failure} on stdout; the code's own logs are captured, never printed.
import assert from 'node:assert';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import worker, { handle, scheduled } from '../../workers/meta-dm/worker.js';
import { AccountAgent, LIMITS } from '../../workers/meta-dm/account.js';
import { normalize, findRule, buildMessage, extractItems } from '../../workers/meta-dm/lib.js';
import { RULES } from '../../workers/meta-dm/rules.js';

// ---------------------------------------------------------------- clock, logs
let clock = Date.parse('2026-12-03T10:00:00Z');
const realNow = Date.now;
Date.now = () => clock;
const advance = (ms) => { clock += ms; };
let logs = [];
const capture = (level) => (...a) => logs.push({ level, line: a.join(' ') });
console.log = capture('info'); console.warn = capture('warn'); console.error = capture('error');
const events = (evt) => logs.map((l) => { try { return JSON.parse(l.line); } catch (e) { return null; } }).filter((l) => l && (!evt || l.evt === evt));

// ---------------------------------------------------------------- Durable Object runtime on node:sqlite
function makeStorage() {
  const db = new DatabaseSync(':memory:');
  const storage = {
    db,
    alarmAt: null,
    sql: {
      exec(query, ...args) {
        const st = db.prepare(query);
        if (/^\s*(SELECT|WITH)/i.test(query)) {
          const rows = st.all(...args);
          return { toArray: () => rows, one: () => rows[0], rowsWritten: 0, [Symbol.iterator]: () => rows[Symbol.iterator]() };
        }
        const r = st.run(...args);
        return { toArray: () => [], one: () => undefined, rowsWritten: Number(r.changes) };
      },
    },
    transactionSync(fn) {
      db.exec('BEGIN');
      try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
    },
    async getAlarm() { return storage.alarmAt; },
    async setAlarm(t) { storage.alarmAt = t; },
    async deleteAlarm() { storage.alarmAt = null; },
  };
  return storage;
}

function makeRuntime() {
  const instances = new Map();
  let envRef = null;
  const rt = {
    calls: 0, failNext: 0,
    ns: {
      idFromName: (name) => name,
      get(id) {
        return {
          fetch: async (url, init) => {
            rt.calls++;
            if (rt.failNext > 0) { rt.failNext--; throw new Error('durable object unavailable'); }
            if (!instances.has(id)) {
              const storage = makeStorage();
              instances.set(id, { storage, agent: new AccountAgent({ storage, id: { name: id } }, envRef) });
            }
            return instances.get(id).agent.fetch(new Request(url, init));
          },
        };
      },
    },
    bind(env) { envRef = env; },
    inst: (name) => instances.get(name),
    rows(name, q, ...a) { return instances.get(name).storage.sql.exec(q, ...a).toArray(); },
    // Runs due alarms as Cloudflare would (the alarm is cleared before alarm() runs); jumps the clock to the next one.
    async drain({ maxRounds = 200, until = Infinity } = {}) {
      for (let i = 0; i < maxRounds; i++) {
        const due = [...instances.values()].filter((x) => x.storage.alarmAt !== null).sort((a, b) => a.storage.alarmAt - b.storage.alarmAt);
        if (!due.length) return;
        const x = due[0];
        if (x.storage.alarmAt > until) return;
        if (x.storage.alarmAt > clock) clock = x.storage.alarmAt;
        x.storage.alarmAt = null;
        await x.agent.alarm();
      }
    },
  };
  return rt;
}

// ---------------------------------------------------------------- fake Graph API
let graphCalls = [];
let graphPlan = null; // (url, init, n) => Response | throws
function graph(plan) {
  graphCalls = [];
  graphPlan = plan || null;
  globalThis.fetch = async (url, init = {}) => {
    const n = graphCalls.length;
    const call = { url: String(url), method: init.method || 'GET', headers: init.headers || {}, body: init.body ? JSON.parse(init.body) : null };
    graphCalls.push(call);
    if (graphPlan) {
      const r = await graphPlan(call, n);
      if (r) return r;
    }
    if (call.url.includes('/refresh_access_token')) return jsonRes(200, { access_token: 'IGAArefreshed-token-' + n + '-abcdefghijkl', token_type: 'bearer', expires_in: 5184000 });
    if (call.url.startsWith('https://api.telegram.org/')) return jsonRes(200, { ok: true });
    if (call.url.endsWith('/replies') || call.url.endsWith('/comments')) return jsonRes(200, { id: '18000000000000777' });
    return jsonRes(200, { recipient_id: '1234567890123456', message_id: 'mid.reply' });
  };
}
const jsonRes = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const timeoutError = () => { const e = new Error('timed out'); e.name = 'TimeoutError'; throw e; };
const sends = () => graphCalls.filter((c) => !c.url.includes('/refresh_access_token'));
const dms = () => graphCalls.filter((c) => c.url.endsWith('/messages'));
const tg = () => graphCalls.filter((c) => c.url.startsWith('https://api.telegram.org/'));
const publics = () => graphCalls.filter((c) => c.url.endsWith('/replies') || c.url.endsWith('/comments'));

// ---------------------------------------------------------------- fixtures
const SECRET = 'app-secret-for-the-tests-0123456789';
const ME = '17841400000000001';
const FAN = '1234567890123456';
const RULE = Object.assign({}, RULES[0], { enabled: true });
const URL_COMMENT = 'https://luisguinea.com/la-trampa-del-streaming/?utm_source=instagram&utm_medium=comment_dm&utm_campaign=guia-10-metricas&utm_content=trampa';
const URL_DM = 'https://luisguinea.com/la-trampa-del-streaming/?utm_source=instagram&utm_medium=direct_dm&utm_campaign=guia-10-metricas&utm_content=trampa';
// Mission 015 approved copy, byte for byte.
const APPROVED = (url) => '¡Hola! Gracias por tu interés 😊\n\nPreparé una guía gratuita sobre las 10 métricas que considero fundamentales ' +
  'para construir una carrera musical independiente con mayor conciencia y criterio.\n\nPuedes descargarla aquí:\n\n' + url +
  '\n\nEspero que te resulte útil.\n\nLuis';
const OTHER = '2234567890123456';
const THIRD = '3234567890123456';
const HEALTH = 'health-token-0123456789abcdef-0123456789'; // long enough to be a valid ADMIN_TOKEN too
const ADMIN = 'admin-token-0123456789abcdef-0123456789';
let nonces = 0;
const adminBody = (over = {}) => Object.assign({ account: ME, ts: clock, nonce: 'nonce-' + String(++nonces).padStart(12, '0') }, over);
const adminReq = (action, body, auth = `Bearer ${ADMIN}`) => new Request(`https://x/meta/admin/${action}`, {
  method: 'POST', body: JSON.stringify(body), headers: { authorization: auth, 'content-type': 'application/json' } });

function setup(over = {}) {
  logs = [];
  graph();
  const rt = makeRuntime();
  const env = Object.assign({ META_APP_SECRET: SECRET, META_VERIFY_TOKEN: 'verify-token-123456', IG_ACCESS_TOKEN: 'IGAAbootstrap-token-value-xyz-0001',
    GRAPH_HOST: 'graph.instagram.com', GRAPH_VERSION: 'v27.0', REPLIES: 'live', ALLOWLIST: '', IG_USER_ID: ME, PAGE_ID: '',
    MAX_PER_SENDER_DAY: '3', APPSECRET_PROOF: 'off', RULES: [RULE], ACCOUNTS: rt.ns }, over);
  rt.bind(env);
  return { rt, env };
}
const sign = (raw, secret = SECRET) => 'sha256=' + crypto.createHmac('sha256', secret).update(raw).digest('hex');
function post(body, sig) {
  const raw = typeof body === 'string' ? body : JSON.stringify(body);
  return new Request('https://dm.example.workers.dev/meta/webhook', { method: 'POST', body: raw,
    headers: { 'x-hub-signature-256': sig === undefined ? sign(raw) : sig } });
}
let mids = 0;
const msg = (text, from = FAN, extra = {}) => ({ sender: { id: from }, recipient: { id: ME }, timestamp: 1, message: Object.assign({ mid: 'mid.' + (++mids), text }, extra) });
const dm = (text, from = FAN, extra = {}) => ({ object: 'instagram', entry: [{ id: ME, time: 1, messaging: [msg(text, from, extra)] }] });
let cids = 180000000000; // below 2^53, so every ++ gives a new id
const cmt = (text, from = FAN, id = String(++cids)) => ({ field: 'comments', value: { id, text, from: { id: from, username: 'fan' }, media: { id: '18100000000000009' } } });
const comments = (list) => ({ object: 'instagram', entry: [{ id: ME, time: 1, changes: list }] });
const comment = (text, from = FAN, id) => comments([cmt(text, from, id)]);
const run = (req, env) => handle(req, env);
const jobs = (rt, where = '1=1') => rt.rows(ME, `SELECT * FROM jobs WHERE ${where}`);

// ---------------------------------------------------------------- scenarios
const scenarios = {
  async mission015_examples_trigger_and_unrelated_text_does_not() {
    for (const t of ['TRAMPA', 'trampa', 'Trampa', 'Quiero la guía TRAMPA', '¡TRAMPA!'])
      assert.ok(findRule({ kind: 'dm', channel: 'instagram', account: ME, text: t }, [RULE]), 'should trigger: ' + t);
    for (const t of ['Qué buen reel', 'trampas', 'entrampado', 'la tram pa'])
      assert.ok(!findRule({ kind: 'comment', channel: 'instagram', account: ME, text: t }, [RULE]), 'should not trigger: ' + t);
    assert.strictEqual(RULES[0].enabled, true, 'the shipped rule is active; REPLIES is the gate');
  },

  async own_username_comments_are_ignored_even_with_another_id() {
    const { rt, env } = setup({ IG_USERNAME: '@SoyLuisGuinea' });
    const own = comments([{ field: 'comments', value: { id: '18000000000000901', text: 'TRAMPA', from: { id: '9876543210987654', username: 'soyluisguinea' }, media: { id: '18100000000000009' } } }]);
    assert.strictEqual((await run(post(own), env)).status, 200);
    await rt.drain();
    assert.strictEqual(sends().length, 0, 'our own comment never triggers');
    assert.strictEqual(extractItems(own, { IG_USERNAME: '' }).length, 1, 'without IG_USERNAME only ids are compared');
  },

  async rejected_private_reply_gets_no_public_reply_and_is_counted_failed() {
    const { rt, env } = setup();
    graph(async (call) => call.url.endsWith('/messages') ? jsonRes(400, { error: { code: 10, error_subcode: 2534022, message: 'outside window' } }) : null);
    await run(post(comment('TRAMPA', FAN, '18000000000000902')), env);
    await rt.drain();
    assert.strictEqual(dms().length, 1, 'tried once, permanent error not retried');
    assert.strictEqual(publics().length, 0, 'no public "te he enviado" when Meta refused the private reply');
    const stats = rt.rows(ME, "SELECT trigger, outcome, n FROM stats WHERE outcome = 'failed'");
    assert.deepStrictEqual(stats.map((r) => [r.trigger, r.outcome, r.n]), [['comment', 'failed', 1]]);
  },

  async replayed_delivery_is_suppressed_and_counted() {
    const { rt, env } = setup();
    const raw = JSON.stringify(dm('trampa'));
    await run(post(raw), env); await rt.drain();
    await run(post(raw), env); await rt.drain();
    assert.strictEqual(dms().length, 1);
    assert.strictEqual(rt.rows(ME, "SELECT n FROM stats WHERE outcome = 'duplicate'")[0].n, 1);
  },

  async kill_switch_stops_queued_replies() {
    const { rt, env } = setup();
    await run(post(dm('TRAMPA')), env);
    env.REPLIES = 'off';
    await rt.drain({ maxRounds: 3 });
    assert.strictEqual(sends().length, 0, 'REPLIES=off stops what is already queued');
    await run(post(dm('TRAMPA', OTHER)), env);
    assert.strictEqual(jobs(rt).length, 1, 'and nothing new is queued');
  },
  async handshake_echoes_challenge_only_with_the_token() {
    const { env } = setup();
    const ok = await run(new Request('https://x/meta/webhook?hub.mode=subscribe&hub.verify_token=verify-token-123456&hub.challenge=12345'), env);
    assert.strictEqual(ok.status, 200); assert.strictEqual(await ok.text(), '12345');
    const bad = await run(new Request('https://x/meta/webhook?hub.mode=subscribe&hub.verify_token=nope&hub.challenge=12345'), env);
    assert.strictEqual(bad.status, 403);
  },

  async signature_checked_over_raw_bytes_and_bad_ones_queue_nothing() {
    const { rt, env } = setup();
    const raw = JSON.stringify(dm('trampa'));
    for (const s of ['', 'garbage', sign(raw, 'another-secret-0123456789'), sign(raw + ' ')]) {
      assert.strictEqual((await run(post(raw, s), env)).status, 401);
    }
    assert.strictEqual(rt.calls, 0, 'nothing reaches the Durable Object');
    // Literal UTF-8 and Meta's \u-escaped form both verify, because the HMAC is over the exact bytes.
    const literal = JSON.stringify(dm('¡TRAMPA! ñ 🔥'));
    const escaped = literal.replace(/[\u007f-￿]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
    assert.strictEqual((await run(post(literal), env)).status, 200);
    assert.strictEqual((await run(post(escaped), env)).status, 200);
  },

  async replies_off_and_allowlist_hold_everyone_else() {
    assert.ok(findRule({ kind: 'dm', channel: 'instagram', account: ME, text: 'trampa' }), 'shipped rule matches');
    const { rt, env } = setup({ REPLIES: 'off', RULES: undefined });
    await run(post(dm('trampa')), env);
    await rt.drain();
    assert.strictEqual(rt.calls, 0); assert.strictEqual(graphCalls.length, 0);
    assert.strictEqual(events('webhook')[0].held, 1);
    assert.strictEqual(events('webhook')[0].dm, 1, 'the log says which kind of trigger arrived');
    logs = [];
    await run(post({ object: 'instagram', entry: [{ id: ME, time: 1, standby: [msg('TRAMPA')] }] }), env);
    assert.strictEqual(events('webhook')[0].standby, 1, 'standby (thread owned by another app) is counted, never answered');
    assert.strictEqual(events('webhook')[0].items, 0);
    const al = setup({ REPLIES: 'allowlist', ALLOWLIST: OTHER, RULES: undefined });
    await run(post(dm('trampa')), al.env);
    await run(post(dm('trampa', OTHER)), al.env);
    await al.rt.drain();
    assert.strictEqual(dms().length, 1, 'allowlist: only the listed tester is answered');
    assert.deepStrictEqual(dms()[0].body.recipient, { id: OTHER });
    const byName = setup({ REPLIES: 'allowlist', ALLOWLIST: '@Fan', RULES: undefined });
    await run(post(comment('TRAMPA', FAN, '18000000000000951')), byName.env);
    await run(post(dm('TRAMPA', FAN)), byName.env);
    await byName.rt.drain();
    assert.strictEqual(dms().length, 1, '@username allows that commenter (case-insensitive), not DMs (no username there)');
    assert.deepStrictEqual(dms()[0].body.recipient, { comment_id: '18000000000000951' });
  },

  async dm_keyword_gets_one_reply_with_dm_medium() {
    const { rt, env } = setup();
    assert.strictEqual((await run(post(dm('Hola! quiero la #TRAMPA')), env)).status, 200);
    assert.strictEqual(graphCalls.length, 0, 'the webhook only queues; sending happens in the alarm');
    await rt.drain();
    assert.strictEqual(dms().length, 1);
    const c = dms()[0];
    assert.strictEqual(c.url, `https://graph.instagram.com/v27.0/${ME}/messages`, 'documented /<IG_ID>/messages path');
    assert.strictEqual(c.headers.authorization, 'Bearer IGAAbootstrap-token-value-xyz-0001');
    assert.deepStrictEqual(c.body.recipient, { id: FAN });
    assert.strictEqual(c.body.messaging_type, 'RESPONSE');
    assert.strictEqual(c.body.message.text, APPROVED(URL_DM));
    assert.strictEqual(publics().length, 0, 'no public reply for DMs');
  },

  async comment_gets_private_reply_then_public_reply_with_comment_medium() {
    const { rt, env } = setup();
    await run(post(comment('trampa 🔥', FAN, '18000000000000123')), env);
    await rt.drain();
    assert.strictEqual(dms().length, 1); assert.strictEqual(publics().length, 1);
    assert.deepStrictEqual(dms()[0].body.recipient, { comment_id: '18000000000000123' });
    assert.ok(!('messaging_type' in dms()[0].body));
    assert.strictEqual(dms()[0].body.message.text, APPROVED(URL_COMMENT));
    assert.strictEqual(publics()[0].url, 'https://graph.instagram.com/v27.0/18000000000000123/replies');
    assert.deepStrictEqual(publics()[0].body, { message: '¡Gracias! Te he enviado la guía por mensaje privado 😊' });
    assert.ok(graphCalls.indexOf(dms()[0]) < graphCalls.indexOf(publics()[0]), 'public reply only after the private one');
  },

  async concurrent_duplicate_deliveries_are_sent_once() {
    const { rt, env } = setup();
    const raw = JSON.stringify(comment('TRAMPA', FAN, '18000000000000555'));
    const res = await Promise.all(Array.from({ length: 20 }, () => run(post(raw), env)));
    assert.ok(res.every((r) => r.status === 200));
    assert.strictEqual(jobs(rt).length, 1, 'one job for twenty simultaneous deliveries');
    const w = events('webhook');
    assert.strictEqual(w.reduce((a, l) => a + (l.enqueued || 0), 0), 1);
    assert.strictEqual(w.reduce((a, l) => a + (l.duplicate || 0), 0), 19);
    await rt.drain();
    // More deliveries of the same event while and after sending.
    await Promise.all([run(post(raw), env), run(post(raw), env)]);
    await rt.drain();
    assert.strictEqual(dms().length, 1); assert.strictEqual(publics().length, 1);
  },

  async redelivery_after_success_is_a_duplicate() {
    const { rt, env } = setup();
    const raw = JSON.stringify(dm('trampa'));
    await run(post(raw), env); await rt.drain();
    advance(6 * 3600e3);
    await run(post(raw), env); await rt.drain();
    assert.strictEqual(dms().length, 1);
    assert.strictEqual(events('webhook')[1].duplicate, 1);
  },

  async per_user_cooldown_then_allowed_again_after_it_expires() {
    const { rt, env } = setup();
    for (const t of ['trampa', 'TRAMPA porfa', '#trampa']) await run(post(dm(t)), env);
    await rt.drain();
    assert.strictEqual(dms().length, 1, 'one reply per person and rule within 24 h');
    assert.strictEqual(jobs(rt, "outcome = 'cooldown'").length, 2);
    await run(post(dm('trampa', '2234567890123456')), env); await rt.drain();
    assert.strictEqual(dms().length, 2, 'other people are not affected');
    advance(24 * 3600e3 + 1000);
    await run(post(dm('trampa')), env); await rt.drain();
    assert.strictEqual(dms().length, 3, 'allowed again once the cooldown is over');
  },

  async per_sender_daily_cap_across_rules() {
    const rules = ['UNO', 'DOS', 'TRES', 'CUATRO'].map((k) => ({ id: 'r-' + k.toLowerCase(), enabled: true, keywords: [k], reply: { text: k } }));
    const { rt, env } = setup({ RULES: rules, MAX_PER_SENDER_DAY: '3' });
    for (const k of ['uno', 'dos', 'tres', 'cuatro']) await run(post(dm(k)), env);
    await rt.drain();
    assert.strictEqual(dms().length, 3);
    assert.strictEqual(jobs(rt, "outcome = 'sender_cap'").length, 1);
  },

  async comment_spam_from_one_account_gets_one_answer() {
    const { rt, env } = setup();
    await run(post(comments(Array.from({ length: 200 }, () => cmt('TRAMPA')))), env);
    await rt.drain();
    assert.strictEqual(dms().length, 1); assert.strictEqual(publics().length, 1);
    assert.strictEqual(jobs(rt, "outcome = 'cooldown'").length, 199);
  },

  async burst_of_120_commenters_is_queued_in_full_and_drained_in_bounded_runs() {
    const { rt, env } = setup();
    const list = Array.from({ length: 120 }, (_, i) => cmt('trampa', String(3000000000000000 + i)));
    const res = await run(post(comments(list)), env);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(rt.calls, 1, 'one Durable Object call for the whole delivery');
    assert.strictEqual(graphCalls.length, 0);
    assert.strictEqual(jobs(rt, "status = 'pending'").length, 120);
    const inst = rt.inst(ME);
    let maxPerRun = 0;
    for (let i = 0; i < 100 && inst.storage.alarmAt !== null; i++) {
      const before = graphCalls.length;
      if (inst.storage.alarmAt > clock) clock = inst.storage.alarmAt;
      inst.storage.alarmAt = null;
      await inst.agent.alarm();
      maxPerRun = Math.max(maxPerRun, graphCalls.length - before);
    }
    assert.ok(maxPerRun <= LIMITS.BATCH_PER_RUN, `at most ${LIMITS.BATCH_PER_RUN} Graph calls per run (saw ${maxPerRun})`);
    assert.strictEqual(dms().length, 120); assert.strictEqual(publics().length, 120);
    assert.strictEqual(jobs(rt, "status != 'sent'").length, 0, 'nothing lost');
  },

  async private_replies_respect_the_hourly_limit() {
    const keep = LIMITS.PRIVATE_REPLIES_PER_HOUR;
    LIMITS.PRIVATE_REPLIES_PER_HOUR = 5;
    try {
      clock = Date.parse('2026-12-03T10:00:00Z');
      const { rt, env } = setup();
      await run(post(comments(Array.from({ length: 8 }, (_, i) => cmt('trampa', String(4000000000000000 + i))))), env);
      await rt.drain({ until: Date.parse('2026-12-03T10:59:59Z') });
      assert.strictEqual(dms().length, 5, 'five within the hour');
      assert.strictEqual(jobs(rt, "status = 'pending' AND kind = 'reply'").length, 3, 'the rest deferred, not dropped');
      await rt.drain();
      assert.strictEqual(dms().length, 8, 'sent in the next hour');
    } finally { LIMITS.PRIVATE_REPLIES_PER_HOUR = keep; }
  },

  async dm_server_error_is_not_resent_by_default() {
    const { rt, env } = setup();
    graph((c, n) => (n === 0 ? jsonRes(500, { error: { code: 2, message: 'Service temporarily unavailable' } }) : null));
    await run(post(dm('trampa')), env);
    await rt.drain(); advance(3600e3); await rt.drain();
    assert.strictEqual(dms().length, 1, 'Meta may have delivered it: no second DM');
    assert.strictEqual(jobs(rt)[0].status, 'unknown'); assert.strictEqual(jobs(rt)[0].outcome, 'graph_2');
  },

  async dm_server_error_is_retried_only_when_luis_opts_in() {
    const { rt, env } = setup({ DM_AMBIGUOUS_RETRY: 'on' });
    graph((c, n) => (n === 0 ? jsonRes(503, {}) : null));
    await run(post(dm('trampa')), env);
    const t0 = clock;
    await rt.drain({ until: t0 + 29e3 });
    assert.strictEqual(dms().length, 1); assert.strictEqual(jobs(rt)[0].status, 'pending');
    await rt.drain();
    assert.strictEqual(dms().length, 2); assert.strictEqual(jobs(rt)[0].status, 'sent');
    assert.ok(clock - t0 >= LIMITS.BACKOFF_MS[0], 'waited the first backoff');
  },

  async comment_server_error_is_retried_with_backoff_then_sent_once() {
    const { rt, env } = setup();
    graph((c, n) => (n === 0 ? jsonRes(500, {}) : null));
    await run(post(comment('trampa')), env);
    await rt.drain();
    assert.strictEqual(dms().length, 2, 'retried: Meta accepts only one private reply per comment');
    assert.strictEqual(publics().length, 1);
    assert.strictEqual(events('send_retry').length, 1);
  },

  async throttling_429_and_transient_codes_are_retried() {
    const { rt, env } = setup();
    graph((c, n) => (n === 0 ? jsonRes(429, {}) : n === 1 ? jsonRes(400, { error: { code: 613, message: 'Calls exceeded' } }) : null));
    await run(post(dm('trampa')), env);
    await rt.drain();
    assert.strictEqual(dms().length, 3); assert.strictEqual(jobs(rt)[0].status, 'sent');
  },

  async retries_are_bounded_and_a_definite_failure_releases_the_cooldown() {
    const { rt, env } = setup();
    graph(() => jsonRes(429, {}));
    await run(post(dm('trampa')), env);
    await rt.drain();
    assert.strictEqual(dms().length, LIMITS.MAX_ATTEMPTS);
    assert.strictEqual(jobs(rt)[0].status, 'failed'); assert.strictEqual(jobs(rt)[0].outcome, 'http_429');
    graph();
    await run(post(dm('trampa otra vez')), env); await rt.drain();
    assert.strictEqual(dms().length, 1, 'the person can ask again after a failure');
  },

  async permanent_errors_are_not_retried() {
    const { rt, env } = setup();
    graph(() => jsonRes(400, { error: { code: 10, error_subcode: 2018278, message: 'outside of allowed window' } }));
    await run(post(dm('trampa')), env);
    await rt.drain();
    assert.strictEqual(dms().length, 1);
    assert.strictEqual(jobs(rt)[0].outcome, 'graph_10_2018278');
    assert.strictEqual(events('send_failed')[0].code, 'graph_10_2018278');
  },

  async dm_with_unknown_outcome_is_never_resent() {
    const { rt, env } = setup();
    graph((c) => (c.url.endsWith('/messages') ? timeoutError() : null));
    await run(post(dm('trampa')), env);
    await rt.drain(); advance(3 * 3600e3); await rt.drain();
    assert.strictEqual(dms().length, 1);
    assert.strictEqual(jobs(rt)[0].status, 'unknown');
    await run(post(dm('trampa?')), env); await rt.drain();
    assert.strictEqual(dms().length, 1, 'cooldown kept: no second message to someone who may already have it');
  },

  async comment_timeout_is_retried_and_meta_refusal_ends_as_unknown() {
    const { rt, env } = setup();
    graph((c, n) => (n === 0 ? timeoutError() : c.url.endsWith('/messages') ? jsonRes(400, { error: { code: 10900, message: 'Activity already replied to' } }) : null));
    await run(post(comment('trampa')), env);
    await rt.drain();
    assert.strictEqual(dms().length, 2, 'retried once (Meta allows only one private reply per comment)');
    assert.strictEqual(jobs(rt, "kind = 'reply'")[0].status, 'unknown');
    assert.strictEqual(publics().length, 0, 'no public reply when delivery is uncertain');
  },

  async crash_in_the_middle_of_a_send_never_duplicates_a_dm() {
    const { rt, env } = setup();
    await run(post(dm('trampa')), env);
    await run(post(comment('trampa', '5234567890123456')), env);
    // Simulate a run that died after marking both jobs as 'sending'.
    rt.inst(ME).storage.sql.exec("UPDATE jobs SET status = 'sending', attempts = 1");
    rt.inst(ME).storage.alarmAt = clock;
    await rt.drain();
    assert.strictEqual(dms().length, 1, 'only the comment private reply is sent again');
    assert.ok(dms()[0].body.recipient.comment_id);
    assert.strictEqual(jobs(rt, "trigger = 'dm'")[0].status, 'unknown');
  },

  async invalid_token_pauses_without_burning_attempts_and_a_new_secret_resumes() {
    const { rt, env } = setup();
    graph(() => jsonRes(400, { error: { code: 190, message: 'Error validating access token' } }));
    await run(post(dm('trampa')), env);
    await rt.drain({ maxRounds: 1 });
    assert.strictEqual(dms().length, 1);
    const j = jobs(rt)[0];
    assert.strictEqual(j.status, 'pending'); assert.strictEqual(j.attempts, 0);
    assert.strictEqual(rt.rows(ME, 'SELECT status FROM token')[0].status, 'invalid');
    assert.ok(events('token_invalid').length === 1 && events('token_invalid')[0].level === 'error');
    await rt.drain({ maxRounds: 3 });
    assert.strictEqual(dms().length, 1, 'paused: no calls while the token is invalid');
    assert.ok(events('queue_paused').length >= 1);
    graph();
    env.IG_ACCESS_TOKEN = 'IGAAnew-token-put-by-luis-0002';
    await rt.drain({ maxRounds: 2 });
    assert.strictEqual(dms().length, 1);
    assert.strictEqual(dms()[0].headers.authorization, 'Bearer IGAAnew-token-put-by-luis-0002');
    assert.strictEqual(jobs(rt)[0].status, 'sent');
  },

  async token_is_refreshed_by_the_daily_cron_and_then_used() {
    const { rt, env } = setup();
    await run(post(dm('trampa')), env); await rt.drain();       // bootstrap token in use
    await scheduled(env);
    const refreshes = graphCalls.filter((c) => c.url.includes('/refresh_access_token'));
    assert.strictEqual(refreshes.length, 1);
    assert.match(refreshes[0].url, /^https:\/\/graph\.instagram\.com\/refresh_access_token\?grant_type=ig_refresh_token&access_token=/);
    const tok = rt.rows(ME, 'SELECT * FROM token')[0];
    assert.strictEqual(tok.status, 'ok'); assert.strictEqual(tok.expires_at, clock + 5184000e3);
    assert.strictEqual(events('token_refreshed')[0].days_left, 60);
    advance(24 * 3600e3);
    await scheduled(env);
    assert.strictEqual(graphCalls.filter((c) => c.url.includes('/refresh_access_token')).length, 1, 'not again the next day');
    await run(post(dm('trampa', '6234567890123456')), env); await rt.drain();
    assert.match(dms()[1].headers.authorization, /^Bearer IGAArefreshed-token-/);
    advance(7 * 24 * 3600e3);
    await scheduled(env);
    assert.strictEqual(graphCalls.filter((c) => c.url.includes('/refresh_access_token')).length, 2, 'refreshed weekly');
    assert.ok(!logs.some((l) => l.line.includes('IGAA')), 'tokens never appear in logs');
  },

  async token_expiry_is_reported_and_an_expired_token_pauses_the_queue() {
    const { rt, env } = setup();
    await scheduled(env); // first refresh: 60 days
    graph((c) => (c.url.includes('/refresh_access_token') ? jsonRes(500, {}) : null)); // refresh keeps failing
    advance(52 * 24 * 3600e3);
    logs = [];
    await scheduled(env);
    const st = events('token_status').pop();
    assert.strictEqual(st.days_left, 8); assert.strictEqual(st.level, 'warn', 'warning when 10 days or fewer are left');
    assert.strictEqual(events('token_refresh_failed')[0].code, 'http_500');
    advance(9 * 24 * 3600e3);
    logs = [];
    await scheduled(env);
    assert.strictEqual(events('token_status').pop().status, 'expired');
    await run(post(dm('trampa')), env);
    await rt.drain({ maxRounds: 2 });
    assert.strictEqual(dms().length, 0, 'no sends with an expired token');
    assert.strictEqual(events('queue_paused')[0].reason, 'expired');
    assert.strictEqual(jobs(rt)[0].status, 'pending');
  },

  async refresh_rejected_as_invalid_marks_the_token_invalid() {
    const { rt, env } = setup();
    graph((c) => (c.url.includes('/refresh_access_token') ? jsonRes(400, { error: { code: 190 } }) : null));
    await scheduled(env);
    assert.strictEqual(rt.rows(ME, 'SELECT status FROM token')[0].status, 'invalid');
    assert.strictEqual(events('token_status').pop().level, 'error');
  },

  async jobs_past_the_messaging_window_are_dropped_not_sent_late() {
    const { rt, env } = setup();
    graph(() => jsonRes(400, { error: { code: 190 } }));
    await run(post(dm('trampa')), env);
    await rt.drain({ maxRounds: 1 });
    advance(24 * 3600e3);
    graph();
    env.IG_ACCESS_TOKEN = 'IGAAanother-token-0003-abcdefgh';
    await rt.drain();
    assert.strictEqual(dms().length, 0);
    assert.strictEqual(jobs(rt)[0].outcome, 'window_expired');
  },

  async kill_switch_stops_already_queued_jobs() {
    const { rt, env } = setup();
    await run(post(dm('trampa')), env);
    await run(post(comment('trampa', '1534567890123456')), env);
    env.REPLIES = 'off';
    await rt.drain({ maxRounds: 3 });
    assert.strictEqual(graphCalls.length, 0, 'nothing sent once REPLIES is off');
    assert.strictEqual(events('queue_paused')[0].reason, 'replies_off');
    env.REPLIES = 'live';
    env.RULES = [Object.assign({}, RULE, { enabled: false })];
    await rt.drain();
    assert.strictEqual(graphCalls.length, 0, 'nothing sent for a rule that was disabled');
    assert.ok(jobs(rt).every((j) => j.status === 'failed' && j.outcome === 'rule_disabled'));
  },

  async refreshed_token_is_stored_encrypted_and_survives_only_with_the_same_secret() {
    const { rt, env } = setup();
    await scheduled(env);
    const row = rt.rows(ME, 'SELECT value FROM token')[0];
    assert.match(row.value, /^v1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
    const dump = JSON.stringify(rt.inst(ME).storage.db.prepare('SELECT * FROM token').all());
    assert.ok(!dump.includes('IGAA'), 'no token in clear in storage');
    await run(post(dm('trampa')), env); await rt.drain();
    assert.match(dms()[0].headers.authorization, /^Bearer IGAArefreshed-token-/, 'the sealed token opens and is used');
    // A copy that cannot be opened (e.g. after rotating the app secret) falls back to the bootstrap secret and alerts.
    rt.inst(ME).storage.sql.exec("UPDATE token SET value = 'v1.AAAA.BBBB'");
    await run(post(dm('trampa', '2534567890123456')), env); await rt.drain();
    assert.strictEqual(dms()[1].headers.authorization, 'Bearer IGAAbootstrap-token-value-xyz-0001');
    assert.strictEqual(events('token_unreadable').length, 1);
  },

  async administrator_gets_immediate_alerts_once_and_a_daily_digest() {
    const { rt, env } = setup({ TELEGRAM_BOT_TOKEN: '123456:TEST-bot-token', TELEGRAM_CHAT_ID: '987654321' });
    graph((c) => (c.url.endsWith('/messages') ? jsonRes(400, { error: { code: 190 } }) : null));
    await run(post(dm('trampa')), env);
    await rt.drain({ maxRounds: 3 });
    assert.strictEqual(tg().length, 1, 'one immediate alert for the invalid token');
    assert.strictEqual(tg()[0].url, 'https://api.telegram.org/bot123456:TEST-bot-token/sendMessage');
    assert.strictEqual(tg()[0].body.chat_id, '987654321');
    assert.match(tg()[0].body.text, /token de Instagram no es válido/);
    await run(post(dm('trampa', '3534567890123456')), env);
    await rt.drain({ maxRounds: 3 });
    assert.strictEqual(tg().length, 1, 'throttled: not repeated within 12 h');
    // Permanent failure: immediate alert once per error code; then the daily digest.
    graph((c) => (c.url.endsWith('/messages') ? jsonRes(400, { error: { code: 10, error_subcode: 2018278 } }) : null));
    env.IG_ACCESS_TOKEN = 'IGAAfresh-token-0004-abcdefgh';
    await rt.drain();
    await run(post(dm('trampa', '4534567890123456')), env); await rt.drain();
    const failAlerts = tg().filter((c) => /fallidas/.test(c.body.text));
    assert.strictEqual(failAlerts.length, 1, 'one alert for that failure code');
    await scheduled(env);
    const digest = tg().pop();
    assert.match(digest.body.text, /Resumen diario/);
    assert.match(digest.body.text, /graph_10_2018278×3/);
    const all = tg().map((c) => c.body.text).join('\n');
    for (const s of [FAN, '3534567890123456', '4534567890123456', 'IGAA']) assert.ok(!all.includes(s), 'alert leaks ' + s);
  },

  async alerts_without_telegram_stay_in_logs_and_health() {
    const { rt, env } = setup({ HEALTH_TOKEN: 'health-token-0123456789abcdef' });
    graph((c) => (c.url.endsWith('/messages') ? jsonRes(400, { error: { code: 100 } }) : null));
    await run(post(dm('trampa')), env);
    await rt.drain();
    await scheduled(env);
    assert.strictEqual(tg().length, 0, 'no Telegram call without its secrets');
    assert.strictEqual(events('alert')[0].notify, 'not_configured');
    assert.strictEqual(events('daily_alerts')[0].level, 'warn');
    const h = await (await run(new Request('https://x/meta/health', { headers: { authorization: 'Bearer health-token-0123456789abcdef' } }), env)).json();
    assert.deepStrictEqual(h.accounts[0].alerts.map((a) => a.code), ['failed']);
    assert.strictEqual(h.accounts[0].alerts[0].codes, 'graph_100×1');
  },

  async daily_cron_recovers_a_send_interrupted_by_a_restart() {
    const { rt, env } = setup();
    await run(post(dm('trampa')), env);
    rt.inst(ME).storage.sql.exec("UPDATE jobs SET status = 'sending', attempts = 1");
    rt.inst(ME).storage.alarmAt = null; // the restart lost the alarm
    await scheduled(env);
    assert.ok(rt.inst(ME).storage.alarmAt !== null, 'the cron wakes the queue');
    await rt.drain();
    assert.strictEqual(dms().length, 0, 'the interrupted DM is not resent');
    assert.strictEqual(jobs(rt)[0].status, 'unknown');
  },

  async admin_routes_need_their_own_token_a_fresh_nonce_and_a_served_account() {
    const { env } = setup({ HEALTH_TOKEN: HEALTH, ADMIN_TOKEN: ADMIN, TELEGRAM_BOT_TOKEN: '123:abc', TELEGRAM_CHAT_ID: '4242' });
    const body = adminBody({ scope: 'all' });
    assert.strictEqual((await run(adminReq('erase', body, 'Bearer wrong'), env)).status, 401);
    assert.strictEqual((await run(adminReq('erase', body, `Bearer ${HEALTH}`), env)).status, 401, 'the monitoring token cannot erase');
    assert.strictEqual((await run(new Request('https://x/meta/admin/erase', { headers: { authorization: `Bearer ${ADMIN}` } }), env)).status, 405);
    assert.strictEqual((await run(adminReq('erase', adminBody({ scope: 'all', account: '17841400000000999' })), env)).status, 400, 'unknown account');
    assert.strictEqual((await run(adminReq('erase', adminBody({ scope: 'all', ts: clock - 6 * 60e3 })), env)).status, 400, 'stale request');
    assert.strictEqual((await run(adminReq('erase', adminBody({ scope: 'all', nonce: 'short' })), env)).status, 400);
    assert.strictEqual((await run(adminReq('erase', adminBody({ scope: 'all', sender_id: FAN })), env)).status, 400, 'one way only');
    assert.strictEqual((await run(adminReq('erase', adminBody({})), env)).status, 400);
    assert.strictEqual((await run(adminReq('erase', body), env)).status, 200);
    assert.strictEqual((await run(adminReq('erase', body), env)).status, 409, 'the same request cannot be replayed');
    // Test alert: one Telegram message, codes only.
    const r = await run(adminReq('test-alert', adminBody()), env);
    assert.strictEqual(r.status, 200);
    assert.strictEqual(tg().length, 1);
    assert.ok(!JSON.stringify(tg()[0].body).match(/[0-9]{15,}/), 'no ids in the alert');
    delete env.TELEGRAM_BOT_TOKEN;
    assert.strictEqual((await run(adminReq('test-alert', adminBody()), env)).status, 502, 'reports that alerts are not configured');
    env.ADMIN_TOKEN = HEALTH;
    assert.strictEqual((await run(adminReq('erase', adminBody({ scope: 'all' }), `Bearer ${HEALTH}`), env)).status, 404, 'refused when equal to HEALTH_TOKEN');
    delete env.ADMIN_TOKEN;
    assert.strictEqual((await run(adminReq('erase', adminBody({ scope: 'all' })), env)).status, 404, 'disabled without ADMIN_TOKEN');
  },

  async erase_one_person_keeps_others_dedupe_and_rate_limits() {
    const { rt, env } = setup({ ADMIN_TOKEN: ADMIN });
    const first = dm('trampa');
    await run(post(first), env);
    await run(post(comment('trampa', OTHER)), env);
    await rt.drain();
    assert.strictEqual(sends().length, 3, 'DM to FAN, private + public reply to OTHER');
    await run(post(dm('trampa', THIRD)), env); // pending for someone else
    const before = jobs(rt).length;
    const rate = rt.rows(ME, 'SELECT * FROM rate');
    const r = await run(adminReq('erase', adminBody({ sender_id: FAN })), env);
    assert.strictEqual(r.status, 200);
    const out = await r.json();
    assert.deepStrictEqual([out.scope, out.unlinked, out.cooldowns, out.daily_caps], ['person', 1, 1, 1]);
    assert.strictEqual(jobs(rt).length, before, 'message hashes stay, so re-deliveries are still recognised');
    assert.strictEqual(jobs(rt, 'sender IS NULL AND kind = \'reply\'').length, 1, 'only FAN was unlinked');
    assert.strictEqual(rt.rows(ME, 'SELECT COUNT(*) AS n FROM cooldowns')[0].n, 2, 'OTHER and THIRD keep their cooldowns');
    assert.deepStrictEqual(rt.rows(ME, 'SELECT * FROM rate'), rate, 'hourly rate buckets untouched');
    // Meta re-delivers the very same message after the erasure: still a duplicate, no second DM.
    assert.strictEqual((await run(post(first), env)).status, 200);
    await rt.drain();
    assert.strictEqual(dms().filter((c) => c.body.recipient.id === FAN).length, 1, 'no duplicate after erasure');
    assert.strictEqual(dms().filter((c) => c.body.recipient.id === THIRD).length, 1, 'the other person is still answered');
    // Repeating the erasure (new nonce) changes nothing.
    const again = await (await run(adminReq('erase', adminBody({ sender_id: FAN })), env)).json();
    assert.deepStrictEqual([again.cancelled, again.unlinked, again.cooldowns, again.daily_caps], [0, 0, 0, 0]);
    // A new request from FAN is a new request: answered again (the cooldown was erased with the rest).
    await run(post(dm('trampa')), env);
    await rt.drain();
    assert.strictEqual(dms().filter((c) => c.body.recipient.id === FAN).length, 2);
  },

  async erase_by_username_cancels_pending_replies_and_public_replies() {
    const { rt, env } = setup({ ADMIN_TOKEN: ADMIN });
    graph((call) => {
      if (!call.url.includes('/conversations')) return null;
      if (!call.url.includes('after=')) return jsonRes(200, { data: [{ participants: { data: [{ username: 'soyluisguinea', id: ME }, { username: 'someone', id: OTHER }] } }],
        paging: { next: 'https://graph.instagram.com/v27.0/' + ME + '/conversations?platform=instagram&after=p2' } });
      return jsonRes(200, { data: [{ participants: { data: [{ username: 'soyluisguinea', id: ME }, { username: 'Fan.One', id: FAN }] } }] });
    });
    // FAN's comment: private reply sent, public reply still pending when the erasure arrives; plus a queued DM.
    await run(post(comment('trampa', FAN)), env);
    await rt.drain({ until: clock }); // first run: private reply only (the public reply is queued as a new job)
    const pub = jobs(rt, "kind = 'public_reply' AND status = 'pending'");
    assert.strictEqual(pub.length, 1, 'public reply queued');
    const r = await run(adminReq('erase', adminBody({ username: 'fan.one' })), env);
    assert.strictEqual(r.status, 200);
    assert.strictEqual((await r.json()).cancelled, 1);
    assert.strictEqual(graphCalls.filter((c) => c.url.includes('/conversations')).length, 2, 'followed the paging');
    assert.strictEqual(jobs(rt, 'target IS NOT NULL').length, 0, 'no reply target left');
    await rt.drain();
    assert.strictEqual(publics().length, 0, 'the public reply to an erased person is not posted');
    const missing = await run(adminReq('erase', adminBody({ username: 'nobody' })), env);
    assert.strictEqual(missing.status, 404);
    assert.ok(!events().some((l) => JSON.stringify(l).includes(FAN) || JSON.stringify(l).toLowerCase().includes('fan.one')), 'nothing personal logged');
  },

  async erasure_during_an_in_flight_private_reply_skips_the_public_reply() {
    const { rt, env } = setup({ ADMIN_TOKEN: ADMIN });
    let erased = null;
    graph(async (call) => {
      if (call.url.endsWith('/messages') && call.body.recipient.comment_id && !erased) {
        erased = await (await run(adminReq('erase', adminBody({ sender_id: FAN })), env)).json(); // arrives mid-send
      }
      return null;
    });
    await run(post(comment('trampa', FAN)), env);
    await rt.drain();
    assert.ok(erased && erased.ok);
    assert.strictEqual(dms().length, 1, 'the private reply was already on its way');
    assert.strictEqual(publics().length, 0, 'no public reply after the erasure');
    assert.strictEqual(jobs(rt, 'target IS NOT NULL OR sender IS NOT NULL').length, 0);
  },

  async health_and_telegram_never_disclose_ids_tokens_or_secrets() {
    const { rt, env } = setup({ HEALTH_TOKEN: HEALTH, TELEGRAM_BOT_TOKEN: '123456:bot-token-secret-value', TELEGRAM_CHAT_ID: '4242' });
    graph((call) => {
      if (call.url.endsWith('/messages') && call.body.recipient.id === OTHER) {
        return jsonRes(400, { error: { code: 10, error_subcode: 2018278, message: `window closed for ${OTHER}`, fbtrace_id: 'Atrace' } });
      }
      if (call.url.endsWith('/messages') && call.body.recipient.comment_id) return jsonRes(503, { error: { message: 'down' } });
      if (call.url.endsWith('/messages') && call.body.recipient.id === THIRD) {
        return jsonRes(401, { error: { code: 190, message: `token IGAAbootstrap for ${THIRD} invalid` } });
      }
      return null;
    });
    const cid = '180000009999999';
    await run(post(dm('trampa texto-privado-uno', OTHER)), env);            // permanent failure → alert with Graph codes
    await run(post(comment('trampa texto-privado-dos', FAN, cid)), env);     // ambiguous → retried
    await run(post(dm('trampa', THIRD)), env);            // token invalid → alert, queue paused
    await rt.drain({ maxRounds: 50 });
    advance(LIMITS.STUCK_MS + 1);
    await scheduled(env);                                  // daily digest
    const h = await run(new Request('https://x/meta/health', { headers: { authorization: `Bearer ${HEALTH}` } }), env);
    const health = await h.text();
    const telegram = tg().map((c) => JSON.stringify(c.body)).join('\n');
    assert.ok(tg().length >= 2, 'immediate alerts and digest were sent');
    assert.ok(JSON.parse(health).accounts[0].alerts.length >= 1);
    for (const [where, text] of [['health', health], ['telegram', telegram]]) {
      for (const s of [FAN, OTHER, THIRD, ME, cid, 'IGAA', SECRET, 'verify-token-123456', 'bot-token-secret', 'window closed', 'Atrace', 'texto-privado']) {
        assert.ok(!text.includes(s), `${where} discloses ${s.slice(0, 6)}…`);
      }
    }
    assert.deepStrictEqual(Object.keys(JSON.parse(health)).sort(), ['accounts', 'graph', 'replies']);
  },

  async erase_everyone_keeps_message_hashes_and_never_duplicates() {
    const { rt, env } = setup({ ADMIN_TOKEN: ADMIN });
    const a = dm('trampa'); const b = dm('trampa', OTHER);
    await run(post(a), env); await run(post(b), env);
    await rt.drain();
    await run(post(dm('trampa', THIRD)), env); // pending
    const out = await (await run(adminReq('erase', adminBody({ scope: 'all' })), env)).json();
    assert.deepStrictEqual([out.scope, out.cancelled, out.cooldowns], ['all', 1, 3]);
    assert.strictEqual(jobs(rt, 'sender IS NOT NULL OR target IS NOT NULL').length, 0);
    await run(post(a), env); await run(post(b), env);
    await rt.drain();
    assert.strictEqual(dms().length, 2, 'erased pending reply not sent, re-deliveries not answered again');
  },

  async eu_jurisdiction_is_used_and_fails_closed_when_unavailable() {
    const { rt, env } = setup({ DO_JURISDICTION: 'eu', HEALTH_TOKEN: HEALTH });
    // No jurisdiction support: nothing is stored anywhere; Meta gets 500 and retries later.
    assert.strictEqual((await worker.fetch(post(dm('trampa')), env)).status, 500);
    assert.strictEqual(rt.calls, 0);
    assert.ok(events('worker_error').some((l) => l.reason === 'jurisdiction_unavailable') || events('webhook').some((l) => l.status === 'enqueue_failed'));
    const used = [];
    env.ACCOUNTS = Object.assign({}, rt.ns, { jurisdiction: (j) => { used.push(j); return rt.ns; } });
    assert.strictEqual((await worker.fetch(post(dm('trampa')), env)).status, 200);
    await rt.drain();
    assert.strictEqual(dms().length, 1);
    assert.ok(used.length > 0 && used.every((j) => j === 'eu'));
    env.DO_JURISDICTION = 'us';
    assert.strictEqual((await worker.fetch(post(dm('trampa')), env)).status, 500, 'only "eu" or nothing');
  },

  async keyword_matching() {
    const on = [RULE];
    const hit = (t) => Boolean(findRule({ kind: 'comment', channel: 'instagram', account: ME, text: t }, on));
    for (const t of ['TRAMPA', 'trampa', '#TRAMPA', '#trampa', '¡Trampa!', 'Trampa🔥', 'TrAmPá', 'ＴＲＡＭＰＡ', 'la trampa del streaming', 'quiero #trampa ya', 'trampa.'])
      assert.ok(hit(t), 'should match: ' + t);
    for (const t of ['trampas', '#trampas', '#trampadelstreaming', 'trampa123', 'extrampa', 'tram pa', '@trampa', 'trampería', ''])
      assert.ok(!hit(t), 'should not match: ' + t);
    assert.notStrictEqual(normalize('AÑO'), normalize('ANO'), 'Ñ is kept');
    assert.strictEqual(normalize('año'), 'AÑO');
    const exact = [{ id: 'x', enabled: true, keywords: ['TRAMPA'], match: 'exact', reply: { text: 'x' } }];
    assert.ok(findRule({ kind: 'dm', channel: 'instagram', text: '#Trampa!' }, exact));
    assert.ok(!findRule({ kind: 'dm', channel: 'instagram', text: 'trampa porfa' }, exact));
  },

  async message_building_keeps_the_link_and_whole_characters() {
    assert.strictEqual(buildMessage(RULE, 'comment').text, APPROVED(URL_COMMENT));
    assert.strictEqual(buildMessage(RULE, 'dm').text, APPROVED(URL_DM));
    assert.strictEqual(buildMessage(RULE, 'payload').text, APPROVED(URL_DM));
    assert.ok(new TextEncoder().encode(APPROVED(URL_COMMENT)).length <= 1000, 'approved copy fits the Send API limit');
    const legacy = { id: 'l', enabled: true, reply: { text: '🔥'.repeat(400), link: { url: 'https://luisguinea.com/x/', utm: { source: 'instagram', campaign: 'c' } } } };
    const m = buildMessage(legacy, 'dm');
    assert.ok(new TextEncoder().encode(m.text).length <= 1000);
    assert.ok(m.text.endsWith('utm_medium=dm&utm_campaign=c'), 'the link is never cut; default medium dm');
    assert.ok(buildMessage(legacy, 'comment').text.endsWith('utm_medium=comment&utm_campaign=c'));
    const tooLong = { id: 't', enabled: true, reply: { text: 'x'.repeat(990) + '{link}', link: legacy.reply.link } };
    assert.throws(() => buildMessage(tooLong, 'dm'), 'an approved text is never cut: an oversized one is invalid');
    assert.ok(!/[\ud800-\udbff](?![\udc00-\udfff])/.test(m.text), 'no half emoji');
  },

  async privacy_no_ids_text_or_tokens_in_logs_or_storage() {
    const { rt, env } = setup();
    await run(post(dm('trampa mi correo es ana@example.test')), env);
    await run(post(comment('TRAMPA', '7234567890123456', '18000000000000999')), env);
    await rt.drain();
    const everything = logs.map((l) => l.line).join('\n');
    for (const s of [FAN, '7234567890123456', '18000000000000999', 'ana@example.test', 'correo', 'IGAA', 'mid.'])
      assert.ok(!everything.includes(s), 'log leaks ' + s);
    const db = rt.inst(ME).storage.db;
    const dump = ['jobs', 'cooldowns', 'sender_day', 'stats', 'rate'].map((t) => JSON.stringify(db.prepare(`SELECT * FROM ${t}`).all())).join('\n');
    for (const s of [FAN, '7234567890123456', '18000000000000999', 'ana@example.test', 'mid.'])
      assert.ok(!dump.includes(s), 'storage keeps ' + s);
    advance(8 * 24 * 3600e3);
    await scheduled(env);
    assert.strictEqual(jobs(rt).length, 0, 'purged after 7 days');
    assert.ok(rt.rows(ME, 'SELECT * FROM stats').length > 0, 'anonymous counters remain');
  },

  async health_endpoint_requires_its_token_and_reveals_no_secret() {
    const { env } = setup();
    const h = (auth) => run(new Request('https://x/meta/health', { headers: auth ? { authorization: auth } : {} }), env);
    assert.strictEqual((await h()).status, 404, 'disabled without HEALTH_TOKEN');
    env.HEALTH_TOKEN = 'health-token-0123456789abcdef';
    assert.strictEqual((await h('Bearer nope')).status, 401);
    await run(post(dm('trampa')), env);
    const res = await h('Bearer health-token-0123456789abcdef');
    assert.strictEqual(res.status, 200);
    const body = await res.text();
    assert.ok(!body.includes('IGAA') && !body.includes(FAN));
    const j = JSON.parse(body);
    assert.strictEqual(j.accounts[0].queue.pending, 1);
    assert.strictEqual(j.graph, 'graph.instagram.com/v27.0');
  },

  async unconfigured_deployments_fail_closed() {
    for (const over of [{ META_APP_SECRET: '' }, { META_VERIFY_TOKEN: 'short' }, { GRAPH_HOST: 'evil.example.com' }, { GRAPH_VERSION: '27' },
      { REPLIES: 'yes' }, { ACCOUNTS: undefined }]) {
      const { env } = setup(over);
      assert.strictEqual((await run(post(dm('trampa')), env)).status, 500, JSON.stringify(over));
    }
  },

  async events_for_other_accounts_and_our_own_comments_are_ignored() {
    const { rt, env } = setup({ IG_USER_ID: ME });
    const other = { object: 'instagram', entry: [{ id: '17841499999999999', time: 1, changes: [cmt('trampa')] }] };
    await run(post(other), env);
    assert.strictEqual(events('webhook')[0].unknown_account, 1);
    await run(post(comment('TRAMPA', ME)), env); // our own account commenting
    await run(post(dm('trampa', FAN, { is_echo: true })), env);
    await rt.drain();
    assert.strictEqual(graphCalls.length, 0);
    const noId = extractItems(comment('trampa', ME), { IG_USER_ID: '' });
    assert.strictEqual(noId.length, 0, 'entry.id counts as our own id even if IG_USER_ID is empty');
  },

  async failed_hand_off_returns_500_and_the_retry_is_recorded_once() {
    const { rt, env } = setup();
    const raw = JSON.stringify(comment('trampa'));
    rt.failNext = 1;
    assert.strictEqual((await run(post(raw), env)).status, 500, 'Meta will retry');
    assert.strictEqual(events('webhook')[0].status, 'enqueue_failed');
    assert.strictEqual((await run(post(raw), env)).status, 200);
    assert.strictEqual((await run(post(raw), env)).status, 200);
    await rt.drain();
    assert.strictEqual(dms().length, 1);
  },

  async messenger_comments_and_postbacks_use_the_page_edges() {
    const PAGE = '102000000000001';
    const rules = [Object.assign({}, RULE, { channels: ['messenger'] }), { id: 'menu', enabled: true, payload: 'MENU', reply: { text: 'Menú' } }];
    const { rt, env } = setup({ GRAPH_HOST: 'graph.facebook.com', IG_USER_ID: '', PAGE_ID: PAGE, RULES: rules });
    const feed = { object: 'page', entry: [{ id: PAGE, time: 1, changes: [{ field: 'feed', value: { item: 'comment', verb: 'add', comment_id: `${PAGE}_777777`,
      post_id: `${PAGE}_1`, message: 'trampa', from: { id: '8234567890123456' } } }] }] };
    const pb = { object: 'page', entry: [{ id: PAGE, time: 1, messaging: [{ sender: { id: '9234567890123456' }, recipient: { id: PAGE }, timestamp: 5,
      postback: { mid: 'mid.pb1', payload: 'MENU', title: 'Menú' } }] }] };
    await run(post(feed), env); await run(post(pb), env);
    await rt.drain();
    assert.ok(dms().every((c) => c.url === 'https://graph.facebook.com/v27.0/' + PAGE + '/messages'));
    assert.deepStrictEqual(dms().map((c) => c.body.recipient).sort((a, b) => JSON.stringify(a) < JSON.stringify(b) ? -1 : 1),
      [{ comment_id: `${PAGE}_777777` }, { id: '9234567890123456' }]);
    assert.strictEqual(publics()[0].url, `https://graph.facebook.com/v27.0/${PAGE}_777777/comments`);
    assert.strictEqual(rt.rows(PAGE, 'SELECT COUNT(*) AS n FROM jobs')[0].n, 3);
  },

  async malformed_payloads_do_not_throw() {
    const { rt, env } = setup();
    const bodies = [
      { object: 'instagram', entry: [null, 7, { id: ME, messaging: [null, { sender: null }, { sender: { id: FAN }, message: { text: 'trampa' } }], changes: [null, { field: 'comments', value: null }] }] },
      { object: 'instagram', entry: 'nope' }, { object: 'whatsapp_business_account', entry: [] }, [], JSON.stringify('x'),
    ];
    for (const b of bodies) assert.strictEqual((await run(post(b), env)).status, 200);
    assert.strictEqual(rt.calls, 0, 'a message without mid is skipped');
    assert.strictEqual((await run(post('{not json'), env)).status, 400);
  },

  async allowlist_mode_answers_only_listed_test_accounts() {
    const { rt, env } = setup({ REPLIES: 'allowlist', ALLOWLIST: ` 999, ${FAN}` });
    await run(post(dm('trampa')), env);
    await run(post(dm('trampa', '1134567890123456')), env);
    await run(post(comment('trampa', FAN)), env);
    await rt.drain();
    assert.strictEqual(dms().length, 1, 'only the listed account; its comment falls in the same person+rule cooldown');
    assert.deepStrictEqual(dms()[0].body.recipient, { id: FAN });
    assert.strictEqual(jobs(rt, "trigger = 'comment'")[0].outcome, 'cooldown');
  },
};

const out = {};
for (const [name, fn] of Object.entries(scenarios)) {
  try { await fn(); out[name] = 'ok'; } catch (e) { out[name] = String((e && e.stack) || e).slice(0, 2000); }
}
Date.now = realNow;
process.stdout.write(JSON.stringify(out) + '\n');
