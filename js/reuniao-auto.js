/* Reunião automática (27/11). O app do Mac avisa quando começa uma chamada (microfone ligado + Meet/Zoom/Teams aberto)
   e quando ela termina. Na chamada, tudo conta como reunião, qualquer app que esteja na frente.
   Começou: grava na tarefa fixa "Reuniões" do projeto (o do evento da agenda que está acontecendo, se o nome bater;
   senão o da sessão em andamento; senão o último usado). A sessão que estava rodando fica aberta e parada.
   Terminou: encerra a sessão da reunião e retoma a que estava rodando antes. Liga/desliga em db.setting('reuniaoAuto'). */
const reuniaoAutoLigada = () => db.setting('reuniaoAuto', true) !== false;

/* Quanto do nome do projeto aparece no título do evento, de 0 a 1, aceitando palavra abreviada
   ("Promo 20 anos Bem Brasil" = "Promoção 20 Anos"). Números precisam ser iguais. */
function reuniaoNomeParecido(titulo, nome) {
  const pal = (x) => x.split(/[^a-z0-9]+/).filter(w => w.length > 2 || /^\d+$/.test(w));
  const t = pal(titulo), n = pal(nome); if (!n.length) return 0;
  const bate = (a, b) => a === b || (!/\d/.test(a + b) && Math.min(a.length, b.length) >= 4 && (a.startsWith(b) || b.startsWith(a)));
  return n.filter(w => t.some(x => bate(w, x))).length / n.length;
}
/* Projeto do evento da agenda que está acontecendo agora: nome do projeto no título; senão, o do cliente citado com o nome
   mais parecido; senão, o da sessão aberta, se for desse cliente; senão, o primeiro do cliente. */
function reuniaoProjetoDaAgenda(agora = Date.now()) {
  if (typeof agendaTodosEventos !== 'function') return null;
  const evs = agendaTodosEventos().filter(ev => !ev.diaTodo && new Date(ev.ini).getTime() <= agora + 15 * 60e3 && new Date(ev.fim).getTime() >= agora);
  const norm = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const ativos = projects().filter(p => !['done', 'cancelled'].includes(statusCat(p.status_id)));
  for (const ev of evs) {
    const t = norm(ev.titulo);
    const exato = ativos.find(p => p.name && t.includes(norm(p.name)));
    if (exato) return exato;
    const doCliente = ativos.filter(p => { const c = clientOf(p); return c && c.name && c.name.length > 2 && t.includes(norm(c.name)); });
    if (!doCliente.length) continue;
    const melhor = doCliente.map(p => ({ p, v: reuniaoNomeParecido(t, norm(p.name)) })).sort((a, b) => b.v - a.v)[0];
    if (melhor.v >= 0.6) return melhor.p;
    const aberta = activeEntry();
    return doCliente.find(p => aberta && p.id === aberta.project_id) || doCliente[0];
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
  if (!e) { toast('Reunião detectada, mas não consegui gravar. Inicie o registro à mão.', { ms: 9000 }); return; }
  db.setSetting('reuniaoAutoId', e.id);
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
  if (cur) {   // para no início da reunião (não na hora do aviso), para o trecho não ficar nas duas
    const ini = new Date(cur.segments?.[cur.segments.length - 1]?.s || 0).getTime();
    pauseEntry(cur, quando > ini && quando < Date.now() ? new Date(quando).toISOString() : null, { to: p.id });
  }
  const c = clientOf(p);
  const e = startEntry({ agency_id: c?.agency_id || null, client_id: c?.id || null, project_id: p.id, task_id: tk.id, work_type_id: wt, revision_id: null, notes: nota || 'Reunião' }, quando, { comPausada: true });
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
