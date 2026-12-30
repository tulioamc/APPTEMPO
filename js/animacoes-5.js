/* =====================================================================
   ANIMAÇÕES, PARTE 5 (V3.05.111, as nove escolhidas pelo Tulio em 30/12 na página "Novas animações")
   1 abrir o app: o relógio gira no centro, vai para o lugar dele no menu e a tela se monta.
   2 meta do dia batida: a barra enche de verde, o número pula e a etiqueta vira "Meta do dia". Uma vez por dia.
   3 concluir projeto: o verde corre pelas tarefas uma a uma; na lista e nos cartões, cobre a linha com "Projeto concluído".
   4 tudo feito por hoje: o último to-do do dia faz surgir o tique grande e a frase.
   5 nova tarefa: o texto sai do campo e pousa na lista; as de baixo abrem espaço.
   6 trocar de projeto: a cor do cliente novo passa pelo cartão e os nomes rolam.
   7 entrar no Foco: o resto se afasta, o cronômetro vai ao centro no escuro e volta. Sair: o resto volta.
   8 campo que faltou: o campo balança, fica com o anel vermelho e a frase aparece embaixo dele.
   9 copiar: as duas folhas se juntam e viram o tique, no próprio botão.
   O dado é sempre gravado no clique; aqui é só o caminho até a tela pronta. Sem movimento no sistema, nada anima.
   ===================================================================== */

const A5_TIQUE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" pathLength="1"/></svg>';
const a5Desenha = (p, delay = 0, ms = 300) => p && anima(p, [{ strokeDasharray: '1 1', strokeDashoffset: 1, opacity: 0 }, { strokeDasharray: '1 1', strokeDashoffset: 1, opacity: 1, offset: .02 }, { strokeDasharray: '1 1', strokeDashoffset: 0, opacity: 1 }], ms, { delay, easing: 'ease-out' });
const a5User = () => typeof RENDER_USER !== 'undefined' && RENDER_USER && anPode();
const a5Tela = (el) => typeof rectNaTela === 'function' ? rectNaTela(el) : el.getBoundingClientRect();
const a5Fechando = () => document.querySelector('.overlay.an-fecha') ? 300 : 0;   // janela ainda descendo: espera
/* cópia parada de um pedaço da tela: sem ids, sem foco, só desenho */
function a5Copia(el) {
  const c = el.cloneNode(true); [c, ...c.querySelectorAll('[id], [data-tid], [data-rid], [data-tick], [data-tick-day], [name]')].forEach(x => ['id', 'data-tid', 'data-rid', 'data-tick', 'data-tick-day', 'name'].forEach(a => x.removeAttribute(a)));
  c.inert = true; c.setAttribute('aria-hidden', 'true'); c.style.pointerEvents = 'none'; return c;
}
/* roda "faz" assim que "acha" devolver algo, ainda antes de a tela pintar (o redesenho vem no quadro seguinte) */
function a5Quando(acha, faz, ms = 900) {
  let feito = false; const tenta = () => { if (feito) return true; const r = acha(); if (!r) return false; feito = true; mo.disconnect(); try { faz(r); } catch (e) { console.warn('[Tempo] animação', e); } return true; };
  const mo = new MutationObserver(tenta); if (tenta()) return; mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'], characterData: true });
  setTimeout(() => { feito = true; mo.disconnect(); }, ms);
}

