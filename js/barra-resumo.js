/* =====================================================================
   BARRA DO RESUMO em quatro desenhos (V3.05.113, Tulio 30/12): Atual, Trilhas, Luz e Colunas.
   - O seletor fica acima da barra e a escolha vale para todos os Resumos (setting resBarra).
   - Nos três novos, Programas | Arquivos troca o recheio da mesma barra (setting resBarraDe).
   - Todos usam a MESMA régua horizontal da barra de sempre (data-slices): arrastar para marcar um trecho,
     clicar no programa e "Selecionar trechos" continuam em range.js e activity.js, sem código próprio aqui.
   - Só junta trechos seguidos do mesmo programa, colados (até RB_JUNTA) e da mesma sessão.
   - Animação: a barra se desenha quando entra na tela; ao trocar, cada pedaço viaja do lugar antigo para o novo.
   ===================================================================== */
const RB_TIPOS = [['atual', 'Atual', 'rb-atual'], ['trilhas', 'Trilhas', 'g-linhas'], ['preta', 'Luz', 'rb-luz'], ['colunas', 'Colunas', 'g-colunas']];
const RB_JUNTA = 60e3, RB_LINHA = 28, RB_TETO = 240;
const rbTipo = () => { const t = db.setting('resBarra', 'atual'); return RB_TIPOS.some(x => x[0] === t) ? t : 'atual'; };
const rbDe = () => (db.setting('resBarraDe', 'prog') === 'arq' ? 'arq' : 'prog');

function rbSeletorHTML() {
  const tipo = rbTipo(), de = rbDe();
  const a = perSeg(RB_TIPOS.map(([v, nome, k]) => ({ k, nome, on: v === tipo, attrs: `data-rbarra="${v}"` })), 'Desenho da barra', 'per-ts');
  const b = tipo === 'atual' ? '' : perSeg([['prog', 'Programas', 'programas'], ['arq', 'Arquivos', 'arquivos']].map(([v, nome, k]) => ({ k, nome, on: v === de, attrs: `data-rbde="${v}"` })), 'O que a barra mostra', 'per-ts');
  return `<div class="rb-topo">${a}${b}</div>`;
}

/* Pedaços da barra, em % da régua: [{ k, l, w, cor, tip, a, b, pausa, mv }] */
function rbJunta(ps) {
  const out = [];
  ps.sort((x, y) => x.i - y.i || x.a - y.a).forEach(p => {
    const u = out[out.length - 1];
    if (u && !p.mv && u.k === p.k && u.i === p.i && p.a - u.b <= RB_JUNTA) { u.w = Math.max(u.w, p.l + p.w - u.l); u.b = Math.max(u.b, p.b); u.n++; }
    else out.push({ ...p, n: 1 });
  });
  return out;
}
const rbPausa = (why) => { const k = pauseKind(why || 'manual'); return k === 'whatsapp' || k === 'instagram' ? k : 'other'; };

