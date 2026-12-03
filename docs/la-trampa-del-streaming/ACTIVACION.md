# Production activation runbook: La Trampa del Streaming

Revised in Mission 002 (2026-12-03). **Nothing below has been done.** Every step is the author's, in order. A step
marked ⛔ is a gate: stop if it fails. Secrets never go into this repository (it is public).

Components: static pages (GitHub Pages, branch `main`) · funnel backend (Apps Script web app + private Sheet,
`apps-script-trampa/`) · guide PDF (private Drive file shared by link) · optional Instagram auto-replies
(`workers/meta-dm/`, separate decision, not part of the minimum launch).

## 0. Approvals ⛔
All items of the approval package (Drive `Prelanzamiento/09_Paquete_de_aprobacion_M002/00_LEEME.md`) answered by the
author: landing copy, guide, mail texts, privacy text and published identity data, sender account, Instagram route.
Legal review of the privacy items flagged there, before `MAIL_MODE=live`.

## 1. Sender account and DNS
1. Choose the account that deploys the backend (it is the sender; see the email audit in the Mission 002 report).
2. If the sender is an address on luisguinea.com: domain added in the Google Workspace Admin console, then in GoDaddy
   DNS: MX (Google), SPF `v=spf1 include:_spf.google.com ~all`, DKIM (TXT `google._domainkey`, generated in Admin
   console), DMARC `v=DMARC1; p=none; rua=mailto:<report address>`. Verify with
   `dig +short MX/TXT luisguinea.com`, `dig +short TXT _dmarc.luisguinea.com`; send a test to a Gmail account and
   check "Show original": SPF, DKIM and DMARC all `PASS`. ⛔
   The backend then needs the From alias (`GmailApp` with `from`), a small code change not made yet.
3. If the sender is a gmail.com account: nothing in DNS; quota 100 recipients/day.

## 2. Backend (≈20 min, see `apps-script-trampa/README.md`)
1. Private Sheet; guide PDF and fillable «Radiografía mensual» PDF uploaded to Drive, «Anyone with the link · Viewer».
2. Apps Script project with `Code.gs` + `appsscript.json`; Script Properties `SHEET_ID`, `HMAC_SECRET`
   (`openssl rand -hex 32`), `GUIDE_URL`, `WORKSHEET_URL`, `MAIL_MODE=allowlist`, `MAIL_ALLOWLIST=<own test addresses>`, `REPLY_TO`.
   The landing promises the worksheet «en PDF rellenable»: publish only with `WORKSHEET_URL` set, or remove that phrase. ⛔
3. Run `configurar()`; deploy web app (Execute as: Me · Access: Anyone); keep the deployment id.
4. Probe: `curl -s -X POST -H 'content-type: text/plain' --data '{"op":"event","name":"landing_view","utm":{}}' '<exec url>'`
   → `{"ok":true}` and one row in `Eventos`. ⛔

## 3. Pages (on the feature branch, local)
1. `/exec` URL into `<meta name="trampa-api">` of `la-trampa-del-streaming/index.html`, `guia/index.html`, `baja/index.html`.
2. Privacy page: remove the `data-draft` banner, set version and date, final controller data.
3. `tools/trampa_content.py`: `PUBLISHED = True`.
4. Local checks, all must pass ⛔:
   `python3 -m unittest tests/test_trampa.py` (incl. `test_published_only_when_ready`) ·
   `node tools/build_share_pages.js --check` · `python3 tools/build_lang_previews.py --check` ·
   `python3 tools/build_site.py --out /tmp/site && ls /tmp/site/la-trampa-del-streaming` ·
   `python3 -m unittest tests/test_site_artifact.py` · `python3 data/music-catalog/test_public_catalog_contract.py`.

## 4. Publish the pages (still MAIL_MODE=allowlist)
1. Merge the branch into `main` and push → GitHub Actions «GitHub Pages» deploys (≈35 s). Never push tags
   (`m001-before-m002-cleanup` is a local backup).
2. `curl -sI https://luisguinea.com/la-trampa-del-streaming/` → `200`. ⛔

## 5. End-to-end smoke test in production (own addresses only, MAIL_MODE=allowlist)
Use two allowlisted addresses (A, B), one phone with Instagram installed. Record each result.

