/* Localização pelo iPhone (V3.04.45). O app Atalhos do iPhone manda "chegou" ou "saiu" de um lugar para /api/local/evento
   (com a chave de Configurações › Integrações). O servidor guarda no setting localEventos (400 últimos).
   Principal: Relatórios › Trajetos monta as saídas de casa (ida, tempo lá e volta) por lugar.
   Opcional (localReuniao): chegou num cliente → "Iniciar reunião?"; saiu → "Encerrar a reunião?". Casa nunca pergunta. */
const LOCAL_URL = 'https://apptempo-abon.vercel.app/api/local/evento';
const LOCAL_MAX_MS = 6 * 3600e3;   // evento mais velho que isso (app fechado o dia todo) não vira pergunta
const localNorm = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const localEhCasa = (lugar) => /^(casa|home|minha casa|em casa)$/.test(localNorm(lugar));

/* Chave pessoal (32 letras e números). Gerada uma vez; "Gerar outra" invalida a antiga. */
function localChave(gerar) {
  let k = db.setting('localChave', '');
  if (!k || gerar) {
    const b = new Uint8Array(24); crypto.getRandomValues(b);
    k = Array.from(b, x => 'abcdefghijkmnpqrstuvwxyz23456789'[x % 32]).join('');
    db.setSetting('localChave', k);
  }
  return k;
}

/* Projeto do lugar: o nome do cliente, do projeto ou da agência aparece no nome do lugar (ou o contrário);
   senão, o evento da agenda daquele horário. Entre vários, o usado por último. */
function localProjetoDoLugar(lugar, quandoMs) {
  const L = localNorm(lugar); if (!L || L.length < 2) return null;
  const casa = (nome) => { const n = localNorm(nome); return n.length > 2 && (L.includes(n) || n.includes(L)); };
  const ativos = projects().filter(p => !p.archived && !['done', 'cancelled'].includes(statusCat(p.status_id)));
  const ultimo = (p) => db.where('tempo_time_entries', e => e.project_id === p.id).map(e => String(entryStart(e) || '')).sort().pop() || '';
  const pega = (lista) => lista.sort((a, b) => ultimo(b).localeCompare(ultimo(a)))[0] || null;
  return pega(ativos.filter(p => casa(p.name)))
    || pega(ativos.filter(p => { const c = clientOf(p); return c && casa(c.name); }))
    || pega(ativos.filter(p => { const c = clientOf(p); const a = c && db.get('tempo_agencies', c.agency_id); return a && casa(a.name); }))
    || (typeof reuniaoProjetoDaAgenda === 'function' ? reuniaoProjetoDaAgenda(quandoMs) : null);
}

/* Lê os eventos novos e cria os avisos. Os já vistos ficam no aparelho (e o aviso tem chave própria, então o Mac
   e o celular não duplicam). */
function localProcessar() {
  const evs = db.setting('localEventos', []) || []; if (!Array.isArray(evs) || !evs.length) return 0;
  let vistos = []; try { vistos = JSON.parse(localStorage.getItem('tempo.localVistos') || '[]'); } catch (e) { vistos = []; }
  const novos = evs.filter(x => x && x.id && !vistos.includes(x.id)); if (!novos.length) return 0;
  let n = 0;
  novos.forEach(x => {
    const em = new Date(x.em).getTime();
    if (!(Date.now() - em < LOCAL_MAX_MS) || localEhCasa(x.lugar)) return;
    const hora = fmtTime(x.em);
    if (x.evento === 'chegou') {
      if (!db.setting('localReuniao', false)) return;   // pergunta de reunião é opcional (desligada por padrão)
      const p = localProjetoDoLugar(x.lugar, em);
      if (addNotice({ kind: 'local', key: 'local:' + x.id, title: `Chegou em ${x.lugar} às ${hora}`, body: p ? `Iniciar a reunião presencial em ${p.name}? O tempo conta desde a chegada.` : 'Iniciar a reunião presencial? Escolha o projeto; o tempo conta desde a chegada.', data: { evento: 'chegou', lugar: x.lugar, em: x.em, pid: p ? p.id : null } })) { n++; notifyNative(`Chegou em ${x.lugar}`, 'Iniciar a reunião? Abra o Tempo para confirmar.'); }
    } else if (x.evento === 'saiu') {
      const id = db.setting('localReuniaoId', null); const e = id && db.get('tempo_time_entries', id);
      if (!e || e.state === 'done') return;
      if (addNotice({ kind: 'local', key: 'local:' + x.id, title: `Saiu de ${x.lugar} às ${hora}`, body: `Encerrar a reunião às ${hora}?`, data: { evento: 'saiu', lugar: x.lugar, em: x.em, entry_id: id } })) { n++; notifyNative(`Saiu de ${x.lugar}`, `Encerrar a reunião às ${hora}?`); }
    }
  });
  try { localStorage.setItem('tempo.localVistos', JSON.stringify([...vistos, ...novos.map(x => x.id)].slice(-200))); } catch (e) {}
  if (n) db.emit();
  return n;
}

