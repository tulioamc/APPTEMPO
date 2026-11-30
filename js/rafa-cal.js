/* =====================================================================
   CALENDÁRIO DO RAFA — Etapa 1 (só para o Tulio).
   Em cima do "Dias de Rafa" (T/A = com quem ele DORME): quem leva e busca, compromissos (terapia,
   médico, escola), rotina do Rafa (Normal + por período), remédios, ficha e "Qual melhor horário?".
   Pessoas e cores: lado do Tulio em tons frios (Tulio, Adélia, Alice), lado da Amanda em tons quentes
   (Amanda, Buba, Fernanda, Niegile) + "Outro". As horas de Tulio/Adélia/Alice contam como do Tulio;
   as das outras contam como da Amanda. Tudo é guardado em ajustes (db.setting), sem tabela nova.
   ===================================================================== */
const RC = { aba: '', rot: null, orig: null };
const RC_PESSOAS_PAD = [
  { id: 'T', nome: 'Tulio', cor: '#A100FF', lado: 'T' },
  { id: 'AD', nome: 'Adélia (mãe do Tulio)', cor: '#3B82F6', lado: 'T' },
  { id: 'AL', nome: 'Alice', cor: '#14B8A6', lado: 'T' },
  { id: 'A', nome: 'Amanda', cor: '#DF6788', lado: 'A' },
  { id: 'BU', nome: 'Buba', cor: '#F97316', lado: 'A' },
  { id: 'FE', nome: 'Fernanda (tia do Rafa)', cor: '#EF4444', lado: 'A' },
  { id: 'NI', nome: 'Niegile (mãe da Amanda)', cor: '#EAB308', lado: 'A' },
];
const RC_TIPOS = [['terapia', 'Terapia'], ['medico', 'Médico'], ['escola', 'Escola'], ['outro', 'Outro']];
const RC_LADO = { T: 'Tulio', A: 'Amanda' };
const rcPessoas = () => { const s = db.setting('rafaPessoas', null); return Array.isArray(s) && s.length ? s : RC_PESSOAS_PAD; };
const rcPessoa = (id) => rcPessoas().find(p => p.id === id) || null;
const rcCor = (id) => rcPessoa(id)?.cor || '#9CA3AF';
const rcLado = (id) => rcPessoa(id)?.lado || null;
const rcNome = (id) => rcPessoa(id)?.nome || '';
const rcHora = (s) => { const m = /^(\d{1,2}):(\d{2})$/.exec(s || ''); return m ? Number(m[1]) + Number(m[2]) / 60 : null; };
const rcFh = (h) => { const t = Math.round(h * 60); const hh = Math.floor(t / 60), mm = t % 60; return mm ? `${hh}h${String(mm).padStart(2, '0')}` : `${hh}h`; };
const rcHM = (h) => { const t = Math.round(h * 60); return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
const rcWd = (dia) => (new Date(dia + 'T12:00:00').getDay() + 6) % 7;   /* 0 = segunda */
const rcAddDias = (dia, n) => { const d = new Date(dia + 'T12:00:00'); d.setDate(d.getDate() + n); return ymd(d); };
const rcComps = () => { const l = db.setting('rafaComp', []); return Array.isArray(l) ? l : []; };
const rcRotina = () => { const r = db.setting('rafaRotina', null); return r && Array.isArray(r.base) ? { base: r.base, alt: Array.isArray(r.alt) ? r.alt : [] } : { base: [], alt: [] }; };

/* ---------- M (Maria Adélia) saiu da escala: o que era M virou T ---------- */
function rcMigrarM() {
  if (db.setting('rafaMmig', false)) return;
  db.all('tempo_rafa_days').filter(r => r.who === 'M').forEach(r => db.update('tempo_rafa_days', r.id, { who: 'T' }, true));
  db.setSetting('rafaMmig', true);
}

/* ---------- o que precisa acontecer num dia (rotina + compromissos) ---------- */
const rcItemVale = (it, dia) => (!it.desde || it.desde <= dia) && (!it.ate || dia <= it.ate) && (it.dias || []).includes(rcWd(dia));
const rcAltDoDia = (dia) => rcRotina().alt.find(a => a.ini && a.fim && a.ini <= dia && dia <= a.fim) || null;
function rcItensDoDia(dia) {
  const r = rcRotina(), a = rcAltDoDia(dia);
  const itens = !a ? r.base : a.modo === 'paralelo' ? [...r.base, ...(a.itens || [])] : (a.itens || []);
  return itens.filter(it => rcItemVale(it, dia));
}
function rcDemandas(dia) {
  const ov = db.setting('rafaQuemDia', {}) || {}; const out = [];
  rcItensDoDia(dia).forEach(it => out.push({ id: it.id, fonte: 'r', titulo: it.titulo || 'Rotina', ini: rcHora(it.ini), fim: rcHora(it.fim), quem: (ov[dia + '|' + it.id] !== undefined ? ov[dia + '|' + it.id] : it.quem) || '', precisa: it.precisa !== false, modo: it.modo || 'pres', tipo: 'rotina' }));
  rcComps().filter(c => c.dia === dia).forEach(c => out.push({ id: c.id, fonte: 'c', titulo: c.titulo || 'Compromisso', ini: rcHora(c.ini), fim: rcHora(c.fim), quem: c.quem || '', precisa: c.precisa !== false, modo: c.modo || 'pres', tipo: c.tipo || 'outro' }));
  return out.filter(d => d.ini != null && d.fim != null && d.fim > d.ini).sort((a, b) => a.ini - b.ini || a.fim - b.fim);
}
const rcMargem = (a, b) => (a.modo === 'online' || b.modo === 'online') ? 10 : 30;
/* Choques: a mesma pessoa em dois compromissos com menos de 30 min entre eles (10 min se um dos dois é online). */
function rcChoques(dia, lista) {
  const ds = (lista || rcDemandas(dia)).filter(d => d.quem); const por = {}; const out = [];
  ds.forEach(d => (por[d.quem] = por[d.quem] || []).push(d));
  Object.entries(por).forEach(([quem, l]) => { l.sort((a, b) => a.ini - b.ini); for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i]; if (a.fonte === 'r' && b.fonte === 'r') continue;   /* dois itens da rotina: já foram pensados com a distância certa */ const m = rcMargem(a, b); if ((b.ini - a.fim) * 60 < m - 1e-6) out.push({ quem, a, b, margem: m, sobrepoe: b.ini < a.fim }); } });
  return out;
}
const rcChoqueTxt = (c) => `${rcNome(c.quem) || 'Alguém'}: "${c.a.titulo}" (${rcFh(c.a.ini)}–${rcFh(c.a.fim)}) e "${c.b.titulo}" (${rcFh(c.b.ini)}–${rcFh(c.b.fim)}) ${c.sobrepoe ? 'se sobrepõem' : `têm menos de ${c.margem} min entre eles`}`;
const rcSemQuem = (dia) => rcDemandas(dia).filter(d => d.precisa && !d.quem);

