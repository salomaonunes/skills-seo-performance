#!/usr/bin/env node
// Roda o checklist rápido de SEO (seo-snippet.js, ao lado deste arquivo) sem navegador:
// baixa o HTML de uma URL (ou lê um arquivo) e executa o snippet num jsdom, sem executar
// os scripts da página e sem os elementos noscript (o navegador com JS não os renderiza).
// A tabela sai no stdout; avisos e cabeçalho vão para o stderr.
//
// Uso:
//   node seo-check.cjs <url-ou-arquivo.html> [--url <url-da-página>] [--prod-host <host>]...
//
// --prod-host (repetível) define os hosts de produção (vira window.SEO_PROD_HOSTS no snippet).
// Sem ele, o host da canonical e das URLs do schema só gera aviso.
//
// --url define a URL usada como "location" da página (canonical e hreflang são comparados
// com ela). Para URL, o padrão é a URL final depois dos redirects. Para arquivo, o padrão é
// http://localhost/ (passe --url para uma comparação real).
//
// jsdom: procura em $JSDOM_PATH (a pasta node_modules/jsdom, a pasta node_modules ou a raiz
// de um repo) e, depois, na pasta atual (ex.: a raiz de um projeto com jsdom instalado).

const fs = require('fs');
const path = require('path');

const USAGE = 'uso: node seo-check.cjs <url-ou-arquivo.html> [--url <url-da-página>] [--prod-host <host>]...';

function fail(message, code = 1) {
  console.error(message);
  process.exit(code);
}

function parseArgs(argv) {
  const args = argv.slice(2);
  let source = null;
  let pageUrl = null;
  const prodHosts = [];
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--url') {
      pageUrl = args[i + 1];
      if (!pageUrl) fail(`--url sem valor.\n${USAGE}`);
      i += 1;
    } else if (arg === '--prod-host') {
      const host = args[i + 1];
      if (!host) fail(`--prod-host sem valor.\n${USAGE}`);
      prodHosts.push(host);
      i += 1;
    } else if (arg === '-h' || arg === '--help') {
      console.log(USAGE);
      process.exit(0);
    } else if (!source) {
      source = arg;
    } else {
      fail(`argumento inesperado: ${arg}\n${USAGE}`);
    }
  }
  if (!source) fail(USAGE);
  if (pageUrl) {
    try {
      new URL(pageUrl);
    } catch {
      fail(`--url não é uma URL absoluta: ${pageUrl}`);
    }
  }
  return { source, pageUrl, prodHosts };
}

function loadJsdom() {
  const starts = [process.env.JSDOM_PATH, process.cwd()].filter(Boolean);
  try {
    return require(require.resolve('jsdom', { paths: starts }));
  } catch {
    fail(
      [
        'jsdom não encontrado.',
        'Instale (npm i -D jsdom) ou aponte JSDOM_PATH para uma pasta node_modules/jsdom, por exemplo:',
        '  JSDOM_PATH=/caminho/do/repo/node_modules/jsdom node seo-check.cjs <url>',
        'ou rode o comando a partir da raiz de um repo com jsdom instalado (node_modules/jsdom).',
      ].join('\n'),
    );
  }
}

async function readPage(source, pageUrlOverride) {
  if (/^https?:\/\//i.test(source)) {
    let res;
    try {
      res = await fetch(source, {
        redirect: 'follow',
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; seo-check)' },
        signal: AbortSignal.timeout(30000),
      });
    } catch (e) {
      fail(`falha ao baixar ${source}: ${e.message}${e.cause?.code ? ` (${e.cause.code})` : ''}`);
    }
    if (!res.ok) fail(`HTTP ${res.status} em ${source} (use curl -s -o /dev/null -D - para ver o status)`);
    const html = await res.text();
    const finalUrl = res.url || source;
    if (finalUrl !== source) console.error(`redirecionou: ${source} -> ${finalUrl}`);
    return { html, pageUrl: pageUrlOverride || finalUrl, origin: `URL ${finalUrl}` };
  }
  let html;
  try {
    html = fs.readFileSync(source, 'utf8');
  } catch (e) {
    fail(`não consegui ler ${source}: ${e.message}`);
  }
  if (!pageUrlOverride) {
    console.error('aviso: arquivo sem --url, canonical e hreflang são comparados com http://localhost/');
  }
  return { html, pageUrl: pageUrlOverride || 'http://localhost/', origin: `arquivo ${source}` };
}

async function main() {
  const { source, pageUrl: pageUrlArg, prodHosts } = parseArgs(process.argv);
  const snippetPath = path.join(__dirname, 'seo-snippet.js');
  let snippet;
  try {
    snippet = fs.readFileSync(snippetPath, 'utf8');
  } catch (e) {
    fail(`não consegui ler o snippet em ${snippetPath}: ${e.message}`);
  }

  const { JSDOM } = loadJsdom();
  const { html, pageUrl, origin } = await readPage(source, pageUrlArg);
  console.error(`SEO técnico: ${pageUrl} (${origin})`);

  const dom = new JSDOM(html, { url: pageUrl, runScripts: 'outside-only' });
  const win = dom.window;
  win.document.querySelectorAll('noscript').forEach((n) => n.remove());
  win.console = console;
  win.SEO_PROD_HOSTS = prodHosts;
  try {
    win.eval(snippet);
  } catch (e) {
    fail(`erro ao rodar o snippet: ${e.message}`);
  }
}

main();
