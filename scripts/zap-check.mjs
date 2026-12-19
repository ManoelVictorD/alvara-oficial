// zap-check.mjs: portão do DAST (baseline A43).
// Lê o report_json.json gerado pelo zaproxy/action-baseline e FALHA se
// houver qualquer alerta HIGH (ou se o relatório não existir / estiver
// malformado: nunca declarar "sem HIGH" sem ler o relatório).
// Uso: node scripts/zap-check.mjs [caminho-do-report_json.json]
// Sem TOCTOU (CodeQL js/file-system-race): abre uma vez com openSync,
// confere fstatSync(fd).isFile() e le do descritor com readFileSync(fd);
// ausência é detectada pelo erro da abertura, nunca por checagem prévia.

import { closeSync, fstatSync, openSync, readFileSync } from 'node:fs';

const caminho = process.argv[2] ?? 'report_json.json';
let relatorio;
let fd;
try {
  fd = openSync(caminho, 'r');
  if (!fstatSync(fd).isFile()) throw new Error('nao-e-arquivo');
  relatorio = JSON.parse(readFileSync(fd, 'utf8'));
} catch (erro) {
  if (erro && erro.code === 'ENOENT') {
    console.error(`FALHOU: relatório ZAP não encontrado em ${caminho}: o DAST não rodou.`);
  } else {
    console.error('FALHOU: relatório ZAP malformado (JSON inválido).');
  }
  process.exit(1);
} finally {
  if (fd !== undefined) closeSync(fd);
}
const sites = relatorio.site ?? [];
const altos = [];
for (const site of sites) {
  for (const alerta of site.alerts ?? []) {
    if (String(alerta.riskdesc ?? '').startsWith('High')) {
      altos.push(`${site['@name'] ?? site.name ?? '?'}: ${alerta.alert} (${alerta.instances?.length ?? 0} ocorrências)`);
    }
  }
}
if (altos.length > 0) {
  console.error(`FALHOU: ${altos.length} alerta(s) HIGH no ZAP:`);
  for (const a of altos) console.error(`- ${a}`);
  process.exit(1);
}
console.log('ZAP OK: 0 alertas HIGH no site ao vivo.');