/* Números do mês: horas por lado (Tulio+Adélia+Alice × Amanda+Buba+Fernanda+Niegile+…), dias com algo de cada lado, o que está sem responsável e choques. */
function rcStatsMes(ym) {
  const [y, m] = ym.split('-').map(Number); const n = new Date(y, m, 0).getDate(); const hoje = ymd(new Date());
  const s = { h: { T: 0, A: 0 }, dias: { T: new Set(), A: new Set() }, semQuem: 0, choques: 0, qtd: 0 };
  for (let d = 1; d <= n; d++) {
    const dia = `${ym}-${String(d).padStart(2, '0')}`; const ds = rcDemandas(dia);
    ds.forEach(x => { s.qtd++; const l = rcLado(x.quem); if (l) { s.h[l] += x.fim - x.ini; s.dias[l].add(dia); } if (x.precisa && !x.quem && dia >= hoje) s.semQuem++; });
    s.choques += rcChoques(dia, ds).length;
  }
  return s;
}
const rcFh1 = (h) => (Math.round(h * 10) / 10).toString().replace('.', ',') + ' h';

/* O que o Tulio tem de fazer entra no Calendário dele (bloco fixo "Rafa: …") */
function rcFixosTulio(dia) {
  return rcDemandas(dia).filter(d => d.quem === 'T').map(d => [d.ini, d.fim, 'Rafa: ' + d.titulo, { grupo: 'rafa-' + d.id, rid: 'rc-' + d.id, ajustado: false, flex: false, real: false, pin: true, rafaCal: true }]);
}

/* ---------- células do mês ---------- */
function rcCelulaCls(iso) {
  const ds = rcDemandas(iso); if (!ds.length) return '';
  return (iso >= ymd(new Date()) && ds.some(d => d.precisa && !d.quem) ? ' rc-sem' : '') + (rcChoques(iso, ds).length ? ' rc-choque' : '');
}
function rcCelulaExtra(iso) {
  const ds = rcDemandas(iso); if (!ds.length) return '';
  const ch = rcChoques(iso, ds);
  const dots = ds.map(d => `<span class="rc-dot${d.precisa && !d.quem ? ' sem' : ''}" style="--c:${d.quem ? rcCor(d.quem) : 'transparent'}" data-tip="${esc(`${rcFh(d.ini)}–${rcFh(d.fim)} ${d.titulo}${d.modo === 'online' ? ' (online)' : ''}\n${d.quem ? rcNome(d.quem) : d.precisa ? 'Sem responsável' : 'Não precisa de ninguém'}`)}"></span>`).join('');
  return `<span class="rc-dots">${dots}${ch.length ? `<span class="rc-ch" data-tip="${esc(ch.map(rcChoqueTxt).join('\n'))}">!</span>` : ''}</span>`;
}

/* ---------- janela do dia: responsáveis ---------- */
const rcQuemOpts = (sel) => `<option value="">Ninguém ainda</option>` + ['T', 'A'].map(l => `<optgroup label="Lado ${RC_LADO[l]}">${rcPessoas().filter(p => p.lado === l).map(p => `<option value="${p.id}"${p.id === sel ? ' selected' : ''}>${esc(p.nome)}</option>`).join('')}</optgroup>`).join('');
function rcDiaHTML(iso) {
  const ds = rcDemandas(iso), ch = rcChoques(iso, ds);
  const linhas = ds.map(d => `<div class="rc-dem"><span class="rc-pt" style="--c:${d.quem ? rcCor(d.quem) : 'var(--line-strong)'}"></span><span class="rc-hr mono">${rcFh(d.ini)}–${rcFh(d.fim)}</span><span class="rc-tt">${esc(d.titulo)}${d.modo === 'online' ? ' <span class="faint">(online)</span>' : ''}</span>${d.precisa ? `<select class="input sm rc-qd" data-fonte="${d.fonte}" data-id="${d.id}" aria-label="Quem leva e busca" data-tip="Quem leva e busca neste compromisso (só neste dia)">${rcQuemOpts(d.quem)}</select>` : '<span class="small muted">não precisa de ninguém</span>'}${d.fonte === 'c' ? `<button type="button" class="btn sm ghost icon" data-act="rc-comp-edit" data-id="${d.id}" data-tip="Editar este compromisso">${icon('edit')}</button>` : ''}</div>`).join('') || '<div class="small muted">Nada marcado neste dia (rotina ou compromisso).</div>';
  return `<div class="field" style="margin-top:12px"><span class="lbl">Quem leva e busca <span class="faint">(a letra acima é só com quem ele dorme)</span></span>
    <div class="rc-dems">${linhas}</div>
    ${ch.length ? `<div class="rc-aviso">${ch.map(c => esc(rcChoqueTxt(c))).join('<br>')}</div>` : ''}
    <button type="button" class="btn sm" data-act="rc-comp-novo" data-day="${iso}" style="align-self:flex-start;margin-top:4px" data-tip="Marca terapia, médico, escola ou outro compromisso do Rafa neste dia">${icon('plus')} Compromisso neste dia</button></div>`;
}
function rcDiaSalvar(iso) {
  const sels = [...document.querySelectorAll('.rc-qd')]; if (!sels.length) return;
  const ov = { ...(db.setting('rafaQuemDia', {}) || {}) }; const comps = rcComps().map(c => ({ ...c })); let mexeu = false;
  sels.forEach(s => { if (s.dataset.fonte === 'r') { ov[iso + '|' + s.dataset.id] = s.value; mexeu = true; } else { const c = comps.find(x => x.id === s.dataset.id); if (c && (c.quem || '') !== s.value) { c.quem = s.value; mexeu = true; } } });
  if (!mexeu) return;
  Object.keys(ov).sort().slice(0, -400).forEach(k => delete ov[k]);
  db.setSetting('rafaQuemDia', ov); db.setSetting('rafaComp', comps);
}

