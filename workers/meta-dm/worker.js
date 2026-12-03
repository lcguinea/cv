// Instagram / Messenger auto-replies for La Trampa del Streaming (Cloudflare Worker + Durable Objects, no dependencies).
//
// Replaces ManyChat with Meta's official APIs only. This Worker is the webhook endpoint of Luis's own Meta app:
//
//   GET  /meta/webhook   Meta's subscription check (hub.verify_token, constant-time).
//   POST /meta/webhook   X-Hub-Signature-256 checked over the exact bytes received; events matched against rules.js;
//                        matching items handed to the account's Durable Object (account.js), which records each
//                        delivery once, applies cooldowns and sends with retries. Meta gets 200 only after that hand-off
//                        is committed; otherwise 500, and Meta retries for up to 36 hours.
//   GET  /meta/health    Queue, token status and alerts for the administrator (Bearer HEALTH_TOKEN; 404 if unset).
//   POST /meta/admin/erase       Deletion on request, one person (sender_id or Instagram username) or everyone.
//   POST /meta/admin/test-alert  Sends a test message to the administrator's Telegram.
//                        Admin routes: Bearer ADMIN_TOKEN (>= 32 chars, different from HEALTH_TOKEN; 404 if unset),
//                        JSON body with the account id, ts (ms, within 5 min) and a single-use nonce.
//   cron (daily)         Token refresh + expiry report + purge, per account.
//
// Every automation is off by default: rules ship with enabled: false and REPLIES = "off".
//
// Secrets (wrangler secret put): META_APP_SECRET, META_VERIFY_TOKEN, IG_ACCESS_TOKEN (bootstrap token; the Durable
// Object keeps the refreshed one, encrypted), HEALTH_TOKEN (read-only monitoring), ADMIN_TOKEN (deletion, test alert),
// TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID (optional: administrator alerts). Variables: see wrangler.toml.

import { AccountAgent } from './account.js';
import { GRAPH_HOSTS, VERSION_RE, accountsFor, alertLine, buildMessage, extractItems, findRule, log, mayReply, rulesFor, safeEqual,
  notifyAdmin, verifyMetaSignature } from './lib.js';

export { AccountAgent };

const MAX_BODY_BYTES = 1024 * 1024; // Meta may batch up to 1000 updates in one delivery

