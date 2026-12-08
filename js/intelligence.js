/* =====================================================================
   TEMPO INTELLIGENCE (V3.04.36) — conversa com os seus dados
   ---------------------------------------------------------------------
   Passos 1 e 2 do épico do backlog. A IA (Claude, pela rota /api/ia/chat, que só guarda a chave) não lê o banco:
   ela pede consultas prontas, que rodam AQUI com os dados já carregados e as mesmas contas das telas
   (projectMs, paidOf, remainingOf…). Só lê, exceto criar projeto (V3.04.37), que mostra um cartão e grava só com a confirmação. As conversas ficam em tempo_settings, chave iaConversas.
   ===================================================================== */

const IA = { conv: null, busy: false, passo: '', erro: '', rascunho: '', pendente: null };
const IA_MAX_CONVS = 20, IA_MAX_RODADAS = 8, IA_RES_MAX = 6000;

const iaConvs = () => (db.setting('iaConversas', []) || []);
function iaSalvar(conv) {
  // resultados de consulta grandes são cortados no histórico salvo (a resposta já foi dada com eles inteiros)
  const leve = { ...conv, api: conv.api.map(m => Array.isArray(m.content) ? { ...m, content: m.content.map(c => c.type === 'tool_result' && String(c.content || '').length > IA_RES_MAX ? { ...c, content: String(c.content).slice(0, IA_RES_MAX) + '…(cortado)' } : c) } : m) };
  const outras = iaConvs().filter(c => c.id !== conv.id);
  db.setSetting('iaConversas', [leve, ...outras].slice(0, IA_MAX_CONVS));
}
const iaConvAtual = () => IA.conv || null;

/* ---------- datas e somas ---------- */
const iaDia = (s, fim) => { const d = parseYmd(String(s || '').slice(0, 10)); if (!d || isNaN(d)) return null; if (fim) d.setHours(23, 59, 59, 999); return d.getTime(); };
function iaPeriodo(inp) {
  const hoje = new Date(); const a = iaDia(inp.de) ?? new Date(hoje.getFullYear(), hoje.getMonth(), 1).getTime();
  const b = iaDia(inp.ate, true) ?? (() => { const d = new Date(hoje); d.setHours(23, 59, 59, 999); return d.getTime(); })();
  return a <= b ? [a, b] : [b, a];
}
/* Trechos trabalhados [início, fim] de um registro, recortados no período. */
function iaTrechos(e, a, b, agora = Date.now()) {
  return (e.segments || []).map(s => [new Date(s.s).getTime(), s.e ? new Date(s.e).getTime() : agora]).map(([s, f]) => [Math.max(s, a), Math.min(f, b)]).filter(([s, f]) => f > s);
}
const iaH = (ms) => fmtH(ms);
const iaR = (v) => v === null || v === undefined || isNaN(v) ? null : Math.round(Number(v) * 100) / 100;
const iaNomeProj = (p) => p ? p.name : 'Sem projeto';
const iaCliente = (p) => clientOf(p)?.name || '';
const iaAgencia = (p) => agencyOf(p)?.name || '';
const iaBate = (txt, q) => !q || String(txt || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(String(q).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''));
const IA_DSEM = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

