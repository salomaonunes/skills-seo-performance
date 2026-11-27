# Área: SEO de renderização (conteúdo no HTML inicial)

O Google indexa melhor o que vem no **HTML que o servidor manda**. O que só aparece depois do
JavaScript pode nem ser lido (o teste ao vivo do Search Console mostra só o topo).

## Medir

1. HTML que o crawler recebe: `curl -sL -A 'Mozilla/5.0 (compatible; Googlebot/2.1)' <url> -o pagina.html`
   (produção) ou o arquivo do build local; depois `html-audit.py pagina.html`:
   - **palavras** de texto (sem script/style) — compare com o texto visível da página;
   - **placeholders de lazy load** (`lazyload-placeholder` do react-lazyload e afins) — cada um é
     um bloco que não está no HTML;
   - presença de frases de cada bloco (passe `--expect "frase 1" "frase 2"`).
2. Bloco a bloco: pegue uma frase de cada seção no conteúdo do projeto e confira no HTML.
3. Depois da publicação: Search Console > Inspeção de URL > Testar URL ativa > Ver página testada >
   HTML (feito por quem tem acesso; deixe no passo a passo de teste).

## Causas comuns e correções

- **Wrapper de lazy load de seção** (ex.: `react-lazyload` `<LazyLoad>`): no SSR/export estático ele
  renderiza só um placeholder vazio. Tirar o wrapper de seções com texto; manter lazy só em
  imagem/ícone/vídeo (ou `loading="lazy"` nativo).
- **Code split ≠ lazy load**: pra manter o JS fora do bundle inicial **e** o texto no HTML, use
  import dinâmico com SSR ligado (Next: `dynamic(() => import(...), { ssr: true })`).
- **Lista montada em efeito** (`useState([])` + `useEffect` que preenche): o HTML sai vazio.
  Calcule no render (`useMemo`/estado inicial) a partir das props.
- **Gating por viewport/montagem** (`useViewport`, `isMounted`, `typeof window`): no servidor o valor
  é nulo/falso e o conteúdo some. Use CSS (media query) pra variar layout, não JS.
- **Acordeão/aba que só monta o conteúdo aberto**: deixe as respostas no DOM e alterne por CSS.
  FAQ: confira também os dados estruturados (`FAQPage` em JSON-LD) e se eles batem com o texto.
- **Carrossel**: SSR do slider repete o texto (slides + clones). É aceitável (layout responsivo
  comum); montar só no client tira do HTML e pode gerar CLS (ver `cls.md`).

## Trocas a avisar

Mais conteúdo no HTML = mais DOM (o alerta "DOM excessivo" do Lighthouse volta), HTML maior (FCP/LCP
de laboratório um pouco piores) e mais hidratação (TBT). Meça (ver `SKILL.md`) e registre como
decisão de produto; se alguém tinha reduzido o DOM antes com lazy load, cite a tarefa anterior pra
ninguém "corrigir" de volta.

Caso real (site institucional com export estático): página de registro de domínio 454 → 3.080 palavras no HTML
tirando 7 wrappers de lazy load e a lista em `useEffect`; DOM 510 → ~1.540; FCP/LCP de laboratório
+150/+300 ms; TBT e CLS sem piora.
