/**
 * La Trampa del Streaming: captación de lectores y entrega de la guía gratuita.
 *
 * Proyecto de Apps Script PROPIO, separado de apps-script/ (agenda y clases): un fallo o un despliegue aquí no
 * puede afectar a reservas ni cobros. Web app ejecutada como el propietario, acceso «Cualquier persona».
 *
 * Flujo (doble confirmación):
 *   request      formulario de la landing → registro «pending» + correo con enlace de confirmación (#confirmar=)
 *   confirm      el enlace demuestra que la persona lee ese buzón → guía entregada (página + correo) y, si lo pidió,
 *                alta como lector anticipado (consentimiento confirmado)
 *   access       enlace de la guía (#acceso=) → cuenta el acceso y dice qué documentos hay disponibles
 *   download     petición de un documento concreto (a4, movil, imprimir, rellenable) → cuenta la descarga y devuelve
 *                su enlace. Los enlaces de Drive no aparecen ni en la página ni en los correos hasta este momento.
 *   early_reader alta opcional como lector anticipado después de recibir la guía
 *   unsubscribe  baja de las comunicaciones del libro (#baja=)
 *   erase        supresión de los datos personales (mismo enlace de baja)
 *   event        contador anónimo de embudo (vista de landing y clics en CTA). Sin identificadores.
 *
 * La entrega del recurso solicitado y las comunicaciones promocionales están separadas: la guía nunca depende de
 * aceptar comunicaciones, y una baja nunca borra el acceso a la guía.
 *
 * Secretos y configuración: solo en Script Properties (ver README.md). Nada secreto en el código ni en el repositorio.
 * Correo: MAIL_MODE = off | allowlist | live. Por defecto «allowlist»: solo se envía a direcciones de MAIL_ALLOWLIST,
 * para que ninguna prueba pueda escribir a personas reales antes de la aprobación.
 * Inscripción: REGISTRATION = pilot | open. Por defecto «pilot» (falla cerrado): solo se aceptan solicitudes de las
 * direcciones exactas de MAIL_ALLOWLIST; cualquier otra recibe «pilot_closed» y no se guarda ni se envía nada.
 * Envío: MAIL_TRANSPORT = brevo (API transaccional de Brevo, plan gratuito permanente: 300 correos/día; remitente
 * SENDER_ADDRESS) | mailapp (cuenta de Google que ejecuta el script; requiere añadir script.send_mail al manifiesto).
 * El buzón de Zoho Mail solo recibe respuestas: su política de uso prohíbe enviar desde él correos automáticos. La clave
 * de Brevo vive solo en Script Properties y nunca se registra. Coste cero: al llegar a MAX_MAILS_PER_DAY (por debajo del
 * límite gratuito) el envío se PAUSA hasta el día siguiente; nunca se paga por enviar más.
 */

