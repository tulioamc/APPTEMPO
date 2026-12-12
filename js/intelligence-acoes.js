/* =====================================================================
   TEMPO INTELLIGENCE — alterar, arquivar, excluir e criar to-do (V3.04.40)
   Tudo passa pelo cartão de confirmação do chat. Excluir agência, cliente ou projeto
   pede também a senha da conta (senhaBox). As mudanças entram no Desfazer do app.
   ===================================================================== */
const IA_TIPOS = {
  agencia: { t: 'tempo_agencies', nome: 'agência', arquiva: true },
  cliente: { t: 'tempo_clients', nome: 'cliente', arquiva: true },
  projeto: { t: 'tempo_projects', nome: 'projeto', arquiva: true },
  tarefa: { t: 'tempo_tasks', nome: 'tarefa' },
  todo: { t: 'tempo_notices', nome: 'to-do' },
  despesa: { t: 'tempo_expenses', nome: 'despesa' },
  pagamento: { t: 'tempo_payments', nome: 'pagamento' },
};
const iaTipo = (tipo) => IA_TIPOS[String(tipo || '').toLowerCase()];
const iaHm = (min) => min ? `${pad(Math.floor(min / 60))}:${pad(Math.round(min % 60))}` : null;
const iaAgNome = (id) => db.get('tempo_agencies', id)?.name || null;
const iaClNome = (id) => db.get('tempo_clients', id)?.name || null;

/* Linha de leitura de cada tipo (o que a IA vê, com id e contagens para separar itens de mesmo nome). */
function iaLinha(tipo, r) {
  if (tipo === 'agencia') { const im = agenciaImpacto(r.id); return { id: r.id, nome: r.name, sigla: r.abbr || null, arquivada: !!r.archived, cliente_direto: isDirectAgency(r), clientes: im.clientes, projetos: im.projetos, registros: im.registros, propostas: im.propostas, orcado: db.all('tempo_projects').filter(p => clientOf(p)?.agency_id === r.id).reduce((s, p) => s + (Number(p.budget) || 0), 0) }; }
  if (tipo === 'cliente') { const ps = db.where('tempo_projects', p => p.client_id === r.id); return { id: r.id, nome: r.name, agencia: iaAgNome(r.agency_id), arquivado: !!r.archived, projetos: ps.length, propostas: db.where('tempo_quotes', q => q.client_id === r.id).length, registros: db.where('tempo_time_entries', e => e.client_id === r.id).length }; }
  if (tipo === 'projeto') return { id: r.id, nome: r.name, cliente: iaClNome(r.client_id), agencia: iaAgNome(db.get('tempo_clients', r.client_id)?.agency_id), status: statusName(r.status_id), pagamento: statusName(r.payment_status_id), valor: r.budget ?? null, horas_estimadas: r.estimated_hours ?? null, prazo: r.deadline || null, arquivado: !!r.archived, tarefas: db.where('tempo_tasks', t => t.project_id === r.id).length, registros: db.where('tempo_time_entries', e => e.project_id === r.id).length };
  if (tipo === 'tarefa') return { id: r.id, nome: r.name, projeto: db.get('tempo_projects', r.project_id)?.name || null, subtarefa_de: r.parent_id ? db.get('tempo_tasks', r.parent_id)?.name || null : null, status: statusName(r.status_id), tempo_previsto: iaHm(r.est_min), registros: db.where('tempo_time_entries', e => e.task_id === r.id).length };
  if (tipo === 'todo') { const d = r.data || {}; return { id: r.id, titulo: r.title, dia: d.due ? d.due.slice(0, 10) : null, hora: d.due && !d.semHora ? d.due.slice(11, 16) : null, compromisso: !!d.compromisso, feito: r.status === 'done' }; }
  if (tipo === 'despesa') return { id: r.id, nome: r.name, mes: r.month, tipo: r.kind, categoria: r.cat || null, valor: r.amount, vencimento: r.due_date || null, pago_em: r.paid_on || null, status: r.status || null };
  if (tipo === 'pagamento') return { id: r.id, projeto: db.get('tempo_projects', r.project_id)?.name || null, valor: r.amount, data: r.date, nota: r.note || null };
  return { id: r.id };
}
function iaBuscar(inp) {
  const T = iaTipo(inp.tipo); if (!T) return { erro: 'tipo inválido', tipos: Object.keys(IA_TIPOS) };
  const tipo = String(inp.tipo).toLowerCase(); const lim = Math.min(100, Math.max(1, Number(inp.limite) || 30));
  let l = db.all(T.t);
  if (tipo === 'todo') l = l.filter(n => n.kind === 'todo');
  if (T.arquiva && !inp.arquivados) l = l.filter(r => !r.archived);
  if (inp.busca) l = l.filter(r => iaBate(JSON.stringify(iaLinha(tipo, r)), inp.busca));
  if (tipo === 'despesa' && inp.mes) l = l.filter(r => r.month === inp.mes);
  return { tipo, quantidade: l.length, itens: l.slice(0, lim).map(r => iaLinha(tipo, r)) };
}
function iaItem(inp) {
  const T = iaTipo(inp.tipo); if (!T) return { erro: 'tipo inválido', tipos: Object.keys(IA_TIPOS) };
  const r = db.get(T.t, inp.id); if (!r || (inp.tipo === 'todo' && r.kind !== 'todo')) return { erro: `não achei ${T.nome} com id ${inp.id}. Use a ferramenta buscar para pegar o id.` };
  return { T, r, tipo: String(inp.tipo).toLowerCase() };
}
const iaRotuloItem = (tipo, r) => tipo === 'todo' ? r.title : tipo === 'pagamento' ? `${fmtMoney(r.amount)} de ${fmtDate(r.date)}` : r.name;
const iaStatusPor = (kind, nome) => statuses(kind).find(s => iaNorm(s.name) === iaNorm(nome)) || statuses(kind).find(s => iaNorm(s.name).includes(iaNorm(nome)));
const iaDiaOk = (v) => { const d = String(v || '').slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null; };
const iaHora = (v) => { const m = /^(\d{1,2})(?::?(\d{2}))?h?$/.exec(String(v || '').trim()); return m && +m[1] < 24 && +(m[2] || 0) < 60 ? `${pad(+m[1])}:${pad(+(m[2] || 0))}` : null; };