/* ---------- compromissos ---------- */
function rcCompModal(c0) {
  const novo = !c0.id; const c = { tipo: 'terapia', modo: 'pres', precisa: true, quem: '', ini: '08:00', fim: '09:00', dia: ymd(new Date()), titulo: '', obs: '', ...c0 };
  const l = openLayer({ html: `<div class="dh"><h2>${novo ? 'Novo compromisso do Rafa' : 'Compromisso do Rafa'}</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div>
    <div class="db stack" style="gap:10px">
      <div class="field"><label for="rcc-t">Título</label><input id="rcc-t" class="input" value="${esc(c.titulo)}" placeholder="ex.: Fonoaudióloga, consulta, reunião da escola" autocomplete="off"></div>
      <div class="row" style="gap:10px"><div class="field grow"><label for="rcc-tp">Tipo</label><select id="rcc-tp" class="input">${RC_TIPOS.map(([k, n]) => `<option value="${k}"${c.tipo === k ? ' selected' : ''}>${n}</option>`).join('')}</select></div>
        <div class="field grow"><label for="rcc-d">Dia</label><input id="rcc-d" type="date" class="input" value="${c.dia}"></div></div>
      <div class="row" style="gap:10px"><div class="field grow"><label for="rcc-i">Começa</label><input id="rcc-i" type="time" class="input" value="${c.ini}"></div>
        <div class="field grow"><label for="rcc-f">Termina</label><input id="rcc-f" type="time" class="input" value="${c.fim}"></div>
        <div class="field grow"><label for="rcc-m">Como</label><select id="rcc-m" class="input"><option value="pres"${c.modo !== 'online' ? ' selected' : ''}>Presencial</option><option value="online"${c.modo === 'online' ? ' selected' : ''}>Online</option></select></div></div>
      <label class="rc-ck" data-tip="Marcado: alguém precisa levar o Rafa (ele tem de ir). Desmarcado: é só um aviso na agenda."><input id="rcc-p" type="checkbox"${c.precisa !== false ? ' checked' : ''}> Precisa do Rafa</label>
      <div class="field"><label for="rcc-q">Quem leva e busca</label><select id="rcc-q" class="input">${rcQuemOpts(c.quem)}</select></div>
      <div class="field"><label for="rcc-o">Observação</label><input id="rcc-o" class="input" value="${esc(c.obs || '')}" placeholder="endereço, o que levar…" autocomplete="off"></div>
      <div id="rcc-aviso" class="rc-aviso" hidden></div>
    </div>
    <div class="df">${novo ? '' : `<button class="btn ghost" data-rcc="del" data-tip="Apaga este compromisso">Apagar</button><span class="grow"></span>`}<button class="btn" data-act="close-layer">Cancelar</button><button class="btn primary" data-rcc="ok">Salvar</button></div>` });
  const lei = () => ({ ...c, titulo: l.box.querySelector('#rcc-t').value.trim(), tipo: l.box.querySelector('#rcc-tp').value, dia: l.box.querySelector('#rcc-d').value, ini: l.box.querySelector('#rcc-i').value, fim: l.box.querySelector('#rcc-f').value, modo: l.box.querySelector('#rcc-m').value, precisa: l.box.querySelector('#rcc-p').checked, quem: l.box.querySelector('#rcc-q').value, obs: l.box.querySelector('#rcc-o').value.trim() });
  const avisar = () => { const x = lei(); const av = l.box.querySelector('#rcc-aviso'); if (!x.dia || rcHora(x.ini) == null || rcHora(x.fim) == null) { av.hidden = true; return; }
    const outros = rcDemandas(x.dia).filter(d => !(d.fonte === 'c' && d.id === c.id)); const tmp = { id: 'tmp', fonte: 'c', titulo: x.titulo || 'Este compromisso', ini: rcHora(x.ini), fim: rcHora(x.fim), quem: x.quem, modo: x.modo, precisa: x.precisa };
    const ch = x.quem ? rcChoques(x.dia, [...outros, tmp]).filter(k => k.a.id === 'tmp' || k.b.id === 'tmp') : [];
    av.hidden = !ch.length; av.innerHTML = ch.map(k => esc(rcChoqueTxt(k))).join('<br>'); };
  l.box.addEventListener('input', avisar); l.box.addEventListener('change', avisar); avisar();
  setTimeout(() => l.box.querySelector('#rcc-t')?.focus(), 30);
  l.box.addEventListener('click', async (e) => { const b = e.target.closest('[data-rcc]'); if (!b) return;
    if (b.dataset.rcc === 'del') { if (!(await confirmBox({ title: 'Apagar este compromisso?', body: c.titulo, ok: 'Apagar', danger: true }))) return; db.setSetting('rafaComp', rcComps().filter(x => x.id !== c.id)); l.close(); db.emit(); return; }
    const x = lei(); if (!x.titulo) { l.box.querySelector('#rcc-t').focus(); return toast('Dê um título ao compromisso.'); }
    if (!x.dia || rcHora(x.ini) == null || rcHora(x.fim) == null || rcHora(x.fim) <= rcHora(x.ini)) return toast('Confira o dia e os horários (o fim depois do começo).');
    const l2 = rcComps(); db.setSetting('rafaComp', novo ? [...l2, { ...x, id: uid() }] : l2.map(k => k.id === c.id ? { ...k, ...x } : k)); l.close(); db.emit(); });
}
ACTIONS['rc-comp-novo'] = (el) => rcCompModal({ dia: el.dataset.day || ymd(new Date()), ini: el.dataset.ini || '08:00', fim: el.dataset.fim || '09:00', quem: el.dataset.quem || '' });
ACTIONS['rc-comp-edit'] = (el) => { const c = rcComps().find(x => x.id === el.dataset.id); if (c) rcCompModal(c); };