/* ---------- ferramentas (o que a IA pode pedir) ---------- */
const IA_TOOLS = [
  { name: 'horas_trabalhadas', description: 'Soma as horas registradas no Time Sheet (líquidas, sem pausas) num período, agrupadas. Use para perguntas de tempo, produtividade, horários e dias da semana.',
    input_schema: { type: 'object', properties: {
      de: { type: 'string', description: 'AAAA-MM-DD (inclusive). Padrão: dia 1 do mês atual' }, ate: { type: 'string', description: 'AAAA-MM-DD (inclusive). Padrão: hoje' },
      agrupar: { type: 'string', enum: ['projeto', 'cliente', 'agencia', 'tipo', 'dia', 'semana', 'mes', 'hora_do_dia', 'dia_da_semana'], description: 'Como dividir o total' },
      busca: { type: 'string', description: 'Filtra por texto no projeto, cliente ou agência' } }, required: ['agrupar'] } },
  { name: 'projetos', description: 'Lista projetos com status, cliente, agência, valor orçado, pago, em aberto, horas, horas estimadas, R$/hora efetivo e prazo.',
    input_schema: { type: 'object', properties: {
      situacao: { type: 'string', enum: ['ativos', 'concluidos', 'todos'], description: 'Padrão: ativos (a fazer e em andamento)' },
      busca: { type: 'string', description: 'Texto no nome, cliente ou agência' },
      ordenar: { type: 'string', enum: ['prazo', 'valor', 'horas', 'rs_hora', 'em_aberto'] }, limite: { type: 'number' } } } },
  { name: 'recebimentos_pj', description: 'Pagamentos recebidos dos projetos (PJ) num período, pela data do pagamento, agrupados. Também devolve o total em aberto a receber hoje.',
    input_schema: { type: 'object', properties: { de: { type: 'string' }, ate: { type: 'string' }, agrupar: { type: 'string', enum: ['mes', 'cliente', 'agencia', 'projeto'] } }, required: ['agrupar'] } },
  { name: 'despesas_pf', description: 'Despesas e entradas pessoais (PF) da tela Despesas, por mês de referência, agrupadas.',
    input_schema: { type: 'object', properties: { de_mes: { type: 'string', description: 'AAAA-MM' }, ate_mes: { type: 'string', description: 'AAAA-MM' },
      tipo: { type: 'string', enum: ['saida', 'entrada'], description: 'Padrão: saida' }, agrupar: { type: 'string', enum: ['categoria', 'mes', 'nome'] }, busca: { type: 'string' } }, required: ['agrupar'] } },
  { name: 'todos', description: 'To-dos e compromissos da lista To-do.',
    input_schema: { type: 'object', properties: { estado: { type: 'string', enum: ['abertos', 'atrasados', 'feitos', 'todos'] }, de: { type: 'string' }, ate: { type: 'string' }, busca: { type: 'string' }, limite: { type: 'number' } } } },
  { name: 'cadastros', description: 'Lista clientes (com a agência) e tipos de trabalho cadastrados. Use antes de criar um projeto para achar o nome exato do cliente.',
    input_schema: { type: 'object', properties: { busca: { type: 'string', description: 'Texto no nome do cliente ou da agência' } } } },
  { name: 'criar_projeto', description: 'Monta um projeto novo com etapas (tarefas) e deadlines num cliente existente. O app mostra um cartão para o usuário confirmar antes de gravar; o resultado diz se foi criado ou cancelado. Use o nome do cliente exatamente como em "cadastros".',
    input_schema: { type: 'object', properties: {
      cliente: { type: 'string', description: 'Nome do cliente (como em cadastros)' }, agencia: { type: 'string', description: 'Agência, se houver mais de um cliente com o mesmo nome' },
      nome: { type: 'string', description: 'Nome do projeto' }, tipo_trabalho: { type: 'string', description: 'Um dos tipos de trabalho de cadastros (opcional)' },
      valor: { type: 'number', description: 'Valor orçado em R$ (opcional)' }, horas_estimadas: { type: 'number' }, observacoes: { type: 'string' },
      etapas: { type: 'array', description: 'Etapas na ordem', items: { type: 'object', properties: { nome: { type: 'string' }, horas: { type: 'number', description: 'Tempo previsto em horas (opcional)' } }, required: ['nome'] } },
      deadlines: { type: 'array', description: 'Deadlines (entregas) opcionais, cada um depois de uma etapa', items: { type: 'object', properties: { nome: { type: 'string' }, data: { type: 'string', description: 'AAAA-MM-DD' }, hora: { type: 'string', description: '00:00 (padrão 19:00)' }, depois_da_etapa: { type: 'number', description: 'Número da etapa (1 = primeira) depois da qual entra o deadline; padrão: a última' } }, required: ['data'] } } },
      required: ['cliente', 'nome', 'etapas'] } },
  { name: 'registros', description: 'Registros individuais do Time Sheet num período (início, fim, duração, projeto, tarefa, tipo, notas). Use para detalhes ou conferência.',
    input_schema: { type: 'object', properties: { de: { type: 'string' }, ate: { type: 'string' }, busca: { type: 'string' }, limite: { type: 'number', description: 'Padrão 50, máximo 200' } } } },
];

function iaHoras(inp) {
  const [a, b] = iaPeriodo(inp); const g = inp.agrupar || 'projeto'; const tot = {}; let total = 0;
  db.all('tempo_time_entries').forEach(e => {
    const p = db.get('tempo_projects', e.project_id);
    if (inp.busca && !iaBate([iaNomeProj(p), iaCliente(p), iaAgencia(p)].join(' '), inp.busca)) return;
    iaTrechos(e, a, b).forEach(([s, f]) => {
      const add = (k, ms) => { tot[k] = (tot[k] || 0) + ms; total += ms; };
      if (g === 'hora_do_dia') { for (let t = s; t < f;) { const d = new Date(t); const prox = new Date(d); prox.setMinutes(60, 0, 0); const fim = Math.min(f, prox.getTime()); add(pad(d.getHours()) + 'h', fim - t); t = fim; } return; }
      if (g === 'dia' || g === 'dia_da_semana' || g === 'semana' || g === 'mes') {
        for (let t = s; t < f;) { const d = new Date(t); const meia = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime(); const fim = Math.min(f, meia);
          const seg = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
          add(g === 'dia' ? ymd(d) : g === 'dia_da_semana' ? IA_DSEM[d.getDay()] : g === 'semana' ? 'semana de ' + ymd(seg) : ymd(d).slice(0, 7), fim - t); t = fim; }
        return;
      }
      const k = g === 'cliente' ? (iaCliente(p) || 'Sem cliente') : g === 'agencia' ? (iaAgencia(p) || 'Sem agência') : g === 'tipo' ? (db.get('tempo_work_types', e.work_type_id)?.name || 'Sem tipo') : iaNomeProj(p);
      add(k, f - s);
    });
  });
  const ordenado = ['dia', 'semana', 'mes', 'hora_do_dia'].includes(g) ? Object.keys(tot).sort() : g === 'dia_da_semana' ? IA_DSEM.filter(k => tot[k]) : Object.keys(tot).sort((x, y) => tot[y] - tot[x]);
  const dias = Math.round((b - a) / 864e5);
  return { periodo: { de: ymd(a), ate: ymd(b), dias }, criterio: 'Horas líquidas (sem pausas) dos registros do Time Sheet, recortadas no período', total: iaH(total), total_horas: iaR(total / 36e5), grupos: ordenado.map(k => ({ nome: k, horas: iaH(tot[k]), horas_dec: iaR(tot[k] / 36e5), pct: total ? Math.round(tot[k] / total * 100) : 0 })) };
}

