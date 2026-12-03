/* La Trampa del Streaming: landing form, confirmation/guide page, unsubscribe page and anonymous funnel events.
 * Talks to apps-script-trampa (Apps Script web app) with "simple" requests only: POST text/plain, no credentials.
 * Privacy: nothing is stored in the browser (no cookies, localStorage or sessionStorage). Events carry only the event
 * name and the UTM parameters of the URL. Tokens arrive in the URL fragment (#), which is never sent to the server
 * hosting the page; the page removes them from the address bar before using them. */
(function () {
  'use strict';
  var CONSENT_VERSION = 'lectores-2026-12-02-v1';
  var meta = document.querySelector('meta[name="trampa-api"]');
  var api = meta ? meta.getAttribute('content') : '';
  var params = new URLSearchParams(window.location.search);
  var utm = {};
  ['source', 'medium', 'campaign', 'content', 'term'].forEach(function (k) {
    var v = params.get('utm_' + k);
    if (v) utm[k] = v.trim().toLowerCase().slice(0, 60);
  });

  // Every event is also exposed in the page for testing (window.trampaEvents) without any identifier.
  window.trampaEvents = [];
  function track(name) {
    window.trampaEvents.push(name);
    try { document.dispatchEvent(new CustomEvent('trampa:event', { detail: { name: name } })); } catch (e) { /* old browsers */ }
    if (!api) return;
    try {
      fetch(api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, credentials: 'omit', keepalive: true,
        body: JSON.stringify({ op: 'event', name: name, utm: utm }) }).catch(function () {});
    } catch (e) { /* analytics never breaks the page */ }
  }

  // Google answers the odd 503 (an HTML page, not JSON) or drops the connection. Every operation is safe to repeat (the
  // same requestId or link never sends a second mail), so a failed call is retried once, after a short pause.
  function post(body, retried) {
    if (!api) return Promise.reject(new Error('not_configured'));
    return fetch(api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, credentials: 'omit', redirect: 'follow',
      body: JSON.stringify(body) }).then(function (r) { return r.json(); }).catch(function (err) {
      if (retried) throw err;
      return new Promise(function (resolve) { setTimeout(resolve, 1500); }).then(function () { return post(body, true); });
    });
  }

  function randomId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    var a = new Uint8Array(16); crypto.getRandomValues(a);
    return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
  }

  function show(el, on) { if (el) el.hidden = !on; }

  var MESSAGES = {
    invalid_email: 'Revisa tu correo: parece que la dirección no es válida.',
    invalid_name: 'El nombre es demasiado largo o tiene caracteres no válidos.',
    invalid_consent: 'No hemos podido registrar tu preferencia. Recarga la página e inténtalo de nuevo.',
    rate_limited: 'Estamos recibiendo muchas solicitudes. Inténtalo de nuevo en unos minutos.',
    busy: 'Hay mucha actividad en este momento. Vuelve a intentarlo en unos segundos.',
    mail_failed: 'No hemos podido enviarte el correo. Inténtalo de nuevo más tarde.',
    not_configured: 'La inscripción todavía no está activa. Vuelve pronto.',
    daily_limit: 'Hoy ya hemos enviado todos los correos que podemos. Vuelve a pedir la guía mañana, por favor.',
    pilot_closed: 'La guía todavía no está disponible: estamos haciendo las últimas pruebas. Vuelve pronto.',
    unavailable: 'Algo ha fallado de nuestro lado. Inténtalo de nuevo en unos minutos.',
    network: 'No hay conexión con el servidor. Comprueba tu conexión e inténtalo de nuevo.',
    invalid_request: 'No hemos podido procesar la solicitud. Recarga la página e inténtalo de nuevo.'
  };
  function message(code) { return MESSAGES[code] || MESSAGES.unavailable; }

  // ---------- landing ----------
  function landing() {
    track('landing_view');
    var form = document.getElementById('guide-form');
    var email = document.getElementById('f-email');
    var name = document.getElementById('f-name');
    var early = document.getElementById('f-early');
    var earlyBox = document.getElementById('early-box');
    var emailError = document.getElementById('f-email-error');
    var status = document.getElementById('form-status');
    var success = document.getElementById('form-success');
    var submit = document.getElementById('f-submit');

    Array.prototype.forEach.call(document.querySelectorAll('[data-cta]'), function (a) {
      a.addEventListener('click', function (ev) {
        var primary = a.getAttribute('data-cta') === 'primary';
        track(primary ? 'cta_primary_click' : 'cta_secondary_click');
        if (!form || form.hidden) return;
        ev.preventDefault();
        document.getElementById('guia').scrollIntoView({ block: 'start' });
        if (primary) { email.focus({ preventScroll: true }); return; }
        // The secondary CTA points at the opt-in but never ticks it for the visitor: consent stays their own act.
        earlyBox.classList.add('highlight');
        early.focus({ preventScroll: true });
        setTimeout(function () { earlyBox.classList.remove('highlight'); }, 2500);
      });
    });

    if (!form) return;
    if (!api) { submit.setAttribute('aria-disabled', 'true'); status.textContent = MESSAGES.not_configured; }

    var pending = null; // {fingerprint, requestId}: a retry of the same data reuses the requestId (no second mail)
    function setEmailError(text) {
      email.setAttribute('aria-invalid', text ? 'true' : 'false');
      emailError.textContent = text || '';
      show(emailError, !!text);
    }
    email.addEventListener('input', function () { if (email.getAttribute('aria-invalid') === 'true') setEmailError(''); });

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      status.textContent = ''; status.classList.remove('error');
      var value = email.value.trim();
      if (!value) { setEmailError('Escribe tu correo para recibir la guía.'); email.focus(); return; }
      if (!email.checkValidity() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) { setEmailError(MESSAGES.invalid_email); email.focus(); return; }
      setEmailError('');
      if (!api) { status.textContent = MESSAGES.not_configured; status.classList.add('error'); return; }
      var body = { op: 'request', email: value, name: name.value.trim(), earlyReader: early.checked, website: form.website.value, utm: utm };
      if (early.checked) body.consentVersion = CONSENT_VERSION;
      var fp = JSON.stringify([body.email.toLowerCase(), body.name, body.earlyReader]);
      if (!pending || pending.fingerprint !== fp) pending = { fingerprint: fp, requestId: randomId() };
      body.requestId = pending.requestId;
      submit.disabled = true; form.setAttribute('aria-busy', 'true');
      status.textContent = 'Enviando…';
      post(body).then(function (res) {
        if (res && res.ok) {
          form.hidden = true;
          document.getElementById('success-email').textContent = value;
          success.hidden = false;
          success.focus();
          return;
        }
        var code = res && res.error;
        if (code === 'invalid_email') { setEmailError(message(code)); email.focus(); status.textContent = ''; }
        else { status.textContent = message(code); status.classList.add('error'); }
      }).catch(function () {
        status.textContent = MESSAGES.network; status.classList.add('error');
      }).then(function () { submit.disabled = false; form.removeAttribute('aria-busy'); });
    });
  }

  // ---------- fragment tokens ----------
  function takeFragment(keys) {
    var hash = window.location.hash.replace(/^#/, '');
    var out = null;
    keys.forEach(function (k) {
      var m = new RegExp('(?:^|&)' + k + '=([0-9a-f]{32}\\.[0-9a-f]{64})(?:&|$)').exec(hash);
      if (m && !out) out = { key: k, token: m[1] };
    });
    if (hash) history.replaceState(null, '', window.location.pathname + window.location.search);
    return out;
  }

  function stateSwitcher(root) {
    var states = root.querySelectorAll('[data-state]');
    return function (name, focus) {
      Array.prototype.forEach.call(states, function (s) { s.hidden = s.getAttribute('data-state') !== name; });
      var active = root.querySelector('[data-state="' + name + '"]');
      if (focus !== false && active) { var h = active.querySelector('h1, h2') || active; h.setAttribute('tabindex', '-1'); h.focus(); }
    };
  }

  // ---------- confirmation and guide ----------
  var DOWNLOAD_ERRORS = {
    file_unavailable: 'Este documento no está disponible ahora mismo. Inténtalo más tarde.',
    rate_limited: 'Has hecho muchas descargas seguidas. Espera un rato y vuelve a intentarlo.',
    invalid_token: 'Tu enlace ya no es válido. Pide la guía de nuevo desde la página de la guía.',
    access_expired: 'Tu enlace ha caducado. Pide la guía de nuevo para recibir uno nuevo.'
  };

  function guidePage() {
    var root = document.getElementById('guide-panel');
    var setState = stateSwitcher(root);
    var tok = takeFragment(['confirmar', 'acceso']);
    if (!tok) { setState('missing'); return; }
    setState('loading', false);
    var op = tok.key === 'confirmar' ? 'confirm' : 'access';
    post({ op: op, token: tok.token }).then(function (res) {
      if (!res || !res.ok) {
        var code = res && res.error;
        setState({ expired: 'expired', access_expired: 'access_expired', invalid_token: 'invalid', guide_unavailable: 'unavailable' }[code] || 'error');
        return;
      }
      var files = Array.isArray(res.files) ? res.files : [];
      if (!res.guideAvailable || !files.length) { setState('unavailable'); return; }
      // Only the documents the backend offers are shown; their links are asked for one by one, at click time.
      Array.prototype.forEach.call(root.querySelectorAll('[data-file]'), function (li) {
        li.hidden = files.indexOf(li.getAttribute('data-file')) === -1;
      });
      Array.prototype.forEach.call(root.querySelectorAll('[data-download]'), function (btn) {
        var status = btn.parentNode.querySelector('.dl-status');
        btn.addEventListener('click', function () {
          var key = btn.getAttribute('data-download');
          btn.disabled = true; btn.setAttribute('aria-busy', 'true'); status.textContent = '';
          post({ op: 'download', token: res.accessToken, file: key }).then(function (r) {
            if (r && r.ok && typeof r.url === 'string' && /^https:\/\/drive\.google\.com\//.test(r.url)) {
              window.trampaDownloads = (window.trampaDownloads || []).concat([key]);
              window.location.assign(r.url); // the file is served as an attachment: the page stays where it is
              return;
            }
            status.textContent = DOWNLOAD_ERRORS[r && r.error] || message(r && r.error);
          }).catch(function () { status.textContent = MESSAGES.network; })
            .then(function () { btn.disabled = false; btn.removeAttribute('aria-busy'); });
        });
      });
      if (res.accessDays > 0) {
        var days = document.getElementById('access-days');
        days.textContent = 'Tu enlace personal de descarga funciona durante ' + res.accessDays + ' días. Si caduca, pide la guía otra vez con el mismo correo.';
        days.hidden = false;
      }
      document.getElementById('guide-mail-note').hidden = !(op === 'confirm' && res.guideMail === 'sent');
      document.getElementById('guide-mail-failed').hidden = !(op === 'confirm' && res.guideMail === 'failed');
      var upsell = document.getElementById('early-upsell');
      var already = document.getElementById('early-already');
      upsell.hidden = !!res.earlyReader;
      already.hidden = !res.earlyReader;
      setState('ready');
      var form = document.getElementById('early-form');
      var check = document.getElementById('e-consent');
      var st = document.getElementById('early-status');
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        if (!check.checked) { st.textContent = 'Marca la casilla para confirmar que quieres recibir noticias del libro.'; st.classList.add('error'); check.focus(); return; }
        var btn = form.querySelector('button'); btn.disabled = true; st.classList.remove('error'); st.textContent = 'Guardando…';
        post({ op: 'early_reader', token: res.accessToken, consent: true, consentVersion: CONSENT_VERSION }).then(function (r) {
          if (r && r.ok) { upsell.hidden = true; already.hidden = false; already.setAttribute('tabindex', '-1'); already.focus(); return; }
          st.textContent = message(r && r.error); st.classList.add('error'); btn.disabled = false;
        }).catch(function () { st.textContent = MESSAGES.network; st.classList.add('error'); btn.disabled = false; });
      });
    }).catch(function () { setState('error'); });
  }

  // ---------- unsubscribe and erasure ----------
  function unsubscribePage() {
    var root = document.getElementById('unsub-panel');
    var setState = stateSwitcher(root);
    var tok = takeFragment(['baja']);
    if (!tok) { setState('missing'); return; }
    setState('choose', false);
    var st = document.getElementById('unsub-status');
    function run(body, done) {
      st.textContent = 'Procesando…'; st.classList.remove('error');
      post(body).then(function (r) {
        if (r && r.ok) { st.textContent = ''; setState(done); return; }
        st.textContent = r && r.error === 'invalid_token' ? 'Este enlace no es válido. Usa el enlace del último correo que recibiste.' : message(r && r.error);
        st.classList.add('error');
      }).catch(function () { st.textContent = MESSAGES.network; st.classList.add('error'); });
    }
    document.getElementById('btn-unsub').addEventListener('click', function () { run({ op: 'unsubscribe', token: tok.token }, 'unsubscribed'); });
    var eraseConfirm = document.getElementById('erase-confirm');
    document.getElementById('btn-erase').addEventListener('click', function () { eraseConfirm.hidden = false; document.getElementById('btn-erase-yes').focus(); });
    document.getElementById('btn-erase-yes').addEventListener('click', function () { run({ op: 'erase', token: tok.token, confirm: true }, 'erased'); });
  }

  var page = document.body.getAttribute('data-page');
  // Opening a second link from the mail in the same tab only changes the fragment: start again with the new token.
  if (page === 'guia' || page === 'baja') window.addEventListener('hashchange', function () { if (window.location.hash) window.location.reload(); });
  if (page === 'landing') landing();
  else if (page === 'guia') guidePage();
  else if (page === 'baja') unsubscribePage();
})();
