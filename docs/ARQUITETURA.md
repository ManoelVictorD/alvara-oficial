# Arquitetura

Núcleo puro em `src/lib/alvara.js` com análise, fila, auditoria e LGPD. Interface em `src/main.js` roda a mesma lógica no navegador com dados fictícios. Servidor em `src/server.mjs` impõe autenticação, papel e isolamento por tenant. Sem dependência de runtime, sem chamada externa e sem acesso ao link informado.