/* ---------- 1: abrir o app (a capa preta já vem no index.html) ---------- */
function a5Abre(capa) {
  const marca = capa.querySelector('.brand-mark'), fora = (ms) => { if (capa._foi) return; capa._foi = true; if (!ms || !anPode()) return capa.remove(); anima(capa, [{ opacity: 1 }, { opacity: 0 }], ms, { easing: 'ease', fill: 'both' }); setTimeout(() => capa.remove(), ms + 40); };
  const comeca = () => {
    if (capa._foi) return; if (!anPode() || innerWidth < 200) return fora(0); capa._foi = true;
    const lat = document.querySelector('.sidebar'), alvo = document.querySelector('.sidebar .brand-mark'), menu = document.querySelector('.menu-btn'), W = innerWidth, H = innerHeight;
    const la = lat.getBoundingClientRect(), cel = !alvo || la.right < 40 || la.width > W * .9, q = (cel ? menu : alvo).getBoundingClientRect(), m = marca.getBoundingClientRect(), z0 = m.width / 28, z1 = q.width / 28;
    const dx = q.left + q.width / 2 - W / 2, dy = q.top + q.height / 2 - H / 2, pos = (x, y, z) => `translate(${x}px, ${y}px) scale(${z})`;
    /* os ponteiros freiam do ponto em que estão até a hora do desenho */
    marca.querySelectorAll('path').forEach((p, i) => { const t = new DOMMatrix(getComputedStyle(p).transform), g = (Math.atan2(t.b, t.a) * 180 / Math.PI + 360) % 360; p.style.animation = 'none'; anima(p, [{ transform: `rotate(${g - 360 * (i ? 1 : 2)}deg)` }, { transform: 'rotate(0deg)' }], 820, { easing: AN_ENTRA, fill: 'both' }); });
    marca.style.animation = 'none';
    anima(marca, [{ transform: pos(0, 0, z0), easing: AN_DOIS }, { transform: pos(dx, 0, (z0 + z1) / 2), offset: .55, easing: AN_DOIS }, { transform: pos(dx, dy, cel ? .5 : z1), opacity: 1 }], 720, { delay: 160, easing: 'linear', fill: 'both' });
    const r = cel ? [`circle(150% at ${q.left + q.width / 2}px ${q.top + q.height / 2}px)`, `circle(0% at ${q.left + q.width / 2}px ${q.top + q.height / 2}px)`] : ['inset(0px 0px 0px 0px)', `inset(0px ${Math.max(0, W - la.right)}px 0px 0px)`];
    anima(capa, [{ clipPath: r[0] }, { clipPath: r[1] }], cel ? 560 : 520, { delay: cel ? 620 : 380, easing: AN_DOIS, fill: 'both' });
    if (!cel) { anima(capa, [{ opacity: 1 }, { opacity: 0 }], 180, { delay: 900, easing: 'ease', fill: 'both' }); }
    setTimeout(() => {
      const ct = document.querySelector('.content'); if (!anPode()) return;
      if (ct && typeof anBlocos === 'function') anBlocos(ct);
      if (!cel) [...lat.querySelectorAll('.nav-btn, .nav-group')].filter(x => { const b = x.getBoundingClientRect(), s = x.closest('.nav-sub'); return anNaTela(b) && !(s && !s.classList.contains('aberto')); }).slice(0, 16).forEach((x, i) => anima(x, [{ opacity: 0, transform: 'translateX(-18px)' }, { opacity: 1, transform: 'none' }], 380, { delay: 330 + i * 28, easing: AN_ENTRA }));
    }, cel ? 640 : 430);
    setTimeout(() => capa.remove(), cel ? 1200 : 1100);
  };
  const cheio = () => { const s = document.querySelector('.sidebar'); return s && s.childElementCount; }, desde = performance.now();
  const olha = () => { if (document.getElementById('login')) { mo.disconnect(); return fora(240); } if (cheio()) { mo.disconnect(); setTimeout(comeca, Math.max(0, 420 - (performance.now() - desde))); } };
  const mo = new MutationObserver(olha); mo.observe(document.body, { childList: true, subtree: true }); olha();
  setTimeout(() => { mo.disconnect(); fora(240); }, 6000);   // internet lenta: não prende a tela
}
if (typeof document !== 'undefined' && document.getElementById) { const capa = document.getElementById('an-abre'); if (capa) try { a5Abre(capa); } catch (e) { capa.remove(); } }

/* ---------- 2: meta do dia ---------- */
let a5MetaEm = 0;
function a5MetaDia() {
  const el = document.querySelector('.content [data-meta-dia]'); if (!el || typeof entriesOn !== 'function' || typeof db === 'undefined') return;
  const hoje = ymd(new Date()); if (el.dataset.metaDia !== hoje) return;
  const meta = (Number(db.setting('metaDia', 6)) || 6) * 36e5, ms = entriesOn(parseYmd(hoje)).reduce((s, e) => s + entryMs(e), 0), bar = el.querySelector('i');
  const k = Math.min(1, ms / meta), s = `scaleX(${k.toFixed(4)})`; if (!el._trava && bar.style.transform !== s) bar.style.transform = s;
  if (k < 1 || a5MetaEm) return;
  let foi = ''; try { foi = localStorage.getItem('metaDiaFesta') || ''; } catch (e) { /* sem guarda */ }
  if (foi === hoje) { if (!el._trava && !el.classList.contains('ok')) { el.classList.add('ok'); el.querySelector('.rep-meta-p').innerHTML = A5_TIQUE + 'Meta do dia'; } return; }
  if (document.hidden || document.getElementById('an-abre') || !anNaTela(el.getBoundingClientRect()) || (typeof layers !== 'undefined' && layers.length)) return;   // só quando dá para ver
  try { localStorage.setItem('metaDiaFesta', hoje); } catch (e) { /* sem guarda */ }
  a5Meta(el);
}
function a5Meta(el) {
  const pl = el.querySelector('.rep-meta-p'), bar = el.querySelector('.rep-meta-b'), i = bar.querySelector('i'), w = pl.offsetWidth, h = pl.offsetHeight;
  const pronto = () => { el.classList.add('ok'); pl.innerHTML = A5_TIQUE + 'Meta do dia'; i.style.transform = 'scaleX(1)'; };
  if (!anPode()) return pronto();
  el._trava = true; a5MetaEm = 1; const v = document.createElement('i'); v.className = 'v'; bar.append(v); i.style.transform = 'scaleX(1)';
  anima(v, [{ clipPath: 'inset(0 100% 0 0 round 99px)' }, { clipPath: 'inset(0 0% 0 0 round 99px)' }], 620, { easing: AN_DOIS, fill: 'both' });
  anima(bar, [{ transform: 'none' }, { transform: 'scaleY(1.6)' }, { transform: 'scaleY(.9)' }, { transform: 'none' }], 520, { delay: 420, easing: 'ease-in-out' });
  const n = el.closest('.panel') && el.closest('.panel').querySelector('.rep-big'); if (n) anima(n, [{ transform: 'none', transformOrigin: '0 100%' }, { transform: 'translateY(-8px) scale(1.04)', transformOrigin: '0 100%' }, { transform: 'translateY(2px) scale(.99)', transformOrigin: '0 100%' }, { transform: 'none', transformOrigin: '0 100%' }], 560, { delay: 400, easing: 'ease-in-out' });
  setTimeout(() => {
    pronto(); const w1 = pl.offsetWidth, o = { overflow: 'hidden', whiteSpace: 'nowrap' };
    anima(pl, [{ width: w + 'px', ...o }, { width: h + 'px', ...o, offset: .4 }, { width: w1 + 'px', ...o }], 620, { easing: AN_DOIS }); a5Desenha(pl.querySelector('path'), 420);
  }, 520);
  setTimeout(() => { v.remove(); el._trava = false; a5MetaEm = 0; }, 1500);
}
if (typeof document !== 'undefined' && document.querySelector && typeof setInterval === 'function') { const t = setInterval(a5MetaDia, 1000); if (t && t.unref) t.unref(); }

