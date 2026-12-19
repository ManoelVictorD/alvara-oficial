import { describe, expect, it } from 'vitest';
import {
  analisarCobranca, estadoDemo, formatarCnpj, registrarConferencia, validarCnpj,
} from '../src/lib/alvara.js';

// Antecipatórios: metamórfico, fronteira de pontuação, concorrência
// lógica na fila e dados extremos.
const AGORA = Date.parse('2026-12-19T12:00:00-03:00');
const base = {
  canal: 'carta', remetente: 'fazenda@barbacena.mg.gov.br',
  beneficiarioPix: 'Prefeitura Municipal', valorCentavos: 85000,
};

describe('antecipatórios', () => {
  it('metamórfico: formatar o CNPJ não muda o veredito', () => {
    const empresa = estadoDemo(AGORA).empresas['contabilidade-alfa'][0];
    for (const forma of ['12345678000195', '12.345.678/0001-95', formatarCnpj(empresa.cnpj)]) {
      const r = analisarCobranca(empresa, { ...base, cnpjInformado: forma });
      expect(r.veredito).toBe('sem-sinais');
    }
  });
  it('fronteira exata: 5 pontos suspeita, 6 golpe provável', () => {
    const empresa = estadoDemo(AGORA).empresas['contabilidade-alfa'][0];
    const cinco = analisarCobranca(empresa, { ...base, pedeSenha: true });
    expect(cinco.pontuacao).toBe(5);
    expect(cinco.veredito).toBe('suspeita');
    const seis = analisarCobranca(empresa, { ...base, pedeSenha: true, urgencia: false, canal: 'sms' });
    expect(seis.pontuacao).toBe(7);
    expect(seis.veredito).toBe('golpe-provavel');
  });
  it('conferências simultâneas iguais geram uma pendente com ocorrências', () => {
    const estado = estadoDemo(AGORA);
    const cobranca = { ...base, canal: 'whatsapp', beneficiarioPix: 'J. Silva' };
    const resultados = Array.from({ length: 10 }, (_, i) =>
      registrarConferencia(estado, 'contabilidade-alfa', 'oficina-exemplo', cobranca, AGORA + i));
    expect(resultados.filter((r) => !r.duplicada)).toHaveLength(1);
    expect(resultados[9].conferencia.ocorrencias).toBe(10);
  });
  it('dados extremos: texto gigante é cortado, CNPJ gigante recusado', () => {
    const empresa = estadoDemo(AGORA).empresas['contabilidade-alfa'][0];
    const r = analisarCobranca(empresa, { ...base, beneficiarioPix: 'x'.repeat(5000), link: 'y'.repeat(5000) });
    expect(r.cobranca.beneficiarioPix.length).toBeLessThanOrEqual(90);
    expect(validarCnpj('1'.repeat(500))).toBe(false);
  });
  it('isolamento: mesma cobrança em tenants diferentes não mistura filas', () => {
    const estado = estadoDemo(AGORA);
    const cobranca = { ...base, canal: 'whatsapp', beneficiarioPix: 'J. Silva' };
    registrarConferencia(estado, 'contabilidade-alfa', 'padaria-exemplo', cobranca, AGORA);
    registrarConferencia(estado, 'contabilidade-beta', 'papelaria-exemplo', cobranca, AGORA);
    expect(estado.conferencias.filter((c) => c.tenantId === 'contabilidade-alfa')).toHaveLength(2);
    expect(estado.conferencias.filter((c) => c.tenantId === 'contabilidade-beta')).toHaveLength(1);
  });
});
