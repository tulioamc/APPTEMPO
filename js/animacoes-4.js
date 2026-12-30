/* =====================================================================
   ANIMAÇÕES, PARTE 4 (V3.05.106, escolhidas pelo Tulio em 30/12 na página de teste: grupo E)
   E1 tabelas: ao ordenar ou filtrar, as linhas deslizam até o lugar novo e as que voltam aparecem.
   E3 aviso novo: chega deslizando de cima e os outros descem para dar lugar.
   E4 calendário: ao trocar de semana ou de dia, as colunas entram do lado para onde você foi.
   E6 resposta da IA: os parágrafos (ou as palavras, numa resposta curta) surgem do desfocado ao nítido.
   E7 carregando: blocos cinza com um brilho que passa; quando os dados chegam, a tela monta por cima.
   E8 meta do mês: a barra anda até o valor novo, o número conta junto e aparece "+N%" por um instante.
   E9 lista do "+N": os itens descem em cascata (arquivos do reembolso).
   E2d pílula de status (V3.05.108): ao trocar, fecha numa bolinha, muda de cor com um pulinho e abre com o texto novo.
   Leve: só transform, opacidade e filtro. Sem movimento no sistema, nada anima.
   ===================================================================== */

const AN4_MAX = 300;
let an4MexeuEm = 0;   // apagou ou deu ok num aviso agora há pouco: essas telas já têm a animação delas
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('[data-act], [data-x]'); if (!b) return;
  const a = b.dataset.act || b.dataset.x || '';
  if (/(^|-)(del|delete|apagar|remover)(-|$)/.test(a) || a === 'notice-ack') an4MexeuEm = Date.now();
}, true);