/* ---------- 3: concluir (e reabrir) um projeto ---------- */
function a5Capa(el, txt) {   // o verde cobre a linha ou o cartão e recolhe para a direita
  const q = el.getBoundingClientRect(), r = { left: q.left, top: q.top, right: q.right, bottom: q.bottom };
  for (let x = el.parentElement; x && x !== document.body; x = x.parentElement) if (getComputedStyle(x).overflowX !== 'visible') { const b = x.getBoundingClientRect(); r.left = Math.max(r.left, b.left); r.right = Math.min(r.right, b.right); r.top = Math.max(r.top, b.top); r.bottom = Math.min(r.bottom, b.bottom); }
  r.width = r.right - r.left; r.height = r.bottom - r.top; if (r.height < 16 || !anNaTela(r)) return;   // tabela mais larga que o painel: só a parte à vista
  const v = document.createElement('div'); v.className = 'an-capa5'; v.setAttribute('aria-hidden', 'true'); const raio = el.matches('tr') ? '0px' : getComputedStyle(el).borderTopLeftRadius;
  v.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;border-radius:${raio}`; v.innerHTML = `<b>${A5_TIQUE}</b><span>${txt}</span>`; document.body.append(v);
  const f = `inset(0% 100% 0% 0% round ${raio})`, c = `inset(0% 0% 0% 0% round ${raio})`, s = `inset(0% 0% 0% 100% round ${raio})`;
  anima(v, [{ clipPath: f, easing: AN_DOIS }, { clipPath: c, offset: .4 }, { clipPath: c, offset: .66, easing: AN_DOIS }, { clipPath: s }], 1250, { easing: 'linear', fill: 'both' });
  anima(v.firstChild, [{ transform: 'scale(0)' }, { transform: 'scale(1.18)', offset: .7 }, { transform: 'none' }], 320, { delay: 180, easing: 'ease-out' }); a5Desenha(v.querySelector('path'), 330, 240);
  anima(v.lastChild, [{ opacity: 0, transform: 'translateX(-12px)' }, { opacity: 1, transform: 'none' }], 320, { delay: 260, easing: AN_ENTRA });
  const tira = () => { v.remove(); removeEventListener('scroll', tira, true); }; addEventListener('scroll', tira, true); setTimeout(tira, 1280);
}
if (typeof setProjectStatus === 'function' && typeof document !== 'undefined') {
  const muda = setProjectStatus;
  setProjectStatus = function (p, statusId) {
    const de = statusCat(p.status_id) === 'done', vai = statusCat(statusId) === 'done';
    if (de === vai || !a5User()) return muda(p, statusId);
    const antes = new Map(); let onde = null;
    try {
      document.querySelectorAll('.project-drawer .tk').forEach(t => {
        const id = t.querySelector('.tk-row-check')?.dataset.id, x = id && db.get('tempo_tasks', id); if (!x || x.project_id !== p.id || antes.size > 15 || t.classList.contains('done') !== de || !anNaTela(a5Tela(t))) return;
        antes.set(id, { no: a5Copia(t), x: t.offsetLeft, y: t.offsetTop, w: t.offsetWidth, h: t.offsetHeight });
      });
      if (vai && !document.querySelector('.overlay .project-drawer')) onde = [...document.querySelectorAll('.content :is(tr[data-rid], .kcard[data-id], .pjc)')].find(x => (x.dataset.rid || x.dataset.id || x.querySelector('[data-id]')?.dataset.id) === p.id && anNaTela(x.getBoundingClientRect()));
    } catch (e) { antes.clear(); }
    const r = muda(p, statusId), gav = vai && document.querySelector('.overlay .project-drawer .project-drawer-head'); if (gav && typeof anBrilho === 'function') setTimeout(() => { if (gav.isConnected) anBrilho(gav); }, 100);
    if (onde && onde.matches('.kcard')) requestAnimationFrame(() => requestAnimationFrame(() => { const k = document.querySelector(`.kcard[data-id="${CSS.escape(p.id)}"]`); if (k) a5Capa(k, 'Projeto concluído'); }));
    else if (onde) a5Capa(onde, 'Projeto concluído');
    if (antes.size) {
      const linhas = () => [...document.querySelectorAll('.project-drawer .tk')].filter(t => antes.has(t.querySelector('.tk-row-check')?.dataset.id));
      a5Quando(() => { const l = linhas(); return l.length && l.some(t => t.classList.contains('done') === vai) ? l.filter(t => t.classList.contains('done') === vai) : null; }, (l) => {
        if (!vai) l.reverse(); const passo = vai ? 90 : 55, dur = vai ? 420 : 320;
        l.forEach((t, i) => {
          const m = antes.get(t.querySelector('.tk-row-check').dataset.id), pai = t.parentElement, g = m.no, solto = getComputedStyle(pai).position === 'static'; if (solto) pai.style.position = 'relative';
          Object.assign(g.style, { position: 'absolute', left: t.offsetLeft + 'px', top: t.offsetTop + 'px', width: t.offsetWidth + 'px', height: t.offsetHeight + 'px', margin: 0, zIndex: 3, boxSizing: 'border-box' }); g.classList.add('an-fant5'); pai.append(g);
          anima(g, vai ? [{ clipPath: 'inset(0% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 100%)' }] : [{ clipPath: 'inset(0% 0% 0% 0%)' }, { clipPath: 'inset(0% 100% 0% 0%)' }], dur, { delay: i * passo, easing: AN_DOIS, fill: 'both' });
          if (vai) anima(t.querySelector('.tk-row-check'), [{ scale: .6 }, { scale: 1.2, offset: .6 }, { scale: 1 }], 340, { delay: i * passo + 60, easing: 'ease-out' });
          setTimeout(() => { g.remove(); if (solto) pai.style.position = ''; }, i * passo + dur + 30);
        });
      });
    }
    return r;
  };
}

/* ---------- 4: tudo feito por hoje ---------- */
const a5TudoHTML = () => `<div class="tdn-tudo"><svg viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="11"/><path d="M7.5 12.5l3 3 6-6.5" pathLength="1"/></svg><b>${['Tudo ', 'feito ', 'por ', 'hoje'].map(w => `<span>${w}</span>`).join('')}</b></div>`;
if (typeof tdnViaja === 'function' && typeof tdnAcaba === 'function') {
  const viaja = tdnViaja, acaba = tdnAcaba;
  const zerou = (m) => { const b = tdnBlocos(); return [...m.ids.values()].some(x => x.feito) && b.feitas.length > 0 && !b.hoje.length && !b.atras.length; };
  tdnViaja = function (m) { try { if (zerou(m)) m.raiz.classList.add('tdn-quase'); } catch (e) { /* segue sem */ } return viaja(m); };
  tdnAcaba = function (m) {
    const festa = m.raiz.classList.contains('tdn-quase'), r = acaba(m); m.raiz.classList.remove('tdn-quase'); if (!festa || !anPode() || !m.raiz.isConnected) return r;
    const z = m.raiz.querySelector('.tdn-tudo'), s = z && z.querySelector('svg'); if (!z || !anNaTela(z.getBoundingClientRect())) return r;
    anima(s, [{ transform: 'scale(0)' }, { transform: 'scale(1.12)', offset: .6 }, { transform: 'scale(.97)', offset: .8 }, { transform: 'none' }], 560, { easing: 'ease-out' }); a5Desenha(s.querySelector('path'), 260, 420);
    z.querySelectorAll('b span').forEach((x, i) => anima(x, [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], 420, { delay: 380 + i * 80, easing: AN_ENTRA })); return r;
  };
}

/* ---------- 5: nova tarefa ---------- */
function a5Campo(inp, raiz) {   // como estava no instante do Enter
  const s = getComputedStyle(inp), q = a5Tela(inp), z = inp.offsetWidth ? q.width / inp.offsetWidth : 1, tops = new Map(); raiz.querySelectorAll('.tdn-box, .tdn-r, .tk, .tk-entrega, .panel, .tdn-h, .tdn-prog').forEach(x => tops.set(x, a5Tela(x).top));
  return { texto: inp.value.trim(), x: q.left + (parseFloat(s.paddingLeft) || 0) * z, meio: q.top + q.height / 2, cor: s.color, tops, z };
}
function a5Entra(raiz, novo, nome, bola, de) {
  const r = a5Tela(novo); if (!anNaTela(r)) return; const h = novo.offsetHeight;
  for (let x = novo; x && x !== raiz; x = x.parentElement) for (let y = x.nextElementSibling; y; y = y.nextElementSibling) {
    if (!y.offsetHeight || y.matches('.an-fant5')) continue; const era = de.tops.get(y), d0 = era == null ? -h : (era - a5Tela(y).top) / de.z, dy = d0 > .5 || d0 < -h - 60 ? -h : d0; if (dy < -.5) anima(y, [{ transform: `translateY(${dy}px)` }, { transform: 'none' }], 320, { easing: AN_DOIS });
  }
  anima(novo, [{ clipPath: 'inset(0% 0% 100% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)' }], 320, { easing: AN_DOIS });
  if (bola) anima(bola, [{ scale: 0 }, { scale: 1.15, offset: .7 }, { scale: 1 }], 340, { delay: 440, easing: 'ease-out' });
  const s = getComputedStyle(nome), q = a5Tela(nome), z = nome.offsetWidth ? q.width / nome.offsetWidth : 1, px = q.left + (parseFloat(s.paddingLeft) || 0) * z, v = document.createElement('span'); if (!nome.offsetWidth) return;
  v.className = 'an-voa5'; v.setAttribute('aria-hidden', 'true'); v.textContent = nome.value != null ? nome.value : nome.textContent; const alt = parseFloat(s.lineHeight) * z || parseFloat(s.fontSize) * z * 1.3, py = nome.value != null ? q.top + q.height / 2 - alt / 2 : q.top;
  v.style.cssText = `left:${px}px;top:${py}px;font:${s.fontWeight} ${parseFloat(s.fontSize) * z}px/${alt}px ${s.fontFamily};letter-spacing:${s.letterSpacing};color:${s.color};max-width:${Math.max(60, q.width)}px`; document.body.append(v);
  const dx = de.x - px, dy = de.meio - py - alt / 2;
  anima(v, [{ transform: `translate(${dx}px, ${dy}px)`, color: de.cor, easing: AN_DOIS }, { transform: `translate(0px, ${dy}px)`, color: de.cor, offset: .34, easing: AN_DOIS }, { transform: 'none', color: s.color }], 600, { easing: 'linear', fill: 'both' });
  const some = anima(nome, [{ opacity: 0 }, { opacity: 0 }], 600, { easing: 'linear' }), tira = () => { v.remove(); some.cancel(); removeEventListener('scroll', tira, true); };
  addEventListener('scroll', tira, true); setTimeout(tira, 610);
}
if (typeof ACTIONS !== 'undefined' && ACTIONS['todo-add'] && typeof todoNovo === 'function') {
  const cria = ACTIONS['todo-add'];
  ACTIONS['todo-add'] = (el, e) => {
    const inp = document.querySelector('#todo-new'), raiz = inp && inp.closest('.tdn'); if (!raiz || !inp.value.trim() || !anPode() || !todoNovo()) return cria(el, e);
    const de = a5Campo(inp, raiz), tinha = new Set([...raiz.querySelectorAll('.tdn-r[data-tid]')].map(x => x.dataset.tid)); const r = cria(el, e);
    a5Quando(() => raiz.isConnected && [...raiz.querySelectorAll('.tdn-r[data-tid]')].find(x => !tinha.has(x.dataset.tid)), (n) => a5Entra(raiz, n, n.querySelector('.tdn-nm') || n, n.querySelector('input[type=checkbox]'), de)); return r;
  };
}
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('submit', (e) => {
  const f = e.target; if (!f.matches || !f.matches('[data-form="add-task"]')) return; const inp = f.querySelector('input[name="name"]'), raiz = f.closest('.project-drawer'); if (!raiz || !inp || !inp.value.trim() || !anPode()) return;
  const de = a5Campo(inp, raiz), tinha = new Set([...raiz.querySelectorAll('.tk-row-check')].map(x => x.dataset.id)), rz = f.closest('.db') || raiz;
  a5Quando(() => [...rz.querySelectorAll('.tk')].find(t => { const c = t.querySelector('.tk-row-check'); return c && !tinha.has(c.dataset.id); }), (n) => a5Entra(rz, n, n.querySelector('.tk-in.n') || n, n.querySelector('.tk-row-check'), de));
}, true);

/* ---------- 6: trocar de projeto ---------- */
if (typeof switchTo === 'function' && typeof document !== 'undefined') {
  const troca = switchTo;
  switchTo = function (proj, taskId) {
    const card = document.querySelector('.content .timer-card.running'); if (!card || !a5User() || !anNaTela(card.getBoundingClientRect())) return troca(proj, taskId);
    const c = card.getBoundingClientRect(), q = (s) => card.querySelector(s), foto = ['.timer-path', '.timer-tarefa', '.timer-digits'].map(s => { const x = q(s); return x && { s, m: { ...anMede(x, c), no: a5Copia(x) } }; }).filter(Boolean), era = q('.timer-digits')?.dataset.tick, r = troca(proj, taskId);
    a5Quando(() => card.isConnected && q('.timer-digits') && q('.timer-digits').dataset.tick !== era, () => {
      const D = a5Fechando(), pt = q('.timer-path'), tg = pt && (pt.querySelector('.tag:not(.abbr)') || pt.querySelector('.tag')), limpa = [];
      if (tg) {
        const o = document.createElement('i'), a = pt.getBoundingClientRect(), b = card.getBoundingClientRect(), x = a.left - b.left + 40, y = a.top - b.top + a.height / 2, R = Math.hypot(b.width, b.height); o.className = 'an-onda5'; o.style.background = getComputedStyle(tg).backgroundColor; card.prepend(o); limpa.push(o);
        anima(o, [{ clipPath: `circle(0px at ${x}px ${y}px)`, opacity: 1, easing: AN_DOIS }, { clipPath: `circle(${R}px at ${x}px ${y}px)`, opacity: 1, offset: .55 }, { clipPath: `circle(${R}px at ${x}px ${y}px)`, opacity: 1, offset: .68 }, { clipPath: `circle(${R}px at ${x}px ${y}px)`, opacity: 0 }], 1300, { delay: D + 60, easing: 'linear', fill: 'both' });
        anima(pt, [{ transform: 'none' }, { transform: 'scale(.97)' }, { transform: 'scale(1.02)' }, { transform: 'none' }], 420, { delay: D, easing: 'ease-in-out' });
      }
      foto.forEach(({ s, m }, i) => {
        const g = anFantasma(card, m), n = q(s + ':not(.an-fantasma)'), dig = s === '.timer-digits', sobe = dig ? 22 : 34; g.style.zIndex = 2; if (s === '.timer-path') g.style.background = 'none'; limpa.push(g);
        (dig ? [g] : [...g.children]).forEach((x, k) => anima(x, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateY(-${sobe}px)` }], 240, { delay: D + 80 + i * 60 + k * 40, easing: AN_ACELERA, fill: 'both' }));
        if (n) (dig ? [n] : [...n.children]).forEach((x, k) => anima(x, [{ opacity: 0, transform: `translateY(${sobe}px)` }, { opacity: 1, transform: 'none' }], 420, { delay: D + 280 + i * 60 + k * 50, easing: AN_ENTRA }));
      });
      setTimeout(() => limpa.forEach(x => { x._fim = true; x.remove(); }), D + 1400);
    }); return r;
  };
}

