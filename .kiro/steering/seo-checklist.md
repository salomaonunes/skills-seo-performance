---
inclusion: manual
---

<!-- Steering manual: chame no chat com #seo-checklist. Arquivos de apoio em .kiro/skills/seo-checklist/. Origem: Agent Skill 'seo-checklist' (CC-BY-4.0), ver README do pacote. -->

> **Quando usar:** Checklist de QA técnico de SEO antes de publicar página, rota ou template novo ou alterado em qualquer site: canonical (barra final, diretório duplicado, subdiretório removido, domínio de produção), hreflang, dados estruturados (BreadcrumbList com item, FAQPage), um H1 sem saltos de heading, status HTTP/redirects e robots/sitemap. Traz um snippet de console e um runner sem navegador (Node + jsdom), e grava o resultado num formato curto pra colar no PR ou no ticket. Use when a tarefa criar ou alterar página, rota, template, meta de SEO (title, description, robots, canonical, hreflang), schema/JSON-LD, breadcrumb, FAQ, heading, redirect, sitemap ou robots, reaplicar um componente em outro país/domínio, testar (QA) uma tarefa assim num preview, ou o usuário pedir checklist/QA de SEO técnico.

# Checklist de SEO técnico

Pega antes do deploy os erros de SEO técnico que costumam só aparecer no Search Console semanas
depois: canonical errada, hreflang apontando pra URL não canônica, breadcrumb sem `item`, FAQ que
sumiu num país, H1 duplicado, redirect em cadeia, página noindex no sitemap.

Regras específicas de um projeto (onde fica o `Head`, como os redirects são cadastrados, quais
domínios existem) ficam no `CLAUDE.md`/README dele ou numa skill de perfil `<projeto>-seo-checklist`;
se existir, carregue junto. Aqui só o padrão genérico.

## Quando aplicar

- página ou rota nova;
- template novo ou alterado;
- mudança na meta de SEO (title, description, robots, canonical, hreflang);
- dados estruturados (JSON-LD);
- mudança em rotas, redirects, sitemap ou robots;
- componente que renderiza H1, breadcrumb ou FAQ;
- componente ou template reaplicado em outro país, idioma ou domínio.

N/A, com motivo registrado: mudança só de estilo, de preço ou de texto que não toca heading, meta
ou schema. Script de tag (analytics, consentimento, GTM) no `<head>` não é gatilho.

## Processo

1. **Desenvolvimento, antes do PR:** rode os seis itens no ambiente local ou no preview, marque N/A
   o que não se aplica (com motivo) e grave o resultado (seção Resultado).
2. **QA da tarefa:** confira no preview com o snippet e com o Rich Results Test em modo "Código"
   (colando o HTML), porque o Google não acessa preview atrás de VPN ou login.
3. **Depois do deploy:** código-fonte da página em produção e inspeção de URL no Search Console.

**Reaplicar em outro país ou domínio:** rode o checklist em cada país/domínio onde o componente
passa a rodar, não só no primeiro. É o erro que mais se repete: o bug corrigido num país volta no
outro.

## Itens

