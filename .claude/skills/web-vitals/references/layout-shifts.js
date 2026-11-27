// Cole no `javascript_tool` (Claude in Chrome) com a página já carregada.
// `buffered: true` devolve todos os layout shifts desde o início do carregamento.
// Para cada shift: valor, momento (ms) e os elementos que se mexeram, com quanto mudaram
// de posição (dx/dy) e de tamanho (dw/dh). dh > 0 num container = algo cresceu dentro dele.
const shifts = await new Promise((resolve) => {
  const list = [];
  new PerformanceObserver((entries) => {
    for (const e of entries.getEntries()) {
      list.push({
        value: +e.value.toFixed(4),
        at: Math.round(e.startTime),
        input: e.hadRecentInput,
        sources: e.sources.map((s) => ({
          node: String(s.node?.id ? `#${s.node.id}` : s.node?.className || s.node?.nodeName).slice(0, 50),
          dx: Math.round(s.currentRect.x - s.previousRect.x),
          dy: Math.round(s.currentRect.y - s.previousRect.y),
          dw: Math.round(s.currentRect.width - s.previousRect.width),
          dh: Math.round(s.currentRect.height - s.previousRect.height),
        })),
      });
    }
  }).observe({ type: 'layout-shift', buffered: true });
  setTimeout(() => resolve(list), 300);
});
JSON.stringify({
  viewport: [innerWidth, innerHeight],
  cls: +shifts.filter((s) => !s.input).reduce((sum, s) => sum + s.value, 0).toFixed(4),
  shifts,
});