const localBtns = (n) => n.data?.evento === 'saiu'
  ? `<div class="row gap-s"><button class="btn sm primary" data-act="local-encerrar" data-id="${n.id}" data-tip="Encerra a reunião na hora em que você saiu e volta para o que estava rodando antes">Encerrar às ${fmtTime(n.data.em)}</button><button class="btn sm ghost" data-act="notice-ignore" data-id="${n.id}" data-tip="A reunião continua contando">Manter</button></div>`
  : `<div class="row gap-s"><button class="btn sm primary" data-act="local-iniciar" data-id="${n.id}" data-tip="Começa a sessão na tarefa Reuniões do projeto, desde a hora da chegada">${n.data?.pid ? 'Iniciar reunião' : 'Escolher projeto'}</button><button class="btn sm ghost" data-act="notice-ignore" data-id="${n.id}" data-tip="Não era reunião: tira o aviso">Ignorar</button></div>`;

ACTIONS['local-iniciar'] = (el) => {
  const n = db.get('tempo_notices', el.dataset.id); if (!n) return;
  const em = new Date(n.data?.em || Date.now()).getTime(); const p = n.data?.pid && db.get('tempo_projects', n.data.pid);
  decideNotice(n, 'accepted', 'Reunião iniciada');
  if (!p) { openStartModal({}, em); return; }
  const e = reuniaoIniciar(p, em, `Reunião presencial (${n.data.lugar})`);
  db.setSetting('localReuniaoId', e ? e.id : null);
  toast(`Reunião em ${esc(p.name)} desde ${fmtTime(n.data.em)}`, { ms: 8000, actions: [{ label: 'Trocar projeto', run: () => ACTIONS['ts-switch']() }] });
};
ACTIONS['local-encerrar'] = (el) => {
  const n = db.get('tempo_notices', el.dataset.id); if (!n) return;
  decideNotice(n, 'accepted', 'Reunião encerrada');
  const id = n.data?.entry_id || db.setting('localReuniaoId', null);
  db.setSetting('localReuniaoId', null);
  if (id) reuniaoEncerrar(id, n.data?.em);
};

/* Cartão em Configurações › Integrações: chave, endereço e os últimos eventos recebidos. */
function localPainelHTML() {
  const k = db.setting('localChave', '');
  const evs = (db.setting('localEventos', []) || []).slice().sort((a, b) => String(b.em).localeCompare(String(a.em))).slice(0, 5);
  const linha = (x) => `<div class="row between"><span>${x.evento === 'chegou' ? 'Chegou em' : 'Saiu de'} <b>${esc(x.lugar)}</b></span><span class="mono muted">${fmtDate(x.em).slice(0, 5)} ${fmtTime(x.em)}</span></div>`;
  return `<div class="panel"><div class="panel-h"><h3>Localização pelo iPhone</h3><span class="small muted">Atalhos › Ao chegar / Ao sair</span></div><div class="panel-b stack small">
    <div class="muted">O iPhone avisa quando você chega ou sai de cada lugar e o app monta os trajetos (Relatórios › Trajetos). Use o nome “Casa” para a sua casa: é dela que cada saída começa e termina.</div>
    <div class="field"><label>Endereço (URL)</label><div class="row" style="gap:8px"><input class="input grow mono" readonly value="${LOCAL_URL}"><button class="btn sm" data-act="local-copiar" data-v="url" data-tip="Copiar o endereço">Copiar</button></div></div>
    <div class="field"><label>Sua chave</label><div class="row" style="gap:8px">${k ? `<input class="input grow mono" readonly value="${esc(k)}"><button class="btn sm" data-act="local-copiar" data-v="chave" data-tip="Copiar a chave">Copiar</button><button class="btn sm ghost" data-act="local-chave" data-tip="Cria uma chave nova; os atalhos com a antiga param de funcionar">Gerar outra</button>` : `<button class="btn sm primary" data-act="local-chave" data-tip="Cria a chave que o atalho do iPhone manda junto">Gerar chave</button>`}</div></div>
    <label class="check" data-tip="Ao chegar num lugar com o nome de um cliente, agência ou projeto, o app pergunta se inicia a reunião presencial (o tempo conta desde a chegada) e, ao sair, se encerra"><input type="checkbox" ${db.setting('localReuniao', false) ? 'checked' : ''} data-on="set-bool" data-k="localReuniao"> Perguntar se é reunião quando eu chegar num cliente</label>
    ${evs.length ? `<div class="lbl">Últimos recebidos</div>${evs.map(linha).join('')}` : '<div class="faint">Nenhum aviso do iPhone recebido ainda.</div>'}
  </div></div>`;
}
ACTIONS['local-chave'] = async () => {
  if (db.setting('localChave', '') && !await confirmBox({ title: 'Gerar outra chave?', body: 'Os atalhos do iPhone com a chave antiga param de funcionar até você colar a nova.', ok: 'Gerar outra' })) return;
  localChave(true); render(); toast('Chave criada');
};
ACTIONS['local-copiar'] = (el) => {
  const v = el.dataset.v === 'url' ? LOCAL_URL : db.setting('localChave', '');
  navigator.clipboard?.writeText(v).then(() => toast(el.dataset.v === 'url' ? 'Endereço copiado' : 'Chave copiada'));
};

