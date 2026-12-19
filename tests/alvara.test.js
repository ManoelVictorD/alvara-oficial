import { describe, expect, it } from 'vitest';
import {
  analisarCobranca, cadastrarEmpresa, concluirConferencia, estadoDemo,
  excluirTenant, exportarTenant, formatarCnpj, iguaisSeguro,
  normalizarCobranca, normalizarDominio, normalizarEmpresa,
  normalizarTenant, pode, purgarConferenciasAntigas, registrarAuditoria,
  registrarConferencia, resumo, sha256Hex, validarCnpj, validarImportacao,
  verificarTrilha,
} from '../src/lib/alvara.js';

const AGORA = Date.parse('2026-12-19T12:00:00-03:00');
const golpe = {
  canal: 'whatsapp', remetente: '(32) 90000-0000',
  beneficiarioPix: 'J. Silva', cnpjInformado: '12.345.678/0001-95',
  valorCentavos: 189900, urgencia: true, ameaca: 'ameaça de dívida ativa',
  link: 'https://bit.ly/alvara-exemplo',
};
const limpa = {
  canal: 'carta', remetente: 'fazenda@barbacena.mg.gov.br',
  beneficiarioPix: 'Prefeitura Municipal de Barbacena',
  cnpjInformado: '12.345.678/0001-95', valorCentavos: 85000,
};

describe('CNPJ dígito verificador', () => {
  it('aceita CNPJ válido formatado ou cru', () => {
    expect(validarCnpj('12.345.678/0001-95')).toBe(true);
    expect(validarCnpj('12345678000195')).toBe(true);
    expect(validarCnpj('98.765.432/0001-98')).toBe(true);
  });
  it('recusa DV errado, repetido, curto e lixo', () => {
    expect(validarCnpj('12.345.678/0001-96')).toBe(false);
    expect(validarCnpj('11.111.111/1111-11')).toBe(false);
    expect(validarCnpj('123')).toBe(false);
    expect(validarCnpj(null)).toBe(false);
  });
  it('formata CNPJ e preserva entrada estranha', () => {
    expect(formatarCnpj('12345678000195')).toBe('12.345.678/0001-95');
    expect(formatarCnpj('abc')).toBe('abc');
  });
});

describe('normalização', () => {
  it('tenant e empresa descartam senha e campos extras', () => {
    const t = normalizarTenant({ nome: 'Contabilidade X', senha: 'segredo', token: 'x' });
    expect(JSON.stringify(t)).not.toMatch(/senha|token/);
    const e = normalizarEmpresa({ razaoSocial: 'Loja X', cnpj: '12.345.678/0001-95', senha: 's' });
    expect(e.cnpj).toBe('12345678000195');
    expect(JSON.stringify(e)).not.toContain('senha');
  });
  it('empresa com CNPJ inválido é recusada', () => {
    expect(normalizarEmpresa({ razaoSocial: 'Loja X', cnpj: '12.345.678/0001-96' })).toBeNull();
    expect(normalizarEmpresa(null)).toBeNull();
    expect(normalizarTenant({ nome: '' })).toBeNull();
  });
  it('domínio normaliza esquema, caminho e recusa lixo', () => {
    expect(normalizarDominio('https://Barbacena.MG.gov.br/pagar')).toBe('barbacena.mg.gov.br');
    expect(normalizarDominio('sem-ponto')).toBeNull();
    expect(normalizarDominio('a b.com')).toBeNull();
  });
  it('cobrança exige canal e valor positivo', () => {
    expect(normalizarCobranca({ canal: 'pombo', valorCentavos: 100 })).toBeNull();
    expect(normalizarCobranca({ canal: 'email', valorCentavos: 0 })).toBeNull();
    expect(normalizarCobranca({ canal: 'email', valorCentavos: -5 })).toBeNull();
    expect(normalizarCobranca(null)).toBeNull();
  });
  it('urgência e ameaça são lidas do texto sem acento', () => {
    const c = normalizarCobranca({ canal: 'sms', valorCentavos: 100, urgencia: 'pague hoje', ameaca: 'divida ativa' });
    expect(c.urgencia).toBe(true);
    expect(c.ameaca).toBe(true);
  });
});

