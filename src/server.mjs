// server.mjs: servidor SaaS local do Alvará Oficial (Node puro, sem
// dependência de runtime). Multi-tenant com isolamento no servidor:
// cada usuário autenticado pertence a UM tenant e um papel
// (admin/operador); o público só lê a página do tenant e verifica
// cobrança. Autorização é decidida AQUI, nunca só no cliente. O link
// informado numa cobrança nunca é acessado por este servidor.
//
// Uso: npm run server   (http://127.0.0.1:4174)
// Credencial POR USUÁRIO (papel + tenant), senhas DISTINTAS: demo
// local gera três efêmeras distintas; produção/homologação é
// fail-closed sem ALVARA_SENHA_* (12+ caracteres, distintas), atrás
// de HTTPS. ALVARA_ADMIN_SENHA compartilhada é recusada.
import { createServer } from 'node:http';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import {
  analisarCobranca, cadastrarEmpresa, concluirConferencia, estadoDemo,
  excluirTenant, exportarTenant, normalizarTenant, pode,
  purgarConferenciasAntigas, registrarAuditoria, registrarConferencia,
  verificarTrilha,
} from './lib/alvara.js';

const LIMITES_PUBLICOS = { verificar: { max: 60, janelaMs: 60_000 } };
const PORTA = Number(process.env.ALVARA_PORTA ?? 4174);
const SESSAO_MS = 8 * 60 * 60 * 1000;
const LIMITE_CORPO = 64 * 1024;
const SENHA_MINIMA = 12;

export const USUARIOS = [
  { usuario: 'admin-alfa', papel: 'admin', tenantId: 'contabilidade-alfa', variavel: 'ALVARA_SENHA_ADMIN_ALFA' },
  { usuario: 'operador-alfa', papel: 'operador', tenantId: 'contabilidade-alfa', variavel: 'ALVARA_SENHA_OPERADOR_ALFA' },
  { usuario: 'admin-beta', papel: 'admin', tenantId: 'contabilidade-beta', variavel: 'ALVARA_SENHA_ADMIN_BETA' },
];

/** @type {Map<string, string>} */
const AMBIENTES = new Map();
for (const apelido of ['producao', 'produção', 'production', 'prod', 'prd']) AMBIENTES.set(apelido, 'producao');
for (const apelido of ['homologacao', 'homologação', 'staging', 'qa', 'hml']) AMBIENTES.set(apelido, 'homologacao');
for (const apelido of ['desenvolvimento', 'development', 'dev', 'local', 'demo', 'teste', 'test']) AMBIENTES.set(apelido, 'desenvolvimento');

function validarSenhas(senhas) {
  for (const { usuario, variavel } of USUARIOS) {
    const senha = senhas?.[usuario];
    if (typeof senha !== 'string' || senha.length < SENHA_MINIMA) {
      throw new Error(`Senha de ${usuario} ausente ou curta: defina ${variavel} com ao menos ${SENHA_MINIMA} caracteres.`);
    }
  }
  if (new Set(USUARIOS.map(({ usuario }) => senhas[usuario])).size !== USUARIOS.length) {
    throw new Error('As senhas dos usuários devem ser distintas entre papéis e tenants.');
  }
  return Object.fromEntries(USUARIOS.map(({ usuario }) => [usuario, senhas[usuario]]));
}

/** Credenciais do ambiente, fail-closed (parcial é recusado sempre).
 * @param {Record<string, string | undefined>} [env] */
export function resolverConfiguracao(env = process.env) {
  if (env.ALVARA_ADMIN_SENHA) {
    throw new Error('ALVARA_ADMIN_SENHA (senha compartilhada) não é aceita: '
      + `defina ${USUARIOS.map((u) => u.variavel).join(', ')} com senhas distintas.`);
  }
  const bruto = String(env.ALVARA_AMBIENTE ?? env.NODE_ENV ?? 'desenvolvimento').trim().toLowerCase();
  const ambiente = AMBIENTES.get(bruto);
  if (!ambiente) {
    throw new Error(`ALVARA_AMBIENTE desconhecido ("${bruto}"): use desenvolvimento, homologacao ou producao.`);
  }
  const doAmbiente = Object.fromEntries(
    USUARIOS.map(({ usuario, variavel }) => [usuario, env[variavel]]),
  );
  const definidas = USUARIOS.filter(({ usuario }) => doAmbiente[usuario]).length;
  const exigeDoAmbiente = ambiente !== 'desenvolvimento';
  let senhas;
  let senhasGeradas = false;
  if (definidas === USUARIOS.length || definidas > 0 || exigeDoAmbiente) {
    senhas = validarSenhas(doAmbiente);
  } else {
    senhas = validarSenhas(Object.fromEntries(
      USUARIOS.map(({ usuario }) => [usuario, randomBytes(18).toString('base64url')]),
    ));
    senhasGeradas = true;
  }
  return { ambiente, senhas, senhasGeradas };
}