/* ---------- E1 e E3: guarda onde cada linha estava e anima a diferença ---------- */
function an4Fotos(raiz, user) {
  const f = { linhas: null, avisos: null, meta: null, sk: !!raiz.querySelector('.an-sk') };
  if (user) {
    const l = raiz.querySelectorAll('tr[data-rid]');
    if (l.length && l.length <= AN4_MAX) { f.linhas = new Map(); l.forEach(tr => f.linhas.set(tr.dataset.rid, tr.getBoundingClientRect().top)); }
  }
  const av = raiz.querySelectorAll('.side-notice[data-id]');
  f.avisos = new Map(); av.forEach(x => f.avisos.set(x.dataset.id, x.getBoundingClientRect().top));
  const m = raiz.querySelector('.pm-bar > span');
  if (m) { const t = m.closest('.panel-b') && m.closest('.panel-b').querySelector(':scope > .small'); f.meta = { w: parseFloat(m.style.width) || 0, t: t ? t.textContent : '' }; }
  return f;
}
const an4Celulas = (tr) => tr.children.length ? [...tr.children] : [tr];
function an4Linhas(raiz, f) {
  if (!f.linhas || Date.now() - an4MexeuEm < 1500) return;
  const agora = [...raiz.querySelectorAll('tr[data-rid]')]; if (!agora.length || agora.length > AN4_MAX) return;
  let novas = 0, n = 0;
  agora.forEach(tr => {
    const r = tr.getBoundingClientRect(); if (!anNaTela(r)) return; const era = f.linhas.get(tr.dataset.rid);
    if (era == null) { if (novas > 20) return; const k = novas++; an4Celulas(tr).forEach(c => anima(c, [{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], 320, { delay: 120 + k * 25, easing: AN_SOBE })); return; }
    const dy = era - r.top; if (Math.abs(dy) < 1 || n++ > 60) return;
    an4Celulas(tr).forEach(c => anima(c, [{ transform: `translateY(${dy}px)` }, { transform: 'none' }], 420, { easing: AN_DOIS }));
  });
}
function an4Avisos(raiz, f) {
  if (!f.avisos || !f.avisos.size || Date.now() - an4MexeuEm < 1500) return;
  const agora = [...raiz.querySelectorAll('.side-notice[data-id]')], novos = agora.filter(x => !f.avisos.has(x.dataset.id));
  if (!novos.length || novos.length > 3) return;
  novos.forEach(x => { if (getComputedStyle(x).transform !== 'none') return; anima(x, [{ opacity: 0, transform: 'translateY(-24px) scale(.96)' }, { opacity: 1, transform: 'none' }], 460, { easing: AN_SOBE }); });
  agora.forEach(x => {
    if (novos.includes(x) || x.closest('.nt-pilha')) return; const era = f.avisos.get(x.dataset.id); if (era == null) return;
    const dy = era - x.getBoundingClientRect().top; if (Math.abs(dy) > 1) anima(x, [{ transform: `translateY(${dy}px)` }, { transform: 'none' }], 460, { easing: AN_DOIS });
  });
}

/* ---------- E8: meta do mês ---------- */
function an4Meta(raiz, f) {
  if (!f.meta) return;
  const m = raiz.querySelector('.pm-bar > span'); if (!m) return;
  const w = parseFloat(m.style.width) || 0, dif = Math.round(w - f.meta.w); if (!dif) return;
  const t = m.closest('.panel-b') && m.closest('.panel-b').querySelector(':scope > .small');
  const a = /faltam (\d+)%/.exec(f.meta.t || ''), b = t && /faltam (\d+)%/.exec(t.textContent);
  if (t && a && b && t.childNodes.length === 1 && t.firstChild.nodeType === 3) {
    const no = t.firstChild, fim = no.nodeValue, de = +a[1], ate = +b[1], t0 = performance.now();
    const passo = (q) => { if (no.nodeValue !== passo.ult && passo.ult != null) return; const k = Math.min(1, (q - t0) / 800), v = Math.round(de + (ate - de) * (1 - (1 - k) ** 3)); no.nodeValue = passo.ult = k < 1 ? fim.replace(/faltam \d+%/, `faltam ${v}%`) : fim; if (k < 1) requestAnimationFrame(passo); };
    passo(t0);
  }
  if (dif <= 0) return;
  const bar = m.parentElement, r = bar.getBoundingClientRect(); if (!anNaTela(r)) return;
  const tag = document.createElement('span'); tag.className = 'an-meta-mais'; tag.setAttribute('aria-hidden', 'true'); tag.textContent = `+${dif}%`; document.body.append(tag);
  tag.style.left = `${Math.max(8, Math.min(r.left + r.width * w / 100 - tag.offsetWidth / 2, innerWidth - tag.offsetWidth - 8))}px`; tag.style.top = `${r.top - tag.offsetHeight - 8}px`;
  const q = anima(tag, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none', offset: .25 }, { opacity: 1, transform: 'none', offset: .8 }, { opacity: 0, transform: 'translateY(-6px)' }], 1700, { delay: 200, fill: 'both', easing: 'ease-out' });
  q.onfinish = q.oncancel = () => tag.remove();
}

/* ---------- E7: os dados chegaram ---------- */
function an4Chegou(raiz, f) { if (f.sk && !raiz.querySelector('.an-sk') && typeof anBlocos === 'function') anBlocos(raiz); }

if (typeof anAntes === 'function') {
  const antes = anAntes;
  anAntes = function (raiz, novaTela) {
    const g = antes(raiz, novaTela); if (!anPode() || !raiz) return g;
    const user = !novaTela && typeof RENDER_USER !== 'undefined' && RENDER_USER;
    const f = novaTela ? null : an4Fotos(raiz, user);
    return () => {
      if (g) g();
      if (!f) return;
      try { an4Linhas(raiz, f); an4Avisos(raiz, f); an4Meta(raiz, f); an4Chegou(raiz, f); } catch (e) { console.warn('[Tempo] animação', e); }
    };
  };
}

/* ---------- E4: calendário troca de semana ou de dia ---------- */
function an4Calendario(d) {
  if (!d || !anPode()) return;
  requestAnimationFrame(() => {
    const cols = [...document.querySelectorAll('.content .pl-dia')].filter(c => anNaTela(c.getBoundingClientRect())).slice(0, 14);
    const cabs = [...document.querySelectorAll('.content .pl-cab-dia')].filter(c => anNaTela(c.getBoundingClientRect())).slice(0, 14);
    [cabs, cols].forEach(l => l.forEach((c, i) => anima(c, [{ opacity: 0, transform: `translateX(${d * 60}px)` }, { opacity: 1, transform: 'none' }], 420, { delay: (d > 0 ? i : l.length - 1 - i) * 30, easing: AN_SOBE })));
  });
}
if (typeof ACTIONS !== 'undefined') ['pl-sem', 'pl-nav'].forEach(k => {
  const muda = ACTIONS[k]; if (!muda) return;
  ACTIONS[k] = (el, e) => { const d = Math.sign(Number(el && el.dataset.d) || 0); const r = muda(el, e); an4Calendario(d); return r; };
});

/* ---------- E6: resposta da IA ---------- */
function an4Resposta(msg) {
  if (!anPode() || msg._an4) return; msg._an4 = 1;
  const blocos = [...msg.children].filter(x => x.offsetHeight);
  const vem = (x, i, passo) => anima(x, [{ opacity: 0, filter: 'blur(4px)', transform: 'translateY(3px)' }, { opacity: 1, filter: 'blur(0px)', transform: 'none' }], 420, { delay: i * passo, easing: AN_SOBE });
  if (blocos.length > 1) return void blocos.slice(0, 24).forEach((x, i) => vem(x, i, 110));
  /* resposta curta: uma palavra de cada vez. As palavras viram pedaços só durante a animação; o próximo redesenho devolve o texto como era. */
  const alvo = blocos[0] || msg, nos = []; const anda = document.createTreeWalker(alvo, NodeFilter.SHOW_TEXT); let no; while ((no = anda.nextNode())) nos.push(no);
  const total = nos.reduce((s, x) => s + x.nodeValue.split(/\s+/).filter(Boolean).length, 0);
  if (!total || total > 90) return void vem(alvo, 0, 0);
  let k = 0;
  nos.forEach(x => {
    const fr = document.createDocumentFragment();
    x.nodeValue.split(/(\s+)/).forEach(p => { if (!p) return; if (/^\s+$/.test(p)) return fr.append(p); const s = document.createElement('span'); s.className = 'an-palavra'; s.textContent = p; fr.append(s); vem(s, k++, 28); });
    x.replaceWith(fr);
  });
}
/* quando chega resposta nova, a janela da IA é redesenhada por iaAtualiza(): compara quantas respostas havia antes e depois */
if (typeof iaAtualiza === 'function') {
  const atualiza = iaAtualiza;
  const conta = () => { const c = document.querySelector('#ia-msgs'); return c ? [c, c.querySelectorAll('.ia-msg.ia').length] : [null, 0]; };
  iaAtualiza = function () {
    const [c0, n0] = conta(); const r = atualiza.apply(this, arguments);
    requestAnimationFrame(() => { const [c1, n1] = conta(); if (c1 && c1 === c0 && n1 > n0) an4Resposta(c1.querySelectorAll('.ia-msg.ia')[n1 - 1]); });
    return r;
  };
}

/* ---------- E9: lista do "+N" desce em cascata ---------- */
if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined' && document.body) new MutationObserver((ms) => {
  for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 && n.classList && n.classList.contains('rb-arq-pop') && anPode()) requestAnimationFrame(() => {
    if (!n.isConnected) return; const r = getComputedStyle(n).borderTopLeftRadius || '12px';
    anima(n, [{ clipPath: `inset(0px 0px 100% 0px round ${r})`, opacity: .4 }, { clipPath: `inset(0px 0px 0px 0px round ${r})`, opacity: 1 }], 320, { easing: AN_DOIS });
    [...n.children].slice(0, 12).forEach((x, i) => anima(x, [{ opacity: 0, transform: 'translateY(-8px)' }, { opacity: 1, transform: 'none' }], 300, { delay: 60 + i * 50, easing: AN_SOBE }));
  });
}).observe(document.body, { childList: true });

