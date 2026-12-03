// End-to-end test of the funnel in headless Chromium (desktop, tablet, mobile) with axe-core accessibility checks.
// Mission 009: four documents, download integrity against the release manifest, expiry, consent, analytics, security.
//
//   node tools/trampa_dev_server.js &
//   TRAMPA_NODE_MODULES=<dir with playwright + axe-core> TRAMPA_RELEASE_DIR=<17_Launch_Integration/02_Release_Package> \
//     node tools/trampa_e2e.mjs <screenshot dir>
//
// Synthetic addresses only (example.test). Nothing reaches Google: the drive.google.com download links the backend
// returns are intercepted and answered with the local release-package files, so the test checks what a reader would
// save byte for byte (SHA-256 against MANIFEST_SHA256_RELEASE.txt). Prints {check: PASS | FAIL detail}; exit 1 on FAIL.
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const NM = process.env.TRAMPA_NODE_MODULES || new URL('./node_modules', import.meta.url).pathname;
const require = createRequire(path.join(NM, 'x.js'));
const { chromium } = require('playwright');
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const RELEASE = process.env.TRAMPA_RELEASE_DIR;
if (!RELEASE) throw new Error('TRAMPA_RELEASE_DIR is required (release package with archivos/ and MANIFEST_SHA256_RELEASE.txt)');
const MANIFEST = Object.fromEntries(fs.readFileSync(path.join(RELEASE, 'MANIFEST_SHA256_RELEASE.txt'), 'utf8').trim().split('\n')
  .map((l) => l.split(/\s+/)).map(([h, f]) => [f, h]));
const O = 'http://127.0.0.1:' + (process.env.TRAMPA_PORT || 8793), L = O + '/la-trampa-del-streaming/';
const SHOTS = process.argv[2]; fs.mkdirSync(SHOTS, { recursive: true });
const results = {}; const ok = (k, v, d = '') => { results[k] = v ? 'PASS' : 'FAIL ' + d; };
const getJ = async (p) => (await fetch(O + p)).json();
const dev = (p) => fetch(O + p);
const api = async (body) => (await fetch(O + '/exec', { method: 'POST', body: JSON.stringify(body) })).json();
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const IDS = { a4: 'FAKE-A4-ID-000000000000000', movil: 'FAKE-MOVIL-ID-0000000000000', imprimir: 'FAKE-IMPRIMIR-ID-0000000000', rellenable: 'FAKE-RELLENABLE-ID-00000000' };
const FILES = { a4: 'Las-10-metricas_Luis-Guinea_edicion-digital-A4.pdf', movil: 'Las-10-metricas_Luis-Guinea_edicion-movil.pdf',
  imprimir: 'Radiografia-mensual_hoja-para-imprimir.pdf', rellenable: 'Radiografia-mensual_hoja-rellenable.pdf' };