function iaProjetos(inp) {
  const sit = inp.situacao || 'ativos';
  let ps = db.all('tempo_projects').filter(p => !p.archived).filter(p => { const c = statusCat(p.status_id); return sit === 'todos' ? true : sit === 'concluidos' ? c === 'done' : ['todo', 'active'].includes(c); });
  if (inp.busca) ps = ps.filter(p => iaBate([p.name, iaCliente(p), iaAgencia(p)].join(' '), inp.busca));
  const rows = ps.map(p => { const ms = projectMs(p.id); return { projeto: p.name, cliente: iaCliente(p), agencia: iaAgencia(p), status: statusName(p.status_id), pagamento: statusName(p.payment_status_id), orcado: iaR(Number(p.budget) || null), pago: iaR(paidOf(p)), em_aberto: iaR(remainingOf(p)), horas: iaH(ms), horas_dec: iaR(ms / 36e5), horas_estimadas: p.estimated_hours ?? null, rs_hora: iaR(effectiveRate(p)), prazo: p.deadline || null, concluido_em: p.completed_at ? String(p.completed_at).slice(0, 10) : null, criado_em: String(p.created_at || '').slice(0, 10) }; });
  const ord = { prazo: (x, y) => String(x.prazo || '9').localeCompare(String(y.prazo || '9')), valor: (x, y) => (y.orcado || 0) - (x.orcado || 0), horas: (x, y) => y.horas_dec - x.horas_dec, rs_hora: (x, y) => (y.rs_hora || 0) - (x.rs_hora || 0), em_aberto: (x, y) => (y.em_aberto || 0) - (x.em_aberto || 0) }[inp.ordenar || 'prazo'];
  rows.sort(ord);
  const lim = Math.min(200, Math.max(1, Number(inp.limite) || 60));
  return { criterio: `Projetos ${sit}; R$/hora = valor orçado (ou pago) dividido pelas horas registradas`, quantidade: rows.length, projetos: rows.slice(0, lim) };
}

function iaRecebimentos(inp) {
  const [a, b] = iaPeriodo(inp); const g = inp.agrupar || 'mes'; const tot = {}; let total = 0, n = 0;
  db.all('tempo_payments').forEach(x => {
    const t = iaDia(x.date); if (t === null || t < a || t > b) return;
    const p = db.get('tempo_projects', x.project_id); const v = Number(x.amount) || 0;
    const k = g === 'cliente' ? (iaCliente(p) || 'Sem cliente') : g === 'agencia' ? (iaAgencia(p) || 'Sem agência') : g === 'projeto' ? iaNomeProj(p) : String(x.date).slice(0, 7);
    tot[k] = (tot[k] || 0) + v; total += v; n++;
  });
  const aberto = projects().filter(p => statusCat(p.status_id) !== 'cancelled').reduce((s, p) => s + (remainingOf(p) || 0), 0);
  const ks = g === 'mes' ? Object.keys(tot).sort() : Object.keys(tot).sort((x, y) => tot[y] - tot[x]);
  return { periodo: { de: ymd(a), ate: ymd(b) }, criterio: 'Pagamentos lançados nos projetos, pela data do pagamento', total: iaR(total), pagamentos: n, em_aberto_hoje: iaR(aberto), grupos: ks.map(k => ({ nome: k, valor: iaR(tot[k]) })) };
}

function iaDespesas(inp) {
  const kind = inp.tipo === 'entrada' ? 'in' : 'out'; const g = inp.agrupar || 'categoria';
  const hoje = ymd(new Date()).slice(0, 7); const de = inp.de_mes || hoje, ate = inp.ate_mes || hoje;
  const tot = {}; let total = 0, n = 0;
  db.all('tempo_expenses').filter(x => x.kind === kind && x.month >= de && x.month <= ate && x.status !== 'Não teve').forEach(x => {
    if (inp.busca && !iaBate([x.name, x.cat, x.note].join(' '), inp.busca)) return;
    const k = g === 'mes' ? x.month : g === 'nome' ? (x.name || '—') : (x.cat || 'Sem categoria'); const v = Number(x.amount) || 0;
    tot[k] = (tot[k] || 0) + v; total += v; n++;
  });
  const ks = g === 'mes' ? Object.keys(tot).sort() : Object.keys(tot).sort((x, y) => tot[y] - tot[x]);
  return { periodo: { de_mes: de, ate_mes: ate }, criterio: `${kind === 'in' ? 'Entradas' : 'Despesas'} da tela Despesas (PF), pelo mês de referência, sem as marcadas "Não teve"`, total: iaR(total), lancamentos: n, grupos: ks.map(k => ({ nome: k, valor: iaR(tot[k]) })) };
}

