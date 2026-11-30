/* =====================================================================
   FÉRIAS (lista pré-férias e retomada) e BEHANCE (fila de cases, checklist e meta de 1 case por mês)
   Chamado pela varredura de avisos (scanAlerts). V3.00.32.
   ===================================================================== */

/* Períodos de férias de verdade (3 dias ou mais); folga de 1–2 dias não gera lista. */
const feriasLongas = () => (db.setting('ferias', []) || []).filter(f => f && f.inicio && f.fim && daysBetween(f.inicio, f.fim) >= 2);
const fbNomes = (xs, n = 5) => xs.slice(0, n).join(', ') + (xs.length > n ? ` e mais ${xs.length - n}` : '');
const fbAtivos = () => projects().filter(p => !p.archived && ['todo', 'active'].includes(statusCat(p.status_id)));

function feriasAvisos(today) {
  feriasLongas().forEach(f => {
    const antes = daysBetween(today, f.inicio), depois = daysBetween(f.fim, today);
    /* Lista pré-férias: nos 5 dias antes de sair */
    if (antes !== null && antes > 0 && antes <= 5) {
      const ab = fbAtivos();
      const pagar = projects().filter(p => !p.archived && (remainingOf(p) || 0) > 0);
      const tarefas = db.all('tempo_tasks').filter(t => t.deadline && t.deadline <= f.fim && !['done', 'cancelled'].includes(statusCat(t.status_id)) && ab.some(p => p.id === t.project_id));
      const prazos = ab.filter(p => p.deadline && p.deadline >= today && p.deadline <= f.fim);
      const partes = [];
      if (ab.length) partes.push(`${ab.length} projeto(s) aberto(s): ${fbNomes(ab.map(p => p.name))}.`);
      if (prazos.length) partes.push(`Vencem durante as férias: ${fbNomes(prazos.map(p => `${p.name} (${fmtDate(p.deadline).slice(0, 5)})`))}. Avise o cliente ou entregue antes.`);
      if (tarefas.length) partes.push(`${tarefas.length} tarefa(s) com prazo até a volta: ${fbNomes(tarefas.map(t => t.name))}.`);
      if (pagar.length) partes.push(`A receber: ${fmtMoney0(pagar.reduce((s, p) => s + remainingOf(p), 0))} de ${fbNomes([...new Set(pagar.map(p => clientOf(p)?.name || p.name))])}. Cobre antes de sair.`);
      addNotice({ kind: 'ferias', key: `preferias:${f.inicio}`,  title: `Antes das férias (${antes === 1 ? 'amanhã' : 'em ' + antes + ' dias'})`, body: partes.join(' ') || 'Nada em aberto. Boas férias!', data: { inicio: f.inicio, fim: f.fim, prazos: prazos.map(p => p.id) } }, true);
    }
    /* Retomada: nos 3 primeiros dias depois da volta */
    if (depois !== null && depois > 0 && depois <= 3) {
      const ab = fbAtivos(); const fimT = parseYmd(f.fim).getTime() + 864e5, iniT = parseYmd(f.inicio).getTime();
      const mexidos = new Set(db.all('tempo_time_entries').filter(e => { const s = entryStart(e); const t = s ? new Date(s).getTime() : 0; return t >= iniT && t < fimT; }).map(e => e.project_id));
      const parados = ab.filter(p => !mexidos.has(p.id));
      const proximos = ab.filter(p => p.deadline).sort((a, b) => a.deadline.localeCompare(b.deadline)).slice(0, 4);
      const pagar = projects().filter(p => !p.archived && (remainingOf(p) || 0) > 0);
      const todos = db.all('tempo_notices').filter(n => n.kind === 'todo' && n.status !== 'done' && n.status !== 'ignored').length;
      const partes = [];
      if (proximos.length) partes.push(`Comece por: ${proximos.map(p => `${p.name} (${p.deadline < today ? 'atrasado desde ' : 'até '}${fmtDate(p.deadline).slice(0, 5)})`).join(', ')}.`);
      if (parados.length) partes.push(`Parados nas férias: ${fbNomes(parados.map(p => p.name))}.`);
      if (pagar.length) partes.push(`A receber: ${fmtMoney0(pagar.reduce((s, p) => s + remainingOf(p), 0))}.`);
      if (todos) partes.push(`${todos} to-do(s) em aberto.`);
      addNotice({ kind: 'ferias', key: `retomada:${f.fim}`, title: 'Bem-vindo de volta: por onde recomeçar', body: partes.join(' ') || 'Nada pendente. Bom retorno!', data: { inicio: f.inicio, fim: f.fim } }, true);
    }
  });
}