/* ---------- 7: entrar no Foco e sair dele ---------- */
function a5Volta(card) {   // os blocos em volta do cronômetro, os que aparecem na tela
  return [...document.querySelectorAll('.content :is(.panel, .card)')].filter(x => !x.contains(card) && !card.contains(x) && !x.parentElement.closest('.panel, .card') && anNaTela(x.getBoundingClientRect())).slice(0, 8);
}
function a5Foge(card, xs, volta, D) {
  const c = card.getBoundingClientRect(), cx = c.left + c.width / 2, cy = c.top + c.height / 2;
  return xs.map((x, i) => { const r = x.getBoundingClientRect(), a = Math.atan2(r.top + r.height / 2 - cy, r.left + r.width / 2 - cx), f = { opacity: 0, transform: `translate(${Math.cos(a) * 110}px, ${Math.sin(a) * 80}px) scale(.94)` }, n = { opacity: 1, transform: 'none' }; return anima(x, volta ? [f, n] : [n, f], volta ? 460 : 360, { delay: D + i * (volta ? 60 : 40), easing: volta ? AN_ENTRA : AN_ACELERA, fill: volta ? 'backwards' : 'both' }); });
}
function a5Foco(ate) {
  const card = document.querySelector('.content .timer-card'), r = card && card.getBoundingClientRect(); if (!r || !anNaTela(r) || document.querySelector('.an-foco5')) return;
  const D = a5Fechando(), W = innerWidth, H = innerHeight, z = Math.min(1.15, (W - 40) / r.width, (H - 150) / r.height), v = document.createElement('div'), g = a5Copia(card);
  v.className = 'an-foco5'; v.setAttribute('aria-hidden', 'true'); v.innerHTML = `<i></i><div class="ts-hero"></div><b>${icon('target')}<span>Foco até ${esc(ate)}</span></b>`; const cx = v.children[1], tx = v.children[2];
  cx.style.cssText = `position:absolute;display:block;margin:0;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`; g.style.cssText += `;width:100%;height:100%;margin:0;box-sizing:border-box`; cx.append(g); document.body.append(v); card.style.visibility = 'hidden';
  const dx = (W - r.width) / 2 - r.left, dy = (H - 60 - r.height) / 2 - r.top; tx.style.top = `${(H - 60) / 2 + r.height * z / 2 + 22}px`;
  const xs = a5Foge(card, a5Volta(card), false, D), T = 1850, p = (ms) => ms / T;
  anima(v.firstChild, [{ opacity: 0, easing: 'ease' }, { opacity: 1, offset: p(420) }, { opacity: 1, offset: p(1420), easing: 'ease' }, { opacity: 0 }], T, { delay: D, easing: 'linear', fill: 'both' });
  anima(cx, [{ transform: 'none', easing: AN_DOIS }, { transform: `translate(${dx}px, 0px)`, offset: p(340), easing: AN_DOIS }, { transform: `translate(${dx}px, ${dy}px) scale(${z})`, offset: p(720) }, { transform: `translate(${dx}px, ${dy}px) scale(${z})`, offset: p(1300), easing: AN_DOIS }, { transform: `translate(${dx}px, 0px)`, offset: p(1580), easing: AN_DOIS }, { transform: 'none' }], T, { delay: D, easing: 'linear', fill: 'both' });
  anima(tx, [{ opacity: 0, transform: 'translate(-50%, 16px)', easing: AN_ENTRA }, { opacity: 1, transform: 'translate(-50%, 0px)', offset: .3 }, { opacity: 1, transform: 'translate(-50%, 0px)', offset: .82, easing: AN_ACELERA }, { opacity: 0, transform: 'translate(-50%, 10px)' }], 860, { delay: D + 600, easing: 'linear', fill: 'both' });
  let foi = false; const fim = () => { if (foi) return; foi = true; v.remove(); xs.forEach(a => a.cancel()); document.querySelectorAll('.content .timer-card').forEach(x => { x.style.visibility = ''; }); removeEventListener('pointerdown', fim, true); removeEventListener('keydown', fim, true); };
  setTimeout(() => { if (foi) return; const c = document.querySelector('.content .timer-card'); xs.forEach(a => a.cancel()); if (c) xs.push(...a5Foge(c, a5Volta(c), true, 0)); }, D + 1420); setTimeout(fim, D + T);
  setTimeout(() => { addEventListener('pointerdown', fim, true); addEventListener('keydown', fim, true); }, 60);   // clicou ou digitou: volta na hora
}
if (typeof focoLigar === 'function' && typeof document !== 'undefined') {
  const liga = focoLigar, desliga = focoDesligar;
  focoLigar = function (min, sel) { const u = a5User(), r = liga(min, sel); if (u) try { const f = focoAtual(); if (f) a5Foco(fmtTime(f.ate)); } catch (e) { console.warn('[Tempo] foco', e); } return r; };
  focoDesligar = function (motivo) { const u = a5User() && motivo !== 'trocou' && !!focoAtual(), r = desliga(motivo); if (u) { const c = document.querySelector('.content .timer-card'); if (c && anNaTela(c.getBoundingClientRect())) a5Foge(c, a5Volta(c), true, a5Fechando() ? 160 : 0); } return r; };
}

