/* =====================================================================
   ANIMAÇÕES DE INTERAÇÃO (V3.05.97, escolhidas pelo Tulio em 29/12)
   1. Iniciar: o Encerrar brota do botão preto e se desprende; o resto monta no mesmo compasso. Encerrar faz o caminho de volta.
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

/* ---------- iniciar e encerrar ("Broto", escolhida em 29/12) ----------
   O Encerrar nasce da ponta do botão preto, cresce e se desprende; ao encerrar, o mesmo caminho volta e os dois viram um só.
   O bloco do projeto monta por partes e a caixa branca de baixo é uma só: muda de tamanho enquanto as linhas trocam. */
const anLp = (a, b, k) => a + (b - a) * k, anCl = (k) => Math.min(1, Math.max(0, k)), anIO = (k) => { k = anCl(k); return k < .5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2; }, anFreia = (k) => 1 - (1 - anCl(k)) ** 3;
const AN_ENTRA = 'cubic-bezier(.16, .9, .3, 1)', AN_ACELERA = 'cubic-bezier(.6, 0, .9, .35)', AN_DOIS = 'cubic-bezier(.65, 0, .35, 1)';
const anPil = (x, w, h, A) => { const e = Math.min(h / 2, w / 2), y = (A - h) / 2; return `M${x + e} ${y}L${x + w - e} ${y}A${e} ${h / 2} 0 0 1 ${x + w - e} ${y + h}L${x + e} ${y + h}A${e} ${h / 2} 0 0 1 ${x + e} ${y}Z`; };
/* k de 0 (um botão de largura W0) a 1 (dois botões iguais com vão g dentro de W) */
function anBroto(k, W, W0, A, g) {
  const m = W / 2, R = A / 2, h = anLp(12, A, anFreia((k - .04) / .6)), xe = anLp(W0, m - g / 2, anIO((k - .06) / .74)), solta = anCl((k - .4) / .24);
  const vao = anLp(-14, g, anIO((k - .02) / .6)) + (k > .64 ? 5 * Math.sin(anCl((k - .64) / .36) * Math.PI * 2.4) * (1 - anCl((k - .64) / .36)) : 0), xs = xe + vao, xr = anLp(W0, W, anIO((k - .02) / .62)), w = Math.max(h * .9, xr - xs);
  let br = '';
  if (solta < 1 && k > .03) { const rx = h / 2, c1 = xe - R, c2 = xs + Math.min(rx, w / 2), t = 1.05, x1 = c1 + R * Math.cos(t), y1 = R * Math.sin(t), x2 = c2 - rx * Math.cos(t), y2 = rx * Math.sin(t), mx = (xe + xs) / 2, n = Math.min(y1, y2) * (1 - solta) * .92;
    br = `M${x1} ${R - y1}Q${mx} ${R - n} ${x2} ${R - y2}L${x2} ${R + y2}Q${mx} ${R + n} ${x1} ${R + y1}Z`; }
  return { e: anPil(0, xe, A, A) + br, d: k > .03 ? anPil(xs, w, h, A) : '', cor: anCl((k - .6) / .24) };
}
/* um = botão único { x, y, w, h, html }; dois = [esquerda, direita] no mesmo formato; tudo medido dentro do cartão */
function anDivide(card, vai, um, dois, esconde, vivos) {
  const [p, e] = dois, W = e.x + e.w - p.x, g = e.x - p.x - p.w, D = vai ? 1050 : 760, t0 = performance.now(), cx = document.createElement('div');
  const rgb = (e.cor.match(/\d+(\.\d+)?/g) || []).slice(0, 3).map(Number), alvo = /^rgb/.test(e.cor) && rgb.length === 3 ? rgb : [255, 255, 255];
  cx.className = 'an-broto'; cx.setAttribute('aria-hidden', 'true'); cx.style.cssText = `left:${p.x}px;width:${W}px;height:${p.h}px`;
  cx.innerHTML = `<svg width="${W}" height="${p.h}"><path/><path fill="#121212"/></svg><span>${um.html}</span><span>${p.html}</span><span style="color:${e.tinta}">${e.html}</span>`;
  const [pd, pe] = cx.firstChild.children, [r0, r1, r2] = [...cx.children].slice(1), some = esconde.map(b => b.animate([{ opacity: 0 }, { opacity: 0 }], { duration: D + 400 }));
  card.append(cx);
  const passo = (t) => {
    const u = anCl((t - t0) / D), k = vai ? u : 1 - u; if (u >= 1 || !card.isConnected) { cx.remove(); some.forEach(a => a.cancel()); return; }
    if (!cx.isConnected) card.append(cx);   // um redesenho no meio tira as camadas da animação: elas voltam no mesmo quadro
    vivos.forEach(x => { if (!x.isConnected && !x._fim) card.append(x); });
    const o = anBroto(k, W, um.w, p.h, g), f = anCl(1 - k / .22), dx = 16 * (1 - anIO((k - .25) / .5));
    cx.style.top = anLp(um.y + (um.h - p.h) / 2, p.y, anIO(k / .8)) + 'px';
    pe.setAttribute('d', o.e); pd.setAttribute('d', o.d); pd.setAttribute('fill', `rgb(${alvo.map(v => Math.round(anLp(18, v, o.cor))).join()})`);
    r0.style.cssText = `left:${um.w / 2}px;opacity:${f}`; r1.style.cssText = `left:${p.w / 2 + dx}px;opacity:${anCl((k - .24) / .25)}`; r2.style.left = p.w + g + e.w / 2 - dx + 'px'; r2.style.opacity = anCl((k - .62) / .22);
    requestAnimationFrame(passo);
  };
  passo(t0);
}
const anMede = (b, c) => { const r = b.getBoundingClientRect(), s = getComputedStyle(b); return { x: r.left - c.left, y: r.top - c.top, w: r.width, h: r.height, html: b.innerHTML, cor: s.backgroundColor, tinta: s.color }; };
/* anota o cartão antes de a tela mudar */
function anCartao(card) {
  const c = card.getBoundingClientRect(), q = (s) => card.querySelector(s), ini = q('.linha1 [data-act="ts-start"]'), p = q('.tc-g:is([data-act="ts-pause"], [data-act="ts-resume"])'), e = q('.tc-g[data-act="ts-stop"]'), dig = q('.timer-digits'), cx = q('.rec-cx, .sess-tp'), pt = q('.timer-path');
  if (!c.width || (!ini && !(p && e))) return null;
  return { roda: !ini, um: ini && anMede(ini, c), dois: p && e && [anMede(p, c), anMede(e, c)], dig: dig ? dig.getBoundingClientRect().top - c.top : 0, caixa: cx && { ...anMede(cx, c), no: cx.cloneNode(true) }, path: pt && { ...anMede(pt, c), no: pt.cloneNode(true) } };
}
/* o bloco do projeto: a caixa abre no X e depois no Y; as etiquetas e o nome entram na sua vez. Ao sair, a ordem é a inversa. */
function anMonta(pt, entra) {
  const pecas = [...pt.querySelectorAll('.tag'), ...[...pt.children].filter(x => !x.matches('.ctag, .tag') && !x.querySelector('.tag'))], h = pt.offsetHeight, alt = Math.min(40, h), r = getComputedStyle(pt).borderTopLeftRadius;
  const f = `inset(0px calc(100% - 46px) ${h - alt}px 0px round ${r})`, x = `inset(0px 0% ${h - alt}px 0px round ${r})`, c = `inset(0px 0% 0px 0px round ${r})`;
  if (entra) {
    anima(pt, [{ clipPath: f, opacity: 0, easing: AN_ENTRA }, { clipPath: f, opacity: 1, offset: .12, easing: AN_DOIS }, { clipPath: x, opacity: 1, offset: .58, easing: AN_DOIS }, { clipPath: c, opacity: 1 }], 640, { delay: 240, easing: 'linear' });
    pecas.forEach((e, i) => anima(e, [{ opacity: 0, transform: 'scale(.4)', transformOrigin: '0 50%' }, { opacity: 1, offset: .4 }, { opacity: 1, transform: 'none', transformOrigin: '0 50%' }], 420, { delay: 600 + i * 90, easing: 'cubic-bezier(.3, 1.6, .45, 1)' }));
  } else {
    pecas.reverse().forEach((e, i) => anima(e, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.5)', transformOrigin: '0 50%' }], 150, { delay: i * 45, easing: AN_ACELERA, fill: 'both' }));
    return anima(pt, [{ clipPath: c, easing: AN_DOIS }, { clipPath: x, offset: .5, easing: AN_DOIS }, { clipPath: f }], 360, { delay: 170, easing: 'linear', fill: 'both' });
  }
}
const anLinhasDe = (cx) => [...cx.firstElementChild.children].filter(x => x.nodeType === 1);
function anFantasma(card, m) {
  const g = m.no; g.querySelectorAll('[id]').forEach(x => x.removeAttribute('id')); g.removeAttribute('data-sess'); g.inert = true; g.setAttribute('aria-hidden', 'true'); g.classList.add('an-fantasma');
  g.style.cssText = `left:${m.x}px;top:${m.y}px;width:${m.w}px;height:${m.h}px`; card.append(g); return g;
}
function anSessao(card, de) {
  const agora = anCartao(card); if (!agora || agora.roda === de.roda) return;
  const c = card.getBoundingClientRect(), q = (s) => card.querySelector(s), dig = q('.timer-digits'), dd = dig ? de.dig - agora.dig : 0, entra = agora.roda, vivos = [], limpa = (a, x) => { vivos.push(x); if (a) a.onfinish = a.oncancel = () => { x._fim = true; x.remove(); }; };
  if (Math.abs(dd) > 1) anima(dig, [{ transform: `translateY(${dd}px)` }, { transform: 'none' }], entra ? 850 : 600, { easing: AN_SUAVE });
  const ini = q('.linha1 [data-act="ts-start"]'), bs = entra ? [...card.querySelectorAll('.tc-g')] : [ini];
  anDivide(card, entra, entra ? de.um : agora.um, entra ? agora.dois : de.dois, bs, vivos);
  /* a caixa branca: o fundo vai de um tamanho ao outro; as linhas velhas descem e as novas sobem, uma a uma */
  const cx = q('.rec-cx, .sess-tp'), feitos = new Set([dig, cx, q('.timer-path')]);
  if (cx && de.caixa && agora.caixa) {
    const A = de.caixa, Z = agora.caixa, fundo = document.createElement('i'), lado = (m) => ({ left: m.x + 'px', top: m.y + 'px', width: m.w + 'px', height: m.h + 'px' });
    fundo.className = 'an-fundo'; Object.assign(fundo.style, lado(Z)); card.append(fundo); vivos.push(fundo); const g = anFantasma(card, A); g.style.background = 'none';
    const mo = anima(fundo, [lado(A), lado(Z)], 520, { delay: 170, easing: AN_DOIS, fill: 'both' });
    const ve = anLinhasDe(g).slice(0, 8), nv = anLinhasDe(cx).slice(0, 8);
    ve.reverse().forEach((x, i) => anima(x, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(12px)' }], 190, { delay: i * 35, easing: AN_ACELERA, fill: 'both' }));
    nv.forEach((x, i) => anima(x, [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], 420, { delay: 430 + i * 60, easing: AN_ENTRA }));
    limpa(anima(g, [{ opacity: 1 }, { opacity: 1 }], 500), g); const acaba = () => { fundo._fim = g._fim = true; fundo.remove(); g.remove(); some.cancel(); }, some = anima(cx, [{ backgroundColor: 'transparent' }, { backgroundColor: 'transparent' }], 5000); mo.onfinish = acaba; setTimeout(acaba, 1100);
  } else if (cx) anima(cx, [{ opacity: 0, transform: 'translateY(28px)' }, { opacity: 1, transform: 'none' }], 560, { delay: 260, easing: AN_SOBE });
  const pt = q('.timer-path'); if (entra && pt) anMonta(pt, true);
  if (!entra && de.path) { const g = anFantasma(card, de.path); limpa(anMonta(g, false), g); setTimeout(() => { g._fim = true; g.remove(); }, 700); }
  /* o resto do cartão chega no mesmo compasso */
  const itens = [...card.children].filter(x => !feitos.has(x) && !x.matches('.an-broto, .an-fundo, .an-fantasma, .timer-actions')), acoes = q('.timer-actions'); let k = 0;
  itens.forEach((x, i) => { if (!i) return void anima(x, [{ opacity: .3 }, { opacity: 1 }], 300, { easing: 'ease' }); const cima = x.compareDocumentPosition(acoes) & 4; anima(x, [{ opacity: 0, transform: `translateY(${cima ? 10 : 24}px)` }, { opacity: 1, transform: 'none' }], 420, { delay: cima ? 860 : 320 + k++ * 60, easing: AN_SOBE }); });
  const soltos = entra ? [q('.tc-linha')] : [...acoes.children].filter(x => x !== ini);
  soltos.forEach((x, i) => x && anima(x, [{ opacity: 0, transform: entra ? 'translateY(20px)' : 'scale(.4)' }, { opacity: 1, transform: 'none' }], entra ? 560 : 360, { delay: entra ? 240 : 420 + i * 60, easing: AN_SOBE }));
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
      /* pedaços empilhados: quando mudam de tamanho, crescem juntos a partir do pé da coluna, sem abrir vão entre eles */
      const pilha = b.nodeName === 'U' && eixo === 'scaleY', pe = pilha ? b.parentNode.getBoundingClientRect().bottom : 0;
      const era = antes.tam.get(b), base = { transformOrigin: pilha ? `50% ${pe - r.top}px` : origem };
      if (era) {
        const sobe = pilha ? (pe - r.bottom) - era[1] : 0; if (Math.abs(era[0] - r[lado]) < 1.5 && Math.abs(sobe) < 1.5) return; n++;
        return void anima(b, [{ transformOrigin: origem, transform: `translateY(${sobe}px) ${eixo}(${era[0] / r[lado]})` }, { transformOrigin: origem, transform: `translateY(0px) ${eixo}(1)` }], 460);
      }
      n++; const caixa = b.closest('.gt-plot, .gt-cols, .bars, .panel, .card') || raiz, dono = b.parentNode, fila = colunas.get(caixa) || new Map(); colunas.set(caixa, fila);
      if (!fila.has(dono)) fila.set(dono, fila.size);
      const col = Math.min(420, fila.get(dono) * 45);
      /* V3.05.109: pedaço da pilha cai no lugar, de baixo para cima (Colunas B); coluna simples sobe, passa um pouco e assenta (Colunas A, Onda) */
      if (pilha) { const irm = [...dono.children].filter(x => x.nodeName === 'U'), k = irm.length - 1 - irm.indexOf(b); return void anima(b, [{ transform: 'translateY(-18px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 380, { delay: col + Math.max(0, k) * 70, easing: AN_SOBE }); }
      if (eixo === 'scaleY') return void anima(b, [{ ...base, transform: 'scaleY(0)' }, { ...base, transform: 'scaleY(1.07)', offset: .68 }, { ...base, transform: 'none' }], 620, { delay: col, easing: 'cubic-bezier(.3, .6, .3, 1)' });
      anima(b, [{ ...base, transform: `${eixo}(0)` }, { ...base, transform: 'none' }], 520, { delay: col, easing: AN_SOBE });
    });
  });
  raiz.querySelectorAll('.rep-ring circle[data-ri]').forEach((c, i) => {
    const agora = c.getAttribute('stroke-dasharray'), des = c.getAttribute('stroke-dashoffset'), era = antes.arcos.get(c); if (era && era[0] === agora && era[1] === des) return;
    if (!anNaTela(c.ownerSVGElement.getBoundingClientRect())) return;
    const C = agora.split(/[ ,]+/).reduce((s, x) => s + +x, 0);
    const px = (d) => d.split(/[ ,]+/).map(x => x + 'px').join(' ');
    /* V3.05.104 (C1): na primeira vez, as fatias se desenham uma depois da outra, no sentido do relógio */
    const irm = [...c.parentNode.querySelectorAll('circle[data-ri]')], n = irm.length || 1, passo = Math.min(260, 900 / n), k = Math.max(0, irm.indexOf(c));
    anima(c, [{ strokeDasharray: era ? px(era[0]) : `0px ${C}px`, strokeDashoffset: (era ? era[1] : des) + 'px' }, { strokeDasharray: px(agora), strokeDashoffset: des + 'px' }], era ? 460 : 520, { easing: era ? AN_SUAVE : AN_DOIS, delay: era ? 0 : k * passo });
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
  const card = raiz.querySelector('.timer-card'), de = card && !novaTela ? anCartao(card) : null;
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
    if (de && agora) anSessao(agora, de);
    if (graf) anGraficos(raiz, antes, novaTela);
    if (typeof anPousa === 'function') anPousa(raiz);
    if (novaTela && typeof anBlocos === 'function' && typeof RENDER_USER !== 'undefined' && RENDER_USER) anBlocos(raiz);
  };
}
