// Cole no `javascript_tool` com a página de breakpoints (iframes de largura fixa, mesma origem)
// já carregada. Roda o mesmo observador de `layout-shifts.js` dentro de cada iframe e devolve o
// CLS por largura, com os shifts relevantes (> 0.001) e os elementos que se mexeram.
const code = `new Promise((resolve) => {
  const list = [];
  new PerformanceObserver((entries) => {
    for (const e of entries.getEntries()) {
      list.push({
        value: +e.value.toFixed(4),
        at: Math.round(e.startTime),
        input: e.hadRecentInput,
        sources: e.sources.map((s) => ({
          node: String(s.node?.id ? '#' + s.node.id : s.node?.className || s.node?.nodeName).slice(0, 50),
          dy: Math.round(s.currentRect.y - s.previousRect.y),
          dh: Math.round(s.currentRect.height - s.previousRect.height),
        })),
      });
    }
  }).observe({ type: 'layout-shift', buffered: true });
  setTimeout(() => resolve(list), 300);
})`;

const results = [];
for (const frame of document.querySelectorAll('iframe')) {
  const shifts = frame.contentWindow ? await frame.contentWindow.eval(code) : [];
  results.push({
    width: frame.contentWindow?.innerWidth ?? frame.width,
    cls: +shifts.filter((s) => !s.input).reduce((sum, s) => sum + s.value, 0).toFixed(4),
    shifts: shifts.filter((s) => s.value > 0.001),
  });
}
JSON.stringify(results);
