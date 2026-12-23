/* =====================================================================
   PROJETOS — tabela (estilo Notion), quadro, lista e calendário
   ===================================================================== */
// Projeto cancelado não tem pagamento pendente: mostra traço em vez de "Não Pago".
function payTag(p, pill = false) { return statusCat(p.status_id) === 'cancelled' ? '<span class="faint">—</span>' : statusTag(p.payment_status_id, pill); }
const projEdit = {
  name:{ type: 'text', required: true, get: p => p.name, set: (p, v) => { logEvent('project', p.id, 'rename', `Nome: ${p.name} → ${v}`); db.update('tempo_projects', p.id, { name: v }); } },
  client: { type: 'combo', kind: 'client', get: p => p.client_id, set: (p, v) => COMBO_TARGETS['proj-client'](p.id, v) },
  deadline: { type: 'date', get: p => p.deadline, set: async (p, v) => { if (!p.deadline) return changeDeadline(p, v, ''); const r = await askReason(p.deadline, v); if (r !== null) changeDeadline(p, v, r); } },
  status: { type: 'combo', kind: 'work', get: p => p.status_id, set: (p, v) => setProjectStatus(p, v) },
  pay: { type: 'combo', kind: 'payment', get: p => p.payment_status_id, set: (p, v) => setPaymentStatus(p, v) },
  budget: { type: 'money', get: p => p.budget, set: (p, v) => { logEvent('project', p.id, 'budget', `Orçamento: ${fmtMoney(v) || 'removido'}`); db.update('tempo_projects', p.id, { budget: v }); } },
  remaining: { type: 'money', get: p => p.remaining_override, set: (p, v) => db.update('tempo_projects', p.id, { remaining_override: v }) },
  est: { type: 'number', get: p => p.estimated_hours, set: (p, v) => db.update('tempo_projects', p.id, { estimated_hours: v }) },
  notes: { type: 'text', get: p => p.notes, set: (p, v) => db.update('tempo_projects', p.id, { notes: v }) }
};
const openBtn = (act, id, extra = '') => `<button class="open-btn" data-act="${act}" data-id="${id}" ${extra} data-tip="Abrir">${icon('arrowR')}<span>Abrir</span></button>`;
const PCOLS = {
  agency:   { label: 'Agência', ico: 'spin', w: 150, sort: p => agencyOf(p)?.name || '~', cell: p => agencyTag(agencyOf(p)) },
  client:   { label: 'Cliente', ico: 'users', w: 210, sort: p => clientOf(p)?.name || '', cell: p => clientTag(clientOf(p)), edit: projEdit.client },
  name:     { label: 'Projeto', ico: 'text', w: 300, sort: p => p.name, cell: p => `<span class="cell-name"><span class="ct">${esc(p.name)}</span>${openBtn('proj-open', p.id)}</span>`, cls: 'name', edit: projEdit.name },
  deadline: { label: 'Prazo', ico: 'cal', w: 120, sort: p => projContinuo(p) ? '99999' : (p.deadline || '9999'), cell: p => deadlineCell(p), edit: projEdit.deadline },
  status:   { label: 'Status', ico: 'spin', w: 160, sort: p => db.get('tempo_status_options', p.status_id)?.order ?? 99, cell: p => statusTag(p.status_id, true, { project: p }), edit: projEdit.status },
  pay:      { label: 'Pagamento', ico: 'arrowIn', w: 130, sort: p => db.get('tempo_status_options', p.payment_status_id)?.order ?? 99, cell: p => payTag(p, false), edit: projEdit.pay },
  budget:   { label: 'Orçamento', ico: 'hash', w: 140, money: true, sort: p => Number(p.budget) || 0, val: p => Number(p.budget) || 0, cell: p => fmtMoney(p.budget), edit: projEdit.budget },
  remaining:{ label: 'Valor restante', ico: 'hash', w: 140, money: true, sort: p => remainingOf(p) || 0, val: p => remainingOf(p) || 0, cell: p => { const r = remainingOf(p); return r ? fmtMoney(r) : ''; }, edit: projEdit.remaining },
  paid:     { label: 'Valor pago', ico: 'hash', w: 140, money: true, sort: p => paidOf(p), val: p => paidOf(p), cell: p => { const v = paidOf(p); return v ? fmtMoney(v) : ''; } },
  hours:    { label: 'Horas', ico: 'clock', w: 100, money: true, sort: p => projectMs(p.id), val: p => projectMs(p.id), cell: p => { const ms = projectMs(p.id); return ms ? fmtH(ms) : ''; }, fmt: v => fmtH(v) },
  wa:       { label: 'WhatsApp', ico: 'clock', w: 110, money: true, sort: p => waMsDoProjeto(p.id), val: p => waMsDoProjeto(p.id), cell: p => { const ms = waMsDoProjeto(p.id); return ms ? `<span data-tip="Conversas com contatos de trabalho deste projeto fora do cronômetro">${fmtH(ms)}</span>` : ''; }, fmt: v => fmtH(v) },
  est:      { label: 'Horas estimadas', ico: 'clock', w: 120, money: true, sort: p => Number(p.estimated_hours) || 0, val: p => (Number(p.estimated_hours) || 0) * 3600000, cell: p => p.estimated_hours ? fmtH(p.estimated_hours * 3600000) : '', fmt: v => fmtH(v), edit: projEdit.est },
  rate:     { label: 'R$/hora efetivo', ico: 'hash', w: 130, money: true, sort: p => effectiveRate(p) || 0, cell: p => { const r = effectiveRate(p); return r ? fmtMoney(r) : ''; } },
  ratewa:   { label: 'R$/hora c/ WhatsApp', ico: 'hash', w: 150, money: true, sort: p => effectiveRateComWa(p) || 0, cell: p => { const r = effectiveRateComWa(p); return r ? `<span data-tip="Orçamento ÷ (horas + WhatsApp fora do cronômetro)">${fmtMoney(r)}</span>` : ''; } },
  notes:    { label: 'Observação', ico: 'text', w: 260, sort: p => p.notes || '', cell: p => esc(p.notes || ''), cls: 'obs', edit: projEdit.notes },
  created:  { label: 'Criado em', ico: 'cal', w: 110, sort: p => p.created_at, cell: p => fmtDate(p.created_at) },
  recent:   { label: 'Mexido em', ico: 'clock', w: 120, sort: p => (projContinuo(p) ? '0' : '1') + projRecente(p), cell: p => { const d = projRecente(p); return d ? `<span data-tip="Última sessão registrada ou alteração no projeto ou nas tarefas">${fmtDate(d)}</span>` : ''; } },
  doneAt:   { label: 'Concluído em', ico: 'cal', w: 120, sort: p => projConcluidoEm(p) || '', cell: p => { const d = projConcluidoEm(p); return d ? `<span data-tip="Dia em que o projeto foi marcado como concluído">${fmtDate(d)}</span>` : ''; } }
};
/* Quando o projeto foi concluído: última troca de status para Concluído (histórico); sem histórico, a data guardada. */
function projConcluidoEm(p) {
  if (statusCat(p.status_id) !== 'done') return null;
  const h = db.where('tempo_status_history', x => x.entity === 'project' && x.entity_id === p.id && x.type === 'status' && statusCat(x.to) === 'done').sort((a, b) => b.at.localeCompare(a.at))[0];
  return h?.at || p.completed_at || null;
}
const DEFAULT_PHIDDEN = ['hours','wa','est','rate','ratewa','created','recent'];
function deadlineCell(p) {
  if (!p.deadline) return '';
  const done = ['done', 'cancelled'].includes(statusCat(p.status_id)) || prazoParado(p);
  const d = daysBetween(ymd(new Date()), p.deadline);
  const late = !done && d < 0; const soon = !done && d >= 0 && d <= 3;
  const n = deadlineChanges(p.id).length;
  return `<span class="nowrap ${late ? '' : ''}" style="${late ? 'color:var(--danger);font-weight:600' : soon ? 'color:var(--warn);font-weight:600' : ''}">${fmtDate(p.deadline)}</span>${n ? ` <span class="inh" data-tip="${n} adiamento(s)">+${n}</span>` : ''}`;
}
const refDate = (p) => p.deadline || ymd(p.created_at);