function iaTodos(inp) {
  const est = inp.estado || 'abertos'; const agora = new Date(); const hoje = ymd(agora);
  let l = db.all('tempo_notices').filter(n => n.kind === 'todo');
  const due = (n) => String(n.data?.due || '');
  if (est === 'abertos') l = l.filter(n => n.status !== 'done');
  if (est === 'feitos') l = l.filter(n => n.status === 'done');
  if (est === 'atrasados') l = l.filter(n => n.status !== 'done' && due(n) && due(n).slice(0, 10) < hoje);
  if (inp.de) l = l.filter(n => due(n).slice(0, 10) >= inp.de);
  if (inp.ate) l = l.filter(n => due(n) && due(n).slice(0, 10) <= inp.ate);
  if (inp.busca) l = l.filter(n => iaBate([n.title, n.body].join(' '), inp.busca));
  l.sort((x, y) => (due(x) || '9').localeCompare(due(y) || '9'));
  const lim = Math.min(200, Math.max(1, Number(inp.limite) || 60));
  return { quantidade: l.length, todos: l.slice(0, lim).map(n => ({ titulo: n.title, quando: due(n) || null, compromisso: !!n.data?.compromisso, feito: n.status === 'done', projeto: db.get('tempo_projects', n.data?.project_id)?.name || null })) };
}

function iaRegistros(inp) {
  const [a, b] = iaPeriodo(inp); const lim = Math.min(200, Math.max(1, Number(inp.limite) || 50));
  const l = db.all('tempo_time_entries').map(e => ({ e, tr: iaTrechos(e, a, b) })).filter(x => x.tr.length).filter(({ e }) => { const p = db.get('tempo_projects', e.project_id); return !inp.busca || iaBate([iaNomeProj(p), iaCliente(p), iaAgencia(p), db.get('tempo_tasks', e.task_id)?.name, e.notes].join(' '), inp.busca); })
    .sort((x, y) => x.tr[0][0] - y.tr[0][0]);
  return { periodo: { de: ymd(a), ate: ymd(b) }, quantidade: l.length, registros: l.slice(-lim).map(({ e, tr }) => { const p = db.get('tempo_projects', e.project_id); const ms = tr.reduce((s, [x, y]) => s + y - x, 0); return { dia: ymd(tr[0][0]), inicio: fmtTime(new Date(tr[0][0]).toISOString()), fim: fmtTime(new Date(tr[tr.length - 1][1]).toISOString()), duracao: iaH(ms), projeto: iaNomeProj(p), cliente: iaCliente(p), tarefa: db.get('tempo_tasks', e.task_id)?.name || null, tipo: db.get('tempo_work_types', e.work_type_id)?.name || null, notas: e.notes || null, rodando: e.state === 'running' }; }) };
}

