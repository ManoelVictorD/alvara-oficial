// Teclado em uso (ESP-16): skip link, foco visivel, movimento reduzido,
// ordem natural de tabulacao. Falha (exit 1) se regredir.
import { closeSync, fstatSync, openSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
const pular = new Set(['node_modules','.git','coverage','dist']);
let alvo = null;
// Sem TOCTOU (CodeQL js/file-system-race): Dirent na arvore e leitura
// por descritor (openSync + fstatSync(fd) + readFileSync(fd)).
function lerArquivo(p) {
  let fd;
  try {
    fd = openSync(p, 'r');
    if (!fstatSync(fd).isFile()) throw new Error('nao-e-arquivo');
    return readFileSync(fd, 'utf8');
  } finally { if (fd !== undefined) closeSync(fd); }
}
(function andar(d){ if (alvo) return; for (const entrada of readdirSync(d, { withFileTypes: true })) {
  if (pular.has(entrada.name)) continue;
  const p = join(d, entrada.name);
  if (entrada.isDirectory()) andar(p);
  else if (entrada.isFile() && entrada.name === 'index.html' && !alvo) alvo = p; } })('.');
if (!alvo) { console.error('sem index.html'); process.exit(1); }
const html = lerArquivo(alvo);
const cssExt = (() => { try { return lerArquivo(join(alvo, '..', 'a11y-elevacao.css')); } catch { return ''; } })();
const tudo = html + cssExt;
const erros = [];
if (!html.includes('skip-link')) erros.push('sem skip link');
if (!tudo.includes(':focus-visible')) erros.push('sem foco visivel');
if (!tudo.includes('prefers-reduced-motion')) erros.push('sem movimento reduzido');
const focaveis = [...html.matchAll(/<(a|button|input|select|textarea)\b[^>]*>/gi)]
  .filter(m => !/tabindex\s*=\s*"-1"/.test(m[0]) && !/\bdisabled\b/.test(m[0]));
if (focaveis.some(m => /tabindex\s*=\s*"[1-9]/.test(m[0]))) erros.push('tabindex positivo');
if (erros.length) { console.error('teclado:', erros.join('; ')); process.exit(1); }
console.log(`teclado ok (${alvo}): ${focaveis.length} focaveis em ordem natural`);
