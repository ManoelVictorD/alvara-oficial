# SLO do Alvará Oficial

Serviço medido: a demonstração pública no GitHub Pages
(https://manoelvictord.github.io/alvara-oficial/) e o servidor
auto-hospedado (`src/server.mjs`) que isola os tenants e emite o
veredito de verificação de cobrança de alvará.

## Alvos (SLO)

- **Disponibilidade da demonstração: 99,5%** das verificações horárias
  do workflow `uptime.yml` em janela móvel de 30 dias.
- **Veredito sempre explicado: 99,9%** das verificações de cobrança
  válidas respondem com veredito e sinais nomeados com peso. Erro de
  entrada responde com motivo nomeado; falha silenciosa ou veredito sem
  sinal conta contra este alvo, porque "sem sinais" nunca pode parecer
  cobrança verdadeira.
- **Frescor da fonte do golpe:** o workflow `frescor-dados.yml` confere
  a data da fonte registrada; fonte vencida falha alto no CI e bloqueia
  release até a conferência ser refeita.

## Error budget

O error budget de disponibilidade é de 0,5% da janela de 30 dias:
no máximo 3 sondas horárias falhas (cerca de 3,6 h). O de veredito é de
0,1% das verificações válidas. Estourar qualquer um dos dois congela
funcionalidade nova; se a causa for a publicação, aplica-se o
procedimento de ROLLBACK de `docs/ROLLBACK.md`: reverter o commit
publicado, republicar o Pages pelo workflow e conferir HTTP 200 e
console silencioso antes de liberar nova release. Vazamento entre
tenants não entra em orçamento: é incidente de segurança, com resposta
por `docs/INCIDENT-RESPONSE.md`.

## Medição e revisão

Disponibilidade vem do histórico do `uptime.yml`; veredito e frescor,
da suíte e do `frescor-dados.yml` no CI. Revisão do alvo a cada release
maior ou quando houver tenant real pagante, caso em que a sonda passa
a ser por minuto no servidor hospedado.

## Quando chamar uma pessoa (ESP-20, 2026-12-26)

Chama pessoa somente o que junta urgência, ação possível agora e impacto
visível ou iminente: a demonstração pública fora do ar na sonda horária
do `uptime.yml`, porque quem recebeu cobrança de alvará pode pagar o Pix
errado sem a conferência; ou veredito saindo sem sinais nomeados, porque
silêncio aqui parece cobrança verdadeira. A ação esperada é conferir a
publicação, reverter pelo `docs/ROLLBACK.md` se a causa for o deploy e
republicar até a sonda voltar a responder. Não chama pessoa: sonda
isolada que se recupera na hora seguinte, frescor de fonte ainda dentro
da janela e erro de entrada respondido com motivo, pois nenhum dos três
pede decisão imediata de ninguém.