/* ---------- E2d: pílula de status fecha na bolinha e abre ---------- */
const AN4_ST = '.tag.st-pil';
function an4StChave(el) {
  const tr = el.closest('tr[data-rid]'), td = tr && el.closest('td');
  return tr && td ? `r|${tr.dataset.rid}|${[...tr.children].indexOf(td)}` : el;
}
function an4StFoto(raiz) {
  const l = raiz.querySelectorAll(AN4_ST); if (!l.length || l.length > 400) return null;
  const m = new Map(); l.forEach(el => m.set(an4StChave(el), { t: el.textContent, s: el.getAttribute('style') || '' })); return m;
}
function an4StTroca(el, de) {
  const novo = { t: el.textContent, s: el.getAttribute('style') || '' }, w1 = el.offsetWidth, h = el.offsetHeight; if (!w1 || !h) return;
  el._trava = true;   // o redesenho não mexe nela enquanto anima
  el.textContent = de.t; el.setAttribute('style', de.s);
  const w0 = el.offsetWidth, base = { overflow: 'hidden', whiteSpace: 'nowrap', boxSizing: 'border-box', justifyContent: 'center' };
  const fim = () => { el.getAnimations().forEach(a => a.cancel()); el.textContent = novo.t; el.setAttribute('style', novo.s); el._trava = false; };
  const so = (f) => (q) => { if (!el.isConnected) return; try { f(q); } catch (e) { fim(); } };
  Object.assign(el.style, base);
  const cor0 = getComputedStyle(el).color;
  const fecha = el.animate([{ width: w0 + 'px', color: cor0 }, { width: h + 'px', color: 'transparent' }], { duration: 260, easing: 'cubic-bezier(.6, 0, .4, 1)', fill: 'forwards' });
  fecha.onfinish = so(() => {
    el.textContent = novo.t; el.setAttribute('style', novo.s); Object.assign(el.style, base); el.style.width = h + 'px'; el.style.color = 'transparent'; fecha.cancel();
    el.animate([{ scale: 1 }, { scale: 1.18, offset: .45 }, { scale: 1 }], { duration: 240 });
    setTimeout(so(() => {
      const abre = el.animate([{ width: h + 'px' }, { width: w1 + 'px' }], { duration: 360, easing: AN_SOBE, fill: 'forwards' });
      el.style.color = ''; el.animate([{ color: 'transparent', translate: '-6px 0' }, { color: getComputedStyle(el).color, translate: '0 0' }], { duration: 260, delay: 120, easing: AN_SOBE, fill: 'backwards' });
      abre.onfinish = so(fim); setTimeout(() => { if (el._trava) fim(); }, 900);
    }), 140);
  });
  setTimeout(() => { if (el._trava) fim(); }, 1600);
}
if (typeof anAntes === 'function') {
  const antes = anAntes;
  anAntes = function (raiz, novaTela) {
    const g = antes(raiz, novaTela);
    if (novaTela || !raiz || !anPode() || typeof RENDER_USER === 'undefined' || !RENDER_USER) return g;
    const foto = an4StFoto(raiz);
    return () => {
      if (g) g(); if (!foto) return;
      let n = 0; raiz.querySelectorAll(AN4_ST).forEach(el => { if (n > 20) return; const de = foto.get(an4StChave(el)); if (de && de.t !== el.textContent && anNaTela(el.getBoundingClientRect())) { n++; an4StTroca(el, de); } });
    };
  };
}

