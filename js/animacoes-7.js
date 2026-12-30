/* V3.05.115 — Três animações escolhidas pelo Tulio em 30/12 (página "Mais 3 animações"):
   1. Voltar da pausa: a cor do cartão volta a partir do botão e a hora dá um pulinho; pausar é o caminho de volta.
   2. Buscar: as linhas que não servem recolhem e o trecho achado se acende (telas com busca; no seletor de projeto, só o trecho se acende).
   3. Fechar o dia: ao encerrar o último registro, os blocos da barra do dia se juntam, o total conta e tudo volta ao lugar. */

/* ---------- 1. pausar e voltar ---------- */
function a7Cartao(raiz) {
  const c = raiz.querySelector('.timer-card'); if (!c || !(c.classList.contains('pausada') || c.classList.contains('running'))) return null;
  return { c, pausada: c.classList.contains('pausada'), cor: getComputedStyle(c).backgroundColor };
}
function a7Pausa(raiz, de) {
  const card = raiz.querySelector('.timer-card'); if (!de || !card || card !== de.c) return;
  const pausada = card.classList.contains('pausada'); if (pausada === de.pausada || !(pausada || card.classList.contains('running'))) return;
  const r = card.getBoundingClientRect(); if (!anNaTela(r)) return;
  const b = card.querySelector('.tc-g:is([data-act="ts-pause"], [data-act="ts-resume"])'); if (!b) return;
  if (card._a7) card._a7();
  card.style.transition = 'none'; const agora = getComputedStyle(card).backgroundColor, lilas = pausada ? de.cor : agora, z = r.width / (card.offsetWidth || r.width) || 1, q = b.getBoundingClientRect();
  const x = (q.left + q.width / 2 - r.left) / z, y = (q.top + q.height / 2 - r.top) / z, W = r.width / z, H = r.height / z, R = Math.hypot(Math.max(x, W - x), Math.max(y, H - y)) + 8;
  const i = document.createElement('i'), D = pausada ? 420 : 640, nada = `circle(0px at ${x}px ${y}px)`, tudo = `circle(${R}px at ${x}px ${y}px)`; let vivo = true;
  i.className = 'an-acorda'; i.setAttribute('aria-hidden', 'true'); i.style.background = lilas; card.append(i);
  const fundo = pausada ? null : anima(card, [{ backgroundColor: de.cor }, { backgroundColor: de.cor }], D, { easing: 'linear' });
  const a = anima(i, pausada ? [{ clipPath: tudo }, { clipPath: nada }] : [{ clipPath: nada }, { clipPath: tudo }], D, { easing: AN_DOIS, fill: 'both' });
  const fim = () => { if (!vivo) return; vivo = false; card._a7 = null; if (fundo) fundo.cancel(); i.remove(); requestAnimationFrame(() => { if (!card._a7) card.style.transition = ''; }); };
  card._a7 = fim; a.onfinish = a.oncancel = fim; setTimeout(fim, D + 300);
  const segura = () => { if (!vivo) return; if (!i.isConnected && card.isConnected) card.append(i); requestAnimationFrame(segura); }; segura();   // um redesenho no meio tira a camada: ela volta no mesmo quadro
  const ic = b.querySelector('svg'); if (ic) anima(ic, [{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1.15)', opacity: 1, offset: .7 }, { transform: 'none', opacity: 1 }], 300, { easing: 'ease-out' });
  if (!pausada) card.querySelectorAll('.timer-digits .dg').forEach((d, k) => k < 10 && anima(d, [{ transform: 'none' }, { transform: 'translateY(-.16em)' }, { transform: 'translateY(.03em)' }, { transform: 'none' }], 460, { delay: 200 + k * 38, easing: 'ease-in-out' }));
}

/* ---------- 2. buscar ---------- */
const a7Liso = (s) => [...String(s || '')].map(c => (c.normalize('NFD')[0] || c).toLowerCase()[0] || c).join('');
const A7_FORA = 'input, textarea, select, script, style, svg, [contenteditable="true"], .an-ac, .filters, .seg, .btn, thead, .panel-h, .small.muted, .st-pil';
/* acende o trecho dentro dos textos; ultima = busca anterior (o realce cresce dela até a nova) */
function a7Acende(lugares, busca, ultima) {
  const q = a7Liso(busca.trim()); if (q.length < 2) return; let n = 0; const novos = [];
  for (const l of lugares) {
    if (n > 80) break; const w = document.createTreeWalker(l, NodeFilter.SHOW_TEXT), nos = []; while (w.nextNode()) nos.push(w.currentNode);
    for (const t of nos) {
      const k = [...t.nodeValue].length === t.nodeValue.length ? a7Liso(t.nodeValue).indexOf(q) : -1; if (k < 0 || !t.parentElement || t.parentElement.closest(A7_FORA)) continue;
      const m = t.splitText(k); m.splitText(q.length); const a = document.createElement('mark'), i = document.createElement('i'); a.className = 'an-ac'; m.replaceWith(a); a.append(i, m); novos.push(i); if (++n > 80) break;
    }
  }
  if (ultima === q || !anPode()) return; const de = ultima && q.startsWith(ultima) ? ultima.length / q.length : 0;
  novos.filter(i => anNaTela(i.getBoundingClientRect())).slice(0, 24).forEach((i, k) => anima(i, [{ transform: `scaleX(${de})` }, { transform: 'none' }], 260, { delay: de ? 0 : 60 + k * 25, easing: de ? AN_DOIS : AN_ENTRA }));
}
const a7Campo = (raiz) => raiz.querySelector('.filters input.search, .filters input[type="search"]');
let a7Ultima = { id: '', q: '' };
/* as linhas que vão sair: cópia solta por cima, que recolhe enquanto as outras sobem (js/animacoes-4.js) */
function a7Antes(raiz) {
  const c = a7Campo(raiz); if (!c || document.activeElement !== c) return null;
  const l = [...raiz.querySelectorAll('tr[data-rid]')]; if (!l.length || l.length > 300) return null;
  return l.filter(t => anNaTela(t.getBoundingClientRect())).slice(0, 24).map(t => ({ t, id: t.dataset.rid, r: t.getBoundingClientRect(), pai: t.closest('table') }));
}
function a7Recolhe(raiz, fotos) {
  if (!fotos) return; const ficou = new Set([...raiz.querySelectorAll('tr[data-rid]')].map(t => t.dataset.rid)); let n = 0;
  for (const f of fotos) {
    if (ficou.has(f.id) || f.t.isConnected || n >= 12 || !f.pai) continue; n++;
    const cx = document.createElement('div'), tb = f.pai.cloneNode(false); tb.removeAttribute('id'); f.t.querySelectorAll('[id]').forEach(x => x.removeAttribute('id'));
    const cg = f.pai.querySelector(':scope > colgroup'); if (cg) tb.append(cg.cloneNode(true)); const corpo = document.createElement('tbody'); corpo.append(f.t); tb.append(corpo);
    [...f.t.children].forEach((c, k) => { c.style.width = f.w[k] + 'px'; }); tb.style.cssText = `width:${f.r.width}px;margin:0;table-layout:fixed`;
    const rola = f.pai.parentElement ? f.pai.parentElement.getBoundingClientRect() : f.r, e = Math.max(0, rola.left - f.r.left), d = Math.max(0, f.r.right - rola.right);
    cx.className = 'an-some7'; cx.setAttribute('aria-hidden', 'true'); cx.inert = true; cx.style.cssText = `left:${f.r.left}px;top:${f.r.top}px;width:${f.r.width}px;height:${f.r.height}px`; cx.append(tb); document.body.append(cx);
    const a = anima(cx, [{ clipPath: `inset(0px ${d}px 0px ${e}px)`, opacity: 1 }, { clipPath: `inset(0px ${d}px 100% ${e}px)`, opacity: 0 }], 220, { easing: AN_DOIS, fill: 'both' }), fim = () => cx.remove(); a.onfinish = a.oncancel = fim; setTimeout(fim, 500);
  }
}
function a7Busca(raiz) {
  const c = a7Campo(raiz), q = c ? c.value : ''; if (!c || !q.trim()) { a7Ultima = { id: '', q: '' }; return; }
  if (raiz.querySelector('mark:not(.an-ac)')) return;   // a tela já tem o realce dela
  const id = c.id || S.route, linhas = [...raiz.querySelectorAll('tbody tr, .tk, .card, .kb-card')].filter(x => !x.closest('.filters')).slice(0, 200);
  const l = linhas.filter(x => !linhas.some(y => y !== x && y.contains(x))); a7Acende(l, q, a7Ultima.id === id ? a7Ultima.q : ''); a7Ultima = { id, q: a7Liso(q.trim()) };
}
if (typeof anAntes === 'function') {
  const antes = anAntes;
  anAntes = function (raiz, novaTela) {
    const g = antes(raiz, novaTela); if (!raiz || !raiz.querySelector) return g;
    let card = null, fotos = null;
    try { if (anPode() && !novaTela && typeof RENDER_USER !== 'undefined' && RENDER_USER) { card = a7Cartao(raiz); fotos = a7Antes(raiz); if (fotos) fotos.forEach(f => { f.w = [...f.t.children].map(c => c.getBoundingClientRect().width); }); } } catch (e) { /* sem foto */ }
    return () => { if (g) g(); try { a7Pausa(raiz, card); a7Recolhe(raiz, fotos); a7Busca(raiz); } catch (e) { console.warn('[Tempo] animação', e); } };
  };
}
/* o seletor de projeto e tarefa (Iniciar, Editar registro): acende o trecho nos resultados da busca */
if (typeof pickerHTML === 'function') {
  const monta = pickerHTML; let ult = '';
  pickerHTML = function (sel, q, ...r) {
    const h = monta(sel, q, ...r), lq = a7Liso(String(q || '').trim()), de = ult; ult = lq;
    if (lq.length > 1 && typeof document !== 'undefined' && document.querySelectorAll) queueMicrotask(() => { const p = [...document.querySelectorAll('[data-picker]')].pop(); if (p) a7Acende([...p.querySelectorAll('.panel .popt')], String(q || ''), de); });
    return h;
  };
}

/* ---------- 3. fechar o dia ---------- */
const A7_TARDE = 17;   // antes disso só conta como fim do dia quando a meta já foi batida
function a7FechaDia() {
  const hoje = ymd(new Date()), cx = document.querySelector('.content .bd-noite'), fx = cx && cx.querySelector('.day-strip.bd[data-t0]'); if (!fx || !anPode() || layers.length || openEntries().length) return false;
  if (ymd(new Date(+fx.dataset.t0)) !== hoje) return false;
  let foi = ''; try { foi = localStorage.getItem('fechouDia') || ''; } catch (e) { /* sem guarda */ } if (foi === hoje) return false;
  const es = entriesOn(parseYmd(hoje)), ms = es.reduce((s, e) => s + entryMs(e), 0); if (ms < 6e4 || (new Date().getHours() < A7_TARDE && ms < (Number(db.setting('metaDia', 6)) || 6) * 36e5)) return false;
  const r = cx.getBoundingClientRect(), bs = [...fx.querySelectorAll('.bd-b')], F = fx.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight || !bs.length || bs.length > 40) return false;
  try { localStorage.setItem('fechouDia', hoje); } catch (e) { /* sem guarda */ }
  const m = bs.map(b => { const q = b.getBoundingClientRect(); return { x: q.left - F.left, w: q.width }; }), som = m.reduce((s, x) => s + x.w, 0), W = F.width, c = cx.cloneNode(true); let a1 = 0, a2 = 0;
  m.forEach(x => { x.j = a1; a1 += x.w; x.f = a2; x.fw = x.w / som * W; a2 += x.fw; });
  [c, ...c.querySelectorAll('*')].forEach(x => ['id', 'data-report', 'data-ents', 'data-strip-live', 'data-now-needle', 'data-bd', 'data-tip'].forEach(k => x.removeAttribute(k)));
  c.classList.remove('hv', 'marca'); c.classList.add('an-dia7'); c.setAttribute('aria-hidden', 'true'); c.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`; document.body.append(c);
  const feito = new Set(statuses('work').filter(x => x.category === 'done').map(x => x.id)), prontas = new Set(db.where('tempo_status_history', h => h.entity === 'task' && h.type === 'status' && feito.has(h.to) && ymd(new Date(h.at)) === hoje).map(h => h.entity_id)).size;
  const lin = c.querySelector('.bd-lin'), velho = c.querySelector('.bd-base'), novo = document.createElement('span'); novo.className = 'bd-base'; novo.style.opacity = 0;
  novo.innerHTML = `<span><b>Dia fechado</b> · ${es.length} ${es.length === 1 ? 'registro' : 'registros'}${prontas ? ` · ${prontas} ${prontas === 1 ? 'tarefa pronta' : 'tarefas prontas'}` : ''}</span><b class="a7-tot">00:00</b>`; lin.append(novo);
  const tot = novo.querySelector('.a7-tot'), alvo = fmtH(ms), ns = [...c.querySelectorAll('.bd-b')], resto = c.querySelectorAll('.bd-trilho, .bd-fio, .now-needle, .day-axis'), J = 1150, V = 780; let vivo = true, indo = true;
  const fim = () => { if (!vivo) return; vivo = false; c.remove(); removeEventListener('scroll', fim, true); removeEventListener('resize', fim); removeEventListener('keydown', fim, true); removeEventListener('pointerdown', fim, true); };
  const q = (i) => { const x = m[i], u = m.length - 1, rr = u === 0 ? '11px' : i === 0 ? '11px 0px 0px 11px' : i === u ? '0px 11px 11px 0px' : '0px', r0 = getComputedStyle(bs[i]).borderTopLeftRadius;
    return [{ transform: `translateX(${x.x}px)`, width: x.w + 'px', borderRadius: r0, easing: AN_DOIS }, { transform: `translateX(${x.j}px)`, width: x.w + 'px', borderRadius: rr, offset: .55, easing: AN_DOIS }, { transform: `translateX(${x.f}px)`, width: x.fw + 'px', borderRadius: rr }]; };
  const ks = ns.map((_, i) => q(i));
  ns.forEach((b, i) => { b.style.left = '0'; b.style.minWidth = '0'; anima(b, ks[i], J, { delay: Math.min(300, i * 30), easing: 'linear', fill: 'both' }); });
  resto.forEach(x => anima(x, [{ opacity: 1 }, { opacity: 0 }], 260, { easing: 'ease', fill: 'both' }));
  anima(velho, [{ opacity: 1 }, { opacity: 0 }], 200, { easing: 'ease', fill: 'both' }); anima(novo, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], 360, { delay: 180, easing: AN_ENTRA, fill: 'both' });
  const t0 = performance.now(), conta = (t) => { if (!vivo || !indo) return; const k = Math.min(1, Math.max(0, (t - t0 - 180) / 1150)); tot.textContent = k < 1 ? fmtH(ms * anEaseVV(k)) : alvo; if (k < 1) requestAnimationFrame(conta); }; requestAnimationFrame(conta);
  anima(c.querySelector('.day-strip'), [{ transform: 'none' }, { transform: 'scaleY(1.18)' }, { transform: 'scaleY(.96)' }, { transform: 'none' }], 460, { delay: J + 60, easing: 'ease-in-out' });
  setTimeout(() => { if (!vivo) return; indo = false; tot.textContent = alvo;
    ns.forEach((b, i) => { const k = ks[i]; anima(b, [{ ...k[2], easing: AN_DOIS }, { ...k[1], offset: .4, easing: AN_DOIS }, k[0]], V, { easing: 'linear', fill: 'both' }); });
    anima(novo, [{ opacity: 1 }, { opacity: 0 }], 200, { easing: 'ease', fill: 'both' }); anima(velho, [{ opacity: 0 }, { opacity: 1 }], 280, { delay: 380, easing: 'ease', fill: 'both' });
    resto.forEach(x => anima(x, [{ opacity: 0 }, { opacity: 1 }], 280, { delay: 460, easing: 'ease', fill: 'both' })); setTimeout(fim, V + 20);
  }, J + 2100);
  setTimeout(() => { if (!vivo) return; addEventListener('scroll', fim, true); addEventListener('resize', fim); addEventListener('keydown', fim, true); addEventListener('pointerdown', fim, true); }, 60);
  return true;
}
if (typeof ACTIONS !== 'undefined' && ACTIONS['ts-stop']) { const para = ACTIONS['ts-stop']; ACTIONS['ts-stop'] = async function (...a) { const r = await para.apply(this, a); setTimeout(() => { try { a7FechaDia(); } catch (e) { console.warn('[Tempo] animação', e); } }, 900); return r; }; }