describe('análise da cobrança', () => {
  const empresa = estadoDemo(AGORA).empresas['contabilidade-alfa'][0];
  it('golpe clássico vira golpe-provavel com sinais nomeados', () => {
    const r = analisarCobranca(empresa, golpe);
    expect(r.veredito).toBe('golpe-provavel');
    const codigos = r.sinais.map((s) => s.codigo);
    expect(codigos).toContain('canal-mensagem');
    expect(codigos).toContain('ameaca-divida-ativa');
    expect(codigos).toContain('link-encurtado');
    expect(codigos).toContain('cnpj-confere');
    expect(r.roteiro.join(' ')).toMatch(/Não pague/);
  });
  it('CNPJ real não limpa a cobrança (peso zero)', () => {
    const r = analisarCobranca(empresa, golpe);
    expect(r.sinais.find((s) => s.codigo === 'cnpj-confere').peso).toBe(0);
  });
  it('cobrança limpa é sem-sinais, nunca oficial nem segura', () => {
    const r = analisarCobranca(empresa, limpa);
    expect(r.veredito).toBe('sem-sinais');
    expect(r.roteiro.join(' ')).toMatch(/não substitui a confirmação na prefeitura/);
  });
  it('remetente gratuito e imitação de prefeitura acendem', () => {
    const a = analisarCobranca(empresa, { ...limpa, canal: 'email', remetente: 'fazenda@gmail.com' });
    expect(a.sinais.map((s) => s.codigo)).toContain('remetente-gratuito');
    const b = analisarCobranca(empresa, { ...limpa, canal: 'email', remetente: 'contato@prefeitura-barbacena.com' });
    expect(b.sinais.map((s) => s.codigo)).toContain('remetente-imitacao');
    const c = analisarCobranca(empresa, { ...limpa, canal: 'email', remetente: 'x@outraempresa.com.br' });
    expect(c.sinais.map((s) => s.codigo)).toContain('remetente-divergente');
  });
  it('beneficiário pessoa física, divergente e ausente', () => {
    const a = analisarCobranca(empresa, { ...limpa, beneficiarioPix: '123.456.789-09' });
    expect(a.sinais.map((s) => s.codigo)).toContain('beneficiario-pessoa-fisica');
    const b = analisarCobranca(empresa, { ...limpa, beneficiarioPix: 'Consultoria XYZ' });
    expect(b.sinais.map((s) => s.codigo)).toContain('beneficiario-divergente');
    const c = analisarCobranca(empresa, { ...limpa, beneficiarioPix: '' });
    expect(c.sinais.map((s) => s.codigo)).toContain('beneficiario-ausente');
  });
  it('CNPJ inválido e divergente acendem', () => {
    const a = analisarCobranca(empresa, { ...limpa, cnpjInformado: '12.345.678/0001-96' });
    expect(a.sinais.map((s) => s.codigo)).toContain('cnpj-invalido');
    const b = analisarCobranca(empresa, { ...limpa, cnpjInformado: '98.765.432/0001-98' });
    expect(b.sinais.map((s) => s.codigo)).toContain('cnpj-divergente');
  });
  it('link punycode, não oficial, estranho e oficial', () => {
    const cod = (link) => analisarCobranca(empresa, { ...limpa, link }).sinais.map((s) => s.codigo);
    expect(cod('https://xn--prefeitura-9ua.com/pagar')).toContain('link-punycode');
    expect(cod('https://pague-alvara.example.com/')).toContain('link-nao-oficial');
    expect(cod('link-quebrado')).toContain('link-estranho');
    expect(cod('https://barbacena.mg.gov.br/alvara')).toContain('link-oficial');
  });
  it('pede senha pesa forte e suspeita fica no meio', () => {
    const a = analisarCobranca(empresa, { ...limpa, pedeSenha: true });
    expect(a.sinais.map((s) => s.codigo)).toContain('pede-senha');
    const b = analisarCobranca(empresa, { ...limpa, canal: 'whatsapp', urgencia: true });
    expect(b.veredito).toBe('suspeita');
  });
  it('entrada inválida não vira veredito', () => {
    expect(analisarCobranca(null, golpe).veredito).toBe('invalida');
    expect(analisarCobranca(empresa, { canal: 'x' }).veredito).toBe('invalida');
  });
});