function iaCadastros(inp) {
  const cls = clients().filter(c => !inp.busca || iaBate([c.name, db.get('tempo_agencies', c.agency_id)?.name].join(' '), inp.busca));
  return { clientes: cls.slice(0, 200).map(c => ({ cliente: c.name, agencia: db.get('tempo_agencies', c.agency_id)?.name || null })), tipos_trabalho: workTypes().map(w => w.name) };
}
const iaNorm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
/* Confere o pedido de projeto e devolve o plano (ou o erro para a IA corrigir). Não grava nada. */
function iaPlanoProjeto(inp) {
  const nome = String(inp.nome || '').trim(); if (!nome) return { erro: 'falta o nome do projeto' };
  const etapas = (Array.isArray(inp.etapas) ? inp.etapas : []).map(e => ({ nome: String(e?.nome || '').trim(), horas: Number(e?.horas) > 0 ? Number(e.horas) : null })).filter(e => e.nome);
  if (!etapas.length) return { erro: 'mande pelo menos uma etapa' };
  if (etapas.length > 40) return { erro: 'no máximo 40 etapas' };
  const q = iaNorm(inp.cliente), qa = iaNorm(inp.agencia);
  const todos = clients(); const ag = (c) => iaNorm(db.get('tempo_agencies', c.agency_id)?.name);
  let cand = todos.filter(c => iaNorm(c.name) === q); if (!cand.length) cand = todos.filter(c => q && iaNorm(c.name).includes(q));
  if (qa && cand.length > 1) cand = cand.filter(c => ag(c).includes(qa));
  if (!cand.length) return { erro: `cliente "${inp.cliente}" não encontrado`, parecidos: todos.filter(c => q && (iaNorm(c.name).includes(q.slice(0, 4)) || q.includes(iaNorm(c.name)))).slice(0, 10).map(c => c.name) };
  if (cand.length > 1) return { erro: 'mais de um cliente com esse nome: pergunte ao usuário qual', opcoes: cand.map(c => `${c.name} (${db.get('tempo_agencies', c.agency_id)?.name || 'sem agência'})`) };
  const cl = cand[0];
  const wt = inp.tipo_trabalho ? workTypes().find(w => iaNorm(w.name) === iaNorm(inp.tipo_trabalho)) || workTypes().find(w => iaNorm(w.name).includes(iaNorm(inp.tipo_trabalho))) : null;
  if (inp.tipo_trabalho && !wt) return { erro: `tipo de trabalho "${inp.tipo_trabalho}" não existe`, tipos: workTypes().map(w => w.name) };
  const deadlines = [];
  for (const d of (Array.isArray(inp.deadlines) ? inp.deadlines : [])) {
    const dia = String(d?.data || '').slice(0, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) return { erro: `data de deadline inválida: ${d?.data}` };
    const hm = /^(\d{1,2})(?::?(\d{2}))?h?$/.exec(String(d?.hora || '19:00').trim()); if (!hm || +hm[1] > 23 || +(hm[2] || 0) > 59) return { erro: `hora inválida: ${d?.hora}` };
    const k = Math.min(etapas.length, Math.max(1, Math.round(Number(d?.depois_da_etapa) || etapas.length)));
    deadlines.push({ nome: String(d?.nome || '').trim(), dia, hora: `${pad(+hm[1])}:${pad(+(hm[2] || 0))}`, depois: k });
  }
  if (db.all('tempo_projects').some(p => !p.archived && p.client_id === cl.id && iaNorm(p.name) === iaNorm(nome))) return { erro: `já existe o projeto "${nome}" neste cliente` };
  return { ok: true, cliente: cl, agencia: db.get('tempo_agencies', cl.agency_id) || null, nome, wt, valor: Number(inp.valor) > 0 ? Number(inp.valor) : null, horas: Number(inp.horas_estimadas) > 0 ? Number(inp.horas_estimadas) : null, notas: String(inp.observacoes || '').trim(), etapas, deadlines };
}
/* Grava o projeto do plano já confirmado pelo usuário. */
function iaCriarProjeto(pl) {
  const fee = typeof feeEligible === 'function' && feeEligible(pl.cliente.id);
  const pay = (fee && statuses('payment').find(s => s.name === 'Fee')) || statuses('payment')[0];
  const todo = statusByCat('work', 'todo');
  const np = db.insert('tempo_projects', { name: pl.nome, client_id: pl.cliente.id, work_type_id: pl.wt?.id || null, project_type: null, description: '', notes: pl.notas, status_id: todo?.id || null, payment_status_id: pay?.id || null, deadline: null, deadline_original: null, deadline_time: null, budget: fee ? null : pl.valor, remaining_override: null, estimated_hours: pl.horas, revisions_included: null, archived: false }, true);
  logEvent('project', np.id, 'created', 'Projeto criado pelo Tempo Intelligence');
  const ids = pl.etapas.map((e, i) => db.insert('tempo_tasks', { project_id: np.id, parent_id: null, name: e.nome, status_id: todo?.id || null, status_inherited: true, work_type_id: pl.wt?.id || null, deadline: null, notes: '', order: i, depends_on: [], owner: null, est_min: e.horas ? Math.max(15, Math.round(e.horas * 4) * 15) : null }, true).id);
  if (pl.deadlines.length) {
    projEntregasSalvar(np.id, pl.deadlines.map(d => ({ id: uid(), nome: d.nome || 'Entrega', dia: d.dia, hora: d.hora, depois: ids[d.depois - 1] })));
    projPrazoSincronizar(np.id);
    const p2 = db.get('tempo_projects', np.id); if (p2 && p2.deadline) db.update('tempo_projects', np.id, { deadline_original: p2.deadline }, true);
  }
  db.emit();
  return np;
}
function iaPlanoHTML(pl) {
  const tag2 = `${pl.agencia && pl.agencia.name ? `<span class="muted">${esc(pl.agencia.name)} ›</span> ` : ''}<b>${esc(pl.cliente.name)}</b>`;
  const seq = []; pl.etapas.forEach((e, i) => { seq.push(`<li><span class="ia-n mono">${i + 1}.</span> ${esc(e.nome)}${e.horas ? ` <span class="muted mono">${fmtH(e.horas * 36e5)}</span>` : ''}</li>`); pl.deadlines.filter(d => d.depois === i + 1).forEach(d => seq.push(`<li class="ia-dl">Deadline${d.nome ? ' · ' + esc(d.nome) : ''} <span class="mono">${fmtDate(d.dia)} ${d.hora}</span></li>`)); });
  const extra = [pl.wt ? esc(pl.wt.name) : '', pl.valor ? fmtMoney(pl.valor) : '', pl.horas ? fmtH(pl.horas * 36e5) + ' estimadas' : ''].filter(Boolean).join(' · ');
  return `<div class="ia-acao"><div class="ia-acao-h">Criar projeto</div><div class="ia-acao-t">${esc(pl.nome)}</div><div class="small">${tag2}${extra ? ` · <span class="muted">${extra}</span>` : ''}</div><ol>${seq.join('')}</ol>${pl.notas ? `<div class="small muted">${esc(pl.notas)}</div>` : ''}</div>`;
}
const IA_ACOES = { criar_projeto: { plano: iaPlanoProjeto, fazer: (pl) => { const np = iaCriarProjeto(pl); return { criado: true, projeto_id: np.id, projeto: np.name, cliente: pl.cliente.name, etapas: pl.etapas.length, deadlines: pl.deadlines.length }; }, html: iaPlanoHTML, ok: 'Criar projeto' } };
const IA_RUN = { cadastros: iaCadastros, horas_trabalhadas: iaHoras, projetos: iaProjetos, recebimentos_pj: iaRecebimentos, despesas_pf: iaDespesas, todos: iaTodos, registros: iaRegistros };
function iaExecutar(nome, inp) {
  try { const f = IA_RUN[nome]; if (!f) return { erro: 'consulta desconhecida' }; return f(inp || {}); }
  catch (e) { return { erro: String(e.message || e) }; }
}
const IA_ROTULO = { cadastros: 'cadastros', criar_projeto: 'criar projeto', horas_trabalhadas: 'horas', projetos: 'projetos', recebimentos_pj: 'recebimentos', despesas_pf: 'despesas', todos: 'to-dos', registros: 'registros' };