| # | Action | Expected |
|---|---|---|
| S1 | Open `https://luisguinea.com/la-trampa-del-streaming/?utm_source=instagram&utm_medium=bio&utm_campaign=smoke` | Page loads, no console errors; `Eventos` gains `landing_view` with `instagram/bio/smoke` |
| S2 | Click «Descarga la guía gratuita» | Scrolls to the form; `cta_primary_click` row |
| S3 | Submit A, box **unticked** | «Revisa tu correo»; one verification mail within 2 min, sender name «Luis Guinea»; Gmail "Show original" SPF/DKIM/DMARC pass |
| S4 | Submit A again immediately | Same answer, **no** second mail (2-minute gap) |
| S5 | Open the confirmation link | Guide page; «Descargar la guía» opens the PDF; guide mail arrives; no welcome mail |
| S6 | Open the same confirmation link again | Guide page still works; no new mail |
| S7 | On the guide page tick the box → «Quiero ser lector anticipado» | Confirmation; welcome mail with unsubscribe link |
| S8 | Submit B with the box **ticked**, confirm on the phone inside Instagram's in-app browser | Guide + welcome mails; download works in-app |
| S9 | B: open the unsubscribe link → «Darme de baja» | «Te has dado de baja»; Sheet `early_reader` = no; no more mail |
| S10 | B: same link → «Borrar mis datos» → confirm | «Hemos borrado tus datos»; Sheet row without email/name; `Consentimientos` keeps id + date only |
| S11 | Tamper one character of A's access link | «No reconocemos este enlace» |
| S12 | `actualizarInforme()` | `Informe` shows campaign `smoke` with counts; no addresses anywhere except `Suscriptores` |
| S13 | Delete all smoke rows (Suscriptores, Consentimientos, Eventos, Correos) | Sheets empty except headers |

All 13 pass ⛔ → `MAIL_MODE=live` → repeat S3 with a non-allowlisted own address → mail arrives.

## 6. Go live
Instagram bio link:
`https://luisguinea.com/la-trampa-del-streaming/?utm_source=instagram&utm_medium=bio&utm_campaign=trampa-wrapped-2026`
Only after this point publish the Reel with the «enlace en mi perfil» close.

## 7. Monitoring (first 14 days)
Daily: `Informe` sheet; `Correos` for `failed`/`suppressed`; Apps Script → Executions for errors; mail quota
(`MailApp.getRemainingDailyQuota()` from the editor). If more than ~30 new requests/day on a gmail.com sender, plan
the move to a Workspace sender before the quota is hit (requests past the quota answer `mail_failed`).

## 8. Instagram auto-replies (separate decision; not needed for launch)
Prerequisites: author decision (worker vs Manychat), fixes F1–F2 of the Mission 002 worker audit applied and tested,
Meta app Live with Advanced Access for comments and Business Verification, privacy policy covering it,
`wrangler deploy --dry-run` clean. Then `REPLIES=allowlist` with a second own Instagram account, rule `enabled:true`
limited to the campaign Reel (`mediaIds`), test comment and DM, then `REPLIES=live`. Only then the TRAMPA close.

## Rollback (each step independent, fastest first)

| Problem | Action | Effect | Time |
|---|---|---|---|
| Wrong or excessive mail | Script Property `MAIL_MODE=off` | All mail stops at once; requests still recorded | < 1 min |
| Backend misbehaving | Apps Script → Manage deployments → archive the deployment | The form shows its connection-error message; pages stay up | < 2 min |
| Guide must be withdrawn | Drive: change the PDF to «Restricted» | Download links stop working | < 1 min |
| Pages must go down | `PUBLISHED = False`, commit, push to `main` (or `git revert` the merge) | Pages 404 after the Pages deploy | ≈ 2 min |
| Instagram replies wrong | `wrangler.toml` `REPLIES="off"` + deploy, or rule `enabled:false`; worst case disconnect the app in Meta | Queue paused, nothing sent | < 5 min |
| DNS change broke mail | Restore previous records in GoDaddy (keep a screenshot of the zone before editing) | Propagation up to the TTL | minutes–hours |
| Data incident | `MAIL_MODE=off`, archive deployment, export the Sheet, assess; notify the AEPD within 72 h if required (legal advice) | — | — |

Data stays in the private Sheet in every rollback. Re-activation = the same steps in order, smoke test included.
