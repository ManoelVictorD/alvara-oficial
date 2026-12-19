// serve.mjs: servidor estático mínimo para o console-check local.
// Serve o dist/ em 127.0.0.1 com os MIME types certos. Sem dependência.
// Uso: node scripts/serve.mjs [pasta] [porta]  (padrão dist 4173)
//
// Sem TOCTOU (CodeQL js/file-system-race): abre uma vez com openSync,
// confere fstatSync(fd).isFile() e lê do descritor com readFileSync(fd).
import { createServer } from 'node:http';
import { closeSync, fstatSync, openSync, readFileSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';

const root = process.argv[2] ?? 'dist';
const port = Number(process.argv[3] ?? 4173);
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
};

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://127.0.0.1');
  let path = decodeURIComponent(url.pathname);
  if (path === '/' || path === '') path = '/index.html';
  const file = join(root, normalize(path).replace(/^(\.\.[/\\])+/, ''));
  let fd;
  try {
    fd = openSync(file, 'r');
    if (!fstatSync(fd).isFile()) throw new Error('nao-e-arquivo');
    const body = readFileSync(fd);
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('not found');
  } finally {
    if (fd !== undefined) closeSync(fd);
  }
});
server.listen(port, '127.0.0.1', () => {
  console.log(`Servindo ${root} em http://127.0.0.1:${port}/`);
});