/* ---------- Trajetos (pedido do Tulio 09/12): sair de casa → ir → ficar lá → voltar ----------
   Cada saída começa em "saiu de Casa" e termina em "chegou em Casa". Dentro dela, cada lugar vira uma parada com
   ida (da última saída até chegar), tempo lá (chegou → saiu) e, na última, a volta (saiu → chegou em casa).
   Evento que faltou (o iPhone às vezes não avisa) deixa a parte como "?" em vez de inventar. */
function localTrajetos(evs) {
  const lista = (evs || []).filter(x => x && x.em && x.evento).slice().sort((a, b) => String(a.em).localeCompare(String(b.em)));
  const T = (x) => new Date(x).getTime(); const out = []; let cur = null;
  const fecha = (fim) => { if (!cur) return; cur.fim = fim || null; const ult = cur.paradas[cur.paradas.length - 1];
    if (fim && ult && ult.saiu) cur.volta = T(fim) - T(ult.saiu); out.push(cur); cur = null; };
  const abre = (ini) => { cur = { ini: ini || null, paradas: [], volta: null, fim: null, ultSaida: ini || null }; };
  lista.forEach(x => {
    const casa = localEhCasa(x.lugar);
    if (casa && x.evento === 'saiu') { if (cur) fecha(null); abre(x.em); return; }
    if (casa && x.evento === 'chegou') { if (cur) fecha(x.em); return; }
    if (!cur) abre(null);
    const ult = cur.paradas[cur.paradas.length - 1];
    if (x.evento === 'chegou') {
      if (ult && localNorm(ult.lugar) === localNorm(x.lugar) && !ult.saiu) return;   // aviso repetido
      cur.paradas.push({ lugar: x.lugar, chegou: x.em, saiu: null, ida: cur.ultSaida ? T(x.em) - T(cur.ultSaida) : null, la: null });
    } else {
      if (ult && localNorm(ult.lugar) === localNorm(x.lugar) && !ult.saiu) { ult.saiu = x.em; ult.la = T(x.em) - T(ult.chegou); }
      else cur.paradas.push({ lugar: x.lugar, chegou: null, saiu: x.em, ida: null, la: null });   // a chegada não veio
      cur.ultSaida = x.em;
    }
  });
  if (cur) out.push(cur);   // ainda fora de casa (ou a chegada em casa não veio)
  out.forEach(r => { r.total = r.ini && r.fim ? T(r.fim) - T(r.ini) : null; r.dia = ymd(new Date(r.ini || r.paradas[0]?.chegou || r.paradas[0]?.saiu || Date.now())); });
  return out.filter(r => r.paradas.length);
}
/* Médias por lugar: ida, tempo lá e volta (a volta só quando o lugar foi a última parada antes de casa). */
function localResumoLugares(saidas) {
  const m = {};
  saidas.forEach(r => r.paradas.forEach((p, i) => {
    const k = localNorm(p.lugar); const x = m[k] ||= { lugar: p.lugar, n: 0, ida: [], la: [], volta: [] };
    x.n++; if (p.ida != null) x.ida.push(p.ida); if (p.la != null) x.la.push(p.la);
    if (i === r.paradas.length - 1 && r.volta != null) x.volta.push(r.volta);
  }));
  const med = (a) => a.length ? a.reduce((s, v) => s + v, 0) / a.length : null;
  return Object.values(m).map(x => ({ ...x, mIda: med(x.ida), mLa: med(x.la), mVolta: med(x.volta), total: [...x.ida, ...x.la, ...x.volta].reduce((s, v) => s + v, 0) })).sort((a, b) => b.n - a.n);
}

