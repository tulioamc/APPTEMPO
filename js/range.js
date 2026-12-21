/* Intervalo selecionado na faixa de atividade: arraste o mouse sobre a barra e mova esse trecho para outro projeto/tarefa.
   Os blocos (programa, arquivo ou pausa) nunca são cortados: a seleção cresce até cobrir todos os blocos que toca. */

/* Expande [a,b] até englobar, inteiros, todos os registros de atividade e pausas que tocam o intervalo. */
function expandRange(entryId, a, b) {
  const e = db.get('tempo_time_entries', entryId); if (!e) return [a, b];
  const recs = actList(entryId).map(r => [new Date(r.from).getTime(), new Date(r.to).getTime()]);
  const gaps = pauseGapsOf([e]).map(g => [new Date(g.s).getTime(), new Date(g.e).getTime()]);
  let changed = true;
  while (changed) {
    changed = false;
    [...recs, ...gaps].forEach(([x, y]) => {
      if (y > a && x < b) { if (x < a) { a = x; changed = true; } if (y > b) { b = y; changed = true; } }
    });
  }
  return [a, b];
}

/* Move o intervalo [a,b] (já expandido) da sessão para uma nova sessão no projeto/tarefa escolhido. */
function actMoveRange(entryId, a, b, pick) {
  const e = db.get('tempo_time_entries', entryId); if (!e) return false;
  const p = db.get('tempo_projects', pick.project_id); if (!p) return false;
  const c = clientOf(p);
  const list = actList(entryId);
  const inRange = list.filter(r => new Date(r.to) > new Date(a) && new Date(r.from) < new Date(b));
  const keep = list.filter(r => !inRange.includes(r));
  const rest = actSubtract(e.segments || [], [{ a, b }], p.id);
  const label = tkProjectLabel(p);
  const intervalo = `${fmtTime(new Date(a).toISOString())}–${fmtTime(new Date(b).toISOString())}`;
  const movedSegs = [{ s: new Date(a).toISOString(), e: new Date(b).toISOString() }];
  // a origem perde o intervalo antes (o banco não aceita o mesmo horário em duas sessões)
  if (!rest.length && e.state !== 'running') db.remove('tempo_time_entries', e.id, true);
  else db.update('tempo_time_entries', e.id, { segments: rest.length ? rest : [{ s: nowISO(), e: null }], edits: [...(e.edits || []), { at: nowISO(), reason: `Intervalo ${intervalo} movido para ${label}`, before: e.segments }] }, true);
  // trava: se o intervalo já está lançado nesse projeto, não cria duplicata
  if (!segsCoveredIn(movedSegs, p.id, e.id)) {
    const nova = db.insert('tempo_time_entries', {
      project_id: p.id, client_id: c?.id || null, agency_id: c?.agency_id || null, task_id: pick.task_id || null,
      work_type_id: pick.work_type_id || lastWorkType(p.id), revision_id: null, notes: `Movido de outra sessão (${intervalo})`,
      state: 'done', segments: movedSegs,
      edits: [{ at: nowISO(), reason: `Intervalo ${intervalo} movido para ${label}`, before: e.segments }],
    });
  }
  if (typeof repairMovedGaps === 'function') repairMovedGaps(3);
  db.emit();
  return true;
}

/* V3.05.35: um trecho selecionado pode atravessar várias sessões (Resumo). P = [{ e: id da sessão, a, b }], cada pedaço já expandido
   para blocos inteiros. Com um pedaço só, tudo funciona como antes. */
