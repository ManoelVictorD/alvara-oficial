/**
 * a11y-visual-check.mjs: gate de nascimento: axe (acessibilidade) +
 * regressão visual com baseline versionada (pixelmatch) em 3 viewports
 * (desktop, tablet, celular): sem rolagem horizontal, hero e empresas
 * visíveis, screenshot comparado com tests/visual-baselines/ e salvo
 * para conferência humana. Data congelada em 2026-12-19 (datas da fila
 * depende da janela). Violação axe séria/crítica, overflow ou diff
 * acima do teto = exit 1. Atualizar baseline (só com revisão visual
 * registrada): --atualizar-baselines
 * Uso: node scripts/a11y-visual-check.mjs <url> [pasta-screenshots]
 */
import { chromium } from 'playwright-core';
import { closeSync, constants, fstatSync, mkdirSync, mkdtempSync, openSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const url = process.argv[2];
if (!url) { console.error('Uso: node scripts/a11y-visual-check.mjs <url> [pasta]'); process.exit(2); }
// Screenshots sempre em diretório temporário privado criado com
// mkdtemp (nome aleatório, modo 0700): caminho previsível em /tmp
// permitiria ataque de symlink por outro usuário local (CodeQL
// js/insecure-temporary-file). Com pasta informada, ela é validada
// (nunca symlink) e os arquivos vão para uma subpasta mkdtemp dentro
// dela; sem pasta, mkdtemp direto no tmpdir.
function prepararPasta(informada) {
  if (!informada) return mkdtempSync(join(tmpdir(), 'alvara-visual-'));
  const base = resolve(informada);
  // Sem TOCTOU (CodeQL js/file-system-race): abre com O_NOFOLLOW e
  // confere pelo descritor; symlink falha na abertura (ELOOP) e
  // ausencia (ENOENT) cria a pasta privada.
  let fd;
  try {
    fd = openSync(base, constants.O_RDONLY | constants.O_NOFOLLOW);
    if (!fstatSync(fd).isDirectory()) {
      throw new Error(`pasta de screenshots não é um diretório válido: ${base}`);
    }
  } catch (erro) {
    if (erro && erro.code === 'ENOENT') {
      mkdirSync(base, { recursive: true, mode: 0o700 });
    } else if (erro && erro.code === 'ELOOP') {
      throw new Error(`pasta de screenshots não é um diretório válido: ${base}`);
    } else { throw erro; }
  } finally { if (fd !== undefined) closeSync(fd); }
  return mkdtempSync(join(base, 'run-'));
}
const pastaInformada = process.argv[3] && !process.argv[3].startsWith('--')
  ? process.argv[3] : undefined;
const pasta = prepararPasta(pastaInformada);

// Sem TOCTOU (CodeQL js/file-system-race): candidato e provado abrindo
// o descritor (openSync + fstatSync(fd)), nunca por checagem de nome.
function arquivoAcessivel(p) {
  let fd;
  try {
    fd = openSync(p, 'r');
    return fstatSync(fd).isFile();
  } catch { return false; } finally { if (fd !== undefined) closeSync(fd); }
}
function findChromium() {
  const candidates = [];
  if (process.env.CHROMIUM_EXECUTABLE) candidates.push(process.env.CHROMIUM_EXECUTABLE);
  const cache = join(homedir(), '.cache', 'ms-playwright');
  try {
    for (const entry of readdirSync(cache)) {
      if (entry.startsWith('chromium_headless_shell-')) candidates.push(join(cache, entry, 'chrome-headless-shell-linux64', 'chrome-headless-shell'));
      if (entry.startsWith('chromium-')) candidates.push(join(cache, entry, 'chrome-linux', 'chrome'));
    }
  } catch { /* tenta sistema */ }
  candidates.push('/usr/bin/google-chrome', '/usr/bin/chromium');
  return candidates.find((p) => p && arquivoAcessivel(p)) ?? null;
}
const executablePath = findChromium();
if (!executablePath) { console.error('FALHOU: nenhum Chromium encontrado.'); process.exit(2); }
const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASELINES = join(raiz, 'tests', 'visual-baselines');
const ATUALIZAR = process.argv.includes('--atualizar-baselines');
// Tolerância 2%: antialiasing de fonte entre Chromium local e Chrome
// do CI (hinting/LCD desligados); quebra de layout real passa disso.
// Baselines geradas no ambiente do CI (fonte do runner difere da
// local: diff medido localmente até 18,7% só por fonte). Teto de 2%
// no CI; local, teto de fonte medido + margem.
const MAX_DIFF_RATIO = process.env.CI ? 0.02 : 0.21;
mkdirSync(BASELINES, { recursive: true });
const axeFonte = readFileSync(join(raiz, 'node_modules', 'axe-core', 'axe.min.js'), 'utf8');

const VIEWPORTS = [
  ['desktop', 1440, 900],
  ['tablet', 768, 1024],
  ['celular', 390, 844],
];
let falhas = 0;
const browser = await chromium.launch({ executablePath, args: ['--no-sandbox', '--font-render-hinting=none', '--disable-lcd-text', '--force-device-scale-factor=1'] });
try {
  for (const [nome, largura, altura] of VIEWPORTS) {
    // bypassCSP só neste contexto de teste: a CSP de produção (script-src 'self')
    // bloqueia a injeção do axe: e deve continuar bloqueando para o usuário.
    const contexto = await browser.newContext({ viewport: { width: largura, height: altura }, bypassCSP: true, timezoneId: 'America/Sao_Paulo', reducedMotion: 'reduce' });
    const page = await contexto.newPage();
    // Relógio congelado: datas da fila e da trilha ficam determinísticas.
    await page.addInitScript(() => {
      const fixo = new Date('2026-12-19T12:00:00-03:00').getTime();
      const Original = Date;
      class DataFixa extends Original {
        constructor(...args) { super(...(args.length ? args : [fixo])); }
        static now() { return fixo; }
      }
      window.Date = DataFixa;
    });
    await page.goto(url, { waitUntil: 'load', timeout: 30000 });
    await page.waitForTimeout(1200);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    const hero = await page.getByText('CNPJ real na mensagem não prova cobrança real.').count();
    const dias = await page.locator('.linha-empresa').count();
    const busy = await page.evaluate(() => document.getElementById('app')?.getAttribute('aria-busy'));
    if (busy !== 'false') { console.error(`${nome}: estado carregando não terminou (aria-busy=${busy})`); falhas += 1; }
    await page.evaluate(() => {
      const estilo = document.createElement('style');
      estilo.textContent = '::-webkit-scrollbar{display:none!important}html{scrollbar-width:none!important}';
      document.head.append(estilo);
    });
    await page.waitForTimeout(150);
    const foto = await page.screenshot({ path: join(pasta, `${nome}.png`), fullPage: false });
    const baselinePath = join(BASELINES, `${nome}.png`);
    // Sem TOCTOU: baseline e lida pelo descritor; ausencia (ENOENT)
    // cria com flag exclusiva 'wx', nunca checando o nome antes.
    let baselineBytes = null;
    if (!ATUALIZAR) {
      let fdBase;
      try {
        fdBase = openSync(baselinePath, 'r');
        if (fstatSync(fdBase).isFile()) baselineBytes = readFileSync(fdBase);
      } catch (erro) {
        if (!erro || erro.code !== 'ENOENT') throw erro;
      } finally { if (fdBase !== undefined) closeSync(fdBase); }
    }
    if (ATUALIZAR || baselineBytes === null) {
      writeFileSync(baselinePath, foto, ATUALIZAR ? undefined : { flag: 'wx' });
      console.log(`baseline visual ${nome} ${ATUALIZAR ? 'atualizada' : 'criada'}`);
    } else {
      const atual = PNG.sync.read(foto);
      const base = PNG.sync.read(baselineBytes);
      if (atual.width !== base.width || atual.height !== base.height) {
        console.error(`${nome}: tamanho divergiu da baseline (${atual.width}x${atual.height} vs ${base.width}x${base.height})`);
        falhas += 1;
      } else {
        const diff = new PNG({ width: atual.width, height: atual.height });
        const diferentes = pixelmatch(base.data, atual.data, diff.data, atual.width, atual.height, { threshold: 0.1 });
        const ratio = diferentes / (atual.width * atual.height);
        console.log(`regressão visual ${nome}: ${(ratio * 100).toFixed(3)}% de pixels diferentes (teto ${MAX_DIFF_RATIO * 100}%)`);
        if (ratio > MAX_DIFF_RATIO) {
          writeFileSync(join(pasta, `${nome}-diff.png`), PNG.sync.write(diff));
          falhas += 1;
        }
      }
    }
    await page.addScriptTag({ content: axeFonte });
    const violacoes = await page.evaluate(async () => {
      const r = await window.axe.run(document, { resultTypes: ['violations'] });
      return r.violations
        .filter((v) => ['serious', 'critical'].includes(v.impact))
        .map((v) => `${v.id} (${v.impact}) x${v.nodes.length}`);
    });
    console.log(`${nome} ${largura}x${altura}: overflow=${overflow}px hero=${hero} empresas=${dias} axe-serious/critical=${violacoes.length}${violacoes.length ? ` [${violacoes.join('; ')}]` : ''}`);
    if (overflow > 1 || hero === 0 || dias < 2 || violacoes.length) falhas += 1;
    await contexto.close();
  }
} finally { await browser.close(); }
if (falhas) { console.error(`FALHOU: gate visual/axe reprovou em ${falhas} viewport(s). Screenshots em ${pasta}`); process.exit(1); }
console.log(`OK: axe sem violação séria/crítica e regressão visual dentro da baseline nos 3 viewports. Screenshots em ${pasta}`);
