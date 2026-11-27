// CLS em carga real (página de nível superior, sem iframe), por perfil mobile/desktop, com CPU e
// rede limitadas e cache desligado. Uso, na raiz do projeto (que tenha puppeteer no node_modules):
//   node <skill>/references/cls-puppeteer.cjs http://localhost:2000 / /outra-pagina
// Variáveis: CHROME_PATH (Chrome do sistema; sem ela usa o navegador do puppeteer), RUNS (padrão 5).
const puppeteer = require(require.resolve('puppeteer', { paths: [process.cwd()] }));
const [base, ...pages] = process.argv.slice(2);
if (!base || !pages.length) {
  console.error('uso: node cls-puppeteer.cjs <base-url> <caminho> [caminho...]');
  process.exit(1);
}
const RUNS = Number(process.env.RUNS || 5);
// Aproximação dos perfis do Lighthouse (mobile com CPU 4x e rede lenta; desktop sem limite de CPU).
const PROFILES = {
  mobile: { width: 412, height: 823, deviceScaleFactor: 2, isMobile: true, hasTouch: true, cpu: 4, net: { down: 1.6e6, up: 7.5e5, latency: 150 } },
  desktop: { width: 1350, height: 940, deviceScaleFactor: 1, isMobile: false, hasTouch: false, cpu: 1, net: { down: 10e6, up: 10e6, latency: 40 } },
};

(async () => {
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox'],
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
  });
  for (const [profile, p] of Object.entries(PROFILES)) {
    for (const page of pages) {
      const runs = [];
      for (let i = 0; i < RUNS; i += 1) {
        const ctx = await browser.createBrowserContext();
        const tab = await ctx.newPage();
        await tab.setViewport(p);
        const cdp = await tab.createCDPSession();
        await cdp.send('Network.enable');
        await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
        await cdp.send('Network.emulateNetworkConditions', { offline: false, downloadThroughput: p.net.down / 8, uploadThroughput: p.net.up / 8, latency: p.net.latency });
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: p.cpu });
        await tab.evaluateOnNewDocument(() => {
          window.__ls = [];
          // Element plus the nearest ancestor with an id, so 'DIV' becomes findable
          const label = (n) => {
            if (!n || !n.nodeName) return '?';
            const own = `${n.nodeName}${n.id ? `#${n.id}` : ''}`;
            let p = n.parentElement;
            while (p && !p.id && p !== document.body) p = p.parentElement;
            const text = (n.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 30);
            return `${own}${p && p.id && p !== n ? ` in #${p.id}` : ''}${text ? ` "${text}"` : ''}`;
          };
          new PerformanceObserver((list) => {
            for (const e of list.getEntries()) {
              if (e.hadRecentInput) continue;
              window.__ls.push({
                v: e.value,
                t: Math.round(e.startTime),
                n: e.sources.slice(0, 3).map((s) => `${label(s.node)} y${Math.round(s.previousRect.y)}->${Math.round(s.currentRect.y)} h${Math.round(s.previousRect.height)}->${Math.round(s.currentRect.height)}`).join(' | '),
              });
            }
          }).observe({ type: 'layout-shift', buffered: true });
        });
        const url = new URL(page, base);
        url.searchParams.set('cls', `${Date.now()}`);
        await tab.goto(url.href, { waitUntil: 'load', timeout: 120000 });
        await new Promise((r) => setTimeout(r, 4000));
        const shifts = await tab.evaluate(() => window.__ls);
        runs.push({ cls: +shifts.reduce((a, s) => a + s.v, 0).toFixed(3), shifts: shifts.filter((s) => s.v > 0.005).map((s) => `${s.v.toFixed(3)}@${s.t}ms ${s.n}`) });
        await ctx.close();
      }
      console.log(JSON.stringify({ profile, page, cls: runs.map((r) => r.cls), shifts: [...new Set(runs.flatMap((r) => r.shifts))].slice(0, 8) }));
    }
  }
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
