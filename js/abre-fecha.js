/* =====================================================================
   ABRIR E FECHAR COM ANIMAÇÃO
   Ao clicar no chevron, ele gira e o bloco cresce ou encolhe até a altura
   final. O conteúdo de baixo acompanha. Quem pede menos movimento no
   sistema (prefers-reduced-motion) continua vendo a troca direta.
   ===================================================================== */
/* "Cascata" (escolhida pelo Tulio em 29/12): o bloco abre e as linhas chegam uma depois da outra; a seta passa um pouquinho do ponto e volta. */
const AF_MS = 240, AF_CURVA = 'cubic-bezier(.3, .7, .2, 1)';
const AF_ABRE = 460, AF_FECHA = 340, AF_ENTRA = 'cubic-bezier(.16, .9, .3, 1)', AF_SAI = 'cubic-bezier(.6, 0, .9, .35)', AF_DOIS = 'cubic-bezier(.65, 0, .35, 1)', AF_SETA = 'cubic-bezier(.3, 1.7, .45, 1)', AF_MAX = 12;
const afPasso = (n) => Math.min(65, 360 / Math.max(1, n));
/* as linhas de verdade: se o conteúdo é uma caixa só, as de dentro dela */
function afLinhas(l) { for (let v = 0; v < 3 && l.length === 1 && l[0].children.length; v++) { const f = [...l[0].children].filter(x => !x.matches('thead, colgroup, style')); if (l[0].nodeName === 'TR' || !f.length || (f[1] && f[1].offsetTop < f[0].offsetTop + f[0].offsetHeight - 2 && f[1].getClientRects().length)) break; l = f; } return l; }
const afAndando = new WeakMap();   // bloco em animação → função que termina na hora
const afSemMovimento = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
const afAltura = (bloco) => parseFloat(getComputedStyle(bloco).height) || 0;
const afConteudo = (bloco) => [...bloco.children].slice(1);   // o primeiro filho é o cabeçalho

/* Altura do bloco só com o cabeçalho (mede e devolve tudo como estava, sem piscar). */
function afAlturaFechado(bloco, conteudo = afConteudo) {
  const itens = conteudo(bloco), antes = itens.map(x => x.style.display);
  itens.forEach(x => { x.style.display = 'none'; });
  const h = afAltura(bloco);
  itens.forEach((x, i) => { x.style.display = antes[i]; });
  return h;
}

/* bloco: elemento cujo primeiro filho é o cabeçalho. seta(): o chevron atual.
   aberto: estado de agora. troca(): muda o estado de verdade. giro: [fechado, aberto] em graus,
   medidos sobre o desenho que o chevron tem com o bloco aberto. conteudo(bloco): o que aparece e some
   (sem isso, tudo depois do cabeçalho). refaz(): acha o bloco de novo quando a troca monta a tela do zero.
   trocaAntes: fechado também tem conteúdo (um resumo), então a troca vem primeiro nos dois sentidos. */
