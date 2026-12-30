/* =====================================================================
   ANIMAÇÕES DE INTERAÇÃO, PARTE 2 (escolhidas pelo Tulio em 29/12)
   7. Abrir um projeto: a pílula do cliente corre no X, depois cresce no Y e vira a gaveta; ao fechar, tudo volta.
   8. Arrastar no Calendário: área cinza onde o bloco vai cair e pouso com mola.
   10. Trocar de aba: o preto estica até a opção nova e as letras invertem só onde ele passa.
   11. Entrar numa tela: a pílula do menu corre até o item e os blocos da tela sobem em sequência.
   12. Salvar: o botão vira círculo e abre em "Salvo", com o tique, antes de a janela sumir.
   13. Apagar: a linha sai de lado e as de baixo sobem; o aviso mostra o tempo que resta para desfazer.
   14. Avisos em pilha: abrem em leque; com Ok, o da frente sai e o próximo avança.
   15. Mudar a ordem das tarefas: pouso com mola (view-project-detail.js).
   16. Pagamento recebido: tique desenhado e valores que contam até o novo total.
   Check de conclusão: a bolinha abre na pílula "Feito" e volta a ser bolinha.
   Curvas: entra só com ease out, sai só com ease in, e o que anda pela tela usa os dois.
   Tudo passa por anPode(): sem movimento no sistema, nada disso acontece.
   ===================================================================== */
const AN_MOLA = 'cubic-bezier(.25, 1.45, .45, 1)', AN_SAI = 'cubic-bezier(.5, 0, .8, .5)', AN_VAIVEM = 'cubic-bezier(.65, 0, .35, 1)';
const AN_TIQUE = '<svg class="an-tique" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const anDesenha = (el, delay = 120) => { const p = el.querySelector('.an-tique path'); if (p) anima(p, [{ strokeDashoffset: '24px' }, { strokeDashoffset: '0px' }], 320, { delay, easing: 'ease-out' }); };
const anEaseVV = (k) => { k = Math.min(1, Math.max(0, k)); return k < .5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2; };

/* ---------- 10 e 11: a marca do escolhido corre de um botão ao outro ----------
   Uma camada por cima repete os botões já "ligados" e é recortada no formato da marca: por isso a letra só inverte onde ela passa. */
const AN_GRUPO = '.seg:not(.pl-filtros):not(.dia-nav), .tdn-tabs, .project-drawer > .tabs';
const anSegs = (raiz) => [...raiz.querySelectorAll(AN_GRUPO)].filter(s => !s.classList.contains('an-cp'));
const anBotoes = (cx) => cx.classList.contains('sidebar') ? [...cx.querySelectorAll('.nav-btn')].filter(b => !b.closest('.an-cp')) : [...cx.children].filter(b => b.nodeName === 'BUTTON');
const anLigado = (b) => ['on', 'active', 'primary'].some(c => b.classList.contains(c));
function anCaixa(cx, b) {
  const c = cx.getBoundingClientRect(), r = b.getBoundingClientRect(), z = c.width / (cx.offsetWidth || 1) || 1;
  return { x: (r.left - c.left) / z + cx.scrollLeft - cx.clientLeft, y: (r.top - c.top) / z + cx.scrollTop - cx.clientTop, w: r.width / z, h: r.height / z };
}
/* Menu lateral: os itens dos grupos fechados continuam na página, no tamanho normal, só recortados pelo grupo com altura zero.
   Aqui sai quanto de cada um está à vista: [corte em cima, corte embaixo], ou null quando não aparece nada. */
