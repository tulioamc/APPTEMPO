/* =====================================================================
   EDITOR DE FLUXO (nós)
   Cada tarefa é um nó. Arraste pelo cabeçalho para mover.
   Arraste da porta da direita (libera) até a porta da esquerda de outra
   tarefa (depende de) para criar a ligação. Clique numa linha para remover.
   O custo de terceiro, quando preenchido, vira um lançamento de despesa
   ligado ao projeto e à tarefa (entra no orçamento do projeto).
   ===================================================================== */
const FN_W = 200; let FN_H = 122;   // a altura da etapa muda: sem Responsável 122; com Responsável 149 (veja flowMostraResp)
/* Deadline vira um quadro em volta das etapas dele (V3.03.64, Figma "Fluxo de nós com deadline") */
const FC_PAD = 21, FC_HEAD = 70, FC_GAP = 33, FC_BOT = 21;
const FC_MINW = 480;   // largura mínima do quadro: o cabeçalho (nome + Entregue em/Prevista para + Deadline) precisa caber inteiro
const FC_TOP = FC_HEAD + FC_GAP;   // espaço entre o topo do quadro e a primeira etapa

/* Quais etapas pertencem a cada deadline: as mesmas da lista de tarefas. { porTarefa: {tid: entrega}, ents: [{ e, ids }] } */
function flowGrupos(pid, tasks) {
  const das = projEntregaDasTarefas(pid); const ids = new Set(tasks.map(t => t.id)); const porTarefa = {}; const ents = [];
  projSequencia(pid).forEach(x => {
    if (x.tipo !== 'entrega') return;
    const g = tasks.filter(t => das[t.id] && das[t.id].id === x.e.id && t.tipo !== 'reuniao' && ids.has(t.id)).map(t => t.id);
    if (!g.length) return;
    g.forEach(id => { porTarefa[id] = x.e; }); ents.push({ e: x.e, ids: g });
  });
  return { porTarefa, ents };
}
/* Retângulo do quadro do deadline a partir das posições das etapas dele. */
function flowRectGrupo(ids, pos) {
  const xs = ids.map(i => pos[i]).filter(Boolean); if (!xs.length) return null;
  const l = Math.min(...xs.map(a => a.x)) - FC_PAD, t = Math.min(...xs.map(a => a.y)) - FC_TOP;
  return { x: l, y: t, w: Math.max(FC_MINW, Math.max(...xs.map(a => a.x)) + FN_W + FC_PAD - l), h: Math.max(...xs.map(a => a.y)) + FN_H + FC_BOT - t };
}
/* Informações do cabeçalho do quadro: fechado (tudo concluído) mostra "Entregue em", aberto "Prevista para". */
function flowInfoEntrega(pid, e, ids) {
  const tks = ids.map(i => db.get('tempo_tasks', i)).filter(t => t && statusCat(t.status_id) !== 'cancelled');
  const fechada = tks.length > 0 && tks.every(t => statusCat(t.status_id) === 'done');
  let quando = '—';
  if (fechada) { const f = tks.map(t => tkConcluidaEm(t)).filter(Boolean).sort((a, b) => a - b).pop(); quando = f ? tkDHora(f) : '—'; }
  else { const fila = typeof tkFila === 'function' ? tkFila(pid) : {}; const f = tks.map(t => fila[t.id]?.fim).filter(Boolean).sort((a, b) => a - b).pop(); quando = f ? tkDHora(f) : '—'; }
  return { fechada, rot: fechada ? 'Entregue em' : 'Prevista para', quando, deadline: e.dia ? pdDataHora(e.dia, e.hora || '') : '—' };
}

function flowTasks(pid) { return db.where('tempo_tasks', t => t.project_id === pid && !t.parent_id).sort((a, b) => (a.order ?? 0) - (b.order ?? 0)); }

