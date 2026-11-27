# Área: peso da página (DOM, HTML, JSON de dados, bundle, imagens)

## Medir

- `html-audit.py <html> [<html-depois>]`: elementos, bytes cru/gzip do HTML, do CSS inline e do
  JSON de dados embutido (ex.: `__NEXT_DATA__`), lado a lado.
- Quebrar o JSON de dados por chave pra achar o que pesa:
  ```bash
  python3 -c "import re,json,sys;h=open(sys.argv[1]).read();d=json.loads(re.search(r'<script id=\"__NEXT_DATA__\"[^>]*>(.*?)</script>',h,re.S).group(1))['props']['pageProps'];[print(len(json.dumps(v))//1024,'KB',k) for k,v in sorted(d.items(),key=lambda x:-len(json.dumps(x[1])))]" pagina.html
  ```
- DOM por seção: conte elementos dentro de cada `<section>`/id (o `html-audit.py --sections` faz isso).
- Bundle: quantidade e tamanho dos `<script src>` da página; o analyzer do bundler, se estiver ligado.

## Causas comuns e correções

- **JSON de dados maior que a página**: a página recebe a tabela inteira (ex.: todos os preços de
  todas as extensões em todos os ciclos, repetidos por categoria) e usa uma parte. Mande só o que a
  página usa (filtrar/deduplicar no build). Costuma compensar com folga o peso de conteúdo novo.
- **Conteúdo duplicado** (versão mobile + desktop do mesmo bloco, slides clonados): gzip comprime
  bem, mas o DOM e a hidratação pagam inteiro.
- **DOM excessivo** (alerta do Lighthouse, ~>1.400 elementos): é diagnóstico, não fator de
  ranqueamento; quando vem de conteúdo que precisa estar no HTML (SEO), é troca consciente.
- **Imagens**: formato moderno (AVIF/WebP), `width`/`height`, tamanhos por breakpoint, lazy fora da
  primeira tela.

Pra saber quanto **cada seção** custa e entregar dados pra produto/design decidir, veja abaixo.

## Custo de cada parte da página (dados pra produto/design decidir)

Quando a pergunta é "o que da página pesa" (pra alguém decidir cortar ou simplificar), meça em vez de
estimar:

1. **Inventário em produção** (Claude in Chrome, aba própria): pra cada filho do `<main>` (mais
   header e footer), conte elementos do DOM depois de carregar, quantos estão **escondidos na tela**
   (`display:none`, `visibility:hidden` ou `offsetParent === null`), imagens, vídeos e o tamanho do
   HTML inicial da seção (`fetch('/')` + `DOMParser`). Some também o `__NEXT_DATA__`. Elementos
   escondidos separam "o design tem muita coisa" de "o código renderiza o que não aparece".
   Bytes de imagem/vídeo de outro domínio vêm zerados no `performance` (sem Timing-Allow-Origin):
   pegue os bytes no JSON do WebPageTest, casando o nome do arquivo com a seção.
2. **CPU por parte**: worktrees da mesma versão com variantes da página (completa, sem a seção
   suspeita, só a dobra), cada uma buildada e medida com `lighthouse-compare.sh` (mediana de 7). A
   diferença de **trabalho da thread principal** e de **CPU do nosso JS** entre as variantes é o
   custo daquela parte. Pra desligar uma seção sem quebrar o build, envolva o JSX em
   `{false && (...)}` e ponha `/* eslint-disable */` no topo do arquivo: o build de produção roda o
   lint (prettier) e falha com a indentação nova. Os dados da página (`__NEXT_DATA__`) continuam
   iguais nas variantes: o experimento mede renderização/hidratação.
3. **Entregue separando as decisões**: produto/design (o que cortar ou simplificar, com o custo de
   cada parte) e engenharia (o que o código reduz sem mudar o design: elementos escondidos,
   hidratação sob demanda, dados embutidos). Mostrar só um lado reabre a discussão.