/* c = { es, sess, totalSpan, an, agl, tot, pausas: baldes, unMs } ; devolve { linhas, ps, slices } */
function rbDados(c) {
  const esconde = actHidePausas(), A = c.an, vis = A.groups.filter(g => !g.hidden), pai = {}; A.groups.forEach(g => { pai[g.id] = g.parent || g.id; });
  const cor = Object.fromEntries(vis.map(g => [g.id, g.color])), nome = Object.fromEntries(vis.map(g => [g.id, g.label]));
  const linhas = vis.map(g => ({ k: g.id, nome: g.label, ms: g.ms, cor: g.color, g }));
  if (!esconde) c.pausas.forEach(b => linhas.push({ k: 'pk:' + b.kind, nome: b.label, ms: b.ms, cor: b.color, pausa: true, balde: b }));
  const slices = []; let ps = [], off = 0, mvMs = 0;
  if (c.agl) {   // tudo somado: um pedaço por linha
    linhas.concat(c.unMs > 0 && !esconde ? [{ k: 'unspec', nome: 'Não especificado', ms: c.unMs, cor: 'var(--fx-unspec-a, #CBD5E1)', pausa: true }] : [])
      .forEach(x => { const w = Math.min(100 - off, x.ms / c.tot * 100); if (w > 0) ps.push({ i: 0, k: x.k, l: off, w, a: 0, b: x.ms, cor: x.cor, pausa: x.pausa, tip: `${x.nome} · ${fmtDur(x.ms)}` }); off += Math.max(0, w); });
  } else {
    c.sess.forEach((x, i) => {
      const wS = x.span / c.totalSpan * 100; slices.push({ e: x.e.id, l: off, w: wS, st: x.st, span: x.span });
      const base = off, T = (v) => new Date(v).getTime();
      const poe = (k, a, b, o) => { a = Math.max(a, x.st); b = Math.min(b, x.st + x.span); if (b > a) ps.push({ i, k, a, b, l: base + (a - x.st) / x.span * wS, w: (b - a) / x.span * wS, ...o }); };
      A.records.forEach(r => { if (r._i !== i) return; const k = pai[r.gid] || r.gid; poe(k, T(r.from), T(r.to), { cor: cor[k] || '#94A3B8', nome: nome[k] || r.app, doc: actItemName(r) }); });
      (x.e.segments || []).forEach((sg, j, arr) => {
        if (sg.why !== 'moved' || j >= arr.length - 1 || !sg.e || !arr[j + 1].s) return;
        const a = T(sg.e), b = T(arr[j + 1].s); if (b > a) { mvMs += b - a; poe('moved', a, b, { cor: '#CBD5E1', pausa: true, mv: actMovedSpanHTML(sg, 0, 0, arr[j + 1].s) }); }
      });
      if (!esconde) {
        actUnspecOf(x.e).forEach(([a, b]) => poe('unspec', a, b, { cor: 'var(--fx-unspec-a, #CBD5E1)', pausa: true, nome: 'Não especificado' }));
        pauseGapsOf([x.e]).forEach(g => poe('pk:' + rbPausa(g.why), T(g.s), T(g.e), { cor: PAUSE_HATCH[rbPausa(g.why)] || '#A1A1AA', pausa: true, nome: 'Pausa · ' + pauseLabel(g.why || 'manual') }));
      }
      off += wS;
    });
    ps = rbJunta(ps);
    ps.forEach(p => { if (!p.mv) p.tip = `${p.nome} · ${bdHora(p.a)}–${bdHora(p.b)} · ${fmtDur(p.b - p.a)}${p.n === 1 && p.doc && p.doc !== p.nome ? '\n' + p.doc : ''}`; });
  }
  const unMs = c.agl ? c.unMs : ps.filter(p => p.k === 'unspec').reduce((t, p) => t + p.b - p.a, 0);
  if (!esconde && unMs > 0 && ps.some(p => p.k === 'unspec')) linhas.push({ k: 'unspec', nome: 'Não especificado', ms: c.unMs || unMs, cor: 'var(--fx-unspec-a, #CBD5E1)', pausa: true });
  if (mvMs > 0) linhas.push({ k: 'moved', nome: 'Em outra tarefa', ms: mvMs, cor: '#CBD5E1', pausa: true });
  return { linhas, ps, slices };
}