/* Posição: a salva; sem ela, em colunas por profundidade no fluxo, um bloco por deadline (soltas primeiro). */
function flowPositions(tasks, porTarefa = {}, ignorarSalvas = false) {
  const byId = Object.fromEntries(tasks.map(t => [t.id, t]));
  const depth = {};
  const d = (t, stack = new Set()) => {
    if (depth[t.id] !== undefined) return depth[t.id];
    if (stack.has(t.id)) return 0;
    stack.add(t.id);
    const deps = (Array.isArray(t?.depends_on) ? t.depends_on : []).map(x => byId[x]).filter(Boolean);
    depth[t.id] = deps.length ? Math.max(...deps.map(x => d(x, stack))) + 1 : 0;
    return depth[t.id];
  };
  tasks.forEach(t => d(t));
  const out = {}; const chaves = []; tasks.forEach(t => { const k = porTarefa[t.id]?.id || '_solta'; if (!chaves.includes(k)) chaves.push(k); });
  chaves.sort((a, b) => (a === '_solta' ? -1 : 0) - (b === '_solta' ? -1 : 0));
  let y0 = 36;
  chaves.forEach(k => {
    const doGrupo = tasks.filter(t => (porTarefa[t.id]?.id || '_solta') === k); const group = k !== '_solta'; const used = {}; let linhas = 0;
    doGrupo.forEach(t => {
      const col = depth[t.id]; used[col] = (used[col] || 0) + 1; linhas = Math.max(linhas, used[col]);
      if (!ignorarSalvas && t.pos && typeof t.pos.x === 'number') { out[t.id] = { x: t.pos.x, y: t.pos.y }; return; }
      out[t.id] = { x: 36 + (group ? FC_PAD : 0) + col * (FN_W + 70), y: y0 + (group ? FC_TOP : 0) + (used[col] - 1) * (FN_H + 28) };
    });
    y0 += (group ? FC_TOP + FC_BOT : 0) + Math.max(1, linhas) * (FN_H + 28) + 20;
  });
  return out;
}

/* A tarefa "from" já depende (direta ou indiretamente) de "to"? Serve para barrar ciclos. */
function dependsOnChain(from, to, tasks) {
  const byId = Object.fromEntries(tasks.map(t => [t.id, t]));
  const seen = new Set(); const stack = [from];
  while (stack.length) {
    const id = stack.pop(); if (seen.has(id)) continue; seen.add(id);
    if (id === to) return true;
    (Array.isArray(byId[id]?.depends_on) ? byId[id]?.depends_on : []).forEach(x => stack.push(x));
  }
  return false;
}

function flowCostOf(taskId) {
  const e = db.where('tempo_expenses', x => x.task_id === taskId)[0];
  return e ? e : null;
}
function flowProjectCost(pid) {
  return db.where('tempo_expenses', x => x.project_id === pid).reduce((s, x) => s + (Number(x.amount) || 0), 0);
}

