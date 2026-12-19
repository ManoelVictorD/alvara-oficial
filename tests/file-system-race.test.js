import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// Regressao do alerta CodeQL js/file-system-race numero 7
// (scripts/format-check.mjs: checagem de nome antes da leitura, TOCTOU
// CWE-367). Padrao exigido em todo script: abrir uma vez com openSync,
// conferir com fstatSync(fd), ler do descritor com readFileSync(fd) e
// fechar com closeSync, sem checagem previa por nome.
const raiz = fileURLToPath(new URL('..', import.meta.url));
const ler = (p) => readFileSync(join(raiz, p), 'utf8');
const scripts = readdirSync(join(raiz, 'scripts'))
  .filter((n) => n.endsWith('.mjs'))
  .map((n) => `scripts/${n}`);

describe('file-system-race: sem check-then-use nos scripts', () => {
  it('nenhum script checa o nome antes de operar o arquivo', () => {
    for (const script of scripts) {
      const texto = ler(script);
      expect(texto, script).not.toMatch(/(?<![A-Za-z])existsSync\s*\(/);
      expect(texto, script).not.toMatch(/(?<![A-Za-z])statSync\s*\(/);
      expect(texto, script).not.toMatch(/(?<![A-Za-z])lstatSync\s*\(/);
    }
  });
  it('format-check le pelo descritor (origem do alerta 7)', () => {
    const texto = ler('scripts/format-check.mjs');
    expect(texto).toContain('withFileTypes: true');
    expect(texto).toContain('openSync(p,');
    expect(texto).toContain('fstatSync(fd).isFile()');
    expect(texto).toContain('readFileSync(fd,');
    expect(texto).toContain('closeSync(fd)');
  });
  it('format-check executa verde na arvore real', () => {
    const proc = spawnSync(process.execPath, ['scripts/format-check.mjs'], {
      cwd: raiz, encoding: 'utf8', timeout: 60000,
    });
    expect(proc.status, proc.stderr).toBe(0);
    expect(proc.stdout).toMatch(/format ok: \d+ arquivos/);
  });
  it('zap-check reprova ausente e malformado, aprova limpo, pelo descritor', () => {
    const tmp = mkdtempSync(join(tmpdir(), 'alvara-zap-'));
    try {
      const rodar = (caminho) => spawnSync(
        process.execPath, ['scripts/zap-check.mjs', caminho],
        { cwd: raiz, encoding: 'utf8', timeout: 60000 });
      const ausente = rodar(join(tmp, 'nao-existe.json'));
      expect(ausente.status).toBe(1);
      expect(ausente.stderr).toContain('não encontrado');
      const malformado = join(tmp, 'malformado.json');
      writeFileSync(malformado, '{invalido');
      const ruim = rodar(malformado);
      expect(ruim.status).toBe(1);
      expect(ruim.stderr).toContain('malformado');
      const limpo = join(tmp, 'limpo.json');
      writeFileSync(limpo, JSON.stringify({ site: [{ '@name': 'x', alerts: [] }] }));
      const bom = rodar(limpo);
      expect(bom.status, bom.stderr).toBe(0);
      const alto = join(tmp, 'alto.json');
      writeFileSync(alto, JSON.stringify({
        site: [{ '@name': 'x', alerts: [{ riskdesc: 'High (Medium)', alert: 'A', instances: [{}] }] }],
      }));
      expect(rodar(alto).status).toBe(1);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });
});
