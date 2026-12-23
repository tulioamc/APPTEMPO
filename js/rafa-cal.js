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
  { id: 'AD', nome: 'Adélia (mãe do Tulio)', cor: '#14B8A6', lado: 'T' },
  { id: 'AL', nome: 'Alice', cor: '#3B82F6', lado: 'T' },
  { id: 'A', nome: 'Amanda', cor: '#FF3976', lado: 'A' },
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
/* "Quem dormiu com ele": quem dormiu com o Rafa na noite anterior (Dias de Rafa) leva de manhã. T/A = troca no dia não decide sozinho. */
const RC_DORME = '@dorme';
function rcQuemDormiu(dia) { const w = typeof rafaQuem === 'function' ? rafaQuem(rcAddDias(dia, -1)) : null; return w === 'M' ? 'T' : (w === 'T' || w === 'A') ? w : ''; }
const rcQuemReal = (q, dia) => q === RC_DORME ? rcQuemDormiu(dia) : q;
const rcItemVale = (it, dia) => (!it.desde || it.desde <= dia) && (!it.ate || dia <= it.ate) && (it.dias || []).includes(rcWd(dia));
const rcAltDoDia = (dia) => rcRotina().alt.find(a => a.ini && a.fim && a.ini <= dia && dia <= a.fim) || null;
function rcItensDoDia(dia) {
  const r = rcRotina(), a = rcAltDoDia(dia);
  const itens = !a ? r.base : a.modo === 'paralelo' ? [...r.base, ...(a.itens || [])] : (a.itens || []);
  const planos = itens.flatMap(it => Array.isArray(it.periodos)
    ? it.periodos.map(p => ({ ...it, ...p, id: p.id, titulo: it.titulo || p.titulo, periodos: undefined }))
    : [it]);
  const ocultos = db.setting('rafaRotOcultos', {}) || {};
  return planos.filter(it => rcItemVale(it, dia) && !ocultos[dia + '|' + it.id]);
}
function rcDemandas(dia) {
  const ov = db.setting('rafaQuemDia', {}) || {}; const out = [];
  const ovh = db.setting('rafaRotDia', {}) || {};   /* horário mudado só num dia: { 'dia|id': { ini, fim } } */
  rcItensDoDia(dia).forEach(it => {
    const h = ovh[dia + '|' + it.id] || {};
    /* Quando há registro da noite anterior, ele decide local/cor/horário. Se não houver (ex.: domingo),
       usa a casa padrão preservada no período, sem deixar o bloco sem cor. */
    const dormiu = rcQuemDormiu(dia) || it.fallbackLado || '';
    const pd = (it.porDormiu && it.porDormiu[dormiu]) || {};
    out.push({
      id: it.id, fonte: 'r', titulo: pd.titulo || it.titulo || 'Rotina',
      ini: rcHora(h.ini || pd.ini || it.ini), fim: rcHora(h.fim || pd.fim || it.fim),
      cor: it.porDormiu && dormiu ? rcCor(dormiu) : null,
      mudouHora: !!(h.ini || h.fim), dorme: it.quem === RC_DORME,
      quem: rcQuemReal((ov[dia + '|' + it.id] !== undefined ? ov[dia + '|' + it.id] : it.quem) || '', dia),
      precisa: it.precisa !== false, modo: it.modo || 'pres', tipo: 'rotina'
    });
  });
  rcComps().filter(c => c.dia === dia).forEach(c => out.push({ id: c.id, fonte: 'c', titulo: c.titulo || 'Compromisso', ini: rcHora(c.ini), fim: rcHora(c.fim), diaTodo: !!c.diaTodo || (rcHora(c.ini) <= 0.01 && rcHora(c.fim) >= 23.98), quem: c.quem || '', precisa: c.precisa !== false, modo: c.modo || 'pres', tipo: c.tipo || 'outro' }));
  /* Almoço automático: do fim da escola (e da busca logo depois) até a próxima atividade, no máximo até 14h.
     Quem dá é quem leva para a atividade seguinte; trocar na janela do dia vale só naquele dia (horário também). */
  const esc = out.filter(d => d.fonte === 'r' && /escola/i.test(d.titulo) && !/integral/i.test(d.titulo) && !d.precisa).sort((a, b) => b.fim - a.fim)[0];
  if (esc && !out.some(d => /almo[cç]o/i.test(d.titulo))) {
    let ini = esc.fim; out.filter(d => d !== esc && d.ini >= esc.fim - 1e-6 && d.ini <= esc.fim + 0.5).forEach(d => { ini = Math.max(ini, d.fim); });
    const prox = out.filter(d => d !== esc && d.ini >= ini - 1e-6).sort((a, b) => a.ini - b.ini)[0];
    const fim = prox && prox.ini <= 14 ? prox.ini : 14;
    if (fim - ini >= 0.25) {
      const k = dia + '|almoco'; const h = ovh[k] || {}; const q = ov[k] !== undefined ? ov[k] : (prox?.quem || out.filter(d => d.fim <= ini + 1e-6 && d.quem).sort((a, b) => b.fim - a.fim)[0]?.quem || '');
      out.push({ id: 'almoco', fonte: 'r', titulo: 'Almoço', ini: h.ini ? rcHora(h.ini) : ini, fim: h.fim ? rcHora(h.fim) : fim, mudouHora: !!(h.ini || h.fim), quem: q, precisa: true, modo: 'pres', tipo: 'rotina', auto: true });
    }
  }
  out.forEach(d => { d.dia = dia; });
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
/* Responsável não é obrigatório antes: só depois que o horário passa sem ninguém marcado é que pede para dizer quem foi. */
function rcPassou(d) { const hoje = ymd(new Date()); if (d.dia < hoje) return true; if (d.dia > hoje) return false; const n = new Date(); return d.fim <= n.getHours() + n.getMinutes() / 60; }
const rcFalta = (d) => d.precisa && !d.quem && rcPassou(d);
const rcSemQuem = (dia) => rcDemandas(dia).filter(rcFalta);

/* Números do mês: horas por lado (Tulio+Adélia+Alice × Amanda+Buba+Fernanda+Niegile+…), dias com algo de cada lado, o que está sem responsável e choques. */
function rcStatsMes(ym) {
  const [y, m] = ym.split('-').map(Number); const n = new Date(y, m, 0).getDate(); const hoje = ymd(new Date());
  const s = { h: { T: 0, A: 0 }, dias: { T: new Set(), A: new Set() }, semQuem: 0, semQuemL: [], choques: 0, qtd: 0 };
  for (let d = 1; d <= n; d++) {
    const dia = `${ym}-${String(d).padStart(2, '0')}`; const ds = rcDemandas(dia);
    ds.forEach(x => { s.qtd++; const l = rcLado(x.quem); if (l) { s.h[l] += x.fim - x.ini; s.dias[l].add(dia); } if (rcFalta(x)) { s.semQuem++; s.semQuemL.push(x); } });
    s.choques += rcChoques(dia, ds).length;
  }
  return s;
}
const rcFh1 = (h) => { const t = Math.round(h * 60), H = Math.floor(t / 60), M = t % 60; return M ? `${H}h${String(M).padStart(2, '0')}min` : `${H}h`; };   /* 1h30min, não 1,5 h */

/* O que o Tulio tem de fazer entra no Calendário dele (bloco fixo "Rafa: …") */
function rcFixosTulio(dia) {
  /* Itens "quem dormiu leva" que caíram no Tulio entram também (ex.: Fabi/Sarah (AT) · casa do Túlio), menos os que a rotina pessoal dele já tem no mesmo horário com o Rafa no nome (ex.: Levar o Rafa à escola). */
  const minhas = typeof planoRotinaDoDia === 'function' ? planoRotinaDoDia(dia).filter(r => planoRegraVale(r, dia) && /rafa/i.test(r.nome || '')).map(r => [Number(r.ini), Number(r.fim)]) : [];
  const jaTem = (d) => /levar|buscar|escola|acordar/i.test(d.titulo) || minhas.some(([a, b]) => Math.min(b, d.fim) - Math.max(a, d.ini) > 0.01);
  return rcDemandas(dia).filter(d => d.quem === 'T' && !d.auto && (!d.dorme || !jaTem(d))).map(d => [d.ini, d.fim, 'Rafa: ' + d.titulo, { grupo: 'rafa-' + d.id, rid: 'rc-' + d.id, ajustado: false, flex: false, real: false, pin: true, rafaCal: true }]);
}

/* Compromissos do Rafa (não rotina) com outra pessoa: aparecem no Calendário do Tulio, sem ocupar o horário dele. */
function rcEventosTulio(dia) {
  return rcDemandas(dia).filter(d => d.fonte === 'c' && d.quem !== 'T').map(d => ({ id: 'rc-' + d.id, ini: d.ini, fim: d.fim, titulo: `Rafa: ${d.titulo}${d.quem ? ' (' + rcNome(d.quem).split(' (')[0] + ')' : ''}`, origem: 'rafa', diaTodo: !!d.diaTodo, ocupa: false, cor: d.quem ? rcCor(d.quem) : null, corTx: d.quem ? rcTextoSobre(rcCor(d.quem)) : null, quemNome: d.quem ? rcNome(d.quem) : '' }));
}
/* ---------- células do mês ---------- */
function rcCelulaCls(iso) {
  const ds = rcDemandas(iso); if (!ds.length) return '';
  return (ds.some(rcFalta) ? ' rc-sem' : '') + (rcChoques(iso, ds).length ? ' rc-choque' : '');
}

/* ---------- janela do dia: responsáveis ---------- */
const rcQuemOpts = (sel, comDorme) => `<option value="">Ninguém ainda</option>` + (comDorme ? `<option value="${RC_DORME}"${sel === RC_DORME ? ' selected' : ''}>Quem dormiu com ele (Dias de Rafa)</option>` : '') + ['T', 'A'].map(l => `<optgroup label="Lado ${RC_LADO[l]}">${rcPessoas().filter(p => p.lado === l).map(p => `<option value="${p.id}"${p.id === sel ? ' selected' : ''}>${esc(p.nome)}</option>`).join('')}</optgroup>`).join('');
function rcFeriado(iso) {
  if (typeof feriadosDoAno !== 'function') return null;
  const ano = Number(String(iso).slice(0, 4));
  return feriadosDoAno(ano).find(f => f.data === iso) || null;
}
function rcDiaHTML(iso) {
  const feriado = rcFeriado(iso);
  const ds = rcDemandas(iso), ch = rcChoques(iso, ds);
  const linhas = ds.map(d => `<div class="rc-dbl" style="${rcBlocoEstilo(d)}" data-fonte="${d.fonte}" data-id="${d.id}" data-tip="Toque para mudar o horário só neste dia"><div class="rc-l1"><b>${esc(d.titulo)}</b><span class="rc-hi">${d.diaTodo ? '' : rcFh(d.ini) + '–' + rcFh(d.fim)}${d.modo === 'online' ? ' · online' : ''}${d.mudouHora ? ' · só hoje' : ''}</span></div><div class="rc-dbl-h" hidden><input type="text" inputmode="numeric" maxlength="5" placeholder="00:00" autocomplete="off" class="rc-dh hora" data-f="ini" value="${rcHM(d.ini)}" aria-label="Começa"><span>às</span><input type="text" inputmode="numeric" maxlength="5" placeholder="00:00" autocomplete="off" class="rc-dh hora" data-f="fim" value="${rcHM(d.fim)}" aria-label="Termina"><span class="small">só neste dia</span></div><div class="rc-dbl-q">${d.precisa ? `<select class="rc-qd${d.quem ? '' : ' vazio'}" data-fonte="${d.fonte}" data-id="${d.id}" aria-label="Quem leva e busca" data-tip="Quem leva e busca neste compromisso (só neste dia)">${rcQuemOpts(d.quem)}</select>` : ''}${d.fonte === 'c' ? `<button type="button" class="rc-dbl-ed" data-act="rc-comp-edit" data-id="${d.id}" aria-label="Editar compromisso" data-tip="Editar este compromisso">${icon('edit')}</button>` : !d.auto ? `<button type="button" class="rc-dbl-ed rc-dbl-del" data-act="rc-ocorrencia-apagar" data-day="${iso}" data-id="${d.id}" aria-label="Apagar somente neste dia" data-tip="Apagar somente esta ocorrência; a rotina continua nos outros dias">${icon('trash')}</button>` : ''}</div></div>`).join('') || '<div class="small muted">Nada marcado neste dia (rotina ou compromisso).</div>';
  return `<div class="field" style="margin-top:12px"><span class="lbl">Quem leva e busca <span class="faint">(a letra acima é só com quem ele dorme)</span></span>
    ${feriado ? `<span class="pl-mc-tag fer rc-feriado-dia" data-tip="${esc(feriado.nome)}">Feriado municipal · ${esc(feriado.nome)}</span>` : ''}
    <div class="rc-dems">${linhas}</div>
    ${ch.length ? `<div class="rc-aviso">${ch.map(c => esc(rcChoqueTxt(c))).join('<br>')}</div>` : ''}
    <button type="button" class="btn sm" data-act="rc-comp-novo" data-day="${iso}" style="align-self:flex-start;margin-top:4px" data-tip="Marca terapia, médico, escola ou outro compromisso do Rafa neste dia">${icon('plus')} Compromisso neste dia</button></div>`;
}
function rcDiaSalvar(iso) {
  const sels = [...document.querySelectorAll('.rc-qd')]; if (!sels.length && !document.querySelector('.rc-dbl')) return;
  const ov = { ...(db.setting('rafaQuemDia', {}) || {}) }; const comps = rcComps().map(c => ({ ...c })); let mexeu = false;
  sels.forEach(s => { if (s.dataset.fonte === 'r') { ov[iso + '|' + s.dataset.id] = s.value; mexeu = true; } else { const c = comps.find(x => x.id === s.dataset.id); if (c && (c.quem || '') !== s.value) { c.quem = s.value; mexeu = true; } } });
  /* horário mudado na janela do dia: rotina vale só neste dia; compromisso (que já é de um dia só) muda direto */
  const ovh = { ...(db.setting('rafaRotDia', {}) || {}) }; let mexeuH = false;
  document.querySelectorAll('.rc-dbl').forEach(bl => { const ini = bl.querySelector('.rc-dh[data-f="ini"]')?.value, fim = bl.querySelector('.rc-dh[data-f="fim"]')?.value; if (!ini || !fim || fim <= ini) return;
    const d = rcDemandas(iso).find(x => x.id === bl.dataset.id && x.fonte === bl.dataset.fonte); if (!d || (rcHM(d.ini) === ini && rcHM(d.fim) === fim)) return;
    if (bl.dataset.fonte === 'r') { ovh[iso + '|' + bl.dataset.id] = { ini, fim }; mexeuH = true; } else { const c = comps.find(x => x.id === bl.dataset.id); if (c) { c.ini = ini; c.fim = fim; mexeu = true; } } });
  if (mexeuH) db.setSetting('rafaRotDia', ovh);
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
        <div class="field grow"><label for="rcc-d">Dia</label>${dataCurtaHTML(c.dia, 'id="rcc-d"', { label: 'Dia' })}</div></div>
      <div class="row" style="gap:10px"><div class="field grow" data-rcc-h><label for="rcc-i">Começa</label><input id="rcc-i" type="text" inputmode="numeric" maxlength="5" placeholder="00:00" autocomplete="off" class="input hora" value="${c.ini}"></div>
        <div class="field grow" data-rcc-h><label for="rcc-f">Termina</label><input id="rcc-f" type="text" inputmode="numeric" maxlength="5" placeholder="00:00" autocomplete="off" class="input hora" value="${c.fim}"></div>
        <div class="field grow"><label for="rcc-m">Como</label><select id="rcc-m" class="input"><option value="pres"${c.modo !== 'online' ? ' selected' : ''}>Presencial</option><option value="online"${c.modo === 'online' ? ' selected' : ''}>Online</option></select></div></div>
      <label class="rc-ck" data-tip="Marcado: o compromisso vale o dia inteiro, sem hora. Na agenda aparece só o título."><input id="rcc-dt" type="checkbox"${c.diaTodo ? ' checked' : ''}> Dia todo</label>
      <label class="rc-ck" data-tip="Marcado: alguém precisa levar o Rafa (ele tem de ir). Desmarcado: é só um aviso na agenda."><input id="rcc-p" type="checkbox"${c.precisa !== false ? ' checked' : ''}> Precisa do Rafa</label>
      <div class="field"><label for="rcc-q">Quem leva e busca</label><select id="rcc-q" class="input">${rcQuemOpts(c.quem)}</select></div>
      <div class="field"><label for="rcc-o">Observação</label><input id="rcc-o" class="input" value="${esc(c.obs || '')}" placeholder="endereço, o que levar…" autocomplete="off"></div>
      <div id="rcc-aviso" class="rc-aviso" hidden></div>
    </div>
    <div class="df">${novo ? '' : `<button class="btn ghost" data-rcc="del" data-tip="Apaga este compromisso">Apagar</button><span class="grow"></span>`}<button class="btn" data-act="close-layer">Cancelar</button><button class="btn primary" data-rcc="ok">Salvar</button></div>` });
  const lei = () => ({ ...c, diaTodo: l.box.querySelector('#rcc-dt').checked, titulo: l.box.querySelector('#rcc-t').value.trim(), tipo: l.box.querySelector('#rcc-tp').value, dia: l.box.querySelector('#rcc-d').value, ini: l.box.querySelector('#rcc-i').value, fim: l.box.querySelector('#rcc-f').value, modo: l.box.querySelector('#rcc-m').value, precisa: l.box.querySelector('#rcc-p').checked, quem: l.box.querySelector('#rcc-q').value, obs: l.box.querySelector('#rcc-o').value.trim() });
  const avisar = () => { const x = lei(); const av = l.box.querySelector('#rcc-aviso'); if (!x.dia || rcHora(x.ini) == null || rcHora(x.fim) == null) { av.hidden = true; return; }
    const outros = rcDemandas(x.dia).filter(d => !(d.fonte === 'c' && d.id === c.id)); const tmp = { id: 'tmp', fonte: 'c', titulo: x.titulo || 'Este compromisso', ini: rcHora(x.ini), fim: rcHora(x.fim), quem: x.quem, modo: x.modo, precisa: x.precisa };
    const ch = x.quem ? rcChoques(x.dia, [...outros, tmp]).filter(k => k.a.id === 'tmp' || k.b.id === 'tmp') : [];
    av.hidden = !ch.length; av.innerHTML = ch.map(k => esc(rcChoqueTxt(k))).join('<br>'); };
  const verH = () => { const dt = l.box.querySelector('#rcc-dt').checked; l.box.querySelectorAll('[data-rcc-h]').forEach(f => { f.hidden = dt; }); };
  l.box.addEventListener('input', avisar); l.box.addEventListener('change', () => { verH(); avisar(); }); verH(); avisar();
  setTimeout(() => l.box.querySelector('#rcc-t')?.focus(), 30);
  let feito = false;   /* um clique a mais em Salvar/Apagar não cria nem apaga de novo */
  l.box.addEventListener('click', async (e) => { const b = e.target.closest('[data-rcc]'); if (!b || feito) return;
    if (b.dataset.rcc === 'del') { if (!(await confirmBox({ title: 'Apagar este compromisso?', body: c.titulo, ok: 'Apagar', danger: true })) || feito) return; feito = true; db.setSetting('rafaComp', rcComps().filter(x => x.id !== c.id)); l.close(); db.emit(); return; }
    const x = lei(); if (!x.titulo) { l.box.querySelector('#rcc-t').focus(); return toast('Dê um título ao compromisso.'); }
    if (x.diaTodo) { x.ini = '00:00'; x.fim = '23:59'; }
    if (!x.dia || rcHora(x.ini) == null || rcHora(x.fim) == null || rcHora(x.fim) <= rcHora(x.ini)) return toast('Confira o dia e os horários (o fim depois do começo).');
    feito = true; const l2 = rcComps(); db.setSetting('rafaComp', novo ? [...l2, { ...x, id: uid() }] : l2.map(k => k.id === c.id ? { ...k, ...x } : k)); l.close(); db.emit(); });
}
ACTIONS['rc-comp-novo'] = (el) => rcCompModal({ dia: el.dataset.day || ymd(new Date()), ini: el.dataset.ini || '08:00', fim: el.dataset.fim || '09:00', quem: el.dataset.quem || '' });
ACTIONS['rc-comp-edit'] = (el) => { const c = rcComps().find(x => x.id === el.dataset.id); if (c) rcCompModal(c); };

/* ---------- rotina do Rafa (Normal + por período) ---------- */
const rcItemNovo = () => ({ id: uid(), titulo: 'Novo item', dias: [0, 1, 2, 3, 4], ini: '07:30', fim: '08:00', quem: '', precisa: true, modo: 'pres', desde: null, ate: null });
const rcCopia = (o) => JSON.parse(JSON.stringify(o));
function rcRotCarregar() { const r = rcRotina(); const hoje = ymd(new Date()); RC.orig = rcCopia(r); RC.rot = { base: rcCopia(r.base).filter(i => !i.ate || i.ate >= hoje), alt: rcCopia(r.alt) }; if (!RC.abaIni) { RC.abaIni = true; const v = rcAltVigente(); if (v && !RC.aba) RC.aba = v.id; }   /* V3.04.10: ao abrir, aparece a rotina em vigência, não a Normal em stand-by */
  if (RC.aba && !RC.rot.alt.some(a => a.id === RC.aba)) RC.aba = ''; }
const rcAltVigente = () => { const hoje = ymd(new Date()); return rcRotina().alt.find(a => a.ini && a.fim && a.ini <= hoje && hoje <= a.fim) || null; };
/* abas da rotina: a em vigência primeiro, depois a Normal e as outras */
const rcAbasOrdem = (alt) => { const v = rcAltVigente(); const n = { id: '', nome: 'Normal' }; const outras = alt.filter(a => !v || a.id !== v.id); const vig = v ? alt.filter(a => a.id === v.id) : []; return [...vig, n, ...outras]; };
/* Cada mudança na área de edição grava na hora (como a Rotina fixa do seu Calendário). Na Normal vale de hoje em diante. */
function rcRotErro() {
  const ruim = RC.rot.alt.find(a => (a.ini && !a.fim) || (!a.ini && a.fim) || (a.ini && a.fim < a.ini));
  if (ruim) return '"' + ruim.nome + '": escolha o começo e o fim (o fim depois do começo), ou deixe os dois vazios.';
  for (const a of RC.rot.alt) for (const grupo of (a.itens || [])) {
    const ps = Array.isArray(grupo.periodos) ? grupo.periodos : [];
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      if (p.desde && p.ate && p.ate < p.desde) return '"' + grupo.titulo + '": a data final de um período está antes da inicial.';
      if (p.ini && p.fim && p.fim <= p.ini) return '"' + grupo.titulo + '": o horário final deve ser depois do inicial.';
      for (let j = i + 1; j < ps.length; j++) {
        const q = ps[j];
        const datas = (p.desde || '0000-01-01') <= (q.ate || '9999-12-31') && (q.desde || '0000-01-01') <= (p.ate || '9999-12-31');
        const dias = (p.dias || []).some(d => (q.dias || []).includes(d));
        const horas = !p.ini || !p.fim || !q.ini || !q.fim || (p.ini < q.fim && q.ini < p.fim);
        if (datas && dias && horas) return '"' + grupo.titulo + '": dois períodos se sobrepõem em datas, dias e horários.';
      }
    }
  }
  return '';
}
function rcRotMudou() {
  const erro = rcRotErro();
  if (erro) { rcRotRender(); return toast(erro); }
  rcRotSalvar({ base: rcBaseComHistorico(RC.orig.base, RC.rot.base, ymd(new Date())), alt: RC.rot.alt });
  RC.rot = null; db.emit();
}
function rcRotCorpoHTML() { rcRotCarregar(); const d = document.createElement('div'); d.id = 'rc-rot-corpo-tmp'; rcRotRender(d); return d.innerHTML; }
function rcRotRender(alvo) {
  if (!RC.rot) rcRotCarregar(); const box = alvo || document.getElementById('rc-rot-corpo'); if (!box) return;
  const alt = RC.aba ? RC.rot.alt.find(a => a.id === RC.aba) : null; const itens = alt ? (alt.itens = alt.itens || []) : RC.rot.base;
  const abas = `<div class="pl-rot-abas"><div class="seg" role="tablist">${rcAbasOrdem(RC.rot.alt).map(a => `<button type="button" class="${RC.aba === a.id ? 'on' : ''}" data-act="rc-rot-aba" data-id="${a.id}" data-tip="${esc(a.id ? `${a.nome}: ${a.ini && a.fim ? `${fmtDate(a.ini)} a ${fmtDate(a.fim)}` : 'guardada, sem datas'}` : 'Rotina de sempre: vale nos dias fora dos períodos das outras')}">${esc(a.nome)}</button>`).join('')}</div>
    <button type="button" class="btn sm" data-act="rc-rot-alt-nova" data-tip="Cria uma rotina para um período (ex.: férias), começando com uma cópia da Normal">${icon('plus')} Rotina por período</button></div>`;
  const cab = alt ? `<div class="rc-alt"><input class="input sm" value="${esc(alt.nome)}" data-on="rc-alt-f" data-f="nome" aria-label="Nome da rotina" placeholder="Nome" style="max-width:220px">
    <span class="small muted">de</span>${dataCurtaHTML(alt.ini, 'data-on="rc-alt-f" data-f="ini"', { sm: true, label: 'Começa' })}<span class="small muted">a</span>${dataCurtaHTML(alt.fim, 'data-on="rc-alt-f" data-f="fim"', { sm: true, label: 'Termina' })}
    <div class="seg" role="group" aria-label="Como vale"><button type="button" class="${alt.modo !== 'paralelo' ? 'on' : ''}" data-act="rc-alt-modo" data-m="sobrepoe" data-tip="No período, só esta rotina vale: a Normal para de valer">Sobrepõe a Normal</button><button type="button" class="${alt.modo === 'paralelo' ? 'on' : ''}" data-act="rc-alt-modo" data-m="paralelo" data-tip="No período, esta rotina vale junto com a Normal">Junto com a Normal</button></div>
    <span class="grow"></span><button type="button" class="btn sm ghost" data-act="rc-alt-del" data-tip="Apaga esta rotina por período (a Normal não muda)">Apagar rotina</button></div>` : '';
  const linha = (it, i) => `<div class="rc-rot-l"><input class="input sm" value="${esc(it.titulo)}" data-on="rc-it-f" data-i="${i}" data-f="titulo" aria-label="Item" placeholder="ex.: Levar na escola">
    <span class="rc-dias">${RF_WD.map((n, k) => `<button type="button" class="${(it.dias || []).includes(k) ? 'on' : ''}" data-act="rc-it-dia" data-i="${i}" data-k="${k}" aria-pressed="${(it.dias || []).includes(k)}" data-tip="${n}">${n[0]}</button>`).join('')}</span>
    <input type="text" inputmode="numeric" maxlength="5" placeholder="00:00" autocomplete="off" class="input sm hora" value="${it.ini}" data-on="rc-it-f" data-i="${i}" data-f="ini" aria-label="Começa"><input type="text" inputmode="numeric" maxlength="5" placeholder="00:00" autocomplete="off" class="input sm hora" value="${it.fim}" data-on="rc-it-f" data-i="${i}" data-f="fim" aria-label="Termina">
    <select class="input sm" data-on="rc-it-f" data-i="${i}" data-f="quem" aria-label="Quem leva e busca" data-tip="Quem leva e busca. &quot;Quem dormiu com ele&quot; segue o Dias de Rafa: quem dormiu com ele na noite anterior">${rcQuemOpts(it.quem, true)}</select>
    <select class="input sm" data-on="rc-it-f" data-i="${i}" data-f="modo" aria-label="Como"><option value="pres"${it.modo !== 'online' ? ' selected' : ''}>Presencial</option><option value="online"${it.modo === 'online' ? ' selected' : ''}>Online</option></select>
    <input type="checkbox" ${it.precisa !== false ? 'checked' : ''} data-on="rc-it-f" data-i="${i}" data-f="precisa" aria-label="Precisa de alguém" data-tip="Marcado: precisa de alguém para levar o Rafa">
    <button type="button" class="btn sm ghost icon" data-act="rc-it-del" data-i="${i}" data-tip="Tirar este item da rotina">${icon('x')}</button></div>`;
  const diasTxt = (d) => { d = (d || []).slice().sort(); if (d.join() === '0,1,2,3,4') return 'seg a sex'; if (d.join() === '0,1,2,3,4,5,6') return 'todo dia'; return d.map(k => RF_WD[k].toLowerCase()).join(', ') || 'nenhum dia'; };
  const quemTxt = (q) => q === RC_DORME ? 'quem dormiu com ele' : q ? esc(rcNome(q).split(' (')[0]) : 'sem responsável';
  const linhaPeriodo = (p, i, pi) => {
    const aberto = RC.periodoAberto === p.id;
    const de = p.desde ? fmtDate(p.desde) : 'sem início';
    const ate = p.ate ? fmtDate(p.ate) : 'sem fim';
    return `<div class="rc-periodo">
      <div class="rc-periodo-cab">
        <div class="rc-periodo-resumo"><b>De ${de} a ${ate}</b><span class="small muted">${diasTxt(p.dias)} · ${p.ini || 'sem horário'}–${p.fim || ''} · ${quemTxt(p.quem)}</span></div>
        <div class="rc-periodo-acoes">
          <button type="button" class="btn sm ghost icon" data-act="rc-periodo-editar" data-i="${i}" data-p="${pi}" aria-label="Editar período" data-tip="${aberto ? 'Fechar edição do período' : 'Editar período'}">${icon('edit')}</button>
          <button type="button" class="btn sm ghost icon" data-act="rc-periodo-apagar" data-i="${i}" data-p="${pi}" aria-label="Apagar período" data-tip="Apagar somente este período">${icon('trash')}</button>
        </div>
      </div>
      ${aberto ? `<div class="rc-periodo-editor">
        <div class="rc-periodo-datas">
          <label>De${dataCurtaHTML(p.desde, `data-on="rc-periodo-f" data-i="${i}" data-p="${pi}" data-f="desde"`, { sm: true, label: 'De' })}</label>
          <label>A${dataCurtaHTML(p.ate, `data-on="rc-periodo-f" data-i="${i}" data-p="${pi}" data-f="ate"`, { sm: true, label: 'A' })}</label>
        </div>
        <div class="rc-periodo-dias"><span class="small muted">Dias</span><span class="rc-dias">${RF_WD.map((n, k) => `<button type="button" class="${(p.dias || []).includes(k) ? 'on' : ''}" data-act="rc-periodo-dia" data-i="${i}" data-p="${pi}" data-k="${k}" aria-pressed="${(p.dias || []).includes(k)}" data-tip="${n}">${n[0]}</button>`).join('')}</span></div>
        <div class="rc-periodo-config">
          <label>Começa<input type="text" inputmode="numeric" maxlength="5" placeholder="00:00" autocomplete="off" class="input sm hora" value="${p.ini || ''}" data-on="rc-periodo-f" data-i="${i}" data-p="${pi}" data-f="ini"></label>
          <label>Termina<input type="text" inputmode="numeric" maxlength="5" placeholder="00:00" autocomplete="off" class="input sm hora" value="${p.fim || ''}" data-on="rc-periodo-f" data-i="${i}" data-p="${pi}" data-f="fim"></label>
          <label>Quem leva e busca<select class="input sm" data-on="rc-periodo-f" data-i="${i}" data-p="${pi}" data-f="quem">${rcQuemOpts(p.quem, true)}</select></label>
          <label>Como<select class="input sm" data-on="rc-periodo-f" data-i="${i}" data-p="${pi}" data-f="modo"><option value="pres"${p.modo !== 'online' ? ' selected' : ''}>Presencial</option><option value="online"${p.modo === 'online' ? ' selected' : ''}>Online</option></select></label>
          <label class="rc-periodo-precisa"><input type="checkbox" ${p.precisa !== false ? 'checked' : ''} data-on="rc-periodo-f" data-i="${i}" data-p="${pi}" data-f="precisa"> Precisa do Rafa</label>
        </div>
      </div>` : ''}
    </div>`;
  };
  const resumo = (it, i) => {
    const ab = RC.itAberto === it.id;
    if (Array.isArray(it.periodos)) {
      const dinamico = it.periodos.some(p => p.porDormiu) || it.porDormiu;
      const cor = dinamico ? `linear-gradient(90deg,${rcCor('T')} 50%,${rcCor('A')} 50%)` : it.periodos[0]?.quem ? rcCor(it.periodos[0].quem) : '#111';
      return `<div class="rc-rot-it${ab ? ' aberto' : ''}">
        <button type="button" class="rc-rot-res" data-act="rc-it-abre" data-id="${it.id}" aria-expanded="${ab}" data-tip="${ab ? 'Fechar os períodos desta terapeuta' : 'Abrir os períodos desta terapeuta'}">
          <i style="background:${cor}"></i><b>${esc(it.titulo)}</b><span class="small muted">${it.periodos.length} ${it.periodos.length === 1 ? 'período' : 'períodos'}</span><span class="rc-rot-chev">${icon(ab ? 'chevD' : 'chevR')}</span>
        </button>
        ${ab ? `<div class="rc-periodos">${it.periodos.map((p, pi) => linhaPeriodo(p, i, pi)).join('')}
          <button type="button" class="btn sm" data-act="rc-periodo-novo" data-i="${i}" data-tip="Adicionar outro período para ${esc(it.titulo)}">${icon('plus')} Período</button>
        </div>` : ''}
      </div>`;
    }
    const cor = it.porDormiu ? `linear-gradient(90deg,${rcCor('T')} 50%,${rcCor('A')} 50%)` : it.quem && it.quem !== RC_DORME ? rcCor(it.quem) : it.quem === RC_DORME ? `linear-gradient(90deg,${rcCor('T')} 50%,${rcCor('A')} 50%)` : '#111';
    return `<div class="rc-rot-it${ab ? ' aberto' : ''}"><button type="button" class="rc-rot-res" data-act="rc-it-abre" data-id="${it.id}" aria-expanded="${ab}" data-tip="${ab ? 'Fechar a edição deste item' : 'Abrir para editar'}"><i style="background:${cor}"></i><b>${esc(it.titulo)}</b><span class="small muted">${diasTxt(it.dias)} · ${it.ini}–${it.fim} · ${quemTxt(it.quem)}${it.modo === 'online' ? ' · online' : ''}</span><span class="rc-rot-chev">${icon(ab ? 'chevD' : 'chevR')}</span></button>${ab ? linha(it, i) : ''}</div>`;
  };
  box.innerHTML = `${abas}${cab}<div class="rc-rot-lista">${itens.map(resumo).join('') || '<div class="small muted" style="padding:10px 0">Nenhum item ainda.</div>'}</div>
    <div class="rc-rot-novos">
      ${alt ? `<button type="button" class="btn sm" data-act="rc-terapeuta-nova" data-tip="Criar uma ficha de terapeuta com vários períodos">${icon('plus')} Terapeuta</button>` : ''}
      <button type="button" class="btn sm ghost" data-act="rc-it-novo" data-tip="Adicionar outro item de rotina">${icon('plus')} Item</button>
    </div>
    <div class="small muted" style="margin-top:10px">${alt ? 'Rotina por período: vale só entre as datas, e some quando o período acaba (fica guardada para usar de novo).' : 'Na Normal, a mudança vale de hoje em diante e o passado não muda.'} As terapeutas ficam em uma única ficha, com períodos independentes. Cada período pode ter datas, dias e horários próprios.</div>`;
}
const rcLista = () => RC.aba ? RC.rot.alt.find(a => a.id === RC.aba)?.itens : RC.rot.base;
ACTIONS['rc-rot-abrir'] = () => document.getElementById('rc-rot-painel')?.scrollIntoView({ behavior: 'smooth' });
ACTIONS['rc-it-abre'] = (el) => { RC.itAberto = RC.itAberto === el.dataset.id ? null : el.dataset.id; render(); };
ACTIONS['rc-terapeuta-nova'] = () => {
  if (!RC.rot) rcRotCarregar();
  const l = rcLista(); if (!l) return;
  const grupo = { id: 'ter-' + uid(), titulo: 'Nova terapeuta', periodos: [] };
  l.push(grupo); RC.itAberto = grupo.id; RC.periodoAberto = null; rcRotMudou();
};
ACTIONS['rc-periodo-novo'] = (el) => {
  if (!RC.rot) rcRotCarregar();
  const i = Number(el.dataset.i), grupo = rcLista()?.[i]; if (!grupo || !Array.isArray(grupo.periodos)) return;
  const ultimo = grupo.periodos[grupo.periodos.length - 1] || {};
  const p = { id: uid(), desde: null, ate: null, dias: [], ini: ultimo.ini || '14:00', fim: ultimo.fim || '14:50', quem: ultimo.quem || 'AD', modo: ultimo.modo || 'pres', precisa: ultimo.precisa !== false };
  if (ultimo.porDormiu) {
    p.porDormiu = rcCopia(ultimo.porDormiu);
    p.fallbackLado = ultimo.fallbackLado || (ultimo.ini === '09:00' && ultimo.fim === '11:00' ? 'A' : 'T');
  }
  grupo.periodos.push(p); RC.itAberto = grupo.id; RC.periodoAberto = p.id; rcRotMudou();
};
ACTIONS['rc-periodo-editar'] = (el) => {
  if (!RC.rot) rcRotCarregar();
  const grupo = rcLista()?.[Number(el.dataset.i)], p = grupo?.periodos?.[Number(el.dataset.p)]; if (!p) return;
  RC.itAberto = grupo.id; RC.periodoAberto = RC.periodoAberto === p.id ? null : p.id; render();
};
ACTIONS['rc-periodo-apagar'] = async (el) => {
  if (!RC.rot) rcRotCarregar();
  const l = rcLista(), i = Number(el.dataset.i), pi = Number(el.dataset.p), grupo = l?.[i]; if (!grupo?.periodos?.[pi]) return;
  const p = grupo.periodos[pi];
  const de = p.desde ? fmtDate(p.desde) : 'sem início', ate = p.ate ? fmtDate(p.ate) : 'sem fim';
  if (!(await confirmBox({ title: 'Apagar este período?', body: grupo.titulo + ': ' + de + ' a ' + ate + '. Os outros períodos permanecem.', ok: 'Apagar', danger: true }))) return;
  grupo.periodos.splice(pi, 1);
  if (!grupo.periodos.length) l.splice(i, 1);
  RC.periodoAberto = null; rcRotMudou();
};
ACTIONS['rc-periodo-dia'] = (el) => {
  if (!RC.rot) rcRotCarregar();
  const p = rcLista()?.[Number(el.dataset.i)]?.periodos?.[Number(el.dataset.p)]; if (!p) return;
  const k = Number(el.dataset.k); p.dias = (p.dias || []).includes(k) ? p.dias.filter(x => x !== k) : [...(p.dias || []), k].sort();
  RC.periodoAberto = p.id; rcRotMudou();
};
CHANGES['rc-periodo-f'] = (el) => {
  if (!RC.rot) rcRotCarregar();
  const p = rcLista()?.[Number(el.dataset.i)]?.periodos?.[Number(el.dataset.p)]; if (!p) return;
  const f = el.dataset.f;
  p[f] = f === 'precisa' ? el.checked : ['desde', 'ate'].includes(f) ? (el.value || null) : el.value;
  RC.periodoAberto = p.id; rcRotMudou();
};
ACTIONS['rc-rot-toggle'] = () => { const v = !rcRotAberta(); try { localStorage.setItem('rafaRotAberta', v ? '1' : ''); } catch (e) { /* sem storage */ } render(); };
const rcRotAberta = () => { try { return !!localStorage.getItem('rafaRotAberta'); } catch (e) { return false; } };
ACTIONS['rc-rot-aba'] = (el) => { RC.aba = el.dataset.id || ''; render(); };
ACTIONS['rc-it-novo'] = () => { if (!RC.rot) rcRotCarregar(); const l = rcLista(); if (l) { const n = rcItemNovo(); l.push(n); RC.itAberto = n.id; rcRotMudou(); } };
ACTIONS['rc-it-del'] = (el) => { if (!RC.rot) rcRotCarregar(); const l = rcLista(); if (l) { l.splice(Number(el.dataset.i), 1); rcRotMudou(); } };
ACTIONS['rc-it-dia'] = (el) => { if (!RC.rot) rcRotCarregar(); const it = rcLista()?.[Number(el.dataset.i)]; if (!it) return; const k = Number(el.dataset.k); it.dias = (it.dias || []).includes(k) ? it.dias.filter(x => x !== k) : [...(it.dias || []), k].sort(); rcRotMudou(); };
CHANGES['rc-it-f'] = (el) => { if (!RC.rot) rcRotCarregar(); const it = rcLista()?.[Number(el.dataset.i)]; if (!it) return; const f = el.dataset.f; it[f] = f === 'precisa' ? el.checked : el.value; if (f === 'titulo') it.titulo = it.titulo.trim() || 'Item'; rcRotMudou(); };
CHANGES['rc-alt-f'] = (el) => { if (!RC.rot) rcRotCarregar(); const a = RC.rot.alt.find(x => x.id === RC.aba); if (!a) return; a[el.dataset.f] = el.dataset.f === 'nome' ? (el.value.trim() || 'Rotina') : el.value; rcRotMudou(); };
ACTIONS['rc-alt-modo'] = (el) => { if (!RC.rot) rcRotCarregar(); const a = RC.rot.alt.find(x => x.id === RC.aba); if (a) { a.modo = el.dataset.m; rcRotMudou(); } };
ACTIONS['rc-alt-del'] = async () => { if (!RC.rot) rcRotCarregar(); const a = RC.rot.alt.find(x => x.id === RC.aba); if (!a) return;
  if (!(await confirmBox({ title: `Apagar "${a.nome}"?`, body: 'Os dias dela voltam para a rotina Normal.', ok: 'Apagar', danger: true }))) return;
  RC.rot.alt = RC.rot.alt.filter(x => x.id !== a.id); RC.aba = ''; rcRotMudou(); };
ACTIONS['rc-rot-alt-nova'] = () => {
  if (!RC.rot) rcRotCarregar(); const hoje = ymd(new Date());
  const nova = { id: uid(), nome: 'Nova rotina', ini: '', fim: '', modo: 'sobrepoe', itens: RC.rot.base.filter(i => !i.ate || i.ate >= hoje).map(i => ({ ...rcCopia(i), id: uid(), desde: null, ate: null })) };
  RC.rot.alt.push(nova); RC.aba = nova.id; rcRotMudou();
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
  const erro = rcRotErro();
  if (erro) { rcRotRender(); return toast(erro); }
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
  const r = rcRotina();
  const lim = (l) => l.map(i => Array.isArray(i.periodos)
    ? { ...i, periodos: i.periodos.map(pr => pr.quem === p.id ? { ...pr, quem: '' } : pr) }
    : i.quem === p.id ? { ...i, quem: '' } : i);
  rcRotSalvar({ base: lim(r.base), alt: r.alt.map(a => ({ ...a, itens: lim(a.itens || []) })) }); db.emit(); };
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
      <div class="row" style="gap:10px"><div class="field grow"><label for="rr-i">Começa</label>${dataCurtaHTML(r.ini, 'id="rr-i"', { label: 'Começa' })}</div><div class="field grow"><label for="rr-f">Termina <span class="faint">(vazio = sem fim)</span></label>${dataCurtaHTML(r.fim, 'id="rr-f"', { label: 'Termina' })}</div></div>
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
const RC_FICHA_PAD = ['Nascimento', 'CPF', 'RG', 'Plano de saúde', 'Carteirinha do plano', 'Tipo sanguíneo'];
const rcFicha = () => { const l = db.setting('rafaFicha', null); return Array.isArray(l) ? l : RC_FICHA_PAD.map(k => ({ k, v: '' })); };
ACTIONS['rc-ficha'] = () => {
  const dados = rcFicha().map(x => ({ ...x }));
  const linhas = () => dados.map((x, i) => `<div class="rc-fi-l"><input class="input sm" value="${esc(x.k)}" data-fi="k" data-i="${i}" aria-label="Campo"><input class="input sm" value="${esc(x.v)}" data-fi="v" data-i="${i}" aria-label="Valor" placeholder="—"><input class="input sm" value="${esc(x.link || '')}" data-fi="link" data-i="${i}" aria-label="Pasta ou arquivo" placeholder="link ou pasta (opcional)" data-tip="Link do arquivo (Dropbox, Drive…) ou caminho da pasta no iCloud"><button type="button" class="btn sm ghost icon" data-fi-del="${i}" data-tip="Tirar este campo">${icon('x')}</button></div>`).join('');
  const l = openLayer({ html: `<div class="dh"><h2>Ficha do Rafa</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div>
    <div class="db"><div id="rc-fi" class="stack" style="gap:6px">${linhas()}</div><button type="button" class="btn sm" data-fi-add style="margin-top:8px" data-tip="Adiciona um campo à ficha">${icon('plus')} Campo</button></div>
    <div class="df"><button class="btn" data-act="close-layer">Cancelar</button><button class="btn primary" data-fi-ok>Salvar</button></div>` });
  const ler = () => l.box.querySelectorAll('#rc-fi .rc-fi-l').forEach((row, i) => { const [k, v, lk] = row.querySelectorAll('input'); if (dados[i]) { dados[i].k = k.value; dados[i].v = v.value; dados[i].link = lk.value.trim(); } });
  l.box.addEventListener('click', (e) => {
    if (e.target.closest('[data-fi-add]')) { ler(); dados.push({ k: '', v: '' }); l.box.querySelector('#rc-fi').innerHTML = linhas(); l.box.querySelector('#rc-fi').lastElementChild.querySelector('input').focus(); return; }
    const d = e.target.closest('[data-fi-del]'); if (d) { ler(); dados.splice(Number(d.dataset.fiDel), 1); l.box.querySelector('#rc-fi').innerHTML = linhas(); return; }
    if (e.target.closest('[data-fi-ok]')) { ler(); db.setSetting('rafaFicha', dados.filter(x => x.k.trim()).map(x => ({ k: x.k.trim(), v: x.v.trim(), ...(x.link ? { link: x.link } : {}), ...(x.g ? { g: x.g } : {}) })));   /* g = grupo (ex.: Plano de Saúde) */ l.close(); db.emit(); }
  });
};

/* ---------- painéis da tela ---------- */
function rcPaineisHTML(ym) {
  const hoje = ymd(new Date()); const rym = RC.respYm || ym; const s = rcStatsMes(rym); const [ry, rm] = rym.split('-').map(Number);
  const pes = rcPessoas();
  const pesHTML = ['T', 'A'].map(l => `<div class="rc-lado"><div class="small muted" style="margin-bottom:4px">Lado ${RC_LADO[l]} <span class="faint">· ${l === 'T' ? 'tons frios' : 'tons quentes'}</span></div>${pes.filter(p => p.lado === l).map(p => `<div class="rc-pes"><input type="color" value="${p.cor}" data-on="rc-pes-cor" data-id="${p.id}" aria-label="Cor de ${esc(p.nome)}" data-tip="Cor de ${esc(p.nome)} no calendário"><input class="input sm" value="${esc(p.nome)}" data-on="rc-pes-nome" data-id="${p.id}" aria-label="Nome">${p.id.startsWith('x-') ? `<button type="button" class="btn sm ghost icon" data-act="rc-pes-del" data-id="${p.id}" data-tip="Tirar esta pessoa">${icon('x')}</button>` : ''}</div>`).join('')}</div>`).join('');
  const proximos = rcComps().filter(c => c.dia >= hoje).sort((a, b) => (a.dia + a.ini).localeCompare(b.dia + b.ini)).slice(0, 8);
  const compHTML = proximos.map(c => `<button type="button" class="rc-comp-l" data-act="rc-comp-edit" data-id="${c.id}" data-tip="Editar este compromisso"><span class="rc-pt" style="--c:${c.quem ? rcCor(c.quem) : 'var(--line-strong)'}"></span><span class="mono">${esc(fmtDate(c.dia))} ${c.ini}</span><span class="rc-tt">${esc(c.titulo)}${c.modo === 'online' ? ' <span class="faint">(online)</span>' : ''}</span><span class="small ${c.precisa !== false && !c.quem ? 'rc-alert' : 'muted'}">${c.precisa === false ? 'só aviso' : c.quem ? esc(rcNome(c.quem).split(' (')[0]) : 'sem responsável'}</span></button>`).join('') || '<div class="small muted">Nenhum compromisso marcado daqui para frente.</div>';
  const r = rcRotina(); const emVigor = rcAltDoDia(hoje); const nBase = r.base.filter(i => !i.ate || i.ate >= hoje).length;
  const sem7 = Array.from({ length: 7 }, (_, i) => rcAddDias(hoje, i));
  const rems = rcRemedios();
  const remHTML = rems.map(x => `<button type="button" class="rc-comp-l rc-rem-l rc-rem-bt" data-act="rc-rem-edit" data-id="${x.id}" data-tip="Editar este remédio">${icon('pilula')}<span class="rc-tt"><b>${esc(x.nome)}</b> ${esc(x.dose)} <span class="faint">${esc(x.horarios)}</span></span><span class="small muted">${x.tipo === 'doenca' ? `até ${esc(fmtDate(x.fim))}` : 'uso contínuo'}${x.quem ? ' · ' + esc(rcNome(x.quem).split(' (')[0]) : ''}</span></button>`).join('') || '<div class="small muted">Nenhum remédio cadastrado.</div>';
  const remSemana = rems.length ? `<div class="rc-sem7">${sem7.map(dia => { const l = rems.filter(x => rcRemVale(x, dia)); return `<div class="rc-d7${dia === hoje ? ' hoje' : ''}" data-tip="${esc(l.length ? l.map(x => `${x.nome} ${x.dose} ${x.horarios}`.trim()).join('\n') : 'Nenhum remédio')}"><span class="small muted">${RF_WD[rcWd(dia)]} ${dia.slice(8)}</span><b>${l.length}</b></div>`; }).join('')}</div>` : '';
  const ficha = rcFicha().filter(x => x.v || x.link);
  const fichaHTML = ficha.length ? ficha.map(x => `<div class="row between rc-fi-r"><span class="muted">${esc(x.k)}</span><span class="row" style="gap:6px;align-items:center">${x.v ? `<span>${esc(x.v)}</span>` : ''}${x.link ? `<button type="button" class="btn sm ghost icon" data-act="rc-fi-abrir" data-path="${esc(x.link)}" data-tip="${esc(/^https?:/i.test(x.link) ? 'Abrir o arquivo (' + (x.link.split('/')[2] || 'link') + ')' : 'Abrir: ' + x.link.split('/').slice(-2).join('/') + '\nNo app do Mac abre com um clique; no celular copia o caminho')}">${icon(/^https?:/i.test(x.link) ? 'doc' : 'folder')}</button>` : ''}</span></div>`).join('') : '<div class="small muted">Ficha vazia: nascimento, plano de saúde, escola, pediatra, alergias…</div>';
  const grid = (a, b) => `<div class="grid2" style="margin-top:14px">${a}${b}</div>`;
  return rcRetrateis(`${rcVeHoras() ? `
  <div class="panel" style="margin-top:14px"><div class="panel-h"><h3>Responsabilidades</h3><span class="row rc-resp-nav" style="gap:6px;align-items:center"><button type="button" class="btn sm rc-circ" data-act="rc-resp-mes" data-d="-1" aria-label="Mês anterior" data-tip="Ver o mês anterior">‹</button><b class="rc-resp-m" data-tip="Mês das horas e pendências abaixo">${RF_MES[rm - 1]} ${ry}</b><button type="button" class="btn sm rc-circ" data-act="rc-resp-mes" data-d="1" aria-label="Próximo mês" data-tip="Ver o próximo mês">›</button>${RC.respYm && RC.respYm !== ym ? `<button type="button" class="btn sm rc-pill" data-act="rc-resp-mes" data-d="0" data-tip="Voltar para o mês do calendário">Este mês</button>` : ''}</span><span class="grow"></span><span class="small muted">horas de Tulio, Adélia e Alice contam como do Tulio · as das demais, como da Amanda</span></div><div class="panel-b">
    <div class="rc-kpis">
      <div class="rc-kpi"><span class="small muted">Horas do Tulio</span><b class="mono">${rcFh1(s.h.T)}</b><span class="small muted">${s.dias.T.size} dia(s)</span></div>
      <div class="rc-kpi"><span class="small muted">Horas da Amanda</span><b class="mono">${rcFh1(s.h.A)}</b><span class="small muted">${s.dias.A.size} dia(s)</span></div>
      <button type="button" class="rc-kpi rc-kpi-bt${s.semQuem ? ' att' : ''}" data-act="rc-semquem" data-ym="${rym}" data-tip="Compromissos que já passaram sem dizer quem foi. Clique para ver e escolher o responsável"><span class="small muted">Sem responsável</span><b class="mono">${s.semQuem}</b><span class="small muted">já passaram, falta dizer quem foi</span></button>
      <div class="rc-kpi${s.choques ? ' neg' : ''}"><span class="small muted">Choques de horário</span><b class="mono">${s.choques}</b><span class="small muted">margem de 30 min</span></div>
    </div></div></div>` : ''}
  ${grid(`<div class="panel"><div class="panel-h"><h3>Compromissos</h3><span class="grow"></span><button class="btn sm" data-act="rc-comp-novo" data-tip="Marca terapia, médico, escola ou outro compromisso do Rafa">${icon('plus')} Compromisso</button></div><div class="panel-b stack" style="gap:2px">${compHTML}</div></div>`,
    `<div class="panel"><div class="panel-h"><h3>Remédios</h3><span class="grow"></span><button class="btn sm" data-act="rc-rem-novo" data-tip="Cadastra um remédio fixo ou de doença">${icon('plus')} Remédio</button></div><div class="panel-b stack" style="gap:2px">${remHTML}</div></div>`)}
  ${`<div class="panel" style="margin-top:14px" id="rc-rot-painel"><button type="button" class="panel-h rc-rot-h" data-act="rc-rot-toggle" aria-expanded="${rcRotAberta()}" data-tip="${rcRotAberta() ? 'Fechar a rotina' : 'Abrir a rotina para ver e editar'}"><h3>Rotina do Rafa</h3><span class="small muted">${rcAltVigente() ? 'em vigência: ' + esc(rcAltVigente().nome) : rcRotina().base.filter(i => !i.ate || i.ate >= ymd(new Date())).length + ' itens'}</span><span class="grow"></span><span class="rc-rot-chev">${icon(rcRotAberta() ? 'chevD' : 'chevR')}</span></button>${rcRotAberta() ? `<div class="panel-b"><div id="rc-rot-corpo">${rcRotCorpoHTML()}</div></div>` : ''}</div>`}
  ${`<div class="panel" style="margin-top:14px"><div class="panel-h"><h3>Qual melhor horário?</h3><span class="small muted">escreva quando dá, uma possibilidade por linha</span></div><div class="panel-b stack" style="gap:10px">
      <textarea id="rc-m-txt" class="input" rows="4" placeholder="Dia 21/12 a partir das 10h&#10;Dia 23/12 às 9h&#10;Entre 10 e 23 de novembro, terças, às 9h&#10;Quartas ou quintas, em novembro, pela manhã&#10;Terça à tarde">${esc(db.setting('rafaMelhorTxt', '') || '')}</textarea>
      <div class="row" style="gap:8px;flex-wrap:wrap;align-items:center"><select id="rc-m-dur" class="input sm" aria-label="Duração" data-tip="Quanto tempo dura o compromisso"><option value="30">30 min</option><option value="45">45 min</option><option value="60" selected>1 h</option><option value="90">1 h 30</option><option value="120">2 h</option></select>
        <select id="rc-m-quem" class="input sm" aria-label="Quem vai" data-tip="Quem vai estar com o Rafa: o horário tem de estar livre para essa pessoa">${rcPessoas().map(p => `<option value="${p.id}">${esc(p.nome.split(' (')[0])}</option>`).join('')}</select>
        <label class="rc-ck" data-tip="Online: a margem entre compromissos cai de 30 para 10 min"><input id="rc-m-on" type="checkbox"> Online</label><span class="grow"></span><button class="btn sm primary" data-act="rc-melhor" data-tip="Lê as possibilidades, tira o que bate com a agenda da pessoa (com a margem) e ordena do melhor para o pior">Sugerir</button></div>
      <div id="rc-m-res" class="stack" style="gap:4px"></div></div></div>`}
  ${`<div class="panel" style="margin-top:14px"><div class="panel-h"><h3>Pessoas e cores</h3><span class="grow"></span><button class="btn sm" data-act="rc-pes-nova" data-tip="Cadastra outra pessoa que leva ou busca o Rafa">${icon('plus')} Outro</button></div><div class="panel-b rc-pes-grid">${pesHTML}</div></div>`}`);
}

/* ---------- tela própria: Calendário Rafa (menu Filho) ---------- */
ACTIONS['rc-dia'] = (el) => {
  const iso = el.dataset.day; const [y, m, d] = iso.split('-').map(Number);
  /* V3.04.90: janela "ao vivo": criar, editar ou apagar um compromisso redesenha a lista na hora (sem fechar e reabrir). O que já foi escolhido e ainda não salvo continua (morph em segundo plano). */
  const l = openLayer({ render: () => `<div class="dh"><h2>${esc(`${RF_WD[rafaWd(y, m, d)]}, ${d} de ${RF_MES[m - 1]} de ${y}`)}</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div>
    <div class="db"><div class="small muted">Dorme com: <b>${esc(RF_NOME[rafaQuem(iso)] || 'sem marcação')}</b> <span class="faint">(muda em Dias de Rafa)</span></div>${rcDiaHTML(iso)}</div>
    <div class="df"><button class="btn" data-act="close-layer">Cancelar</button><button class="btn primary" data-act="rc-dia-salvar" data-day="${iso}">Salvar</button></div>` });
  l.live = true; l.box.classList.add('rc-dia-modal');
  /* escolhas ainda não salvas (quem leva, horário só neste dia) voltam depois de cada redesenho */
  const pend = {}; const chave = (el) => { const bl = el.closest('.rc-dbl'); return bl ? `${bl.dataset.fonte}|${bl.dataset.id}|${el.classList.contains('rc-qd') ? 'q' : el.dataset.f}` : null; };
  const guarda = (e) => { const el = e.target; if (!el.matches || !el.matches('.rc-qd, .rc-dh')) return; const k = chave(el); if (k) pend[k] = el.value; };
  l.box.addEventListener('change', guarda); l.box.addEventListener('input', guarda);
  const r0 = l.refresh; l.refresh = (...a) => { r0(...a);
    l.box.querySelectorAll('.rc-qd, .rc-dh').forEach(el => { const k = chave(el); if (k && k in pend && el.value !== pend[k]) { el.value = pend[k]; if (el.classList.contains('rc-qd')) el.dispatchEvent(new Event('change', { bubbles: true })); } }); };
};
ACTIONS['rc-dia-salvar'] = (el) => { rcDiaSalvar(el.dataset.day); const ly = layers.find(x => x.box.contains(el)); if (ly) ly.close(); else document.querySelector('[data-act="close-layer"]')?.click(); db.emit(); };
ACTIONS['rc-ocorrencia-apagar'] = async (el) => {
  const dia = el.dataset.day, id = el.dataset.id;
  const ocorrencia = rcDemandas(dia).find(d => d.fonte === 'r' && d.id === id && !d.auto);
  if (!ocorrencia) return;
  if (!(await confirmBox({ title: 'Apagar só neste dia?', body: `${ocorrencia.titulo} · ${fmtDate(dia)}. A rotina continua nos outros dias.`, ok: 'Apagar', danger: true }))) return;
  const ocultos = { ...(db.setting('rafaRotOcultos', {}) || {}), [dia + '|' + id]: true };
  db.setSetting('rafaRotOcultos', ocultos);
  /* a janela do dia fica aberta e tira a ocorrência na hora (ao vivo) */
  if (!layers.some(x => x.live && x.box.classList.contains('rc-dia-modal'))) document.querySelector('[data-act="close-layer"]')?.click();
  db.emit();
};
RC.vista = null; RC.dia = null;
/* Contador de horas (Tulio × Amanda): só para o Tulio. Quando a área for compartilhada (etapa 2), quem entra como convidado não vê. */
const rcVeHoras = () => !(typeof window !== 'undefined' && window.RAFA_CONVIDADO);
const RC_DEITADO = '(max-height: 500px) and (orientation: landscape) and (pointer: coarse)';
const rcDeitado = () => typeof window !== 'undefined' && window.matchMedia && window.matchMedia(RC_DEITADO).matches;
const rcCel = () => typeof window !== 'undefined' && window.matchMedia && (window.matchMedia('(max-width: 760px)').matches || rcDeitado());
const RC_H0 = 6, RC_H1 = 22;
/* Zoom da linha do tempo: altura de 1 hora em px (botões − / +, Ctrl + rolagem no Mac, pinça no celular). Guardado por aparelho. */
const RC_ZOOM = [24, 32, 40, 44, 52, 64, 80, 100, 124];
/* zoom guardado separado para celular em pé, celular deitado e computador; padrão do celular em pé = 44 px por hora */
const rcZoomChave = () => 'rafaZoom-' + (rcDeitado() ? 'h' : rcCel() ? 'v' : 'd');
const rcPx = () => { let v; try { v = Number(localStorage.getItem(rcZoomChave())); } catch (e) { v = 0; } return v >= 20 && v <= 140 ? v : (rcDeitado() ? 32 : rcCel() ? 44 : 40); };
function rcZoomPara(px) { px = Math.max(24, Math.min(124, Math.round(px))); try { localStorage.setItem(rcZoomChave(), String(px)); } catch (e) { /* sem storage */ } render(); }
ACTIONS['rc-zoom'] = (el) => { const v = rcPx(), d = Number(el.dataset.d); const prox = d > 0 ? RC_ZOOM.find(z => z > v) : [...RC_ZOOM].reverse().find(z => z < v); if (prox) rcZoomPara(prox); };
/* tamanho de letra único para todos os blocos: o que cabe no bloco mais curto da tela (2 linhas) */
function rcFonteBlocos(dias) { const px = rcPx(); const durs = dias.flatMap(d => rcDemandas(d).map(x => Math.min(x.fim, RC_H1) - Math.max(x.ini, RC_H0))).filter(x => x > 0); const h = (durs.length ? Math.min(...durs) : 1) * px - 6; return Math.max(7, Math.min(13, h / 2.5)); }
ACTIONS['rc-vista'] = (el) => { RC.vista = el.dataset.v; RC.dia = RC.dia || ymd(new Date()); render(); };
ACTIONS['rc-nav'] = (el) => {
  const n = Number(el.dataset.d); if (RC.vista !== 'mes' && !RC._virando && el.tagName) return rcVirarSemana(n);   /* setas da tela: mesma animação do arrastar */ RC.dia = RC.dia || ymd(new Date());
  if (RC.vista === 'mes') { const [y, m] = (RF.ym || ymd(new Date()).slice(0, 7)).split('-').map(Number); RF.ym = ymd(new Date(y, m - 1 + n, 1)).slice(0, 7); RC.dia = RF.ym + '-01'; }
  else { RC.dia = rcAddDias(RC.dia, RC.vista === 'semana' ? 7 * n : n); RF.ym = RC.dia.slice(0, 7); }
  render();
};
ACTIONS['rc-resumo'] = () => { RC.resumo = !RC.resumo; render(); };
ACTIONS['rc-hoje'] = () => { RC.dia = ymd(new Date()); RF.ym = RC.dia.slice(0, 7); render(); };
ACTIONS['rc-ir-dia'] = (el) => { RC.dia = el.dataset.day; RC.vista = 'dia'; render(); };
/* um compromisso do mês: bloco na cor de quem vai, com o nome do compromisso e de quem vai */
const rcMiniBloco = (d) => `<span class="rc-mb" style="${rcBlocoStyle(d)}" data-tip="${rcBlocoTip(d)}"><span class="rc-l1"><b>${esc(d.titulo)}</b><span class="rc-hi">${d.diaTodo ? "" : rcFh(d.ini)}</span></span>${rcQuemCurto(d) ? `<span class="rc-qm">${rcQuemCurto(d)}</span>` : ''}</span>`;
const rcBlocoStyle = rcBlocoEstilo;
/* colunas com horário (semana e dia): blocos posicionados pela hora, lado a lado quando se sobrepõem */
function rcColunaHTML(dia) {
  const ds = rcDemandas(dia); const ch = rcChoques(dia, ds); const comChoque = new Set(ch.flatMap(c => [c.a.id, c.b.id]));
  /* fundo (ex.: Escola, sem responsável e sem precisar de ninguém) ocupa a largura toda por baixo; os outros dividem a coluna entre si, por cima */
  const ehFundo = (d) => !d.quem && !d.precisa;
  const lanes = []; const pos = ds.map(d => { if (ehFundo(d)) return 0; let k = lanes.findIndex(f => f <= d.ini + 1e-6); if (k < 0) { k = lanes.length; lanes.push(0); } lanes[k] = d.fim; return k; });
  const n = Math.max(1, lanes.length);
  const blocos = ds.map((d, i) => {
    /* dia todo: uma faixa fina no topo da coluna, só com o título (sem hora) */
    if (d.diaTodo) return `<div class="rc-bl rc-dt" style="top:0;height:22px;left:2px;width:calc(100% - 4px);z-index:3;${rcBlocoEstilo(d)}" data-act="rc-dia" data-day="${dia}" data-tip="${rcBlocoTip(d)}"><span class="rc-l1"><b>${esc(d.titulo)}</b></span></div>`;
    const top = (Math.max(d.ini, RC_H0) - RC_H0) * rcPx(), h = Math.max(18, (Math.min(d.fim, RC_H1) - Math.max(d.ini, RC_H0)) * rcPx() - 2);
    return `<div class="rc-bl${comChoque.has(d.id) ? ' choque' : ''}" data-rcf="${d.fonte}" data-rid="${d.id}" data-rini="${d.ini}" data-rfim="${d.fim}" style="top:${top}px;height:${h}px;left:calc(${ehFundo(d) ? 0 : pos[i] * 100 / n}% + 2px);width:calc(${ehFundo(d) ? 100 : 100 / n}% - 4px);z-index:${ehFundo(d) ? 1 : 2};${rcBlocoEstilo(d)}" data-act="rc-dia" data-day="${dia}" data-tip="${rcBlocoTip(d)}${comChoque.has(d.id) ? esc('\n' + ch.filter(c => c.a.id === d.id || c.b.id === d.id).map(rcChoqueTxt).join('\n')) : ''}${esc('\nArraste para mudar a hora; puxe a borda de baixo para mudar a duração')}"><span class="rc-l1"><b>${esc(d.titulo)}</b><span class="rc-hi">${rcFh(d.ini)}</span></span>${rcQuemCurto(d) ? `<span class="rc-qm">${rcQuemCurto(d)}</span>` : ''}<i class="rc-rz" aria-hidden="true"></i></div>`; }).join('');
  const agora = new Date(); const nowH = agora.getHours() + agora.getMinutes() / 60;
  const linhaAgora = dia === ymd(agora) && nowH >= RC_H0 && nowH <= RC_H1 ? `<div class="rc-agora" style="top:${(nowH - RC_H0) * rcPx()}px"></div>` : '';
  return `<div class="rc-col" style="height:${(RC_H1 - RC_H0) * rcPx()}px" data-act="rc-dia" data-day="${dia}">${Array.from({ length: RC_H1 - RC_H0 }, (_, k) => `<div class="rc-hl" style="top:${k * rcPx()}px"></div>`).join('')}${linhaAgora}${blocos}${rcRemMarcasHTML(dia)}</div>`;
}
function rcCabDia(dia) {
  const feriado = rcFeriado(dia);
  const who = rafaQuem(dia) === 'M' ? 'T' : rafaQuem(dia); const [y, m, d] = dia.split('-').map(Number);
  return `<button type="button" class="rc-cab${dia === ymd(new Date()) ? ' hoje' : ''}" data-act="rc-ir-dia" data-day="${dia}" data-tip="${feriado ? `${esc(feriado.nome)} · ` : ''}Abrir este dia"><span>${RF_WD[rafaWd(y, m, d)]} ${d}/${m}</span>${who ? `<span class="rc-dorme rc-d-${who}" data-tip="Dorme com ${esc(RF_NOME[who] || '')}">${who === 'X' ? 'T/A' : who}</span>` : ''}</button>`;
}
function rcGradeHTML(dias) {
  const horas = Array.from({ length: RC_H1 - RC_H0 }, (_, k) => `<div class="rc-hr-l" style="top:${k * rcPx()}px">${RC_H0 + k}h</div>`).join('');
  return `<div class="rc-grade-wrap"><div class="rc-grade${dias.length === 7 ? ' rc-g7' : ''}" data-rc-zoom style="--n:${dias.length};--fs:${rcFonteBlocos(dias).toFixed(1)}px"><div></div>${dias.map(rcCabDia).join('')}<div class="rc-horas" style="height:${(RC_H1 - RC_H0) * rcPx()}px">${horas}</div>${dias.map(rcColunaHTML).join('')}</div></div>`;
}
VIEWS.rafacal = () => {
  if (typeof rcMigrarM === 'function') rcMigrarM();
  const hoje = ymd(new Date()); RC.dia = RC.dia || hoje; if (!RC.vista) RC.vista = rcCel() ? 'semana' : 'mes'; if (RC.resumo == null) RC.resumo = false;
  const ym = RF.ym || hoje.slice(0, 7); RF.ym = ym;
  const [y, m] = ym.split('-').map(Number); const total = new Date(y, m, 0).getDate();
  let titulo, corpo, vis = [];
  if (RC.vista === 'semana' || RC.vista === 'dia') {
    const seg = rcAddDias(RC.dia, -rcWd(RC.dia)); const dias = RC.vista === 'dia' ? [RC.dia] : Array.from({ length: 7 }, (_, i) => rcAddDias(seg, i)); vis = dias;
    const [yy, mm, dd] = RC.dia.split('-').map(Number);
    titulo = RC.vista === 'dia' ? `${RF_WD[rafaWd(yy, mm, dd)]}, ${dd} de ${RF_MES[mm - 1]} de ${yy}` : `Semana de ${fmtDateShort(dias[0])} a ${fmtDateShort(dias[6])}`;
    let t = 0, a = 0; dias.forEach(dia => rcDemandas(dia).forEach(x => { const l = rcLado(x.quem); if (l === 'T') t += x.fim - x.ini; else if (l === 'A') a += x.fim - x.ini; }));
    corpo = (RC.resumo && RC.vista === 'semana') ? rcAgendaHTML(dias) : `${rcGradeHTML(dias)}`;
  } else {
    titulo = `${RF_MES[m - 1][0].toUpperCase()}${RF_MES[m - 1].slice(1)} de ${y}`;
    const first = new Date(y, m - 1, 1), last = new Date(y, m - 1, total);
    const start = new Date(first); start.setDate(first.getDate() - rafaWd(y, m, 1));
    const end = new Date(last); end.setDate(last.getDate() + (6 - rafaWd(y, m, total)));
    const rows = []; for (let cur = new Date(start); cur <= end;) { const w = []; for (let i = 0; i < 7; i++) { w.push(new Date(cur)); cur.setDate(cur.getDate() + 1); } rows.push(w); }
    vis = rows.flat().map(d => ymd(d));
    const cel = (dt) => {
      const iso = ymd(dt), feriado = rcFeriado(iso), ds = rcDemandas(iso), ch = rcChoques(iso, ds); const who = rafaQuem(iso) === 'M' ? 'T' : rafaQuem(iso);
      const sem = ds.some(rcFalta);
      return `<div class="rf-cell rc-cel rf-none${dt.getMonth() === m - 1 ? '' : ' rf-off'}${rafaWd(dt.getFullYear(), dt.getMonth() + 1, dt.getDate()) >= 5 ? ' rf-we' : ''}${sem ? ' rc-sem' : ''}${ch.length ? ' rc-choque' : ''}" data-act="rc-dia" data-day="${iso}"><span class="rf-top"><button type="button" class="rf-n rc-n" data-act="rc-ir-dia" data-day="${iso}" data-tip="Ver o dia com horários">${dt.getDate()}</button>${who ? `<span class="rc-dorme rc-d-${who}" data-tip="Dorme com ${esc(RF_NOME[who] || '')}">${who === 'X' ? 'T/A' : who}</span>` : ''}${ch.length ? `<span class="rc-ch" data-tip="${esc(ch.map(rcChoqueTxt).join('\n'))}">!</span>` : ''}</span>${feriado ? `<span class="pl-mc-tag fer rc-feriado-mes" data-tip="${esc(feriado.nome)}">Feriado</span>` : ''}${rcCel() ? `<span class="rc-barras">${ds.map(d => `<i style="${rcBlocoEstilo(d)}"></i>`).join('')}</span>` : ds.slice(0, 4).map(rcMiniBloco).join('') + (ds.length > 4 ? `<span class="small muted">+${ds.length - 4}</span>` : '')}</div>`;
    };
    const sumSem = (w) => { let t = 0, a = 0; w.forEach(dt => rcDemandas(ymd(dt)).forEach(x => { const l = rcLado(x.quem); if (l === 'T') t += x.fim - x.ini; else if (l === 'A') a += x.fim - x.ini; })); return t || a ? `<span class="rf-t" data-tip="Horas com o lado do Tulio na semana">${rcFh1(t)}</span> <span class="rf-a" data-tip="Horas com o lado da Amanda na semana">${rcFh1(a)}</span>` : '<span class="faint">—</span>'; };
    const sh = false;   /* horas só em "Responsabilidades", embaixo */
    corpo = `<div class="rf-head${sh ? '' : ' rc-sem-horas'}">${RF_WD.map(d => `<div>${rcCel() ? d[0] : d}</div>`).join('')}${sh ? '<div>Horas</div>' : ''}</div>${rows.map(w => `<div class="rf-row${sh ? '' : ' rc-sem-horas'}">${w.map(cel).join('')}${sh ? `<div class="rf-sum">${sumSem(w)}</div>` : ''}</div>`).join('')}`;
  }
  const vistas = `<div class="seg" role="tablist">${[['mes', 'Mês'], ['semana', 'Semana'], ['dia', 'Dia']].map(([k, n]) => `<button type="button" class="${RC.vista === k ? 'on' : ''}" data-act="rc-vista" data-v="${k}">${n}</button>`).join('')}</div>`;
  const ant = RC.vista === 'mes' ? 'Mês anterior' : RC.vista === 'semana' ? 'Semana anterior' : 'Dia anterior', prox = RC.vista === 'mes' ? 'Próximo mês' : RC.vista === 'semana' ? 'Próxima semana' : 'Próximo dia';
  return { title: 'Calendário Rafa', html: `
  <div class="row" style="gap:8px;align-items:center;margin-bottom:14px;flex-wrap:wrap">${vistas}<span class="grow"></span>
    <button class="btn sm rc-circ" data-act="rc-nav" data-d="-1" data-tip="${ant}" aria-label="${ant}">${icon('chevL')}</button><button class="btn sm rc-pill" data-act="rc-hoje" data-tip="Voltar para hoje">Hoje</button><button class="btn sm rc-circ" data-act="rc-nav" data-d="1" data-tip="${prox}" aria-label="${prox}">${icon('chevR')}</button>
    
    ${RC.vista === 'semana' ? `<button class="btn sm rc-pill${RC.resumo ? ' on' : ''}" data-act="rc-resumo" aria-pressed="${!!RC.resumo}" data-tip="${RC.resumo ? 'Voltar para a grade com os horários (mostra os horários vagos)' : 'Resumo: lista dos dias com os compromissos e os horários livres entre eles'}">${RC.resumo ? 'Grade' : 'Resumo'}</button>` : ''}
    <button class="btn sm rc-pill" data-act="rc-comp-novo" data-day="${RC.dia}" data-tip="Marca terapia, médico, escola ou outro compromisso do Rafa">${icon('plus')} Compromisso</button>${RC.vista !== 'mes' && !(RC.vista === 'semana' && RC.resumo) ? `<span class="rc-zoom" role="group" aria-label="Zoom"><button type="button" data-act="rc-zoom" data-d="-1" aria-label="Diminuir zoom" data-tip="Diminuir o zoom da linha do tempo (no Mac: Ctrl + rolagem; no celular: pinça)">${icon('zoomout')}</button><b></b><button type="button" data-act="rc-zoom" data-d="1" aria-label="Aumentar zoom" data-tip="Aumentar o zoom da linha do tempo">${icon('zoomin')}</button></span>` : ''}</div>
  <div class="panel"><div class="panel-b">
    <div class="row between" style="margin-bottom:10px;flex-wrap:wrap;gap:8px"><b>${esc(titulo)}</b></div>
    ${corpo}
    ${rcLegendaHTML(vis)}
  </div></div>${rcPaineisHTML(ym)}` };
};

/* ---------- Qual melhor horário? (texto livre) ----------
   Cada linha é uma possibilidade: datas (dia 21/12, 21 de dezembro, entre 10 e 23 de novembro, em novembro), dias da semana
   (segundas e terças, quartas ou quintas) e horário (às 9h, a partir das 10h, entre 15h e 17h, pela manhã, à tarde, à noite).
   Sem data: próximas 4 semanas. Sem horário: 8h às 18h. "Às 9h" = começa às 9h; os outros são janelas. */
const RC_MES_SA = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const RC_SEM = [['segunda', 0], ['terca', 1], ['quarta', 2], ['quinta', 3], ['sexta', 4], ['sabado', 5], ['domingo', 6]];
const rcSemAcento = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
function rcAnoDe(mes, dia, hoje) {   /* próxima ocorrência da data a partir de hoje */
  const y = Number(hoje.slice(0, 4)); const iso = (yy) => `${yy}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
  return iso(y) >= rcAddDias(hoje, -1) ? iso(y) : iso(y + 1);
}
const rcHr = (h, m) => Number(h) + (m ? Number(m) / 60 : 0);
function rcLerLinha(linha, hoje = ymd(new Date())) {
  let t = ' ' + rcSemAcento(linha).replace(/\s+/g, ' ') + ' ';
  const out = { datas: null, dias: null, ini: 8, fim: 18, exato: null, txt: linha.trim() };
  const MES = '(' + RC_MES_SA.join('|') + ')';
  const H = '(\\d{1,2})(?:[h:](\\d{2}))?';
  let m;
  /* horário */
  if ((m = new RegExp(`(?:entre|das?|de) ${H}\\s*h?\\s*(?:e|as|a|ate) (?:as )?${H}\\s*h`).exec(t))) { out.ini = rcHr(m[1], m[2]); out.fim = rcHr(m[3], m[4]); t = t.replace(m[0], ' '); }
  else if ((m = new RegExp(`(?:a partir d[ae]s?|depois d[ae]s?|apos as) ${H}\\s*h?`).exec(t))) { out.ini = rcHr(m[1], m[2]); out.fim = Math.max(out.ini + 1, 19); t = t.replace(m[0], ' '); }
  else if ((m = new RegExp(`(?:ate as|antes d[ae]s?) ${H}\\s*h?`).exec(t))) { out.fim = rcHr(m[1], m[2]); out.ini = Math.min(7, out.fim - 1); t = t.replace(m[0], ' '); }
  else if ((m = new RegExp(`(?:as|a|para as|pras) ${H}\\s*h\\b|\\b${H.replace('(?:[h:](\\d{2}))?', 'h(\\d{2})?')}\\b`).exec(t))) { const h = m[1] ?? m[3], mm = m[2] ?? m[4]; out.exato = rcHr(h, mm); t = t.replace(m[0], ' '); }
  if (/\bmanha\b/.test(t)) { out.ini = 7; out.fim = 12; } else if (/\btarde\b/.test(t)) { out.ini = 12; out.fim = 18; } else if (/\bnoite\b/.test(t)) { out.ini = 18; out.fim = 21; }
  /* datas */
  const intervalo = (a, b) => { const l = []; for (let d = a; d <= b && l.length < 120; d = rcAddDias(d, 1)) l.push(d); return l; };
  if ((m = new RegExp(`(?:entre|de|do dia|dos dias) (?:o dia |os dias )?(\\d{1,2}) (?:e|a|ate) (?:o dia )?(\\d{1,2}) (?:de ${MES}|\\/(\\d{1,2}))`).exec(t))) {
    const mes = m[3] ? RC_MES_SA.indexOf(m[3]) + 1 : Number(m[4]); const a = rcAnoDe(mes, m[1], hoje); let b = rcAnoDe(mes, m[2], hoje); if (b < a) b = `${Number(a.slice(0, 4))}-${b.slice(5)}`;
    out.datas = intervalo(a, b); t = t.replace(m[0], ' ');
  } else if ((m = /(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/.exec(t))) {
    const l = []; const re = /(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/g; let k;
    while ((k = re.exec(t))) l.push(k[3] ? `${k[3].length === 2 ? '20' + k[3] : k[3]}-${k[2].padStart(2, '0')}-${k[1].padStart(2, '0')}` : rcAnoDe(Number(k[2]), k[1], hoje));
    out.datas = l; t = t.replace(re, ' ');
  } else if ((m = new RegExp(`(?:dia |dias )?(\\d{1,2})(?: (?:e|ou) (\\d{1,2}))? de ${MES}`).exec(t))) {
    const mes = RC_MES_SA.indexOf(m[3]) + 1; out.datas = [rcAnoDe(mes, m[1], hoje), ...(m[2] ? [rcAnoDe(mes, m[2], hoje)] : [])]; t = t.replace(m[0], ' ');
  } else if ((m = new RegExp(`(?:em|no mes de|durante|todo) (?:o mes de )?${MES}`).exec(t))) {
    const mes = RC_MES_SA.indexOf(m[1]) + 1; const a = rcAnoDe(mes, 1, hoje.slice(0, 8) + '01'); const y = Number(a.slice(0, 4)); const n = new Date(y, mes, 0).getDate();
    out.datas = intervalo(a, `${y}-${String(mes).padStart(2, '0')}-${n}`); t = t.replace(m[0], ' ');
  } else if (/\bhoje\b/.test(t)) out.datas = [hoje]; else if (/\bamanha\b/.test(t)) out.datas = [rcAddDias(hoje, 1)];
  else if (/proxima semana|semana que vem/.test(t)) { const seg = rcAddDias(hoje, 7 - rcWd(hoje)); out.datas = intervalo(seg, rcAddDias(seg, 6)); }
  /* dias da semana */
  const ds = RC_SEM.filter(([n]) => new RegExp(`\\b${n}`).test(t)).map(([, k]) => k);
  if (ds.length) out.dias = ds; else if (/dias uteis|semana\b/.test(t) && !out.datas) out.dias = [0, 1, 2, 3, 4];
  return out;
}
function rcOcupado(quem, dia) {
  const l = rcDemandas(dia).filter(x => x.quem === quem).map(x => ({ a: x.ini, b: x.fim, t: x.titulo, online: x.modo === 'online' }));
  if (quem === 'T' && typeof planoFixosDoDia === 'function') { try { planoFixosDoDia(dia).filter(f => !(f[3] && f[3].rafaCal)).forEach(f => l.push({ a: f[0], b: f[1], t: f[2] })); } catch (e) { /* sem rotina */ } }
  if (quem === 'T' && typeof planoEventos === 'function') { try { planoEventos(dia, true).filter(e => !e.diaTodo && e.ocupa !== false).forEach(e => l.push({ a: e.ini, b: e.fim, t: e.titulo })); } catch (e) { /* sem agenda */ } }
  return l;
}
/* Nota de cada horário: folga até o compromisso mais perto (quanto mais, melhor, até 2 h), dia sem nada da pessoa ganha,
   cedo demais ou tarde demais perde um pouco, e datas mais próximas ganham levemente. */
function rcMelhores(txt, dur, quem, online, agoraMs = Date.now()) {
  const hoje = ymd(new Date(agoraMs)); const agoraH = new Date(agoraMs).getHours() + new Date(agoraMs).getMinutes() / 60;
  const margem = (online ? 10 : 30) / 60; const cands = []; const semVaga = [];
  String(txt || '').split(/\n|;/).map(x => x.trim()).filter(Boolean).forEach(linha => {
    const r = rcLerLinha(linha, hoje); let datas = r.datas || Array.from({ length: 28 }, (_, i) => rcAddDias(hoje, i));
    if (r.dias) datas = datas.filter(d => r.dias.includes(rcWd(d)));
    else if (!r.datas) datas = datas.filter(d => rcWd(d) < 5);
    datas = datas.filter(d => d >= hoje); let achou = 0;
    datas.forEach(dia => {
      const oc = rcOcupado(quem, dia); const starts = [];
      if (r.exato != null) starts.push(r.exato); else for (let h = r.ini; h + dur <= r.fim + 1e-6; h += 0.25) starts.push(h);
      starts.forEach(h => {
        if (dia === hoje && h < agoraH + 1) return;
        const m2 = (o) => o.online || online ? 10 / 60 : margem;
        if (oc.some(o => h < o.b + m2(o) - 1e-6 && h + dur > o.a - m2(o) + 1e-6)) return;
        const gaps = oc.map(o => o.b <= h ? h - o.b : o.a - (h + dur)).filter(g => g >= 0);
        const folga = gaps.length ? Math.min(...gaps) : 3;
        const dist = Math.round((new Date(dia + 'T12:00:00') - new Date(hoje + 'T12:00:00')) / 864e5);
        const nota = Math.min(folga, 2) * 10 + (oc.length ? 0 : 6) - (h < 8 ? 4 : 0) - (h + dur > 19 ? 4 : 0) - dist * 0.15 + (r.exato != null ? 3 : 0);
        cands.push({ dia, h, nota, folga, livre: !oc.length, linha: r.txt }); achou++;
      });
    });
    if (!achou) semVaga.push(r.txt);
  });
  /* o melhor horário de cada dia, do melhor para o pior */
  const porDia = {}; cands.forEach(c => { if (!porDia[c.dia] || c.nota > porDia[c.dia].nota) porDia[c.dia] = c; });
  return { lista: Object.values(porDia).sort((a, b) => b.nota - a.nota).slice(0, 8), semVaga };
}
ACTIONS['rc-melhor'] = () => {
  const txt = document.getElementById('rc-m-txt').value; db.setSetting('rafaMelhorTxt', txt);
  const dur = Number(document.getElementById('rc-m-dur').value) / 60, quem = document.getElementById('rc-m-quem').value, online = document.getElementById('rc-m-on').checked;
  const box = document.getElementById('rc-m-res'); if (!box) return;
  if (!txt.trim()) { box.innerHTML = '<div class="small muted">Escreva quando dá (ex.: "terças de manhã" ou "dia 21/12 a partir das 10h").</div>'; return; }
  const { lista, semVaga } = rcMelhores(txt, dur, quem, online);
  const motivo = (c) => c.livre ? `${esc(rcNome(quem).split(' (')[0])} sem nada nesse dia` : c.folga >= 2 ? 'longe de outros compromissos' : `${rcFh(c.folga)} de folga até o compromisso mais perto`;
  box.innerHTML = (lista.length ? lista.map((c, i) => `<div class="row rc-mel-l" style="gap:10px;align-items:center"><span class="rc-mel-n${i === 0 ? ' top' : ''}" data-tip="${i === 0 ? 'Melhor opção' : 'Posição na lista'}">${i + 1}</span><span class="grow"><b>${RF_WD[rcWd(c.dia)]}, ${esc(fmtDate(c.dia))} · ${rcFh(c.h)}–${rcFh(c.h + dur)}</b><br><span class="small muted">${motivo(c)} · ${esc(c.linha)}</span></span><button type="button" class="btn sm" data-act="rc-comp-novo" data-day="${c.dia}" data-ini="${rcHM(c.h)}" data-fim="${rcHM(c.h + dur)}" data-quem="${quem}" data-tip="Cria o compromisso neste horário">${icon('plus')} Marcar</button></div>`).join('') : '<div class="small muted">Nenhum horário livre nessas possibilidades.</div>')
    + (semVaga.length ? `<div class="small rc-alert" style="margin-top:6px">Sem vaga: ${semVaga.map(esc).join(' · ')}</div>` : '');
};

/* ---------- blocos coloridos (cor de quem está com ele) ---------- */
function rcTextoSobre(hex) { const h = String(hex || '').replace('#', ''); if (h.length < 6) return '#111'; const [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); return (0.299 * r + 0.587 * g + 0.114 * b) > 165 ? '#111' : '#fff'; }
function rcBlocoEstilo(d) { if (d.auto && d.quem) { const c = rcCor(d.quem); return `background:color-mix(in srgb, ${c} 20%, transparent);color:${rcTextoSobre(c) === '#fff' ? '#111' : '#111'}`; }   /* almoço: bloco especial, cor da pessoa a 20% */
  if (d.cor) return `background:${d.cor};color:${rcTextoSobre(d.cor)}`;
  if (!d.quem) return rcFalta(d) ? 'background:#111;color:#fff;box-shadow:inset 0 0 0 2px #EAB308' : 'background:#111;color:#fff';   /* sem responsável: preto (com contorno amarelo quando precisa de alguém) */ const c = rcCor(d.quem); return `background:${c};color:${rcTextoSobre(c)}`; }
const rcQuemCurto = (d) => d.quem ? esc(rcNome(d.quem).split(' (')[0]) : rcFalta(d) ? 'quem foi?' : '';
const rcBlocoTip = (d) => esc(`${rcFh(d.ini)}–${rcFh(d.fim)} ${d.titulo}${d.modo === 'online' ? ' (online)' : ''}\n${d.quem ? 'Com ' + rcNome(d.quem) : d.precisa ? 'Sem responsável' : 'Não precisa de ninguém'}\nClique para escolher quem vai${d.fonte === 'c' ? ' ou editar' : ''}`);

/* Semana no celular: lista de dias, um embaixo do outro, com os compromissos em cartões grandes na cor de quem vai. */
function rcAgendaHTML(dias) {
  const hoje = ymd(new Date());
  return `<div class="rc-agenda">${dias.map(dia => { const ds = rcDemandas(dia), ch = rcChoques(dia, ds); const comCh = new Set(ch.flatMap(c => [c.a.id, c.b.id]));
    const livres = []; let t = 7; ds.forEach(d => { if (d.ini - t >= 0.5) livres.push([t, d.ini]); t = Math.max(t, d.fim); }); if (19 - t >= 0.5) livres.push([t, 19]);
    const itens = [...ds.map(d => ({ a: d.ini, d })), ...livres.map(([a, b]) => ({ a, livre: [a, b] }))].sort((x, y) => x.a - y.a);
    return `<div class="rc-ag-dia${dia === hoje ? ' hoje' : ''}">${rcCabDia(dia)}${itens.map(x => x.livre ? `<div class="rc-ag-livre" data-act="rc-comp-novo" data-day="${dia}" data-ini="${rcHM(x.livre[0])}" data-fim="${rcHM(Math.min(x.livre[1], x.livre[0] + 1))}" data-tip="Horário livre do Rafa: toque para marcar um compromisso">livre ${rcFh(x.livre[0])}–${rcFh(x.livre[1])}</div>` : (d => `<div class="rc-ag-bl${comCh.has(d.id) ? ' choque' : ''}" style="${rcBlocoEstilo(d)}" data-act="rc-dia" data-day="${dia}" data-tip="${rcBlocoTip(d)}">${d.diaTodo ? '' : `<span class="rc-ag-h">${rcFh(d.ini)}–${rcFh(d.fim)}</span>`}<b>${esc(d.titulo)}</b><span>${rcQuemCurto(d)}</span></div>`)(x.d)).join('')}</div>`; }).join('')}</div>`;
}

/* Rotina da semana no painel: cada dia com os itens em blocos na cor de quem está com ele (vale a rotina em vigor naquela semana). */
function rcRotSemanaHTML(hoje) {
  const seg = rcAddDias(hoje, -rcWd(hoje));
  const dias = Array.from({ length: 7 }, (_, i) => rcAddDias(seg, i)).filter(d => rcItensDoDia(d).length);
  if (!dias.length) return '<div class="small muted">Nenhum item na rotina.</div>';
  return `<div class="rc-rs">${dias.map(dia => { const ds = rcDemandas(dia).filter(d => d.fonte === 'r');
    return `<div class="rc-rs-d"><span class="rc-rs-n">${RF_WD[rcWd(dia)]}</span><div class="rc-rs-l">${ds.map(d => `<span class="rc-mb rc-rs-b" style="${rcBlocoEstilo(d)}" data-tip="${rcBlocoTip(d)}"><b>${rcFh(d.ini)}–${rcFh(d.fim)} ${esc(d.titulo)}</b><span>${d.dorme ? 'quem dormiu com ele' + (d.quem ? ' · ' + rcQuemCurto(d) : '') : rcQuemCurto(d)}</span></span>`).join('')}</div></div>`; }).join('')}</div>`;
}

/* Zoom com Ctrl + rolagem (Mac) e pinça (celular) na linha do tempo; no celular, a semana abre rolada no dia de hoje. */
if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('wheel', (e) => { if (!e.ctrlKey || !e.target.closest || !e.target.closest('[data-rc-zoom]')) return; e.preventDefault(); clearTimeout(rcZoomPara._t); const alvo = rcPx() * (e.deltaY < 0 ? 1.12 : 0.89); rcZoomPara._t = setTimeout(() => rcZoomPara(alvo), 60); }, { passive: false });
  /* Safari: a pinça na linha do tempo é o zoom do calendário, não o zoom da página (que deslocava a barra do cronômetro) */
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(ev => document.addEventListener(ev, (e) => { if (e.target.closest && e.target.closest('[data-rc-zoom], .rc-grade-wrap')) e.preventDefault(); }, { passive: false }));
  let pinca = null;
  const dist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  document.addEventListener('touchstart', (e) => { if (e.touches.length === 2 && e.target.closest && e.target.closest('[data-rc-zoom]')) pinca = { d: dist(e.touches), px: rcPx() }; }, { passive: true });
  if (typeof toqueAtivo === 'function') toqueAtivo('.rc-grade-wrap', (e) => { if (!pinca || e.touches.length !== 2) return; e.preventDefault(); const g = e.target.closest('.rc-grade'); if (g) g.style.transform = `scaleY(${dist(e.touches) / pinca.d})`; });
  document.addEventListener('touchend', (e) => { if (!pinca || e.touches.length) return; const g = document.querySelector('.rc-grade'); const esc = g && g.style.transform ? Number(/scaleY\(([\d.]+)\)/.exec(g.style.transform)?.[1] || 1) : 1; const px = pinca.px * esc; pinca = null; if (g) g.style.transform = ''; rcZoomPara(px); });
  const rolarHoje = () => { const w = document.querySelector('.rc-grade-wrap'); const h = w && w.querySelector('.rc-cab.hoje'); const sem = w && w.querySelector('.rc-cab')?.dataset.day; if (w && h && w.scrollWidth > w.clientWidth && !w.dataset.rolou && RC.semRolada !== sem) { w.dataset.rolou = '1'; RC.semRolada = sem;   /* só na primeira vez que a semana aparece; redesenhos depois não mexem na rolagem */ if (rcDeitado()) { if (rcWd(h.dataset.day) >= 5) w.scrollLeft = w.scrollWidth; } else w.scrollLeft = Math.max(0, h.offsetLeft - 32); } };   /* deitado: abre de seg a sex; no fim de semana, já mostra sáb e dom */
  if (typeof MutationObserver !== 'undefined') new MutationObserver(() => { if (typeof S === 'undefined' || S.route === 'rafacal') rolarHoje(); }).observe(document.documentElement, { childList: true, subtree: true });
}
/* Semana/Dia: puxar para o lado além da borda passa para a próxima semana (ou dia); para o outro lado, a anterior.
   Celular: quando a rolagem chega ao fim, a grade acompanha o dedo; soltando depois de ~70 px ela sai de lado e a nova
   semana entra deslizando (abre na segunda; voltando, abre no domingo). Mac: rolagem lateral do trackpad na borda. */
const rcBordas = (w) => ({ ini: !w || w.scrollLeft <= 2, fim: !w || w.scrollLeft + w.clientWidth >= w.scrollWidth - 2 });
function rcVirarSemana(d) {
  if (RC.vista !== 'semana' && RC.vista !== 'dia') return;
  const g0 = document.querySelector('.rc-grade');
  const troca = () => {
    RC.animar = 0; RC.rolarIni = false; RC.rolarFim = false; RC._virando = d; setTimeout(() => { RC._virando = 0; }, 900);   /* trava de segurança */
    ACTIONS['rc-nav']({ dataset: { d } });
    /* depois de redesenhar: posiciona a rolagem e faz a semana nova entrar deslizando */
    const entra = (tent = 0) => { const w = document.querySelector('.rc-grade-wrap'), g = w && w.querySelector('.rc-grade'); if (!g) { if (tent < 10) requestAnimationFrame(() => entra(tent + 1)); return; }
      w.dataset.rolou = '1'; RC.semRolada = w.querySelector('.rc-cab')?.dataset.day; w.scrollLeft = d > 0 ? 0 : w.scrollWidth;
      g.style.transition = 'none'; g.style.transform = `translateX(${d > 0 ? 35 : -35}%)`; g.style.opacity = '0.2'; void g.offsetWidth;
      g.style.transition = 'transform .32s cubic-bezier(.2,.8,.2,1), opacity .32s ease'; g.style.transform = ''; g.style.opacity = '';
      setTimeout(() => { g.style.transition = ''; RC._virando = 0; }, 360); };
    requestAnimationFrame(() => requestAnimationFrame(() => entra()));
  };
  if (g0) { g0.style.transition = 'transform .18s ease-in, opacity .18s ease-in'; g0.style.transform = `translateX(${d > 0 ? -40 : 40}%)`; g0.style.opacity = '0'; setTimeout(troca, 170); } else troca();
}
if (typeof document !== 'undefined' && document.addEventListener) {
  let tq = null;
  document.addEventListener('touchstart', (e) => { const w = e.target.closest && e.target.closest('.rc-grade-wrap'); if (!w || e.touches.length !== 1 || RC._virando) { tq = null; return; } tq = { w, x: e.touches[0].clientX, y: e.touches[0].clientY, xBorda: null, dir: 0, horiz: null }; }, { passive: true });
  if (typeof toqueAtivo === 'function') toqueAtivo('.rc-grade-wrap', (e) => { if (!tq || e.touches.length !== 1) return; const t = e.touches[0]; const dx = t.clientX - tq.x, dy = t.clientY - tq.y;
    if (tq.horiz == null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) tq.horiz = Math.abs(dx) > Math.abs(dy);
    if (!tq.horiz) return;
    const b = rcBordas(tq.w); const vai = t.clientX < (tq.lastX ?? tq.x) ? 1 : -1; tq.lastX = t.clientX;
    if (tq.xBorda == null && ((vai > 0 && b.fim) || (vai < 0 && b.ini))) { tq.xBorda = t.clientX; tq.dir = vai; }
    if (tq.xBorda == null) return;
    const puxa = (tq.xBorda - t.clientX) * tq.dir; if (puxa <= 0) { const g = tq.w.querySelector('.rc-grade'); if (g) g.style.transform = ''; return; }
    if (e.cancelable) e.preventDefault(); const g = tq.w.querySelector('.rc-grade'); if (g) { g.style.transition = 'none'; g.style.transform = `translateX(${-tq.dir * Math.min(puxa * 0.6, 140)}px)`; g.style.opacity = String(1 - Math.min(puxa, 200) / 500); }
  });
  document.addEventListener('touchend', (e) => { if (!tq) return; const q = tq; tq = null; if (q.xBorda == null) return; const t = e.changedTouches[0]; const puxa = (q.xBorda - t.clientX) * q.dir; const g = q.w.querySelector('.rc-grade');
    if (puxa > 70) { rcVirarSemana(q.dir); return; }
    if (g) { g.style.transition = 'transform .22s ease, opacity .22s ease'; g.style.transform = ''; g.style.opacity = ''; setTimeout(() => { g.style.transition = ''; }, 240); } }, { passive: true });
  let acc = 0, trava = 0;
  document.addEventListener('wheel', (e) => { if (e.ctrlKey) return; const w = e.target.closest && e.target.closest('.rc-grade-wrap'); if (!w || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    const b = rcBordas(w); if ((e.deltaX > 0 && !b.fim) || (e.deltaX < 0 && !b.ini)) { acc = 0; return; }
    if (Date.now() < trava) return; acc += e.deltaX; if (Math.abs(acc) > 160) { trava = Date.now() + 900; const d = acc > 0 ? 1 : -1; acc = 0; rcVirarSemana(d); } }, { passive: true });
}
/* Girar o celular: ao passar de em pé para deitado (e vice-versa), a tela se redesenha no layout certo. Deitado vale o layout largo (semana inteira). */
if (typeof window !== 'undefined' && window.matchMedia) { try { ['(max-width: 760px)', RC_DEITADO].forEach(q => window.matchMedia(q).addEventListener('change', () => { if (document.querySelector('.rc-grade, .rc-agenda, .rc-cel')) render(); })); } catch (e) { /* navegador antigo */ } }

/* Legenda no fim do calendário: cada pessoa com a sua cor, mais os sinais. */
function rcLegendaHTML(dias = []) {
  const ds = dias.flatMap(d => rcDemandas(d)); const quem = new Set(ds.map(d => d.quem).filter(Boolean)); const temSem = ds.some(d => !d.quem);
  const temCh = dias.some(d => rcChoques(d).length);
  return `<div class="rc-legenda2">${rcPessoas().filter(p => quem.has(p.id)).map(p => `<span class="rc-lg"><i style="background:${p.cor}"></i>${esc(p.nome.split(' (')[0])}</span>`).join('')}${temSem ? '<span class="rc-lg"><i style="background:#111"></i>Sem responsável</span>' : ''}${temCh ? '<span class="rc-lg rc-lg-t"><i class="rc-lg-ch"></i>Vermelho = choque de horário</span>' : ''}<span class="rc-lg rc-lg-t"><b>T</b>/<b class="rf-a">A</b>&nbsp;Letra = com quem ele dorme</span></div>`;
}
/* Lista do que passou sem responsável (no mês): clicar abre o dia para escolher quem foi. */
ACTIONS['rc-semquem'] = (el) => {
  const l = rcStatsMes(el.dataset.ym || RF.ym).semQuemL;
  openLayer({ html: `<div class="dh"><h2>Falta dizer quem foi</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div>
    <div class="db stack" style="gap:6px">${l.length ? l.map(d => `<button type="button" class="rc-comp-l rc-sq" data-act="rc-dia" data-day="${d.dia}" data-tip="Abrir o dia para escolher quem foi"><span class="mono">${esc(fmtDate(d.dia))} ${rcFh(d.ini)}</span><span class="rc-tt">${esc(d.titulo)}</span><span class="small rc-alert">escolher</span></button>`).join('') : '<div class="small muted">Nada pendente neste mês.</div>'}</div>` });
};

/* Abrir a pasta/arquivo de um item da ficha (iCloud). No app do Mac abre direto; fora dele, copia o caminho. */
ACTIONS['rc-fi-abrir'] = async (el) => {
  const p = el.dataset.path; if (!p) return;
  if (/^https?:\/\//i.test(p)) { if (typeof isMacApp === 'function' && isMacApp()) { try { window.webkit.messageHandlers.tempo.postMessage({ type: 'open', url: p }); return; } catch (e) { /* cai no navegador do app */ } } window.open(p, '_blank', 'noopener'); return; }   // link (Dropbox, Drive…): abre no navegador
  if (typeof isMacApp === 'function' && isMacApp()) { try { window.webkit.messageHandlers.tempo.postMessage({ type: 'open', path: p, abrir: true }); } catch (e) { toast('Não consegui abrir.'); } return; }
  try { await navigator.clipboard.writeText(p); toast('Caminho copiado. No app do Mac abre com um clique.'); } catch (e) { toast('Abra pelo app do Mac para abrir a pasta.'); }
};

/* ---------- Ficha do Rafa: tela própria (menu Filho) ---------- */
VIEWS.rafaficha = () => {
  const f = rcFicha(); const ehNum = (x) => /^(cpf|rg|carteirinha)\b/i.test(x.k) && x.v;
  const dados = f.filter(x => !x.link || ehNum(x)), docs = f.filter(x => x.link && !ehNum(x));   /* CPF, RG e carteirinha ficam nos Dados, com Copiar e Abrir */
  const abrir = (x) => `<button type="button" class="btn sm" data-act="rc-fi-abrir" data-path="${esc(x.link)}" data-tip="${esc(/^https?:/i.test(x.link) ? 'Abrir o arquivo (' + (x.link.split('/')[2] || 'link') + ')' : 'Abrir a pasta no iCloud (no app do Mac abre com um clique; fora dele copia o caminho)')}">${icon(/^https?:/i.test(x.link) ? 'doc' : 'folder')} Abrir</button>`;
  const nome = (f.find(x => /nome completo/i.test(x.k)) || {}).v || 'Rafael';
  const nasc = (f.find(x => /nascimento/i.test(x.k) && x.v) || {}).v;
  let idade = '';
  if (nasc && /^\d{2}\/\d{2}\/\d{4}/.test(nasc)) { const [d, m, y] = nasc.slice(0, 10).split('/').map(Number); const h = new Date(); let a = h.getFullYear() - y; if (h.getMonth() + 1 < m || (h.getMonth() + 1 === m && h.getDate() < d)) a--; idade = `${a} anos`; }
  const rems = typeof rcRemedios === 'function' ? rcRemedios().filter(r => rcRemVale(r, ymd(new Date()))) : [];
  return { title: 'Ficha do Rafa', html: `
  <div class="row" style="gap:8px;align-items:center;margin-bottom:14px"><span class="grow"></span><button class="btn sm" data-act="rc-ficha" data-tip="Edita os campos da ficha: valores e links dos documentos">${icon('edit')} Editar ficha</button></div>
  <div class="grid2">
    <div class="panel"><div class="panel-b stack" style="gap:2px"><div class="rc-fi-nome">${esc(nome)}</div><div class="small muted">${idade}</div>${(() => {
      const val = (x) => `<span class="rc-fi-v"><span class="${x.v ? (ehNum(x) ? 'mono' : '') : 'faint'}">${x.v ? esc(x.v) : '—'}</span>${ehNum(x) ? `<span class="rc-fi-bts"><button type="button" class="rc-ic" data-act="rc-copiar" data-v="${esc(x.v)}" aria-label="Copiar ${esc(x.k)}" data-tip="Copiar o número de ${esc(x.k)}">${icon('copy')}</button>${x.link ? `<button type="button" class="rc-ic" data-act="rc-fi-abrir" data-path="${esc(x.link)}" aria-label="Abrir documento" data-tip="Abrir o documento de ${esc(x.k)}">${icon('doc')}</button>` : ''}</span>` : ''}</span>`;
      const linhaG = x => `<div class="rc-fi-dl"><span class="muted">${esc(x.k)}</span>${val(x)}</div>`;
      const solto = x => `<div class="rc-fi-g">${esc(x.k)}</div><div class="rc-fi-dl rc-fi-solo">${val(x)}</div>`;
      const ORD = [/^nasc/i, /^cpf/i, /^rg\b/i, /^tipo sang/i];
      const pos = (k) => { const n = ORD.findIndex(r => r.test(k)); return n < 0 ? 50 : n; };
      const base = dados.filter(x => !/nome completo/i.test(x.k)); const soltos = base.filter(x => !x.g).sort((a, b) => pos(a.k) - pos(b.k));
      const grupos = [...new Set(base.filter(x => x.g).map(x => x.g))];
      const antes = soltos.filter(x => pos(x.k) < 50), depois = soltos.filter(x => pos(x.k) >= 50);
      return antes.map(solto).join('') + grupos.map(g => `<div class="rc-fi-g">${esc(g)}</div>` + base.filter(x => x.g === g).map(linhaG).join('')).join('') + depois.map(solto).join(''); })()}<button class="btn sm" data-act="rc-fi-novo" style="align-self:flex-start;margin-top:10px" data-tip="Adiciona um campo à ficha: título, informação e link (opcional)">${icon('plus')} Adicionar campo</button></div></div>
    <div class="panel"><div class="panel-h"><h3>Documentos</h3><span class="small muted">abrem no Dropbox ou na pasta</span></div><div class="panel-b stack" style="gap:6px">${docs.map(x => `<div class="rc-fi-doc"><span class="rc-fi-ic">${icon(/^https?:/i.test(x.link) ? 'doc' : 'folder')}</span><span class="grow"><b>${esc(x.k)}</b>${x.v ? `<br><span class="small muted mono">${esc(x.v)}</span>` : ''}</span>${abrir(x)}</div>`).join('') || '<div class="small muted">Nenhum documento com link.</div>'}</div></div>
  </div>
  <div class="panel" style="margin-top:14px"><div class="panel-h"><h3>Remédios em uso</h3><span class="grow"></span><button class="btn sm" data-act="rc-rem-novo" data-tip="Cadastra um remédio fixo ou de doença">${icon('plus')} Remédio</button></div><div class="panel-b stack" style="gap:2px">${rems.map(x => `<button type="button" class="rc-comp-l rc-rem-l rc-rem-bt" data-act="rc-rem-edit" data-id="${x.id}" data-tip="Editar este remédio">${icon('pilula')}<span class="rc-tt"><b>${esc(x.nome)}</b> ${esc(x.dose)} <span class="faint">${esc(x.horarios)}</span></span><span class="small muted">${x.tipo === 'doenca' ? 'até ' + esc(fmtDate(x.fim)) : 'uso contínuo'}</span></button>`).join('') || '<div class="small muted">Nenhum remédio em uso.</div>'}</div></div>` };
};

/* Copiar: aviso no centro da tela, some em 3 s ou ao tocar em qualquer lugar */
function rcAvisoCentro(txt, sub) {
  document.querySelector('.rc-pop')?.remove();
  const d = document.createElement('div'); d.className = 'rc-pop'; d.setAttribute('role', 'status');
  d.innerHTML = `<div class="rc-pop-c">${icon('check')}<b>${esc(txt)}</b>${sub ? `<span class="mono">${esc(sub)}</span>` : ''}</div>`;
  const fora = () => { d.remove(); document.removeEventListener('pointerdown', fora, true); };
  document.body.appendChild(d); setTimeout(fora, 3000); setTimeout(() => document.addEventListener('pointerdown', fora, true), 50);
}
ACTIONS['rc-copiar'] = async (el) => { try { await navigator.clipboard.writeText(el.dataset.v); rcAvisoCentro('Copiado', el.dataset.v); } catch (e) { toast('Não consegui copiar.'); } };

/* Novo campo da ficha: título, informação e link. Relê o banco antes de gravar, para não apagar o que mudou em outro lugar. */
ACTIONS['rc-fi-novo'] = () => {
  const l = openLayer({ html: `<div class="dh"><h2>Adicionar campo</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div>
    <div class="db stack" style="gap:10px">
      <div class="field"><label for="fn-k">Título</label><input id="fn-k" class="input" placeholder="ex.: CPF, Cartão do SUS" autocomplete="off"></div>
      <div class="field"><label for="fn-v">Informação</label><input id="fn-v" class="input" placeholder="ex.: o número" autocomplete="off"></div>
      <div class="field"><label for="fn-l">Link <span class="faint">(opcional)</span></label><input id="fn-l" class="input" placeholder="link do documento (Dropbox, Drive…)" autocomplete="off"></div>
      <div class="small muted">Título que começa com CPF, RG ou Carteirinha aparece em destaque, com Copiar e Abrir.</div></div>
    <div class="df"><button class="btn" data-act="close-layer">Cancelar</button><button class="btn primary" data-fn="ok">Adicionar</button></div>` });
  setTimeout(() => l.box.querySelector('#fn-k')?.focus(), 30);
  l.box.addEventListener('click', async (e) => { if (!e.target.closest('[data-fn]')) return;
    const k = l.box.querySelector('#fn-k').value.trim(), v = l.box.querySelector('#fn-v').value.trim(), link = l.box.querySelector('#fn-l').value.trim();
    if (!k) { l.box.querySelector('#fn-k').focus(); return toast('Escreva o título.'); }
    if (!v && !link) { l.box.querySelector('#fn-v').focus(); return toast('Escreva a informação ou cole um link.'); }
    try { if (typeof db.refresh === 'function') await db.refresh(); } catch (x) { /* segue com o que tem */ }
    db.setSetting('rafaFicha', [...rcFicha(), { k, v, ...(link ? { link } : {}) }]); l.close(); db.emit(); toast('Campo adicionado');
  });
};

/* Remédio de doença no calendário: uma marca em cada horário, por cima dos blocos (ou sozinha se não tiver nada). */
function rcRemHoras(txt) { const out = []; const re = /(\d{1,2})\s*(?:h|:)\s*(\d{2})?/gi; let m; while ((m = re.exec(String(txt || '')))) { const h = Number(m[1]) + (m[2] ? Number(m[2]) / 60 : 0); if (h >= 0 && h < 24) out.push(h); } return out; }
function rcRemMarcasHTML(dia) {
  if (typeof rcRemedios !== 'function') return '';
  return rcRemedios().filter(r => r.tipo === 'doenca' && rcRemVale(r, dia)).flatMap(r => rcRemHoras(r.horarios).filter(h => h >= RC_H0 && h < RC_H1).map(h => `<div class="rc-rem" style="top:calc(${(h - RC_H0) * rcPx()}px - (var(--fs, 12px) + 6px) / 2)" data-act="rc-rem-edit" data-id="${r.id}" data-tip="${esc(`Remédio às ${rcFh(h)}: ${r.nome}${r.dose ? ' · ' + r.dose : ''}${r.quem ? '\nQuem dá: ' + rcNome(r.quem) : ''}\naté ${fmtDate(r.fim)}`)}">${icon('pilula')}<b>${esc(r.nome)}</b><span>${rcFh(h)}</span></div>`)).join('');
}

/* Painéis do Calendário Rafa: todos abrem e fecham pela seta do título (a Rotina tem a sua, fechada por padrão; os outros começam abertos). */
const rcPanFechados = () => { try { return JSON.parse(localStorage.getItem('rafaPaineisFechados') || '{}') || {}; } catch (e) { return {}; } };
ACTIONS['rc-pan-tg'] = (el) => { const f = rcPanFechados(); f[el.dataset.k] = !f[el.dataset.k]; try { localStorage.setItem('rafaPaineisFechados', JSON.stringify(f)); } catch (e) { /* sem storage */ } render(); };
function rcRetrateis(html) {
  const f = rcPanFechados();
  return html.replace(/<div class="panel"( style="[^"]*")?><div class="panel-h"><h3>([^<]+)<\/h3>/g, (m, st, t) => {
    const k = t.toLowerCase().replace(/[^a-z]+/g, ''); const fe = !!f[k];
    return `<div class="panel${fe ? ' rc-fechado' : ''}"${st || ''}><div class="panel-h"><button type="button" class="rc-pan-tg" data-act="rc-pan-tg" data-k="${k}" aria-expanded="${!fe}" data-tip="${fe ? 'Abrir' : 'Fechar'}"><span class="rc-rot-chev">${icon(fe ? 'chevR' : 'chevD')}</span><h3>${t}</h3></button>`;
  });
}

ACTIONS['rc-resp-mes'] = (el) => { const d = Number(el.dataset.d); if (!d) { RC.respYm = null; return render(); } const base = RC.respYm || RF.ym || ymd(new Date()).slice(0, 7); const [y, m] = base.split('-').map(Number); RC.respYm = ymd(new Date(y, m - 1 + d, 1)).slice(0, 7); render(); };

/* Janela do dia: trocar quem leva já pinta o bloco com a cor da pessoa */
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('change', (e) => { const sel = e.target.closest && e.target.closest('.rc-dbl .rc-qd'); if (!sel) return; const bl = sel.closest('.rc-dbl'); sel.classList.toggle('vazio', !sel.value); const c = sel.value ? rcCor(sel.value) : '#111'; bl.style.background = c; bl.style.color = sel.value ? rcTextoSobre(c) : '#fff'; bl.style.boxShadow = sel.value ? 'none' : ''; });

/* tocar no bloco da janela do dia abre o horário (começo e fim) para mudar só naquele dia */
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('click', (e) => { const bl = e.target.closest && e.target.closest('.rc-dbl'); if (!bl || e.target.closest('select, input, button')) return; const h = bl.querySelector('.rc-dbl-h'); if (h) { h.hidden = !h.hidden; bl.classList.toggle('aberto', !h.hidden); if (!h.hidden) h.querySelector('input')?.focus(); } });

/* Arrastar e redimensionar blocos na grade do Rafa (V3.03.53): mover (hora, e dia para compromissos) e puxar a borda de baixo. Pontos de 15 min. */
(function () {
  let g = null, mexeu = false;
  document.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.pointerType === 'touch' || !e.target.closest) return;
    const el = e.target.closest('.rc-bl[data-rcf]'); if (!el || !/^[cr]$/.test(el.dataset.rcf)) return;
    g = { el, modo: e.target.closest('.rc-rz') ? 'rz' : 'mv', fonte: el.dataset.rcf, id: el.dataset.rid, dia: el.closest('.rc-col')?.dataset.day || el.dataset.day, ini: Number(el.dataset.rini), fim: Number(el.dataset.rfim), y0: e.clientY, x0: e.clientX, top0: el.offsetTop, h0: el.offsetHeight };
    mexeu = false;
  }, true);
  const calc = (e) => { const dh = (e.clientY - g.y0) / rcPx(); const q = (v) => Math.round(v * 4) / 4;
    if (g.modo === 'rz') return [g.ini, Math.max(g.ini + 0.25, Math.min(RC_H1, q(g.fim + dh)))];
    const dur = g.fim - g.ini, a = Math.max(RC_H0, Math.min(RC_H1 - dur, q(g.ini + dh))); return [a, a + dur]; };
  document.addEventListener('pointermove', (e) => {
    if (!g) return; if (!mexeu && Math.hypot(e.clientX - g.x0, e.clientY - g.y0) < 4) return;
    mexeu = true; g.el.classList.add('arrastando'); const [a, b] = calc(e);
    g.el.style.top = ((a - RC_H0) * rcPx()) + 'px'; g.el.style.height = Math.max(18, (b - a) * rcPx() - 2) + 'px';
    if (g.modo === 'mv') g.el.style.transform = `translateX(${e.clientX - g.x0}px)`;
  });
  document.addEventListener('pointerup', (e) => {
    if (!g) return; const x = g; g = null; x.el.classList.remove('arrastando'); x.el.style.transform = '';
    if (!mexeu) return; g = null; const [a, b] = (() => { g = x; const r = calc(e); g = null; return r; })();
    window.__rcMoveu = true; setTimeout(() => { window.__rcMoveu = false; }, 0);   /* o clique que vem depois do arrastar não abre o dia */
    let dia = x.dia; if (x.modo === 'mv' && x.fonte === 'c') { x.el.style.pointerEvents = 'none'; const col = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.rc-col'); x.el.style.pointerEvents = ''; if (col?.dataset.day) dia = col.dataset.day; }
    if (x.fonte === 'c') { const l = rcComps().map(c => c.id === x.id ? { ...c, dia, ini: rcHM(a), fim: rcHM(b) } : c); db.setSetting('rafaComp', l); }
    else { const ov = { ...(db.setting('rafaRotDia', {}) || {}) }; ov[x.dia + '|' + x.id] = { ini: rcHM(a), fim: rcHM(b) }; db.setSetting('rafaRotDia', ov); }
    db.emit(); toast(`${rcHM(a)}–${rcHM(b)}${x.fonte === 'r' ? ' · só neste dia' : ''}`);
  });
  document.addEventListener('click', (e) => { if (window.__rcMoveu && e.target.closest?.('.rc-bl')) { e.stopPropagation(); e.preventDefault(); } }, true);
})();
