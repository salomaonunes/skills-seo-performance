# Área: CLS (saltos de layout)

Em site com export estático, o que importa é o **HTML que sai do build**:
tudo que só se resolve no client (feature flag avaliada no navegador, medição via `ResizeObserver`, `useViewport`)
muda o layout depois do primeiro paint e vira layout shift.

## 1. Medir no navegador

1. Abra a página numa aba nova (build de produção local servido com `serve-gzip.py`, ou o ambiente publicado; se o projeto tiver uma skill de rodar local, use-a). Tire um screenshot
   antes de rodar JS: aba em segundo plano devolve medidas zeradas.
   **Abas:** abra abas próprias (`tabs_context_mcp` → `tabs_create_mcp`), nunca reutilize as do
   usuário, e anote o `tabId` de cada uma. Ao terminar, inclusive quando parar por erro, bloqueio
   ou pedido do usuário, feche todas com `tabs_close_mcp` antes da resposta final e confira com
   `tabs_context_mcp` que nenhuma sua sobrou. Feche só as que você abriu: outras sessões podem
   estar testando no mesmo Chrome. Chamada por outra skill que já tem aba aberta, use a dela e
   deixe o fechamento com ela. Só deixe aberta se o usuário pedir, e diga qual.
2. Rode [`references/layout-shifts.js`](layout-shifts.js) no `javascript_tool`. Ele usa
   `buffered: true`, então pega os shifts desde o início do carregamento.
3. Leia cada entrada pelo `sources`:
   - `dh > 0` num container (ex.: o header): algo **cresceu** dentro dele. Procure o filho que
     aparece depois da hidratação e compare a altura dele com o espaço disponível (min-height e
     padding do pai).
   - `dy` igual em vários blocos grandes: um **offset de cima** mudou (banner fixo, spacer, margin
     calculada em JS com valor padrão diferente do real).
   - Vários `#text` com `dx`/`dy` pequenos ao mesmo tempo: troca de **fonte**.
   - Classes de terceiros (chat, popup): fora do escopo, só registre.
4. Pra confirmar a causa sem mexer no código, esconda o suspeito e meça de novo
   (`el.style.setProperty('display', 'none', 'important')` → altura → `removeProperty`).
5. Responsivo e número final: meça em **carga real**, com
   [`references/cls-puppeteer.cjs`](cls-puppeteer.cjs). Ele abre a página como nível
   superior (não iframe), em mobile 412px (CPU 4x, rede lenta) e desktop 1350px, com cache
   desligado e 5 cargas por perfil, e imprime o CLS de cada carga e os shifts > 0,005:
   ```bash
   # na raiz do projeto (usa o puppeteer do node_modules dele); CHROME_PATH é opcional
   CHROME_PATH=$(command -v google-chrome) node <pasta-da-skill>/references/cls-puppeteer.cjs http://localhost:<porta> / /outra-pagina
   ```
   Num build estático servido localmente o resultado fica mais próximo da produção que no dev server.
   Cada shift sai como `elemento in #ancestral-com-id "texto" yAntes->yDepois hAntes->hDepois`.
   `y...->0 h...->0` quer dizer que o elemento **saiu da área visível** (foi empurrado pra baixo da
   tela), não que sumiu: procure acima dele o que cresceu depois da hidratação.
   **Não use iframe pra medir CLS:** o iframe nasce com 300px e só depois ganha a largura final,
   então o `<picture>` escolhe a fonte mobile, margens colapsam diferente e aparecem shifts que não
   existem pro usuário (ex.: 0,07 no iframe e 0 em carga real na mesma página).
   [`references/layout-shifts-iframes.js`](layout-shifts-iframes.js) serve só pra
   achar candidatos rápido; confirme qualquer achado no script acima antes de corrigir.

## 2. Conferir o HTML estático

O valor que o servidor manda é o que o usuário vê antes do JS. Confira com `curl` (dev server ou
build), sem navegador:

```bash
curl -s http://localhost:2000/ | grep -oE 'id="<id-do-elemento>"[^>]*style="[^"]*"'
```

Se o valor (ex.: `margin-top:42px`) for diferente do medido depois da hidratação (56px), o salto
é esse: o padrão no SSR precisa bater com a altura real.

## 3. Corrigir

- **Componente que só aparece no client**: reserve o espaço no CSS (altura do pai calculada pra
  caber o maior estado: `padding + altura do filho = min-height`). Placeholder só se o elemento
  empurrar outros; espaço vazio quando a flag está desligada também é um problema.
- **Componente montado só no client pra economizar DOM/JS** (ex.: carrossel que só monta abaixo de
  um breakpoint depois da hidratação): se ele estiver na primeira tela em algum país/breakpoint, o
  conteúdo de baixo é empurrado e o CLS dispara (visto: 0,057 → 0,308 no ES mobile, onde o hero é
  mais baixo). Meça em todas as variações antes de adotar; na dúvida, mantenha no SSR.
- **Altura calculada em JS** (hook que mede e devolve um número): o valor padrão (SSR) tem que ser
  a altura real. JS não sabe o viewport no SSR, então, se a altura variar por breakpoint, ela
  precisa vir do CSS (media query/CSS var), não de um número.
- Valide de novo com o script: o CLS da região corrigida deve sumir. Anote os shifts que
  sobraram e a origem de cada um na descrição da tarefa.