/* ---------- rotina do Rafa (Normal + por período) ---------- */
const rcItemNovo = () => ({ id: uid(), titulo: 'Novo item', dias: [0, 1, 2, 3, 4], ini: '07:30', fim: '08:00', quem: '', precisa: true, modo: 'pres', desde: null, ate: null });
const rcCopia = (o) => JSON.parse(JSON.stringify(o));
function rcRotAbrir() {
  const r = rcRotina(); const hoje = ymd(new Date());
  RC.orig = rcCopia(r); RC.rot = { base: rcCopia(r.base).filter(i => !i.ate || i.ate >= hoje), alt: rcCopia(r.alt) }; RC.aba = '';
  const l = openLayer({ html: `<div class="dh"><h2>Rotina do Rafa</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div>
    <div class="db"><div id="rc-rot-corpo"></div></div>
    <div class="df"><button class="btn" data-act="close-layer">Cancelar</button><button class="btn primary" data-act="rc-rot-salvar" data-tip="Guarda a rotina. Na Normal, a mudança vale de hoje em diante e o passado não muda">Salvar</button></div>`, wide: true });
  rcRotRender();
  return l;
}
function rcRotRender() {
  const box = document.getElementById('rc-rot-corpo'); if (!box || !RC.rot) return;
  const alt = RC.aba ? RC.rot.alt.find(a => a.id === RC.aba) : null; const itens = alt ? (alt.itens = alt.itens || []) : RC.rot.base;
  const abas = `<div class="pl-rot-abas"><div class="seg" role="tablist">${[{ id: '', nome: 'Normal' }, ...RC.rot.alt].map(a => `<button type="button" class="${RC.aba === a.id ? 'on' : ''}" data-act="rc-rot-aba" data-id="${a.id}" data-tip="${esc(a.id ? `${a.nome}: ${a.ini && a.fim ? `${fmtDate(a.ini)} a ${fmtDate(a.fim)}` : 'guardada, sem datas'}` : 'Rotina de sempre: vale nos dias fora dos períodos das outras')}">${esc(a.nome)}</button>`).join('')}</div>
    <button type="button" class="btn sm" data-act="rc-rot-alt-nova" data-tip="Cria uma rotina para um período (ex.: férias), começando com uma cópia da Normal">${icon('plus')} Rotina por período</button></div>`;
  const cab = alt ? `<div class="rc-alt"><input class="input sm" value="${esc(alt.nome)}" data-on="rc-alt-f" data-f="nome" aria-label="Nome da rotina" placeholder="Nome" style="max-width:220px">
    <span class="small muted">de</span><input type="date" class="input sm" value="${alt.ini || ''}" data-on="rc-alt-f" data-f="ini" aria-label="Começa"><span class="small muted">a</span><input type="date" class="input sm" value="${alt.fim || ''}" data-on="rc-alt-f" data-f="fim" aria-label="Termina">
    <div class="seg" role="group" aria-label="Como vale"><button type="button" class="${alt.modo !== 'paralelo' ? 'on' : ''}" data-act="rc-alt-modo" data-m="sobrepoe" data-tip="No período, só esta rotina vale: a Normal para de valer">Sobrepõe a Normal</button><button type="button" class="${alt.modo === 'paralelo' ? 'on' : ''}" data-act="rc-alt-modo" data-m="paralelo" data-tip="No período, esta rotina vale junto com a Normal">Junto com a Normal</button></div>
    <span class="grow"></span><button type="button" class="btn sm ghost" data-act="rc-alt-del" data-tip="Apaga esta rotina por período (a Normal não muda)">Apagar rotina</button></div>` : '';
  const linha = (it, i) => `<div class="rc-rot-l"><input class="input sm" value="${esc(it.titulo)}" data-on="rc-it-f" data-i="${i}" data-f="titulo" aria-label="Item" placeholder="ex.: Levar na escola">
    <span class="rc-dias">${RF_WD.map((n, k) => `<button type="button" class="${(it.dias || []).includes(k) ? 'on' : ''}" data-act="rc-it-dia" data-i="${i}" data-k="${k}" aria-pressed="${(it.dias || []).includes(k)}" data-tip="${n}">${n[0]}</button>`).join('')}</span>
    <input type="time" class="input sm" value="${it.ini}" data-on="rc-it-f" data-i="${i}" data-f="ini" aria-label="Começa"><input type="time" class="input sm" value="${it.fim}" data-on="rc-it-f" data-i="${i}" data-f="fim" aria-label="Termina">
    <select class="input sm" data-on="rc-it-f" data-i="${i}" data-f="quem" aria-label="Quem leva e busca">${rcQuemOpts(it.quem)}</select>
    <select class="input sm" data-on="rc-it-f" data-i="${i}" data-f="modo" aria-label="Como"><option value="pres"${it.modo !== 'online' ? ' selected' : ''}>Presencial</option><option value="online"${it.modo === 'online' ? ' selected' : ''}>Online</option></select>
    <input type="checkbox" ${it.precisa !== false ? 'checked' : ''} data-on="rc-it-f" data-i="${i}" data-f="precisa" aria-label="Precisa de alguém" data-tip="Marcado: precisa de alguém para levar o Rafa">
    <button type="button" class="btn sm ghost icon" data-act="rc-it-del" data-i="${i}" data-tip="Tirar este item da rotina">${icon('x')}</button></div>`;
  box.innerHTML = `${abas}${cab}<div class="rc-rot-cab small muted"><span>Item</span><span>Dias</span><span>Começa</span><span>Termina</span><span>Quem leva e busca</span><span>Como</span><span title="Precisa de alguém">Precisa</span><span></span></div>${itens.map(linha).join('') || '<div class="small muted" style="padding:10px 0">Nenhum item ainda.</div>'}
    <button type="button" class="btn sm" data-act="rc-it-novo" style="margin-top:8px" data-tip="Adiciona um item à rotina (ex.: levar na escola, buscar, terapia fixa)">${icon('plus')} Item</button>
    <div class="small muted" style="margin-top:10px">${alt ? 'Rotina por período: vale só entre as datas, e some quando o período acaba (fica guardada para usar de novo).' : 'Na Normal, a mudança vale de hoje em diante e o passado não muda.'} Cada item aparece no calendário do mês; o que for seu entra também no seu Calendário.</div>`;
}
const rcLista = () => RC.aba ? RC.rot.alt.find(a => a.id === RC.aba)?.itens : RC.rot.base;
ACTIONS['rc-rot-abrir'] = () => rcRotAbrir();
ACTIONS['rc-rot-aba'] = (el) => { RC.aba = el.dataset.id || ''; rcRotRender(); };
ACTIONS['rc-it-novo'] = () => { const l = rcLista(); if (l) { l.push(rcItemNovo()); rcRotRender(); } };
ACTIONS['rc-it-del'] = (el) => { const l = rcLista(); if (l) { l.splice(Number(el.dataset.i), 1); rcRotRender(); } };
ACTIONS['rc-it-dia'] = (el) => { const it = rcLista()?.[Number(el.dataset.i)]; if (!it) return; const k = Number(el.dataset.k); it.dias = (it.dias || []).includes(k) ? it.dias.filter(x => x !== k) : [...(it.dias || []), k].sort(); rcRotRender(); };
CHANGES['rc-it-f'] = (el) => { const it = rcLista()?.[Number(el.dataset.i)]; if (!it) return; const f = el.dataset.f; it[f] = f === 'precisa' ? el.checked : el.value; if (f === 'titulo') it.titulo = it.titulo.trim() || 'Item'; };
CHANGES['rc-alt-f'] = (el) => { const a = RC.rot.alt.find(x => x.id === RC.aba); if (!a) return; a[el.dataset.f] = el.dataset.f === 'nome' ? (el.value.trim() || 'Rotina') : el.value; if (el.dataset.f === 'nome') rcRotRender(); };
ACTIONS['rc-alt-modo'] = (el) => { const a = RC.rot.alt.find(x => x.id === RC.aba); if (a) { a.modo = el.dataset.m; rcRotRender(); } };
ACTIONS['rc-alt-del'] = async () => { const a = RC.rot.alt.find(x => x.id === RC.aba); if (!a) return;
  if (!(await confirmBox({ title: `Apagar "${a.nome}"?`, body: 'Os dias dela voltam para a rotina Normal.', ok: 'Apagar', danger: true }))) return;
  RC.rot.alt = RC.rot.alt.filter(x => x.id !== a.id); RC.aba = ''; rcRotRender(); };
ACTIONS['rc-rot-alt-nova'] = () => {
  const hoje = ymd(new Date());
  const nova = { id: uid(), nome: 'Nova rotina', ini: '', fim: '', modo: 'sobrepoe', itens: RC.rot.base.filter(i => !i.ate || i.ate >= hoje).map(i => ({ ...rcCopia(i), id: uid(), desde: null, ate: null })) };
  RC.rot.alt.push(nova); RC.aba = nova.id; rcRotRender();
  setTimeout(() => document.querySelector('#rc-rot-corpo .rc-alt input')?.select(), 30);
};
const rcCampos = ['titulo', 'dias', 'ini', 'fim', 'quem', 'precisa', 'modo'];
const rcIgual = (a, b) => rcCampos.every(k => JSON.stringify(a[k]) === JSON.stringify(b[k]));
/* Normal: mexer num item vale de hoje em diante (o antigo termina ontem e o novo começa hoje). */
function rcBaseComHistorico(orig, novo, hoje) {
  const ontem = rcAddDias(hoje, -1); const out = [];
  orig.forEach(o => {
    if (o.ate && o.ate < hoje) { out.push(o); return; }                  // já terminado: fica como está
    const n = novo.find(x => x.id === o.id);
    if (!n) { if ((o.desde || '') >= hoje) return; out.push({ ...o, ate: ontem }); return; }   // tirado
    if (rcIgual(o, n)) { out.push(o); return; }
    if ((o.desde || '') >= hoje) { out.push({ ...o, ...n }); return; }  // criado hoje: edita direto
    out.push({ ...o, ate: ontem }); out.push({ ...n, id: uid(), desde: hoje, ate: null });
  });
  novo.filter(n => !orig.some(o => o.id === n.id)).forEach(n => out.push({ ...n, desde: hoje, ate: null }));
  return out;
}
ACTIONS['rc-rot-salvar'] = () => {
  if (!RC.rot) return;
  const ruim = RC.rot.alt.find(a => (a.ini && !a.fim) || (!a.ini && a.fim) || (a.ini && a.fim < a.ini));
  if (ruim) { RC.aba = ruim.id; rcRotRender(); return toast(`"${ruim.nome}": escolha o começo e o fim (o fim depois do começo), ou deixe os dois vazios.`); }
  const hoje = ymd(new Date());
  rcRotSalvar({ base: rcBaseComHistorico(RC.orig.base, RC.rot.base, hoje), alt: RC.rot.alt });
  document.querySelector('[data-act="close-layer"]')?.click(); db.emit(); toast('Rotina do Rafa guardada');
};
const rcRotSalvar = (r) => db.setSetting('rafaRotina', r);

