/**
 * APTrack-Flow · Tracking Param Audit · Servidor HTTP local — sin dependencias npm
 * Requiere: Node.js >= 18
 */

'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');
const { exec } = require('child_process');
const { auditarSitio } = require('./lib/link-auditor');
const { disponibilidad: disponibilidadNavegador } = require('./lib/browser-check');

const PORT = process.env.PORT || 3300;
const MODO_WATCH = process.execArgv.some((a) => a.startsWith('--watch'));
const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
};

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    let bytes = 0;
    req.on('data', (chunk) => {
      bytes += chunk.length;
      if (bytes > 1e6) { req.destroy(new Error('payload_too_large')); return; }
      body += chunk;
    });
    req.on('end', () => {
      try { resolve(JSON.parse(body || '{}')); }
      catch (e) { reject(new Error('JSON inválido')); }
    });
    req.on('error', reject);
  });
}

function json(res, code, data) {
  const body = JSON.stringify(data);
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

// ── Ruta de auditoría: streaming NDJSON (una línea JSON por evento) ──
// Se eligió streaming sobre fetch (POST) en vez de EventSource (que solo
// soporta GET) para poder mandar la config de la auditoría en el body.
async function handleAudit(req, res) {
  let body;
  try {
    body = await parseBody(req);
  } catch (e) {
    return json(res, 400, { error: e.message });
  }

  const { url: urlInicio, paramNombre, paramValor, maxUrls, delayMs, timeoutMs, verificarNavegador } = body || {};

  if (!urlInicio || !paramNombre || !paramValor) {
    return json(res, 400, { error: 'Faltan campos: url, paramNombre, paramValor' });
  }
  if ([urlInicio, paramNombre, paramValor].some((v) => typeof v !== 'string')) {
    return json(res, 400, { error: 'url, paramNombre y paramValor deben ser texto' });
  }

  let urlValida;
  try {
    urlValida = new URL(urlInicio);
    if (!['http:', 'https:'].includes(urlValida.protocol)) throw new Error();
  } catch {
    return json(res, 400, { error: 'URL inválida' });
  }

  res.writeHead(200, {
    'Content-Type': 'application/x-ndjson; charset=utf-8',
    'Cache-Control': 'no-store',
    'Transfer-Encoding': 'chunked',
  });

  const enviar = (evento) => {
    if (res.writableEnded || res.destroyed) return;
    res.write(JSON.stringify(evento) + '\n');
  };

  // Si el cliente corta la conexión (cancelar / cerrar pestaña), frenamos la auditoría.
  const controller = new AbortController();
  res.on('close', () => { if (!res.writableEnded) controller.abort(); });

  const opciones = { signal: controller.signal };
  if (verificarNavegador === true) opciones.verificarConNavegador = true;
  if (maxUrls) opciones.maxUrls = Math.min(Math.max(Number(maxUrls) || 30, 1), 200);
  if (delayMs != null) opciones.delayEntreRequestsMs = Math.max(Number(delayMs) || 0, 0);
  if (timeoutMs) opciones.timeoutMs = Math.max(Number(timeoutMs) || 8000, 1000);

  try {
    const resultado = await auditarSitio(
      urlValida.toString(),
      { nombre: paramNombre, valor: paramValor },
      opciones,
      enviar
    );
    if (!controller.signal.aborted) enviar({ tipo: 'final', ...resultado });
  } catch (err) {
    if (!controller.signal.aborted) enviar({ tipo: 'error_fatal', error: err.message });
  } finally {
    res.end();
  }
}

const API = {
  'POST /api/audit': handleAudit,
  'GET /api/capabilities': async (req, res) => json(res, 200, { navegador: await disponibilidadNavegador() }),
  'GET /api/health': (req, res) => json(res, 200, { ok: true, ts: Date.now(), port: Number(PORT) }),
};

const HOST_LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;

function origenPermitido(req) {
  const host = req.headers.host || '';
  if (!HOST_LOCAL.test(host)) return false;
  const origin = req.headers.origin;
  if (!origin) return true;
  try { return HOST_LOCAL.test(new URL(origin).host); } catch { return false; }
}

// ── Servidor ─────────────────────────────────────────────────
const server = http.createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');
  const method = req.method;

  // Sin CORS: el front se sirve desde este mismo origen. Además se rechazan
  // Host/Origin ajenos para evitar que una web cualquiera (o DNS rebinding)
  // use este server como proxy hacia la red local.
  if (!origenPermitido(req)) { res.writeHead(403); res.end('Forbidden'); return; }
  if (method === 'OPTIONS') { res.writeHead(405); res.end(); return; }

  const route = `${method} ${pathname}`;
  if (API[route]) { API[route](req, res); return; }

  let rel;
  try { rel = decodeURIComponent(pathname); } catch { res.writeHead(400); res.end('Bad request'); return; }
  if (rel.includes('\0')) { res.writeHead(400); res.end('Bad request'); return; }
  const filePath = path.join(PUBLIC_DIR, rel === '/' ? 'index.html' : rel);
  if (filePath !== PUBLIC_DIR && !filePath.startsWith(PUBLIC_DIR + path.sep)) {
    res.writeHead(403); res.end('Forbidden'); return;
  }

  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404); res.end('Not found');
      return;
    }
    const ext = path.extname(filePath);
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
      'Content-Length': stat.size,
    });
    const stream = fs.createReadStream(filePath);
    stream.on('error', () => res.destroy());
    stream.pipe(res);
  });
});

server.listen(PORT, '127.0.0.1', () => {
  const addr = `http://localhost:${PORT}`;
  console.log(`\n  APTrack-Flow · Tracking Param Audit`);
  console.log(`  ───────────────────────────────────────`);
  console.log(`  Servidor: ${addr}\n`);
  const cmd = process.platform === 'darwin' ? `open ${addr}`
    : process.platform === 'win32' ? `start ${addr}`
    : `xdg-open ${addr}`;
  if (MODO_WATCH) return;
  exec(cmd, (err) => { if (err) console.log(`  (Abrí ${addr} manualmente)\n`); });
});
