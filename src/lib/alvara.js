// alvara.js: núcleo puro do Alvará Oficial (sem DOM, sem rede, sem
// relógio implícito: todo instante entra por parâmetro).
//
// Dor real (análise de mercado de 17/12/2026): o golpe do alvará usa
// razão social, CNPJ e endereço reais da empresa e cobra Pix com
// ameaça de dívida ativa, caso alertado pela Prefeitura de Barbacena
// em dezembro de 2026. Dado real no corpo da mensagem não prova nada:
// o que separa cobrança municipal de golpe é canal, remetente,
// beneficiário do Pix e pressão. Este SaaS de verificação ajuda PMEs
// e contadores a conferir cada cobrança antes de pagar.
//
// Limites por desenho: o link informado NUNCA é acessado (só o host é
// lido como texto), senha nunca é pedida, e nenhum veredito substitui
// a confirmação direta na prefeitura. Sem sinais não significa
// cobrança verdadeira: significa apenas que nada acendeu aqui.

export const FONTE = {
  nome: 'Alerta da Prefeitura de Barbacena sobre o golpe do alvará',
  fonteData: '2026-12-17',
  fato: 'Golpe usa razão social, CNPJ e endereço reais da empresa e cobra Pix com ameaça de dívida ativa (Prefeitura de Barbacena, dezembro de 2026).',
  validadeDias: 180,
};

export const PAPEIS = ['admin', 'operador', 'publico'];

// Matriz de autorização (a MESMA é aplicada no servidor, nunca só no
// cliente; o cliente apenas esconde o que o servidor recusaria).
const PERMISSOES = {
  'tenant:ler-publico': ['admin', 'operador', 'publico'],
  'cobranca:verificar': ['admin', 'operador', 'publico'],
  'empresa:listar': ['admin', 'operador'],
  'empresa:cadastrar': ['admin', 'operador'],
  'conferencia:listar': ['admin', 'operador'],
  'conferencia:criar': ['admin', 'operador'],
  'conferencia:concluir': ['admin', 'operador'],
  'tenant:editar': ['admin'],
  'auditoria:ler': ['admin'],
  'lgpd:exportar': ['admin'],
  'lgpd:excluir': ['admin'],
};

export function pode(papel, acao) {
  const lista = PERMISSOES[acao];
  return Array.isArray(lista) && lista.includes(papel);
}

const soDigitos = (v) => String(v ?? '').replace(/\D/g, '');

// CNPJ com dígito verificador (módulo 11). CNPJ que confere no DV só
// prova que o número foi montado certo: o golpe usa CNPJ real, então
// conferir nunca limpa uma cobrança (sinal informativo de peso zero).
export function validarCnpj(valor) {
  const d = soDigitos(valor);
  if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false;
  const dv = (digitos, inicio) => {
    let peso = inicio;
    let soma = 0;
    for (const ch of digitos) {
      soma += Number(ch) * peso;
      peso = peso > 2 ? peso - 1 : 9;
    }
    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  };
  return dv(d.slice(0, 12), 5) === Number(d[12])
    && dv(d.slice(0, 13), 6) === Number(d[13]);
}

export function formatarCnpj(valor) {
  const d = soDigitos(valor);
  if (d.length !== 14) return String(valor ?? '');
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
}

const RE_CPF = /\d{3}\.?\d{3}\.?\d{3}-?\d{2}/;

function textoLimpo(valor, max) {
  if (typeof valor !== 'string') return null;
  const t = [...valor].map((c) => (c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127 ? ' ' : c)).join('').replace(/\s+/g, ' ').trim();
  if (!t || t.length > max) return null;
  return t;
}

const slug = (v) => String(v ?? '').toLowerCase().normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);

