# apps-script-trampa: pre-launch funnel of La Trampa del Streaming

Backend of `/la-trampa-del-streaming/`. A **separate** Apps Script project from `apps-script/` (bookings and class
billing): a failure or deployment here cannot touch them. Not published with the site (`tools/build_site.py` only
copies its allowlist). Verified only with in-memory fakes (`tests/support/trampa_env.js`, 34 scenarios, including a fake
Brevo API) and with the real pages in headless Chromium against `tools/trampa_dev_server.js`. **Not yet deployed or
tested against Google or Brevo.**

**Pilot first.** `REGISTRATION` defaults to `pilot`: only the exact addresses in `MAIL_ALLOWLIST` can request the
guide; every other address gets `pilot_closed` and leaves no row, no consent record and no mail (only an anonymous
`pilot_rejected` count). Removing an address from the list also closes its existing links. `REGISTRATION=open` is the
public launch and needs its own authorisation.

## Flow

```
landing form ── POST {op:request} ──► record "pending" + verification mail (#confirmar=<id>.<secret>)
guia/#confirmar ── POST {op:confirm} ─► email verified → guide shown + guide mail (#acceso=…)
                                        → if the box was ticked: early reader (double opt-in) + welcome mail
guia/#acceso ──── POST {op:access} ──► counts the access, returns the available document keys (no links)
guia page ─────── POST {op:download, file} ─► verified download request → Drive download link of that one file
guia page ─────── POST {op:early_reader} (optional opt-in after the guide)
baja/#baja ────── POST {op:unsubscribe} | {op:erase, confirm:true}
landing ───────── POST {op:event, name, utm} (landing_view, cta_primary_click, cta_secondary_click; anonymous)
```

Same transport as the bookings backend: `POST` `text/plain`, no credentials, no preflight. Tokens travel in the URL
fragment and the page removes them from the address bar. Only `sha256` of the confirmation secret is stored; access
and unsubscribe tokens are `HMAC-SHA256(HMAC_SECRET, purpose:id)`, purpose-bound and revocable by rotating the secret.

## Storage: a private Google Sheet

| Sheet | Content |
|---|---|
| `Suscriptores` | one row per address: status, confirmation, early-reader state and consent version, guide delivery and access, unsubscribe/erasure dates, UTM of first request |
| `Consentimientos` | append-only log: timestamp, subscriber id, action, purpose, legal basis, text version (no address) |
| `Eventos` | one row per funnel event: day, event, UTM. No identifiers, no time of day |
| `Correos` | mail log: timestamp, subscriber id, kind, result (`sent`/`suppressed`/`failed`). No address |
| `Informe` | funnel per campaign, built by `actualizarInforme()` |

Every user string is written as text (leading apostrophe): no formula injection, no number coercion.

## Setup (owner, about 20 minutes; nothing here costs money)

1. Create a Google Sheet (private), e.g. «La Trampa del Streaming · Lectores». Copy its id.
2. The four files of the release package are already copied, hash-verified, to a dedicated Drive folder that holds
   nothing else (Mission 010). Leave the folder «Restricted». When the pilot is authorised, share each of the four
   files individually as «Anyone with the link · Viewer» (downloads allowed). **From then on they are unlisted, not
   private:** anyone holding a file's link can download it, with no sign-in, until its sharing is set back to
   «Restricted» or the file is replaced. Copy each file id (the part after `/d/` in its link).
3. Create a new Apps Script project (script.google.com), paste `Code.gs`; in Project Settings show the manifest and
   paste `appsscript.json`.
4. Script Properties:

| Property | Value |
|---|---|
| `SHEET_ID` | the Sheet id |
| `HMAC_SECRET` | 64 random hex chars (e.g. `openssl rand -hex 32`). Never in the repository |
| `FILE_A4_ID` | Drive file id of `Las-10-metricas_Luis-Guinea_edicion-digital-A4.pdf` |
| `FILE_MOVIL_ID` | Drive file id of `Las-10-metricas_Luis-Guinea_edicion-movil.pdf` |
| `FILE_IMPRIMIR_ID` | Drive file id of `Radiografia-mensual_hoja-para-imprimir.pdf` |
| `FILE_RELLENABLE_ID` | Drive file id of `Radiografia-mensual_hoja-rellenable.pdf` |
| | An empty id = that document is not offered. The guide counts as available when A4 or mobile is set. A malformed id is a configuration error (`not_configured`), never a link. The script has **no Drive permission**: it never opens Drive, it only hands out `https://drive.google.com/uc?export=download&id=<id>` after checking the reader's signed access link |
| `REGISTRATION` | `pilot` (default when absent: only exact `MAIL_ALLOWLIST` addresses may register) · `open` only after the public launch is authorised |
| `MAIL_MODE` | `allowlist` while testing; `live` only after approval (`off` stops all mail) |
| `MAIL_ALLOWLIST` | your own test addresses, comma separated. A `@domain` entry lets mail through but never authorises a pilot registration |
| `MAIL_TRANSPORT` | `brevo` (default) · `mailapp` (fallback: sends from the Google account; needs `script.send_mail` added to the manifest) |
| `SENDER_ADDRESS` | `luisguinea@moctezumamusic.com` (sender verified and domain authenticated in Brevo) |
| `BREVO_API_KEY` | Brevo › SMTP & API › API keys › a key named «trampa-apps-script» (`xkeysib-…`). **Secret: only here.** An SMTP key (`xsmtpsib-…`) is refused |
| `REPLY_TO` | optional reply address (default: replies go to `SENDER_ADDRESS`, the Zoho mailbox) |
| `MAX_MAILS_PER_DAY` | global cap on sends per day, default 280 (Brevo Free allows 300). At the cap sending **pauses** until the next day: the form answers `daily_limit`; nothing is ever paid |
| optional | `CONFIRM_HOURS` 48 · `ACCESS_DAYS` 365 (validity of the personal download link from the last confirmation; 0 = no expiry; asking again renews it) · `MAX_DOWNLOADS_PER_HOUR` 20 (per reader) · `MAX_MAILS_PER_ADDRESS_DAY` 3 · `MIN_MINUTES_BETWEEN_MAILS` 2 · `MAX_REQUESTS_PER_HOUR` 120 · `MAX_EVENTS_PER_HOUR` 3000 · `PENDING_RETENTION_DAYS` 30 |

5. Run `configurar()` once from the editor and accept the permissions (Sheets, triggers, connect to an external
   service: the Brevo API). Then run `verificarConfiguracion()`: it reports every setting as present/valid without
   showing any secret or address. `enviarPruebaA('<pilot address>')` sends one test mail, only to an exact allowlisted
   address. It creates
   the sheets and a daily `mantenimiento()` trigger (04:00 Madrid: purges unconfirmed requests after 30 days and
   refreshes the report).
6. Deploy → New deployment → Web app → Execute as **Me**, access **Anyone**. Copy the `/exec` URL.
7. Put that URL in `<meta name="trampa-api" content="…">` of the three pages that have it (landing, `guia/`, `baja/`).
8. Test with your own addresses in `allowlist` mode (see `docs/la-trampa-del-streaming/ACTIVACION.md`).

Mail is sent through **Brevo's transactional API on the permanently free plan** (300 mails/day, no card), from
`SENDER_ADDRESS`, display name «Luis Guinea», HTML + plain text. Brevo is only the delivery pipe: contacts, consent,
unsubscribes, templates and analytics stay in this project's Sheet; no contact list is uploaded to Brevo. On the free
plan Brevo records opens and clicks itself (it cannot be switched off below Enterprise); the project never reads or
uses that data, and the privacy page says so. Keep Brevo › Security › «Block unknown IP addresses» **off**: Apps Script
calls from changing Google IPs. Zoho Mail stays the mailbox for replies only: its usage policy forbids automated mail.
Newsletters are outside this backend (Email 04 is never sent).

## Owner functions

- `verificarConfiguracion()`: configuration health report, no secrets. `enviarPruebaA(email)`: one test mail to an exact pilot address.
- `actualizarInforme()`: funnel per campaign in `Informe` (only counts).
- `bajaDe(email)` / `borrarDatosDe(email)`: withdraw news consent / erase one address when the request arrives by mail or a mail bounces. Same effect as the links in the mails; recorded with `via = owner_request`.
- `exportarDatosDe(email)`: everything held about one address as JSON (access / portability requests). Writes nothing.
- `feedbackMail_()`: template of mail 04 (question to early readers). **Never sent by any flow.**
- `exportarLectores()`: new sheet with confirmed, not-unsubscribed early readers (email, name, date, consent version)
  for importing into a sending tool **after approval**. Sends nothing.
- `mantenimiento()`: retention purge + report (daily trigger).

## Errors returned

`invalid_request`, `invalid_email`, `invalid_name`, `invalid_consent`, `invalid_token`, `expired` (confirmation link),
`access_expired` (download link), `invalid_file`, `file_unavailable`, `invalid_event`,
`confirmation_required`, `rate_limited`, `busy`, `mail_failed`, `guide_unavailable`, `pilot_closed`, `not_configured`, `unavailable`.
A request for a known or unknown address gets the same answer (`check_email`): the form never reveals who is subscribed.