function reply(status, text) {
  return new Response(text, { status, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
}

function configured(env) {
  return Boolean(env.META_APP_SECRET && env.META_APP_SECRET.length >= 16 && env.META_VERIFY_TOKEN && env.META_VERIFY_TOKEN.length >= 16 &&
    VERSION_RE.test(env.GRAPH_VERSION || '') && GRAPH_HOSTS.includes(env.GRAPH_HOST) && ['off', 'allowlist', 'live'].includes(env.REPLIES) &&
    env.ACCOUNTS && typeof env.ACCOUNTS.idFromName === 'function' && ['', 'eu'].includes(String(env.DO_JURISDICTION || '').trim()));
}

// DO_JURISDICTION = "eu": every account's Durable Object (queue, pseudonyms, encrypted token) runs and stores its data
// only inside the EU. Fails closed: if the runtime cannot honour it, the request fails instead of storing elsewhere.
// Decide before the first deploy: objects created under one setting are not visible under the other.
function namespace(env) {
  const j = String(env.DO_JURISDICTION || '').trim();
  if (!j) return env.ACCOUNTS;
  if (!['eu'].includes(j) || typeof env.ACCOUNTS.jurisdiction !== 'function') throw new Error('jurisdiction unavailable');
  return env.ACCOUNTS.jurisdiction(j);
}
const stub = (env, account) => { const ns = namespace(env); return ns.get(ns.idFromName(account)); };

async function callAccount(env, account, path, body) {
  const res = await stub(env, account).fetch(`https://account.internal${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`account ${path} ${res.status}`);
  return res.json();
}

async function webhook(request, env) {
  const length = Number(request.headers.get('content-length') || 0);
  if (length > MAX_BODY_BYTES) return reply(413, 'too large');
  const raw = new Uint8Array(await request.arrayBuffer());
  if (raw.byteLength > MAX_BODY_BYTES) return reply(413, 'too large');
  if (!(await verifyMetaSignature(raw, request.headers.get('x-hub-signature-256'), env.META_APP_SECRET))) {
    return reply(401, 'invalid signature');
  }
  let body;
  try { body = JSON.parse(new TextDecoder().decode(raw)); } catch (e) { return reply(400, 'invalid json'); }

  const served = new Set(accountsFor(env));
  const rules = rulesFor(env);
  const sum = { items: 0, dm: 0, comment: 0, standby: 0, matched: 0, held: 0, unknown_account: 0, invalid_rule: 0, enqueued: 0, duplicate: 0, cooldown: 0, sender_cap: 0 };
  const byAccount = new Map();
  // Events another app owns (Conversation Routing) arrive as entry[].standby: counted, never answered.
  if (body && Array.isArray(body.entry)) for (const e of body.entry) if (e && Array.isArray(e.standby)) sum.standby += e.standby.length;
  for (const item of extractItems(body, env)) {
    sum.items++;
    if (item.trigger.kind === 'comment') sum.comment++; else sum.dm++;
    if (!served.has(item.account)) { sum.unknown_account++; continue; }
    const rule = findRule(item.trigger, rules);
    if (!rule) continue;
    try { buildMessage(rule, item.trigger.kind); } catch (e) { sum.invalid_rule++; log('rule_invalid', { rule: rule.id }, 'error'); continue; }
    sum.matched++;
    if (!mayReply(env, item.senderId, item.senderUsername)) { sum.held++; continue; }
    if (!byAccount.has(item.account)) byAccount.set(item.account, []);
    byAccount.get(item.account).push({ trigger: { kind: item.trigger.kind, channel: item.trigger.channel }, target: item.target,
      senderId: item.senderId, dedupeKey: item.dedupeKey, ruleId: rule.id });
  }
  try {
    // One call per account, whatever the size of the batch (the subrequest limit is per account, not per item).
    for (const [account, items] of byAccount) {
      const r = await callAccount(env, account, '/enqueue', { items });
      for (const k of ['enqueued', 'duplicate', 'cooldown', 'sender_cap', 'invalid_rule']) sum[k] += Number(r[k]) || 0;
    }
  } catch (e) {
    log('webhook', Object.assign(sum, { status: 'enqueue_failed' }), 'error');
    return reply(500, 'retry'); // Meta retries; the Durable Object recognises what was already recorded
  }
  if (sum.items || sum.standby) log('webhook', sum);
  return reply(200, 'ok');
}

async function health(request, env) {
  const auth = request.headers.get('authorization') || '';
  if (!env.HEALTH_TOKEN || env.HEALTH_TOKEN.length < 24) return reply(404, 'not found');
  if (!safeEqual(auth, `Bearer ${env.HEALTH_TOKEN}`)) return reply(401, 'unauthorized');
  const accounts = [];
  for (const [i, account] of accountsFor(env).entries()) {
    accounts.push(Object.assign({ slot: i }, await callAccount(env, account, '/health')));
  }
  return new Response(JSON.stringify({ replies: env.REPLIES, graph: `${env.GRAPH_HOST}/${env.GRAPH_VERSION}`, accounts }),
    { status: 200, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
}

const ADMIN_SKEW_MS = 5 * 60 * 1000;
const json = (status, obj) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

/**
 * Administrator actions. Separate token from monitoring (least privilege), the target account is explicit (only
 * that account's Durable Object is touched), and each request carries its time and a single-use nonce, so a copied
 * request cannot be replayed. The response carries counts only.
 */
async function admin(request, env, action) {
  if (typeof env.ADMIN_TOKEN !== 'string' || env.ADMIN_TOKEN.length < 32 || env.ADMIN_TOKEN === env.HEALTH_TOKEN) return reply(404, 'not found');
  if (!safeEqual(request.headers.get('authorization') || '', `Bearer ${env.ADMIN_TOKEN}`)) return reply(401, 'unauthorized');
  if (Number(request.headers.get('content-length') || 0) > 4096) return reply(413, 'too large');
  let body;
  try { body = await request.json(); } catch (e) { return reply(400, 'invalid json'); }
  if (body === null || typeof body !== 'object' || Array.isArray(body)) return reply(400, 'invalid json');
  const ts = Number(body.ts);
  if (!Number.isFinite(ts) || Math.abs(Date.now() - ts) > ADMIN_SKEW_MS) return reply(400, 'stale or missing ts');
  if (typeof body.nonce !== 'string' || !/^[A-Za-z0-9_-]{16,128}$/.test(body.nonce)) return reply(400, 'invalid nonce');
  const account = String(body.account || '');
  if (!accountsFor(env).includes(account)) return reply(400, 'unknown account');
  const cmd = { action, nonce: body.nonce };
  if (action === 'erase') {
    const channel = body.channel === undefined ? 'instagram' : body.channel;
    if (!['instagram', 'messenger'].includes(channel)) return reply(400, 'invalid channel');
    const ways = [body.scope === 'all', body.sender_id !== undefined, body.username !== undefined].filter(Boolean).length;
    if (ways !== 1) return reply(400, 'give exactly one of sender_id, username or scope "all"');
    if (body.sender_id !== undefined && !/^[0-9]{5,30}$/.test(String(body.sender_id))) return reply(400, 'invalid sender_id');
    if (body.username !== undefined && !/^[A-Za-z0-9._]{1,30}$/.test(String(body.username))) return reply(400, 'invalid username');
    if (body.username !== undefined && channel !== 'instagram') return reply(400, 'username lookup is Instagram only');
    Object.assign(cmd, { channel, scope: body.scope === 'all' ? 'all' : undefined,
      sender_id: body.sender_id !== undefined ? String(body.sender_id) : undefined, username: body.username });
  }
  const res = await stub(env, account).fetch('https://account.internal/admin', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cmd) });
  let out = null;
  try { out = await res.json(); } catch (e) { out = { ok: false }; }
  return json(res.status, out);
}

export async function handle(request, env) {
  const url = new URL(request.url);
  if (!['/meta/webhook', '/meta/health', '/meta/admin/erase', '/meta/admin/test-alert'].includes(url.pathname)) return reply(404, 'not found');
  if (!configured(env)) return reply(500, 'not configured');
  if (url.pathname === '/meta/health') return request.method === 'GET' ? health(request, env) : reply(405, 'method not allowed');
  if (url.pathname.startsWith('/meta/admin/')) {
    if (request.method !== 'POST') return reply(405, 'method not allowed');
    return admin(request, env, url.pathname === '/meta/admin/erase' ? 'erase' : 'test_alert');
  }
  if (request.method === 'GET') {
    const p = url.searchParams;
    if (p.get('hub.mode') === 'subscribe' && safeEqual(p.get('hub.verify_token') || '', env.META_VERIFY_TOKEN) &&
        /^[A-Za-z0-9_-]{1,128}$/.test(p.get('hub.challenge') || '')) {
      return reply(200, p.get('hub.challenge'));
    }
    return reply(403, 'forbidden');
  }
  if (request.method !== 'POST') return reply(405, 'method not allowed');
  return webhook(request, env);
}

/**
 * Daily: refresh tokens, then one digest to the administrator if anything needs attention (token expiring or
 * invalid, definite failures, uncertain outcomes, stuck queue). Immediate alerts for critical events are sent by the
 * Durable Object itself (alertOnce). Without TELEGRAM_* secrets the alerts stay in the logs and /meta/health.
 */
export async function scheduled(env) {
  if (!configured(env)) { log('cron', { status: 'not_configured' }, 'error'); return; }
  const lines = [];
  for (const [i, account] of accountsFor(env).entries()) {
    try {
      await callAccount(env, account, '/refresh', {});
      const h = await callAccount(env, account, '/health');
      for (const a of h.alerts || []) lines.push((accountsFor(env).length > 1 ? `[cuenta ${i + 1}] ` : '') + alertLine(a));
    } catch (e) {
      log('cron', { account_slot: i, status: 'refresh_error' }, 'error');
      lines.push(`No se pudo revisar la cuenta ${i + 1} (error interno).`);
    }
  }
  if (lines.length) {
    const result = await notifyAdmin(env, ['Resumen diario:', ...lines]);
    log('daily_alerts', { alerts: lines.length, notify: result }, 'warn');
  }
}

export default {
  async fetch(request, env) {
    try { return await handle(request, env); } catch (e) {
      log('worker_error', { reason: e && e.message === 'jurisdiction unavailable' ? 'jurisdiction_unavailable' : 'exception' }, 'error');
      return reply(500, 'error');
    }
  },
  scheduled: (event, env, ctx) => ctx.waitUntil(scheduled(env)),
};
