/* =====================================================================
   TABELA GENÉRICA (estilo Notion)
   - arrastar o cabeçalho para reordenar colunas
   - arrastar a divisória vertical para mudar a largura
   - clicar na célula para editar (texto, data, valor, dropdown)
   - ordem, largura, colunas ocultas e ordenação ficam salvas por tabela
   ===================================================================== */
const TABLE_DEFS = {};
const TB_SEM_AGENCIA = ['projects', 'clients', 'quotes'];
function tableState(id, cols, defHidden = [], defSort = null) {
  if (!S.tables) S.tables = clone(db.setting('tables', {}) || {});
  const keys = Object.keys(cols);
  let t = S.tables[id];
  if (!t) t = S.tables[id] = { order: [...keys], hidden: [...defHidden], widths: {}, sorts: defSort ? [defSort] : [] };
  if (t.sort !== undefined && !t.sorts) { t.sorts = t.sort ? [t.sort] : []; delete t.sort; }
  if (!t.sorts) t.sorts = [];
  keys.forEach(k => { if (!t.order.includes(k)) { t.order.push(k); if (defHidden.includes(k)) t.hidden.push(k); } });
  t.order = t.order.filter(k => keys.includes(k));
  /* V3.05.76: a sigla da agência já está na pílula do cliente; a coluna Agência sai uma vez (volta em Colunas, e aí fica). */
  if (TB_SEM_AGENCIA.includes(id) && !t.semAg) { t.semAg = true; if (keys.includes('agency') && !t.hidden.includes('agency')) t.hidden.push('agency'); }
  /* V3.05.77 (Tulio): nova ordem das colunas de Clientes, aplicada uma vez por cima da ordem salva; depois vale o que ele arrastar. */
  /* V3.05.86 (Tulio): datas de Reembolsos com ano de 2 dígitos; as colunas encolhem uma vez, depois vale o que ele arrastar. */
  if (/^reimbR?$/.test(id) && !t.ano586) { t.ano586 = true; Object.entries({ date: 92, paid: 86, req_on: 82, refunded: 138 }).forEach(([k, w]) => { if (keys.includes(k)) t.widths[k] = Math.min(t.widths[k] || w, w); }); }
  if (id === 'clients' && !t.ord577) { t.ord577 = true; t.order = [...keys]; }
  return t;
}
const saveTables = () => db.setSetting('tables', clone(S.tables));

/* ---------- valores em R$ ---------- */
function moneyVal(el) { const d = (el.value || '').replace(/\D/g, ''); return d ? Number(d) / 100 : null; }
const moneyAttrs = (v) => `type="text" inputmode="numeric" autocomplete="off" data-money value="${v !== null && v !== undefined && v !== '' ? esc(fmtMoney(v)) : ''}"`;
document.addEventListener('input', (e) => {
  const el = e.target; if (!el.matches?.('[data-money]')) return;
  const d = el.value.replace(/\D/g, '').replace(/^0+/, '');
  el.value = d ? brl.format(Number(d) / 100) : '';
  try { el.setSelectionRange(el.value.length, el.value.length); } catch (err) {}
});