/* ---------- alterar ---------- */
/* Campos que cada tipo aceita: rótulo, como ler o valor atual e como transformar o pedido em patch. */
const IA_CAMPOS = {
  agencia: { nome: ['Nome', r => r.name, v => ({ name: String(v).trim() })], sigla: ['Sigla', r => r.abbr, v => ({ abbr: String(v).trim() })], cnpj: ['CNPJ', r => r.cnpj, v => ({ cnpj: String(v) })], contato: ['Contato', r => r.contact, v => ({ contact: String(v) })], endereco: ['Endereço', r => r.address, v => ({ address: String(v) })], observacoes: ['Observações', r => r.notes, v => ({ notes: String(v) })] },
  cliente: { nome: ['Nome', r => r.name, v => ({ name: String(v).trim() })], agencia: ['Agência', r => iaAgNome(r.agency_id), v => { const a = db.all('tempo_agencies').filter(x => iaNorm(x.name) === iaNorm(v)); if (a.length !== 1) throw new Error(a.length ? 'mais de uma agência com esse nome: use agencia_id' : `agência "${v}" não encontrada`); return { agency_id: a[0].id }; }], agencia_id: ['Agência', r => iaAgNome(r.agency_id), v => { if (!db.get('tempo_agencies', v)) throw new Error('agencia_id não existe'); return { agency_id: v }; }], cnpj: ['CNPJ', r => r.cnpj, v => ({ cnpj: String(v) })], contato: ['Contato', r => r.contact, v => ({ contact: String(v) })], endereco: ['Endereço', r => r.address, v => ({ address: String(v) })], observacoes: ['Observações', r => r.notes, v => ({ notes: String(v) })] },
  projeto: { nome: ['Nome', r => r.name, v => ({ name: String(v).trim() })], cliente_id: ['Cliente', r => iaClNome(r.client_id), v => { if (!db.get('tempo_clients', v)) throw new Error('cliente_id não existe'); return { client_id: v }; }], valor: ['Valor', r => r.budget == null ? null : fmtMoney(r.budget), v => ({ budget: v === null || v === '' ? null : Number(v) })], horas_estimadas: ['Horas estimadas', r => r.estimated_hours, v => ({ estimated_hours: v === null || v === '' ? null : Number(v) })], status: ['Status', r => statusName(r.status_id), v => { const s = iaStatusPor('work', v); if (!s) throw new Error(`status "${v}" não existe. Opções: ${statuses('work').map(x => x.name).join(', ')}`); return { status_id: s.id }; }], pagamento: ['Pagamento', r => statusName(r.payment_status_id), v => { const s = iaStatusPor('payment', v); if (!s) throw new Error(`status de pagamento "${v}" não existe. Opções: ${statuses('payment').map(x => x.name).join(', ')}`); return { payment_status_id: s.id }; }], tipo_trabalho: ['Tipo de trabalho', r => db.get('tempo_work_types', r.work_type_id)?.name, v => { const w = workTypes(true).find(x => iaNorm(x.name) === iaNorm(v)); if (!w) throw new Error(`tipo "${v}" não existe`); return { work_type_id: w.id }; }], observacoes: ['Observações', r => r.notes, v => ({ notes: String(v) })] },
  tarefa: { nome: ['Nome', r => r.name, v => ({ name: String(v).trim() })], status: ['Status', r => statusName(r.status_id), v => { const s = iaStatusPor('work', v); if (!s) throw new Error(`status "${v}" não existe. Opções: ${statuses('work').map(x => x.name).join(', ')}`); return { status_id: s.id }; }], tempo_previsto: ['Tempo previsto', r => iaHm(r.est_min), v => { const h = iaHora(v); const n = h ? +h.slice(0, 2) * 60 + +h.slice(3) : Math.round(Number(v) * 60); if (!(n >= 0)) throw new Error('tempo_previsto em 00:00 ou horas'); return { est_min: n || null }; }], observacoes: ['Observações', r => r.notes, v => ({ notes: String(v) })] },
  todo: { titulo: ['Título', r => r.title, v => ({ title: String(v).trim() })], dia: ['Dia', r => r.data?.due?.slice(0, 10), v => { const d = iaDiaOk(v); if (!d) throw new Error('dia em AAAA-MM-DD'); return { _dia: d }; }], hora: ['Hora', r => r.data?.due && !r.data.semHora ? r.data.due.slice(11, 16) : null, v => { if (v === null || v === '') return { _hora: null }; const h = iaHora(v); if (!h) throw new Error('hora em 00:00'); return { _hora: h }; }], feito: ['Feito', r => r.status === 'done' ? 'sim' : 'não', v => ({ status: v === true || /^(sim|true|1)$/i.test(String(v)) ? 'done' : 'open' })] },
  despesa: { nome: ['Nome', r => r.name, v => ({ name: String(v).trim() })], valor: ['Valor', r => fmtMoney(r.amount), v => ({ amount: Number(v) })], vencimento: ['Vencimento', r => r.due_date, v => { if (!v) return { due_date: null }; const d = iaDiaOk(v); if (!d) throw new Error('vencimento em AAAA-MM-DD'); return { due_date: d }; }], pago_em: ['Pago em', r => r.paid_on, v => { if (!v) return { paid_on: null }; const d = iaDiaOk(v); if (!d) throw new Error('pago_em em AAAA-MM-DD'); return { paid_on: d }; }], categoria: ['Categoria', r => r.cat, v => ({ cat: String(v) })], observacao: ['Observação', r => r.note, v => ({ note: String(v) })] },
  pagamento: { valor: ['Valor', r => fmtMoney(r.amount), v => ({ amount: Number(v) })], data: ['Data', r => r.date, v => { const d = iaDiaOk(v); if (!d) throw new Error('data em AAAA-MM-DD'); return { date: d }; }], nota: ['Nota', r => r.note, v => ({ note: String(v) })] },
};
function iaPlanoAlterar(inp) {
  const it = iaItem(inp); if (it.erro) return it; const { T, r, tipo } = it;
  const C = IA_CAMPOS[tipo]; const campos = inp.campos && typeof inp.campos === 'object' ? inp.campos : {};
  if (!Object.keys(campos).length) return { erro: 'mande pelo menos um campo em campos', campos_aceitos: Object.keys(C) };
  let patch = {}; const linhas = [];
  for (const [k, v] of Object.entries(campos)) {
    const c = C[k]; if (!c) return { erro: `campo "${k}" não pode ser alterado em ${T.nome}`, campos_aceitos: Object.keys(C) };
    let p; try { p = c[2](v); } catch (e) { return { erro: String(e.message || e) }; }
    if (p.amount !== undefined && !Number.isFinite(p.amount)) return { erro: 'valor inválido' };
    patch = { ...patch, ...p }; linhas.push({ campo: c[0], de: c[1](r), para: v });
  }
  return { ok: true, tipo, T, r, patch, linhas };
}
function iaFazerAlterar(pl) {
  const { tipo, T, r } = pl; let patch = { ...pl.patch };
  if (tipo === 'todo' && ('_dia' in patch || '_hora' in patch)) {
    const d = { ...(r.data || {}) }; const dia = patch._dia || d.due?.slice(0, 10) || ymd(new Date());
    const hora = '_hora' in patch ? patch._hora : (d.due && !d.semHora ? d.due.slice(11, 16) : null);
    d.due = `${dia}T${hora || '09:00'}`; d.semHora = !hora; delete patch._dia; delete patch._hora; patch.data = d;
  }
  if (tipo === 'projeto' && patch.status_id) { setProjectStatus(r, patch.status_id); delete patch.status_id; }
  if (tipo === 'tarefa' && patch.status_id) { setTaskStatus(r, patch.status_id); delete patch.status_id; }
  if (tipo === 'todo' && patch.status) { patch.decided_at = patch.status === 'done' ? nowISO() : null; }
  if (Object.keys(patch).length) db.update(T.t, r.id, patch, true);
  if (tipo === 'tarefa' && 'est_min' in patch && typeof tkPinsAcompanharPrevisto === 'function') tkPinsAcompanharPrevisto(r.id);   // V3.04.53
  if (tipo === 'projeto') logEvent('project', r.id, 'edit', `Alterado pelo Tempo Intelligence: ${pl.linhas.map(l => l.campo).join(', ')}`);
  db.emit();
  return { feito: true, msg: `${T.nome[0].toUpperCase() + T.nome.slice(1)} alterado(a): ${iaRotuloItem(tipo, db.get(T.t, r.id) || r)}` };
}
const iaV = (v) => v === null || v === undefined || v === '' ? '<span class="muted">vazio</span>' : esc(String(v));
function iaAlterarHTML(pl) {
  return `<div class="ia-acao"><div class="ia-acao-h">Alterar ${esc(pl.T.nome)}</div><div class="ia-acao-t">${esc(iaRotuloItem(pl.tipo, pl.r))}</div><ol>${pl.linhas.map(l => `<li><b>${esc(l.campo)}:</b> ${iaV(l.de)} → <b>${iaV(l.para)}</b></li>`).join('')}</ol></div>`;
}