function anVisivel(cx, b, g) {
  const s = b.closest('.nav-sub > div'); if (!s) return [0, 0];
  const j = anCaixa(cx, s), t = Math.max(0, j.y - g.y), d = Math.max(0, g.y + g.h - j.y - j.h);
  return g.h - t - d > 1 ? [t, d] : null;
}
function anFoto(cx) {
  const bs = anBotoes(cx), on = bs.filter(anLigado); if (on.length !== 1) return null;
  let g = anCaixa(cx, on[0]); if (g.w < 4 || g.h < 4) return null;
  if (!anVisivel(cx, on[0], g)) { const nome = on[0].closest('.nav-sub').previousElementSibling; if (!nome) return null; g = anCaixa(cx, nome); }   // grupo fechado: a pílula sai do nome do grupo
  return { cx, n: bs.length, i: bs.indexOf(on[0]), rota: on[0].dataset.route, g };
}
function anCorre(f, cx) {
  const bs = anBotoes(cx), lado = cx.classList.contains('sidebar'), on = bs.filter(anLigado); if (on.length !== 1 || (!lado && bs.length !== f.n)) return;
  const alvo = on[0], i = bs.indexOf(alvo); if (lado ? alvo.dataset.route === f.rota : i === f.i) return;
  const fim = anCaixa(cx, alvo); if (fim.w < 4 || fim.h < 4 || !anVisivel(cx, alvo, fim)) return;
  if (cx._anPara) cx._anPara();
  const marca = ['on', 'active', 'primary'].find(c => alvo.classList.contains(c)), est = getComputedStyle(alvo), outro = bs.find(b => b !== alvo), cp = document.createElement('div');
  cp.className = (lado ? '' : cx.className + ' ') + 'an-cp'; cp.setAttribute('aria-hidden', 'true'); cp.inert = true; cp.style.setProperty('--an-fundo', est.backgroundColor);
  const quais = lado ? [...cx.querySelectorAll('.nav-btn, .nav-fold')].filter(b => { const g = anCaixa(cx, b); return g.h > 4 && !b.closest('.an-cp') && anVisivel(cx, b, g); }) : bs;   // com os nomes dos grupos, para a pílula não passar em branco por cima deles
  const cs = quais.map(b => { const c = b.cloneNode(true); if (!anLigado(c)) c.classList.add(marca); [c, ...c.querySelectorAll('*')].forEach(x => ['data-act', 'data-x', 'data-tab', 'role', 'data-tip', 'id', 'data-v', 'aria-pressed', 'aria-current'].forEach(a => x.removeAttribute(a))); cp.append(c); return c; });
  const apaga = outro ? getComputedStyle(outro).color : '', D = lado ? 440 : 460, t0 = performance.now(), frente = lado ? fim.y > f.g.y : fim.x > f.g.x; let q = 0;
  const para = () => { cancelAnimationFrame(q); cp.remove(); cx.classList.remove('an-corre'); cx.style.removeProperty('--an-apaga'); cx._anPara = null; };
  const passo = (t) => {
    const k = Math.min(1, Math.max(0, (t - t0) / D)); if (k >= 1 || !cx.isConnected || !alvo.isConnected || !anLigado(alvo)) return para();
    const g = quais.map(b => anCaixa(cx, b)), nm = quais.map(b => { const n = b.querySelector('.pl-fn'); return n ? [n.offsetWidth, getComputedStyle(n).opacity] : null; });
    const a = g[quais.indexOf(alvo)], W = cx.scrollWidth, H = cx.scrollHeight, fr = anEaseVV(k / .8), tr = anEaseVV((k - .16) / .84);
    const mix = (de, para1, ini) => de + (para1 - de) * (ini === frente ? tr : fr);   // a ponta da frente sai antes; a de trás vem depois
    const p = lado ? { x: a.x, d: a.x + a.w, y: mix(f.g.y, a.y, true), b: mix(f.g.y + f.g.h, a.y + a.h, false) } : { x: mix(f.g.x, a.x, true), d: mix(f.g.x + f.g.w, a.x + a.w, false), y: a.y, b: a.y + a.h };
    if (!cp.isConnected) cx.append(cp);
    if (!cx.classList.contains('an-corre')) cx.classList.add('an-corre'); cx.style.setProperty('--an-apaga', apaga);
    cp.style.setProperty('width', W + 'px', 'important'); cp.style.setProperty('height', H + 'px', 'important');
    cp.style.clipPath = `inset(${p.y}px ${W - p.d}px ${H - p.b}px ${p.x}px round ${Math.min(a.w, a.h) / 2}px)`;
    cs.forEach((c, j) => { const s = g[j]; c.style.cssText = `position:absolute!important;margin:0!important;left:${s.x}px;top:${s.y}px;width:${s.w}px!important;height:${s.h}px!important;background:none!important;transition:none!important`;
      const v = lado ? anVisivel(cx, quais[j], s) : [0, 0]; if (!v) c.style.visibility = 'hidden'; else if (v[0] || v[1]) c.style.clipPath = `inset(${v[0]}px 0 ${v[1]}px 0)`;
      const n = nm[j] && c.querySelector('.pl-fn'); if (n) n.style.cssText = `width:${nm[j][0]}px!important;opacity:${nm[j][1]}!important;transition:none!important`; });
    q = requestAnimationFrame(passo);
  };
  cx._anPara = para; passo(t0);
}
if (typeof window !== 'undefined' && window.addEventListener && typeof document !== 'undefined' && document.addEventListener) {
  let fotos = [];
  document.addEventListener('click', (e) => {
    fotos = []; if (!e.target.closest || !anPode()) return;
    const lat = document.querySelector('.sidebar'), fl = lat && lat.offsetWidth ? anFoto(lat) : null; if (fl) fotos.push(fl);
    const s = e.target.closest(AN_GRUPO);
    if (s) { const f = anFoto(s), raiz = s.closest('.modal, .drawer, .content, .top-actions'); if (f) { if (raiz) { f.raiz = raiz; f.ord = anSegs(raiz).indexOf(s); } fotos.push(f); } }
  }, true);
  /* depois do clique: a tela já mudou (na hora ou no quadro seguinte) */
  const confere = (vez) => {
    fotos = fotos.filter(f => {
      const cx = f.cx.isConnected ? f.cx : f.raiz && f.raiz.isConnected ? anSegs(f.raiz)[f.ord] : null; if (!cx) return false;
      const on = anBotoes(cx).filter(anLigado); if (on.length !== 1) return true;
      if (cx.classList.contains('sidebar') ? on[0].dataset.route === f.rota : anBotoes(cx).indexOf(on[0]) === f.i) return true;
      try { anCorre(f, cx); } catch (err) { console.warn('[Tempo] animação', err); } return false;
    });
    if (fotos.length && vez < 3) requestAnimationFrame(() => confere(vez + 1)); else fotos = [];
  };
  window.addEventListener('click', () => { if (fotos.length) confere(0); });
}
/* os blocos da tela nova sobem um depois do outro */
function anBlocos(raiz) {
  const solto = (x) => { const s = getComputedStyle(x); return x.children.length > 1 && x.offsetHeight > 60 && /grid|flex|block/.test(s.display) && s.backgroundColor === 'rgba(0, 0, 0, 0)' && s.borderTopWidth === '0px' && s.overflowY === 'visible' && !x.matches('table, form, ul, ol'); };
  let l = [...raiz.children]; for (let v = 0; v < 2; v++) l = l.flatMap(x => solto(x) ? [...x.children] : [x]);
  l.map(x => [x, x.getBoundingClientRect()]).filter(([x, r]) => anNaTela(r) && r.height > 6 && !/fixed|sticky/.test(getComputedStyle(x).position))
    .sort((a, b) => Math.abs(a[1].top - b[1].top) > 12 ? a[1].top - b[1].top : a[1].left - b[1].left).slice(0, 16)
    .forEach(([x], i) => anima(x, [{ opacity: 0, transform: 'translateY(22px)' }, { opacity: 1, transform: 'none' }], 460, { delay: Math.min(420, i * 45), easing: AN_SOBE }));
}

