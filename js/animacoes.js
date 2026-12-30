/* =====================================================================
   ANIMAÇÕES DE INTERAÇÃO (V3.05.97, escolhidas pelo Tulio em 29/12)
   1. Iniciar: o botão preto se divide em Pausar e Encerrar e o resto entra no mesmo compasso.
   2. Rodando e pausado: só o algarismo que mudou rola; a luz do cartão fica no CSS.
   4. Botões: encolhem a 88% enquanto apertados e, ao soltar, quicam 108, 97, 104, 99 e 100%.
   9. Gráficos: crescem ao abrir a tela; ao trocar o período vão de um tamanho direto ao outro.
   Nada aqui muda o desenho final: a tela já nasce pronta e a animação só mostra o caminho até ela.
   Quem pede menos movimento no sistema não vê nada disso. Redesenho por sincronização não anima.
   ===================================================================== */
const AN_CURVA = 'cubic-bezier(.3, .7, .2, 1)', AN_SUAVE = 'cubic-bezier(.5, .05, .12, 1)', AN_SOBE = 'cubic-bezier(.16, .9, .25, 1)';
const anPode = () => typeof document !== 'undefined' && !document.hidden && !!(document.body && document.body.animate) && !afSemMovimento();
const anima = (el, quadros, ms, o = {}) => el.animate(quadros, { duration: ms, easing: AN_CURVA, fill: 'backwards', ...o });

/* ---------- números que rolam ---------- */
const anDigitos = (txt) => [...txt].map(c => `<span class="dg"><b>${c}</b></span>`).join('');
function anRola(el, txt) {
  const ds = el.querySelectorAll('.dg');
  if (ds.length !== txt.length) return false;
  const mexe = anPode();
  ds.forEach((d, i) => {
    const b = d.firstChild, antes = b.textContent; if (antes === txt[i]) return;
    while (d.lastChild !== b) d.lastChild.remove();
    b.textContent = txt[i]; if (!mexe) return;
    const v = document.createElement('b'); v.textContent = antes; v.className = 'dg-sai'; v.setAttribute('aria-hidden', 'true'); d.append(v);
    anima(b, [{ transform: 'translateY(100%)' }, { transform: 'none' }], 300);
    const a = anima(v, [{ transform: 'none' }, { transform: 'translateY(-100%)' }], 300, { fill: 'both' });
    a.onfinish = a.oncancel = () => v.remove();
  });
  return true;
}

/* ---------- botões ---------- */
const AN_QUIQUE = [[1.08, .26], [.97, .48], [1.04, .68], [.99, .86]];
let anApertado = null;
const anQuica = (b) => !b.disabled && !b.closest('.seg, [draggable="true"], .pl-scroll') && b.offsetHeight <= 64;
function anAperta(b) {
  if (b._anQ) b._anQ.cancel();
  anApertado = { b, t: performance.now(), a: b.animate({ scale: [1, .88] }, { duration: 90, easing: 'ease-out', fill: 'forwards' }) };
}
function anSolta() {
  const p = anApertado; anApertado = null; if (!p) return;
  setTimeout(() => {
    const f = Math.min(1, 14 / (.08 * (p.b.offsetWidth || 1)));   // botão largo quica menos, para não bater no vizinho
    p.b._anQ = p.b.animate([{ scale: .88, easing: 'ease-out' }, ...AN_QUIQUE.map(([x, offset]) => ({ scale: 1 + (x - 1) * f, offset, easing: 'ease-in-out' })), { scale: 1 }], { duration: 460 });
    p.a.cancel();
  }, Math.max(0, 90 - (performance.now() - p.t)));
}
if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('pointerdown', (e) => {
    if (e.button || !e.target.closest) return;
    const b = e.target.closest('.btn'); if (b && anPode() && anQuica(b)) { anSolta(); anAperta(b); }
  }, true);
  ['pointerup', 'pointercancel', 'dragstart'].forEach(ev => document.addEventListener(ev, anSolta, true));
  /* a luz do cronômetro só se mexe com a janela em uso */
  const foco = () => document.body && document.body.classList.toggle('an-quieto', document.hidden || !document.hasFocus());
  if (typeof window !== 'undefined' && window.addEventListener) { ['focus', 'blur'].forEach(ev => window.addEventListener(ev, foco)); document.addEventListener('visibilitychange', foco); }
}

