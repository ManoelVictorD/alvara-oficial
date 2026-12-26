// main.js: interface do Alvará Oficial (demonstração local).
// A mesma lógica pura de src/lib/alvara.js roda aqui e no servidor
// SaaS (src/server.mjs), onde a autorização por papel/tenant é
// imposta. Nesta página (GitHub Pages) as empresas são fictícias,
// ficam só no navegador e nenhum envio real acontece. O link
// informado nunca é acessado nem vira link clicável. Sem innerHTML
// com dado: estrutura nasce de createElement + textContent.
import {
  FONTE, analisarCobranca, cadastrarEmpresa, concluirConferencia,
  estadoDemo, exportarTenant, formatarCnpj, pode, registrarAuditoria,
  registrarConferencia, resumo, verificarTrilha,
} from './lib/alvara.js';
import { criarPersistenciaEstado } from './lib/cofre.js';

const CHAVE = 'alvara-oficial-v1';
const BANCO_CHAVES = 'cofre-alvara-oficial';
const app = document.getElementById('app');
const toast = document.getElementById('toast');
let papelAtual = 'admin';
let estado = estadoDemo(Date.now());
let tenantAtualId = estado.tenants[0]?.id;
// Estado persistido só cifrado (cofre ESP-13), com migração do legado.
const persistencia = criarPersistenciaEstado({
  chaveLocal: CHAVE,
  dbNome: BANCO_CHAVES,
  serializar: () => JSON.stringify(estado),
  aplicar: (texto) => {
    const dados = JSON.parse(texto);
    if (!dados || !Array.isArray(dados.tenants) || !dados.tenants.length || !dados.empresas) return false;
    estado = dados;
    tenantAtualId = estado.tenants[0]?.id;
    return true;
  },
});
function salvar() { persistencia.salvar(); }
function avisar(texto) {
  toast.textContent = texto;
  toast.classList.add('visivel');
  setTimeout(() => toast.classList.remove('visivel'), 3600);
}
function el(tag, classe, texto) {
  const no = document.createElement(tag);
  if (classe) no.className = classe;
  if (texto != null) no.textContent = texto;
  return no;
}
// Apagar em dois toques: o primeiro pede confirmação no próprio botão.
function botaoApagarAparelho(aoApagar) {
  const botao = el('button', 'secundario', 'Apagar dados deste aparelho');
  let confirmando = false;
  botao.addEventListener('click', () => {
    if (!confirmando) { confirmando = true; botao.textContent = 'Confirmar apagar dados deste aparelho'; return; }
    void persistencia.apagar().then(aoApagar);
  });
  return botao;
}
function tenantAtual() {
  return estado.tenants.find((t) => t.id === tenantAtualId) ?? estado.tenants[0];
}
function empresasDoTenant() {
  return estado.empresas[tenantAtual().id] ?? [];
}
function dataHora(ms) {
  return new Date(ms).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}
function campo(rotuloTexto, id, tipo = 'input', placeholder = '') {
  const caixa = el('div');
  const rotulo = el('label', null, rotuloTexto);
  rotulo.htmlFor = id;
  const entrada = el(tipo);
  entrada.id = id;
  entrada.autocomplete = 'off';
  if (placeholder) entrada.placeholder = placeholder;
  caixa.append(rotulo, entrada);
  return { caixa, entrada };
}
function seletor(id, rotuloTexto, opcoes, valorAtual, aoMudar) {
  const caixa = el('div');
  const rotulo = el('label', null, rotuloTexto);
  rotulo.htmlFor = id;
  const select = el('select');
  select.id = id;
  for (const [valor, texto] of opcoes) {
    const opcao = el('option', null, texto);
    opcao.value = valor;
    if (valor === valorAtual) opcao.selected = true;
    select.append(opcao);
  }
  select.addEventListener('change', () => aoMudar(select.value));
  caixa.append(rotulo, select);
  return { caixa, select };
}

function seletorTenant() {
  return seletor('tenant', 'Escritório (tenant)', estado.tenants.map((t) => [t.id, t.nome]),
    tenantAtualId, (v) => { tenantAtualId = v; renderizar(); }).caixa;
}

