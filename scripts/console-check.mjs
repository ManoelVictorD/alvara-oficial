/**
 * console-check.mjs: verificação A39 (console totalmente silencioso).
 * Abre o build no Chromium headless (playwright-core, sem baixar
 * navegador), captura console/pageerror/requestfailed durante o
 * carregamento + fluxo principal (verificar cobrança, fila,
 * painel, método) e falha se houver qualquer mensagem.
 * Uso: CHROMIUM_EXECUTABLE=/caminho node scripts/console-check.mjs <url>
 */
import { chromium } from 'playwright-core';
import { closeSync, fstatSync, openSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const url = process.argv[2];
if (!url) { console.error('Uso: node scripts/console-check.mjs <url>'); process.exit(2); }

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
  if (process.env.CHROME_PATH) candidates.push(process.env.CHROME_PATH);
  const cache = join(homedir(), '.cache', 'ms-playwright');
  try {
    for (const entry of readdirSync(cache)) {
      if (entry.startsWith('chromium_headless_shell-')) candidates.push(join(cache, entry, 'chrome-headless-shell-linux64', 'chrome-headless-shell'));
      if (entry.startsWith('chromium-')) candidates.push(join(cache, entry, 'chrome-linux', 'chrome'));
    }
  } catch { /* sem cache: tenta binários do sistema */ }
  candidates.push('/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser');
  return candidates.find((p) => p && arquivoAcessivel(p)) ?? null;
}
const executablePath = findChromium();
if (!executablePath) { console.error('FALHOU: nenhum Chromium encontrado (defina CHROMIUM_EXECUTABLE).'); process.exit(2); }

const findings = [];
let browser;
try {
  browser = await chromium.launch({ executablePath, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  page.on('console', (msg) => findings.push(`[console/${msg.type()}] ${msg.text()}`));
  page.on('pageerror', (error) => findings.push(`[exception] ${error}`));
  page.on('requestfailed', (req) => findings.push(`[request] ${req.url()} (${req.failure()?.errorText ?? 'sem detalhe'})`));
  await page.goto(url, { waitUntil: 'load', timeout: 30000 });
  await page.waitForTimeout(2000);
  const hero = await page.getByText('CNPJ real na mensagem não prova cobrança real.').count();
  if (hero === 0) { console.error('FALHOU: app não montou (hero ausente).'); process.exitCode = 2; }
  else {
    await page.locator('#beneficiario').fill('J. Silva');
    await page.locator('#cnpj-informado').fill('12.345.678/0001-95');
    await page.locator('#valor').fill('1899,00');
    await page.locator('#pressao').fill('pagar hoje ou dívida ativa');
    await page.locator('#link').fill('https://bit.ly/alvara-exemplo');
    await page.getByRole('button', { name: 'Verificar cobrança' }).click();
    await page.waitForTimeout(400);
    const veredito = await page.getByText('GOLPE PROVÁVEL').count();
    await page.getByRole('button', { name: 'Enviar para a fila de conferências' }).click();
    await page.waitForTimeout(400);
    const fila = await page.getByText(/Conferência registrada/).count();
    await page.getByRole('link', { name: 'Painel do escritório' }).first().click();
    await page.waitForTimeout(400);
    const painel = await page.getByText('Trilha de auditoria').count();
    await page.getByRole('link', { name: 'Método e fontes' }).first().click();
    await page.waitForTimeout(400);
    const metodo = await page.getByText(/Barbacena/).count();
    if (!veredito || !fila || !painel || !metodo) {
      console.error(`FALHOU: fluxo incompleto veredito=${veredito} fila=${fila} painel=${painel} metodo=${metodo}`);
      process.exitCode = 2;
    }
  }
} catch (error) {
  console.error(`FALHOU: ${error.message}`);
  process.exitCode = process.exitCode ?? 1;
} finally { await browser?.close(); }
if (process.exitCode) process.exit(process.exitCode);
if (findings.length) {
  console.error(`FALHOU: ${findings.length} mensagem(ns) no console (A39 exige zero):`);
  for (const f of findings) console.error(`- ${f}`);
  process.exit(1);
}
console.log('OK: console totalmente silencioso: 0 mensagens (veredito, fila, painel e método conferidos).');