/* ---------- arquivar ---------- */
function iaPlanoArquivar(inp) {
  const it = iaItem(inp); if (it.erro) return it; const { T, r, tipo } = it;
  if (!T.arquiva) return { erro: `${T.nome} não se arquiva. Tipos que arquivam: agencia, cliente, projeto` };
  const arq = inp.arquivar !== false;
  if (!!r.archived === arq) return { erro: `já está ${arq ? 'arquivado' : 'desarquivado'}` };
  return { ok: true, tipo, T, r, arq, linha: iaLinha(tipo, r) };
}
function iaFazerArquivar(pl) {
  db.update(pl.T.t, pl.r.id, { archived: pl.arq });
  if (pl.tipo === 'projeto') logEvent('project', pl.r.id, 'archive', pl.arq ? 'Arquivado pelo Tempo Intelligence' : 'Desarquivado pelo Tempo Intelligence');
  return { feito: true, msg: `${iaRotuloItem(pl.tipo, pl.r)} ${pl.arq ? 'arquivado(a)' : 'desarquivado(a)'}` };
}
const iaResumoLinha = (l) => Object.entries(l).filter(([k, v]) => !['id', 'nome', 'titulo'].includes(k) && v !== null && v !== false && v !== '').map(([k, v]) => `${({ orcado: 'orçado', cliente_direto: 'Cliente Direto', arquivada: 'arquivada', tempo_previsto: 'previsto' })[k] || k.replace(/_/g, ' ')}: ${v === true ? 'sim' : typeof v === 'number' && /valor|orcado/.test(k) ? fmtMoney(v) : v}`).join(' · ');
function iaArquivarHTML(pl) {
  return `<div class="ia-acao"><div class="ia-acao-h">${pl.arq ? 'Arquivar' : 'Desarquivar'} ${esc(pl.T.nome)}</div><div class="ia-acao-t">${esc(iaRotuloItem(pl.tipo, pl.r))}</div><div class="small muted">${esc(iaResumoLinha(pl.linha))}</div>${pl.arq ? '<div class="small">Sai das listas e volta com <b>Mostrar arquivados</b>.</div>' : ''}</div>`;
}

/* ---------- excluir ---------- */
const IA_COM_SENHA = ['agencia', 'cliente', 'projeto'];
function iaPlanoExcluir(inp) {
  const it = iaItem(inp); if (it.erro) return it; const { T, r, tipo } = it;
  const pl = { ok: true, tipo, T, r, linha: iaLinha(tipo, r), senha: IA_COM_SENHA.includes(tipo), efeitos: [] };
  if (tipo === 'agencia') {
    const im = agenciaImpacto(r.id);
    if (im.clientes || im.registros || im.propostas) {
      let dest = null;
      if (inp.mover_para_agencia_id) dest = db.get('tempo_agencies', inp.mover_para_agencia_id);
      else dest = agenciaDestinoPadrao(r.id);
      if (!dest || dest.id === r.id) return { erro: 'essa agência tem clientes: diga para qual agência eles vão (mover_para_agencia_id)', agencias: db.all('tempo_agencies').filter(a => a.id !== r.id).map(a => ({ id: a.id, nome: a.name })) };
      pl.dest = dest; pl.efeitos.push(`${im.clientes} cliente(s), ${im.projetos} projeto(s), ${im.registros} registro(s) e ${im.propostas} proposta(s) passam para ${dest.name}. Nada é apagado.`);
    } else pl.efeitos.push('Não tem clientes, projetos nem registros.');
  }
  if (tipo === 'cliente') {
    const ps = db.where('tempo_projects', p => p.client_id === r.id).length, qs = db.where('tempo_quotes', q => q.client_id === r.id).length;
    if (ps || qs) return { erro: `o cliente tem ${ps} projeto(s) e ${qs} proposta(s). Mova os projetos para outro cliente (alterar projeto, campo cliente_id) ou arquive o cliente.` };
    pl.efeitos.push('Não tem projetos nem propostas.');
  }
  if (tipo === 'projeto') {
    const n = (t) => db.where(t, x => x.project_id === r.id).length;
    pl.efeitos.push(`Apaga junto ${n('tempo_tasks')} tarefa(s), ${n('tempo_time_entries')} registro(s) de tempo, ${n('tempo_payments')} pagamento(s) e ${n('tempo_revisions')} ajuste(s). Para só tirar da lista, arquive.`);
  }
  if (tipo === 'tarefa') {
    const subs = db.where('tempo_tasks', t => t.parent_id === r.id).length;
    pl.efeitos.push(`${subs ? `Apaga também ${subs} subtarefa(s). ` : ''}Os registros de tempo ficam no projeto, sem tarefa.`);
  }
  return pl;
}
function iaFazerExcluir(pl) {
  const { tipo, T, r } = pl;
  if (tipo === 'agencia') { agenciaExcluir(r.id, pl.dest?.id || null); return { feito: true, msg: `Agência ${r.name} excluída` }; }
  if (tipo === 'projeto') { ['tempo_tasks', 'tempo_time_entries', 'tempo_revisions', 'tempo_payments', 'tempo_deadline_changes', 'tempo_status_history'].forEach(t => db.where(t, x => x.project_id === r.id).forEach(x => db.remove(t, x.id, true))); }
  if (tipo === 'tarefa') { [r, ...db.where('tempo_tasks', t => t.parent_id === r.id)].forEach(k => { db.where('tempo_time_entries', e => e.task_id === k.id).forEach(e => db.update('tempo_time_entries', e.id, { task_id: null }, true)); if (k.id !== r.id) db.remove('tempo_tasks', k.id, true); }); }
  if (tipo === 'pagamento') logEvent('payment', r.id, 'payment_deleted', `Pagamento de ${fmtMoney(r.amount)} excluído pelo Tempo Intelligence`, null, null, { project_id: r.project_id });
  db.remove(T.t, r.id, true); db.emit();
  return { feito: true, msg: `${T.nome[0].toUpperCase() + T.nome.slice(1)} excluído(a): ${iaRotuloItem(tipo, r)}` };
}
function iaExcluirHTML(pl) {
  return `<div class="ia-acao"><div class="ia-acao-h">Excluir ${esc(pl.T.nome)}${pl.senha ? ' · pede a senha' : ''}</div><div class="ia-acao-t">${esc(iaRotuloItem(pl.tipo, pl.r))}</div><div class="small muted">${esc(iaResumoLinha(pl.linha))}</div>${pl.efeitos.map(e => `<div class="small">${esc(e)}</div>`).join('')}</div>`;
}

