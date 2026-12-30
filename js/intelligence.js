/* =====================================================================
   TEMPO INTELLIGENCE (V3.04.36) — conversa com os seus dados
   V3.04.38: botão Perguntar (faísca) no topo de todas as telas, com o texto da tela e, no Mac, print da janela; consumo em Uso do app.
   ---------------------------------------------------------------------
   Passos 1 e 2 do épico do backlog. A IA (Claude, pela rota /api/ia/chat, que só guarda a chave) não lê o banco:
   ela pede consultas prontas, que rodam AQUI com os dados já carregados e as mesmas contas das telas
   (projectMs, paidOf, remainingOf…). Só lê, exceto criar projeto (V3.04.37), que mostra um cartão e grava só com a confirmação. As conversas ficam em tempo_settings, chave iaConversas.
   ===================================================================== */

const IA = { conv: null, busy: false, passo: '', erro: '', rascunho: '', pendente: null, layer: null, convPagina: null, print: false };
const IA_MAX_CONVS = 20, IA_MAX_RODADAS = 8, IA_RES_MAX = 6000;

const iaConvs = () => (db.setting('iaConversas', []) || []);
function iaSalvar(conv) {
  // resultados de consulta grandes são cortados no histórico salvo (a resposta já foi dada com eles inteiros)
  const leve = { ...conv, api: conv.api.map(m => Array.isArray(m.content) ? { ...m, content: m.content.map(c => c.type === 'image' || c.type === 'document' ? { type: 'text', text: '[anexo]' } : c.type === 'text' && c.text.startsWith('Arquivo anexado:') && c.text.length > 600 ? { type: 'text', text: c.text.split('\n')[0] + ' [conteúdo não guardado]' } : c.type === 'tool_result' && String(c.content || '').length > IA_RES_MAX ? { ...c, content: String(c.content).slice(0, IA_RES_MAX) + '…(cortado)' } : c) } : m) };
  const outras = iaConvs().filter(c => c.id !== conv.id);
  db.setSetting('iaConversas', [leve, ...outras].slice(0, IA_MAX_CONVS));
}
const iaConvAtual = () => IA.conv || null;
/* redesenha a tela e, se estiver aberta, a janela de conversa do topo */
function iaAtualiza() { render(); if (IA.layer) { IA.layer.refresh(true); } setTimeout(() => { const m = (IA.layer ? IA.layer.box : document).querySelector('#ia-msgs'); if (m) m.scrollTop = m.scrollHeight; }, 30); }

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
  { name: 'registros', description: 'Registros individuais do Time Sheet num período, com o id de cada um (e projeto_id, tarefa_id), início, fim, duração, projeto, tarefa, tipo e notas. O id serve para mover, alterar ou excluir o registro.',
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
  const rows = ps.map(p => { const ms = projectMs(p.id); return { id: p.id, projeto: p.name, cliente: iaCliente(p), agencia: iaAgencia(p), status: statusName(p.status_id), pagamento: statusName(p.payment_status_id), orcado: iaR(Number(p.budget) || null), pago: iaR(paidOf(p)), em_aberto: iaR(remainingOf(p)), horas: iaH(ms), horas_dec: iaR(ms / 36e5), horas_estimadas: p.estimated_hours ?? null, rs_hora: iaR(effectiveRate(p)), prazo: p.deadline || null, concluido_em: p.completed_at ? String(p.completed_at).slice(0, 10) : null, criado_em: String(p.created_at || '').slice(0, 10) }; });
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
  return { quantidade: l.length, todos: l.slice(0, lim).map(n => ({ id: n.id, titulo: n.title, quando: due(n) || null, compromisso: !!n.data?.compromisso, feito: n.status === 'done', projeto: db.get('tempo_projects', n.data?.project_id)?.name || null })) };
}

