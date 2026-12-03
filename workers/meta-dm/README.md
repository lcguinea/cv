# meta-dm: Instagram auto-replies without ManyChat

Status: **not deployed, everything off** (`REPLIES = "off"`, rule `enabled: false`). Phase 0 (code-level production
readiness) was done on 02-12-2026; deployment and activation wait for Luis's explicit authorisation.

Someone comments or DMs **TRAMPA** (also `#TRAMPA`), and they get the guide link for La Trampa del Streaming
(approved texts in `rules.js`). The link carries UTMs (`utm_medium=comment` or `dm`) that the funnel in
`apps-script-trampa/` already accepts. Only Meta's official API is used.

## Architecture

```
Meta webhook ──► Worker (worker.js)                         ──► Durable Object per account (account.js, SQLite)
                 · X-Hub-Signature-256 over raw bytes            · atomic dedupe (hashed message/comment id)
                 · parse + match rules (lib.js, rules.js)        · cooldown per person+rule, daily cap per person
                 · off / allowlist / live                        · outbound queue, alarms, bounded retries
                 · 200 only after the hand-off is committed      · private-reply hourly limit (700 < Meta's 750)
                 · 500 otherwise → Meta retries 36 h             · token: stored, refreshed, expiry monitored
cron (daily) ──► refresh token, report days left, purge          · anonymous daily counters (rule/trigger/outcome)
GET /meta/health (Bearer HEALTH_TOKEN) ──► queue and token status, no ids or secrets
```

Why Durable Objects and not KV: KV is eventually consistent (up to 60 s or more), and its get-then-put races, as two
concurrent deliveries showed. A Durable Object is a single instance per account with transactional SQLite storage.
"Insert unless seen" runs in one synchronous transaction, so concurrent duplicates cannot both get through. SQLite
Durable Objects and Cron Triggers are included in the Workers **Free** plan.

## Delivery guarantees