/* Zoom do quadro (1/12): pinça do trackpad ou alt+rolagem dá zoom; espaço + arrastar move o quadro (como no Illustrator). */
let FLOW_S = 1;
const FLOW_SEL = new Set();   // V3.04.83: etapas selecionadas (Shift + clique ou arrastar uma área no vazio); arrastar uma move todas
const FLOW_MIN = 0.3, FLOW_MAX = 2.5;
/* Responsável só aparece quando alguma etapa do fluxo é de outra pessoa; aí aparece em todas (Túlio ou o nome do outro). */
const flowMostraResp = (tasks) => tasks.some(t => !souEu(t.owner));
function flowHTML(pid) {
  const p = db.get('tempo_projects', pid);
  const tasks = flowTasks(pid);
  const mostraResp = flowMostraResp(tasks); FN_H = mostraResp ? 149 : 122;
  const gr = flowGrupos(pid, tasks);
  let pos = flowPositions(tasks, gr.porTarefa);
  { /* quadros de deadline que se sobrepõem (posições antigas, de antes dos quadros): refaz o arranjo uma vez e guarda */
    const rs = gr.ents.map(g => flowRectGrupo(g.ids, pos)).filter(Boolean);
    const bate = rs.some((a, i) => rs.some((b, j) => j > i && a.x < b.x + b.w - 2 && b.x < a.x + a.w - 2 && a.y < b.y + b.h - 2 && b.y < a.y + a.h - 2));
    if (bate) { pos = flowPositions(tasks, gr.porTarefa, true); tasks.forEach(t => { if (pos[t.id]) db.update('tempo_tasks', t.id, { pos: { x: pos[t.id].x, y: pos[t.id].y } }, true); }); }
  }
  { /* o quadro do deadline cresce para cima e para os lados: se alguma etapa está perto demais da borda, desloca o conjunto só na tela */
    const gs = gr.ents.map(g => flowRectGrupo(g.ids, pos)).filter(Boolean);
    const mx = Math.min(0, ...gs.map(r => r.x - 10)), my = Math.min(0, ...gs.map(r => r.y - 10));
    if (mx < 0 || my < 0) Object.values(pos).forEach(q => { q.x -= mx; q.y -= my; });
  }
  const rects = gr.ents.map(g => ({ g, r: flowRectGrupo(g.ids, pos) })).filter(x => x.r);
  const W = Math.max(900, ...tasks.map(t => pos[t.id].x + FN_W + 60), ...rects.map(x => x.r.x + x.r.w + 40));
  const H = Math.max(520, ...tasks.map(t => pos[t.id].y + FN_H + 60), ...rects.map(x => x.r.y + x.r.h + 40));
  const tick = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 12.4l3.4 3.4L17 8.6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const conts = rects.map(({ g, r }) => { const inf = flowInfoEntrega(pid, g.e, g.ids);
    return `<div class="fcont${inf.fechada ? ' ok' : ''}" data-fcont="${g.e.id}" style="left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px">
      <div class="fcont-h" data-fcdrag="${g.e.id}" data-tip="Arraste para mover o deadline com todas as etapas dele"><span class="fcont-nome"><span class="fcont-ck">${inf.fechada ? tick : ''}</span><span class="fcont-t">${esc(g.e.nome || 'ENTREGA')}</span></span>
      <span class="fcont-i"><b>${inf.rot}</b><span>${esc(inf.quando)}</span></span><span class="fcont-i"><b>Deadline</b><span>${esc(inf.deadline)}</span></span></div></div>`; }).join('');
  const nodes = tasks.map(t => {
    const ps = pos[t.id];
    const deps = (Array.isArray(t?.depends_on) ? t.depends_on : []).filter(d => tasks.some(x => x.id === d));
    const feita = statusCat(t.status_id) === 'done'; const grp = gr.porTarefa[t.id];
    return `<div class="fnode${feita ? ' done' : ''}${FLOW_SEL.has(t.id) ? ' fsel' : ''}" data-fid="${t.id}"${grp ? ` data-fgrp="${grp.id}"` : ''} style="left:${ps.x}px;top:${ps.y}px;width:${FN_W}px;height:${FN_H}px">
      <div class="fnode-h" data-fdrag="${t.id}"><button type="button" class="fnode-ck" data-fck="${t.id}" aria-label="${feita ? 'Reabrir etapa' : 'Concluir etapa'}" data-tip="${feita ? 'Reabrir a etapa' : 'Marcar a etapa como concluída'}">${feita ? tick : ''}</button><span class="fnode-name">${esc(t.name)}</span><button type="button" class="fnode-x" data-fdel="${t.id}" aria-label="Remover etapa" data-tip="Remover etapa do fluxo">×</button></div>
      <div class="fnode-b">
        <input class="fpill" value="${esc(t.name)}" data-fname="${t.id}" aria-label="Nome da etapa" placeholder="Nome">
        <label class="frow"><span>Deadline</span><input class="fpill" type="date" value="${esc(t.deadline || '')}" data-fdead="${t.id}" aria-label="Deadline desta etapa" data-tip="Data de entrega desta etapa"></label>
        ${mostraResp ? `<label class="frow"><span>Responsável</span><input class="fpill" value="${esc(t.owner || 'Túlio')}" data-fowner="${t.id}" aria-label="Responsável" placeholder="Túlio" data-tip="Quem faz esta etapa. Vazio = Túlio"></label>` : ''}
        <span class="fdeps">${deps.length ? 'depende de ' + deps.length : 'sem dependências'}</span>
      </div>
      <span class="fport fin" data-fin="${t.id}" data-tip="Solte aqui para esta etapa depender da outra" aria-label="Entrada"></span>
      <span class="fport fout" data-fout="${t.id}" data-tip="Arraste daqui para liberar outra etapa" aria-label="Saída"></span>
    </div>`;
  }).join('');
  const edges = tasks.flatMap(t => (Array.isArray(t?.depends_on) ? t.depends_on : []).filter(d => tasks.some(x => x.id === d)).map(d => {
    const a = pos[d], b = pos[t.id];
    return `<path class="fhit" data-edge data-from="${d}" data-to="${t.id}" d="${edgePath(a, b)}"></path><path class="fedge" d="${edgePath(a, b)}"></path>`;
  })).join('');
  return `<div class="dh"><div class="grow"><span class="small muted">Fluxo de ${esc(p?.name || '')}</span><h2 style="margin-top:2px">Etapas e ligações</h2></div>
    ${tasks.length ? '' : `<button class="btn sm" data-fnew="preset">Pré-montado (vídeo)</button>`}
    <button class="btn sm" data-fnew="blank">${icon('plus')} Etapa</button>
    <button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div>
  <div class="db">
    <div class="row small muted" style="gap:14px;flex-wrap:wrap;margin-bottom:8px"><span>Arraste pelo cabeçalho para mover. Porta direita → porta esquerda de outra etapa liga; soltar a ligação num espaço vazio cria uma etapa nova já ligada. Clique numa linha para remover a ligação. Zoom: pinça ou alt + rolagem. Espaço + arrastar move o quadro. Shift + clique ou arrastar no vazio seleciona várias etapas; arrastar uma selecionada move todas.</span></div>
    <div class="flow-view" data-flow-view><div class="flow-sizer" data-fw="${W}" data-fh="${H}" style="width:${W * FLOW_S}px;height:${H * FLOW_S}px">
    <div class="flow-canvas" id="flow-canvas" style="width:${W}px;height:${H}px;transform:scale(${FLOW_S})">
      ${conts}<svg class="flow-svg" width="${W}" height="${H}" aria-hidden="true">${edges}<path class="fedge fedge-tmp" d="" style="display:none"></path></svg>
      ${nodes || '<div class="empty small" style="padding:40px">Nenhuma etapa. Use “Pré-montado (vídeo)” ou “+ Etapa”.</div>'}
    </div></div></div>
  </div>`;
}