/* ---------- iniciar ---------- */
function anIniciar(card, de) {
  const p = card.querySelector('[data-act="ts-pause"]'), e = card.querySelector('.tc-g[data-act="ts-stop"]'); if (!p || !e) return;
  const c = card.getBoundingClientRect(), rp = p.getBoundingClientRect(), re = e.getBoundingClientRect(), ms = 850;
  const dy = (de.y - de.cy) - (rp.top - c.top), total = re.right - rp.left, w0 = Math.min(de.w, total - 8), vao = re.left - rp.right;
  const o = { easing: AN_SUAVE };
  anima(p, [{ width: w0 + 'px', height: de.h + 'px', transform: `translateY(${dy}px)` }, { width: rp.width + 'px', height: rp.height + 'px', transform: 'none' }], ms, o);
  anima(e, [{ width: Math.max(0, total - w0 - vao) + 'px', transform: `translate(${w0 - rp.width}px, ${dy}px)` }, { width: re.width + 'px', transform: 'none' }], ms, o);
  anima(e, [{ opacity: 0 }, { opacity: 1 }], 420, { delay: 160, easing: 'ease' });
  const dig = card.querySelector('.timer-digits'), dd = dig ? de.dig - (dig.getBoundingClientRect().top - c.top) : 0;
  if (Math.abs(dd) > 1) anima(dig, [{ transform: `translateY(${dd}px)` }, { transform: 'none' }], ms, o);
  const acoes = p.closest('.timer-actions'), itens = [...card.children]; let k = 0;
  itens.forEach(x => {
    if (x === acoes || x.classList.contains('timer-digits')) return;
    const acima = itens.indexOf(x) < itens.indexOf(acoes);
    if (acima && x === itens[0]) return void anima(x, [{ opacity: .3 }, { opacity: 1 }], 300, { easing: 'ease' });
    anima(x, [{ opacity: 0, transform: `translateY(${acima ? 10 : 28}px)` }, { opacity: 1, transform: 'none' }], acima ? 420 : 560, { delay: acima ? 500 : 260 + k++ * 60, easing: AN_SOBE });
  });
  const linha = acoes.querySelector('.tc-linha'); if (linha) anima(linha, [{ opacity: 0, transform: 'translateY(20px)' }, { opacity: 1, transform: 'none' }], 560, { delay: 240, easing: AN_SOBE });
}