function gridTable({ id, cols, rows, rowAttrs = () => '', defHidden = [], defSort = null, sortable = true, footer = true, rowById, cls = '', group = null, widthRows = null, rowAfter = null, fixedW = false, checkCell = null }) {
  const t = tableState(id, cols, defHidden, defSort);
  // group: tabelas irmãs (ex.: Entradas e Saídas) dividem as larguras, para as colunas ficarem alinhadas
  const gid = group || id; const wt = group ? tableState(group, cols, defHidden, defSort) : t;
  TABLE_DEFS[id] = { cols, group, rowById: rowById || ((rid) => rows.find(r => r.id === rid)) };
  /* V3.04.31: tabelas irmãs (group) dividem também a ORDEM e as colunas visíveis: mexeu numa, mexe em todas */
  const vis = wt.order.filter(k => !wt.hidden.includes(k));
  let list = rows;
  // ordenação: até 3 critérios, na ordem em que foram escolhidos (o mais recente é o primeiro)
  const sorts = sortable ? t.sorts.filter(s => cols[s.key]?.sort) : [];
  if (sorts.length) list = [...rows].sort((a, b) => {
    for (const s of sorts) { const g = cols[s.key].sort; const x = g(a), y = g(b); const c = (x > y ? 1 : x < y ? -1 : 0); if (c) return c * s.dir; }
    return 0;
  });
  // largura padrão = conteúdo mais largo da coluna (sem espaço sobrando); notas/observações ficam com largura fixa
  const isLong = (k) => /note|obs|anota/i.test(k) || cols[k].long;
  const stripTxt = (h) => String(h ?? '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  const fitW = (k, src = list) => {
    const c = cols[k]; if (isLong(k)) return c.w || 240;
    let max = stripTxt(c.label).length * 8 + 40;
    for (const r of src) { try { const h = String(c.cell(r) ?? '').replace(/<button class="open-btn"[\s\S]*?<\/button>/, '');
      /* pílulas têm margem interna própria; o nome do cliente conta até o limite de 160px */
      const ps = [...h.matchAll(/<span class="tag tg([^"]*)"[^>]*>([^<]*)</g)];
      if (ps.length) { const n = ps.reduce((s, m) => s + (/abbr/.test(m[1]) ? 46 : Math.min(h.includes('class="ctag"') ? 160 : 260, stripTxt(m[2]).length * 8 + 24)), 0) + 18; if (n > max) max = n; continue; }
      const n = stripTxt(h).length * 7.4 + 26; if (n > max) max = n; } catch (e) {} }
    return Math.round(Math.max(60, Math.min(max, 360)));
  };
  // tabelas irmãs: a largura sai do conteúdo de todas as linhas do grupo (widthRows), não só desta tabela
  const W0 = (k) => (fixedW && cols[k].w) || wt.widths[k] || (cols[k].w && isLong(k) ? cols[k].w : fitW(k, widthRows && group ? widthRows : list));
  /* V3.05.76 (Tulio): o dinheiro sai sempre inteiro. Mesmo com a coluna estreitada à mão, ela não fica menor que o maior valor ou a soma. */
  const esc14 = (Number(db.setting('fontSize', 14)) || 14) / 14;
  const minW = {}; vis.forEach(k => { const c = cols[k]; if (!c.money) return; const n = (x) => stripTxt(x).length; let m = 0;
    list.forEach(r => { try { m = Math.max(m, n(c.cell(r)) * 8.1 + 18); } catch (e) {} });
    if (footer && c.val) { const s = list.reduce((a, r) => a + (c.val(r) || 0), 0); m = Math.max(m, n(c.fmt ? c.fmt(s) : fmtMoney0(s)) * 8.1 + 62); }
    minW[k] = Math.ceil(m * esc14); });
  const W = (k) => Math.max(W0(k), minW[k] || 0);
  const total = vis.reduce((s, k) => s + W(k), 0);
  const head = vis.map(k => { const c = cols[k]; const si = sorts.findIndex(x => x.key === k); const s = si >= 0;
    const arrow = s ? ` ${sorts[si].dir > 0 ? '↑' : '↓'}${sorts.length > 1 ? si + 1 : ''}` : '';
    return `<th draggable="true" data-col="${k}" data-table="${id}" class="${sortable && c.sort ? 'sortable' : ''} ${c.money ? 'money' : ''}" ${sortable && c.sort ? `data-act="tsort"` : ''} aria-sort="${s ? (sorts[si].dir > 0 ? 'ascending' : 'descending') : 'none'}"><span class="th-in">${c.ico ? `<span class="ico">${icon(c.ico)}</span>` : ''}<span class="th-l">${c.label}</span>${arrow}</span><span class="rz" data-rz="${k}" aria-hidden="true"></span></th>`; }).join('');
  const sortBar = sorts.length ? `<div class="sort-bar small muted" style="margin:0 0 8px;display:flex;gap:6px;align-items:center;flex-wrap:wrap">Ordem: ${sorts.map((s, i) => `${i ? '<span>&gt;</span>' : ''}<b style="color:var(--text)">${esc(cols[s.key].label)}</b> ${s.dir > 0 ? '↑' : '↓'}`).join(' ')} <button class="btn sm ghost" data-act="tsort-clear" data-table="${id}">Limpar ordem</button></div>` : '';
  const body = list.map(r => `<tr ${r.id ? `data-rid="${r.id}" ` : ''}${rowAttrs(r)}>${checkCell ? `<td class="sel-col">${checkCell(r)}</td>` : selCell(id, r)}${vis.map(k => { const c = cols[k]; const ed = c.edit && (!c.edit.when || c.edit.when(r));
    return `<td class="${c.cls ? (typeof c.cls === 'function' ? c.cls(r) : c.cls) : ''} ${c.money ? 'money' : ''} ${isLong(k) ? 'obs' : ''} ${ed ? 'editable' : ''}" data-c="${k}" ${ed ? `data-act="cell" data-table="${id}" data-col="${k}" data-id="${r.id}"` : ''}>${c.cell(r)}</td>`; }).join('')}</tr>${rowAfter ? rowAfter(r, vis.length + 1) : ''}`).join('');
  const foot = footer ? `<tfoot><tr><td class="sel-col"></td>${vis.map((k, i) => { const c = cols[k]; if (c.val) { const s = list.reduce((a, r) => a + (c.val(r) || 0), 0); return `<td class="money">${i === 0 ? `Contagem <b>${list.length}</b> · ` : ''}Soma <b>${c.fmt ? c.fmt(s) : fmtMoney0(s)}</b></td>`; } return i === 0 ? `<td>Contagem <b>${list.length}</b></td>` : '<td></td>'; }).join('')}</tr></tfoot>` : '';
  const sel = selOf(id); const pick = list.filter(r => sel.has(r.id)).length;
  const allSel = list.length > 0 && pick === list.length;
  const headSel = checkCell ? '<th class="sel-col"></th>' : `<th class="sel-col"><input type="checkbox" data-on="tsel-all" data-table="${id}" data-ids="${list.map(r => r.id).join(',')}" ${allSel ? 'checked' : ''} aria-label="Selecionar todas"></th>`;
  const bar = sel.size ? `<div class="sel-bar small"><b>${sel.size}</b> selecionada(s). Edite uma célula de uma delas e a mudança vai para todas <button class="btn sm ghost" data-act="tsel-clear" data-table="${id}">Limpar seleção</button></div>` : '';
  return `${bar}${sortBar}<div class="table-wrap"><table class="grid fixed ${cls}" data-table="${id}" data-group="${gid}" style="width:${total + 34}px"><colgroup><col class="sel-col" style="width:34px">${vis.map(k => `<col data-col="${k}" style="width:${W(k)}px">`).join('')}</colgroup><thead><tr>${headSel}${head}</tr></thead><tbody>${body}</tbody>${foot}</table></div>`;
}

