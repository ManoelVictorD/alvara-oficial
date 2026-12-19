# THREAT-MODEL: Alvará Oficial

## Ativos

Empresas cadastradas por tenant, fila de conferências, vereditos e sinais, trilha de auditoria, sessões e senhas dos usuários do servidor local. Na demonstração pública, tudo é fictício e fica no navegador.

## Ameaças e controles

| Ameaça | Controle | Teste ou evidência |
|---|---|---|
| Golpe com dado real da empresa | CNPJ conferido no dígito verificador com peso zero quando confere, sinais de canal, remetente, beneficiário, urgência, ameaça e link | `tests/alvara.test.js` |
| Link malicioso informado | Link nunca acessado, só host lido como texto, nunca vira href, encurtador e punycode acendem sinal | testes de link, guarda sem `fetch` |
| Vazamento entre tenants | Usuário pertence a um tenant, acesso cruzado responde 404, exportação e purga só do próprio tenant | `tests/servidor.test.js`, fuzz |
| Escalada de papel | Matriz única `pode()`, operador não exporta, não audita, não exclui (403) | testes HTTP e de matriz |
| Força bruta de login | scrypt, comparação em tempo constante, custo uniforme sem enumeração, bloqueio após 5 falhas | `tests/credenciais.test.js` |
| Abuso da rota pública | Limite por IP e tenant com 429 e Retry-After, tetos de empresas e conferências | testes de limite |
| Adulteração da auditoria | Trilha encadeada por hash SHA-256, verificação de elo e hash | testes de auditoria |
| XSS por dado informado | Sem innerHTML, estrutura com createElement e textContent, lint proíbe | guarda de elevação, ESLint |
| Segredo no repositório | Gitleaks, TruffleHog, secret scanning com push protection, senhas só por ambiente | CI e settings |
| Dependência ou action comprometida | Lockfile, Dependabot com cooldown de 7 dias, actions por SHA com actions.lock, zizmor, Socket, Trivy, Semgrep, CodeQL | CI |

## Cobertura por catálogo (A57-A64)

- A57 injeção: entrada normalizada campo a campo, sem SQL, sem HTML de dado, sem comando de shell com entrada.
- A58 autenticação: senha por usuário, papel e tenant, scrypt, sessão com expiração e revogação, fail-closed em produção.
- A59 autorização e isolamento: matriz no servidor, 404 cruzado, 403 de papel, provado por HTTP adversarial.
- A60 exposição de dados: saúde mínima sem contagens, auditoria só do tenant, exportação só do tenant, minimização na normalização.
- A61 SSRF e link: servidor e núcleo sem fetch para endereço informado, link é só texto, host analisado localmente.
- A62 abuso e negação de serviço: teto de corpo, limites por IP e tenant, tetos de fila e cadastro, timeouts nos workflows.
- A63 cadeia de suprimentos: lockfile, cooldown, SHA pinning, SBOM, scanners e Scorecard no CI.
- A64 registro e resposta: trilha encadeada, exportação, purga com retenção e plano em `docs/INCIDENT-RESPONSE.md`.

## Superfícies inexistentes (N/A justificado)

Sem pagamento real, sem envio de mensagem, sem consulta externa, sem upload de arquivo, sem banco na demonstração e sem dado pessoal real. Cada N/A vale pela superfície inexistente, nunca por improbabilidade.

## Canário A49

- **Canary token plantado:** https://yxocycd9z0dmoowjo1z2qtjxx.canarytokens.com/, tripwire de detecção (web bug, memo conforme o repositório). Nunca acessada por nós. A trava `canary-trava` confere a presença aqui e no README sem acessar a URL.
