# Auditoria especializada: nascimento 2026-12-19 (AUD-01 a AUD-09)

Auditoria de nascimento do Alvará Oficial, lote de 19/12/2026 aprovado em 18/12/2026. Cada auditor reprova corrigindo na mesma passada e re-verificando, com evidência nos testes e no CI do HEAD publicado.

## AUD-01 produto e dor

Golpe do alvará com dado real e ameaça de dívida ativa, fonte de Barbacena datada e frescor vigiado. Veredito do nascimento: conforme, com evidência em testes, scripts e CI.

## AUD-02 arquitetura

Núcleo puro em `src/lib/alvara.js`, interface local e servidor Node sem dependência de runtime, mesma lógica nos dois lados. Veredito do nascimento: conforme, com evidência em testes, scripts e CI.

## AUD-03 segurança de aplicação

Normalização campo a campo, sem innerHTML, CSP, cabeçalhos, teto de corpo e link nunca acessado. Veredito do nascimento: conforme, com evidência em testes, scripts e CI.

## AUD-04 identidade e acesso

Senha por usuário, papel e tenant, scrypt, sessão expirável e revogável, fail-closed fora da demo. Veredito do nascimento: conforme, com evidência em testes, scripts e CI.

## AUD-05 multi-tenant e LGPD

Isolamento 404 cruzado, exportação e purga por tenant, minimização e empresas fictícias na demo. Veredito do nascimento: conforme, com evidência em testes, scripts e CI.

## AUD-06 testes e qualidade

Unidade, HTTP adversarial, credenciais, antecipatórios e guardas, cobertura com threshold, fuzz e mutação dirigida. Veredito do nascimento: conforme, com evidência em testes, scripts e CI.

## AUD-07 design e acessibilidade

Brasão municipal moderno com tokens, selo circular, axe sem violação séria ou crítica e visual em três viewports. Veredito do nascimento: conforme, com evidência em testes, scripts e CI.

## AUD-08 operação e CI

Workflows por SHA com actions.lock, Dependabot com cooldown, scanners, Pages e console silencioso. Veredito do nascimento: conforme, com evidência em testes, scripts e CI.

## AUD-09 documentação e limites

README, THREAT-MODEL, matriz, incidente, arsenal e limites honestos sem prometer consulta à prefeitura. Veredito do nascimento: conforme, com evidência em testes, scripts e CI.