var MAX_BODY_BYTES = 4096;
var EMAIL_MAX = 254;
var NAME_MAX = 80;
var EMAIL_RE = /^[A-Za-z0-9.!#$%&'*+\/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;
var CONTROL_RE = /[\u0000-\u001f\u007f-\u009f\u2028\u2029\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/;
var REQUEST_ID_RE = /^[A-Za-z0-9-]{16,64}$/;
var TOKEN_RE = /^([0-9a-f]{32})\.([0-9a-f]{64})$/;
var UTM_KEYS = ['source', 'medium', 'campaign', 'content', 'term'];
var UTM_RE = /^[a-z0-9._-]{1,60}$/;

// Versiones de los textos que la persona ve al dar su consentimiento. Cambiar el texto obliga a cambiar la versión,
// y el registro de consentimientos guarda la versión aceptada.
var CONSENT_VERSIONS = ['lectores-2026-12-02-v1'];
var PRIVACY_VERSION = 'privacidad-2026-12-03-v5';

// Los cuatro documentos de la primera edición (Misión 009). Cada uno es un archivo de Drive compartido solo por enlace,
// dentro de una carpeta de entrega que no contiene nada más. El script nunca abre Drive (sin permiso de Drive): solo
// guarda el id del archivo en una Script Property y entrega el enlace de descarga a quien tiene un enlace de acceso
// válido. La primera edición está congelada (MANIFEST_SHA256.txt): los nombres son los del paquete de lanzamiento.
var FILES = {
  a4: { prop: 'FILE_A4_ID', filename: 'Las-10-metricas_Luis-Guinea_edicion-digital-A4.pdf', event: 'download_a4' },
  movil: { prop: 'FILE_MOVIL_ID', filename: 'Las-10-metricas_Luis-Guinea_edicion-movil.pdf', event: 'download_movil' },
  imprimir: { prop: 'FILE_IMPRIMIR_ID', filename: 'Radiografia-mensual_hoja-para-imprimir.pdf', event: 'download_imprimir' },
  rellenable: { prop: 'FILE_RELLENABLE_ID', filename: 'Radiografia-mensual_hoja-rellenable.pdf', event: 'download_rellenable' }
};
var FILE_KEYS = ['a4', 'movil', 'imprimir', 'rellenable'];
var DRIVE_ID_RE = /^[A-Za-z0-9_-]{20,100}$/;

// Eventos que puede enviar el navegador (anónimos). Los demás solo los registra el servidor.
var CLIENT_EVENTS = ['landing_view', 'cta_primary_click', 'cta_secondary_click'];
var SERVER_EVENTS = ['guide_request', 'guide_request_repeat', 'verification_failed', 'email_confirmed', 'guide_delivered',
  'guide_delivery_failed', 'guide_access', 'download_a4', 'download_movil', 'download_imprimir', 'download_rellenable',
  'early_reader_subscribed', 'unsubscribe', 'erase', 'pilot_rejected'];

var FIELDS = {
  request: ['op', 'requestId', 'email', 'name', 'earlyReader', 'consentVersion', 'website', 'utm'],
  confirm: ['op', 'token'],
  access: ['op', 'token'],
  download: ['op', 'token', 'file'],
  early_reader: ['op', 'token', 'consent', 'consentVersion'],
  unsubscribe: ['op', 'token'],
  erase: ['op', 'token', 'confirm'],
  event: ['op', 'name', 'utm']
};

var SHEETS = {
  subs: 'Suscriptores',
  consent: 'Consentimientos',
  events: 'Eventos',
  mail: 'Correos',
  report: 'Informe'
};

var SUB_COLS = ['id', 'email', 'name', 'status', 'created_at', 'updated_at', 'confirmed_at',
  'confirm_hash', 'confirm_expires', 'last_mail_at', 'mail_day', 'mail_day_count',
  'early_reader', 'early_reader_at', 'early_reader_version', 'welcome_sent_at',
  'guide_delivered_at', 'guide_first_access_at', 'guide_access_count', 'unsubscribed_at', 'erased_at',
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'access_renewed_at',
  'delivery_blocked_at', 'delivery_blocked_reason'];
var CONSENT_COLS = ['timestamp', 'subscriber_id', 'action', 'purpose', 'legal_basis', 'text_version', 'via'];
var EVENT_COLS = ['date', 'event', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
var MAIL_COLS = ['timestamp', 'subscriber_id', 'kind', 'result'];

var DEFAULTS = {
  SITE_URL: 'https://luisguinea.com/la-trampa-del-streaming/',
  MAIL_MODE: 'allowlist',
  MAIL_ALLOWLIST: '',
  REGISTRATION: 'pilot',
  MAIL_TRANSPORT: 'brevo',
  MAX_MAILS_PER_DAY: '280',
  SENDER_NAME: 'Luis Guinea',
  REPLY_TO: '',
  CONFIRM_HOURS: '48',
  ACCESS_DAYS: '365',
  MAX_DOWNLOADS_PER_HOUR: '20',
  MAX_MAILS_PER_ADDRESS_DAY: '3',
  MIN_MINUTES_BETWEEN_MAILS: '2',
  MAX_REQUESTS_PER_HOUR: '120',
  MAX_EVENTS_PER_HOUR: '3000',
  PENDING_RETENTION_DAYS: '30',
  TIME_ZONE: 'Europe/Madrid'
};

// ---------- diagnóstico sin datos personales ----------

/**
 * Deja constancia de un fallo para el propietario (Apps Script › Ejecuciones / Cloud Logging): solo la operación, la
 * etapa y la clase de error. El mensaje se recorta y se le quitan direcciones, enlaces, claves y valores hexadecimales
 * (ids y tokens); nunca se registra el contenido de la petición. Nunca lanza.
 */
function logIssue_(op, stage, err) {
  try {
    var msg = String(err && err.message || '').replace(/https?:\/\/\S+/g, '[url]').replace(/[^\s@]+@[^\s@]+/g, '[email]')
      .replace(/xkeysib-[A-Za-z0-9-]+/g, '[key]').replace(/[0-9a-f]{16,}/gi, '[hex]').replace(/[A-Za-z0-9_-]{20,}/g, '[id]').slice(0, 160);
    console.error(JSON.stringify({ trampa: 'issue', op: String(op || '').slice(0, 20), stage: String(stage), error: String(err && err.name || 'Error').slice(0, 40), message: msg }));
  } catch (e) { /* el diagnóstico nunca cambia la respuesta */ }
}

/**
 * Registro que sigue a un correo YA enviado. Si falla (p. ej. un error pasajero de Sheets), se registra el fallo, se
 * reintenta una vez y la respuesta sigue siendo la del envío: la persona no ve un error por algo que sí ocurrió.
 * `fn` debe poder repetirse sin efectos dobles (escribir la fila de la persona, no añadir filas).
 */
function afterSend_(op, fn) {
  try { fn(); } catch (e1) {
    logIssue_(op, 'after_send', e1);
    try { fn(); } catch (e2) { logIssue_(op, 'after_send_retry', e2); }
  }
}

/** Marca de «este correo ya salió» que no depende de Sheets (6 h): un reintento del mismo enlace o petición no reenvía. */
function markSent_(key) { try { CacheService.getScriptCache().put(key, '1', 21600); } catch (e) { logIssue_('mark', 'cache', e); } }
function wasSent_(key) { try { return CacheService.getScriptCache().get(key) === '1'; } catch (e) { return false; } }

// ---------- configuración ----------

function loadConfig_() {
  var p = PropertiesService.getScriptProperties();
  var get = function (k) { var v = p.getProperty(k); return v === null || v === undefined || v === '' ? DEFAULTS[k] : v; };
  var cfg = {
    sheetId: p.getProperty('SHEET_ID'),
    secret: p.getProperty('HMAC_SECRET'),
    files: {},
    siteUrl: get('SITE_URL'),
    mailMode: get('MAIL_MODE'),
    allowlist: String(get('MAIL_ALLOWLIST') || '').split(',').map(function (s) { return s.trim().toLowerCase(); }).filter(String),
    registration: get('REGISTRATION'),
    transport: get('MAIL_TRANSPORT'),
    maxMailsDayTotal: Number(get('MAX_MAILS_PER_DAY')),
    senderAddress: String(p.getProperty('SENDER_ADDRESS') || '').trim().toLowerCase(),
    brevoKey: String(p.getProperty('BREVO_API_KEY') || '').trim(),
    senderName: get('SENDER_NAME'),
    replyTo: get('REPLY_TO'),
    confirmHours: Number(get('CONFIRM_HOURS')),
    accessDays: Number(get('ACCESS_DAYS')),
    maxDownloadsHour: Number(get('MAX_DOWNLOADS_PER_HOUR')),
    maxMailsDay: Number(get('MAX_MAILS_PER_ADDRESS_DAY')),
    minMinutesBetween: Number(get('MIN_MINUTES_BETWEEN_MAILS')),
    maxRequestsHour: Number(get('MAX_REQUESTS_PER_HOUR')),
    maxEventsHour: Number(get('MAX_EVENTS_PER_HOUR')),
    pendingRetentionDays: Number(get('PENDING_RETENTION_DAYS')),
    tz: get('TIME_ZONE')
  };
  if (!cfg.sheetId || !cfg.secret || cfg.secret.length < 32) throw new Error('not_configured');
  if (['off', 'allowlist', 'live'].indexOf(cfg.mailMode) === -1) throw new Error('not_configured');
  if (['pilot', 'open'].indexOf(cfg.registration) === -1) throw new Error('not_configured');
  if (['brevo', 'mailapp'].indexOf(cfg.transport) === -1 || !(cfg.maxMailsDayTotal >= 1)) throw new Error('not_configured');
  // Con el envío activo, la configuración de Brevo tiene que estar completa.
  if (cfg.transport === 'brevo' && cfg.mailMode !== 'off') {
    if (!/^xkeysib-[A-Za-z0-9-]{20,}$/.test(cfg.brevoKey) || !EMAIL_RE.test(cfg.senderAddress)) throw new Error('not_configured');
  }
  // https only; plain http is accepted solely for the local test server (tools/trampa_dev_server.js).
  if (!/^(https:\/\/|http:\/\/127\.0\.0\.1:\d+\/)/.test(cfg.siteUrl) || !/\/$/.test(cfg.siteUrl)) throw new Error('not_configured');
  if (!(cfg.accessDays >= 0) || !(cfg.maxDownloadsHour >= 1)) throw new Error('not_configured');
  // Un documento sin id simplemente no se ofrece; un id con forma rara es un error de configuración, no un enlace.
  FILE_KEYS.forEach(function (k) {
    var id = p.getProperty(FILES[k].prop);
    if (id === null || id === undefined || id === '') return;
    if (!DRIVE_ID_RE.test(id)) throw new Error('not_configured');
    cfg.files[k] = id;
  });
  // La guía está disponible si hay al menos una de las dos ediciones.
  cfg.guideAvailable = !!(cfg.files.a4 || cfg.files.movil);
  return cfg;
}

// ---------- utilidades ----------

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function hex_(bytes) { return bytes.map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join(''); }

function sha256Hex_(text) {
  return hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8));
}

function hmacHex_(cfg, value) { return hex_(Utilities.computeHmacSha256Signature(value, cfg.secret)); }

function randomHex_(chars) {
  var out = '';
  while (out.length < chars) out += Utilities.getUuid().replace(/-/g, '').toLowerCase();
  return out.slice(0, chars);
}

function safeEqual_(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  var diff = 0;
  for (var i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function nowIso_() { return new Date(Date.now()).toISOString(); }

function day_(cfg, ms) { return Utilities.formatDate(new Date(ms), cfg.tz, 'yyyy-MM-dd'); }

function onlyFields_(raw, allowed) {
  for (var k in raw) if (Object.prototype.hasOwnProperty.call(raw, k) && allowed.indexOf(k) === -1) return false;
  return true;
}

function cleanText_(value, max) {
  if (value === undefined || value === null || value === '') return '';
  if (typeof value !== 'string') return null;
  if (CONTROL_RE.test(value.replace(/[\r\n\t]/g, ' '))) return null;
  var v = value.replace(/\s+/g, ' ').trim();
  return v.length > max ? null : v;
}

function normalizeEmail_(value) {
  if (typeof value !== 'string') return null;
  var v = value.trim().toLowerCase();
  if (!v || v.length > EMAIL_MAX || CONTROL_RE.test(v) || !EMAIL_RE.test(v)) return null;
  return v;
}

/** UTM: solo minúsculas, cifras, punto, guion y guion bajo. Un valor raro no rompe nada: se guarda «(invalid)». */
function cleanUtm_(raw) {
  var out = {};
  var src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  UTM_KEYS.forEach(function (k) {
    var v = src[k];
    if (v === undefined || v === null || v === '') { out[k] = '(none)'; return; }
    v = typeof v === 'string' ? v.trim().toLowerCase() : '';
    out[k] = UTM_RE.test(v) ? v : '(invalid)';
  });
  return out;
}

/**
 * Celda de texto para Sheets. El apóstrofo inicial fuerza texto (Sheets no lo muestra ni lo devuelve): evita que un
 * id como «12e45…» se convierta en número y que un valor que empiece por = + - @ se ejecute como fórmula.
 */
function cell_(v) {
  if (v === null || v === undefined || v === '') return '';
  if (typeof v === 'number') return v;
  return "'" + String(v);
}

function parseToken_(raw) {
  var m = typeof raw === 'string' ? TOKEN_RE.exec(raw) : null;
  return m ? { id: m[1], secret: m[2] } : null;
}

function signedToken_(cfg, purpose, id) { return id + '.' + hmacHex_(cfg, purpose + ':' + id); }

function checkSigned_(cfg, purpose, tok) { return safeEqual_(hmacHex_(cfg, purpose + ':' + tok.id), tok.secret); }

/** Profundidad del cerrojo de esta ejecución: el contador de envíos solo se toca con el cerrojo del script tomado. */
var LOCK_DEPTH_ = 0;

function withLock_(fn) {
  if (LOCK_DEPTH_ > 0) return fn(); // ya dentro del cerrojo de esta misma ejecución
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return { ok: false, error: 'busy' };
  LOCK_DEPTH_++;
  try { return fn(); } finally { LOCK_DEPTH_--; lock.releaseLock(); }
}

// ---------- almacenamiento (Google Sheets privada del propietario) ----------

function book_(cfg) { return SpreadsheetApp.openById(cfg.sheetId); }

function sheet_(cfg, key) {
  var ss = book_(cfg);
  var name = SHEETS[key];
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    var cols = { subs: SUB_COLS, consent: CONSENT_COLS, events: EVENT_COLS, mail: MAIL_COLS, report: ['informe'] }[key];
    sh.getRange(1, 1, 1, cols.length).setValues([cols]);
  }
  return sh;
}

function readSubs_(cfg) {
  var values = sheet_(cfg, 'subs').getDataRange().getValues();
  var rows = [];
  for (var r = 1; r < values.length; r++) {
    var o = { _row: r + 1 };
    SUB_COLS.forEach(function (c, i) { var v = values[r][i]; o[c] = v === undefined ? '' : v; });
    if (o.id) rows.push(o);
  }
  return rows;
}

function findSub_(cfg, pred) {
  var rows = readSubs_(cfg);
  for (var i = 0; i < rows.length; i++) if (pred(rows[i])) return rows[i];
  return null;
}

function writeSub_(cfg, sub) {
  sub.updated_at = nowIso_();
  var row = SUB_COLS.map(function (c) { return cell_(sub[c]); });
  var sh = sheet_(cfg, 'subs');
  if (sub._row) sh.getRange(sub._row, 1, 1, SUB_COLS.length).setValues([row]);
  else { sh.appendRow(row); sub._row = sh.getLastRow(); }
}

function logConsent_(cfg, subId, action, purpose, basis, version, via) {
  sheet_(cfg, 'consent').appendRow([nowIso_(), subId, action, purpose, basis, version || '', via].map(cell_));
}

/** Evento de embudo: una fila por evento, sin identificadores ni hora exacta (solo el día). */
function logEvent_(cfg, name, utm) {
  var u = utm || cleanUtm_(null);
  // Contador agregado de embudo: si falla no debe tumbar la operación de la persona (ni hacer creer que no se envió nada).
  try { sheet_(cfg, 'events').appendRow([day_(cfg, Date.now()), name, u.source, u.medium, u.campaign, u.content, u.term].map(cell_)); }
  catch (e) { logIssue_('event', 'events_sheet', e); }
}

function utmOf_(sub) {
  return { source: sub.utm_source || '(none)', medium: sub.utm_medium || '(none)', campaign: sub.utm_campaign || '(none)',
    content: sub.utm_content || '(none)', term: sub.utm_term || '(none)' };
}

// ---------- correo ----------

var BREVO_SEND_URL = 'https://api.brevo.com/v3/smtp/email';

/** Piloto: solo direcciones exactas de la lista (no dominios). */
function pilotAllowed_(cfg, email) { return cfg.registration === 'open' || cfg.allowlist.indexOf(email) !== -1; }

function mailAllowed_(cfg, to) {
  if (cfg.mailMode === 'live') return true;
  if (cfg.mailMode === 'off') return false;
  var domain = to.split('@')[1];
  return cfg.allowlist.indexOf(to) !== -1 || cfg.allowlist.indexOf('@' + domain) !== -1;
}

/** Devuelve 'sent' | 'suppressed' (modo de pruebas) | 'blocked' (bloqueado en Brevo) | 'paused' (tope diario) | 'failed'. Nunca lanza. El registro no guarda la dirección. */
function sendMail_(cfg, sub, kind, msg) {
  var result;
  // Destinatario bloqueado en Brevo (baja desde Gmail/Brevo, queja o rebote): no se intenta ni gasta cupo.
  if (sub.delivery_blocked_at) result = 'blocked';
  else if (!mailAllowed_(cfg, sub.email)) result = 'suppressed';
  else {
    try {
      if (!takeDailySend_(cfg)) throw new Error('paused');
      if (cfg.transport === 'brevo') brevoSend_(cfg, sub, msg);
      else {
        if (MailApp.getRemainingDailyQuota() < 1) throw new Error('quota');
        var m = { to: sub.email, subject: msg.subject, body: msg.body, htmlBody: msg.html, name: cfg.senderName };
        if (cfg.replyTo) m.replyTo = cfg.replyTo;
        MailApp.sendEmail(m);
      }
      result = 'sent';
    } catch (err) { result = err && err.message === 'paused' ? 'paused' : 'failed'; }
  }
  try { sheet_(cfg, 'mail').appendRow([nowIso_(), sub.id, kind, result].map(cell_)); } catch (e) { /* registro auxiliar */ }
  return result;
}

/**
 * Tope de envíos en cualquier ventana de 24 horas (MAX_MAILS_PER_DAY, por defecto 280, por debajo de los 300 diarios de
 * Brevo Free, cuyo huso de reinicio no está documentado). Cubetas por hora de las últimas 25 horas: cualquier intervalo
 * de 24 h cabe en ellas, así que nunca se superan 280 envíos en 24 h, sea cual sea la hora a la que reinicie Brevo.
 * Atómico: solo cuenta con el cerrojo del script tomado (las peticiones concurrentes se serializan; sin cerrojo no se
 * envía nada). Cuenta ANTES de enviar y no hay reintentos automáticos: un fallo o un tiempo de espera también gasta
 * cupo, de modo que la cuenta nunca queda por debajo de lo enviado. Devuelve false si hay que pausar.
 */
function takeDailySend_(cfg) {
  if (LOCK_DEPTH_ < 1) return false;
  var props = PropertiesService.getScriptProperties();
  var hour = Math.floor(Date.now() / 3600000);
  var log = {};
  try { log = JSON.parse(props.getProperty('MAIL_SEND_LOG') || '{}') || {}; } catch (e) { log = {}; }
  var kept = {}, total = 0;
  Object.keys(log).forEach(function (h) {
    var n = Number(log[h]) || 0;
    if (Number(h) > hour - 25 && Number(h) <= hour && n > 0) { kept[h] = n; total += n; }
  });
  if (total >= cfg.maxMailsDayTotal) return false;
  kept[hour] = (kept[hour] || 0) + 1;
  props.setProperty('MAIL_SEND_LOG', JSON.stringify(kept));
  return true;
}

/** Envíos contados en las últimas 24-25 horas (para el informe del propietario). */
function mailsInWindow_() {
  var hour = Math.floor(Date.now() / 3600000), total = 0, log = {};
  try { log = JSON.parse(PropertiesService.getScriptProperties().getProperty('MAIL_SEND_LOG') || '{}') || {}; } catch (e) { log = {}; }
  Object.keys(log).forEach(function (h) { if (Number(h) > hour - 25 && Number(h) <= hour) total += Number(log[h]) || 0; });
  return total;
}

/**
 * Envía un correo con la API transaccional de Brevo. No guardamos ni usamos sus estadísticas de aperturas o clics.
 * Lanza si Brevo no lo acepta (clave, IP bloqueada, cuenta sin aprobar, límite): el correo cuenta como fallido.
 */
function brevoSend_(cfg, sub, msg) {
  // Seguimiento al mínimo que permite el plan: contactPixelTrackingConsent=false anonimiza aperturas y clics (solo
  // agregados) si la cuenta tiene activado el consentimiento de seguimiento por contacto; removeTrackingPixel=true quita
  // el píxel en los planes que lo admiten (Brevo lo ignora en el gratuito). Nunca enviamos true.
  var mail = { sender: { email: cfg.senderAddress, name: cfg.senderName },
    to: [{ email: sub.email, contactPixelTrackingConsent: false, removeTrackingPixel: true }],
    subject: msg.subject, htmlContent: msg.html, textContent: msg.body, tags: ['trampa'] };
  // Brevo no guarda reply-to por remitente: se manda en cada llamada (por defecto, el propio remitente).
  mail.replyTo = { email: cfg.replyTo || cfg.senderAddress, name: cfg.senderName };
  var r = UrlFetchApp.fetch(BREVO_SEND_URL, { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    followRedirects: false, headers: { accept: 'application/json', 'api-key': cfg.brevoKey }, payload: JSON.stringify(mail) });
  var code = r.getResponseCode();
  if (code !== 201 && code !== 200) throw new Error('brevo_' + code);
}

function esc_(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function htmlMail_(paragraphs, button, footer) {
  var p = paragraphs.map(function (t) { return '<p style="margin:0 0 16px;font:16px/1.55 Georgia,serif;color:#0B1D45">' + esc_(t) + '</p>'; }).join('');
  var b = button ? '<p style="margin:24px 0"><a href="' + esc_(button.href) + '" style="display:inline-block;background:#002E82;color:#FFFFFF;' +
    'font:700 16px/1 Arial,sans-serif;padding:14px 22px;border-radius:2px;text-decoration:none">' + esc_(button.label) + '</a></p>' : '';
  var f = footer.map(function (t) { return '<p style="margin:0 0 8px;font:13px/1.5 Arial,sans-serif;color:#5A6784">' + t + '</p>'; }).join('');
  return '<div style="background:#FFFFFF;padding:32px 20px"><div style="max-width:560px;margin:0 auto">' +
    '<p style="margin:0 0 24px;font:800 12px/1.4 Arial,sans-serif;letter-spacing:.14em;color:#002E82">LUIS GUINEA · LA TRAMPA DEL STREAMING</p>' +
    p + b + '<hr style="border:0;border-top:1px solid #DBE3F0;margin:28px 0 16px">' + f + '</div></div>';
}

function greeting_(sub) { return sub.name ? 'Hola, ' + sub.name + ':' : 'Hola:'; }

function verificationMail_(cfg, sub, token) {
  var link = cfg.siteUrl + 'guia/#confirmar=' + token;
  var intro = 'Has pedido la guía «Las 10 métricas que todo artista independiente debería medir». Para enviártela, confirma que esta dirección es tuya:';
  var extra = sub.early_reader === 'pending' ? 'Al confirmar también quedarás en la lista de lectores anticipados de La Trampa del Streaming, como pediste. Podrás darte de baja cuando quieras.' : '';
  var ignore = 'Si no has sido tú, ignora este correo: sin confirmación no te escribiremos más y la solicitud se borra en ' + cfg.pendingRetentionDays + ' días.';
  var paras = [greeting_(sub), intro].concat(extra ? [extra] : []);
  return {
    subject: 'Confirma tu correo para recibir la guía',
    body: paras.join('\n\n') + '\n\n' + link + '\n\nEl enlace caduca en ' + cfg.confirmHours + ' horas.\n\n' + ignore + '\n\nLuis Guinea\n' + cfg.siteUrl,
    html: htmlMail_(paras, { href: link, label: 'Confirmar y recibir la guía' },
      ['El enlace caduca en ' + cfg.confirmHours + ' horas.', esc_(ignore), 'Luis Guinea · <a href="' + esc_(cfg.siteUrl) + '" style="color:#002E82">' + esc_(cfg.siteUrl) + '</a>'])
  };
}

function unsubscribeFooter_(cfg, sub) {
  var link = cfg.siteUrl + 'baja/#baja=' + signedToken_(cfg, 'unsub', sub.id);
  return { text: 'Darte de baja o borrar tus datos: ' + link, html: 'Puedes <a href="' + esc_(link) + '" style="color:#002E82">darte de baja o borrar tus datos</a> cuando quieras.' };
}

var FILE_LINES = {
  a4: 'Edición digital A4: para leer en el ordenador o la tableta, o para imprimir.',
  movil: 'Edición para móvil: la misma guía, recompuesta para leerla en el teléfono.',
  imprimir: 'Radiografía mensual para imprimir: la hoja de trabajo, para rellenarla a mano.',
  rellenable: 'Radiografía mensual rellenable: la misma hoja, para completarla en el ordenador.'
};

function guideMail_(cfg, sub) {
  var link = cfg.siteUrl + 'guia/#acceso=' + signedToken_(cfg, 'access', sub.id);
  var lines = FILE_KEYS.filter(function (k) { return cfg.files[k]; }).map(function (k) { return FILE_LINES[k]; });
  var paras = [greeting_(sub), 'Aquí tienes «Las 10 métricas que todo artista independiente debería medir». En tu página de descarga encontrarás:']
    .concat(lines.map(function (l) { return '· ' + l; }))
    .concat(['Guarda este correo: el enlace es personal y te sirve durante ' + cfg.accessDays + ' días para volver a descargar los documentos.']);
  var footer = ['Recibes este correo porque pediste la guía en ' + esc_(cfg.siteUrl) + '.'];
  var text = paras.join('\n\n') + '\n\n' + link + '\n\nLuis Guinea';
  if (sub.early_reader === 'yes' || sub.early_reader === 'pending') { var u = unsubscribeFooter_(cfg, sub); footer.push(u.html); text += '\n\n' + u.text; }
  return { subject: 'Tu guía: Las 10 métricas que todo artista independiente debería medir', body: text,
    html: htmlMail_(paras, { href: link, label: 'Ir a mis descargas' }, footer) };
}

function welcomeMail_(cfg, sub) {
  var u = unsubscribeFooter_(cfg, sub);
  var paras = [greeting_(sub),
    'Gracias por apuntarte a la lista de lectores anticipados de La Trampa del Streaming.',
    'Estoy escribiendo un libro sobre cómo construir una carrera musical independiente con criterio, en un ecosistema que confunde con facilidad atención, validación y progreso.',
    'Te escribiré cuando haya avances que merezcan tu tiempo: cómo va el libro y cuándo y cómo podrás leerlo. Nada más. Si en algún momento ya no te interesa, puedes darte de baja con un clic.'];
  return { subject: 'Ya estás en la lista de lectores anticipados de La Trampa del Streaming',
    body: paras.join('\n\n') + '\n\nLuis Guinea\n\n' + u.text,
    html: htmlMail_(paras, null, ['Luis Guinea', u.html]) };
}

/**
 * CORREO 04 · pregunta opcional a los lectores anticipados. DESACTIVADO: es solo una plantilla y ningún flujo lo envía. Está pensado para
 * enviarlo a mano (o desde la herramienta de envío que el autor apruebe) únicamente a lectores anticipados con
 * consentimiento activo, nunca a quien solo pidió la guía. Ver 17_Launch_Integration/05_Email/.
 */
function feedbackMail_(cfg, sub) {
  var u = unsubscribeFooter_(cfg, sub);
  var paras = [greeting_(sub),
    'Te escribo porque te apuntaste a la lista de lectores anticipados de La Trampa del Streaming.',
    'Mientras sigo escribiendo, quiero hacerte una sola pregunta: ¿qué es lo que más te preocupa de tu proyecto musical ahora mismo?',
    'Puedes responder a este correo con una frase o con todo lo que quieras contar. Leo todas las respuestas y me ayudan a decidir qué necesita el libro. No publicaré nada de lo que me cuentes sin pedirte permiso.',
    'Si prefieres no responder, no pasa nada: seguirás recibiendo solo noticias del libro.'];
  return { subject: 'Una pregunta sobre tu proyecto musical',
    body: paras.join('\n\n') + '\n\nLuis Guinea\n\n' + u.text,
    html: htmlMail_(paras, null, ['Luis Guinea', u.html]) };
}

/** Límite por dirección: como mucho MAX_MAILS_PER_ADDRESS_DAY correos al día y uno cada MIN_MINUTES_BETWEEN_MAILS. */
function canMail_(cfg, sub) {
  var now = Date.now();
  if (sub.last_mail_at && now - Date.parse(sub.last_mail_at) < cfg.minMinutesBetween * 60000) return false;
  if (sub.mail_day === day_(cfg, now) && Number(sub.mail_day_count || 0) >= cfg.maxMailsDay) return false;
  return true;
}

function noteMail_(cfg, sub) {
  var today = day_(cfg, Date.now());
  sub.mail_day_count = sub.mail_day === today ? Number(sub.mail_day_count || 0) + 1 : 1;
  sub.mail_day = today;
  sub.last_mail_at = nowIso_();
}

// ---------- límites globales (CacheService, mejor esfuerzo) ----------

function overLimit_(prefix, max) {
  var cache = CacheService.getScriptCache();
  var key = prefix + ':' + Math.floor(Date.now() / 3600000);
  var n = Number(cache.get(key) || 0);
  if (n >= max) return true;
  cache.put(key, String(n + 1), 3700);
  return false;
}

// ---------- entrada ----------

function doGet() { return json_({ ok: true, service: 'la-trampa-del-streaming' }); }

function doPost(e) {
  var op = '';
  try {
    var contents = e && e.postData && e.postData.contents;
    if (typeof contents !== 'string' || !contents || contents.length > MAX_BODY_BYTES) return json_({ ok: false, error: 'invalid_request' });
    var raw;
    try { raw = JSON.parse(contents); } catch (parseErr) { return json_({ ok: false, error: 'invalid_request' }); }
    if (!raw || typeof raw !== 'object' || Array.isArray(raw) || typeof raw.op !== 'string' ||
        !Object.prototype.hasOwnProperty.call(FIELDS, raw.op) || !onlyFields_(raw, FIELDS[raw.op])) {
      return json_({ ok: false, error: 'invalid_request' });
    }
    op = raw.op;
    return json_(handle_(loadConfig_(), raw));
  } catch (err) {
    if (!(err && err.message === 'not_configured')) logIssue_(op, 'handler', err);
    return json_({ ok: false, error: err && err.message === 'not_configured' ? 'not_configured' : 'unavailable' });
  }
}

function handle_(cfg, raw) {
  switch (raw.op) {
    case 'event': return recordEvent_(cfg, raw);
    case 'request': return requestGuide_(cfg, raw);
    case 'confirm': return confirm_(cfg, raw);
    case 'access': return access_(cfg, raw);
    case 'download': return download_(cfg, raw);
    case 'early_reader': return earlyReader_(cfg, raw);
    case 'unsubscribe': return unsubscribe_(cfg, raw);
    case 'erase': return erase_(cfg, raw);
  }
  return { ok: false, error: 'invalid_request' };
}

// ---------- eventos anónimos ----------

function recordEvent_(cfg, raw) {
  if (CLIENT_EVENTS.indexOf(raw.name) === -1) return { ok: false, error: 'invalid_event' };
  if (overLimit_('ev', cfg.maxEventsHour)) return { ok: false, error: 'rate_limited' };
  logEvent_(cfg, raw.name, cleanUtm_(raw.utm));
  return { ok: true };
}

// ---------- 1. solicitud de la guía ----------

function validateRequest_(raw) {
  if (typeof raw.requestId !== 'string' || !REQUEST_ID_RE.test(raw.requestId)) return { error: 'invalid_request' };
  var email = normalizeEmail_(raw.email);
  if (!email) return { error: 'invalid_email' };
  var name = cleanText_(raw.name, NAME_MAX);
  if (name === null) return { error: 'invalid_name' };
  if (raw.earlyReader !== undefined && typeof raw.earlyReader !== 'boolean') return { error: 'invalid_request' };
  var early = raw.earlyReader === true;
  if (early && CONSENT_VERSIONS.indexOf(raw.consentVersion) === -1) return { error: 'invalid_consent' };
  if (raw.website !== undefined && typeof raw.website !== 'string') return { error: 'invalid_request' };
  return { value: { requestId: raw.requestId, email: email, name: name, early: early, consentVersion: early ? raw.consentVersion : '',
    honeypot: !!(raw.website && raw.website.trim()), utm: cleanUtm_(raw.utm) } };
}

var CHECK_EMAIL = { ok: true, status: 'check_email' };

function requestGuide_(cfg, raw) {
  var v = validateRequest_(raw);
  if (v.error) return { ok: false, error: v.error };
  var req = v.value;
  // Un bot que rellena el campo oculto recibe la misma respuesta que una persona y no provoca nada.
  if (req.honeypot) return CHECK_EMAIL;
  // Piloto: una dirección que no está autorizada no deja rastro (ni fila, ni consentimiento, ni correo). Solo un contador anónimo.
  if (!pilotAllowed_(cfg, req.email)) {
    if (!overLimit_('pr', cfg.maxRequestsHour)) logEvent_(cfg, 'pilot_rejected', cleanUtm_(null));
    return { ok: false, error: 'pilot_closed' };
  }

  var cache = CacheService.getScriptCache();
  var fp = sha256Hex_([req.email, req.name, req.early, req.consentVersion].join('|'));
  var seen = cache.get('req:' + req.requestId);
  if (seen) return seen === fp ? CHECK_EMAIL : { ok: false, error: 'invalid_request' };
  if (overLimit_('rq', cfg.maxRequestsHour)) return { ok: false, error: 'rate_limited' };

  return withLock_(function () {
    if (cache.get('req:' + req.requestId)) return CHECK_EMAIL;
    var sub = findSub_(cfg, function (s) { return s.email === req.email && s.status !== 'erased'; });
    // Bloqueado en Brevo (pidió no recibir correos): no se toca su ficha ni su enlace vigente, y no se le escribe.
    if (sub && sub.delivery_blocked_at) {
      logEvent_(cfg, 'verification_failed', req.utm);
      cache.put('req:' + req.requestId, fp, 21600);
      return { ok: false, error: 'mail_failed' };
    }
    var isNew = !sub;
    if (isNew) {
      sub = { id: randomHex_(32), email: req.email, name: req.name, status: 'pending', created_at: nowIso_(), early_reader: 'no',
        guide_access_count: 0, mail_day_count: 0, utm_source: req.utm.source, utm_medium: req.utm.medium,
        utm_campaign: req.utm.campaign, utm_content: req.utm.content, utm_term: req.utm.term };
    } else if (req.name && !sub.name) sub.name = req.name;

    // El alta como lector anticipado no es efectiva hasta confirmar el correo (doble confirmación).
    if (req.early && sub.early_reader !== 'yes') {
      sub.early_reader = 'pending';
      sub.early_reader_version = req.consentVersion;
    }

    var token = null;
    if (canMail_(cfg, sub)) {
      var secret = randomHex_(64);
      token = sub.id + '.' + secret;
      sub.confirm_hash = sha256Hex_('confirm:' + secret);
      sub.confirm_expires = new Date(Date.now() + cfg.confirmHours * 3600000).toISOString();
    }
    writeSub_(cfg, sub);

    if (isNew) logConsent_(cfg, sub.id, 'guide_requested', 'guide_delivery', 'request (RGPD 6.1.b)', PRIVACY_VERSION, 'landing');
    if (req.early && sub.early_reader === 'pending') {
      logConsent_(cfg, sub.id, 'early_reader_requested', 'early_reader_updates', 'consent (RGPD 6.1.a), pending confirmation', req.consentVersion, 'landing');
    }
    logEvent_(cfg, isNew ? 'guide_request' : 'guide_request_repeat', req.utm);

    if (token) {
      var res = sendMail_(cfg, sub, 'verification', verificationMail_(cfg, sub, token));
      if (res === 'sent' || res === 'suppressed') {
        // El correo ya salió: primero la marca que impide reenviarlo con el mismo requestId; luego el registro, que
        // si falla no convierte la respuesta en un error (la persona sí tiene el correo).
        cache.put('req:' + req.requestId, fp, 21600);
        noteMail_(cfg, sub);
        afterSend_('request', function () { writeSub_(cfg, sub); });
      } else {
        logEvent_(cfg, 'verification_failed', req.utm);
        cache.put('req:' + req.requestId, fp, 21600);
        return { ok: false, error: res === 'paused' ? 'daily_limit' : 'mail_failed' };
      }
    }
    // Misma respuesta exista o no la dirección, y también si se ha frenado un reenvío: no revela quién está apuntado.
    cache.put('req:' + req.requestId, fp, 21600);
    return CHECK_EMAIL;
  });
}

// ---------- 2. confirmación del correo y entrega ----------

/** Qué documentos están disponibles (solo las claves, nunca los enlaces). */
function fileList_(cfg) { return FILE_KEYS.filter(function (k) { return !!cfg.files[k]; }); }

function guideResponse_(cfg, sub, extra) {
  var out = { ok: true, status: 'confirmed', earlyReader: sub.early_reader === 'yes', guideAvailable: cfg.guideAvailable,
    files: cfg.guideAvailable ? fileList_(cfg) : [], accessDays: cfg.accessDays,
    accessToken: signedToken_(cfg, 'access', sub.id), unsubscribeToken: signedToken_(cfg, 'unsub', sub.id) };
  for (var k in extra) out[k] = extra[k];
  return out;
}

/** El enlace de acceso dura ACCESS_DAYS desde la última confirmación (0 = sin caducidad). Pedir la guía otra vez lo renueva. */
function accessExpired_(cfg, sub) {
  if (!cfg.accessDays) return false;
  var since = Date.parse(sub.access_renewed_at || sub.confirmed_at);
  return !isFinite(since) || Date.now() > since + cfg.accessDays * 86400000;
}

/** Devuelve true si ha enviado un correo (la bienvenida). Un destinatario bloqueado en Brevo no se reactiva nunca. */
function activateEarlyReader_(cfg, sub, version, via, basis) {
  if (sub.delivery_blocked_at) return false;
  var wasYes = sub.early_reader === 'yes';
  // Primero la constancia del consentimiento: si no se puede guardar, el alta no se produce.
  if (!wasYes) logConsent_(cfg, sub.id, 'early_reader_confirmed', 'early_reader_updates', basis, version, via);
  sub.early_reader = 'yes';
  sub.early_reader_at = nowIso_();
  sub.early_reader_version = version;
  sub.unsubscribed_at = '';
  if (!wasYes) logEvent_(cfg, 'early_reader_subscribed', utmOf_(sub));
  if (!sub.welcome_sent_at && !wasSent_('wl:' + sub.id)) {
    var r = sendMail_(cfg, sub, 'welcome', welcomeMail_(cfg, sub));
    if (r === 'sent' || r === 'suppressed') { markSent_('wl:' + sub.id); sub.welcome_sent_at = nowIso_(); return true; }
  }
  return false;
}

function confirm_(cfg, raw) {
  var tok = parseToken_(raw.token);
  if (!tok) return { ok: false, error: 'invalid_token' };
  return withLock_(function () {
    var sub = findSub_(cfg, function (s) { return s.id === tok.id && s.status !== 'erased'; });
    var stored = String(sub && sub.confirm_hash || '');
    var used = /^used:/.test(stored);
    if (!sub || !stored || !safeEqual_(sha256Hex_('confirm:' + tok.secret), stored.replace(/^used:/, ''))) return { ok: false, error: 'invalid_token' };
    if (!pilotAllowed_(cfg, sub.email)) return { ok: false, error: 'invalid_token' };
    if (Date.now() > Date.parse(sub.confirm_expires)) return { ok: false, error: 'expired' };

    var first = sub.status !== 'confirmed';
    sub.access_renewed_at = nowIso_();
    if (first) {
      sub.status = 'confirmed';
      sub.confirmed_at = nowIso_();
      logConsent_(cfg, sub.id, 'email_verified', 'guide_delivery', 'request (RGPD 6.1.b)', PRIVACY_VERSION, 'confirm_link');
      logEvent_(cfg, 'email_confirmed', utmOf_(sub));
    }
    // Cada enlace de confirmación entrega la guía por correo una sola vez; volver a abrirlo solo muestra la descarga.
    var delivered = 'already';
    var sentKey = 'gd:' + sha256Hex_('confirm:' + tok.secret);
    var mailed = false;
    if (!used && wasSent_(sentKey)) used = true; // la guía ya salió con este enlace aunque la fila no llegara a guardarse
    if (!used) {
      if (cfg.guideAvailable) {
        var r = sendMail_(cfg, sub, 'guide', guideMail_(cfg, sub));
        delivered = r;
        if (r === 'sent' || r === 'suppressed') { markSent_(sentKey); mailed = true; }
        if (r === 'sent') {
          if (!sub.guide_delivered_at) sub.guide_delivered_at = nowIso_();
          logEvent_(cfg, 'guide_delivered', utmOf_(sub));
        } else if (r === 'failed' || r === 'paused') logEvent_(cfg, 'guide_delivery_failed', utmOf_(sub));
      } else delivered = 'pending_guide';
      sub.confirm_hash = 'used:' + stored;
    }
    // The requested resource goes first; the optional subscription (and its welcome mail) after it.
    if (sub.early_reader === 'pending') {
      try {
        if (activateEarlyReader_(cfg, sub, sub.early_reader_version, 'confirm_link', 'consent (RGPD 6.1.a), double opt-in')) mailed = true;
      } catch (e) { if (!mailed) throw e; logIssue_('confirm', 'early_reader', e); }
    }
    if (mailed) afterSend_('confirm', function () { writeSub_(cfg, sub); });
    else writeSub_(cfg, sub);
    return guideResponse_(cfg, sub, { firstConfirmation: first, guideMail: delivered });
  });
}

// ---------- 3. acceso a la guía ----------

function access_(cfg, raw) {
  var tok = parseToken_(raw.token);
  if (!tok || !checkSigned_(cfg, 'access', tok)) return { ok: false, error: 'invalid_token' };
  return withLock_(function () {
    var sub = findSub_(cfg, function (s) { return s.id === tok.id; });
    if (!sub || sub.status !== 'confirmed' || !pilotAllowed_(cfg, sub.email)) return { ok: false, error: 'invalid_token' };
    if (accessExpired_(cfg, sub)) return { ok: false, error: 'access_expired' };
    if (!cfg.guideAvailable) return { ok: false, error: 'guide_unavailable' };
    if (!sub.guide_first_access_at) sub.guide_first_access_at = nowIso_();
    sub.guide_access_count = Number(sub.guide_access_count || 0) + 1;
    writeSub_(cfg, sub);
    logEvent_(cfg, 'guide_access', utmOf_(sub));
    return guideResponse_(cfg, sub, {});
  });
}

// ---------- 3b. descarga de un documento ----------

/**
 * Devuelve el enlace de descarga directa de Drive de un documento. Es una «petición de descarga» verificada (token
 * firmado, correo confirmado, enlace vigente): no podemos saber si el archivo terminó de descargarse. Límite por
 * persona y hora (MAX_DOWNLOADS_PER_HOUR) para frenar un enlace reenviado o automatizado.
 */
function download_(cfg, raw) {
  var tok = parseToken_(raw.token);
  if (!tok || !checkSigned_(cfg, 'access', tok)) return { ok: false, error: 'invalid_token' };
  if (typeof raw.file !== 'string' || FILE_KEYS.indexOf(raw.file) === -1) return { ok: false, error: 'invalid_file' };
  return withLock_(function () {
    var sub = findSub_(cfg, function (s) { return s.id === tok.id; });
    if (!sub || sub.status !== 'confirmed' || !pilotAllowed_(cfg, sub.email)) return { ok: false, error: 'invalid_token' };
    if (accessExpired_(cfg, sub)) return { ok: false, error: 'access_expired' };
    var id = cfg.files[raw.file];
    if (!id) return { ok: false, error: 'file_unavailable' };
    if (overLimit_('dl:' + sub.id, cfg.maxDownloadsHour)) return { ok: false, error: 'rate_limited' };
    // Minimización: la descarga solo se cuenta en el evento agregado (día + campaña), no en la ficha de la persona.
    logEvent_(cfg, FILES[raw.file].event, utmOf_(sub));
    return { ok: true, file: raw.file, filename: FILES[raw.file].filename,
      url: 'https://drive.google.com/uc?export=download&id=' + encodeURIComponent(id) };
  });
}

// ---------- 4. alta opcional como lector anticipado ----------

function earlyReader_(cfg, raw) {
  var tok = parseToken_(raw.token);
  if (!tok || !checkSigned_(cfg, 'access', tok)) return { ok: false, error: 'invalid_token' };
  if (raw.consent !== true || CONSENT_VERSIONS.indexOf(raw.consentVersion) === -1) return { ok: false, error: 'invalid_consent' };
  return withLock_(function () {
    var sub = findSub_(cfg, function (s) { return s.id === tok.id; });
    if (!sub || sub.status !== 'confirmed' || !pilotAllowed_(cfg, sub.email)) return { ok: false, error: 'invalid_token' };
    // Quien pidió en Gmail o Brevo no recibir más correos no se reactiva desde aquí (no podríamos escribirle y no
    // desbloqueamos a nadie en Brevo).
    if (sub.delivery_blocked_at) return { ok: false, error: 'mail_failed' };
    // El enlace firmado solo llega a quien ya demostró que lee el buzón: consentimiento verificado.
    var mailed = activateEarlyReader_(cfg, sub, raw.consentVersion, 'guide_page', 'consent (RGPD 6.1.a), verified mailbox');
    if (mailed) afterSend_('early_reader', function () { writeSub_(cfg, sub); });
    else writeSub_(cfg, sub);
    return { ok: true, status: 'early_reader', earlyReader: true };
  });
}

// ---------- 5. baja y supresión ----------

function unsubscribe_(cfg, raw) {
  var tok = parseToken_(raw.token);
  if (!tok || !checkSigned_(cfg, 'unsub', tok)) return { ok: false, error: 'invalid_token' };
  return withLock_(function () {
    var sub = findSub_(cfg, function (s) { return s.id === tok.id; });
    if (!sub) return { ok: false, error: 'invalid_token' };
    if (sub.status === 'erased') return { ok: true, status: 'erased' };
    if (sub.early_reader !== 'withdrawn' && sub.early_reader !== 'no') {
      sub.early_reader = 'withdrawn';
      sub.unsubscribed_at = nowIso_();
      writeSub_(cfg, sub);
      logConsent_(cfg, sub.id, 'consent_withdrawn', 'early_reader_updates', 'withdrawal (RGPD 7.3)', '', 'unsubscribe_link');
      logEvent_(cfg, 'unsubscribe', utmOf_(sub));
    }
    return { ok: true, status: 'unsubscribed' };
  });
}

function erase_(cfg, raw) {
  var tok = parseToken_(raw.token);
  if (!tok || !checkSigned_(cfg, 'unsub', tok)) return { ok: false, error: 'invalid_token' };
  if (raw.confirm !== true) return { ok: false, error: 'confirmation_required' };
  return withLock_(function () {
    var sub = findSub_(cfg, function (s) { return s.id === tok.id; });
    if (!sub) return { ok: false, error: 'invalid_token' };
    if (sub.status !== 'erased') {
      eraseRow_(cfg, sub);
      logConsent_(cfg, sub.id, 'data_erased', 'all', 'erasure (RGPD 17)', '', 'unsubscribe_link');
      logEvent_(cfg, 'erase', cleanUtm_(null));
    }
    return { ok: true, status: 'erased' };
  });
}

/** Borra los datos personales y deja solo el id y las fechas (prueba de que el consentimiento se retiró). */
function eraseRow_(cfg, sub) {
  ['email', 'name', 'confirm_hash', 'confirm_expires', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term']
    .forEach(function (c) { sub[c] = ''; });
  if (sub.early_reader === 'yes' || sub.early_reader === 'pending') sub.early_reader = 'withdrawn';
  sub.status = 'erased';
  sub.erased_at = nowIso_();
  writeSub_(cfg, sub);
}

// ---------- tareas del propietario (editor de Apps Script o disparadores) ----------

/** Crea las hojas con sus cabeceras y el disparador diario de mantenimiento. Ejecutar una vez tras configurar. */
function configurar() {
  var cfg = loadConfig_();
  ['subs', 'consent', 'events', 'mail', 'report'].forEach(function (k) { sheet_(cfg, k); });
  ensureSubHeader_(cfg);
  var handlers = ScriptApp.getProjectTriggers().map(function (t) { return t.getHandlerFunction(); });
  if (handlers.indexOf('mantenimiento') === -1) ScriptApp.newTrigger('mantenimiento').timeBased().everyDays(1).atHour(4).create();
  // Bajas hechas en Gmail o Brevo: Brevo ya no entrega desde el primer momento; nuestra hoja lo refleja en menos de una hora.
  if (handlers.indexOf('sincronizarBajasBrevo') === -1) ScriptApp.newTrigger('sincronizarBajasBrevo').timeBased().everyHours(1).create();
  return 'ok';
}

/**
 * Diagnóstico para el propietario antes de cada cambio de modo. No muestra secretos ni direcciones: solo si cada
 * pieza está presente y bien formada. Devuelve JSON.
 */
function verificarConfiguracion() {
  var p = PropertiesService.getScriptProperties();
  var out = { ok: true, problems: [] };
  var cfg;
  try { cfg = loadConfig_(); } catch (e) { out.ok = false; out.problems.push('loadConfig: ' + e.message); }
  var secret = p.getProperty('HMAC_SECRET') || '';
  out.hmacSecret = secret.length >= 64 ? 'ok' : 'too_short_or_missing';
  if (cfg) {
    out.registration = cfg.registration;
    out.mailMode = cfg.mailMode;
    out.transport = cfg.transport;
    out.allowlistAddresses = cfg.allowlist.filter(function (a) { return a.charAt(0) !== '@'; }).length;
    out.allowlistDomains = cfg.allowlist.filter(function (a) { return a.charAt(0) === '@'; }).length;
    out.files = fileList_(cfg);
    out.siteUrl = cfg.siteUrl;
    out.sender = cfg.transport === 'brevo' ? cfg.senderAddress : 'cuenta de Google del script';
    out.mailApi = cfg.transport === 'brevo' ? BREVO_SEND_URL : 'MailApp';
    out.mailKey = cfg.transport === 'brevo' ? (cfg.brevoKey ? 'present' : 'missing') : 'n/a';
    out.mailsLast24h = mailsInWindow_();
    out.replyTo = cfg.replyTo ? 'set' : 'not set';
    out.maxMailsPerDay = cfg.maxMailsDayTotal;
    out.trigger = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'mantenimiento'; });
    out.unsubscribeSync = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'sincronizarBajasBrevo'; });
    try { book_(cfg); out.sheet = 'ok'; } catch (e) { out.sheet = 'unreachable'; out.ok = false; }
    if (cfg.registration === 'pilot' && out.allowlistAddresses === 0) out.problems.push('pilot without test addresses: every request is refused');
    if (cfg.registration === 'open' && cfg.mailMode !== 'live') out.problems.push('open registration with mail not live');
    if (cfg.files && !cfg.guideAvailable) out.problems.push('no edition configured');
  }
  if (out.hmacSecret !== 'ok') { out.ok = false; out.problems.push('HMAC_SECRET must be 64 hex characters (openssl rand -hex 32)'); }
  return JSON.stringify(out, null, 1);
}