let justResized = 0;
// clique numa coluna nova: vira o critério principal; clique de novo inverte; terceiro clique tira. Máximo de 3 critérios.
ACTIONS.tsort = (el) => {
  if (Date.now() - justResized < 300) return;
  const t = S.tables[el.dataset.table]; const k = el.dataset.col;
  const list = (t.sorts || []).slice(); const i = list.findIndex(s => s.key === k);
  if (i < 0) list.unshift({ key: k, dir: 1 });
  else if (list[i].dir > 0) list[i] = { key: k, dir: -1 };
  else list.splice(i, 1);
  t.sorts = list.slice(0, 3); delete t.sort;
  saveTables();
};
ACTIONS['tsort-clear'] = (el) => { const t = S.tables[el.dataset.table]; if (!t) return; t.sorts = []; delete t.sort; saveTables(); };

/* ---------- reordenar arrastando o cabeçalho ---------- */
let dragCol = null;
document.addEventListener('dragstart', (e) => {
  const th = e.target.closest?.('th[data-col]'); if (!th) return;
  dragCol = { table: th.dataset.table, col: th.dataset.col };
  e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', 'col:' + th.dataset.col); th.classList.add('dragging');
});
document.addEventListener('dragover', (e) => {
  if (!dragCol) return; const th = e.target.closest?.('th[data-col]'); if (!th || th.dataset.table !== dragCol.table) return;
  e.preventDefault(); const r = th.getBoundingClientRect(); const after = e.clientX > r.left + r.width / 2;
  $$('th.drop-l,th.drop-r').forEach(x => x.classList.remove('drop-l', 'drop-r')); th.classList.add(after ? 'drop-r' : 'drop-l');
});
document.addEventListener('drop', (e) => {
  if (!dragCol) return; const th = e.target.closest?.('th[data-col]');
  if (th && th.dataset.table === dragCol.table && th.dataset.col !== dragCol.col) {
    e.preventDefault(); const t = S.tables[(TABLE_DEFS[dragCol.table] || {}).group || dragCol.table]; const after = th.classList.contains('drop-r');
    t.order = t.order.filter(k => k !== dragCol.col); let i = t.order.indexOf(th.dataset.col); if (after) i++; t.order.splice(i, 0, dragCol.col);
    dragCol = null; saveTables();
  }
});
document.addEventListener('dragend', () => { dragCol = null; $$('th.drop-l,th.drop-r,th.dragging').forEach(x => x.classList.remove('drop-l', 'drop-r', 'dragging')); });

