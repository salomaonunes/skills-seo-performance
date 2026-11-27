#!/usr/bin/env bash
# Converte um vídeo curto (loop de seção, hero, mockup animado) pra web: webm VP9 + mp4 H.264, sem
# áudio, com +faststart, e capa do 1º quadro em AVIF. Escolhe o menor mp4 (recodificado ou cópia do
# original) e sobe o crf do webm até ele sair menor que o mp4.
#
# Uso:
#   optimize_video.sh <origem> <destino-sem-extensao> [opções]
#     --poster-dir DIR   onde gravar a capa AVIF (padrão: não gera capa)
#     --webm-crf N       crf inicial do VP9 (padrão 38; vídeo longo/pesado: 42-46)
#     --mp4-crf N        crf do H.264 (padrão 26)
#     --max-width N      reduz a largura (mantém a proporção, dimensões pares)
#     --no-copy          não considera a cópia do original como mp4
# Ex.: optimize_video.sh "Video_Yoast.mp4" public/assets/videos/home/ai-tools/seo-desktop \
#        --poster-dir public/assets/images/home/ai-tools
#
# Requer ffmpeg/ffprobe com libx264 e libvpx-vp9. A capa usa o optimize_image.py da skill
# image-optimize (achado ao lado desta skill ou em $IMAGE_OPTIMIZE); sem ele, grava PNG e avisa.
# Saída: 0 ok; 1 falha de conversão ou de conferência; 2 uso.
set -euo pipefail

die() { echo "ERRO: $2" >&2; exit "$1"; }
[ $# -ge 2 ] || die 2 "uso: optimize_video.sh <origem> <destino-sem-extensao> [--poster-dir DIR] [--webm-crf N] [--mp4-crf N] [--max-width N] [--no-copy]"
SRC="$1"; OUT="${2%.*}"; shift 2
POSTER_DIR=""; WEBM_CRF=38; MP4_CRF=26; MAX_W=""; ALLOW_COPY=1
while [ $# -gt 0 ]; do
  case "$1" in
    --poster-dir) POSTER_DIR="$2"; shift 2 ;;
    --webm-crf) WEBM_CRF="$2"; shift 2 ;;
    --mp4-crf) MP4_CRF="$2"; shift 2 ;;
    --max-width) MAX_W="$2"; shift 2 ;;
    --no-copy) ALLOW_COPY=0; shift ;;
    *) die 2 "opção desconhecida: $1" ;;
  esac
done
[ -f "$SRC" ] || die 2 "origem não existe: $SRC"
command -v ffmpeg >/dev/null && command -v ffprobe >/dev/null || die 2 "instale o ffmpeg (com ffprobe)."
mkdir -p "$(dirname "$OUT")"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
size() { stat -c%s "$1" 2>/dev/null || stat -f%z "$1"; }
probe() { ffprobe -v error -select_streams v:0 -show_entries "stream=$2" -of default=nw=1:nk=1 "$1" | head -1; }
dur() { ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 "$1"; }

CODEC="$(probe "$SRC" codec_name)"; PIX="$(probe "$SRC" pix_fmt)"
W="$(probe "$SRC" width)"; HGT="$(probe "$SRC" height)"; D_SRC="$(dur "$SRC")"
AUDIO="$(ffprobe -v error -select_streams a -show_entries stream=codec_name -of csv=p=0 "$SRC" | head -1)"
echo "origem: $CODEC $PIX ${W}x${HGT} ${D_SRC}s $(( $(size "$SRC") / 1024 ))KB áudio=${AUDIO:-nenhum}"

# Dimensões pares (yuv420p exige) e redução opcional de largura
VF="scale=trunc(iw/2)*2:trunc(ih/2)*2"
[ -n "$MAX_W" ] && [ "$W" -gt "$MAX_W" ] && VF="scale=$((MAX_W / 2 * 2)):-2"
NEEDS_SCALE=0; { [ $((W % 2)) -ne 0 ] || [ $((HGT % 2)) -ne 0 ] || [ "$VF" != "scale=trunc(iw/2)*2:trunc(ih/2)*2" ]; } && NEEDS_SCALE=1

# mp4: recodificado x cópia (cópia só se já for H.264 yuv420p sem precisar redimensionar)
ffmpeg -v error -y -i "$SRC" -an -vf "$VF" -c:v libx264 -preset slow -crf "$MP4_CRF" -pix_fmt yuv420p \
  -movflags +faststart "$TMP/re.mp4"
MP4_KIND=recodificado; cp "$TMP/re.mp4" "$TMP/best.mp4"
if [ "$ALLOW_COPY" = 1 ] && [ "$CODEC" = h264 ] && [ "$PIX" = yuv420p ] && [ "$NEEDS_SCALE" = 0 ]; then
  ffmpeg -v error -y -i "$SRC" -an -c copy -movflags +faststart "$TMP/cp.mp4"
  if [ "$(size "$TMP/cp.mp4")" -le "$(size "$TMP/re.mp4")" ]; then cp "$TMP/cp.mp4" "$TMP/best.mp4"; MP4_KIND=cópia; fi