/**
 * Prueba de envío para el propietario: manda UN correo de prueba a una dirección de la lista del piloto. Se niega con
 * cualquier otra dirección, con el envío desactivado o con el tope diario alcanzado.
 */
function enviarPruebaA(email) {
  var cfg = loadConfig_();
  var to = normalizeEmail_(email);
  if (!to || cfg.allowlist.indexOf(to) === -1) return 'refused: only an exact MAIL_ALLOWLIST address';
  if (cfg.mailMode === 'off') return 'refused: MAIL_MODE=off';
  var msg = { subject: 'Prueba de envío · La Trampa del Streaming', body: 'Correo de prueba del piloto. No hace falta responder.',
    html: htmlMail_(['Correo de prueba del piloto. No hace falta responder.'], null, ['Luis Guinea']) };
  var out = withLock_(function () {
    if (!takeDailySend_(cfg)) return 'refused: daily cap reached';
    try { if (cfg.transport === 'brevo') brevoSend_(cfg, { email: to }, msg); else MailApp.sendEmail({ to: to, subject: msg.subject, body: msg.body, htmlBody: msg.html, name: cfg.senderName }); return 'sent'; }
    catch (e) { return 'error: ' + e.message; }
  });
  return typeof out === 'string' ? out : 'refused: busy, try again';
}