/* ---------- criar to-do / compromisso ---------- */
function iaPlanoTodo(inp) {
  const titulo = String(inp.titulo || '').trim(); if (!titulo) return { erro: 'falta o título' };
  const dia = inp.dia ? iaDiaOk(inp.dia) : null; if (inp.dia && !dia) return { erro: 'dia em AAAA-MM-DD' };
  const hora = inp.hora ? iaHora(inp.hora) : null; if (inp.hora && !hora) return { erro: 'hora em 00:00' };
  if (inp.compromisso && !(dia && hora)) return { erro: 'compromisso precisa de dia e hora' };
  const dur = inp.duracao ? iaHora(inp.duracao) : null;
  return { ok: true, titulo, dia, hora, compromisso: !!inp.compromisso, dur, nota: String(inp.observacao || '').trim() };
}
function iaFazerTodo(pl) {
  const data = {};
  if (pl.dia) Object.assign(data, { due: `${pl.dia}T${pl.hora || '09:00'}`, semHora: !pl.hora, deadline: false, end: null });
  if (pl.compromisso) data.compromisso = true;
  if (pl.dur) data.est = +pl.dur.slice(0, 2) * 60 + +pl.dur.slice(3);
  const n = db.insert('tempo_notices', { kind: 'todo', key: '', status: 'open', title: pl.titulo, body: pl.nota, data, decision: '', decided_at: null, snooze_until: null });
  return { feito: true, id: n.id, msg: `${pl.compromisso ? 'Compromisso' : 'To-do'} criado: ${pl.titulo}` };
}
function iaTodoHTML(pl) {
  const quando = pl.dia ? `${fmtDate(pl.dia)}${pl.hora ? ' às ' + pl.hora : ''}` : 'sem data';
  return `<div class="ia-acao"><div class="ia-acao-h">Criar ${pl.compromisso ? 'compromisso' : 'to-do'}</div><div class="ia-acao-t">${esc(pl.titulo)}</div><div class="small muted">${esc(quando)}${pl.dur ? ' · ' + pl.dur : ''}</div>${pl.nota ? `<div class="small">${esc(pl.nota)}</div>` : ''}</div>`;
}

/* ---------- V3.04.51: criar tarefas num projeto que já existe ---------- */
function iaPlanoTarefas(inp) {
  const p = db.get('tempo_projects', String(inp.projeto_id || '')); if (!p) return { erro: 'projeto_id não existe: use buscar (tipo projeto) para achar o id' };
  const tarefas = (Array.isArray(inp.tarefas) ? inp.tarefas : []).map(t => ({ nome: String(t?.nome || '').trim(), horas: Number(t?.horas) > 0 ? Number(t.horas) : null, nota: String(t?.observacao || '').trim(), sub: String(t?.subtarefa_de || '').trim() })).filter(t => t.nome);
  if (!tarefas.length) return { erro: 'mande pelo menos uma tarefa' };
  if (tarefas.length > 40) return { erro: 'no máximo 40 tarefas de uma vez' };
  const existentes = db.where('tempo_tasks', t => t.project_id === p.id);
  for (const t of tarefas) if (t.sub) { const pai = existentes.find(x => x.id === t.sub || iaNorm(x.name) === iaNorm(t.sub)); if (!pai) return { erro: `subtarefa_de "${t.sub}" não é tarefa deste projeto`, tarefas_do_projeto: existentes.filter(x => !x.parent_id).map(x => x.name) }; t.pai = pai; }
  const wt = inp.tipo_trabalho ? workTypes().find(w => iaNorm(w.name) === iaNorm(inp.tipo_trabalho)) || workTypes().find(w => iaNorm(w.name).includes(iaNorm(inp.tipo_trabalho))) : null;
  if (inp.tipo_trabalho && !wt) return { erro: `tipo de trabalho "${inp.tipo_trabalho}" não existe`, tipos: workTypes().map(w => w.name) };
  const deadlines = [];
  for (const d of (Array.isArray(inp.deadlines) ? inp.deadlines : [])) {
    const dia = iaDiaOk(d?.data); if (!dia) return { erro: `data de deadline inválida: ${d?.data} (AAAA-MM-DD)` };
    const hora = iaHora(d?.hora || '19:00'); if (!hora) return { erro: `hora inválida: ${d?.hora}` };
    const k = Math.min(tarefas.length, Math.max(1, Math.round(Number(d?.depois_da_tarefa) || tarefas.length)));
    deadlines.push({ nome: String(d?.nome || '').trim(), dia, hora, depois: k });
  }
  return { ok: true, p, tarefas, wt, deadlines, n0: existentes.filter(x => !x.parent_id).length };
}
function iaFazerTarefas(pl) {
  const p = db.get('tempo_projects', pl.p.id); if (!p) return { erro: 'o projeto não existe mais' };
  const st = newTaskStatusId(p.id); const base = db.where('tempo_tasks', t => t.project_id === p.id).reduce((m, t) => Math.max(m, Number(t.order) || 0), 0);
  const ids = pl.tarefas.map((t, i) => db.insert('tempo_tasks', { project_id: p.id, parent_id: t.pai ? t.pai.id : null, name: t.nome, status_id: st, status_inherited: true, work_type_id: pl.wt?.id || (t.pai ? null : p.work_type_id) || null, deadline: null, notes: t.nota, order: base + 1 + i, depends_on: [], owner: null, est_min: t.horas ? Math.max(15, Math.round(t.horas * 4) * 15) : null }, true).id);
  if (typeof reopenProjectIfDone === 'function') reopenProjectIfDone(p.id);
  if (pl.deadlines.length) {
    projEntregasSalvar(p.id, [...(projEntregas(p.id) || []), ...pl.deadlines.map(d => ({ id: uid(), nome: d.nome || 'Entrega', dia: d.dia, hora: d.hora, depois: ids[d.depois - 1] }))]);
    if (typeof projPrazoSincronizar === 'function') projPrazoSincronizar(p.id);
  }
  logEvent('project', p.id, 'created', `${ids.length} tarefa(s) criada(s) pelo Tempo Intelligence`, null, null, { project_id: p.id });
  db.emit();
  return { feito: true, projeto: p.name, tarefas: ids.length, deadlines: pl.deadlines.length, msg: `${ids.length} tarefa(s) criada(s) em ${p.name}` };
}
function iaTarefasHTML(pl) {
  const seq = []; pl.tarefas.forEach((t, i) => { seq.push(`<li><span class="ia-n mono">${pl.n0 + i + 1}.</span> ${t.pai ? `<span class="muted">${esc(t.pai.name)} ›</span> ` : ''}${esc(t.nome)}${t.horas ? ` <span class="muted mono">${fmtH(t.horas * 36e5)}</span>` : ''}${t.nota ? `<div class="small muted">${esc(t.nota)}</div>` : ''}</li>`); pl.deadlines.filter(d => d.depois === i + 1).forEach(d => seq.push(`<li class="ia-dl">Deadline${d.nome ? ' · ' + esc(d.nome) : ''} <span class="muted">${fmtDate(d.dia)} às ${d.hora}</span></li>`)); });
  return `<div class="ia-acao"><div class="ia-acao-h">Criar ${pl.tarefas.length > 1 ? pl.tarefas.length + ' tarefas' : 'tarefa'} no projeto</div><div class="ia-acao-t">${esc(pl.p.name)}</div><div class="small muted">${esc(clientOf(pl.p)?.name || '')}${pl.wt ? ' · ' + esc(pl.wt.name) : ''}</div><ol>${seq.join('')}</ol></div>`;
}

