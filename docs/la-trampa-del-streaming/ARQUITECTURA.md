# La Trampa del Streaming: pre-launch architecture (Mission 001)

Status legend: **implemented** (code exists, tested locally) · **staged** (ready, needs the author's action) ·
**proposed** (needs approval) · **verified in production** (none yet).

## 1. What already existed (audit, 2026-12-02)

| Area | Finding | Used |
|---|---|---|
| Hosting | `luisguinea.com` = GitHub Pages (repo `lcguinea/cv`, **public**), DNS at GoDaddy (domaincontrol.com), deploy by GitHub Actions on push to `main` | yes |
| Build | `tools/build_site.py` copies an explicit allowlist; unlisted files never ship; publication gates per feature | yes (new gate) |
| Backend | Apps Script web app for bookings/billing (`apps-script/`), POST text/plain, MailApp, LockService, hashed tokens in URL fragments | pattern reused, separate project |
| Database | Google Sheets (billing ledger); no SQL database | yes (private Sheet) |
| Email | MailApp from the owner's Google account; **no mailbox on the domain** (no MX records); no ESP | yes, for transactional mail |
| Analytics | **none** («El sitio no tiene analíticas») | first-party anonymous counters |
| Design system | `BRAND.md`, self-hosted Instrument Serif, Inter, IBM Plex Mono (OFL) | yes |
| Other | Cloudflare worker for Stripe webhooks; Vercel and Supabase accounts exist but are not used by the site | no |

## 2. Decision: minimum viable funnel on existing infrastructure

No new provider, no recurring cost. Static pages on GitHub Pages + a new, isolated Apps Script web app + a private
Google Sheet + MailApp. Brevo (or another ESP) only when there is a newsletter to send and the author approves it;
`exportarLectores()` prepares the list. Manychat only if the author approves the cost (see `INSTAGRAM.md` in Drive).

## 3. Components

| Path | Role | Status |
|---|---|---|
| `la-trampa-del-streaming/index.html` | landing: hero, positioning, book, guide + form, author, FAQ, privacy summary | implemented |
| `la-trampa-del-streaming/guia/` | email confirmation, guide download, optional early-reader opt-in | implemented |
| `la-trampa-del-streaming/baja/` | unsubscribe and erasure | implemented |
| `la-trampa-del-streaming/privacidad/` | privacy policy **draft** | proposed |
| `css/trampa.css`, `js/trampa.js` | book styles (own palette) and behaviour; no effect on other pages | implemented |
| `assets/images/trampa-10-metricas-*` | cover, spreads and link preview of the first edition (Mission 009); derived copies, the frozen files are untouched | implemented; **published only after image-rights clearance** (`trampa_content.RIGHTS_PENDING`) |
| `assets/images/moctezuma-music-logo-negativo.png`, `fonts/newsreader-*`, `fonts/montserrat-*` | official logo (byte-identical, SHA-256 tested) and OFL font subsets of the guide's typefaces | implemented |
| `apps-script-trampa/` | backend (see its README) | implemented, staged for deployment |
| `tools/trampa_content.py` | publication gate, `PUBLISHED = False` | implemented |
| `tools/trampa_dev_server.js` | local preview with working funnel and captured mail | implemented |
| `tools/trampa_build_guide.mjs` | guide PDF from editable HTML | implemented |
| Guide source (HTML) + PDF, cover proposal | kept **out of this public repository** (unreleased editorial material; the PDF would bypass the email gate). Canonical copies: Drive `Prelanzamiento/09_Paquete_de_aprobacion_M002/` | implemented, pending approval |
| `tests/test_trampa.py`, `tests/support/trampa_*.js` | 14 tests + 22 backend scenarios | implemented |

Unrelated site sections were not modified. Only `tools/build_site.py` gained the gate (4 lines).

## 4. Data and privacy

- Requested resource and promotional communication are separate: the guide never requires the opt-in; the opt-in
  checkbox is unticked, optional and only activates after email confirmation (double opt-in), or by an explicit
  second consent on the guide page reached from a verified mailbox.
- Consent log with text version (`lectores-2026-12-02-v1`), timestamp, purpose and legal basis.
- Same answer for known and unknown addresses; per-address mail limits (3/day, 2 min apart); global hourly limits;
  honeypot; idempotent `requestId`; LockService for every write.
- Unconfirmed requests are erased after 30 days. Erasure keeps only an id and dates as proof of withdrawal.
- Analytics: day + event name + UTM. No email, name, IP, user agent, cookie or device storage. The browser sends
  nothing else (tested).
- Secrets only in Script Properties. The repository is public: tests reject secrets, deployment URLs (until
  publication) and real addresses in the backend code.
- Default `MAIL_MODE=allowlist`: no test can email a real person.

## 5. Funnel events

| Event | Source | Meaning |
|---|---|---|
| `landing_view` | browser | landing page loaded (page views, not unique visitors) |
| `cta_primary_click` / `cta_secondary_click` | browser | hero CTA clicks |
| `guide_request` / `guide_request_repeat` | server | first / repeated valid request per address |
| `email_confirmed` | server | first confirmation per address |
| `guide_delivered` | server | guide mail actually sent |
| `guide_access` | server | guide link opened (each access) |
| `early_reader_subscribed` | server | early-reader consent confirmed |
| `unsubscribe` / `erase` | server | withdrawal / erasure |

UTM convention for the campaign: `utm_source=instagram`, `utm_medium=dm|bio|story`, `utm_campaign=trampa-wrapped-2026`,
`utm_content=reel01`. Report: `Informe` sheet (rates: request/view, confirmation/request, early reader/confirmed).
No targets until there is a baseline (bible §8).

## 6. Prepared for later

Reserved paths under the same prefix, not built: `articulos/`, `recursos/`, `reserva/` (pre-orders), `comprar/`.
The gate, stylesheet and header are shared, so each is one page plus one line in `trampa_content.PAGES`.
Sales/pre-orders could reuse the existing Stripe integration pattern of `apps-script/Billing.gs` once a price,
format and publisher decision exist.

## 7. Limits to know

- MailApp quota: 100 recipients/day on gmail.com (≈30–45 new readers/day), 1,500 on Workspace.
- Apps Script web apps answer every error with HTTP 200 (`ok:false`), as in the bookings backend.
- `landing_view` counts page loads; ad blockers or failed requests can undercount.
- Gmail sender is the deploying account; there is no `@luisguinea.com` mailbox.


## 8. Mission 009 (2026-12-03): launch integration

- **Identity.** The book pages now use the approved Moctezuma Music editorial system of the guide (Mission 008, D54–D56):
  night hero with the cover, white reading sections, Newsreader + Montserrat, navy `#002E82` / blue `#76AADB`. Only
  `/la-trampa-del-streaming/` pages and `css/trampa.css` changed; the rest of the site is untouched (build artifact
  identical while unpublished).
- **Four documents.** A4 edition, mobile edition, printable and fillable worksheets, from the frozen release package.
  The backend stores four Drive file ids (Script Properties) and hands out one download link per verified request
  (`op:download`). Links never appear in pages or mails. Events `download_a4|movil|imprimir|rellenable` count
  download *requests*; completion cannot be observed.
- **Access policy.** Confirmation links: 48 h. Personal download link: `ACCESS_DAYS` (365) from the last confirmation,
  renewed by asking again; erasure revokes it at once. Per-reader limit `MAX_DOWNLOADS_PER_HOUR` (20).
- **What this protects and what it does not.** It keeps the files out of the public repository, out of search engines
  and away from anyone who has not confirmed an address; it lets the author revoke all links at once (Drive sharing →
  Restricted) or one person's access (erasure). It does **not** stop a reader from forwarding the PDF or the Drive
  link they received; a Drive link stays valid until the file's sharing is changed or the file is replaced. The files
  are therefore **unlisted, not private** once shared by link.
- **Mission 010.** Mail through Brevo's transactional API on the permanently free plan (author: €0, no trials),
  from `luisguinea@moctezumamusic.com`; Brevo is only the delivery pipe (contacts, consent and analytics stay in the
  Sheet); key in Script Properties; sending pauses at 280/day (`daily_limit`). Manifest scopes `spreadsheets`,
  `script.scriptapp`, `script.external_request` (no Gmail/MailApp, no Drive). Fail-closed pilot gate
  `REGISTRATION=pilot`. Local pilot server `tools/trampa_pilot_server.js` (loopback only, allowlisted files only).
- **Rights gate.** `tools/trampa_content.RIGHTS_PENDING` lists the open image-rights items; a published build fails
  while it is not empty.
- **Analytics.** Server events added: `verification_failed`, `guide_delivery_failed`, the four `download_*`. The
  `Informe` sheet adds delivery success rate and A4/mobile preference. Per-person download counts are not stored.
- **UTM taxonomy:** Drive `17_Launch_Integration/10_Analytics/`. The Zernio links keep `trampa-wrapped-2026` with
  `utm_medium=comment|dm` (configuration frozen by the author).