function filterProjects(f) {
  const q = (f.q || '').toLowerCase().trim();
  return projects().filter(p => {
    const c = clientOf(p), a = agencyOf(p);
    if (q && ![p.name, c?.name, a?.name, p.notes].some(x => (x || '').toLowerCase().includes(q))) return false;
    if (f.agency && (f.agency === '__none' ? a : a?.id !== f.agency)) return false;
    if (f.client && p.client_id !== f.client) return false;
    if (f.status && p.status_id !== f.status) return false;
    if (f.pay && p.payment_status_id !== f.pay) return false;
    if (f.wt && !db.all('tempo_time_entries').some(e => e.project_id === p.id && e.work_type_id === f.wt) && !db.all('tempo_tasks').some(t => t.project_id === p.id && t.work_type_id === f.wt)) return false;
    const rd = refDate(p);
    if (f.year && rd.slice(0, 4) !== f.year) return false;
    if (f.month && rd.slice(5, 7) !== f.month) return false;
    if (f.from && rd < f.from) return false;
    if (f.to && rd > f.to) return false;
    if (f.situ === 'active' && ['done', 'cancelled'].includes(statusCat(p.status_id))) return false;
    if ((f.situ === 'done' || f.situ === 'recentes') && statusCat(p.status_id) !== 'done') return false;
    if (f.situ === 'falta' && (statusCat(p.status_id) === 'cancelled' || statusCat(p.payment_status_id) !== 'open')) return false;
    return true;
  });
}
function years() { const s = new Set(projects().map(p => refDate(p).slice(0, 4))); s.add(String(new Date().getFullYear())); return [...s].sort().reverse(); }