function iaRegistros(inp) {
  const [a, b] = iaPeriodo(inp); const lim = Math.min(200, Math.max(1, Number(inp.limite) || 50));
  const l = db.all('tempo_time_entries').map(e => ({ e, tr: iaTrechos(e, a, b) })).filter(x => x.tr.length).filter(({ e }) => { const p = db.get('tempo_projects', e.project_id); return !inp.busca || iaBate([iaNomeProj(p), iaCliente(p), iaAgencia(p), db.get('tempo_tasks', e.task_id)?.name, e.notes].join(' '), inp.busca); })
    .sort((x, y) => x.tr[0][0] - y.tr[0][0]);
  return { periodo: { de: ymd(a), ate: ymd(b) }, quantidade: l.length, registros: l.slice(-lim).map(({ e, tr }) => { const p = db.get('tempo_projects', e.project_id); const ms = tr.reduce((s, [x, y]) => s + y - x, 0); return { id: e.id, dia: ymd(tr[0][0]), inicio: fmtTime(new Date(tr[0][0]).toISOString()), fim: fmtTime(new Date(tr[tr.length - 1][1]).toISOString()), duracao: iaH(ms), projeto: iaNomeProj(p), projeto_id: e.project_id || null, cliente: iaCliente(p), tarefa: db.get('tempo_tasks', e.task_id)?.name || null, tarefa_id: e.task_id || null, tipo: db.get('tempo_work_types', e.work_type_id)?.name || null, notas: e.notes || null, rodando: e.state === 'running' }; }) };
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

function iaSistema(conv) {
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
- O usuário pode anexar imagens, PDFs, vídeos (chegam como quadros com o tempo de cada um, sem som), textos, planilhas (como CSV) e documentos do Word. Leia o anexo com atenção; se ele pedir para lançar no app algo que está no anexo (orçamento, prazos, conta, to-do), use as ferramentas.
- Formato: frases curtas, negrito com **texto** e listas com "- ". Sem tabelas e sem títulos com #.
- Você tem liberdade para mexer em tudo no app, sempre pelo cartão de confirmação: criar projeto (criar_projeto, confira o cliente em cadastros), criar tarefas e deadlines num projeto que já existe (criar_tarefas; ache o id com buscar), criar to-do ou compromisso (criar_todo), iniciar, trocar, pausar ou encerrar o cronômetro (cronometro; veja antes cronometro_agora), alterar campos (alterar), arquivar (arquivar), excluir (excluir), mesclar dois projetos (mesclar_projetos), mover uma tarefa, registro ou pagamento para outro projeto ou um registro para outra tarefa (mover), lançar registro no Time Sheet (criar_registro), mudar horário, dia, tarefa ou notas de um registro (alterar tipo registro), excluir registro, e criar, mudar ou excluir deadlines (deadlines e deadline). Todas as consultas devolvem ids: registros, buscar e projetos já trazem o id para usar nas ações. Nunca diga que não alcança um item sem antes procurar o id com buscar ou registros. Antes de alterar, arquivar ou excluir, use buscar para pegar o id certo; se houver itens com o mesmo nome, escolha pelas contagens (clientes, projetos, registros, valor) e diga qual escolheu.
- O app mostra um cartão de confirmação (e pede a senha para excluir agência, cliente ou projeto): não peça confirmação por texto, chame a ferramenta direto. Se faltar algo essencial, pergunte. Só mande o usuário fazer na mão o que nenhuma ferramenta cobre.${typeof iaCadernoPrompt === 'function' ? iaCadernoPrompt() : ''}${conv && conv.contexto ? `

O usuário abriu esta conversa a partir de uma tela do app. Considere o que está nela (texto visível, pode estar cortado):
<tela>
${conv.contexto}
</tela>
Se houver um print da tela na mensagem, use-o também.` : ''}`;
}

/* ---------- conversa com o servidor ---------- */
async function iaToken() { try { return await bankToken(); } catch (e) { return null; } }
async function iaChamar(messages, conv, gasto) {
  const token = await iaToken();
  if (!token) throw new Error('Entre na sua conta para usar o Tempo Intelligence.');
  const pedir = () => fetch('/api/ia/chat', { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify({ system: iaSistema(conv), tools: IA_TOOLS, messages: typeof iaCabe === 'function' ? iaCabe(messages) : messages }) });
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
  if (gasto && j.usage) { const u = j.usage; gasto.ti += u.input_tokens || 0; gasto.to += u.output_tokens || 0; gasto.cw += u.cache_creation_input_tokens || 0; gasto.cr += u.cache_read_input_tokens || 0; gasto.m = j.model || gasto.m; gasto.chamadas++; }
  return j;
}

/* Ação que grava: mostra o cartão e espera o usuário confirmar. */
/* V3.04.83 (Tulio): com vários cartões seguidos na mesma resposta, "Sim para todos" confirma este e os próximos de uma vez
   e vale até o fim desta pergunta (exclusão continua pedindo um por um). resto = cartões que faltam nesta rodada, contando este. */
async function iaAcao(u, resto = 1) {
  const A = IA_ACOES[u.name]; let pl;
  try { pl = A.plano(u.input || {}); } catch (e) { return { erro: String(e.message || e) }; }
  if (!pl.ok) return pl;
  const rot = typeof A.ok === 'function' ? A.ok(pl) : A.ok;
  let ok = IA.simTodos && !A.perigo ? true
    : await new Promise(res => { IA.pendente = { html: A.html(pl), ok: rot, perigo: !!A.perigo, res, resto: A.perigo ? 1 : resto }; IA.passo = ''; iaAtualiza(); });
  IA.pendente = null; IA.passo = 'Pensando…'; iaAtualiza();
  const sb = ok && A.senha ? A.senha(pl) : null;
  if (sb) ok = !!(await senhaBox(sb));
  if (!ok) return { cancelado: true, motivo: sb ? 'o usuário não confirmou a senha; nada foi feito' : 'o usuário cancelou; nada foi gravado' };
  try { const r = await A.fazer(pl); if (!r.erro) toast(r.msg || 'Projeto criado'); return r; } catch (e) { return { erro: String(e.message || e) }; }
}
async function iaPerguntar(texto) {
  texto = String(texto || '').trim();
  const anexos = (IA.anexos || []).slice();   // V3.04.61: imagem, PDF, vídeo, texto e planilha
  if ((!texto && !anexos.length) || IA.busy || IA.anexando) return;
  let conv = iaConvAtual();
  // janela flutuante: a pergunta leva a tela que está aberta agora, não a de quando a janela abriu
  if (IA.layer && IA.layer.ov.classList.contains('ia-flutua')) { const c = iaContextoTela(); IA.contexto = c.texto; IA.telaNome = c.nome; if (conv) { conv.contexto = c.texto; conv.tela = c.nome; } }
  if (!conv) conv = IA.conv = { id: uid(), titulo: (texto || anexos.map(a => a.nome).join(', ')).slice(0, 60), em: nowISO(), api: [], ...(IA.layer ? { contexto: IA.contexto || '', tela: IA.telaNome || '' } : {}) };
  const antes = conv.api.length;
  const q = (IA.layer ? IA.layer.box : document).querySelector('#ia-q'); if (q) q.value = '';
  IA.busy = true; IA.simTodos = false; IA.erro = ''; IA.rascunho = ''; IA.anexos = []; IA.passo = anexos.length ? 'Lendo os anexos…' : 'Pensando…';
  const gasto = { ti: 0, to: 0, cw: 0, cr: 0, m: '', chamadas: 0, n: 0, img: false };
  try {
    let img = null;
    if (IA.layer && IA.print) { IA.passo = 'Tirando o print da tela…'; iaAtualiza(); img = await iaPrint(); if (img) gasto.img = true; }
    const blocos = [...(img ? [{ type: 'text', text: 'Print da janela do app agora:' }, { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: img } }] : []), ...anexos.flatMap(a => a.blocos)];
    if (anexos.some(a => a.blocos.some(b => b.type === 'image' || b.type === 'document'))) gasto.img = true;
    const meta = [...(img ? [{ tipo: 'print', nome: 'Print da tela' }] : []), ...anexos.map(a => ({ tipo: a.tipo, nome: a.nome, info: a.info, thumb: a.thumb }))];
    conv.api.push(blocos.length ? { role: 'user', content: [...blocos, { type: 'text', text: texto || 'Veja o que mandei em anexo.' }], anexos: meta } : { role: 'user', content: texto });
    IA.passo = 'Pensando…'; iaAtualiza();
    for (let i = 0; ; i++) {
      const r = await iaChamar(conv.api, conv, gasto);
      conv.api.push({ role: 'assistant', content: r.content });
      if (r.stop_reason !== 'tool_use') break;
      const usos = r.content.filter(c => c.type === 'tool_use');
      const ultima = i >= IA_MAX_RODADAS;
      IA.passo = 'Consultando ' + [...new Set(usos.map(u => IA_ROTULO[u.name] || u.name))].join(', ') + '…'; iaAtualiza();
      const resultados = []; let resto = usos.filter(u => IA_ACOES[u.name]).length;
      for (const u of usos) {
        gasto.n++;
        if (ultima) { resultados.push({ type: 'tool_result', tool_use_id: u.id, content: JSON.stringify({ erro: 'limite de consultas desta pergunta atingido; responda com o que já tem' }) }); continue; }
        resultados.push({ type: 'tool_result', tool_use_id: u.id, content: JSON.stringify(IA_ACOES[u.name] ? await iaAcao(u, resto--) : iaExecutar(u.name, u.input)) });
      }
      conv.api.push({ role: 'user', content: resultados });
      if (i > IA_MAX_RODADAS + 1) break;
    }
    conv.em = nowISO(); iaSalvar(conv);
  } catch (e) {
    conv.api.length = antes; IA.erro = String(e.message || e); IA.rascunho = texto; IA.anexos = anexos;
    if (!conv.api.length) IA.conv = null;
  } finally {
    if (gasto.chamadas) iaRegistrarUso({ usage: { input_tokens: gasto.ti, output_tokens: gasto.to, cache_creation_input_tokens: gasto.cw, cache_read_input_tokens: gasto.cr }, model: gasto.m, origem: IA.layer ? 'perguntar' : 'intel', q: texto, n: gasto.n, img: gasto.img, conv: conv.id, chamadas: gasto.chamadas });
    IA.busy = false; IA.passo = ''; iaAtualiza();
  }
}

/* ---------- print da janela (só no app do Mac) ---------- */
function iaPrint() {
  if (!(typeof isMacApp === 'function' && isMacApp())) return Promise.resolve(null);
  return new Promise(res => {
    const ov = IA.layer && IA.layer.ov; if (ov) ov.style.visibility = 'hidden';
    const fim = (b64) => { clearTimeout(t); if (ov) ov.style.visibility = ''; window.TempoBridge = window.TempoBridge || {}; window.TempoBridge.snapshotPronto = null; res(b64 || null); };
    const t = setTimeout(() => fim(null), 5000);
    window.TempoBridge = window.TempoBridge || {};
    window.TempoBridge.snapshotPronto = (b64) => fim(b64);
    setTimeout(() => { try { window.webkit.messageHandlers.tempo.postMessage({ type: 'snapshot' }); } catch (e) { fim(null); } }, 80);
  });
}

/* ---------- consumo (tempo_settings iaUso) ---------- */
/* preço por milhão de tokens em US$ (tabela da Anthropic, 12/2026): entrada, saída, gravação de cache, leitura de cache */
const IA_PRECO = { 'claude-sonnet-5-5': [2, 10, 2.5, 0.1], 'claude-haiku-5-5': [0.1, 0.5, 0.125, 0.01], 'claude-opus-5-5': [4, 20, 5, 0.2], 'gpt-4o-mini': [0.15, 0.6, 0, 0] };
const iaPreco = (m) => IA_PRECO[Object.keys(IA_PRECO).find(k => String(m || '').startsWith(k))] || IA_PRECO['claude-sonnet-5-5'];
function iaCustoUSD(m, u) { const p = iaPreco(m); return ((u.input_tokens || 0) * p[0] + (u.output_tokens || 0) * p[1] + (u.cache_creation_input_tokens || 0) * p[2] + (u.cache_read_input_tokens || 0) * p[3]) / 1e6; }
const IA_ORIGEM = { intel: 'Intelligence', perguntar: 'Perguntar (topo)', exames: 'Leitura de exames', orcamento: 'Escopo do orçamento', whatsapp: 'Prints do WhatsApp', caderno: 'Caderno (semanal e do mês)', aviso: 'Perguntar no aviso', outro: 'Outro' };
function iaRegistrarUso({ usage, model, origem = 'outro', q = '', n = 0, img = false, conv = null, chamadas = 1 }) {
  if (!usage) return;
  const u = usage; const usd = iaCustoUSD(model, u);
  const item = { em: nowISO(), o: origem, m: model || '', ti: u.input_tokens || 0, to: u.output_tokens || 0, cw: u.cache_creation_input_tokens || 0, cr: u.cache_read_input_tokens || 0, usd: Math.round(usd * 1e6) / 1e6, q: String(q || '').slice(0, 80), n, img: !!img, c: conv, ch: chamadas };
  db.setSetting('iaUso', [...(db.setting('iaUso', []) || []), item].slice(-3000));
}
/* Chamada simples (sem consultas) pelo servidor, para outras telas: devolve o texto da resposta. */
async function iaTexto({ system, texto, max = 1500, origem = 'outro', q = '' }) {
  const token = await iaToken(); if (!token) throw new Error('sem login');
  const r = await fetch('/api/ia/chat', { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify({ system, max_tokens: max, messages: [{ role: 'user', content: texto }] }) });
  const j = await r.json().catch(() => ({}));
  if (r.status === 501) throw new Error('sem chave');
  if (!r.ok) throw new Error(j.error || 'erro da IA');
  iaRegistrarUso({ usage: j.usage, model: j.model, origem, q });
  return (j.content || []).map(c => c.text || '').join('');
}
const iaUSD = (v) => 'US$ ' + (v < 0.01 && v > 0 ? v.toFixed(4) : v.toFixed(2)).replace('.', ',');
const iaMediana = (a) => { if (!a.length) return 0; const b = [...a].sort((x, y) => x - y), k = Math.floor(b.length / 2); return b.length % 2 ? b[k] : (b[k - 1] + b[k]) / 2; };
/* Por que um dia gastou mais que o normal: compara com a mediana dos dias com uso nos 30 dias antes. */
function iaExplicaDia(itens, base) {
  const por = []; const usd = itens.reduce((s, x) => s + x.usd, 0);
  const nNormal = iaMediana(base.map(d => d.itens.length)) || 1;
  if (itens.length >= nNormal * 1.5 && itens.length > 1) por.push(`${itens.length} perguntas, quando o normal é ${Math.round(nNormal)} por dia`);
  const caro = [...itens].sort((a, b) => b.usd - a.usd)[0];
  if (caro && usd && caro.usd / usd > 0.4) por.push(`a pergunta "${caro.q}" sozinha custou ${iaUSD(caro.usd)}`);
  const cons = itens.reduce((s, x) => s + (x.n || 0), 0) / itens.length, consNormal = iaMediana(base.flatMap(d => d.itens.map(x => x.n || 0)));
  if (cons >= 3 && cons > consNormal * 1.5) por.push(`perguntas que pediram muitas consultas aos dados (${cons.toFixed(1).replace('.', ',')} em média, normal ${consNormal.toFixed(1).replace('.', ',')})`);
  const convs = {}; itens.forEach(x => { if (x.c) convs[x.c] = (convs[x.c] || 0) + 1; });
  const longa = Object.values(convs).sort((a, b) => b - a)[0] || 0;
  if (longa >= 5) por.push(`uma conversa longa (${longa} perguntas seguidas): cada pergunta reenvia o histórico todo`);
  const imgs = itens.filter(x => x.img).length; if (imgs) por.push(`${imgs} com imagem (print da tela ou páginas de exame), que custam mais`);
  const ex = itens.filter(x => x.o === 'exames').length; if (ex) por.push(`${ex} leitura(s) de exame`);
  const sem = itens.reduce((s, x) => s + x.ti, 0), cache = itens.reduce((s, x) => s + x.cr, 0);
  if (sem > 50000 && cache < sem * 0.3) por.push('pouco reaproveitamento do cache (perguntas espaçadas ou em telas diferentes)');
  if (!por.length) por.push('respostas mais longas que o normal');
  return por;
}
function iaConsumoHTML(periodo) {
  const todos = db.setting('iaUso', []) || [];
  const [de, ate] = typeof usoIntervalo === 'function' ? usoIntervalo(periodo) : ['0000', '9999'];
  const lista = todos.filter(x => { const d = ymd(x.em); return d >= de && d <= ate; });
  const total = lista.reduce((s, x) => s + x.usd, 0);
  const dias = {}; todos.forEach(x => { const d = ymd(x.em); (dias[d] = dias[d] || { dia: d, itens: [] }).itens.push(x); });
  const diasArr = Object.values(dias).map(d => ({ ...d, usd: d.itens.reduce((s, x) => s + x.usd, 0) })).sort((a, b) => a.dia.localeCompare(b.dia));
  const noPer = diasArr.filter(d => d.dia >= de && d.dia <= ate);
  const altos = noPer.map(d => { const base = diasArr.filter(x => x.dia < d.dia && x.dia >= ymd(new Date(parseYmd(d.dia).getTime() - 30 * 864e5))); const med = iaMediana(base.map(x => x.usd)); return { ...d, med, base }; })
    .filter(d => d.base.length >= 3 && d.usd > Math.max(d.med * 2, 0.05)).sort((a, b) => b.usd - a.usd).slice(0, 5);
  const porOrig = {}; lista.forEach(x => { porOrig[x.o] = (porOrig[x.o] || 0) + x.usd; });
  const origens = Object.entries(porOrig).sort((a, b) => b[1] - a[1]);
  const max = Math.max(...noPer.map(d => d.usd), 0.0001);
  const barras = periodo === 'dia'
    ? lista.slice().reverse().map(x => `<div class="ia-uso-lin" data-tip="${esc(`${IA_ORIGEM[x.o] || x.o} · ${fmtTime(x.em)}
${x.ti + x.cr + x.cw} tokens de entrada, ${x.to} de saída${x.n ? `
${x.n} consulta(s) aos dados` : ''}`)}"><span class="ia-uso-d mono">${fmtTime(x.em)}</span><span class="ia-uso-q">${esc(x.q || IA_ORIGEM[x.o] || '')}</span><span class="mono">${iaUSD(x.usd)}</span></div>`).join('')
    : noPer.slice(-62).map(d => `<div class="ia-uso-lin" data-tip="${esc(`${d.itens.length} uso(s) da IA`)}"><span class="ia-uso-d mono">${fmtDateShort(d.dia)}</span><span class="uso-bar"><i style="width:${Math.max(2, d.usd / max * 100)}%"></i></span><span class="mono">${iaUSD(d.usd)}</span></div>`).join('');
  return `<section class="card stack ia-uso" style="gap:10px"><div class="row" style="gap:8px;align-items:center"><h3 class="ia-uso-t">${icon('faisca')} Consumo da IA</h3><span class="grow"></span><b class="mono" data-tip="Estimado pela tabela de preços da Anthropic; a cobrança é em dólar">${iaUSD(total)}</b></div>
    <div class="row small muted" style="gap:14px;flex-wrap:wrap"><span>Usos: <b>${lista.length}</b></span>${origens.map(([o, v]) => `<span>${esc(IA_ORIGEM[o] || o)}: <b class="mono">${iaUSD(v)}</b></span>`).join('')}</div>
    ${lista.length ? `<div class="uso-lista">${barras}</div>` : '<div class="muted small">Nenhum uso da IA neste período.</div>'}
    ${altos.length ? `<div class="stack" style="gap:8px"><div class="small"><b>Dias acima do normal</b></div>${altos.map(d => `<div class="ia-uso-alto"><div><b>${fmtDate(d.dia)}</b> gastou ${iaUSD(d.usd)}, o normal é ${iaUSD(d.med)} por dia. Por quê:</div><ul>${iaExplicaDia(d.itens, d.base).map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>`).join('')}</div>` : ''}</section>`;
}