function edgePath(a, b) {
  const x1 = a.x + FN_W, y1 = a.y + FN_H / 2, x2 = b.x, y2 = b.y + FN_H / 2;
  const dx = Math.max(40, Math.abs(x2 - x1) / 2);
  return `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}`;
}

function openFlowEditor(pid) {
  const ly = openLayer({
    wide: true,
    render: () => flowHTML(pid),
    onMount: (l) => bindFlow(l, pid),
    onClose: () => { FLOW_S = 1; FLOW_SEL.clear(); }
  });
  return ly;
}
/* Zoom em volta do ponto (cx, cy) da tela, sem refazer o quadro. */
function flowZoom(box, novo, cx, cy) {
  const view = box.querySelector('[data-flow-view]'), sizer = box.querySelector('.flow-sizer'), canvas = box.querySelector('#flow-canvas'); if (!view || !sizer || !canvas) return;
  const s0 = FLOW_S, s1 = Math.min(FLOW_MAX, Math.max(FLOW_MIN, novo)); if (Math.abs(s1 - s0) < 0.001) return;
  const r = view.getBoundingClientRect(), ox = cx - r.left, oy = cy - r.top;
  const px = (ox + view.scrollLeft) / s0, py = (oy + view.scrollTop) / s0;
  FLOW_S = s1;
  canvas.style.transform = `scale(${s1})`;
  sizer.style.width = (Number(sizer.dataset.fw) * s1) + 'px'; sizer.style.height = (Number(sizer.dataset.fh) * s1) + 'px';
  view.scrollLeft = px * s1 - ox; view.scrollTop = py * s1 - oy;
}

