# MATRIZ DE TESTES: Alvará Oficial

| Camada | Ferramenta real | Comando ou evidência |
|---|---|---|
| Unidade e domínio | Vitest | `npm test` |
| Integração HTTP adversarial | Vitest com servidor real em loopback | `tests/servidor.test.js` |
| Credenciais e fail-closed | Vitest | `tests/credenciais.test.js` |
| Antecipatórios e metamórficos | Vitest | `tests/antecipatorios.test.js` |
| Guardas de nascimento e design | Vitest lendo arquivos | `tests/elevacao-guard.test.js` |
| Cobertura com threshold | Vitest coverage v8 | `npm run test:coverage` |
| Mutação dirigida com break | Script próprio | `npm run mutation` |
| Fuzz | Script próprio, 2000 iterações | `npm run fuzz` |
| Lint e tipos | ESLint e TypeScript checkJs | `npm run lint`, `npm run typecheck` |
| Acessibilidade | axe-core em Chromium | `npm run a11y-visual` |
| Regressão visual 3 viewports | Playwright, pixelmatch, baselines versionadas | `npm run a11y-visual`, `npm run qa:visual` |
| Console silencioso | Chromium headless | `npm run console-check` |
| Performance com orçamento | Script de orçamento em bytes | `npm run perf-budget` |
| Frescor de dados | Script com validade da fonte | `npm run check:frescor` |
| Teclado | Script próprio | `npm run teclado-check` |
| Carga | k6 | `tests/carga.k6.js` |
| Segurança no CI | Gitleaks, Trivy, Semgrep, CodeQL, TruffleHog, zizmor, Socket, Scorecard, SBOM | workflows em `.github/workflows/` |
| Canário A49 | Trava de presença sem acessar a URL | workflow `canary-trava` |

N/A só por superfície inexistente: sem pagamento real, sem envio externo, sem upload, sem banco na demonstração e sem firmware ou hardware.
