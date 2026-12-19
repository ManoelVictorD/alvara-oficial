// Fuzzing (A46): entrada hostil nunca quebra, nunca fura a minimização
// e nunca faz cobrança com sinal forte virar "sem-sinais".
import {
  analisarCobranca, estadoDemo, exportarTenant, normalizarCobranca,
  normalizarEmpresa, normalizarTenant, registrarAuditoria,
  registrarConferencia, validarCnpj, validarImportacao, verificarTrilha,
} from '../src/lib/alvara.js';
let seed = 20261219;
const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const ALF = 'abc019 .-/()@<>"\'\u0000áéç=+-';
const lixo = (m = 80) => Array.from({ length: Math.floor(rand() * m) }, () => ALF[Math.floor(rand() * ALF.length)]).join('');
const valor = () => {
  const r = rand();
  return r < 0.5 ? lixo() : r < 0.65 ? Math.floor(rand() * 1e9) - 5e8 : r < 0.75 ? null : r < 0.85 ? { nome: lixo(8) } : [lixo(8)];
};
let falhas = 0;
for (let i = 0; i < 2000; i += 1) {
  try {
    const estado = estadoDemo(1_765_000_000_000);
    const tenant = normalizarTenant({ id: lixo(20), nome: lixo(30), tipo: lixo(10), senha: lixo(12), token: lixo(20) });
    if (tenant && JSON.stringify(tenant).match(/senha|token/)) throw new Error('campo proibido no tenant');
    const empresa = normalizarEmpresa({ razaoSocial: lixo(30), cnpj: lixo(20), senha: lixo(8) });
    if (empresa && !validarCnpj(empresa.cnpj)) throw new Error('empresa com CNPJ inválido aceita');
    const alvo = estado.empresas['contabilidade-alfa'][0];
    const cobranca = {
      canal: ['email', 'whatsapp', 'sms', 'carta'][i % 4],
      remetente: lixo(40), beneficiarioPix: lixo(40), cnpjInformado: lixo(20),
      valorCentavos: Math.floor(rand() * 200000) + 1,
      urgencia: rand() < 0.5, ameaca: rand() < 0.5, pedeSenha: rand() < 0.3, link: lixo(60),
    };
    const analise = analisarCobranca(alvo, cobranca);
    if (cobranca.pedeSenha && analise.veredito === 'sem-sinais') throw new Error('pede senha virou sem-sinais');
    if (analise.pontuacao >= 6 && analise.veredito !== 'golpe-provavel') throw new Error('pontuação alta sem golpe-provavel');
    normalizarCobranca(valor());
    registrarConferencia(estado, 'contabilidade-alfa', alvo.id, cobranca, 1_765_000_000_000 + i);
    registrarConferencia(estado, lixo(12), alvo.id, cobranca, 1_765_000_000_000);
    registrarAuditoria(estado.auditoria, { ator: lixo(20), acao: lixo(20), tenantId: 'contabilidade-alfa', detalhe: lixo(80) }, 1_765_000_000_000 + i);
    if (!verificarTrilha(estado.auditoria).ok) throw new Error('trilha quebrou no fuzz');
    const exp = JSON.stringify(exportarTenant(estado, 'contabilidade-alfa'));
    if (exp.includes('"senha"') || exp.includes('"token"')) throw new Error('exportou campo proibido');
    if (exp.includes('contabilidade-beta')) throw new Error('exportação vazou outro tenant');
    validarImportacao(valor());
    validarImportacao(lixo(300));
  } catch (e) { falhas += 1; console.error('FUZZ FALHOU:', e.message); }
}
if (falhas) { console.error(`FUZZ: ${falhas} falha(s)`); process.exit(1); }
console.log('FUZZ OK: 2000 iterações sem crash, sem furo de minimização e sem veredito indevido.');
