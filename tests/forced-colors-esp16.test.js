import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Gate ESP-16 (2026-12-22): modo de cores forçadas com borda,
// foco e estado em cores do sistema, sem informação só por fundo.
const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('ESP-16 cores forçadas (forced-colors)', () => {
  it('a11y-elevacao.css declara forced-colors com foco visível', () => {
    const css = ler('a11y-elevacao.css');
    expect(css).toContain('@media (forced-colors: active)');
    const bloco = css.slice(css.indexOf('@media (forced-colors: active)'));
        expect(bloco.length).toBeGreaterThan(400);
        expect(bloco).toContain('border-color: CanvasText');
        expect(bloco).toContain('background: Canvas');
        expect(bloco).toContain('color: LinkText');
        expect(bloco).toContain('color: ButtonText');
        expect(bloco).toContain('border: 1px solid ButtonText');
        expect(bloco).toContain(':focus-visible');
        expect(bloco).toContain('outline: 3px solid Highlight');
        expect(bloco).toContain('[aria-current]');
        expect(bloco).toContain('color: GrayText');
        expect(bloco).toContain('[class*="selo"]');
        expect(bloco).toContain('[class*="status"]');
        expect(bloco).toContain('canvas');
        expect(bloco).toContain('svg');
        expect(bloco).toContain('forced-color-adjust: auto');
        expect(css).not.toContain('forced-color-adjust: none');
  });

  it('index.html carrega a folha com forced-colors', () => {
    expect(ler('index.html')).toContain('a11y-elevacao.css');
  });

});