/* barra de filtros compartilhada (Projetos e Financeiro) */
function filterBar(f, ns, { situ = false, extra = '' } = {}) {
  const active = ['agency', 'client', 'status', 'pay', 'wt', 'year', 'month', 'from', 'to'].filter(k => f[k]).length + (f.q ? 1 : 0);
  return `<div class="filters ${S.fltOpen?.[ns] ? 'open' : ''}">
    ${'q' in f ? `<input id="${ns}-q" class="input search" placeholder="Buscar projeto, cliente ou agência" value="${esc(f.q)}" data-input="flt" data-ns="${ns}" data-k="q">` : ''}
    <div class="flt-wrap"><button class="btn sm flt-toggle" data-act="flt-toggle" data-ns="${ns}" aria-expanded="${S.fltOpen?.[ns] ? 'true' : 'false'}">${icon('sort')} Filtros${active ? ` (${active})` : ''}</button>
    <div class="flt-more">

    <select id="${ns}-agency" class="input" data-on="flt" data-ns="${ns}" data-k="agency" aria-label="Agência">${options(agencies(), f.agency, { empty: true, emptyLabel: 'Todas as agências' })}<option value="__none" ${f.agency === '__none' ? 'selected' : ''}>Sem agência (direto)</option></select>
    <select id="${ns}-client" class="input" data-on="flt" data-ns="${ns}" data-k="client" aria-label="Cliente">${options(f.agency ? clients(f.agency) : clients(), f.client, { empty: true, emptyLabel: 'Todos os clientes' })}</select>
    <select id="${ns}-status" class="input" data-on="flt" data-ns="${ns}" data-k="status" aria-label="Status">${options(statuses('work'), f.status, { empty: true, emptyLabel: 'Todos os status' })}</select>
    <select id="${ns}-pay" class="input" data-on="flt" data-ns="${ns}" data-k="pay" aria-label="Pagamento">${options(statuses('payment'), f.pay, { empty: true, emptyLabel: 'Todo pagamento' })}</select>
    ${'wt' in f ? `<select id="${ns}-wt" class="input" data-on="flt" data-ns="${ns}" data-k="wt" aria-label="Tipo de trabalho">${options(workTypes(), f.wt, { empty: true, emptyLabel: 'Todos os tipos' })}</select>` : ''}
    <select id="${ns}-year" class="input" style="min-width:96px" data-on="flt" data-ns="${ns}" data-k="year" aria-label="Ano">${options(years().map(y => ({ id: y, name: y })), f.year, { empty: true, emptyLabel: 'Ano' })}</select>
    <select id="${ns}-month" class="input" style="min-width:110px" data-on="flt" data-ns="${ns}" data-k="month" aria-label="Mês">${options(MONTHS.map((m, i) => ({ id: pad(i + 1), name: m[0].toUpperCase() + m.slice(1) })), f.month, { empty: true, emptyLabel: 'Mês' })}</select>
    <span class="row" style="gap:4px"><input id="${ns}-from" type="date" class="input" value="${f.from}" data-on="flt" data-ns="${ns}" data-k="from" aria-label="De"><span class="faint">–</span><input id="${ns}-to" type="date" class="input" value="${f.to}" data-on="flt" data-ns="${ns}" data-k="to" aria-label="Até"></span>
    ${active ? `<button class="btn sm ghost" data-act="flt-clear" data-ns="${ns}">${icon('x')} Limpar filtros (${active})</button>` : ''}
    </div></div>
    ${extra}
  </div>`;
}
const fltState = (ns) => ({ proj: S.proj, fin: S.fin })[ns];
CHANGES.flt = (el) => { const f = fltState(el.dataset.ns); f[el.dataset.k] = el.value; if (el.dataset.k === 'agency') f.client = ''; render(); };
ACTIONS['flt-toggle'] = (el) => { S.fltOpen = S.fltOpen || {}; S.fltOpen[el.dataset.ns] = !S.fltOpen[el.dataset.ns]; render(); };
document.addEventListener('mousedown', (e) => {
  if (!S.fltOpen || !Object.values(S.fltOpen).some(Boolean)) return;
  if (e.target.closest?.('.filters')) return;
  S.fltOpen = {}; render();
});
ACTIONS['flt-set'] = (el) => { fltState(el.dataset.ns)[el.dataset.k] = el.dataset.v; render(); };
ACTIONS['flt-clear'] = (el) => { const f = fltState(el.dataset.ns); ['q', 'agency', 'client', 'status', 'pay', 'wt', 'year', 'month', 'from', 'to'].forEach(k => { if (k in f) f[k] = ''; }); render(); };

/* V3.04.83 (Tulio): "ordenar por mais recente": em cima quem teve sessão registrada ou foi alterado/adicionado por último.
   Mexido em = o mais novo entre criação/alteração do projeto, alteração das tarefas e início/fim das sessões. */
