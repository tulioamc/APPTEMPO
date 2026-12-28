/* =====================================================================
   REGRAS DE NEGÓCIO — tudo que calcula ou muda dados passa por aqui
   ===================================================================== */
const WEEKDAYS = ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
const MONTHS = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];

/* ---------- formatação ---------- */
const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const fmtMoney = (v) => (v === null || v === undefined || v === '' || isNaN(v)) ? '' : brl.format(Number(v));
const fmtMoney0 = (v) => brl.format(Number(v) || 0);
const pad = (n) => String(n).padStart(2, '0');
function fmtClock(ms) { ms = Math.max(0, ms); const s = Math.floor(ms / 1000); return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s % 3600 / 60))}:${pad(s % 60)}`; }
const hours = (ms) => ms / 3600000;
/* V3.05.76 (Tulio): toda duração sai em 00:00 (antes havia 2h 20, 2h20 e 45min convivendo na mesma tela). */
const fmtH = (ms) => { const m = Math.round(Math.max(0, ms || 0) / 60000); return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; };
function fmtDur(ms) { return fmtH(ms); }
function ymd(d) { d = new Date(d); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function parseYmd(s) { if (!s) return null; const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
function fmtDate(s) { if (!s) return ''; const d = typeof s === 'string' && s.length === 10 ? parseYmd(s) : new Date(s); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`; }
function fmtDateShort(s) { if (!s) return ''; const d = typeof s === 'string' && s.length === 10 ? parseYmd(s) : new Date(s); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`; }
function fmtTime(iso) { if (!iso) return '—'; const d = new Date(iso); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; }
function fmtDateTime(iso) { if (!iso) return ''; return `${fmtDate(iso)} ${fmtTime(iso)}`; }
function toLocalInput(iso) { if (!iso) return ''; const d = new Date(iso); return `${ymd(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`; }
function fromLocalInput(v) { return v ? new Date(v).toISOString() : null; }
function daysBetween(a, b) { if (!a || !b) return null; const A = typeof a === 'string' && a.length === 10 ? parseYmd(a) : new Date(a); const B = typeof b === 'string' && b.length === 10 ? parseYmd(b) : new Date(b); return Math.round((B - A) / 86400000); }
const isToday = (d) => ymd(d) === ymd(new Date());
const num = (v) => { if (v === '' || v === null || v === undefined) return null; const n = Number(String(v).replace(/\./g, '').replace(',', '.')); return isNaN(n) ? null : n; };
const numIn = (v) => { if (v === '' || v === null || v === undefined) return null; const n = Number(v); return isNaN(n) ? null : n; };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- padrões de configuração (personalizáveis) ---------- */
const DEFAULT_WORK_TYPES = [
  ['Design gráfico','blue'], ['Direção de arte','purple'], ['Branding / marcas','orange'], ['Motion graphics','pink'],
  ['Animação 2D','yellow'], ['Animação 3D','brown'], ['Ilustração 2D','green'], ['Modelagem 3D','gray'], ['Reunião','red'], ['Outro','gray']
];
const DEFAULT_STATUS = {
  work: [['A fazer','gray','todo'],['Iniciado','blue','active'],['Aguardando cliente','orange','active'],['Enviado','purple','active'],['Aprovação','pink','active'],['Stand by','brown','active'],['Concluído','green','done'],['Cancelado','red','cancelled']],
  payment: [['Não faturado','gray','open'],['Não Pago','red','open'],['Pago Parcial','yellow','open'],['Atrasado','orange','open'],['Pago','green','closed'],['Fee','blue','closed'],['Projeto pessoal','purple','closed']],
  quote: [['Rascunho','gray','open'],['Enviado','blue','open'],['Em negociação','yellow','open'],['Aprovado','green','won'],['Recusado','red','lost'],['Vencido','brown','lost']],
  reimb_pay: [['a Pagar','red','open'],['Pago','green','closed']],
  reimb_refund: [['Requisitar','orange','open'],['a Pagar','yellow','open'],['a Pagar (refeito)','yellow','open'],['Feito!','blue','closed'],['Negado','red','open'],['Parcial (Errado)','purple','open']],
  // contato do WhatsApp: 'trabalho' conta como trabalho na sessão; 'pausa' vira pausa (distração)
  wa_tipo: [['Cliente','green','trabalho'],['Agência','blue','trabalho'],['Colega','purple','trabalho'],['Fornecedor','brown','trabalho'],['Administrativo','gray','trabalho'],['Misto (mais cliente)','yellow','trabalho'],['Misto (mais amigo)','orange','pausa'],['Amigo','red','pausa'],['Serviços','teal','servico']],
  reimb_req: [['a Fazer','red','open'],['Feito','green','closed'],['Falta Nota','gray','open'],['Refeito (Negado da primeira vez)','purple','open'],['Refeito - Pagaram Menos na primeira','blue','open'],['Refazer','red','open']]
};
const DEFAULT_REMINDERS = [
  { name: 'Iniciar registro', kind: 'start', active: true, days: 'weekdays', customDays: [1,2,3,4,5], freq: 'fixed', time: '09:00', intervalHours: 1, nightWeekendOnly: false },
  { name: 'Encerrar registro', kind: 'stop', active: true, days: 'weekdays', customDays: [1,2,3,4,5], freq: 'fixed', time: '19:00', intervalHours: 1, nightWeekendOnly: false },
  { name: 'Revisar sessão longa', kind: 'review_session', active: true, days: 'all', customDays: [0,1,2,3,4,5,6], freq: 'interval', time: '09:00', intervalHours: 3, nightWeekendOnly: false },
  { name: 'Revisar o dia', kind: 'review_day', active: false, days: 'weekdays', customDays: [1,2,3,4,5], freq: 'fixed', time: '21:00', intervalHours: 1, nightWeekendOnly: false },
  { name: 'Noite e fim de semana', kind: 'context', active: true, days: 'all', customDays: [0,1,2,3,4,5,6], freq: 'interval', time: '09:00', intervalHours: 1, nightWeekendOnly: true }
];
const REMINDER_KINDS = { start: 'Iniciar registro', stop: 'Encerrar registro', review_session: 'Revisar sessão', review_day: 'Revisar o dia', context: 'Conforme o contexto', custom: 'Personalizado' };

function seedConfig() {
  // Cada parte só é semeada se ainda não existe (1/12): antes, se uma tabela estivesse vazia, tudo era semeado de novo e os lembretes se multiplicavam.
  if (!db.all('tempo_work_types').length) DEFAULT_WORK_TYPES.forEach(([name, color], i) => db.insert('tempo_work_types', { name, color, order: i, archived: false }, true));
  Object.entries(DEFAULT_STATUS).forEach(([kind, list]) => { if (!db.where('tempo_status_options', s => s.kind === kind).length) list.forEach(([name, color, category], i) => db.insert('tempo_status_options', { kind, name, color, category, order: i }, true)); });
  DEFAULT_REMINDERS.forEach(r => { if (!db.where('tempo_reminders', x => x.kind === r.kind && x.name === r.name).length) db.insert('tempo_reminders', { ...r, done: false, lastFired: null }, true); });
}

/* Funde cópias de status e tipos de trabalho (1/12): fica a mais antiga de cada nome, as referências passam para ela e as outras são apagadas.
   Roda na abertura; sem duplicados não faz nada. */
function fundirDuplicadosConfig() {
  const alvos = [['tempo_status_options', s => s.kind + '|' + String(s.name || '').trim().toLowerCase()], ['tempo_work_types', w => String(w.name || '').trim().toLowerCase()]];
  const mapa = new Map();
  alvos.forEach(([tab, chave]) => {
    const grupos = new Map();
    db.all(tab).slice().sort((a, b) => String(a.created_at || '').localeCompare(String(b.created_at || ''))).forEach(r => { const k = chave(r); if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(r); });
    grupos.forEach(l => l.slice(1).forEach(d => mapa.set(d.id, { tab, keep: l[0].id })));
  });
  if (!mapa.size) return 0;
  Object.keys(db.data || {}).forEach(tab => {
    if (alvos.some(a => a[0] === tab)) return;
    db.all(tab).forEach(r => {
      const mud = {};
      Object.keys(r).forEach(k => { const v = r[k]; if (typeof v === 'string' && mapa.has(v) && /(_id|^status|^tipo|^work)/i.test(k)) mud[k] = mapa.get(v).keep; });
      if (Object.keys(mud).length) db.update(tab, r.id, mud, true);
    });
  });
  mapa.forEach((m, id) => db.remove(m.tab, id, true));
  return mapa.size;
}

/* ---------- consultas básicas ---------- */
const statuses = (kind) => {
  // Sem opções repetidas no menu: vários registros com o mesmo nome contam como um só (o primeiro pela ordem).
  const vistos = new Set();
  return db.where('tempo_status_options', s => s.kind === kind).sort((a, b) => a.order - b.order)
    .filter(s => { const k = String(s.name || '').trim().toLowerCase(); if (vistos.has(k)) return false; vistos.add(k); return true; });
};
const statusByCat = (kind, cat) => statuses(kind).find(s => s.category === cat);
const workTypes = (all) => db.all('tempo_work_types').filter(w => all || !w.archived).sort((a, b) => a.order - b.order);
const directAgency = () => db.all('tempo_agencies').find(isDirectAgency);
/* garante a agência "Cliente Direto" e move para ela os clientes/entradas/propostas sem agência */
function ensureDirectAgency() {
  let d = directAgency();
  if (!d) d = db.insert('tempo_agencies', { name: DIRECT_AGENCY, abbr: '', color: '#D9DCE2', cnpj: '', contact: '', address: '', notes: 'Agência interna: clientes sem agência contratante.', archived: false }, true);
  db.all('tempo_clients').filter(c => !c.agency_id).forEach(c => db.update('tempo_clients', c.id, { agency_id: d.id }, true));
  db.all('tempo_quotes').filter(q => !q.agency_id && q.client_id).forEach(q => db.update('tempo_quotes', q.id, { agency_id: d.id }, true));
  db.all('tempo_time_entries').filter(e => !e.agency_id && e.client_id).forEach(e => db.update('tempo_time_entries', e.id, { agency_id: d.id }, true));
  return d;
}
const agencySort = (a, b) => (isDirectAgency(b) - isDirectAgency(a)) || a.name.localeCompare(b.name);
const agencies = () => db.all('tempo_agencies').filter(a => !a.archived).sort(agencySort);
const clients = (agencyId) => db.all('tempo_clients').filter(c => !c.archived && (agencyId === undefined || (agencyId === '__none' ? !c.agency_id : c.agency_id === agencyId))).sort((a, b) => a.name.localeCompare(b.name));
const projects = () => db.all('tempo_projects').filter(p => !p.archived);
const tasksOf = (projectId) => db.where('tempo_tasks', t => t.project_id === projectId && !t.parent_id).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
/* Tarefa fixa de reuniões (24/11): uma por projeto, tipo 'reuniao', sem prazo e fora do planejamento — só vai somando
   o tempo das reuniões do projeto. Registro de tipo de trabalho "Reunião" sem tarefa entra nela sozinho (cria se faltar). */
const ehReuniaoTk = (t) => !!t && t.tipo === 'reuniao';
const ehReuniaoWt = (wtId) => /reuni/i.test(db.get('tempo_work_types', wtId)?.name || '');
function reuniaoTarefa(pid, criar = false) {
  let t = db.where('tempo_tasks', x => x.project_id === pid && !x.parent_id && x.tipo === 'reuniao')[0];
  if (!t && criar) {
    const st = statuses('work').find(s => s.category === 'active') || statuses('work')[0];
    const wt = db.all('tempo_work_types').find(w => /reuni/i.test(w.name || ''));
    t = db.insert('tempo_tasks', { project_id: pid, parent_id: null, name: 'Reuniões', tipo: 'reuniao', status_id: st?.id || null, status_inherited: false, work_type_id: wt?.id || null, deadline: null, notes: 'Tarefa fixa: soma o tempo das reuniões do projeto (sem prazo, fora do planejamento).', order: -1, depends_on: [], owner: null }, true);
  }
  return t || null;
}
function reunioesVincular() {
  let n = 0;
  // Tarefa criada à mão com o nome "Reunião"/"Reuniões" vira a tarefa fixa de reuniões do projeto (27/11): tipo de trabalho Reunião, sem prazo nem previsto
  const wtR = db.all('tempo_work_types').find(w => /reuni/i.test(w.name || ''));
  db.where('tempo_tasks', t => !t.parent_id && t.tipo !== 'reuniao' && /^\s*reuni(ão|ao|ões|oes)\s*$/i.test(t.name || '')
    && !db.where('tempo_tasks', x => x.project_id === t.project_id && x.tipo === 'reuniao').length).forEach(t => {
    db.update('tempo_tasks', t.id, { tipo: 'reuniao', work_type_id: wtR?.id || t.work_type_id || null, deadline: null, est_min: null }, true); n++;
    if (wtR) db.where('tempo_time_entries', e => e.task_id === t.id && e.work_type_id !== wtR.id).forEach(e => db.update('tempo_time_entries', e.id, { work_type_id: wtR.id }, true));
  });
  db.where('tempo_time_entries', e => e.project_id && !e.task_id && ehReuniaoWt(e.work_type_id)).forEach(e => {
    const t = reuniaoTarefa(e.project_id, true); if (!t) return;
    db.update('tempo_time_entries', e.id, { task_id: t.id }, true); n++;
  });
  if (n) db.emit();
  return n;
}
const subtasksOf = (taskId) => db.where('tempo_tasks', t => t.parent_id === taskId).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
const clientOf = (p) => db.get('tempo_clients', p?.client_id);
const agencyOf = (p) => { const c = clientOf(p); return c ? db.get('tempo_agencies', c.agency_id) : null; };

/* ---------- tempo ---------- */
function entryMs(e, at = Date.now()) {
  return (e.segments || []).reduce((sum, s) => sum + ((s.e ? new Date(s.e) : at) - new Date(s.s)), 0);
}
/* Pausas são as lacunas entre segmentos. Bruto = do início ao fim; pausas = soma das lacunas; líquido = entryMs. */
/* Lacunas que são pausa (o motivo fica no segmento anterior). Lacuna "moved" = trecho que saiu desta sessão para outro projeto: não é pausa. */
/* Lacuna "fora" = tempo que não é deste lançamento (trecho movido para outro projeto, ou tempo em outros programas no destino). Não é pausa nem entra no bruto. */
const isForaWhy = (w) => w === 'moved' || w === 'fora';
function entryGaps(e) { const segs = e.segments || []; const out = []; for (let i = 0; i < segs.length - 1; i++) { const a = segs[i].e, b = segs[i + 1].s; if (a && b && new Date(b) > new Date(a) && !isForaWhy(segs[i].why)) out.push({ s: a, e: b, why: segs[i].why || null }); } return out; }
/* Trecho apagado da sessão: a lacuna que ele deixa não é pausa nem entra no bruto ("fora").
   Marca o segmento que vem logo antes da lacuna onde [a,b] cai (ex.: computador fechado a noite inteira). */
function segsMarkFora(segs, a, b) {
  const T = (x) => new Date(x).getTime();
  const list = segs || [];
  return list.map((s, i) => {
    const prox = list[i + 1];
    if (!s.e || !prox || !prox.s || isForaWhy(s.why)) return s;
    const cabe = T(s.e) <= a + 1000 && T(prox.s) >= b - 1000 && T(prox.s) > T(s.e);
    return cabe ? { ...s, why: 'fora' } : s;
  });
}
/* Lacunas de trecho movido: saem do bruto da sessão de origem (o tempo já está no projeto de destino). */
/* Intervalos do bruto de uma sessão (início→fim, sem as lacunas movidas). */
function entryBruIntervals(e, at = Date.now()) {
  const segs = e.segments || []; if (!segs.length) return [];
  const out = []; let a = new Date(segs[0].s).getTime();
  for (let i = 0; i < segs.length - 1; i++) {
    const end = segs[i].e ? new Date(segs[i].e).getTime() : at, start = new Date(segs[i + 1].s).getTime();
    if (isForaWhy(segs[i].why) && segs[i].e && start > end) { if (end > a) out.push([a, end]); a = start; }
  }
  const l = segs[segs.length - 1]; const b = l.e ? new Date(l.e).getTime() : at;
  if (b > a) out.push([a, b]);
  return out;
}
/* Pausas do conjunto de sessões, sobrepostas: um horário só é pausa se nenhuma sessão do conjunto estiver trabalhando nele.
   Assim, tempo parado numa sessão enquanto outra roda não conta como pausa (e o "fora" de trecho movido fica de fora). */
function pauseGapsOf(list, at = Date.now()) {
  // trabalho de TODAS as sessões (não só da lista): tempo parado aqui enquanto você trabalhava em outro projeto não é pausa
  const work = db.all('tempo_time_entries').flatMap(e => (e.segments || []).filter(x => x.s).map(x => [new Date(x.s).getTime(), x.e ? new Date(x.e).getTime() : at])).sort((x, y) => x[0] - y[0]);
  const merged = [];
  work.forEach(([a, b]) => { const l = merged[merged.length - 1]; if (l && a <= l[1]) l[1] = Math.max(l[1], b); else merged.push([a, b]); });
  const out = [];
  list.forEach(e => entryGaps(e).forEach(g => {
    const gs = new Date(g.s).getTime(), ge = new Date(g.e).getTime();
    let s0 = gs; const pieces = [];
    merged.forEach(([a, b]) => { if (b <= s0 || a >= ge) return; if (a > s0) pieces.push([s0, a]); s0 = Math.max(s0, b); });
    if (s0 < ge) pieces.push([s0, ge]);
    pieces.forEach(([p, q]) => { if (q > p) out.push({ s: new Date(p).toISOString(), e: new Date(q).toISOString(), why: g.why }); });
  }));
  return out;
}
function entryBrutoMs(e, at = Date.now()) { return entryBruIntervals(e, at).reduce((t, [a, b]) => t + (b - a), 0); }
/* Bruto de vários lançamentos sem contar duas vezes o mesmo horário: une os intervalos (início→fim de cada um) e soma só o coberto. */
function unionBrutoMs(list, at = Date.now()) {
  const iv = list.flatMap(e => entryBruIntervals(e, at)).sort((x, y) => x[0] - y[0]);
  let total = 0, cs = null, ce = null;
  iv.forEach(([a, b]) => { if (cs === null || a > ce) { if (cs !== null) total += ce - cs; cs = a; ce = b; } else if (b > ce) ce = b; });
  if (cs !== null) total += ce - cs;
  return total;
}
/* Trava anti-duplicata: já existe um lançamento do projeto que cobre inteiro estes segmentos? Nesse caso não se cria outro. */
function segsCoveredIn(segs, pid, excludeId) {
  const T = (x) => new Date(x).getTime();
  return !!segs.length && db.all('tempo_time_entries').some(x => x.project_id === pid && x.id !== excludeId && segs.every(m => (x.segments || []).some(s => s.e && T(s.s) <= T(m.s) + 1000 && T(s.e) >= T(m.e) - 1000)));
}
const entryStart = (e) => e.segments?.[0]?.s;
const entryEnd = (e) => { const l = e.segments?.[e.segments.length - 1]; return l ? l.e : null; };
const openEntries = () => db.all('tempo_time_entries').filter(e => e.state === 'running' || e.state === 'paused');
// a sessão em foco: a que está rodando; se não houver, a última pausada
const activeEntry = () => openEntries().find(e => e.state === 'running') || openEntries()[0] || null;
function entriesOn(day) { const k = ymd(day); return db.all('tempo_time_entries').filter(e => entryStart(e) && ymd(entryStart(e)) === k).sort((a, b) => new Date(entryStart(b)) - new Date(entryStart(a))); }
function entryPath(e) {
  const p = db.get('tempo_projects', e.project_id), t = db.get('tempo_tasks', e.task_id);
  const parent = t?.parent_id ? db.get('tempo_tasks', t.parent_id) : null;
  const c = p ? clientOf(p) : db.get('tempo_clients', e.client_id);
  const a = c ? db.get('tempo_agencies', c.agency_id) : db.get('tempo_agencies', e.agency_id);
  return { agency: a, client: c, project: p, task: parent || t, subtask: parent ? t : null };
}
function entryTitle(e) {
  const x = entryPath(e);
  if (x.subtask) return x.subtask.name; if (x.task) return x.task.name; if (x.project) return x.project.name;
  return e.notes ? e.notes.split('\n')[0].slice(0, 60) : 'Sessão avulsa';
}
function projectMs(pid) { return db.where('tempo_time_entries', e => e.project_id === pid).reduce((s, e) => s + entryMs(e), 0); }
function taskMs(tid) { const ids = [tid, ...subtasksOf(tid).map(s => s.id)]; return db.where('tempo_time_entries', e => ids.includes(e.task_id)).reduce((s, e) => s + entryMs(e), 0); }
/* Tempo de ajuste = sessão ligada a um pedido (revision_id), ou em tarefa ligada a um pedido, ou em tarefa "(Ajuste NN)". */
function entryEhAjuste(e) {
  if (!e) return false; if (e.revision_id) return true;
  const t = e.task_id ? db.get('tempo_tasks', e.task_id) : null; if (!t) return false;
  const mae = t.parent_id ? db.get('tempo_tasks', t.parent_id) : null;
  return !!(t.revision_id || ADJUST_RE.test(t.name || '') || (mae && (mae.revision_id || ADJUST_RE.test(mae.name || ''))));
}
function entryRevisionId(e) {
  if (e.revision_id) return e.revision_id; const t = e.task_id ? db.get('tempo_tasks', e.task_id) : null; const mae = t?.parent_id ? db.get('tempo_tasks', t.parent_id) : null;
  return t?.revision_id || mae?.revision_id || null;
}
function revisionMs(pid) { return db.where('tempo_time_entries', e => e.project_id === pid && entryEhAjuste(e)).reduce((s, e) => s + entryMs(e), 0); }

/* ---------- financeiro ---------- */
const paymentsOf = (pid) => db.where('tempo_payments', p => p.project_id === pid).sort((a, b) => (a.date || '').localeCompare(b.date || ''));
const paidOf = (p) => paymentsOf(p.id).reduce((s, x) => s + (Number(x.amount) || 0), 0);
function remainingOf(p) {
  if (statusCat(p.status_id) === 'cancelled') return 0; // trabalho cancelado nunca será pago
  // pago/fechado vale antes do "restante" antigo (importado do Notion), que senão continuava como a receber
  if (db.get('tempo_status_options', p.payment_status_id)?.category === 'closed') return 0;
  if (p.remaining_override !== null && p.remaining_override !== undefined && p.remaining_override !== '') return Number(p.remaining_override);
  if (p.budget === null || p.budget === undefined || p.budget === '') return null;
  return Math.max(0, Number(p.budget) - paidOf(p));
}
function effectiveRate(p) {
  const ms = projectMs(p.id); if (ms < 60000) return null;
  const base = Number(p.budget) || paidOf(p); if (!base) return null; return base / hours(ms);
}

/* ---------- histórico ---------- */
function logEvent(entity, entityId, type, description, from = null, to = null, extra = {}) {
  return db.insert('tempo_status_history', { entity, entity_id: entityId, type, description, from, to, at: extra.at || nowISO(), project_id: extra.project_id || (entity === 'project' ? entityId : null) }, true);
}
const historyOf = (projectId) => db.where('tempo_status_history', h => h.project_id === projectId).sort((a, b) => b.at.localeCompare(a.at));
const statusName = (id) => db.get('tempo_status_options', id)?.name || '—';

/* Muda o status do projeto e propaga só para tarefas/subtarefas que ainda herdam. */
/* V3.04.30: concluir (ou entregar) uma tarefa/projeto encerra o cronômetro e os registros abertos dela. Antes o relógio continuava contando. */
function encerrarRegistrosDe(filtro) {
  const abertos = db.all('tempo_time_entries').filter(e => ['running', 'paused'].includes(e.state) && filtro(e));
  abertos.forEach(e => { try { stopEntry(e, null, null); } catch (x) { console.warn('encerrar registro', x); } });
  return abertos.length;
}
function setProjectStatus(p, statusId) {
  if (p.status_id === statusId) return;
  const from = p.status_id;
  db.update('tempo_projects', p.id, { status_id: statusId }, true);
  logEvent('project', p.id, 'status', `Status: ${statusName(from)} → ${statusName(statusId)}`, from, statusId);
  const st = db.get('tempo_status_options', statusId);
  const ms = { active: 'started_at', done: 'completed_at' }[st?.category];
  if (ms && !p[ms]) db.update('tempo_projects', p.id, { [ms]: nowISO() }, true);
  if (st?.name === 'Enviado' && !p.sent_at) db.update('tempo_projects', p.id, { sent_at: nowISO() }, true);
  let n = 0;
  db.where('tempo_tasks', t => t.project_id === p.id && t.status_inherited !== false).forEach(t => {
    if (t.status_id !== statusId) { db.update('tempo_tasks', t.id, { status_id: statusId }, true); n++; }
  });
  if (n) logEvent('project', p.id, 'propagation', `${n} tarefa(s) herdaram o novo status`, null, null, { project_id: p.id });
  if (st?.category === 'done') encerrarRegistrosDe(e => e.project_id === p.id);
  db.emit();
}
/* Mudança manual em tarefa: vira exceção e não propaga para cima nem para irmãs. */
function setTaskStatus(t, statusId) {
  if (t.status_id === statusId && t.status_inherited === false) return;
  const from = t.status_id;
  db.update('tempo_tasks', t.id, { status_id: statusId, status_inherited: false }, true);
  logEvent('task', t.id, 'status', `${t.parent_id ? 'Subtarefa' : 'Tarefa'} “${t.name}”: ${statusName(from)} → ${statusName(statusId)}`, from, statusId, { project_id: t.project_id });
  if (statusCat(statusId) === 'active') { reopenProjectIfDone(t.project_id); iniciarProjetoSeAFazer(t.project_id); }
  // V3.04.50: tarefa reaberta (volta para "A fazer") num projeto concluído: pergunta se reabre o projeto como "A fazer"
  else if (statusCat(statusId) === 'todo' && ['done', 'cancelled'].includes(statusCat(from)) && typeof confirmBox === 'function') {
    const pr = db.get('tempo_projects', t.project_id);
    if (pr && ['done', 'cancelled'].includes(statusCat(pr.status_id))) setTimeout(async () => {
      if (!await confirmBox({ title: 'Reabrir o projeto?', body: `A tarefa “${esc(t.name)}” foi reaberta, mas o projeto <b>${esc(pr.name)}</b> está ${esc(statusName(pr.status_id).toLowerCase())}. Colocar o projeto como “A fazer”?`, ok: 'Reabrir como A fazer', no: 'Deixar como está' })) return;
      const todo = statusByCat('work', 'todo'); if (!todo) return;
      db.update('tempo_projects', pr.id, { status_id: todo.id }, true);
      logEvent('project', pr.id, 'status', `Status: ${statusName(pr.status_id)} → ${todo.name} (tarefa reaberta)`, pr.status_id, todo.id);
      db.emit();
    }, 0);
  }
  if (statusCat(statusId) === 'done' && t.revision_id) { const rv = db.get('tempo_revisions', t.revision_id); if (rv && !rv.resent_at && db.where('tempo_tasks', y => y.revision_id === rv.id && y.id !== t.id).every(y => ['done', 'cancelled'].includes(statusCat(y.status_id)))) { db.update('tempo_revisions', rv.id, { resent_at: nowISO() }, true); logEvent('revision', rv.id, 'resent', `Reenvio da rodada ${rv.number} (todas as tarefas concluídas)`, null, null, { project_id: t.project_id }); } }   // V3.04.78: concluir a tarefa do ajuste marca o pedido como reenviado
  if (statusCat(statusId) === 'done') { startDependentTasks(t); encerrarRegistrosDe(e => e.task_id === t.id || (e.task_id && (db.get('tempo_tasks', e.task_id) || {}).parent_id === t.id)); }
  db.emit();
  if (['done', 'cancelled'].includes(statusCat(statusId)) && typeof perguntaFimProjeto === 'function') setTimeout(() => perguntaFimProjeto(t.project_id), 0);
}
/* Fluxo pré-montado de vídeo: cada etapa com seu responsável e as dependências entre elas. */
const VIDEO_FLOW = [
  { key: 'roteiro', name: 'Roteiro', owner: 'Roteirista', after: [] },
  { key: 'conceito', name: 'Conceito (KV)', owner: 'Túlio', after: ['roteiro'] },
  { key: 'storyboard', name: 'Storyboard', owner: 'Túlio', after: ['conceito'] },
  { key: 'locucao', name: 'Locução', owner: 'Locutor', after: ['conceito'] },
  { key: 'animacao', name: 'Animação', owner: 'Túlio', after: ['storyboard', 'locucao'] },
  { key: 'sonorizacao', name: 'Sonorização', owner: 'Túlio', after: ['animacao'] },
];
/* Status "parado": esperando outra pessoa ou pausado (Aguardando cliente, Enviado, Aprovação, Stand by). Não entra no
   planejamento e não fica "atrasado". */
const STATUS_PARADO_RE = /aguardando|enviado|aprova|stand ?by|pausad|cont[íi]nuo/i;
/* V3.04.83 (Tulio): status "Contínuo" para o que sempre existe e não precisa ser acompanhado (ex.: Fee Mensal).
   Conta como ativo (dá para registrar tempo), mas fica por último nas listas, não entra no planejamento nem atrasa e não muda sozinho. */
const projContinuo = (p) => /^cont[íi]nuo$/i.test(db.get('tempo_status_options', p?.status_id)?.name || '');
function statusParado(id) { const s = db.get('tempo_status_options', id); return !!s && s.category === 'active' && STATUS_PARADO_RE.test(s.name || ''); }
/* V3.05.59 (Tulio): "se está em Aprovação, não está atrasado". Vale para projeto e tarefa (pelo status dela ou do projeto):
   parado, a data aparece normal, sem vermelho, sem "Xd atrasado" e sem contagem. Toda tela que marca atraso usa isto. */
const prazoParado = (x) => !!x && (statusParado(x.status_id) || (!!x.project_id && statusParado(db.get('tempo_projects', x.project_id)?.status_id)));
/* Entregas (deadlines) do projeto: marcos entre as tarefas. Cada uma fica depois de uma tarefa (depois = id da tarefa;
   null = no topo) e vale para o bloco de tarefas acima dela, até a entrega anterior: essas tarefas não podem passar da
   data e hora da entrega. Guardado em projEntregas { pid: [{ id, nome, dia, hora, depois }] }. */
const projEntregas = (pid) => ((db.setting('projEntregas', {}) || {})[pid] || []);
/* Nome padrão do deadline (V3.05.82, Tulio): "Entrega 01", depois 02… segue o maior número já usado no projeto. */
function entregaNomePadrao(pid) {
  const n = projEntregas(pid).reduce((m, e) => Math.max(m, Number(/^\s*entrega\s+(\d+)\s*$/i.exec(e.nome || '')?.[1]) || 0), 0);
  return `Entrega ${String(n + 1).padStart(2, '0')}`;
}
function projEntregasSalvar(pid, lista) { const m = { ...(db.setting('projEntregas', {}) || {}) }; m[pid] = lista; db.setSetting('projEntregas', m); }
/* Lista na ordem da tela: [{ tipo: 'tarefa', t } | { tipo: 'entrega', e }] (só tarefas de topo). */
function projSequencia(pid) {
  const tks = tasksOf(pid); const ents = projEntregas(pid); const ids = new Set(tks.map(t => t.id)); const out = [];
  ents.filter(e => !e.depois).forEach(e => out.push({ tipo: 'entrega', e }));
  tks.forEach(t => { out.push({ tipo: 'tarefa', t }); ents.filter(e => e.depois === t.id).forEach(e => out.push({ tipo: 'entrega', e })); });
  ents.filter(e => e.depois && !ids.has(e.depois)).forEach(e => out.push({ tipo: 'entrega', e }));
  return out;
}
/* Entrega que vale para cada tarefa (a primeira entrega abaixo dela na lista): { tid: entrega } */
/* V3.04.86 (Tulio): a tarefa fixa de Reuniões não pertence a nenhum deadline (nunca conclui e segurava a entrega). */
/* V3.04.26 — tarefa "fora do deadline" (setting tkSemPrazo: [ids]): fica na lista acima do deadline, mas sem prazo. */
const tkForaDoDeadline = (id) => (db.setting('tkSemPrazo', []) || []).includes(id);
function projEntregaDasTarefas(pid) {
  const seq = projSequencia(pid); const m = {}; let pend = [];
  seq.forEach(x => { if (x.tipo === 'tarefa') { if (!tkForaDoDeadline(x.t.id) && !ehReuniaoTk(x.t)) pend.push(x.t.id); } else { pend.forEach(id => { m[id] = x.e; }); pend = []; } });
  return m;
}
/* V3.04.05 — Prazo do projeto = o último deadline da lista (regra do Tulio, 07/12). Só vale para projetos que têm
   deadlines na lista. Se o último item (sem contar a tarefa fixa de Reuniões) é um deadline com data, o prazo do projeto
   é essa data/hora; se depois dele há tarefa (ex.: um ajuste), o projeto fica sem prazo até haver um deadline no fim. */
function projPrazoDaLista(pid) {
  if (!projEntregas(pid).length) return undefined;
  // V3.04.83 (Tulio): tarefa cancelada não conta para o deadline (não segura o prazo do projeto)
  const seq = projSequencia(pid).filter(x => x.tipo === 'entrega' || (!ehReuniaoTk(x.t) && db.get('tempo_status_options', x.t.status_id)?.category !== 'cancelled'));
  const u = seq[seq.length - 1];
  return u && u.tipo === 'entrega' && u.e.dia ? { deadline: u.e.dia, deadline_time: u.e.hora || null } : { deadline: null, deadline_time: null };
}
function projPrazoSincronizar(pid) {
  const p = db.get('tempo_projects', pid); if (!p) return false;
  const alvo = projPrazoDaLista(pid); if (!alvo) return false;
  if ((p.deadline || null) === alvo.deadline && (p.deadline_time || null) === alvo.deadline_time) return false;
  const patch = { deadline: alvo.deadline, deadline_time: alvo.deadline_time };
  if (!p.deadline_original && alvo.deadline) patch.deadline_original = alvo.deadline;
  db.update('tempo_projects', pid, patch, true);
  logEvent('project', pid, 'deadline', alvo.deadline ? `Prazo segue o último deadline: ${fmtDate(alvo.deadline)}${alvo.deadline_time ? ' ' + alvo.deadline_time : ''}` : 'Sem prazo: há tarefa depois do último deadline', p.deadline || null, alvo.deadline);
  return true;
}
/* V3.05.53 (Tulio: "mudei o prazo e ele fica voltando"): o prazo do projeto segue o último deadline da lista, então mudar o
   prazo na Visão geral, na tabela ou no formulário muda esse deadline; se há tarefa depois dele, cria um deadline no fim.
   hora: undefined = não mexe na hora. */
function projPrazoNaLista(pid, dia, hora) {
  const ents = projEntregas(pid); if (!ents.length) return false;
  const seq = projSequencia(pid).filter(x => x.tipo === 'entrega' || (!ehReuniaoTk(x.t) && db.get('tempo_status_options', x.t.status_id)?.category !== 'cancelled'));
  const u = seq[seq.length - 1]; if (!u) return false;
  if (u.tipo === 'entrega') { projEntregasSalvar(pid, ents.map(e => e.id === u.e.id ? { ...e, dia: dia || null, ...(hora !== undefined ? { hora: hora || null } : {}) } : e)); return true; }
  if (!dia) return false;   // já está sem prazo: há tarefa depois do último deadline
  projEntregasSalvar(pid, [...ents, { id: uid(), nome: `ENTREGA ${String(ents.length + 1).padStart(2, '0')}`, dia, hora: hora || '19:00', depois: u.t.id }]);
  return true;
}
function projPrazosSincronizar() {
  let mudou = false;
  Object.keys(db.setting('projEntregas', {}) || {}).forEach(pid => { if (projPrazoSincronizar(pid)) mudou = true; });
  if (mudou) db.emit();
}
const entregaData = (e) => e && e.dia ? new Date(`${e.dia}T${e.hora || '19:00'}:00`) : null;
/* Prazo da tarefa criada por último no projeto (tarefa nova começa com ele). */
function ultimoPrazoDoProjeto(pid) {
  const t = db.where('tempo_tasks', x => x.project_id === pid && x.deadline).sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))[0];
  return t ? { deadline: t.deadline, deadline_time: t.deadline_time || null } : { deadline: null, deadline_time: null };
}
/* Responsável é você: vazio, "Eu" ou "Tulio"/"Túlio" (padrão das tarefas novas). */
const souEu = (owner) => !owner || /^(eu|t[uú]lio)$/i.test(String(owner).trim());
function createVideoFlow(pid, names = {}) {
  const todo = db.where('tempo_status_options', s => s.kind === 'work' && s.category === 'todo')[0];
  const ids = {};
  VIDEO_FLOW.forEach((s, i) => { ids[s.key] = db.insert('tempo_tasks', { project_id: pid, parent_id: null, name: s.name, status_id: todo?.id || null, status_inherited: false, deadline: null, notes: '', order: i, work_type_id: null, owner: names[s.key] || s.owner, depends_on: [] }, true).id; });
  VIDEO_FLOW.forEach(s => db.update('tempo_tasks', ids[s.key], { depends_on: s.after.map(k => ids[k]) }, true));
  logEvent('project', pid, 'created', 'Fluxo de vídeo criado (pré-montado)', null, null, { project_id: pid });
  db.emit();
}
/* Ligação entre tarefas: quando todas as dependências de uma tarefa "A fazer" estão concluídas, ela entra em andamento sozinha. */
function startDependentTasks(done) {
  const todo = db.where('tempo_status_options', s => s.kind === 'work' && s.category === 'todo')[0];
  const active = db.where('tempo_status_options', s => s.kind === 'work' && s.category === 'active').sort((a, b) => (a.order ?? 99) - (b.order ?? 99))[0];
  if (!active) return;
  db.where('tempo_tasks', x => x.project_id === done.project_id && Array.isArray(x.depends_on) && x.depends_on.includes(done.id)).forEach(x => {
    const deps = x.depends_on.map(id => db.get('tempo_tasks', id)).filter(Boolean);
    if (!deps.length || !deps.every(d => statusCat(d.status_id) === 'done')) return;
    if (todo && x.status_id !== todo.id) return;
    db.update('tempo_tasks', x.id, { status_id: active.id, status_inherited: false }, true);
    logEvent('task', x.id, 'status', `Tarefa “${x.name}” começou automaticamente (dependências concluídas)`, todo?.id || null, active.id, { project_id: x.project_id });
  });
}
/* Projeto concluído com tarefa ativa não pode continuar concluído: volta para "em andamento". */
/* Projeto "A fazer" que começou (tarefa em andamento ou tempo registrado) passa sozinho para "Em andamento". */
function iniciarProjetoSeAFazer(pid) {
  const pr = db.get('tempo_projects', pid); if (!pr || statusCat(pr.status_id) !== 'todo') return;
  const ativos = db.where('tempo_status_options', s => s.kind === 'work' && s.category === 'active');
  const act = ativos.find(s => /^(iniciado|em andamento)$/i.test((s.name || '').trim())) || ativos.sort((a, b) => (a.order ?? 99) - (b.order ?? 99))[0]; if (!act) return;
  db.update('tempo_projects', pid, { status_id: act.id, started_at: pr.started_at || nowISO() }, true);
  logEvent('project', pid, 'status', `Status: ${statusName(pr.status_id)} → ${act.name} (começou)`, pr.status_id, act.id);
}
/* V3.04.75 (Tulio): começou a registrar uma tarefa "A fazer" → ela passa sozinha para "Em andamento" (a mãe também, se for subtarefa). */
function iniciarTarefaSeAFazer(tid) {
  const ativos = db.where('tempo_status_options', s => s.kind === 'work' && s.category === 'active');
  const act = ativos.find(s => /^(iniciado|em andamento)$/i.test((s.name || '').trim())) || ativos.sort((a, b) => (a.order ?? 99) - (b.order ?? 99))[0]; if (!act) return;
  const t = db.get('tempo_tasks', tid); if (!t) return;
  [t, t.parent_id ? db.get('tempo_tasks', t.parent_id) : null].forEach(x => { if (x && statusCat(x.status_id) === 'todo') setTaskStatus(x, act.id); });
}
function reopenProjectIfDone(pid) {
  const pr = db.get('tempo_projects', pid); if (!pr || statusCat(pr.status_id) !== 'done') return;
  const act = db.where('tempo_status_options', s => s.kind === 'work' && s.category === 'active').sort((a, b) => (a.order ?? 99) - (b.order ?? 99))[0];
  if (!act) return;
  db.update('tempo_projects', pid, { status_id: act.id }, true);
  logEvent('project', pid, 'status', `Status: ${statusName(pr.status_id)} → ${act.name} (reaberto automaticamente)`, pr.status_id, act.id);
}
/* Status inicial de tarefa nova: se o projeto está concluído, a tarefa nasce "A fazer" e reabre o projeto. */
/* V3.04.83 (Tulio): tarefa (post) recém-adicionada começa sempre "A fazer", mesmo com o projeto já iniciado. */
function newTaskStatusId(pid) {
  const pr = db.get('tempo_projects', pid);
  return db.where('tempo_status_options', s => s.kind === 'work' && s.category === 'todo')[0]?.id || pr?.status_id || null;
}
function resetTaskInheritance(t) {
  const p = db.get('tempo_projects', t.project_id);
  db.update('tempo_tasks', t.id, { status_inherited: true, status_id: p.status_id }, true);
  logEvent('task', t.id, 'status', `“${t.name}” voltou a herdar o status do projeto`, null, null, { project_id: t.project_id });
  db.emit();
}
function setPaymentStatus(p, statusId) {
  if (p.payment_status_id === statusId) return;
  const from = p.payment_status_id;
  db.update('tempo_projects', p.id, { payment_status_id: statusId }, true);
  logEvent('project', p.id, 'payment_status', `Pagamento: ${statusName(from)} → ${statusName(statusId)}`, from, statusId);
  db.emit();
}
function changeDeadline(p, newDate, reason) {
  if ((p.deadline || '') === (newDate || '')) return;
  const from = p.deadline || null;
  const patch = { deadline: newDate || null };
  if (!p.deadline_original && newDate) patch.deadline_original = newDate;
  db.update('tempo_projects', p.id, patch, true);
  projPrazoNaLista(p.id, newDate || null);
  if (from) {
    db.insert('tempo_deadline_changes', { project_id: p.id, from, to: newDate, reason: reason || '', at: nowISO() }, true);
    logEvent('project', p.id, 'deadline', `Prazo: ${fmtDate(from)} → ${newDate ? fmtDate(newDate) : 'sem prazo'}${reason ? ' — ' + reason : ''}`, from, newDate);
  } else if (newDate) logEvent('project', p.id, 'deadline', `Prazo definido: ${fmtDate(newDate)}`, null, newDate);
  db.emit();
}
/* Prazo de tarefa: adiamento com motivo fica no histórico da tarefa (não conta como adiamento do projeto). */
function changeTaskDeadline(t, newDate, reason, isAdjust = false) {
  if (isAdjust && t.deadline && newDate) return createAdjustTask(t, newDate, reason);
  if ((t.deadline || '') === (newDate || '')) return;
  const from = t.deadline || null;
  db.update('tempo_tasks', t.id, { deadline: newDate || null }, true);
  if (from) {
    db.insert('tempo_deadline_changes', { project_id: t.project_id, task_id: t.id, from, to: newDate, reason: reason || '', at: nowISO() }, true);
    logEvent('task', t.id, 'deadline', `Prazo da tarefa “${t.name}”: ${fmtDate(from)} → ${newDate ? fmtDate(newDate) : 'sem prazo'}${reason ? ' — ' + reason : ''}`, from, newDate, { project_id: t.project_id });
  }
  db.emit();
}
/* Ajuste: a tarefa original fica como foi entregue; o novo prazo vai para uma tarefa "nome (Ajuste NN)" (V3.04.02;
   antes "Ajuste NN: nome" e "[Ajuste NN] nome", que continuam valendo). */
const ADJUST_RE = /^(?:\[Ajuste \d+\]|Ajuste \d+:)\s*|\s*\(Ajuste \d+\)$/;
/* V3.04.78 (Tulio): UMA entrada só para ajuste. Todo ajuste (gaveta "+ Ajuste", mudança de prazo marcada como ajuste,
   "este tempo é ajuste?" ao gravar, "Novo pedido" na aba Ajustes) passa por aqui e cria os dois lados ligados:
   o pedido (tempo_revisions, aba Ajustes) e a tarefa "nome (Ajuste NN)" (tempo_tasks.revision_id). O tempo gravado na
   tarefa recebe o revision_id sozinho (store.insert). Relatórios leem por entryEhAjuste(). */
/* V3.05.36: número do próximo ajuste de um trabalho (conta os ajustes que já existem da tarefa original). */
const ajusteProximoNum = (pid, base) => db.where('tempo_tasks', x => x.project_id === pid && x.name.replace(ADJUST_RE, '') === base && ADJUST_RE.test(x.name)).length + 1;
/* Nome que o "+ Ajuste" vai criar a partir desta tarefa (original ou um ajuste dela): "nome original (Ajuste NN)". */
const ajusteProximoNome = (t) => { const base = t.name.replace(ADJUST_RE, ''); return `${base} (Ajuste ${String(ajusteProximoNum(t.project_id, base)).padStart(2, '0')})`; };
function criarAjuste({ t = null, project_id, descricao = '', quem = '', quando = null, newDate = null, reason = '', revId = null }) {
  const pid = t ? t.project_id : project_id;
  const base = t ? t.name.replace(ADJUST_RE, '') : (String(descricao).trim().split('\n')[0].slice(0, 50) || 'Ajuste');
  const n = ajusteProximoNum(pid, base);
  const todo = db.where('tempo_status_options', s => s.kind === 'work' && s.category === 'todo')[0];
  const pr0 = db.get('tempo_projects', pid);
  const nt = db.insert('tempo_tasks', { project_id: pid, parent_id: t?.parent_id || null, name: `${base} (Ajuste ${String(n).padStart(2, '0')})`, status_id: todo?.id || t?.status_id || null, status_inherited: false, deadline: newDate, notes: reason || descricao || '', order: Math.max(99, ...db.where('tempo_tasks', x => x.project_id === pid && (x.parent_id || null) === (t?.parent_id || null)).map(x => Number(x.order) || 0)) + 1, work_type_id: t?.work_type_id || pr0?.work_type_id || null }, true);
  logEvent('task', nt.id, 'created', `Ajuste ${String(n).padStart(2, '0')} de “${base}”${reason ? ' — ' + reason : ''}`, null, null, { project_id: pid });
  /* Um pedido do cliente pode virar várias tarefas (KV horizontal, KV vertical, apresentação…): revId junta a tarefa a um pedido que já existe. */
  let rv = revId ? db.get('tempo_revisions', revId) : null;
  if (rv) {
    db.update('tempo_tasks', nt.id, { revision_id: rv.id }, true);
    if (rv.resent_at) db.update('tempo_revisions', rv.id, { resent_at: null }, true);   // entrou tarefa nova: o pedido volta a "em ajuste"
    if (/\(Ajuste \d+\)( — .*)?$/.test(rv.description || '') && !/^Pedido:/.test(rv.description)) {   // descrição automática: lista todas as tarefas do pedido
      const ts = db.where('tempo_tasks', y => y.revision_id === rv.id); const nn = (nt.name.match(/\(Ajuste (\d+)\)$/) || [])[1] || '01';
      db.update('tempo_revisions', rv.id, { description: ts.map(y => y.name.replace(ADJUST_RE, '')).join(', ') + ` (Ajuste ${nn})` }, true);
    }
    logEvent('revision', rv.id, 'revision', `Pedido de ajuste ${rv.number}: + tarefa “${nt.name}”`, null, null, { project_id: pid });
  } else {
    const rn = db.where('tempo_revisions', r => r.project_id === pid).length + 1;
    const desc = (descricao || '').trim() || `${nt.name}${reason && !/^Registrado/.test(reason) ? ' — ' + reason : ''}`;
    rv = db.insert('tempo_revisions', { project_id: pid, number: rn, requested_at: quando || nowISO(), requested_by: quem || '', description: desc, resent_at: null, notes: '' }, true);
    db.update('tempo_tasks', nt.id, { revision_id: rv.id }, true);
    logEvent('revision', rv.id, 'revision', `Pedido de ajuste ${rn}: ${rv.description}`, null, null, { project_id: pid });
  }
  // V3.04.04: ajuste reabre o projeto concluído, que volta para "A fazer"
  const pr = db.get('tempo_projects', pid);
  if (pr && db.get('tempo_status_options', pr.status_id)?.category === 'done' && todo) {
    db.update('tempo_projects', pr.id, { status_id: todo.id }, true);
    logEvent('project', pr.id, 'status', `Status: ${statusName(pr.status_id)} → ${todo.name} (reaberto por ajuste)`, pr.status_id, todo.id);
  }
  projPrazoSincronizar(pid);
  db.emit();
  return { nt, rv };
}
function createAdjustTask(t, newDate, reason, revId = null) { return criarAjuste({ t, newDate, reason, revId }).nt; }
/* Pedidos do projeto ainda em ajuste (sem reenvio): o "+ Ajuste" pergunta se a tarefa nova faz parte de um deles. */
const pedidosAbertos = (pid) => db.where('tempo_revisions', r => r.project_id === pid && !r.resent_at).sort((a, b) => (b.number || 0) - (a.number || 0));
/* V3.04.45: tempo em tarefa de projeto já enviado → pergunta se é ajuste. Só para tarefa que existia antes do envio,
   que não é ajuste nem Reuniões; "Não" vale para sempre naquela tarefa. Devolve a tarefa se precisa perguntar. */
function ajustePerguntarTarefa(e) {
  if (!e || !e.task_id || !e.project_id) return null;
  const p = db.get('tempo_projects', e.project_id), t = db.get('tempo_tasks', e.task_id);
  if (!p || !p.sent_at || !t || ADJUST_RE.test(t.name) || ehReuniaoTk(t)) return null;
  if (t.created_at && new Date(t.created_at) > new Date(p.sent_at)) return null;
  if ((db.setting('ajusteNaoPerguntar', []) || []).includes(t.id)) return null;
  return t;
}
async function perguntarAjusteAoIniciar(entryId) {
  if (typeof confirmBox !== 'function') return;
  const e = db.get('tempo_time_entries', entryId); const t = ajustePerguntarTarefa(e); if (!t) return;
  const p = db.get('tempo_projects', e.project_id);
  const sim = await confirmBox({ title: 'Este tempo é ajuste?', body: `“${esc(p.name)}” já foi enviado em ${fmtDate(p.sent_at)}. Se for ajuste, o tempo vai para uma tarefa nova “${esc(t.name.replace(ADJUST_RE, ''))} (Ajuste NN)” e conta como ajuste do projeto.`, ok: 'Sim, é ajuste', no: 'Não é ajuste' });
  if (!sim) { db.setSetting('ajusteNaoPerguntar', [...(db.setting('ajusteNaoPerguntar', []) || []), t.id].slice(-300)); return; }
  const nt = createAdjustTask(t, null, 'Registrado ao iniciar o cronômetro');
  const atual = db.get('tempo_time_entries', entryId);
  if (atual && atual.state !== 'done') db.update('tempo_time_entries', entryId, { task_id: nt.id });
  db.emit(); if (typeof toast === 'function') toast(`Contando em “${nt.name}”`);
  if (typeof ajMotivoPerguntar === 'function') await ajMotivoPerguntar(nt.revision_id);
}
const deadlineChanges = (pid) => db.where('tempo_deadline_changes', d => d.project_id === pid && !d.task_id).sort((a, b) => a.at.localeCompare(b.at));
function deliveryInfo(p) {
  if (!p.sent_at || !p.deadline) return null;
  const late = daysBetween(p.deadline, ymd(p.sent_at));
  return late > 0 ? { late: true, days: late } : { late: false, days: -late };
}
const MILESTONES = [['approved_at','Aprovação'],['started_at','Início'],['sent_at','Envio / entrega'],['client_approved_at','Aprovação do cliente'],['completed_at','Conclusão'],['invoice_at','Nota fiscal'],['paid_at','Pagamento']];
const INTERVALS = [['approved_at','started_at','Aprovação → início'],['approved_at','completed_at','Aprovação → conclusão'],['completed_at','invoice_at','Conclusão → nota fiscal'],['completed_at','paid_at','Conclusão → pagamento'],['invoice_at','paid_at','Nota fiscal → pagamento']];

/* ---------- sessão ativa ---------- */
/* Tipo de trabalho da última sessão aberta do projeto: a próxima herda esse tipo até você abrir outro. */
function lastWorkType(projectId) {
  if (!projectId) return null;
  const es = db.where('tempo_time_entries', e => e.project_id === projectId && e.work_type_id && entryStart(e))
    .sort((a, b) => new Date(entryStart(b)) - new Date(entryStart(a)));
  return es[0]?.work_type_id || db.get('tempo_projects', projectId)?.work_type_id || null;
}
/* ---------- nunca sobrepor: um horário só pode estar em uma sessão ----------
   Intervalos ocupados por outras sessões (trecho aberto conta até agora), já unidos. */
function busyIntervals(excludeId = null, at = Date.now()) {
  const iv = db.all('tempo_time_entries').filter(e => e.id !== excludeId)
    .flatMap(e => (e.segments || []).filter(x => x.s).map(x => [new Date(x.s).getTime(), x.e ? new Date(x.e).getTime() : at]))
    .filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0]);
  const out = [];
  iv.forEach(([a, b]) => { const l = out[out.length - 1]; if (l && a <= l[1]) l[1] = Math.max(l[1], b); else out.push([a, b]); });
  return out;
}
/* Primeiro horário livre a partir de ms: se cair dentro de outra sessão, vai para o fim dela. */
function freeStartFrom(ms, excludeId = null) {
  let t = ms;
  busyIntervals(excludeId).forEach(([a, b]) => { if (t >= a && t < b) t = b; });
  return t;
}
/* Fim da última sessão antes de "ms" (no mesmo dia). Base das sugestões de início. */
function lastEndBefore(ms, excludeId = null) {
  const d0 = new Date(ms); d0.setHours(0, 0, 0, 0);
  let end = null;
  busyIntervals(excludeId).forEach(([a, b]) => { const f = Math.min(b, ms); if (a < ms && f > d0.getTime()) end = Math.max(end ?? 0, f); });
  return end;
}
/* Sessão que já ocupa algum dos intervalos (para avisar antes de salvar). */
function overlapOf(segs, excludeId = null, at = Date.now()) {
  const T = (x) => (x ? new Date(x).getTime() : at);
  for (const e of db.all('tempo_time_entries')) {
    if (e.id === excludeId) continue;
    for (const o of e.segments || []) {
      if (!o.s) continue;
      for (const m of segs) {
        const a = Math.max(T(m.s), T(o.s)), b = Math.min(T(m.e), T(o.e));
        if (b - a > 1000) return { entry: e, a, b };
      }
    }
  }
  return null;
}
/* Começou atrasado: as pausas desse período vêm do log, como se o cronômetro estivesse rodando.
   - App de pausa (WhatsApp, Telegram, Instagram e sites de pausa) → pausa com o nome do app.
   - Buraco entre dois registros maior que o limite de ociosidade (Preferências, padrão 5 min) → pausa "ocioso".
   O começo (antes do 1º registro) e o fim (o app em uso agora ainda não foi registrado) não viram pausa. */
function retroPausesOf(fromMs, toMs) {
  const idleMs = (Number(db.setting('idleMinutes', 5)) || 5) * 60e3;
  const recs = actPoolBetween(fromMs, toMs).map(r => ({ a: new Date(r.from).getTime(), b: new Date(r.to).getTime(), r })).sort((x, y) => x.a - y.a);
  const out = [];
  recs.forEach(x => { if (typeof pausaRec === 'function' && pausaRec(x.r)) out.push({ a: x.a, b: x.b, why: shortProgram(x.r.app) === 'Google Chrome' ? (x.r.doc || 'app') : shortProgram(x.r.app) }); });
  let fim = null;
  recs.forEach(x => { if (fim !== null && x.a - fim > idleMs) out.push({ a: fim, b: x.a, why: 'ocioso' }); fim = fim === null ? x.b : Math.max(fim, x.b); });
  return out.sort((x, y) => x.a - y.a).filter(p => p.b - p.a >= 60e3);
}
/* Aplica as pausas retroativas nos intervalos da sessão entre fromMs e toMs. Devolve quantas entraram. */
function applyRetroPauses(e, fromMs, toMs) {
  const ps = retroPausesOf(fromMs, toMs); if (!ps.length) return 0;
  const T = (x) => new Date(x).getTime();
  let segs = clone(e.segments || []);
  ps.forEach(p => {
    const out = [];
    segs.forEach(sg => {
      const a = T(sg.s), b = sg.e ? T(sg.e) : Infinity;
      if (b <= p.a || a >= p.b) { out.push(sg); return; }
      if (a < p.a) out.push({ ...sg, e: new Date(p.a).toISOString(), why: p.why });
      if (b > p.b) out.push({ ...sg, s: new Date(p.b).toISOString() });
      else if (a < p.a && sg.why) out[out.length - 1].why = p.why;
    });
    segs = out;
  });
  db.update('tempo_time_entries', e.id, { segments: segs, edits: auditEdit(e, e.segments, `${ps.length} pausa(s) do período retroativo aplicada(s) pelo log (${ps.map(p => `${fmtTime(new Date(p.a).toISOString())}–${fmtTime(new Date(p.b).toISOString())} ${p.why}`).join(', ')})`) }, true);
  return ps.length;
}
/* startMs: começou antes (esqueci de iniciar). O início nunca cai dentro de outra sessão, e a atividade do log desde então entra na sessão. */
/* comPausada: aceita outra sessão aberta e parada (reunião que entra no meio do trabalho); com uma rodando, nunca. */
function startEntry(sel, startMs = null, { comPausada = false } = {}) {
  const aberta = activeEntry();
  if (aberta && !(comPausada && aberta.state === 'paused')) return null; // impede sessão duplicada
  const work_type_id = sel.work_type_id || lastWorkType(sel.project_id) || null;
  const now = Date.now();
  const ini = startMs != null && startMs < now ? Math.min(freeStartFrom(startMs), now) : now;
  const e = db.insert('tempo_time_entries', { ...sel, work_type_id, state: 'running', segments: [{ s: new Date(ini).toISOString(), e: null }], edits: [] });
  if (sel.project_id) iniciarProjetoSeAFazer(sel.project_id);
  if (sel.task_id) iniciarTarefaSeAFazer(sel.task_id);
  db.setSetting('lastSeen', Date.now());
  if (ini < now - 60e3) { const n = applyRetroPauses(e, ini, now); if (n) setTimeout(() => toast(`${n} pausa(s) desse período entraram pelo log (WhatsApp, parado…).`, { ms: 5000 }), 300); }
  if (typeof perguntarAjusteAoIniciar === 'function') setTimeout(() => perguntarAjusteAoIniciar(e.id), 400);
  return e;
}
// troca: o tempo de agora até a volta vai para o projeto "to" (fica como "Trabalho em …", sem pausa)
function pauseEntry(e, at, troca) { const segs = clone(e.segments); const last = segs[segs.length - 1]; last.e = at || nowISO(); if (troca) { last.why = 'moved'; last.troca = true; last.movedTo = troca.to; } db.update('tempo_time_entries', e.id, { state: 'paused', segments: segs }); }
/* Tira o intervalo [a,b] dos trechos de uma sessão (pausas gravadas ou não), para o tempo poder ser computado em outra sessão sem sobrepor.
   Trecho aberto fica intacto se começa depois de b; devolve quantos trechos mudaram. */
function carveOutSegments(entryId, a, b, at = Date.now()) {
  const e = db.get('tempo_time_entries', entryId); if (!e) return 0;
  const T = (x) => new Date(x).getTime(); let n = 0; const out = [];
  (e.segments || []).forEach(sg => {
    if (!sg.s) { out.push(sg); return; }
    const x = T(sg.s), aberto = !sg.e, y = aberto ? Math.max(at, b) : T(sg.e);
    if (y <= a || x >= b) { out.push(sg); return; }
    n++;
    const { s: _s, e: _e, ...rest } = sg;
    if (x < a) out.push({ ...sg, e: new Date(a).toISOString() });
    if (y > b) out.push({ ...rest, s: new Date(b).toISOString(), e: aberto ? null : new Date(y).toISOString() });
  });
  if (n) db.update('tempo_time_entries', e.id, { segments: out });
  return n;
}
function resumeEntry(e) { const segs = clone(e.segments); segs.push({ s: nowISO(), e: null }); db.update('tempo_time_entries', e.id, { state: 'running', segments: segs }); }
/* Fim da sessão (1.2): se o último trecho é só ociosidade (nenhum registro de atividade nos últimos 2 min), corta no último sinal de atividade. */
const STOP_IDLE_MS = 15 * 60e3;   // parada longa: mais de 15 min sem atividade
const STOP_SHORT_MS = 5 * 60e3;  // "pouca atividade" depois da parada: menos de 5 min
/* Trechos de atividade do registro, mesclados (lacunas de até 1 min são unidas). */
function actBursts(e) {
  const iv = actList(e.id).map(r => [new Date(r.from).getTime(), new Date(r.to).getTime()]).filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0]);
  const out = [];
  iv.forEach(([a, b]) => { const l = out[out.length - 1]; if (l && a <= l[1] + 60e3) l[1] = Math.max(l[1], b); else out.push([a, b]); });
  return out;
}
/* Corte do início: se a primeira atividade vem depois de mais de 15 min do play, a sessão começa nela. Ex.: play 8h30, primeiro sinal 9h05 → 9h05. */
function stopTrimStart(e, segs) {
  const bs = actBursts(e); if (!bs.length || !segs[0]?.s) return;
  const s0 = new Date(segs[0].s).getTime(), lim = segs[0].e ? new Date(segs[0].e).getTime() : Infinity;
  const firstAct = bs[0][0];
  if (firstAct - s0 > STOP_IDLE_MS && firstAct < lim) segs[0].s = new Date(firstAct).toISOString();
}
/* Fim da sessão: a sessão termina onde começou a última parada grande (mais de 15 min), atravessando pausas.
   Parada = tudo que não é atividade de programa dentro da sessão: pausas, ociosidade, WhatsApp e outros apps de pausa.
   Uso de programa no meio da parada (ex.: 10 s no Claude antes de clicar em encerrar) não salva a parada:
   - até 5% do tempo parado e menos de 5 min → ignora e corta no começo da parada, sozinho;
   - 5 min ou mais (ainda até 5% do tempo parado) → pergunta.
   Devolve { auto, ask }: o corte que vale sem perguntar e o corte mais cedo que precisa de confirmação. */
const STOP_PCT = 0.05;
function stopPlan(e, end) {
  const endMs = new Date(end).getTime();
  const segIv = (e.segments || []).filter(s => s.s).map(s => [new Date(s.s).getTime(), s.e ? Math.min(new Date(s.e).getTime(), endMs) : endMs]).filter(([a, b]) => b > a);
  const bs = [];
  actBursts(e).forEach(([a, b]) => segIv.forEach(([x, y]) => { const p = Math.max(a, x), q = Math.min(b, y, endMs); if (q > p) bs.push([p, q]); }));
  bs.sort((u, v) => u[0] - v[0]);
  let depois = 0, auto = null, ask = null;
  for (let k = bs.length - 1; k >= 0; k--) {
    const t = bs[k][1], cauda = endMs - t;
    if (cauda > STOP_IDLE_MS && depois <= cauda * STOP_PCT) {
      const c = { cut: new Date(t).toISOString(), parado: cauda, uso: depois };
      if (depois < STOP_SHORT_MS) auto = c; else ask = c;
    }
    depois += bs[k][1] - bs[k][0];
  }
  return { auto, ask: ask && (!auto || new Date(ask.cut) < new Date(auto.cut)) ? ask : null };
}
/* Corta a sessão no instante dado: o que vem depois sai (atividade continua no registro do dia, fora da sessão). */
function cutSegmentsAt(segs, cutISO) {
  const c = new Date(cutISO).getTime();
  return segs.filter(s => new Date(s.s).getTime() < c).map(s => (!s.e || new Date(s.e).getTime() > c) ? { ...s, e: new Date(c).toISOString() } : s);
}
function stopEntry(e, at, cut) {
  const end = at || nowISO();
  let segs = clone(e.segments); stopTrimStart(e, segs);
  const corte = cut !== undefined ? cut : (stopPlan({ ...e, segments: segs }, end).auto?.cut || null);
  if (corte) segs = cutSegmentsAt(segs, corte);
  const last = segs[segs.length - 1];
  if (last && !last.e) last.e = end;
  /* V3.04.17: sessão que durou menos de 1 minuto é descartada (começou e parou logo, sem trabalho de verdade) */
  if (!e.manual && segs.reduce((t, x) => t + ((x.e ? new Date(x.e) : new Date(end)) - new Date(x.s)), 0) < 60e3) { db.remove('tempo_time_entries', e.id, true); return; }
  const edits = corte ? [...(e.edits || []), { at: nowISO(), reason: `Encerrada às ${fmtTime(corte)}, começo da parada (o tempo parado até o clique em encerrar não conta)`, before: e.segments }] : (e.edits || []);
  db.update('tempo_time_entries', e.id, { state: 'done', segments: segs, edits });
}
/* Tela bloqueada por mais de 1 h encerra a sessão sozinha, no começo do bloqueio (pedido do Tulio, 23/11):
   o que vem depois sai da sessão (fica no registro do dia). Ex.: duas pausas de 4h54 e 9h41 tinham virado 14h35 de ócio. */
const LOCK_END_MS = 60 * 60e3;
function lockAutoEnd(e) {
  if (!e || e.state === 'done') return null;
  const segs = e.segments || [];
  for (let i = 0; i < segs.length - 1; i++) {
    const a = segs[i], b = segs[i + 1];
    if (!a.e || !b.s || !/bloquead|loginwindow/i.test(String(a.why || ''))) continue;
    if (new Date(b.s) - new Date(a.e) < LOCK_END_MS) continue;
    const cut = a.e;
    const novos = cutSegmentsAt(clone(segs), cut); const ult = novos[novos.length - 1]; if (ult) delete ult.why;
    db.update('tempo_time_entries', e.id, { state: 'done', segments: novos, edits: [...(e.edits || []), { at: nowISO(), reason: `Encerrada sozinha às ${fmtTime(cut)}: tela bloqueada por ${fmtDur(new Date(b.s) - new Date(a.e))} (mais de 1 h)`, before: e.segments }] });
    return cut;
  }
  return null;
}
/* Computador mudo > 1 h com a sessão aberta (tampa fechada, desligou, sem bateria): encerra no último registro do Mac.
   Só vale para sessão que o Mac estava acompanhando (tem registro do Mac dentro dela); sessão manual pelo celular não muda. */
function ultimoRegistroMac(desdeMs, ateMs) {
  if (typeof logRecsDay !== 'function') return null; let ult = null;
  for (let d = new Date(desdeMs); d.getTime() <= ateMs + 864e5; d.setDate(d.getDate() + 1)) {
    (logRecsDay(ymd(d)) || []).forEach(r => { const t = new Date(r.to).getTime(); if (t >= desdeMs && t <= ateMs && (ult == null || t > ult)) ult = t; });
  }
  return ult;
}
function semSinalAutoEnd(e, agora = Date.now()) {
  if (!e || e.state !== 'running') return null;
  const segs = e.segments || []; const last = segs[segs.length - 1]; if (!last || last.e || !segs.length) return null;
  const ini = new Date(segs[0].s).getTime(), ls = new Date(last.s).getTime();
  if (agora - ls < LOCK_END_MS) return null;
  const ult = ultimoRegistroMac(ini, agora); if (ult == null) return null;   // o Mac não acompanhou: não mexe
  const corte = Math.max(ult, ls); if (agora - corte < LOCK_END_MS) return null;
  const novos = clone(segs); const u = novos[novos.length - 1];
  if (corte <= ls + 1000) novos.pop(); else u.e = new Date(corte).toISOString();
  const cut = new Date(corte).toISOString();
  db.update('tempo_time_entries', e.id, { state: 'done', segments: novos, edits: [...(e.edits || []), { at: nowISO(), reason: `Encerrada sozinha às ${fmtTime(cut)}: o computador ficou sem mandar registro por ${fmtDur(agora - corte)} (tampa fechada ou desligado)`, before: e.segments }] });
  return cut;
}
/* Encerrar pelo botão: quando a parada tem 5 min ou mais de uso de programa no meio, pergunta. */
async function stopEntryAsk(e) {
  const end = nowISO(); const plan = stopPlan(e, end);
  if (!plan.ask) return stopEntry(e, end);
  const a = plan.ask, b = plan.auto;
  const ok = await confirmBox({
    title: 'Encerrar no começo da parada?',
    body: `Você ficou parado de ${fmtTime(a.cut)} até agora (${fmtDur(a.parado)}). No meio disso houve ${fmtDur(a.uso)} de uso de programa.<br><span class="small muted">Encerrando às ${fmtTime(a.cut)}, esse uso também fica de fora.${b ? ` Se não, a sessão termina às ${fmtTime(b.cut)}, depois dele.` : ' Se não, a sessão vai até agora.'}</span>`,
    ok: `Encerrar às ${fmtTime(a.cut)}`, no: b ? `Encerrar às ${fmtTime(b.cut)}` : 'Manter até agora' });
  return stopEntry(e, end, ok ? a.cut : (b ? b.cut : null));
}
/* Migração (uma vez): lacunas que já eram trechos movidos para outro projeto viram "movido", com o destino.
   Uma lacuna conta como movida se os lançamentos "Movido de outra sessão" cobrem quase todo o seu tempo. */
function migrateMovedGaps() {
  if (db.setting('migMovedGaps', false)) return 0;
  const T = (x) => new Date(x).getTime();
  const all = db.all('tempo_time_entries');
  const dests = all.filter(d => /^Movido de outra sessão/.test(d.notes || '') && (d.segments || []).length);
  let n = 0;
  all.forEach(o => {
    const segs = o.segments || []; const out = segs.map(x => ({ ...x })); let changed = false;
    for (let i = 0; i < segs.length - 1; i++) {
      const a = segs[i].e, b = segs[i + 1].s;
      if (!a || !b || T(b) <= T(a) || segs[i].why === 'moved') continue;
      const A = T(a), B = T(b), len = B - A;
      let total = 0, best = null, bestC = 0;
      dests.forEach(d => {
        if (d.id === o.id) return;
        const c = (d.segments || []).filter(x => x.e && T(x.s) >= A - 1000 && T(x.e) <= B + 1000).reduce((t, x) => t + (T(x.e) - T(x.s)), 0);
        total += c; if (c > bestC) { bestC = c; best = d; }
      });
      if (best && total >= len * 0.9) { out[i] = { ...out[i], why: 'moved', movedTo: best.project_id }; changed = true; n++; }
    }
    if (changed) db.update('tempo_time_entries', o.id, { segments: out, edits: auditEdit(o, segs, 'Lacuna de trecho movido marcada (migração)') }, true);
  });
  db.setSetting('migMovedGaps', true);
  return n;
}
/* Conserto contínuo (ao abrir o app e depois de mover): lacuna entre dois trechos de uma sessão que está quase toda
   (90%+) dentro de OUTRA sessão não é pausa: é tempo que foi movido para lá. Marca "movido" com o destino.
   Olha só os últimos 60 dias, para ser rápido. */
function repairMovedGaps(dias = 60) {
  const T = (x) => new Date(x).getTime(); const desde = Date.now() - dias * 864e5;
  const all = db.all('tempo_time_entries').filter(e => (e.segments || []).some(s => s.e && T(s.e) >= desde));
  let n = 0;
  all.forEach(o => {
    const segs = o.segments || []; let out = null;
    for (let i = 0; i < segs.length - 1; i++) {
      const a = segs[i].e, b = segs[i + 1].s;
      if (!a || !b || T(b) <= T(a) || segs[i].why === 'moved' || T(a) < desde) continue;
      const A = T(a), B = T(b), len = B - A; if (len < 60000) continue;
      let total = 0, best = null, bestC = 0;
      all.forEach(d => {
        if (d.id === o.id) return;
        const c = (d.segments || []).reduce((t, x) => { const xs = T(x.s), xe = x.e ? T(x.e) : Date.now(); const ov = Math.min(B, xe) - Math.max(A, xs); return ov > 0 ? t + ov : t; }, 0);
        total += c; if (c > bestC) { bestC = c; best = d; }
      });
      if (best && total >= len * 0.9) { out = out || segs.map(x => ({ ...x })); out[i] = { ...out[i], why: 'moved', movedTo: best.project_id }; n++; }
    }
    if (out) db.update('tempo_time_entries', o.id, { segments: out, edits: auditEdit(o, segs, 'Lacuna que estava em outra sessão marcada como trecho movido (não é pausa)') }, true);
  });
  return n;
}
/* Migração (uma vez): nos lançamentos de destino de trechos movidos, o espaço entre os pedaços é "fora" e não pausa. */
function migrateForaGaps() {
  if (db.setting('migFora1', false)) return 0;
  let n = 0;
  db.all('tempo_time_entries').forEach(d => {
    if (!/^Movido de outra sessão/.test(d.notes || '')) return;
    const segs = d.segments || []; const out = segs.map(x => ({ ...x })); let changed = false;
    for (let i = 0; i < segs.length - 1; i++) {
      if (segs[i].e && segs[i + 1].s && new Date(segs[i + 1].s) > new Date(segs[i].e) && !isForaWhy(segs[i].why)) { out[i] = { ...out[i], why: 'moved' }; changed = true; n++; }
    }
    if (changed) db.update('tempo_time_entries', d.id, { segments: out }, true);
  });
  db.setSetting('migFora1', true);
  return n;
}
/* Migração (uma vez): lacuna "movida" sem destino gravado ganha o projeto que recebeu esse tempo (o lançamento de destino com movedFrom = este projeto). */
function migrateMovedTo() {
  if (db.setting('migMovedTo1', false)) return 0;
  const T = (x) => new Date(x).getTime();
  const all = db.all('tempo_time_entries');
  let n = 0;
  all.forEach(o => {
    const segs = o.segments || []; const out = segs.map(x => ({ ...x })); let changed = false;
    for (let i = 0; i < segs.length - 1; i++) {
      const a = segs[i].e, b = segs[i + 1].s;
      if (!isForaWhy(segs[i].why) || segs[i].movedTo || !a || !b || T(b) <= T(a)) continue;
      const A = T(a), B = T(b);
      const hit = all.find(d => d.id !== o.id && (d.segments || []).some(x => x.movedFrom === o.project_id && x.e && T(x.s) < B + 1000 && T(x.e) > A - 1000));
      if (hit && hit.project_id) { out[i] = { ...out[i], movedTo: hit.project_id }; changed = true; n++; }
    }
    if (changed) db.update('tempo_time_entries', o.id, { segments: out }, true);
  });
  db.setSetting('migMovedTo1', true);
  return n;
}
/* Conferência dos registros (ao abrir o app): sessão encerrada não pode ter trecho aberto, porque ele contaria até agora.
   Remove o trecho aberto e deixa rastro no histórico de correções. */
/* Um horário, uma sessão: se duas sessões têm o mesmo horário, a do cronômetro fica com ele.
   Prioridade: sessão aberta > cronômetro > trecho movido/copiado > lançamento manual; empate, a mais antiga.
   Quem perde fica só com o que sobra (as lacunas criadas são "fora", não pausa); se não sobrar nada, é apagada.
   Roda ao abrir o app; sem sobreposição, não grava nada. */
function resolveOverlaps(at = Date.now()) {
  const T = (x) => new Date(x).getTime();
  const rank = (e) => e.state !== 'done' ? 0 : e.manual ? 3 : /^(Movido|Copiado|Tempo pausado)/.test(e.notes || '') ? 2 : 1;
  const ents = db.all('tempo_time_entries').slice().sort((a, b) => rank(a) - rank(b) || String(a.created_at || '').localeCompare(String(b.created_at || '')));
  const claimed = []; let mudou = 0, apagou = 0, perdido = 0;
  const sub = (a, b) => { let pcs = [[a, b]]; claimed.forEach(([c, d]) => { pcs = pcs.flatMap(([x, y]) => (d <= x || c >= y) ? [[x, y]] : [...(c > x ? [[x, c]] : []), ...(d < y ? [[d, y]] : [])]); }); return pcs.filter(([x, y]) => y - x >= 1000); };
  ents.forEach(e => {
    const out = []; let changed = false;
    (e.segments || []).forEach(sg => {
      if (!sg.s) return;
      const a = T(sg.s), aberto = !sg.e, b = aberto ? at : T(sg.e);
      const pcs = sub(a, b);
      if (pcs.length === 1 && pcs[0][0] === a && pcs[0][1] === b) { out.push(sg); return; }
      changed = true; perdido += (b - a) - pcs.reduce((t, [x, y]) => t + (y - x), 0);
      pcs.forEach(([x, y], i) => {
        const { s: _s, e: _e, why, ...rest } = sg;
        const novo = { ...rest, s: new Date(x).toISOString(), e: aberto && y === b && i === pcs.length - 1 ? null : new Date(y).toISOString() };
        if (i < pcs.length - 1) novo.why = 'fora'; else if (why) novo.why = why;
        out.push(novo);
      });
    });
    out.forEach(sg => claimed.push([T(sg.s), sg.e ? T(sg.e) : at]));
    if (!changed) return;
    if (!out.length && e.state === 'done') { db.remove('tempo_time_entries', e.id, true); apagou++; }
    else if (out.length) { db.update('tempo_time_entries', e.id, { segments: out, edits: auditEdit(e, e.segments, 'Horário que já estava em outra sessão removido (um horário, uma sessão; o cronômetro fica com ele)') }, true); mudou++; }
  });
  return { mudou, apagou, perdido };
}
function checkEntries() {
  // só mexe nos dados depois de ler o banco (o retrato salvo no aparelho pode estar velho)
  if (db.adapter && db.adapter.persistent && !db.loaded) { if (db.syncError) return; return setTimeout(checkEntries, 3000); }
  const ov = resolveOverlaps();
  if (ov.mudou || ov.apagou) toast(`Tempo sobreposto corrigido: ${fmtDur(ov.perdido)} repetido saiu de ${ov.mudou + ov.apagou} sessão(ões)${ov.apagou ? ` (${ov.apagou} apagada(s) por estar toda dentro de outra)` : ''}. O cronômetro ficou com o horário.`, { ms: 12000 });
  migrateForaGaps();
  migrateMovedTo();
  const movidos = migrateMovedGaps();
  if (movidos) toast(`${movidos} lacuna(s) de trecho movido marcada(s) com o destino.`);
  const conserto = repairMovedGaps();
  if (conserto) toast(`${conserto} pausa(s) que na verdade eram tempo movido para outra sessão foram corrigidas.`);
  let fixed = 0;
  db.all('tempo_time_entries').forEach(e => {
    if (e.state !== 'done') return;
    const segs = e.segments || [];
    const keep = segs.filter(s => s.e);
    if (keep.length === segs.length || !keep.length) return;
    db.update('tempo_time_entries', e.id, { segments: keep, edits: auditEdit(e, segs, 'Trecho aberto removido de sessão encerrada (conferência)') }, true);
    fixed++;
  });
  if (fixed) toast(`Conferência: ${fixed} sessão(ões) com trecho aberto foram corrigidas.`);
  return fixed;
}
function auditEdit(e, before, reason) {
  const edits = [...(e.edits || []), { at: nowISO(), reason: reason || '', before }];
  return edits;
}

/* ---------- dados fictícios para compor as telas ---------- */
function seedDemo() {
  const T = new Date(); T.setSeconds(0, 0);
  const day = (o, h = 0, m = 0) => { const d = new Date(T); d.setDate(d.getDate() + o); d.setHours(h, m, 0, 0); return d; };
  const D = (o) => ymd(day(o));
  const st = (k, n) => statuses(k).find(s => s.name === n).id;
  const wt = (n) => workTypes(true).find(w => w.name === n).id;

  const ag = {};
  [['Estúdio Maré','blue','12.345.678/0001-90','Rafaela Lins — rafaela@estudiomare.com.br','Rua da Aurora, 300 — Boa Vista, Recife/PE','Pagamento 30 dias após NF.'],
   ['Coletivo Farol','green','23.456.789/0001-01','Diego Albuquerque — (81) 99999-1020','Rua do Bom Jesus, 125 — Recife Antigo','Prefere entregas por link do Drive.'],
   ['Agência Pitanga','pink','34.567.890/0001-12','Marina Costa — marina@pitanga.ag','Av. Boa Viagem, 2200 — Recife/PE','']]
    .forEach(([name, color, cnpj, contact, address, notes]) => ag[name] = db.insert('tempo_agencies', { name, abbr: abbrFor(name), color: hexOf(color), cnpj, contact, address, notes, archived: false }, true));

  const cl = {};
  [['Cervejaria Capibaribe','Estúdio Maré','orange'],['Banco Arrecife','Estúdio Maré','blue'],['Festival Frevo Novo','Coletivo Farol','red'],
   ['Livraria Sebo Azul','Coletivo Farol','purple'],['Sorveteria Tropix','Agência Pitanga','yellow'],['Café Olinda Alta',null,'brown'],['Ateliê Casa Amarela',null,'yellow']]
    .forEach(([name, a, color]) => cl[name] = db.insert('tempo_clients', { name, agency_id: a ? ag[a].id : directAgency().id, color: a ? colorVariant(ag[a].color, db.all('tempo_clients').filter(x => x.agency_id === ag[a].id).map(x => x.color)) : hexOf(color), cnpj: '', contact: '', address: '', notes: a ? '' : 'Cliente direto, sem agência.', archived: false }, true));

  const pr = {};
  const P = (key, client, o) => pr[key] = db.insert('tempo_projects', {
    name: key, client_id: cl[client].id, description: o.desc || '', status_id: st('work', o.status), payment_status_id: st('payment', o.pay),
    deadline_original: o.orig ?? o.deadline ?? null, deadline: o.deadline ?? null, budget: o.budget ?? null, remaining_override: o.remOv ?? null,
    estimated_hours: o.est ?? null, notes: o.obs || '', revisions_included: o.revInc ?? 2, archived: false,
    approved_at: o.approved != null ? day(o.approved, 10).toISOString() : null, started_at: o.started != null ? day(o.started, 9).toISOString() : null,
    sent_at: o.sent != null ? day(o.sent, 17).toISOString() : null, client_approved_at: null,
    completed_at: o.completed != null ? day(o.completed, 18).toISOString() : null, invoice_at: o.invoice != null ? day(o.invoice, 11).toISOString() : null,
    paid_at: o.paidAt != null ? day(o.paidAt, 12).toISOString() : null, created_at: day(o.created ?? -30, 9).toISOString()
  }, true);

  P('Rótulos linha Maracatu', 'Cervejaria Capibaribe', { status: 'Iniciado', pay: 'Pago Parcial', budget: 18500, est: 60, deadline: D(9), orig: D(4), approved: -20, started: -18, obs: '50% na aprovação + 50% na entrega', created: -24, desc: 'Família de 4 rótulos para a linha sazonal.' });
  P('Campanha Conta Jovem — KV', 'Banco Arrecife', { status: 'Aprovação', pay: 'Não Pago', budget: 12000, est: 40, deadline: D(2), approved: -14, started: -13, sent: -1, obs: 'Líquido 10.200 após impostos', created: -16 });
  P('Vinheta Festival 2027', 'Festival Frevo Novo', { status: 'Iniciado', pay: 'Não faturado', budget: 22000, est: 80, deadline: D(21), approved: -6, started: -5, obs: 'Motion 30s + versões 15s e 6s', created: -9 });
  P('Identidade visual Sebo Azul', 'Livraria Sebo Azul', { status: 'Concluído', pay: 'Pago', budget: 9500, est: 35, deadline: D(-12), orig: D(-20), approved: -40, started: -38, sent: -13, completed: -10, invoice: -9, paidAt: -2, created: -45 });
  P('Embalagens picolé verão', 'Sorveteria Tropix', { status: 'Aguardando cliente', pay: 'Não Pago', budget: 7800, est: 28, deadline: D(6), approved: -10, started: -8, obs: 'Aguardando fotos dos produtos', created: -12 });
  P('Cardápio e sinalização', 'Café Olinda Alta', { status: 'Concluído', pay: 'Atrasado', budget: 4200, est: 16, deadline: D(-25), approved: -50, started: -48, sent: -26, completed: -24, invoice: -22, created: -55, obs: 'Cobrar novamente na sexta' });
  P('Ilustrações para azulejos', 'Ateliê Casa Amarela', { status: 'A fazer', pay: 'Não faturado', budget: 6000, est: 24, deadline: D(30), approved: -1, created: -3 });
  P('Relatório anual — diagramação', 'Banco Arrecife', { status: 'Stand by', pay: 'Pago Parcial', budget: 15000, est: 50, deadline: D(40), orig: D(15), approved: -30, started: -28, obs: 'Pausado até o fechamento do balanço', created: -33 });
  P('Mascote 3D Tropix', 'Sorveteria Tropix', { status: 'Concluído', pay: 'Pago', budget: 11000, est: 45, deadline: D(-35), approved: -70, started: -66, sent: -36, completed: -33, invoice: -33, paidAt: -20, created: -72, obs: 'Cortesia: 2 poses extras' });

  // tarefas e subtarefas
  const task = (p, name, status, extra = {}) => db.insert('tempo_tasks', { project_id: pr[p].id, parent_id: null, name, status_id: st('work', status), status_inherited: extra.inh ?? false, deadline: extra.deadline || null, notes: extra.notes || '', order: extra.order || 0, work_type_id: extra.wt ? wt(extra.wt) : null }, true);
  const sub = (t, name, status, inh = false) => db.insert('tempo_tasks', { project_id: t.project_id, parent_id: t.id, name, status_id: st('work', status), status_inherited: inh, deadline: null, notes: '', order: 0 }, true);
  const t1 = task('Rótulos linha Maracatu', 'Conceito e moodboard', 'Concluído', { wt: 'Direção de arte', order: 0 });
  const t2 = task('Rótulos linha Maracatu', 'Ilustração dos 4 rótulos', 'Iniciado', { wt: 'Ilustração 2D', order: 1, deadline: D(5) });
  sub(t2, 'Rótulo Baque Virado', 'Concluído'); const s2b = sub(t2, 'Rótulo Loa', 'Iniciado'); sub(t2, 'Rótulo Calunga', 'A fazer'); sub(t2, 'Rótulo Estandarte', 'A fazer');
  const t3 = task('Rótulos linha Maracatu', 'Arte-final e fechamento', 'A fazer', { wt: 'Design gráfico', order: 2 });
  const t4 = task('Campanha Conta Jovem — KV', 'Key visual', 'Aprovação', { wt: 'Direção de arte', inh: true });
  const t5 = task('Campanha Conta Jovem — KV', 'Desdobramentos redes sociais', 'Aprovação', { wt: 'Design gráfico', inh: true });
  const t6 = task('Vinheta Festival 2027', 'Storyboard', 'Concluído', { wt: 'Motion graphics' });
  const t7 = task('Vinheta Festival 2027', 'Animação 30s', 'Iniciado', { wt: 'Animação 2D', deadline: D(14) });
  sub(t7, 'Cena abertura', 'Iniciado', true); sub(t7, 'Cena passistas', 'A fazer'); sub(t7, 'Assinatura', 'A fazer');
  const t8 = task('Embalagens picolé verão', 'Layout das embalagens', 'Aguardando cliente', { wt: 'Design gráfico', inh: true });
  const t9 = task('Identidade visual Sebo Azul', 'Logotipo', 'Concluído', { wt: 'Branding / marcas', inh: true });
  const t10 = task('Identidade visual Sebo Azul', 'Manual da marca', 'Concluído', { wt: 'Branding / marcas', inh: true });
  task('Ilustrações para azulejos', 'Pesquisa de padrões', 'A fazer', { wt: 'Ilustração 2D', inh: true });
  const t12 = task('Mascote 3D Tropix', 'Modelagem', 'Concluído', { wt: 'Modelagem 3D', inh: true });
  const t13 = task('Relatório anual — diagramação', 'Grid e tipografia', 'Concluído', { wt: 'Design gráfico' });

  // revisões
  const rv = (p, n, req, desc, resent, by, motivo = null) => db.insert('tempo_revisions', { project_id: pr[p].id, number: n, requested_at: day(req, 10).toISOString(), requested_by: by, description: desc, resent_at: resent != null ? day(resent, 16).toISOString() : null, notes: '', motivo }, true);
  const r1 = rv('Campanha Conta Jovem — KV', 1, -9, 'Trocar paleta para tons mais quentes e aumentar o logo.', -7, 'Rafaela (Estúdio Maré)', 'gosto');
  const r2 = rv('Campanha Conta Jovem — KV', 2, -5, 'Ajustar título e incluir selo do app.', -3, 'Rafaela (Estúdio Maré)', 'briefing');
  rv('Campanha Conta Jovem — KV', 3, -1, 'Nova foto do personagem principal.', null, 'Cliente final');
  const r4 = rv('Identidade visual Sebo Azul', 1, -16, 'Testar versão do símbolo sem o livro aberto.', -15, 'Diego (Coletivo Farol)', 'erro');

  // pagamentos
  const pay = (p, amount, o, note) => db.insert('tempo_payments', { project_id: pr[p].id, amount, date: D(o), note: note || '', invoice: '' }, true);
  pay('Rótulos linha Maracatu', 9250, -17, '50% na aprovação');
  pay('Identidade visual Sebo Azul', 9500, -2, 'Pagamento integral');
  pay('Relatório anual — diagramação', 5000, -25, 'Entrada');
  pay('Mascote 3D Tropix', 5500, -50, 'Entrada'); pay('Mascote 3D Tropix', 5500, -20, 'Saldo');

  // mudanças de prazo
  db.insert('tempo_deadline_changes', { project_id: pr['Rótulos linha Maracatu'].id, from: D(4), to: D(9), reason: 'Cliente pediu mais um sabor na linha', at: day(-3, 14).toISOString() }, true);
  db.insert('tempo_deadline_changes', { project_id: pr['Relatório anual — diagramação'].id, from: D(15), to: D(40), reason: 'Balanço atrasou', at: day(-10, 11).toISOString() }, true);
  db.insert('tempo_deadline_changes', { project_id: pr['Identidade visual Sebo Azul'].id, from: D(-20), to: D(-12), reason: 'Rodada extra no símbolo', at: day(-21, 15).toISOString() }, true);

  // sessões de tempo (últimas 3 semanas + hoje)
  const E = (p, t, wtn, o, h1, m1, h2, m2, notes, rev) => {
    const tk = t ? t : null; const proj = pr[p];
    db.insert('tempo_time_entries', { project_id: proj.id, client_id: proj.client_id, agency_id: clientOf(proj)?.agency_id || null, task_id: tk?.id || null, work_type_id: wt(wtn), notes: notes || '', revision_id: rev?.id || null, state: 'done', segments: [{ s: day(o, h1, m1).toISOString(), e: day(o, h2, m2).toISOString() }], edits: [], created_at: day(o, h1, m1).toISOString() }, true);
  };
  E('Rótulos linha Maracatu', t1, 'Direção de arte', -18, 9, 0, 12, 30, 'Pesquisa de referências de maracatu nação');
  E('Rótulos linha Maracatu', t1, 'Reunião', -17, 14, 0, 15, 0, 'Apresentação do conceito');
  E('Rótulos linha Maracatu', t2, 'Ilustração 2D', -12, 9, 30, 13, 0);
  E('Rótulos linha Maracatu', t2, 'Ilustração 2D', -11, 14, 0, 18, 45);
  E('Rótulos linha Maracatu', s2b, 'Ilustração 2D', -2, 9, 15, 12, 40, 'Rótulo Loa — finalização das cores');
  E('Rótulos linha Maracatu', s2b, 'Ilustração 2D', -1, 13, 30, 17, 10);
  E('Campanha Conta Jovem — KV', t4, 'Direção de arte', -13, 9, 0, 13, 0);
  E('Campanha Conta Jovem — KV', t4, 'Direção de arte', -12, 9, 0, 12, 0);
  E('Campanha Conta Jovem — KV', t4, 'Direção de arte', -8, 10, 0, 12, 30, 'Rodada 1', r1);
  E('Campanha Conta Jovem — KV', t5, 'Design gráfico', -4, 14, 0, 17, 30, 'Rodada 2 + desdobramentos', r2);
  E('Vinheta Festival 2027', t6, 'Motion graphics', -5, 9, 0, 13, 15);
  E('Vinheta Festival 2027', t7, 'Animação 2D', -3, 9, 0, 12, 50);
  E('Vinheta Festival 2027', t7, 'Animação 2D', -1, 9, 0, 12, 20);
  E('Embalagens picolé verão', t8, 'Design gráfico', -8, 14, 0, 18, 0);
  E('Embalagens picolé verão', null, 'Reunião', -7, 10, 0, 11, 0, 'Call com a Marina sobre formatos');
  E('Identidade visual Sebo Azul', t9, 'Branding / marcas', -36, 9, 0, 13, 0);
  E('Identidade visual Sebo Azul', t9, 'Branding / marcas', -30, 9, 0, 14, 0);
  E('Identidade visual Sebo Azul', t9, 'Branding / marcas', -16, 14, 0, 16, 30, 'Rodada 1 — símbolo', r4);
  E('Identidade visual Sebo Azul', t10, 'Branding / marcas', -14, 9, 0, 13, 30);
  E('Relatório anual — diagramação', t13, 'Design gráfico', -27, 9, 0, 13, 0);
  E('Mascote 3D Tropix', t12, 'Modelagem 3D', -60, 9, 0, 18, 0);
  E('Mascote 3D Tropix', t12, 'Modelagem 3D', -55, 9, 0, 17, 0);
  E('Cardápio e sinalização', null, 'Design gráfico', -40, 9, 0, 14, 0);
  // hoje
  E('Rótulos linha Maracatu', s2b, 'Ilustração 2D', 0, 8, 30, 10, 5, 'Ajuste de contraste no rótulo Loa');
  E('Vinheta Festival 2027', null, 'Reunião', 0, 10, 30, 11, 15, 'Alinhamento com o Diego sobre a trilha');

  // orçamentos
  const Q = (name, client, status, value, hrs, sent, valid, wtn, notes, follow) => db.insert('tempo_quotes', { name, agency_id: clientOf({ client_id: cl[client].id })?.agency_id || null, client_id: cl[client].id, status_id: st('quote', status), value, est_hours: hrs, sent_at: sent != null ? D(sent) : null, valid_until: valid != null ? D(valid) : null, work_type_id: wt(wtn), notes: notes || '', followups: follow || [], project_id: null, revisions_included: 2, extra_revision_price: null }, true);
  Q('Série de GIFs para lançamento', 'Cervejaria Capibaribe', 'Enviado', 5400, 20, -4, 11, 'Motion graphics', 'Seis GIFs de 5s', [{ date: D(-1), note: 'Rafaela disse que responde até quinta' }]);
  Q('Rebranding completo', 'Café Olinda Alta', 'Em negociação', 14000, 55, -9, 6, 'Branding / marcas', 'Cliente pediu parcelamento em 3x', [{ date: D(-6), note: 'Call de apresentação' }, { date: D(-2), note: 'Enviada versão com 3x' }]);
  Q('Animação 3D institucional', 'Banco Arrecife', 'Rascunho', 28000, 110, null, null, 'Animação 3D', '');
  Q('Pôster edição 2026', 'Festival Frevo Novo', 'Recusado', 3500, 12, -40, -10, 'Ilustração 2D', 'Fecharam com outro ilustrador');
  const qa = Q('Ilustrações para azulejos', 'Ateliê Casa Amarela', 'Aprovado', 6000, 24, -8, 22, 'Ilustração 2D', '');
  db.update('tempo_quotes', qa.id, { project_id: pr['Ilustrações para azulejos'].id }, true);

  // histórico básico dos projetos
  Object.values(pr).forEach(p => {
    logEvent('project', p.id, 'created', 'Projeto criado', null, null, { at: p.created_at });
    MILESTONES.forEach(([k, label]) => { if (p[k]) logEvent('project', p.id, 'milestone', label, null, null, { at: p[k] }); });
  });
  db.all('tempo_deadline_changes').forEach(d => logEvent('project', d.project_id, 'deadline', `Prazo: ${fmtDate(d.from)} → ${fmtDate(d.to)} — ${d.reason}`, d.from, d.to, { at: d.at, project_id: d.project_id }));
  db.all('tempo_revisions').forEach(r => {
    logEvent('revision', r.id, 'revision', `Pedido de ajuste ${r.number}: ${r.description}`, null, null, { at: r.requested_at, project_id: r.project_id });
    if (r.resent_at) logEvent('revision', r.id, 'resent', `Reenvio da rodada ${r.number}`, null, null, { at: r.resent_at, project_id: r.project_id });
  });
  db.all('tempo_payments').forEach(x => logEvent('payment', x.id, 'payment', `Recebido ${fmtMoney(x.amount)}${x.note ? ' — ' + x.note : ''}`, null, null, { at: parseYmd(x.date).toISOString(), project_id: x.project_id }));
  db.setSetting('demo', true);
  db.setSetting('rates', { grande: null, medio: null, pequeno: null });
}

/* data e hora digitadas livremente: 17/10/2026, 17102026, 17-10-26; hora: 16:30, 1630, 16h30 */
function parseDataBR(txt) {
  const t = String(txt || '').trim(); if (!t) return null;
  const m = t.match(/^(\d{1,2})\D?(\d{1,2})\D?(\d{2}|\d{4})$/) || t.match(/^(\d{2})(\d{2})(\d{4})$/);
  if (!m) return null;
  let [, dd, mm, yy] = m; yy = yy.length === 2 ? '20' + yy : yy;
  const d = new Date(Number(yy), Number(mm) - 1, Number(dd));
  if (d.getFullYear() !== Number(yy) || d.getMonth() !== Number(mm) - 1 || d.getDate() !== Number(dd)) return null;
  return `${yy}-${pad(Number(mm))}-${pad(Number(dd))}`;
}
function parseHora(txt) {
  const t = String(txt || '').trim(); if (!t) return null;
  const m = t.match(/^(\d{1,2})\s*[:hH.]?\s*(\d{2})$/); if (!m) return null;
  const h = Number(m[1]), mi = Number(m[2]); if (h > 23 || mi > 59) return null;
  return `${pad(h)}:${pad(mi)}`;
}