/** Minimización: borra los datos de solicitudes nunca confirmadas tras PENDING_RETENTION_DAYS y actualiza el informe. */
function mantenimiento() {
  var cfg = loadConfig_();
  try { syncBrevoBlocks_(cfg); } catch (e) { logIssue_('maintenance', 'brevo_sync', e); }
  var limit = Date.now() - cfg.pendingRetentionDays * 86400000;
  var purged = 0;
  withLock_(function () {
    readSubs_(cfg).forEach(function (s) {
      if (s.status === 'pending' && Date.parse(s.created_at) < limit) {
        eraseRow_(cfg, s);
        logConsent_(cfg, s.id, 'pending_expired', 'all', 'retention policy', '', 'maintenance');
        purged++;
      }
    });
    return { ok: true };
  });
  actualizarInforme();
  return purged;
}

/** Informe de embudo por campaña (solo conteos agregados) en la hoja «Informe». */
function actualizarInforme() {
  var cfg = loadConfig_();
  var rows = sheet_(cfg, 'events').getDataRange().getValues().slice(1);
  var names = CLIENT_EVENTS.concat(SERVER_EVENTS);
  var byCampaign = {};
  rows.forEach(function (r) {
    if (!r[1]) return;
    var key = [r[2], r[3], r[4]].join(' / ');
    byCampaign[key] = byCampaign[key] || {};
    byCampaign[key][r[1]] = (byCampaign[key][r[1]] || 0) + 1;
  });
  var rate = function (a, b) { return b ? Math.round((a / b) * 1000) / 10 : ''; };
  var header = ['source / medium / campaign'].concat(names).concat(['% solicitud/vista', '% confirmación/solicitud', '% lector/confirmado',
    '% entrega correcta', '% descargas A4', '% descargas móvil']);
  var out = [header];
  Object.keys(byCampaign).sort().forEach(function (k) {
    var c = byCampaign[k];
    var g = function (n) { return c[n] || 0; };
    var editions = g('download_a4') + g('download_movil');
    out.push([k].concat(names.map(g)).concat([rate(g('guide_request'), g('landing_view')),
      rate(g('email_confirmed'), g('guide_request')), rate(g('early_reader_subscribed'), g('email_confirmed')),
      rate(g('guide_delivered'), g('guide_delivered') + g('guide_delivery_failed')),
      rate(g('download_a4'), editions), rate(g('download_movil'), editions)]));
  });
  var subs = readSubs_(cfg);
  out.push(['']);
  out.push(['Estado actual', 'confirmados', 'pendientes', 'lectores activos', 'bajas', 'suprimidos', 'actualizado']);
  out.push(['', subs.filter(function (s) { return s.status === 'confirmed'; }).length,
    subs.filter(function (s) { return s.status === 'pending'; }).length,
    subs.filter(function (s) { return s.early_reader === 'yes'; }).length,
    subs.filter(function (s) { return s.early_reader === 'withdrawn'; }).length,
    subs.filter(function (s) { return s.status === 'erased'; }).length, nowIso_()]);
  var sh = sheet_(cfg, 'report');
  sh.clearContents();
  var width = header.length;
  sh.getRange(1, 1, out.length, width).setValues(out.map(function (r) {
    var row = r.slice(); while (row.length < width) row.push(''); return row.map(function (v) { return typeof v === 'number' ? v : cell_(v); });
  }));
  return out.length;
}