let PROJ_REC = null;
function projRecente(p) {
  if (!PROJ_REC || Date.now() - PROJ_REC.t > 1500) {
    const m = {}; const up = (pid, v) => { if (pid && v && (!m[pid] || v > m[pid])) m[pid] = v; };
    db.all('tempo_tasks').forEach(t => up(t.project_id, t.updated_at || t.created_at));
    db.all('tempo_time_entries').forEach(e => up(e.project_id, e.ended_at || e.started_at));
    PROJ_REC = { t: Date.now(), m };
  }
  const v = [p.updated_at, p.created_at, PROJ_REC.m[p.id]].filter(Boolean).sort().pop() || '';
  return v;
}
const SITU_OPTS = [['all', 'Todos'], ['active', 'Ativos'], ['done', 'Concluídos'], ['recentes', 'Concluídos recentes'], ['falta', 'Falta pagamento']];
const SITU_TIP = { all: 'Todos os projetos', active: 'Só os que não foram concluídos nem cancelados', done: 'Só os concluídos', recentes: 'Concluídos, do mais recente para o mais antigo, com o dia em que terminaram', falta: 'Projetos com pagamento em aberto' };
VIEWS.projects = () => {
  const f = S.proj;
  let list = filterProjects(f);
  if (f.rec) list = [...list].sort((a, b) => (projContinuo(a) - projContinuo(b)) || projRecente(b).localeCompare(projRecente(a)));
  const views = [['table', 'Tabela', 'table'], ['board', 'Quadro', 'board'], ['list', 'Lista', 'list'], ['cal', 'Calendário', 'cal']];
  let body = '';
  if (!projects().length) body = `<div class="empty">${icon('folder')}<b>Nenhum projeto ainda</b><span>Cadastre um projeto ou importe sua base do Notion.</span><div class="row"><button class="btn primary" data-act="proj-new">${icon('plus')} Novo projeto</button><button class="btn" data-act="go" data-route="import">${icon('upload')} Importar do Notion</button></div></div>`;
  else if (f.situ === 'recentes') body = projectRecentes(list);
  else if (f.view === 'table') body = projectTable(list);
  else if (f.view === 'board') body = projectBoard(list);
  else if (f.view === 'list') body = projectList(list);
  else body = projectCalendar(list);
  const html = `<div class="panel">
    <div class="panel-h"><div class="seg" role="tablist">${views.map(([v, l, i]) => `<button class="${f.view === v ? 'on' : ''}" data-act="proj-view" data-v="${v}" role="tab">${icon(i)}<span>${l}</span></button>`).join('')}</div>
    <div class="seg">${SITU_OPTS.map(([v, l]) => `<button class="${f.situ === v ? 'on' : ''}" data-act="flt-set" data-ns="proj" data-k="situ" data-v="${v}" data-tip="${SITU_TIP[v]}">${l}</button>`).join('')}</div>
    <span class="grow"></span>${f.view === 'table' ? colsBtn('projects') : ''}</div>
    ${projSemTipoBannerHTML()}${filterBar(f, 'proj', { situ: true, extra: `<button class="btn sm ${f.rec ? 'on' : ''}" data-act="proj-rec" aria-pressed="${f.rec ? 'true' : 'false'}" data-tip="${f.rec ? 'Voltar à ordem normal' : 'Em cima os projetos com sessão registrada ou alteração mais recente'}">${icon('clock')} Mais recentes</button>` })}
    <div class="panel-b tight">${body}</div>
  </div>`;
  return { title: 'Projetos', actions: `<button class="btn primary" data-act="proj-new">${icon('plus')} Novo projeto</button>`, html };
};
ACTIONS['proj-rec'] = () => {
  S.proj.rec = !S.proj.rec;
  const t = tableState('projects', PCOLS, DEFAULT_PHIDDEN, { key: 'deadline', dir: 1 });
  if (S.proj.rec) { t.sortsAntes = t.sorts; t.sorts = [{ key: 'recent', dir: -1 }]; if (t.hidden.includes('recent')) { t.hidden = t.hidden.filter(k => k !== 'recent'); t.recOculta = true; } }
  else { t.sorts = t.sortsAntes || [{ key: 'deadline', dir: 1 }]; delete t.sortsAntes; if (t.recOculta) { t.hidden.push('recent'); delete t.recOculta; } }
  saveTables(); render();
};
ACTIONS['proj-view'] = (el) => { S.proj.view = el.dataset.v; if (S.proj.situ === 'recentes') S.proj.situ = 'done'; render(); };
/* Concluídos recentes: do mais novo para o mais antigo, agrupados por mês de conclusão, para achar "qual terminou onde". */
function projectRecentes(list) {
  const l = list.map(p => ({ p, d: projConcluidoEm(p) })).sort((a, b) => (b.d || '').localeCompare(a.d || ''));
  if (!l.length) return `<div class="empty">${icon('search')}<b>Nenhum projeto concluído com esses filtros</b></div>`;
  const grupos = {}; l.forEach(x => { const k = x.d ? x.d.slice(0, 7) : 'sem'; (grupos[k] ||= []).push(x); });
  const nomeMes = (k) => k === 'sem' ? 'Sem data de conclusão' : (() => { const s = new Date(k + '-15T12:00:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }); return s.charAt(0).toUpperCase() + s.slice(1); })();
  return `<div class="pr-rec">${Object.entries(grupos).map(([k, xs]) => `<div class="pr-rec-g"><div class="pr-rec-h lbl">${nomeMes(k)} <span class="faint">(${xs.length})</span></div>${xs.map(({ p, d }) => `<div class="pr-rec-l" data-act="proj-open" data-id="${p.id}" data-tip="Abrir o projeto">
    <span class="mono small muted" data-tip="Concluído em">${d ? fmtDate(d) : '—'}</span><span class="pr-rec-c">${clientTag(clientOf(p))}</span><span class="pr-rec-n">${esc(p.name)}</span><span>${payTag(p, false)}</span><span class="mono small" data-tip="Horas registradas no projeto">${projectMs(p.id) ? fmtH(projectMs(p.id)) : ''}</span></div>`).join('')}</div>`).join('')}</div>`;
}
/* Última tarefa do projeto concluída: pergunta como o projeto deve ficar (Concluído ou Aprovação). Pergunta uma vez por fechamento. */
const PROJ_FIM_PERGUNTADO = new Set();
async function perguntaFimProjeto(pid) {
  const p = db.get('tempo_projects', pid); if (!p) return;
  const tks = db.where('tempo_tasks', t => t.project_id === pid && statusCat(t.status_id) !== 'cancelled' && t.tipo !== 'reuniao');   /* a tarefa fixa de Reuniões nunca termina: fica de fora */
  const tudo = tks.length && tks.every(t => statusCat(t.status_id) === 'done');
  if (!tudo) { PROJ_FIM_PERGUNTADO.delete(pid); return; }
  const st = db.get('tempo_status_options', p.status_id);
  if (['done', 'cancelled'].includes(st?.category) || st?.name === 'Aprovação' || PROJ_FIM_PERGUNTADO.has(pid)) return;
  PROJ_FIM_PERGUNTADO.add(pid);
  if (projContinuo(p)) return;   /* status Contínuo (ex.: Fee Mensal) não muda sozinho */
  /* V3.04.83 (Tulio): todas as tarefas feitas → o projeto vai sozinho para Aprovação. Depois de 7 dias sem mudança,
     um aviso do dia pergunta se conclui ou adia mais uma semana (aprovacaoAvisos em notices.js). */
  const aprov = statuses('work').find(s => s.name === 'Aprovação') || statuses('work').find(s => s.category === 'done'); if (!aprov) return;
  const atual = db.get('tempo_projects', pid); if (!atual) return;
  setProjectStatus(atual, aprov.id); db.emit(); toast(`${esc(p.name)}: ${statusName(aprov.id)}. Em 7 dias pergunto se conclui`);
}

function projectTable(list) {
  if (!list.length) return `<div class="empty">${icon('search')}<b>Nenhum projeto com esses filtros</b><button class="btn sm" data-act="flt-clear" data-ns="proj">Limpar filtros</button></div>`;
  return gridTable({ id: 'projects', cols: PCOLS, rows: list, defHidden: DEFAULT_PHIDDEN, defSort: { key: 'deadline', dir: 1 }, rowAttrs: p => `data-act="proj-open" data-id="${p.id}"`, rowById: (id) => db.get('tempo_projects', id) });
}
ACTIONS['proj-open'] = (el) => {
  const tk = el.dataset.tk;   // bloco de tarefa no Calendário: abre o projeto já na tarefa, destacada (V3.04.51: com os detalhes fechados)
  if (tk && typeof TK_ABERTAS !== 'undefined') TK_ABERTAS.clear();
  openProject(el.dataset.id, el.dataset.tab || 'time');
  if (tk) setTimeout(() => { const r = document.querySelector(`[data-pd="tname"][data-id="${tk}"]`)?.closest('.tk'); if (r) { r.scrollIntoView({ block: 'center' }); r.classList.add('tk-foco'); setTimeout(() => r.classList.remove('tk-foco'), 2000); } }, 120);
};
function projectBoard(list) {
  return `<div class="kanban">${statuses('work').map(s => {
    const items = list.filter(p => p.status_id === s.id);
    return `<div class="kcol" data-status="${s.id}"><div class="kcol-h">${tag(s.name, s.color, { pill: true })}<span class="faint mono small">${items.length}</span></div>
      <div class="kcol-b">${items.map(p => {
        const tk = db.where('tempo_tasks', t => t.project_id === p.id); const dn = tk.filter(t => statusCat(t.status_id) === 'done').length;
        return `<div class="kcard" draggable="true" data-id="${p.id}" data-act="proj-open">
          <div class="row" style="gap:6px">${clientTag(clientOf(p))}</div>
          <div class="t">${esc(p.name)}</div>
          <div class="m">${p.deadline ? `<span class="row" style="gap:4px">${icon('cal', 'ico')}${deadlineCell(p)}</span>` : ''}${payTag(p, false)}${tk.length ? `<span>${dn}/${tk.length} tarefas</span>` : ''}</div>
          <div class="m"><span class="mono">${fmtMoney(p.budget) || ''}</span><span class="grow"></span><span class="mono">${projectMs(p.id) ? fmtH(projectMs(p.id)) : ''}</span></div>
          <select class="input sm move" data-on="kan-move" data-id="${p.id}" aria-label="Mover para">${options(statuses('work'), p.status_id)}</select>
        </div>`;
      }).join('')}</div></div>`;
  }).join('')}</div>`;
}
CHANGES['kan-move'] = (el) => { const p = db.get('tempo_projects', el.dataset.id); setProjectStatus(p, el.value); toast(`Movido para ${statusName(el.value)}`); };
document.addEventListener('dragstart', (e) => { const c = e.target.closest?.('.kcard'); if (!c) return; e.dataTransfer.setData('text/plain', c.dataset.id); c.classList.add('dragging'); });
document.addEventListener('dragend', (e) => { e.target.closest?.('.kcard')?.classList.remove('dragging'); $$('.kcol.drop').forEach(x => x.classList.remove('drop')); });
document.addEventListener('dragover', (e) => { const col = e.target.closest?.('.kcol'); if (!col) return; e.preventDefault(); $$('.kcol.drop').forEach(x => x !== col && x.classList.remove('drop')); col.classList.add('drop'); });
document.addEventListener('drop', (e) => {
  const col = e.target.closest?.('.kcol'); if (!col) return; e.preventDefault();
  const id = e.dataTransfer.getData('text/plain'); const p = db.get('tempo_projects', id); if (!p) return;
  if (p.status_id !== col.dataset.status) { setProjectStatus(p, col.dataset.status); toast(`“${esc(p.name)}” → ${statusName(col.dataset.status)}`); }
});

function projectList(list) {
  if (!list.length) return `<div class="empty">${icon('search')}<b>Nenhum projeto com esses filtros</b></div>`;
  return `<div class="list">${[...list].sort((a, b) => (a.deadline || '9999').localeCompare(b.deadline || '9999')).map(p => `
    <div class="li" data-act="proj-open" data-id="${p.id}">
      <div class="grow"><div class="meta">${clientTag(clientOf(p))}</div><div class="t" style="margin-top:2px">${esc(p.name)}</div></div>
      <div class="meta">${statusTag(p.status_id, true, { project: p })}${payTag(p, false)}${p.deadline ? `<span class="row" style="gap:4px">${icon('cal', 'ico')}${deadlineCell(p)}</span>` : ''}<span class="mono" style="min-width:96px;text-align:right">${fmtMoney(p.budget) || '—'}</span></div>
    </div>`).join('')}</div>`;
}

function projectCalendar(list) {
  const f = S.proj; const base = f.calMonth ? parseYmd(f.calMonth) : new Date(); base.setDate(1);
  const start = new Date(base); start.setDate(1 - ((base.getDay() + 6) % 7));
  const ids = new Set(list.map(p => p.id)); const ev = {};
  const add = (d, html) => { if (!d) return; const k = typeof d === 'string' && d.length === 10 ? d : ymd(d); (ev[k] ||= []).push(html); };
  list.forEach(p => {
    const col = db.get('tempo_status_options', p.status_id)?.color || 'gray';
    add(p.deadline, `<button class="ev tg" style="--tb:${hexOf(col)}" data-act="proj-open" data-id="${p.id}" data-tip="Prazo: ${esc(p.name)}">⏱ ${esc(p.name)}</button>`);
    if (p.deadline_original && p.deadline_original !== p.deadline) add(p.deadline_original, `<button class="ev c-gray" style="text-decoration:line-through" data-act="proj-open" data-id="${p.id}" data-tip="Prazo original: ${esc(p.name)}">${esc(p.name)}</button>`);
    if (p.sent_at) add(p.sent_at, `<button class="ev c-purple" data-act="proj-open" data-id="${p.id}" data-tip="Entrega: ${esc(p.name)}">↗ ${esc(p.name)}</button>`);
  });
  db.all('tempo_tasks').forEach(t => { if (t.deadline && ids.has(t.project_id)) add(t.deadline, `<button class="ev c-blue" data-act="proj-open" data-id="${t.project_id}" data-tip="Tarefa: ${esc(t.name)}">☐ ${esc(t.name)}</button>`); });
  db.all('tempo_payments').forEach(x => { if (x.date && ids.has(x.project_id)) add(x.date, `<button class="ev c-green" data-act="proj-open" data-id="${x.project_id}" data-tip="Pagamento ${fmtMoney(x.amount)}">R$ ${esc(db.get('tempo_projects', x.project_id)?.name)}</button>`); });
  const days = [...Array(42)].map((_, i) => { const d = new Date(start); d.setDate(d.getDate() + i); return d; });
  const prev = new Date(base); prev.setMonth(prev.getMonth() - 1); const next = new Date(base); next.setMonth(next.getMonth() + 1);
  return `<div class="row" style="padding:12px 16px"><button class="btn sm icon" data-act="cal-go" data-m="${ymd(prev)}" aria-label="Mês anterior">${icon('chevL')}</button><b style="min-width:150px;text-align:center">${MONTHS[base.getMonth()][0].toUpperCase() + MONTHS[base.getMonth()].slice(1)} ${base.getFullYear()}</b><button class="btn sm icon" data-act="cal-go" data-m="${ymd(next)}" aria-label="Próximo mês">${icon('chevR')}</button><button class="btn sm" data-act="cal-go" data-m="">Hoje</button>
    <span class="grow"></span><span class="row small muted" style="gap:10px"><span>⏱ prazo</span><span>↗ entrega</span><span>☐ tarefa</span><span>R$ pagamento</span></span></div>
  <div class="table-wrap"><div class="cal" style="min-width:640px">${['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map(d => `<div class="dow">${d}</div>`).join('')}
    ${days.map(d => `<div class="day ${d.getMonth() !== base.getMonth() ? 'out' : ''} ${isToday(d) ? 'today' : ''}"><span class="d">${d.getDate()}</span>${(ev[ymd(d)] || []).join('')}</div>`).join('')}</div></div>`;
}
ACTIONS['cal-go'] = (el) => { S.proj.calMonth = el.dataset.m || null; render(); };

/* ---------- novo projeto ---------- */
function clientSelectOptions(selected) {
  let h = '<option value="">Selecione o cliente…</option>';
  agencies().forEach(a => { const cs = clients(a.id); if (cs.length) h += `<optgroup label="${esc(a.name)}">${options(cs, selected)}</optgroup>`; });
  const d = clients('__none'); if (d.length) h += `<optgroup label="Clientes diretos">${options(d, selected)}</optgroup>`;
  return h;
}
ACTIONS['proj-new'] = (el) => openProjectForm(null, el?.dataset?.client);
/* Tipo do projeto = as mesmas tags de trabalho (App, Ilustração…), mais os tipos de vídeo que disparam o fluxo. */
const projectTypeOpts = (current) => {
  const names = workTypes().map(w => w.name);
  const extra = ['Vídeo 2D', 'Vídeo 3D'].filter(x => !names.includes(x));
  const cur = current && ![...names, ...extra].includes(current) ? [current] : [];
  return ['', ...names, ...extra, ...cur];
};
const isVideoType = (t) => /^Vídeo/.test(t || '');
/* Fluxo de vídeo pré-montado: oferecido quando o tipo de trabalho é de vídeo (animação, motion, vídeo). */
const isVideoProject = (p) => isVideoType(p?.project_type) || /anima|motion|v[íi]deo/i.test(db.get('tempo_work_types', p?.work_type_id)?.name || '');
/* Projetos sem tipo de trabalho: aviso no topo de Projetos e janela para definir todos de uma vez,
   já com uma sugestão (o tipo mais usado nas sessões e tarefas do projeto). */
const projSemTipo = () => projects().filter(p => !p.archived && !p.work_type_id);
function projSemTipoBannerHTML() {
  const n = projSemTipo().length; if (!n) return '';
  return `<div class="banner info small row" style="margin:8px 12px">${icon('tag')} ${n} projeto${n > 1 ? 's' : ''} sem tipo de trabalho<span class="grow"></span><button class="btn sm primary" data-act="proj-tipos">Definir agora</button></div>`;
}
function projTipoSugerido(p) {
  const conta = {};
  db.where('tempo_time_entries', e => e.project_id === p.id && e.work_type_id).forEach(e => { conta[e.work_type_id] = (conta[e.work_type_id] || 0) + entryMs(e); });
  db.where('tempo_tasks', t => t.project_id === p.id && t.work_type_id).forEach(t => { conta[t.work_type_id] = (conta[t.work_type_id] || 0) + 1; });
  return Object.entries(conta).sort((a, b) => b[1] - a[1])[0]?.[0] || '';
}
ACTIONS['proj-tipos'] = () => {
  const lista = projSemTipo().sort((a, b) => (clientOf(a)?.name || '').localeCompare(clientOf(b)?.name || '') || a.name.localeCompare(b.name));
  const tipos = workTypes();
  const l = openLayer({ wide: true, html: `<div class="dh">${icon('tag')}<h2>Tipo de trabalho dos projetos</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div>
    <div class="db"><div class="small muted" style="margin-bottom:8px">Já vem marcado o tipo mais usado em cada projeto, quando há. Para todos iguais: <select class="input sm" data-x-todos style="width:auto;display:inline-block">${options(tipos, '', { empty: true, emptyLabel: 'aplicar a todos…' })}</select></div>
    <div class="stack" style="gap:2px;max-height:60vh;overflow:auto">${lista.map(p => `<div class="row" style="gap:10px;padding:5px 0;border-bottom:1px solid var(--line)"><div class="grow" style="min-width:0"><b>${esc(p.name)}</b> <span class="small muted">${esc(clientOf(p)?.name || '')}</span></div><select class="input sm" style="width:220px" data-pid="${p.id}">${options(tipos, projTipoSugerido(p), { empty: true, emptyLabel: '—' })}</select></div>`).join('')}</div></div>
    <div class="df"><span class="small muted grow" data-x-n></span><button class="btn" data-act="close-layer">Cancelar</button><button class="btn primary" data-x="salvar">Salvar</button></div>` });
  const conta = () => { const n = $$('[data-pid]', l.box).filter(s => s.value).length; $('[data-x-n]', l.box).textContent = `${n} de ${lista.length} com tipo`; };
  conta();
  l.box.addEventListener('change', (e) => { if (e.target.matches('[data-x-todos]') && e.target.value) $$('[data-pid]', l.box).forEach(s => { s.value = e.target.value; }); conta(); });
  l.box.addEventListener('click', (e) => {
    if (!e.target.closest('[data-x="salvar"]')) return;
    let n = 0; $$('[data-pid]', l.box).forEach(s => { if (s.value) { projSetWorkType(db.get('tempo_projects', s.dataset.pid), s.value, null); n++; } });
    l.close(); toast(`${n} projeto${n === 1 ? '' : 's'} com tipo de trabalho`); render();
  });
};
/* Muda o tipo de trabalho do projeto e leva junto as tarefas que estavam no tipo antigo (ou sem tipo);
   tarefa mudada à mão para outro tipo fica como está. */
function projSetWorkType(p, wt, antes = p?.work_type_id || null) {
  if (!p) return;
  db.update('tempo_projects', p.id, { work_type_id: wt }, true);
  db.where('tempo_tasks', t => t.project_id === p.id && (!t.work_type_id || t.work_type_id === antes)).forEach(t => db.update('tempo_tasks', t.id, { work_type_id: wt }, true));
  db.emit();
}
function openProjectForm(id, clientId, onCreated) {
  const p = id ? db.get('tempo_projects', id) : null;
  const l = openLayer({
    html: `<div class="dh"><h2>${p ? 'Editar projeto' : 'Novo projeto'}</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div>
    <form class="db" id="pf">
      <div class="field"><label for="pf-name">Nome do projeto *</label><input id="pf-name" class="input" name="name" required value="${esc(p?.name || '')}" autofocus></div>
      <div class="field"><label for="pf-client">Cliente *</label><div class="row" style="flex-wrap:nowrap"><select id="pf-client" class="input pf-client-sel" name="client_id" required tabindex="-1" aria-hidden="true">${clientSelectOptions(p?.client_id || clientId)}</select><button type="button" class="input combo-btn pf-client-btn" id="pf-client-btn" aria-haspopup="listbox" data-tip="Escolher o cliente (digite para buscar)"></button><button type="button" class="btn" data-x="newclient">${icon('plus')} Cliente</button></div><span class="hint">A agência vem do cadastro do cliente.</span></div>
      <div class="field"><label for="pf-wt">Tipo de trabalho${p ? '' : ' *'}</label><select id="pf-wt" class="input" name="work_type_id" ${p ? '' : 'required'}>${options(workTypes(), p?.work_type_id, { empty: true, emptyLabel: 'Escolha…' })}</select><span class="hint">As tarefas herdam; dá para mudar em cada tarefa sem mexer no projeto.</span></div>
      <div class="grid2">
        <div class="field"><label for="pf-st">Status</label><select id="pf-st" class="input" name="status_id">${options(statuses('work'), p?.status_id || statusByCat('work', 'todo')?.id)}</select></div>
        <div class="field"><label for="pf-pay">Pagamento</label><select id="pf-pay" class="input" name="payment_status_id">${options(statuses('payment'), p?.payment_status_id || statuses('payment')[0]?.id)}</select></div>
        <div class="field" id="pf-fee-wrap">${feeFieldInner(p, p?.client_id || clientId)}</div>
        <div class="field" data-dias-wrap><label for="pf-dl">Prazo <span class="faint small" data-tip="Projeto pode não ter prazo final (diferente das tarefas). Em branco = sem prazo; o app usa os prazos das tarefas e entregas">(opcional)</span></label><label class="check small" style="margin:2px 0 6px" data-tip="Projeto sem prazo final (diferente das tarefas): apaga a data e a hora do prazo"><input type="checkbox" data-x="sem-prazo" ${p && !p.deadline ? 'checked' : ''}> Sem prazo final</label><div class="row" data-prazo-campos style="flex-wrap:nowrap;gap:6px;${p && !p.deadline ? 'display:none' : ''}"><input id="pf-dl" type="date" class="input" name="deadline" value="${p?.deadline || ''}"><input class="input" name="deadline_time" style="width:84px" placeholder="19h" value="${horaTxt(p?.deadline_time || '')}" aria-label="Hora da entrega (digite 18h, 18:30…)" data-tip="Hora da entrega do projeto. Digite 18h, 18:30… Sem hora, vale o fim do expediente (19h)" autocomplete="off"></div>${emDiasHTML(false)}</div>
        <div class="field"><label for="pf-est">Horas estimadas</label><input id="pf-est" type="number" min="0" step="0.25" class="input" name="estimated_hours" value="${p?.estimated_hours ?? ''}"></div>
        <div class="field"><label for="pf-bud">Orçamento</label><input id="pf-bud" class="input mono" name="budget" ${moneyAttrs(p?.budget)}></div>
        <div class="field"><label for="pf-rev">Rodadas de ajuste incluídas</label><input id="pf-rev" type="number" min="0" step="1" class="input" name="revisions_included" value="${p?.revisions_included ?? 2}"></div>
      </div>
      <div class="field"><label for="pf-obs">Observação</label><input id="pf-obs" class="input" name="notes" value="${esc(p?.notes || '')}" placeholder="Acordos, parcelas, valor líquido…"></div>
      <div class="field"><label for="pf-desc">Descrição</label><textarea id="pf-desc" class="input" name="description">${esc(p?.description || '')}</textarea></div>
    </form>
    <div class="df"><button class="btn" data-act="close-layer">Cancelar</button><button class="btn primary" data-x="save">${p ? 'Salvar' : 'Criar projeto'}</button></div>`
  });
  l.box.addEventListener('submit', (e) => e.preventDefault());
  // "Sem prazo final": esconde e apaga a data e a hora do prazo; desmarcado, volta a pedir
  l.box.addEventListener('change', (e) => { if (!e.target.matches('[data-x="sem-prazo"]')) return; const w = $('[data-prazo-campos]', l.box); const sem = e.target.checked;
    if (w) w.style.display = sem ? 'none' : ''; if (sem) { const d = $('#pf-dl', l.box); if (d) d.value = ''; const h = $('[name="deadline_time"]', l.box); if (h) h.value = ''; } });
  const pfCliBtn = () => { const sel = $('#pf-client', l.box), bt = $('#pf-client-btn', l.box); if (!sel || !bt) return; const it = comboItems('client').find(x => x.id === sel.value); bt.innerHTML = (it ? it.html : '<span class="faint">Escolher cliente…</span>') + '<span class="chev">' + icon('chevD') + '</span>'; };
  pfCliBtn();
  $('#pf-client-btn', l.box)?.addEventListener('click', (e) => { e.stopPropagation(); const sel = $('#pf-client', l.box); openCombo(e.currentTarget, { kind: 'client', value: sel.value, onPick: (v) => { sel.value = v; sel.dispatchEvent(new Event('change', { bubbles: true })); pfCliBtn(); } }); });
  l.box.addEventListener('change', (e) => { if (e.target.id === 'pf-client') $('#pf-fee-wrap', l.box).innerHTML = feeFieldInner(null, e.target.value); });
  l.box.addEventListener('change', (e) => { if (e.target.id === 'pf-client' || e.target.id === 'pf-fee' || e.target.id === 'pf-pay') syncFee(l.box); });
  syncFee(l.box);
  l.box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-x]'); if (!b) return;
    if (b.dataset.x === 'newclient') { openPartyForm('client', null, (c) => { $('#pf-client', l.box).innerHTML = clientSelectOptions(c.id); pfCliBtn(); }); return; }
    const f = formData($('#pf', l.box));
    if (!f.name.trim()) return toast('Dê um nome ao projeto.');
    if (!f.client_id) return toast('Escolha o cliente.');
    if (!p && !f.work_type_id) return toast('Escolha o tipo de trabalho.');
    const dlHora = horaLer(f.deadline_time); if (dlHora === null) return toast('Não entendi a hora do prazo. Use 18, 18h30 ou 18:30.');
    const data = { name: f.name.trim(), client_id: f.client_id, work_type_id: f.work_type_id || (p ? p.work_type_id : null) || null, project_type: p ? (p.project_type || null) : null, budget: numIn(f.budget), estimated_hours: (v => v ? Math.round(v * 4) / 4 : v)(numIn(f.estimated_hours)), revisions_included: numIn(f.revisions_included), notes: f.notes, description: f.description, deadline_time: f.deadline ? (dlHora || null) : null };   // sem prazo final, sem hora
    const payId = feePayId(f.payment_status_id, l.box);
    if (p) {
      const wtAntes = p.work_type_id || null; const horaAntes = p.deadline_time || null;
      db.update('tempo_projects', p.id, data, true);
      if ((f.work_type_id || null) !== wtAntes) projSetWorkType(p, f.work_type_id || null, wtAntes);
      if (f.status_id !== p.status_id) setProjectStatus(p, f.status_id);
      if (payId !== p.payment_status_id) setPaymentStatus(p, payId);
      if ((f.deadline || '') !== (p.deadline || '')) changeDeadline(p, f.deadline, $('[data-x="sem-prazo"]', l.box)?.checked ? 'Sem prazo final' : 'Editado no formulário');
      if (f.deadline && (data.deadline_time || null) !== horaAntes) projPrazoNaLista(p.id, f.deadline, data.deadline_time);   // a hora também fica no último deadline da lista
      if ($('[data-x="sem-prazo"]', l.box)?.checked) db.update('tempo_projects', p.id, { deadline: null, deadline_original: null, deadline_time: null }, true);   // some também o prazo original
      db.emit(); toast('Projeto atualizado');
    } else {
      const np = db.insert('tempo_projects', { ...data, status_id: f.status_id, payment_status_id: payId, deadline: f.deadline || null, deadline_original: f.deadline || null, remaining_override: null, archived: false }, true);
      logEvent('project', np.id, 'created', 'Projeto criado');
      if (statusCat(f.status_id) === 'active') db.update('tempo_projects', np.id, { started_at: nowISO() }, true);
      db.emit(); toast('Projeto criado'); l.close(); if (onCreated) return onCreated(np);
      if (isVideoProject(np)) { confirmBox({ title: 'Criar fluxo de vídeo?', body: 'Cria as etapas pré-montadas (Roteiro, Conceito, Storyboard, Locução, Animação, Sonorização) com as ligações entre elas.', ok: 'Criar fluxo' }).then(ok => { if (ok) openVideoFlowDialog(np.id, () => openFlowEditor(np.id)); else openProject(np.id); }); return; }
      openProject(np.id); return;
    }
    l.close();
  });
}

