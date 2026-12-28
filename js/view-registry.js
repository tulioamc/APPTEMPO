/* =====================================================================
   AGÊNCIAS E CLIENTES
   ===================================================================== */
const partyProjects = (kind, id) => projects().filter(p => kind === 'agency' ? agencyOf(p)?.id === id : p.client_id === id);
/* projeto ativo = a fazer ou em andamento (a mesma regra do filtro “Só clientes com projeto ativo”) */
const ativosDe = (kind, id) => partyProjects(kind, id).filter(p => ['todo', 'active'].includes(statusCat(p.status_id)));
VIEWS.registry = () => {
  const r = S.reg; const q = r.q.toLowerCase().trim();
  const fixo = S.route === 'agencias' ? 'agencies' : S.route === 'clientes' ? 'clients' : null;   // itens separados no menu: sem as abas
  if (fixo) r.tab = fixo;
  const ma = (x) => !q || [x.name, x.cnpj, x.contact].some(s => (s || '').toLowerCase().includes(q));
  const showArch = r.arch;
  const ags = db.all('tempo_agencies').filter(a => (showArch || !a.archived) && ma(a)).sort(agencySort);
  const cls = db.all('tempo_clients').filter(c => (showArch || !c.archived) && (ma(c) || (db.get('tempo_agencies', c.agency_id)?.name || '').toLowerCase().includes(q))).sort((a, b) => a.name.localeCompare(b.name));
  const temAtivo = (c) => ativosDe('client', c.id).length > 0;
  const clsTodos = cls, clsView = r.soAtivos && !q ? cls.filter(temAtivo) : cls;   // busca ignora o filtro: achar qualquer cliente pelo nome
  const sumP = (ps, fn) => ps.reduce((s, p) => s + (fn(p) || 0), 0);
  let body;
  if (r.tab === 'agencies') body = ags.length ? gridTable({ id: 'agencies', cols: AGCOLS, rows: ags, rowAttrs: a => `data-act="party-open" data-kind="agency" data-id="${a.id}"`, rowById: (id) => db.get('tempo_agencies', id) })
    : `<div class="empty">${icon('users')}<b>${q ? 'Nada encontrado' : 'Nenhuma agência cadastrada'}</b><span>Agência contratante é quem contrata ou intermedeia o trabalho. Um cliente pode existir sem agência.</span><button class="btn primary" data-act="party-new" data-kind="agency">${icon('plus')} Nova agência</button></div>`;
  else body = clsView.length ? gridTable({ id: 'clients', cols: CLCOLS, rows: clsView, rowAttrs: c => `data-act="party-open" data-kind="client" data-id="${c.id}"`, rowById: (id) => db.get('tempo_clients', id) })
    : `<div class="empty">${icon('users')}<b>${q ? 'Nada encontrado' : r.soAtivos && cls.length ? 'Nenhum cliente com projeto ativo' : 'Nenhum cliente cadastrado'}</b>${r.soAtivos && cls.length && !q ? '<span>Desmarque “Só clientes com projeto ativo” para ver todos.</span>' : ''}<button class="btn primary" data-act="party-new" data-kind="client">${icon('plus')} Novo cliente</button></div>`;
  const html = `<div class="panel"><div class="panel-h">${fixo ? '' : `<div class="seg">${[['agencies', `Agências (${db.all('tempo_agencies').filter(a => !a.archived).length})`], ['clients', `Clientes (${clients().length})`]].map(([k, l]) => `<button class="${r.tab === k ? 'on' : ''}" data-act="reg-tab" data-v="${k}">${l}</button>`).join('')}</div>`}<span class="grow"></span>${colsBtn(r.tab)}${r.tab === 'clients' ? `<label class="check small" data-tip="Esconde os clientes sem projeto em andamento ou a fazer. A busca acha qualquer cliente."><input type="checkbox" data-on="reg-ativos" ${r.soAtivos ? 'checked' : ''}> Só clientes com projeto ativo</label>` : ''}<label class="check small"><input type="checkbox" data-on="reg-arch" ${r.arch ? 'checked' : ''}> Mostrar arquivados</label></div>
    <div class="filters"><input id="rg-q" class="input search" placeholder="Buscar por nome, CNPJ ou contato" value="${esc(r.q)}" data-input="reg-q"></div>
    <div class="panel-b tight">${body}</div></div>`;
  return { title: fixo === 'agencies' ? 'Agências' : fixo === 'clients' ? 'Clientes' : 'Agências e clientes', actions: `<button class="btn" data-act="party-new" data-kind="agency">${icon('plus')} Agência</button><button class="btn primary" data-act="party-new" data-kind="client">${icon('plus')} Cliente</button>`, html };
};
const pSum = (kind, id, fn) => partyProjects(kind, id).reduce((s, p) => s + (fn(p) || 0), 0);
const txtEdit = (t, k, req) => ({ type: 'text', required: req, get: x => x[k], set: (x, v) => db.update(t, x.id, { [k]: v }) });
const AGCOLS = {
  wa: { label: 'WhatsApp', ico: 'clock', w: 110, money: true, sort: a => waTempoDaAgencia(a.id), cell: a => { const ms = waTempoDaAgencia(a.id); return ms ? `<span data-tip="${esc(`Tempo no WhatsApp com os contatos ligados a esta agência\nDesde ${fmtDate(waTempo().desde)}`)}">${fmtDur(ms)}</span>` : ''; } },
  name: { label: 'Agência contratante', ico: 'text', w: 260, sort: a => a.name, cell: a => `<span class="cell-name"><span class="ct row" style="gap:4px;flex-wrap:nowrap">${agencyAbbr(a) ? `<span class="tag tg abbr" style="${cssTb(a.color)}${partyFg('agency', a.id) ? ';color:' + partyFg('agency', a.id) : ''}">${esc(agencyAbbr(a))}</span>` : isDirectAgency(a) ? `<span class="tag tg abbr" style="${cssTb(a.color)}" aria-hidden="true">&nbsp;</span>` : ''}${tag(a.name, a.color, { upper: true, fg: partyFg('agency', a.id) })}${a.archived ? ' <span class="inh">arquivada</span>' : ''}</span>${openBtn('party-open', a.id, 'data-kind="agency"')}</span>`, edit: { ...txtEdit('tempo_agencies', 'name', true), when: a => !isDirectAgency(a) } },
  abbr: { label: 'Sigla', ico: 'tag', w: 80, sort: a => agencyAbbr(a), cell: a => `<span class="mono">${esc(agencyAbbr(a))}</span>`, edit: { type: 'text', when: a => !isDirectAgency(a), get: a => agencyAbbr(a), set: (a, v) => { const ab = v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4); if (!ab) return; if (db.all('tempo_agencies').some(x => x.id !== a.id && (x.abbr || '').toUpperCase() === ab)) return toast(`A sigla ${ab} já é usada.`); db.update('tempo_agencies', a.id, { abbr: ab }); } } },
  cnpj: { label: 'CNPJ', ico: 'hash', w: 170, cls: 'mono', sort: a => a.cnpj || '', cell: a => esc(a.cnpj || ''), edit: txtEdit('tempo_agencies', 'cnpj') },
  contact: { label: 'Contato', ico: 'users', w: 240, cls: 'obs', sort: a => a.contact || '', cell: a => esc(a.contact || ''), edit: txtEdit('tempo_agencies', 'contact') },
  nclients: { label: 'Clientes', ico: 'hash', w: 90, money: true, sort: a => clients(a.id).length, cell: a => clients(a.id).length },
  nprojects: { label: 'Projetos', ico: 'hash', w: 90, money: true, sort: a => partyProjects('agency', a.id).length, cell: a => partyProjects('agency', a.id).length },
  hours: { label: 'Horas', ico: 'clock', w: 100, money: true, sort: a => pSum('agency', a.id, p => projectMs(p.id)), val: a => pSum('agency', a.id, p => projectMs(p.id)), fmt: v => fmtH(v), cell: a => fmtH(pSum('agency', a.id, p => projectMs(p.id))) },
  budget: { label: 'Orçado', ico: 'hash', w: 140, money: true, sort: a => pSum('agency', a.id, p => Number(p.budget)), val: a => pSum('agency', a.id, p => Number(p.budget)), cell: a => fmtMoney0(pSum('agency', a.id, p => Number(p.budget))) },
  open: { label: 'Em aberto', ico: 'hash', w: 140, money: true, sort: a => pSum('agency', a.id, remainingOf), val: a => pSum('agency', a.id, remainingOf), cell: a => fmtMoney0(pSum('agency', a.id, remainingOf)) }
};
const CLCOLS = {
  name: { label: 'Cliente', ico: 'text', w: 260, sort: c => c.name, cell: c => `<span class="cell-name"><span class="ct">${clientTag(c)}${c.archived ? ' <span class="inh">arquivado</span>' : ''}</span>${openBtn('party-open', c.id, 'data-kind="client"')}</span>`, edit: txtEdit('tempo_clients', 'name', true) },
  sigla: { label: 'Sigla', ico: 'tag', w: 80, sort: c => clientSigla(c), cell: c => `<span class="mono">${esc(clientSigla(c))}</span>`, edit: { type: 'text', get: c => clientSigla(c), set: (c, v) => setClientSigla(c, v) } },
  agency: { label: 'Agência', ico: 'spin', w: 150, sort: c => db.get('tempo_agencies', c.agency_id)?.name || '~', cell: c => agencyTag(db.get('tempo_agencies', c.agency_id)), edit: { type: 'combo', kind: 'agency', get: c => c.agency_id, set: (c, v) => db.update('tempo_clients', c.id, { agency_id: v || directAgency()?.id || null }) } },
  nprojects: { label: 'Projetos', ico: 'hash', w: 90, money: true, sort: c => partyProjects('client', c.id).length, cell: c => partyProjects('client', c.id).length },
  active: { label: 'Ativos', ico: 'hash', w: 90, money: true, sort: c => ativosDe('client', c.id).length, cell: c => ativosDe('client', c.id).length },
  budget: { label: 'Orçado', ico: 'hash', w: 140, money: true, sort: c => pSum('client', c.id, p => Number(p.budget)), val: c => pSum('client', c.id, p => Number(p.budget)), cell: c => fmtMoney0(pSum('client', c.id, p => Number(p.budget))) },
  paid: { label: 'Pago', ico: 'hash', w: 140, money: true, sort: c => pSum('client', c.id, paidOf), val: c => pSum('client', c.id, paidOf), cell: c => fmtMoney0(pSum('client', c.id, paidOf)) },
  hours: { label: 'Horas', ico: 'clock', w: 100, money: true, sort: c => pSum('client', c.id, p => projectMs(p.id)), val: c => pSum('client', c.id, p => projectMs(p.id)), fmt: v => fmtH(v), cell: c => fmtH(pSum('client', c.id, p => projectMs(p.id))) },
  open: { label: 'Em aberto', ico: 'hash', w: 140, money: true, sort: c => pSum('client', c.id, remainingOf), val: c => pSum('client', c.id, remainingOf), cell: c => fmtMoney0(pSum('client', c.id, remainingOf)) },
  contact: { label: 'Contato', ico: 'users', w: 220, cls: 'obs', sort: c => c.contact || '', cell: c => esc(c.contact || ''), edit: txtEdit('tempo_clients', 'contact') },
  wa: { label: 'WhatsApp', ico: 'clock', w: 110, money: true, sort: c => waTempoDoCliente(c.id), cell: c => { const ms = waTempoDoCliente(c.id); return ms ? `<span data-tip="${esc(`Tempo no WhatsApp com os contatos ligados a este cliente\nDesde ${fmtDate(waTempo().desde)}`)}">${fmtDur(ms)}</span>` : ''; } }
};
VIEWS.agencias = () => VIEWS.registry();
VIEWS.clientes = () => VIEWS.registry();
ACTIONS['reg-tab'] = (el) => { S.reg.tab = el.dataset.v; render(); };
CHANGES['reg-q'] = (el) => { S.reg.q = el.value; render(); };
CHANGES['reg-ativos'] = (el) => { S.reg.soAtivos = el.checked; render(); };
CHANGES['reg-arch'] = (el) => { S.reg.arch = el.checked; render(); };
ACTIONS['party-new'] = (el) => openPartyForm(el.dataset.kind, null);
ACTIONS['party-open'] = (el) => openParty(el.dataset.kind, el.dataset.id);
ACTIONS['party-color'] = (el) => {
  const T = el.dataset.kind === 'agency' ? 'tempo_agencies' : 'tempo_clients'; const id = el.dataset.id;
  openColorPop(el, db.get(T, id).color, (c) => db.update(T, id, { color: c }), { onText: (c) => setPartyFg(el.dataset.kind, id, c), currentText: partyFg(el.dataset.kind, id) });
};

