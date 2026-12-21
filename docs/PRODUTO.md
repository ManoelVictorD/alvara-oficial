# Produto: Alvará Oficial

Para PMEs e contadores que recebem cobrança de alvará e precisam decidir antes de pagar. Cadastro de empresas, verificação com sinais, fila por empresa, auditoria e exportação. Não paga, não consulta a prefeitura e não acessa link informado.

## Persona

Dono de PME que recebe cobrança de alvará por mensagem com razão social, CNPJ e endereço reais da empresa e ameaça de dívida ativa, e contador que confere cobranças de várias empresas clientes antes que alguém pague o Pix errado.

## Produto, persona e métricas (ESP-01)

Jobs-to-be-done (JTBD): quando chega uma cobrança de alvará pedindo Pix, quero conferir canal, remetente, beneficiário, CNPJ, valor, urgência e link em um lugar só, para decidir com sinais nomeados antes de pagar e sem clicar no link da mensagem.

Métrica North Star: cobranças conferidas com veredito e sinais nomeados antes de qualquer pagamento. Definição registrada neste documento; a demonstração roda no navegador sem telemetria, então nenhum valor é afirmado sem o registro do próprio escritório ou da PME.

Métrica de guarda: nenhum veredito diz que a cobrança é verdadeira, o link informado nunca é acessado nem vira clicável, e senha nunca é pedida.

## Critérios de aceite

- Fluxo principal funciona como documentado, com estados de erro claros.
- Sem sinais nunca significa cobrança verdadeira; a confirmação direta na prefeitura continua sendo o passo final.
- Isolamento entre tenants provado: admin de um tenant recebe 404 em tudo do outro.
- Acessível por teclado, com foco visível e movimento reduzido.
- Regressão coberta por teste automatizado no CI.

## Árvore de oportunidade e solução (ESP-01, baseline A131)

Método de Teresa Torres (Product Talk): resultado mensurável no topo, oportunidades do cliente no meio, soluções comparadas embaixo e teste de suposição antes de construir a próxima evolução.

Resultado: aumentar as cobranças conferidas antes do pagamento, que é a North Star acima, sem transformar sinal de golpe em certeza indevida.

Oportunidades derivadas da dor documentada no README:

- Os dados da empresa são públicos, então a mensagem falsa parece verdadeira e a ameaça de dívida ativa empurra o pagamento rápido.
- Quem recebe não sabe quais sinais separam cobrança municipal de golpe: canal, remetente, beneficiário do Pix, pressão e link.
- O contador confere a mesma cobrança repetida para empresas diferentes, sem fila nem deduplicação.
- Depois do susto, não fica trilha do que foi conferido, por quem e com qual veredito.

Soluções comparadas:

| Solução | Como ataca a oportunidade | Custo e risco | Decisão |
|---|---|---|---|
| Verificação por sinais nomeados com peso, fila por empresa e trilha encadeada por hash | Dá veredito de golpe provável, suspeita ou sem sinais, sem acessar o link e sem prometer verdade | Análise por sinais não consulta a prefeitura; limite declarado e guarda acima | Adotada: decide rápido onde a dor acontece, que é antes do Pix |
| Consultar a prefeitura automaticamente para confirmar cada cobrança | Resposta oficial em vez de sinal | Cada município tem canal próprio, sem API única; automação frágil e promessa que o produto declara não fazer | Descartada: inviável como regra geral e contrária ao limite honesto documentado |
| Bloquear o pagamento no banco quando o beneficiário não é a prefeitura | Impede a perda no ato | Depende do banco, chega depois da decisão da vítima e não ensina o sinal | Descartada como rota deste produto: defesa válida de outra camada, fora do escopo de verificação |
| Cartilha educativa sobre o golpe, sem ferramenta | Ensina os sinais uma vez | Na hora da ameaça, ninguém relê cartilha; sem fila nem trilha para o contador | Descartada como rota única: educação ajuda, mas não confere a cobrança concreta |

Teste de suposição da próxima evolução (banco com isolamento por tenant em produção, hoje o servidor guarda estado em memória): hipótese declarada de que escritório com várias empresas precisa da fila e da trilha sobrevivendo ao reinício para confiar o uso diário ao produto. Método barato antes de construir: acompanhar um escritório piloto usando a demonstração e registrar quantas conferências ele refaz por perda de estado e quantas vezes pede o histórico. Limiar declarado antes, como hipótese e não como fato: só priorizar o banco antes de qualquer sinal novo se a perda de estado fizer o piloto refazer conferência ou abandonar a fila em uma semana de uso. Sem esse sinal, sinal novo de golpe vale mais.

## Classificação de Kano das funcionalidades (ESP-01, baseline A158)

Método de Kano e outros (1984): cada funcionalidade é classificada pelo efeito assimétrico de presença e ausência sobre a satisfação. Origem desta classificação: hipótese registrada com evidência do uso documentado no README, sem amostra de PMEs ou contadores; por isso nenhum coeficiente de satisfação ou de insatisfação é afirmado. Quando houver amostra, aplica-se o par de perguntas funcional e disfuncional e registram-se os coeficientes.

| Funcionalidade | Situação | Classe | Justificativa |
|---|---|---|---|
| Veredito com sinais nomeados e peso, sem prometer cobrança verdadeira | Existente | Obrigatória | Veredito sem sinal não sustenta a decisão, e prometer verdade criaria o dano que o produto evita |
| Link informado nunca acessado e nunca clicável | Existente | Obrigatória | Clicar no link do golpe dentro da ferramenta de proteção reprova o produto inteiro |
| Conferência de CNPJ por dígito verificador e do beneficiário do Pix | Existente | Desempenho | Quanto mais sinais duros conferidos, mais firme o veredito; valor proporcional à cobertura de sinais |
| Fila de conferências por empresa com deduplicação | Existente | Atrativa | A PME espera conferir uma cobrança; o contador descobre que a mesma cobrança repetida não vira trabalho repetido |
| Trilha de auditoria encadeada por hash e exportação do tenant | Existente | Desempenho | Quanto mais completa a trilha, mais fácil prestar conta ao cliente do escritório |
| Isolamento entre tenants imposto no servidor | Existente | Obrigatória | Empresa de um escritório aparecendo para outro é vazamento inaceitável, mesmo em demonstração |
| Banco com isolamento por tenant e HTTPS em produção | Candidata | Obrigatória | Sem persistência, fila e trilha somem no reinício; incompleta, reprova o uso real em produção, conforme o teste de suposição acima |
| Novos sinais de golpe conforme casos publicados | Candidata | Desempenho | Cada sinal real coberto melhora o veredito; entra com fonte e data, como o caso de Barbacena |
| Alerta ao contador quando cobrança nova entra na fila | Candidata | Atrativa | Agrada quem confere para vários clientes, sem ser esperado de um verificador |
| Pagamento do alvará dentro do produto | Candidata | Reversa | O produto declara não pagar; pagar aqui mistura verificação com dinheiro e cria o risco que ele existe para evitar; fora sem justificativa registrada |
| Tema visual por escritório | Candidata | Indiferente | Não muda sinal, veredito nem fila; fora do plano sem justificativa registrada |

Regra de decisão: funcionalidade obrigatória incompleta reprova o lançamento, mesmo com atrativas prontas. Indiferente e reversa não entram sem justificativa registrada neste documento.
