#!/usr/bin/env node
// Protected pilot of La Trampa del Streaming against the REAL deployed backend, without publishing anything.
//
//   TRAMPA_PILOT_EXEC=https://script.google.com/macros/s/<id>/exec node tools/trampa_pilot_server.js [--port 8794]
//
// Serves only the pages and assets listed in tools/trampa_content.py (nothing else from the repository) on
// 127.0.0.1, and writes the deployed web-app URL into <meta name="trampa-api">, where the published pages will carry
// it. Set the backend's SITE_URL to http://127.0.0.1:<port>/la-trampa-del-streaming/ for the pilot so the mail links
// come back here.
//
// Access control is NOT this server: it is the backend itself, which in REGISTRATION=pilot refuses every address that
// is not listed exactly in MAIL_ALLOWLIST (nothing stored, nothing sent). This server only keeps the pages off the
// public internet: it listens on the loopback interface, so nobody else can open it, and it sends noindex headers.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith('--') ? acc.concat([[a.slice(2), all[i + 1]]]) : acc), []));
const PORT = Number(args.port || 8794);
const ORIGIN = `http://127.0.0.1:${PORT}`;
const EXEC = String(process.env.TRAMPA_PILOT_EXEC || '');
if (!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{20,}\/exec$/.test(EXEC)) {
  process.stderr.write('TRAMPA_PILOT_EXEC must be the deployed web-app URL (https://script.google.com/macros/s/…/exec)\n');
  process.exit(2);
}
// The same allowlist the publication build uses (gated files plus the site-wide ones the pages use), plus the legal
// notice the privacy page links to.
const listed = JSON.parse(execFileSync('python3', ['-c',
  'import json,sys; sys.path.insert(0,"tools"); import trampa_content as t; print(json.dumps(list(t.PAGES)+list(t.ASSETS)+list(t.SITE_ASSETS_USED)))'], { cwd: ROOT }));
const ALLOWED = new Set(listed.concat(['formacion/condiciones/index.html']));

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2',
  '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8' };

function send(res, code, type, body) {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow',
    'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff' });
  res.end(body);
}

const server = http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'text/plain', 'method not allowed');
  const url = new URL(req.url, ORIGIN);
  let rel;
  try { rel = decodeURIComponent(url.pathname).replace(/^\/+/, ''); } catch (e) { return send(res, 400, 'text/plain', 'bad request'); }
  if (rel === '' ) { res.writeHead(302, { Location: '/la-trampa-del-streaming/' }); return res.end(); }
  if (rel.endsWith('/')) rel += 'index.html';
  if (!ALLOWED.has(rel)) return send(res, 404, 'text/plain', 'not found');
  const file = path.join(ROOT, rel);
  if (!file.startsWith(ROOT + path.sep) || !fs.existsSync(file)) return send(res, 404, 'text/plain', 'not found');
  const ext = path.extname(file).toLowerCase();
  let data = fs.readFileSync(file);
  if (ext === '.html') data = data.toString('utf8').replace(/<meta name="trampa-api" content="[^"]*">/, `<meta name="trampa-api" content="${EXEC}">`);
  send(res, 200, TYPES[ext] || 'application/octet-stream', data);
});
server.listen(PORT, '127.0.0.1', () => process.stdout.write(`trampa pilot on ${ORIGIN}/la-trampa-del-streaming/ (loopback only)\n`));
module.exports = { ALLOWED };