/**
 * Derecho de acceso y portabilidad (RGPD 15 y 20): devuelve en JSON todo lo que hay sobre una dirección (fila de
 * Suscriptores, sus consentimientos y sus correos). No envía nada ni escribe en ninguna hoja; el propietario lo
 * ejecuta desde el editor y responde a la persona por correo. Los eventos agregados no contienen identificadores.
 */
function exportarDatosDe(email) {
  var cfg = loadConfig_();
  var addr = normalizeEmail_(email);
  if (!addr) throw new Error('invalid_email');
  var sub = findSub_(cfg, function (s) { return s.email === addr; });
  if (!sub) return JSON.stringify({ email: addr, found: false });
  var person = {};
  SUB_COLS.forEach(function (c) { if (c !== 'confirm_hash') person[c] = sub[c]; });
  var rows = function (key, cols) {
    return sheet_(cfg, key).getDataRange().getValues().slice(1).filter(function (r) { return r[1] === sub.id; })
      .map(function (r) { var o = {}; cols.forEach(function (c, i) { o[c] = r[i]; }); return o; });
  };
  return JSON.stringify({ email: addr, found: true, record: person, consents: rows('consent', CONSENT_COLS),
    mails: rows('mail', MAIL_COLS) }, null, 1);
}

/**
 * Solicitudes que llegan por correo (o rebotes): el propietario ejecuta estas funciones desde el editor.
 * bajaDe(email): retira el consentimiento de noticias (RGPD 7.3, LSSI 22.1); conserva el acceso a la guía.
 * borrarDatosDe(email): supresión (RGPD 17), igual que el enlace del correo: deja solo id y fechas. No envían nada.
 */
