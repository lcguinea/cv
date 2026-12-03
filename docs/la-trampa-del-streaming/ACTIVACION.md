# Production activation runbook: La Trampa del Streaming

Revised in Mission 010 (2026-12-03). **Nothing below has been done.** Each step needs the author's explicit order at
that moment. A step marked ⛔ is a gate: stop if it fails. Secrets and file ids never go into this repository (it is
public). The complete runbook with owners, verification and rollback for every step is in the author's Drive:
`Prelanzamiento/18_Release_Clearance_and_Activation/09_Activation_Approval/CONTROLLED_ACTIVATION_APPROVAL.md`.

Components:
- static pages: GitHub Pages, branch `main`, gate `tools/trampa_content.py`;
- funnel backend: Apps Script web app + private Sheet, `apps-script-trampa/`; mail through Brevo Free (delivery only, €0, paused at 280/day) from
  `luisguinea@moctezumamusic.com`;
- four documents: a Drive folder kept Restricted, each file shared «Anyone with the link» (unlisted, **not private**:
  a leaked link works until the file is set back to Restricted or replaced);
- pilot gate: `REGISTRATION=pilot` (default) accepts only the exact test addresses in `MAIL_ALLOWLIST`;
- Instagram auto-replies: Zernio, configured and OFF (D47/D48). Optional; the launch does not depend on them.

## 0. Gates before any production step ⛔
- **Author approval:** `CONTROLLED_ACTIVATION_APPROVAL.md` §N, each operation authorised separately.
- **Image rights:** cleared (decision D67); `RIGHTS_PENDING = ()` with `RIGHTS_CLEARANCE` recording how.
- **Legal:** the privacy page is the final proposed text v3; its `data-draft` notice is removed when the author approves it.

## 1. Sender and DNS (moctezumamusic.com, GoDaddy; Brevo Free)
- Brevo Free account (no card). Senders › add `luisguinea@moctezumamusic.com` (code arrives in the Zoho mailbox).
- Domains › authenticate `moctezumamusic.com`: add exactly the records Brevo shows (`brevo-code` TXT, DKIM) and DMARC
  `p=none` (approval document §E). MX and Zoho DKIM unchanged; SPF only if Brevo's page asks for it.
- Security › Authorized IPs: «Block unknown IP addresses» **off**.
- Verify ⛔: Brevo shows the domain «Authenticated»; a test mail shows SPF/DKIM/DMARC = PASS in «Show original».

## 2. Files (author)
1. The four files are already in the dedicated Drive folder (hash-verified, not shared).
2. When authorised, share **each file** «Anyone with the link · Viewer», downloads allowed. Leave the folder Restricted.
3. Note the four file ids (private approval document only, never this repository).

## 3. Backend (author, ≈20 min; `apps-script-trampa/README.md`)
1. Create a private Sheet.
2. Create the Apps Script project with `Code.gs` + `appsscript.json`.
3. Set the Script Properties:
   - `SHEET_ID`;
   - `HMAC_SECRET` (`openssl rand -hex 32`);
   - `FILE_A4_ID`, `FILE_MOVIL_ID`, `FILE_IMPRIMIR_ID`, `FILE_RELLENABLE_ID`;
   - `REGISTRATION=pilot`, `MAIL_MODE=allowlist` and `MAIL_ALLOWLIST=<own test addresses>`;
   - `SENDER_ADDRESS`, `BREVO_API_KEY`; optional `REPLY_TO`.
4. Run `configurar()`, then `verificarConfiguracion()` (`ok: true`, no problems) and `enviarPruebaA('<test address>')`.
5. Deploy the web app (Execute as: Me · Access: Anyone).
6. Probe ⛔:
   `curl -s -X POST -H 'content-type: text/plain' --data '{"op":"event","name":"landing_view","utm":{}}' '<exec url>'`
   → `{"ok":true}`, and one row appears in `Eventos`.

## 4. Pages (feature branch, local)
1. Put the `/exec` URL into `<meta name="trampa-api">` of the landing, `guia/` and `baja/`.
2. On the privacy page: final text, banner removed, dated version, and `PRIVACY_VERSION` in `Code.gs` set to match.
3. Set `RIGHTS_PENDING = ()` (only when the rights are cleared) and `PUBLISHED = True`.
4. Run these checks; all must pass ⛔:
   - `python3 -m unittest tests/test_trampa.py`;
   - `node tests/support/trampa_scenarios.js`;
   - `node tools/trampa_dev_server.js & TRAMPA_NODE_MODULES=… TRAMPA_RELEASE_DIR=… node tools/trampa_e2e.mjs <dir>` (94 checks; `--port`/`TRAMPA_PORT` if 8793 is taken);
   - `python3 tools/build_site.py --out <tmp> && ls <tmp>/la-trampa-del-streaming`.

