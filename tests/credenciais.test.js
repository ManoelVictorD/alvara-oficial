import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarServidor, criarUsuarios, resolverConfiguracao } from '../src/server.mjs';

// Regressão ESP-11 (18/12/2026): a MESMA senha abria admin-alfa,
// operador-alfa e admin-beta: quem recebia a senha do papel
// menor escalava para admin e cruzava o tenant. Cada usuário tem senha
// própria; produção sem as três variáveis não sobe.
const SENHAS = {
  'admin-alfa': 'senha-admin-alfa-teste',
  'operador-alfa': 'senha-operador-alfa-teste',
  'admin-beta': 'senha-admin-beta-teste',
};

let base;
let servidor;
beforeAll(async () => {
  ({ servidor } = criarServidor({ senhas: SENHAS }));
  await new Promise((resolve) => servidor.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${servidor.address().port}`;
});
afterAll(() => new Promise((resolve) => servidor.close(resolve)));

async function chamar(metodo, rota, { token, corpo } = {}) {
  const resposta = await fetch(`${base}${rota}`, {
    method: metodo,
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  return { status: resposta.status, dados: await resposta.json() };
}
const login = (usuario, senha) => chamar('POST', '/api/login', { corpo: { usuario, senha } });

describe('credenciais por usuário/papel/tenant (ESP-11)', () => {
  it('a senha de um usuário NÃO autentica outro papel nem outro tenant', async () => {
    for (const [usuario, senha] of Object.entries(SENHAS)) {
      expect((await login(usuario, senha)).status).toBe(200);
      for (const outro of Object.keys(SENHAS)) {
        if (outro === usuario) continue;
        const cruzado = await login(outro, senha);
        expect(cruzado.status).toBe(401);
        expect(cruzado.dados).toEqual({ erro: 'credencial-invalida' });
      }
    }
  });

  it('usuário inexistente e senha errada respondem igual (sem enumeração)', async () => {
    const inexistente = await login('nao-existe', SENHAS['admin-alfa']);
    const errada = await login('admin-alfa', 'senha-errada-qualquer');
    expect(inexistente.status).toBe(401);
    expect(inexistente.dados).toEqual(errada.dados);
  });

  it('criarUsuarios recusa senha repetida entre papéis, curta ou ausente', () => {
    expect(() => criarUsuarios({ ...SENHAS, 'operador-alfa': SENHAS['admin-alfa'] }))
      .toThrow(/distintas/);
    expect(() => criarUsuarios({ ...SENHAS, 'admin-beta': 'curta' })).toThrow(/12/);
    const semUma = { ...SENHAS };
    delete semUma['admin-beta'];
    expect(() => criarUsuarios(semUma)).toThrow(/admin-beta/);
  });

  it('/api/saude sem autenticação não expõe contagens cross-tenant', async () => {
    const saude = await chamar('GET', '/api/saude');
    expect(saude.status).toBe(200);
    expect(saude.dados).toEqual({ ok: true, servico: 'alvara-oficial' });
  });

  it('logout revoga a sessão na hora', async () => {
    const { dados } = await login('admin-alfa', SENHAS['admin-alfa']);
    expect((await chamar('GET', '/api/tenant/contabilidade-alfa/conferencias',
      { token: dados.token })).status).toBe(200);
    expect((await chamar('POST', '/api/logout', { token: dados.token })).status).toBe(200);
    expect((await chamar('GET', '/api/tenant/contabilidade-alfa/conferencias',
      { token: dados.token })).status).toBe(401);
  });

  it('auditoria do tenant não devolve registros globais (tenantId null)', async () => {
    await login('nao-existe', 'qualquer-senha-longa'); // gera login:recusado global
    const { dados } = await login('admin-alfa', SENHAS['admin-alfa']);
    const aud = await chamar('GET', '/api/tenant/contabilidade-alfa/auditoria',
      { token: dados.token });
    expect(aud.status).toBe(200);
    expect(aud.dados.trilha.every((r) => r.tenantId === 'contabilidade-alfa')).toBe(true);
    expect(aud.dados.integridade.ok).toBe(true);
  });
});

describe('resolverConfiguracao: fail-closed por ambiente', () => {
  const envCompleto = {
    ALVARA_SENHA_ADMIN_ALFA: SENHAS['admin-alfa'],
    ALVARA_SENHA_OPERADOR_ALFA: SENHAS['operador-alfa'],
    ALVARA_SENHA_ADMIN_BETA: SENHAS['admin-beta'],
  };

  it('produção (e apelidos) sem senhas próprias NÃO sobe', () => {
    for (const apelido of ['producao', 'produção', 'production', 'prod', 'prd', 'homologacao', 'staging']) {
      expect(() => resolverConfiguracao({ ALVARA_AMBIENTE: apelido }), apelido)
        .toThrow(/ALVARA_SENHA_ADMIN_ALFA/);
    }
    expect(() => resolverConfiguracao({ NODE_ENV: 'production' })).toThrow(/ALVARA_SENHA/);
  });

  it('produção com as três senhas distintas sobe sem gerar nada', () => {
    const cfg = resolverConfiguracao({ ALVARA_AMBIENTE: 'production', ...envCompleto });
    expect(cfg.ambiente).toBe('producao');
    expect(cfg.senhasGeradas).toBe(false);
    expect(cfg.senhas).toEqual(SENHAS);
  });

  it('produção recusa senha repetida e configuração parcial', () => {
    expect(() => resolverConfiguracao({
      ALVARA_AMBIENTE: 'prod', ...envCompleto,
      ALVARA_SENHA_OPERADOR_ALFA: SENHAS['admin-alfa'],
    })).toThrow(/distintas/);
    const parcial = { ...envCompleto };
    delete parcial.ALVARA_SENHA_ADMIN_BETA;
    expect(() => resolverConfiguracao({ ALVARA_AMBIENTE: 'prod', ...parcial }))
      .toThrow(/ALVARA_SENHA_ADMIN_BETA/);
  });

  it('demo local gera três senhas efêmeras DISTINTAS', () => {
    const cfg = resolverConfiguracao({});
    expect(cfg.ambiente).toBe('desenvolvimento');
    expect(cfg.senhasGeradas).toBe(true);
    expect(new Set(Object.values(cfg.senhas)).size).toBe(3);
  });

  it('ambiente desconhecido recusa a subida; variável legada compartilhada também', () => {
    expect(() => resolverConfiguracao({ ALVARA_AMBIENTE: 'qualquer-coisa' }))
      .toThrow(/ALVARA_AMBIENTE/);
    expect(() => resolverConfiguracao({ ALVARA_ADMIN_SENHA: 'senha-compartilhada-antiga' }))
      .toThrow(/ALVARA_ADMIN_SENHA/);
  });
});