/* ---------- pessoas e cores ---------- */
function rcPessoasSalvar(l) { db.setSetting('rafaPessoas', l); db.emit(); }
CHANGES['rc-pes-cor'] = (el) => rcPessoasSalvar(rcPessoas().map(p => p.id === el.dataset.id ? { ...p, cor: el.value } : p));
CHANGES['rc-pes-nome'] = (el) => { const v = el.value.trim(); if (v) rcPessoasSalvar(rcPessoas().map(p => p.id === el.dataset.id ? { ...p, nome: v } : p)); };
ACTIONS['rc-pes-del'] = async (el) => { const p = rcPessoa(el.dataset.id); if (!p) return;
  if (!(await confirmBox({ title: `Tirar ${p.nome}?`, body: 'Os compromissos dela ficam sem responsável.', ok: 'Tirar', danger: true }))) return;
  rcPessoasSalvar(rcPessoas().filter(x => x.id !== p.id));
  db.setSetting('rafaComp', rcComps().map(c => c.quem === p.id ? { ...c, quem: '' } : c));
  const r = rcRotina(); const lim = (l) => l.map(i => i.quem === p.id ? { ...i, quem: '' } : i); rcRotSalvar({ base: lim(r.base), alt: r.alt.map(a => ({ ...a, itens: lim(a.itens || []) })) }); db.emit(); };
ACTIONS['rc-pes-nova'] = () => {
  const l = openLayer({ html: `<div class="dh"><h2>Outra pessoa</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div>
    <div class="db stack" style="gap:10px"><div class="field"><label for="rp-n">Nome</label><input id="rp-n" class="input" placeholder="ex.: Vizinha, motorista da van" autocomplete="off"></div>
      <div class="row" style="gap:10px"><div class="field grow"><label for="rp-l">Lado</label><select id="rp-l" class="input"><option value="T">Tulio (horas contam como do Tulio · tons frios)</option><option value="A">Amanda (horas contam como da Amanda · tons quentes)</option></select></div>
        <div class="field"><label for="rp-c">Cor</label><input id="rp-c" type="color" class="input" value="#0EA5E9" style="width:64px;padding:2px"></div></div></div>
    <div class="df"><button class="btn" data-act="close-layer">Cancelar</button><button class="btn primary" data-rp="ok">Adicionar</button></div>` });
  const ajusta = () => { const lado = l.box.querySelector('#rp-l').value, c = l.box.querySelector('#rp-c'); if (!c.dataset.mexeu) c.value = lado === 'A' ? '#F59E0B' : '#0EA5E9'; };
  l.box.querySelector('#rp-l').addEventListener('change', ajusta); l.box.querySelector('#rp-c').addEventListener('input', (e) => { e.target.dataset.mexeu = '1'; });
  setTimeout(() => l.box.querySelector('#rp-n')?.focus(), 30);
  l.box.addEventListener('click', (e) => { if (!e.target.closest('[data-rp]')) return; const nome = l.box.querySelector('#rp-n').value.trim(); if (!nome) { l.box.querySelector('#rp-n').focus(); return toast('Escreva o nome.'); }
    rcPessoasSalvar([...rcPessoas(), { id: 'x-' + uid().slice(0, 8), nome, cor: l.box.querySelector('#rp-c').value, lado: l.box.querySelector('#rp-l').value }]); l.close(); });
};

/* ---------- remédios (fixos e de doença; vista da semana, sem marcar a cada dia) ---------- */
const rcRemedios = () => { const l = db.setting('rafaRemedios', []); return Array.isArray(l) ? l : []; };
const rcRemVale = (r, dia) => (!r.ini || r.ini <= dia) && (!r.fim || dia <= r.fim);
function rcRemModal(r0) {
  const novo = !r0.id; const r = { tipo: 'fixo', nome: '', dose: '', horarios: '', ini: ymd(new Date()), fim: '', quem: '', obs: '', ...r0 };
  const l = openLayer({ html: `<div class="dh"><h2>${novo ? 'Novo remédio' : 'Remédio'}</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div>
    <div class="db stack" style="gap:10px">
      <div class="field"><label for="rr-n">Remédio</label><input id="rr-n" class="input" value="${esc(r.nome)}" autocomplete="off"></div>
      <div class="row" style="gap:10px"><div class="field grow"><label for="rr-d">Dose</label><input id="rr-d" class="input" value="${esc(r.dose)}" placeholder="ex.: 5 ml" autocomplete="off"></div><div class="field grow"><label for="rr-h">Horários</label><input id="rr-h" class="input" value="${esc(r.horarios)}" placeholder="ex.: 8h e 20h" autocomplete="off"></div></div>
      <div class="seg" role="group" aria-label="Tipo"><button type="button" class="${r.tipo !== 'doenca' ? 'on' : ''}" data-rr-tipo="fixo" data-tip="Remédio de uso contínuo: vale todo dia até você dar fim">Fixo</button><button type="button" class="${r.tipo === 'doenca' ? 'on' : ''}" data-rr-tipo="doenca" data-tip="Remédio de uma doença: vale só entre o começo e o fim">De doença</button></div>
      <div class="row" style="gap:10px"><div class="field grow"><label for="rr-i">Começa</label><input id="rr-i" type="date" class="input" value="${r.ini || ''}"></div><div class="field grow"><label for="rr-f">Termina <span class="faint">(vazio = sem fim)</span></label><input id="rr-f" type="date" class="input" value="${r.fim || ''}"></div></div>
      <div class="field"><label for="rr-q">Quem dá</label><select id="rr-q" class="input">${rcQuemOpts(r.quem)}</select></div>
      <div class="field"><label for="rr-o">Observação</label><input id="rr-o" class="input" value="${esc(r.obs || '')}" autocomplete="off"></div></div>
    <div class="df">${novo ? '' : `<button class="btn ghost" data-rr="del" data-tip="Apaga este remédio">Apagar</button><span class="grow"></span>`}<button class="btn" data-act="close-layer">Cancelar</button><button class="btn primary" data-rr="ok">Salvar</button></div>` });
  let tipo = r.tipo === 'doenca' ? 'doenca' : 'fixo';
  l.box.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-rr-tipo]'); if (t) { tipo = t.dataset.rrTipo; l.box.querySelectorAll('[data-rr-tipo]').forEach(b => b.classList.toggle('on', b === t)); return; }
    const b = e.target.closest('[data-rr]'); if (!b) return;
    if (b.dataset.rr === 'del') { if (!(await confirmBox({ title: 'Apagar este remédio?', body: r.nome, ok: 'Apagar', danger: true }))) return; db.setSetting('rafaRemedios', rcRemedios().filter(x => x.id !== r.id)); l.close(); db.emit(); return; }
    const x = { tipo, nome: l.box.querySelector('#rr-n').value.trim(), dose: l.box.querySelector('#rr-d').value.trim(), horarios: l.box.querySelector('#rr-h').value.trim(), ini: l.box.querySelector('#rr-i').value, fim: l.box.querySelector('#rr-f').value, quem: l.box.querySelector('#rr-q').value, obs: l.box.querySelector('#rr-o').value.trim() };
    if (!x.nome) { l.box.querySelector('#rr-n').focus(); return toast('Escreva o nome do remédio.'); }
    if (x.tipo === 'doenca' && !x.fim) return toast('Remédio de doença precisa de uma data de fim.');
    if (x.ini && x.fim && x.fim < x.ini) return toast('O fim tem de ser depois do começo.');
    const lst = rcRemedios(); db.setSetting('rafaRemedios', novo ? [...lst, { ...x, id: uid() }] : lst.map(k => k.id === r.id ? { ...k, ...x } : k)); l.close(); db.emit();
  });
  setTimeout(() => l.box.querySelector('#rr-n')?.focus(), 30);
}
ACTIONS['rc-rem-novo'] = () => rcRemModal({});
ACTIONS['rc-rem-edit'] = (el) => { const r = rcRemedios().find(x => x.id === el.dataset.id); if (r) rcRemModal(r); };