1. [Canonical](.kiro/skills/seo-checklist/references/checklist.md#1-canonical): barra final, diretório duplicado, subdiretório removido, domínio de produção.
2. [Hreflang](.kiro/skills/seo-checklist/references/checklist.md#2-hreflang): alternates só com páginas existentes, URL canônica em cada país, relação recíproca, `x-default`.
3. [Dados estruturados](.kiro/skills/seo-checklist/references/checklist.md#3-dados-estruturados-schema): JSON válido, BreadcrumbList com `item`, FAQPage igual ao visível, URLs de produção.
4. [Headings](.kiro/skills/seo-checklist/references/checklist.md#4-headings): um H1, sem saltos de nível, conteúdo de SEO no HTML inicial.
5. [Status HTTP e redirects](.kiro/skills/seo-checklist/references/checklist.md#5-status-http-e-redirects): 200 na URL nova, 301 sem cadeia, sem 404 em link interno.
6. [Robots e sitemap](.kiro/skills/seo-checklist/references/checklist.md#6-robots-e-sitemap): meta robots, `X-Robots-Tag`, robots.txt, sitemap sem páginas noindex.

## Como rodar

**a) Console do DevTools.** Defina os hosts de produção e cole `.kiro/skills/seo-checklist/references/seo-snippet.js` no
console da aba da página (preview ou produção):

```js
window.SEO_PROD_HOSTS = ['www.exemplo.com', 'www.exemplo.com.br'];
```

Ele imprime uma tabela com ✅ (ok), ❌ (erro) e ⚠️ (atenção). Sem `SEO_PROD_HOSTS`, o host da
canonical e das URLs do schema só gera aviso.

**b) Sem navegador.** Node 18+ e um jsdom (`npm i -D jsdom` ou qualquer `node_modules/jsdom`):

```bash
JSDOM_PATH=/caminho/node_modules/jsdom node .kiro/skills/seo-checklist/references/seo-check.cjs https://www.exemplo.com/pagina --prod-host www.exemplo.com
JSDOM_PATH=/caminho/node_modules/jsdom node .kiro/skills/seo-checklist/references/seo-check.cjs build/pagina.html --url https://www.exemplo.com/pagina --prod-host www.exemplo.com
```

O runner baixa o HTML (ou lê o arquivo) e roda o mesmo snippet num jsdom, sem executar os scripts
da página e sem os `noscript`. Com arquivo e sem `--url`, canonical e hreflang são comparados com
`http://localhost/`, então passe `--url`. Conteúdo que só aparece depois do JavaScript não está no
HTML baixado. O exit é 0 mesmo com ❌ (o código só indica falha de execução): leia a tabela.

**c) Status e redirects.** Use GET, não HEAD (alguns servidores e CDNs respondem 405 ou outra
coisa pra HEAD):

```bash
curl -s -o /dev/null -D - <URL>
curl -s -o /dev/null -L -w '%{http_code} %{num_redirects} %{url_effective}\n' <URL>
```

Validação oficial: Rich Results Test (https://search.google.com/test/rich-results) e
https://validator.schema.org.

## Resultado

Grave o resultado num arquivo da tarefa (ex.: `<CHAVE>-seo.md` na pasta de checklists do projeto)
e reescreva o arquivo inteiro a cada rodada, neste formato (sem tabelas, pra colar em PR e ticket):

```
**SEO técnico** (checklist seo-checklist, <ambiente: local|preview|produção>, <dd/mm/aaaa>)
Páginas: <URL 1>, <URL 2>
- Canonical: ✅ | ❌ <o que falhou> | N/A (<motivo>)
- Hreflang: ...
- Dados estruturados: ...
- Headings: ...
- Status HTTP e redirects: ...
- Robots e sitemap: ...
```

Quando não se aplica, uma linha só: `**SEO técnico**: N/A (<motivo>)`.

Exceção decidida (ex.: canonical de uma variação apontando pra página oficial): grave como
`✅ (exceção: <motivo>, decidido por <quem>)`. ❌ real não vai para o PR sem correção ou sem essa
decisão registrada. Rodou antes de um commit novo? Rode de novo.

## Regras

- Não substitui o Rich Results Test nem a inspeção de URL no Search Console.
- Conteúdo que só aparece no cliente (lazy load, render só no cliente) não está no HTML que o
  snippet lê. Para isso use a área "SEO de renderização" da skill `web-vitals`, se estiver
  instalada.
- Achado fora do escopo da tarefa: reporte, não corrija.
- O snippet só conta as perguntas do FAQPage: confira à mão se perguntas e respostas batem com o
  texto visível.
- No runner (jsdom), CSS externo não é carregado: heading oculto por classe pode gerar "pula nível"
  falso. Confirme no navegador.