const rgHora = (t) => fmtTime(new Date(t).toISOString());
const rgTotal = (P) => P.reduce((t, x) => t + (x.b - x.a), 0);
const rgIntervalo = (P) => {
  const a = Math.min(...P.map(x => x.a)), b = Math.max(...P.map(x => x.b));
  return `${P.length > 1 ? `${P.length} sessões · ` : ''}${rgHora(a)}–${rgHora(b)}`;
};
/* O que o trecho contém, somado por programa/arquivo (fica curto mesmo com muitas sessões). */
function rgConteudoHTML(P) {
  const soma = new Map(); let pausaMs = 0; const pausaPor = new Map();
  P.forEach(x => {
    const e = db.get('tempo_time_entries', x.e); if (!e) return;
    actList(x.e).filter(r => new Date(r.to) > new Date(x.a) && new Date(r.from) < new Date(x.b)).forEach(r => {
      const k = `${r.app}${r.doc ? ' · ' + r.doc : ''}`; soma.set(k, (soma.get(k) || 0) + (new Date(r.to) - new Date(r.from)));
    });
    pauseGapsOf([e]).filter(g => new Date(g.e) > new Date(x.a) && new Date(g.s) < new Date(x.b)).forEach(g => {
      const k = pauseWhy(g.why), ms = new Date(g.e) - new Date(g.s); pausaMs += ms; pausaPor.set(k, (pausaPor.get(k) || 0) + ms);
    });
  });
  const linhas = [...soma.entries()].sort((a, b) => b[1] - a[1]);
  const max = 12, resto = linhas.slice(max);
  const html = linhas.slice(0, max).map(([k, ms]) => `<div class="row between small"><span>${esc(k)}</span><span class="mono">${fmtDur(ms)}</span></div>`).join('')
    + (resto.length ? `<div class="row between small muted"><span>e mais ${resto.length}</span><span class="mono">${fmtDur(resto.reduce((t, [, ms]) => t + ms, 0))}</span></div>` : '')
    + [...pausaPor.entries()].map(([k, ms]) => `<div class="row between small"><span>Pausa · ${esc(k)}</span><span class="mono">${fmtDur(ms)}</span></div>`).join('');
  return html || '<span class="muted small">Trecho sem registros.</span>';
}

/* Janela do intervalo selecionado: mostra o que ele contém e deixa escolher o destino. */
function openRangeModal(entryId, a0, b0) {
  const [a, b] = expandRange(entryId, a0, b0);
  return openRangeModalP([{ e: entryId, a, b }]);
}
function openRangeModalP(P) {
  P = P.filter(x => db.get('tempo_time_entries', x.e)); if (!P.length) return;
  const total = rgTotal(P), varias = P.length > 1;
  openLayer({
    render: () => `<div class="dh"><h2>Mover intervalo</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar" data-tip="Fechar">${icon('x')}</button></div>
      <div class="db stack" style="gap:10px">
        <div class="row between"><span class="mono">${rgIntervalo(P)}</span><span class="mono small">${fmtDur(total)}</span></div>
        <div class="stack" style="gap:4px">${rgConteudoHTML(P)}</div>
        <div class="field"><label for="rg-proj">Mover para o projeto</label><select id="rg-proj" class="input"><option value="">Escolha um projeto</option>${tkProjetosOpcoesHTML()}</select></div>
        <div class="field"><label for="rg-task">Tarefa (opcional)</label><select id="rg-task" class="input" disabled><option value="">Sem tarefa</option></select></div>
        <div class="row"><button class="btn" data-x="rg-move" data-tip="Mover este trecho para o projeto e a tarefa escolhidos">Mover</button><span class="small muted">${varias ? `Os blocos inteiros saem das ${P.length} sessões e viram sessões novas no projeto escolhido (uma para cada sessão de origem).` : 'Os blocos inteiros saem desta sessão e viram uma sessão nova no projeto escolhido.'}</span></div>
      </div>
      <div class="df"><button class="btn" data-act="close-layer">Fechar</button></div>`,
    onMount: (ly) => {
      const proj = ly.box.querySelector('#rg-proj'), task = ly.box.querySelector('#rg-task');
      proj.addEventListener('change', () => {
        const tasks = proj.value ? db.where('tempo_tasks', t => t.project_id === proj.value) : [];
        task.innerHTML = `<option value="">Sem tarefa</option>${tasks.map(t => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('')}`;
        task.disabled = !proj.value;
      });
      ly.box.addEventListener('click', async (ev) => {
        const btn = ev.target.closest('[data-x="rg-move"]'); if (!btn) return;
        if (!proj.value) return toast('Escolha um projeto.');
        const label = tkProjectLabel(db.get('tempo_projects', proj.value));
        if (!await confirmBox({ title: 'Mover intervalo?', body: `${fmtDur(total)} sai ${varias ? `de ${P.length} sessões` : 'desta sessão'} e vai para ${label}.`, ok: 'Mover' })) return;
        let ok = 0;
        P.forEach(x => { if (actMoveRange(x.e, x.a, x.b, { project_id: proj.value, task_id: task.value || null })) ok++; });
        if (!ok) return toast('Nada para mover.');
        toast('Intervalo movido');
        ly.close();
        window.actRedrawHook && window.actRedrawHook();
      });
    },
  });
}