const TEXTO_SELO = {
  'golpe-provavel': 'GOLPE PROVÁVEL',
  suspeita: 'SUSPEITA',
  'sem-sinais': 'SEM SINAIS',
  invalida: 'DADOS INVÁLIDOS',
};

function mostrarVeredito(saida, analise) {
  const caixa = el('div', 'veredito');
  caixa.append(el('div', `selo ${analise.veredito}`, TEXTO_SELO[analise.veredito]));
  const corpo = el('div');
  corpo.append(el('p', null, `Pontuação de sinais: ${analise.pontuacao}. Fonte do padrão: ${analise.fonte}.`));
  if (analise.sinais.length) {
    const lista = el('ul', 'sinais');
    for (const s of analise.sinais) {
      lista.append(el('li', null, `${s.descricao} (peso ${s.peso})`));
    }
    corpo.append(lista);
  }
  const roteiro = el('ol', 'roteiro');
  for (const passo of analise.roteiro) roteiro.append(el('li', null, passo));
  corpo.append(roteiro);
  caixa.append(corpo);
  saida.replaceChildren(caixa);
}

function cartaoVerificar() {
  const tenant = tenantAtual();
  const empresas = empresasDoTenant();
  const cartao = el('section', 'cartao destaque');
  cartao.append(el('p', 'rotulo', 'Verificar cobrança de alvará'));
  cartao.append(el('h2', null, 'Confira antes de pagar'));
  cartao.append(el('p', null,
    'Preencha o que chegou na cobrança. O link informado nunca é acessado '
    + 'e nenhuma senha é pedida. O veredito mostra os sinais e não substitui '
    + 'a confirmação direta na prefeitura.'));
  const selEmpresa = seletor('empresa', 'Empresa cobrada',
    empresas.map((e) => [e.id, `${e.razaoSocial} · ${formatarCnpj(e.cnpj)}`]),
    empresas[0]?.id, () => {});
  const selCanal = seletor('canal', 'Canal da cobrança',
    [['whatsapp', 'WhatsApp'], ['email', 'E-mail'], ['sms', 'SMS'],
      ['telefone', 'Telefone'], ['carta', 'Carta'], ['site', 'Site']],
    'whatsapp', () => {});
  const remetente = campo('Remetente (e-mail, número ou nome)', 'remetente', 'input', 'Ex.: fazenda@prefeitura-exemplo.com');
  const beneficiario = campo('Beneficiário do Pix', 'beneficiario', 'input', 'Ex.: nome que aparece no Pix');
  const cnpj = campo('CNPJ informado na cobrança', 'cnpj-informado', 'input', 'Ex.: 12.345.678/0001-95');
  const valor = campo('Valor cobrado (R$)', 'valor', 'input', 'Ex.: 1899,00');
  valor.entrada.inputMode = 'decimal';
  const link = campo('Link informado (não será acessado)', 'link', 'input', 'Cole como texto, sem clicar');
  const urgencia = campo('Houve urgência ou ameaça? Descreva', 'pressao', 'input', 'Ex.: pagar hoje ou dívida ativa');
  const botao = el('button', null, 'Verificar cobrança');
  const botaoFila = el('button', 'secundario', 'Enviar para a fila de conferências');
  const saida = el('div');
  const montarCobranca = () => {
    const textoValor = valor.entrada.value.replace(/\./g, '').replace(',', '.');
    return {
      canal: selCanal.select.value,
      remetente: remetente.entrada.value,
      beneficiarioPix: beneficiario.entrada.value,
      cnpjInformado: cnpj.entrada.value,
      valorCentavos: Math.round(Number(textoValor) * 100),
      urgencia: urgencia.entrada.value,
      ameaca: urgencia.entrada.value,
      link: link.entrada.value,
    };
  };
  botao.addEventListener('click', () => {
    const empresa = empresas.find((e) => e.id === selEmpresa.select.value);
    mostrarVeredito(saida, analisarCobranca(empresa, montarCobranca()));
  });
  botaoFila.addEventListener('click', () => {
    const r = registrarConferencia(estado, tenant.id, selEmpresa.select.value, montarCobranca(), Date.now());
    if (!r.ok) {
      saida.replaceChildren(el('p', 'erro', 'Dados recusados: confira canal, beneficiário e valor.'));
      return;
    }
    registrarAuditoria(estado.auditoria,
      { ator: papelAtual, acao: 'conferencia:criar', tenantId: tenant.id, detalhe: `Conferência ${r.conferencia.id}: ${r.conferencia.veredito}.` },
      Date.now());
    salvar();
    saida.replaceChildren(el('p', 'sucesso', r.duplicada
      ? `Cobrança igual já estava na fila: ocorrência somada (agora ${r.conferencia.ocorrencias}).`
      : `Conferência registrada na fila: ${TEXTO_SELO[r.conferencia.veredito]} (pontuação ${r.conferencia.pontuacao}).`));
    avisar('Conferência registrada com selo.');
  });
  cartao.append(selEmpresa.caixa, selCanal.caixa, remetente.caixa, beneficiario.caixa,
    cnpj.caixa, valor.caixa, link.caixa, urgencia.caixa, botao, botaoFila, saida);
  return cartao;
}