function openPartyForm(kind, id, cb, preset = {}) {
  const T = kind === 'agency' ? 'tempo_agencies' : 'tempo_clients';
  const x = id ? db.get(T, id) : null; const lab = kind === 'agency' ? 'agência' : 'cliente';
  const l = openLayer({
    html: `<div class="dh"><h2>${x ? 'Editar ' + lab : (kind === 'agency' ? 'Nova agência contratante' : 'Novo cliente')}</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div>
    <form class="db" id="ptf">
      <div class="field"><label for="pt-n">Nome *</label><input id="pt-n" class="input" name="name" value="${esc(x?.name || preset.name || '')}" autofocus><span class="hint" id="pt-dup"></span></div>
      ${kind === 'agency' ? `<div class="field"><label for="pt-ab">Sigla</label><input id="pt-ab" class="input mono" name="abbr" maxlength="4" style="max-width:120px;text-transform:uppercase" value="${esc(x?.abbr || '')}" placeholder="${esc(abbrFor(x?.name || '', id))}"><span class="hint">Aparece antes do nome do cliente, ex.: <b>[${esc(x?.abbr || 'BR')}][ABA]</b>. Vazio = automática (2 primeiras letras, sem repetir outra agência).</span></div>` : ''}
      ${kind === 'client' ? `<div class="field"><label for="pt-sg">Sigla</label><input id="pt-sg" class="input mono" name="sigla" maxlength="4" style="max-width:120px;text-transform:uppercase" value="${esc(x ? (db.setting('clienteSiglas', {}) || {})[x.id] || '' : '')}" placeholder="${esc(siglaAuto(x?.name || preset.name || ''))}"><span class="hint">Aparece em “Continuar de onde parou”. Até 4 letras. Vazio = automática.</span></div>` : ''}
      ${kind === 'client' ? `<div class="field"><label for="pt-a">Agência contratante</label><select id="pt-a" class="input" name="agency_id">${options(agencies(), x?.agency_id || preset.agency_id || directAgency()?.id)}</select></div>` : ''}
      <div class="grid2"><div class="field"><label for="pt-c">CNPJ</label><input id="pt-c" class="input" name="cnpj" value="${esc(x?.cnpj || '')}" inputmode="numeric" placeholder="00.000.000/0000-00"></div>
      <div class="field"><label for="pt-ct">Contato</label><input id="pt-ct" class="input" name="contact" value="${esc(x?.contact || '')}" placeholder="Nome, e-mail, telefone"></div></div>
      <div class="field"><label for="pt-e">Endereço</label><input id="pt-e" class="input" name="address" value="${esc(x?.address || '')}"></div>
      <div class="field"><label for="pt-o">Observações gerais</label><textarea id="pt-o" class="input" name="notes">${esc(x?.notes || '')}</textarea></div>
      <div class="field"><span class="lbl">Cor da etiqueta</span>${colorPicker('color', x?.color || (preset.agency_id ? colorVariant(db.get('tempo_agencies', preset.agency_id).color, clients(preset.agency_id).map(k => k.color)) : presetAt(db.all(kind === 'agency' ? 'tempo_agencies' : 'tempo_clients').length)))}</div>
      <div class="field"><span class="lbl">Cor da letra</span><input type="hidden" id="pt-fg" name="fg" value="${esc(partyFg(kind, id) || '')}">
        <div class="swatches" role="radiogroup">
          <button type="button" class="swatch tx ${!partyFg(kind, id) ? 'on' : ''}" data-fg="" data-tip="Padrão do tema" aria-label="Padrão">A</button>
          ${TEXT_COLORS.map(c => `<button type="button" class="swatch tx ${partyFg(kind, id) === c ? 'on' : ''}" style="color:${c}${c === '#FFFFFF' ? ';background:#374151' : ''}" data-fg="${c}" data-tip="${c}" aria-label="Letra ${c}">A</button>`).join('')}
          <label class="swatch swatch-add" data-tip="Outra cor">+<input type="color" value="${partyFg(kind, id) || '#111111'}" data-fg-free aria-label="Outra cor da letra"></label>
        </div>
        <span class="hint">Vale para a etiqueta do ${lab} em todo o app.</span></div>
    </form>
    <div class="df"><button class="btn" data-act="close-layer">Cancelar</button><button class="btn primary" data-x="save">${x ? 'Salvar' : 'Cadastrar'}</button></div>`
  });
  const dupCheck = () => { const v = $('#pt-n', l.box).value.trim().toLowerCase(); const d = v && db.all(T).find(o => o.id !== id && o.name.trim().toLowerCase() === v); $('#pt-dup', l.box).innerHTML = d ? `<span style="color:var(--warn)">Já existe ${lab} com esse nome.</span>` : ''; return d; };
  $('#pt-n', l.box).addEventListener('input', () => { dupCheck(); const ab = $('#pt-ab', l.box); if (ab) ab.placeholder = abbrFor($('#pt-n', l.box).value, id); const sg = $('#pt-sg', l.box); if (sg) sg.placeholder = siglaAuto($('#pt-n', l.box).value); });
  let colorTouched = !!x;
  l.box.addEventListener('click', (e) => { if (e.target.closest('.swatches')) colorTouched = true; });
  l.box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-fg]'); if (!b) return;
    l.box.querySelectorAll('[data-fg]').forEach(x => x.classList.toggle('on', x === b));
    $('#pt-fg', l.box).value = b.dataset.fg;
  });
  l.box.addEventListener('input', (e) => {
    if (!e.target.matches('[data-fg-free]')) return;
    $('#pt-fg', l.box).value = e.target.value;
    l.box.querySelectorAll('[data-fg]').forEach(x => x.classList.remove('on'));
  });
  l.box.addEventListener('input', (e) => { if (e.target.matches('[data-color-free]')) colorTouched = true; });
  const agSel = $('#pt-a', l.box);
  const autoColor = () => { if (colorTouched || !agSel) return; const a = db.get('tempo_agencies', agSel.value); if (!a) return; const c = colorVariant(a.color, clients(a.id).map(k => k.color)); const wrap = $('.swatches', l.box); wrap.outerHTML = colorPicker('color', c); };
  agSel?.addEventListener('change', autoColor);
  $('#pt-c', l.box).addEventListener('input', (e) => { const d = e.target.value.replace(/\D/g, '').slice(0, 14); e.target.value = d.length === 14 ? d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5') : d; });
  l.box.addEventListener('submit', e => e.preventDefault());
  l.box.addEventListener('click', async (e) => {
    if (!e.target.closest('[data-x="save"]')) return;
    const f = formData($('#ptf', l.box)); if (!f.name.trim()) return toast('Informe o nome.');
    if (dupCheck() && !x && !await confirmBox({ title: 'Nome repetido', body: `Já existe ${lab} chamado “${esc(f.name)}”. Cadastrar mesmo assim?`, ok: 'Cadastrar' })) return;
    const data = { name: f.name.trim(), cnpj: f.cnpj, contact: f.contact, address: f.address, notes: f.notes, color: f.color };
    if (kind === 'agency') {
      const ab = (f.abbr || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (ab && db.all('tempo_agencies').some(a => a.id !== id && (a.abbr || '').toUpperCase() === ab)) return toast(`A sigla ${ab} já é usada por outra agência.`);
      data.abbr = ab || abbrFor(data.name, id);
    }
    if (kind === 'client') data.agency_id = f.agency_id || directAgency()?.id || null;
    let row; if (x) row = db.update(T, x.id, data); else row = db.insert(T, { ...data, archived: false });
    if (kind === 'client' && row?.id) setClientSigla(row, f.sigla);
    if (row?.id) setPartyFg(kind, row.id, $('#pt-fg', l.box).value || null);
    l.close(); toast(x ? 'Cadastro atualizado' : `${lab[0].toUpperCase() + lab.slice(1)} cadastrad${kind === 'agency' ? 'a' : 'o'}`); cb && cb(row);
  });
}

/* Blocos da janela de agência/cliente: cada um recolhe (chevron) e muda de lugar (arrastar o ⋮⋮). A ordem e o que está
   recolhido ficam salvos e valem para todas as agências e clientes ('partySecOrdem', 'partySecFechado'). */
const PARTY_SEC_PADRAO = ['infos', 'clientes', 'fee', 'nf', 'timesheet', 'tempo', 'relatorio', 'projetos'];
function partySecoesHTML(secs) {
  const ord = db.setting('partySecOrdem', null) || PARTY_SEC_PADRAO; const fech = db.setting('partySecFechado', {}) || {};
  const pos = (k) => { const i = ord.indexOf(k); return i < 0 ? 100 + PARTY_SEC_PADRAO.indexOf(k) : i; };
  return secs.filter(([, , html]) => html).sort((a, b) => pos(a[0]) - pos(b[0])).map(([k, t, html]) => `<section class="pty-sec${fech[k] ? ' fechada' : ''}" data-sec="${k}">
    <div class="pty-sec-h"><span class="pty-grip" draggable="true" data-grip data-tip="Arraste para mudar a ordem (vale para todos)"><svg viewBox="0 0 8 12" aria-hidden="true"><circle cx="2" cy="2" r="1.1"/><circle cx="6" cy="2" r="1.1"/><circle cx="2" cy="6" r="1.1"/><circle cx="6" cy="6" r="1.1"/><circle cx="2" cy="10" r="1.1"/><circle cx="6" cy="10" r="1.1"/></svg></span><button type="button" class="pty-sec-t" data-x="sec-tog" data-k="${k}" aria-expanded="${!fech[k]}"><span class="pty-chev">${icon('chevD')}</span>${esc(t)}</button></div>
    ${fech[k] ? '' : `<div class="pty-sec-b">${html}</div>`}</section>`).join('');
}
function openParty(kind, id) {
  const T = kind === 'agency' ? 'tempo_agencies' : 'tempo_clients';
  const l = openLayer({
    kind: 'drawer',
    render: () => {
      const x = db.get(T, id); if (!x) return `<div class="dh"><h2>Removido</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" data-tip="Fechar">${icon('x')}</button></div>`;
      const ps = partyProjects(kind, id); const ms = ps.reduce((s, p) => s + projectMs(p.id), 0);
      const sum = (fn) => ps.reduce((s, p) => s + (fn(p) || 0), 0);
      const ag = kind === 'client' ? db.get('tempo_agencies', x.agency_id) : null;
      const hdCor = x.color ? hexOf(x.color) : '';
      return `<div class="dh${hdCor ? ' dh-cor' : ''}"${hdCor ? ` style="background:${hdCor};color:${textOn(hdCor)}"` : ''}><div class="grow"><div class="small muted">${kind === 'agency' ? 'Agência contratante' : 'Cliente' + (ag ? '' : ' direto')}</div>${kind === 'agency'
  ? `<h2 class="party-name">${esc(x.name)}</h2><button type="button" class="party-color row" style="gap:8px" data-act="party-color" data-kind="${kind}" data-id="${id}" data-tip="Mudar cor" aria-label="Mudar cor">${tag(x.name, x.color, { upper: true, fg: partyFg(kind, id) })}<span class="tag tg abbr mono small" style="${cssTb(x.color)}${partyFg(kind, id) ? ';color:' + partyFg(kind, id) : ''}">${esc(agencyAbbr(x))}</span></button>`
  : `${ag ? `<button type="button" class="party-ag" data-x="open-agency" data-id="${ag.id}" data-tip="Abrir a agência">${agencyTag(ag)}</button>` : ''}<h2 class="party-name">${esc(x.name)}</h2><button type="button" class="party-color row" style="gap:8px" data-act="party-color" data-kind="${kind}" data-id="${id}" data-tip="Mudar cor" aria-label="Mudar cor">${clientTag(x)}</button>`}</div><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div>
      <div class="db">
        <div class="kpis"><div class="kpi"><span class="k">Projetos</span><span class="v">${ps.length}</span></div><div class="kpi"><span class="k">Horas</span><span class="v">${fmtH(ms)}</span><span class="s">bruto ${fmtH(ps.reduce((t, p) => t + db.where('tempo_time_entries', e => e.project_id === p.id).reduce((u, e) => u + entryBrutoMs(e), 0), 0))}</span></div><div class="kpi"><span class="k">Orçado</span><span class="v">${fmtMoney0(sum(p => Number(p.budget)))}</span></div><div class="kpi"><span class="k">Em aberto</span><span class="v">${fmtMoney0(sum(remainingOf))}</span></div></div>
        ${partySecoesHTML([
          ['infos', 'Infos', `<div class="props"><span class="k">CNPJ</span><span class="mono">${esc(x.cnpj || '—')}</span><span class="k">Contato</span><span>${esc(x.contact || '—')}</span><span class="k">Endereço</span><span>${esc(x.address || '—')}</span><span class="k">Observações</span><span class="muted">${esc(x.notes || '—')}</span><span class="k">Cadastrado em</span><span>${fmtDate(x.created_at)}</span></div>`],
          ...(kind === 'agency' ? [['clientes', 'Clientes', `<div class="stack" style="gap:6px"><div class="row"><button class="btn sm" data-x="new-client">${icon('plus')} Cliente desta agência</button></div><div class="row">${clients(id).map(c => `<button class="btn sm ghost" data-x="open-client" data-id="${c.id}" style="padding:2px">${clientTag(c)}</button>`).join('') || '<span class="small muted">Nenhum cliente vinculado.</span>'}</div></div>`]] : []),
          ['fee', 'Fee mensal', feeHTML(kind, id, ps)],
          ['nf', 'Nota fiscal', typeof nfPartyHTML === 'function' ? nfPartyHTML(kind, id) : ''],
          ['timesheet', 'Time sheet', resumoEmbedHTML(db.where('tempo_time_entries', e => ps.some(p => p.id === e.project_id)))],
          ['tempo', 'Tempo por projeto', partyChartsHTML(ps)],
          ['relatorio', 'Relatório do mês', `<div class="panel"><div class="panel-h"><h3>Relatório do mês</h3><span class="small muted">horas e entregas, sem valores</span><span class="grow"></span><input type="month" class="input sm" style="max-width:160px" data-rc-ym value="${ymd(new Date()).slice(0, 7)}" aria-label="Mês do relatório"><button class="btn sm" data-act="rel-cliente" data-kind="${kind}" data-id="${id}">${icon('doc')} PDF</button></div></div>`],
          ['projetos', 'Projetos', `<div class="panel"><div class="panel-h"><h3>Projetos</h3><span class="grow"></span>${kind === 'client' ? `<button class="btn sm" data-act="proj-new" data-client="${id}">${icon('plus')} Criar projeto</button>` : ''}</div><div class="panel-b tight">${ps.length ? `<div class="pjc-grid">${ps.sort((a, b) => (['todo', 'active'].includes(statusCat(b.status_id)) - ['todo', 'active'].includes(statusCat(a.status_id))) || String(b.created_at).localeCompare(String(a.created_at))).map(p => pjcHTML(p, { extra: `<div class="pjc-acoes small muted"><span class="mono">${fmtH(projectMs(p.id))}</span>${statusTag(p.payment_status_id, false)}<span class="grow"></span><span class="mono">${fmtMoney(p.budget)}</span></div>` })).join('')}</div>` : '<div class="empty small">Nenhum projeto.</div>'}</div></div>`],
        ])}
      </div>
      <div class="df"><button class="btn danger left" data-x="del">${icon('trash')} Excluir</button><button class="btn" data-x="arch">${x.archived ? 'Desarquivar' : 'Arquivar'}</button>${kind === 'agency' && isDirectAgency(x) ? '' : `<button class="btn primary" data-x="edit">${icon('edit')} Editar</button>`}</div>`;
    }
  });
  l.live = true;
  bindResumoClicks(l.box, () => { const pids = new Set(partyProjects(kind, id).map(p => p.id)); return db.where('tempo_time_entries', e => pids.has(e.project_id) && e.state === 'done').map(e => e.id); },
    { refresh: () => l.refresh(), reabrir: () => l.refresh() });
  // arrastar os blocos pelo ⋮⋮
  let arr = null;
  l.box.addEventListener('dragstart', (e) => { const g = e.target.closest?.('[data-grip]'); if (!g) return; arr = g.closest('.pty-sec'); arr.classList.add('arrastando'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', arr.dataset.sec); } catch (err) {} });
  l.box.addEventListener('dragover', (e) => { if (!arr) return; const alvo = e.target.closest?.('.pty-sec'); if (!alvo || alvo === arr) return; e.preventDefault();
    const r = alvo.getBoundingClientRect(); alvo.parentNode.insertBefore(arr, e.clientY < r.top + r.height / 2 ? alvo : alvo.nextSibling); });
  l.box.addEventListener('dragend', () => { if (!arr) return; arr.classList.remove('arrastando');
    const vis = [...l.box.querySelectorAll('.pty-sec')].map(x => x.dataset.sec); const ant = db.setting('partySecOrdem', null) || PARTY_SEC_PADRAO;
    const ordem = [...vis, ...ant.filter(k => !vis.includes(k))]; arr = null; db.setSetting('partySecOrdem', ordem); l.refresh(); });
  l.box.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-x]'); if (!b) return; const x = db.get(T, id);
    if (b.dataset.x === 'sec-tog') { const f = { ...(db.setting('partySecFechado', {}) || {}) }; if (f[b.dataset.k]) delete f[b.dataset.k]; else f[b.dataset.k] = true; db.setSetting('partySecFechado', f); l.refresh(); return; }
    if (b.dataset.x === 'edit') openPartyForm(kind, id);
    if (b.dataset.x === 'open-proj') openProject(b.dataset.id);
    if (b.dataset.x === 'open-client') openParty('client', b.dataset.id);
    if (b.dataset.x === 'open-agency') { e.preventDefault(); openParty('agency', b.dataset.id); }
    if (b.dataset.x === 'new-client') openPartyForm('client', null, null, { agency_id: id });
    if (b.dataset.x === 'arch') {
      if (kind === 'agency' && !x.archived) { const im = agenciaImpacto(id); if (!await confirmBox({ title: `Arquivar ${x.name}?`, body: `Sai das listas e só aparece com <b>Mostrar arquivados</b>. ${im.clientes || im.projetos ? `Tem ${im.clientes} cliente(s) e ${im.projetos} projeto(s), que continuam onde estão.` : 'Não tem clientes nem projetos.'}`, ok: 'Arquivar' })) return; }
      db.update(T, id, { archived: !x.archived }); toast(x.archived ? 'Arquivado' : 'Desarquivado');
    }
    if (b.dataset.x === 'del' && kind === 'agency') {
      if (!await agenciaExcluirPerguntando(id)) return;
      l.close(); toast('Agência excluída'); return;
    }
    if (b.dataset.x === 'del') {
      const ps = partyProjects(kind, id).length + db.all('tempo_projects').filter(p => p.archived && (kind === 'agency' ? agencyOf(p)?.id === id : p.client_id === id)).length;
      const cs = kind === 'agency' ? db.all('tempo_clients').filter(c => c.agency_id === id).length : 0;
      if (ps || (kind === 'client' && db.all('tempo_quotes').some(q => q.client_id === id))) return confirmBox({ title: 'Não dá para excluir', body: `Há projetos ou propostas vinculados. Use <b>Arquivar</b> para tirar das listas sem perder o histórico.`, ok: 'Entendi' });
      if (!await confirmBox({ title: `Excluir ${x.name}?`, body: cs ? `${cs} cliente(s) desta agência passarão para a agência Cliente Direto.` : 'Esta ação não pode ser desfeita.', ok: 'Excluir', danger: true })) return;
      if (kind === 'agency') db.all('tempo_clients').filter(c => c.agency_id === id).forEach(c => db.update('tempo_clients', c.id, { agency_id: directAgency()?.id || null }, true));
      l.close(); db.remove(T, id); toast('Excluído');
    }
  });
}

/* Excluir agência (V3.04.40): qualquer agência, inclusive Cliente Direto. Os clientes (com seus projetos e horas)
   passam para outra agência escolhida; nada de projeto ou registro é apagado. Pede a senha da conta. */
function agenciaImpacto(id) {
  const cls = db.where('tempo_clients', c => c.agency_id === id); const cids = new Set(cls.map(c => c.id));
  const ps = db.all('tempo_projects').filter(p => cids.has(p.client_id));
  return { clientes: cls.length, projetos: ps.length, registros: db.where('tempo_time_entries', e => e.agency_id === id || cids.has(e.client_id)).length, propostas: db.where('tempo_quotes', q => q.agency_id === id).length };
}
function agenciaExcluir(id, destinoId) {
  const dest = destinoId && destinoId !== id && db.get('tempo_agencies', destinoId) ? destinoId : null;
  const im = agenciaImpacto(id);
  if ((im.clientes || im.registros || im.propostas) && !dest) throw new Error('escolha para qual agência vão os clientes');
  db.where('tempo_clients', c => c.agency_id === id).forEach(c => db.update('tempo_clients', c.id, { agency_id: dest }, true));
  ['tempo_time_entries', 'tempo_quotes', 'tempo_wa_contacts'].forEach(t => db.where(t, r => r.agency_id === id).forEach(r => db.update(t, r.id, { agency_id: dest }, true)));
  db.remove('tempo_agencies', id, true); db.emit();
  return { excluida: true, clientes_movidos: im.clientes, para: dest ? db.get('tempo_agencies', dest)?.name : null };
}
function agenciaDestinoPadrao(id) {
  const outras = db.all('tempo_agencies').filter(a => a.id !== id);
  const ag = db.get('tempo_agencies', id);
  return (isDirectAgency(ag) ? outras.find(isDirectAgency) : null) || outras.find(a => isDirectAgency(a) && !a.archived) || outras.find(isDirectAgency) || null;
}
async function agenciaExcluirPerguntando(id) {
  const x = db.get('tempo_agencies', id); if (!x) return false; const im = agenciaImpacto(id);
  const precisa = im.clientes || im.registros || im.propostas;
  const outras = db.all('tempo_agencies').filter(a => a.id !== id).sort(agencySort);
  if (precisa && !outras.length) { await confirmBox({ title: 'Não dá para excluir', body: 'É a única agência e ela tem clientes. Crie outra agência para receber os clientes antes.', ok: 'Entendi' }); return false; }
  const padrao = agenciaDestinoPadrao(id);
  const corpo = precisa ? `Tem <b>${im.clientes} cliente(s)</b>, <b>${im.projetos} projeto(s)</b>, ${im.registros} registro(s) de tempo e ${im.propostas} proposta(s). Nada disso é apagado: tudo passa para a agência escolhida abaixo.` : 'Não tem clientes, projetos nem registros.';
  const extra = precisa ? `<div class="field"><label for="sb-dest">Mover os clientes para</label><select id="sb-dest" class="input" data-campo="destino">${outras.map(a => `<option value="${a.id}" ${padrao && a.id === padrao.id ? 'selected' : ''}>${esc(a.name)}${a.archived ? ' (arquivada)' : ''}</option>`).join('')}</select></div>` : '';
  const r = await senhaBox({ title: `Excluir ${x.name}?`, body: `${corpo}${isDirectAgency(x) && !outras.some(isDirectAgency) ? ' Se não sobrar nenhuma Cliente Direto, o app cria outra vazia ao abrir.' : ''}`, extra, ok: 'Excluir agência' });
  if (!r) return false;
  agenciaExcluir(id, r.destino || null); return true;
}

/* Fee mensal: agência ou cliente com pagamento mensal fixo. Projetos com "Fee" não têm valor próprio.
   Os valores e limites ficam por agência/cliente e por mês. */
const feeFlags = () => db.setting('feeParties', {}) || {};
function feeEligible(clientId) {
  const c = db.get('tempo_clients', clientId); const f = feeFlags();
  return !!(f[`client:${clientId}`] || (c && f[`agency:${c.agency_id}`]));
}
function feeHTML(kind, id, ps) {
  const ym = S.feeYm || ymd(new Date()).slice(0, 7);
  const k = `${kind}:${id}`; const map = db.setting('feeByMonth', {}) || {};
  const val = map[`${k}|${ym}`]; const lim = map[`${k}|${ym}|h`];
  const flag = !!feeFlags()[k];
  const fps = ps.filter(p => statusName(p.payment_status_id) === 'Fee');
  const ids = fps.map(p => p.id);
  const usedMs = db.where('tempo_time_entries', e => ids.includes(e.project_id) && ymd(entryStart(e) || 0).slice(0, 7) === ym).reduce((t, e) => t + entryMs(e), 0);
  const usedH = usedMs / 3600000; const pct = lim ? Math.min(100, usedH / lim * 100) : 0;
  const warn = lim && usedH >= lim * .8;
  return `<div class="panel"><div class="panel-h"><h3>Fee mensal</h3><span class="grow"></span><label class="check small"><input type="checkbox" data-on="fee-flag" data-k="${k}" ${flag ? 'checked' : ''}> Tem fee mensal</label></div>${flag ? `<div class="panel-b stack small">
    <div class="row gap-s" style="flex-wrap:wrap"><input type="month" class="input" value="${ym}" data-on="fee-month" aria-label="Mês do fee" style="max-width:170px"><input class="input" inputmode="decimal" placeholder="Valor mensal" value="${val ? String(val).replace('.', ',') : ''}" data-on="fee-amount" data-k="${k}" data-ym="${ym}" aria-label="Valor mensal do fee" style="max-width:180px"><input class="input" inputmode="decimal" placeholder="Limite de horas" value="${lim ? String(lim).replace('.', ',') : ''}" data-on="fee-hours" data-k="${k}" data-ym="${ym}" aria-label="Limite de horas do mês" style="max-width:170px"></div>
    <div class="muted">${fps.length ? 'Projetos no fee: ' + fps.map(p => esc(p.name)).join(' · ') : 'Nenhum projeto com pagamento Fee.'}</div>
    <div>Pagamento do mês: <b>${val ? fmtMoney(val) : 'não definido'}</b></div>
    ${val && usedH > 0.1 ? (() => { const hb = Number(precoBase().hora) || 0; const vale = usedH * hb; return `<div data-tip="${esc(`Fee ÷ horas usadas no mês\nPela sua hora base (${fmtMoney0(hb)}), essas horas valeriam ${fmtMoney0(vale)}`)}">Sua hora no fee: <b style="${val / usedH < hb ? 'color:var(--warn)' : ''}">${fmtMoney0(val / usedH)}/h</b> · ${vale > val ? `o fee <b>não cobre</b> as horas (faltam ${fmtMoney0(vale - val)})` : `o fee cobre as horas (sobra ${fmtMoney0(val - vale)})`}</div>`; })() : ''}
    <div class="row between"><span>Horas usadas no mês: <b class="${warn ? 'late' : ''}">${fmtH(usedMs)}</b>${lim ? ` de ${String(lim).replace('.', ',')} h` : ''}</span>${warn ? '<span class="late">Perto do limite</span>' : ''}</div>
    ${lim ? `<div class="bar-track"><div class="bar-fill fill" style="--tb:${warn ? GRAF_CORES[7] : GRAF_CORES[0]};width:${pct.toFixed(1)}%"></div></div>` : ''}</div>` : '<div class="panel-b muted small">Marque “Tem fee mensal” para cadastrar o valor e o limite de horas.</div>'}</div>`;
}
CHANGES['fee-flag'] = (el) => { const m = { ...feeFlags() }; if (el.checked) m[el.dataset.k] = true; else delete m[el.dataset.k]; db.setSetting('feeParties', m); db.emit(); };
CHANGES['fee-month'] = (el) => { S.feeYm = el.value; render(); };
CHANGES['fee-amount'] = (el) => {
  const m = { ...(db.setting('feeByMonth', {}) || {}) }; const kk = `${el.dataset.k}|${el.dataset.ym}`;
  const v = Number(String(el.value).replace(/\./g, '').replace(',', '.'));
  if (v > 0) m[kk] = v; else delete m[kk];
  db.setSetting('feeByMonth', m); db.emit();
};
CHANGES['fee-hours'] = (el) => {
  const m = { ...(db.setting('feeByMonth', {}) || {}) }; const kk = `${el.dataset.k}|${el.dataset.ym}|h`;
  const v = Number(String(el.value).replace(',', '.'));
  if (v > 0) m[kk] = v; else delete m[kk];
  db.setSetting('feeByMonth', m); db.emit();
};