function bajaDe(email) { return ownerAction_(email, 'unsubscribe'); }
function borrarDatosDe(email) { return ownerAction_(email, 'erase'); }

function ownerAction_(email, action) {
  var cfg = loadConfig_();
  var addr = normalizeEmail_(email);
  if (!addr) throw new Error('invalid_email');
  return withLock_(function () {
    var sub = findSub_(cfg, function (s) { return s.email === addr; });
    if (!sub) return 'not_found';
    if (action === 'erase') {
      eraseRow_(cfg, sub);
      logConsent_(cfg, sub.id, 'data_erased', 'all', 'erasure (RGPD 17)', '', 'owner_request');
      logEvent_(cfg, 'erase', cleanUtm_(null));
      return 'erased';
    }
    if (sub.early_reader === 'yes' || sub.early_reader === 'pending') {
      sub.early_reader = 'withdrawn';
      sub.unsubscribed_at = nowIso_();
      writeSub_(cfg, sub);
      logConsent_(cfg, sub.id, 'consent_withdrawn', 'early_reader_updates', 'withdrawal (RGPD 7.3)', '', 'owner_request');
      logEvent_(cfg, 'unsubscribe', utmOf_(sub));
      return 'unsubscribed';
    }
    return 'not_subscribed';
  });
}

