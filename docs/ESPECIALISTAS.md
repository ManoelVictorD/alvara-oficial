# Especialistas por disciplina: alvara-oficial (ESP-01 a ESP-21)

Camada de especialistas aplicada no nascimento e re-verificada na correção da auditoria recorrente de 19/12/2026. Numeração conferida contra o ROSTER oficial em 19/12/2026, na passada ESP-01 a ESP-07: cada código abaixo é o departamento do ROSTER, sem disciplina inventada. Cada disciplina tem veredito e evidência na mesma linha, na cadeia referência, decisão e evidência, amarrada a artefato executável ou documento conferível deste repositório. Departamento reprovado corrige na mesma frente até aprovar; nenhum veredito é menção solta.

| Especialista | Disciplina | Veredito | Evidência |
|---|---|---|---|
| ESP-01 | Produto/requisitos | PASSA | golpe do alvará com razão social, CNPJ e endereço reais e ameaça de dívida ativa, fonte de Barbacena datada em `scripts/frescor-dados.json`, frescor reprovando vencimento em `scripts/check-frescor.mjs` e produto em `docs/PRODUTO.md` |
| ESP-02 | Arquitetura de software | PASSA | núcleo puro em `src/lib/alvara.js` compartilhado entre interface e servidor, decisão registrada em `docs/ARQUITETURA.md` e `docs/adr/0001-registro-de-decisoes.md` |
| ESP-03 | UX/UI/design system | PASSA | identidade de brasão municipal com tokens em `src/styles.css`, estados nomeados em `docs/DESIGN.md`, screenshots desktop, tablet e celular com baseline versionada e zero overflow |
| ESP-04 | Front-end | PASSA | `src/main.js` sem monolito e sem innerHTML, CSP no HTML, console silencioso por `scripts/console-check.mjs`, build Vite no CI |
| ESP-05 | Back-end/API | PASSA | contrato em `docs/API.md`, servidor em `src/server.mjs`, respostas 404 cruzado e 403 por papel provadas por HTTP adversarial em `tests/servidor.test.js`, carga em `tests/carga.k6.js` |
| ESP-06 | Dados/BI | PASSA | dicionário em `docs/DICIONARIO-DE-DADOS.md`, trilha de auditoria encadeada por hash e frescor da fonte vigiado por script |
| ESP-07 | Mobile/PWA | PASSA | manifest e service worker em `public/`, viewport celular 390x844 no QA visual e `docs/MOBILE.md` |
| ESP-08 | Desktop | N/A | sem app desktop: superfície inexistente, produto é web e servidor local |
| ESP-09 | IoT/embarcados | N/A | sem firmware nem hardware: superfície inexistente |
| ESP-10 | Cloud/DevOps/SRE | PASSA | workflows por SHA com actions.lock, Dependabot com cooldown, Pages publicado, SLO em `docs/SLO.md` e rollback em `docs/ROLLBACK.md` |
| ESP-11 | Segurança ofensiva | PASSA | HTTP adversarial, credenciais e antecipatórios na suíte, canário A49 plantado sem acesso, `docs/TESTE-ADVERSARIO.md` |
| ESP-12 | Segurança defensiva/AppSec | PASSA | scanners no CI (CodeQL, Semgrep, Gitleaks, Trivy, TruffleHog, zizmor), normalização campo a campo, cabeçalhos, teto de corpo, link nunca acessado e alerta file-system-race corrigido com regressão em `tests/file-system-race.test.js` |
| ESP-13 | Privacidade/LGPD/governança de IA Aplicada | PASSA | minimização, empresas fictícias na demo, exportação e purga por tenant, estado local cifrado pelo cofre AES-GCM em `src/lib/cofre.js` com migração do legado, exportar e apagar provados em `tests/cofre.test.js` e `PRIVACY.md` |
| ESP-14 | QA/testes | PASSA | unidade, HTTP adversarial, credenciais, antecipatórios e guardas na suíte, matriz em `docs/MATRIZ-TESTES.md` e QA visual executável |
| ESP-15 | Performance | PASSA | budget de bytes medido e reprovando estouro em `scripts/perf-budget.mjs` com teto em `scripts/perf-budget.json` |
| ESP-16 | Acessibilidade | PASSA | axe sem serious ou critical, skip link com âncora, foco visível e ordem natural de teclado em `scripts/teclado-check.mjs` |
| ESP-17 | Código limpo/higiene | PASSA | lint, typecheck, suíte Vitest, cobertura com threshold, fuzz e mutação dirigida com break executáveis no CI e em `scripts/mutation-check.mjs` |
| ESP-18 | Documentação/DX | PASSA | README, THREAT-MODEL, matriz de testes, resposta a incidente, arsenal e limites honestos sem prometer consulta à prefeitura |
| ESP-19 | Release/supply chain | PASSA | SBOM CycloneDX, auditoria de dependências, Socket, lockfile versionado e release fechada em `.github/workflows/release.yml` |
| ESP-20 | Observabilidade/incidente | PASSA | trilha de auditoria encadeada por hash, console-zero no navegador, SLO em `docs/SLO.md` e plano em `docs/INCIDENT-RESPONSE.md` |
| ESP-21 | Dados/ML/IA Aplicada | N/A | sem modelo nem ML real: superfície inexistente, `docs/MODEL-CARD.md` registra o limite |

