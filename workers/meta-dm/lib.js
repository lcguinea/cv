// Pure helpers shared by the Worker (worker.js) and the per-account Durable Object (account.js). No I/O here.

import { RULES } from './rules.js';

export const GRAPH_HOSTS = ['graph.instagram.com', 'graph.facebook.com'];
export const VERSION_RE = /^v\d{1,2}\.\d$/;
const ID_RE = /^[0-9]{5,40}$/;
const COMMENT_ID_RE = /^[0-9_]{5,80}$/;
const MAX_TEXT_BYTES = 1000; // Send API: message text must be 1000 bytes or less (UTF-8)

const enc = new TextEncoder();
const isObj = (v) => v !== null && typeof v === 'object';

export function hex(buf) {
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hmacHex(secret, message) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, typeof message === 'string' ? enc.encode(message) : message));
}

export function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** X-Hub-Signature-256 check over the exact bytes Meta sent ("sha256=" + HMAC-SHA256 with the App Secret). */
export async function verifyMetaSignature(rawBytes, header, appSecret) {
  if (typeof header !== 'string' || !/^sha256=[0-9a-f]{64}$/.test(header) || typeof appSecret !== 'string' || appSecret.length < 16) {
    return false;
  }
  return safeEqual(header.slice(7), await hmacHex(appSecret, rawBytes));
}

/** Rules come from rules.js today; env.RULES is the seam for tests and, later, rules loaded from the dashboard. */
export function rulesFor(env) {
  return Array.isArray(env && env.RULES) ? env.RULES : RULES;
}

/**
 * Keyword normalisation: compatibility forms folded (ＴＲＡＭＰＡ → TRAMPA), accents removed but Ñ kept (AÑO ≠ ANO),
 * upper case, and everything that is not a letter, digit or @ becomes a separator, so "#trampa", "¡Trampa!" and
 * "trampa🔥" all give the word TRAMPA while "trampas" or "#trampadelstreaming" stay different words.
 */
export function normalize(text) {
  return String(text || '')
    .replace(/[ñÑ]/g, '\u0001')
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/\u0001/g, 'Ñ')
    .replace(/[^A-Z0-9Ñ@]+/g, ' ')
    .trim();
}

function keywordHits(rule, text) {
  const t = normalize(text);
  if (!t) return false;
  const words = t.split(' ');
  return (rule.keywords || []).some((k) => {
    const key = normalize(k);
    if (!key) return false;
    if (rule.match === 'exact') return t === key;
    const kw = key.split(' ');
    for (let i = 0; i + kw.length <= words.length; i++) {
      if (kw.every((w, j) => words[i + j] === w)) return true;
    }
    return false;
  });
}

/** First enabled rule for a trigger {kind: 'dm'|'comment'|'payload', channel, account, text?, payload?, mediaId?}. */
export function findRule(trigger, rules = RULES) {
  return rules.find((r) => {
    if (!r || r.enabled !== true) return false;
    if (r.accounts && r.accounts.length && !r.accounts.includes(trigger.account)) return false;
    if (r.channels && !r.channels.includes(trigger.channel)) return false;
    if (trigger.kind === 'payload') return Boolean(r.payload) && r.payload === trigger.payload;
    if (!(r.on || ['dm', 'comment']).includes(trigger.kind)) return false;
    if (trigger.kind === 'comment' && r.mediaIds && r.mediaIds.length && !r.mediaIds.includes(trigger.mediaId)) return false;
    return keywordHits(r, trigger.text);
  }) || null;
}

export function ruleById(env, id) {
  return rulesFor(env).find((r) => r && r.id === id) || null;
}

/**
 * utm_medium follows the trigger. The rule may set it (a string, or {comment, dm}); otherwise "comment" for
 * comment-triggered replies and "dm" for direct messages and buttons.
 */
export function mediumFor(triggerKind, configured) {
  const kind = triggerKind === 'comment' ? 'comment' : 'dm';
  if (typeof configured === 'string' && configured) return configured;
  if (isObj(configured) && typeof configured[kind] === 'string' && configured[kind]) return configured[kind];
  return kind;
}