/* ---------- largura arrastando a divisória ---------- */
document.addEventListener('pointerdown', (e) => {
  const rz = e.target.closest?.('.rz'); if (!rz) return;
  e.preventDefault(); e.stopPropagation();
  const th = rz.closest('th'); const table = th.closest('table'); const id = table.dataset.table; const k = rz.dataset.rz;
  const col = table.querySelector(`col[data-col="${k}"]`); const startX = e.clientX; const startW = col.getBoundingClientRect().width || parseFloat(col.style.width); const startT = table.getBoundingClientRect().width;
  th.draggable = false; rz.classList.add('on'); document.body.classList.add('resizing');
  const move = (ev) => { const w = Math.max(60, Math.round(startW + ev.clientX - startX)); col.style.width = w + 'px'; table.style.width = Array.from(table.querySelectorAll('col')).reduce((a, c) => a + (parseFloat(c.style.width) || 0), 0) + 'px'; };
  const up = (ev) => {
    document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up);
    th.draggable = true; rz.classList.remove('on'); document.body.classList.remove('resizing'); justResized = Date.now();
    const gid = table.dataset.group || id; S.tables[gid].widths[k] = Math.max(60, Math.round(startW + ev.clientX - startX)); saveTables();
  };
  document.addEventListener('pointermove', move); document.addEventListener('pointerup', up);
});
document.addEventListener('dblclick', (e) => { const rz = e.target.closest?.('.rz'); if (!rz) return; const tb = rz.closest('table'); const id = tb.dataset.group || tb.dataset.table; delete S.tables[id].widths[rz.dataset.rz]; saveTables(); });

/* ---------- seleção de linhas (várias de uma vez) ---------- */
const TSEL = {};
function selOf(id) { return (TSEL[id] = TSEL[id] || new Set()); }
function selCell(id, r) { return `<td class="sel-col"><input type="checkbox" data-on="tsel" data-table="${id}" data-id="${r.id}" ${selOf(id).has(r.id) ? 'checked' : ''} aria-label="Selecionar linha"></td>`; }
/* a caixinha não deve abrir a linha (ficha) */
document.addEventListener('click', (e) => { if (e.target.closest?.('.sel-col')) e.stopPropagation(); }, true);
CHANGES.tsel = (el) => { const s = selOf(el.dataset.table); el.checked ? s.add(el.dataset.id) : s.delete(el.dataset.id); render(); };
CHANGES['tsel-all'] = (el) => { const s = selOf(el.dataset.table); el.dataset.ids.split(',').filter(Boolean).forEach(x => el.checked ? s.add(x) : s.delete(x)); render(); };
ACTIONS['tsel-clear'] = (el) => { delete TSEL[el.dataset.table]; render(); };
/* uma edição feita numa linha selecionada vai para as demais selecionadas (mesma coluna) */
function propagateEdit(tid, col, row, v) {
  const s = TSEL[tid]; if (!s || s.size < 2 || !s.has(row.id)) return 0;
  const def = TABLE_DEFS[tid]; const ed = def?.cols[col]?.edit; if (!ed) return 0;
  let n = 0;
  for (const rid of [...s]) {
    if (rid === row.id) continue;
    const r = def.rowById(rid); if (!r || (ed.when && !ed.when(r))) continue;
    ed.set(r, v); n++;
  }
  if (n) toast(`Aplicado em ${n} linha(s)`);
  return n;
}

/* Anotação com partes separadas por " · ": na leitura, cada parte vira um parágrafo; guardada, volta a ser uma linha só
   (o WhatsApp e os comprovantes acrescentam e procuram as partes pelo " · "). */
