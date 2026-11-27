#!/bin/bash
# Lighthouse (mobile, só performance) N vezes em cada servidor local e mediana por métrica.
# uso: lighthouse-compare.sh <pasta-saida> <runs> <caminho> nome:porta [nome:porta ...]
#   ex.: lighthouse-compare.sh /tmp/lh 5 /registro-de-dominio master:2561 branch:2562
# Bloqueia GTM/GA/Ads/consentimento (o TBT varia centenas de ms só por terceiros); para medir
# com eles, rode com LH_KEEP_THIRD_PARTY=1. Precisa de google-chrome; baixa o lighthouse@12 via npx.
D=$1; N=$2; P=$3; shift 3; mkdir -p "$D"; rm -f "$D"/*.json
BLOCK=""
if [ -z "$LH_KEEP_THIRD_PARTY" ]; then
  for p in googletagmanager google-analytics doubleclick googleadservices google.com facebook onetrust cookielaw hotjar clarity; do
    BLOCK="$BLOCK --blocked-url-patterns=*$p*"
  done
fi
for i in $(seq 1 "$N"); do for v in "$@"; do n=${v%%:*}; port=${v##*:}
  npx -y lighthouse@12 "http://localhost:$port$P" --quiet --only-categories=performance $BLOCK \
    --output=json --output-path="$D/$n$i.json" --chrome-flags="--headless=new --no-sandbox" >/dev/null 2>&1 || echo "falhou $n$i"
done; done
python3 - "$D" "$@" <<'PY'
import glob, json, statistics as st, sys
d = sys.argv[1]
for v in sys.argv[2:]:
    n = v.split(':')[0]; rows = []
    for f in sorted(glob.glob(f'{d}/{n}[0-9]*.json')):
        j = json.load(open(f)); a = j['audits']
        rows.append({'score': j['categories']['performance']['score'] * 100,
                     'FCP': a['first-contentful-paint']['numericValue'],
                     'LCP': a['largest-contentful-paint']['numericValue'],
                     'TBT': a['total-blocking-time']['numericValue'],
                     'CLS': a['cumulative-layout-shift']['numericValue'],
                     'DOM': a['dom-size']['numericValue']})
    if rows:
        print(f"{n:10}", {k: round(st.median(r[k] for r in rows), 3) for k in rows[0]},
              'TBT por carga', [round(r['TBT']) for r in rows])
PY