function abreFecha({ bloco, seta, aberto, troca, giro, conteudo = afConteudo, refaz, trocaAntes, margem }) {
  const emCurso = bloco && afAndando.get(bloco);
  if (emCurso) { const fechava = emCurso.fechando; emCurso.termina(); if (fechava) aberto = false; }
  if (!bloco || !bloco.animate || afSemMovimento()) return troca();
  const de = afAltura(bloco);
  const antes = !aberto || trocaAntes;
  if (antes) { troca(); if (refaz) bloco = refaz() || bloco; }   // abrir: o conteúdo entra já, e o bloco cresce até ele
  const para = antes ? afAltura(bloco) : afAlturaFechado(bloco, conteudo);
  const linhas = afLinhas(conteudo(bloco)), n = Math.min(AF_MAX, linhas.length), pa = afPasso(n), ms = antes ? AF_ABRE : AF_FECHA, espera = antes ? 0 : 90;
  const op = { duration: ms, delay: espera, easing: antes ? AF_ENTRA : AF_DOIS, fill: 'both' }, fim = antes ? Math.max(ms, 70 + n * pa + 420) : ms + espera;
  const [a0, a1] = aberto && trocaAntes ? [giro[1] - giro[0], 0] : aberto ? [giro[1], giro[0]] : giro;
  /* o corte vai dentro da animação: ao abrir, o redesenho tira o overflow do style e o conteúdo aparecia inteiro de uma vez */
  const corta = `inset(0 round ${getComputedStyle(bloco).borderTopLeftRadius || '0px'})`;
  const anims = [bloco.animate([{ height: de + 'px', clipPath: corta, flexShrink: 0 }, { height: para + 'px', clipPath: corta, flexShrink: 0 }], op)];   // dentro de uma coluna flex, o corte deixava o bloco encolher até zero
  if (margem) anims.push(bloco.animate([{ marginBottom: margem[aberto ? 1 : 0] + 'px' }, { marginBottom: margem[aberto ? 0 : 1] + 'px' }], op));
  linhas.forEach((x, i) => { const k = Math.min(i, AF_MAX - 1); anims.push(antes ? x.animate([{ opacity: 0, transform: 'translateY(-22px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 70 + k * pa, easing: AF_ENTRA, fill: 'both' })
    : x.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-14px)' }], { duration: 180, delay: Math.min(160, Math.max(0, n - 1 - k) * 40), easing: AF_SAI, fill: 'both' })); });
  const s = seta(); if (s) s.animate([{ transform: `rotate(${a0}deg)` }, { transform: `rotate(${a1}deg)` }], { duration: 520, easing: AF_SETA, fill: antes ? 'none' : 'forwards' }).id = 'af-seta';
  const corte = bloco.style.overflow; bloco.style.overflow = 'hidden';
  let t = 0;
  const termina = () => {
    clearTimeout(t); afAndando.delete(bloco);
    if (!antes) troca();   // fechar: o conteúdo só sai no fim
    anims.forEach(x => x.cancel()); bloco.style.overflow = corte;
    const g = seta(); if (!antes && g) g.getAnimations().forEach(x => x.id === 'af-seta' && x.cancel());
  };
  t = setTimeout(termina, fim);
  afAndando.set(bloco, { termina, fechando: aberto });
}

/* Linhas soltas de uma lista (subtarefas, tarefas de um deadline, resumo do mês), sem um bloco só delas em volta:
   cada linha cresce ou encolhe. itens(): as linhas de agora. chave: não deixa duas animações da mesma lista juntas. */
const afListas = new Map();
function abreFechaLinhas({ chave, itens, seta, aberto, troca, giro }) {
  const emCurso = afListas.get(chave);
  if (emCurso) { emCurso.termina(); if (emCurso.fechando) aberto = false; }
  if (afSemMovimento()) return troca();
  if (!aberto) troca();
  const lista = itens(), n = Math.min(AF_MAX, lista.length), op = { duration: aberto ? 260 : 340, easing: aberto ? AF_DOIS : AF_ENTRA, fill: 'both' }, zero = { height: '0px', minHeight: '0px', paddingTop: '0px', paddingBottom: '0px', marginTop: '0px', marginBottom: '0px', opacity: 0, clipPath: 'inset(0)', flexShrink: 0 };
  const anims = lista.map((x, i) => {
    const k = Math.min(i, AF_MAX - 1); op.delay = aberto ? Math.max(0, n - 1 - k) * Math.min(30, 160 / (n || 1)) : k * Math.min(45, 280 / (n || 1));   // cascata: descem em ordem e recolhem de baixo para cima
    if (x.nodeName === 'TR') return x.animate([{ opacity: aberto ? 1 : 0, transform: aberto ? 'none' : 'translateY(-14px)' }, { opacity: aberto ? 0 : 1, transform: aberto ? 'translateY(-10px)' : 'none' }], op);   // linha de tabela não muda de altura
    const c = getComputedStyle(x), cheio = { clipPath: 'inset(0)', opacity: c.opacity, flexShrink: 0 };
    ['height', 'minHeight', 'paddingTop', 'paddingBottom', 'marginTop', 'marginBottom'].forEach(k => { cheio[k] = c[k]; });
    if (cheio.minHeight === 'auto') cheio.minHeight = '0px';
    return x.animate(aberto ? [cheio, zero] : [zero, cheio], op);
  });
  const s = seta(); if (s) { const [a0, a1] = aberto ? [giro[1], giro[0]] : giro; s.animate([{ transform: `rotate(${a0}deg)` }, { transform: `rotate(${a1}deg)` }], { duration: 520, easing: AF_SETA, fill: aberto ? 'forwards' : 'none' }).id = 'af-seta'; }
  let t = 0;
  const termina = () => { clearTimeout(t); afListas.delete(chave); if (aberto) troca(); anims.forEach(x => x.cancel()); const g = seta(); if (aberto && g) g.getAnimations().forEach(x => x.id === 'af-seta' && x.cancel()); };
  t = setTimeout(termina, aberto ? (anims.length ? 430 : 60) : 640);
  afListas.set(chave, { termina, fechando: aberto });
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
