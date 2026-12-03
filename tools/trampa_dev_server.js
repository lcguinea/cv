#!/usr/bin/env node
// Local preview of La Trampa del Streaming with a working funnel, no Google account and no real email.
//
//   node tools/trampa_dev_server.js [--port 8793]
//
//   /                 the repository as a static site (Range requests supported). HTML pages get the local backend URL
//                     in <meta name="trampa-api">, exactly where the production URL will go.
//   /exec             apps-script-trampa/Code.gs (the production code) in a vm with the fakes of
//                     tests/support/trampa_env.js. Mail is captured in memory, never sent.
//   /__dev/mails      captured mails (JSON) · /__dev/sheets the fake spreadsheet · /__dev/report runs actualizarInforme()
//   /__dev/advance?ms= · /__dev/prop?k=&v= · /__dev/mailfail?on=1|0   test hooks (fake clock, fake properties, mail failure)
// Listens on 127.0.0.1 only. Synthetic data only.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { makeEnv } = require('../tests/support/trampa_env');

const ROOT = path.resolve(__dirname, '..');
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith('--') ? acc.concat([[a.slice(2), all[i + 1]]]) : acc), []));
const PORT = Number(args.port || 8793);
const ORIGIN = `http://127.0.0.1:${PORT}`;
// File ids are fake: the backend turns them into drive.google.com download links, which the browser tests intercept
// and answer with the local release-package files (tools/trampa_e2e.mjs). Nothing reaches Google.
const env = makeEnv({ props: { SITE_URL: `${ORIGIN}/la-trampa-del-streaming/`, MAIL_MODE: 'live' } });
let offset = 0; // /__dev/advance moves the fake clock forward (expiry tests)
env.now = Date.now();
setInterval(() => { env.now = Date.now() + offset; }, 1000).unref();

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2',
  '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.pdf': 'application/pdf', '.json': 'application/json' };

function send(res, code, type, body) { res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(body); }

http.createServer((req, res) => {
  const url = new URL(req.url, ORIGIN);
  if (url.pathname === '/exec') {
    if (req.method !== 'POST') return send(res, 200, 'application/json', JSON.stringify({ ok: true }));
    let body = '';
    req.on('data', (c) => { body += c; if (body.length > 8192) req.destroy(); });
    req.on('end', () => {
      const out = env.ctx.doPost({ postData: { contents: body } }).content;
      res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
      res.end(out);
    });
    return;
  }
  if (url.pathname === '/__dev/mails') return send(res, 200, 'application/json', JSON.stringify(env.mails, null, 1));
  if (url.pathname === '/__dev/sheets') return send(res, 200, 'application/json', JSON.stringify(env.book, null, 1));
  // Test hooks, local only: move the clock, change a fake Script Property, make the next mails fail.
  if (url.pathname === '/__dev/advance') { offset += Number(url.searchParams.get('ms') || 0); env.now = Date.now() + offset; return send(res, 200, 'application/json', '{"ok":true}'); }
  if (url.pathname === '/__dev/prop') { env.props[url.searchParams.get('k')] = url.searchParams.get('v') || ''; return send(res, 200, 'application/json', '{"ok":true}'); }
  if (url.pathname === '/__dev/mailfail') { env.mailError = url.searchParams.get('on') === '1' ? 'simulated failure' : null; return send(res, 200, 'application/json', '{"ok":true}'); }
  if (url.pathname === '/__dev/report') { env.ctx.actualizarInforme(); return send(res, 200, 'application/json', JSON.stringify(env.book.Informe, null, 1)); }
  let rel = decodeURIComponent(url.pathname);
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.join(ROOT, rel);
  if (!file.startsWith(ROOT + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return send(res, 404, 'text/plain', 'not found');
  const ext = path.extname(file).toLowerCase();
  let data = fs.readFileSync(file);
  if (ext === '.html') data = data.toString('utf8').replace(/<meta name="trampa-api" content="[^"]*">/, `<meta name="trampa-api" content="${ORIGIN}/exec">`);
  send(res, 200, TYPES[ext] || 'application/octet-stream', data);
}).listen(PORT, '127.0.0.1', () => process.stdout.write(`trampa dev server on ${ORIGIN}/la-trampa-del-streaming/\n`));