function hashSenha(senha, sal) {
  return scryptSync(String(senha), sal, 32).toString('hex');
}

export function criarUsuarios(senhas) {
  const validadas = validarSenhas(senhas);
  const usuarios = new Map();
  for (const { usuario, papel, tenantId } of USUARIOS) {
    const sal = randomBytes(12).toString('hex');
    usuarios.set(usuario, {
      usuario, papel, tenantId, sal, hash: hashSenha(validadas[usuario], sal),
    });
  }
  return usuarios;
}

/** @param {{ senhas?: Record<string, string>, agora?: () => number }} [opcoes] */
export function criarServidor({ senhas, agora = () => Date.now() } = {}) {
  const estado = estadoDemo(agora());
  const usuarios = criarUsuarios(senhas ?? Object.fromEntries(
    USUARIOS.map(({ usuario }) => [usuario, randomBytes(18).toString('base64url')]),
  ));
  const salFicticio = randomBytes(12).toString('hex');
  const hashFicticio = hashSenha(randomBytes(18).toString('base64url'), salFicticio);
  const sessoes = new Map();
  const tentativasLogin = new Map();
  const usoPublico = new Map();

  const auditar = (ator, acao, tenantId, detalhe) =>
    registrarAuditoria(estado.auditoria, { ator, acao, tenantId, detalhe }, agora());

  function responder(res, status, corpo, extras = {}) {
    res.writeHead(status, {
      'content-type': 'application/json; charset=utf-8',
      'x-content-type-options': 'nosniff',
      'x-frame-options': 'DENY',
      'referrer-policy': 'no-referrer',
      'cache-control': 'no-store',
      'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
      ...extras,
    });
    res.end(JSON.stringify(corpo));
  }

  function responder429(res, retryAfterMs) {
    const segundos = Math.max(1, Math.ceil(retryAfterMs / 1000));
    return responder(res, 429, { erro: 'muitas-tentativas', tenteEmSegundos: segundos },
      { 'retry-after': String(segundos) });
  }

  function limitarPublico(req, rotaPublica, tenantId) {
    const { max, janelaMs } = LIMITES_PUBLICOS[rotaPublica];
    const ip = req.socket.remoteAddress ?? 'local';
    const tenantChave = estado.tenants.some((t) => t.id === tenantId) ? tenantId : 'inexistente';
    const chave = `${rotaPublica}:${ip}:${tenantChave}`;
    const instante = agora();
    if (usoPublico.size > 1_000) {
      for (const [k, v] of usoPublico) {
        if (instante - v.janelaInicio >= janelaMs) usoPublico.delete(k);
      }
    }
    let uso = usoPublico.get(chave);
    if (!uso || instante - uso.janelaInicio >= janelaMs) {
      uso = { n: 0, janelaInicio: instante };
      usoPublico.set(chave, uso);
    }
    uso.n += 1;
    return uso.n > max ? uso.janelaInicio + janelaMs - instante : 0;
  }

  function lerCorpo(req) {
    return new Promise((resolve, reject) => {
      const partes = [];
      let total = 0;
      req.on('data', (parte) => {
        total += parte.length;
        if (total <= LIMITE_CORPO) partes.push(parte);
      });
      req.on('end', () => {
        if (total > LIMITE_CORPO) { reject(Object.assign(new Error('corpo-grande'), { status: 413 })); return; }
        if (total === 0) { resolve({}); return; }
        try { resolve(JSON.parse(Buffer.concat(partes).toString('utf8'))); }
        catch { reject(Object.assign(new Error('json-invalido'), { status: 400 })); }
      });
      req.on('error', reject);
    });
  }

  function sessaoDe(req) {
    const cabecalho = req.headers.authorization ?? '';
    const token = cabecalho.startsWith('Bearer ') ? cabecalho.slice(7) : '';
    const sessao = sessoes.get(token);
    if (!sessao) return null;
    if (sessao.expiraEm < agora()) { sessoes.delete(token); return null; }
    return sessao;
  }

  // Portão de autorização: papel + isolamento de tenant. Acesso a outro
  // tenant responde 404 (não confirma existência).
  function autorizar(req, res, acao, tenantId) {
    const sessao = sessaoDe(req);
    if (!sessao) { responder(res, 401, { erro: 'nao-autenticado' }); return null; }
    if (tenantId && sessao.tenantId !== tenantId) { responder(res, 404, { erro: 'nao-encontrado' }); return null; }
    if (!pode(sessao.papel, acao)) { responder(res, 403, { erro: 'sem-permissao', acao }); return null; }
    return sessao;
  }

  async function tratar(req, res) {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    const rota = url.pathname;
    const metodo = req.method ?? 'GET';
    try {
      if (metodo === 'GET' && rota === '/api/saude') {
        return responder(res, 200, { ok: true, servico: 'alvara-oficial' });
      }
      const publico = rota.match(/^\/api\/publico\/([a-z0-9-]+)$/);
      if (metodo === 'GET' && publico) {
        const tenant = estado.tenants.find((t) => t.id === publico[1]);
        if (!tenant) return responder(res, 404, { erro: 'nao-encontrado' });
        return responder(res, 200, { tenant });
      }
      if (metodo === 'POST' && rota === '/api/publico/verificar') {
        const corpo = await lerCorpo(req);
        const espera = limitarPublico(req, 'verificar', corpo.tenantId);
        if (espera) return responder429(res, espera);
        const empresa = (estado.empresas[corpo.tenantId] ?? [])
          .find((e) => e.id === corpo.empresaId);
        if (!empresa) return responder(res, 404, { erro: 'nao-encontrado' });
        // Análise pura: o link informado nunca é acessado.
        return responder(res, 200, analisarCobranca(empresa, corpo.cobranca));
      }
      if (metodo === 'POST' && rota === '/api/login') {
        const ip = req.socket.remoteAddress ?? 'local';
        const registro = tentativasLogin.get(ip) ?? { n: 0, ate: 0 };
        if (registro.ate > agora()) return responder429(res, registro.ate - agora());
        const corpo = await lerCorpo(req);
        const usuario = usuarios.get(String(corpo.usuario ?? ''));
        const sal = usuario?.sal ?? salFicticio;
        const hashEsperado = usuario?.hash ?? hashFicticio;
        const hashCalculado = hashSenha(corpo.senha ?? '', sal);
        const confere = Boolean(usuario)
          && timingSafeEqual(Buffer.from(hashCalculado), Buffer.from(hashEsperado));
        if (!confere) {
          registro.n += 1;
          if (registro.n >= 5) { registro.ate = agora() + 60_000; registro.n = 0; }
          tentativasLogin.set(ip, registro);
          auditar('anonimo', 'login:recusado', null, 'Tentativa de login recusada.');
          return responder(res, 401, { erro: 'credencial-invalida' });
        }
        tentativasLogin.delete(ip);
        for (const [t, s] of sessoes) if (s.expiraEm < agora()) sessoes.delete(t);
        const token = randomBytes(24).toString('base64url');
        sessoes.set(token, {
          usuario: usuario.usuario, papel: usuario.papel, tenantId: usuario.tenantId,
          expiraEm: agora() + SESSAO_MS,
        });
        auditar(usuario.usuario, 'login', usuario.tenantId, 'Login aceito.');
        return responder(res, 200, { token, papel: usuario.papel, tenantId: usuario.tenantId });
      }
      if (metodo === 'POST' && rota === '/api/logout') {
        const sessao = sessaoDe(req);
        if (!sessao) return responder(res, 401, { erro: 'nao-autenticado' });
        sessoes.delete((req.headers.authorization ?? '').slice(7));
        auditar(sessao.usuario, 'logout', sessao.tenantId, 'Sessão revogada.');
        return responder(res, 200, { ok: true });
      }
      const doTenant = rota.match(/^\/api\/tenant\/([a-z0-9-]+)\/(empresas|conferencias|auditoria|exportar|excluir|purgar)$/);
      if (doTenant) {
        const [, tenantId, recurso] = doTenant;
        if (metodo === 'GET' && recurso === 'empresas') {
          if (!autorizar(req, res, 'empresa:listar', tenantId)) return;
          return responder(res, 200, { empresas: estado.empresas[tenantId] ?? [] });
        }
        if (metodo === 'POST' && recurso === 'empresas') {
          const sessao = autorizar(req, res, 'empresa:cadastrar', tenantId);
          if (!sessao) return;
          const resultado = cadastrarEmpresa(estado, tenantId, await lerCorpo(req));
          if (!resultado.ok) return responder(res, 422, { erro: resultado.motivo });
          auditar(sessao.usuario, 'empresa:cadastrar', tenantId, `Empresa ${resultado.empresa.id} cadastrada.`);
          return responder(res, 201, { empresa: resultado.empresa });
        }
        if (metodo === 'GET' && recurso === 'conferencias') {
          if (!autorizar(req, res, 'conferencia:listar', tenantId)) return;
          return responder(res, 200, {
            conferencias: estado.conferencias.filter((c) => c.tenantId === tenantId),
          });
        }
        if (metodo === 'POST' && recurso === 'conferencias') {
          const sessao = autorizar(req, res, 'conferencia:criar', tenantId);
          if (!sessao) return;
          const corpo = await lerCorpo(req);
          const resultado = registrarConferencia(
            estado, tenantId, corpo.empresaId, corpo.cobranca, agora(),
          );
          if (!resultado.ok) return responder(res, 422, { erro: resultado.motivo });
          auditar(sessao.usuario, 'conferencia:criar', tenantId,
            `Conferência ${resultado.conferencia.id}: ${resultado.conferencia.veredito}.`);
          return responder(res, 201, {
            conferencia: resultado.conferencia, duplicada: resultado.duplicada,
          });
        }
        if (metodo === 'GET' && recurso === 'auditoria') {
          if (!autorizar(req, res, 'auditoria:ler', tenantId)) return;
          return responder(res, 200, {
            trilha: estado.auditoria.filter((r) => r.tenantId === tenantId),
            integridade: verificarTrilha(estado.auditoria),
          });
        }
        if (metodo === 'GET' && recurso === 'exportar') {
          const sessao = autorizar(req, res, 'lgpd:exportar', tenantId);
          if (!sessao) return;
          auditar(sessao.usuario, 'lgpd:exportar', tenantId, 'Exportação gerada.');
          return responder(res, 200, exportarTenant(estado, tenantId));
        }
        if (metodo === 'POST' && recurso === 'purgar') {
          const sessao = autorizar(req, res, 'lgpd:excluir', tenantId);
          if (!sessao) return;
          const removidas = purgarConferenciasAntigas(estado, agora(), { tenantId });
          auditar(sessao.usuario, 'lgpd:purgar', tenantId, `${removidas} conferência(s) fora da retenção removidas.`);
          return responder(res, 200, { removidas });
        }
        if (metodo === 'DELETE' && recurso === 'excluir') {
          const sessao = autorizar(req, res, 'lgpd:excluir', tenantId);
          if (!sessao) return;
          const ok = excluirTenant(estado, tenantId);
          auditar(sessao.usuario, 'lgpd:excluir', tenantId, ok ? 'Tenant excluído.' : 'Exclusão sem efeito.');
          return responder(res, ok ? 200 : 404, { excluido: ok });
        }
      }
      const concluir = rota.match(/^\/api\/tenant\/([a-z0-9-]+)\/conferencias\/concluir$/);
      if (metodo === 'POST' && concluir) {
        const tenantId = concluir[1];
        const sessao = autorizar(req, res, 'conferencia:concluir', tenantId);
        if (!sessao) return;
        const corpo = await lerCorpo(req);
        const resultado = concluirConferencia(estado, tenantId, corpo.id, agora());
        if (!resultado.ok) return responder(res, 404, { erro: resultado.motivo });
        auditar(sessao.usuario, 'conferencia:concluir', tenantId, `Conferência ${corpo.id} concluída.`);
        return responder(res, 200, { conferencia: resultado.conferencia });
      }
      if (metodo === 'PUT' && rota.match(/^\/api\/tenant\/([a-z0-9-]+)$/)) {
        const tenantId = rota.split('/')[3];
        const sessao = autorizar(req, res, 'tenant:editar', tenantId);
        if (!sessao) return;
        const atualizado = normalizarTenant({ ...(await lerCorpo(req)), id: tenantId });
        if (!atualizado) return responder(res, 422, { erro: 'tenant-recusado' });
        const indice = estado.tenants.findIndex((t) => t.id === tenantId);
        if (indice < 0) return responder(res, 404, { erro: 'nao-encontrado' });
        estado.tenants[indice] = atualizado;
        auditar(sessao.usuario, 'tenant:editar', tenantId, 'Dados do tenant atualizados.');
        return responder(res, 200, { tenant: atualizado });
      }
      return responder(res, 404, { erro: 'rota-inexistente' });
    } catch (erro) {
      return responder(res, erro.status ?? 500, { erro: erro.status ? erro.message : 'erro-interno' });
    }
  }

  return { servidor: createServer(tratar), estado, usuarios };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const config = resolverConfiguracao(process.env);
  const { servidor } = criarServidor({ senhas: config.senhas });
  servidor.listen(PORTA, '127.0.0.1', () => {
    console.log(`Alvará Oficial (ambiente: ${config.ambiente}) em http://127.0.0.1:${PORTA}/api/saude`);
    console.warn('AVISO: estado em memória. Sessões, conferências e auditoria somem ao reiniciar. '
      + 'Produção pede banco com isolamento por tenant (docs/architecture.md).');
    if (config.senhasGeradas) {
      console.log('Senhas efêmeras desta execução demo (distintas por usuário, não versionadas):');
      for (const { usuario } of USUARIOS) console.log(`  ${usuario}: ${config.senhas[usuario]}`);
    } else {
      console.log(`Usuários: ${USUARIOS.map((u) => u.usuario).join(', ')} (senhas do ambiente)`);
    }
  });
}
