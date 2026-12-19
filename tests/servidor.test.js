import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarServidor } from '../src/server.mjs';

// Integração HTTP real (porta efêmera em loopback): isolamento
// multi-tenant adversarial e autorização imposta no servidor.
const SENHAS = {
  'admin-alfa': 'senha-admin-alfa-teste',
  'operador-alfa': 'senha-operador-alfa-teste',
  'admin-beta': 'senha-admin-beta-teste',
};
const GOLPE = {
  canal: 'whatsapp', remetente: '(32) 90000-0000', beneficiarioPix: 'J. Silva',
  cnpjInformado: '12.345.678/0001-95', valorCentavos: 189900,
  urgencia: true, ameaca: 'ameaça de dívida ativa', link: 'https://bit.ly/x',
};
let base; let servidor;
beforeAll(async () => {
  ({ servidor } = criarServidor({ senhas: SENHAS }));
  await new Promise((resolve) => servidor.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${servidor.address().port}`;
});
afterAll(() => new Promise((resolve) => servidor.close(resolve)));
async function chamar(metodo, rota, { token, corpo } = {}) {
  const resposta = await fetch(`${base}${rota}`, {
    method: metodo,
    headers: { 'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  return { status: resposta.status, dados: await resposta.json(), cabecalhos: resposta.headers };
}
async function login(usuario) {
  const r = await chamar('POST', '/api/login', { corpo: { usuario, senha: SENHAS[usuario] } });
  expect(r.status).toBe(200);
  return r.dados.token;
}

describe('servidor SaaS público', () => {
  it('saúde mínima sem contagens e página pública do tenant', async () => {
    const saude = await chamar('GET', '/api/saude');
    expect(saude.dados).toEqual({ ok: true, servico: 'alvara-oficial' });
    const pub = await chamar('GET', '/api/publico/contabilidade-alfa');
    expect(pub.status).toBe(200);
    expect(pub.cabecalhos.get('x-frame-options')).toBe('DENY');
    expect((await chamar('GET', '/api/publico/nao-existe')).status).toBe(404);
  });
  it('verifica cobrança sem autenticação e sem acessar o link', async () => {
    const v = await chamar('POST', '/api/publico/verificar', {
      corpo: { tenantId: 'contabilidade-alfa', empresaId: 'padaria-exemplo', cobranca: GOLPE },
    });
    expect(v.status).toBe(200);
    expect(v.dados.veredito).toBe('golpe-provavel');
    const cruzado = await chamar('POST', '/api/publico/verificar', {
      corpo: { tenantId: 'contabilidade-beta', empresaId: 'padaria-exemplo', cobranca: GOLPE },
    });
    expect(cruzado.status).toBe(404);
  });
  it('login errado e rota protegida sem token', async () => {
    const errado = await chamar('POST', '/api/login', { corpo: { usuario: 'admin-alfa', senha: 'errada' } });
    expect(errado.status).toBe(401);
    expect((await chamar('GET', '/api/tenant/contabilidade-alfa/conferencias')).status).toBe(401);
  });
});

describe('isolamento entre tenants (adversarial)', () => {
  it('admin de um tenant recebe 404 em tudo do outro', async () => {
    const token = await login('admin-alfa');
    for (const rota of ['empresas', 'conferencias', 'auditoria', 'exportar']) {
      expect((await chamar('GET', `/api/tenant/contabilidade-beta/${rota}`, { token })).status).toBe(404);
    }
    expect((await chamar('DELETE', '/api/tenant/contabilidade-beta/excluir', { token })).status).toBe(404);
    expect((await chamar('POST', '/api/tenant/contabilidade-beta/empresas',
      { token, corpo: { razaoSocial: 'Invasora', cnpj: '98.765.432/0001-98' } })).status).toBe(404);
    expect((await chamar('POST', '/api/tenant/contabilidade-beta/conferencias',
      { token, corpo: { empresaId: 'papelaria-exemplo', cobranca: GOLPE } })).status).toBe(404);
  });
  it('operador lista e cria, mas não exporta, audita nem exclui', async () => {
    const token = await login('operador-alfa');
    expect((await chamar('GET', '/api/tenant/contabilidade-alfa/conferencias', { token })).status).toBe(200);
    expect((await chamar('GET', '/api/tenant/contabilidade-alfa/exportar', { token })).status).toBe(403);
    expect((await chamar('GET', '/api/tenant/contabilidade-alfa/auditoria', { token })).status).toBe(403);
    expect((await chamar('DELETE', '/api/tenant/contabilidade-alfa/excluir', { token })).status).toBe(403);
  });
  it('fluxo completo: empresa, conferência, conclusão, exportação', async () => {
    const token = await login('admin-alfa');
    const empresa = await chamar('POST', '/api/tenant/contabilidade-alfa/empresas',
      { token, corpo: { razaoSocial: 'Loja Nova (fictícia)', cnpj: '98.765.432/0001-98', municipio: 'Barbacena/MG' } });
    expect(empresa.status).toBe(201);
    const conf = await chamar('POST', '/api/tenant/contabilidade-alfa/conferencias',
      { token, corpo: { empresaId: empresa.dados.empresa.id, cobranca: GOLPE } });
    expect(conf.status).toBe(201);
    const fim = await chamar('POST', '/api/tenant/contabilidade-alfa/conferencias/concluir',
      { token, corpo: { id: conf.dados.conferencia.id } });
    expect(fim.dados.conferencia.estado).toBe('concluida');
    const exp = await chamar('GET', '/api/tenant/contabilidade-alfa/exportar', { token });
    expect(exp.dados.tenant.id).toBe('contabilidade-alfa');
    const aud = await chamar('GET', '/api/tenant/contabilidade-alfa/auditoria', { token });
    expect(aud.dados.integridade.ok).toBe(true);
    expect(aud.dados.trilha.every((r) => r.tenantId === 'contabilidade-alfa')).toBe(true);
  });
  it('logout revoga a sessão na hora', async () => {
    const token = await login('operador-alfa');
    expect((await chamar('POST', '/api/logout', { token })).status).toBe(200);
    expect((await chamar('GET', '/api/tenant/contabilidade-alfa/conferencias', { token })).status).toBe(401);
  });
  it('corpo gigante e JSON inválido não derrubam o servidor', async () => {
    const grande = await fetch(`${base}/api/publico/verificar`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ tenantId: 'x', cobranca: '9'.repeat(70_000) }),
    });
    expect([400, 413]).toContain(grande.status);
    const invalido = await fetch(`${base}/api/publico/verificar`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: '{quebrado',
    });
    expect(invalido.status).toBe(400);
    expect((await chamar('GET', '/api/saude')).status).toBe(200);
  });
});

describe('purga isolada e limite público', () => {
  let relogio = Date.parse('2026-12-19T12:00:00-03:00');
  let base2; let servidor2; let estado2;
  beforeAll(async () => {
    ({ servidor: servidor2, estado: estado2 } = criarServidor({ senhas: SENHAS, agora: () => relogio }));
    await new Promise((resolve) => servidor2.listen(0, '127.0.0.1', resolve));
    base2 = `http://127.0.0.1:${servidor2.address().port}`;
  });
  afterAll(() => new Promise((resolve) => servidor2.close(resolve)));
  async function chamar2(metodo, rota, { token, corpo } = {}) {
    const resposta = await fetch(`${base2}${rota}`, {
      method: metodo,
      headers: { 'content-type': 'application/json',
        ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });
    return { status: resposta.status, dados: await resposta.json(), cabecalhos: resposta.headers };
  }
  it('purga de um tenant não apaga conferência antiga do outro', async () => {
    const antiga = relogio - 400 * 86_400_000;
    for (const tenantId of ['contabilidade-alfa', 'contabilidade-beta']) {
      estado2.conferencias.push({ id: `antiga-${tenantId}`, tenantId, ultimaEm: antiga, estado: 'pendente' });
    }
    const loginAlfa = await chamar2('POST', '/api/login', { corpo: { usuario: 'admin-alfa', senha: SENHAS['admin-alfa'] } });
    const purga = await chamar2('POST', '/api/tenant/contabilidade-alfa/purgar', { token: loginAlfa.dados.token });
    expect(purga.dados.removidas).toBe(1);
    expect(estado2.conferencias.map((c) => c.id)).toContain('antiga-contabilidade-beta');
  });
  it('verificar tem teto por IP e tenant com Retry-After', async () => {
    let ultimo;
    for (let i = 0; i < 61; i += 1) {
      ultimo = await chamar2('POST', '/api/publico/verificar', {
        corpo: { tenantId: 'contabilidade-beta', empresaId: 'papelaria-exemplo', cobranca: GOLPE },
      });
      if (i < 60) expect(ultimo.status).toBe(200);
    }
    expect(ultimo.status).toBe(429);
    expect(Number(ultimo.cabecalhos.get('retry-after'))).toBeGreaterThan(0);
    relogio += 61_000;
    const depois = await chamar2('POST', '/api/publico/verificar', {
      corpo: { tenantId: 'contabilidade-beta', empresaId: 'papelaria-exemplo', cobranca: GOLPE },
    });
    expect(depois.status).toBe(200);
  });
});
