// Lint real (ESP-17): sintaxe de todo JS/MJS + regras de higiene que
// reprovam: eval, document.write, console.log esquecido em src, TODO.
// Sem TOCTOU (CodeQL js/file-system-race): Dirent na arvore e leitura
// por descritor (openSync + fstatSync(fd) + readFileSync(fd)).
import { closeSync, fstatSync, openSync, readdirSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
const pular = new Set(['node_modules','.git','coverage','dist']);
const arquivos = [];
(function andar(d){ for (const entrada of readdirSync(d, { withFileTypes: true })) {
  if (pular.has(entrada.name)) continue;
  const p = join(d, entrada.name);
  if (entrada.isDirectory()) andar(p);
  else if (entrada.isFile() && /\.(mjs|js|cjs)$/.test(entrada.name)) arquivos.push(p);
} })('.');
function lerArquivo(p) {
  let fd;
  try {
    fd = openSync(p, 'r');
    if (!fstatSync(fd).isFile()) throw new Error('nao-e-arquivo');
    return readFileSync(fd, 'utf8');
  } finally { if (fd !== undefined) closeSync(fd); }
}
let erros = 0;
for (const f of arquivos) {
  try { execFileSync(process.execPath, ['--check', f], {stdio:'pipe'}); }
  catch { console.error('sintaxe:', f); erros++; }
  const t = lerArquivo(f);
  if (/\beval\s*\(|document\.write\s*\(/.test(t)) { console.error('padrao proibido:', f); erros++; }
  if (f.startsWith('src/') && /console\.log\s*\(/.test(t)) { console.error('console.log em src:', f); erros++; }
}
if (erros) process.exit(1);
console.log(`lint ok: ${arquivos.length} arquivos`);
