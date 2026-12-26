/* V3.05.70 (Tulio, 26/12) — Motivo do ajuste: briefing mudou, gosto do cliente, erro meu ou "Outro ___".
   Fica no pedido (tempo_revisions.motivo e motivo_outro). Toda entrada de ajuste chama ajMotivoPerguntar() depois de criar,
   então fechar a pergunta nunca perde o ajuste: ele só fica sem motivo e dá para marcar na aba Ajustes da gaveta. */
const AJ_MOTIVOS = [['briefing', 'Briefing mudou', 'blue'], ['gosto', 'Gosto do cliente', 'purple'], ['erro', 'Erro meu', 'red'], ['outro', 'Outro', 'yellow']];
const AJ_SEM_MOTIVO = ['', 'Sem motivo', 'gray'];
const ajMotivoDef = (k) => AJ_MOTIVOS.find(m => m[0] === k) || AJ_SEM_MOTIVO;
function ajMotivoTexto(r) {
  if (!r || !r.motivo) return '';
  return r.motivo === 'outro' && r.motivo_outro ? `Outro: ${r.motivo_outro}` : ajMotivoDef(r.motivo)[1];
}
function ajMotivoSalvar(id, motivo, outro = '') {
  const r = db.get('tempo_revisions', id); if (!r) return;
  const novo = { motivo: motivo || null, motivo_outro: motivo === 'outro' ? (String(outro).trim() || null) : null };
  if ((r.motivo || null) === novo.motivo && (r.motivo_outro || null) === novo.motivo_outro) return;
  db.update('tempo_revisions', id, novo);
  logEvent('revision', id, 'motivo', `Motivo do ajuste ${r.number}: ${ajMotivoTexto(db.get('tempo_revisions', id)) || 'sem motivo'}`, null, null, { project_id: r.project_id });
}

/* Linha de pílulas do cartão na aba Ajustes. Clicar no motivo já marcado desmarca. */
function ajMotivoHTML(r) {
  return `<div class="aj-mot" role="group" aria-label="Motivo do ajuste"><span class="small muted">Motivo</span>${AJ_MOTIVOS.map(([k, nome]) => `<button type="button" class="btn sm${r.motivo === k ? ' on' : ''}" aria-pressed="${r.motivo === k}" data-act="aj-motivo" data-id="${r.id}" data-k="${k}">${nome}</button>`).join('')}${r.motivo === 'outro' ? `<input class="input" data-on="aj-motivo-outro" data-id="${r.id}" value="${esc(r.motivo_outro || '')}" placeholder="Qual?" aria-label="Qual foi o motivo" maxlength="80">` : ''}</div>`;
}

/* Pergunta de um toque logo depois de criar o ajuste. "Outro" abre o campo de texto. */
function ajMotivoPerguntar(id) {
  const r = db.get('tempo_revisions', id); if (!r || r.motivo || typeof openLayer !== 'function') return Promise.resolve();
  return new Promise(res => {
    const l = openLayer({
      html: `<div class="dh"><h2>Qual o motivo do ajuste?</h2></div><div class="db"><div class="stack"><div class="aj-mot-op">${AJ_MOTIVOS.map(([k, nome]) => `<button type="button" class="btn" data-m="${k}">${nome}</button>`).join('')}</div>
        <form class="aj-mot-outro" hidden><input class="input" maxlength="80" placeholder="Qual foi o motivo?" aria-label="Qual foi o motivo"><button class="btn primary">Salvar</button></form></div></div>
        <div class="df"><button type="button" class="btn" data-m="" data-tip="Dá para marcar depois, na aba Ajustes do projeto">Agora não</button></div>`,
      onClose: () => res()
    });
    const form = l.box.querySelector('form'), inp = form.querySelector('input');
    l.box.addEventListener('click', (e) => {
      const b = e.target.closest('[data-m]'); if (!b) return; const k = b.dataset.m;
      if (k === 'outro') { b.classList.add('on'); form.hidden = false; inp.focus(); return; }
      if (k) ajMotivoSalvar(id, k); l.close();
    });
    form.addEventListener('submit', (e) => { e.preventDefault(); ajMotivoSalvar(id, 'outro', inp.value); l.close(); });
  });
}

/* Retrabalho por cliente no período: horas em ajuste (total e por motivo) e quantos pedidos chegaram.
   revs = pedidos recebidos no período; entries = sessões do período. */