/* ---------- 8: campo que faltou ---------- */
const A5_FALTA = /^(Escolha|Dê um|Informe|Digite|Preencha|Escreva|Descreva|Coloque|Confira|Não entendi|A hora)/, a5Pal = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/[a-z]{4,}/g) || [];
let a5Gesto = null;
function a5AchaCampo(msg) {
  const g = a5Gesto; if (!g || Date.now() - g.t > 700 || !g.el.isConnected) return null;
  const l = typeof layers !== 'undefined' && layers.length ? layers[layers.length - 1].box : null, onde = g.el.closest('form') || (l && l.contains(g.el) ? l : g.el.closest('.panel, .card')); if (!onde) return null;
  const errado = /^(Confira|Não entendi|A hora)/.test(msg), quer = a5Pal(msg.split('. ')[0]).map(p => p.slice(0, 5)).filter(p => !/^(escol|infor|digit|preen|escre|descr|coloq|confi|enten|para|pelo|menos|antes)/.test(p));
  const cs = [...(l && l.contains(onde) ? l : onde).querySelectorAll('input, select, textarea')].filter(x => !x.disabled && !x.readOnly && x.offsetHeight && !/checkbox|radio|hidden|file|color|range|search/.test(x.type) && (errado || !String(x.value).trim()));
  if (!cs.length) return null;
  const nota = (x) => { const lb = x.labels && x.labels[0] ? x.labels[0].textContent : (x.closest('.field') || x.parentElement).querySelector('label, .lbl')?.textContent, t = a5Pal(`${lb || ''} ${x.placeholder || ''} ${x.getAttribute('aria-label') || ''} ${x.name || ''}`).map(p => p.slice(0, 5)); return quer.filter(p => t.includes(p)).length * 2 - (/opcional/i.test(lb || '') ? 3 : 0) + (x === document.activeElement ? 1 : 0); };
  const m = cs.map(x => [x, nota(x)]).sort((a, b) => b[1] - a[1]); if (m[0][1] > 0) return m[0][0];
  return !errado && cs.length === 1 && m[0][1] === 0 ? cs[0] : null;
}
function a5Falta(campo, msg) {
  if (campo.getAttribute('aria-hidden') === 'true' && campo.nextElementSibling && campo.nextElementSibling.matches('button')) { const sel = campo; campo = campo.nextElementSibling; campo._de = sel; }   // lista com busca: o que se vê é o botão
  const cx = campo.closest('.field') || campo.parentElement, fl = /flex|grid/.test(getComputedStyle(cx).display) && !/column/.test(getComputedStyle(cx).flexDirection); let m = campo._falta;
  if (!m || !m.isConnected) { m = document.createElement('div'); m.className = 'an-falta'; m.setAttribute('role', 'status'); m.innerHTML = '<span></span>'; if (cx.matches('.field') && !fl) { let f = campo; while (f.parentElement !== cx) f = f.parentElement; f.after(m); } else if (fl) cx.after(m); else campo.after(m); campo._falta = m; }
  m.firstChild.textContent = msg; campo.classList.add('an-ruim'); campo.setAttribute('aria-invalid', 'true'); requestAnimationFrame(() => m.classList.add('on'));
  if (anPode()) anima(campo, [0, -9, 8, -6, 4, -2, 0].map(x => ({ transform: `translateX(${x}px)` })), 440, { easing: 'ease-in-out' });
  campo.focus({ preventScroll: true }); const r = campo.getBoundingClientRect(); if (r.top < 60 || r.bottom > innerHeight - 60) campo.scrollIntoView({ block: 'center', behavior: anPode() ? 'smooth' : 'auto' });
  const ok = () => { campo.classList.remove('an-ruim'); campo.removeAttribute('aria-invalid'); m.classList.remove('on'); setTimeout(() => { if (!m.classList.contains('on')) m.remove(); }, 280); campo.removeEventListener('input', ok); campo.removeEventListener('change', ok); if (campo._de) campo._de.removeEventListener('change', ok); };
  campo.addEventListener('input', ok); campo.addEventListener('change', ok); if (campo._de) campo._de.addEventListener('change', ok);
}