const notaParagrafos = (t) => String(t || '').split(/\s+·\s+|\s*\n+\s*/).filter(Boolean).join('\n\n');
const notaLinha = (t) => String(t || '').split(/\s*\n+\s*/).map(x => x.trim()).filter(Boolean).join(' · ');

/* ---------- editor de texto longo: abre um quadro que cresce enquanto escreve ---------- */
function openLongEditor(td, col, row, ed) {
  document.querySelectorAll('.longpop').forEach(x => x.remove());
  const r = td.getBoundingClientRect(); const cur = ed.paragrafos ? notaParagrafos(ed.get(row)) : ed.get(row) || '';
  const pop = document.createElement('div'); pop.className = 'longpop';
  /* V3.05.82: a largura entra na conta da posição, para o quadro nunca passar da borda da janela */
  const larg = Math.min(Math.max(340, Math.min(ed.paragrafos || ed.largo ? 560 : 480, r.width * 2)), window.innerWidth - 24);
  const left = Math.max(12, Math.min(r.left, window.innerWidth - larg - 12));
  pop.style.cssText = `position:fixed;left:${left}px;top:${Math.min(r.top, window.innerHeight - 160)}px;width:${larg}px;z-index:60;background:var(--surface);border:1px solid var(--line);border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,.18);padding:8px 10px;`;
  pop.innerHTML = `<div class="small muted" style="margin-bottom:4px">${esc(col.label)}</div><textarea class="longta" rows="1" style="width:100%;resize:none;border:0;outline:0;background:transparent;font:inherit;color:inherit;line-height:1.4;overflow:auto"></textarea><div style="display:flex;justify-content:flex-end;gap:6px;margin-top:6px"><button class="btn sm ghost" data-x="cancel">Cancelar</button><button class="btn sm primary" data-x="ok">OK</button></div>`;
  document.body.appendChild(pop);
  const ta = pop.querySelector('textarea'); ta.value = cur;
  const grow = () => {
    ta.style.height = 'auto'; ta.style.height = Math.min(Math.max(22, ta.scrollHeight), window.innerHeight - 110) + 'px';
    pop.style.top = Math.max(12, Math.min(r.top, window.innerHeight - pop.offsetHeight - 12)) + 'px';
  };
  ta.addEventListener('input', grow); grow(); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
  let done = false;
  const save = async () => { if (done) return; done = true; const v = ta.value.trim(); pop.remove(); document.removeEventListener('pointerdown', outside, true); if (v !== String(cur).trim()) { const g = ed.paragrafos ? notaLinha(v) : v; await ed.set(row, g || null); propagateEdit(td.dataset.table, td.dataset.col, row, g); } render(); };
  const cancel = () => { if (done) return; done = true; pop.remove(); document.removeEventListener('pointerdown', outside, true); render(); };
  const outside = (ev) => { if (!pop.contains(ev.target)) save(); };
  pop.querySelector('[data-x="ok"]').addEventListener('click', save);
  pop.querySelector('[data-x="cancel"]').addEventListener('click', cancel);
  ta.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') { ev.stopPropagation(); cancel(); } if (ev.key === 'Enter' && (ev.metaKey || ev.ctrlKey)) { ev.preventDefault(); save(); } });
  setTimeout(() => document.addEventListener('pointerdown', outside, true), 0);
}

