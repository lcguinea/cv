# meta-dm: deployment and Instagram integration test (procedure)

Nothing here has been run against Meta or Cloudflare. Every step marked **[approval]** is an external change and
needs Luis's explicit go-ahead at that moment. Each phase starts only if the previous one passed. ManyChat stays
connected throughout (its only automation, "Instagram Default Reply", is stopped; it does not answer TRAMPA).

## 0. State (03-12-2026)

| Item | State |
|---|---|
| Git | branch `feat/la-trampa-del-streaming`, HEAD `ed2e0b9` (funnel commits 3b930d7 + ed2e0b9, local, not pushed); meta-dm untracked |
| Tests | 48 scenarios + static checks green; real workerd runtime 15/15 on the latest code (12 original checks + targeted erasure, pending/in-flight erasure, EU fail-closed) |
| `wrangler deploy --dry-run` | OK: 53 KiB, binding `ACCOUNTS` (AccountAgent), 10 vars, logging config accepted, no secrets |
| Business portfolio "Luis Guinea" | not created (existing: "Perspectiva Medio", "A Destiempo": not to be used) |
| Meta app "Luis Guinea DMs" | not created (existing apps of Aeon Athletics, Santo Chilaquil, Moctezuma Music Group: not to be used) |
| Privacy and deletion pages | drafts in `site/instagram/`, not published; needed before App Review / Live, not for the development-mode tests |
| Landing `luisguinea.com/la-trampa-del-streaming/` | funnel work, `PUBLISHED = False`; must answer 200 before the rule is enabled (the reply links there) |

## 1. Meta: portfolio and app (Luis in Chrome; he accepts every term himself)

1. **[approval]** business.facebook.com → portfolio menu (top left) → *Create a business portfolio*:
   name **Luis Guinea**, first/last name Luis Carlos Guinea Moctezuma, business email of Luis's choice → Create.
   The new portfolio is selected afterwards; check the name at the top before continuing.
2. **[approval]** developers.facebook.com/apps/creation:
   - *App details*: app name **Luis Guinea DMs**, contact email of Luis's choice.
   - *Use cases*: **Manage messaging & content on Instagram** (Instagram API with Instagram Login). Nothing else.
   - *Business*: **Luis Guinea**. Never Aeon Athletics, Santo Chilaquil or Moctezuma Music Group.
   - *Requirements / Overview*: read, then Luis clicks *Create app* (accepts Meta Platform Terms and Developer Policies).
3. App settings → Basic: category, icon. App Secret → straight into step 3.5 below (never into chat, files or screenshots).
   Privacy Policy URL and User Data Deletion URL: filled in once the pages are published (step 7).
4. Use case → Customize → *API setup with Instagram login*: add @soyluisguinea (professional account, public).
   App roles → Roles → add the test Instagram account as **Instagram Tester**; accept the invitation from that account
   (Instagram → Settings → Apps and websites → Tester invites).

## 2. Telegram bot (dedicated, alerts only)

1. Luis, in Telegram: @BotFather → `/newbot` → name "Luis Guinea DMs avisos", username e.g. `luisguinea_dms_bot`.
   BotFather shows the token: copy it, don't paste it anywhere but the script below or the password manager.
2. @BotFather → `/setjoingroups` → choose the bot → **Disable** (nobody can add it to a group).
   `/setprivacy` → **Enable**. Optional: `/setdescription` "Avisos técnicos de Luis Guinea DMs".
3. `cd workers/meta-dm && bash scripts/telegram-setup.sh` — asks for the token hidden, checks it with `getMe`, asks
   Luis to send `/start` to the bot, finds the chat id, prints only `@bot` and the last 3 digits. Saves nothing.
4. After the deploy is authorised: `bash scripts/telegram-setup.sh --save` (stores both secrets) and
   `bash scripts/admin.sh test-alert` → one message "Prueba de avisos…" in Telegram.
   If the token ever leaks: @BotFather → `/revoke`, then repeat 3–4.

## 3. First deployment, switched off

### Exactly what gets created