/* ---------- V3.04.83 (Tulio): mesclar projetos e mover itens ---------- */
/* Tabelas que apontam para o projeto (project_id). Tarefas têm tratamento próprio (juntar as de mesmo nome). */
const IA_MESCLA_TABS = [['tempo_time_entries', 'registros'], ['tempo_payments', 'pagamentos'], ['tempo_deadline_changes', 'mudanças de prazo'], ['tempo_revisions', 'ajustes'], ['tempo_expenses', 'despesas'], ['tempo_quotes', 'orçamentos'], ['tempo_wa_contacts', 'contatos de WhatsApp']];
function iaPlanoMesclar(inp) {
  const o = db.get('tempo_projects', String(inp.origem_id || '')), d = db.get('tempo_projects', String(inp.destino_id || ''));
  if (!o || !d) return { erro: 'origem_id e destino_id precisam ser projetos que existem: use buscar (tipo projeto)' };
  if (o.id === d.id) return { erro: 'origem e destino são o mesmo projeto' };
  const rodando = db.all('tempo_time_entries').filter(e => e.project_id === o.id && ['running', 'paused'].includes(e.state));
  if (rodando.length) return { erro: 'tem cronômetro aberto num registro da origem: encerre antes de mesclar' };
  const tks = db.where('tempo_tasks', t => t.project_id === o.id), tkD = db.where('tempo_tasks', t => t.project_id === d.id && !t.parent_id);
  const juntar = tks.filter(t => !t.parent_id).map(t => ({ t, alvo: tkD.find(x => iaNorm(x.name) === iaNorm(t.name)) })).filter(x => x.alvo);
  const cont = Object.fromEntries(IA_MESCLA_TABS.map(([tb]) => [tb, db.all(tb).filter(x => x.project_id === o.id).length]));
  const ms = db.all('tempo_time_entries').filter(e => e.project_id === o.id).reduce((t, e) => t + entryMs(e), 0);
  const ent = projEntregas(o.id) || [];
  const clO = clientOf(o), clD = clientOf(d);
  return { ok: true, o, d, tks: tks.length, juntar, cont, ms, ent: ent.length, arquivar: inp.arquivar_origem !== false, somar: !!inp.somar_valor_horas,
    outroCliente: (clO?.id || null) !== (clD?.id || null), clO: clO?.name || 'sem cliente', clD: clD?.name || 'sem cliente' };
}
function iaFazerMesclar(pl) {
  const o = db.get('tempo_projects', pl.o.id), d = db.get('tempo_projects', pl.d.id); if (!o || !d) return { erro: 'um dos projetos não existe mais' };
  if (db.all('tempo_time_entries').some(e => e.project_id === o.id && ['running', 'paused'].includes(e.state))) return { erro: 'tem cronômetro aberto na origem' };
  const ck = document.querySelector('.ia-mescla-somar'); const somar = ck ? ck.checked : pl.somar;
  const tkD = db.where('tempo_tasks', t => t.project_id === d.id && !t.parent_id); const base = tkD.reduce((m, t) => Math.max(m, Number(t.order) || 0), 0);
  let juntadas = 0, movidas = 0, i = 0;
  db.where('tempo_tasks', t => t.project_id === o.id && !t.parent_id).sort((a, b) => (a.order || 0) - (b.order || 0)).forEach(t => {
    const alvo = tkD.find(x => iaNorm(x.name) === iaNorm(t.name));
    if (alvo) {   // mesmo nome: junta registros e subtarefas na tarefa do destino, e a da origem some
      db.where('tempo_time_entries', e => e.task_id === t.id).forEach(e => db.update('tempo_time_entries', e.id, { task_id: alvo.id, project_id: d.id }, true));
      db.where('tempo_tasks', s => s.parent_id === t.id).forEach(s => { db.update('tempo_tasks', s.id, { parent_id: alvo.id, project_id: d.id }, true); db.where('tempo_time_entries', e => e.task_id === s.id).forEach(e => db.update('tempo_time_entries', e.id, { project_id: d.id }, true)); });
      if (!alvo.est_min && t.est_min) db.update('tempo_tasks', alvo.id, { est_min: t.est_min }, true);
      else if (alvo.est_min && t.est_min) db.update('tempo_tasks', alvo.id, { est_min: alvo.est_min + t.est_min }, true);
      db.remove('tempo_tasks', t.id, true); juntadas++;
    } else { db.update('tempo_tasks', t.id, { project_id: d.id, order: base + 1 + i++ }, true); movidas++; }
  });
  db.where('tempo_tasks', t => t.project_id === o.id).forEach(t => db.update('tempo_tasks', t.id, { project_id: d.id }, true));   // subtarefas das tarefas movidas
  const feito = {};
  IA_MESCLA_TABS.forEach(([tb, nome]) => { const l = db.all(tb).filter(x => x.project_id === o.id); l.forEach(x => db.update(tb, x.id, { project_id: d.id }, true)); if (l.length) feito[nome] = l.length; });
  const ent = projEntregas(o.id) || []; if (ent.length) { projEntregasSalvar(d.id, [...(projEntregas(d.id) || []), ...ent]); projEntregasSalvar(o.id, []); if (typeof projPrazoSincronizar === 'function') projPrazoSincronizar(d.id); }
  if (somar) { const num = (v) => Number(v) || 0; const patch = {}; if (num(o.budget)) patch.budget = num(d.budget) + num(o.budget); if (num(o.estimated_hours)) patch.estimated_hours = num(d.estimated_hours) + num(o.estimated_hours); if (Object.keys(patch).length) db.update('tempo_projects', d.id, patch, true); }
  if (pl.arquivar) db.update('tempo_projects', o.id, { archived: true }, true);
  const resumo = [movidas && `${movidas} tarefa(s) movida(s)`, juntadas && `${juntadas} juntada(s) com a de mesmo nome`, ...Object.entries(feito).map(([k, v]) => `${v} ${k}`), ent.length && `${ent.length} deadline(s)`].filter(Boolean).join(', ') || 'nada para mover';
  logEvent('project', d.id, 'merge', `Mesclado: “${o.name}” veio para este projeto (${resumo})${pl.arquivar ? '; a origem foi arquivada' : ''}`, null, null, { project_id: d.id });
  if (pl.arquivar) logEvent('project', o.id, 'archive', `Mesclado em “${d.name}” e arquivado`, null, null, { project_id: o.id });
  db.emit();
  return { feito: true, msg: `“${o.name}” mesclado em “${d.name}”: ${resumo}${somar ? '; valor e horas somados' : ''}${pl.arquivar ? '; origem arquivada' : ''}` };
}
function iaMesclarHTML(pl) {
  const linhas = [`${pl.tks} tarefa(s)${pl.juntar.length ? ` (${pl.juntar.length} com o mesmo nome no destino: ${pl.juntar.map(x => esc(x.t.name)).join(', ')}; viram uma só, somando os registros)` : ''}`,
    ...IA_MESCLA_TABS.filter(([tb]) => pl.cont[tb]).map(([tb, nome]) => `${pl.cont[tb]} ${nome}`), pl.ent && `${pl.ent} deadline(s)`, pl.ms && `${fmtH(pl.ms)} registradas`].filter(Boolean);
  const v = (p) => [Number(p.budget) ? fmtMoney(p.budget) : '', Number(p.estimated_hours) ? fmtH(p.estimated_hours * 36e5) + ' estimadas' : ''].filter(Boolean).join(' · ') || 'sem valor nem horas';
  return `<div class="ia-acao"><div class="ia-acao-h">Mesclar projetos</div>
    <div class="ia-acao-t">${esc(pl.o.name)} → ${esc(pl.d.name)}</div>
    ${pl.outroCliente ? `<div class="small" style="color:var(--danger)">Clientes diferentes: ${esc(pl.clO)} → ${esc(pl.clD)}. Tudo passa para o cliente do destino.</div>` : `<div class="small muted">${esc(pl.clD)}</div>`}
    <div class="small"><b>Vai para o destino:</b></div><ul class="small">${linhas.map(l => `<li>${l}</li>`).join('')}</ul>
    <div class="small muted">Antes: origem ${esc(v(pl.o))}; destino ${esc(v(pl.d))}.</div>
    <label class="row small" style="gap:6px;margin-top:6px"><input type="checkbox" class="ia-mescla-somar"${pl.somar ? ' checked' : ''}> Somar valor e horas estimadas da origem no destino</label>
    <div class="small muted">${pl.arquivar ? 'Depois, a origem é arquivada (nada é excluído).' : 'A origem fica vazia, sem arquivar.'}</div></div>`;
}
/* mover: um item de projeto (tarefa com subtarefas e registros, registro ou pagamento) para outro projeto */
function iaPlanoMover(inp) {
  const tipo = String(inp.tipo || ''); const tb = { tarefa: 'tempo_tasks', registro: 'tempo_time_entries', pagamento: 'tempo_payments' }[tipo]; if (!tb) return { erro: 'tipo deve ser tarefa, registro ou pagamento' };
  const r = db.get(tb, String(inp.id || '')); if (!r) return { erro: `${tipo} não existe: use buscar` };
  const d = db.get('tempo_projects', String(inp.destino_id || '')); if (!d) return { erro: 'destino_id não é um projeto: use buscar (tipo projeto)' };
  if (r.project_id === d.id) return { erro: 'já está nesse projeto' };
  if (tipo === 'registro' && ['running', 'paused'].includes(r.state)) return { erro: 'o registro está com o cronômetro aberto' };
  const t = inp.tarefa_id ? db.get('tempo_tasks', inp.tarefa_id) : null; if (inp.tarefa_id && (!t || t.project_id !== d.id)) return { erro: 'tarefa_id não é tarefa do projeto de destino' };
  const o = db.get('tempo_projects', r.project_id);
  const subs = tipo === 'tarefa' ? db.where('tempo_tasks', x => x.parent_id === r.id) : [];
  const ents = tipo === 'tarefa' ? db.where('tempo_time_entries', e => e.task_id === r.id || subs.some(s => s.id === e.task_id)) : [];
  if (ents.some(e => ['running', 'paused'].includes(e.state))) return { erro: 'tem cronômetro aberto nessa tarefa' };
  return { ok: true, tipo, tb, r, d, o, t, subs, ents };
}
function iaFazerMover(pl) {
  const r = db.get(pl.tb, pl.r.id); if (!r) return { erro: 'o item não existe mais' };
  if (pl.tipo === 'tarefa') {
    const base = db.where('tempo_tasks', t => t.project_id === pl.d.id && !t.parent_id).reduce((m, t) => Math.max(m, Number(t.order) || 0), 0);
    db.update('tempo_tasks', r.id, { project_id: pl.d.id, parent_id: null, order: base + 1 }, true);
    pl.subs.forEach(s => db.update('tempo_tasks', s.id, { project_id: pl.d.id }, true));
    pl.ents.forEach(e => db.update('tempo_time_entries', e.id, { project_id: pl.d.id }, true));
  } else if (pl.tipo === 'registro') db.update('tempo_time_entries', r.id, { project_id: pl.d.id, task_id: pl.t ? pl.t.id : null }, true);
  else db.update('tempo_payments', r.id, { project_id: pl.d.id }, true);
  logEvent('project', pl.d.id, 'merge', `${pl.tipo[0].toUpperCase() + pl.tipo.slice(1)} veio de “${pl.o?.name || '?'}” (Tempo Intelligence)`, null, null, { project_id: pl.d.id });
  db.emit();
  return { feito: true, msg: `${pl.tipo[0].toUpperCase() + pl.tipo.slice(1)} movido(a) para ${pl.d.name}` };
}
function iaMoverHTML(pl) {
  const nome = pl.tipo === 'tarefa' ? pl.r.name : pl.tipo === 'registro' ? `${fmtDate(String(pl.r.started_at || '').slice(0, 10))} · ${fmtH(entryMs(pl.r))}` : `${fmtMoney(pl.r.amount)} · ${fmtDate(pl.r.date)}`;
  const extra = pl.tipo === 'tarefa' ? `${pl.subs.length} subtarefa(s), ${pl.ents.length} registro(s)` : pl.t ? `na tarefa ${pl.t.name}` : '';
  return `<div class="ia-acao"><div class="ia-acao-h">Mover ${esc(pl.tipo)}</div><div class="ia-acao-t">${esc(nome)}</div><div class="small muted">${esc(pl.o?.name || '?')} → ${esc(pl.d.name)}${extra ? ' · ' + esc(extra) : ''}</div></div>`;
}