const LOC = { dias: 30 };
const locDur = (ms) => ms == null ? '<span class="faint" data-tip="O iPhone não avisou essa parte">?</span>' : fmtH(ms);
VIEWS.trajetos = () => {
  const evs = db.setting('localEventos', []) || [];
  const lim = ymd(new Date(Date.now() - LOC.dias * 864e5));
  const saidas = localTrajetos(evs).filter(r => r.dia >= lim);
  const lugares = localResumoLugares(saidas);
  const tabLug = lugares.length ? `<div class="panel"><div class="panel-h"><h3>Por lugar</h3><span class="small muted">média de cada vez, últimos ${LOC.dias} dias</span></div><div class="panel-b tight"><table class="grid static compact loc-tab"><thead><tr><th>Lugar</th><th class="num">Vezes</th><th class="num">Ida</th><th class="num">Lá</th><th class="num">Volta</th><th class="num" data-tip="Soma de ida, tempo lá e volta no período">Total</th></tr></thead><tbody>
    ${lugares.map(x => `<tr><td><b>${esc(x.lugar)}</b></td><td class="num mono">${x.n}</td><td class="num mono">${locDur(x.mIda)}</td><td class="num mono">${locDur(x.mLa)}</td><td class="num mono">${locDur(x.mVolta)}</td><td class="num mono">${fmtH(x.total)}</td></tr>`).join('')}</tbody></table></div></div>` : '';
  const porDia = {}; saidas.slice().reverse().forEach(r => (porDia[r.dia] ||= []).push(r));
  const linha = (r) => {
    const rota = ['Casa', ...r.paradas.map(p => p.lugar), r.fim ? 'Casa' : '…'].map(esc).join(' → ');
    const partes = r.paradas.map((p, i) => `<span class="loc-p"><span class="muted">${i === 0 ? 'ida' : 'até lá'}</span> ${locDur(p.ida)}</span><span class="loc-p"><span class="muted">em ${esc(p.lugar)}</span> ${locDur(p.la)}</span>`).join('') + (r.fim ? `<span class="loc-p"><span class="muted">volta</span> ${locDur(r.volta)}</span>` : '<span class="loc-p muted">ainda fora ou a volta não chegou</span>');
    return `<div class="loc-l"><span class="mono small muted">${r.ini ? fmtTime(r.ini) : '?'}${r.fim ? '–' + fmtTime(r.fim) : ''}</span><span class="loc-r"><b>${rota}</b><span class="small loc-ps">${partes}</span></span><span class="mono small">${r.total != null ? fmtH(r.total) : ''}</span></div>`;
  };
  const dias = Object.keys(porDia).sort().reverse().map(d => `<div class="hj-sec">${d === ymd(new Date()) ? 'Hoje' : fmtDate(d)}</div>${porDia[d].map(linha).join('')}`).join('');
  const seg = `<div class="seg">${[[7, '7 dias'], [30, '30 dias'], [90, '90 dias']].map(([n, l]) => `<button class="${LOC.dias === n ? 'on' : ''}" data-act="loc-dias" data-v="${n}">${l}</button>`).join('')}</div>`;
  return { title: 'Trajetos', actions: seg, html: `<div class="stack" style="gap:14px">
    ${evs.length ? '' : `<div class="banner info small">${icon('bell')} Ainda não chegou nenhum aviso do iPhone. Configure os atalhos “Ao chegar” e “Ao sair” (passo a passo no cartão abaixo) e as saídas de casa aparecem aqui.</div>`}
    ${tabLug}
    ${localRotinaHTML(lugares)}
    <div class="panel"><div class="panel-h"><h3>Saídas de casa</h3><span class="small muted">ida, tempo lá e volta</span></div><div class="panel-b tight">${dias || '<div class="empty small">Nenhuma saída no período.</div>'}</div></div>
    ${localPainelHTML()}</div>` };
};
ACTIONS['loc-dias'] = (el) => { LOC.dias = Number(el.dataset.v) || 30; render(); };

