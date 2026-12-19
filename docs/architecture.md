# Architecture

Pure core in `src/lib/alvara.js`, browser demo in `src/main.js`, local SaaS server in `src/server.mjs`. State is in memory in this delivery. Production needs a database with tenant isolation, HTTPS and environment passwords. The informed link is never fetched.