/**
 * Exporta a una hoja nueva los lectores anticipados activos (consentimiento confirmado y sin baja), para importarlos
 * en una herramienta de envío (p. ej. Brevo) solo cuando el autor lo apruebe. No envía nada.
 */
function exportarLectores() {
  var cfg = loadConfig_();
  // Antes de exportar, las bajas hechas fuera de nuestras páginas (Gmail, Brevo). Si Brevo no responde, no se exporta.
  var sync = syncBrevoBlocks_(cfg);
  if (!sync || !sync.ok) throw new Error('brevo_sync_failed');
  var rows = [['email', 'nombre', 'alta', 'version_consentimiento']];
  readSubs_(cfg).forEach(function (s) {
    if (s.status === 'confirmed' && s.early_reader === 'yes' && !s.delivery_blocked_at) rows.push([s.email, s.name, s.early_reader_at, s.early_reader_version]);
  });
  var name = 'Export lectores ' + Utilities.formatDate(new Date(Date.now()), cfg.tz, 'yyyy-MM-dd HH.mm');
  var sh = book_(cfg).insertSheet(name);
  sh.getRange(1, 1, rows.length, 4).setValues(rows.map(function (r) { return r.map(cell_); }));
  return rows.length - 1;
}

// ---------- bajas hechas fuera de nuestras páginas (Gmail «Cancelar suscripción», Brevo) ----------