/* Redesenha só as linhas enquanto arrasta, lendo a posição atual dos nós. */
function redrawEdges(box, pid, tmp) {
  const canvas = box.querySelector('#flow-canvas'); if (!canvas) return;
  const pos = {};
  canvas.querySelectorAll('.fnode').forEach(n => { pos[n.dataset.fid] = { x: parseFloat(n.style.left) || 0, y: parseFloat(n.style.top) || 0 }; });
  canvas.querySelectorAll('.fcont').forEach(c => {
    const ids = [...canvas.querySelectorAll(`.fnode[data-fgrp="${c.dataset.fcont}"]`)].map(n => n.dataset.fid); const r = flowRectGrupo(ids, pos); if (!r) return;
    c.style.left = r.x + 'px'; c.style.top = r.y + 'px'; c.style.width = r.w + 'px'; c.style.height = r.h + 'px';
  });
  const tasks = flowTasks(pid);
  canvas.querySelectorAll('path[data-edge]').forEach(p => p.remove());
  canvas.querySelectorAll('path.fedge:not(.fedge-tmp)').forEach(p => p.remove());
  const svg = canvas.querySelector('svg');
  let html = '';
  tasks.forEach(t => (Array.isArray(t?.depends_on) ? t.depends_on : []).forEach(d => {
    if (!pos[d] || !pos[t.id]) return;
    const dd = edgePath(pos[d], pos[t.id]);
    html += `<path class="fhit" data-edge data-from="${d}" data-to="${t.id}" d="${dd}"></path><path class="fedge" d="${dd}"></path>`;
  }));
  svg.insertAdjacentHTML('afterbegin', html);
  if (tmp) {
    const tp = svg.querySelector('.fedge-tmp');
    tp.style.display = ''; tp.setAttribute('d', edgePath(pos[tmp.from], tmp.to));
  }
}