function iaSistema() {
  const h = new Date();
  return `Você é o Tempo Intelligence, o analista dentro do APP TEMPO, o app de controle de tempo, projetos e finanças de um designer/animador freelancer que trabalha para agências (PJ) e controla as finanças pessoais (PF).
Hoje é ${IA_DSEM[h.getDay()]}, ${ymd(h)} (horário de Recife).
Regras:
- Responda sempre em português do Brasil, curto e direto, como um colega que conhece os números.
- Todo número vem das consultas. Nunca invente nem estime sem dizer. Se os dados não permitem concluir, diga isso.
- Diga o período e o critério usados. Faça quantas consultas precisar, cruzando resultados antes de responder.
- Horas no formato 00:00. Dinheiro em R$ com vírgula (R$ 1.234,56). Datas dd/mm/aaaa.
- PJ e PF ficam separados; só cruze se a pergunta pedir.
- Não confunda correlação com causa.
- Formato: frases curtas, negrito com **texto** e listas com "- ". Sem tabelas e sem títulos com #.
- Você lê os dados e só pode CRIAR projetos novos (ferramenta criar_projeto). Antes, confira o cliente em cadastros. O app pede a confirmação do usuário: não peça confirmação por texto, chame a ferramenta direto quando tiver cliente, nome e etapas. Se faltar algo essencial, pergunte. Qualquer outra alteração: diga onde fazer no app.`;
}

/* ---------- conversa com o servidor ---------- */
async function iaToken() { try { return await bankToken(); } catch (e) { return null; } }
async function iaChamar(messages) {
  const token = await iaToken();
  if (!token) throw new Error('Entre na sua conta para usar o Tempo Intelligence.');
  const pedir = () => fetch('/api/ia/chat', { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify({ system: iaSistema(), tools: IA_TOOLS, messages }) });
  /* conexão que cai no meio (no iPhone: "Load failed", ao sair do app ou bloquear a tela) tenta mais uma vez */
  let r;
  try { r = await pedir(); }
  catch (e) {
    await new Promise(ok => setTimeout(ok, 1500));
    try { r = await pedir(); } catch (e2) { throw new Error('A conexão caiu antes da resposta chegar. No celular, isso acontece ao sair do app ou bloquear a tela enquanto a IA pensa. Tente de novo.'); }
  }
  let j = {}; try { j = await r.json(); } catch (e) { /* resposta vazia */ }
  if (r.status === 501) throw new Error('Falta a chave da IA no servidor (ANTHROPIC_API_KEY no Vercel).');
  if (r.status === 504) throw new Error('A IA demorou demais para responder. Tente de novo ou divida a pergunta.');
  if (!r.ok) throw new Error(j.error || 'A IA não respondeu (' + r.status + ').');
  return j;
}

