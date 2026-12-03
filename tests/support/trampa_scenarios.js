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
    assert.deepStrictEqual(r.files, ['a4', 'movil', 'imprimir', 'rellenable']);
    assert.ok(!JSON.stringify(r).includes('FAKE-'), 'the confirmation response carries no file location');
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
    assert.deepStrictEqual(a.files, ['a4', 'movil', 'imprimir', 'rellenable']);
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
    // Global daily cap (below the provider's limit): the request past the cap fails safely.
    const cap = makeEnv({ props: { MAX_MAILS_PER_DAY: '1' } });
    assert.deepStrictEqual(cap.post(req('m1@example.test')), { ok: true, status: 'check_email' });
    assert.deepStrictEqual(cap.post(req('m2@example.test')), { ok: false, error: 'daily_limit' });
    cap.advance(25 * 3600000);
    assert.deepStrictEqual(cap.post(req('m3@example.test')), { ok: true, status: 'check_email' }, 'the window moves on');
    // MailApp fallback keeps its own quota check.
    const quota = makeEnv({ props: { MAIL_TRANSPORT: 'mailapp' } }); quota.mailQuota = 0;
    assert.deepStrictEqual(quota.post(req('m@example.test')), { ok: false, error: 'mail_failed' });
  },

  pilot_accepts_only_authorised_test_addresses() {
    const env = makeEnv({ props: { REGISTRATION: 'pilot', MAIL_MODE: 'allowlist', MAIL_ALLOWLIST: 'autor@example.test, @example.test' } });
    // A domain entry does not authorise a pilot request: only exact addresses do.
    assert.deepStrictEqual(env.post(req('extrano@example.test')), { ok: false, error: 'pilot_closed' });
    assert.deepStrictEqual(env.post(req('otra@example.org', { earlyReader: true, consentVersion: V })), { ok: false, error: 'pilot_closed' });
    assert.strictEqual(env.table('Suscriptores').length, 0, 'nothing stored for a refused address');
    assert.strictEqual(env.table('Consentimientos').length, 0);
    assert.strictEqual(env.mails.length, 0);
    assert.ok(!JSON.stringify(env.book).includes('extrano') && !JSON.stringify(env.book).includes('otra@'), 'no trace of refused addresses');
    assert.deepStrictEqual(env.events(), ['pilot_rejected', 'pilot_rejected']);
    // The authorised address goes through the whole journey.
    const t = flowToConfirm(env, 'autor@example.test', { earlyReader: true, consentVersion: V });
    const r = env.post({ op: 'confirm', token: t });
    assert.strictEqual(r.status, 'confirmed');
    assert.strictEqual(env.post({ op: 'download', token: r.accessToken, file: 'a4' }).ok, true);
    // Removing the address from the list closes its access at once (fails closed).
    env.props.MAIL_ALLOWLIST = '';
    assert.strictEqual(env.post({ op: 'download', token: r.accessToken, file: 'a4' }).error, 'invalid_token');
    assert.strictEqual(env.post({ op: 'access', token: r.accessToken }).error, 'invalid_token');
    assert.deepStrictEqual(env.post(req('autor@example.test')), { ok: false, error: 'pilot_closed' });
  },

  pilot_is_the_default() {
    const props = { REGISTRATION: undefined };
    const env = makeEnv({ props });
    delete env.props.REGISTRATION;
    assert.deepStrictEqual(env.post(req('quien@example.test')), { ok: false, error: 'pilot_closed' }, 'no REGISTRATION property → pilot');
    env.props.REGISTRATION = 'abierto';
    assert.deepStrictEqual(env.post(req('quien@example.test')), { ok: false, error: 'not_configured' }, 'unknown value fails closed');
  },

  brevo_transport_sends_from_the_approved_sender() {
    const env = makeEnv({ props: { REPLY_TO: 'respuestas@example.test' } });
    env.post({ op: 'confirm', token: flowToConfirm(env, 'zara@example.test', { earlyReader: true, consentVersion: V }) });
    assert.deepStrictEqual(env.mails.map((m) => m.from + '>' + m.to), Array(3).fill('remitente@example.test>zara@example.test'));
    assert.ok(env.mails.every((m) => m.fromName === 'Luis Guinea' && m.replyTo === 'respuestas@example.test' && m.body && m.htmlBody));
    assert.ok(env.fetches.every((f) => f.url === 'https://api.brevo.com/v3/smtp/email'), 'only the Brevo endpoint is called');
    // Brevo holds no contact list of ours: only the recipient of each message travels.
    assert.ok(env.mails.every((m) => JSON.stringify(m.tags) === '["trampa"]'));
    // The key never reaches the sheet or the configuration report.
    const dump = JSON.stringify(env.book) + env.ctx.verificarConfiguracion();
    assert.ok(!dump.includes('fakekey0123'), 'key leaked');
    // Wrong key / blocked IP, provider limit: the request fails safely and nothing is sent.
    const bad = makeEnv(); bad.brevoIssuedKey = 'xkeysib-anotherkey00000000000000000000';
    assert.deepStrictEqual(bad.post(req('a@example.test')), { ok: false, error: 'mail_failed' });
    const limit = makeEnv(); limit.brevoDailyLimitReached = true;
    assert.deepStrictEqual(limit.post(req('a@example.test')), { ok: false, error: 'mail_failed' });
    assert.strictEqual(limit.mails.length, 0);
    // Incomplete or wrong settings are configuration errors, never destinations.
    for (const props of [{ BREVO_API_KEY: '' }, { BREVO_API_KEY: 'xsmtpsib-wrongkindofkey000000000000' }, { SENDER_ADDRESS: '' }, { MAIL_TRANSPORT: 'zeptomail' }]) {
      assert.deepStrictEqual(makeEnv({ props }).post(req('a@example.test')), { ok: false, error: 'not_configured' }, JSON.stringify(props));
    }
    // With mail off nothing about the sender is required.
    assert.deepStrictEqual(makeEnv({ props: { MAIL_MODE: 'off', BREVO_API_KEY: '' } }).post(req('a@example.test')), { ok: true, status: 'check_email' });
    // Owner test send: only to an exact pilot address.
    const pilot = makeEnv({ props: { REGISTRATION: 'pilot', MAIL_MODE: 'allowlist', MAIL_ALLOWLIST: 'autor@example.test' } });
    assert.match(pilot.ctx.enviarPruebaA('otra@example.test'), /^refused/);
    assert.strictEqual(pilot.ctx.enviarPruebaA('autor@example.test'), 'sent');
    assert.strictEqual(pilot.mails.length, 1);
    // The manifest asks only for what the code uses: no Gmail, no Drive, no MailApp.
    const manifest = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '..', '..', 'apps-script-trampa', 'appsscript.json'), 'utf8'));
    assert.deepStrictEqual(manifest.oauthScopes.sort(), ['https://www.googleapis.com/auth/script.external_request',
      'https://www.googleapis.com/auth/script.scriptapp', 'https://www.googleapis.com/auth/spreadsheets']);
  },

  free_allowance_pauses_instead_of_paying() {
    // Default cap 280/day, below Brevo Free's 300/day. At the cap sending pauses until the next day.
    assert.strictEqual(JSON.parse(makeEnv().ctx.verificarConfiguracion()).maxMailsPerDay, 280);
    const env = makeEnv({ props: { MAX_MAILS_PER_DAY: '2', MAIL_ALLOWLIST: 'p1@example.test' } });
    const t = flowToConfirm(env, 'p1@example.test');            // mail 1
    assert.strictEqual(env.post({ op: 'confirm', token: t }).status, 'confirmed'); // mail 2 (guide)
    assert.deepStrictEqual(env.post(req('p2@example.test')), { ok: false, error: 'daily_limit' });
    assert.strictEqual(env.mails.length, 2, 'nothing sent beyond the cap');
    assert.strictEqual(env.ctx.enviarPruebaA('p1@example.test'), 'refused: daily cap reached');
    env.advance(23 * 3600000);
    assert.deepStrictEqual(env.post(req('p2@example.test')), { ok: false, error: 'daily_limit' }, 'rolling 24 h, not a calendar day');
    env.advance(2 * 3600000 + 1000);
    assert.deepStrictEqual(env.post(req('p2@example.test')), { ok: true, status: 'check_email' }, 'resumes once the window has moved on');
  },

  daily_cap_is_atomic_across_concurrent_executions_and_retries() {
    const env = makeEnv({ props: { MAX_MAILS_PER_DAY: '280', MAX_REQUESTS_PER_HOUR: '100000' } }); // isolate the daily cap from the hourly request limit
    const other = env.newExecution();
    // Concurrency: while one execution holds the script lock, another one gets «busy» and counts nothing.
    let inner;
    env.ctx.withLock_(() => { inner = other.post(req('c0@example.test')); });
    assert.deepStrictEqual(inner, { ok: false, error: 'busy' });
    assert.strictEqual(env.mails.length, 0);
    // Outside the lock the counter refuses to count, so nothing can be sent unlocked.
    assert.strictEqual(env.ctx.takeDailySend_(env.ctx.loadConfig_()), false);
    // 300 requests alternating between two executions, with client retries (same requestId) mixed in: exactly 280 sent.
    let paused = 0;
    for (let i = 0; i < 300; i++) {
      const exec = i % 2 ? other : env;
      const body = req('c' + i + '@example.test');
      const r = exec.post(body);
      exec.post(body); // retry of the same submission
      if (r.error === 'daily_limit') paused++;
    }
    assert.strictEqual(env.mails.length, 280, 'never more than the cap');
    assert.strictEqual(paused, 20);
    assert.strictEqual(JSON.parse(env.ctx.verificarConfiguracion()).mailsLast24h, 280);
    // Provider failures and timeouts still use up quota (counted before sending): the count never trails real sends.
    const f = makeEnv({ props: { MAX_MAILS_PER_DAY: '1' } }); f.mailError = 'timeout';
    assert.deepStrictEqual(f.post(req('t@example.test')), { ok: false, error: 'mail_failed' });
    f.mailError = null;
    assert.deepStrictEqual(f.post(req('u@example.test')), { ok: false, error: 'daily_limit' });
  },

  tracking_is_minimised_on_every_message() {
    const env = makeEnv();
    env.post({ op: 'confirm', token: flowToConfirm(env, 'zoe@example.test', { earlyReader: true, consentVersion: V }) });
    assert.strictEqual(env.mails.length, 3);
    assert.ok(env.mails.every((m) => m.trackingConsent === false && m.removePixel === true));
    assert.ok(env.mails.every((m) => m.replyTo === m.from && m.replyToName === 'Luis Guinea'), 'replyTo on every Brevo call');
  },

  configuration_report_reveals_no_secrets() {
    const env = makeEnv({ props: { REGISTRATION: 'pilot', MAIL_MODE: 'allowlist', MAIL_ALLOWLIST: 'autor@example.test' } });
    env.ctx.configurar();
    const out = env.ctx.verificarConfiguracion();
    const r = JSON.parse(out);
    assert.strictEqual(r.registration, 'pilot'); assert.strictEqual(r.allowlistAddresses, 1); assert.strictEqual(r.sheet, 'ok');
    assert.deepStrictEqual(r.files, ['a4', 'movil', 'imprimir', 'rellenable']);
    for (const secret of [env.props.HMAC_SECRET, 'fakekey0123', 'autor@example.test']) assert.ok(!out.includes(secret));
    const empty = makeEnv({ props: { REGISTRATION: 'pilot', MAIL_ALLOWLIST: '' } });
    assert.ok(JSON.parse(empty.ctx.verificarConfiguracion()).problems.some((p) => /pilot without test addresses/.test(p)));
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
    assert.deepStrictEqual(env.triggers, ['mantenimiento', 'sincronizarBajasBrevo']);
    env.ctx.configurar();
    assert.strictEqual(env.triggers.length, 2, 'no duplicate trigger');
    env.advance(31 * 86400000);
    assert.strictEqual(env.ctx.mantenimiento(), 1);
    const subs = env.table('Suscriptores');
    assert.strictEqual(subs.find((s) => s.status === 'erased').email, '');
    assert.ok(subs.some((s) => s.email === 'rosa@example.test' && s.status === 'confirmed'), 'confirmed records are kept');
  },

  four_documents_are_delivered() {
    const env = makeEnv();
    const r = env.post({ op: 'confirm', token: flowToConfirm(env, 'teo@example.test') });
    const guideMail = env.mails[1];
    assert.match(guideMail.subject, /Tu guía/);
    for (const w of ['Edición digital A4', 'Edición para móvil', 'para imprimir', 'rellenable']) assert.ok(guideMail.body.includes(w), w);
    assert.ok(!/drive\.google|FAKE-/.test(guideMail.body + guideMail.htmlBody), 'no file location in the mail: only the personal page link');
    const expect = { a4: 'Las-10-metricas_Luis-Guinea_edicion-digital-A4.pdf', movil: 'Las-10-metricas_Luis-Guinea_edicion-movil.pdf',
      imprimir: 'Radiografia-mensual_hoja-para-imprimir.pdf', rellenable: 'Radiografia-mensual_hoja-rellenable.pdf' };
    for (const [key, filename] of Object.entries(expect)) {
      const d = env.post({ op: 'download', token: r.accessToken, file: key });
      assert.strictEqual(d.ok, true, key); assert.strictEqual(d.filename, filename);
      assert.strictEqual(d.url, 'https://drive.google.com/uc?export=download&id=' + env.props['FILE_' + key.toUpperCase() + '_ID']);
    }
    assert.deepStrictEqual(env.events().filter((e) => e.startsWith('download_')), ['download_a4', 'download_movil', 'download_imprimir', 'download_rellenable']);
    assert.ok(!('download_count' in env.table('Suscriptores')[0]), 'downloads are not tracked per person (aggregate events only)');
    assert.ok(env.table('Eventos').filter((e) => e.event.startsWith('download_')).every((e) => e.utm_campaign === 'trampa-wrapped-2026'), 'attribution kept');
  },

  download_rules() {
    const env = makeEnv({ props: { FILE_RELLENABLE_ID: '', MAX_DOWNLOADS_PER_HOUR: '3' } });
    const r = env.post({ op: 'confirm', token: flowToConfirm(env, 'ugo@example.test') });
    assert.deepStrictEqual(r.files, ['a4', 'movil', 'imprimir'], 'a document without an id is simply not offered');
    assert.ok(!/rellenable/.test(env.mails[1].body));
    const bad = (body, error) => assert.deepStrictEqual(env.post(body), { ok: false, error }, JSON.stringify(body));
    bad({ op: 'download', token: r.accessToken, file: 'rellenable' }, 'file_unavailable');
    bad({ op: 'download', token: r.accessToken, file: '../secreto' }, 'invalid_file');
    bad({ op: 'download', token: r.accessToken }, 'invalid_file');
    bad({ op: 'download', token: r.unsubscribeToken, file: 'a4' }, 'invalid_token');
    bad({ op: 'download', token: r.accessToken.slice(0, 33) + '0'.repeat(64), file: 'a4' }, 'invalid_token');
    bad({ op: 'download', token: r.accessToken, file: 'a4', id: 'x' }, 'invalid_request');
    for (let i = 0; i < 3; i++) assert.strictEqual(env.post({ op: 'download', token: r.accessToken, file: 'a4' }).ok, true);
    bad({ op: 'download', token: r.accessToken, file: 'a4' }, 'rate_limited');
    env.advance(3600000);
    assert.strictEqual(env.post({ op: 'download', token: r.accessToken, file: 'a4' }).ok, true, 'limit resets after an hour');
    // A pending (unconfirmed) person cannot download even with a correctly signed token.
    flowToConfirm(env, 'pendiente@example.test');
    const id = env.table('Suscriptores').find((s) => s.status === 'pending').id;
    bad({ op: 'download', token: env.ctx.signedToken_(env.ctx.loadConfig_(), 'access', id), file: 'a4' }, 'invalid_token');
    // Erasure revokes access.
    env.post({ op: 'erase', token: r.unsubscribeToken, confirm: true });
    bad({ op: 'download', token: r.accessToken, file: 'a4' }, 'invalid_token');
    bad({ op: 'access', token: r.accessToken }, 'invalid_token');
    // Malformed ids are a configuration error, never a link.
    assert.strictEqual(makeEnv({ props: { FILE_A4_ID: 'https://evil.example/x' } }).post(req('v@example.test')).error, 'not_configured');
  },

  access_link_expires_and_renews() {
    const env = makeEnv({ props: { ACCESS_DAYS: '30' } });
    const r = env.post({ op: 'confirm', token: flowToConfirm(env, 'vera@example.test') });
    assert.strictEqual(r.accessDays, 30);
    env.advance(31 * 86400000);
    assert.deepStrictEqual(env.post({ op: 'access', token: r.accessToken }), { ok: false, error: 'access_expired' });
    assert.deepStrictEqual(env.post({ op: 'download', token: r.accessToken, file: 'a4' }), { ok: false, error: 'access_expired' });
    // Asking again sends a new confirmation link; confirming it renews access and redelivers the guide.
    env.post(req('vera@example.test'));
    const again = env.post({ op: 'confirm', token: env.linkFrom('vera@example.test', 'confirmar') });
    assert.strictEqual(again.firstConfirmation, false);
    assert.strictEqual(env.post({ op: 'download', token: again.accessToken, file: 'movil' }).ok, true);
    const forever = makeEnv({ props: { ACCESS_DAYS: '0' } });
    const f = forever.post({ op: 'confirm', token: flowToConfirm(forever, 'w@example.test') });
    forever.advance(800 * 86400000);
    assert.strictEqual(forever.post({ op: 'access', token: f.accessToken }).ok, true, 'ACCESS_DAYS=0 disables expiry');
  },

  delivery_failures_are_counted() {
    const env = makeEnv();
    const tok = flowToConfirm(env, 'xavi@example.test');
    env.mailError = 'Service unavailable';
    const r = env.post({ op: 'confirm', token: tok });
    assert.strictEqual(r.ok, true, 'the page still offers the downloads');
    assert.strictEqual(r.guideMail, 'failed');
    assert.ok(env.events().includes('guide_delivery_failed'));
    assert.ok(!env.events().includes('guide_delivered'));
    const v = makeEnv(); v.mailError = 'boom';
    v.post(req('yago@example.test'));
    assert.deepStrictEqual(v.events(), ['guide_request', 'verification_failed']);
    v.ctx.actualizarInforme();
    const rep = env.ctx.actualizarInforme() && env.book.Informe;
    assert.ok(rep[0].includes('% entrega correcta'));
  },

  no_promotional_mail_without_consent() {
    const env = makeEnv();
    env.post({ op: 'confirm', token: flowToConfirm(env, 'zoe@example.test') });
    env.post({ op: 'confirm', token: flowToConfirm(env, 'abel@example.test', { earlyReader: true, consentVersion: V }) });
    const u = env.linkFrom('abel@example.test', 'baja');
    env.post({ op: 'unsubscribe', token: u });
    assert.deepStrictEqual(env.table('Correos').filter((m) => m.kind === 'welcome').length, 1, 'only the person who opted in got a welcome');
    assert.ok(env.mails.filter((m) => m.to === 'zoe@example.test').every((m) => !/lector anticipado|lectores anticipados/i.test(m.subject)));
    // Export for any future mailing contains only active early readers: never guide-only people, never withdrawn ones.
    assert.strictEqual(env.ctx.exportarLectores(), 0);
    // CORREO 04 exists only as a template: no operation sends it.
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', '..', 'apps-script-trampa', 'Code.gs'), 'utf8');
    assert.strictEqual((src.match(/feedbackMail_\(/g) || []).length, 1, 'feedbackMail_ is defined and never called');
    const tpl = env.ctx.feedbackMail_(env.ctx.loadConfig_(), env.table('Suscriptores')[1]);
    assert.ok(tpl.body.includes('¿qué es lo que más te preocupa de tu proyecto musical ahora mismo?'));
    assert.ok(/baja\/#baja=/.test(tpl.body), 'the template carries the unsubscribe link');
  },

  data_subject_export() {
    const env = makeEnv();
    env.post({ op: 'confirm', token: flowToConfirm(env, 'bruno@example.test', { earlyReader: true, consentVersion: V }) });
    const out = JSON.parse(env.ctx.exportarDatosDe(' Bruno@Example.test '));
    assert.strictEqual(out.found, true);
    assert.strictEqual(out.record.email, 'bruno@example.test');
    assert.ok(!('confirm_hash' in out.record), 'no secret material in the export');
    assert.deepStrictEqual(out.consents.map((c) => c.action), ['guide_requested', 'early_reader_requested', 'email_verified', 'early_reader_confirmed']);
    assert.deepStrictEqual(out.mails.map((m) => m.kind), ['verification', 'guide', 'welcome']);
    assert.deepStrictEqual(JSON.parse(env.ctx.exportarDatosDe('nadie@example.test')), { email: 'nadie@example.test', found: false });
  },

  owner_handles_requests_by_email() {
    const env = makeEnv();
    const r = env.post({ op: 'confirm', token: flowToConfirm(env, 'carla@example.test', { earlyReader: true, consentVersion: V }) });
    assert.strictEqual(env.ctx.bajaDe('Carla@Example.test'), 'unsubscribed');
    assert.strictEqual(env.ctx.bajaDe('carla@example.test'), 'not_subscribed');
    assert.strictEqual(env.post({ op: 'access', token: r.accessToken }).ok, true, 'withdrawing news keeps the guide');
    assert.strictEqual(env.ctx.borrarDatosDe('carla@example.test'), 'erased');
    assert.ok(!JSON.stringify(env.table('Suscriptores')).includes('carla@'));
    assert.strictEqual(env.post({ op: 'download', token: r.accessToken, file: 'a4' }).error, 'invalid_token');
    assert.deepStrictEqual(env.table('Consentimientos').slice(-2).map((c) => c.action + '/' + c.via), ['consent_withdrawn/owner_request', 'data_erased/owner_request']);
    assert.strictEqual(env.ctx.borrarDatosDe('nadie@example.test'), 'not_found');
  },

  no_guide_configured_yet() {
    const env = makeEnv({ props: { FILE_A4_ID: '', FILE_MOVIL_ID: '' } });
    const r = env.post({ op: 'confirm', token: flowToConfirm(env, 'sol@example.test') });
    assert.strictEqual(r.status, 'confirmed'); assert.strictEqual(r.guideAvailable, false); assert.strictEqual(r.guideMail, 'pending_guide');
    assert.deepStrictEqual(r.files, []);
    assert.deepStrictEqual(env.post({ op: 'access', token: r.accessToken }), { ok: false, error: 'guide_unavailable' });
  },
  // M014 F-1: the mail went out but the bookkeeping after it failed (a passing Sheets error). The reader must not see an
  // error, the failure is logged without personal data, and a retry of the same request sends nothing.
  success_after_send_is_never_reported_as_failure() {
    const env = makeEnv();
    const body = req('tras@example.test');
    env.onMail = () => { env.sheetError = 'Service Spreadsheets failed while accessing document with id 1ySMrLE1tFAKEidFAKEidFAKEid0000-Ljv6JY.'; };
    assert.deepStrictEqual(env.post(body), { ok: true, status: 'check_email' }, 'mail sent: success, not unavailable');
    env.onMail = null; env.sheetError = null;
    assert.strictEqual(env.mails.length, 1);
    assert.ok(env.logs.some((l) => /"stage":"after_send"/.test(l)), 'the failure is logged');
    const all = env.logs.join('\n');
    assert.ok(!/tras@example\.test/.test(all) && !/FAKEid/.test(all) && !/[0-9a-f]{32}/.test(all), 'log carries no address, id or token');
    // The browser retries the same request (same requestId): no second mail.
    assert.deepStrictEqual(env.post(body), { ok: true, status: 'check_email' });
    env.newExecution().post(body);
    assert.strictEqual(env.mails.length, 1, 'no duplicate after a lost or failed response');
    // A single passing failure is retried, so the per-address guard is stored.
    const once = makeEnv();
    let fails = 1;
    once.onMail = () => { once.sheetError = 'Service timed out: Spreadsheets'; };
    const orig = once.ctx.writeSub_;
    once.ctx.writeSub_ = function (cfg, sub) { if (once.sheetError && fails-- > 0) throw new Error(once.sheetError); once.sheetError = null; return orig(cfg, sub); };
    assert.deepStrictEqual(once.post(req('una@example.test')), { ok: true, status: 'check_email' });
    assert.ok(once.table('Suscriptores')[0].last_mail_at, 'the retried write stored last_mail_at');
  },

  confirm_link_never_sends_the_guide_twice() {
    const env = makeEnv();
    const tok = flowToConfirm(env, 'dos@example.test', { earlyReader: true, consentVersion: V });
    env.onMail = (m) => { if (/guía/.test(m.subject) || /lectores/.test(m.subject)) env.sheetError = 'Service Spreadsheets failed'; };
    const r = env.post({ op: 'confirm', token: tok });
    env.onMail = null; env.sheetError = null;
    assert.strictEqual(r.ok, true, 'guide mail sent: the page shows the guide, not an error');
    const sent = env.mails.length;
    // The row did not record the used link, but the reader opens it again: the page works and no mail is repeated.
    const again = env.post({ op: 'confirm', token: tok });
    assert.strictEqual(again.ok, true); assert.strictEqual(again.guideMail, 'already');
    // The welcome had not gone out (its consent record could not be saved, so the subscription did not happen); it may
    // now, once. The guide never goes twice, and further opens send nothing.
    env.post({ op: 'confirm', token: tok });
    const kinds = env.mails.map((m) => (/guía/.test(m.subject) && !/Confirma/.test(m.subject) ? 'guide' : /lectores/.test(m.subject) ? 'welcome' : 'other'));
    assert.strictEqual(kinds.filter((k) => k === 'guide').length, 1, 'one guide mail');
    assert.ok(kinds.filter((k) => k === 'welcome').length <= 1, 'at most one welcome');
    assert.ok(env.mails.length <= sent + 1);
    const consents = env.table('Consentimientos').filter((c) => c.action === 'early_reader_confirmed').length;
    assert.strictEqual(consents, kinds.filter((k) => k === 'welcome').length, 'a welcome only with its consent record');
  },

  brevo_and_gmail_unsubscribes_are_respected() {
    const env = makeEnv();
    const early = flowToConfirm(env, 'baja@example.test', { earlyReader: true, consentVersion: V });
    env.post({ op: 'confirm', token: early });
    env.advance(5 * 60000);
    const guide = flowToConfirm(env, 'rebote@example.test');
    env.post({ op: 'confirm', token: guide });
    assert.strictEqual(env.table('Suscriptores')[0].early_reader, 'yes');
    // Gmail's one-click «Unsubscribe» (List-Unsubscribe, handled by Brevo) and a hard bounce; plus an unknown address.
    env.brevoBlocked = [
      { email: 'Baja@example.test', reason: { code: 'unsubscribedViaEmail', message: 'x' }, blockedAt: '2026-12-03T10:00:00Z', senderEmail: 'remitente@example.test' },
      { email: 'rebote@example.test', reason: { code: 'hardBounce' }, blockedAt: '2026-12-03T10:01:00Z' },
      { email: 'desconocida@example.test', reason: { code: 'contactFlaggedAsSpam' }, blockedAt: '2026-12-03T10:02:00Z' },
    ];
    const res = JSON.parse(env.ctx.sincronizarBajasBrevo());
    assert.deepStrictEqual(res, { ok: true, blockedAtBrevo: 3, updated: 2, withdrawn: 1 });
    const [a, b] = env.table('Suscriptores');
    assert.strictEqual(a.early_reader, 'withdrawn', 'unsubscribe withdraws marketing consent');
    assert.strictEqual(a.delivery_blocked_reason, 'unsubscribedViaEmail');
    assert.strictEqual(b.early_reader, 'no'); assert.strictEqual(b.delivery_blocked_reason, 'hardBounce', 'a bounce blocks delivery only');
    assert.ok(!JSON.stringify(env.book).includes('desconocida'), 'addresses we do not hold are not stored');
    const actions = env.table('Consentimientos').map((c) => c.action + ':' + c.via);
    assert.ok(actions.includes('consent_withdrawn:brevo_unsubscribedViaEmail'));
    assert.strictEqual(actions.filter((x) => x.startsWith('delivery_blocked')).length, 2);
    // configurar() schedules the hourly sync next to the daily maintenance, once.
    env.ctx.configurar(); env.ctx.configurar();
    assert.deepStrictEqual(env.triggers.slice().sort(), ['mantenimiento', 'sincronizarBajasBrevo']);
    assert.strictEqual(JSON.parse(env.ctx.verificarConfiguracion()).unsubscribeSync, true);
    // Idempotent: a second run changes nothing.
    assert.deepStrictEqual(JSON.parse(env.ctx.sincronizarBajasBrevo()), { ok: true, blockedAtBrevo: 3, updated: 0, withdrawn: 0 });
    // Never resubscribed: no mail of any kind, the page cannot re-activate, and nothing is ever written to Brevo.
    const before = env.mails.length;
    env.advance(10 * 60000);
    assert.deepStrictEqual(env.post(req('baja@example.test', { earlyReader: true, consentVersion: V })), { ok: false, error: 'mail_failed' });
    const access = env.post({ op: 'confirm', token: early });
    assert.strictEqual(access.ok, true, 'the guide stays available on the page');
    assert.deepStrictEqual(env.post({ op: 'early_reader', token: access.accessToken, consent: true, consentVersion: V }), { ok: false, error: 'mail_failed' });
    assert.strictEqual(env.table('Suscriptores')[0].early_reader, 'withdrawn');
    assert.strictEqual(env.mails.length, before, 'blocked recipients get no mail and use no quota');
    assert.ok(env.fetches.filter((f) => /blockedContacts/.test(f.url)).every((f) => f.method === 'get'), 'read-only at Brevo');
    // Even if Brevo later lifts the block, our flag stays until the owner decides.
    env.brevoBlocked = [];
    env.ctx.sincronizarBajasBrevo();
    assert.ok(env.table('Suscriptores')[0].delivery_blocked_at);
    // The export of early readers syncs first and refuses to run without Brevo.
    env.brevoBlockedStatus = 503;
    assert.throws(() => env.ctx.exportarLectores(), /brevo_blocked_503/);
  },

  unexpected_errors_are_logged_without_personal_data() {
    const env = makeEnv();
    env.sheetError = 'Exception for ana@example.test at https://docs.google.com/x 0123456789abcdef0123 xkeysib-secretvalue0123456789';
    assert.deepStrictEqual(env.post(req('ana@example.test')), { ok: false, error: 'unavailable' });
    const line = env.logs.join('\n');
    assert.match(line, /"op":"request","stage":"handler"/);
    for (const leak of ['ana@example.test', 'docs.google.com', '0123456789abcdef0123', 'xkeysib-secretvalue']) assert.ok(!line.includes(leak), leak);
    assert.strictEqual(env.mails.length, 0, 'failure before sending: no mail, honest error');
  },
};

const out = {};
for (const [name, fn] of Object.entries(scenarios)) {
  try { fn(); out[name] = 'ok'; } catch (err) { out[name] = String(err && err.stack || err).split('\n').slice(0, 3).join(' | '); }
}
process.stdout.write(JSON.stringify(out, null, 1));
