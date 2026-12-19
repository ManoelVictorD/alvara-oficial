# Alvará Oficial

![Tela inicial em desktop, baseline visual versionada](tests/visual-baselines/desktop.png)

SaaS de verificação de cobrança de alvará para PMEs e contadores. Confira a cobrança antes de pagar o Pix.

Demonstração: https://manoelvictord.github.io/alvara-oficial/

## A dor real (fonte e data)

O golpe do alvará usa razão social, CNPJ e endereço reais da empresa e cobra Pix com ameaça de dívida ativa. Caso alertado pela Prefeitura de Barbacena em dezembro de 2026, registrado na análise de mercado de 17/12/2026 (`fonteData: '2026-12-17'` em `src/lib/alvara.js`, com frescor vigiado por `scripts/check-frescor.mjs`). Como os dados da empresa são públicos, a mensagem falsa parece verdadeira. O que separa cobrança municipal de golpe é canal, remetente, beneficiário do Pix, pressão e link.

## O que o produto faz

- Cadastro de empresas por tenant (escritório de contabilidade ou PME). Na demonstração, empresas fictícias marcadas como fictícias.
- Verificação de cobrança: canal, domínio e e-mail do remetente, beneficiário do Pix, CNPJ conferido por dígito verificador, valor, urgência, ameaça e host do link.
- Veredito com sinais nomeados e peso: golpe provável, suspeita ou sem sinais. Sem sinais nunca significa cobrança verdadeira.
- Fila de conferências por empresa, com deduplicação de cobrança igual e conclusão registrada.
- Trilha de auditoria local encadeada por hash, exportação dos dados do tenant e retenção com purga isolada por tenant.
- Isolamento entre tenants imposto no servidor e provado em teste adversarial HTTP: admin de um tenant recebe 404 em tudo do outro.
- O link informado nunca é acessado e nunca vira link clicável. Senha nunca é pedida. Nenhum veredito substitui a confirmação direta na prefeitura.

## Como rodar

```bash
npm ci
npm run dev        # interface local em 127.0.0.1
npm run server     # servidor SaaS local em http://127.0.0.1:4174/api/saude
```

No servidor, cada usuário tem senha própria por papel e tenant (`ALVARA_SENHA_ADMIN_ALFA`, `ALVARA_SENHA_OPERADOR_ALFA`, `ALVARA_SENHA_ADMIN_BETA`). Na demonstração local sem variáveis, três senhas efêmeras distintas são geradas e mostradas no terminal. Produção e homologação são fail-closed sem as três variáveis.

## Testes e gates

```bash
npm run lint
npm run typecheck
npm test
npm run test:coverage
npm run fuzz
npm run mutation
npm run build
npm run perf-budget
npm run check:frescor
```

Console silencioso, axe e regressão visual em três viewports rodam no CI e pelos scripts `console-check`, `a11y-visual` e `qa:visual`.

## Segurança

Autorização por papel e isolamento por tenant no servidor, senha com scrypt e comparação em tempo constante, sessão com expiração e revogação, limite de tentativas de login e de verificação pública, corpo com teto, cabeçalhos de segurança, CSP, `security.txt`, Dependabot com cooldown, workflows com actions fixadas por SHA e `actions.lock`, Gitleaks e demais scanners no CI. Modelo de ameaças em `THREAT-MODEL.md`, matriz em `docs/MATRIZ-TESTES.md`, resposta a incidente em `docs/INCIDENT-RESPONSE.md`.

- **Canary token (A49):** https://yxocycd9z0dmoowjo1z2qtjxx.canarytokens.com/, tripwire de detecção (web bug, memo conforme o repositório). Se alguém acessar, o alerta chega ao e-mail do mantenedor. Nunca acessada por nós. A trava `canary-trava` confere a presença aqui e no THREAT-MODEL sem acessar a URL.

## Limites honestos

A página pública é demonstração com empresas fictícias e estado no navegador. O servidor guarda estado em memória: produção pede banco com isolamento por tenant, HTTPS e senhas por ambiente. A análise é por sinais e não consulta a prefeitura: confirme sempre pelo canal oficial que você já conhece.

## Licença

MIT. Veja `LICENSE`.
