# Amigo Secreto

Projeto para sorteio de amigo secreto online.

## Deploy

Push na `main` roda `.github/workflows/deploy.yml`: testa (`node --test tests/core.test.js`) e publica `index.html`, `verify/` e `assets/` no Cloudflare Pages (projeto `amigosecreto`), servido em https://amigosecreto.glbessa.dev. Secret necessário: `CLOUDFLARE_API_TOKEN` (token com Pages Write).