/* ---------- V3.05.109: gráficos escolhidos na página "Janelas e gráficos" ----------
   Rosca vira colunas: ao trocar o tipo do gráfico no Time Sheet, o gráfico antigo recolhe para o centro e o novo se desenha
   (no app as colunas são por dia ou hora, não por cliente, então cada fatia não tem uma coluna só dela para virar).
   Linha que se desenha (Análises): a linha corre da esquerda para a direita, os pontos estouram e a área sobe por baixo.
   Destaque na rosca: com o mouse numa fatia ou na legenda, o centro mostra o nome e o tempo dela. */
if (typeof ACTIONS !== 'undefined' && ACTIONS['ts-grafico']) {
  const troca = ACTIONS['ts-grafico'];
  ACTIONS['ts-grafico'] = (el, e) => {
    const raiz = document.querySelector('.content'), velho = raiz && raiz.querySelector('.rep-ring, .gt-cols, .gt-plot, .gt-dias, .gt-cal');
    const r = velho && velho.getBoundingClientRect(), copia = velho && anPode() && anNaTela(r) ? velho.cloneNode(true) : null;
    const res = troca(el, e);
    if (!copia || !raiz) return res;
    [copia, ...copia.querySelectorAll('[id]')].forEach(x => x.removeAttribute('id')); copia.setAttribute('aria-hidden', 'true'); copia.inert = true;
    copia.style.cssText += `;position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;margin:0;z-index:30;pointer-events:none`;
    document.body.append(copia);
    const a = anima(copia, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.7)' }], 280, { easing: AN_ACELERA, fill: 'both' });
    a.onfinish = a.oncancel = () => copia.remove(); setTimeout(() => copia.remove(), 800);
    requestAnimationFrame(() => requestAnimationFrame(() => { if (typeof anGraficos === 'function') try { anGraficos(raiz, { tam: new Map(), arcos: new Map(), totais: [] }, false); } catch (x) { /* gráfico sem animação */ } }));
    return res;
  };
}
function an4Linhas2(raiz) {
  raiz.querySelectorAll('.an-chart svg').forEach(svg => {
    if (svg._an4l) return; const linhas = svg.querySelectorAll('path[fill="none"]'); if (!linhas.length) return;
    if (!anNaTela(svg.getBoundingClientRect())) return; svg._an4l = 1;
    linhas.forEach((p, k) => { let L = 0; try { L = p.getTotalLength(); } catch (e) { return; } if (!L) return;
      anima(p, [{ strokeDasharray: `${L}px ${L}px`, strokeDashoffset: `${L}px` }, { strokeDasharray: `${L}px ${L}px`, strokeDashoffset: '0px' }], 900, { delay: k * 120, easing: AN_DOIS, fill: 'both' }).onfinish = function () { this.cancel(); }; });
    svg.querySelectorAll('path[opacity]').forEach(p => anima(p, [{ transformBox: 'fill-box', transformOrigin: '50% 100%', transform: 'scaleY(0)' }, { transformBox: 'fill-box', transformOrigin: '50% 100%', transform: 'none' }], 700, { delay: 300, easing: AN_SOBE }));
    const pts = [...svg.querySelectorAll('circle')], n = pts.length || 1;
    pts.forEach((c, i) => anima(c, [{ transformBox: 'fill-box', transformOrigin: '50% 50%', transform: 'scale(0)' }, { transformBox: 'fill-box', transformOrigin: '50% 50%', transform: 'scale(1.35)', offset: .6 }, { transformBox: 'fill-box', transformOrigin: '50% 50%', transform: 'none' }], 360, { delay: 120 + i / n * 800, easing: 'ease-out' }));
    svg.querySelectorAll('text').forEach(t => { if (!t.getAttribute('font-weight')) return; anima(t, [{ opacity: 0 }, { opacity: 1 }], 300, { delay: 900 }); });
  });
}
if (typeof anAntes === 'function') {
  const antes = anAntes;
  anAntes = function (raiz, novaTela) { const g = antes(raiz, novaTela); if (!raiz || !anPode()) return g; return () => { if (g) g(); try { an4Linhas2(raiz); } catch (e) { /* sem animação */ } }; };
}
/* Destaque na rosca: o centro mostra a fatia com o mouse */
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('mouseover', (ev) => {
  const aba = ev.target.closest && ev.target.closest('.rep-aba'), it = aba && ev.target.closest('[data-ri]');
  document.querySelectorAll('.rep-ring-c[data-an4]').forEach(c => { if (it && c.closest('.rep-aba') === aba && c.dataset.an4 === it.dataset.ri) return; c.innerHTML = c._an4; delete c.dataset.an4; });
  if (!it) return; const c = aba.querySelector('.rep-ring-c'), li = aba.querySelector(`.rep-li[data-ri="${it.dataset.ri}"]`); if (!c || !li || c.dataset.an4 === it.dataset.ri) return;
  const ch = li.querySelector('.act-chip') || li.firstElementChild || li, nome = [...ch.childNodes].filter(x => !(x.classList && (x.classList.contains('act-sig') || x.classList.contains('act-more')))).map(x => x.textContent).join('').trim(), tempo = (li.querySelector('b.mono') || {}).textContent || '', pct = (li.querySelector('.faint.mono') || {}).textContent || '';
  if (!c.dataset.an4) c._an4 = c.innerHTML; c.dataset.an4 = it.dataset.ri;
  c.innerHTML = `<span class="rep-hl">${esc(nome.length > 22 ? nome.slice(0, 21) + '…' : nome)}</span><b class="mono">${esc(tempo)}</b>${pct ? `<small>${esc(pct)}</small>` : ''}`;
  if (anPode()) [...c.children].forEach((x, i) => x.animate([{ opacity: 0, translate: '0 4px' }, { opacity: 1, translate: '0 0' }], { duration: 200, delay: i * 30, easing: 'ease-out', fill: 'backwards' }));
});
