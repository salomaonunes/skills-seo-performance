# Área: LCP e FCP (maior e primeiro conteúdo)

## Medir

- `lighthouse-compare.sh` (mediana, terceiros bloqueados) no build de produção servido com gzip.
- No JSON do Lighthouse: `largest-contentful-paint-element` diz **qual** é o elemento LCP (imagem do
  hero, título, bloco de texto). Corrija pensando nele.
- Em produção, o elemento e o tempo de campo vêm do PageSpeed (ver `field.md`).

## Causas comuns e correções

- **Imagem do hero sem prioridade**: `<img fetchpriority="high" loading="eager" width height>`,
  `<link rel="preload" as="image">` com `imagesrcset`/`media` batendo com o `<picture>`. Nunca
  `loading="lazy"` no LCP.
- **Imagem trocada por JS conforme o viewport** (hook de viewport/media query no client): no SSR o
  valor é nulo, então o preload/`src` sempre aponta pra versão desktop. Use `<picture><source media>`
  (nativo) e gere o preload pelo conteúdo da página, não por hook.
- **Fonte web no texto LCP**: `font-display: swap`/`optional`, preload só da fonte do título.
- **CSS/JS bloqueante** antes do hero: adie scripts de terceiros, divida o bundle (ver `inp.md`).
- **HTML pesado** (JSON de dados embutido, CSS inline, conteúdo duplicado): cada KB a mais atrasa
  FCP/LCP em rede lenta; ver `weight.md`. Meça com gzip (o servidor de verdade comprime).
- **TTFB**: em site estático, depende de CDN/cache; fora do código do front.

## Pegadinhas

- Servidor sem compressão (ex.: `python -m http.server`) infla FCP/LCP de páginas com HTML maior:
  use `serve-gzip.py`.
- Diferença pequena (< ~100 ms) entre rodadas é ruído; compare medianas.
