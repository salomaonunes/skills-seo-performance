#!/usr/bin/env python3
"""Audita o HTML que o servidor manda (o que o Google e o usuário veem antes do JS).

uso: html-audit.py <antes.html> [<depois.html>] [--expect "frase" ...] [--sections]
- palavras de texto (sem script/style), elementos, placeholders de lazy load;
- bytes cru/gzip do HTML, do CSS inline e do JSON de dados embutido (ex.: __NEXT_DATA__);
- --expect: confere se cada frase está no texto; --sections: elementos por <section>/id.
"""
import gzip
import html as H
import re
import sys
from html.parser import HTMLParser

PLACEHOLDERS = ('lazyload-placeholder',)
VOID = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'}


def kb(s):
    return f"{len(s.encode()) // 1024}K/{len(gzip.compress(s.encode(), 6)) // 1024}Kgz"


class Sections(HTMLParser):
    def __init__(self):
        super().__init__()
        self.stack, self.counts = [], {}

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        label = None
        if a.get('id'):
            label = f"{tag}#{a['id']}"
        elif tag == 'section':
            label = 'section.' + (a.get('class') or '').split(' ')[-1]
        for lab in self.stack:
            if lab:
                self.counts[lab] = self.counts.get(lab, 0) + 1
        if tag not in VOID:
            self.stack.append(label)

    def handle_endtag(self, tag):
        if tag not in VOID and self.stack:
            self.stack.pop()


def audit(path, expect, sections):
    h = open(path, encoding='utf-8', errors='ignore').read()
    body = h.split('<body', 1)[1] if '<body' in h else h
    styles = ''.join(re.findall(r'<style[\s\S]*?</style>', h))
    data = re.search(r'<script id="__NEXT_DATA__"[^>]*>[\s\S]*?</script>', h)
    data = data.group(0) if data else ''
    clean = re.sub(r'<script[\s\S]*?</script>|<style[\s\S]*?</style>', '', body)
    text = H.unescape(re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', clean)))
    out = {
        'palavras': len(text.split()),
        'elementos': len(re.findall(r'<[a-zA-Z]', clean)),
        'placeholders': sum(h.count(p) for p in PLACEHOLDERS),
        'html': kb(h), 'css_inline': kb(styles), 'json_dados': kb(data),
    }
    print(path)
    print('  ' + '  '.join(f'{k}={v}' for k, v in out.items()))
    for e in expect:
        print(f"  {'ok ' if e in text else 'FALTA'} \"{e}\"")
    if sections:
        p = Sections()
        p.feed(clean)
        for lab, n in sorted(p.counts.items(), key=lambda x: -x[1])[:15]:
            print(f'  {n:6} {lab}')


if __name__ == '__main__':
    args = sys.argv[1:]
    sections = '--sections' in args
    args = [a for a in args if a != '--sections']
    expect = []
    if '--expect' in args:
        i = args.index('--expect')
        expect, args = args[i + 1:], args[:i]
    for f in args:
        audit(f, expect, sections)
