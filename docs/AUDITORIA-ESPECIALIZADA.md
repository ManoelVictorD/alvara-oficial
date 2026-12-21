# Auditoria especializada: Alvará Oficial (AUD-01 a AUD-09)

Auditoria de nascimento do lote de 19/12/2026, aprovado em 18/12/2026, re-verificada na correção da auditoria recorrente do mesmo dia. Cada auditor reprova corrigindo na mesma passada e re-verificando. Veredito e evidência ficam na mesma linha da tabela, amarrados a artefato, teste, screenshot ou relatório executável deste repositório, nunca a menção solta.

| Auditor | Veredito | Evidência conferida |
|---|---|---|
| AUD-01 design e personalidade | PASSA | evidência: identidade própria de brasão municipal com tokens versionados em `src/styles.css` (papel `#f4f1e8`, verde `#14532d`, dourado `#b8860b`, azul aço `#33566e`, selo circular), diferenciação contra paleta Armadaine provada no teste `tests/elevacao-guard.test.js` e screenshots dos três viewports olhados |
| AUD-02 layout visual | PASSA | evidência: screenshot desktop 1440x900, tablet 768x1024 e celular 390x844 em `tests/visual-baselines/`, regressão visual com baseline versionada em `scripts/qa-visual.mjs` e `scripts/a11y-visual-check.mjs`, zero overflow horizontal e zero sobreposição ou corte nas telas-chave |
| AUD-03 UX e navegação | PASSA | evidência: roteiro de teclado em `scripts/teclado-check.mjs` verde com skip link, foco visível, movimento reduzido e ordem natural de tabulação; estados carregando, vazio, erro e sucesso exercitados no QA visual e nomeados em `docs/DESIGN.md` |
| AUD-04 acessibilidade e performance | PASSA | evidência: axe sem violação serious ou critical nos três viewports pelo gate `scripts/qa-visual.mjs`, contraste AA registrado em `docs/DESIGN.md` e budget de performance executável em `scripts/perf-budget.mjs` com teto em `scripts/perf-budget.json` reprovando estouro |
| AUD-05 front-end e código | PASSA | evidência: `src/main.js` abaixo do teto de monolito, sem innerHTML dinâmico com proibição no `eslint.config.mjs`, console silencioso provado por `scripts/console-check.mjs` com escuta de console e pageerror, suíte Vitest e typecheck no CI |
| AUD-06 back-end e segurança | PASSA | evidência: servidor Node sem dependência de runtime em `src/server.mjs` com isolamento multi-tenant no servidor (cruzado responde 404, papel sem permissão responde 403), scrypt, comparação em tempo constante, sessão expirável e revogável, testes HTTP adversariais em `tests/servidor.test.js` e `tests/credenciais.test.js` |
| AUD-07 full-stack e contratos | PASSA | evidência: mesma lógica pura de `src/lib/alvara.js` roda na interface e no servidor, contrato em `docs/API.md`, testes de domínio, HTTP adversarial, credenciais e antecipatórios na suíte, cobertura com threshold bloqueante e mutação dirigida com break em `scripts/mutation-check.mjs` |
| AUD-08 arsenal aplicado | PASSA | evidência: cadeia referência, decisão e evidência registrada em `docs/ARSENAL-2026-12-19.md` e na matriz de cobertura abaixo, com OWASP ASVS, NIST SP 800-63B, LGPD, WCAG 2.2 AA e hardening de GitHub Actions aplicados em código e teste, não só citados |
| AUD-09 revisão cética | PASSA | evidência: refutação conferida item a item contra o HEAD, limites honestos no README e em `docs/THREAT-MODEL.md` sem prometer consulta à prefeitura, link informado nunca acessado nem clicável, canário A49 plantado sem acesso e alerta CodeQL de file-system-race corrigido com teste de regressão em `tests/file-system-race.test.js` |

## Matriz de cobertura do estudo diário

Cadeia referência -> decisão -> evidência de cada item do estudo aplicado a este repositório. Item contemplado já existia com prova; item inserido agora entrou nesta correção com código, teste e evidência na mesma passada. Nenhum item aplicável fica pulado: o que não se aplica é N/A por superfície inexistente, com motivo escrito.

