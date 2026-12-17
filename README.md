# Amigo Secreto

Projeto para sorteio de amigo secreto online.

## Deploy

Push na `main` roda `.github/workflows/deploy.yml`: testa (`node --test tests/*.test.js`), acrescenta `?v=<hash do conteúdo>` aos `.js` e `.css` nos HTML de `dist/` (`scripts/version-assets.js`, o código-fonte fica sem `?v=`) e publica `index.html`, `verify/` e `assets/` no Cloudflare Pages (projeto `amigosecreto`), servido em https://amigosecreto.glbessa.dev. Secret necessário: `CLOUDFLARE_API_TOKEN` (token com Pages Write).

## Preview de link (Open Graph)

`index.html` e `verify/index.html` têm as tags `og:*`/`twitter:*` (o WhatsApp não executa JS). As imagens 1200x630 `assets/og-home.png` e `assets/og-verify.png` saem de `scripts/og/og.html` (`?v=home` ou `?v=verify`): sirva a raiz do repo, abra a página numa janela 1200x630 e salve a captura em `assets/`. O preview do `verify` é genérico e nunca revela o nome (ele só existe no `?token`). `tests/og.test.js` confere tags, tamanho e peso das imagens. Depois de trocar uma imagem, o WhatsApp pode manter a antiga em cache por um tempo: renomeie o arquivo (e as tags) para forçar.

## Sorteios salvos

A pessoa pode salvar vários sorteios com nome. Ficam só no `localStorage` do navegador (chave `amigosecreto:v1`), com a lista de participantes e, se já sorteado, os pares; os links são regenerados dos pares, então abrir um sorteio salvo devolve os mesmos links. Mesmo nome atualiza o sorteio aberto, nome diferente salva uma cópia, nome de outro sorteio pede "Substituir". Abrir/novo por cima de alterações não salvas, excluir e sortear de novo um sorteio já sorteado pedem um segundo toque. Sem `localStorage` (modo privado) o app funciona e só o salvar fica desabilitado. A lógica fica em `assets/js/storage.js` (testada em `tests/storage.test.js` com um storage falso); JSON ilegível é copiado para `amigosecreto:v1:corrupt` antes de ser sobrescrito. `tests/contrast.test.js` garante contraste AA nos pares de cor.