/* ---------- gráficos ---------- */
const AN_VERT = '.gt-col > u, button[data-agg-day]:not(.gt-col) > span:first-child, [data-act="ts-bucket"]:not(.gt-col) > span:first-child, .mstack, .fm-bar > i, .prod-stack, .pf-bar', AN_HORIZ = '.gt-bar > u, .bar-fill, .ap-bar > i, .usage-stack';
const anNaTela = (r) => r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight;
const anMin = (t) => { const m = /^(\d+):(\d\d)$/.exec((t || '').trim()); return m ? +m[1] * 60 + +m[2] : null; };
function anConta(el, a, b, fim) {
  const t0 = performance.now(), f = (v) => { v = Math.round(v); return String(Math.floor(v / 60)).padStart(2, '0') + ':' + String(v % 60).padStart(2, '0'); };
  const no = el.firstChild; if (!no || no.nodeType !== 3) return;
  const passo = (t) => { const k = Math.min(1, Math.max(0, (t - t0) / 600)); no.nodeValue = k < 1 ? f(a + (b - a) * (1 - (1 - k) ** 3)) : fim; el._anF = k < 1 ? requestAnimationFrame(passo) : 0; };
  no.nodeValue = f(a); el._anF = requestAnimationFrame(passo);
}
function anGraficos(raiz, antes, novaTela) {
  let n = 0;
  [[AN_VERT, 'scaleY', '50% 100%', 'height'], [AN_HORIZ, 'scaleX', '0 50%', 'width']].forEach(([sel, eixo, origem, lado]) => {
    const colunas = new Map();
    raiz.querySelectorAll(sel).forEach(b => {
      if (n > 160) return; const r = b.getBoundingClientRect(); if (!anNaTela(r)) return;
      /* pedaços empilhados crescem juntos a partir do pé da coluna, sem abrir vão entre eles */
      const pilha = b.nodeName === 'U' && eixo === 'scaleY', pe = pilha ? b.parentNode.getBoundingClientRect().bottom : 0;
      const era = antes.tam.get(b), base = { transformOrigin: pilha ? `50% ${pe - r.top}px` : origem };
      if (era) {
        const sobe = pilha ? (pe - r.bottom) - era[1] : 0; if (Math.abs(era[0] - r[lado]) < 1.5 && Math.abs(sobe) < 1.5) return; n++;
        return void anima(b, [{ transformOrigin: origem, transform: `translateY(${sobe}px) ${eixo}(${era[0] / r[lado]})` }, { transformOrigin: origem, transform: `translateY(0px) ${eixo}(1)` }], 460);
      }
      n++; const caixa = b.closest('.gt-plot, .gt-cols, .bars, .panel, .card') || raiz, dono = b.parentNode, fila = colunas.get(caixa) || new Map(); colunas.set(caixa, fila);
      if (!fila.has(dono)) fila.set(dono, fila.size);
      anima(b, [{ ...base, transform: `${eixo}(0)` }, { ...base, transform: 'none' }], 520, { delay: Math.min(420, fila.get(dono) * 45), easing: AN_SOBE });
    });
  });
  raiz.querySelectorAll('.rep-ring circle[data-ri]').forEach((c, i) => {
    const agora = c.getAttribute('stroke-dasharray'), des = c.getAttribute('stroke-dashoffset'), era = antes.arcos.get(c); if (era && era[0] === agora && era[1] === des) return;
    if (!anNaTela(c.ownerSVGElement.getBoundingClientRect())) return;
    const C = agora.split(/[ ,]+/).reduce((s, x) => s + +x, 0);
    const px = (d) => d.split(/[ ,]+/).map(x => x + 'px').join(' ');
    anima(c, [{ strokeDasharray: era ? px(era[0]) : `0px ${C}px`, strokeDashoffset: (era ? era[1] : 0) + 'px' }, { strokeDasharray: px(agora), strokeDashoffset: des + 'px' }], era ? 460 : 640, { easing: AN_SUAVE });
  });
  if (novaTela) raiz.querySelectorAll('.day-strip').forEach(f => anNaTela(f.getBoundingClientRect()) && f.querySelectorAll('.seg-b').forEach((b, i) => i < 80 && anima(b, [{ transformOrigin: '0 50%', transform: 'scaleX(0)' }, { transformOrigin: '0 50%', transform: 'none' }], 420, { delay: Math.min(360, i * 18) })));
  raiz.querySelectorAll('.rep-big').forEach((el, i) => {
    const b = anMin(el.textContent), a = novaTela ? 0 : anMin(antes.totais[i]);
    if (a != null && b != null && a !== b && anNaTela(el.getBoundingClientRect())) anConta(el, a, b, el.textContent);
  });
}

/* Chamado pelo render() em volta da troca do conteúdo: anota como estava e devolve quem anima depois. */
function anAntes(raiz, novaTela) {
  raiz.querySelectorAll('.rep-big').forEach(el => { if (el._anF) { cancelAnimationFrame(el._anF); el._anF = 0; } });
  if (!anPode()) return null;
  const card = raiz.querySelector('.timer-card'), ini = card && card.querySelector('.linha1 [data-act="ts-start"]');
  let de = null; if (ini && !novaTela) { const r = ini.getBoundingClientRect(), t = card.getBoundingClientRect().top, d = card.querySelector('.timer-digits'); de = { y: r.top, w: r.width, h: r.height, cy: t, dig: d ? d.getBoundingClientRect().top - t : 0 }; }
  const graf = novaTela || (typeof RENDER_USER !== 'undefined' && RENDER_USER);
  const antes = { tam: new Map(), arcos: new Map(), totais: [] };
  if (graf && !novaTela) {
    raiz.querySelectorAll(AN_VERT).forEach(b => { const x = b.getBoundingClientRect(); antes.tam.set(b, [x.height, b.parentNode.getBoundingClientRect().bottom - x.bottom]); });
    raiz.querySelectorAll(AN_HORIZ).forEach(b => antes.tam.set(b, [b.getBoundingClientRect().width, 0]));
    raiz.querySelectorAll('.rep-ring circle[data-ri]').forEach(c => antes.arcos.set(c, [c.getAttribute('stroke-dasharray'), c.getAttribute('stroke-dashoffset')]));
    antes.totais = [...raiz.querySelectorAll('.rep-big')].map(x => x.textContent);
  }
  return () => {
    const agora = raiz.querySelector('.timer-card');
    if (de && agora && agora.classList.contains('running')) anIniciar(agora, de);
    if (graf) anGraficos(raiz, antes, novaTela);
  };
}