const BY_ID = Object.fromEntries(Object.entries(IDS).map(([k, id]) => [id, k]));
const axe = async (page, name) => {
  // Injected through the DevTools protocol, which the page's CSP does not govern; an inline <script> would be (and must be) refused.
  await page.evaluate(AXE);
  const r = await page.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'] })).violations.map((v) => v.id + ':' + v.nodes.length));
  ok('a11y_' + name, r.length === 0, r.join(','));
};
const external = new Set();
const errors = [];
let probingCsp = false; // the deliberate inline-script probe below logs a CSP error by design
async function newPage(b, vp) {
  const ctx = await b.newContext({ viewport: { width: vp[0], height: vp[1] }, deviceScaleFactor: vp[2] || 1, acceptDownloads: true });
  // Drive stand-in: the real link format, answered locally with the release files and Drive-like headers.
  await ctx.route('https://drive.google.com/**', (route) => {
    const id = new URL(route.request().url()).searchParams.get('id');
    const key = BY_ID[id];
    if (!key) return route.fulfill({ status: 404, body: 'not found' });
    route.fulfill({ status: 200, body: fs.readFileSync(path.join(RELEASE, 'archivos', FILES[key])),
      headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${FILES[key]}"` } });
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(vp.join('x') + ': ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !probingCsp) errors.push('console: ' + m.text()); });
  page.on('request', (r) => { const u = new URL(r.url()); if (!['127.0.0.1', 'drive.google.com'].includes(u.hostname) && u.protocol !== 'data:') external.add(u.origin); });
  return { ctx, page };
}

const b = await chromium.launch();
const UTM = '?utm_source=instagram&utm_medium=bio&utm_campaign=guia-10-metricas&utm_content=reel-001';

// ---------- A. Landing: three viewports ----------
for (const [vp, dims] of [['desktop', [1440, 900]], ['tablet', [834, 1112, 2]], ['mobile', [390, 844, 3]]]) {
  const { ctx, page } = await newPage(b, dims);
  await page.goto(L + UTM, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${SHOTS}/landing-${vp}-primera-pantalla.png` });
  await page.screenshot({ path: `${SHOTS}/landing-${vp}-completa.png`, fullPage: true });
  ok('no_horizontal_overflow_' + vp, !(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)));
  ok('fonts_loaded_' + vp, await page.evaluate(() => document.fonts.check('300 italic 20px Newsreader') && document.fonts.check('700 16px Montserrat')));
  ok('hero_cta_visible_' + vp, await page.isVisible('[data-cta="primary"]'));
  if (vp !== 'tablet') await axe(page, 'landing_' + vp);
  if (vp === 'desktop') {
    probingCsp = true;
    const blocked = await page.addScriptTag({ content: 'window.__inline = 1' }).then(() => false, (e) => /Content Security Policy/.test(e.message));
    await page.waitForTimeout(200); probingCsp = false;
    ok('csp_blocks_inline_script', blocked && !(await page.evaluate(() => window.__inline)));
  }
  await ctx.close();
}

// ---------- A2. Keyboard, form validation, loading and error states (mobile) ----------
{
  const { ctx, page } = await newPage(b, [390, 844, 3]);
  await page.goto(L + UTM, { waitUntil: 'networkidle' });
  const order = [];
  for (let i = 0; i < 40 && !order.includes('f-submit'); i++) { await page.keyboard.press('Tab'); order.push(await page.evaluate(() => document.activeElement.id || document.activeElement.className || document.activeElement.tagName)); }
  ok('keyboard_skip_link_first', order[0] === 'skip-link', order.slice(0, 3).join(','));
  const idx = (x) => order.indexOf(x);
  ok('keyboard_form_order', idx('f-email') > 0 && idx('f-email') < idx('f-name') && idx('f-name') < idx('f-early') && idx('f-early') < idx('f-submit'), order.join(','));
  ok('honeypot_not_focusable', !order.includes('f-website'));
  ok('focus_ring_visible', await page.evaluate(() => getComputedStyle(document.getElementById('f-submit')).outlineStyle !== 'none'));
  await page.click('[data-cta="secondary"]');
  ok('secondary_cta_does_not_tick_consent', !(await page.isChecked('#f-early')));
  await page.click('[data-cta="primary"]');
  ok('primary_cta_focuses_email', await page.evaluate(() => document.activeElement.id === 'f-email'));
  await page.click('#f-submit');
  ok('empty_email_error', (await page.textContent('#f-email-error')).includes('Escribe tu correo') && (await page.getAttribute('#f-email', 'aria-invalid')) === 'true');
  await page.fill('#f-email', 'no-es-correo'); await page.click('#f-submit');
  ok('invalid_email_error', (await page.textContent('#f-email-error')).includes('no es válida'));
  await page.locator('#guia').screenshot({ path: `${SHOTS}/formulario-error-correo-movil.png` });
  // Server-side error state (rate limit), simulated on the wire.
  await page.route('**/exec', (r) => (JSON.parse(r.request().postData() || '{}').op === 'request' ? r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":false,"error":"rate_limited"}' }) : r.continue()));
  await page.fill('#f-email', 'lector.prueba@example.test'); await page.click('#f-submit');
  await page.waitForSelector('#form-status.error');
  ok('server_error_state', (await page.textContent('#form-status')).includes('muchas solicitudes'));
  await page.locator('#guia').screenshot({ path: `${SHOTS}/formulario-error-servidor-movil.png` });
  await page.unroute('**/exec');
  // Loading state: hold the response for a moment.
  await page.route('**/exec', async (r) => { if (JSON.parse(r.request().postData() || '{}').op === 'request') await new Promise((res) => setTimeout(res, 1200)); r.continue(); });
  await page.fill('#f-name', 'Lector <b>Prueba</b>');
  await page.check('#f-early');
  await page.click('#f-submit');
  await page.waitForSelector('#f-submit[disabled]');
  ok('loading_state', (await page.textContent('#form-status')) === 'Enviando…' && (await page.getAttribute('#guide-form', 'aria-busy')) === 'true');
  await page.locator('#guia').screenshot({ path: `${SHOTS}/formulario-enviando-movil.png` });
  await page.waitForSelector('#form-success:not([hidden])');
  await page.locator('#guia').screenshot({ path: `${SHOTS}/formulario-enviado-movil.png` });
  ok('success_focus', await page.evaluate(() => document.activeElement.id === 'form-success'));
  ok('client_events', JSON.stringify(await page.evaluate(() => window.trampaEvents)) === JSON.stringify(['landing_view', 'cta_secondary_click', 'cta_primary_click']));
  await ctx.close();
}
{ // Desktop form screenshot (empty state) for the approval package.
  const { ctx, page } = await newPage(b, [1440, 900]);
  await page.goto(L, { waitUntil: 'networkidle' });
  await page.locator('#guia').screenshot({ path: `${SHOTS}/formulario-escritorio.png` });
  await ctx.close();
}

// ---------- B. Email ----------
const mails1 = await getJ('/__dev/mails');
ok('one_verification_mail', mails1.length === 1 && mails1[0].to === 'lector.prueba@example.test' && /Confirma/.test(mails1[0].subject));
ok('mail_html_escapes_name', mails1[0].htmlBody.includes('Lector &lt;b&gt;Prueba&lt;/b&gt;') && !mails1[0].htmlBody.includes('<b>Prueba'));
const dup = await api({ op: 'request', requestId: 'e2e-duplicado-0000001', email: 'lector.prueba@example.test' });
ok('duplicate_request_same_answer_no_mail', dup.status === 'check_email' && (await getJ('/__dev/mails')).length === 1);
const invalid = await api({ op: 'request', requestId: 'e2e-invalido-00000001', email: 'x@y' });
ok('invalid_email_rejected_by_backend', invalid.error === 'invalid_email');
const confirm = /#confirmar=([0-9a-f.]+)/.exec(mails1[0].body)[1];

// ---------- C. Download page and the four documents ----------
const saved = {};
{
  const { ctx, page } = await newPage(b, [1440, 900]);
  await page.goto(L + 'guia/#confirmar=' + confirm, { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-state="ready"]:not([hidden])');
  ok('token_removed_from_url', !page.url().includes('#'));
  ok('early_reader_already_active', await page.isVisible('#early-already') && !(await page.isVisible('#early-upsell')));
  ok('four_documents_offered', (await page.locator('[data-file]:not([hidden])').count()) === 4);
  await page.screenshot({ path: `${SHOTS}/descargas-escritorio.png`, fullPage: true });
  await axe(page, 'descargas');
  for (const key of Object.keys(FILES)) {
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click(`[data-download="${key}"]`)]);
    const file = path.join(SHOTS, '..', 'descargas-e2e', dl.suggestedFilename());
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await dl.saveAs(file);
    saved[key] = { name: dl.suggestedFilename(), sha: sha(fs.readFileSync(file)) };
    ok('download_' + key + '_filename', saved[key].name === FILES[key], saved[key].name);
    ok('download_' + key + '_integrity', saved[key].sha === MANIFEST[FILES[key]], saved[key].sha);
  }
  ok('page_stays_after_downloads', page.url().startsWith(L + 'guia/'));
  await ctx.close();
}
const mails2 = await getJ('/__dev/mails');
ok('mail_sequence', JSON.stringify(mails2.map((m) => m.subject.slice(0, 12))) === JSON.stringify(['Confirma tu ', 'Tu guía: Las', 'Ya estás en ']));
ok('guide_mail_has_no_file_location', !/drive\.google|FAKE-/.test(mails2[1].body + mails2[1].htmlBody));
fs.writeFileSync(`${SHOTS}/correos-de-prueba.json`, JSON.stringify(mails2, null, 1));

// Mobile download (edición móvil) from the access link of the guide mail.
const access = /#acceso=([0-9a-f.]+)/.exec(mails2[1].body)[1];
{
  const { ctx, page } = await newPage(b, [390, 844, 3]);
  await page.goto(L + 'guia/#acceso=' + access, { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-state="ready"]:not([hidden])');
  await page.screenshot({ path: `${SHOTS}/descargas-movil.png`, fullPage: true });
  await axe(page, 'descargas_movil');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-download="movil"]')]);
  const f = path.join(SHOTS, '..', 'descargas-e2e', 'movil-' + dl.suggestedFilename()); await dl.saveAs(f);
  ok('download_mobile_viewport_integrity', sha(fs.readFileSync(f)) === MANIFEST[FILES.movil]);
  ok('no_overflow_descargas_movil', !(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)));
  // Missing file: the author unsets one id; the button stays but the request explains it.
  await dev('/__dev/prop?k=FILE_RELLENABLE_ID&v=');
  await page.click('[data-download="rellenable"]');
  await page.waitForFunction(() => document.querySelector('[data-file="rellenable"] .dl-status').textContent.length > 0);
  ok('missing_file_message', (await page.textContent('[data-file="rellenable"] .dl-status')).includes('no está disponible'));
  await page.locator('[data-file="rellenable"]').screenshot({ path: `${SHOTS}/descarga-no-disponible-movil.png` });
  await dev('/__dev/prop?k=FILE_RELLENABLE_ID&v=' + IDS.rellenable);
  await ctx.close();
}

// Invalid and tampered tokens, unauthorised access, script in the fragment.
{
  const { ctx, page } = await newPage(b, [1440, 900]);
  await page.goto(L + 'guia/#confirmar=' + 'a'.repeat(32) + '.' + 'b'.repeat(64), { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-state="invalid"]:not([hidden])');
  ok('invalid_link_state', true);
  await page.screenshot({ path: `${SHOTS}/enlace-no-valido-escritorio.png` });
  await page.goto(L + 'guia/#acceso=<img src=x onerror=alert(1)>', { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-state="missing"]:not([hidden])');
  ok('script_in_fragment_ignored', true);
  const forged = await api({ op: 'download', token: access.slice(0, 33) + '0'.repeat(64), file: 'a4' });
  ok('forged_token_refused', forged.error === 'invalid_token');
  const traversal = await api({ op: 'download', token: access, file: '../../etc/passwd' });
  ok('unknown_file_refused', traversal.error === 'invalid_file');
  await ctx.close();
}

// ---------- D. Consent: guide only, then optional opt-in after the guide ----------
await api({ op: 'request', requestId: 'e2e-solo-guia-000001', email: 'solo.guia@example.test', utm: { source: 'instagram', medium: 'comment', campaign: 'trampa-wrapped-2026' } });
const soloConfirm = /#confirmar=([0-9a-f.]+)/.exec((await getJ('/__dev/mails')).filter((m) => m.to === 'solo.guia@example.test')[0].body)[1];
{
  const { ctx, page } = await newPage(b, [1440, 900]);
  await page.goto(L + 'guia/#confirmar=' + soloConfirm, { waitUntil: 'networkidle' });
  await page.waitForSelector('#early-upsell:not([hidden])');
  const soloMails = (await getJ('/__dev/mails')).filter((m) => m.to === 'solo.guia@example.test');
  ok('guide_without_marketing_consent', soloMails.length === 2 && !soloMails.some((m) => /Ya estás en la lista|baja/i.test(m.subject + m.body)));
  await page.screenshot({ path: `${SHOTS}/descargas-oferta-lector-escritorio.png`, fullPage: true });
  await page.click('#early-form button');
  ok('optin_requires_checkbox', (await page.textContent('#early-status')).includes('Marca la casilla'));
  await page.check('#e-consent'); await page.click('#early-form button');
  await page.waitForSelector('#early-already:not([hidden])');
  ok('optin_after_guide', (await getJ('/__dev/mails')).filter((m) => m.to === 'solo.guia@example.test' && /^Ya estás en la lista/.test(m.subject)).length === 1);
  await ctx.close();
}

// Expired access link, then renewal by asking again.
{
  await dev('/__dev/advance?ms=' + 366 * 86400000);
  const { ctx, page } = await newPage(b, [390, 844, 3]);
  await page.goto(L + 'guia/#acceso=' + access, { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-state="access_expired"]:not([hidden])');
  ok('expired_access_state', true);
  await page.screenshot({ path: `${SHOTS}/enlace-caducado-movil.png` });
  ok('expired_download_refused', (await api({ op: 'download', token: access, file: 'a4' })).error === 'access_expired');
  await api({ op: 'request', requestId: 'e2e-renovar-00000001', email: 'lector.prueba@example.test' });
  const renew = /#confirmar=([0-9a-f.]+)/.exec((await getJ('/__dev/mails')).filter((m) => m.to === 'lector.prueba@example.test').pop().body)[1];
  const r = await api({ op: 'confirm', token: renew });
  ok('renewal_after_expiry', r.ok && (await api({ op: 'download', token: r.accessToken, file: 'a4' })).ok === true);
  await ctx.close();
}
// Expired confirmation link.
{
  await api({ op: 'request', requestId: 'e2e-caduca-000000001', email: 'tarde@example.test' });
  const late = /#confirmar=([0-9a-f.]+)/.exec((await getJ('/__dev/mails')).filter((m) => m.to === 'tarde@example.test')[0].body)[1];
  await dev('/__dev/advance?ms=' + 49 * 3600000);
  const { ctx, page } = await newPage(b, [1440, 900]);
  await page.goto(L + 'guia/#confirmar=' + late, { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-state="expired"]:not([hidden])');
  ok('expired_confirmation_state', true);
  await page.screenshot({ path: `${SHOTS}/confirmacion-caducada-escritorio.png` });
  await ctx.close();
}
// Delivery failure: the page still delivers; the mail failure is counted.
{
  await dev('/__dev/advance?ms=' + 10 * 60000);
  await api({ op: 'request', requestId: 'e2e-fallo-entrega-001', email: 'fallo@example.test' });
  const t = /#confirmar=([0-9a-f.]+)/.exec((await getJ('/__dev/mails')).filter((m) => m.to === 'fallo@example.test')[0].body)[1];
  await dev('/__dev/mailfail?on=1');
  const { ctx, page } = await newPage(b, [1440, 900]);
  await page.goto(L + 'guia/#confirmar=' + t, { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-state="ready"]:not([hidden])');
  ok('delivery_failure_page_still_delivers', await page.isVisible('#guide-mail-failed'));
  await dev('/__dev/mailfail?on=0');
  await ctx.close();
}

// ---------- Unsubscribe, consent withdrawal, erasure ----------
{
  const welcome = (await getJ('/__dev/mails')).filter((m) => m.to === 'lector.prueba@example.test' && /#baja=/.test(m.body)).pop();
  const unsub = /#baja=([0-9a-f.]+)/.exec(welcome.body)[1];
  const { ctx, page } = await newPage(b, [1440, 900]);
  await page.goto(L + 'baja/#baja=' + unsub, { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-state="choose"]:not([hidden])');
  await axe(page, 'baja');
  await page.screenshot({ path: `${SHOTS}/baja-escritorio.png`, fullPage: true });
  await page.click('#btn-unsub');
  await page.waitForSelector('[data-state="unsubscribed"]:not([hidden])');
  const before = (await getJ('/__dev/mails')).length;
  const stillAccess = await api({ op: 'access', token: access });
  ok('unsubscribe_keeps_guide_access', stillAccess.ok === true || stillAccess.error === 'access_expired');
  ok('no_mail_after_withdrawal', (await getJ('/__dev/mails')).length === before);
  await page.goto(L + 'baja/#baja=' + unsub, { waitUntil: 'networkidle' });
  await page.click('#btn-erase'); await page.click('#btn-erase-yes');
  await page.waitForSelector('[data-state="erased"]:not([hidden])');
  await page.screenshot({ path: `${SHOTS}/datos-borrados-escritorio.png` });
  const sheets = await getJ('/__dev/sheets');
  ok('erased_in_sheet', !JSON.stringify(sheets).includes('lector.prueba@'));
  ok('erasure_revokes_downloads', (await api({ op: 'download', token: access, file: 'a4' })).error === 'invalid_token');
  await page.goto(L + 'privacidad/', { waitUntil: 'networkidle' });
  await axe(page, 'privacidad');
  await page.screenshot({ path: `${SHOTS}/privacidad-escritorio.png`, fullPage: true });
  await ctx.close();
}

// ---------- Pilot: only authorised test addresses (server-side gate, not page-side) ----------
{
  await dev('/__dev/prop?k=REGISTRATION&v=pilot');
  await dev('/__dev/prop?k=MAIL_ALLOWLIST&v=' + encodeURIComponent('autor.piloto@example.test'));
  const before = (await getJ('/__dev/mails')).length;
  const { ctx, page } = await newPage(b, [390, 844, 3]);
  await page.goto(L, { waitUntil: 'networkidle' });
  await page.fill('#f-email', 'desconocido@example.test'); await page.click('#f-submit');
  await page.waitForSelector('#form-status.error');
  ok('pilot_refuses_unlisted_address', (await page.textContent('#form-status')).includes('últimas pruebas'));
  await page.locator('#guia').screenshot({ path: `${SHOTS}/piloto-direccion-no-autorizada-movil.png` });
  const sheetsNow = JSON.stringify(await getJ('/__dev/sheets'));
  ok('pilot_stores_nothing_for_unlisted', !sheetsNow.includes('desconocido@') && (await getJ('/__dev/mails')).length === before);
  ok('pilot_api_refuses_direct_call', (await api({ op: 'request', requestId: 'e2e-piloto-directo-01', email: 'otro@example.test' })).error === 'pilot_closed');
  await page.fill('#f-email', 'autor.piloto@example.test'); await page.click('#f-submit');
  await page.waitForSelector('#form-success:not([hidden])');
  ok('pilot_accepts_listed_address', (await getJ('/__dev/mails')).filter((m) => m.to === 'autor.piloto@example.test').length === 1);
  await dev('/__dev/prop?k=REGISTRATION&v=open');
  await ctx.close();
}

// ---------- E. Analytics ----------
const report = await getJ('/__dev/report');
fs.writeFileSync(`${SHOTS}/informe-prueba.json`, JSON.stringify(report, null, 1));
const sheets = await getJ('/__dev/sheets');
fs.writeFileSync(`${SHOTS}/hojas-prueba.json`, JSON.stringify(sheets, null, 1));
const evRows = sheets.Eventos.slice(1);
const evs = evRows.map((r) => r[1]);
for (const e of ['landing_view', 'cta_primary_click', 'cta_secondary_click', 'guide_request', 'guide_request_repeat', 'email_confirmed', 'guide_delivered',
  'guide_delivery_failed', 'early_reader_subscribed', 'guide_access', 'pilot_rejected', 'download_a4', 'download_movil', 'download_imprimir', 'download_rellenable', 'unsubscribe', 'erase']) {
  ok('event_' + e, evs.includes(e), evs.join(','));
}
ok('attribution_captured', evRows.some((r) => r[1] === 'guide_request' && r[2] === 'instagram' && r[3] === 'bio' && r[4] === 'guia-10-metricas' && r[5] === 'reel-001'));
ok('attribution_zernio_comment', evRows.some((r) => r[1] === 'email_confirmed' && r[3] === 'comment' && r[4] === 'trampa-wrapped-2026'));
ok('email_confirmed_once_per_person', evs.filter((e) => e === 'email_confirmed').length === 3 /* lector, solo.guia, fallo; tarde expired; renewal is not a first confirmation */, String(evs.filter((e) => e === 'email_confirmed').length));
ok('no_pii_in_events', !JSON.stringify(sheets.Eventos).includes('@') && !/Prueba|[0-9a-f]{32}/.test(JSON.stringify(sheets.Eventos)));
ok('no_pii_in_report', !JSON.stringify(report).includes('@'));
ok('no_address_in_mail_log', !JSON.stringify(sheets.Correos).includes('@'));

// ---------- E2. Lost answers (Mission 014): Google's occasional 503 before or after the backend ran ----------
for (const mode of ['before', 'after']) {
  const addr = `reintento.${mode}@example.test`;
  const ctx = await b.newContext(); const p = await ctx.newPage(); const ids = [];
  let first = true;
  await p.route('**/exec', async (route) => {
    const body = route.request().postData() || '';
    if (!body.includes('"op":"request"')) return route.continue();
    ids.push(JSON.parse(body).requestId);
    if (!first) return route.continue();
    first = false;
    if (mode === 'after') await route.fetch(); // the backend runs and sends; the answer never reaches the browser
    return route.fulfill({ status: 503, contentType: 'text/html', body: '<!DOCTYPE html><title>Error</title>' });
  });
  await p.goto(`${O}/la-trampa-del-streaming/`, { waitUntil: 'load' });
  await p.fill('#f-email', addr); await p.click('#f-submit');
  await p.waitForSelector('#form-success:not([hidden])', { timeout: 20000 }).catch(() => {});
  const n = (await getJ('/__dev/mails')).filter((m) => m.to === addr).length;
  ok(`retry_after_503_${mode}_execution`, (await p.isVisible('#form-success')) && ids.length === 2 && new Set(ids).size === 1 && n === 1,
    `success=${await p.isVisible('#form-success')} attempts=${ids.length} mails=${n}`);
  await ctx.close();
}

// ---------- F. Security ----------
ok('no_third_party_requests', external.size === 0, [...external].join(','));
ok('no_js_errors', errors.length === 0, errors.join(' | '));
await b.close();
fs.writeFileSync(`${SHOTS}/resultados-e2e.json`, JSON.stringify(results, null, 1));
console.log(JSON.stringify(results, null, 1));
const failed = Object.values(results).filter((v) => v !== 'PASS').length;
console.log(`\n${Object.keys(results).length - failed} PASS · ${failed} FAIL`);
process.exit(failed ? 1 : 0);
