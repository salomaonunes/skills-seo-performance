// Checklist rápido de SEO técnico (skill seo-checklist, references/checklist.md). Cole no console do DevTools.
// Antes de colar, defina os hosts de produção do site (sem eles, o host da canonical e das URLs do schema só gera aviso):
//   window.SEO_PROD_HOSTS = ['www.exemplo.com', 'www.exemplo.com.br'];
(() => {
  const rows = [];
  const add = (st, item, detalhe = '') => rows.push({ st, item, detalhe });
  const ok = (item, detalhe) => add('✅', item, detalhe);
  const bad = (item, detalhe) => add('❌', item, detalhe);
  const warn = (item, detalhe) => add('⚠️', item, detalhe);
  const trim = (p) => p.replace(/\/+$/, '') || '/';
  const loc = new URL(location.href);
  const lp = loc.pathname;
  // Hosts de produção do site (um por país/domínio). Configure com window.SEO_PROD_HOSTS.
  const PROD_HOSTS = new Set(Array.isArray(window.SEO_PROD_HOSTS) ? window.SEO_PROD_HOSTS : []);
  const hasProdHosts = PROD_HOSTS.size > 0;

  // 1. Canonical
  const canons = document.querySelectorAll('link[rel="canonical"]');
  let canon = null;
  if (canons.length !== 1) bad('Canonical', `${canons.length} tags (esperado: 1)`);
  if (canons.length) {
    const href = canons[0].getAttribute('href') || '';
    try {
      canon = new URL(href, loc.href);
    } catch {
      bad('Canonical', `href malformada: "${href}"`);
    }
  }
  if (canon) {
    const cp = canon.pathname;
    if (!hasProdHosts) warn('Canonical host', `${canon.host} (defina window.SEO_PROD_HOSTS para validar)`);
    else if (!PROD_HOSTS.has(canon.host)) bad('Canonical host', canon.href);
    else ok('Canonical host', canon.host);
    if (canon.protocol !== 'https:') bad('Canonical protocolo', canon.protocol);
    if (canon.search || canon.hash)
      warn('Canonical com query/hash', `${canon.search}${canon.hash}`);
    if (cp === lp) ok('Canonical x caminho', 'igual');
    else if (trim(cp) === trim(lp))
      warn('Canonical x caminho', `difere só na barra final: ${cp} x ${lp}`);
    else bad('Canonical x caminho', `difere: ${cp} x ${lp}`);
    const segs = cp.split('/').filter(Boolean);
    segs.forEach((s, i) => {
      if (s === segs[i + 1]) bad('Canonical segmento repetido', `/${s}/${s}`);
    });
    lp.split('/')
      .filter(Boolean)
      .forEach((s) => {
        if (!segs.includes(s)) bad('Canonical sem segmento', `"${s}" do caminho acessado sumiu`);
      });
  }

  // Meta robots
  const robots = document.querySelector('meta[name="robots"]');
  if (!robots) warn('Meta robots', 'ausente (indexa por padrão)');
  else if (/noindex/i.test(robots.content))
    warn('Meta robots', `${robots.content}: confirme que é de propósito`);
  else ok('Meta robots', robots.content);

  // 2. Hreflang
  const alts = [...document.querySelectorAll('link[rel="alternate"][hreflang]')];
  if (!alts.length) warn('Hreflang', 'nenhum (ok se a página existe em um só país)');
  else {
    console.table(alts.map((a) => ({ hreflang: a.hreflang, href: a.href })));
    if (!canon) warn('Hreflang', 'sem canonical para comparar');
    else if (alts.some((a) => a.href === canon.href)) ok('Hreflang', 'inclui a própria página');
    else bad('Hreflang', 'não inclui a própria página (canonical)');
    if (alts.some((a) => a.hreflang === 'x-default')) ok('x-default', 'presente');
    else warn('x-default', 'ausente');
  }

  // 4. Headings
  // H1: conta todos os <h1> do HTML, ocultos inclusive.
  const h1s = document.querySelectorAll('h1');
  if (h1s.length === 1) ok('H1', '1 (contagem inclui ocultos)');
  else bad('H1', `${h1s.length} H1 (esperado: 1; contagem inclui ocultos)`);
  // Saltos: ignora heading oculto (hidden, aria-hidden="true", display:none ou visibility:hidden,
  // no próprio ou em ancestral).
  const isHidden = (el) => {
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
      const st = getComputedStyle(e);
      if (
        e.hidden ||
        e.getAttribute('aria-hidden') === 'true' ||
        st.display === 'none' ||
        st.visibility === 'hidden'
      )
        return true;
    }
    return false;
  };
  let prev = 0;
  document.querySelectorAll('h1,h2,h3,h4,h5,h6').forEach((h) => {
    if (isHidden(h)) return;
    const lvl = Number(h.tagName[1]);
    if (prev && lvl > prev + 1)
      bad('Heading pula nível', `H${prev} → H${lvl}: "${h.textContent.trim().slice(0, 60)}"`);
    prev = lvl;
  });

  // 3. Dados estruturados
  const types = new Set();
  const checkBreadcrumb = (bc) => {
    const items = [].concat(bc.itemListElement || []);
    if (!items.length) {
      warn('BreadcrumbList', 'sem itens');
      return;
    }
    const before = rows.length;
    items.forEach((li, i) => {
      if (li.position == null || !li.name)
        bad('BreadcrumbList', `ListItem ${i + 1} sem position ou name`);
      if (i < items.length - 1 && !li.item) {
        bad('BreadcrumbList', `ListItem ${i + 1} sem item${li['@id'] ? ' (só tem @id)' : ''}`);
      }
    });
    if (rows.length === before) ok('BreadcrumbList', `${items.length} itens`);
  };
  const warnedUrls = new Set();
  const checkUrl = (key, value) => {
    let host = '';
    try {
      host = new URL(value).host;
    } catch {
      host = '';
    }
    if (!hasProdHosts || PROD_HOSTS.has(host) || warnedUrls.has(value)) return;
    warnedUrls.add(value);
    warn('URL no schema fora da produção', `${key}: ${value}`);
  };
  // Só item, url e @id (em qualquer nível, inclusive item: {"@id": ...}) são checados.
  // Tudo dentro de sameAs, parentOrganization, author, image, logo, thumbnailUrl e contentUrl
  // fica de fora. @context nunca entra porque não é uma das chaves checadas.
  const URL_KEYS = new Set(['item', 'url', '@id']);
  const SKIP_URL_KEYS = new Set([
    'sameAs',
    'parentOrganization',
    'author',
    'image',
    'logo',
    'thumbnailUrl',
    'contentUrl',
  ]);
  const visit = (node, key = '', skipUrls = false) => {
    if (Array.isArray(node)) return node.forEach((v) => visit(v, key, skipUrls));
    if (typeof node === 'string') {
      if (!skipUrls && URL_KEYS.has(key) && /^https?:/i.test(node)) checkUrl(key, node);
      return;
    }
    if (!node || typeof node !== 'object') return;
    const ts = [].concat(node['@type'] || []);
    ts.forEach((t) => types.add(t));
    if (ts.includes('BreadcrumbList')) checkBreadcrumb(node);
    if (ts.includes('FAQPage')) {
      const qs = [].concat(node.mainEntity || []);
      if (!qs.length) bad('FAQPage', 'sem mainEntity (0 perguntas)');
      else ok('FAQPage', `${qs.length} perguntas`);
    }
    Object.entries(node).forEach(([k, v]) => visit(v, k, skipUrls || SKIP_URL_KEYS.has(k)));
  };
  document.querySelectorAll('script[type="application/ld+json"]').forEach((s, n) => {
    let data;
    try {
      data = JSON.parse(s.textContent);
    } catch (e) {
      bad(`JSON-LD #${n + 1}`, `JSON inválido: ${e.message}`);
      return;
    }
    ok(`JSON-LD #${n + 1}`, 'parseia');
    visit(data);
  });
  rows.push({ st: '—', item: 'Tipos encontrados', detalhe: [...types].join(', ') || 'nenhum' });

  console.table(rows);
  console.log(
    `❌ ${rows.filter((r) => r.st === '❌').length} · ⚠️ ${
      rows.filter((r) => r.st === '⚠️').length
    }`,
  );
})();
