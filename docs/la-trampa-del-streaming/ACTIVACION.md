# Production activation checklist: La Trampa del Streaming

Nothing below has been done. Each step needs the author. Tick in order; do not publish the Reel with the TRAMPA
close until step 6 is complete.

## 1. Approvals (author)
- [ ] Landing copy, including the use of synopsis option 2 as the book description and the original author bio.
- [ ] Guide content (`Las-10-metricas-Luis-Guinea.pdf`).
- [ ] Brand direction (palette, typography, vinyl illustration) for the web; the cover proposal is separate.
- [ ] Privacy policy (identity, NIF and address published, contact address `lguinea@berklee.edu`, providers).
- [ ] Sender account for mail (gmail.com account → 100 recipients/day, or a Workspace account).
- [ ] Mail texts (verification, guide, welcome) in `apps-script-trampa/Code.gs`.
- [ ] Instagram route: link in bio only (no cost), or Manychat (paid; see Drive `05_Automatizacion`).

## 2. Backend (author, ~20 min, see `apps-script-trampa/README.md`)
- [ ] Private Sheet created; guide PDF in Drive shared «anyone with the link».
- [ ] Apps Script project, Script Properties (`SHEET_ID`, `HMAC_SECRET`, `GUIDE_URL`, `MAIL_MODE=allowlist`,
      `MAIL_ALLOWLIST=<own addresses>`).
- [ ] `configurar()` run; web app deployed (Me / Anyone); `/exec` URL copied.

## 3. Pages
- [ ] `/exec` URL in the `trampa-api` meta of `la-trampa-del-streaming/index.html`, `guia/index.html`, `baja/index.html`.
- [ ] Privacy draft banner (`data-draft`) removed and version/date set.
- [ ] `tools/trampa_content.py`: `PUBLISHED = True`.
- [ ] `python3 -m unittest tests/test_trampa.py` passes, including `test_published_only_when_ready`.

## 4. Test in production with own addresses (MAIL_MODE=allowlist)
- [ ] Request with box unticked → verification mail → confirm → guide shown → guide mail → PDF opens.
- [ ] Request with box ticked → after confirming: welcome mail with unsubscribe link.
- [ ] Optional opt-in from the guide page works.
- [ ] Same form twice / double click → one mail. Expired link (or edit token) → correct page.
- [ ] Unsubscribe → no further mail; erase → row emptied in the Sheet.
- [ ] Mobile (iPhone Safari, Android Chrome) and Instagram in-app browser: form, confirmation link, download.
- [ ] `Eventos` has rows without any address; `actualizarInforme()` shows the test campaign.
- [ ] Delete the test rows from the Sheet before launch.

## 5. Go live
- [ ] `MAIL_MODE=live`.
- [ ] Merge the branch to `main` (deploys GitHub Pages). Check https://luisguinea.com/la-trampa-del-streaming/.
- [ ] Instagram bio link: `https://luisguinea.com/la-trampa-del-streaming/?utm_source=instagram&utm_medium=bio&utm_campaign=trampa-wrapped-2026`

## 6. Instagram (only if Manychat is approved)
- [ ] Manychat connected to the Instagram professional account; comment trigger «TRAMPA» on the specific Reel;
      DM template from Drive with the `utm_medium=dm` link; tested from a second account.
- [ ] Only then publish the Reel with the TRAMPA close. Otherwise use the approved close («enlace en mi perfil»).

## Rollback
- `MAIL_MODE=off` stops all mail instantly. `PUBLISHED = False` + push removes the pages.
- Archive the web-app deployment to stop the backend. Data stays in the private Sheet.