/* ---------- ficha do Rafa ---------- */
const RC_FICHA_PAD = ['Nascimento', 'Plano de saúde', 'Escola', 'Pediatra', 'Alergias', 'Tipo sanguíneo', 'Contato de emergência'];
const rcFicha = () => { const l = db.setting('rafaFicha', null); return Array.isArray(l) ? l : RC_FICHA_PAD.map(k => ({ k, v: '' })); };
ACTIONS['rc-ficha'] = () => {
  const dados = rcFicha().map(x => ({ ...x }));
  const linhas = () => dados.map((x, i) => `<div class="rc-fi-l"><input class="input sm" value="${esc(x.k)}" data-fi="k" data-i="${i}" aria-label="Campo"><input class="input sm" value="${esc(x.v)}" data-fi="v" data-i="${i}" aria-label="Valor" placeholder="—"><button type="button" class="btn sm ghost icon" data-fi-del="${i}" data-tip="Tirar este campo">${icon('x')}</button></div>`).join('');
  const l = openLayer({ html: `<div class="dh"><h2>Ficha do Rafa</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div>
    <div class="db"><div id="rc-fi" class="stack" style="gap:6px">${linhas()}</div><button type="button" class="btn sm" data-fi-add style="margin-top:8px" data-tip="Adiciona um campo à ficha">${icon('plus')} Campo</button></div>
    <div class="df"><button class="btn" data-act="close-layer">Cancelar</button><button class="btn primary" data-fi-ok>Salvar</button></div>` });
  const ler = () => l.box.querySelectorAll('#rc-fi .rc-fi-l').forEach((row, i) => { const [k, v] = row.querySelectorAll('input'); if (dados[i]) { dados[i].k = k.value; dados[i].v = v.value; } });
  l.box.addEventListener('click', (e) => {
    if (e.target.closest('[data-fi-add]')) { ler(); dados.push({ k: '', v: '' }); l.box.querySelector('#rc-fi').innerHTML = linhas(); l.box.querySelector('#rc-fi').lastElementChild.querySelector('input').focus(); return; }
    const d = e.target.closest('[data-fi-del]'); if (d) { ler(); dados.splice(Number(d.dataset.fiDel), 1); l.box.querySelector('#rc-fi').innerHTML = linhas(); return; }
    if (e.target.closest('[data-fi-ok]')) { ler(); db.setSetting('rafaFicha', dados.filter(x => x.k.trim()).map(x => ({ k: x.k.trim(), v: x.v.trim() }))); l.close(); db.emit(); }
  });
};

/* ---------- qual melhor horário? ---------- */
ACTIONS['rc-melhor'] = () => {
  const dur = Number(document.getElementById('rc-m-dur').value) / 60, quem = document.getElementById('rc-m-quem').value, online = document.getElementById('rc-m-on').checked;
  const m = (online ? 10 : 30) / 60; const hoje = ymd(new Date()); const agora = new Date().getHours() + new Date().getMinutes() / 60;
  const ach = [];
  for (let i = 0; i < 21 && ach.length < 6; i++) {
    const dia = rcAddDias(hoje, i); if (rcWd(dia) >= 5) continue;
    const ocup = rcDemandas(dia).filter(x => x.quem === quem).map(x => [x.ini, x.fim]);
    if (quem === 'T' && typeof planoFixosDoDia === 'function') { try { planoFixosDoDia(dia).forEach(f => ocup.push([f[0], f[1]])); } catch (e) { /* sem rotina */ } }
    let pegou = 0;
    for (let h = 8; h + dur <= 18 + 1e-6 && pegou < 2; h += 0.5) {
      if (dia === hoje && h < agora + 1) continue;
      if (ocup.some(([a, b]) => h < b + m - 1e-6 && h + dur > a - m + 1e-6)) continue;
      ach.push({ dia, h }); pegou++; h += dur;
    }
  }
  const box = document.getElementById('rc-m-res'); if (!box) return;
  box.innerHTML = ach.length ? ach.map(a => `<div class="row between rc-mel-l"><span>${esc(fmtDate(a.dia))} · ${RF_WD[rcWd(a.dia)]} · ${rcFh(a.h)}–${rcFh(a.h + dur)}</span><button type="button" class="btn sm" data-act="rc-comp-novo" data-day="${a.dia}" data-ini="${rcHM(a.h)}" data-fim="${rcHM(a.h + dur)}" data-quem="${quem}" data-tip="Cria o compromisso neste horário">${icon('plus')} Marcar</button></div>`).join('') : '<div class="small muted">Não achei horário livre nas próximas 3 semanas (8h às 18h, dias úteis).</div>';
};