/* ---------- edição na célula ---------- */
ACTIONS.cell = (td, e) => {
  if (td.querySelector('.cell-input')) return;
  const def = TABLE_DEFS[td.dataset.table]; const col = def.cols[td.dataset.col]; const row = def.rowById(td.dataset.id); const ed = col.edit;
  if (!row || !ed) return;
  if (ed.type === 'text' && /note|obs|anota/i.test(td.dataset.col) || ed.type === 'long') return openLongEditor(td, col, row, ed);
  if (ed.type === 'combo') return openCombo(td, { kind: typeof ed.kind === 'function' ? ed.kind(row) : ed.kind, value: ed.get(row), allowEmpty: ed.allowEmpty, emptyLabel: ed.emptyLabel, onPick: (v) => { ed.set(row, v); propagateEdit(td.dataset.table, td.dataset.col, row, v); } });
  const cur = ed.get(row);
  const w = td.getBoundingClientRect().width;
  const attrs = ed.type === 'money' ? moneyAttrs(cur) : ed.type === 'date' ? `type="date" value="${cur || ''}"` : ed.type === 'number' ? `type="number" step="0.5" value="${cur ?? ''}"` : `type="text" value="${esc(cur || '')}"`;
  td.innerHTML = `<input class="cell-input ${ed.type === 'money' || ed.type === 'number' ? 'right mono' : ''}" ${attrs} style="min-width:${Math.max(80, w - 12)}px" aria-label="${esc(col.label)}">`;
  const inp = td.querySelector('input'); inp.focus();
  if (ed.type === 'date') { try { inp.showPicker?.(); } catch (err) {} } else inp.select?.();
  let done = false;
  const commit = async () => {
    if (done) return; done = true;
    const v = ed.type === 'money' ? moneyVal(inp) : ed.type === 'number' ? numIn(inp.value) : ed.type === 'date' ? (inp.value || null) : inp.value.trim();
    if (ed.type === 'text' && ed.required && !v) { render(); return; }
    if (String(v ?? '') === String(cur ?? '') && !(ed.confirm && ed.confirm(row))) { render(); return; }
    await ed.set(row, v); propagateEdit(td.dataset.table, td.dataset.col, row, v); render();
  };
  inp.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); commit(); } if (ev.key === 'Escape') { done = true; ev.stopPropagation(); render(); } });
  inp.addEventListener('blur', () => setTimeout(commit, ed.type === 'date' ? 150 : 0));
  if (ed.type === 'date') inp.addEventListener('change', () => { if (inp.value) commit(); });
};

/* ---------- menu de colunas (mostrar/ocultar) ---------- */
ACTIONS.tcols = (el) => {
  const ex = $('.colmenu.tc'); if (ex) { ex.remove(); return; }
  const id = el.dataset.table; const def = TABLE_DEFS[id]; if (!def) return;
  const m = document.createElement('div'); m.className = 'colmenu tc';
  const draw = () => { const t = S.tables[def.group || id]; m.innerHTML = `<div class="lbl" style="padding:4px 6px">Colunas visíveis</div>${t.order.map(k => `<label class="ci check"><input type="checkbox" data-c="${k}" ${!t.hidden.includes(k) ? 'checked' : ''}> <span class="grow">${def.cols[k].label}</span></label>`).join('')}<div class="small muted" style="padding:6px">Arraste o cabeçalho para reordenar e a divisória para mudar a largura (duplo clique volta ao padrão).</div><button class="btn sm ghost" data-reset>Restaurar padrão</button>`; };
  draw();
  m.addEventListener('click', (e) => {
    e.stopPropagation(); const t = S.tables[def.group || id];
    const cb = e.target.closest('[data-c]'); if (cb) { t.hidden = t.hidden.filter(x => x !== cb.dataset.c); if (!cb.checked) t.hidden.push(cb.dataset.c); saveTables(); place(); draw(); return; }
    if (e.target.closest('[data-reset]')) { delete S.tables[def.group || id]; saveTables(); m.remove(); }
  });
  const place = () => { document.body.appendChild(m); const r = el.getBoundingClientRect(); m.style.top = (r.bottom + window.scrollY + 6) + 'px'; m.style.left = Math.max(8, Math.min(window.innerWidth - 260, r.right + window.scrollX - 250)) + 'px'; };
  place();
  setTimeout(() => document.addEventListener('click', function off(e) { if (!m.contains(e.target)) { m.remove(); document.removeEventListener('click', off); } }), 0);
};
const colsBtn = (id) => `<button class="btn sm" data-act="tcols" data-table="${id}">${icon('cols')} Colunas</button>`;

/* V3.05.76: pílula cortada numa tabela mostra o nome inteiro ao passar o mouse (só quando está mesmo cortada). */
document.addEventListener('pointerover', (e) => {
  const tg = e.target.closest?.('table.grid td .tag'); if (!tg || (tg.dataset.tip && !tg.dataset.cortada)) return;
  if (tg.scrollWidth > tg.clientWidth + 1) { tg.dataset.tip = tg.textContent; tg.dataset.cortada = '1'; }
  else if (tg.dataset.cortada) { delete tg.dataset.tip; delete tg.dataset.cortada; }
}, true);