/* ---------- 8: calendário ---------- */
let anSolto = null, anAlvoEl = null;
/* onde o bloco vai cair: uma área cinza por baixo dele (multiply), sem contorno */
function anAlvo(col, topo, alt) {
  const g = col && col.querySelector('.pl-grade'); if (!g) return anAlvoFim();
  if (!anAlvoEl) { anAlvoEl = document.createElement('div'); anAlvoEl.className = 'pl-alvo'; }
  if (anAlvoEl.parentNode !== g) g.append(anAlvoEl);
  anAlvoEl.style.top = topo + 'px'; anAlvoEl.style.height = Math.max(10, alt) + 'px';
}
function anAlvoFim() { if (anAlvoEl) { anAlvoEl.remove(); anAlvoEl = null; } }
const anIdBloco = (el) => [el.dataset.dg, el.dataset.id || el.dataset.ent || el.dataset.tid || el.dataset.pid || el.dataset.g || ''].join('|');
function anGuardaPouso(el, r) { anSolto = anPode() ? { id: anIdBloco(el), x: r.left + r.width / 2, y: r.top + r.height / 2, t: Date.now() } : null; }
function anPousa(raiz) {
  const s = anSolto; if (!s) return; anSolto = null; if (Date.now() - s.t > 700) return;
  let melhor = null, d = 1e9;
  raiz.querySelectorAll('[data-dg]').forEach(el => { if (anIdBloco(el) !== s.id) return; const r = el.getBoundingClientRect(), x = s.x - r.left - r.width / 2, y = s.y - r.top - r.height / 2, k = Math.hypot(x, y); if (k < d) { d = k; melhor = [el, x, y]; } });
  if (!melhor || d < 1 || d > 900) return;
  const [el, x, y] = melhor; anima(el, [{ translate: `${x}px ${y}px`, scale: 1.04, zIndex: 50 }, { translate: '0px 0px', scale: 1, zIndex: 50 }], 420, { easing: AN_MOLA });
}

/* ---------- 12: salvar ---------- */
let anSalvando = null;
if (typeof document !== 'undefined' && document.addEventListener) {
  ['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, () => { anSalvando = null; }, true));
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('.modal .btn.primary, .drawer .btn.primary'); anSalvando = null;
    if (b && /^\s*Salvar\b/.test(b.textContent) && anPode()) anSalvando = { b, box: b.closest('.modal, .drawer'), t: Date.now() };
  }, true);
}
/* closeLayer chama aqui: devolve true quando a janela fica mais um instante para mostrar "Salvo" */
function anSalvou(layer) {
  const s = anSalvando; if (!s || s.box !== layer.box || Date.now() - s.t > 4000 || !s.b.isConnected || !anPode()) return false; anSalvando = null;
  const ov = layer.ov, r = s.b.getBoundingClientRect(); if (!anNaTela(r)) return false;
  const v = s.b.cloneNode(false); ['data-act', 'data-x', 'type', 'id'].forEach(a => v.removeAttribute(a)); v.className = 'an-salvo'; v.innerHTML = `<span>${AN_TIQUE}Salvo</span>`;
  const w0 = s.b.offsetWidth, h = s.b.offsetHeight; v.style.cssText = `width:${w0}px;height:${h}px`;
  ov.inert = true; ov.classList.add('an-fecha'); setTimeout(() => ov.querySelectorAll('[id]').forEach(x => x.removeAttribute('id')), 0);
  const troca = () => {
    if (!s.b.isConnected) return; const lugar = document.createElement('span'); lugar.className = 'an-lugar'; lugar.style.cssText = `width:${w0}px;height:${h}px`; s.b.replaceWith(lugar); lugar.append(v);
    const w = Math.max(w0, v.firstChild.offsetWidth + 32);
    anima(v, [{ width: w0 + 'px', backgroundColor: '#121212', easing: AN_VAIVEM }, { width: h + 'px', backgroundColor: '#121212', offset: .36, easing: 'cubic-bezier(.3, 1.35, .45, 1)' }, { width: w + 'px', backgroundColor: '#77DB89' }], 560, { easing: 'linear', fill: 'both' });
    anima(v.firstChild, [{ opacity: 0 }, { opacity: 1 }], 160, { delay: 270 }); anDesenha(v, 300);
  };
  troca();
  const box = ov.firstElementChild, sai = () => { if (layer._anSobe && box) return anCortinaFecha(ov, box, layer._anCort); const a = ov.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'ease-in', fill: 'both' }); if (box) box.animate([{ transform: 'none' }, { transform: layer.box.classList.contains('drawer') ? 'translateX(40px)' : 'translateY(12px) scale(.98)' }], { duration: 200, easing: AN_SAI, fill: 'both' }); a.onfinish = a.oncancel = () => ov.remove(); };
  setTimeout(sai, 860); setTimeout(() => ov.remove(), layer._anSobe ? 1310 : 1500);
  return true;
}