/* Apaga o intervalo [a,b] da sessão: some com os registros e com o tempo de trabalho desse trecho. */
function actDeleteRange(entryId, a, b) {
  const e = db.get('tempo_time_entries', entryId); if (!e) return false;
  const list = actList(entryId);
  const inRange = list.filter(r => new Date(r.to) > new Date(a) && new Date(r.from) < new Date(b));
  // apagar um trecho vazio (lacuna) também vale: ele deixa de ser desta sessão, então sai do bruto e das pausas
  const rest = segsMarkFora(actSubtract(e.segments || [], [{ a, b }]), a, b);
  if (!inRange.length && JSON.stringify(rest) === JSON.stringify(e.segments || [])) return false;
  const intervalo = `${fmtTime(new Date(a).toISOString())}–${fmtTime(new Date(b).toISOString())}`;
  inRange.forEach(r => logTomb(r.rid, r));   // apagar na sessão também apaga no log (o último a mexer vale)
  logReconcile();
  if (!rest.length && e.state !== 'running') db.remove('tempo_time_entries', e.id);
  else db.update('tempo_time_entries', e.id, { segments: rest.length ? rest : [{ s: nowISO(), e: null }], edits: [...(e.edits || []), { at: nowISO(), reason: `Intervalo ${intervalo} excluído`, before: e.segments }] }, true);
  db.emit();
  return true;
}

/* Zoom: mostra só este trecho, com a barra dele, as legendas e o que aconteceu nele. */
function openRangeZoom(entryId, a, b) {
  const e = db.get('tempo_time_entries', entryId); if (e) openZoomOf([e], a, b);
}

