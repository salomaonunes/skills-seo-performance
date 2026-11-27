---
inclusion: manual
---

<!-- Steering manual: chame no chat com #web-vitals. Arquivos de apoio em .kiro/skills/web-vitals/. Origem: Agent Skill 'web-vitals' (CC-BY-4.0), ver README do pacote. -->

> **Quando usar:** Métricas do Google numa skill só (antes chamada cls-debug): diagnostica a área e carrega só o guia dela: SEO de renderização (conteúdo no HTML inicial, lazy load que esconde texto, dados estruturados, Search Console), CLS, LCP/FCP, INP/TBT, peso (DOM, JSON, bundle, imagens), dado de campo (CrUX) e regressão (campo primeiro, degrau na série do WebPageTest de produção, TBT por origem do script, tags de deploy e GTM). Segue a ordem de fontes campo > WebPageTest de produção > laboratório local (só pra comparar versões do nosso código); mede antes e depois com build de produção, gzip, Lighthouse com mediana e terceiros bloqueados. Use when a tarefa falar de Core Web Vitals, CLS, LCP, INP, TBT, FCP, Lighthouse, PageSpeed, WebPageTest, Search Console, SEO técnico, indexação, 'o Google só lê o topo', salto de layout, DOM excessivo, métrica que piorou depois de um deploy ou com o tempo, comparar versões, script de terceiro ou tag do GTM pesando, ou quando uma mudança mexer em renderização, SSR, lazy load, imagens ou scripts (nesse caso, ofereça).

# Métricas do Google (Web Vitals e SEO técnico)

Uma skill, várias áreas. Leia **este arquivo** e depois **só o guia da área** que a tarefa pede
(`.kiro/skills/web-vitals/references/<área>.md`). Mais de uma área em jogo (ex.: tirar lazy load mexe em SEO, LCP e INP):
leia cada guia quando chegar nele.

Projetos ou times com regras próprias podem ter uma skill de perfil `<projeto>-web-vitals` (ex.:
com o painel de WebPageTest de produção e a comparação de versões no deploy); se estiver
instalada, carregue junto.

| Área | Guia | Quando |
|---|---|---|
| SEO de renderização | [`.kiro/skills/web-vitals/references/seo-render.md`](.kiro/skills/web-vitals/references/seo-render.md) | conteúdo que não está no HTML inicial, Search Console lendo pouco, dados estruturados |
| CLS | [`.kiro/skills/web-vitals/references/cls.md`](.kiro/skills/web-vitals/references/cls.md) | salto de layout, CLS alto, elemento que muda de lugar/altura ao carregar |
| LCP/FCP | [`.kiro/skills/web-vitals/references/lcp.md`](.kiro/skills/web-vitals/references/lcp.md) | maior conteúdo ou primeiro conteúdo lento, hero, imagens, fontes, HTML pesado |
| INP/TBT | [`.kiro/skills/web-vitals/references/inp.md`](.kiro/skills/web-vitals/references/inp.md) | interação lenta, TBT alto, JS demais, terceiros |
| Peso | [`.kiro/skills/web-vitals/references/weight.md`](.kiro/skills/web-vitals/references/weight.md) | DOM excessivo, HTML/JSON/bundle grande |
| Regressão | seção "Regressão" abaixo (+ [`wpt-compare.py`](.kiro/skills/web-vitals/references/wpt-compare.py)) | métrica que piorou com o tempo ou depois de um deploy, melhorias que não mudaram o número, comparar waterfall de duas datas |
| Campo (usuários reais) | [`.kiro/skills/web-vitals/references/field.md`](.kiro/skills/web-vitals/references/field.md) | linha de base e confirmação depois de publicar (coleta pelo PSI só quando oferecida); histórico no CrUX Vis é o 1º passo de uma regressão |

## De onde vem cada número (use nesta ordem)

Antes de afirmar algo, saiba de qual fonte o número veio e o que ela mede. Tirar veredito da fonte
errada faz a conclusão ir e voltar.

1. **Campo (usuários reais, CrUX)**: LCP, **INP** e CLS no p75 de 28 dias, mobile e desktop
   separados. É o que o Google usa como Core Web Vitals e o que diz se o problema é real.
   **TBT não é Core Web Vital**: é a aproximação de laboratório do INP.