export function linkWithUtm(link, triggerKind) {
  if (!link || !link.url) return null;
  const u = new URL(link.url);
  if (u.protocol !== 'https:') throw new Error('links must be https');
  const utm = Object.assign({}, link.utm || {}, { medium: mediumFor(triggerKind, link.utm && link.utm.medium) });
  for (const k of ['source', 'medium', 'campaign', 'content', 'term']) {
    if (utm[k]) u.searchParams.set('utm_' + k, String(utm[k]));
  }
  return u.toString();
}

const bytes = (s) => enc.encode(s).length;

/** Cuts s by whole code points so that it fits in maxBytes of UTF-8 (never leaves half an emoji). */
export function fitBytes(s, maxBytes) {
  if (bytes(s) <= maxBytes) return s;
  let out = '';
  for (const ch of Array.from(s)) {
    if (bytes(out + ch) > maxBytes) break;
    out += ch;
  }
  return out.trimEnd();
}

/** Send API "message" for a rule. The link is never cut: only the text before it is shortened if needed. */
export function buildMessage(rule, triggerKind) {
  const link = linkWithUtm(rule.reply.link, triggerKind);
  const template = String(rule.reply.text || '');
  if (template.includes('{link}')) {
    // Approved copy with the link inside: sent exactly as written, never shortened.
    if (!link) throw new Error('{link} without a link');
    const full = template.split('{link}').join(link);
    if (bytes(full) > MAX_TEXT_BYTES) throw new Error('message longer than the limit');
    return withQuickReplies(rule, { text: full });
  }
  const sep = link ? '\n\n' : '';
  const room = MAX_TEXT_BYTES - (link ? bytes(link) + bytes(sep) : 0);
  if (room < 0) throw new Error('link longer than the message limit');
  const text = fitBytes(String(rule.reply.text || ''), room) + sep + (link || '');
  return withQuickReplies(rule, { text });
}

function withQuickReplies(rule, message) {
  if (rule.reply.quickReplies && rule.reply.quickReplies.length) {
    message.quick_replies = rule.reply.quickReplies.slice(0, 13).map((q) => ({
      content_type: 'text', title: Array.from(String(q.title)).slice(0, 20).join(''), payload: String(q.payload).slice(0, 1000) }));
  }
  return message;
}


/**
 * One webhook body → items to consider. Pure. Each item: {account, trigger, target, senderId, dedupeKey}.
 * Own messages, echoes, deletions and malformed entries are skipped; the account is the entry id (the Instagram
 * professional account or Page that received the event), which is how several accounts will share one Worker.
 */
export function extractItems(body, env) {
  const out = [];
  if (!isObj(body) || (body.object !== 'instagram' && body.object !== 'page')) return out;
  const channel = body.object === 'instagram' ? 'instagram' : 'messenger';
  for (const entry of Array.isArray(body.entry) ? body.entry : []) {
    if (!isObj(entry)) continue;
    const account = String(entry.id || '');
    if (!ID_RE.test(account)) continue;
    const own = new Set([account, env.IG_USER_ID, env.PAGE_ID].filter(Boolean).map(String));
    const ownUsername = String(env.IG_USERNAME || '').trim().replace(/^@/, '').toLowerCase();
    for (const m of Array.isArray(entry.messaging) ? entry.messaging : []) {
      if (!isObj(m) || !isObj(m.sender)) continue;
      const from = String(m.sender.id || '');
      if (!ID_RE.test(from) || own.has(from)) continue;
      if (isObj(m.message)) {
        const msg = m.message;
        if (msg.is_echo || msg.is_deleted || msg.is_unsupported) continue;
        const mid = typeof msg.mid === 'string' ? msg.mid : '';
        if (!mid || mid.length > 400) continue;
        const qr = isObj(msg.quick_reply) && typeof msg.quick_reply.payload === 'string' ? msg.quick_reply.payload : null;
        if (qr) out.push({ account, trigger: { kind: 'payload', channel, account, payload: qr }, target: { id: from }, senderId: from, dedupeKey: `m:${mid}` });
        else if (typeof msg.text === 'string') out.push({ account, trigger: { kind: 'dm', channel, account, text: msg.text.slice(0, 2000) }, target: { id: from }, senderId: from, dedupeKey: `m:${mid}` });
      } else if (isObj(m.postback) && typeof m.postback.payload === 'string') {
        const mid = typeof m.postback.mid === 'string' && m.postback.mid ? m.postback.mid : `${from}:${Number(m.timestamp) || 0}`;
        out.push({ account, trigger: { kind: 'payload', channel, account, payload: m.postback.payload }, target: { id: from }, senderId: from, dedupeKey: `p:${mid}` });
      }
    }
    for (const c of Array.isArray(entry.changes) ? entry.changes : []) {
      if (!isObj(c) || !isObj(c.value)) continue;
      const v = c.value;
      let commentId, text, fromId, mediaId;
      if (channel === 'instagram' && c.field === 'comments') {
        commentId = v.id; text = v.text; fromId = isObj(v.from) ? v.from.id : null; mediaId = isObj(v.media) ? v.media.id : null;
        // Our own comments (including the automation's public replies) carry our username: never answered.
        if (ownUsername && isObj(v.from) && String(v.from.username || '').toLowerCase() === ownUsername) continue;
      } else if (channel === 'messenger' && c.field === 'feed' && v.item === 'comment' && v.verb === 'add') {
        commentId = v.comment_id; text = v.message; fromId = isObj(v.from) ? v.from.id : null; mediaId = v.post_id;
      } else continue;
      commentId = String(commentId || ''); fromId = String(fromId || '');
      if (!COMMENT_ID_RE.test(commentId) || !ID_RE.test(fromId) || own.has(fromId) || typeof text !== 'string') continue;
      out.push({ account, trigger: { kind: 'comment', channel, account, text: text.slice(0, 2000), mediaId: mediaId ? String(mediaId) : undefined },
        target: { comment_id: commentId }, senderId: fromId, dedupeKey: `c:${commentId}`,
        senderUsername: isObj(v.from) && typeof v.from.username === 'string' ? v.from.username.toLowerCase() : undefined });
    }
  }
  return out;
}

