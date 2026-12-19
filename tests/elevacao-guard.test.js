import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Guardas de nascimento (piso dos 694 + design): identidade própria
// de brasão municipal, tokens versionados, UI sem monolito,
// innerHTML proibido e fonte datada presente.
const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('guardas de elevação', () => {
  it('identidade própria: papel, verde bandeira, dourado e azul aço', () => {
    const css = ler('src/styles.css').toLowerCase();
    expect(css).toContain('--papel: #f4f1e8');
    expect(css).toContain('--verde: #14532d');
    expect(css).toContain('--dourado: #b8860b');
    expect(css).toContain('--azul-aco: #33566e');
    for (const proibida of ['#0a1628', '#00d4b8', '#ffb020']) {
      expect(css).not.toContain(proibida);
      expect(ler('index.html').toLowerCase()).not.toContain(proibida);
    }
  });
  it('UI sem monolito (800 no máximo, ideal 500) e sem innerHTML', () => {
    const main = ler('src/main.js');
    expect(main.split('\n').length).toBeLessThanOrEqual(500);
    expect(main).not.toMatch(/\.innerHTML\s*=/);
    expect(main).not.toMatch(/insertAdjacentHTML/);
    expect(ler('eslint.config.mjs')).toContain('innerHTML proibido');
  });
  it('estados carregando, vazio e erro presentes na UI', () => {
    expect(ler('index.html')).toContain('data-estado="carregando"');
    expect(ler('src/main.js')).toContain('Nenhuma conferência ainda');
    expect(ler('src/main.js')).toContain('Dados recusados');
  });
  it('fonte datada e frescor amarrados', () => {
    expect(ler('src/lib/alvara.js')).toContain("fonteData: '2026-12-17'");
    expect(ler('scripts/frescor-dados.json')).toContain('2026-12-17');
  });
  it('servidor impõe autorização e isolamento, link nunca acessado', () => {
    const servidor = ler('src/server.mjs');
    expect(servidor).toContain('sessao.tenantId !== tenantId');
    expect(servidor).toContain('pode(sessao.papel, acao)');
    expect(servidor).toContain('timingSafeEqual');
    expect(servidor).not.toMatch(/fetch\(/);
    expect(ler('src/lib/alvara.js')).not.toMatch(/fetch\(/);
  });
});
