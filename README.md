# Skills de SEO técnico e performance web

Quatro skills pra agentes de código (Claude Code e Kiro), independentes de projeto:

| Skill | O que faz |
|---|---|
| `web-vitals` | Diagnostica e mede Core Web Vitals e SEO de renderização: CLS, LCP/FCP, INP/TBT, peso (DOM, JSON, bundle), dado de campo (CrUX) e regressão. Mede antes e depois com build de produção, gzip e Lighthouse com mediana. |
| `seo-checklist` | QA técnico de SEO antes de publicar: canonical, hreflang, dados estruturados, headings, status/redirects, robots/sitemap. Inclui um snippet de console e um runner Node sem navegador. |
| `image-optimize` | Exporta imagens em 2x, com dimensões pares, em AVIF/WebP, e valida que a transparência não se perdeu. |
| `video-optimize` | Converte vídeo curto (hero, loop de seção) em webm VP9 + mp4 H.264 sem áudio, com a capa do 1º quadro em AVIF e o markup do `<video>`. |

## Estrutura

```
.claude/skills/<skill>/SKILL.md + references/     → formato Agent Skills (Claude Code)
.kiro/steering/<skill>.md                         → steering manual do Kiro
.kiro/skills/<skill>/references/                  → scripts e guias que o steering cita
```

## Instalação

**Claude Code**
- Num projeto: copie `.claude/skills/<skill>` pra `<projeto>/.claude/skills/`.
- Pra todos os projetos: copie pra `~/.claude/skills/`.

As skills carregam sozinhas quando a tarefa bate com a `description` (ou chame `/web-vitals`, `/seo-checklist`...).

**Kiro**
- Copie a pasta `.kiro/` pra raiz do projeto (ela junta com uma `.kiro/` que já exista).
- No chat, chame `#web-vitals`, `#seo-checklist`, `#image-optimize` ou `#video-optimize`.
- Os steerings usam `inclusion: manual`, então não pesam no contexto de toda conversa.
- Os caminhos dos arquivos de apoio são relativos à raiz do projeto (`.kiro/skills/...`). Por isso, instale por projeto, não em `~/.kiro/steering`.

**Dependências:**
- `seo-checklist`: Node 18+ e jsdom (`npm i -D jsdom`) pro runner.
- `web-vitals`: Chrome, Lighthouse e Python 3.
- `image-optimize`: Python 3, Pillow (com WebP) e `avifenc`/`avifdec` (libavif).
- `video-optimize`: `ffmpeg`/`ffprobe` com libx264 e libvpx-vp9, e Python 3.

## Uso rápido do seo-checklist

```bash
# Sem navegador (troque os hosts pelos do seu site)
JSDOM_PATH=./node_modules/jsdom node .claude/skills/seo-checklist/references/seo-check.cjs \
  https://www.exemplo.com/pagina --prod-host www.exemplo.com

# No DevTools: defina os hosts e cole references/seo-snippet.js
window.SEO_PROD_HOSTS = ['www.exemplo.com'];
```
