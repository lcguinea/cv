// End-to-end test of the funnel in headless Chromium (desktop + mobile), with axe-core accessibility checks.
// Needs playwright and axe-core installed where it runs, and tools/trampa_dev_server.js listening on :8793:
//   node tools/trampa_dev_server.js &   node tools/trampa_e2e.mjs <screenshot dir>
// Synthetic addresses only (example.test). Prints {check: PASS|FAIL}.
import { chromium } from 'playwright';
import fs from 'fs';
const AXE = fs.readFileSync(new URL('./node_modules/axe-core/axe.min.js', import.meta.url), 'utf8');
const O = 'http://127.0.0.1:8793', L = O + '/la-trampa-del-streaming/';
const SHOTS = process.argv[2];
const results = {}; const ok = (k, v, d='') => { results[k] = v ? 'PASS' : 'FAIL ' + d; };
const getJ = async (p) => (await fetch(O + p)).json();
const axe = async (page, name) => {
  await page.addScriptTag({ content: AXE });
  const r = await page.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'] })).violations.map(v => v.id + ':' + v.nodes.length));
  ok('a11y_' + name, r.length === 0, r.join(','));
};
const b = await chromium.launch();
const errors = [];
for (const [vp, w, h] of [['desktop', 1366, 900], ['mobile', 390, 844]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: vp === 'mobile' ? 2 : 1 });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(vp + ': ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(vp + ' console: ' + m.text()); });
  await page.goto(L + '?utm_source=instagram&utm_medium=dm&utm_campaign=trampa-wrapped-2026&utm_content=reel01', { waitUntil: 'networkidle' });
  await page.screenshot({ path: `${SHOTS}/landing-${vp}-hero.png` });
  await page.screenshot({ path: `${SHOTS}/landing-${vp}-full.png`, fullPage: true });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  ok('no_horizontal_overflow_' + vp, !overflow);
  if (vp === 'desktop') await axe(page, 'landing');
  if (vp === 'mobile') {
    await page.click('[data-cta="secondary"]');
    ok('secondary_cta_does_not_tick_consent', !(await page.isChecked('#f-early')));
    await page.click('[data-cta="primary"]');
    ok('primary_cta_focuses_email', await page.evaluate(() => document.activeElement.id === 'f-email'));
    await page.click('#f-submit');
    ok('empty_email_error', (await page.textContent('#f-email-error')).includes('Escribe tu correo') && (await page.getAttribute('#f-email', 'aria-invalid')) === 'true');
    await page.fill('#f-email', 'no-es-correo');
    await page.click('#f-submit');
    ok('invalid_email_error', (await page.textContent('#f-email-error')).includes('no es válida'));
    await page.screenshot({ path: `${SHOTS}/form-error-mobile.png` });
    await page.fill('#f-email', 'lector.prueba@example.test');
    await page.fill('#f-name', 'Lector Prueba');
    await page.check('#f-early');
    await page.click('#f-submit');
    await page.waitForSelector('#form-success:not([hidden])');
    await page.screenshot({ path: `${SHOTS}/form-success-mobile.png` });
    ok('client_events', JSON.stringify(await page.evaluate(() => window.trampaEvents)) === JSON.stringify(['landing_view','cta_secondary_click','cta_primary_click']));
  }
  await ctx.close();
}
// Duplicate submission via the API with the same requestId
const mails1 = await getJ('/__dev/mails');
ok('one_verification_mail', mails1.length === 1 && mails1[0].to === 'lector.prueba@example.test');
const confirm = /#confirmar=([0-9a-f.]+)/.exec(mails1[0].body)[1];
const ctx = await b.newContext({ viewport: { width: 1366, height: 900 } });
const page = await ctx.newPage();
page.on('pageerror', e => errors.push('guia: ' + e.message));
await page.goto(L + 'guia/#confirmar=' + confirm, { waitUntil: 'networkidle' });
await page.waitForSelector('[data-state="ready"]:not([hidden])');
ok('token_removed_from_url', !page.url().includes('#'));
ok('early_reader_already_active', await page.isVisible('#early-already') && !(await page.isVisible('#early-upsell')));
await page.screenshot({ path: `${SHOTS}/guia-confirmada-desktop.png`, fullPage: true });
await axe(page, 'guia');
const mails2 = await getJ('/__dev/mails');
ok('mail_sequence', JSON.stringify(mails2.map(m => m.subject.slice(0, 12))) === JSON.stringify(['Confirma tu ', 'Tu guía: Las', 'Bienvenido a']));
fs.writeFileSync(`${SHOTS}/correos-de-prueba.json`, JSON.stringify(mails2, null, 1));
// Expired/invalid link state
await page.goto(L + 'guia/#confirmar=' + 'a'.repeat(32) + '.' + 'b'.repeat(64), { waitUntil: 'networkidle' });
await page.waitForSelector('[data-state="invalid"]:not([hidden])');
ok('invalid_link_state', true);
// Guide-only person, then optional early-reader opt-in on the guide page
await fetch(O + '/exec', { method: 'POST', body: JSON.stringify({ op: 'request', requestId: 'e2e-solo-guia-000001', email: 'solo.guia@example.test', utm: { source: 'instagram', medium: 'bio' } }) });
const m3 = (await getJ('/__dev/mails')).filter(m => m.to === 'solo.guia@example.test');
await page.goto(L + 'guia/#confirmar=' + /#confirmar=([0-9a-f.]+)/.exec(m3[0].body)[1], { waitUntil: 'networkidle' });
await page.waitForSelector('#early-upsell:not([hidden])');
await page.screenshot({ path: `${SHOTS}/guia-oferta-lector-desktop.png`, fullPage: true });
await page.click('#early-form button');
ok('optin_requires_checkbox', (await page.textContent('#early-status')).includes('Marca la casilla'));
await page.check('#e-consent'); await page.click('#early-form button');
await page.waitForSelector('#early-already:not([hidden])');
ok('optin_after_guide', true);
// Access link from the guide mail
const guideMail = (await getJ('/__dev/mails')).filter(m => m.to === 'solo.guia@example.test' && m.subject.startsWith('Tu guía')).pop();
await page.goto(L + 'guia/#acceso=' + /#acceso=([0-9a-f.]+)/.exec(guideMail.body)[1], { waitUntil: 'networkidle' });
await page.waitForSelector('[data-state="ready"]:not([hidden])');
ok('access_link', (await page.getAttribute('#guide-download', 'href')) === 'https://example.com/guia-de-prueba.pdf');
// Unsubscribe + erase
const welcome = (await getJ('/__dev/mails')).filter(m => m.to === 'lector.prueba@example.test' && /#baja=/.test(m.body)).pop();
const unsub = /#baja=([0-9a-f.]+)/.exec(welcome.body)[1];
await page.goto(L + 'baja/#baja=' + unsub, { waitUntil: 'networkidle' });
await page.waitForSelector('[data-state="choose"]:not([hidden])');
await axe(page, 'baja');
await page.screenshot({ path: `${SHOTS}/baja-desktop.png`, fullPage: true });
await page.click('#btn-unsub');
await page.waitForSelector('[data-state="unsubscribed"]:not([hidden])');
await page.goto(L + 'baja/#baja=' + unsub, { waitUntil: 'networkidle' });
await page.click('#btn-erase'); await page.click('#btn-erase-yes');
await page.waitForSelector('[data-state="erased"]:not([hidden])');
const sheets = await getJ('/__dev/sheets');
ok('erased_in_sheet', !JSON.stringify(sheets).includes('lector.prueba@'));
await page.goto(L + 'privacidad/', { waitUntil: 'networkidle' });
await axe(page, 'privacidad');
await page.screenshot({ path: `${SHOTS}/privacidad-desktop.png`, fullPage: true });
const report = await getJ('/__dev/report');
fs.writeFileSync(`${SHOTS}/informe-prueba.json`, JSON.stringify(report, null, 1));
const evs = sheets.Eventos.slice(1).map(r => r[1]);
ok('analytics_events_recorded', ['landing_view','cta_primary_click','cta_secondary_click','guide_request','email_confirmed','guide_delivered','early_reader_subscribed','guide_access','unsubscribe','erase'].every(e => evs.includes(e)), evs.join(','));
ok('no_pii_in_events', !JSON.stringify(sheets.Eventos).includes('@'));
ok('no_js_errors', errors.length === 0, errors.join(' | '));
await b.close();
console.log(JSON.stringify(results, null, 1));
