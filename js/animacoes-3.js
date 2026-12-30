/* =====================================================================
   ANIMAÇÕES, PARTE 3 (V3.05.104, escolhidas pelo Tulio em 29/12 na página de teste: todos os C e D)
   C1 rosca se desenha fatia a fatia (em animacoes.js, anGraficos).
   C2 fatia da rosca em destaque: com o mouse nela, sai 5 px para fora (as outras já clareiam, period.js).
   C3 barras sobem uma a uma (já em animacoes.js).
   C4 números dos KPIs contam até o valor ao abrir a tela.
   C5 barra que chega a 100% ganha uma luz que passa uma vez.
   D1 dica (hover) aparece subindo 4 px.
   D2 menus suspensos abrem em cascata.
   D3 apagar segurando: onde o app perguntava "tem certeza?", o próprio botão enche de vermelho
      enquanto você segura e apaga no fim. Só tocar mostra "Segure para apagar". Pelo teclado
      (Enter ou espaço), continua a pergunta de antes.
   D4 faixa do dia desliza ao trocar de dia no Time Sheet.
   Leve: só transform, opacidade, recorte e tamanho do fundo. Sem movimento no sistema, nada anima (o segurar continua).
   ===================================================================== */

/* ---------- C2: fatia sai para fora ---------- */
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('mouseover', (ev) => {
  const ring = ev.target.closest && ev.target.closest('.rep-ring'); const todos = document.querySelectorAll('.rep-ring circle[data-ri].an-fora');
  const c = ring && ev.target.closest('circle[data-ri]');
  todos.forEach(x => { if (x !== c) { x.classList.remove('an-fora'); x.style.transform = ''; } });
  if (!c || c.classList.contains('an-fora') || !anPode()) return;
  const C = 2 * Math.PI * (+c.getAttribute('r') || 80), d = (c.getAttribute('stroke-dasharray') || '0').split(/[ ,]+/).map(Number), ini = -(+c.getAttribute('stroke-dashoffset') || 0);
  const meio = (ini + d[0] / 2) / C * 2 * Math.PI;   // o grupo já está girado -90°: o ângulo 0 é o topo
  c.classList.add('an-fora'); c.style.transform = `translate(${(Math.cos(meio) * 5).toFixed(2)}px, ${(Math.sin(meio) * 5).toFixed(2)}px)`;
});

/* ---------- C4 e C5: ao abrir uma tela ---------- */
function anLeNum(t) {
  t = (t || '').trim(); let m;
  if ((m = /^(\d{1,3}):(\d{2})$/.exec(t))) return { v: +m[1] * 60 + +m[2], f: (x) => `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`, int: true };
  if ((m = /^(-?\d{1,3})%$/.exec(t))) return { v: +m[1], f: (x) => `${x}%`, int: true };
  if ((m = /^(-?)R\$\s?([\d.]+)(,(\d{2}))?$/.exec(t))) { const v = +(m[2].replace(/\./g, '') + '.' + (m[4] || '0')); const c = m[4] ? 2 : 0; return { v, f: (x) => `${m[1]}R$ ${x.toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c })}`, int: !c }; }
  if ((m = /^\d{1,5}$/.exec(t))) return { v: +t, f: (x) => String(x), int: true };
  return null;
}
function anContaKpi(el) {
  const no = el.firstChild; if (!no || no.nodeType !== 3 || el.childNodes.length !== 1) return;
  const fim = no.nodeValue, n = anLeNum(fim); if (!n || !n.v) return;
  const t0 = performance.now(); let ult = null;
  const passo = (t) => { if (ult != null && no.nodeValue !== ult) return; const k = Math.min(1, (t - t0) / 700), x = n.v * (1 - (1 - k) ** 3); no.nodeValue = ult = k < 1 ? n.f(n.int ? Math.round(x) : Math.round(x * 100) / 100) : fim; if (k < 1) requestAnimationFrame(passo); };
  passo(t0);
}
function anBrilho(b) {
  const s = getComputedStyle(b), pos = s.position === 'static', ov = s.overflow !== 'hidden'; if (pos) b.style.position = 'relative'; if (ov) b.style.overflow = 'hidden';
  const l = document.createElement('i'); l.className = 'an-brilho'; l.setAttribute('aria-hidden', 'true'); b.append(l);
  const a = anima(l, [{ transform: 'translateX(-100%)' }, { transform: 'translateX(100%)' }], 640, { delay: 600, easing: 'ease-in-out', fill: 'both' });
  a.onfinish = a.oncancel = () => { l.remove(); if (pos) b.style.position = ''; if (ov) b.style.overflow = ''; };
}
function anAbriuTela(raiz) {
  if (!anPode() || !raiz) return;
  [...raiz.querySelectorAll('.kpi .v, .kpi b')].filter(e => anNaTela(e.getBoundingClientRect())).slice(0, 12).forEach(anContaKpi);
  let n = 0; raiz.querySelectorAll(AN_HORIZ).forEach(b => { if (n > 6) return; const r = b.getBoundingClientRect(), p = b.parentElement && b.parentElement.getBoundingClientRect(); if (p && !b.matches('.usage-stack') && r.width > 30 && r.width >= p.width - 1.5 && anNaTela(r)) { n++; anBrilho(b); } });
}
if (typeof anAntes === 'function') {
  const antes = anAntes;
  anAntes = function (raiz, novaTela) { const f = antes(raiz, novaTela); if (!novaTela || !anPode()) return f; return () => { if (f) f(); anAbriuTela(raiz); }; };
}

