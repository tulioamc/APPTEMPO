/* =====================================================================
   ABRIR E FECHAR COM ANIMAÇÃO (Time Sheet)
   Ao clicar no chevron, ele gira e o bloco cresce ou encolhe até a altura
   final. O conteúdo de baixo acompanha. Quem pede menos movimento no
   sistema (prefers-reduced-motion) continua vendo a troca direta.
   ===================================================================== */
const AF_MS = 240, AF_CURVA = 'cubic-bezier(.3, .7, .2, 1)';
const afAndando = new WeakMap();   // bloco em animação → função que termina na hora
const afSemMovimento = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
const afAltura = (bloco) => parseFloat(getComputedStyle(bloco).height) || 0;
const afConteudo = (bloco) => [...bloco.children].slice(1);   // o primeiro filho é o cabeçalho

/* Altura do bloco só com o cabeçalho (mede e devolve tudo como estava, sem piscar). */
function afAlturaFechado(bloco) {
  const itens = afConteudo(bloco), antes = itens.map(x => x.style.display);
  itens.forEach(x => { x.style.display = 'none'; });
  const h = afAltura(bloco);
  itens.forEach((x, i) => { x.style.display = antes[i]; });
  return h;
}

/* bloco: elemento cujo primeiro filho é o cabeçalho. seta(): o chevron atual.
   aberto: estado de agora. troca(): muda o estado de verdade. giro: [fechado, aberto] em graus,
   medidos sobre o desenho que o chevron tem com o bloco aberto. */
function abreFecha({ bloco, seta, aberto, troca, giro }) {
  const emCurso = bloco && afAndando.get(bloco);
  if (emCurso) { const fechava = emCurso.fechando; emCurso.termina(); if (fechava) aberto = false; }
  if (!bloco || !bloco.animate || afSemMovimento()) return troca();
  const de = afAltura(bloco);
  if (!aberto) troca();   // abrir: o conteúdo entra já, e o bloco cresce até ele
  const para = aberto ? afAlturaFechado(bloco) : afAltura(bloco);
  const op = { duration: AF_MS, easing: AF_CURVA, fill: 'forwards' };
  const [a0, a1] = aberto ? [giro[1], giro[0]] : giro;
  /* o corte vai dentro da animação: ao abrir, o redesenho tira o overflow do style e o conteúdo aparecia inteiro de uma vez */
  const corta = `inset(0 round ${getComputedStyle(bloco).borderTopLeftRadius || '0px'})`;
  const anims = [bloco.animate([{ height: de + 'px', clipPath: corta }, { height: para + 'px', clipPath: corta }], op)];
  afConteudo(bloco).forEach(x => anims.push(x.animate([{ opacity: aberto ? 1 : 0 }, { opacity: aberto ? 0 : 1 }], op)));
  const s = seta(); if (s) anims.push(s.animate([{ transform: `rotate(${a0}deg)` }, { transform: `rotate(${a1}deg)` }], op));
  const corte = bloco.style.overflow; bloco.style.overflow = 'hidden';
  let t = 0;
  const termina = () => {
    clearTimeout(t); afAndando.delete(bloco);
    if (aberto) troca();   // fechar: o conteúdo só sai no fim
    anims.forEach(x => x.cancel()); bloco.style.overflow = corte;
  };
  t = setTimeout(termina, AF_MS);
  afAndando.set(bloco, { termina, fechando: aberto });
}

/* Painéis que guardam o estado nas configurações (Tarefas de hoje, Projetos ativos): chevR fechado, chevD aberto. */
function painelAbreFecha(el, chave) {
  const bloco = el.closest('.panel');
  const troca = () => { markUserAction(); db.setSetting(chave, !db.setting(chave, false)); render(); };   // render já: a altura final precisa do conteúdo novo na tela
  if (_tocando()) return troca();   // celular logo depois de rolar: o redesenho espera a rolagem acabar
  abreFecha({
    bloco, giro: [-90, 0], aberto: !db.setting(chave, false),
    seta: () => bloco.querySelector(':scope > .panel-h [aria-expanded] svg'),
    troca,
  });
}