Nenhuma disciplina aplicável ficou sem veredito. N/A só por superfície inexistente, com o motivo na linha.

## Varredura semanal 21/12/2026: correção de CLS (ESP-04/ESP-15)

Vereditos amarrados ao HEAD novo desta correção (o commit que introduz
esta seção, sobre `596a6f702b2d`); o histórico acima fica intacto.
Achado da captura 05:30 no Pages: CLS celular 390px de 0,181 (teto
0,1), desktop 1440px 0,078. Causa raiz: o skeleton de carregamento de
180px deixava o rodapé visível na primeira pintura e a renderização o
empurrava para fora da tela. Correção na raiz, sem esconder conteúdo:
o estado carregando reserva a altura da viewport
(`main[aria-busy="true"] { min-height: 100svh }` em `src/styles.css`),
o rodapé nasce abaixo da dobra e não se move; renderizado, o main
volta à altura natural. Regressão nomeada em
`tests/regressão-cls-mobile-2026-12-21.test.js`. Medição local
servindo a interface real com atraso de JS reproduzindo o Pages
(playwright-core, 1440/768/390): antes 0,0784/0,0814/0,1811, depois
0,0000/0,0000/0,0000, console zero, overflow horizontal zero,
screenshot celular olhado, suíte verde.

| Especialista | Disciplina | Veredito semanal | Evidência |
|---|---|---|---|
| ESP-04 | Front-end | PASSA após correção | reserva de espaço do estado inicial em `src/styles.css`, regressão `tests/regressão-cls-mobile-2026-12-21.test.js`, CLS 0,0000 nas três larguras |
| ESP-15 | Performance | PASSA após correção | CLS celular 0,181 para 0,0000 medido, budget de bytes segue dentro do teto em `scripts/perf-budget.mjs` |

Registro: este repositório também está no cluster de semelhança de
arquétipo 0,73 da varredura semanal. Nesta passada só o CLS foi
corrigido, sem redesenho; o arquétipo segue na fila de design nomeada
da varredura, não foi mexido aqui.

## Correção ESP-13 em 2026-12-21 (frente B, passada das 13:30)

Veredito ESP-13 no HEAD deste commit: PASSA. A varredura semanal das
06:45 apontou estado da demonstração (tenants, empresas, conferências e trilha) persistido em claro no navegador a partir do
HEAD anterior `caaccfd3fd1762a06b7bfa3bf078eac23cba5f26`. Correção aplicada nesta passada: cofre local
WebCrypto em `src/lib/cofre.js` (AES-GCM 256, chave gerada no aparelho, não
extraível, guardada no IndexedDB, no padrão provado em agenda-simples
e simples-hibrido), migração do dado legado em claro na primeira
carga, fail-closed sem WebCrypto/IndexedDB (nada gravado em claro),
exportar legível por ação da pessoa e apagar que remove o cifrado e a
chave. Prova automatizada em `tests/cofre.test.js`: cifra sem vazar texto claro,
migração do legado, exportar, apagar com cópia antiga indecifrável e
degradação sem gravar em claro. Interface e identidade visual sem
mudança de desenho; só o botão de apagar dados do aparelho foi
acrescentado onde faltava, nas classes já existentes.

## Re-verificação ESP-15 em 2026-12-21 16:30 (frente A)

Veredito ESP-15 (Performance): PASSA, re-medido sobre o HEAD
`6f05536c87ba3b7ba03a221b97e988e1ba98c37f` (o commit desta seção o sucede sem mudar interface).
A correção de CLS registrada acima já estava no remoto; nesta passada
ela foi conferida de novo, sem nova mudança de código. Achado
original: CLS de 0,181 no celular 390px e 0,078 no desktop 1440px na captura das 05:30, teto de 0,1. Medição nova servindo os
arquivos desse HEAD em Chromium headless (playwright-core), com
atraso de 600 ms em JavaScript e fonte para reproduzir a chegada
assíncrona, somando as entradas de layout-shift sem entrada recente
da pessoa: 0,0000 em 1440px, 0,0000 em 768px e 0,0000 em 390px. Regressão nomeada em
`tests/regressao-cls-mobile-2026-12-21.test.js`, que trava a reserva
de altura do conteúdo assíncrono.

## ESP-16 Acessibilidade: cores forçadas (2026-12-22)

- Veredito: PASSA. Suporte real a `@media (forced-colors: active)` em
  `a11y-elevacao.css`, folha que a interface já carrega, sem redesenho e sem tocar
  na identidade fora desse modo.