| | |
|---|---|
| Cloudflare account | **"Lcguinea@gmail.com's Account"** (id …3c69, the one already used by `luisguinea-stripe-relay`), Workers **Free** plan |
| Worker | `luisguinea-meta-dm`, URL `https://luisguinea-meta-dm.<account subdomain>.workers.dev` (no custom domain, no route on luisguinea.com) |
| Durable Object class | `AccountAgent`, SQLite storage (migration `v1`), one object per Instagram account, **EU jurisdiction** |
| Cron Trigger | `17 4 * * *` (daily 04:17 UTC: token refresh, purge, daily digest) |
| Observability | Workers Logs on (only the Worker's own lines), invocation logs off, traces off |
| Variables | `REPLIES = "off"`, `ALLOWLIST = ""`, `IG_USER_ID = "<id of @soyluisguinea>"`, `PAGE_ID = ""`, `MAX_PER_SENDER_DAY = "3"`, `DM_AMBIGUOUS_RETRY = "off"`, `DO_JURISDICTION = "eu"`, `APPSECRET_PROOF = "off"`, `GRAPH_HOST = "graph.instagram.com"`, `GRAPH_VERSION = "v27.0"` |
| Rules | `guia-trampa` with `enabled: false` (shipped in the code) |
| Secrets | `META_APP_SECRET`, `META_VERIFY_TOKEN`, `HEALTH_TOKEN`, `ADMIN_TOKEN`; later `IG_ACCESS_TOKEN`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` |

### Cost

0 €/month on Workers Free, which covers it with room to spare:
- Workers: 100,000 requests/day.
- Durable Objects (SQLite): 100,000 requests/day, 13,000 GB-s/day, 5 M rows read and 100,000 written/day, 5 GB.
- Workers Logs: 200,000 events/day, 3-day retention.

Expected use is a few hundred requests a day. Cron Triggers carry no separate charge.

If a free quota runs out, the extra operations fail until 00:00 UTC. The Free plan does not bill overage. Meta then
retries webhooks for up to 36 h.

Open point: Cloudflare's docs don't say whether the EU jurisdiction is available on Free. The first deploy will tell
(step 3.7). If it is not, the Worker fails closed and stores nothing, and Luis chooses among the alternatives listed
there.

### Steps

Deployed only from the approved commit, never from the working tree:

1. **[approval]** One-line commit setting `IG_USER_ID = "<id of @soyluisguinea>"` in `wrangler.toml` (the id is shown
   in *API setup with Instagram login*, step 1.4; it is not secret). Everything else stays as committed.
2. Export exactly that commit and deploy from the export:
   ```
   C=$(git rev-parse HEAD); D=$(mktemp -d); git archive "$C" workers/meta-dm | tar -x -C "$D"
   cd "$D/workers/meta-dm" && npx wrangler@4.170.0 deploy --dry-run   # same bindings/vars as in the table above
   ```
3. **[approval]** `npx wrangler@4.170.0 login` → `npx wrangler@4.170.0 whoami` must show the account above.
4. **[approval]** `npx wrangler@4.170.0 deploy` (from `$D/workers/meta-dm`), message `meta-dm <commit>`. Expected output:
   the bindings above and `schedule: 17 4 * * *`. Without secrets every route answers 500 "not configured" (fails
   closed), so the Worker is inert until step 5. Afterwards `rm -rf "$D"`.
5. Secrets, each generated in the password manager (random, ≥ 32 characters) and pasted into the hidden prompt of
   `npx wrangler secret put <NAME>`: `META_VERIFY_TOKEN`, `HEALTH_TOKEN`, `ADMIN_TOKEN` (different from
   `HEALTH_TOKEN`), then `META_APP_SECRET` (copied from App settings → Basic). They are never typed in chat or files.
6. Checks (no message can be sent: no Instagram token yet, replies off, rule disabled):
   - `/meta/health` with `HEALTH_TOKEN` → `"replies": "off"`, alert `token_missing`.
   - handshake with a wrong token → 403; unsigned POST → 401; `/meta/admin/erase` with `HEALTH_TOKEN` → 401.
   - Cloudflare dashboard → Workers → luisguinea-meta-dm: Durable Object namespace present, cron present.
7. **EU jurisdiction verification** (stop here if any item fails):
   - `/meta/health` → `"jurisdiction": "eu"`. This value is not the configuration: it is `ctx.id.jurisdiction`, which
     the runtime reports from inside the object for the object's own id ("returns the jurisdiction the ID is
     restricted to", Durable Objects ID API). A Durable Object created outside a jurisdiction reports `none`.
   - Cloudflare documents jurisdictions as a hard constraint on where the object runs and persists data (location
     hints, by contrast, are best effort). Cloudflare publishes no way to observe an object's data centre: no dashboard
     field and no documented analytics dimension. Optional extra evidence: GraphQL introspection of the Durable
     Objects datasets for a location field, with a read-only Analytics API token Luis creates and deletes after use.
   - If the request fails instead (Worker logs `worker_error` / `jurisdiction_unavailable`, or any other error from
     `jurisdiction("eu")`): nothing has been stored (fail closed). **Stop** and decide among the alternatives below.
     The plan is not upgraded and residency is not disabled without Luis's decision.

| If EU jurisdiction is unavailable on Free | Effect |
|---|---|
| A. Workers Paid (5 US$/month), same code | Jurisdictions documented for Durable Objects; requires Luis to change plan |
| B. Keep the Worker stateless on Cloudflare and store the queue in an EU database Luis already runs (e.g. a Supabase project in an EU region) | Architectural change (new storage layer, new tests); keeps 0 € on Cloudflare |
| C. Run the same code on an EU host with a workerd-compatible runtime (self-hosted) | Operational burden: uptime, TLS, updates |
| D. Do not deploy; keep ManyChat as is | No change |

### Rollback (any phase)

| Need | Action |
|---|---|
| Stop all replies now | `REPLIES = "off"` + `npx wrangler deploy` (queued replies stop too: kill switch), or rule `enabled: false` |
| Stop deliveries | Meta app → Webhooks → unsubscribe; or turn off the account's webhook subscription |
| Erase temporary data | `bash scripts/admin.sh erase --all` |
| Go back to the previous version | `npx wrangler rollback` (Durable Object data stays) |
| Remove everything | `npx wrangler delete luisguinea-meta-dm` (Worker, Durable Objects and their data, cron) |
| Revoke Instagram access | Instagram → Settings → Apps and websites → remove "Luis Guinea DMs" |
| Revoke Telegram | @BotFather → `/revoke` |

## 4. Instagram token and webhook

1. *API setup with Instagram login* → *Generate token* for @soyluisguinea (scopes `instagram_business_basic`,
   `instagram_business_manage_messages`, `instagram_business_manage_comments`) → `npx wrangler secret put IG_ACCESS_TOKEN`.
   Health → `token.status: ok`.
2. **[approval]** Webhooks (Instagram): callback `https://<worker>/meta/webhook`, verify token = the one from step 3.5 →
   *Verify and save* → subscribe `messages`, `messaging_postbacks`, `comments`.
3. **[approval]** In *API setup with Instagram login*, turn on webhook subscription for @soyluisguinea.
4. Telegram: step 2.4.

## 5. Controlled integration tests (development mode; real messages only to the test account)

Prerequisite for T4 onwards: the landing answers 200 (the reply links to it).

| # | Phase / setting | Action (from the test account unless said) | Expected and where to look |
|---|---|---|---|
| T1 | `REPLIES = "off"` | DM "TRAMPA" | Logs: `webhook` `items 1, matched 0` (rule disabled) — delivery and signature work end to end; nothing sent |
| T2 | off, **[approval]** rule `enabled: true` + deploy | DM "TRAMPA"; comment "#trampa" | Logs: `matched 1, held 1` each; nothing sent (proves keyword matching on real payloads) |
| T3 | off | Luis: `bash scripts/admin.sh test-alert` | One Telegram message; health `alerts: []` |
| T4 | **[approval]** `REPLIES = "allowlist"`, `ALLOWLIST = "<test IGSID>"` + deploy (IGSID: from the test account's conversation, `GET /me/conversations?platform=instagram&fields=participants` run by Luis) | DM "trampa" | One DM: approved text + `…?utm_source=instagram&utm_medium=dm&utm_campaign=trampa-wrapped-2026`; health `sent_24h 1` |
| T5 | allowlist | DM "TRAMPA" again | Nothing (`cooldown`) |
| T6 | allowlist | Comment "#TRAMPA" on a post | Private reply (`utm_medium=comment`), public reply "Te la he mandado por mensaje directo 📩"... unless T4's cooldown still applies (same person + rule for 24 h): run T6 the next day or after `admin.sh erase --sender-id <test IGSID>` |
| T7 | allowlist | Comments "trampas", "la trampa del streaming" | "trampas": nothing; the other: reply only if not in cooldown |
| T8 | allowlist | A second account of Luis's **without any role on the app** writes "TRAMPA" by DM and by comment | Logs: `webhook` with `items 1, matched 1, held 1` for each → Meta delivers webhooks for people without a role (Standard Access) and the allowlist holds them; nothing is sent |
| T9 | allowlist | Luis: `admin.sh erase --username <test account>` | Response `scope person`; the next "trampa" from the test account is answered again (cooldown erased); a replayed request → 409 |
| T10 | **[approval]** allowlist + that no-role account's IGSID added to `ALLOWLIST` (still a closed list; `REPLIES` never `live`) + deploy | The no-role account writes "TRAMPA" by DM, then comments | Records whether Meta **accepts the reply** to someone without a role before App Review: sent → `sent_24h` grows; refused → `failed` with a Graph code (e.g. permission error) in health/Telegram. Either result is recorded; then remove the id from `ALLOWLIST` and deploy. If T8 showed no webhook at all, skip T10: Advanced Access is required first |
| T11 | any | Wait for the first 04:17 UTC cron at least 24 h after generating the token | Logs `token_refreshed`; health `refreshed: true`, `days_left` ≈ 60. A refresh refused because the token is < 24 h old shows `token_refresh_failed` and is retried the next day |
| T12 | any | Next morning | Telegram digest only if something needs attention (token ≤ 10 days, failures, uncertain sends, stuck queue); otherwise silence |

Pass criteria: T1–T9, T11 as expected; T10 recorded either way. `REPLIES = "live"` is never used before step 6. Anything else → `REPLIES = "off"` and review.

## 6. Go live (later, separate authorisations)

1. **[approval]** Publish the privacy and deletion pages (step 7) and put their URLs in App settings → Basic.
2. **[approval]** Business Verification of "Luis Guinea" (Security Centre → Start verification; sole trader: a
   government-issued document in Luis's name, e.g. the AEAT *certificado de situación censal*; bank statement or utility
   bill for address/phone; cover data Meta doesn't need), App Review for `instagram_business_manage_messages` and
   `instagram_business_manage_comments` (screencast of T4–T6), app mode **Live**.
3. **[approval]** `REPLIES = "live"`, deploy; watch health and Telegram for 48 h.
4. ManyChat stays connected (Luis's decision). Its default reply is stopped; if any ManyChat automation is ever turned
   on for the same keyword, two DMs would go out.

## 7. Privacy pages on luisguinea.com (coordination with the funnel work)

- Drafts: `site/instagram/privacidad/index.html`, `site/instagram/borrar-datos/index.html` (ES/EN).
- Minimum legal information needed from Luis (GDPR art. 13.1.a): a privacy contact email. NIF and address are already
  public in §1 of `/formacion/condiciones/` (LSSI art. 10); the drafts link there unless Luis prefers to repeat them.
- Publication belongs to the site build (`tools/build_site.py`, allowlist of pages; Trampa pages gated by
  `tools/trampa_content.PUBLISHED`), owned by the funnel work: the two pages move to `instagram/…` at the repository
  root and are added to the allowlist there, in a commit authorised by Luis. Nothing is published from this side.
- Before publishing: fill the placeholders, remove the draft banner and `noindex`, confirm `"jurisdiction": "eu"` in
  health (the pages say data is stored in the EU), bump the version.

## Residual risks to accept

- No exactly-once delivery: Meta's Send API has no idempotency key. `DM_AMBIGUOUS_RETRY = "off"` (Luis's decision): a DM
  with an unknown outcome is not resent (may be lost, never duplicated). Private replies are retried (one per comment
  by Meta's rule); public replies never.
- If ManyChat is reactivated for the same keyword, people get two replies.
- The EU jurisdiction on the Free plan is unconfirmed until the first deploy (fails closed if unavailable).
- Workers Logs keep the Worker's own lines for 3 days on Cloudflare (no ids or texts).
- Deletion on request, verified in the scenarios and on workerd (pending retry cancelled; erasure during an in-flight
  private reply → no public reply). Limits:
  - A reply already handed to Meta cannot be recalled; it reaches the person.
  - `--username` finds people through their DM conversation with @soyluisguinea (most recent 500 conversations).
    Someone who only commented and asks by email cannot be found by username: ask them to send a DM, or use
    `--sender-id` if known, or `--all`.
  - The keyed hash of each message id stays up to 7 days with no link to the person (by design, against duplicates).
  - The conversation itself in Luis's Instagram inbox is Meta's/Instagram's data, not this app's: deleting it there is
    a manual step in the Instagram app if the person asks.