function bindFlow(ly, pid) {
  const box = ly.box;
  if (box._flowBound) return; box._flowBound = true;
  let drag = null;
  const emCampo = (t) => t && t.closest && t.closest('input,textarea,select,[contenteditable]');
  let espaco = false;
  const onKeyDown = (e) => { if (e.key === 'Escape' && FLOW_SEL.size && document.body.contains(box)) { FLOW_SEL.clear(); box.querySelectorAll('.fnode.fsel').forEach(n => n.classList.remove('fsel')); } if (e.code === 'Space' && !emCampo(e.target) && document.body.contains(box)) { espaco = true; box.querySelector('[data-flow-view]')?.classList.add('pan'); e.preventDefault(); } };
  const onKeyUp = (e) => { if (e.code === 'Space') { espaco = false; box.querySelector('[data-flow-view]')?.classList.remove('pan'); } };
  document.addEventListener('keydown', onKeyDown); document.addEventListener('keyup', onKeyUp);
  const antesFechar = ly.onClose;
  ly.onClose = () => { document.removeEventListener('keydown', onKeyDown); document.removeEventListener('keyup', onKeyUp); antesFechar && antesFechar(); };
  box.addEventListener('wheel', (e) => {
    if (!(e.ctrlKey || e.altKey) || !e.target.closest('[data-flow-view]')) return;
    e.preventDefault();
    flowZoom(box, FLOW_S * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.003)), e.clientX, e.clientY);
  }, { passive: false });
  /* pinça no Safari/app do Mac (não manda wheel com ctrl) */
  let g0 = 1;
  box.addEventListener('gesturestart', (e) => { if (!e.target.closest('[data-flow-view]')) return; e.preventDefault(); g0 = FLOW_S; });
  box.addEventListener('gesturechange', (e) => { if (!e.target.closest('[data-flow-view]')) return; e.preventDefault(); flowZoom(box, g0 * e.scale, e.clientX, e.clientY); });

  box.addEventListener('pointerdown', (e) => {
    const view = box.querySelector('[data-flow-view]');
    if (espaco && view && e.target.closest('[data-flow-view]')) {
      const sx = e.clientX, sy = e.clientY, l0 = view.scrollLeft, t0 = view.scrollTop;
      const mv = (ev) => { view.scrollLeft = l0 - (ev.clientX - sx); view.scrollTop = t0 - (ev.clientY - sy); };
      window.addEventListener('pointermove', mv);
      window.addEventListener('pointerup', () => window.removeEventListener('pointermove', mv), { once: true });
      e.preventDefault(); return;
    }
    const out = e.target.closest('[data-fout]');
    const head = e.target.closest('[data-fdrag]');
    const gHead = e.target.closest('[data-fcdrag]');
    if (gHead) {
      const nos = [...box.querySelectorAll(`.fnode[data-fgrp="${gHead.dataset.fcdrag}"]`)];
      drag = { mode: 'moveG', sx: e.clientX, sy: e.clientY, nos: nos.map(el => ({ el, ox: parseFloat(el.style.left) || 0, oy: parseFloat(el.style.top) || 0 })), moved: false };
    } else if (out) {
      drag = { mode: 'link', from: out.dataset.fout };
      e.preventDefault();
    } else if (e.shiftKey && e.target.closest('.fnode') && !e.target.closest('input,button,select,textarea,[data-fout],[data-fin]')) {
      // Shift + clique numa etapa: entra ou sai da seleção
      const n = e.target.closest('.fnode'); const id = n.dataset.fid;
      if (FLOW_SEL.has(id)) FLOW_SEL.delete(id); else FLOW_SEL.add(id);
      n.classList.toggle('fsel', FLOW_SEL.has(id)); e.preventDefault(); return;
    } else if (head && !e.target.closest('input,button')) {
      const n = head.closest('.fnode');
      if (FLOW_SEL.has(n.dataset.fid) && FLOW_SEL.size > 1) {   // arrastar uma etapa selecionada move todas as selecionadas
        const nos = [...FLOW_SEL].map(id => box.querySelector(`.fnode[data-fid="${id}"]`)).filter(Boolean);
        drag = { mode: 'moveG', sx: e.clientX, sy: e.clientY, nos: nos.map(el => ({ el, ox: parseFloat(el.style.left) || 0, oy: parseFloat(el.style.top) || 0 })), moved: false, livre: true };
      } else {
        if (FLOW_SEL.size && !FLOW_SEL.has(n.dataset.fid)) { FLOW_SEL.clear(); box.querySelectorAll('.fnode.fsel').forEach(x => x.classList.remove('fsel')); }
        drag = { mode: 'move', id: n.dataset.fid, sx: e.clientX, sy: e.clientY, ox: parseFloat(n.style.left) || 0, oy: parseFloat(n.style.top) || 0, el: n, moved: false };
      }
    } else if (view && e.target.closest('[data-flow-view]') && !e.target.closest('.fnode,.fcont-h,[data-edge],button,input,select,textarea') && e.button === 0) {
      // arrastar no vazio: retângulo de seleção; toda etapa que ele tocar fica selecionada (com Shift, soma à seleção)
      const canvas = box.querySelector('#flow-canvas'); const c0 = canvas.getBoundingClientRect();
      const p0 = { x: (e.clientX - c0.left) / FLOW_S, y: (e.clientY - c0.top) / FLOW_S };
      const base = e.shiftKey ? new Set(FLOW_SEL) : new Set();
      const ret = document.createElement('div'); ret.className = 'flow-marq'; canvas.appendChild(ret);
      let mexeu = false;
      const mv = (ev) => {
        const c = canvas.getBoundingClientRect(); const p1 = { x: (ev.clientX - c.left) / FLOW_S, y: (ev.clientY - c.top) / FLOW_S };
        const x = Math.min(p0.x, p1.x), y = Math.min(p0.y, p1.y), w = Math.abs(p1.x - p0.x), h = Math.abs(p1.y - p0.y);
        if (w + h > 4) mexeu = true;
        Object.assign(ret.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
        FLOW_SEL.clear(); base.forEach(id => FLOW_SEL.add(id));
        canvas.querySelectorAll('.fnode').forEach(n => {
          const nx = parseFloat(n.style.left) || 0, ny = parseFloat(n.style.top) || 0, nw = n.offsetWidth, nh = n.offsetHeight;
          if (mexeu && nx < x + w && nx + nw > x && ny < y + h && ny + nh > y) FLOW_SEL.add(n.dataset.fid);
          n.classList.toggle('fsel', FLOW_SEL.has(n.dataset.fid));
        });
      };
      const up = () => { window.removeEventListener('pointermove', mv); ret.remove(); if (!mexeu && !e.shiftKey) { FLOW_SEL.clear(); canvas.querySelectorAll('.fnode.fsel').forEach(n => n.classList.remove('fsel')); } };
      window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up, { once: true });
      e.preventDefault(); return;
    } else return;
    const onMove = (ev) => {
      if (!drag) return;
      if (drag.mode === 'move') {
        const dx = (ev.clientX - drag.sx) / FLOW_S, dy = (ev.clientY - drag.sy) / FLOW_S;
        if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
        const emG = !!drag.el.dataset.fgrp;
        drag.el.style.left = Math.max(emG ? FC_PAD : 0, drag.ox + dx) + 'px';
        drag.el.style.top = Math.max(emG ? FC_TOP : 0, drag.oy + dy) + 'px';
        redrawEdges(box, pid);
      } else if (drag.mode === 'moveG') {
        let dx = (ev.clientX - drag.sx) / FLOW_S, dy = (ev.clientY - drag.sy) / FLOW_S;
        if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
        if (drag.livre) { dx = Math.max(dx, -Math.min(...drag.nos.map(n => n.ox))); dy = Math.max(dy, -Math.min(...drag.nos.map(n => n.oy))); }
        else { dx = Math.max(dx, FC_PAD - Math.min(...drag.nos.map(n => n.ox))); dy = Math.max(dy, FC_TOP - Math.min(...drag.nos.map(n => n.oy))); }
        drag.nos.forEach(n => { n.el.style.left = (n.ox + dx) + 'px'; n.el.style.top = (n.oy + dy) + 'px'; });
        redrawEdges(box, pid);
      } else {
        const c = box.querySelector('#flow-canvas').getBoundingClientRect();
        const to = { x: (ev.clientX - c.left) / FLOW_S, y: (ev.clientY - c.top) / FLOW_S };
        const fromEl = box.querySelector(`.fnode[data-fid="${drag.from}"]`);
        const fx = (parseFloat(fromEl.style.left) || 0) + FN_W, fy = (parseFloat(fromEl.style.top) || 0) + FN_H / 2;
        redrawEdges(box, pid, { from: drag.from, to: { x: to.x, y: to.y } });
        const tp = box.querySelector('.fedge-tmp');
        if (tp) tp.setAttribute('d', `M${fx},${fy} C${fx + 60},${fy} ${to.x - 60},${to.y} ${to.x},${to.y}`);
      }
    };
    const onUp = (ev) => {
      window.removeEventListener('pointermove', onMove);
      const d = drag; drag = null;
      if (!d) return;
      if (d.mode === 'moveG') {
        if (!d.moved) return;
        d.nos.forEach(n => db.update('tempo_tasks', n.el.dataset.fid, { pos: { x: parseFloat(n.el.style.left) || 0, y: parseFloat(n.el.style.top) || 0 } }, true));
        db.emit(); ly.refresh();
      } else if (d.mode === 'move') {
        if (!d.moved) return;
        const x = parseFloat(d.el.style.left) || 0, y = parseFloat(d.el.style.top) || 0;
        db.update('tempo_tasks', d.id, { pos: { x, y } }, true);
        db.emit(); ly.refresh();
      } else {
        const alvoEl = document.elementFromPoint(ev.clientX, ev.clientY);
        const target = alvoEl?.closest('[data-fin]') || alvoEl?.closest('.fnode');
        const tid = target?.dataset.fin || target?.dataset.fid;
        const noQuadro = !!alvoEl?.closest('#flow-canvas');
        if (!tid && noQuadro) {
          // soltou num espaço vazio: cria uma etapa nova já ligada à de origem
          const c = box.querySelector('#flow-canvas').getBoundingClientRect();
          const x = Math.max(0, (ev.clientX - c.left) / FLOW_S), y = Math.max(0, (ev.clientY - c.top) / FLOW_S - FN_H / 2);
          const todo = db.where('tempo_status_options', s => s.kind === 'work' && s.category === 'todo')[0];
          db.insert('tempo_tasks', { project_id: pid, parent_id: null, name: 'Nova etapa', status_id: todo?.id || null, status_inherited: false, deadline: null, notes: '', order: flowTasks(pid).length, work_type_id: null, owner: null, depends_on: [d.from], pos: { x, y } }, true);
          db.emit(); ly.refresh(); toast('Etapa criada e ligada. Dê um nome a ela.');
          return;
        }
        if (tid && tid !== d.from) {
          const tasks = flowTasks(pid);
          const tt = tasks.find(t => t.id === tid);
          if (tt && (Array.isArray(tt?.depends_on) ? tt.depends_on : []).includes(d.from)) toast('Já está ligado');
          else if (dependsOnChain(d.from, tid, tasks)) toast('Essa ligação criaria um ciclo');
          else { db.update('tempo_tasks', tid, { depends_on: [...(Array.isArray(tt?.depends_on) ? tt.depends_on : []), d.from] }, true); db.emit(); }
        }
        ly.refresh();
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp, { once: true });
  });

  box.addEventListener('click', (e) => {
    const edge = e.target.closest('[data-edge]');
    if (edge) {
      const t = db.get('tempo_tasks', edge.dataset.to); if (!t) return;
      db.update('tempo_tasks', t.id, { depends_on: (Array.isArray(t?.depends_on) ? t.depends_on : []).filter(x => x !== edge.dataset.from) }, true);
      db.emit(); ly.refresh(); return;
    }
    const nw = e.target.closest('[data-fnew]');
    if (nw) {
      if (nw.dataset.fnew === 'preset') { openVideoFlowDialog(pid, () => ly.refresh()); return; }
      const todo = db.where('tempo_status_options', s => s.kind === 'work' && s.category === 'todo')[0];
      const n = flowTasks(pid).length;
      db.insert('tempo_tasks', { project_id: pid, parent_id: null, name: 'Nova etapa', status_id: todo?.id || null, status_inherited: false, deadline: null, notes: '', order: n, work_type_id: null, owner: null, depends_on: [], pos: { x: 36 + (n % 4) * (FN_W + 70), y: 36 + Math.floor(n / 4) * (FN_H + 40) } }, true);
      db.emit(); ly.refresh(); return;
    }
    const ck = e.target.closest('[data-fck]');
    if (ck) {
      const t = db.get('tempo_tasks', ck.dataset.fck); if (!t) return;
      const next = statusByCat('work', statusCat(t.status_id) === 'done' ? 'todo' : 'done'); if (!next) return;
      setTaskStatus(t, next.id); ly.refresh(); return;
    }
    const del = e.target.closest('[data-fdel]');
    if (del) {
      const t = db.get('tempo_tasks', del.dataset.fdel); if (!t) return;
      confirmBox({ title: 'Remover etapa?', body: `“${esc(t.name)}” sai do fluxo. As ligações dela são removidas; o custo de terceiro continua no financeiro, sem tarefa.`, ok: 'Remover', danger: true }).then(ok => {
        if (!ok) return;
        db.remove('tempo_tasks', t.id);
        flowTasks(pid).forEach(x => { if ((Array.isArray(x?.depends_on) ? x.depends_on : []).includes(t.id)) db.update('tempo_tasks', x.id, { depends_on: x.depends_on.filter(d => d !== t.id) }, true); });
        db.emit(); ly.refresh();
      });
    }
  });

  box.addEventListener('change', (e) => {
    const nm = e.target.closest('[data-fname]');
    if (nm) { const v = nm.value.trim(); if (v) { db.update('tempo_tasks', nm.dataset.fname, { name: v }, true); db.emit(); ly.refresh(); } return; }
    const ow = e.target.closest('[data-fowner]');
    if (ow) { db.update('tempo_tasks', ow.dataset.fowner, { owner: ow.value.trim() || null }, true); db.emit(); ly.refresh(); return; }
    const dl = e.target.closest('[data-fdead]');
    if (dl) { db.update('tempo_tasks', dl.dataset.fdead, { deadline: dl.value || null }, true); db.emit(); ly.refresh(); return; }
    const co = e.target.closest('[data-fcost]');
    if (co) {
      const tid = co.dataset.fcost; const t = db.get('tempo_tasks', tid); if (!t) return;
      const amt = co.value === '' ? null : Math.abs(Number(co.value));
      const ex = flowCostOf(tid);
      if (amt === null || amt === 0) { if (ex) db.remove('tempo_expenses', ex.id); }
      else if (ex) db.update('tempo_expenses', ex.id, { amount: amt, project_id: pid, name: t.name }, true);
      else db.insert('tempo_expenses', { month: ymd(new Date()).slice(0, 7), kind: 'out', name: t.name, cat: '', note: 'Terceiro (fluxo do projeto)', amount: amt, due_date: null, paid_on: null, status: EX_OPEN.out, inst_no: null, inst_total: null, order: db.where('tempo_expenses', x => x.month === ymd(new Date()).slice(0, 7)).length, project_id: pid, task_id: tid }, true);
      db.emit(); ly.refresh();
    }
  });
}