function cartaoEmpresas() {
  const tenant = tenantAtual();
  const cartao = el('section', 'cartao');
  cartao.append(el('p', 'rotulo', 'Empresas do tenant'));
  cartao.append(el('h2', null, tenant.nome));
  if (tenant.aviso) cartao.append(el('p', 'aviso', tenant.aviso));
  for (const empresa of empresasDoTenant()) {
    const linha = el('div', 'linha-empresa');
    linha.append(el('span', null, empresa.razaoSocial));
    linha.append(el('strong', null, formatarCnpj(empresa.cnpj)));
    cartao.append(linha);
    cartao.append(el('p', 'vazio', `${empresa.municipio} · domínio da prefeitura: ${empresa.dominioPrefeitura || 'não cadastrado'}`));
  }
  cartao.append(el('p', 'vazio', 'Empresas fictícias de demonstração. Nenhum dado real.'));
  return cartao;
}

function paginaVerificar() {
  const frag = document.createDocumentFragment();
  frag.append(el('h1', null, 'CNPJ real na mensagem não prova cobrança real.'));
  frag.append(el('p', 'lede',
    'O golpe do alvará usa razão social, CNPJ e endereço verdadeiros e cobra '
    + 'Pix com ameaça de dívida ativa. Aqui a PME e o contador conferem canal, '
    + 'remetente, beneficiário do Pix, CNPJ, valor, urgência, ameaça e link '
    + 'antes de pagar, com veredito e sinais nomeados.'));
  frag.append(seletorTenant());
  const grade = el('div', 'grade');
  grade.append(cartaoVerificar(), cartaoEmpresas());
  frag.append(grade);
  return frag;
}

function tabela(cabecalhos, linhas, textoVazio) {
  if (!linhas.length) return el('p', 'vazio', textoVazio);
  const rolagem = el('div', 'rolagem');
  const tab = el('table');
  const thead = el('thead');
  const tr = el('tr');
  for (const c of cabecalhos) tr.append(el('th', null, c));
  thead.append(tr);
  const tbody = el('tbody');
  for (const linha of linhas) {
    const trLinha = el('tr');
    for (const celula of linha) trLinha.append(el('td', null, String(celula)));
    tbody.append(trLinha);
  }
  tab.append(thead, tbody);
  rolagem.append(tab);
  return rolagem;
}