var BREVO_BLOCKED_URL = 'https://api.brevo.com/v3/smtp/blockedContacts';
/** Motivos de Brevo que expresan la voluntad de la persona: además de bloquear el envío, retiran el consentimiento de noticias. */
var BREVO_WITHDRAWAL_REASONS = ['unsubscribedViaEmail', 'unsubscribedViaApi', 'unsubscribedViaMA', 'contactFlaggedAsSpam'];

/** Lista de destinatarios bloqueados en el correo transaccional de Brevo (solo lectura; paginada). */
function brevoBlocked_(cfg) {
  var out = [], offset = 0;
  for (var page = 0; page < 50; page++) {
    var r = UrlFetchApp.fetch(BREVO_BLOCKED_URL + '?limit=100&offset=' + offset, { method: 'get', muteHttpExceptions: true,
      followRedirects: false, headers: { accept: 'application/json', 'api-key': cfg.brevoKey } });
    if (r.getResponseCode() !== 200) throw new Error('brevo_blocked_' + r.getResponseCode());
    var body = JSON.parse(r.getContentText() || '{}') || {};
    var list = Array.isArray(body.contacts) ? body.contacts : [];
    list.forEach(function (c) {
      var email = normalizeEmail_(c && c.email);
      var code = String(c && c.reason && c.reason.code || 'unknown').replace(/[^A-Za-z]/g, '').slice(0, 40) || 'unknown';
      var at = Date.parse(c && c.blockedAt);
      if (email) out.push({ email: email, code: code, at: isFinite(at) ? new Date(at).toISOString() : '' });
    });
    offset += list.length;
    if (list.length < 100 || offset >= Number(body.count || 0)) break;
  }
  return out;
}

/** Añade a la cabecera de «Suscriptores» las columnas nuevas (al final). No mueve ni borra datos. */
function ensureSubHeader_(cfg) {
  var sh = sheet_(cfg, 'subs');
  var head = (sh.getDataRange().getValues()[0] || []).map(String);
  var same = SUB_COLS.every(function (c, i) { return head[i] === c; });
  if (!same) {
    // Solo se completan columnas que faltan al final; un orden distinto sería un error de despliegue que no se corrige solo.
    var prefixOk = head.filter(String).every(function (c, i) { return SUB_COLS[i] === c; });
    if (!prefixOk) throw new Error('subs_header_mismatch');
    sh.getRange(1, 1, 1, SUB_COLS.length).setValues([SUB_COLS]);
  }
}

/**
 * Sincroniza nuestros registros con los bloqueos de Brevo (la baja de un clic de Gmail, la de la página de Brevo, una
 * queja de spam o un rebote definitivo):
 * - envío transaccional: la persona queda marcada como no apta (delivery_blocked_at); sendMail_ ya no le escribe;
 * - consentimiento de noticias (lector anticipado): solo una baja o una queja lo retiran (RGPD 7.3); un rebote no.
 * Nunca se desbloquea a nadie en Brevo ni se borra la marca automáticamente, y las direcciones de Brevo que no están en
 * nuestra hoja no se guardan. Lo ejecutan el mantenimiento diario y exportarLectores().
 */
function syncBrevoBlocks_(cfg) {
  if (cfg.transport !== 'brevo' || !cfg.brevoKey) return { ok: true, skipped: 'not_brevo' };
  var blocked = brevoBlocked_(cfg); // red fuera del cerrojo
  var byEmail = {};
  blocked.forEach(function (b) { if (!byEmail[b.email]) byEmail[b.email] = b; });
  var res = withLock_(function () {
    ensureSubHeader_(cfg);
    var updated = 0, withdrawn = 0;
    readSubs_(cfg).forEach(function (s) {
      if (s.status === 'erased' || !s.email) return;
      var b = byEmail[String(s.email).toLowerCase()];
      if (!b) return;
      var touched = false;
      if (!s.delivery_blocked_at) {
        s.delivery_blocked_at = b.at || nowIso_();
        s.delivery_blocked_reason = b.code;
        logConsent_(cfg, s.id, 'delivery_blocked', 'transactional_delivery', 'recipient blocked at Brevo (' + b.code + ')', '', 'brevo_blocklist');
        touched = true;
      }
      if (BREVO_WITHDRAWAL_REASONS.indexOf(b.code) !== -1 && (s.early_reader === 'yes' || s.early_reader === 'pending')) {
        s.early_reader = 'withdrawn';
        s.unsubscribed_at = nowIso_();
        logConsent_(cfg, s.id, 'consent_withdrawn', 'early_reader_updates', 'withdrawal (RGPD 7.3)', '', 'brevo_' + b.code);
        logEvent_(cfg, 'unsubscribe', utmOf_(s));
        withdrawn++;
        touched = true;
      }
      if (touched) { writeSub_(cfg, s); updated++; }
    });
    return { ok: true, blockedAtBrevo: blocked.length, updated: updated, withdrawn: withdrawn };
  });
  return res;
}

/** Para el propietario (editor de Apps Script): sincroniza ahora las bajas hechas en Gmail o Brevo. No envía nada. */
function sincronizarBajasBrevo() { return JSON.stringify(syncBrevoBlocks_(loadConfig_())); }