const rbPeca = (p, css, cls = '') => p.mv
  ? p.mv.replace('class="act-moved"', `class="act-moved rb-p ${cls}" data-k="moved"`).replace(/style="[^"]*?(--mv:[^;"]*)"/, `style="$1;${css}"`)
  : `<span class="seg-b rb-p ${p.pausa ? 'rb-z' : 'act-b'}${cls ? ' ' + cls : ''}" data-k="${esc(p.k)}" ${p.pausa ? (p.k.startsWith('pk:') ? `data-pk="${esc(p.k.slice(3))}"` : '') : `data-g="${esc(p.k)}"${p.k === 'outros' ? ' data-par="outros"' : ''}${p.a && p.b ? ` data-a="${p.a}" data-b="${p.b}"` : ''}`} data-tip="${esc(p.tip || p.nome || '')}" style="--tb:${esc(p.cor)};${css}"></span>`;

/* Régua: horas somadas das sessões, não a hora do relógio */
function rbEixo(totalSpan) {
  const h = totalSpan / 36e5, passo = [1 / 12, .25, .5, 1, 2, 3, 5, 10, 20, 50, 100, 200, 500].find(s => h / s <= 6) || 1000; let o = '';
  for (let i = 0; i * passo <= h + 1e-6; i++) { const v = i * passo, p = v / h * 100; if (p > 97 && p < 100) continue; o += `<span style="left:${p}%"${p > 97 ? ' class="fim"' : ''}>${passo < 1 ? fmtDur(v * 36e5) : v + 'h'}</span>`; }
  return `<div class="rb-eixo" aria-hidden="true">${o}</div>`;
}

/* c também traz: tipo, de, key, chips (HTML dos chips do recheio), chipsPausa, nSess */
function rbBarraHTML(c) {
  const { linhas, ps, slices } = rbDados(c), L = (v) => `${+v.toFixed(3)}%`, U = (n) => `calc(${n}px * var(--u, 1))`;   // --u: a gaveta do projeto é desenhada maior e encolhida com zoom
  if (!ps.length) return '<div class="muted small">Sem registros para desenhar.</div>';
  let html = '', alt = 28;
  const ordem = Object.fromEntries(linhas.map((x, i) => [x.k, i])), maior = Math.max(1, ...linhas.map(x => x.ms));
  if (c.tipo === 'trilhas') {
    alt = linhas.length * RB_LINHA;
    linhas.forEach((x, i) => { html += `<span class="rb-pista" style="top:${U(i * RB_LINHA + 5)}"></span>`; });
    ps.forEach(p => { if (ordem[p.k] == null) return; const l = c.agl ? 0 : p.l, w = c.agl ? (p.b - p.a) / maior * 100 : p.w; html += rbPeca(p, `left:${L(l)};width:${L(Math.max(.15, w))};top:${U(ordem[p.k] * RB_LINHA + 5)};height:${U(18)}`, w < 1.2 ? 'fino' : ''); });
  } else if (c.tipo === 'preta') {
    ps.forEach(p => { const w = Math.max(.12, p.w); html += rbPeca({ ...p, cor: bdCor(p.cor) }, `left:${L(p.l)};width:${w > 1 ? `calc(${L(w)} - 1px)` : L(w)};${p.pausa ? `top:${U(11)};height:${U(6)}` : `top:0;height:${U(28)}`}`, p.pausa ? '' : w < 1.2 ? 'fino' : w < 4 ? 'medio' : ''); });
  } else {
    alt = 100;
    if (c.agl) { const n = ps.length; ps.forEach((p, i) => { html += rbPeca(p, `left:${L(i / n * 100)};width:calc(${L(100 / n)} - 6px);bottom:0;height:${L(Math.max(1.5, (p.b - p.a) / maior * 100))}`, 'col'); }); }
    else {
      const n = typeof innerWidth === 'number' && innerWidth <= 560 ? 26 : 48, larg = 100 / n, cols = Array.from({ length: n }, () => new Map());
      ps.forEach(p => { for (let i = Math.max(0, Math.floor(p.l / larg)); i < n && i * larg < p.l + p.w; i++) { const v = Math.min(p.l + p.w, (i + 1) * larg) - Math.max(p.l, i * larg); if (v > 0) { const m = cols[i], o = m.get(p.k) || { p, v: 0 }; o.v += v; m.set(p.k, o); } } });
      cols.forEach((m, i) => { let y = 0; [...m].sort((x, z) => ordem[x[0]] - ordem[z[0]]).forEach(([k, o]) => {
        const h = Math.min(100 - y, o.v / larg * 100); if (h < .8) return; const x = linhas[ordem[k]]; if (!x) return;
        html += rbPeca({ k, cor: x.cor, pausa: x.pausa, tip: `${x.nome} · ${fmtDur(o.v / 100 * c.totalSpan)} nesta coluna` }, `left:${L(i * larg)};width:calc(${L(larg)} - 3px);bottom:${L(y)};height:calc(${L(h)} - 1px)`, 'col'); y += h; }); });
    }
  }
  if (!c.agl && c.tipo !== 'colunas' && slices.length > 1 && slices.length <= 40) slices.slice(1).forEach(s => { html += `<span class="rb-sep" style="left:${L(s.l)}"></span>`; });
  const prog = c.de === 'prog';
  const faixa = `<div class="act-strip rb ${c.agl ? 'res-strip res-strip-agl' : prog ? 'res-strip' : 'res-fstrip'}" ${c.agl ? '' : `data-slices="${esc(JSON.stringify(slices))}"`} ${prog ? `data-mode="program" data-ent="${esc(c.key)}"` : ''} style="--alt:${U(alt)}">${html}${prog && !c.agl ? actSelOverlays(c.key, slices) : ''}</div>`;
  const eixo = c.agl ? '' : rbEixo(c.totalSpan);
  if (c.tipo === 'trilhas') {
    const nm = (x) => x.g
      ? `<button type="button" class="act-chip rb-nm" data-x="${prog ? 'res-prog' : 'res-file'}" data-g="${esc(x.k)}" data-ms="${x.ms}" data-label="${esc(x.nome)}"${x.k === 'outros' ? ' data-hl="outros"' + actOthMembersAttr(c.an) : ` data-tip="${esc(actTip(x.g) + '\nClique para mover, agrupar ou mudar a cor')}"`} style="--tb:${esc(x.cor)}"><i></i><span>${esc(x.nome)}</span></button>`
      : `<span class="act-chip rb-nm"${x.balde ? ` data-hl="${esc(x.k)}" data-tip="${esc((x.balde.detail || []).join('\n') || x.nome)}"` : ''} style="--tb:${esc(x.cor)}"><i></i><span>${esc(x.nome)}</span></span>`;
    return `<div class="rb-tr"><div>${linhas.map(nm).join('')}</div><div>${faixa}${eixo}</div><div>${linhas.map(x => `<div class="rb-tot mono">${fmtDur(x.ms)}</div>`).join('')}</div></div>`;
  }
  const chips = `<div class="act-chips">${c.chips}</div>${c.chipsPausa ? `<div class="act-chips">${c.chipsPausa}</div>` : ''}`;
  if (c.tipo === 'preta') return `<div class="rb-noite"><div class="rb-lin"><b>${prog ? 'Programas' : 'Arquivos e sites'}</b><span>${c.agl ? 'Tudo somado' : `${c.nSess} ${c.nSess === 1 ? 'sessão' : 'sessões'}`}</span></div>${faixa}${eixo}${chips}</div>`;
  return faixa + eixo + chips;
}

/* ---------- animação ---------- */
const rbK = (el) => el.dataset.k || (el.classList.contains('act-moved') ? 'moved' : el.classList.contains('unspec') ? 'unspec' : el.dataset.pk ? 'pk:' + (/^(whatsapp|instagram)$/.test(el.dataset.pk) ? el.dataset.pk : 'other') : el.dataset.par || el.dataset.g || '');
const rbCena = (box) => box.querySelector('.rb-cena');
const rbFaixas = (cena) => [...cena.querySelectorAll('.act-strip')];
const rbPecas = (f) => [...f.querySelectorAll('.seg-b, .act-moved')];
/* os rótulos, chips e réguas que surgem depois da barra */
const rbExtras = (cena) => [...cena.querySelectorAll('.rb-nm, .rb-tot, .act-chips > *, .rb-eixo, .rb-lin, .rb-pista, .rb-sep')].filter(x => anNaTela(x.getBoundingClientRect())).slice(0, 40);
function rbSurgem(cena, at) { rbExtras(cena).forEach((x, i) => anima(x, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], 320, { delay: at + Math.min(i, 14) * 28, easing: AN_ENTRA })); }