function paginaPainel() {
  const tenant = tenantAtual();
  const frag = document.createDocumentFragment();
  frag.append(el('h1', null, 'Painel do escritório'));
  frag.append(el('p', 'lede',
    'Visão do tenant: empresas cadastradas, fila de conferências por empresa '
    + 'e trilha de auditoria encadeada. No servidor SaaS, papel e isolamento '
    + 'entre tenants são impostos no servidor. Aqui o seletor de papel só '
    + 'demonstra a matriz.'));
  frag.append(seletorTenant());
  frag.append(seletor('papel', 'Papel (demonstração da matriz de autorização)',
    [['admin', 'admin'], ['operador', 'operador'], ['publico', 'publico']],
    papelAtual, (v) => { papelAtual = v; renderizar(); }).caixa);

  const r = resumo(estado);
  const metricas = el('div', 'metricas');
  for (const [valor, nome] of [[r.tenants, 'tenants'], [r.empresas, 'empresas'],
    [r.pendentes, 'conferências pendentes'], [r.golpesProvaveis, 'golpes prováveis']]) {
    const caixa = el('div', 'metrica');
    caixa.append(el('strong', null, String(valor)), el('span', null, nome));
    metricas.append(caixa);
  }
  frag.append(metricas);

  if (pode(papelAtual, 'conferencia:listar')) {
    frag.append(el('h2', null, 'Fila de conferências deste tenant'));
    const nomeEmpresa = (id) => empresasDoTenant().find((e) => e.id === id)?.razaoSocial ?? id;
    frag.append(tabela(['Empresa', 'Veredito', 'Pontos', 'Estado', 'Ocorrências', 'Última'],
      estado.conferencias.filter((c) => c.tenantId === tenant.id)
        .map((c) => [nomeEmpresa(c.empresaId), TEXTO_SELO[c.veredito], c.pontuacao,
          c.estado, c.ocorrencias, dataHora(c.ultimaEm)]),
      'Nenhuma conferência ainda para este tenant.'));
    const pendente = estado.conferencias.find(
      (c) => c.tenantId === tenant.id && c.estado === 'pendente',
    );
    if (pendente && pode(papelAtual, 'conferencia:concluir')) {
      const botao = el('button', 'secundario', 'Concluir conferência mais antiga');
      botao.addEventListener('click', () => {
        concluirConferencia(estado, tenant.id, pendente.id, Date.now());
        registrarAuditoria(estado.auditoria,
          { ator: papelAtual, acao: 'conferencia:concluir', tenantId: tenant.id, detalhe: `Conferência ${pendente.id} concluída.` },
          Date.now());
        salvar();
        avisar('Conferência concluída.');
        renderizar();
      });
      frag.append(botao);
    }
  } else {
    frag.append(el('p', 'aviso', 'O papel público não lista a fila de conferências. No servidor, esta rota responde 403.'));
  }

  if (pode(papelAtual, 'empresa:cadastrar')) {
    frag.append(el('h2', null, 'Cadastrar empresa (demonstração)'));
    const razao = campo('Razão social', 'nova-razao', 'input', 'Ex.: Loja Exemplo LTDA (fictícia)');
    const cnpjNovo = campo('CNPJ (com dígito verificador válido)', 'novo-cnpj', 'input', 'Ex.: 98.765.432/0001-98');
    const municipio = campo('Município', 'novo-municipio', 'input', 'Ex.: Barbacena/MG');
    const botao = el('button', 'secundario', 'Cadastrar empresa');
    const saida = el('div');
    botao.addEventListener('click', () => {
      const resultado = cadastrarEmpresa(estado, tenant.id, {
        razaoSocial: razao.entrada.value, cnpj: cnpjNovo.entrada.value,
        municipio: municipio.entrada.value, demonstracao: true,
      });
      if (!resultado.ok) {
        saida.replaceChildren(el('p', 'erro', 'Dados recusados: confira razão social e CNPJ válido, sem duplicar empresa.'));
        return;
      }
      registrarAuditoria(estado.auditoria,
        { ator: papelAtual, acao: 'empresa:cadastrar', tenantId: tenant.id, detalhe: `Empresa ${resultado.empresa.id} cadastrada.` },
        Date.now());
      salvar();
      avisar(`Empresa ${resultado.empresa.razaoSocial} cadastrada.`);
      renderizar();
    });
    frag.append(razao.caixa, cnpjNovo.caixa, municipio.caixa, botao, saida);
    frag.append(tabela(['Empresa', 'CNPJ', 'Município'],
      empresasDoTenant().map((e) => [e.razaoSocial, formatarCnpj(e.cnpj), e.municipio]),
      'Nenhuma empresa cadastrada.'));
  }

  if (pode(papelAtual, 'auditoria:ler')) {
    const integridade = verificarTrilha(estado.auditoria);
    frag.append(el('h2', null, 'Trilha de auditoria'));
    frag.append(el('p', integridade.ok ? 'sucesso' : 'erro',
      integridade.ok ? `Trilha íntegra: ${integridade.registros} registro(s) encadeados por hash.`
        : 'Trilha com elo quebrado. Investigar antes de confiar.'));
    frag.append(tabela(['#', 'Quando', 'Ator', 'Ação', 'Detalhe'],
      estado.auditoria.filter((x) => x.tenantId === tenant.id).slice(-12)
        .map((x) => [x.seq, dataHora(x.em), x.ator, x.acao, x.detalhe]),
      'Trilha vazia para este tenant.'));
  }

  if (pode(papelAtual, 'lgpd:exportar')) {
    const botao = el('button', 'secundario', 'Exportar dados do tenant');
    botao.addEventListener('click', () => {
      const dados = exportarTenant(estado, tenant.id);
      const blob = new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' });
      const link = el('a');
      link.href = URL.createObjectURL(blob);
      link.download = `alvara-oficial-${tenant.id}.json`;
      link.click();
      URL.revokeObjectURL(link.href);
      avisar('Exportação gerada.');
    });
    frag.append(botao);
  }

  if (pode(papelAtual, 'lgpd:excluir')) {
    frag.append(botaoApagarAparelho(() => {
      estado = estadoDemo(Date.now());
      tenantAtualId = estado.tenants[0]?.id;
      avisar('Dados deste aparelho apagados.');
      renderizar();
    }));
  }
  return frag;
}

