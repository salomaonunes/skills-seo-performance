---
inclusion: manual
---

<!-- Steering manual: chame no chat com #image-optimize. Arquivos de apoio em .kiro/skills/image-optimize/. Origem: Agent Skill 'image-optimize' (CC-BY-4.0), ver README do pacote. -->

> **Quando usar:** Prepara imagens para o site: exporta em 2x, garante largura/altura pares, converte para AVIF/WebP preservando transparência (canal alfa) e valida pixel a pixel que o alfa não se perdeu. Use when for importar/exportar imagem do Figma pro projeto, converter ou otimizar PNG/JPG para AVIF ou WebP, ou quando uma imagem aparecer com cantos/fundo preto, opaca ou borrada no navegador.

# Otimizar imagens

## Regra de tamanho (2x + dimensões pares)

- Exporte em **2x** o tamanho em que a imagem é renderizada. Ex.: container de 1000×1000 no
  Figma/HTML → exporte 2000×2000 → renderize com `width={1000} height={1000}`.
- A imagem final precisa ter **largura e altura pares**. Senão a metade dá `x.5px` e o navegador
  renderiza borrado/opaco. O script abaixo corrige isso sozinho.
- Na renderização, mantenha a proporção e use exatamente metade das dimensões finais.

## Conversão com alfa: use o script, não comandos soltos

```bash
python3 .kiro/skills/image-optimize/references/optimize_image.py origem.png --to avif webp [--out-dir public/images/x]
```

Ele detecta o alfa, ajusta as dimensões para pares (`--even pad`, o padrão, acrescenta 1px
transparente; `--even crop` corta 1px), converte, **decodifica de volta e confere o alfa de um
pixel que era transparente**, e imprime o tamanho de renderização. Saída `FALHOU` ou código 1:
não use o arquivo; investigue.

Requisitos: `python3` + Pillow (com WebP) e `avifenc`/`avifdec` (pacote libavif:
`apt install libavif-bin` ou `brew install libavif`).

Não converta "na mão": `ffmpeg -c:v libaom-av1` gera AVIF **sem alfa e sem aviso** (transparência
vira preto/opaco), e "não deu erro" não prova nada. O script usa `avifenc` e faz a validação; se
precisar conferir um arquivo à parte, `avifdec --info saida.avif | grep -i alpha` deve mostrar
alfa presente (não `Absent`).

## Formato

- Fotos/ilustrações sem transparência: WebP (ou AVIF se o repo já usa).
- Com transparência (cantos arredondados recortados, sombras suaves, recortes): AVIF ou WebP,
  sempre pelo script.
- Siga o padrão do repo para `<picture>`/fallback e para a pasta de destino das imagens.