const semAcento = (v) => String(v ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// Domínio como texto: minúsculo, sem esquema, sem caminho, com ponto.
export function normalizarDominio(valor) {
  const bruto = String(valor ?? '').trim().toLowerCase()
    .replace(/^https?:\/\//, '').split('/')[0].split('@').pop().replace(/:\d+$/, '');
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(bruto) || bruto.length > 120) return null;
  return bruto;
}

// Tenant = escritório de contabilidade ou PME que usa o SaaS. Campos
// sensíveis (senha, token) nunca entram: objeto novo, campo a campo.
export function normalizarTenant(bruto) {
  if (!bruto || typeof bruto !== 'object') return null;
  const nome = textoLimpo(bruto.nome, 90);
  const id = slug(bruto.id ?? bruto.nome);
  if (!nome || !id) return null;
  const tipo = ['contabilidade', 'pme'].includes(bruto.tipo) ? bruto.tipo : 'contabilidade';
  return {
    id, nome, tipo,
    municipio: textoLimpo(bruto.municipio ?? '', 60) ?? '',
    dominioPrefeitura: normalizarDominio(bruto.dominioPrefeitura) ?? '',
    aviso: textoLimpo(bruto.aviso ?? '', 220) ?? '',
    demonstracao: bruto.demonstracao === true,
  };
}

// Empresa conferida: razão social, CNPJ válido no DV e município.
// Na demonstração são empresas fictícias, marcadas como tal.
export function normalizarEmpresa(bruto) {
  if (!bruto || typeof bruto !== 'object') return null;
  const razaoSocial = textoLimpo(bruto.razaoSocial, 90);
  const cnpj = soDigitos(bruto.cnpj);
  if (!razaoSocial || !validarCnpj(cnpj)) return null;
  const id = slug(bruto.id ?? razaoSocial);
  if (!id) return null;
  return {
    id, razaoSocial, cnpj,
    municipio: textoLimpo(bruto.municipio ?? '', 60) ?? '',
    dominioPrefeitura: normalizarDominio(bruto.dominioPrefeitura) ?? '',
    demonstracao: bruto.demonstracao === true,
  };
}

export const CANAIS = ['email', 'whatsapp', 'sms', 'telefone', 'carta', 'site'];

// Cobrança recebida, normalizada campo a campo. O link entra só como
// texto para leitura do host: nunca é acessado, nunca vira href.
export function normalizarCobranca(bruto) {
  if (!bruto || typeof bruto !== 'object') return null;
  const canal = CANAIS.includes(bruto.canal) ? bruto.canal : null;
  if (!canal) return null;
  const valorCentavos = Math.round(Number(bruto.valorCentavos));
  if (!Number.isFinite(valorCentavos) || valorCentavos <= 0 || valorCentavos > 100_000_000) return null;
  const link = textoLimpo(bruto.link ?? '', 300) ?? '';
  return {
    canal,
    remetente: textoLimpo(bruto.remetente ?? '', 120) ?? '',
    beneficiarioPix: textoLimpo(bruto.beneficiarioPix ?? '', 90) ?? '',
    cnpjInformado: soDigitos(bruto.cnpjInformado).slice(0, 14),
    valorCentavos,
    urgencia: bruto.urgencia === true || /hoje|agora|imediat|ultimo dia|vence hoje/i.test(semAcento(bruto.urgencia ?? '')),
    ameaca: bruto.ameaca === true || /divida ativa|protesto|execucao|penhora|bloqueio/i.test(semAcento(bruto.ameaca ?? '')),
    pedeSenha: bruto.pedeSenha === true,
    link,
    hostLink: link ? (normalizarDominio(link) ?? '') : '',
  };
}

const DOMINIOS_GRATUITOS = ['gmail.com', 'hotmail.com', 'outlook.com', 'yahoo.com.br', 'yahoo.com', 'bol.com.br', 'uol.com.br'];
const ENCURTADORES = ['bit.ly', 'tinyurl.com', 'cutt.ly', 'rebrand.ly', 'is.gd', 't.co', 'encurtador.dev'];

// Veredito com sinais nomeados e peso: golpe-provavel, suspeita,
// sem-sinais (nunca "oficial" nem "segura") ou invalida.
export function analisarCobranca(empresa, cobrancaBruta) {
  const cobranca = normalizarCobranca(cobrancaBruta);
  if (!empresa || !cobranca) {
    return {
      veredito: 'invalida', pontuacao: 0, sinais: [],
      roteiro: ['Confira os dados digitados: canal, beneficiário do Pix e valor são obrigatórios para analisar.'],
      fonte: FONTE.nome,
    };
  }
  const sinais = [];
  const sinal = (codigo, descricao, peso) => sinais.push({ codigo, descricao, peso });

  if (cobranca.pedeSenha) {
    sinal('pede-senha', 'A cobrança pede senha ou código: prefeitura nenhuma pede senha para pagar alvará.', 5);
  }
  if (cobranca.canal === 'whatsapp' || cobranca.canal === 'sms') {
    sinal('canal-mensagem', `Cobrança chegou por ${cobranca.canal === 'whatsapp' ? 'WhatsApp' : 'SMS'}: canal fácil de falsificar, confirme na prefeitura antes de qualquer pagamento.`, 2);
  }
  const dominioRemetente = normalizarDominio(cobranca.remetente) ?? '';
  const dominioOficial = empresa.dominioPrefeitura || '';
  if (cobranca.canal === 'email' && dominioRemetente) {
    if (DOMINIOS_GRATUITOS.includes(dominioRemetente)) {
      sinal('remetente-gratuito', `Remetente usa e-mail gratuito (${dominioRemetente}): órgão municipal cobra pelo domínio oficial.`, 3);
    } else if (/prefeitura|municipal|fazenda|alvara/.test(dominioRemetente) && !dominioRemetente.endsWith('.gov.br')) {
      sinal('remetente-imitacao', `Domínio do remetente (${dominioRemetente}) imita órgão público mas não termina em .gov.br.`, 4);
    } else if (dominioOficial && dominioRemetente !== dominioOficial && !dominioRemetente.endsWith(`.${dominioOficial}`)) {
      sinal('remetente-divergente', `Remetente (${dominioRemetente}) não é o domínio da prefeitura cadastrado (${dominioOficial}).`, 3);
    }
  }
  const beneficiario = semAcento(cobranca.beneficiarioPix);
  if (RE_CPF.test(cobranca.beneficiarioPix)) {
    sinal('beneficiario-pessoa-fisica', 'Beneficiário do Pix parece pessoa física (CPF): taxa municipal se paga ao município, nunca a uma pessoa.', 4);
  } else if (beneficiario && !/prefeitura|municipio|fazenda municipal|tesouro/.test(beneficiario)) {
    sinal('beneficiario-divergente', `Beneficiário do Pix ("${cobranca.beneficiarioPix}") não se identifica como prefeitura ou município.`, 3);
  }
  if (!beneficiario) {
    sinal('beneficiario-ausente', 'Beneficiário do Pix não informado: sem saber quem recebe, não pague.', 2);
  }
  if (cobranca.cnpjInformado && !validarCnpj(cobranca.cnpjInformado)) {
    sinal('cnpj-invalido', 'CNPJ informado não confere no dígito verificador.', 3);
  } else if (cobranca.cnpjInformado && cobranca.cnpjInformado !== empresa.cnpj) {
    sinal('cnpj-divergente', 'CNPJ informado é válido mas não é o CNPJ cadastrado da empresa.', 2);
  } else if (cobranca.cnpjInformado === empresa.cnpj) {
    sinal('cnpj-confere', 'CNPJ confere com o da empresa, mas isso não prova nada: o golpe usa razão social, CNPJ e endereço reais.', 0);
  }
  if (cobranca.urgencia) {
    sinal('urgencia', 'Pressão de urgência (pagar hoje, agora): pressa é a ferramenta do golpe para impedir a conferência.', 2);
  }
  if (cobranca.ameaca) {
    sinal('ameaca-divida-ativa', 'Ameaça de dívida ativa, protesto ou execução: é o roteiro clássico do golpe do alvará.', 3);
  }
  if (cobranca.link) {
    if (!cobranca.hostLink) {
      sinal('link-estranho', 'Link informado não tem host legível: não clique, não acessamos o link por você.', 2);
    } else if (ENCURTADORES.includes(cobranca.hostLink)) {
      sinal('link-encurtado', `Link encurtado (${cobranca.hostLink}) esconde o destino: não clique.`, 3);
    } else if (cobranca.hostLink.includes('xn--')) {
      sinal('link-punycode', 'Link usa punycode (xn--), técnica para imitar domínio conhecido: não clique.', 3);
    } else if (!cobranca.hostLink.endsWith('.gov.br') && cobranca.hostLink !== dominioOficial) {
      sinal('link-nao-oficial', `Link aponta para ${cobranca.hostLink}, fora do domínio oficial: não clique para pagar.`, 3);
    } else {
      sinal('link-oficial', 'Host do link parece oficial, mas mesmo assim pague só entrando pelo site que você já conhece, nunca pelo link da mensagem.', 0);
    }
  }

  const pontuacao = sinais.reduce((s, x) => s + x.peso, 0);
  const veredito = pontuacao >= 6 ? 'golpe-provavel' : pontuacao >= 3 ? 'suspeita' : 'sem-sinais';
  const roteiro = veredito === 'golpe-provavel'
    ? ['Não pague e não clique no link.', 'Guarde prints com data, hora, remetente e beneficiário do Pix.', 'Confirme direto na prefeitura pelo canal que você já conhece e avise o contador.', 'Se já pagou, fale com o banco na hora e registre boletim de ocorrência.']
    : veredito === 'suspeita'
      ? ['Não pague ainda: os sinais acima pedem conferência.', 'Confirme direto na prefeitura pelo canal que você já conhece, nunca pelo link da mensagem.', 'Só pague com guia emitida no canal oficial e beneficiário sendo o município.']
      : ['Nenhum sinal acendeu nesta conferência, e isso não prova que a cobrança é verdadeira.', 'Antes de pagar, confirme na prefeitura pelo canal que você já conhece.', 'Este veredito não substitui a confirmação na prefeitura.'];
  return { veredito, pontuacao, sinais, roteiro, fonte: FONTE.nome, cobranca };
}

// --- SHA-256 puro (mesmo resultado no navegador e no Node) -------------
const K256 = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

function sha256Bytes(bytes) {
  const bitLen = bytes.length * 8;
  const total = Math.ceil((bytes.length + 9) / 64) * 64;
  const msg = new Uint8Array(total);
  msg.set(bytes);
  msg[bytes.length] = 0x80;
  const view = new DataView(msg.buffer);
  view.setUint32(total - 4, bitLen >>> 0);
  view.setUint32(total - 8, Math.floor(bitLen / 2 ** 32));
  let h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const w = new Uint32Array(64);
  const rotr = (x, n) => ((x >>> n) | (x << (32 - n))) >>> 0;
  for (let bloco = 0; bloco < total; bloco += 64) {
    for (let i = 0; i < 16; i += 1) w[i] = view.getUint32(bloco + i * 4);
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i += 1) {
      const s1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (hh + s1 + ch + K256[i] + w[i]) >>> 0;
      const s0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (s0 + maj) >>> 0;
      hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h = h.map((v, i) => (v + [a, b, c, d, e, f, g, hh][i]) >>> 0);
  }
  const saida = new Uint8Array(32);
  const vistaSaida = new DataView(saida.buffer);
  h.forEach((v, i) => vistaSaida.setUint32(i * 4, v));
  return saida;
}

const paraHex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');

export function sha256Hex(texto) {
  return paraHex(sha256Bytes(new TextEncoder().encode(String(texto))));
}

export function iguaisSeguro(a, b) {
  const x = String(a ?? ''); const y = String(b ?? '');
  let diff = x.length ^ y.length;
  const n = Math.max(x.length, y.length);
  for (let i = 0; i < n; i += 1) diff |= (x.charCodeAt(i % (x.length || 1)) || 0) ^ (y.charCodeAt(i % (y.length || 1)) || 0);
  return diff === 0 && x.length === y.length;
}

// --- Fila de conferências por empresa -----------------------------------
// Tetos por tenant: rota pública/autenticada não enche a memória.
export const LIMITE_EMPRESAS_POR_TENANT = 200;
export const LIMITE_CONFERENCIAS_POR_TENANT = 1000;

export function cadastrarEmpresa(estado, tenantId, bruto) {
  const tenant = estado.tenants.find((t) => t.id === tenantId);
  if (!tenant) return { ok: false, motivo: 'tenant-inexistente' };
  const empresa = normalizarEmpresa(bruto);
  if (!empresa) return { ok: false, motivo: 'empresa-recusada' };
  const lista = (estado.empresas[tenantId] ??= []);
  if (lista.some((e) => e.id === empresa.id || e.cnpj === empresa.cnpj)) {
    return { ok: false, motivo: 'empresa-duplicada' };
  }
  if (lista.length >= LIMITE_EMPRESAS_POR_TENANT) return { ok: false, motivo: 'limite-empresas' };
  lista.push(empresa);
  return { ok: true, empresa };
}

export function registrarConferencia(estado, tenantId, empresaId, cobrancaBruta, agoraMs) {
  const tenant = estado.tenants.find((t) => t.id === tenantId);
  if (!tenant) return { ok: false, motivo: 'tenant-inexistente' };
  const empresa = (estado.empresas[tenantId] ?? []).find((e) => e.id === empresaId);
  if (!empresa) return { ok: false, motivo: 'empresa-inexistente' };
  const analise = analisarCobranca(empresa, cobrancaBruta);
  if (analise.veredito === 'invalida') return { ok: false, motivo: 'cobranca-invalida', analise };
  const doTenant = estado.conferencias.filter((c) => c.tenantId === tenantId);
  if (doTenant.length >= LIMITE_CONFERENCIAS_POR_TENANT) return { ok: false, motivo: 'limite-conferencias' };
  const chave = sha256Hex(`${tenantId}:${empresaId}:${JSON.stringify(analise.cobranca)}`).slice(0, 12);
  const existente = doTenant.find((c) => c.chave === chave && c.estado === 'pendente');
  if (existente) {
    existente.ocorrencias += 1;
    existente.ultimaEm = agoraMs;
    return { ok: true, conferencia: existente, duplicada: true };
  }
  const conferencia = {
    id: `conf-${chave}`, chave, tenantId, empresaId,
    cobranca: analise.cobranca, veredito: analise.veredito,
    pontuacao: analise.pontuacao, sinais: analise.sinais,
    estado: 'pendente', ocorrencias: 1, criadaEm: agoraMs, ultimaEm: agoraMs,
  };
  estado.conferencias.push(conferencia);
  return { ok: true, conferencia, duplicada: false };
}

export function concluirConferencia(estado, tenantId, conferenciaId, agoraMs) {
  const conferencia = estado.conferencias.find(
    (c) => c.tenantId === tenantId && c.id === conferenciaId,
  );
  if (!conferencia) return { ok: false, motivo: 'conferencia-inexistente' };
  conferencia.estado = 'concluida';
  conferencia.concluidaEm = agoraMs;
  return { ok: true, conferencia };
}

// --- Trilha de auditoria encadeada por hash ------------------------------
export function registrarAuditoria(trilha, evento, agoraMs) {
  const anterior = trilha.length ? trilha[trilha.length - 1].hash : 'GENESIS';
  const registro = {
    seq: trilha.length + 1,
    em: agoraMs,
    ator: textoLimpo(evento?.ator ?? '', 60) ?? 'sistema',
    acao: textoLimpo(evento?.acao ?? '', 60) ?? 'evento',
    tenantId: slug(evento?.tenantId ?? '') || null,
    detalhe: textoLimpo(evento?.detalhe ?? '', 200) ?? '',
    anterior,
  };
  registro.hash = sha256Hex(JSON.stringify({ ...registro }));
  trilha.push(registro);
  return registro;
}

export function verificarTrilha(trilha) {
  if (!Array.isArray(trilha)) return { ok: false, motivo: 'formato' };
  let anterior = 'GENESIS';
  for (let i = 0; i < trilha.length; i += 1) {
    const r = trilha[i];
    if (!r || r.seq !== i + 1 || r.anterior !== anterior) return { ok: false, motivo: 'elo-quebrado', seq: i + 1 };
    const { hash, ...resto } = r;
    if (!iguaisSeguro(hash, sha256Hex(JSON.stringify(resto)))) return { ok: false, motivo: 'hash-divergente', seq: r.seq };
    anterior = hash;
  }
  return { ok: true, registros: trilha.length };
}

// --- LGPD: exportação, exclusão e retenção -------------------------------
export function exportarTenant(estado, tenantId) {
  const tenant = estado.tenants.find((t) => t.id === tenantId);
  if (!tenant) return null;
  return {
    exportadoDe: 'alvara-oficial',
    tenant,
    empresas: estado.empresas[tenantId] ?? [],
    conferencias: estado.conferencias.filter((c) => c.tenantId === tenantId),
    auditoria: estado.auditoria.filter((r) => r.tenantId === tenantId),
  };
}

export function excluirTenant(estado, tenantId) {
  const antes = estado.tenants.length;
  estado.tenants = estado.tenants.filter((t) => t.id !== tenantId);
  if (estado.tenants.length === antes) return false;
  delete estado.empresas[tenantId];
  estado.conferencias = estado.conferencias.filter((c) => c.tenantId !== tenantId);
  return true;
}

// Retenção com isolamento: purga de um tenant nunca toca outro.
export function purgarConferenciasAntigas(estado, agoraMs, opcoes = {}) {
  const { tenantId = null, retencaoDias = 365 } = typeof opcoes === 'number'
    ? { retencaoDias: opcoes } : opcoes;
  const limite = agoraMs - retencaoDias * 86_400_000;
  const antes = estado.conferencias.length;
  estado.conferencias = estado.conferencias.filter(
    (c) => c.ultimaEm >= limite || (tenantId && c.tenantId !== tenantId),
  );
  return antes - estado.conferencias.length;
}

export function validarImportacao(bruto) {
  let dados = bruto;
  if (typeof bruto === 'string') {
    if (bruto.length > 200_000) return null;
    try { dados = JSON.parse(bruto); } catch { return null; }
  }
  if (!dados || typeof dados !== 'object' || !Array.isArray(dados.tenants)) return null;
  const tenants = dados.tenants.slice(0, 50).map(normalizarTenant).filter(Boolean);
  if (tenants.length === 0) return null;
  const ids = new Set(tenants.map((t) => t.id));
  if (ids.size !== tenants.length) return null;
  const empresas = {};
  if (dados.empresas && typeof dados.empresas === 'object') {
    for (const id of ids) {
      const lista = Array.isArray(dados.empresas[id]) ? dados.empresas[id] : [];
      empresas[id] = lista.slice(0, LIMITE_EMPRESAS_POR_TENANT).map(normalizarEmpresa).filter(Boolean);
    }
  }
  const conferencias = (Array.isArray(dados.conferencias) ? dados.conferencias : [])
    .filter((c) => c && ids.has(c.tenantId)
      && (empresas[c.tenantId] ?? []).some((e) => e.id === c.empresaId)
      && normalizarCobranca(c.cobranca))
    .slice(0, LIMITE_CONFERENCIAS_POR_TENANT)
    .map((c) => {
      const empresa = empresas[c.tenantId].find((e) => e.id === c.empresaId);
      const analise = analisarCobranca(empresa, c.cobranca);
      return {
        id: textoLimpo(c.id ?? '', 40) ?? `conf-${sha256Hex(JSON.stringify(c.cobranca)).slice(0, 12)}`,
        chave: sha256Hex(`${c.tenantId}:${c.empresaId}:${JSON.stringify(analise.cobranca)}`).slice(0, 12),
        tenantId: c.tenantId, empresaId: c.empresaId, cobranca: analise.cobranca,
        veredito: analise.veredito, pontuacao: analise.pontuacao, sinais: analise.sinais,
        estado: c.estado === 'concluida' ? 'concluida' : 'pendente',
        ocorrencias: Math.max(1, Math.min(9999, Math.floor(Number(c.ocorrencias) || 1))),
        criadaEm: Number(c.criadaEm) || 0, ultimaEm: Number(c.ultimaEm) || 0,
      };
    });
  const auditoria = Array.isArray(dados.auditoria) ? dados.auditoria : [];
  if (auditoria.length && !verificarTrilha(auditoria).ok) return null;
  return { tenants, empresas, conferencias, auditoria };
}

export function resumo(estado) {
  return {
    tenants: estado.tenants.length,
    empresas: Object.values(estado.empresas).reduce((s, l) => s + l.length, 0),
    conferencias: estado.conferencias.length,
    pendentes: estado.conferencias.filter((c) => c.estado === 'pendente').length,
    golpesProvaveis: estado.conferencias.filter((c) => c.veredito === 'golpe-provavel').length,
  };
}

// Demonstração: empresas FICTÍCIAS e marcadas. CNPJ de demonstração
// confere no dígito verificador para o fluxo ser realista, sem ser
// cadastro de empresa verdadeira nesta página.
export function estadoDemo(agoraMs) {
  const estado = {
    tenants: [
      normalizarTenant({
        id: 'contabilidade-alfa', nome: 'Contabilidade Alfa (demonstração)', tipo: 'contabilidade',
        municipio: 'Barbacena/MG', dominioPrefeitura: 'barbacena.mg.gov.br', demonstracao: true,
        aviso: 'Confira toda cobrança de alvará antes de pagar: dado real da empresa na mensagem não prova nada.',
      }),
      normalizarTenant({
        id: 'contabilidade-beta', nome: 'Contabilidade Beta (demonstração)', tipo: 'contabilidade',
        municipio: 'Belo Horizonte/MG', dominioPrefeitura: 'pbh.gov.br', demonstracao: true,
        aviso: 'Taxa municipal se paga ao município, com guia do canal oficial.',
      }),
    ],
    empresas: {
      'contabilidade-alfa': [
        normalizarEmpresa({
          id: 'padaria-exemplo', razaoSocial: 'Padaria Exemplo LTDA (fictícia)',
          cnpj: '12.345.678/0001-95', municipio: 'Barbacena/MG',
          dominioPrefeitura: 'barbacena.mg.gov.br', demonstracao: true,
        }),
        normalizarEmpresa({
          id: 'oficina-exemplo', razaoSocial: 'Oficina Exemplo ME (fictícia)',
          cnpj: '13.579.246/0001-01', municipio: 'Barbacena/MG',
          dominioPrefeitura: 'barbacena.mg.gov.br', demonstracao: true,
        }),
      ],
      'contabilidade-beta': [
        normalizarEmpresa({
          id: 'papelaria-exemplo', razaoSocial: 'Papelaria Exemplo LTDA (fictícia)',
          cnpj: '24.681.357/0001-40', municipio: 'Belo Horizonte/MG',
          dominioPrefeitura: 'pbh.gov.br', demonstracao: true,
        }),
      ],
    },
    conferencias: [], auditoria: [],
  };
  registrarConferencia(estado, 'contabilidade-alfa', 'padaria-exemplo', {
    canal: 'whatsapp', remetente: '(32) 90000-0000',
    beneficiarioPix: 'J. Silva (pessoa física fictícia)',
    cnpjInformado: '12.345.678/0001-95', valorCentavos: 189_900,
    urgencia: true, ameaca: 'ameaça de dívida ativa',
    link: 'https://bit.ly/alvara-exemplo',
  }, agoraMs);
  registrarAuditoria(estado.auditoria, { ator: 'sistema', acao: 'demo-semeada', tenantId: null, detalhe: 'Dados fictícios de demonstração carregados.' }, agoraMs);
  return estado;
}
