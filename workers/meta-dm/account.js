// AccountAgent: one Durable Object per Instagram account (or Page), SQLite-backed (available on the Workers Free plan).
//
// Why a Durable Object: Cloudflare runs exactly one instance per account id, single-threaded, with strongly consistent
// transactional storage. That makes "insert this delivery unless it was already seen" atomic, which KV cannot do
// (KV is eventually consistent and get-then-put races). The same object holds the outbound queue, cooldowns, rate
// limits, daily counters and the account's token, so several accounts later need no extra infrastructure.
//
// Delivery guarantees:
//   - The Worker answers Meta 200 only after enqueue() committed, so a failed enqueue is retried by Meta (36 h) and a
//     repeated delivery is recognised by its hashed message/comment id: never queued twice.
//   - Sending happens in alarm(), at most BATCH_PER_RUN jobs per run (Workers subrequest limit), so a burst of any size
//     is queued in full and drained over successive alarms instead of being dropped.
//   - Throttling and server errors (HTTP 429/5xx, Graph transient codes) are retried with bounded backoff.
//   - A send whose outcome is unknown (timeout, network error, crash in the middle) is never repeated for DMs or public
//     comment replies: at most once. Private replies to comments are retried, because Meta itself accepts only one
//     private reply per comment, so a retry cannot produce a second message.
//   - An invalid or expired token pauses the queue instead of burning attempts; replacing the secret resumes it.
//
// Privacy: message text is never stored. Message/comment/sender ids are stored only as HMACs, except the reply target
// (needed to send), which is erased as soon as the job ends. Everything is purged after 7 days; daily counters keep
// only rule, trigger and outcome.

import { alertLine, buildMessage, classifyGraph, hmacHex, log, notifyAdmin, openToken, ruleById, sealToken } from './lib.js';

export const LIMITS = {
  BATCH_PER_RUN: 15,
  MAX_ATTEMPTS: 5,
  BACKOFF_MS: [30e3, 120e3, 600e3, 3600e3, 6 * 3600e3],
  SEND_TIMEOUT_MS: 8000,
  PRIVATE_REPLIES_PER_HOUR: 700, // Meta: 750 per hour per account; keep a margin
  DEFAULT_COOLDOWN_HOURS: 24,
  DEFAULT_MAX_PER_SENDER_DAY: 3,
  RETENTION_MS: 7 * 24 * 3600e3,
  DM_WINDOW_MS: 23 * 3600e3, // Meta: 24 h messaging window
  COMMENT_WINDOW_MS: 6.5 * 24 * 3600e3, // Meta: private replies within 7 days of the comment
  PAUSE_MS: 3600e3,
  TOKEN_REFRESH_AGE_MS: 7 * 24 * 3600e3,
  TOKEN_MIN_AGE_MS: 24 * 3600e3, // Meta: a token can be refreshed once it is at least 24 h old
  TOKEN_REFRESH_LEFT_MS: 15 * 24 * 3600e3,
  TOKEN_WARN_DAYS: 10,
  ALERT_EVERY_MS: 12 * 3600e3, // the same immediate alert at most every 12 h
  STUCK_MS: 3600e3,
  ADMIN_SKEW_MS: 5 * 60e3, // administrator requests: maximum clock difference; nonces are kept twice as long
};

const TERMINAL = "('sent','failed','unknown','skipped')";
const HOUR = 3600e3;
const DAY = 24 * HOUR;
const dayKey = (t) => new Date(t).toISOString().slice(0, 10);
const hourKey = (t) => new Date(t).toISOString().slice(0, 13);

