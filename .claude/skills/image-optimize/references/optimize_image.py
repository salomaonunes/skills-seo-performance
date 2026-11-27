#!/usr/bin/env python3
"""Converte uma imagem (exportada em 2x) para AVIF e/ou WebP preservando o canal alfa e valida o
resultado de verdade: decodifica de volta e confere o alfa de um pixel que era transparente.

Uso:
    optimize_image.py entrada.png --to avif webp [--out-dir pasta] [--quality 60] [--even pad|crop]

O que faz, em ordem:
1. Detecta se a origem tem alfa real (algum pixel com alfa < 255).
2. Garante largura e altura PARES (padrão: --even pad, acrescenta 1px transparente/repetido na
   borda direita/inferior; --even crop corta 1px). Renderizar uma imagem 2x com dimensão ímpar dá
   meio pixel (ex.: 500.5px) e ela fica borrada no navegador.
3. AVIF: usa `avifenc` (libavif), que lê o alfa do PNG. NUNCA ffmpeg/libaom direto: ele descarta o
   alfa em silêncio (cantos pretos/opacos, sem erro).
   WebP: usa Pillow (libwebp), que mantém o alfa.
4. Valida: decodifica cada saída de volta (avifdec / Pillow), exige modo RGBA quando a origem tem
   alfa e compara o alfa de um pixel transparente da origem com o mesmo pixel na saída.
5. Imprime tamanhos e o tamanho de renderização sugerido (metade da imagem 2x).

Sai com código 1 se qualquer validação falhar.
"""

import argparse
import os
import shutil
import subprocess
import sys
import tempfile

from PIL import Image


def first_transparent_pixel(image):
    if image.mode != "RGBA":
        return None
    alpha = image.getchannel("A")
    width, height = image.size
    for y in range(0, height, max(1, height // 200)):
        for x in range(0, width, max(1, width // 200)):
            if alpha.getpixel((x, y)) == 0:
                return (x, y)
    return None


def has_real_alpha(image):
    if image.mode not in ("RGBA", "LA", "PA") and "transparency" not in image.info:
        return False
    extrema = image.convert("RGBA").getchannel("A").getextrema()
    return extrema[0] < 255


def make_even(image, strategy):
    width, height = image.size
    new_width, new_height = width + (width % 2), height + (height % 2)
    if (new_width, new_height) == (width, height):
        return image, False
    if strategy == "crop":
        return image.crop((0, 0, width - (width % 2), height - (height % 2))), True
    fill = (0, 0, 0, 0) if image.mode == "RGBA" else None
    canvas = Image.new(image.mode, (new_width, new_height), fill)
    canvas.paste(image, (0, 0))
    if fill is None:
        # Opaca: repete a última coluna/linha em vez de criar uma borda preta.
        if new_width != width:
            canvas.paste(image.crop((width - 1, 0, width, height)), (width, 0))
        if new_height != height:
            canvas.paste(canvas.crop((0, height - 1, new_width, height)), (0, height))
    return canvas, True


def encode_avif(source_png, destination, quality):
    if not shutil.which("avifenc"):
        sys.exit("avifenc não encontrado. Instale o libavif (ex.: apt install libavif-bin / brew install libavif).")
    subprocess.run(
        ["avifenc", "-q", str(quality), "--qalpha", str(quality), "-s", "8", "-j", "all", source_png, destination],
        check=True,
        stdout=subprocess.DEVNULL,
    )


def decode_avif(path, png_out):
    if not shutil.which("avifdec"):
        sys.exit("avifdec não encontrado (vem no mesmo pacote do avifenc).")
    subprocess.run(["avifdec", path, png_out], check=True, stdout=subprocess.DEVNULL)
    return Image.open(png_out)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("source")
    parser.add_argument("--to", nargs="+", choices=["avif", "webp"], default=["avif", "webp"])
    parser.add_argument("--out-dir", help="padrão: mesma pasta da origem")
    parser.add_argument("--quality", type=int, default=60)
    parser.add_argument("--even", choices=["pad", "crop"], default="pad")
    args = parser.parse_args()

    source = Image.open(args.source)
    source.load()
    alpha = has_real_alpha(source)
    working = source.convert("RGBA" if alpha else "RGB")
    working, adjusted = make_even(working, args.even)
    width, height = working.size

    print(f"origem: {args.source} {source.size[0]}x{source.size[1]} modo={source.mode} alfa={'sim' if alpha else 'não'}")
    if adjusted:
        print(f"dimensões ajustadas para pares ({args.even}): {width}x{height}")

    probe = first_transparent_pixel(working) if alpha else None
    out_dir = args.out_dir or os.path.dirname(os.path.abspath(args.source))
    os.makedirs(out_dir, exist_ok=True)
    base = os.path.splitext(os.path.basename(args.source))[0]
    failed = False

    with tempfile.TemporaryDirectory() as tmp:
        normalized_png = os.path.join(tmp, "normalized.png")
        working.save(normalized_png)

        for fmt in args.to:
            destination = os.path.join(out_dir, f"{base}.{fmt}")
            if fmt == "avif":
                encode_avif(normalized_png, destination, args.quality)
                decoded = decode_avif(destination, os.path.join(tmp, "check-avif.png"))
            else:
                working.save(destination, "WEBP", quality=args.quality + 20, method=6, exact=alpha)
                decoded = Image.open(destination)
            decoded.load()

            problems = []
            if alpha and decoded.mode != "RGBA":
                problems.append(f"decodificada como {decoded.mode}, esperado RGBA (alfa perdido)")
            if alpha and probe and decoded.mode == "RGBA":
                pixel = decoded.getpixel(probe)
                if pixel[3] != 0:
                    problems.append(f"pixel {probe} era transparente e saiu {pixel}")
            if decoded.size != (width, height):
                problems.append(f"tamanho {decoded.size} diferente de {width}x{height}")

            size_kb = os.path.getsize(destination) / 1024
            status = "OK" if not problems else "FALHOU"
            check = f", pixel {probe} alfa={decoded.getpixel(probe)[3]}" if alpha and probe and decoded.mode == "RGBA" else ""
            print(f"{status} {fmt}: {destination} ({size_kb:.1f} KB, modo {decoded.mode}{check})")
            for problem in problems:
                print(f"   - {problem}")
            failed = failed or bool(problems)

    print(f"renderizar com width={width // 2} height={height // 2} (imagem 2x)")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
