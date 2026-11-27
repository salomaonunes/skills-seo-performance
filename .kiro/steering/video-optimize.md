---
inclusion: manual
---

<!-- Steering manual: chame no chat com #video-optimize. Arquivos de apoio em .kiro/skills/video-optimize/. Origem: Agent Skill 'video-optimize' (CC-BY-4.0), ver README do pacote. -->

> **Quando usar:** Prepara vídeos curtos pro site (loop de seção, hero, mockup animado): converte o arquivo do designer em webm VP9 + mp4 H.264 sem áudio e com +faststart, escolhe o menor mp4, garante que o webm saia menor que o mp4, gera a capa do 1º quadro em AVIF e confere tudo; cobre também como escolher entre as versões enviadas, nomes novos contra cache e o markup do <video>. Use when chegar vídeo novo do design (anexo do ticket, zip, pasta), for trocar uma imagem ou um vídeo de seção por outro vídeo, converter/otimizar mp4/mov/webm, ou um vídeo da página estiver pesado, sem capa, piscando ao começar ou não tocando no Safari/iOS. Pra imagem parada, use image-optimize.

# Otimizar vídeos

Times com regras próprias têm uma skill de perfil `<time>-video-optimize`; se estiver instalada,
carregue junto.

## 1. Antes de converter: o que chegou

- **Releia os anexos do ticket** (e os comentários) logo antes de converter: o designer costuma
  anexar versões novas depois do primeiro envio. Se houver uma skill de anexos (ex.:
  `jira-attachments`), use.
- **Inventário** de cada arquivo (codec, dimensões, duração, áudio, tamanho):
  ```bash
  find "<pasta>" -type f \( -iname '*.mp4' -o -iname '*.mov' -o -iname '*.webm' \) -print0 |
    while IFS= read -r -d '' f; do echo "== $f"; ffprobe -v error -select_streams v:0 \
      -show_entries stream=codec_name,width,height,pix_fmt:format=duration,size -of csv=p=0 "$f"; done
  ```
  Nome com espaço, `[` ou acento: sempre entre aspas; em zsh, lista de arquivos em variável é array
  (`F=(a.mp4 b.mp4)`), senão vira um argumento só.
- **Mapeie cada arquivo pro lugar dele** (seção, aba, desktop/mobile, idioma) por uma folha de
  contato, não pelo nome: um quadro do meio de cada vídeo, numerado, lado a lado.
  ```bash
  i=0; for f in *.mp4; do i=$((i+1)); ffmpeg -v error -y -ss 3 -i "$f" -frames:v 1 \
    -vf "scale=-2:350,drawtext=text='$i':fontsize=40:fontcolor=red:x=10:y=10" f$i.png; echo "$i $f"; done
  ffmpeg -v error -y -i f1.png -i f2.png -i f3.png -filter_complex hstack=3 folha.png
  ```
  Abra a imagem e confira idioma do texto, enquadramento e se o mobile é mesmo o mobile.
- **Várias versões do mesmo vídeo** (`ALTA`, `comprimido`, `leve`, `otimizado`): use a de maior
  qualidade como origem, porque o script recomprime e fica com o menor resultado. Se a única versão
  for a "leve", o script ainda funciona (normalmente sai como cópia).
- Vídeo que o ticket não usa (ex.: versão de um idioma cuja página não existe) não entra no
  projeto: registre o motivo na entrega.

## 2. Converter: use o script, não comandos soltos

```bash
.kiro/skills/video-optimize/references/optimize_video.sh "<origem>" <destino-sem-extensao> \
  [--poster-dir <pasta-das-capas>] [--webm-crf 38] [--mp4-crf 26] [--max-width N] [--no-copy]
```

O que ele faz (a receita que funcionou):

- **mp4**: H.264 `-crf 26 -preset slow -pix_fmt yuv420p -movflags +faststart`, sem áudio (`-an`).
  Também testa a **cópia do original** (só se já for H.264 yuv420p com dimensões pares) e fica com
  o menor dos dois: vídeo que o designer já comprimiu costuma piorar ao recodificar.
- **webm**: VP9 `-crf 38 -b:v 0 -row-mt 1 -deadline good -cpu-used 2`, sem áudio. **Se sair maior
  ou igual ao mp4, sobe o crf de 4 em 4** (até 50). Chrome e Firefox baixam o primeiro `<source>`
  que suportam (o webm), então um webm maior desperdiça banda sem ninguém perceber. Em vídeos já
  muito comprimidos o crf 38 sai maior; 42 a 46 resolveu. Vídeo longo (~25 s): comece em 46.
- **Dimensões pares** sempre (yuv420p exige); `--max-width` reduz mantendo a proporção.
- **Capa** (`--poster-dir`): o **1º quadro do mp4 final**, em AVIF pela skill `image-optimize`
  (achada ao lado desta skill, ou em `$IMAGE_OPTIMIZE`). Ser o 1º quadro evita o "pisca" quando o
  vídeo começa. Sem a image-optimize, grava PNG e avisa.
- **Confere** que mp4 e webm não têm áudio, têm a duração da origem e que o mp4 tem o `moov` antes
  do `mdat` (+faststart, começa a tocar antes de baixar tudo). `FALHOU` ou código 1: não use.

Requisitos: `ffmpeg`/`ffprobe` com `libx264` e `libvpx-vp9`, `python3`.

Depois, confira a qualidade a olho (um quadro do meio de cada saída, texto pequeno legível) e
compare com o arquivo anterior, se havia um.

## 3. Nomes e limpeza

- **Trocou um vídeo ou capa já publicado? Nome de arquivo novo.** Arquivos estáticos sem hash no
  nome ficam no cache do navegador/CDN e o usuário continua vendo o antigo. Ex.: `x.mp4` →
  `x-desktop.mp4`, ou um sufixo de versão.
- Um par por variante, com nome que diga o que é: `<nome>-desktop`, `<nome>-mobile`, e o sufixo de
  idioma que o repo já usar.
- Ao terminar, apague os vídeos e imagens antigos que ninguém mais referencia
  (`grep -rn "<nome-antigo>" src`) e confira que todo caminho novo no conteúdo existe no disco.

## 4. Markup do `<video>`

Se o repo já tem um componente de vídeo, use-o. Senão, o que importa:

- `muted loop playsInline` (sem `muted` e `playsInline` o autoplay não roda no iOS), `poster` com a
  capa e `preload="none"`, carregando os `<source>` só quando a seção chega perto da tela.
- `<source>` do **webm primeiro**, mp4 depois (o Safari antigo/iOS usa o mp4).
- Mobile com outro enquadramento: `<source media="(max-width: ...)">` antes dos de desktop.
- Reserve o espaço (proporção do vídeo, `aspect-ratio` ou largura/altura) pra não haver salto de
  layout quando a capa troca pelo vídeo.
- Vídeo que toca sozinho por mais de 5 s precisa de botão de pausa (WCAG 2.2.2).

## 5. Validar

- Chrome (webm) **e** Safari/iOS (mp4); se não der pra testar no Safari, diga na entrega.
- Desktop e mobile: o arquivo certo por largura e idioma (aba Network ou `currentSrc`), capa antes
  do vídeo, sem salto de altura, loop e pausa funcionando.
- Na entrega, liste o tamanho de cada arquivo e o que não foi validado.
