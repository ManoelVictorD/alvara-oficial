import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Regressão CLS da varredura semanal de 21/12/2026 (ESP-04/ESP-15):
// no Pages o skeleton de 180px deixava o rodapé visivel na primeira
// pintura e a renderização o empurrava para fora da tela, medindo
// CLS 0,181 no celular 390px (teto 0,1). A correcao reserva a altura
// da viewport no estado carregando: o rodapé nasce abaixo da dobra e
// nao se move quando o conteúdo entra. Medição local com atraso de
// JS reproduzindo o Pages: 0,181 -> 0,000 em 390px (1440/768 também 0).
const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('regressão CLS mobile 2026-12-21', () => {
  it('estado carregando reserva a viewport inteira (rodapé abaixo da dobra)', () => {
    const css = ler('src/styles.css');
    expect(css).toMatch(/main\[aria-busy="true"\]\s*\{\s*min-height:\s*100svh;/);
    expect(css).toMatch(/\.estado-carregando\s*\{[^}]*min-height:\s*calc\(100svh/);
    expect(css).toMatch(/\.skeleton\s*\{[^}]*flex:\s*1;/);
  });
  it('index nasce em aria-busy com skeleton e renderizar libera o estado', () => {
    expect(ler('index.html')).toContain('aria-busy="true"');
    expect(ler('index.html')).toContain('data-estado="carregando"');
    expect(ler('src/main.js')).toContain("app.setAttribute('aria-busy', 'false')");
  });
});