/* ---------- Behance ---------- */
const BH_CHECK = ['Arquivos finais', 'Mockups', 'Texto do case', 'Publicação no Behance'];
const bhProjeto = () => projects().find(p => /^behance$/i.test((p.name || '').trim()) && !p.archived) || null;
const bhCases = () => db.setting('behanceCases', []) || [];
/* Lista de cases que o Tulio passou (28/11/2026): entra uma vez na fila, por categoria. nota = situação que ele escreveu. */
const BH_SEED = [
  ['Identidade visual', ['Vita Brasil|fazendo', 'Urban', 'Arenal', 'Kokku', 'Mojo', 'Japaratinga Lounge Resort', 'Amarante', 'Coco do Vale', 'Athletia', 'Smooderia', 'Kangaroo Burger + Koala|refazer', 'Koala|refazer', 'Trampolim|refazer', 'Nambu', 'Gradiente Solar', 'Nestha', 'Dindi', 'Dipharma', 'Ecoluz', 'Poligonus', 'Quantum Pão', 'Serenia', 'Sseyva', 'Trema', 'Ypy', 'VINTA', 'Mameluco|feito']],
  ['Logofolio', ['Logofolio de lettering|talvez; referência: behance.net/gallery/256109463/Logofolio-Vol-1']],
  ['Roupas', ['Betnacional', 'Copa Esportes da Sorte']],
  ['Bets', ['Esportes da Sorte', 'Lanistar', 'Megaposta', 'BrasilBet', 'BR55', 'Volt', 'Betaco', 'Rei do Cassino']],
  ['Outras', ['Sabor do Mar', 'Cachaça Dirmantelo', 'Vidagua']],
  ['Da Módulo', ['RioMar', 'Federal Petróleo', 'XCMG Brasil|?', 'Náutico', 'Parla Deli', 'UK Burger']],
  ['Sinalização e ícones', ['O Boticário', 'Shopping Recife', 'Shopping RioMar']],
  ['Vídeo', ['Severina', 'Carebnb', 'Gamestation', 'TV Jornal', 'Cordel', 'Coxinha da Boa', 'Vini Jr', 'Unexposed']],
];
function bhSemear() {
  if (db.setting('bhSeed1', false)) return;
  const atuais = bhCases(); const tem = new Set(atuais.map(c => (c.nome || '').toLowerCase()));
  const novos = []; BH_SEED.forEach(([cat, xs]) => xs.forEach(x => { const [nome, nota] = x.split('|'); if (tem.has(nome.toLowerCase())) return; novos.push({ nome, cat, nota: nota && nota !== 'feito' ? nota : '', feito: nota === 'feito', origem: null, task_id: null, criado_em: ymd(new Date()), publicado_em: null }); }));
  db.setSetting('behanceCases', [...atuais, ...novos]); db.setSetting('bhSeed1', true);
}
/* Começar um case da fila: cria a tarefa com o checklist no projeto Behance */
ACTIONS['bh-comecar'] = (el) => {
  const bh = bhProjeto(); if (!bh) return toast('Crie um projeto chamado "Behance" primeiro');
  const lista = bhCases().slice(); const i = Number(el.dataset.i); const c = lista[i]; if (!c || c.task_id) return;
  const st = statuses('work').find(s => s.category === 'todo') || statuses('work')[0];
  const orig = c.origem ? db.get('tempo_projects', c.origem) : projects().find(p => (p.name || '').toLowerCase().includes(c.nome.toLowerCase()) || (clientOf(p)?.name || '').toLowerCase() === c.nome.toLowerCase());
  const pai = db.insert('tempo_tasks', { project_id: bh.id, parent_id: null, name: 'Case: ' + c.nome, status_id: st?.id || null, status_inherited: false, sem_pressa: true, deadline: null, notes: [[c.cat, c.nota].filter(Boolean).join(' · '), orig ? bhRascunho(orig) : ''].filter(Boolean).join('\n\n'), order: 0, depends_on: [], owner: null });
  BH_CHECK.forEach((nome, k) => db.insert('tempo_tasks', { project_id: bh.id, parent_id: pai.id, name: nome, status_id: st?.id || null, status_inherited: false, deadline: null, notes: '', order: k, depends_on: [], owner: null }));
  lista[i] = { ...c, task_id: pai.id }; db.setSetting('behanceCases', lista); toast('Case começado no projeto Behance'); render();
};
/* Projeto de cliente concluído (não pessoal, não o próprio Behance) → pergunta se vira case. Uma vez por projeto. */
function behanceAvisos(today) {
  bhSemear(); const bh = bhProjeto(); if (!bh) return;
  /* Cases são projeto pessoal: "sem pressa" (vão depois de todo o trabalho de cliente no Calendário). Ajusta uma vez os que já foram criados. */
  if (!db.setting('bhSemPressa1', false)) {
    db.where('tempo_tasks', t => t.project_id === bh.id && !t.parent_id && /^Case: /.test(t.name || '') && !t.sem_pressa).forEach(t => db.update('tempo_tasks', t.id, { sem_pressa: true }, true));
    db.setSetting('bhSemPressa1', true);
  }
  const ja = new Set(bhCases().map(c => c.origem)); const desde = '2026-11-01';
  projects().filter(p => p.id !== bh.id && statusCat(p.status_id) === 'done' && !ja.has(p.id) && (p.completed_at || p.updated_at || '').slice(0, 10) >= desde).forEach(p => {
    const cl = clientOf(p); const ag = cl?.agency_id ? db.get('tempo_agencies', cl.agency_id) : null;
    if ((cl && /pessoal|behance/i.test(cl.name || '')) || (ag && /pessoal/i.test(ag.name || ''))) return;   /* projetos da agência PESSOAL não viram case */
    addNotice({ kind: 'behance', key: `bhcand:${p.id}`, title: `Vira case no Behance? ${p.name}`, body: `${cl ? cl.name + ' · ' : ''}projeto concluído. Sim cria a tarefa do case no projeto Behance, com o checklist (${BH_CHECK.join(', ').toLowerCase()}).`, entity: 'project', entity_id: p.id, project_id: p.id, data: { origem: p.id } }, true);
  });
  /* publicação: a subtarefa "Publicação no Behance" concluída marca o case como publicado (vale para a meta do mês) */
  let mudou = false; const lista = bhCases().map(c => {
    if (c.publicado_em || c.feito || !c.task_id) return c;
    const sub = db.all('tempo_tasks').find(t => t.parent_id === c.task_id && /publica/i.test(t.name || ''));
    const pai = db.get('tempo_tasks', c.task_id);
    if ((sub && statusCat(sub.status_id) === 'done') || (pai && statusCat(pai.status_id) === 'done')) { mudou = true; return { ...c, publicado_em: today }; }
    return c;
  });
  if (mudou) db.setSetting('behanceCases', lista);
  /* lembrete da meta: depois do dia 20 sem case publicado no mês */
  const mk = today.slice(0, 7);
  if (Number(today.slice(8, 10)) >= 20 && !lista.some(c => (c.publicado_em || '').slice(0, 7) === mk)) {
    const fila = lista.filter(c => !c.publicado_em && !c.feito && !c.recusado).map(c => c.nome);
    addNotice({ kind: 'behance', key: `bhmeta:${mk}`, title: 'Meta do mês: falta 1 case no Behance', body: fila.length ? `Na fila: ${fbNomes(fila)}. Escolha um e publique até o fim do mês.` : 'A fila está vazia: escolha um trabalho recente e crie o case no projeto Behance.', data: {} }, true);
  }
}
/* Rascunho do case a partir do projeto de origem: cliente, período, horas, tipo, escopo e entregas (para o texto do Behance) */
function bhRascunho(p) {
  const cl = clientOf(p); const es = db.all('tempo_time_entries').filter(e => e.project_id === p.id); const ms = es.reduce((t, e) => t + entryMs(e), 0);
  const ini = es.map(e => entryStart(e)).filter(Boolean).sort()[0]; const fim = p.completed_at || es.map(e => entryStart(e)).filter(Boolean).sort().slice(-1)[0];
  const wt = db.get('tempo_work_types', p.work_type_id)?.name;
  const tarefas = db.all('tempo_tasks').filter(t => t.project_id === p.id && !t.parent_id && t.tipo !== 'reuniao').map(t => t.name);
  const ent = typeof projEntregas === 'function' ? projEntregas(p.id).map(e => e.nome).filter(Boolean) : [];
  const per = ini ? `de ${fmtDate(ini.slice(0, 10))} a ${fmtDate(String(fim || ini).slice(0, 10))}` : '';
  return [`RASCUNHO DO CASE (gerado do projeto ${p.name})`,
    `${p.name}${cl ? ' para ' + cl.name : ''}${wt ? ' · ' + wt : ''}${per ? ', ' + per : ''}${ms > 36e5 ? `, cerca de ${Math.round(ms / 36e5)} h de trabalho` : ''}.`,
    p.description ? `Escopo: ${String(p.description).trim().slice(0, 600)}` : '',
    ent.length ? `Entregas: ${ent.join(', ')}.` : '',
    tarefas.length ? `Etapas: ${tarefas.join(' → ')}.` : '',
    'Para o texto: o desafio do cliente, a ideia central, as escolhas de forma (cor, tipo, movimento) e o resultado.'].filter(Boolean).join('\n');
}
ACTIONS['bh-sim'] = (el) => {
  const n = db.get('tempo_notices', el.dataset.id); const p = n && db.get('tempo_projects', n.data?.origem); const bh = bhProjeto(); if (!n || !p || !bh) return;
  const st = statuses('work').find(s => s.category === 'todo') || statuses('work')[0];
  const pai = db.insert('tempo_tasks', { project_id: bh.id, parent_id: null, name: 'Case: ' + p.name, status_id: st?.id || null, status_inherited: false, sem_pressa: true, deadline: null, notes: bhRascunho(p), order: 0, depends_on: [], owner: null });
  BH_CHECK.forEach((nome, i) => db.insert('tempo_tasks', { project_id: bh.id, parent_id: pai.id, name: nome, status_id: st?.id || null, status_inherited: false, deadline: null, notes: '', order: i, depends_on: [], owner: null }));
  db.setSetting('behanceCases', [...bhCases(), { nome: p.name, origem: p.id, task_id: pai.id, criado_em: ymd(new Date()), publicado_em: null }]);
  decideNotice(n, 'accepted', 'Case criado no projeto Behance'); toast('Case criado no projeto Behance'); render();
};
ACTIONS['bh-nao'] = (el) => {
  const n = db.get('tempo_notices', el.dataset.id); if (!n) return;
  db.setSetting('behanceCases', [...bhCases(), { nome: db.get('tempo_projects', n.data?.origem)?.name || '', origem: n.data?.origem, recusado: true }].filter(c => c.origem));
  decideNotice(n, 'ignored', 'Não vira case'); render();
};
/* Meta do portfólio (Metas): cases publicados por mês, últimos 6 meses. Marcado pela subtarefa "Publicação no Behance" ou pelo botão manual. */
function bhPublicadosPorMes(mk) { return bhCases().filter(c => (c.publicado_em || '').slice(0, 7) === mk && !c.recusado).length + ((db.setting('behanceManual', {}) || {})[mk] || 0); }
ACTIONS['bh-manual'] = () => { const mk = ymd(new Date()).slice(0, 7); const m = { ...(db.setting('behanceManual', {}) || {}) }; m[mk] = (m[mk] || 0) + 1; db.setSetting('behanceManual', m); toast('Case marcado como publicado neste mês'); render(); };

/* Pré-férias: um to-do por projeto que vence nas férias, para pedir mais prazo ao cliente */
ACTIONS['ferias-prazo'] = (el) => {
  const n = db.get('tempo_notices', el.dataset.id); if (!n) return; const ids = n.data?.prazos || [];
  ids.forEach(id => { const p = db.get('tempo_projects', id); if (!p) return; todoOnce(`Pedir mais prazo · ${p.name}${clientOf(p) ? ' (' + clientOf(p).name + ')' : ''}: a entrega cai nas férias`); });
  decideNotice(n, 'accepted', `${ids.length} to-do(s) de pedir prazo criados`); toast(`${ids.length} to-do(s) criados`); render();
};