/* Zoom sobre uma ou mais sessões (o relatório do dia junta todas as sessões do dia). */
function openZoomOf(ents, a, b) {
  const recs = ents.flatMap(e => actList(e.id)).filter(r => new Date(r.to) > new Date(a) && new Date(r.from) < new Date(b))
    .map(r => ({ ...r, from: new Date(Math.max(new Date(r.from).getTime(), a)).toISOString(), to: new Date(Math.min(new Date(r.to).getTime(), b)).toISOString() }));
  const A = actAnalyzeList(recs, "both");
  const span = b - a;
  const pct = (t) => (t - a) / span * 100;
  const hhmm = (t) => fmtTime(new Date(t).toISOString());
  const gaps = pauseGapsOf(ents).filter(g => new Date(g.e) > new Date(a) && new Date(g.s) < new Date(b))
    .map(g => ({ ...g, s: Math.max(new Date(g.s).getTime(), a), e: Math.min(new Date(g.e).getTime(), b) }));
  let pauses = '';
  gaps.forEach(g => {
    const x = pct(g.s), y = pct(g.e);
    pauses += `<span class="seg-b pausa act-pause" style="--ph:${pauseHatch(g.why)};--pg:${pauseGapOf(pauseHatch(g.why))};left:${x}%;width:${Math.max(.3, y - x)}%" data-tip="${esc(`Pausa ${hhmm(g.s)}–${hhmm(g.e)} · ${fmtDur(g.e - g.s)}\n${pauseWhy(g.why)}`)}"></span>`;
  });
  /* Barra de projetos: o tempo de cada sessão no intervalo (inclusive trabalho sem registro de programa), na cor do cliente. */
  const projCol = (p) => { const c = clientOf(p); return hexOf((c && c.color) || (agOfProject(p)?.color) || 'gray'); };
  let projBar = '', projLegend = ''; const projSeen = new Map();
  ents.forEach(e => {
    const p = e.project_id && db.get('tempo_projects', e.project_id); if (!p) return;
    entryBruIntervals(e).forEach(([s0, e0]) => {
      const s1 = Math.max(s0, a), e1 = Math.min(e0, b); if (e1 <= s1) return;
      const cur = projSeen.get(p.id) || { p, ms: 0, ivs: [] };
      cur.ms += e1 - s1; cur.ivs.push([s1, e1]); projSeen.set(p.id, cur);
    });
  });
  [...projSeen.values()].forEach(pr => {
    const col = projCol(pr.p), lbl = tkProjectLabel(pr.p);
    pr.ivs.forEach(([s1, e1]) => {
      const x = pct(s1), y = pct(e1); if (y <= x) return;
      projBar += `<span class="seg-b fill act-b" style="--tb:${col};left:${x}%;width:${Math.max(.3, y - x)}%" data-tip="${esc(`${lbl} · ${fmtDur(pr.ms)}`)}"></span>`;
    });
    projLegend += `<span class="act-chip" style="--tb:${col}" data-tip="${esc(lbl)}"><i></i>${esc(pr.p.name)} · ${fmtDur(pr.ms)}</span>`;
  });
  let bars = '';
  A.records.forEach(r => {
    const g = A.groups.find(x => x.id === r.gid); if (!g) return;
    const x = pct(new Date(r.from).getTime()), y = pct(new Date(r.to).getTime());
    if (y <= x) return;
    bars += `<span class="seg-b fill act-b" data-g="${esc(g.id)}" style="--tb:${g.color};left:${x}%;width:${Math.max(.3, y - x)}%" data-tip="${esc(actTip(g))}"></span>`;
  });
  const rows = [
    ...A.records.map(r => `<div class="row between small"><span>${esc(r.app)}${r.doc ? ' · ' + esc(r.doc) : ''}</span><span class="mono">${fmtDur(new Date(r.to) - new Date(r.from))}</span></div>`),
    ...gaps.map(g => `<div class="row between small"><span>Pausa · ${esc(pauseWhy(g.why))}</span><span class="mono">${fmtDur(g.e - g.s)}</span></div>`),
  ];
  openLayer({
    render: () => `<div class="dh"><h2>Zoom · ${hhmm(a)}–${hhmm(b)}</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div>
      <div class="act-sec" style="width:100%"><div class="act-strip" style="position:relative;height:26px;width:100%;border-radius:0;margin-top:0">${projBar}</div>${projLegend ? `<div class="row small" style="gap:8px;flex-wrap:wrap;margin:6px 0 10px">${projLegend}</div>` : ''}</div>
      <div class="act-sec" style="width:100%"><div class="act-strip"${ents.length === 1 ? ` data-ent="${ents[0].id}" data-t0="${a}" data-span="${span}" data-tip="Arraste para selecionar um trecho: cortar, transferir para outra tarefa, alterar o tipo ou excluir"` : ''} style="position:relative;height:44px;width:100%;border-radius:0;margin-top:0">${pauses}${bars}</div></div>
      <div class="db stack" style="gap:12px">
        <div class="day-axis"><span>${hhmm(a)}</span><span>${fmtDur(span)}</span><span>${hhmm(b)}</span></div>
        <div class="act-sec">${actChipsHTML(A, "both")}</div>
        <div class="stack" style="gap:4px">${rows.length ? rows.join('') : '<span class="muted small">Trecho sem registros.</span>'}</div>
      </div>
      <div class="df"><button class="btn" data-act="close-layer">Fechar</button></div>`,
  });
}