## 4b. Protected pilot (before any publication)
`TRAMPA_PILOT_EXEC=<exec url> node tools/trampa_pilot_server.js` serves only the allowlisted pages on 127.0.0.1:8794
with the real backend URL. Set `SITE_URL=http://127.0.0.1:8794/la-trampa-del-streaming/` for the pilot so mail links
return there. Run S1–S11 below with the author's own addresses. Access control is the backend's pilot gate, not the
local server. Afterwards set `SITE_URL` back to the public URL and delete the pilot rows.

## 5. Publish the pages (still `REGISTRATION=pilot`, `MAIL_MODE=allowlist`)
- Push and merge only with the author's explicit order, and with an explicit refspec: the branch tracks `origin/main`.
- Then `curl -sI https://luisguinea.com/la-trampa-del-streaming/` must return `200` ⛔.

## 6. Production smoke test (own allowlisted addresses A and B; record each result)

| # | Action | Expected |
|---|---|---|
| S1 | Open `…/la-trampa-del-streaming/?utm_source=website&utm_medium=direct&utm_campaign=smoke` | 200, no console errors; `Eventos` gets `landing_view` with `website/direct/smoke` |
| S2 | Submit A with the box **unticked** | «Revisa tu correo». One verification mail within 2 minutes, with SPF/DKIM/DMARC = PASS |
| S3 | Submit A again straight away | Same answer, **no** second mail |
| S4 | Open the confirmation link | Download page with 4 documents. The guide mail arrives; no welcome mail |
| S5 | Download all four (desktop) and the mobile edition (phone, including Instagram's in-app browser) | The filenames are correct. `shasum -a 256` matches `MANIFEST_SHA256_RELEASE.txt`. `Eventos` gets `download_*` |
| S6 | Tick the early-reader box on the download page | Confirmation, then the welcome mail with an unsubscribe link |
| S7 | Submit B with the box **ticked** and confirm | Guide mail and welcome mail |
| S8 | B: unsubscribe, then erase | Both states are shown. The Sheet row loses the address. Downloads with B's link → «No reconocemos este enlace» |
| S9 | Tamper one character of A's access link | «No reconocemos este enlace» |
| S10 | `actualizarInforme()` | The `smoke` campaign is counted. There are no addresses outside `Suscriptores` |
| S11 | Delete the smoke rows | Only headers remain |

S12: submit an address that is not on the list → «estamos haciendo las últimas pruebas», and no row in `Suscriptores`.

All S1–S12 must pass ⛔. Public launch (separate authorisation): `REGISTRATION=open` and `MAIL_MODE=live`, then repeat S2
with a non-allowlisted own address.

## 7. Go live
Bio link: `https://luisguinea.com/la-trampa-del-streaming/?utm_source=instagram&utm_medium=bio&utm_campaign=guia-10-metricas`.
Only after that, publish the campaign posts. Instagram automation follows its own checklist (steps 12–17 of
`PRODUCTION_ACTIVATION_CHECKLIST.md`). It is optional.

## Rollback (each step independent, fastest first)

| Problem | Action | Effect | Time |
|---|---|---|---|
| Wrong or excessive mail | Script Property `MAIL_MODE=off` | All mail stops; requests still recorded | < 1 min |
| Registration must close | `REGISTRATION=pilot` (and empty `MAIL_ALLOWLIST`) | Every new request gets `pilot_closed`; nothing stored | < 1 min |
| Brevo key leaked | Brevo › SMTP & API › delete the key, create a new one, update `BREVO_API_KEY` | Old key dead at once | < 5 min |
| Free allowance reached | Nothing to do: sending pauses at `MAX_MAILS_PER_DAY` and resumes the next day | Form says «vuelve mañana» | — |
| Backend misbehaving | Archive the web-app deployment | The form shows its connection-error message; pages stay up | < 2 min |
| One document wrong | Empty its `FILE_*_ID` | That document disappears from the page and mails | < 1 min |
| Documents must be withdrawn | Drive: set each file to «Restricted» | Every handed-out link stops working | < 1 min |
| Pages must go down | `PUBLISHED = False` + push to `main`, or revert the merge | 404 after the Pages deploy | ≈ 2 min |
| Instagram replies wrong | Zernio automations OFF | Nothing more is sent | < 1 min |
| DNS change broke mail | Restore the zone from the screenshot taken before editing | Propagates within the TTL | minutes–hours |
| Data incident | `MAIL_MODE=off`, archive the deployment, export the Sheet, assess | Notify the AEPD within 72 h if required (legal advice) | — |