/* Rotina × trajetos (Tulio 09/12: "ajusta os rotina"): cada bloco da Rotina fixa que fala de um lugar dos trajetos ganha o
   tempo real médio. "Levar" = ida + tempo lá; "buscar" = ida + lá + volta; "Volta…" = volta do lugar do bloco anterior; o resto = tempo lá.
   Só sugere: o horário muda quando você aperta "Ajustar" (de hoje em diante, o passado fica como era). */
const LOC_KW = [/escola/, /academia/, /\bmae\b/, /agencia/, /terapia/, /natacao/];
function localRotinaSugestoes(lugares) {
  if (typeof planoRotina !== 'function' || typeof PLANO === 'undefined' || PLANO.rotEdit) return [];
  const hoje = ymd(new Date());
  const bls = planoRotina().filter(r => !r.ate || r.ate >= hoje).sort((a, b) => a.ini - b.ini);
  const lugarDe = (nome) => { const n = localNorm(nome); const kw = LOC_KW.find(re => re.test(n)); return kw ? lugares.find(x => kw.test(localNorm(x.lugar))) : null; };
  const out = [];
  bls.forEach((r, i) => {
    const n = localNorm(r.nome); let x = lugarDe(r.nome), real = null, como = '';
    if (/^volta/.test(n) && !x) { const ant = bls.slice(0, i).reverse().find(b => (b.dias || []).some(d => (r.dias || []).includes(d)) && lugarDe(b.nome)); x = ant && lugarDe(ant.nome); if (x && x.mVolta != null) { real = x.mVolta; como = `volta de ${x.lugar}`; } }
    else if (x && /buscar|pegar/.test(n) && x.mIda != null) { real = x.mIda + (x.mLa || 0) + (x.mVolta || 0); como = `ida ${fmtH(x.mIda)} + lá ${fmtH(x.mLa || 0)} + volta ${fmtH(x.mVolta || 0)} (${x.lugar})`; }
    else if (x && /levar|deixar/.test(n) && x.mIda != null) { real = x.mIda + (x.mLa || 0); como = `ida ${fmtH(x.mIda)} + lá ${fmtH(x.mLa || 0)} em ${x.lugar}`; }
    else if (x && x.mLa != null) { real = x.mLa; como = `tempo em ${x.lugar}`; }
    if (real == null) return;
    const min = Math.max(5, Math.round(real / 3e5) * 5); const plan = Math.round((r.fim - r.ini) * 60);
    out.push({ r, como, n: x.n, plan, min, fim: r.ini + min / 60, igual: Math.abs(plan - min) < 5 });
  });
  return out;
}
function localRotinaHTML(lugares) {
  const sg = localRotinaSugestoes(lugares); if (!sg.length) return '';
  const hm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  return `<div class="panel"><div class="panel-h"><h3>Rotina × real</h3><span class="small muted">a Rotina fixa do Calendário comparada com os trajetos; só muda se você ajustar</span></div><div class="panel-b tight">
    ${sg.map(x => `<div class="loc-rot"><span><b>${esc(x.r.nome)}</b><span class="small muted"> · ${planoHora(x.r.ini)}–${planoHora(x.r.fim)}</span></span><span class="small"><span class="muted">planejado</span> <b class="mono">${hm(x.plan)}</b></span><span class="small" data-tip="${esc(`${x.como} (média de ${x.n} vez${x.n === 1 ? '' : 'es'})`)}"><span class="muted">real</span> <b class="mono">${hm(x.min)}</b></span>${x.igual ? '<span class="small muted">já bate</span>' : `<button class="btn sm" data-act="loc-rot-ajustar" data-id="${x.r.id}" data-fim="${x.fim}" data-tip="Muda o fim do bloco para ${planoHora(x.fim)}, de hoje em diante">Ajustar para ${planoHora(x.r.ini)}–${planoHora(x.fim)}</button>`}</div>`).join('')}
  </div></div>`;
}
ACTIONS['loc-rot-ajustar'] = (el) => {
  const fim = Number(el.dataset.fim); if (!Number.isFinite(fim)) return;
  planoMudar('Rotina ajustada pelos trajetos', () => planoRotinaMudar(el.dataset.id, { fim }));
  toast('Rotina ajustada de hoje em diante'); render();
};
