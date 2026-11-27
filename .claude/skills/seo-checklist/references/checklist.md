# Detalhamento dos itens do checklist de SEO

Cada item tem o que conferir e como conferir. Onde fica cada coisa no código depende do projeto:
anote isso no `CLAUDE.md`/README do projeto (ou numa skill de perfil), não aqui.

Comandos: `references/seo-snippet.js` (console) e `references/seo-check.cjs` (sem navegador). Ver
"Como rodar" no SKILL.md.

## 1. Canonical

**O que conferir**

- [ ] Existe exatamente um `<link rel="canonical">`.
- [ ] A URL é absoluta, em https, no domínio de produção do país/idioma. Nunca preview, homolog,
      bucket, IP ou localhost.
- [ ] Em página indexável, a canonical é autorreferente (mesmo caminho da URL acessada). Exceção só
      quando for deliberada (variação ou landing page apontando para a oficial).
- [ ] A barra final é igual à forma oficial da URL, a que responde 200 sem redirect.
- [ ] Não há diretório duplicado (ex.: `/blog/blog/`).
- [ ] Não há subdiretório removido. Exemplo errado: a página `https://www.exemplo.com/blog/erro-404/`
      com canonical `https://www.exemplo.com/erro-404/`.
- [ ] O caminho (barra final e segmentos) segue a mesma regra em todos os países; só o host muda.

Nas exceções deliberadas, o ❌ `Canonical x caminho` ou `Canonical sem segmento` do snippet é
esperado e vira ✅ com "(exceção: <motivo>, decidido por <quem>)" no resultado.

**Como conferir**

- Snippet (console ou `seo-check.cjs`), no preview e em produção.
- Forma oficial com e sem barra, com GET: `curl -s -o /dev/null -D - <URL>` nas duas versões. Uma
  deve dar 200 e a outra 301 pra ela.
- Inspeção de URL no Search Console, na página em produção ("canônica escolhida pelo Google").

**Onde costuma quebrar:** a canonical montada com a URL base do ambiente (sai com o host do preview
ou de homolog), com o caminho bruto do CMS (perde ou repete segmento) ou com uma regra de barra final
diferente da do servidor.

## 2. Hreflang

**O que conferir**

- [ ] Hreflang só existe quando a página existe em mais de um país/idioma.
- [ ] A lista inclui a própria página.
- [ ] Cada alternate aponta para uma URL que responde 200 e que é a canonical no outro país. Hreflang
      apontando para URL não canônica (com barra a mais, com redirect) gera conflito.
- [ ] A relação é recíproca: a página do país B também lista a do país A.
- [ ] Os códigos seguem ISO 639-1 + ISO 3166-1 (`pt-br`, `es-mx`, `en-us`...).
- [ ] Há `x-default`, ou o registro diz por que não há.

**Como conferir**

- Snippet: mostra a lista hreflang → href e avisa se a própria página não está nela.
- Para cada alternate, `curl -s -o /dev/null -D - <URL>` tem que responder 200 (não 301).
- Novo país/idioma no site: confira se o mapa de códigos do projeto tem entrada pra ele. Código
  faltando costuma sair como `undefined/<caminho>`.

## 3. Dados estruturados (schema)

**O que conferir**

- [ ] Todo `<script type="application/ld+json">` é JSON válido.
- [ ] Sem erros nos tipos presentes no Rich Results Test e no validator.schema.org.
- [ ] BreadcrumbList: todo `ListItem` tem `position`, `name` e `item` com URL absoluta canônica,
      inclusive os níveis intermediários. Nunca só `@id`. Só o último item pode omitir `item`.
- [ ] FAQPage: perguntas e respostas iguais ao conteúdo visível, e o bloco existe em todos os
      países/idiomas onde o template roda (um campo renomeado no CMS faz o FAQ sumir sem erro).
- [ ] As URLs dentro do schema (`item`, `url`, `@id`) apontam para o domínio de produção.

**Como conferir**

- Snippet: valida o JSON, lista os tipos, confere o breadcrumb e as URLs do schema.
- Rich Results Test em modo "Código" no preview (cole o HTML); por URL depois do deploy.

## 4. Headings

**O que conferir**

- [ ] Exatamente um `<h1>` no HTML (o snippet e o `curl` contam os ocultos também).
- [ ] Sem pular nível (ex.: H2 direto para H4).
- [ ] Heading não é usado só para dar estilo.
- [ ] O conteúdo de SEO está no HTML inicial. Componente renderizado só no cliente (lazy load,
      import dinâmico sem SSR, lista que aparece depois de um `useEffect`) some do HTML.

**Como conferir**

- Snippet: conta os `<h1>` e lista os saltos de nível, ignorando heading oculto (`hidden`,
  `aria-hidden="true"`, `display:none`, `visibility:hidden`, no próprio ou num ancestral).
- Desligue o JavaScript no DevTools (ou veja o código-fonte) e confira se H1 e texto de SEO aparecem.

## 5. Status HTTP e redirects

**O que conferir**

- [ ] URL nova responde 200.
- [ ] URL renomeada ou removida tem 301 para a nova, sem cadeia (um salto só, direto pro destino
      final).
- [ ] Links internos novos não dão 404.

**Como conferir**

- `curl -s -o /dev/null -D - <URL>` (GET).
- Cadeia: `curl -s -o /dev/null -L -w '%{http_code} %{num_redirects} %{url_effective}\n' <URL>`
  (código final, número de saltos e URL final). Um salto só:
  `curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' <URL>`.
- Redirect feito na borda (CDN, worker, regra do servidor) normalmente só vale depois do deploy:
  diga isso no resultado em vez de marcar ❌ no preview.

## 6. Robots e sitemap

**O que conferir**

- [ ] `<meta name="robots">` é `index,follow` (ou ausente) em página que deve indexar.
- [ ] `noindex` só de propósito: landing de mídia paga, afiliado, passo de checkout, fluxo interno,
      busca interna.
- [ ] Não há `X-Robots-Tag: noindex` no header de página indexável.
- [ ] O `robots.txt` não bloqueia o caminho da página.
- [ ] O sitemap inclui a página indexável e exclui as noindex, as removidas e as origens de redirect.

**Como conferir**

- Snippet: meta robots.
- `curl -s -o /dev/null -D - <URL>` para o header `X-Robots-Tag`.
- `https://<domínio>/robots.txt` e `https://<domínio>/sitemap.xml` (ou o índice de sitemaps).