export class AccountAgent {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.sql = ctx.storage.sql;
    this.migrate();
  }

  migrate() {
    const s = this.sql;
    s.exec(`CREATE TABLE IF NOT EXISTS jobs (
      key TEXT PRIMARY KEY, kind TEXT NOT NULL, channel TEXT NOT NULL, trigger TEXT NOT NULL, rule_id TEXT NOT NULL,
      target TEXT, sender TEXT, status TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, next_at INTEGER NOT NULL,
      created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, outcome TEXT)`);
    s.exec('CREATE INDEX IF NOT EXISTS jobs_due ON jobs(status, next_at)');
    s.exec('CREATE TABLE IF NOT EXISTS cooldowns (sender TEXT NOT NULL, rule_id TEXT NOT NULL, until INTEGER NOT NULL, PRIMARY KEY (sender, rule_id))');
    s.exec('CREATE TABLE IF NOT EXISTS sender_day (sender TEXT NOT NULL, day TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (sender, day))');
    s.exec('CREATE TABLE IF NOT EXISTS rate (bucket TEXT PRIMARY KEY, n INTEGER NOT NULL)');
    s.exec(`CREATE TABLE IF NOT EXISTS stats (day TEXT NOT NULL, rule_id TEXT NOT NULL, trigger TEXT NOT NULL, outcome TEXT NOT NULL,
      n INTEGER NOT NULL, PRIMARY KEY (day, rule_id, trigger, outcome))`);
    s.exec('CREATE TABLE IF NOT EXISTS alerts (code TEXT PRIMARY KEY, at INTEGER NOT NULL)');
    s.exec('CREATE TABLE IF NOT EXISTS admin_nonces (nonce TEXT PRIMARY KEY, at INTEGER NOT NULL)');
    s.exec(`CREATE TABLE IF NOT EXISTS token (id INTEGER PRIMARY KEY CHECK (id = 1), value TEXT, env_fp TEXT, obtained_at INTEGER,
      expires_at INTEGER, status TEXT NOT NULL, updated_at INTEGER NOT NULL)`);
  }

  one(query, ...args) {
    const rows = this.sql.exec(query, ...args).toArray();
    return rows.length ? rows[0] : null;
  }

  stat(rule, trigger, outcome, now = Date.now()) {
    this.sql.exec(`INSERT INTO stats (day, rule_id, trigger, outcome, n) VALUES (?, ?, ?, ?, 1)
      ON CONFLICT (day, rule_id, trigger, outcome) DO UPDATE SET n = n + 1`, dayKey(now), rule, trigger, outcome);
  }

  hash(value) {
    return hmacHex(this.env.META_APP_SECRET, 'id:' + value);
  }

  async fetch(request) {
    const url = new URL(request.url);
    try {
      if (request.method === 'POST' && url.pathname === '/enqueue') return json(await this.enqueue(await request.json()));
      if (request.method === 'POST' && url.pathname === '/refresh') return json(await this.refreshToken());
      if (request.method === 'POST' && url.pathname === '/tick') { await this.wake(Date.now()); return json({ ok: true }); }
      if (request.method === 'GET' && url.pathname === '/health') return json(await this.health());
      if (request.method === 'POST' && url.pathname === '/admin') { const [status, out] = await this.admin(await request.json()); return json(out, status); }
    } catch (e) {
      log('account_error', { reason: 'exception' }, 'error');
      return json({ ok: false }, 500);
    }
    return json({ ok: false }, 404);
  }

  /** Atomically records each delivery once and decides: queue it, or skip it (duplicate, cooldown, per-sender cap). */
  async enqueue(body) {
    const items = Array.isArray(body && body.items) ? body.items : [];
    const now = Date.now();
    const prepared = await Promise.all(items.map(async (it) => ({
      it, key: await this.hash('k:' + it.dedupeKey), sender: await this.hash(`s:${it.trigger.channel}:${it.senderId}`) })));
    const maxPerDay = Math.max(1, Number(this.env.MAX_PER_SENDER_DAY) || LIMITS.DEFAULT_MAX_PER_SENDER_DAY);
    const res = { ok: true, enqueued: 0, duplicate: 0, cooldown: 0, sender_cap: 0, invalid_rule: 0 };
    // No await inside: the whole batch is one synchronous transaction, so concurrent deliveries cannot interleave.
    this.ctx.storage.transactionSync(() => {
      for (const { it, key, sender } of prepared) {
        const trig = it.trigger.kind;
        const rule = ruleById(this.env, it.ruleId);
        if (!rule) { res.invalid_rule++; continue; }
        if (this.one('SELECT 1 AS x FROM jobs WHERE key = ?', key)) { res.duplicate++; this.stat(rule.id, trig, 'duplicate', now); continue; }
        const insert = (status, outcome, target, next) => this.sql.exec(
          `INSERT INTO jobs (key, kind, channel, trigger, rule_id, target, sender, status, attempts, next_at, created_at, updated_at, outcome)
           VALUES (?, 'reply', ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)`,
          key, it.trigger.channel, trig, rule.id, target, sender, status, next, now, now, outcome);
        const cd = this.one('SELECT until FROM cooldowns WHERE sender = ? AND rule_id = ?', sender, rule.id);
        if (cd && cd.until > now) { insert('skipped', 'cooldown', null, now); res.cooldown++; this.stat(rule.id, trig, 'cooldown', now); continue; }
        const used = this.one('SELECT n FROM sender_day WHERE sender = ? AND day = ?', sender, dayKey(now));
        if (used && used.n >= maxPerDay) { insert('skipped', 'sender_cap', null, now); res.sender_cap++; this.stat(rule.id, trig, 'sender_cap', now); continue; }
        insert('pending', null, JSON.stringify(it.target), now);
        const hours = Number(rule.cooldownHours) >= 0 ? Number(rule.cooldownHours) : LIMITS.DEFAULT_COOLDOWN_HOURS;
        this.sql.exec(`INSERT INTO cooldowns (sender, rule_id, until) VALUES (?, ?, ?)
          ON CONFLICT (sender, rule_id) DO UPDATE SET until = excluded.until`, sender, rule.id, now + hours * HOUR);
        this.sql.exec(`INSERT INTO sender_day (sender, day, n) VALUES (?, ?, 1)
          ON CONFLICT (sender, day) DO UPDATE SET n = n + 1`, sender, dayKey(now));
        res.enqueued++;
        this.stat(rule.id, trig, 'queued', now);
      }
    });
    if (res.enqueued) await this.wake(now);
    return res;
  }

  async wake(at) {
    const current = await this.ctx.storage.getAlarm();
    if (current === null || current === undefined || current > at) await this.ctx.storage.setAlarm(at);
  }

  /**
   * The token in use: the stored (refreshed) one, or the bootstrap secret when it is new, was replaced by Luis, or the
   * stored copy cannot be opened. Stored sealed (AES-GCM, see lib.js); returned in clear only to this object's code.
   */
  async token() {
    const envTok = typeof this.env.IG_ACCESS_TOKEN === 'string' ? this.env.IG_ACCESS_TOKEN : '';
    const fp = envTok ? await this.hash('t:' + envTok) : '';
    let row = this.one('SELECT * FROM token WHERE id = 1');
    let value = row && row.value ? await openToken(this.env.META_APP_SECRET, row.value) : null;
    if (row && row.value && value === null) {
      log('token_unreadable', {}, 'error');
      await this.alertOnce('token_unreadable');
    }
    if (envTok && (!row || row.env_fp !== fp || value === null)) {
      const now = Date.now();
      this.sql.exec(`INSERT INTO token (id, value, env_fp, obtained_at, expires_at, status, updated_at) VALUES (1, ?, ?, NULL, NULL, 'ok', ?)
        ON CONFLICT (id) DO UPDATE SET value = excluded.value, env_fp = excluded.env_fp, obtained_at = NULL, expires_at = NULL,
        status = 'ok', updated_at = excluded.updated_at`, await sealToken(this.env.META_APP_SECRET, envTok), fp, now);
      row = this.one('SELECT * FROM token WHERE id = 1');
      value = envTok;
    }
    return row ? Object.assign({}, row, { value }) : null;
  }

  /** Immediate alert to the administrator, at most once per code every ALERT_EVERY_MS. */
  async alertOnce(code, extra = {}) {
    const now = Date.now();
    const last = this.one('SELECT at FROM alerts WHERE code = ?', code);
    if (last && now - last.at < LIMITS.ALERT_EVERY_MS) return 'throttled';
    this.sql.exec('INSERT INTO alerts (code, at) VALUES (?, ?) ON CONFLICT (code) DO UPDATE SET at = excluded.at', code, now);
    const base = code.split(':')[0];
    const result = await notifyAdmin(this.env, [alertLine(Object.assign({ code: base }, extra))]);
    log('alert', { reason: code.slice(0, 64), notify: result }, base.startsWith('token') ? 'error' : 'warn');
    return result;
  }

  tokenUsable(row, now) {
    if (!row || !row.value || row.status !== 'ok') return false;
    return !(row.expires_at && row.expires_at <= now);
  }

  async graphCall(method, path, payload, token) {
    const env = this.env;
    let url = `https://${env.GRAPH_HOST}/${env.GRAPH_VERSION}/${path}`;
    if (env.APPSECRET_PROOF === 'on' && env.GRAPH_HOST === 'graph.facebook.com') {
      url += `?appsecret_proof=${await hmacHex(env.META_APP_SECRET, token)}`;
    }
    let res;
    try {
      res = await fetch(url, {
        method,
        headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
        body: payload ? JSON.stringify(payload) : undefined,
        signal: AbortSignal.timeout(LIMITS.SEND_TIMEOUT_MS),
      });
    } catch (e) {
      return { cls: 'ambiguous', code: e && e.name === 'TimeoutError' ? 'timeout' : 'network' };
    }
    let body = null;
    try { body = await res.json(); } catch (e) { body = null; }
    return classifyGraph(res.status, body);
  }

  async sendJob(job, token) {
    const rule = ruleById(this.env, job.rule_id);
    if (!rule) return { cls: 'permanent', code: 'rule_missing' };
    if (rule.enabled !== true) return { cls: 'permanent', code: 'rule_disabled' }; // disabling a rule stops its queue too
    const target = JSON.parse(job.target);
    if (job.kind === 'public_reply') {
      if (!rule.publicReply) return { cls: 'permanent', code: 'no_public_reply' };
      const edge = job.channel === 'instagram' ? `${target.comment_id}/replies` : `${target.comment_id}/comments`;
      return this.graphCall('POST', edge, { message: Array.from(String(rule.publicReply)).slice(0, 300).join('') }, token);
    }
    let message;
    try { message = buildMessage(rule, job.trigger); } catch (e) { return { cls: 'permanent', code: 'rule_invalid' }; }
    const payload = { recipient: target, message };
    if (!target.comment_id) payload.messaging_type = 'RESPONSE';
    // Documented path: POST /<IG_ID>/messages (Instagram) or /<PAGE_ID>/messages (Page). "me" only as a fallback:
    // a system-user token (Unified login) has no Instagram "me".
    const owner = String((job.channel === 'instagram' ? this.env.IG_USER_ID : this.env.PAGE_ID) || '').trim();
    return this.graphCall('POST', `${/^[0-9]{5,40}$/.test(owner) ? owner : 'me'}/messages`, payload, token);
  }

  /** Drains due jobs. Only alarms send, and Cloudflare never runs two alarms of one object at the same time. */
  async alarm() {
    const now = Date.now();
    const sum = { processed: 0, sent: 0, retry: 0, failed: 0, unknown: 0, deferred: 0, recovered: 0 };

    // A run that died after marking a job 'sending' left it there: its outcome is unknown.
    for (const job of this.sql.exec("SELECT key, kind, trigger FROM jobs WHERE status = 'sending'").toArray()) {
      sum.recovered++;
      if (job.kind === 'reply' && job.trigger === 'comment') {
        this.sql.exec("UPDATE jobs SET status = 'pending', next_at = ?, updated_at = ?, outcome = 'ambiguous' WHERE key = ?", now, now, job.key);
      } else {
        this.finish(job.key, 'unknown', 'crash', now, { keepCooldown: true });
        sum.unknown++;
      }
    }
    // Jobs that can no longer be answered within Meta's windows.
    this.sql.exec(`UPDATE jobs SET status = 'failed', outcome = 'window_expired', target = NULL, updated_at = ? WHERE status = 'pending'
      AND ((kind = 'reply' AND trigger != 'comment' AND created_at < ?) OR (created_at < ?))`, now, now - LIMITS.DM_WINDOW_MS, now - LIMITS.COMMENT_WINDOW_MS);

    // Kill switch: REPLIES = "off" stops sending what is already queued, not only new events.
    if (this.env.REPLIES === 'off') {
      const pending = this.one("SELECT COUNT(*) AS n FROM jobs WHERE status = 'pending'").n;
      if (pending) { log('queue_paused', { reason: 'replies_off', pending }, 'warn'); await this.ctx.storage.setAlarm(now + LIMITS.PAUSE_MS); }
      this.purge(now);
      return;
    }

    const tok = await this.token();
    if (!this.tokenUsable(tok, now)) {
      const pending = this.one("SELECT COUNT(*) AS n FROM jobs WHERE status = 'pending'").n;
      log('queue_paused', { reason: tok ? (tok.status === 'ok' ? 'expired' : tok.status) : 'no_token', pending }, 'error');
      if (pending) await this.ctx.storage.setAlarm(now + LIMITS.PAUSE_MS);
      return;
    }

    const due = this.sql.exec(`SELECT * FROM jobs WHERE status = 'pending' AND next_at <= ? ORDER BY next_at, created_at LIMIT ?`,
      now, LIMITS.BATCH_PER_RUN).toArray();
    let paused = false;
    for (const job of due) {
      const isPrivate = job.kind === 'reply' && job.trigger === 'comment';
      if (isPrivate) {
        const bucket = 'pr:' + hourKey(now);
        const used = this.one('SELECT n FROM rate WHERE bucket = ?', bucket);
        if (used && used.n >= LIMITS.PRIVATE_REPLIES_PER_HOUR) {
          const nextHour = Math.floor(now / HOUR) * HOUR + HOUR;
          this.sql.exec('UPDATE jobs SET next_at = ?, updated_at = ? WHERE key = ?', nextHour, now, job.key);
          sum.deferred++;
          continue;
        }
        this.sql.exec('INSERT INTO rate (bucket, n) VALUES (?, 1) ON CONFLICT (bucket) DO UPDATE SET n = n + 1', bucket);
      }
      const attempt = job.attempts + 1;
      this.sql.exec("UPDATE jobs SET status = 'sending', attempts = ?, updated_at = ? WHERE key = ?", attempt, now, job.key);
      sum.processed++;
      const r = await this.sendJob(job, tok.value);
      const t = Date.now();
      if (r.cls === 'ok') {
        const erased = (this.one('SELECT outcome FROM jobs WHERE key = ?', job.key) || {}).outcome === 'erased';
        this.finish(job.key, 'sent', 'ok', t, { keepCooldown: true });
        sum.sent++;
        const rule = ruleById(this.env, job.rule_id);
        if (isPrivate && rule && rule.publicReply && !erased) {
          this.sql.exec(`INSERT OR IGNORE INTO jobs (key, kind, channel, trigger, rule_id, target, sender, status, attempts, next_at, created_at, updated_at, outcome)
            VALUES (?, 'public_reply', ?, 'comment', ?, ?, NULL, 'pending', 0, ?, ?, ?, NULL)`, job.key + ':pub', job.channel, job.rule_id, job.target, t, t, t);
        }
      } else if (r.cls === 'auth') {
        // Not the job's fault: give the attempt back and pause until the token is refreshed or replaced.
        this.sql.exec("UPDATE jobs SET status = 'pending', attempts = ?, updated_at = ?, outcome = ? WHERE key = ?", job.attempts, t, r.code, job.key);
        this.sql.exec("UPDATE token SET status = 'invalid', updated_at = ? WHERE id = 1", t);
        log('token_invalid', { code: r.code }, 'error');
        await this.alertOnce('token_invalid');
        paused = true;
        break;
      } else if (r.cls === 'retry' || (r.cls === 'ambiguous' && this.retriesAmbiguous(job))) {
        if (attempt >= LIMITS.MAX_ATTEMPTS) { this.finish(job.key, 'failed', r.code, t); sum.failed++; }
        else {
          const wait = LIMITS.BACKOFF_MS[Math.min(attempt - 1, LIMITS.BACKOFF_MS.length - 1)];
          this.sql.exec("UPDATE jobs SET status = 'pending', next_at = ?, updated_at = ?, outcome = ? WHERE key = ?",
            t + wait, t, r.cls === 'ambiguous' ? 'ambiguous' : r.code, job.key);
          sum.retry++;
          log('send_retry', { rule: job.rule_id, code: r.code, attempt }, 'warn');
        }
      } else if (r.cls === 'ambiguous') {
        this.finish(job.key, 'unknown', r.code, t, { keepCooldown: true }); // never resend a DM that may have arrived
        sum.unknown++;
      } else if (isPrivate && job.outcome === 'ambiguous') {
        // An earlier attempt may have been delivered; Meta now refuses a second private reply.
        this.finish(job.key, 'unknown', r.code, t, { keepCooldown: true });
        sum.unknown++;
      } else {
        this.finish(job.key, 'failed', r.code, t);
        sum.failed++;
        log('send_failed', { rule: job.rule_id, code: r.code }, 'warn');
        await this.alertOnce('failed:' + r.code, { n: 1, codes: r.code });
      }
      const row = this.one('SELECT rule_id, trigger, kind, status FROM jobs WHERE key = ?', job.key);
      if (row && row.status !== 'pending') this.stat(row.rule_id, row.kind === 'public_reply' ? 'public_reply' : row.trigger, row.status, t);
    }

    this.purge(Date.now());
    const pending = this.one("SELECT COUNT(*) AS n, MIN(next_at) AS next FROM jobs WHERE status = 'pending'");
    if (paused) await this.ctx.storage.setAlarm(Date.now() + LIMITS.PAUSE_MS);
    else if (pending.n) await this.ctx.storage.setAlarm(Math.max(pending.next, Date.now() + 1000));
    if (sum.processed || sum.recovered || sum.deferred) log('queue_run', Object.assign(sum, { pending: pending.n, paused }));
  }

  /**
   * Whether an ambiguous outcome (timeout, network error, HTTP 5xx) may be retried. Private replies to comments: yes,
   * Meta accepts only one per comment, so a retry cannot duplicate. DMs: only if DM_AMBIGUOUS_RETRY = "on" (Luis's
   * choice: a possible duplicate instead of a possible loss). Public comment replies: never.
   */
  retriesAmbiguous(job) {
    if (job.kind === 'reply' && job.trigger === 'comment') return true;
    return job.kind === 'reply' && this.env.DM_AMBIGUOUS_RETRY === 'on';
  }

  /** Ends a job: the reply target is erased; the cooldown is released after a definite failure so the person can retry. */
  finish(key, status, outcome, now, { keepCooldown = false } = {}) {
    const job = this.one('SELECT sender, rule_id, kind FROM jobs WHERE key = ?', key);
    this.sql.exec('UPDATE jobs SET status = ?, outcome = ?, target = NULL, updated_at = ? WHERE key = ?', status, outcome, now, key);
    if (!keepCooldown && job && job.kind === 'reply' && job.sender) {
      this.sql.exec('DELETE FROM cooldowns WHERE sender = ? AND rule_id = ?', job.sender, job.rule_id);
    }
  }

  purge(now) {
    const a = this.sql.exec(`DELETE FROM jobs WHERE status IN ${TERMINAL} AND created_at < ?`, now - LIMITS.RETENTION_MS).rowsWritten || 0;
    this.sql.exec(`UPDATE jobs SET target = NULL WHERE status IN ${TERMINAL} AND target IS NOT NULL`);
    this.sql.exec('DELETE FROM cooldowns WHERE until < ?', now);
    this.sql.exec('DELETE FROM sender_day WHERE day < ?', dayKey(now - DAY));
    this.sql.exec('DELETE FROM rate WHERE bucket < ?', 'pr:' + hourKey(now - 2 * HOUR));
    this.sql.exec('DELETE FROM stats WHERE day < ?', dayKey(now - 400 * DAY));
    return a;
  }

  /**
   * Administrator actions (already authenticated by the Worker with ADMIN_TOKEN). Replay protection: the request time
   * must be within ADMIN_SKEW_MS and its nonce is accepted once (kept, hashed, for twice that window).
   */
  async admin(body) {
    const now = Date.now();
    const nonce = await this.hash('n:' + String(body && body.nonce));
    let fresh = false;
    this.ctx.storage.transactionSync(() => {
      this.sql.exec('DELETE FROM admin_nonces WHERE at < ?', now - 2 * LIMITS.ADMIN_SKEW_MS);
      if (!this.one('SELECT 1 AS x FROM admin_nonces WHERE nonce = ?', nonce)) {
        this.sql.exec('INSERT INTO admin_nonces (nonce, at) VALUES (?, ?)', nonce, now);
        fresh = true;
      }
    });
    if (!fresh) { log('admin', { reason: 'replayed' }, 'warn'); return [409, { ok: false, error: 'replayed' }]; }
    if (body.action === 'test_alert') {
      const notify = await notifyAdmin(this.env, ['Prueba de avisos: si lees esto, las alertas llegan bien.']);
      log('alert', { reason: 'test', notify }, 'warn');
      return [notify === 'sent' ? 200 : 502, { ok: notify === 'sent', notify }];
    }
    if (body.action === 'erase') {
      if (body.scope === 'all') return [200, this.erase(null)];
      let senderId = body.sender_id;
      if (!senderId) {
        const found = await this.findSender(body.username);
        if (!found.ok) return [found.code === 'not_found' ? 404 : 502, { ok: false, error: found.code }];
        senderId = found.id;
      }
      return [200, this.erase(await this.hash(`s:${body.channel}:${senderId}`))];
    }
    return [400, { ok: false, error: 'unknown action' }];
  }

  /**
   * Deletion on request (privacy policy). sender = one person's pseudonym, or null for everyone. In one transaction:
   * their queued replies (and pending public replies to their comments) are cancelled, every job loses its link to the
   * person and its reply target, and their cooldowns and daily caps are deleted. What stays: the keyed hash of each
   * message/comment id (so a re-delivery of the same message by Meta is still recognised and never answered twice),
   * the hourly rate buckets and the daily counters (no personal data). Idempotent: repeating it changes nothing.
   */
  erase(sender) {
    const now = Date.now();
    const out = { ok: true, scope: sender ? 'person' : 'all', cancelled: 0, unlinked: 0, cooldowns: 0, daily_caps: 0 };
    const active = "status IN ('pending', 'sending')";
    // Counts come from SELECT COUNT, not rowsWritten: on Cloudflare rowsWritten also counts index updates.
    const n = (q, ...a) => this.one(`SELECT COUNT(*) AS n FROM ${q}`, ...a).n;
    this.ctx.storage.transactionSync(() => {
      if (sender) {
        for (const { key } of this.sql.exec('SELECT key FROM jobs WHERE sender = ?', sender).toArray()) {
          out.cancelled += n(`jobs WHERE key IN (?, ?) AND ${active}`, key, key + ':pub');
          this.sql.exec(`UPDATE jobs SET status = 'skipped', outcome = 'erased', target = NULL, updated_at = ?
            WHERE key IN (?, ?) AND ${active}`, now, key, key + ':pub');
          this.sql.exec('UPDATE jobs SET target = NULL WHERE key = ?', key + ':pub');
        }
        out.unlinked = n('jobs WHERE sender = ?', sender);
        out.cooldowns = n('cooldowns WHERE sender = ?', sender);
        out.daily_caps = n('sender_day WHERE sender = ?', sender);
        this.sql.exec('UPDATE jobs SET sender = NULL, target = NULL WHERE sender = ?', sender);
        this.sql.exec('DELETE FROM cooldowns WHERE sender = ?', sender);
        this.sql.exec('DELETE FROM sender_day WHERE sender = ?', sender);
      } else {
        out.cancelled = n(`jobs WHERE ${active}`);
        out.unlinked = n('jobs WHERE sender IS NOT NULL OR target IS NOT NULL');
        out.cooldowns = n('cooldowns');
        out.daily_caps = n('sender_day');
        this.sql.exec(`UPDATE jobs SET status = 'skipped', outcome = 'erased', updated_at = ? WHERE ${active}`, now);
        this.sql.exec('UPDATE jobs SET sender = NULL, target = NULL WHERE sender IS NOT NULL OR target IS NOT NULL');
        this.sql.exec('DELETE FROM cooldowns');
        this.sql.exec('DELETE FROM sender_day');
      }
    });
    log('erased', { reason: out.scope, purged: out.cancelled + out.unlinked + out.cooldowns + out.daily_caps }, 'warn');
    return out;
  }

  /**
   * Instagram username → the id Instagram gives that person for this account, via the conversations they started
   * (a deletion request arrives by DM, so the conversation exists). Read-only; at most 10 pages of 50.
   */
  async findSender(username) {
    const tok = await this.token();
    if (!this.tokenUsable(tok, Date.now())) return { ok: false, code: 'token_unusable' };
    const wanted = String(username || '').toLowerCase();
    const env = this.env;
    const igId = /^[0-9]{5,40}$/.test(String(env.IG_USER_ID || '')) ? String(env.IG_USER_ID) : 'me';
    let url = `https://${env.GRAPH_HOST}/${env.GRAPH_VERSION}/${igId}/conversations?platform=instagram&fields=participants&limit=50`;
    for (let page = 0; page < 10 && url; page++) {
      let res, body = null;
      try {
        res = await fetch(url, { headers: { authorization: `Bearer ${tok.value}` }, signal: AbortSignal.timeout(LIMITS.SEND_TIMEOUT_MS) });
        body = await res.json();
      } catch (e) { return { ok: false, code: 'network' }; }
      if (!res.ok) return { ok: false, code: classifyGraph(res.status, body).code };
      for (const conv of (body && Array.isArray(body.data) ? body.data : [])) {
        const people = conv.participants && Array.isArray(conv.participants.data) ? conv.participants.data : [];
        const hit = people.find((p) => String(p.username || '').toLowerCase() === wanted && /^[0-9]{5,30}$/.test(String(p.id || '')));
        if (hit) return { ok: true, id: String(hit.id) };
      }
      const next = body && body.paging && body.paging.next;
      url = typeof next === 'string' && next.startsWith(`https://${env.GRAPH_HOST}/`) ? next : null;
    }
    return { ok: false, code: 'not_found' };
  }

  /** Daily (cron): refresh the Instagram token when due, report how long it has left, purge, and wake the queue. */
  async refreshToken() {
    const env = this.env;
    const now = Date.now();
    this.purge(now);
    const out = { ok: true, status: 'not_applicable', days_left: null };
    if (env.GRAPH_HOST !== 'graph.instagram.com') {
      out.status = 'not_applicable';
    } else {
      let tok = await this.token();
      if (!tok || !tok.value) {
        out.status = 'no_token';
        log('token_status', { status: 'no_token' }, 'warn');
      } else {
        const age = tok.obtained_at ? now - tok.obtained_at : null;
        const left = tok.expires_at ? tok.expires_at - now : null;
        if (left !== null && left <= 0 && tok.status === 'ok') {
          this.sql.exec("UPDATE token SET status = 'expired', updated_at = ? WHERE id = 1", now);
          tok = Object.assign({}, tok, this.one('SELECT status FROM token WHERE id = 1'));
          await this.alertOnce('token_expired');
        }
        const due = tok.status === 'ok' && (age === null || age >= LIMITS.TOKEN_REFRESH_AGE_MS || (left !== null && left <= LIMITS.TOKEN_REFRESH_LEFT_MS)) &&
          !(age !== null && age < LIMITS.TOKEN_MIN_AGE_MS);
        if (due) {
          const r = await this.refreshCall(tok.value);
          if (r.ok) {
            this.sql.exec("UPDATE token SET value = ?, obtained_at = ?, expires_at = ?, status = 'ok', updated_at = ? WHERE id = 1",
              await sealToken(env.META_APP_SECRET, r.token), now, now + r.expiresIn * 1000, now);
            log('token_refreshed', { days_left: Math.floor(r.expiresIn / 86400) });
          } else if (r.cls === 'auth') {
            this.sql.exec("UPDATE token SET status = 'invalid', updated_at = ? WHERE id = 1", now);
            log('token_invalid', { code: r.code }, 'error');
            await this.alertOnce('token_invalid');
          } else {
            log('token_refresh_failed', { code: r.code }, 'warn');
          }
          tok = Object.assign({}, tok, this.one('SELECT status, obtained_at, expires_at FROM token WHERE id = 1'));
        }
        out.status = tok.status;
        out.days_left = tok.expires_at ? Math.floor((tok.expires_at - now) / DAY) : null;
        const level = tok.status !== 'ok' ? 'error' : out.days_left !== null && out.days_left <= LIMITS.TOKEN_WARN_DAYS ? 'warn' : 'info';
        log('token_status', { status: tok.status, days_left: out.days_left === null ? -1 : out.days_left }, level);
      }
    }
    // 'sending' too: a run that died mid-send is recovered by the next alarm, even if nothing else wakes the queue.
    const open = this.one("SELECT COUNT(*) AS n FROM jobs WHERE status IN ('pending', 'sending')").n;
    if (open) await this.wake(now);
    return out;
  }

  async refreshCall(token) {
    // Documented form: GET /refresh_access_token?grant_type=ig_refresh_token&access_token=... (the URL is never logged).
    const url = `https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(token)}`;
    let res;
    try { res = await fetch(url, { method: 'GET', signal: AbortSignal.timeout(LIMITS.SEND_TIMEOUT_MS) }); }
    catch (e) { return { ok: false, cls: 'ambiguous', code: 'network' }; }
    let body = null;
    try { body = await res.json(); } catch (e) { body = null; }
    if (res.ok && body && typeof body.access_token === 'string' && body.access_token.length > 20 && Number(body.expires_in) > 0) {
      return { ok: true, token: body.access_token, expiresIn: Number(body.expires_in) };
    }
    const c = classifyGraph(res.status, body);
    return { ok: false, cls: c.cls, code: c.code === 'ok' ? 'bad_response' : c.code };
  }

  async health() {
    const now = Date.now();
    const tok = this.one('SELECT status, obtained_at, expires_at FROM token WHERE id = 1');
    const count = (where, ...a) => this.one(`SELECT COUNT(*) AS n FROM jobs WHERE ${where}`, ...a).n;
    return {
      jurisdiction: (this.ctx.id && this.ctx.id.jurisdiction) || 'none',
      token: tok ? { status: tok.status, days_left: tok.expires_at ? Math.floor((tok.expires_at - now) / DAY) : null,
        refreshed: Boolean(tok.obtained_at) } : { status: 'not_loaded' },
      queue: { pending: count("status = 'pending'"), sending: count("status = 'sending'"),
        sent_24h: count("status = 'sent' AND updated_at > ?", now - DAY), failed_24h: count("status = 'failed' AND updated_at > ?", now - DAY),
        unknown_24h: count("status = 'unknown' AND updated_at > ?", now - DAY) },
      today: this.sql.exec('SELECT rule_id AS rule, trigger, outcome, n FROM stats WHERE day = ?', dayKey(now)).toArray(),
      alerts: this.alerts(tok, now),
    };
  }
}

