/* =====================================================================
   ABRIR E FECHAR COM ANIMAÇÃO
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
  const op = { duration: AF_MS, easing: AF_CURVA, fill: 'forwards' };
  const [a0, a1] = aberto && trocaAntes ? [giro[1] - giro[0], 0] : aberto ? [giro[1], giro[0]] : giro;
  /* o corte vai dentro da animação: ao abrir, o redesenho tira o overflow do style e o conteúdo aparecia inteiro de uma vez */
  const corta = `inset(0 round ${getComputedStyle(bloco).borderTopLeftRadius || '0px'})`;
  const anims = [bloco.animate([{ height: de + 'px', clipPath: corta, flexShrink: 0 }, { height: para + 'px', clipPath: corta, flexShrink: 0 }], op)];   // dentro de uma coluna flex, o corte deixava o bloco encolher até zero
  if (margem) anims.push(bloco.animate([{ marginBottom: margem[aberto ? 1 : 0] + 'px' }, { marginBottom: margem[aberto ? 0 : 1] + 'px' }], op));
  conteudo(bloco).forEach(x => anims.push(x.animate([{ opacity: antes ? 0 : 1 }, { opacity: antes ? 1 : 0 }], op)));
  const s = seta(); if (s) anims.push(s.animate([{ transform: `rotate(${a0}deg)` }, { transform: `rotate(${a1}deg)` }], op));
  const corte = bloco.style.overflow; bloco.style.overflow = 'hidden';
  let t = 0;
  const termina = () => {
    clearTimeout(t); afAndando.delete(bloco);
    if (!antes) troca();   // fechar: o conteúdo só sai no fim
    anims.forEach(x => x.cancel()); bloco.style.overflow = corte;
  };
  t = setTimeout(termina, AF_MS);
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
  const op = { duration: AF_MS, easing: AF_CURVA, fill: 'forwards' }, zero = { height: '0px', minHeight: '0px', paddingTop: '0px', paddingBottom: '0px', marginTop: '0px', marginBottom: '0px', opacity: 0, clipPath: 'inset(0)', flexShrink: 0 };
  const anims = itens().map(x => {
    if (x.nodeName === 'TR') return x.animate([{ opacity: aberto ? 1 : 0 }, { opacity: aberto ? 0 : 1 }], op);   // linha de tabela não muda de altura
    const c = getComputedStyle(x), cheio = { clipPath: 'inset(0)', opacity: c.opacity, flexShrink: 0 };
    ['height', 'minHeight', 'paddingTop', 'paddingBottom', 'marginTop', 'marginBottom'].forEach(k => { cheio[k] = c[k]; });
    if (cheio.minHeight === 'auto') cheio.minHeight = '0px';
    return x.animate(aberto ? [cheio, zero] : [zero, cheio], op);
  });
  const s = seta(); if (s) { const [a0, a1] = aberto ? [giro[1], giro[0]] : giro; anims.push(s.animate([{ transform: `rotate(${a0}deg)` }, { transform: `rotate(${a1}deg)` }], op)); }
  let t = 0;
  const termina = () => { clearTimeout(t); afListas.delete(chave); if (aberto) troca(); anims.forEach(x => x.cancel()); };
  t = setTimeout(termina, AF_MS);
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
