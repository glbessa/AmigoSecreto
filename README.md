# Amigo Secreto

Projeto para sorteio de amigo secreto online.

## Deploy

Push na `main` roda `.github/workflows/deploy.yml`: testa (`node --test tests/*.test.js`), acrescenta `?v=<hash do conteúdo>` aos `.js` e `.css` nos HTML de `dist/` (`scripts/version-assets.js`, o código-fonte fica sem `?v=`) e publica `index.html`, `verify/` e `assets/` no Cloudflare Pages (projeto `amigosecreto`), servido em https://amigosecreto.glbessa.dev. Secret necessário: `CLOUDFLARE_API_TOKEN` (token com Pages Write).

## Preview de link (Open Graph)

`index.html` e `verify/index.html` têm as tags `og:*`/`twitter:*` (o WhatsApp não executa JS). As imagens 1200x630 `assets/og-home.png` e `assets/og-verify.png` saem de `scripts/og/og.html` (`?v=home` ou `?v=verify`): sirva a raiz do repo, abra a página numa janela 1200x630 e salve a captura em `assets/`. O preview do `verify` é genérico e nunca revela o nome (ele só existe no `?token`). `tests/og.test.js` confere tags, tamanho e peso das imagens. Depois de trocar uma imagem, o WhatsApp pode manter a antiga em cache por um tempo: renomeie o arquivo (e as tags) para forçar.