/* ---------- painéis da tela ---------- */
function rcPaineisHTML(ym) {
  const hoje = ymd(new Date()); const s = rcStatsMes(ym);
  const pes = rcPessoas();
  const pesHTML = ['T', 'A'].map(l => `<div class="rc-lado"><div class="small muted" style="margin-bottom:4px">Lado ${RC_LADO[l]} <span class="faint">· ${l === 'T' ? 'tons frios' : 'tons quentes'}</span></div>${pes.filter(p => p.lado === l).map(p => `<div class="rc-pes"><input type="color" value="${p.cor}" data-on="rc-pes-cor" data-id="${p.id}" aria-label="Cor de ${esc(p.nome)}" data-tip="Cor de ${esc(p.nome)} no calendário"><input class="input sm" value="${esc(p.nome)}" data-on="rc-pes-nome" data-id="${p.id}" aria-label="Nome">${p.id.startsWith('x-') ? `<button type="button" class="btn sm ghost icon" data-act="rc-pes-del" data-id="${p.id}" data-tip="Tirar esta pessoa">${icon('x')}</button>` : ''}</div>`).join('')}</div>`).join('');
  const proximos = rcComps().filter(c => c.dia >= hoje).sort((a, b) => (a.dia + a.ini).localeCompare(b.dia + b.ini)).slice(0, 8);
  const compHTML = proximos.map(c => `<button type="button" class="rc-comp-l" data-act="rc-comp-edit" data-id="${c.id}" data-tip="Editar este compromisso"><span class="rc-pt" style="--c:${c.quem ? rcCor(c.quem) : 'var(--line-strong)'}"></span><span class="mono">${esc(fmtDate(c.dia))} ${c.ini}</span><span class="rc-tt">${esc(c.titulo)}${c.modo === 'online' ? ' <span class="faint">(online)</span>' : ''}</span><span class="small ${c.precisa !== false && !c.quem ? 'rc-alert' : 'muted'}">${c.precisa === false ? 'só aviso' : c.quem ? esc(rcNome(c.quem).split(' (')[0]) : 'sem responsável'}</span></button>`).join('') || '<div class="small muted">Nenhum compromisso marcado daqui para frente.</div>';
  const r = rcRotina(); const emVigor = rcAltDoDia(hoje); const nBase = r.base.filter(i => !i.ate || i.ate >= hoje).length;
  const sem7 = Array.from({ length: 7 }, (_, i) => rcAddDias(hoje, i));
  const rems = rcRemedios();
  const remHTML = rems.map(x => `<button type="button" class="rc-comp-l rc-rem-l" data-act="rc-rem-edit" data-id="${x.id}" data-tip="Editar este remédio"><span class="rc-tt"><b>${esc(x.nome)}</b> ${esc(x.dose)} <span class="faint">${esc(x.horarios)}</span></span><span class="small muted">${x.tipo === 'doenca' ? `até ${esc(fmtDate(x.fim))}` : 'uso contínuo'}${x.quem ? ' · ' + esc(rcNome(x.quem).split(' (')[0]) : ''}</span></button>`).join('') || '<div class="small muted">Nenhum remédio cadastrado.</div>';
  const remSemana = rems.length ? `<div class="rc-sem7">${sem7.map(dia => { const l = rems.filter(x => rcRemVale(x, dia)); return `<div class="rc-d7${dia === hoje ? ' hoje' : ''}" data-tip="${esc(l.length ? l.map(x => `${x.nome} ${x.dose} ${x.horarios}`.trim()).join('\n') : 'Nenhum remédio')}"><span class="small muted">${RF_WD[rcWd(dia)]} ${dia.slice(8)}</span><b>${l.length}</b></div>`; }).join('')}</div>` : '';
  const ficha = rcFicha().filter(x => x.v);
  const fichaHTML = ficha.length ? ficha.map(x => `<div class="row between"><span class="muted">${esc(x.k)}</span><span>${esc(x.v)}</span></div>`).join('') : '<div class="small muted">Ficha vazia: nascimento, plano de saúde, escola, pediatra, alergias…</div>';
  const grid = (a, b) => `<div class="grid2" style="margin-top:14px">${a}${b}</div>`;
  return `
  <div class="panel" style="margin-top:14px"><div class="panel-h"><h3>Responsabilidades do mês</h3><span class="small muted">horas de Tulio, Adélia e Alice contam como do Tulio · as das demais, como da Amanda</span></div><div class="panel-b">
    <div class="rc-kpis">
      <div class="rc-kpi"><span class="small muted">Horas do Tulio</span><b class="mono">${rcFh1(s.h.T)}</b><span class="small muted">${s.dias.T.size} dia(s)</span></div>
      <div class="rc-kpi"><span class="small muted">Horas da Amanda</span><b class="mono">${rcFh1(s.h.A)}</b><span class="small muted">${s.dias.A.size} dia(s)</span></div>
      <div class="rc-kpi${s.semQuem ? ' att' : ''}"><span class="small muted">Sem responsável</span><b class="mono">${s.semQuem}</b><span class="small muted">daqui para frente</span></div>
      <div class="rc-kpi${s.choques ? ' neg' : ''}"><span class="small muted">Choques de horário</span><b class="mono">${s.choques}</b><span class="small muted">margem de 30 min</span></div>
    </div></div></div>
  ${grid(`<div class="panel"><div class="panel-h"><h3>Compromissos</h3><span class="grow"></span><button class="btn sm" data-act="rc-comp-novo" data-tip="Marca terapia, médico, escola ou outro compromisso do Rafa">${icon('plus')} Compromisso</button></div><div class="panel-b stack" style="gap:2px">${compHTML}</div></div>`,
    `<div class="panel"><div class="panel-h"><h3>Rotina do Rafa</h3><span class="grow"></span><button class="btn sm" data-act="rc-rot-abrir" data-tip="Itens fixos da semana (escola, terapias…), com rotina Normal e rotinas por período">Editar rotina</button></div><div class="panel-b"><div class="row between"><span>Normal</span><span class="mono">${nBase} item(ns)</span></div>${r.alt.map(a => `<div class="row between"><span>${esc(a.nome)}${emVigor?.id === a.id ? ' <span class="small" style="color:var(--pos)">em vigor hoje</span>' : ''}</span><span class="small muted">${a.ini && a.fim ? `${esc(fmtDate(a.ini))} a ${esc(fmtDate(a.fim))}` : 'guardada'} · ${a.modo === 'paralelo' ? 'junto' : 'sobrepõe'}</span></div>`).join('')}<div class="small muted" style="margin-top:8px">${nBase || r.alt.length ? '' : 'Ainda sem itens. '}O que tem responsável aparece nos dias do calendário; o que é seu entra no seu Calendário.</div></div></div>`)}
  ${grid(`<div class="panel"><div class="panel-h"><h3>Remédios</h3><span class="grow"></span><button class="btn sm" data-act="rc-rem-novo" data-tip="Cadastra um remédio fixo ou de doença">${icon('plus')} Remédio</button></div><div class="panel-b stack" style="gap:2px">${remHTML}${remSemana}</div></div>`,
    `<div class="panel"><div class="panel-h"><h3>Ficha do Rafa</h3><span class="grow"></span><button class="btn sm" data-act="rc-ficha" data-tip="Edita os dados do Rafa (plano, escola, pediatra, alergias…)">Editar ficha</button></div><div class="panel-b stack" style="gap:4px">${fichaHTML}</div></div>`)}
  ${grid(`<div class="panel"><div class="panel-h"><h3>Qual melhor horário?</h3><span class="small muted">acha vaga para um compromisso novo</span></div><div class="panel-b stack" style="gap:10px">
      <div class="row" style="gap:8px;flex-wrap:wrap;align-items:center"><select id="rc-m-dur" class="input sm" aria-label="Duração"><option value="30">30 min</option><option value="45">45 min</option><option value="60" selected>1 h</option><option value="90">1 h 30</option><option value="120">2 h</option></select>
        <select id="rc-m-quem" class="input sm" aria-label="Quem vai">${rcPessoas().map(p => `<option value="${p.id}">${esc(p.nome.split(' (')[0])}</option>`).join('')}</select>
        <label class="rc-ck"><input id="rc-m-on" type="checkbox"> Online</label><button class="btn sm primary" data-act="rc-melhor" data-tip="Procura nas próximas 3 semanas (8h às 18h, dias úteis) um horário livre para essa pessoa, com a margem de choque">Sugerir</button></div>
      <div id="rc-m-res" class="stack" style="gap:4px"></div></div></div>`,
    `<div class="panel"><div class="panel-h"><h3>Pessoas e cores</h3><span class="grow"></span><button class="btn sm" data-act="rc-pes-nova" data-tip="Cadastra outra pessoa que leva ou busca o Rafa">${icon('plus')} Outro</button></div><div class="panel-b rc-pes-grid">${pesHTML}</div></div>`)}`;
}