| Situation | Behaviour |
|---|---|
| Same delivery, concurrent or repeated (Meta retries, batches) | Queued once (hashed `mid` / comment id); later copies count as `duplicate` |
| Burst (any size, up to Meta's 1,000 updates per delivery) | One Durable Object call per account; everything queued; sent at most 15 per alarm run (subrequest limit), never dropped |
| Throttling: HTTP 429, Graph codes 4, 17, 32, 341, 613 | Retried with backoff 30 s → 2 min → 10 min → 1 h → 6 h; failed after 5 attempts |
| Ambiguous: HTTP 5xx, Graph codes 1, 2, transient | Treated like a timeout (the message may have gone out): see the next row. `DM_AMBIGUOUS_RETRY = "on"` makes DMs retry too (duplicates possible) |
| Permanent error (window closed, bad request...) | Not retried; failed with the Graph code; the person's cooldown is released |
| Timeout, network error or crash mid-send | **DM / public reply: never resent** (`unknown`, at most once). **Private reply to a comment: retried**, because Meta accepts only one private reply per comment |
| Token invalid (190) or expired | Queue paused without using up attempts; immediate alert; replacing `IG_ACCESS_TOKEN` resumes it |
| Job older than Meta's window (DM 24 h, comment 7 days) | Dropped as `window_expired`, never sent late |
| `REPLIES = "off"` or a rule disabled while jobs are queued | Kill switch: queued jobs are not sent (paused / `rule_disabled`) |
| Same person, same rule within 24 h / more than 3 replies a day | `cooldown` / `sender_cap`, not sent (abuse protection; one person commenting 200 times gets one answer) |

## Privacy

- Message text is never stored or logged. Logs are JSON lines with counts, rule ids, outcomes and Graph error codes.
  A whitelist in `lib.js` makes it impossible to log ids or text.
- Ids are stored only as HMACs, except the reply target, which is erased the moment its job ends. Jobs are purged after
  7 days. Daily counters (rule, trigger, outcome) contain no personal data.
- The refreshed Instagram token lives only in the Durable Object, encrypted (AES-256-GCM, key derived with HKDF from
  `META_APP_SECRET`); an unreadable value raises `token_unreadable` and falls back to the `IG_ACCESS_TOKEN` secret.
- Deletion on request, targeted: `scripts/admin.sh erase --username <user>` (or `--sender-id`, or `--all`). It cancels the
  person's pending replies (and pending public replies to their comments, even if the erasure arrives mid-send), unlinks
  their jobs and deletes their cooldowns and daily caps. The keyed hash of each message id stays (≤ 7 days, no link to
  the person), so Meta re-deliveries are still recognised and never answered twice; hourly rate buckets stay too.
  Admin routes use their own `ADMIN_TOKEN` (≥ 32 chars, refused if equal to `HEALTH_TOKEN`), an explicit account id
  (only that account's Durable Object is touched), and a timestamp (± 5 min) plus a single-use nonce (replays → 409).
- Data residency: `DO_JURISDICTION = "eu"` keeps each account's Durable Object (queue, pseudonyms, encrypted token)
  running and stored in the EU. Fails closed: if the platform cannot honour it, the webhook answers 500 (Meta retries)
  and nothing is stored. workerd does not implement jurisdictions locally ("Jurisdiction restrictions are not
  implemented in workerd"), so local runtimes set it to `""`; production is verified with `/meta/health` →
  `"jurisdiction": "eu"`.
- Logs: only the Worker's own whitelisted lines. Automatic invocation logs (request URLs: the handshake carries the
  verify token) and traces (subrequest URLs: Telegram's bot token, the refresh call's access token) are disabled.
- No contact list: the email list stays in the funnel, with consent. See `PRIVACY.md` and the page drafts in
  `site/instagram/` (privacy policy and data deletion, ES/EN, not published).

## Administrator alerts

| Channel | What |
|---|---|
| Telegram (optional `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID`) | Immediately, at most once every 12 h per code: token invalid / expired / unreadable / missing, queue paused, definite send failure. Daily digest after the cron: token expiring in ≤ 10 days, failures, uncertain outcomes, stuck queue |
| `GET /meta/health` (Bearer `HEALTH_TOKEN`) | Same alerts in `alerts`, plus queue and token status per account |
| Workers Logs (`[observability]`) | Every event as a whitelisted JSON line (`warn`/`error` levels for the above) |

## Configuration

`wrangler.toml` holds the variables (with comments) and the Durable Object and cron declarations. Secrets go through
`npx wrangler secret put`: `META_APP_SECRET`, `META_VERIFY_TOKEN`, `IG_ACCESS_TOKEN` (bootstrap; the Durable Object
keeps and refreshes its own copy) and optionally `HEALTH_TOKEN`, `ADMIN_TOKEN`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`
(Telegram: `scripts/telegram-setup.sh`, which never prints or stores the token).
Step-by-step deployment and integration test: `DEPLOY.md`. `GRAPH_VERSION = v27.0` was checked against Meta's
changelogs (no breaking change v24 to v27 for the endpoints used; v23.0 is supported until 2027-10-08).

Integration testing (after deploy, with authorisation): `REPLIES = "allowlist"` and `ALLOWLIST = "<IGSID of your test
account>"`, rule `enabled: true`. Production: `REPLIES = "live"`.

Multi-account later: add the account id. Rules can be limited with `accounts: [...]`. Each account gets its own
Durable Object, queue and token. What's still missing for that phase is per-account token onboarding (Instagram Login
for each account) and the rules in a database edited from a panel. `rulesFor(env)` is the seam.

## Meta setup (summary; see the audit for details)

1. Business app (new, personal portfolio) → Instagram product → "API setup with Instagram login" → connect
   @soyluisguinea (professional, **public** account; a Creator account needs one Conversations API call first).
2. Long-lived token with `instagram_business_basic`, `instagram_business_manage_messages` and
   `instagram_business_manage_comments` → `wrangler secret put IG_ACCESS_TOKEN`.
3. Deploy, then Webhooks: callback `https://<worker>/meta/webhook`, the verify token; subscribe to `messages`,
   `messaging_postbacks` and `comments`; `POST /<IG_ID>/subscribed_apps`.
4. Production: app **Live**, **Advanced Access** (App Review) and **Business Verification**. Meta's docs say that
   comment webhooks require Advanced Access. For DMs from people without a role, Standard Access is not documented;
   check with a real test in development mode.

## Tests

`python3 -m unittest tests/test_meta_dm.py`: 48 scenarios with the Durable Object on real SQLite (`node:sqlite`, Node
22.5+), fake clock, fake Graph and fake Telegram, plus static checks (everything off, no secrets, platform
declarations, no token in logs).

Real Cloudflare runtime (03-12-2026, workerd from wrangler 4.170.0 through Miniflare, Graph and Telegram mocked at the
outbound service, state persisted on disk, run from a throwaway folder outside the repository): 12/12 checks passed —
signature and handshake; DM sent once by a real alarm; comment private + public reply; 20 concurrent copies of one
delivery → one send; burst of 40 in one delivery → all sent in bounded runs; DM 5xx not resent and comment 5xx retried
after backoff; runtime restart keeps queue, dedupe and alarm; crash mid-send → DM not resent after restart; scheduled
refresh stores the new token sealed and uses it; the SQLite files contain no ids, texts or tokens; logs contain none;
invalid-token alert reaches Telegram once. `wrangler deploy --dry-run` and `wrangler dev` with the real
`wrangler.toml` also passed (bindings, cron via `--test-scheduled`, health). Second pass (03-12, after the deletion and
residency changes): dry-run accepts the logging config (53 KiB); in `wrangler dev`, targeted/all erasure, replay → 409
and monitoring token on admin routes → 401 behave as in the scenarios; with `DO_JURISDICTION = "eu"` workerd refuses
("not implemented in workerd") and the Worker fails closed (500, nothing stored).
Third pass (03-12, final code): 15/15 on workerd — the 12 original checks plus targeted erasure (admin token only,
replay → 409, re-delivery still a duplicate, new request answered), erasure of a pending retry and during an in-flight
private reply (no retry, no public reply), and EU jurisdiction failing closed. It caught one defect, now fixed: on
Cloudflare `rowsWritten` also counts index updates, so the erasure counts are taken with `SELECT COUNT`.