function ajMotivoPorCliente(entries, revs) {
  const cl = {}; const de = (c) => cl[c?.id || '_'] ||= { c: c || null, n: 0, ms: 0, por: {}, nPor: {} };
  revs.forEach(r => { const o = de(clientOf(db.get('tempo_projects', r.project_id))); const k = ajMotivoDef(r.motivo)[0]; o.n++; o.nPor[k] = (o.nPor[k] || 0) + 1; });
  entries.filter(entryEhAjuste).forEach(e => { const rid = entryRevisionId(e); const k = ajMotivoDef(rid ? db.get('tempo_revisions', rid)?.motivo : '')[0];
    const o = de(entryPath(e).client); const ms = entryMs(e); o.ms += ms; o.por[k] = (o.por[k] || 0) + ms; });
  return Object.values(cl).sort((a, b) => b.ms - a.ms || b.n - a.n);
}
/* Motivo que mais pesou nas horas de ajuste de um cliente (null se nada foi marcado). */
function ajMotivoPrincipal(entries) {
  const por = {}; let tot = 0;
  entries.filter(entryEhAjuste).forEach(e => { const rid = entryRevisionId(e); const m = rid ? db.get('tempo_revisions', rid)?.motivo : null; if (!m) return; const ms = entryMs(e); por[m] = (por[m] || 0) + ms; tot += ms; });
  const top = Object.entries(por).sort((a, b) => b[1] - a[1])[0];
  return top && tot ? { nome: ajMotivoDef(top[0])[1], pct: Math.round(top[1] / tot * 100) } : null;
}
function ajMotivoRelHTML(d) {
  const noPer = (r) => { const q = r.requested_at || r.created_at; if (!q) return false; const x = ymd(new Date(q)); return x >= d.from && x <= d.to; };
  const pids = new Set(d.projs.map(p => p.id));
  const rows = ajMotivoPorCliente(d.entries, db.where('tempo_revisions', r => pids.has(r.project_id) && noPer(r)));
  const hora = typeof precoBase === 'function' ? Number(precoBase().hora) || 0 : 0;
  const defs = [...AJ_MOTIVOS, AJ_SEM_MOTIVO]; const max = Math.max(1, ...rows.map(o => o.ms)); const cor = (c) => corGraf(hexOf(c));
  const barra = (o) => `<div class="rep-pilha" style="width:${(o.ms / max * 100).toFixed(1)}%">${defs.map(([k, nome, c]) => o.por[k] ? `<i style="width:${(o.por[k] / o.ms * 100).toFixed(1)}%;background:${cor(c)}" data-tip="${nome}: ${fmtDur(o.por[k])} (${Math.round(o.por[k] / o.ms * 100)}%)"></i>` : '').join('')}</div>`;
  return `<div class="panel"><div class="panel-h"><h3>Retrabalho por cliente e motivo</h3><span class="grow"></span><span class="small muted"${hora ? ` data-tip="Custo = horas em ajuste × a sua hora do orçamento (${fmtMoney(hora)})"` : ''}>no período · horas líquidas</span></div><div class="panel-b">${rows.length ? `
    <div class="rep-leg small">${defs.map(([, nome, c]) => `<span><i style="background:${cor(c)}"></i>${nome}</span>`).join('')}</div>
    ${rows.map(o => `<div class="rep-cli-l aj-rel"><span class="lab">${o.c ? tag(o.c.name, o.c.color || 'gray') : '<span class="muted">Sem cliente</span>'}</span><div>${o.ms ? barra(o) : ''}</div><span class="mono small">${o.n} ajuste${o.n === 1 ? '' : 's'} · ${fmtDur(o.ms)}${hora && o.ms ? ` · <b>${fmtMoney0(o.ms / 36e5 * hora)}</b>` : ''}</span></div>`).join('')}` : '<div class="muted small">Nenhum ajuste no período.</div>'}</div></div>`;
}

ACTIONS['aj-motivo'] = (el) => {
  const r = db.get('tempo_revisions', el.dataset.id); if (!r) return; const tira = r.motivo === el.dataset.k;
  ajMotivoSalvar(r.id, tira ? null : el.dataset.k);
  if (!tira && el.dataset.k === 'outro') setTimeout(() => document.querySelector(`[data-on="aj-motivo-outro"][data-id="${r.id}"]`)?.focus(), 60);
};
CHANGES['aj-motivo-outro'] = (el) => ajMotivoSalvar(el.dataset.id, 'outro', el.value);