/* Alterar: o trecho vira uma sessão nova no mesmo projeto e tarefa, com outro tipo de atividade. */
function openRangeType(entryId, a, b) { return openRangeTypeP([{ e: entryId, a, b }]); }
function openRangeTypeP(P) {
  P = P.filter(x => { const e = db.get('tempo_time_entries', x.e); return e && e.project_id; });
  if (!P.length) return toast('Esta sessão não tem projeto.');
  const e0 = db.get('tempo_time_entries', P[0].e);
  const types = workTypes(false), varias = P.length > 1;
  openLayer({
    render: () => `<div class="dh"><h2>Alterar tipo de atividade</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar" data-tip="Fechar">${icon('x')}</button></div>
      <div class="db stack" style="gap:10px">
        <div class="row between"><span class="mono">${rgIntervalo(P)}</span><span class="mono small">${fmtDur(rgTotal(P))}</span></div>
        <div class="field"><label for="rg-type">Novo tipo</label><select id="rg-type" class="input">${types.map(w => `<option value="${esc(w.id)}" ${w.id === e0.work_type_id ? 'selected' : ''}>${esc(w.name)}</option>`).join('')}</select></div>
        <div class="row"><button class="btn" data-x="rg-type-ok" data-tip="Aplicar o tipo escolhido a este trecho">Alterar</button><span class="small muted">${varias ? 'O trecho sai de cada sessão e vira uma sessão nova no mesmo projeto e tarefa dela, com o tipo escolhido.' : 'O trecho sai desta sessão e vira uma sessão nova no mesmo projeto e tarefa, com o tipo escolhido.'}</span></div>
      </div>
      <div class="df"><button class="btn" data-act="close-layer">Fechar</button></div>`,
    onMount: (ly) => ly.box.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-x="rg-type-ok"]'); if (!btn) return;
      const wt = ly.box.querySelector('#rg-type').value; if (!wt) return;
      let ok = 0;
      P.forEach(x => { const e = db.get('tempo_time_entries', x.e); if (e && actMoveRange(x.e, x.a, x.b, { project_id: e.project_id, task_id: e.task_id || null, work_type_id: wt })) ok++; });
      if (!ok) return toast('Nada para alterar.');
      toast('Tipo alterado');
      ly.close();
      window.actRedrawHook && window.actRedrawHook();
    }),
  });
}

/* Excluir: pede confirmação duas vezes. */
function openRangeDelete(entryId, a, b) { return openRangeDeleteP([{ e: entryId, a, b }]); }
async function openRangeDeleteP(P) {
  const varias = P.length > 1;
  if (!await confirmBox({ title: 'Excluir este intervalo?', body: `${rgIntervalo(P)} (${fmtDur(rgTotal(P))}) sai ${varias ? `de ${P.length} sessões` : 'desta sessão'} e não volta.`, ok: 'Continuar', danger: true })) return;
  if (!await confirmBox({ title: 'Tem certeza mesmo?', body: 'Os registros deste trecho serão apagados. Essa ação não tem volta.', ok: 'Excluir', danger: true })) return;
  let ok = 0;
  P.forEach(x => { if (actDeleteRange(x.e, x.a, x.b)) ok++; });
  if (!ok) return toast('Nada para excluir.');
  toast('Intervalo excluído');
  window.actRedrawHook && window.actRedrawHook();
}

/* Cortar bloco (24/11): abre o corte de trechos só sobre o pedaço selecionado da sessão (cortar no cursor, mover alças,
   mandar cada parte para uma tarefa). */
function corteDoTrecho(entryId, a, b) {
  const e = db.get('tempo_time_entries', entryId); if (!e || typeof openCorte !== 'function') return;
  const f0 = Math.floor(a / CORTE_MIN) * CORTE_MIN; const key = typeof corteKeyOf === 'function' ? corteKeyOf(e) : null;
  const inicial = (e.segments || []).filter(sg => sg.s).map(sg => ({ s: Math.max(a, new Date(sg.s).getTime()), e: Math.min(b, sg.e ? new Date(sg.e).getTime() : Date.now()) }))
    .filter(x => x.e > x.s).map(x => ({ a: (x.s - f0) / CORTE_MIN, b: (x.e - f0) / CORTE_MIN, task: key })).filter(x => x.b - x.a >= 1);
  openCorte({ from: a, to: b, origemId: e.id, titulo: `Cortar bloco · ${fmtTime(new Date(a).toISOString())}–${fmtTime(new Date(b).toISOString())}`, inicial, tudo: true });
}