- Critério: borda em `CanvasText`, fundo `Canvas`, link `LinkText`,
  botão `ButtonFace`/`ButtonText`, campo `Field`/`FieldText`, foco
  `:focus-visible` com contorno de 3px em `Highlight`, estado atual e
  selecionado com contorno `Highlight`, desabilitado em `GrayText`,
  selo/status/alerta com borda própria para nenhuma informação depender
  só de cor de fundo, e `canvas`/`svg`/`img` com
  `forced-color-adjust: auto`. Nenhum `forced-color-adjust: none`: a
  paleta escolhida pela pessoa nunca é anulada.
- Gate executável: `tests/forced-colors-esp16.test.js` cobra a media query, o foco visível em
  `Highlight`, as cores do sistema e a ligação da folha na página, na
  suíte de testes que o CI já executa. Remover o bloco reprova o CI.
- Prova de render: Chromium headless local com emulação
  `forced-colors: active` via CDP sobre a página real do repositório,
  com `matchMedia` ativo e estilos computados conferidos; números e
  HEAD final no relatório da passada de 2026-12-22 16:30, frente B.

Operacao: procedimento em [RUNBOOK.md](RUNBOOK.md) (ESP-20, 2026-12-23).

## ESP-17 Código limpo: knip como gate (2026-12-23)

- Veredito: PASSA. Código morto e dependência sem uso viraram gate
  executável: knip 6.57.0 fixado em devDependencies, configuração em
  `knip.json` com as entradas reais do projeto, script `npm run knip` e
  passo próprio no CI (`.github/workflows/ci.yml`) que reprova em
  qualquer achado. Gate rodado localmente com dependências instaladas
  antes do commit.
- Achados da primeira rodada e destino de cada um: 1 dependência apontada, axe-core, carregada fora de import nos scripts de QA visual, exceção nomeada em ignoreDependencies ao lado de k6 (binário externo do teste de carga). 4 exports mortos em src/lib/alvara.js: PAPEIS sem nenhum uso, declaração removida; CANAIS, LIMITE_EMPRESAS_POR_TENANT e LIMITE_CONFERENCIAS_POR_TENANT com uso interno mantido e export removido.
- Exceção nomeada na configuração, quando existe, é só para dependência
  carregada fora de import (leitura do arquivo em `node_modules` ou
  `requireTools`), uso real que o knip não enxerga. Nenhum achado foi
  silenciado sem justificativa e o gate não foi enfraquecido.

## ESP-15 a ESP-21 (2026-12-26)

- ESP-15 N/A: a página do Alvará Oficial não tem imagem de conteúdo em
  raster; o veredito, os sinais e a trilha são texto, canvas e SVG
  desenhados na hora. Sem `<img>` de conteúdo, não há candidato de
  largura para declarar em `srcset`, e inventar um seria mentir o tamanho.
- ESP-16 PASSA, corrigido nesta passada: as três vistas por hash
  (verificar, painel e método) dividiam o título único do `index.html`.
  Agora `src/main.js` troca `document.title` a cada vista, com título
  próprio para a conferência da cobrança, para a trilha do painel e para
  o método do veredito, como pede a WCAG 2.4.2.
- ESP-17 PASSA: varredura de captura vazia ou silenciosa executada no
  código todo. Os blocos só com comentário têm justificativa escrita no
  lugar: o `frame-buster.js` tenta quebrar o quadro sem ler a origem
  cruzada, o registro do service worker trata offline como bônus e o
  cofre segue em memória quando o estado salvo está ilegível. Nenhum
  bloco vazio sem explicação restou.
- ESP-18 PASSA, criado nesta passada: `.env.example` versionado lista
  `ALVARA_PORTA` do servidor, com padrão 4174, e as variáveis de
  ferramenta de QA, todas opcionais e sem valor real.
- ESP-19 PASSA, já existia e foi conferido: o job `dependency-review`
  do `ci.yml` roda em pull request com a action fixada por SHA completo
  no padrão do `actions.lock` e `fail-on-severity: high`, reprovando
  dependência nova ou atualizada com vulnerabilidade conhecida alta.
- ESP-20 PASSA: `docs/SLO.md` ganhou o critério de chamar pessoa, preso
  à sonda horária da demonstração e ao veredito sem sinais, com o que não
  acorda ninguém nomeado.
- ESP-21 N/A: não há treino nem serviço de modelo; o `docs/MODEL-CARD.md`
  já registra que o veredito é regra determinística por sinais com peso.
  Sem dado de treino, não há esquema de treino para validar.
- Correção pós-cético (2026-12-26, mesma passada): a verificação
  independente achou o registro do service worker em
  `public/register-sw.js` com captura vazia e sem a justificativa que
  esta seção afirmava existir. O arquivo agora nomeia no lugar o
  motivo de não agir, offline como bônus e console do produto
  silencioso, e a varredura refeita não deixou captura vazia sem
  justificativa neste repositório.