/* entrar na tela: a barra se desenha da esquerda para a direita; nas colunas, cada cor cai no lugar */
function rbEntra(cena, at = 0) {
  if (!cena || !anPode()) return;
  const tipo = cena.dataset.tipo;
  rbFaixas(cena).forEach(f => {
    const F = f.getBoundingClientRect(); if (!anNaTela(F)) return;
    const l = rbPecas(f).map(b => [b, b.getBoundingClientRect()]); if (l.length > RB_TETO) l.sort((x, y) => y[1].width - x[1].width);
    l.forEach(([b, r], i) => {
      const d = at + (r.left - F.left) / (F.width || 1) * 420;
      if (i >= RB_TETO) return void anima(b, [{ opacity: 0 }, { opacity: 1 }], 260, { delay: d });
      if (tipo === 'colunas') return void anima(b, [{ transform: 'translateY(-24px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 380, { delay: d + (F.bottom - r.bottom) * 1.2, easing: AN_ENTRA });
      anima(b, [{ transformOrigin: '0 50%', transform: 'scaleX(0)' }, { transformOrigin: '0 50%', transform: 'none' }], 420, { delay: d, easing: AN_ENTRA });
    });
  });
  rbSurgem(cena, at + 120);
}

/* trocar: antes do redesenho anota onde estava cada pedaço; depois, cada um viaja até o lugar novo */
function rbFoto(box) {
  const cena = rbCena(box); if (!cena || !anPode() || !anNaTela(cena.getBoundingClientRect())) return null;
  const fs = rbFaixas(cena), f = fs[cena.dataset.tipo === 'atual' && rbDe() === 'arq' && fs[1] ? 1 : 0]; if (!f) return null;
  const F = f.getBoundingClientRect(), C = cena.getBoundingClientRect(), nt = cena.querySelector('.rb-noite');
  return { x: C.left, y: C.top, de: cena.dataset.de, tipo: cena.dataset.tipo, h: cena.offsetHeight, nt: nt && nt.offsetHeight, ps: rbPecas(f).map(b => { const r = b.getBoundingClientRect(); return { k: rbK(b), r, m: (r.left + r.width / 2 - F.left) / (F.width || 1) }; }) };
}
function rbVoa(box, foto) {
  const cena = rbCena(box); if (!cena || !foto || !anPode()) return;
  const h1 = cena.offsetHeight, fs = rbFaixas(cena), qual = cena.dataset.tipo === 'atual' && rbDe() === 'arq' && fs[1] ? 1 : 0, f = fs[qual]; if (!f) return;
  /* medir tudo antes de animar */
  const C = cena.getBoundingClientRect(), dx = C.left - foto.x, dy = C.top - foto.y, z = C.width / (cena.offsetWidth || 1) || 1;   // a janela centralizada sobe ou desce quando a caixa muda de altura: conta a partir da caixa
  const F = f.getBoundingClientRect(), porK = new Map(); foto.ps.forEach(p => { if (!porK.has(p.k)) porK.set(p.k, []); porK.get(p.k).push(p); });
  let l = rbPecas(f).map(b => [b, b.getBoundingClientRect()]).filter(([, r]) => r.width > 0 && r.height > 0); if (l.length > RB_TETO) l.sort((x, y) => y[1].width - x[1].width);
  const mesmo = foto.de === cena.dataset.de || cena.dataset.tipo === 'atual' || foto.tipo === 'atual';
  if (Math.abs(h1 - foto.h) > 1) {
    cena.style.height = h1 + 'px'; const a = anima(cena, [{ height: foto.h + 'px' }, { height: h1 + 'px' }], 460, { easing: AN_DOIS }), solta = () => { cena.style.height = ''; };
    a.onfinish = a.oncancel = solta; setTimeout(solta, 900);
  }
  const nt = cena.querySelector('.rb-noite');
  if (nt && !foto.nt) anima(nt, [{ backgroundColor: 'rgba(15, 15, 16, 0)' }, { backgroundColor: '#0F0F10' }], 260);
  if (!nt && foto.nt) {   // o fundo preto da Luz apaga por baixo dos pedaços
    const g = document.createElement('div'); g.className = 'rb-fant'; g.setAttribute('aria-hidden', 'true'); g.style.height = foto.nt + 'px'; cena.prepend(g);
    const a = anima(g, [{ opacity: 1 }, { opacity: 0 }], 260, { fill: 'both' }); a.onfinish = a.oncancel = () => g.remove(); setTimeout(() => g.remove(), 700);
  }
  f.classList.add('rb-voa'); setTimeout(() => f.classList.remove('rb-voa'), 720);
  l.forEach(([b, r], i) => {
    const d = (r.left - F.left) / (F.width || 1) * 160;
    let q = null, n = Infinity; const m = (r.left + r.width / 2 - F.left) / (F.width || 1);
    if (mesmo && i < RB_TETO) (porK.get(rbK(b)) || []).forEach(p => { const x = Math.abs(p.m - m); if (x < n) { n = x; q = p; } });
    if (!q) return void anima(b, [{ opacity: 0, transform: 'translateY(-14px)' }, { opacity: 1, transform: 'none' }], 380, { delay: 120 + d, easing: AN_ENTRA });
    anima(b, [{ transformOrigin: '0 0', transform: `translate(${(q.r.left - r.left + dx) / z}px, ${(q.r.top - r.top + dy) / z}px) scale(${q.r.width / r.width}, ${q.r.height / r.height})` }, { transformOrigin: '0 0', transform: 'none' }], 520, { delay: d, easing: AN_DOIS });
  });
  fs.forEach((x, i) => { if (i !== qual) rbPecas(x).slice(0, RB_TETO).forEach(b => anima(b, [{ opacity: 0 }, { opacity: 1 }], 320, { delay: 260, easing: AN_ENTRA })); });
  rbSurgem(cena, 300);
}
function rbTroca(box, muda, refaz) {
  const foto = rbFoto(box); muda(); refaz();
  try { rbVoa(box, foto); } catch (err) { console.warn('[Tempo] animação', err); }
}
/* Primeira vez que a barra aparece na janela (abrir, mudar de aba ou rolar até ela). Redesenho da mesma barra não anima. */
function rbVigia(box) {
  if (box._rbVigia || typeof MutationObserver === 'undefined' || typeof IntersectionObserver === 'undefined') return; box._rbVigia = true;
  let visto = null, abrindo = true, olho = null;
  const olha = () => {
    const cena = rbCena(box), at = abrindo ? 320 : 60; if (!cena) { visto = null; return; }
    if (cena.dataset.ent === visto) { if (olho && olho._de !== cena) espera(cena); return; }
    visto = cena.dataset.ent;
    if (anNaTela(cena.getBoundingClientRect())) rbEntra(cena, at); else espera(cena);
  };
  const espera = (cena) => {
    if (olho) olho.disconnect();
    olho = new IntersectionObserver((v) => { if (!v.some(x => x.isIntersecting)) return; olho.disconnect(); olho = null; rbEntra(cena, 0); }); olho._de = cena; olho.observe(cena);
  };
  new MutationObserver(olha).observe(box, { childList: true, subtree: true });
  queueMicrotask(olha); setTimeout(() => { abrindo = false; }, 400);
}
