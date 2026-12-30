/* V3.05.114 — Gaveta do projeto (página de teste aprovada pelo Tulio em 30/12):
   o conteúdo da aba sai para um lado e o novo entra pelo outro; a folha cinza sobe junto com os blocos; o check dá "Feito" e o verde completa a linha.
   As abas em si deslizam pelo motor de js/animacoes-telas.js (AN_GRUPO). */
/* os blocos de uma área: desce por quem só embrulha outros blocos */
function anPecas(raiz) {
  let l = [...raiz.children];
  for (let v = 0; v < 2 && l.length < 3; v++) l = l.flatMap(x => x.children.length > 1 && x.offsetHeight > 60 && getComputedStyle(x).backgroundColor === 'rgba(0, 0, 0, 0)' && !x.matches('table, form, ul, ol') ? [...x.children] : [x]);
  return l.map(x => [x, x.getBoundingClientRect()]).filter(([, r]) => anNaTela(r) && r.height > 4).map(([x]) => x).slice(0, 14);
}
/* Troca de aba na gaveta do projeto: os blocos da aba antiga saem para um lado, um a um, e os da nova entram pelo outro, no sentido em que a pílula corre.
   troca() redesenha a gaveta; a área antiga é a própria, tirada da tela, sem cópia. */
function anTrocaAba(box, frente, troca) {
  const velho = box.querySelector('.db'); if (!velho || !anPode()) { troca(); return; }
  box.querySelectorAll('.an-sai-aba').forEach(x => x.remove());
  const m = { l: velho.offsetLeft, t: velho.offsetTop, w: velho.offsetWidth, h: Math.min(velho.offsetHeight, box.offsetHeight - velho.offsetTop), s: velho.scrollTop }, lado = frente ? 1 : -1;
  troca(); const novo = box.querySelector('.db'); if (!novo || novo === velho) return;
  novo.scrollTop = 0;
  velho.classList.add('an-sai-aba'); velho.inert = true; velho.setAttribute('aria-hidden', 'true'); velho.querySelectorAll('[id], [name]').forEach(x => { x.removeAttribute('id'); x.removeAttribute('name'); });
  velho.style.cssText = `left:${m.l}px;top:${m.t}px;width:${m.w}px;height:${m.h}px`; box.append(velho); velho.scrollTop = m.s;
  const v = anPecas(velho), n = anPecas(novo), dv = Math.min(28, 140 / (v.length || 1)), dn = Math.min(55, 330 / (n.length || 1)), x = Math.round(m.w * .09);
  v.forEach((e, i) => anima(e, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateX(${-lado * x}px)` }], 200, { delay: i * dv, easing: AN_ACELERA, fill: 'both' }));
  n.forEach((e, i) => anima(e, [{ opacity: 0, transform: `translateX(${lado * x}px)` }, { opacity: 1, transform: 'none' }], 460, { delay: 190 + i * dn, easing: AN_ENTRA }));
  novo.classList.add('an-entra-aba');
  setTimeout(() => velho.remove(), 210 + v.length * dv); setTimeout(() => novo.classList.remove('an-entra-aba'), 680 + n.length * dn);
}

/* linha já pintada de verde (gaveta, Conteúdo): a pílula inverte para branco, senão some no fundo */
function anNoVerde(el) {
  for (let x = el.parentElement, v = 0; x && v < 4; x = x.parentElement, v++) { const m = (getComputedStyle(x).backgroundColor.match(/[\d.]+/g) || []).map(Number); if (m.length < 3 || m[3] === 0) continue; return m[1] > 150 && m[1] - m[0] > 45 && m[1] - m[2] > 35; }
  return false;
}
/* os checks de conclusão que são botões (gaveta do projeto, Tarefas de hoje, Calendário, cartões): espera a tela se redesenhar e anima no botão novo */
const AN_CKS = '.tk-row-check, .tkd-ck, .pjc-ck, .hj-ck[data-act], .pl-todo-ck', anCkId = (b) => b.dataset.id || b.dataset.tid, anMarcado = (b) => /^Reabrir/.test(b.getAttribute('aria-label') || '');
const AN_VERDE = '#77DB89', AN_LINHAS = '.tk, .tkd-sub, .pjc-tk, .hj-l, .rep-li, .pl-evento, .pl-tg-li, tr';
/* A barra: o verde sai da bolinha e completa a linha inteira. Onde a linha não fica verde de vez, ele passa e se apaga. volta: recolhe até a bolinha. */
function anBarra(linha, ck, fica, volta) {
  if (!linha || !anPode()) return null; const l = rectNaTela(linha), c = rectNaTela(ck), b = document.createElement('i'); if (l.width < 40 || l.height < 8) return null;
  const x = c.left + c.width / 2 - l.left, y = c.top + c.height / 2 - l.top, R = Math.hypot(Math.max(x, l.width - x), l.height) + 4, z = l.width / (linha.offsetWidth || l.width);
  b.className = 'an-barra'; b.setAttribute('aria-hidden', 'true'); b.style.cssText = `left:${l.left}px;top:${l.top}px;width:${l.width}px;height:${l.height}px;border-radius:${getComputedStyle(linha).borderRadius.split(' ').map(v => /px$/.test(v) ? parseFloat(v) * z + 'px' : v).join(' ')}`; document.body.append(b);
  const pn = linha.closest('.panel'), q = pn && rectNaTela(pn); if (q && Math.abs(q.bottom - l.bottom) < 3) { const rp = getComputedStyle(pn).borderBottomLeftRadius; b.style.borderBottomLeftRadius = b.style.borderBottomRightRadius = rp; }
  const nada = `circle(0px at ${x}px ${y}px)`, cheio = `circle(${R}px at ${x}px ${y}px)`, fim = () => { b.remove(); removeEventListener('scroll', rola, true); }, rola = () => { if (!linha.isConnected || Math.abs(rectNaTela(linha).top - l.top) > 3) fim(); }; addEventListener('scroll', rola, true);   // o app do Mac avisa "rolou" mesmo quando a tela só se redesenhou: só sai se a linha andou de verdade
  if (volta) { const a = anima(b, [{ clipPath: cheio, opacity: 1 }, { clipPath: nada, opacity: 1 }], 420, { easing: AN_VAIVEM, fill: 'both' }); a.onfinish = a.oncancel = fim; return b; }
  anima(b, [{ clipPath: nada }, { clipPath: cheio }], 340, { delay: AN_FEITO - 60, easing: 'cubic-bezier(.4, 0, .6, 1)', fill: 'both' });
  if (!fica) { const a = anima(b, [{ opacity: 1 }, { opacity: 0 }], 420, { delay: AN_FEITO + 420, easing: 'ease', fill: 'both' }); a.onfinish = a.oncancel = fim; }
  return b;
}
/* a bolinha dá um tranco ao ser desmarcada */
const anTranco = (ck) => anima(ck, [{ scale: 1 }, { scale: .7, offset: .3 }, { scale: 1.12, offset: .65 }, { scale: 1 }], 380, { delay: 240, easing: 'ease-out' });
/* Linha da gaveta, que muda de cor: a de antes fica por baixo enquanto a verde se abre a partir da bolinha; ao desmarcar, a verde se fecha por cima da branca. */
function anLinhaTk(nova, velha, ck, volta, acha) {
  const pai = nova.parentElement, g = anCaixa(pai, nova), pos = getComputedStyle(pai).position === 'static'; if (pos) pai.style.position = 'relative';
  velha.classList.add('an-velha'); velha.setAttribute('aria-hidden', 'true'); velha.inert = true; velha.querySelectorAll('[id], [name]').forEach(x => { x.removeAttribute('id'); x.removeAttribute('name'); });
  velha.style.cssText += `;position:absolute;margin:0;left:${g.x}px;top:${g.y}px;width:${g.w}px;height:${g.h}px;z-index:${volta ? 3 : 1};pointer-events:none`; const cs = getComputedStyle(nova); velha.style.borderRadius = cs.borderRadius;
  pai.append(velha); const cv = velha.querySelector('.tk-row-check'), k = anCaixa(nova, ck), x = k.x + k.w / 2, y = k.y + k.h / 2, R = Math.hypot(Math.max(x, g.w - x), g.h) + 6, nada = `circle(0px at ${x}px ${y}px)`, cheio = `circle(${R}px at ${x}px ${y}px)`;
  const fim = () => { velha.remove(); if (pos) pai.style.position = ''; };
  if (volta) { const a = anima(velha, [{ clipPath: cheio }, { clipPath: nada }], 460, { easing: AN_VAIVEM, fill: 'both' }); a.onfinish = a.oncancel = fim; anTranco(ck); return; }
  if (cv) anFeito(cv, false, acha, true);
  const a = anima(nova, [{ clipPath: nada, position: 'relative', zIndex: 2 }, { clipPath: cheio, position: 'relative', zIndex: 2 }], 460, { delay: AN_FEITO - 40, easing: 'cubic-bezier(.4, 0, .6, 1)', fill: 'backwards' }); a.onfinish = a.oncancel = fim; setTimeout(fim, 1100);
}
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest(AN_CKS); if (!b || !anPode()) return;
  /* Tarefas de hoje: a linha concluída sai da lista, então a pílula e a barra vêm antes e só depois a tarefa é gravada */
  if (b.matches('.hj-ck') && !anMarcado(b)) {
    if (b._anVai) return; e.preventDefault(); e.stopImmediatePropagation(); if (b._anEspera) return; b._anEspera = true;
    const linha = b.closest('.hj-l') || b.parentElement; let sec = linha; while (sec && !sec.matches('.hj-sec')) sec = sec.previousElementSibling;
    const fica = !!sec && /^Feito/.test(sec.textContent.trim());   // na lista do que já foi feito a linha continua ali, verde; nas outras ela sai
    anFeito(b, false, () => null); const pl = [...document.querySelectorAll('.an-feito.solta')].pop(), br = anBarra(linha, b, true);
    setTimeout(() => {
      const sai = fica ? [] : [linha, pl, br].map(x => x && x.isConnected && x.animate([{ opacity: 1, translate: '0px 0px' }, { opacity: 0, translate: '28px 0px' }], { duration: 200, easing: AN_ACELERA, fill: 'forwards' }));
      setTimeout(() => { b._anVai = true; try { if (b.isConnected) b.click(); else ACTIONS[b.dataset.act](b); } finally { b._anVai = b._anEspera = false; [pl, br].forEach(x => x && x.remove()); requestAnimationFrame(() => sai.forEach(a => a && a.cancel())); } }, fica ? 0 : 210);
    }, AN_FEITO + 330);
    return;
  }
  const id = anCkId(b), volta = anMarcado(b), cl = b.classList[0], de = rectNaTela(b), t0 = performance.now(), tk = b.matches('.tk-row-check') && b.closest('.tk'), velha = tk ? tk.cloneNode(true) : null; if (!id) return;
  const acha = () => [...document.getElementsByClassName(cl)].filter(x => anCkId(x) === id && anMarcado(x) !== volta && x.offsetWidth && !x.closest('.an-velha')).map(x => { const r = rectNaTela(x); return [x, Math.hypot(r.left - de.left, r.top - de.top)]; }).sort((p, q) => p[1] - q[1]).map(x => x[0])[0] || null;
  const vai = (y) => {
    const nova = y.closest(AN_LINHAS);
    if (velha && nova && nova.matches('.tk')) return anLinhaTk(nova, velha, y, volta, acha);
    if (volta) { anBarra(nova, y, false, true); return anTranco(y); }
    anFeito(y, false, acha); anBarra(nova, y);
  };
  const olha = () => { const x = acha(); if (x) { try { vai(x); } catch (err) { console.warn('[Tempo] animação', err); } return; } if (performance.now() - t0 < 900) requestAnimationFrame(olha); };
  requestAnimationFrame(olha);
}, true);

/* a folha cinza do corpo: sobe e desce junto com os blocos. Sem ela, a faixa em volta das abas passava da cor do cliente para o cinza de uma vez. */
function an6Folha(box) {
  box.querySelectorAll(':scope > .an-folha').forEach(x => x.remove());
  const h = box.querySelector('.project-drawer-head'), f = document.createElement('i'); f.className = 'an-folha'; f.setAttribute('aria-hidden', 'true');
  f.style.cssText = `top:${h ? h.offsetTop + h.offsetHeight : 0}px;background:${getComputedStyle(box).backgroundColor}`; box.style.isolation = 'isolate'; box.append(f); return f;
}
