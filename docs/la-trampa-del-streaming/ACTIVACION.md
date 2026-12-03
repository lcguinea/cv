# Production activation runbook: La Trampa del Streaming

Revised in Mission 009 (2026-12-03). **Nothing below has been done.** Each step needs the author's explicit order at
that moment. A step marked ⛔ is a gate: stop if it fails. Secrets and file ids never go into this repository (it is
public). The complete runbook with owners, verification and rollback for every step is in the author's Drive:
`Prelanzamiento/17_Launch_Integration/13_Activation_Runbook/`.

Components:
- static pages: GitHub Pages, branch `main`, gate `tools/trampa_content.py`;
- funnel backend: Apps Script web app + private Sheet, `apps-script-trampa/`;
- four documents: private Drive delivery folder, each file shared by link;
- Instagram auto-replies: Zernio, configured and OFF (D47/D48). Optional; the launch does not depend on them.

## 0. Gates before any production step ⛔
- **Author approval:** `14_Author_Approval/AUTHOR_LAUNCH_APPROVAL.md` signed.
- **Image rights:** every item of `tools/trampa_content.RIGHTS_PENDING` cleared and removed, which also lets the build publish.
- **Legal:** the privacy page is final, the `data-draft` banner is removed and the version is dated.

## 1. Sender and DNS (Workspace admin)
MailApp always sends **from the account that runs the script**. There is no alias option.
- **Option A, cheapest:** deploy from `luis.guinea@recmusica.com`.
  - Fix recmusica.com SPF (`include:_spf.google.com`), DKIM and DMARC first.
- **Option B, brand:** a Workspace user on luisguinea.com.
  - This is a paid licence.
  - luisguinea.com needs a verification TXT, `MX smtp.google.com` priority 1, SPF, DKIM and DMARC `p=none`.

Exact records: Drive `05_Email/EMAIL_INFRASTRUCTURE.md`.

Verify both of these ⛔:
- `dig +short MX luisguinea.com`, `dig +short TXT luisguinea.com`, `dig +short TXT _dmarc.luisguinea.com`;
- Gmail «Show original» shows SPF, DKIM and DMARC = PASS.

## 2. Files (author)
1. Create a delivery folder in Drive and keep it **Restricted**.
2. Upload the four files from `02_Release_Package/archivos/`.
3. Check the uploads: in that folder, `shasum -a 256 -c MANIFEST_SHA256_RELEASE.txt` against a downloaded copy of each.
4. Share **each file** «Anyone with the link · Viewer», downloads allowed.
5. Note the four file ids.

## 3. Backend (author, ≈20 min; `apps-script-trampa/README.md`)
1. Create a private Sheet.
2. Create the Apps Script project with `Code.gs` + `appsscript.json`.
3. Set the Script Properties:
   - `SHEET_ID`;
   - `HMAC_SECRET` (`openssl rand -hex 32`);
   - `FILE_A4_ID`, `FILE_MOVIL_ID`, `FILE_IMPRIMIR_ID`, `FILE_RELLENABLE_ID`;
   - `MAIL_MODE=allowlist` and `MAIL_ALLOWLIST=<own test addresses>`;
   - `REPLY_TO`.
4. Run `configurar()`.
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
   - `node tools/trampa_dev_server.js & TRAMPA_NODE_MODULES=… TRAMPA_RELEASE_DIR=… node tools/trampa_e2e.mjs <dir>` (88 checks);
   - `python3 tools/build_site.py --out <tmp> && ls <tmp>/la-trampa-del-streaming`.

## 5. Publish the pages (still `MAIL_MODE=allowlist`)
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

All S1–S11 must pass ⛔. Then set `MAIL_MODE=live` and repeat S2 with a non-allowlisted own address.

## 7. Go live
Bio link: `https://luisguinea.com/la-trampa-del-streaming/?utm_source=instagram&utm_medium=bio&utm_campaign=guia-10-metricas`.
Only after that, publish the campaign posts. Instagram automation follows its own checklist (steps 12–17 of
`PRODUCTION_ACTIVATION_CHECKLIST.md`). It is optional.

## Rollback (each step independent, fastest first)

| Problem | Action | Effect | Time |
|---|---|---|---|
| Wrong or excessive mail | Script Property `MAIL_MODE=off` | All mail stops; requests still recorded | < 1 min |
| Backend misbehaving | Archive the web-app deployment | The form shows its connection-error message; pages stay up | < 2 min |
| One document wrong | Empty its `FILE_*_ID` | That document disappears from the page and mails | < 1 min |
| Documents must be withdrawn | Drive: set each file to «Restricted» | Every handed-out link stops working | < 1 min |
| Pages must go down | `PUBLISHED = False` + push to `main`, or revert the merge | 404 after the Pages deploy | ≈ 2 min |
| Instagram replies wrong | Zernio automations OFF | Nothing more is sent | < 1 min |
| DNS change broke mail | Restore the zone from the screenshot taken before editing | Propagates within the TTL | minutes–hours |
| Data incident | `MAIL_MODE=off`, archive the deployment, export the Sheet, assess | Notify the AEPD within 72 h if required (legal advice) | — |