/** off = nobody · allowlist = only listed sender ids (Luis's test accounts) · live = everyone. */
export function mayReply(env, senderId, senderUsername) {
  if (env.REPLIES === 'live') return true;
  if (env.REPLIES !== 'allowlist') return false;
  // Entries are sender ids, or "@username" (comments only: DM webhooks carry no username).
  const list = String(env.ALLOWLIST || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  return list.includes(String(senderId)) || (Boolean(senderUsername) && list.includes('@' + senderUsername));
}

/** The accounts this deployment serves (today one Instagram account and optionally one Page). */
export function accountsFor(env) {
  return [env.IG_USER_ID, env.PAGE_ID].map((s) => String(s || '').trim()).filter((s) => ID_RE.test(s));
}

// Graph error classes.
//   throttled (4, 17, 32, 341, 613, HTTP 429): Meta refused the call before processing it → safe to retry.
//   ambiguous (HTTP 5xx, 1 "unknown error", 2 "service unavailable", is_transient): Meta may or may not have
//     delivered the message. Meta's Send API has no idempotency key, so a retry can duplicate.
//   auth (190, 102, HTTP 401): the token is no longer valid.
const THROTTLED_CODES = new Set([4, 17, 32, 341, 613]);
const AMBIGUOUS_CODES = new Set([1, 2]);
const AUTH_CODES = new Set([190, 102]);

/**
 * Classifies a Graph API answer: 'ok' | 'retry' (throttled: not processed) | 'ambiguous' (server error: maybe
 * processed) | 'auth' (token invalid or expired) | 'permanent' (window closed, already replied, bad request...).
 * The code returned is short and safe to log (no message text, no ids).
 */
export function classifyGraph(status, body) {
  const err = isObj(body) && isObj(body.error) ? body.error : null;
  const code = err && Number.isFinite(Number(err.code)) ? Number(err.code) : null;
  const sub = err && Number.isFinite(Number(err.error_subcode)) ? Number(err.error_subcode) : null;
  const tag = code !== null ? `graph_${code}${sub !== null ? '_' + sub : ''}` : `http_${status}`;
  if (status >= 200 && status < 300 && !err) return { cls: 'ok', code: 'ok' };
  if ((code !== null && AUTH_CODES.has(code)) || status === 401) return { cls: 'auth', code: tag };
  if (status === 429 || (code !== null && THROTTLED_CODES.has(code))) return { cls: 'retry', code: tag };
  if (status >= 500 || (code !== null && AMBIGUOUS_CODES.has(code)) || (err && err.is_transient === true)) {
    return { cls: 'ambiguous', code: tag };
  }
  return { cls: 'permanent', code: tag };
}

// ---------------------------------------------------------------- token sealing (AES-256-GCM)
// The refreshed Instagram token is stored encrypted with a key derived (HKDF-SHA256) from META_APP_SECRET, so a copy
// of the Durable Object's storage alone does not reveal it. Format: "v1.<iv base64url>.<ciphertext base64url>".
const b64u = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));