/* ---------- tela própria: Calendário do Rafa (menu Filho) ---------- */
ACTIONS['rc-dia'] = (el) => {
  const iso = el.dataset.day; const [y, m, d] = iso.split('-').map(Number);
  openLayer({ html: `<div class="dh"><h2>${esc(`${RF_WD[rafaWd(y, m, d)]}, ${d} de ${RF_MES[m - 1]} de ${y}`)}</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div>
    <div class="db"><div class="small muted">Dorme com: <b>${esc(RF_NOME[rafaQuem(iso)] || 'sem marcação')}</b> <span class="faint">(muda em Dias de Rafa)</span></div>${rcDiaHTML(iso)}</div>
    <div class="df"><button class="btn" data-act="close-layer">Cancelar</button><button class="btn primary" data-act="rc-dia-salvar" data-day="${iso}">Salvar</button></div>` });
};
ACTIONS['rc-dia-salvar'] = (el) => { rcDiaSalvar(el.dataset.day); document.querySelector('[data-act="close-layer"]')?.click(); db.emit(); };
VIEWS.rafacal = () => {
  if (typeof rcMigrarM === 'function') rcMigrarM();
  const ym = RF.ym || ymd(new Date()).slice(0, 7); RF.ym = ym;
  const [y, m] = ym.split('-').map(Number); const total = new Date(y, m, 0).getDate(); const hoje = ymd(new Date());
  const first = new Date(y, m - 1, 1), last = new Date(y, m - 1, total);
  const start = new Date(first); start.setDate(first.getDate() - rafaWd(y, m, 1));
  const end = new Date(last); end.setDate(last.getDate() + (6 - rafaWd(y, m, total)));
  const rows = [];
  for (let cur = new Date(start); cur <= end;) { const w = []; for (let i = 0; i < 7; i++) { w.push(new Date(cur)); cur.setDate(cur.getDate() + 1); } rows.push(w); }
  const cel = (dt) => {
    const iso = ymd(dt), ds = rcDemandas(iso), ch = rcChoques(iso, ds); const who = rafaQuem(iso) === 'M' ? 'T' : rafaQuem(iso);
    const sem = iso >= hoje && ds.some(x => x.precisa && !x.quem);
    const evs = ds.slice(0, 4).map(x => `<span class="rc-ev" data-tip="${esc(`${rcFh(x.ini)}–${rcFh(x.fim)} ${x.titulo}${x.modo === 'online' ? ' (online)' : ''}\n${x.quem ? rcNome(x.quem) : x.precisa ? 'Sem responsável' : 'Não precisa de ninguém'}`)}"><i class="rc-dot${x.precisa && !x.quem ? ' sem' : ''}" style="--c:${x.quem ? rcCor(x.quem) : 'transparent'}"></i><span>${rcFh(x.ini)} ${esc(x.titulo)}</span></span>`).join('') + (ds.length > 4 ? `<span class="small muted">+${ds.length - 4}</span>` : '');
    return `<button type="button" class="rf-cell rf-none${dt.getMonth() === m - 1 ? '' : ' rf-off'}${rafaWd(dt.getFullYear(), dt.getMonth() + 1, dt.getDate()) >= 5 ? ' rf-we' : ''}${sem ? ' rc-sem' : ''}${ch.length ? ' rc-choque' : ''}" data-act="rc-dia" data-day="${iso}" data-tip="Quem leva e busca neste dia; compromissos"><span class="rf-top"><span class="rf-n">${dt.getDate()}</span>${who ? `<span class="rc-dorme rc-d-${who}" data-tip="Dorme com ${esc(RF_NOME[who] || '')}">${who === 'X' ? 'T/A' : who}</span>` : ''}${ch.length ? `<span class="rc-ch" data-tip="${esc(ch.map(rcChoqueTxt).join('\n'))}">!</span>` : ''}</span>${evs}</button>`;
  };
  const sumSem = (w) => { let t = 0, a = 0; w.forEach(dt => rcDemandas(ymd(dt)).forEach(x => { const l = rcLado(x.quem); if (l === 'T') t += x.fim - x.ini; else if (l === 'A') a += x.fim - x.ini; })); return t || a ? `<span class="rf-t" data-tip="Horas do Tulio na semana">${rcFh1(t)}</span> <span class="rf-a" data-tip="Horas da Amanda na semana">${rcFh1(a)}</span>` : '<span class="faint">—</span>'; };
  const mesTitulo = `${RF_MES[m - 1][0].toUpperCase()}${RF_MES[m - 1].slice(1)} de ${y}`;
  return { title: 'Calendário do Rafa', html: `
  <div class="row" style="gap:8px;align-items:center;margin-bottom:14px;flex-wrap:wrap"><span class="grow"></span>
    <button class="btn sm ghost" data-act="rafa-nav" data-d="-1" data-tip="Mês anterior">‹</button><button class="btn sm ghost" data-act="rafa-today" data-tip="Voltar para este mês">Hoje</button><button class="btn sm ghost" data-act="rafa-nav" data-d="1" data-tip="Próximo mês">›</button></div>
  <div class="panel"><div class="panel-b">
    <div class="row between" style="margin-bottom:10px;flex-wrap:wrap;gap:8px"><b>${mesTitulo}</b><span class="small muted">bolinha = quem leva e busca (cor da pessoa) · letra = com quem ele dorme · amarelo = falta responsável · vermelho = choque de horário · clique num dia para escolher os responsáveis</span></div>
    <div class="rf-head">${RF_WD.map(d => `<div>${d}</div>`).join('')}<div>Horas</div></div>
    ${rows.map(w => `<div class="rf-row">${w.map(cel).join('')}<div class="rf-sum">${sumSem(w)}</div></div>`).join('')}
  </div></div>${rcPaineisHTML(ym)}` };
};
