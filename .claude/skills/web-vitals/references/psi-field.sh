#!/bin/bash
# Dado de campo (CrUX, p75 de 28 dias) + laboratório do PageSpeed Insights pra uma URL.
# uso: psi-field.sh <url> [mobile|desktop]   (chave em PAGESPEED_API_KEY; sem ela a cota costuma dar 429)
URL=$1; STRATEGY=${2:-mobile}
[ -z "$URL" ] && { echo "uso: psi-field.sh <url> [mobile|desktop]"; exit 1; }
ENC=$(python3 -c "import urllib.parse,sys;print(urllib.parse.quote(sys.argv[1],safe=''))" "$URL")
API="https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=$ENC&strategy=$STRATEGY&category=performance"
[ -n "$PAGESPEED_API_KEY" ] && API="$API&key=$PAGESPEED_API_KEY"
TMP=$(mktemp); trap 'rm -f "$TMP"' EXIT
CODE=$(curl -s --max-time 120 -o "$TMP" -w '%{http_code}' "$API")
python3 - "$TMP" "$CODE" "$URL" <<'PY'
import json, sys
path, code, url = sys.argv[1:]
try:
    j = json.load(open(path))
except Exception:
    print(f'HTTP {code}: resposta inválida'); sys.exit(1)
if 'error' in j:
    e = j['error']
    print(f"HTTP {e.get('code')}: {e.get('message', '')[:160]}")
    if e.get('code') == 429:
        print('Sem cota: defina PAGESPEED_API_KEY ou leia o campo em https://pagespeed.web.dev/ (ver field.md).')
    sys.exit(2)
for key, label in (('loadingExperience', 'campo URL'), ('originLoadingExperience', 'campo origem')):
    le = j.get(key) or {}
    m = le.get('metrics') or {}
    if not m:
        print(f'{label}: sem dado suficiente'); continue
    parts = [f"{k.replace('_MS','').replace('EXPERIMENTAL_','')}={v.get('percentile')}({v.get('category')})" for k, v in sorted(m.items())]
    print(f"{label} [{le.get('overall_category')}]: " + ' '.join(parts))
lh = j['lighthouseResult']; a = lh['audits']
lab = {k: a[k].get('displayValue') for k in ('first-contentful-paint', 'largest-contentful-paint', 'total-blocking-time', 'cumulative-layout-shift')}
print(f"lab PageSpeed: score={round(lh['categories']['performance']['score'] * 100)} " + ' '.join(f'{k}={v}' for k, v in lab.items()))
PY