/* Ação que grava: mostra o cartão e espera o usuário confirmar. */
async function iaAcao(u) {
  const A = IA_ACOES[u.name]; let pl;
  try { pl = A.plano(u.input || {}); } catch (e) { return { erro: String(e.message || e) }; }
  if (!pl.ok) return pl;
  const ok = await new Promise(res => { IA.pendente = { html: A.html(pl), ok: A.ok, res }; IA.passo = ''; render(); setTimeout(() => { const m = document.getElementById('ia-msgs'); if (m) m.scrollTop = m.scrollHeight; }, 30); });
  IA.pendente = null; IA.passo = 'Pensando…'; render();
  if (!ok) return { cancelado: true, motivo: 'o usuário cancelou; nada foi gravado' };
  try { const r = A.fazer(pl); toast('Projeto criado'); return r; } catch (e) { return { erro: String(e.message || e) }; }
}
async function iaPerguntar(texto) {
  texto = String(texto || '').trim(); if (!texto || IA.busy) return;
  let conv = iaConvAtual();
  if (!conv) conv = IA.conv = { id: uid(), titulo: texto.slice(0, 60), em: nowISO(), api: [] };
  const antes = conv.api.length;
  conv.api.push({ role: 'user', content: texto });
  const q = document.getElementById('ia-q'); if (q) q.value = '';
  IA.busy = true; IA.erro = ''; IA.rascunho = ''; IA.passo = 'Pensando…'; render();
  try {
    for (let i = 0; ; i++) {
      const r = await iaChamar(conv.api);
      conv.api.push({ role: 'assistant', content: r.content });
      if (r.stop_reason !== 'tool_use') break;
      const usos = r.content.filter(c => c.type === 'tool_use');
      const ultima = i >= IA_MAX_RODADAS;
      IA.passo = 'Consultando ' + [...new Set(usos.map(u => IA_ROTULO[u.name] || u.name))].join(', ') + '…'; render();
      const resultados = [];
      for (const u of usos) {
        if (ultima) { resultados.push({ type: 'tool_result', tool_use_id: u.id, content: JSON.stringify({ erro: 'limite de consultas desta pergunta atingido; responda com o que já tem' }) }); continue; }
        resultados.push({ type: 'tool_result', tool_use_id: u.id, content: JSON.stringify(IA_ACOES[u.name] ? await iaAcao(u) : iaExecutar(u.name, u.input)) });
      }
      conv.api.push({ role: 'user', content: resultados });
      if (i > IA_MAX_RODADAS + 1) break;
    }
    conv.em = nowISO(); iaSalvar(conv);
  } catch (e) {
    conv.api.length = antes; IA.erro = String(e.message || e); IA.rascunho = texto;
    if (!conv.api.length) IA.conv = null;
  } finally { IA.busy = false; IA.passo = ''; render(); setTimeout(() => { const el = document.getElementById('ia-msgs'); if (el) el.scrollTop = el.scrollHeight; }, 30); }
}

/* ---------- tela ---------- */
function iaMd(t) {
  const linhas = esc(String(t || '').trim()).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').split('\n');
  let html = '', lista = false;
  linhas.forEach(l => {
    const m = /^\s*(?:[-•*]|\d+[.)])\s+(.*)$/.exec(l);
    if (m) { if (!lista) { html += '<ul>'; lista = true; } html += `<li>${m[1]}</li>`; return; }
    if (lista) { html += '</ul>'; lista = false; }
    const tt = l.replace(/^#+\s*/, '');
    if (tt.trim()) html += `<p>${tt}</p>`;
  });
  if (lista) html += '</ul>';
  return html;
}
function iaResultado(conv, id) {
  for (const m of conv.api) if (m.role === 'user' && Array.isArray(m.content)) { const r = m.content.find(c => c.type === 'tool_result' && c.tool_use_id === id); if (r) { try { return JSON.parse(r.content); } catch (e) { return null; } } }
  return null;
}
function iaMsgsHTML(conv) {
  if (!conv || !conv.api.length) return '';
  const out = [];
  conv.api.forEach(m => {
    if (m.role === 'user' && typeof m.content === 'string') out.push(`<div class="ia-msg eu">${esc(m.content)}</div>`);
    if (m.role === 'assistant') {
      const usos = (m.content || []).filter(c => c.type === 'tool_use');
      const cons = usos.filter(u => !IA_ACOES[u.name]);
      if (cons.length) out.push(`<div class="ia-consulta">${icon('search', 'ico')} Consultou ${esc([...new Set(cons.map(u => IA_ROTULO[u.name] || u.name))].join(', '))}</div>`);
      usos.filter(u => IA_ACOES[u.name]).forEach(u => { const r = iaResultado(conv, u.id); if (r && (r.criado || r.cancelado)) out.push(`<div class="ia-consulta">${icon(r.criado ? 'check' : 'x', 'ico')} ${r.criado ? 'Projeto criado: ' + esc(r.projeto) : 'Criação cancelada'}${r.criado && r.projeto_id && db.get('tempo_projects', r.projeto_id) ? ` <button class="btn sm" data-act="ia-proj" data-id="${r.projeto_id}" data-tip="Abre o projeto criado">Abrir</button>` : ''}</div>`); });
      const txt = (m.content || []).filter(c => c.type === 'text').map(c => c.text).join('\n').trim();
      if (txt) out.push(`<div class="ia-msg ia">${iaMd(txt)}</div>`);
    }
  });
  return out.join('');
}
const IA_SUGESTOES = ['Quanto recebi nos últimos 3 meses?', 'Crie um projeto com etapas num cliente', 'Quais projetos deram o menor R$/hora este ano?', 'Em que horário eu mais trabalho?', 'Quanto gastei por categoria no último mês?', 'O que está atrasado no to-do?'];