/* ---------- botão Perguntar no topo de todas as telas ---------- */
const iaTopHTML = () => S.route === 'intel' ? '' : `<button class="btn icon ia-top bt-luz" data-act="ia-modal" aria-label="Perguntar ao Intelligence" data-tip="Perguntar sobre esta tela${typeof isMacApp === 'function' && isMacApp() ? ' (⌃⌥I)' : ''}"><luz-ia></luz-ia>${icon('faisca')}</button>`;
/* O que está na tela agora (título, janelas abertas e texto visível), para a IA entender a pergunta. */
function iaContextoTela() {
  const pdT = document.querySelector('.project-drawer .project-drawer-head h2');   // V3.04.53: com a gaveta aberta, a conversa é sobre o projeto
  const nome = pdT ? `Projeto ${pdT.textContent.trim()}` : (NAV.find(n => n.id === S.route) || {}).label || (document.querySelector('.page-title') || {}).textContent || S.route;
  const partes = [`Tela: ${nome}`];
  const limpa = (t) => String(t || '').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
  (typeof layers !== 'undefined' ? layers : []).filter(l => l !== IA.layer).forEach(l => partes.push('Janela aberta por cima:\n' + limpa(l.box.innerText).slice(0, 4000)));
  const c = document.querySelector('.content'); if (c) partes.push('Conteúdo da tela:\n' + limpa(c.innerText).slice(0, 8000));
  return { nome, texto: partes.join('\n\n').slice(0, 14000) };
}
function iaModalHTML() {
  const conv = iaConvAtual(); const msgs = iaMsgsHTML(conv);
  const mac = typeof isMacApp === 'function' && isMacApp();
  const pend = IA.pendente ? `<div class="ia-confirma">${IA.pendente.html}<div class="row" style="gap:8px"><button class="btn ${IA.pendente.perigo ? 'danger solid' : 'primary'}" data-act="ia-sim" data-tip="Grava no app">${esc(IA.pendente.ok)}</button>${IA.pendente.resto > 1 ? `<button class="btn" data-act="ia-sim-todos" data-tip="Confirma este e os próximos ${IA.pendente.resto - 1} cartões desta resposta de uma vez">Sim para todos (${IA.pendente.resto})</button>` : ''}<button class="btn" data-act="ia-nao" data-tip="Não grava nada">Cancelar</button></div></div>` : '';
  const passo = IA.pendente ? pend : IA.busy ? `<div class="ia-consulta ia-pensando"><span class="ia-pt"></span>${esc(IA.passo)}</div>` : '';
  const vazio = `<div class="ia-vazio small"><p class="muted">Pergunte sobre o que está em <b>${esc(IA.telaNome || 'esta tela')}</b>, ou peça para montar um projeto.</p></div>`;
  return `<div class="dh"><h2 class="ia-m-t">${icon('faisca')} Perguntar</h2><span class="tag pill small" data-tip="A IA recebe o texto desta tela junto com a pergunta">${esc(IA.telaNome || '')}</span><span class="grow"></span>${conv ? `<button class="btn" data-act="ia-m-nova" data-tip="Começa outra conversa sobre esta tela">Nova</button>` : ''}<button class="btn icon ghost" data-act="ia-fechar" aria-label="Fechar" data-tip="Fechar (Esc)">${icon('x')}</button></div>
    <div class="ia-modal"><div class="ia-msgs" id="ia-msgs">${msgs || (IA.busy ? '' : vazio)}${passo}</div>${IA.erro ? `<div class="banner danger">${icon('alert', 'ico')}<span class="grow">${esc(IA.erro)}</span></div>` : ''}
    ${typeof iaAnexosHTML === 'function' ? iaAnexosHTML() : ''}<div class="ia-caixa">${typeof iaClipeHTML === 'function' ? iaClipeHTML() : ''}<textarea id="ia-q" class="input" rows="2" placeholder="Pergunte sobre esta tela" ${IA.busy ? 'disabled' : ''}>${esc(IA.rascunho)}</textarea>${mac ? `<button class="btn icon ${IA.print ? 'primary' : ''}" data-act="ia-print" aria-pressed="${IA.print}" aria-label="Mandar print da tela" data-tip="${IA.print ? 'Vai mandar um print da janela junto (ligado). Clique para desligar' : 'Mandar um print da janela junto com a pergunta (para a IA ver a tela)'}">${icon('camera')}</button>` : ''}<button class="btn primary icon" data-act="ia-enviar" data-tip="Enviar (Enter)" aria-label="Enviar" ${IA.busy ? 'disabled' : ''}>${icon('play')}</button></div></div>`;
}
function iaModalMonta(l) {
  const q = l.box.querySelector('#ia-q'); if (!q || q.dataset.ok) return; q.dataset.ok = '1';
  q.addEventListener('keydown', ev => { if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) { ev.preventDefault(); iaPerguntar(q.value); } });
  q.addEventListener('input', () => { IA.rascunho = q.value; });
  if (!IA.busy) setTimeout(() => q.focus(), 30);
}
ACTIONS['ia-modal'] = () => {
  if (IA.layer) { IA.layer.box.querySelector('#ia-q')?.focus(); return; }
  if (S.route === 'intel') return;
  const ctx = iaContextoTela();
  IA.convPagina = IA.busy ? IA.convPagina : IA.conv;
  // mesma tela nos últimos 30 min: continua a conversa; senão começa outra
  const ult = IA.ultModal; const segue = ult && ult.rota === S.route && Date.now() - ult.t < 30 * 60000;
  IA.conv = segue ? ult.conv : null; IA.contexto = ctx.texto; IA.telaNome = ctx.nome; IA.erro = ''; IA.rascunho = '';
  if (IA.conv) IA.conv.contexto = ctx.texto;
  IA.layer = openLayer({ kind: 'modal', wide: true, render: () => iaModalHTML(), onMount: iaModalMonta, onClose: () => { if (IA.pendente) IA.pendente.res(false); IA.ultModal = { rota: S.route, t: Date.now(), conv: IA.conv }; IA.layer = null; IA.conv = IA.convPagina; IA.convPagina = null; IA.erro = ''; IA.rascunho = ''; } });
  IA.layer.box.classList.add('ia-janela');
  iaFlutuar(IA.layer);
  setTimeout(() => { const m = IA.layer && IA.layer.box.querySelector('#ia-msgs'); if (m) m.scrollTop = m.scrollHeight; }, 30);
};
/* V3.04.41: no computador a janela flutua: não escurece nem bloqueia o app, sai da pilha de janelas (fechar as outras
   não fecha ela), arrasta pela barra de cima e lembra a posição. No celular continua como janela normal. */