/* ---------- 13: apagar e desfazer ---------- */
let anTirada = null;
const AN_LINHA = '.todo, .tk, tr, li, .res-row, .side-notice';
function anVigia(pai, conta, faz, ms) {
  if (typeof MutationObserver === 'undefined') return; const n = pai.childElementCount;
  const mo = new MutationObserver(() => { if (!pai.isConnected) return mo.disconnect(); if (conta(pai.childElementCount, n)) { mo.disconnect(); try { faz(); } catch (e) { console.warn('[Tempo] animação', e); } } });
  mo.observe(pai, { childList: true }); setTimeout(() => mo.disconnect(), ms); return mo;
}
if (typeof document !== 'undefined' && document.addEventListener) {
  let mo = null;
  document.addEventListener('click', (e) => {
    if (!e.target.closest || !anPode()) return;
    const b = e.target.closest('[data-act], [data-x]'); if (!b || !/(^|-)(del|delete|apagar|remover)(-|$)/.test(b.dataset.act || b.dataset.x || '')) return;
    const li = b.closest(AN_LINHA), pai = li && li.parentElement; if (!pai) return;
    const i = [...pai.children].indexOf(li), r = li.getBoundingClientRect(), g = anCaixa(pai, li), copia = li.nodeName === 'TR' ? null : li.cloneNode(true), prox = li.nextElementSibling, passo = prox ? prox.getBoundingClientRect().top - r.top : 0;
    const z = r.width / (li.offsetWidth || 1) || 1; if (mo) mo.disconnect();
    mo = anVigia(pai, (a, n) => a < n, () => {
      anTirada = { pai, i, t: Date.now() };
      [...pai.children].slice(i, i + 30).forEach(x => passo > 0 && anima(x, [{ transform: `translateY(${passo / z}px)` }, { transform: 'none' }], 300, { delay: 90, easing: AN_VAIVEM }));
      if (!copia) return;
      [copia, ...copia.querySelectorAll('[id]')].forEach(x => x.removeAttribute('id')); copia.removeAttribute('data-tid'); copia.inert = true; copia.setAttribute('aria-hidden', 'true');
      const antes = pai.style.position; if (getComputedStyle(pai).position === 'static') pai.style.position = 'relative';
      copia.style.cssText += `;position:absolute;margin:0;left:${g.x}px;top:${g.y}px;width:${g.w}px;height:${g.h}px;pointer-events:none;z-index:1`; pai.append(copia);
      const a = anima(copia, [{ transform: 'none', opacity: 1 }, { transform: 'translateX(-60px)', opacity: 0 }], 240, { easing: AN_SAI, fill: 'both' });
      a.onfinish = a.oncancel = () => { copia.remove(); pai.style.position = antes; };
    }, 20000);
  }, true);
}
/* aviso com "Desfazer": entra com mola e a barra mostra o tempo que falta; desfeito, a linha volta de onde saiu */
function anToast(t, opts) {
  const b = [...t.querySelectorAll('button')].find(x => x.textContent === 'Desfazer'); if (!b || !anPode()) return;
  const barra = document.createElement('i'); barra.className = 'an-resta'; t.classList.add('an-desfaz'); t.append(barra);
  anima(t, [{ transform: 'translateY(70px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 420, { easing: 'cubic-bezier(.3, 1.3, .4, 1)' });
  if (!opts.sticky) barra.animate([{ transform: 'none' }, { transform: 'scaleX(0)' }], { duration: opts.ms || 2600, fill: 'both' });
  b.addEventListener('click', () => {
    const d = anTirada; if (!d || !d.pai.isConnected || Date.now() - d.t > 15000) return; anTirada = null;
    anVigia(d.pai, (a, n) => a > n, () => {
      const l = [...d.pai.children], x = l[d.i]; if (!x) return; const p = l[d.i + 1] ? l[d.i + 1].getBoundingClientRect().top - x.getBoundingClientRect().top : 0;
      l.slice(d.i + 1, d.i + 31).forEach(y => p > 0 && anima(y, [{ transform: `translateY(${-p}px)` }, { transform: 'none' }], 300, { easing: AN_VAIVEM }));
      anima(x, [{ opacity: 0, transform: 'translateX(-60px)' }, { opacity: 1, transform: 'none' }], 360, { delay: 120, easing: 'cubic-bezier(.25, 1.3, .45, 1)' });
    }, 1500);
  }, true);
}

/* ---------- 14: avisos em pilha ---------- */
const anPose = (i) => `translateY(${Math.min(i, 2) * 13}px) scale(${1 - Math.min(i, 2) * .055})`;
const anCartas = () => [...document.querySelectorAll('.nt-card')].filter(c => c.offsetHeight);
if (typeof ACTIONS !== 'undefined' && ACTIONS['avisos-expandir'] && ACTIONS['notice-ack']) {
  const abre = ACTIONS['avisos-expandir'], ok = ACTIONS['notice-ack'];
  const depoisDoQuadro = (f) => requestAnimationFrame(() => requestAnimationFrame(f));
  ACTIONS['avisos-expandir'] = (el, e) => {
    if (!anPode()) return abre(el, e);
    const leque = (volta) => anCartas().flatMap(c => { const l = [...c.querySelectorAll('.side-notice')]; if (l.length < 2) return []; const y0 = l[0].offsetTop;
      return l.map((x, i) => { const perto = { transform: `translateY(${y0 - x.offsetTop}px) ${anPose(i)}`, opacity: i > 2 ? 0 : 1, zIndex: 20 - i }, longe = { transform: 'none', opacity: 1, zIndex: 20 - i };
        return i ? anima(x, volta ? [longe, perto] : [perto, longe], volta ? 260 : 420, { easing: volta ? AN_VAIVEM : 'cubic-bezier(.3, 1.2, .4, 1)', fill: volta ? 'both' : 'backwards' }) : null; }).filter(Boolean); });
    if (!S.avisosAbertos) { abre(el, e); leque(false); return; }
    const as = leque(true); setTimeout(() => { abre(el, e); as.forEach(a => a.cancel()); }, as.length ? 250 : 0);
  };
  ACTIONS['notice-ack'] = (el, e) => {
    const x = el.closest && el.closest('.side-notice'), card = x && x.closest('.nt-card'); if (!card || !anPode() || x._anSai) return x && x._anSai ? undefined : ok(el, e);
    x._anSai = true; const antes = new Map([...card.querySelectorAll('.side-notice')].map(y => [y.dataset.id, y.getBoundingClientRect().top])), pilha = !!x.closest('.nt-pilha'), alvo = { dataset: { ...el.dataset } };
    const a = anima(x, [{ transform: 'none', opacity: 1 }, { transform: 'translateX(110%)', opacity: 0 }], 260, { easing: AN_SAI, fill: 'both' });
    setTimeout(() => { ok(alvo, e); depoisDoQuadro(() => { x._anSai = false; a.cancel(); anCartas().forEach(c => c.querySelectorAll('.side-notice').forEach((y, i) => {
      const t = antes.get(y.dataset.id), d = t == null ? 0 : t - y.getBoundingClientRect().top;
      if (pilha && !i) anima(y, [{ transform: anPose(1) }, { transform: 'none' }], 380, { easing: 'cubic-bezier(.3, 1.35, .45, 1)' });
      else if (Math.abs(d) > 1) anima(y, [{ transform: `translateY(${d}px)` }, { transform: 'none' }], 300, { easing: AN_VAIVEM });
    })); }); }, 250);
  };
}

/* ---------- 16: pagamento recebido ---------- */
const AN_REAIS = /^R\$\s?-?[\d.]+(,\d\d)?$/;
/* Chamar antes de redesenhar: os valores em reais que mudarem contam até o novo total. */
function anPagamento() {
  if (!anPode()) return;
  const achar = () => { const l = typeof layers !== 'undefined' && layers.length ? layers[layers.length - 1].box : document.querySelector('.content'); return l ? [...l.querySelectorAll('b, strong, span, div, td')].filter(x => x.childElementCount === 0 && AN_REAIS.test(x.textContent.trim()) && anNaTela(x.getBoundingClientRect())) : []; };
  const era = new Map(achar().map(x => [x, x.textContent])), num = (t) => Number(t.replace(/[^\d,-]/g, '').replace(',', '.'));
  requestAnimationFrame(() => requestAnimationFrame(() => achar().forEach(x => {
    const de = era.get(x), fim = x.textContent; if (de == null || de === fim) return;
    const no = x.firstChild, a = num(de), b = num(fim), casas = /,\d\d$/.test(fim) ? 2 : 0, t0 = performance.now(); if (!no || no.nodeType !== 3) return; let ult = null;
    const passo = (t) => { if (ult != null && no.nodeValue !== ult) return; const k = Math.min(1, Math.max(0, (t - t0) / 800)); no.nodeValue = ult = k < 1 ? 'R$ ' + (a + (b - a) * (1 - (1 - k) ** 3)).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas }) : fim; if (k < 1) requestAnimationFrame(passo); };
    passo(t0); anima(x, [{ translate: '0 0' }, { translate: '0 -4px', offset: .4 }, { translate: '0 0' }], 500, { delay: 350 });
  })));
}
/* aviso verde com o tique que se desenha */
function anAvisoPago(msg) { const t = toast(`<span class="an-recebi">${AN_TIQUE}</span><span>${msg}</span>`, { cls: 'an-pago', ms: 3200 }); if (anPode()) { anima(t.firstChild, [{ scale: 0 }, { scale: 1 }], 420, { easing: AN_MOLA }); anDesenha(t, 220); } return t; }
if (typeof ACTIONS !== 'undefined' && ACTIONS['pix-do']) { const f = ACTIONS['pix-do']; ACTIONS['pix-do'] = (el, e) => { anPagamento(); return f(el, e); }; }

/* ---------- check de conclusão que vira pílula ---------- */
const AN_FEITO = 380, AN_FEITO_W = 70;
/* ck: o check já marcado. segue: a linha do to-do ainda vai ser varrida de verde, então a pílula se funde nela. Devolve quanto a varrida espera. */
function anFeito(ck, segue, acha, curto = segue) {
  if (!ck || !anPode() || !ck.parentElement) return 0;
  const pai = segue ? ck.parentElement : document.body, bruto = segue ? null : (typeof rectNaTela === 'function' ? rectNaTela(ck) : ck.getBoundingClientRect()), g = segue ? anCaixa(pai, ck) : { x: bruto.left, y: bruto.top, w: bruto.width, h: bruto.height }; if (g.w < 8) return 0;
  /* solta por cima da tela quando não é o to-do: a lista pode se redesenhar no meio, e a célula da tabela cortaria a pílula */
  const pos = segue && getComputedStyle(pai).position === 'static', h = Math.max(22, Math.round(g.h) + 2), v = document.createElement('span'), W = AN_FEITO_W, vai = curto ? AN_FEITO + 300 : 1150;
  if (pos) pai.style.position = 'relative'; pai.querySelectorAll(':scope > .an-feito').forEach(x => x.remove());
  v.className = 'an-feito' + (segue ? '' : ' solta') + (!segue && anNoVerde(ck) ? ' clara' : ''); v.setAttribute('aria-hidden', 'true'); v.style.cssText = `left:${g.x + g.w / 2 - h / 2}px;top:${g.y + g.h / 2 - h / 2}px;width:${h}px;height:${h}px`; v.innerHTML = `${AN_TIQUE}<em>Feito</em>`; pai.append(v);
  const abre = 230 / vai, some = curto ? AN_FEITO / vai : .72;
  const a = anima(v, [{ width: h + 'px', scale: .4, easing: 'cubic-bezier(.3, 1.35, .45, 1)' }, { width: h + 'px', scale: 1, offset: abre * .4, easing: 'cubic-bezier(.3, 1.35, .45, 1)' }, { width: W + 'px', scale: 1, offset: abre + (curto ? .12 : .1) }, { width: W + 'px', scale: 1, offset: some, easing: AN_VAIVEM }, { width: h + 'px', scale: 1 }], vai, { easing: 'linear', fill: 'both' });
  anDesenha(v, 110);
  anima(v.lastChild, [{ opacity: 0, transform: 'translateX(-8px)' }, { opacity: 1, transform: 'none', offset: abre + .12 }, { opacity: 1, offset: some }, { opacity: 0, transform: 'translateX(-6px)', offset: Math.min(.97, some + .16) }, { opacity: 0 }], vai, { easing: 'linear', fill: 'both' });
  /* o texto ao lado abre espaço para a pílula */
  const dx = W - h + 2; const td = ck.closest('td'), lado = []; if (td && td.nextElementSibling && !segue) lado.push(...[...td.nextElementSibling.children].filter(x => !x.matches('.open-btn'))); else for (let x = ck.nextElementSibling; x; x = x.nextElementSibling) { if (acha && (x.offsetWidth < 12 || /absolute|fixed/.test(getComputedStyle(x).position))) continue; lado.push((acha && x.querySelector('.tk-in.n')) || x); if (acha && lado.length > (ck.matches('.hj-ck') ? 1 : 0)) break; }
  const zl = acha && lado[0] ? (rectNaTela(lado[0]).width / lado[0].offsetWidth) || 1 : 1, dl = dx / zl;
  for (const x of lado) if (x !== v && !/absolute|fixed/.test(getComputedStyle(x).position)) anima(x, [{ transform: 'none', easing: 'cubic-bezier(.3, 1.35, .45, 1)' }, { transform: 'none', offset: abre * .4, easing: 'cubic-bezier(.3, 1.35, .45, 1)' }, { transform: `translateX(${dl}px)`, offset: abre + (curto ? .12 : .1) }, { transform: `translateX(${dl}px)`, offset: some, easing: AN_VAIVEM }, { transform: 'none' }], vai, { easing: 'linear' });
  const fim = () => { v.remove(); clearInterval(olho); if (pos) pai.style.position = ''; removeEventListener('scroll', rola, true); }, rola = () => { const n = ck.isConnected ? rectNaTela(ck) : null; if (!n || Math.abs(n.top - bruto.top) > 3) fim(); }, olho = segue ? 0 : setInterval(() => { if (!ck.isConnected && !(acha && (ck = acha()))) fim(); }, 80);
  if (!segue) addEventListener('scroll', rola, true); a.onfinish = a.oncancel = fim;
  return AN_FEITO;
}
/* V3.05.102 — desmarcar: o caminho de volta do "Feito". A pílula aparece aberta, o texto some e ela fecha na bolinha.
   ck: o check já desmarcado. segue: no to-do, a barra verde encolhe até a pílula e ela aparece no fim (atraso em ms). */
function anDesfeito(ck, segue, atraso = 0) {
  if (!ck || !anPode() || !ck.parentElement) return 0;
  const pai = segue ? ck.parentElement : document.body, bruto = segue ? null : (typeof rectNaTela === 'function' ? rectNaTela(ck) : ck.getBoundingClientRect()), g = segue ? anCaixa(pai, ck) : { x: bruto.left, y: bruto.top, w: bruto.width, h: bruto.height }; if (g.w < 8) return 0;
  const pos = segue && getComputedStyle(pai).position === 'static', h = Math.max(22, Math.round(g.h) + 2), v = document.createElement('span'), W = AN_FEITO_W, D = segue ? 320 : 380;
  if (pos) pai.style.position = 'relative'; pai.querySelectorAll(':scope > .an-feito').forEach(x => x.remove());
  v.className = 'an-feito' + (segue ? '' : ' solta'); v.setAttribute('aria-hidden', 'true'); v.style.cssText = `left:${g.x + g.w / 2 - h / 2}px;top:${g.y + g.h / 2 - h / 2}px;width:${W}px;height:${h}px`; v.innerHTML = `${AN_TIQUE}<em>Feito</em>`; pai.append(v);
  /* sem a barra (fora do to-do) a pílula surge aberta; no to-do ela já nasce do recorte da barra */
  const a = anima(v, [{ width: W + 'px', opacity: segue ? 1 : 0, scale: segue ? 1 : .9 }, { width: W + 'px', opacity: 1, scale: 1, offset: segue ? .1 : .28, easing: AN_VAIVEM }, { width: h + 'px', opacity: 1, scale: 1, offset: .72, easing: AN_ACELERA }, { width: h + 'px', opacity: 0, scale: .5 }], D, { delay: atraso, easing: 'linear', fill: 'both' });
  anima(v.lastChild, [{ opacity: 1, transform: 'none' }, { opacity: 1, offset: segue ? .1 : .3 }, { opacity: 0, transform: 'translateX(-8px)', offset: .5 }, { opacity: 0 }], D, { delay: atraso, easing: 'linear', fill: 'both' });
  anima(v.firstChild, [{ opacity: 1 }, { opacity: 1, offset: .6 }, { opacity: 0 }], D, { delay: atraso, easing: 'linear', fill: 'both' });
  /* o texto ao lado volta para perto da bolinha */
  const dx = W - h + 2, td = ck.closest('td'), lado = []; if (td && td.nextElementSibling && !segue) lado.push(...[...td.nextElementSibling.children].filter(x => !x.matches('.open-btn'))); else if (!segue) for (let x = ck.nextElementSibling; x; x = x.nextElementSibling) lado.push(x);
  for (const x of lado) if (x !== v && !/absolute|fixed/.test(getComputedStyle(x).position)) anima(x, [{ transform: `translateX(${dx}px)` }, { transform: `translateX(${dx}px)`, offset: .28, easing: AN_VAIVEM }, { transform: 'none', offset: .72 }, { transform: 'none' }], D, { easing: 'linear' });
  const fim = () => { v.remove(); clearInterval(olho); if (pos) pai.style.position = ''; removeEventListener('scroll', fim, true); }, olho = segue ? 0 : setInterval(() => { if (!ck.isConnected) fim(); }, 80);
  if (!segue) addEventListener('scroll', fim, true); a.onfinish = a.oncancel = fim;
  return D;
}
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('change', (e) => {
  const c = e.target; if (!c.matches || c.checked || !c.matches('input.ck-ok, input[data-act="resumo-chk"], .pl-evento.todo input[type=checkbox]')) return;
  requestAnimationFrame(() => requestAnimationFrame(() => { if (c.isConnected && !c.checked && !c.closest('.tdn-r')) anDesfeito(c, false); }));
}, true);
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('change', (e) => {
  const c = e.target; if (!c.matches || !c.checked || !c.matches('input.ck-ok, input[data-act="resumo-chk"], .pl-evento.todo input[type=checkbox]')) return;
  requestAnimationFrame(() => requestAnimationFrame(() => { if (c.isConnected && c.checked && !c.closest('.tdn-r')) anFeito(c, false); }));
}, true);

/* ---------- 7: a gaveta do projeto nasce da pílula do cliente ---------- */
let anDe = null;
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('click', (e) => { anDe = e.target.closest ? { el: e.target, x: e.clientX, y: e.clientY, t: Date.now() } : null; }, true);
/* a pílula do cliente na linha ou no cartão em que se clicou */
function anPilula(el) {
  for (let x = el, v = 0; x && x !== document.body && v < 9; x = x.parentElement, v++) {
    if (x.matches('.content, .modal, .drawer, .pl-scroll')) break;
    const t = [...x.querySelectorAll('.ctag .tag:not(.abbr), .tag.pill:not(.abbr)')].find(y => { const r = y.getBoundingClientRect(); return r.width > 20 && anNaTela(r); }); if (t) return t;
    if (x.matches('tr, li, [data-dg], .pjc, .card')) break;
  }
  return null;
}
const anRect = (el) => { const r = el.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
function anCortes(de, box) {
  const W = innerWidth, H = innerHeight, x = box.getBoundingClientRect().left, R = 999, raio = getComputedStyle(box).borderTopLeftRadius, v = Math.min(14, (de.b - de.t) / 2);
  return [`inset(${de.t}px ${W - de.r}px ${H - de.b}px ${de.l}px round ${v}px)`, `inset(${de.t}px 0px ${H - de.b}px ${x}px round ${v}px)`, `inset(0px 0px 0px ${x}px round ${raio === '0px' ? '0px' : '28px'} 0px 0px ${raio === '0px' ? '0px' : '28px'})`];
}
const anCorHead = (box) => { const h = box.querySelector('.project-drawer-head'); return h ? getComputedStyle(h).backgroundColor : '#FFC400'; };
const anBlocosGav = (box) => { const h = box.querySelector('.project-drawer-head'); return { topo: h ? [...h.children] : [], corpo: [...box.children].filter(x => x !== h), dentro: [...(box.querySelector('.db') || box).children].filter(x => x.offsetHeight).slice(0, 8) }; };
function anGaveta(ly) {
  const o = anDe; if (!o || Date.now() - o.t > 900 || !anPode() || !o.el.isConnected) return;
  const pil = anPilula(o.el), origem = pil || (o.el.closest('button, [data-act], [data-dg], td') || o.el), de = anRect(origem); if (de.r - de.l < 4 || de.b < 0 || de.t > innerHeight) return;
  const box = ly.box, cor = document.createElement('i'), as = []; box.style.animation = 'none';
  cor.className = 'an-gaveta'; cor.style.background = anCorHead(box); ly.ov.insertBefore(cor, box); ly._an = { pil, as, cor };
  const g = (e, q, ms, op) => as.push(anima(e, q, ms, op)), p = anBlocosGav(box), fundo = getComputedStyle(ly.ov), h = innerHeight / (box.getBoundingClientRect().height / (box.offsetHeight || 1) || 1);
  const folha = an6Folha(box); p.corpo.push(folha); ly._an.folha = folha;
  if (pil) ly._an.some = pil.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 1, fill: 'forwards' });
  g(ly.ov, [{ backgroundColor: 'transparent' }, { backgroundColor: fundo.backgroundColor }], 420, { easing: 'ease' });
  const [a, b, c] = anCortes(de, box), corre = anima(cor, [{ clipPath: a, easing: AN_VAIVEM }, { clipPath: b, offset: .5, easing: AN_VAIVEM }, { clipPath: c }], 820, { easing: 'linear', fill: 'both' }); as.push(corre);
  /* a gaveta de verdade fica sem fundo enquanto a cor cresce; o topo e os blocos montam por cima */
  g(box, [{ backgroundColor: 'transparent', boxShadow: 'none' }, { backgroundColor: 'transparent', boxShadow: 'none' }], 1300, {});
  const topo = box.querySelector('.project-drawer-head'); if (topo) g(topo, [{ backgroundColor: 'transparent' }, { backgroundColor: 'transparent' }], 830, {});
  p.topo.forEach((x, i) => g(x, [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], 420, { delay: 720 + i * 60, easing: AN_ENTRA }));
  p.corpo.forEach(x => g(x, [{ transform: `translateY(${h}px)` }, { transform: 'none' }], 560, { delay: 620, easing: AN_ENTRA }));
  p.dentro.forEach((x, i) => g(x, [{ opacity: 0, transform: `translateY(${120 + i * 60}px)` }, { opacity: 1, transform: 'none' }], 520, { delay: 720 + i * 70, easing: AN_ENTRA }));
  setTimeout(() => { if (ly._an && ly._an.cor === cor) { cor.remove(); folha.remove(); } }, 1320);
}
/* closeLayer chama aqui: true quando a gaveta ainda vai se desmontar até a pílula */
function anGavetaFecha(ly) {
  const m = ly._an; if (!m) return false; ly._an = null;
  const volta = () => { if (m.some) m.some.cancel(); }; m.as.forEach(a => a.cancel()); m.cor.remove(); if (m.folha) m.folha.remove();
  const pil = m.pil && m.pil.isConnected ? m.pil : null, de = pil && anRect(pil);
  if (!anPode() || !pil || de.b < 0 || de.t > innerHeight || de.r - de.l < 4) { volta(); return false; }
  const ov = ly.ov, box = ly.box, p = anBlocosGav(box), h = innerHeight / (box.getBoundingClientRect().height / (box.offsetHeight || 1) || 1); ov.inert = true; ov.classList.add('an-fecha');
  setTimeout(() => ov.querySelectorAll('[id]').forEach(x => x.removeAttribute('id')), 0);
  p.corpo.push(an6Folha(box)); ov.insertBefore(m.cor, box); const [a, b, c] = anCortes(de, box), fim = { fill: 'both', easing: AN_ACELERA }, nada = [{ backgroundColor: 'transparent', boxShadow: 'none' }, { backgroundColor: 'transparent', boxShadow: 'none' }];
  anima(box, nada, 1200, { fill: 'both' }); const topo = box.querySelector('.project-drawer-head'); if (topo) anima(topo, [{ backgroundColor: 'transparent' }, { backgroundColor: 'transparent' }], 1200, { fill: 'both' });
  p.dentro.forEach((x, i) => anima(x, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(110px)', opacity: 0 }], 220, { ...fim, delay: Math.max(0, p.dentro.length - 1 - i) * 24 }));
  p.corpo.forEach(x => anima(x, [{ transform: 'none' }, { transform: `translateY(${h}px)` }], 260, { ...fim, delay: 90 }));
  p.topo.forEach(x => anima(x, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(14px)' }], 200, { ...fim, delay: 110 }));
  anima(ov, [{ backgroundColor: getComputedStyle(ov).backgroundColor, backdropFilter: getComputedStyle(ov).backdropFilter }, { backgroundColor: 'transparent', backdropFilter: 'blur(0px)' }], 380, { fill: 'both', delay: 420, easing: 'ease' });
  const f = anima(m.cor, [{ clipPath: c, easing: AN_VAIVEM }, { clipPath: b, offset: .5, easing: AN_VAIVEM }, { clipPath: a }], 640, { fill: 'both', delay: 250, easing: 'linear' }), sai = () => { ov.remove(); volta(); };
  f.onfinish = sai; setTimeout(sai, 1100); return true;
}

/* ---------- V3.05.116: janela Cortina (escolhida pelo Tulio em 30/12; antes, desde a V3.05.103, a janela inteira subia) ----------
   Só o cabeçalho sobe; depois a janela desenrola para baixo e os blocos aparecem um a um. No celular é igual.
   Ao fechar (Cancelar, Esc, clique fora ou o botão principal), enrola até o cabeçalho e ele desce, mais rápido.
   Vale para toda janela central (openLayer com kind 'modal'); a gaveta e a janela flutuante da IA têm as suas.
   Só recorte, transform e opacidade; o desfoque do fundo não é animado. */
const anPecasJanela = (box) => [...box.querySelectorAll(':scope > .db > *, :scope > .df > *')].filter(x => x.offsetHeight).slice(0, 14);
/* os dois recortes da janela: enrolada (só o cabeçalho) e aberta, com os cantos que ela tem de verdade */
function anCortina(box) {
  const dh = box.firstElementChild, H = box.offsetHeight, h = Math.min(H, dh && dh.classList.contains('dh') ? dh.offsetHeight : 72), cs = getComputedStyle(box), r = cs.borderTopLeftRadius, rb = cs.borderBottomLeftRadius;
  return { enrolada: `inset(0px 0px ${H - h}px 0px round ${r} ${r} ${r} ${r})`, aberta: `inset(0px 0px 0px 0px round ${r} ${r} ${rb} ${rb})`, sombra: cs.boxShadow, ms: Math.round(Math.min(820, 560 + Math.max(0, H - h) * .7)) };
}
function anJanelaSobe(ly) {
  if (!ly || !ly.box || ly._anSobe || !anPode() || ly.ov.classList.contains('ia-flutua')) return;
  const box = ly.box; ly._anSobe = true; box.style.animation = 'none';
  const c = anCortina(box), p = anPecasJanela(box), passo = Math.min(60, 420 / (p.length || 1));
  ly._anCort = [anima(box, [{ opacity: 0, transform: 'translateY(120px)', clipPath: c.enrolada, easing: AN_ENTRA }, { opacity: 1, transform: 'none', clipPath: c.enrolada, offset: .45, easing: AN_VAIVEM }, { opacity: 1, transform: 'none', clipPath: c.aberta }], c.ms, { easing: 'linear' })];
  /* o recorte esconde a sombra: ela volta aos poucos quando a cortina termina */
  if (c.sombra && c.sombra !== 'none') ly._anCort.push(anima(box, [{ boxShadow: 'none' }, { boxShadow: c.sombra }], 200, { delay: c.ms - 20, easing: 'ease' }));
  p.forEach((x, i) => anima(x, [{ opacity: 0, transform: 'translateY(-18px)' }, { opacity: 1, transform: 'none' }], 340, { delay: c.ms * .57 + i * passo, easing: AN_ENTRA }));
}
/* enrola e desce a partir de onde a janela estiver (dá para fechar no meio da abertura); leva 440 ms */
function anCortinaFecha(ov, box, as) {
  const c = anCortina(box), cs = getComputedStyle(box), de = { clipPath: cs.clipPath && cs.clipPath !== 'none' ? cs.clipPath : c.aberta, transform: cs.transform, opacity: cs.opacity };
  (as || []).forEach(a => a && a.cancel());
  anima(box, [{ ...de, easing: AN_VAIVEM }, { clipPath: c.enrolada, transform: 'none', opacity: de.opacity, offset: .55, easing: AN_ACELERA }, { clipPath: c.enrolada, transform: 'translateY(90px)', opacity: 0 }], 440, { easing: 'linear', fill: 'both' });
  anima(ov, [{ opacity: 1 }, { opacity: 0 }], 200, { delay: 240, easing: 'ease-in', fill: 'both' });
}
/* closeLayer chama aqui; devolve quanto tempo a janela leva para sair (0 = some já) */
function anJanelaDesce(ly) {
  if (!ly._anSobe || !anPode() || !ly.ov.isConnected) return 0;
  const { ov, box } = ly, ms = 450;
  ov.inert = true; ov.classList.add('an-fecha'); setTimeout(() => ov.querySelectorAll('[id]').forEach(x => x.removeAttribute('id')), 0);
  anCortinaFecha(ov, box, ly._anCort);
  setTimeout(() => ov.remove(), ms); ly._anSai = ms; return ms;
}