VIEWS.intel = () => {
  const conv = iaConvAtual(); const convs = iaConvs();
  const lista = `<div class="ia-lista"><button class="btn primary sm" data-act="ia-nova" data-tip="Começa uma conversa nova">${icon('plus')} Nova conversa</button>${convs.length ? convs.map(c => `<div class="ia-conv ${conv && conv.id === c.id ? 'on' : ''}"><button class="ia-conv-t" data-act="ia-abrir" data-id="${c.id}" data-tip="${esc(fmtDateTime(c.em))}">${esc(c.titulo)}</button><button class="btn icon sm ghost" data-act="ia-apagar" data-id="${c.id}" data-tip="Apagar conversa" aria-label="Apagar conversa">${icon('trash')}</button></div>`).join('') : '<div class="muted small">As conversas ficam guardadas aqui.</div>'}</div>`;
  const vazio = `<div class="ia-vazio"><h3>Pergunte sobre os seus dados</h3><p class="muted">Horas, projetos, recebimentos, despesas e to-dos. Ela também monta projetos novos com etapas, sempre pedindo sua confirmação antes de gravar.</p><div class="ia-sug">${IA_SUGESTOES.map(s => `<button class="btn sm" data-act="ia-sug" data-q="${esc(s)}">${esc(s)}</button>`).join('')}</div></div>`;
  const msgs = iaMsgsHTML(conv);
  const pend = IA.pendente ? `<div class="ia-confirma">${IA.pendente.html}<div class="row" style="gap:8px"><button class="btn primary" data-act="ia-sim" data-tip="Grava no app">${esc(IA.pendente.ok)}</button><button class="btn" data-act="ia-nao" data-tip="Não grava nada">Cancelar</button></div></div>` : '';
  const passo = IA.pendente ? pend : IA.busy ? `<div class="ia-consulta ia-pensando"><span class="ia-pt"></span>${esc(IA.passo)}</div>` : '';
  const erro = IA.erro ? `<div class="banner danger">${icon('alert', 'ico')}<span class="grow">${esc(IA.erro)}</span></div>` : '';
  const caixa = `<div class="ia-caixa"><textarea id="ia-q" class="input" rows="2" placeholder="Pergunte, por exemplo: qual agência mais atrasou pagamentos?" ${IA.busy ? 'disabled' : ''}>${esc(IA.rascunho)}</textarea><button class="btn primary icon" data-act="ia-enviar" data-tip="Enviar (Enter)" aria-label="Enviar" ${IA.busy ? 'disabled' : ''}>${icon('play')}</button></div>`;
  const html = `<div class="ia-wrap">${lista}<section class="panel ia-chat"><div class="ia-msgs" id="ia-msgs">${msgs || (IA.busy ? '' : vazio)}${passo}</div>${erro}${caixa}</section></div>`;
  return { title: 'Tempo Intelligence', actions: '', html, after: () => {
    const q = document.getElementById('ia-q'); if (q && !q.dataset.ok) { q.dataset.ok = '1'; q.addEventListener('keydown', ev => { if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) { ev.preventDefault(); iaPerguntar(q.value); } }); q.addEventListener('input', () => { IA.rascunho = q.value; }); }
  } };
};
ACTIONS['ia-enviar'] = () => { const q = document.getElementById('ia-q'); if (q) iaPerguntar(q.value); };
ACTIONS['ia-sim'] = () => { if (IA.pendente) IA.pendente.res(true); };
ACTIONS['ia-nao'] = () => { if (IA.pendente) IA.pendente.res(false); };
ACTIONS['ia-proj'] = (el) => openProject(el.dataset.id);
ACTIONS['ia-sug'] = (el) => iaPerguntar(el.dataset.q);
ACTIONS['ia-nova'] = () => { if (IA.busy) return; IA.conv = null; IA.erro = ''; IA.rascunho = ''; render(); };
ACTIONS['ia-abrir'] = (el) => { if (IA.busy) return; const c = iaConvs().find(x => x.id === el.dataset.id); if (c) { IA.conv = JSON.parse(JSON.stringify(c)); IA.erro = ''; render(); setTimeout(() => { const m = document.getElementById('ia-msgs'); if (m) m.scrollTop = m.scrollHeight; }, 30); } };
ACTIONS['ia-apagar'] = async (el) => {
  if (IA.busy) return;
  if (!await confirmBox({ title: 'Apagar conversa?', body: 'A conversa sai da lista e não volta.', ok: 'Apagar', danger: true })) return;
  db.setSetting('iaConversas', iaConvs().filter(c => c.id !== el.dataset.id)); if (IA.conv && IA.conv.id === el.dataset.id) IA.conv = null; render();
};
