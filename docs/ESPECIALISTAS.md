# Especialistas por disciplina: alvara-oficial (ESP-01 a ESP-21)

Camada de especialistas aplicada no nascimento e re-verificada na correção da auditoria recorrente de 19/12/2026. Cada disciplina tem veredito e evidência na mesma linha, na cadeia referência, decisão e evidência, amarrada a artefato executável ou documento conferível deste repositório. Departamento reprovado corrige na mesma frente até aprovar; nenhum veredito é menção solta.

| Especialista | Disciplina | Veredito | Evidência |
|---|---|---|---|
| ESP-01 | Produto e dor | PASSA | evidência: golpe do alvará com razão social, CNPJ e endereço reais e ameaça de dívida ativa, fonte de Barbacena datada em `scripts/frescor-dados.json` e frescor reprovando vencimento em `scripts/check-frescor.mjs` |
| ESP-02 | Arquitetura de software | PASSA | evidência: núcleo puro em `src/lib/alvara.js` compartilhado entre interface e servidor, decisão registrada em `docs/ARQUITETURA.md` e `docs/adr/0001-registro-de-decisoes.md` |
| ESP-03 | Engenharia de software | PASSA | evidência: lint, typecheck, suite Vitest, cobertura com threshold, fuzz e mutação dirigida com break executáveis no CI e em `scripts/mutation-check.mjs` |
| ESP-04 | Segurança de aplicação | PASSA | evidência: normalização campo a campo, sem innerHTML dinâmico, CSP, cabeçalhos, teto de corpo e link nunca acessado, provados em `tests/alvara.test.js` e `tests/elevacao-guard.test.js` |
| ESP-05 | Cybersecurity | PASSA | evidência: scanners no CI (CodeQL, Semgrep, Gitleaks, Trivy, TruffleHog, zizmor), canário A49 plantado sem acesso e alerta file-system-race corrigido com regressão em `tests/file-system-race.test.js` |
| ESP-06 | LGPD e privacidade | PASSA | evidência: minimização, empresas fictícias na demo, exportação e purga por tenant em `PRIVACY.md` e `tests/servidor.test.js` |
| ESP-07 | Dados | PASSA | evidência: dicionário em `docs/DICIONARIO-DE-DADOS.md`, trilha de auditoria encadeada por hash e frescor da fonte vigiado por script |
| ESP-08 | APIs e contratos | PASSA | evidência: contrato em `docs/API.md`, respostas 404 cruzado e 403 por papel provadas por HTTP adversarial em `tests/servidor.test.js` |
| ESP-09 | Front-end | PASSA | evidência: `src/main.js` sem monolito e sem innerHTML, console silencioso por `scripts/console-check.mjs`, build Vite no CI |
| ESP-10 | UX e acessibilidade | PASSA | evidência: axe sem serious ou critical, skip link, foco visível e ordem natural de teclado em `scripts/teclado-check.mjs` |
| ESP-11 | Design visual | PASSA | evidência: identidade de brasão municipal com tokens em `src/styles.css`, screenshots desktop, tablet e celular com baseline versionada e zero overflow |
| ESP-12 | Testes e QA | PASSA | evidência: unidade, HTTP adversarial, credenciais, antecipatórios e guardas na suite, matriz em `docs/MATRIZ-TESTES.md` e QA visual executável |
| ESP-13 | Performance | PASSA | evidência: budget de bytes medido e reprovando estouro em `scripts/perf-budget.mjs` com teto em `scripts/perf-budget.json` |
| ESP-14 | DevOps e CI | PASSA | evidência: workflows por SHA com actions.lock, Dependabot com cooldown, Pages publicado e CI verde conferido no HEAD |
| ESP-15 | Cadeia de suprimentos | PASSA | evidência: SBOM CycloneDX, auditoria de dependências, Socket e lockfile versionado no CI |
| ESP-16 | Observabilidade | PASSA | evidência: trilha de auditoria encadeada por hash, console-zero no navegador e SLO em `docs/SLO.md` |
| ESP-17 | Documentação | PASSA | evidência: README, THREAT-MODEL, matriz de testes, resposta a incidente, arsenal e limites honestos sem prometer consulta à prefeitura |
| ESP-18 | Mobile e PWA | PASSA | evidência: manifest e service worker em `public/`, viewport celular 390x844 no QA visual e `docs/MOBILE.md` |
| ESP-19 | Confiabilidade | PASSA | evidência: fail-closed fora da demo, rollback em `docs/ROLLBACK.md` e testes antecipatórios de concorrência e fuso em `tests/antecipatorios.test.js` |
| ESP-20 | Resposta a incidente | PASSA | evidência: plano em `docs/INCIDENT-RESPONSE.md`, security.txt publicado e contato válido conferido ao vivo |
| ESP-21 | Revisão cética | PASSA | evidência: refutação contra o HEAD com limites declarados, nenhum veredito sem artefato e correção da auditoria recorrente registrada em `docs/AUDITORIA-ESPECIALIZADA.md` |

A correção desta passada trocou os pareceres genéricos de nascimento, que não traziam veredito verificável por linha, pela tabela acima com a evidência real de cada disciplina. Nenhuma disciplina aplicável ficou sem veredito.