/* ---------- 9: copiar ---------- */
const A5_FOLHAS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g class="f1"><rect x="8" y="8" width="12" height="12" rx="2"/></g><g class="f2"><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></g><path class="tq" d="M5 12.5l4.5 4.5L19 7.5" pathLength="1" stroke-width="2.6"/></svg>';
let a5Copiou = 0;
function a5Folhas(raiz, D = 0) {
  anima(raiz.querySelector('.f2'), [{ transform: 'none', opacity: 1 }, { transform: 'translate(4px, 4px)', opacity: 0 }], 220, { delay: D, easing: AN_ACELERA, fill: 'both' });
  anima(raiz.querySelector('.f1'), [{ transform: 'none', opacity: 1 }, { transform: 'translate(-2px, -2px)', opacity: 1, offset: .6 }, { transform: 'translate(-2px, -2px)', opacity: 0 }], 280, { delay: D, easing: AN_DOIS, fill: 'both' });
  a5Desenha(raiz.querySelector('.tq'), D + 240);
}
function a5NoBotao(b) {
  if (!b.isConnected || !b.offsetWidth || b.querySelector('.an-cop5')) return false;
  const s = getComputedStyle(b), v = document.createElement('span'), txt = b.offsetWidth >= 104, anda = s.position === 'static'; v.className = 'an-cop5'; v.setAttribute('aria-hidden', 'true'); v.innerHTML = A5_FOLHAS + (txt ? '<span>Copiado</span>' : ''); if (anda) b.style.position = 'relative'; b._trava = true; b.append(v);
  if (anPode()) { anima(v, [{ clipPath: 'circle(0% at 50% 50%)' }, { clipPath: 'circle(100% at 50% 50%)' }], 260, { easing: AN_ENTRA }); a5Folhas(v, 90); if (txt) anima(v.lastChild, [{ opacity: 0, transform: 'translateX(-10px)' }, { opacity: 1, transform: 'none' }], 280, { delay: 260, easing: AN_ENTRA }); }
  else v.querySelectorAll('.f1, .f2').forEach(x => { x.style.opacity = 0; });
  const fim = () => { v.remove(); if (anda) b.style.position = ''; b._trava = false; }; setTimeout(() => { if (anPode() && v.isConnected) anima(v, [{ opacity: 1 }, { opacity: 0 }], 200, { easing: 'ease', fill: 'both' }); setTimeout(fim, 210); }, 1500); return true;
}
if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText && typeof document !== 'undefined') try {
  const grava = navigator.clipboard.writeText.bind(navigator.clipboard);
  navigator.clipboard.writeText = (t) => { const g = a5Gesto && Date.now() - a5Gesto.t < 700 ? a5Gesto.el : null, b = g && g.closest('button, .btn'); return grava(t).then((r) => { a5Copiou = b && !b.closest('.ctxmenu, .combo-pop') && a5NoBotao(b) ? 0 : Date.now(); return r; }); };
} catch (e) { /* navegador não deixa trocar: fica o aviso de sempre */ }

/* o aviso do rodapé: o que é "faltou um campo" vira marca no próprio campo; "copiado" pelo menu ganha as folhas */
if (typeof document !== 'undefined' && document.addEventListener && typeof toast === 'function') {
  ['click', 'submit', 'keydown'].forEach(t => document.addEventListener(t, (e) => { if (t === 'keydown' && e.key !== 'Enter') return; const el = e.target && e.target.closest ? e.target : null; if (el) a5Gesto = { el, t: Date.now() }; }, true));
  const mostra = toast;
  toast = function (msg, opts) {
    const m = String(msg);
    if (!opts && A5_FALTA.test(m)) { const c = a5AchaCampo(m); if (c) { a5Falta(c, m); return document.createElement('div'); } }
    const t = mostra(msg, opts); if (t && a5Copiou && Date.now() - a5Copiou < 500 && /copiad/i.test(m)) { a5Copiou = 0; const i = document.createElement('span'); i.className = 'an-cop5-t'; i.innerHTML = A5_FOLHAS; t.prepend(i); if (anPode()) a5Folhas(i, 260); else i.querySelectorAll('.f1, .f2').forEach(x => { x.style.opacity = 0; }); } return t;
  };
}