fi
cp "$TMP/best.mp4" "$OUT.mp4"
MP4_SIZE="$(size "$OUT.mp4")"

# webm: sobe o crf de 4 em 4 (até 50) enquanto sair maior que o mp4. O navegador baixa o 1º
# <source> que suporta (o webm, no Chrome/Firefox), então um webm maior desperdiça banda.
CRF="$WEBM_CRF"
while :; do
  ffmpeg -v error -y -i "$SRC" -an -vf "$VF" -c:v libvpx-vp9 -crf "$CRF" -b:v 0 -row-mt 1 \
    -deadline good -cpu-used 2 -pix_fmt yuv420p "$OUT.webm"
  WEBM_SIZE="$(size "$OUT.webm")"
  [ "$WEBM_SIZE" -lt "$MP4_SIZE" ] && break
  [ "$CRF" -ge 50 ] && { echo "AVISO: webm ainda maior que o mp4 com crf 50; confira a qualidade ou liste o mp4 primeiro." >&2; break; }
  echo "webm crf $CRF: $((WEBM_SIZE / 1024))KB >= mp4 $((MP4_SIZE / 1024))KB; tentando crf $((CRF + 4))"
  CRF=$((CRF + 4))
done

# Conferências: sem áudio, mesma duração, moov antes do mdat no mp4 (+faststart)
FAIL=0
for f in "$OUT.mp4" "$OUT.webm"; do
  a="$(ffprobe -v error -select_streams a -show_entries stream=codec_name -of csv=p=0 "$f" | head -1)"
  [ -z "$a" ] || { echo "FALHOU: $f tem áudio ($a)"; FAIL=1; }
  python3 - "$D_SRC" "$(dur "$f")" "$f" <<'PY' || FAIL=1
import sys
src, out, f = float(sys.argv[1]), float(sys.argv[2]), sys.argv[3]
if abs(src - out) > 0.2:
    print(f"FALHOU: {f} dura {out:.2f}s, origem {src:.2f}s"); sys.exit(1)
PY
done
python3 - "$OUT.mp4" <<'PY' || FAIL=1
import struct, sys
with open(sys.argv[1], 'rb') as fh:
    order = []
    while len(order) < 6:
        h = fh.read(8)
        if len(h) < 8: break
        n, t = struct.unpack('>I4s', h); t = t.decode('latin1'); order.append(t)
        if n == 1: n = struct.unpack('>Q', fh.read(8))[0]; fh.seek(n - 16, 1)
        else: fh.seek(n - 8, 1)
if 'moov' not in order or ('mdat' in order and order.index('moov') > order.index('mdat')):
    print(f"FALHOU: mp4 sem faststart (átomos: {order})"); sys.exit(1)
PY

# Capa: 1º quadro do mp4 final (o mesmo que aparece quando o vídeo começa, sem "piscar")
POSTER=""
if [ -n "$POSTER_DIR" ]; then
  mkdir -p "$POSTER_DIR"; NAME="$(basename "$OUT")"
  ffmpeg -v error -y -i "$OUT.mp4" -frames:v 1 "$TMP/$NAME.png"
  HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
  OPT="${IMAGE_OPTIMIZE:-}"
  for c in "$HERE/../../image-optimize/references/optimize_image.py" \
           "${CLAUDE_CONFIG_DIR:-$HOME/.claude}/skills/image-optimize/references/optimize_image.py"; do
    [ -z "$OPT" ] && [ -f "$c" ] && OPT="$c"
  done
  if [ -n "$OPT" ]; then
    # A linha "renderizar com" do optimize_image não vale aqui: o tamanho vem do layout do vídeo
    python3 "$OPT" "$TMP/$NAME.png" --to avif --out-dir "$POSTER_DIR" >"$TMP/opt.log" 2>&1 ||
      { cat "$TMP/opt.log"; FAIL=1; }
    POSTER="$POSTER_DIR/$NAME.avif"
  else
    cp "$TMP/$NAME.png" "$POSTER_DIR/"; POSTER="$POSTER_DIR/$NAME.png"
    echo "AVISO: optimize_image.py não achado (skill image-optimize ou \$IMAGE_OPTIMIZE); capa gravada em PNG." >&2
  fi
fi

echo "mp4  $OUT.mp4 $((MP4_SIZE / 1024))KB ($MP4_KIND, crf $MP4_CRF)"
echo "webm $OUT.webm $((WEBM_SIZE / 1024))KB (crf $CRF)"
[ -n "$POSTER" ] && echo "capa $POSTER $(( $(size "$POSTER") / 1024 ))KB"
echo "dimensões finais: $(probe "$OUT.mp4" width)x$(probe "$OUT.mp4" height)"
[ "$FAIL" = 0 ] || { echo "FALHOU: não use estes arquivos; veja as linhas acima."; exit 1; }
echo OK
