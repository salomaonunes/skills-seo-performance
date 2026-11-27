# Área: INP e TBT (interação e bloqueio da thread principal)

INP é de campo (interações reais); no laboratório o indicador mais próximo é o **TBT**.

## Medir

- **Real**: INP de campo (mobile e desktop, `field.md`). INP bom no campo = TBT alto é problema de
  nota de laboratório, não de usuário.
- **Produção**: TBT do WebPageTest com a fatia por origem (`vitals.php` do WebPageTest; veja "De onde vem cada número" no SKILL.md):
  quanto é nosso código, GTM, pixel, sem origem.
- **Nosso código, entre versões** (laboratório local, terceiros bloqueados):
  `lighthouse-compare.sh` com 7 cargas, olhando **trabalho da thread principal** e **CPU do nosso
  JS**; o TBT local (celular simulado) pode nem se mexer com +1 s de trabalho. No JSON do
  Lighthouse: `mainthread-work-breakdown`, `bootup-time` (por arquivo), `long-tasks`; hidratação do
  React aparece no arquivo do framework.

## Causas comuns e correções

- **Bundle grande**: componente pesado importado de forma estática numa página que nem sempre o
  mostra. Wrapper de lazy load (ex.: `react-lazyload`) **não** divide código: use import dinâmico
  (Next: `next/dynamic` com `ssr: true` se o conteúdo precisa estar no HTML).
- **Hidratação de muito DOM**: mais blocos renderizados no servidor = mais trabalho de hidratação.
  Corte duplicação (ex.: slider + grade com o mesmo conteúdo) antes de cortar conteúdo.
- **Estilo/layout caro**: seções longas abaixo da dobra podem usar
  `content-visibility: auto` + `contain-intrinsic-size` (cuidado com âncoras e scroll até elas).
- **Handlers lentos**: quebre trabalho longo (`setTimeout`/`requestIdleCallback`/`scheduler.yield`),
  evite re-render da página inteira num clique.
- **Terceiros**: carregue depois da interação ou em idle; registre o que é de outro time (tags do
  GTM) com a fatia do `vitals.php` e entregue pro dono em vez de mexer.