/* Menu que abre ao soltar a seleção: Zoom, Transferir, Cortar (uma sessão só), Alterar tipo ou Excluir. */
function openRangeMenu(entryId, a, b, x, y) { return openRangeMenuP([{ e: entryId, a, b }], x, y); }
function openRangeMenuP(P, x, y) {
  document.getElementById('rg-menu')?.remove();
  const m = document.createElement('div');
  m.id = 'rg-menu';
  m.style.cssText = `position:fixed;left:${Math.max(8, Math.min(x, innerWidth - 260))}px;top:${Math.max(8, Math.min(y + 8, innerHeight - 240))}px;z-index:10000;background:var(--surface);border:1px solid var(--line);border-radius:12px;box-shadow:0 10px 30px rgba(0,0,0,.2);padding:6px;min-width:240px;display:flex;flex-direction:column;gap:2px`;
  const items = [['zoom', 'Zoom'], ['move', 'Transferir para outra tarefa'], ...(P.length === 1 ? [['cut', 'Cortar bloco (dividir este trecho)']] : []), ['type', 'Alterar tipo de atividade'], ['del', 'Excluir']];
  m.innerHTML = `<div class="small muted" style="padding:4px 10px 6px">${rgIntervalo(P)} · ${fmtDur(rgTotal(P))}</div>`
    + items.map(([k, l]) => `<button type="button" class="btn ghost" data-rg="${k}" style="justify-content:flex-start;width:100%;${k === 'del' ? 'color:var(--danger)' : ''}">${l}</button>`).join('');
  document.body.appendChild(m);
  const close = () => { m.remove(); document.removeEventListener('mousedown', outside, true); };
  const outside = (ev) => { if (!m.contains(ev.target)) close(); };
  setTimeout(() => document.addEventListener('mousedown', outside, true), 0);
  m.addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-rg]'); if (!btn) return;
    close();
    const k = btn.dataset.rg, one = P[0];
    if (k === 'zoom') { if (P.length === 1) openRangeZoom(one.e, one.a, one.b); else openZoomOf(P.map(z => db.get('tempo_time_entries', z.e)).filter(Boolean), Math.min(...P.map(z => z.a)), Math.max(...P.map(z => z.b))); }
    else if (k === 'move') openRangeModalP(P);
    else if (k === 'cut') corteDoTrecho(one.e, one.a, one.b);
    else if (k === 'type') openRangeTypeP(P);
    else if (k === 'del') openRangeDeleteP(P);
  });
}