function paginaMetodo() {
  const frag = document.createDocumentFragment();
  frag.append(el('h1', null, 'Método e fontes'));
  frag.append(el('p', 'lede', `${FONTE.nome}, registro de ${FONTE.fonteData}. ${FONTE.fato}`));
  const cartao = el('section', 'cartao');
  cartao.append(el('h2', null, 'Como a conferência funciona'));
  const lista = el('ol', 'roteiro');
  for (const passo of [
    'Dado real da empresa não prova nada: razão social, CNPJ e endereço são públicos e o golpe os copia.',
    'Cada cobrança é lida por canal, remetente, beneficiário do Pix, CNPJ conferido no dígito verificador, valor, urgência, ameaça e host do link.',
    'O link informado nunca é acessado: só o host é lido como texto. Senha nunca é pedida.',
    'Sinais têm peso e nome. A soma vira golpe provável, suspeita ou sem sinais. Sem sinais nunca significa cobrança verdadeira.',
    'A conferência entra na fila da empresa, com deduplicação por cobrança igual e conclusão registrada.',
    'Toda ação relevante entra numa trilha de auditoria encadeada por hash. Adulterar um registro quebra o elo seguinte.',
    'Papéis admin, operador e público têm matriz única de autorização, imposta no servidor SaaS. Cada usuário pertence a um tenant e não enxerga outro.',
    'Nenhum veredito substitui a confirmação direta na prefeitura pelo canal que a empresa já conhece.',
  ]) lista.append(el('li', null, passo));
  cartao.append(lista);
  frag.append(cartao);
  frag.append(el('p', 'aviso',
    'Limite honesto: esta página é demonstração com empresas fictícias e '
    + 'código local. O produto executável é o servidor (npm run server), com '
    + 'senhas por ambiente, sessão com expiração, limite de tentativas de '
    + 'login e autorização no servidor.'));
  return frag;
}

const TITULOS = {
  '': 'Alvará Oficial: confira a cobrança antes de pagar o Pix',
  painel: 'Painel do Alvará Oficial: trilha de verificações',
  metodo: 'Método do Alvará Oficial: como o veredito é calculado',
};

function renderizar() {
  const rota = location.hash.replace('#/', '') || '';
  document.title = TITULOS[rota] ?? TITULOS[''];
  app.setAttribute('aria-busy', 'false');
  app.replaceChildren(
    rota === 'painel' ? paginaPainel() : rota === 'metodo' ? paginaMetodo() : paginaVerificar(),
  );
}
window.addEventListener('hashchange', renderizar);
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => { /* offline é bônus */ });
}
renderizar();
void persistencia.carregar().then(() => renderizar());
