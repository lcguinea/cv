// Scenarios for apps-script-trampa/Code.gs. Prints one JSON object {scenario: "ok" | "error message"}.
// Driven by tests/test_trampa.py. Only synthetic addresses on reserved domains (example.test / example.com).
'use strict';
const assert = require('assert');
const { makeEnv } = require('./trampa_env');

const V = 'lectores-2026-12-02-v1';
let n = 0;
const rid = () => 'req-' + String(++n).padStart(4, '0') + '-abcdefghijkl';
const req = (email, extra = {}) => Object.assign({ op: 'request', requestId: rid(), email, name: 'Ana Prueba', utm: { source: 'instagram', medium: 'dm', campaign: 'trampa-wrapped-2026' } }, extra);
const flowToConfirm = (env, email, extra) => {
  assert.deepStrictEqual(env.post(req(email, extra)), { ok: true, status: 'check_email' });
  const tok = env.linkFrom(email, 'confirmar');
  assert.ok(tok, 'verification mail with a confirm link');
  return tok;
};

const scenarios = {
  happy_path_guide_only() {
    const env = makeEnv();
    const tok = flowToConfirm(env, 'ana@example.test');
    assert.strictEqual(env.mails.length, 1);
    assert.match(env.mails[0].subject, /Confirma/);
    const r = env.post({ op: 'confirm', token: tok });
    assert.strictEqual(r.ok, true); assert.strictEqual(r.status, 'confirmed');
    assert.strictEqual(r.earlyReader, false, 'no promotional subscription without asking');
    assert.strictEqual(r.guideUrl, env.props.GUIDE_URL);
    assert.strictEqual(r.guideMail, 'sent');
    assert.strictEqual(env.mails.length, 2, 'verification + guide; no welcome mail');
    assert.ok(!/baja/.test(env.mails[1].body), 'guide-only mail has no marketing footer');
    const sub = env.table('Suscriptores')[0];
    assert.strictEqual(sub.status, 'confirmed'); assert.strictEqual(sub.early_reader, 'no');
    assert.strictEqual(sub.utm_campaign, 'trampa-wrapped-2026');
    assert.deepStrictEqual(env.events(), ['guide_request', 'email_confirmed', 'guide_delivered']);
  },

  double_opt_in_early_reader() {
    const env = makeEnv();
    const tok = flowToConfirm(env, 'bea@example.test', { earlyReader: true, consentVersion: V });
    assert.strictEqual(env.table('Suscriptores')[0].early_reader, 'pending', 'not active before confirmation');
    assert.match(env.mails[0].body, /lectores anticipados/);
    const r = env.post({ op: 'confirm', token: tok });
    assert.strictEqual(r.earlyReader, true);
    const kinds = env.table('Correos').map((m) => m.kind);
    assert.deepStrictEqual(kinds, ['verification', 'guide', 'welcome']);
    assert.ok(env.mails.slice(1).every((m) => /baja\/#baja=/.test(m.body)), 'mails to an early reader carry an unsubscribe link');
    const actions = env.table('Consentimientos').map((c) => c.action);
    assert.deepStrictEqual(actions, ['guide_requested', 'early_reader_requested', 'email_verified', 'early_reader_confirmed']);
    const c = env.table('Consentimientos').find((x) => x.action === 'early_reader_confirmed');
    assert.strictEqual(c.text_version, V); assert.match(c.legal_basis, /double opt-in/);
    assert.ok(env.events().includes('early_reader_subscribed'));
  },

  early_reader_requires_consent_version() {
    const env = makeEnv();
    assert.deepStrictEqual(env.post(req('c@example.test', { earlyReader: true })), { ok: false, error: 'invalid_consent' });
    assert.deepStrictEqual(env.post(req('c@example.test', { earlyReader: true, consentVersion: 'otra' })), { ok: false, error: 'invalid_consent' });
    assert.deepStrictEqual(env.post(req('c@example.test', { earlyReader: 'yes' })), { ok: false, error: 'invalid_request' });
    assert.strictEqual(env.mails.length, 0);
  },

  optional_early_reader_after_guide() {
    const env = makeEnv();
    const r = env.post({ op: 'confirm', token: flowToConfirm(env, 'dani@example.test') });
    assert.deepStrictEqual(env.post({ op: 'early_reader', token: r.accessToken, consent: false, consentVersion: V }), { ok: false, error: 'invalid_consent' });
    const forged = r.accessToken.slice(0, 33) + '0'.repeat(64);
    assert.deepStrictEqual(env.post({ op: 'early_reader', token: forged, consent: true, consentVersion: V }), { ok: false, error: 'invalid_token' });
    assert.deepStrictEqual(env.post({ op: 'early_reader', token: r.unsubscribeToken, consent: true, consentVersion: V }), { ok: false, error: 'invalid_token' }, 'tokens are purpose-bound');
    const ok = env.post({ op: 'early_reader', token: r.accessToken, consent: true, consentVersion: V });
    assert.deepStrictEqual(ok, { ok: true, status: 'early_reader', earlyReader: true });
    env.post({ op: 'early_reader', token: r.accessToken, consent: true, consentVersion: V });
    assert.strictEqual(env.table('Correos').filter((m) => m.kind === 'welcome').length, 1, 'welcome sent once');
    assert.strictEqual(env.events().filter((e) => e === 'early_reader_subscribed').length, 1);
  },

  duplicate_submissions() {
    const env = makeEnv();
    const body = req('eva@example.test');
    assert.deepStrictEqual(env.post(body), { ok: true, status: 'check_email' });
    assert.deepStrictEqual(env.post(body), { ok: true, status: 'check_email' }, 'same requestId replays');
    assert.strictEqual(env.mails.length, 1, 'network retry or double click sends no second mail');
    assert.deepStrictEqual(env.post(Object.assign({}, body, { name: 'Otra' })), { ok: false, error: 'invalid_request' }, 'same requestId, other data');
    // Same address, new submission, too soon: same answer, no new mail, no second row.
    assert.deepStrictEqual(env.post(req('EVA@Example.test ')), { ok: true, status: 'check_email' });
    assert.strictEqual(env.mails.length, 1);
    assert.strictEqual(env.table('Suscriptores').length, 1, 'normalised address: one record');
    env.advance(3 * 60000);
    env.post(req('eva@example.test'));
    assert.strictEqual(env.mails.length, 2, 'resend allowed after the minimum gap');
    env.advance(3 * 60000); env.post(req('eva@example.test'));
    env.advance(3 * 60000); env.post(req('eva@example.test'));
    assert.strictEqual(env.mails.length, 3, 'at most 3 mails a day per address');
    assert.deepStrictEqual(env.events(), ['guide_request', 'guide_request_repeat', 'guide_request_repeat', 'guide_request_repeat', 'guide_request_repeat']);
  },

  no_account_enumeration() {
    const env = makeEnv();
    env.post({ op: 'confirm', token: flowToConfirm(env, 'fer@example.test') });
    env.advance(5 * 60000);
    const known = env.post(req('fer@example.test'));
    const unknown = env.post(req('nuevo@example.test'));
    assert.deepStrictEqual(known, unknown, 'same answer for known and unknown addresses');
  },

  validation() {
    const env = makeEnv();
    const bad = (body, error) => assert.deepStrictEqual(env.post(body), { ok: false, error }, JSON.stringify(body));
    bad(req('no-es-correo'), 'invalid_email');
    bad(req('a@b'), 'invalid_email');
    bad(req('x'.repeat(250) + '@example.test'), 'invalid_email');
    bad(req('g@example.test', { name: 'a'.repeat(81) }), 'invalid_name');
    bad(req('g@example.test', { name: 'Ana‮evil' }), 'invalid_name');
    bad(Object.assign(req('g@example.test'), { requestId: 'x' }), 'invalid_request');
    bad(Object.assign(req('g@example.test'), { extra: 1 }), 'invalid_request');
    bad({ op: 'nope' }, 'invalid_request');
    bad('not json', 'invalid_request');
    bad('[1]', 'invalid_request');
    assert.deepStrictEqual(env.post('x'.repeat(5000)), { ok: false, error: 'invalid_request' });
    assert.strictEqual(env.mails.length, 0);
    assert.strictEqual(env.table('Suscriptores').length, 0);
  },

  honeypot_does_nothing() {
    const env = makeEnv();
    assert.deepStrictEqual(env.post(req('bot@example.test', { website: 'http://spam' })), { ok: true, status: 'check_email' });
    assert.strictEqual(env.mails.length, 0);
    assert.strictEqual((env.book.Suscriptores || []).length, 0);
  },

  formula_injection_is_neutralised() {
    const env = makeEnv();
    env.post(req('=cmd@example.test', { name: '=HYPERLINK("http://evil","x")' }));
    // The fake stores cells as Sheets does: the apostrophe marks text and is not part of the value.
    const sub = env.table('Suscriptores')[0];
    assert.strictEqual(sub.name, '=HYPERLINK("http://evil","x")');
    assert.ok(env.book.Suscriptores.length === 2);
    // Every user-controlled string was written with a text marker (checked on the code path, not just the fake).
    assert.match(env.ctx.cell_('=1+1'), /^'=/);
    assert.strictEqual(env.ctx.cell_(3), 3);
  },

  confirm_token_rules() {
    const env = makeEnv();
    const tok = flowToConfirm(env, 'gus@example.test');
    const [id, secret] = tok.split('.');
    assert.deepStrictEqual(env.post({ op: 'confirm', token: id + '.' + '0'.repeat(64) }), { ok: false, error: 'invalid_token' });
    assert.deepStrictEqual(env.post({ op: 'confirm', token: 'basura' }), { ok: false, error: 'invalid_token' });
    assert.ok(!JSON.stringify(env.book).includes(secret), 'only the hash of the secret is stored');
    const first = env.post({ op: 'confirm', token: tok });
    const again = env.post({ op: 'confirm', token: tok });
    assert.strictEqual(again.status, 'confirmed'); assert.strictEqual(again.guideMail, 'already');
    assert.strictEqual(first.firstConfirmation, true); assert.strictEqual(again.firstConfirmation, false);
    assert.strictEqual(env.table('Correos').filter((m) => m.kind === 'guide').length, 1, 'reopening the link does not resend');
    assert.strictEqual(env.events().filter((e) => e === 'email_confirmed').length, 1);
  },

  confirm_link_expires() {
    const env = makeEnv();
    const tok = flowToConfirm(env, 'hugo@example.test');
    env.advance(49 * 3600000);
    assert.deepStrictEqual(env.post({ op: 'confirm', token: tok }), { ok: false, error: 'expired' });
    env.post(req('hugo@example.test'));
    const fresh = env.linkFrom('hugo@example.test', 'confirmar');
    assert.notStrictEqual(fresh, tok);
    assert.strictEqual(env.post({ op: 'confirm', token: fresh }).status, 'confirmed');
  },

  guide_access_is_counted() {
    const env = makeEnv();
    const r = env.post({ op: 'confirm', token: flowToConfirm(env, 'ines@example.test') });
    const fromMail = env.linkFrom('ines@example.test', 'acceso');
    assert.strictEqual(fromMail, r.accessToken);
    const a = env.post({ op: 'access', token: fromMail });
    assert.strictEqual(a.guideUrl, env.props.GUIDE_URL);
    env.post({ op: 'access', token: fromMail });
    const sub = env.table('Suscriptores')[0];
    assert.strictEqual(Number(sub.guide_access_count), 2);
    assert.ok(sub.guide_first_access_at);
    assert.strictEqual(env.events().filter((e) => e === 'guide_access').length, 2);
    assert.deepStrictEqual(env.post({ op: 'access', token: fromMail.slice(0, 33) + 'a'.repeat(64) }), { ok: false, error: 'invalid_token' });
  },

  pending_cannot_access_guide() {
    const env = makeEnv();
    flowToConfirm(env, 'juan@example.test');
    const id = env.table('Suscriptores')[0].id;
    const signedTok = env.ctx.signedToken_(env.ctx.loadConfig_(), 'access', id);
    assert.deepStrictEqual(env.post({ op: 'access', token: signedTok }), { ok: false, error: 'invalid_token' });
  },

  unsubscribe_and_erase() {
    const env = makeEnv();
    env.post({ op: 'confirm', token: flowToConfirm(env, 'kim@example.test', { earlyReader: true, consentVersion: V }) });
    const u = env.linkFrom('kim@example.test', 'baja');
    assert.ok(u);
    assert.deepStrictEqual(env.post({ op: 'unsubscribe', token: u }), { ok: true, status: 'unsubscribed' });
    assert.deepStrictEqual(env.post({ op: 'unsubscribe', token: u }), { ok: true, status: 'unsubscribed' }, 'idempotent');
    assert.strictEqual(env.events().filter((e) => e === 'unsubscribe').length, 1);
    let sub = env.table('Suscriptores')[0];
    assert.strictEqual(sub.early_reader, 'withdrawn');
    assert.strictEqual(sub.status, 'confirmed', 'unsubscribing keeps access to the guide');
    assert.deepStrictEqual(env.post({ op: 'erase', token: u }), { ok: false, error: 'confirmation_required' });
    assert.deepStrictEqual(env.post({ op: 'erase', token: u, confirm: true }), { ok: true, status: 'erased' });
    sub = env.table('Suscriptores')[0];
    assert.strictEqual(sub.email, ''); assert.strictEqual(sub.name, ''); assert.strictEqual(sub.status, 'erased');
    assert.ok(!JSON.stringify(env.book.Suscriptores).includes('kim@'), 'address gone from the subscriber sheet');
    assert.ok(!JSON.stringify(env.book).includes('kim@'), 'address gone from every sheet');
    // A new request from the same address starts from scratch.
    env.advance(5 * 60000);
    env.post(req('kim@example.test'));
    assert.strictEqual(env.table('Suscriptores').filter((s) => s.email === 'kim@example.test').length, 1);
  },

  mail_modes_protect_real_people() {
    const off = makeEnv({ props: { MAIL_MODE: 'off' } });
    off.post({ op: 'confirm', token: (off.post(req('real@example.com')), off.ctx.randomHex_(1) && 'x') });
    assert.strictEqual(off.mails.length, 0);
    const allow = makeEnv({ props: { MAIL_MODE: 'allowlist', MAIL_ALLOWLIST: '@example.test, luis@example.org' } });
    allow.post(req('persona.real@example.com'));
    assert.strictEqual(allow.mails.length, 0, 'not in the allowlist: suppressed');
    assert.strictEqual(allow.table('Correos')[0].result, 'suppressed');
    allow.post(req('qa@example.test'));
    allow.post(req('luis@example.org'));
    assert.deepStrictEqual(allow.mails.map((m) => m.to), ['qa@example.test', 'luis@example.org']);
    const deflt = makeEnv({ props: { MAIL_MODE: '' } });
    assert.strictEqual(deflt.ctx.loadConfig_().mailMode, 'allowlist', 'default is the safe mode');
    assert.ok(!JSON.stringify(allow.table('Correos')).includes('@'), 'mail log stores no address');
  },

  mail_failure_is_reported() {
    const env = makeEnv();
    env.mailError = 'Service unavailable';
    assert.deepStrictEqual(env.post(req('luz@example.test')), { ok: false, error: 'mail_failed' });
    env.mailError = null;
    env.post(req('luz@example.test'));
    assert.strictEqual(env.mails.length, 1, 'a failed send does not count against the per-address limit');
    const quota = makeEnv(); quota.mailQuota = 0;
    assert.deepStrictEqual(quota.post(req('m@example.test')), { ok: false, error: 'mail_failed' });
  },

  busy_and_not_configured() {
    const env = makeEnv();
    env.lockHeld = true;
    assert.deepStrictEqual(env.post(req('n@example.test')), { ok: false, error: 'busy' });
    const nc = makeEnv({ props: { HMAC_SECRET: 'short' } });
    assert.deepStrictEqual(nc.post(req('n@example.test')), { ok: false, error: 'not_configured' });
    const bad = makeEnv({ props: { MAIL_MODE: 'everyone' } });
    assert.deepStrictEqual(bad.post(req('n@example.test')), { ok: false, error: 'not_configured' });
    const broken = makeEnv(); broken.sheetError = 'Service Spreadsheets failed';
    assert.deepStrictEqual(broken.post(req('n@example.test')), { ok: false, error: 'unavailable' });
  },

  global_rate_limit() {
    const env = makeEnv({ props: { MAX_REQUESTS_PER_HOUR: '3' } });
    ['a', 'b', 'c'].forEach((x) => assert.strictEqual(env.post(req(x + '@example.test')).ok, true));
    assert.deepStrictEqual(env.post(req('d@example.test')), { ok: false, error: 'rate_limited' });
    env.advance(3600000);
    assert.strictEqual(env.post(req('d@example.test')).ok, true);
  },

  anonymous_events() {
    const env = makeEnv();
    assert.deepStrictEqual(env.post({ op: 'event', name: 'landing_view', utm: { source: 'Instagram', medium: 'bio' } }), { ok: true });
    env.post({ op: 'event', name: 'cta_primary_click', utm: { source: '<script>', campaign: 'x'.repeat(61) } });
    assert.deepStrictEqual(env.post({ op: 'event', name: 'guide_delivered' }), { ok: false, error: 'invalid_event' }, 'server-only events cannot be forged');
    assert.deepStrictEqual(env.post({ op: 'event', name: 'landing_view', email: 'x@example.test' }), { ok: false, error: 'invalid_request' }, 'no identifiers accepted');
    const rows = env.table('Eventos');
    assert.deepStrictEqual(Object.keys(rows[0]), ['date', 'event', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term']);
    assert.strictEqual(rows[0].utm_source, 'instagram'); assert.strictEqual(rows[0].utm_campaign, '(none)');
    assert.strictEqual(rows[1].utm_source, '(invalid)'); assert.strictEqual(rows[1].utm_campaign, '(invalid)');
    assert.strictEqual(rows[0].date, '2026-12-03');
    const limited = makeEnv({ props: { MAX_EVENTS_PER_HOUR: '1' } });
    limited.post({ op: 'event', name: 'landing_view' });
    assert.deepStrictEqual(limited.post({ op: 'event', name: 'landing_view' }), { ok: false, error: 'rate_limited' });
  },

  report_and_export() {
    const env = makeEnv();
    env.post({ op: 'event', name: 'landing_view', utm: { source: 'instagram', medium: 'dm', campaign: 'trampa-wrapped-2026' } });
    env.post({ op: 'event', name: 'landing_view', utm: { source: 'instagram', medium: 'dm', campaign: 'trampa-wrapped-2026' } });
    env.post({ op: 'confirm', token: flowToConfirm(env, 'olga@example.test', { earlyReader: true, consentVersion: V }) });
    env.post({ op: 'confirm', token: flowToConfirm(env, 'pau@example.test') });
    env.ctx.actualizarInforme();
    const rep = env.book.Informe;
    const row = rep.find((r) => r[0] === 'instagram / dm / trampa-wrapped-2026');
    const col = (name) => row[rep[0].indexOf(name)];
    assert.strictEqual(col('landing_view'), 2); assert.strictEqual(col('guide_request'), 2);
    assert.strictEqual(col('email_confirmed'), 2); assert.strictEqual(col('early_reader_subscribed'), 1);
    assert.strictEqual(col('% solicitud/vista'), 100); assert.strictEqual(col('% lector/confirmado'), 50);
    assert.ok(!JSON.stringify(rep).includes('@'), 'report has no addresses');
    assert.strictEqual(env.ctx.exportarLectores(), 1, 'only confirmed early readers are exported');
    const exp = Object.keys(env.book).find((k) => k.startsWith('Export lectores'));
    assert.deepStrictEqual(env.book[exp].map((r) => r[0]), ['email', 'olga@example.test']);
  },

  maintenance_purges_unconfirmed() {
    const env = makeEnv();
    flowToConfirm(env, 'quim@example.test');
    env.post({ op: 'confirm', token: flowToConfirm(env, 'rosa@example.test') });
    env.ctx.configurar();
    assert.deepStrictEqual(env.triggers, ['mantenimiento']);
    env.ctx.configurar();
    assert.strictEqual(env.triggers.length, 1, 'no duplicate trigger');
    env.advance(31 * 86400000);
    assert.strictEqual(env.ctx.mantenimiento(), 1);
    const subs = env.table('Suscriptores');
    assert.strictEqual(subs.find((s) => s.status === 'erased').email, '');
    assert.ok(subs.some((s) => s.email === 'rosa@example.test' && s.status === 'confirmed'), 'confirmed records are kept');
  },

  fillable_worksheet_link_optional() {
    // Without WORKSHEET_URL nothing changes; with it, the response and the guide mail carry the second link.
    const plain = makeEnv();
    const r0 = plain.post({ op: 'confirm', token: flowToConfirm(plain, 'teo@example.test') });
    assert.strictEqual(r0.worksheetUrl, undefined);
    assert.ok(!/rellenable/.test(plain.mails[1].body));
    const url = 'https://drive.google.com/file/d/FAKE-WORKSHEET-ID/view';
    const env = makeEnv({ props: { WORKSHEET_URL: url } });
    const r = env.post({ op: 'confirm', token: flowToConfirm(env, 'uma@example.test') });
    assert.strictEqual(r.worksheetUrl, url);
    assert.ok(env.mails[1].body.includes(url), 'text mail carries the worksheet link');
    assert.ok(env.mails[1].htmlBody.includes('FAKE-WORKSHEET-ID'), 'html mail carries the worksheet link');
    assert.strictEqual(env.post({ op: 'access', token: r.accessToken }).worksheetUrl, url);
    const bad = makeEnv({ props: { WORKSHEET_URL: 'http://insecure.example.com/x.pdf' } });
    assert.strictEqual(bad.post(req('val@example.test')).ok, false, 'non-https worksheet URL is a configuration error');
  },

  no_guide_configured_yet() {
    const env = makeEnv({ props: { GUIDE_URL: '' } });
    const r = env.post({ op: 'confirm', token: flowToConfirm(env, 'sol@example.test') });
    assert.strictEqual(r.status, 'confirmed'); assert.strictEqual(r.guideAvailable, false); assert.strictEqual(r.guideMail, 'pending_guide');
    assert.strictEqual(r.guideUrl, undefined);
    assert.deepStrictEqual(env.post({ op: 'access', token: r.accessToken }), { ok: false, error: 'guide_unavailable' });
  },
};

const out = {};
for (const [name, fn] of Object.entries(scenarios)) {
  try { fn(); out[name] = 'ok'; } catch (err) { out[name] = String(err && err.stack || err).split('\n').slice(0, 3).join(' | '); }
}
process.stdout.write(JSON.stringify(out, null, 1));
