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
const env = makeEnv({ props: { SITE_URL: `${ORIGIN}/la-trampa-del-streaming/`, MAIL_MODE: 'live',
  GUIDE_URL: 'https://example.com/guia-de-prueba.pdf', WORKSHEET_URL: 'https://example.com/radiografia-de-prueba.pdf' } });
env.now = Date.now();
setInterval(() => { env.now = Date.now(); }, 1000).unref();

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
  if (url.pathname === '/__dev/report') { env.ctx.actualizarInforme(); return send(res, 200, 'application/json', JSON.stringify(env.book.Informe, null, 1)); }
  let rel = decodeURIComponent(url.pathname);
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.join(ROOT, rel);
  if (!file.startsWith(ROOT + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return send(res, 404, 'text/plain', 'not found');
  const ext = path.extname(file).toLowerCase();
  let data = fs.readFileSync(file);
  if (ext === '.html') data = data.toString('utf8').replace('<meta name="trampa-api" content="">', `<meta name="trampa-api" content="${ORIGIN}/exec">`);
  send(res, 200, TYPES[ext] || 'application/octet-stream', data);
}).listen(PORT, '127.0.0.1', () => process.stdout.write(`trampa dev server on ${ORIGIN}/la-trampa-del-streaming/\n`));