/* Arrastar sobre a faixa de atividade cria a seleção; soltar o mouse abre o menu de ações. */
let actDrag = null;
const actStripX = (strip, ev) => { const r = strip.getBoundingClientRect(); return Math.min(1, Math.max(0, (ev.clientX - r.left) / (r.width || 1))); };
document.addEventListener('mousedown', (ev) => {
  if (typeof ACT_SEL !== 'undefined' && ACT_SEL) return;   // marcando trechos de um programa: o arraste é dessa marcação
  const strip = ev.target.closest?.('.res-strip[data-slices], .res-fstrip[data-slices], .res-strip-agl, .act-strip[data-ent], .day-strip[data-report]'); if (!strip || ev.button !== 0) return;
  // V3.04.83: faixa em Aglomerar/Corrido não tem escala de tempo; avisa em vez de não fazer nada
  if (strip.matches('.res-strip-agl')) { if (typeof toast === 'function') toast('Para marcar um trecho, use o modo Cronológico.'); return; }
  // V3.05.35: as faixas do Resumo (com fatias por sessão) também são .act-strip e não têm data-t0; o aviso é só para as outras
  if (strip.matches('.act-strip') && !strip.dataset.t0 && !strip.dataset.slices) { if (typeof toast === 'function') toast('Para marcar um trecho, desligue Aglomerar e Corrido.'); return; }
  const x = actStripX(strip, ev);
  actDrag = { strip, x0: x, x1: x, moved: false, sel: strip.dataset.ent ? `.act-strip[data-ent="${strip.dataset.ent}"][data-mode="${strip.dataset.mode || ''}"]` : null };
  ev.preventDefault();

});
document.addEventListener('mousemove', (ev) => {
  if (!actDrag) return;
  if (!actDrag.strip.isConnected && actDrag.sel) { const n = document.querySelector(actDrag.sel); if (n) actDrag.strip = n; }   // a janela redesenhou a faixa no meio do arraste
  actDrag.x1 = actStripX(actDrag.strip, ev);
  if (Math.abs(actDrag.x1 - actDrag.x0) > 0.003) actDrag.moved = true;
  let sel = actDrag.strip.querySelector('.act-sel');
  if (!sel) {
    sel = document.createElement('div'); sel.className = 'act-sel';
    sel.style.cssText = 'position:absolute;top:-3px;bottom:-3px;background:rgba(37,99,235,.18);border:1px solid #2563EB;border-radius:3px;pointer-events:none;z-index:3';
    actDrag.strip.appendChild(sel);
  }
  const lo = Math.min(actDrag.x0, actDrag.x1), hi = Math.max(actDrag.x0, actDrag.x1);
  sel.style.left = (lo * 100) + '%'; sel.style.width = ((hi - lo) * 100) + '%';
});
document.addEventListener('mouseup', (ev) => {
  if (!actDrag) return;
  const d = actDrag; actDrag = null;
  if (!d.strip.isConnected && d.sel) { const n = document.querySelector(d.sel); if (n) d.strip = n; }
  document.querySelectorAll('.act-sel').forEach(x => x.remove());
  if (d.moved) window.__rgArrastou = Date.now();
  if (!d.moved) return;
  const lo = Math.min(d.x0, d.x1), hi = Math.max(d.x0, d.x1);
  const t0 = Number(d.strip.dataset.t0), span = Number(d.strip.dataset.span);
  const a = t0 + lo * span, b = t0 + hi * span;
  if (b - a < 60000) return;   // seleção menor que 1 minuto não vale
  if (d.strip.dataset.slices) {   // resumo cronológico (Programas ou Arquivo / site): a seleção pode atravessar várias sessões (fatias)
    const sl = JSON.parse(d.strip.dataset.slices);
    const lp = lo * 100, hp = hi * 100;
    const pedacos = [];
    sl.forEach(f => {
      const ol = Math.max(lp, f.l), oh = Math.min(hp, f.l + f.w); if (oh <= ol || !f.w) return;
      const sa = f.st + (ol - f.l) / f.w * f.span, sb = f.st + (oh - f.l) / f.w * f.span;
      if (!db.get('tempo_time_entries', f.e)) return;
      pedacos.push({ e: f.e, a: sa, b: sb });
    });
    // encostar de leve na sessão vizinha (menos de 1 min) não puxa um bloco dela
    const P = (pedacos.length > 1 ? pedacos.filter(x => x.b - x.a >= 60000) : pedacos)
      .map(x => { const [ea, eb] = expandRange(x.e, x.a, x.b); return { e: x.e, a: ea, b: eb }; });   // blocos inteiros, nunca cortados
    if (!P.length || P.reduce((t, x) => t + (x.b - x.a), 0) < 60000) return;
    return openRangeMenuP(P, ev.clientX, ev.clientY);
  }
  if (d.strip.dataset.report) {   // relatório do dia: arrastar faz zoom direto
    const ents = (d.strip.dataset.ents || '').split(',').map(id => db.get('tempo_time_entries', id)).filter(Boolean);
    return openZoomOf(ents, a, b);
  }
  const entryId = d.strip.dataset.ent;
  const [ea, eb] = expandRange(entryId, a, b);   // blocos inteiros, nunca cortados
  openRangeMenu(entryId, ea, eb, ev.clientX, ev.clientY);
});

/* V3.04.83: o clique que termina um arraste de seleção não abre o menu do programa por cima do menu do trecho */
document.addEventListener('click', (ev) => { if (window.__rgArrastou && Date.now() - window.__rgArrastou < 400 && ev.target.closest?.('.act-strip, .res-strip, .res-fstrip, .day-strip')) { ev.stopPropagation(); ev.preventDefault(); } }, true);