| Referência estudada | Decisão neste repo | Evidência | Estado |
|---|---|---|---|
| CodeQL js/file-system-race (CWE-367, alerta 7 em `scripts/format-check.mjs`) | leitura só por descritor: openSync, fstatSync(fd), readFileSync(fd), closeSync, árvore com Dirent, sem checagem de nome antes de operar, em todos os scripts com o mesmo padrão | `tests/file-system-race.test.js` reprova qualquer checagem prévia por nome e executa format-check e zap-check de verdade | inserido agora |
| OWASP ASVS e Cheat Sheets (autenticação, sessão, autorização) | scrypt, sessão expirável e revogável, matriz de papéis e isolamento por tenant no servidor, fail-closed fora da demo | `tests/credenciais.test.js` e `tests/servidor.test.js` | contemplado |
| OWASP Top 10 (acesso quebrado, injeção, SSRF) | link informado nunca acessado nem clicável, normalização campo a campo, sem innerHTML dinâmico, CSP e cabeçalhos | `tests/alvara.test.js`, `tests/elevacao-guard.test.js`, `eslint.config.mjs` | contemplado |
| NIST SP 800-63B (senhas e limitação de tentativas) | senha longa sem regra arbitrária de composição, limitação de tentativas e comparação em tempo constante | `tests/credenciais.test.js`, `src/server.mjs` | contemplado |
| LGPD, Lei 13.709/2018 (minimização, exportação, exclusão) | empresas fictícias na demo, exportação e purga por tenant, minimização de dados da cobrança | `PRIVACY.md`, `tests/servidor.test.js` | contemplado |
| Receita Federal, dígito verificador do CNPJ por módulo 11 | CNPJ que confere tem peso zero no veredito, porque o golpe usa CNPJ real | `src/lib/alvara.js`, `tests/alvara.test.js` | contemplado |
| WCAG 2.2 AA (contraste, foco, teclado) | skip link, foco visível, movimento reduzido, axe reprovando serious e critical | `scripts/teclado-check.mjs`, `scripts/qa-visual.mjs` | contemplado |
| GitHub Actions hardening (SHA, permissões mínimas, cooldown) | actions fixadas por SHA com actions.lock, Dependabot com cooldown, scanners no CI | workflows do repositório e CI verde no HEAD | contemplado |
| Canarytokens (tripwire A49) | URL https do canário idêntica no README e no THREAT-MODEL, nunca acessada | trava canary-trava verde no CI | contemplado |
| Fonte oficial do golpe (Prefeitura de Barbacena, dezembro de 2026) | fato datado com frescor vigiado e validade registrada, veredito declara não substituir a confirmação na prefeitura | `scripts/check-frescor.mjs`, `scripts/frescor-dados.json` | contemplado |

## Correção registrada nesta passada

A auditoria recorrente reprovou este documento porque os vereditos de nascimento diziam "conforme" em linhas sem o identificador do auditor, sem a palavra de veredito exigida e sem evidência na mesma linha. A correção não muda o fato auditado: reescreve cada veredito no formato verificável, com a evidência real que já existia em teste, screenshot, script e CI, e acrescenta a matriz de cobertura acima. O alerta CodeQL número 7 foi corrigido no código, não dispensado.

## AUD-04 na varredura semanal de 21/12/2026

AUD-04 acessibilidade e performance: PASSA após correção no HEAD novo
desta passada. A captura 05:30 mediu CLS celular 0,181 (teto 0,1) no
Pages: o skeleton de 180px deixava o rodapé visível e a renderização
o empurrava. Correção com reserva de espaço do estado carregando
(`min-height: 100svh` em `main[aria-busy="true"]`, `src/styles.css`),
regressão em `tests/regressão-cls-mobile-2026-12-21.test.js` e
remedição local com atraso de JS: CLS 0,0000 em 1440/768/390,
console zero e overflow zero. Sem redesenho nesta passada: o cluster
de arquétipo 0,73 segue na fila de design nomeada.