/* ---------- D1: a dica sobe 4 px ao aparecer ---------- */
if (typeof tipMostra === 'function') {
  const mostra = tipMostra;
  tipMostra = function () {
    const tip = typeof stripTip !== 'undefined' ? stripTip : null, antes = !!tip && tip.style.display === 'block';
    mostra();
    const t = typeof stripTip !== 'undefined' ? stripTip : null;
    if (!antes && t && t.style.display === 'block' && anPode()) t.animate([{ opacity: 0, translate: t.classList.contains('embaixo') ? '0 -4px' : '0 4px' }, { opacity: 1, translate: '0 0' }], { duration: 140, easing: 'ease-out' });
  };
}

/* ---------- D2: menus suspensos em cascata ---------- */
const AN_MENUS = '.ctxmenu, .combo-pop, .colorpop, .colmenu, .longpop';
function anMenu(m) {
  if (!anPode() || m._anM) return; m._anM = 1;
  const r = getComputedStyle(m).borderTopLeftRadius || '12px';
  anima(m, [{ clipPath: `inset(0px 0px 100% 0px round ${r})`, opacity: .4 }, { clipPath: `inset(0px 0px 0px 0px round ${r})`, opacity: 1 }], 300, { easing: AN_DOIS });
  [...m.querySelectorAll(':scope > *, :scope > div > button, .combo-opt')].filter(x => x.offsetHeight).slice(0, 10).forEach((x, i) => anima(x, [{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], 260, { delay: 50 + i * 28, easing: AN_ENTRA }));
}
if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined' && document.body) new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 && n.matches(AN_MENUS)) requestAnimationFrame(() => n.isConnected && anMenu(n)); }).observe(document.body, { childList: true });

/* ---------- D3: apagar segurando ---------- */
/* O enchimento é escrito quadro a quadro com !important, porque vários botões têm o fundo com !important no CSS e uma animação comum não passaria por cima. */
const SEG_MS = 900, SEG_CHAVE = 'tempo.segurar', SEG_PROPS = ['background-image', 'background-repeat', 'background-position', 'background-size', 'color', 'user-select', '-webkit-user-select', '-webkit-touch-callout'];
let segGesto = null;
const segChave = (b) => (b.dataset.act || '') + '|' + ((b.getAttribute('aria-label') || b.textContent || '').trim().slice(0, 40));
const segConhecidos = (() => { try { return new Set(JSON.parse(localStorage.getItem(SEG_CHAVE) || '[]')); } catch (e) { return new Set(); } })();
const segGuarda = () => { try { localStorage.setItem(SEG_CHAVE, JSON.stringify([...segConhecidos].slice(-200))); } catch (e) { /* sem armazenamento: aprende de novo */ } };
const segPinta = (b, k) => { const st = b.style; st.setProperty('background-image', 'linear-gradient(#E5484D, #E5484D)', 'important'); st.setProperty('background-repeat', 'no-repeat', 'important'); st.setProperty('background-position', 'left center', 'important'); st.setProperty('background-size', `${(k * 100).toFixed(1)}% 100%`, 'important'); if (k > .5) st.setProperty('color', '#fff', 'important'); else st.removeProperty('color'); };
function segLimpa(g) { if (!g) return; cancelAnimationFrame(g.q); SEG_PROPS.forEach(p => g.b.style.removeProperty(p)); }
function segDica(b) {
  const r = b.getBoundingClientRect(), t = document.createElement('div'); t.className = 'strip-tip an-seg-dica'; t.setAttribute('role', 'status'); t.innerHTML = '<div class="tip-u">Segure para apagar</div>'; t.style.display = 'block'; document.body.append(t);
  const x = Math.max(8, Math.min(r.left + r.width / 2 - t.offsetWidth / 2, innerWidth - t.offsetWidth - 8)), baixo = r.top - t.offsetHeight - 10 < 8;
  t.style.left = x + 'px'; t.style.top = (baixo ? r.bottom + 10 : r.top - t.offsetHeight - 10) + 'px';
  if (anPode()) { b.animate([{ translate: '0 0' }, { translate: '-4px 0' }, { translate: '4px 0' }, { translate: '-2px 0' }, { translate: '0 0' }], { duration: 280 }); t.animate([{ opacity: 0, translate: baixo ? '0 -4px' : '0 4px' }, { opacity: 1, translate: '0 0' }], { duration: 140, easing: 'ease-out' }); }
  setTimeout(() => { const a = t.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' }); a.onfinish = () => t.remove(); }, 1500);
}
if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('pointerdown', (e) => {
    const b = e.button === 0 && e.target.closest ? e.target.closest('button') : null; if (segGesto && segGesto.b !== b) { segLimpa(segGesto); segGesto = null; }
    if (!b || b.disabled || b.closest('.modal, .ctxmenu')) return;
    const g = segGesto = { b, t0: performance.now(), ok: false, k: 0, conhecido: segConhecidos.has(segChave(b)) }; if (!g.conhecido) return;
    b.style.setProperty('user-select', 'none'); b.style.setProperty('-webkit-user-select', 'none'); b.style.setProperty('-webkit-touch-callout', 'none');
    const passo = (t) => {
      if (segGesto !== g || g.solto) return; g.k = Math.min(1, (t - g.t0) / SEG_MS); segPinta(b, g.k);
      if (g.k < 1) { g.q = requestAnimationFrame(passo); return; }
      g.ok = true; if (anPode()) b.animate([{ scale: 1 }, { scale: 1.06, offset: .4 }, { scale: 1 }], { duration: 260 }); if (navigator.vibrate) navigator.vibrate(15);
    };
    g.q = requestAnimationFrame(passo);
  }, true);
  const solta = () => {
    const g = segGesto; if (!g || g.solto) return; g.solto = true; cancelAnimationFrame(g.q);
    if (g.ok) { setTimeout(() => { if (segGesto === g && !g.clicou && g.b.isConnected) { g.sint = true; g.b.click(); } }, 350); return; }   // alguns toques longos no iPhone não geram o clique
    if (!g.conhecido) return;
    /* soltou antes: o vermelho volta rápido para a esquerda */
    const k0 = g.k, t0 = performance.now(); if (!k0 || !anPode()) return segLimpa(g);
    const volta = (t) => { const u = Math.min(1, (t - t0) / 200), k = k0 * (1 - u * u); if (u < 1 && g.b.isConnected) { segPinta(g.b, k); g.q = requestAnimationFrame(volta); } else segLimpa(g); };
    g.q = requestAnimationFrame(volta);
  };
  ['pointerup', 'pointercancel'].forEach(ev => document.addEventListener(ev, solta, true));
  document.addEventListener('click', (e) => { const g = segGesto; if (g && (e.detail > 0 || g.sint) && g.b.contains(e.target)) g.clicou = Date.now(); else if (g && e.detail === 0) { segLimpa(g); segGesto = null; } }, true);
}
/* onde o app ia perguntar "tem certeza?" para apagar, decide pelo gesto do botão que você apertou */
if (typeof confirmBox === 'function') {
  const pergunta = confirmBox;
  confirmBox = function (o) {
    const g = segGesto;
    if (!o || !o.danger || (o.extra && o.extra.length) || !g || !g.clicou || Date.now() - g.clicou > 1500 || !g.b.isConnected) return pergunta(o);
    segGesto = null; const k = segChave(g.b); if (!segConhecidos.has(k)) { segConhecidos.add(k); segGuarda(); }
    if (g.ok) { setTimeout(() => segLimpa(g), 120); return Promise.resolve(true); }
    segDica(g.b); return Promise.resolve(false);
  };
}

/* ---------- D4: faixa do dia desliza ao trocar de dia ---------- */
if (typeof ACTIONS !== 'undefined' && ACTIONS['ts-shift']) {
  const muda = ACTIONS['ts-shift'];
  ACTIONS['ts-shift'] = (el, e) => {
    const d = Math.sign(Number(el && el.dataset.d) || 0); muda(el, e);
    if (!d || !anPode()) return;
    requestAnimationFrame(() => document.querySelectorAll('.content .day-strip').forEach(f => { if (!anNaTela(f.getBoundingClientRect())) return; [...f.querySelectorAll('.seg-b')].slice(0, 80).forEach((b, i) => anima(b, [{ transform: `translateX(${d * 40}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], 380, { delay: Math.min(300, i * 12), easing: AN_ENTRA })); }));
  };
}