const IA_POS_KEY = 'tempo.iaJanelaPos';
function iaFlutuar(l) {
  if (!window.matchMedia || !window.matchMedia('(min-width: 760px) and (pointer: fine)').matches) return;
  const i = layers.indexOf(l); if (i >= 0) layers.splice(i, 1);
  l.close = () => { if (!l.ov.isConnected) return; l.ov.remove(); l.onClose && l.onClose(); };
  l.ov.classList.add('ia-flutua'); l.box.removeAttribute('aria-modal');
  const box = l.box;
  const prende = (x, y) => { const w = box.offsetWidth, h = box.offsetHeight; return [Math.min(Math.max(8, x), window.innerWidth - w - 8), Math.min(Math.max(8, y), window.innerHeight - Math.min(h, 120))]; };
  const poe = (x, y) => { [x, y] = prende(x, y); box.style.left = x + 'px'; box.style.top = y + 'px'; return [x, y]; };
  let pos = null; try { pos = JSON.parse(localStorage.getItem(IA_POS_KEY) || 'null'); } catch (e) { /* sem posição salva */ }
  requestAnimationFrame(() => { if (pos) poe(pos[0], pos[1]); else poe(window.innerWidth - box.offsetWidth - 24, 84); });
  box.addEventListener('pointerdown', (e) => {
    const alca = e.target.closest('.dh'); if (!alca || e.target.closest('button, a, input, textarea, select, .tag') || e.button !== 0) return;
    e.preventDefault(); const r = box.getBoundingClientRect(); const dx = e.clientX - r.left, dy = e.clientY - r.top;
    box.classList.add('arrastando'); alca.setPointerCapture?.(e.pointerId);
    const mv = (ev) => poe(ev.clientX - dx, ev.clientY - dy);
    const up = () => { box.classList.remove('arrastando'); alca.removeEventListener('pointermove', mv); alca.removeEventListener('pointerup', up); alca.removeEventListener('pointercancel', up);
      try { localStorage.setItem(IA_POS_KEY, JSON.stringify([parseInt(box.style.left, 10), parseInt(box.style.top, 10)])); } catch (x) { /* sem armazenamento */ } };
    alca.addEventListener('pointermove', mv); alca.addEventListener('pointerup', up); alca.addEventListener('pointercancel', up);
  });
  box.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); l.close(); } });
  // a tela de baixo muda enquanto a janela fica aberta: o nome da tela acompanha
  box.addEventListener('pointerenter', iaTelaMudou);
  window.addEventListener('resize', () => { if (l.ov.isConnected) poe(parseInt(box.style.left, 10) || 0, parseInt(box.style.top, 10) || 0); });
}
function iaTelaMudou() { const l = IA.layer; if (!l || !l.ov.classList.contains('ia-flutua')) return; const c = iaContextoTela(); IA.contexto = c.texto; if (c.nome !== IA.telaNome) { IA.telaNome = c.nome; l.refresh(true); } }
/* V3.04.51: a janela flutuante sai da pilha de janelas, então o X fecha ela direto (close-layer fechava a de baixo ou nada) */
ACTIONS['ia-fechar'] = () => { if (IA.layer) IA.layer.close(); else topLayer()?.close(); };
ACTIONS['ia-m-nova'] = () => { if (IA.busy) return; IA.conv = null; IA.erro = ''; IA.rascunho = ''; const c = iaContextoTela(); IA.contexto = c.texto; iaAtualiza(); };
ACTIONS['ia-print'] = () => { IA.print = !IA.print; iaAtualiza(); };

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
    if (m.role === 'user' && Array.isArray(m.content) && !m.content.some(c => c.type === 'tool_result')) { const tx = m.content.filter(c => c.type === 'text'); const t = tx.length ? tx[tx.length - 1].text : ''; const anx = m.anexos || (m.content.some(c => c.type === 'image' || (c.type === 'text' && c.text === '[print da tela]')) ? [{ tipo: 'print', nome: 'Print da tela' }] : []);
      const fichas = anx.length ? `<span class="ia-msg-anx">${anx.map(a => `<span class="ia-anx-f" data-tip="${esc(a.nome + (a.info ? ' · ' + a.info : ''))}">${a.thumb ? `<img src="${a.thumb}" alt="">` : icon((typeof IA_TIPO_ICO !== 'undefined' && IA_TIPO_ICO[a.tipo]) || 'camera')}<span>${esc(a.nome)}</span></span>`).join('')}</span>` : '';
      out.push(`<div class="ia-msg eu">${fichas}${esc(t === 'Veja o que mandei em anexo.' ? '' : t.replace('[print da tela]', '').trim())}</div>`); }
    if (m.role === 'assistant') {
      const usos = (m.content || []).filter(c => c.type === 'tool_use');
      const cons = usos.filter(u => !IA_ACOES[u.name]);
      if (cons.length) out.push(`<div class="ia-consulta">${icon('search', 'ico')} Consultou ${esc([...new Set(cons.map(u => IA_ROTULO[u.name] || u.name))].join(', '))}</div>`);
      usos.filter(u => IA_ACOES[u.name]).forEach(u => { const r = iaResultado(conv, u.id); if (r && r.feito) return out.push(`<div class="ia-consulta">${icon('check', 'ico')} ${esc(r.msg || 'Feito')}</div>`); if (r && r.cancelado && u.name !== 'criar_projeto') return out.push(`<div class="ia-consulta">${icon('x', 'ico')} Cancelado</div>`); if (r && (r.criado || r.cancelado)) out.push(`<div class="ia-consulta">${icon(r.criado ? 'check' : 'x', 'ico')} ${r.criado ? 'Projeto criado: ' + esc(r.projeto) : 'Criação cancelada'}${r.criado && r.projeto_id && db.get('tempo_projects', r.projeto_id) ? ` <button class="btn sm" data-act="ia-proj" data-id="${r.projeto_id}" data-tip="Abre o projeto criado">Abrir</button>` : ''}</div>`); });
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
  const vazio = `<div class="ia-vazio"><h3>Pergunte sobre os seus dados</h3><p class="muted">Horas, projetos, recebimentos, despesas e to-dos. Ela também monta projetos novos com etapas, sempre pedindo sua confirmação antes de gravar.</p><div class="ia-sug">${IA_SUGESTOES.map(s => `<button class="btn sm" data-act="ia-sug" data-q="${esc(s)}">${icon('faisca')} ${esc(s)}</button>`).join('')}</div></div>`;
  const msgs = iaMsgsHTML(conv);
  const pend = IA.pendente ? `<div class="ia-confirma">${IA.pendente.html}<div class="row" style="gap:8px"><button class="btn ${IA.pendente.perigo ? 'danger solid' : 'primary'}" data-act="ia-sim" data-tip="Grava no app">${esc(IA.pendente.ok)}</button>${IA.pendente.resto > 1 ? `<button class="btn" data-act="ia-sim-todos" data-tip="Confirma este e os próximos ${IA.pendente.resto - 1} cartões desta resposta de uma vez">Sim para todos (${IA.pendente.resto})</button>` : ''}<button class="btn" data-act="ia-nao" data-tip="Não grava nada">Cancelar</button></div></div>` : '';
  const passo = IA.pendente ? pend : IA.busy ? `<div class="ia-consulta ia-pensando"><span class="ia-pt"></span>${esc(IA.passo)}</div>` : '';
  const erro = IA.erro ? `<div class="banner danger">${icon('alert', 'ico')}<span class="grow">${esc(IA.erro)}</span></div>` : '';
  const caixa = `${typeof iaAnexosHTML === 'function' ? iaAnexosHTML() : ''}<div class="ia-caixa">${typeof iaClipeHTML === 'function' ? iaClipeHTML() : ''}<textarea id="ia-q" class="input" rows="2" placeholder="Pergunte, por exemplo: qual agência mais atrasou pagamentos?" ${IA.busy ? 'disabled' : ''}>${esc(IA.rascunho)}</textarea><button class="btn primary icon" data-act="ia-enviar" data-tip="Enviar (Enter)" aria-label="Enviar" ${IA.busy ? 'disabled' : ''}>${icon('play')}</button></div>`;
  const html = `<div class="ia-wrap">${lista}<section class="panel ia-chat"><div class="ia-msgs" id="ia-msgs">${msgs || (IA.busy ? '' : vazio)}${passo}</div>${erro}${caixa}</section></div>${typeof iaCadernoHTML === 'function' ? iaCadernoHTML() : ''}`;
  return { title: 'Tempo Intelligence', actions: '', html, after: () => {
    const q = document.getElementById('ia-q'); if (q && !q.dataset.ok) { q.dataset.ok = '1'; q.addEventListener('keydown', ev => { if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) { ev.preventDefault(); iaPerguntar(q.value); } }); q.addEventListener('input', () => { IA.rascunho = q.value; }); }
  } };
};
ACTIONS['ia-enviar'] = () => { const q = (IA.layer ? IA.layer.box : document).querySelector('#ia-q'); if (q) iaPerguntar(q.value); };
ACTIONS['ia-sim'] = () => { if (IA.pendente) IA.pendente.res(true); };
ACTIONS['ia-sim-todos'] = () => { if (IA.pendente) { IA.simTodos = true; IA.pendente.res(true); } };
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
