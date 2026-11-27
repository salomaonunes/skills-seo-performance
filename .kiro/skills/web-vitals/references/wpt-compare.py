#!/usr/bin/env python3
"""Compara dois testes do WebPageTest (antes x depois) por métrica e por domínio.

Uso: wpt-compare.py <testID-antes>[,<id>...] <testID-depois>[,<id>...] [--first-party dominio1,dominio2] [--top 25]
     [--server https://www.webpagetest.org] [--cache <pasta>]

Baixa o jsonResult (com requests) de cada teste, usa a primeira visita da mediana (ou da execução 1)
e imprime: métricas principais lado a lado e, por host, requests, KB e tempo de CPU (cpuTime de
cada request, que é o que pesa no TBT), ordenado pela maior diferença de CPU. Hosts novos e que
sumiram aparecem marcados. --first-party marca os hosts do próprio site (substring), pra separar
nosso código de terceiros. Vários IDs por lado (separados por vírgula): usa a mediana de cada
métrica e de cada host, o que reduz o ruído de testes de uma execução só. O JSON tem vários MB:
fica em cache (padrão: pasta temporária).
"""
import argparse
import json
import os
import statistics
import sys
import tempfile
import urllib.request

METRICS = [
    ("TBT", "TotalBlockingTime"), ("FCP", "firstContentfulPaint"),
    ("LCP", "chromeUserTiming.LargestContentfulPaint"), ("SpeedIndex", "SpeedIndex"),
    ("TTI", "TimeToInteractive"), ("DOMContentLoaded", "domContentLoadedEventStart"),
    ("Requests", "requestsFull"), ("KB", "bytesIn"), ("DOM", "domElements"),
]


def load(test_id, server, cache):
    path = os.path.join(cache, f"wpt-{test_id}.json")
    if not os.path.exists(path):
        url = f"{server}/jsonResult.php?test={test_id}&requests=1"
        req = urllib.request.Request(url, headers={"User-Agent": "wpt-compare"})
        with urllib.request.urlopen(req, timeout=120) as r, open(path, "wb") as f:
            f.write(r.read())
    with open(path) as f:
        j = json.load(f)
    if j.get("statusCode") != 200:
        sys.exit(f"{test_id}: {j.get('statusCode')} {j.get('statusText')} (teste expirado ou inválido)")
    data = j["data"]
    fv = (data.get("median") or {}).get("firstView")
    if not fv or not fv.get("requests"):
        fv = data["runs"]["1"]["firstView"]
    return data, fv


def by_host(fv):
    hosts = {}
    for r in fv.get("requests", []):
        h = hosts.setdefault(r.get("host", "?"), {"n": 0, "kb": 0.0, "cpu": 0.0})
        h["n"] += 1
        h["kb"] += (r.get("bytesIn") or 0) / 1024
        h["cpu"] += r.get("cpuTime") or 0
    return hosts


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("before")
    ap.add_argument("after")
    ap.add_argument("--first-party", default="")
    ap.add_argument("--top", type=int, default=25)
    ap.add_argument("--server", default="https://www.webpagetest.org")
    ap.add_argument("--cache", default=tempfile.gettempdir())
    a = ap.parse_args()
    fp = [d.strip() for d in a.first_party.split(",") if d.strip()]

    sides = []
    for ids in (a.before, a.after):
        tests = [load(t, a.server, a.cache) for t in ids.split(",") if t]
        sides.append(tests)
    for name, tests, ids in (("antes", sides[0], a.before), ("depois", sides[1], a.after)):
        d = tests[0][0]
        print(f"{name}: {ids}  {d.get('url')}  {d.get('location')}")
    print(f"\n{'métrica (mediana)':<18}{'antes':>10}{'depois':>10}{'dif':>10}")

    def med(tests, key):
        vals = [fv.get(key) for _, fv in tests if isinstance(fv.get(key), (int, float))]
        if not vals:
            return None
        v = statistics.median(vals)
        return v / 1024 if key == "bytesIn" else v

    for label, key in METRICS:
        va, vb = med(sides[0], key), med(sides[1], key)
        if va is not None and vb is not None:
            print(f"{label:<18}{va:>10.0f}{vb:>10.0f}{vb - va:>+10.0f}")

    def hosts_med(tests):
        per = [by_host(fv) for _, fv in tests]
        out = {}
        for host in set().union(*per):
            rows = [p.get(host, {"n": 0, "kb": 0.0, "cpu": 0.0}) for p in per]
            out[host] = {k: statistics.median(r[k] for r in rows) for k in ("n", "kb", "cpu")}
        return out

    ha, hb = hosts_med(sides[0]), hosts_med(sides[1])
    rows = []
    zero = {"n": 0, "kb": 0, "cpu": 0}
    for host in set(ha) | set(hb):
        x, y = ha.get(host, zero), hb.get(host, zero)
        tag = "NOVO" if not x["n"] and y["n"] else "SUMIU" if x["n"] and not y["n"] else ""
        party = "1P" if any(d in host for d in fp) else ("3P" if fp else "")
        rows.append((y["cpu"] - x["cpu"], host, party, tag, x, y))
    rows.sort(key=lambda r: abs(r[0]), reverse=True)
    print(f"\n{'host':<42}{'1P/3P':>6}{'req':>9}{'KB':>15}{'CPU ms':>17}  ")
    for dcpu, host, party, tag, x, y in rows[: a.top]:
        print(f"{host[:41]:<42}{party:>6}{x['n']:>4.0f}>{y['n']:<4.0f}{x['kb']:>7.0f}>{y['kb']:<7.0f}"
              f"{x['cpu']:>7.0f}>{y['cpu']:<7.0f}{dcpu:>+6.0f} {tag}")
    if fp:
        for name, sel in (("1P", True), ("3P", False)):
            ca = sum(v["cpu"] for h, v in ha.items() if any(d in h for d in fp) == sel)
            cb = sum(v["cpu"] for h, v in hb.items() if any(d in h for d in fp) == sel)
            print(f"\nCPU total {name}: {ca:.0f} > {cb:.0f} ms ({cb - ca:+.0f})", end="")
        print()


if __name__ == "__main__":
    main()