/* ---------- registro ---------- */
Object.assign(IA_ACOES, {
  alterar: { plano: iaPlanoAlterar, fazer: iaFazerAlterar, html: iaAlterarHTML, ok: 'Alterar' },
  arquivar: { plano: iaPlanoArquivar, fazer: iaFazerArquivar, html: iaArquivarHTML, ok: (pl) => pl.arq ? 'Arquivar' : 'Desarquivar' },
  excluir: { plano: iaPlanoExcluir, fazer: iaFazerExcluir, html: iaExcluirHTML, ok: 'Excluir', perigo: true,
    senha: (pl) => pl.senha ? { title: `Excluir ${pl.T.nome} ${iaRotuloItem(pl.tipo, pl.r)}?`, body: pl.efeitos.map(esc).join(' '), ok: 'Excluir' } : null },
  criar_todo: { plano: iaPlanoTodo, fazer: iaFazerTodo, html: iaTodoHTML, ok: (pl) => pl.compromisso ? 'Criar compromisso' : 'Criar to-do' },
  criar_tarefas: { plano: iaPlanoTarefas, fazer: iaFazerTarefas, html: iaTarefasHTML, ok: (pl) => pl.tarefas.length > 1 ? `Criar ${pl.tarefas.length} tarefas` : 'Criar tarefa' },
  mesclar_projetos: { plano: iaPlanoMesclar, fazer: iaFazerMesclar, html: iaMesclarHTML, ok: 'Mesclar' },
  mover: { plano: iaPlanoMover, fazer: iaFazerMover, html: iaMoverHTML, ok: 'Mover' },
});
IA_RUN.buscar = iaBuscar;
Object.assign(IA_ROTULO, { buscar: 'itens', alterar: 'alterar', arquivar: 'arquivar', excluir: 'excluir', criar_todo: 'criar to-do', criar_tarefas: 'criar tarefas', mesclar_projetos: 'mesclar projetos', mover: 'mover' });
const IA_TIPO_PROP = { type: 'string', enum: Object.keys(IA_TIPOS) };
IA_TOOLS.push(
  { name: 'buscar', description: 'Lista itens de um tipo com o id de cada um e contagens (clientes, projetos, registros, valores). Use antes de alterar, arquivar ou excluir, para achar o id certo. Itens com o mesmo nome se distinguem pelas contagens.',
    input_schema: { type: 'object', properties: { tipo: IA_TIPO_PROP, busca: { type: 'string', description: 'Texto em qualquer campo' }, arquivados: { type: 'boolean', description: 'Incluir arquivados (padrão: não)' }, mes: { type: 'string', description: 'Só despesa: AAAA-MM' }, limite: { type: 'number' } }, required: ['tipo'] } },
  { name: 'alterar', description: 'Altera campos de um item. O app mostra o antes e depois num cartão para o usuário confirmar. Campos aceitos: agencia (nome, sigla, cnpj, contato, endereco, observacoes); cliente (nome, agencia, agencia_id, cnpj, contato, endereco, observacoes); projeto (nome, cliente_id, valor, horas_estimadas, status, pagamento, tipo_trabalho, observacoes); tarefa (nome, status, tempo_previsto em 00:00, observacoes); todo (titulo, dia AAAA-MM-DD, hora 00:00 ou vazio, feito true/false); despesa (nome, valor, vencimento, pago_em, categoria, observacao); pagamento (valor, data, nota).',
    input_schema: { type: 'object', properties: { tipo: IA_TIPO_PROP, id: { type: 'string' }, campos: { type: 'object', description: 'campo: novo valor' } }, required: ['tipo', 'id', 'campos'] } },
  { name: 'arquivar', description: 'Arquiva ou desarquiva agência, cliente ou projeto (sai das listas, nada é apagado). O app pede confirmação.',
    input_schema: { type: 'object', properties: { tipo: { type: 'string', enum: ['agencia', 'cliente', 'projeto'] }, id: { type: 'string' }, arquivar: { type: 'boolean', description: 'false para desarquivar' } }, required: ['tipo', 'id'] } },
  { name: 'excluir', description: 'Exclui um item. O app mostra o que será afetado e pede confirmação; agência, cliente e projeto pedem também a senha da conta. Agência com clientes: os clientes passam para outra agência (mover_para_agencia_id; padrão Cliente Direto). Cliente só sai sem projetos. Projeto apaga junto tarefas, registros e pagamentos.',
    input_schema: { type: 'object', properties: { tipo: IA_TIPO_PROP, id: { type: 'string' }, mover_para_agencia_id: { type: 'string' } }, required: ['tipo', 'id'] } },
  { name: 'criar_todo', description: 'Cria um to-do ou compromisso (compromisso = com dia e hora, vira bloco no calendário). O app pede confirmação.',
    input_schema: { type: 'object', properties: { titulo: { type: 'string' }, dia: { type: 'string', description: 'AAAA-MM-DD' }, hora: { type: 'string', description: '00:00' }, compromisso: { type: 'boolean' }, duracao: { type: 'string', description: '00:00' }, observacao: { type: 'string' } }, required: ['titulo'] } },
  { name: 'criar_tarefas', description: 'Cria tarefas (ou subtarefas) dentro de um projeto que já existe, no fim da lista, com tempo previsto, observação e deadlines opcionais. Ache o projeto_id com buscar (tipo projeto). O app mostra um cartão para o usuário confirmar.',
    input_schema: { type: 'object', properties: { projeto_id: { type: 'string' }, tipo_trabalho: { type: 'string', description: 'Opcional; padrão: o do projeto' },
      tarefas: { type: 'array', items: { type: 'object', properties: { nome: { type: 'string' }, horas: { type: 'number', description: 'Tempo previsto em horas (0.25 = 00:15)' }, observacao: { type: 'string', description: 'Texto, medidas, briefing da tarefa' }, subtarefa_de: { type: 'string', description: 'Nome ou id de uma tarefa do projeto, para criar como subtarefa dela' } }, required: ['nome'] } },
      deadlines: { type: 'array', items: { type: 'object', properties: { nome: { type: 'string' }, data: { type: 'string', description: 'AAAA-MM-DD' }, hora: { type: 'string', description: '00:00 (padrão 19:00)' }, depois_da_tarefa: { type: 'number', description: 'Número da tarefa nova (1 = primeira) depois da qual entra o deadline; padrão: a última' } }, required: ['data'] } } },
      required: ['projeto_id', 'tarefas'] } },
  { name: 'mesclar_projetos', description: 'Junta dois projetos: tudo da origem (tarefas e subtarefas com a hierarquia, registros do Time Sheet com tarefa, tipo e notas, pagamentos, deadlines, ajustes) vai para o destino. Tarefa com o mesmo nome no destino vira uma só, somando os registros. Use quando o usuário pedir para mesclar, juntar ou unificar projetos. Ache os ids com buscar (tipo projeto). O app mostra um cartão com o antes e o depois; nada é excluído, a origem só é arquivada. Bloqueia se a origem tiver cronômetro aberto.',
    input_schema: { type: 'object', properties: { origem_id: { type: 'string', description: 'Projeto que será esvaziado' }, destino_id: { type: 'string', description: 'Projeto que recebe tudo' }, arquivar_origem: { type: 'boolean', description: 'Padrão true' }, somar_valor_horas: { type: 'boolean', description: 'Somar valor e horas estimadas da origem no destino (padrão false; o usuário pode mudar no cartão)' } }, required: ['origem_id', 'destino_id'] } },
  { name: 'mover', description: 'Move uma tarefa (com subtarefas e registros), um registro ou um pagamento para outro projeto, sem mesclar o projeto inteiro. Ache os ids com buscar. O app pede confirmação.',
    input_schema: { type: 'object', properties: { tipo: { type: 'string', enum: ['tarefa', 'registro', 'pagamento'] }, id: { type: 'string' }, destino_id: { type: 'string', description: 'Projeto de destino' }, tarefa_id: { type: 'string', description: 'Só para registro: tarefa do destino (opcional)' } }, required: ['tipo', 'id', 'destino_id'] } });