async function tokenKey(secret) {
  const base = await crypto.subtle.importKey('raw', enc.encode(secret), 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: enc.encode('meta-dm'), info: enc.encode('token-at-rest v1') },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export async function sealToken(secret, plaintext) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await tokenKey(secret), enc.encode(plaintext));
  return `v1.${b64u(iv)}.${b64u(ct)}`;
}

/** The token, or null when it cannot be opened (other secret, tampered, old format). */
export async function openToken(secret, sealed) {
  try {
    const [v, iv, ct] = String(sealed || '').split('.');
    if (v !== 'v1' || !iv || !ct) return null;
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64u(iv) }, await tokenKey(secret), unb64u(ct));
    return new TextDecoder().decode(pt);
  } catch (e) {
    return null;
  }
}

// ---------------------------------------------------------------- administrator alerts (Telegram, optional)
/** Sends a short alert to the administrator's Telegram chat. Never includes ids, texts or tokens. */
export async function notifyAdmin(env, lines) {
  if (!env.TELEGRAM_BOT_TOKEN || !/^-?[0-9]{3,20}$/.test(String(env.TELEGRAM_CHAT_ID || ''))) return 'not_configured';
  try {
    const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: String(env.TELEGRAM_CHAT_ID), text: ['meta-dm (Instagram)', ...lines].join('\n').slice(0, 3500),
        disable_web_page_preview: true }),
      signal: AbortSignal.timeout(8000),
    });
    return res.ok ? 'sent' : `http_${res.status}`;
  } catch (e) {
    return 'network';
  }
}

const ALERT_TEXT = {
  token_invalid: 'El token de Instagram no es válido: la cola está en pausa. Genera uno nuevo y ponlo con «wrangler secret put IG_ACCESS_TOKEN».',
  token_expired: 'El token de Instagram ha caducado: la cola está en pausa. Genera uno nuevo y ponlo con «wrangler secret put IG_ACCESS_TOKEN».',
  token_missing: 'No hay token de Instagram configurado (IG_ACCESS_TOKEN).',
  token_unreadable: 'El token guardado no se puede descifrar (¿cambió META_APP_SECRET?). Se usa el de IG_ACCESS_TOKEN.',
  token_expiring: 'El token de Instagram caduca en {n} días y no se ha podido renovar.',
  failed: '{n} respuestas fallidas sin reintento en 24 h ({codes}).',
  unknown: '{n} respuestas con resultado incierto en 24 h (no se reenvían para no duplicar).',
  stuck: '{n} respuestas pendientes desde hace más de 1 h.',
};
export function alertLine(a) {
  return (ALERT_TEXT[a.code] || a.code).replace('{n}', String(a.n ?? '')).replace('{codes}', String(a.codes || ''));
}

/** Privacy-safe structured log line: only whitelisted scalar fields, never ids or message text. */
const LOG_FIELDS = new Set(['alerts', 'notify', 'account_slot', 'items', 'dm', 'comment', 'standby', 'matched', 'held', 'unknown_account', 'enqueued', 'duplicate',
  'cooldown', 'sender_cap', 'invalid_rule', 'processed', 'sent', 'retry', 'failed', 'unknown', 'deferred', 'paused',
  'recovered', 'purged', 'pending', 'rule', 'code', 'days_left', 'status', 'attempt', 'skipped', 'reason']);
export function log(evt, fields = {}, level = 'info') {
  const line = { evt, level };
  for (const [k, v] of Object.entries(fields)) {
    if (LOG_FIELDS.has(k) && (typeof v === 'number' || typeof v === 'boolean' || (typeof v === 'string' && v.length <= 64))) line[k] = v;
  }
  (level === 'error' ? console.error : level === 'warn' ? console.warn : console.log)(JSON.stringify(line));
}
