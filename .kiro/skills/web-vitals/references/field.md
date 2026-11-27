# Área: dado de campo (usuários reais)

É a fonte que diz se o problema é real pros usuários (e o que o Google usa: LCP, INP, CLS). A coleta
pelo PageSpeed (abaixo) só quando oferecida e aceita: antes de começar (linha de base) e depois da
publicação. O histórico no CrUX Vis ("Histórico") é leitura rápida e é o 1º passo de uma regressão.
O dado de campo é a média de **28 dias** do CrUX: uma mudança só aparece por completo umas 4 semanas
depois. Olhe **mobile e desktop** separados: um pode estar bom e o outro não.

## Coletar

1. **API do PageSpeed Insights** (traz campo da URL e da origem + um laboratório do Google):
   [`psi-field.sh`](psi-field.sh) `<url> [mobile|desktop]`.
   - Precisa de chave em `PAGESPEED_API_KEY`: sem chave a cota diária é compartilhada e costuma
     voltar **429** (visto em out/2026). Se faltar, oriente o usuário a criar uma no Google Cloud
     (APIs & Services > Library > "PageSpeed Insights API" > Enable; Credentials > Create
     credentials > API key, restrita a essa API) e exportar no próprio `~/.bashrc`/`~/.zshrc`.
     Nunca peça a chave no chat.
2. **Sem chave ou com 429**: abra `https://pagespeed.web.dev/analysis?url=<url codificada>` no
   navegador (Claude in Chrome, aba própria), espere a análise terminar e leia a seção de
   experiência dos usuários reais (LCP, INP, CLS, FCP, TTFB com percentil 75 e status) pelo texto da
   página. Feche a aba.
3. URL sem tráfego suficiente não tem dado próprio: use o da origem e diga isso.
4. **Ler a página do PageSpeed pelo Claude in Chrome**, sempre **as duas abas**: a mesma análise
   abre em `...?form_factor=mobile` e `...?form_factor=desktop` (leia mobile primeiro: é onde o
   TBT/INP costuma estar pior). Não use `get_page_text` (vem o CSS do relatório inteiro). Leia pelo DOM, com `javascript_tool`: campo no texto depois de
   "Core Web Vitals:" (LCP, INP, CLS, FCP, TTFB e se passou); laboratório em `.lh-metric`
   (título e valor); sugestões em `.lh-audit--fail` / `.lh-audit--average` (título, valor e a tabela
   `.lh-details tr` de cada uma: execução de JS por script, JS não usado, reflow forçado, trabalho da
   thread principal). O resumo da nota mostra quantos pontos cada métrica deu (ex.: "TBT +1" de 30
   possíveis): é o jeito mais rápido de ver o que derruba a nota. As sugestões são do laboratório
   do Google (uma carga, terceiros liberados): servem pra apontar o quê, não pra medir antes x
   depois.

## Histórico (tendência e regressão)

O PSI só dá a janela atual. Pra ver **como o campo mudou com o tempo**, use o **CrUX Vis**
(Google, sem login nem chave):
`https://cruxvis.withgoogle.com/#/?view=cwvsummary&url=<url codificada>&identifier=url&device=DESKTOP&periodStart=0&periodEnd=-1&display=p75s`

- ~40 pontos semanais, cada um a média dos 28 dias anteriores (ex.: de 28/12/2025 a 24/10/2026),
  com o p75 de LCP, INP e CLS e um veredito por área ("good but regressing", "stable"...).
- Parâmetros: `identifier=url` ou `origin` (site inteiro); `device=DESKTOP`, `PHONE` ou `ALL`;
  `view=cwvsummary` (resumo) ou as abas de cada área (Loading, Interactivity, Visual Stability,
  All metrics, que inclui FCP e TTFB); `display=p75s` mostra o p75 em vez da distribuição.
- Leitura pelo Claude in Chrome (aba própria): `get_page_text` traz o veredito e as datas; a curva
  só aparece no print/zoom do gráfico. Feche a aba.
- Não tem TBT (é métrica de laboratório): o par de campo é o INP. Como cada ponto é média de 28
  dias, um degrau vira rampa de ~4 semanas: a data da mudança fica no começo da rampa. Cruze com o
  laboratório diário (ex.: a série do WebPageTest de produção do time) pra achar o dia.

## Mesclar com o laboratório

Monte uma tabela só, separando a fonte de cada número:
- campo (p75, 28 dias) antes da mudança e, quando houver, depois;
- laboratório local antes x depois (mediana do `lighthouse-compare.sh`);
- laboratório do PageSpeed (uma carga, servidor do Google).

Não misture os números como se fossem a mesma coisa: campo mostra o que os usuários sentem,
laboratório mostra o efeito isolado da mudança.