/* ---------- cronômetro (V3.04.43) ---------- */
const iaEntNome = (e) => { const p = db.get('tempo_projects', e.project_id); const t = db.get('tempo_tasks', e.task_id); return [p ? p.name : (e.notes || 'Sem projeto'), t ? t.name : ''].filter(Boolean).join(' › '); };
function iaCronometroEstado() {
  const abertos = typeof openEntries === 'function' ? openEntries() : [];
  return { abertos: abertos.map(e => ({ id: e.id, o_que: iaEntNome(e), estado: e.state === 'running' ? 'contando' : 'pausado', tempo: fmtH(entryMs(e)) })) };
}
function iaPlanoCronometro(inp) {
  const acao = String(inp.acao || ''); const abertos = typeof openEntries === 'function' ? openEntries() : [];
  const rodando = abertos.find(e => e.state === 'running') || null;
  if (['pausar', 'encerrar'].includes(acao) && !abertos.length) return { erro: 'não há registro aberto' };
  if (acao === 'pausar' && !rodando) return { erro: 'nenhum registro está contando agora' };
  if (acao === 'retomar') { const alvo = (inp.registro_id && abertos.find(e => e.id === inp.registro_id)) || abertos.find(e => e.state === 'paused'); if (!alvo) return { erro: 'não há registro pausado' }; if (rodando) return { erro: `já tem um contando (${iaEntNome(rodando)}): use trocar` }; return { ok: true, acao, alvo }; }
  if (acao === 'pausar' || acao === 'encerrar') return { ok: true, acao, rodando, abertos };
  if (!['iniciar', 'trocar'].includes(acao)) return { erro: 'acao deve ser iniciar, trocar, pausar, retomar ou encerrar' };
  let t = inp.tarefa_id ? db.get('tempo_tasks', inp.tarefa_id) : null; if (inp.tarefa_id && !t) return { erro: 'tarefa_id não existe; use buscar tipo tarefa' };
  const p = db.get('tempo_projects', inp.projeto_id || t?.project_id); if (!p) return { erro: 'diga o projeto_id (use buscar tipo projeto) ou a tarefa_id' };
  if (t && t.project_id !== p.id) return { erro: 'a tarefa não é desse projeto' };
  const principal = t && t.parent_id ? db.get('tempo_tasks', t.parent_id) : t;
  if (rodando && rodando.project_id === p.id && (rodando.task_id || null) === (t?.id || null)) return { erro: 'já está contando nisso' };
  return { ok: true, acao: acao === 'trocar' && !rodando ? 'iniciar' : acao, p, t, principal, rodando, abertos };
}
function iaFazerCronometro(pl) {
  if (pl.acao === 'pausar') { pauseEntry(pl.rodando); db.emit(); return { feito: true, msg: `Pausado: ${iaEntNome(pl.rodando)}` }; }
  if (pl.acao === 'retomar') { resumeEntry(pl.alvo); db.emit(); return { feito: true, msg: `Voltou a contar: ${iaEntNome(pl.alvo)}` }; }
  if (pl.acao === 'encerrar') return (async () => { for (const e of pl.abertos) await stopEntryAsk(e); db.emit(); return { feito: true, msg: `Encerrado: ${pl.abertos.map(iaEntNome).join(', ')}` }; })();
  if (pl.acao === 'trocar') { switchTo(pl.p, pl.t?.id || null); return { feito: true, msg: `Agora em ${iaEntNome({ project_id: pl.p.id, task_id: pl.t?.id })}` }; }
  // iniciar: encerra o que estiver aberto (regra do play: encerrar e começar do zero) e começa
  return (async () => {
    for (const e of pl.abertos) await stopEntryAsk(e);
    const c = clientOf(pl.p);
    const e = startEntry({ agency_id: c?.agency_id || null, client_id: c?.id || null, project_id: pl.p.id, task_id: pl.t?.id || null, revision_id: null, notes: '' });
    db.emit(); if (!e) return { erro: 'não deu para iniciar' };
    return { feito: true, msg: `Contando: ${iaEntNome(e)}` };
  })();
}
function iaCronometroHTML(pl) {
  const rot = { iniciar: 'Iniciar registro', trocar: 'Trocar de tarefa', pausar: 'Pausar', retomar: 'Retomar', encerrar: 'Encerrar' }[pl.acao];
  const alvo = pl.p ? iaEntNome({ project_id: pl.p.id, task_id: pl.t?.id }) : pl.alvo ? iaEntNome(pl.alvo) : pl.rodando ? iaEntNome(pl.rodando) : '';
  const cli = pl.p ? [iaAgNome(db.get('tempo_clients', pl.p.client_id)?.agency_id), iaClNome(pl.p.client_id)].filter(Boolean).join(' › ') : '';
  const obs = pl.acao === 'iniciar' && pl.abertos.length ? `Encerra antes: ${pl.abertos.map(e => `${iaEntNome(e)} (${fmtH(entryMs(e))})`).join(', ')}` : pl.acao === 'trocar' && pl.rodando ? `${iaEntNome(pl.rodando)} fica aberto, parado, até você voltar.` : pl.acao === 'encerrar' ? pl.abertos.map(e => `${iaEntNome(e)} · ${fmtH(entryMs(e))}`).join(', ') : '';
  return `<div class="ia-acao"><div class="ia-acao-h">Cronômetro · ${rot}</div><div class="ia-acao-t">${esc(pl.acao === 'encerrar' ? 'Encerrar registro' + (pl.abertos.length > 1 ? 's' : '') : alvo)}</div>${cli ? `<div class="small muted">${esc(cli)}</div>` : ''}${obs ? `<div class="small">${esc(obs)}</div>` : ''}</div>`;
}
IA_ACOES.cronometro = { plano: iaPlanoCronometro, fazer: iaFazerCronometro, html: iaCronometroHTML, ok: (pl) => ({ iniciar: 'Iniciar', trocar: 'Trocar', pausar: 'Pausar', retomar: 'Retomar', encerrar: 'Encerrar' })[pl.acao] };
IA_RUN.cronometro_agora = iaCronometroEstado;
Object.assign(IA_ROTULO, { cronometro: 'cronômetro', cronometro_agora: 'cronômetro' });
IA_TOOLS.push(
  { name: 'cronometro_agora', description: 'Mostra os registros abertos agora (contando ou pausados) no cronômetro.', input_schema: { type: 'object', properties: {} } },
  { name: 'cronometro', description: 'Controla o cronômetro do Time Sheet. iniciar: encerra o que estiver aberto e começa no projeto/tarefa. trocar: a sessão atual fica aberta e parada e começa a outra (voltar depois). pausar, retomar e encerrar agem no registro aberto. Ache projeto_id/tarefa_id com buscar. O app pede confirmação.',
    input_schema: { type: 'object', properties: { acao: { type: 'string', enum: ['iniciar', 'trocar', 'pausar', 'retomar', 'encerrar'] }, projeto_id: { type: 'string' }, tarefa_id: { type: 'string' }, registro_id: { type: 'string', description: 'só para retomar um registro pausado específico' } }, required: ['acao'] } });

/* ---------- Perguntar no aviso (V3.04.43) ---------- */
function iaPerguntarAviso(n) {
  if (IA.busy) return toast('A IA ainda está respondendo a outra pergunta.');
  if (!IA.layer) { if (S.route === 'intel') go('timesheet'); ACTIONS['ia-modal'](); }
  IA.conv = null; IA.erro = ''; IA.rascunho = '';
  const pid = n.data?.project_id || (n.entity === 'project' ? n.entity_id : null); const p = pid ? db.get('tempo_projects', pid) : null;
  const q = `Sobre este aviso: "${n.title}"${n.body ? ` (${n.body})` : ''}${p ? `, projeto ${p.name} (id ${p.id})` : ''}. Explique em 2 ou 3 linhas o que está acontecendo, com os números, e sugira o que fazer. Se der para resolver com uma ação sua, proponha a ação.`;
  iaPerguntar(q);
}
ACTIONS['notice-ia'] = (el) => { const n = db.get('tempo_notices', el.dataset.id); if (n) iaPerguntarAviso(n); };