/* Fee na criação do projeto: vem marcado se o cliente (ou a agência) tem fee mensal; bloqueado se não tem. */
function feeFieldInner(p, cid) {
  const fe = cid ? feeEligible(cid) : false;
  const onNow = p ? statusName(p.payment_status_id) === 'Fee' : fe;
  const hint = !cid ? 'Escolha o cliente.' : !fe ? 'Bloqueado: este cliente não tem fee mensal.' : onNow ? 'Já vem marcado: cliente com fee mensal. Desmarque se for projeto por fora.' : 'Projeto por fora do fee: cobrado por projeto.';
  return `<label class="check small"><input type="checkbox" id="pf-fee" ${fe && onNow ? 'checked' : ''} ${fe ? '' : 'disabled'}> Entra no fee mensal</label><div class="faint small">${hint}</div>`;
}
/* Projeto no fee: pagamento vira Fee e orçamento fica travado (sem valor por projeto). */
function syncFee(box) {
  const cb = $('#pf-fee', box); const pay = $('#pf-pay', box); const bud = $('#pf-bud', box);
  if (!pay || !bud) return;
  const fee = statuses('payment').find(x => x.name === 'Fee');
  const naoFat = statuses('payment').find(x => x.name === 'Não faturado');
  const on = !!(cb && cb.checked && !cb.disabled && fee);
  if (on) { pay.value = fee.id; pay.disabled = true; bud.value = ''; bud.readOnly = true; bud.dataset.tip = 'Projeto no fee não tem valor por projeto'; }
  else { pay.disabled = false; bud.readOnly = false; bud.removeAttribute('data-tip'); if (fee && pay.value === fee.id && naoFat) pay.value = naoFat.id; }
  const pess = statuses('payment').find(x => x.name === 'Projeto pessoal');
  if (pess && pay.value === pess.id) { bud.value = ''; bud.readOnly = true; bud.dataset.tip = 'Projeto pessoal não tem receita'; }
}
function feePayId(chosenId, box) {
  const fee = statuses('payment').find(x => x.name === 'Fee'); const cb = $('#pf-fee', box);
  if (fee && cb && cb.checked && !cb.disabled) return fee.id;
  if (fee && chosenId === fee.id) return statuses('payment').find(x => x.name === 'Não faturado')?.id || chosenId;
  return chosenId;
}