AccountAgent.prototype.alerts = function alerts(tok, now) {
  const out = [];
  const host = this.env.GRAPH_HOST;
  if (!tok) out.push({ code: 'token_missing' });
  else if (tok.status === 'invalid') out.push({ code: 'token_invalid' });
  else if (tok.status === 'expired' || (tok.expires_at && tok.expires_at <= now)) out.push({ code: 'token_expired' });
  else if (host === 'graph.instagram.com' && tok.expires_at && tok.expires_at - now <= LIMITS.TOKEN_WARN_DAYS * DAY) {
    out.push({ code: 'token_expiring', n: Math.floor((tok.expires_at - now) / DAY) });
  }
  const failed = this.sql.exec("SELECT outcome, COUNT(*) AS n FROM jobs WHERE status = 'failed' AND updated_at > ? GROUP BY outcome", now - DAY).toArray();
  const nf = failed.reduce((a, r) => a + r.n, 0);
  if (nf) out.push({ code: 'failed', n: nf, codes: failed.map((r) => `${r.outcome}×${r.n}`).join(', ').slice(0, 200) });
  const unknown = this.one("SELECT COUNT(*) AS n FROM jobs WHERE status = 'unknown' AND updated_at > ?", now - DAY).n;
  if (unknown) out.push({ code: 'unknown', n: unknown });
  const stuck = this.one("SELECT COUNT(*) AS n FROM jobs WHERE status IN ('pending', 'sending') AND created_at < ?", now - LIMITS.STUCK_MS).n;
  if (stuck && this.env.REPLIES !== 'off') out.push({ code: 'stuck', n: stuck });
  return out;
};

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json' } });
}