2. **WebPageTest de produção** (série agendada; ex.: num painel Grafana do time): site real,
   terceiros reais, normalmente **1 execução por teste**. Serve pra achar a data de uma mudança
   (mediana de vários dias) e pra **atribuir o TBT por origem** do script ("Main Thread Blocking
   Time by Script Origin", `vitals.php` do teste): é a fatia real de cada um (nosso código, GTM, pixel...). CPU por arquivo (`wpt-compare.py`) é detalhe,
   não a fatia do TBT.
3. **Laboratório local** (build de produção + Lighthouse): só **compara versões do nosso código**
   entre si (mesma máquina, terceiros bloqueados). Não mede valor absoluto, não mede nem inocenta
   terceiros (tags com condição de domínio não disparam no `localhost`), e o TBT dele (celular
   simulado) esconde trabalho: olhe **trabalho da thread principal** e **CPU do nosso JS**.

Nota do Lighthouse (Performance, v10+): TBT 30%, LCP 25%, CLS 25%, FCP 10%, Speed Index 10%. Dá pra
subir a nota atacando LCP/FCP mesmo com TBT alto; e nota de laboratório não é ranking.

Em toda entrega, marque cada afirmação como **medido** (fonte e número), **estimado** (de onde
vem a conta) ou **hipótese** (o que confirmaria). Hipótese não vira veredito sem o dado da fonte
certa.

## Fluxo

1. **Diagnóstico**: qual métrica e qual página/variação (país, mobile/desktop, flag). Confira no
   campo se os usuários reais estão mal nessa métrica. Se ela **piorou com o tempo** (ou melhorias
   não mudaram o número), siga "Regressão" abaixo antes de corrigir.
2. **Medir antes** (laboratório local, versão atual), só pra comparar com o depois:
   - build de **produção** (dev server não serve; se o projeto tiver script de build local, use-o)
     servido com [`serve-gzip.py`](.kiro/skills/web-vitals/references/serve-gzip.py) `<porta> <pasta-do-build>`;
   - [`lighthouse-compare.sh`](.kiro/skills/web-vitals/references/lighthouse-compare.sh) `<saída> 7 <caminho> antes:<porta> depois:<porta>`
     (mediana, terceiros bloqueados); olhe também trabalho da thread principal e CPU do nosso JS
     no JSON, não só o TBT;
   - [`html-audit.py`](.kiro/skills/web-vitals/references/html-audit.py) `<arquivo.html> [<arquivo2.html>]`: palavras,
     placeholders de lazy load, elementos, peso (HTML, CSS inline, JSON de dados) cru e gzip;
   - CLS em carga real: [`cls-puppeteer.cjs`](.kiro/skills/web-vitals/references/cls-puppeteer.cjs) (ver `cls.md`).
3. **Corrigir** pelo guia da área. Correção que troca uma métrica por outra (ex.: mais conteúdo no
   HTML = mais DOM) é decisão de produto: registre e avise quem pediu.
4. **Medir depois** com os mesmos comandos, nas mesmas variações (todos os países/breakpoints que o
   código atinge).
5. **Entregar** a tabela antes x depois e o que só se valida em produção: WebPageTest nos dias
   depois do deploy (com a atribuição por origem) e campo após ~28 dias.

## Regressão (métrica que piorou com o tempo)

Ache a causa **antes** de abrir ou fazer tarefa de melhoria, nesta ordem, anotando cada resposta com
a fonte:

1. **É real?** Histórico do CrUX ([`field.md`](.kiro/skills/web-vitals/references/field.md), "Histórico"), mobile e
   desktop. Campo bom = problema de nota de laboratório: diga isso e deixe a pessoa priorizar.
2. **Quando?** Série do WebPageTest de produção com mediana, período largo (90-120 dias). Anote
   qual métrica subiu, em que dia e o que não mudou junto (TBT sem FCP/LCP → JS/terceiros; FCP/LCP
   → HTML/CSS/fonte/imagem/servidor). Degrau = mudança; subida gradual = conteúdo, terceiro ou
   público. Compare só janelas curtas em volta de cada degrau (2-3 testes de cada lado).
3. **De quem?** TBT por origem do script nos testes de antes e de depois; só então o detalhe por
   arquivo/host com [`wpt-compare.py`](.kiro/skills/web-vitals/references/wpt-compare.py) (CPU por host não é a fatia do
   TBT). Peso de um terceiro só se confirma com o WebPageTest de produção com ele bloqueado.
4. **O que mudou?** Tags e merges na data (`git for-each-ref --sort=creatordate refs/tags`,
   `git log --merges --first-parent`) e o histórico de versões do GTM. Hash dos chunks
   (`_app-<hash>.js`) diz em qual versão rodou cada teste. Script de outro time: entregue pro dono
   com o número, não mexa.
5. **Confirmar o nosso código** no laboratório local, comparando as duas versões vizinhas (build de
   produção de cada uma + `lighthouse-compare.sh`). Não confirma nem descarta terceiros.
6. **Entregar**: campo, data do degrau, fatia de cada origem antes x depois, causa marcada como
   medido/estimado/hipótese e recomendação por dono. Sem causa achada, diga isso.

## Regras gerais

- Laboratório é comparação relativa (mesma máquina, mesmos comandos); não compare com número de
  produção nem com outra máquina.
- Medir com mediana, nunca uma carga só (no laboratório, 7 cargas; no WebPageTest, 2-3 testes de
  cada lado de uma mudança).
- Iframe falseia CLS e layout (nasce com 300px): só pra print, nunca pra medir.
- O que o servidor manda (HTML estático) é o que o Google e o usuário veem antes do JS: confira
  com `curl` (ou o `html-audit.py`), não só no navegador.
- Regras específicas de um projeto (componentes, flags, histórico de tarefas) ficam no
  `CLAUDE.md`/README dele; aqui só o padrão genérico, com casos reais como exemplo.