describe('fila, isolamento e LGPD', () => {
  it('cadastra empresa, recusa duplicada e tenant inexistente', () => {
    const estado = estadoDemo(AGORA);
    const nova = { razaoSocial: 'Loja Nova (fictícia)', cnpj: '98.765.432/0001-98' };
    expect(cadastrarEmpresa(estado, 'contabilidade-alfa', nova).ok).toBe(true);
    expect(cadastrarEmpresa(estado, 'contabilidade-alfa', nova).motivo).toBe('empresa-duplicada');
    expect(cadastrarEmpresa(estado, 'nao-existe', nova).motivo).toBe('tenant-inexistente');
    expect(cadastrarEmpresa(estado, 'contabilidade-beta', nova).ok).toBe(true);
  });
  it('registra conferência, deduplica pendente e conclui', () => {
    const estado = estadoDemo(AGORA);
    const a = registrarConferencia(estado, 'contabilidade-alfa', 'oficina-exemplo', golpe, AGORA);
    expect(a.ok).toBe(true);
    const b = registrarConferencia(estado, 'contabilidade-alfa', 'oficina-exemplo', golpe, AGORA + 1);
    expect(b.duplicada).toBe(true);
    expect(b.conferencia.ocorrencias).toBe(2);
    expect(concluirConferencia(estado, 'contabilidade-alfa', a.conferencia.id, AGORA + 2).ok).toBe(true);
    expect(concluirConferencia(estado, 'contabilidade-beta', a.conferencia.id, AGORA).ok).toBe(false);
  });
  it('empresa de outro tenant não é enxergada', () => {
    const estado = estadoDemo(AGORA);
    const r = registrarConferencia(estado, 'contabilidade-beta', 'padaria-exemplo', golpe, AGORA);
    expect(r.motivo).toBe('empresa-inexistente');
  });
  it('matriz de papéis', () => {
    expect(pode('publico', 'cobranca:verificar')).toBe(true);
    expect(pode('publico', 'conferencia:listar')).toBe(false);
    expect(pode('operador', 'conferencia:listar')).toBe(true);
    expect(pode('operador', 'lgpd:exportar')).toBe(false);
    expect(pode('admin', 'auditoria:ler')).toBe(true);
    expect(pode('admin', 'acao-inexistente')).toBe(false);
  });
  it('auditoria encadeada detecta adulteração', () => {
    const trilha = [];
    registrarAuditoria(trilha, { ator: 'admin', acao: 'login', tenantId: 'contabilidade-alfa', detalhe: 'ok' }, AGORA);
    registrarAuditoria(trilha, { ator: 'admin', acao: 'exportar', tenantId: 'contabilidade-alfa', detalhe: 'ok' }, AGORA + 1);
    expect(verificarTrilha(trilha).ok).toBe(true);
    trilha[0].detalhe = 'adulterado';
    expect(verificarTrilha(trilha).ok).toBe(false);
    expect(verificarTrilha('lixo').ok).toBe(false);
  });
  it('exporta só o tenant, exclui e purga isolado', () => {
    const estado = estadoDemo(AGORA);
    const exp = exportarTenant(estado, 'contabilidade-alfa');
    expect(exp.exportadoDe).toBe('alvara-oficial');
    expect(exp.conferencias.every((c) => c.tenantId === 'contabilidade-alfa')).toBe(true);
    expect(exportarTenant(estado, 'nao-existe')).toBeNull();
    const antiga = AGORA - 400 * 86_400_000;
    estado.conferencias.push({ id: 'x', tenantId: 'contabilidade-beta', ultimaEm: antiga });
    expect(purgarConferenciasAntigas(estado, AGORA, { tenantId: 'contabilidade-alfa' })).toBe(0);
    expect(purgarConferenciasAntigas(estado, AGORA, { tenantId: 'contabilidade-beta' })).toBe(1);
    expect(excluirTenant(estado, 'contabilidade-beta')).toBe(true);
    expect(excluirTenant(estado, 'contabilidade-beta')).toBe(false);
  });
  it('importação valida trilha e recalcula veredito', () => {
    const estado = estadoDemo(AGORA);
    const exp = exportarTenant(estado, 'contabilidade-alfa');
    const importado = validarImportacao(JSON.stringify({
      tenants: [exp.tenant], empresas: { 'contabilidade-alfa': exp.empresas },
      conferencias: exp.conferencias, auditoria: [],
    }));
    expect(importado.conferencias[0].veredito).toBe('golpe-provavel');
    expect(validarImportacao('{quebrado')).toBeNull();
    expect(validarImportacao({ tenants: [] })).toBeNull();
    expect(validarImportacao('x'.repeat(200_001))).toBeNull();
  });
  it('resumo e demo fictícia marcada', () => {
    const estado = estadoDemo(AGORA);
    const r = resumo(estado);
    expect(r.tenants).toBe(2);
    expect(r.golpesProvaveis).toBe(1);
    expect(estado.tenants.every((t) => t.demonstracao)).toBe(true);
    expect(sha256Hex('abc')).toHaveLength(64);
    expect(iguaisSeguro('abc', 'abc')).toBe(true);
    expect(iguaisSeguro('abc', 'abd')).toBe(false);
  });
});
