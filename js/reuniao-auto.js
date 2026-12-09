/* Reunião automática (27/11). O app do Mac avisa quando começa uma chamada (microfone ligado + Meet/Zoom/Teams aberto)
   e quando ela termina. Na chamada, tudo conta como reunião, qualquer app que esteja na frente.
   Começou: grava na tarefa fixa "Reuniões" do projeto (o do evento da agenda que está acontecendo, se o nome bater;
   senão o da sessão em andamento; senão o último usado). A sessão que estava rodando fica aberta e parada.
   Terminou: encerra a sessão da reunião e retoma a que estava rodando antes. Liga/desliga em db.setting('reuniaoAuto'). */
const reuniaoAutoLigada = () => db.setting('reuniaoAuto', true) !== false;

/* Projeto do evento da agenda que está acontecendo agora (nome do projeto ou do cliente aparece no título). */
function reuniaoProjetoDaAgenda(agora = Date.now()) {
  if (typeof agendaTodosEventos !== 'function') return null;
  const evs = agendaTodosEventos().filter(ev => !ev.diaTodo && new Date(ev.ini).getTime() <= agora + 15 * 60e3 && new Date(ev.fim).getTime() >= agora);
  const norm = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const ativos = projects().filter(p => !['done', 'cancelled'].includes(statusCat(p.status_id)));
  for (const ev of evs) {
    const t = norm(ev.titulo);
    const p = ativos.find(p => p.name && t.includes(norm(p.name))) || ativos.find(p => { const c = clientOf(p); return c && c.name && c.name.length > 2 && t.includes(norm(c.name)); });
    if (p) return p;
  }
  return null;
}
function reuniaoProjetoPadrao() {
  const a = activeEntry(); if (a && a.project_id) return db.get('tempo_projects', a.project_id);
  const ult = db.all('tempo_time_entries').filter(e => e.project_id).sort((x, y) => String(entryStart(y)).localeCompare(String(entryStart(x))))[0];
  return ult ? db.get('tempo_projects', ult.project_id) : null;
}

function reuniaoComecou(quandoISO) {
  if (!reuniaoAutoLigada()) return;
  const quando = new Date(quandoISO || Date.now()).getTime();
  if (Date.now() - quando > 3 * 3600e3) return;   // aviso velho (o app ficou fechado): ignora
  const cur = db.all('tempo_time_entries').find(e => e.state === 'running') || null;
  if (cur && ehReuniaoTk(db.get('tempo_tasks', cur.task_id))) return;   // já está gravando reunião
  const p = reuniaoProjetoDaAgenda() || reuniaoProjetoPadrao();
  if (!p) { toast('Reunião detectada, mas não sei de qual projeto. Inicie o registro e escolha o projeto.', { ms: 9000 }); return; }
  const e = reuniaoIniciar(p, quando, 'Reunião (detectada pelo Mac)');
  db.setSetting('reuniaoAutoId', e ? e.id : null);
  toast(`Reunião detectada: gravando em ${esc(p.name)} › Reuniões`, { ms: 10000, actions: [{ label: 'Trocar projeto', run: () => ACTIONS['ts-switch']() }] });
}
/* Começa a sessão de reunião no projeto p (tarefa fixa "Reuniões", tipo Reunião), desde `quando`. A sessão que estava rodando
   fica aberta e parada (id em reuniaoAntes) e volta quando a reunião termina. Usado pelo microfone do Mac e pela chegada do iPhone. */
function reuniaoIniciar(p, quando, nota) {
  const cur = db.all('tempo_time_entries').find(e => e.state === 'running') || null;
  const tk = reuniaoTarefa(p.id, true);
  /* V3.04.30: a sessão da reunião sempre nasce na tarefa Reuniões e com o tipo de trabalho Reunião (antes, trocar de projeto
     herdava o último tipo usado, ex.: Direção de arte, ou reaproveitava outra sessão do projeto). */
  const wtR = db.all('tempo_work_types').find(w => !w.archived && /reuni/i.test(w.name || ''));
  const wt = wtR ? wtR.id : (tk.work_type_id || null);
  if (wtR && tk.work_type_id !== wtR.id) db.update('tempo_tasks', tk.id, { work_type_id: wtR.id }, true);
  db.setSetting('reuniaoAntes', cur ? cur.id : null);
  if (cur) pauseEntry(cur, null, { to: p.id });
  const c = clientOf(p);
  const e = startEntry({ agency_id: c?.agency_id || null, client_id: c?.id || null, project_id: p.id, task_id: tk.id, work_type_id: wt, revision_id: null, notes: nota || 'Reunião' }, quando);
  db.emit();
  return e;
}

function reuniaoTerminou(quandoISO) {
  const id = db.setting('reuniaoAutoId', null); if (!id) return;
  db.setSetting('reuniaoAutoId', null);
  reuniaoEncerrar(id, quandoISO);
}
/* Encerra a sessão de reunião `id` em `quandoISO` (nunca no futuro) e retoma a sessão que estava rodando antes dela. */
function reuniaoEncerrar(id, quandoISO) {
  const e = db.get('tempo_time_entries', id);
  if (!e || e.state === 'done') return;
  const fim = new Date(Math.min(Date.now(), new Date(quandoISO || Date.now()).getTime())).toISOString();
  stopEntry(e, fim, null);
  const antesId = db.setting('reuniaoAntes', null); db.setSetting('reuniaoAntes', null);
  const antes = antesId && db.get('tempo_time_entries', antesId);
  if (antes && antes.state === 'paused') resumeEntry(antes);
  db.emit();
  const feita = db.get('tempo_time_entries', id);
  toast(`Reunião encerrada · ${fmtDur(entryMs(feita || e))}${antes && antes.state !== 'done' ? '. Voltei para o que estava rodando.' : ''}`, { ms: 9000, actions: [{ label: 'Revisar', run: () => openEntryModal(id) }] });
}
