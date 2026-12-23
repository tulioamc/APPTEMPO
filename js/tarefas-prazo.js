/* Tarefas: tempo previsto × trabalhado e o aviso "não dá tempo".
   Simula a fila de cada projeto: você faz uma tarefa por vez (na ordem das dependências e do prazo), começando
   agora ou quando a tarefa de que ela depende termina, e só nas horas livres do Calendário (rotina, compromissos
   e to-dos com hora descontados). Se o fim previsto passa da entrega (data + hora; sem hora = fim do expediente),
   aparece o ⚠ ao lado da previsão. Terceiros trabalham em paralelo (não entram na sua fila), mas as
   dependências valem para eles também. */
const tkHHMM = (min) => { const m = Math.max(0, Math.round(min)); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
const tkQuando = (d) => { const hoje = ymd(new Date()); const dia = ymd(d); const h = `${d.getHours()}h${String(d.getMinutes()).padStart(2, '0')}`; return dia === hoje ? `hoje ${h}` : `${fmtDate(dia).slice(0, 5)} ${h}`; };
/* "2", "2:30", "2h30", "1h", "90m", "1,5" → minutos */
/* 30/11: formatador criado uma vez (criar um por bloco era o gasto maior do planejamento) */
const _fmtEnt = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' });
function tkLerMin(v) {
  const s = String(v || '').trim().toLowerCase().replace(',', '.'); if (!s) return null;
  let m;
  if ((m = /^(\d+):(\d{1,2})$/.exec(s))) return +m[1] * 60 + +m[2];
  if ((m = /^(\d+)\s*h\s*(\d{1,2})?\s*(m|min)?$/.exec(s))) return +m[1] * 60 + (+m[2] || 0);
  if ((m = /^(\d+)\s*(m|min)$/.exec(s))) return +m[1];
  if ((m = /^0(\d)(\d{2})$/.exec(s)) && +m[2] < 60) return +m[1] * 60 + +m[2];   /* 0045 / 0130 → 00:45 / 01:30 */
  /* V3.04.83 (Tulio): número sem ":" se lê como relógio, da direita: 15 → 00:15, 200 → 02:00, 130 → 01:30, 0245 → 02:45 */
  if (/^\d+$/.test(s)) return s.length <= 2 ? +s : +s.slice(0, -2) * 60 + +s.slice(-2);
  if (/^\d+\.\d+$/.test(s)) return Math.round(parseFloat(s) * 60);   /* 1,5 → 01:30 */
  return null;
}
/* V3.04.83 (Tulio): o campo Previsto vai pondo os dois pontos enquanto digita: 0 → 00 → 0:00 → 00:00 */
function tkMascaraHora(v) {
  if (!/^[\d:]*$/.test(v)) return v;   // 2h30, 1,5… ficam como foram escritos
  const d = v.replace(/:/g, '').replace(/^0+(?=\d{5})/, '');
  return d.length <= 2 ? d : `${d.slice(0, -2)}:${d.slice(-2)}`;
}
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('input', (ev) => {
  const el = ev.target; if (!el || !el.matches || !el.matches('input.tk-prev')) return;
  const novo = tkMascaraHora(el.value); if (novo !== el.value) { el.value = novo; try { el.setSelectionRange(novo.length, novo.length); } catch (e) {} }
});
/* Entrega da tarefa como data/hora (sem hora: fim do expediente do Calendário). */
function tkEntrega(t) {
  if (!t.deadline) return null;
  const hora = /^([01]\d|2[0-3]):[0-5]\d$/.test(t.deadline_time || '') ? t.deadline_time : planoHora(typeof planoCfg === 'function' ? planoCfg().fim : 19);
  const d = new Date(`${t.deadline}T${hora}:00`);
  return isNaN(d) ? null : d;   // data ou hora que não existe: a tarefa fica sem entrega (o Calendário avisa) em vez de quebrar a conta
}
const tkDataOk = (d) => (d instanceof Date && !isNaN(d)) ? d : null;
/* Anda `min` minutos de trabalho a partir de `ini`, só nas janelas livres dos dias úteis. */
function tkAndar(ini, min) {
  let falta = min; let d = new Date(ini);
  for (let i = 0; i < 60; i++) {
    const dia = ymd(d);
    if (typeof planoDiaUtil !== 'function' || planoDiaUtil(dia)) {
      const jan = typeof planoJanelas === 'function' ? planoJanelas(dia).jan : [[9, 19]];
      const h0 = dia === ymd(ini) ? ini.getHours() + ini.getMinutes() / 60 : 0;
      for (const [a, b] of jan) {
        const x = Math.max(a, h0); if (b - x <= 0.001) continue;
        if (falta <= 0) return new Date(new Date(dia + 'T00:00:00').getTime() + x * 36e5);
        const usa = Math.min(falta, (b - x) * 60);
        falta -= usa;
        if (falta <= 0.01) return new Date(new Date(dia + 'T00:00:00').getTime() + (x + usa / 60) * 36e5);
      }
    }
    d = new Date(dia + 'T00:00:00'); d.setDate(d.getDate() + 1);
  }
  return new Date(d);
}
/* Minutos de trabalho que cabem entre ini e fim (janelas livres). */
function tkCabe(ini, fim) {
  if (!(fim > ini)) return 0; let tot = 0; let d = new Date(ini);
  for (let i = 0; i < 60 && ymd(d) <= ymd(fim); i++) {
    const dia = ymd(d); const base = new Date(dia + 'T00:00:00').getTime();
    if (planoDiaUtil(dia)) planoJanelas(dia).jan.forEach(([a, b]) => {
      const x = Math.max(base + a * 36e5, ini.getTime()), y = Math.min(base + b * 36e5, fim.getTime());
      if (y > x) tot += (y - x) / 60e3;
    });
    d = new Date(base); d.setDate(d.getDate() + 1);
  }
  return Math.floor(tot);
}
/* Fila de um projeto (vem da fila única de todos os projetos). */
function tkFila(pid, agora = new Date()) { const m = tkMotor(agora); const out = {}; Object.values(m.itens).forEach(r => { if (r.pid === pid && r.t) out[r.t.id] = r; }); return out; }
/* Bloco "trabalhado / previsto" da linha da tarefa, com os avisos. */
const TK_TRI = (c, b) => `<svg class="tk-tri" viewBox="0 0 27 27" aria-hidden="true"><path d="M13.5 1.7 25.6 24.6H1.4Z" fill="${c}" stroke="${c}" stroke-width="2.4" stroke-linejoin="round"/><rect x="12.5" y="9.2" width="2" height="7.6" rx="1" fill="${b}"/><circle cx="13.5" cy="20.6" r="1.15" fill="${b}"/></svg>`;
function tkTempoHTML(t, liqMs, fila) {
  const feito = liqMs / 60e3; const pv = tkPrev(t); const prev = pv.min; const r = fila?.[t.id];
  const H = tkHistorico();
  const tipPrev = pv.manual ? `Tempo previsto (${pv.fonte}).${H.fator !== 1 ? `\nVocê costuma levar ${Math.round((H.fator - 1) * 100)}% ${H.fator > 1 ? 'a mais' : 'a menos'} do que prevê (${H.nFator} tarefas). O Calendário usa o previsto como está: se quiser folga, aumente aqui.` : ''}\nDigite só os números: 15 → 00:15, 200 → 02:00, 130 → 01:30. Apague para usar a sugestão.` : `≈ Sugestão: ${pv.fonte}.\nDeixe assim para aceitar, ou digite os números: 200 → 02:00, 45 → 00:45.`;
  const estourou = prev > 0 && feito > prev + 0.5;
  const ok = !['done', 'cancelled'].includes(statusCat(t.status_id));
  const aviso1 = estourou && ok ? `<button class="tk-alerta" data-x="tk-alerta" data-k="estourou" data-id="${t.id}" data-tip="${esc(`Passou ${tkHHMM(feito - prev)} do previsto (${tkHHMM(prev)}).\nClique para ajustar.`)}">${TK_TRI('#fff', '#E5484D')}</button>` : '';
  const aviso2 = r?.aviso && ok ? `<button class="tk-alerta" data-x="tk-alerta" data-k="prazo" data-id="${t.id}" data-tip="${esc(`Não dá tempo para ${r.marco ? `a ${r.marco.nome || 'entrega'}` : 'a entrega'} (${tkQuando(r.entrega)}).\n${r.antes ? `Começa depois de “${r.antes.name}”, ~${tkQuando(r.ini)}` : `Começando agora`}; com ${tkHHMM(r.resto)} que faltam, fica pronta ~${tkQuando(tkFimVisto(r))} (${tkHHMM((tkFimVisto(r) - r.entrega) / 60e3)} depois).\nClique para ver as opções.`)}">${TK_TRI('#fff', '#E5484D')}</button>` : '';
  return `<div class="tk-tempo${estourou ? ' estourou' : ''}${r?.aviso && ok ? ' aviso' : ''}">
    <span class="tk-t1">${aviso1}<b>${tkHHMM(feito)}</b><i>Trabalhado</i></span>
    <label class="tk-t2">${aviso2}<input class="tk-prev${pv.manual ? '' : ' sug'}${pv.chute ? ' chute' : ''}" value="${pv.manual ? tkHHMM(prev) : ''}" placeholder="${pv.manual ? '--:--' : tkHHMM(prev)}" data-pd="tprev" data-id="${t.id}" aria-label="Tempo previsto (ex.: 200 vira 02:00)" data-tip="${esc(tipPrev)}"><i>Previsto</i></label>
  </div>`;
}
/* V3.05.01 (Tulio, 17/12): o plano de hoje é montado do começo do dia, então o fim previsto pode ser um horário que já
   passou ("hoje 10h30" às 20h). Para mostrar ao Tulio, nunca no passado: refaz a conta a partir de agora com o que falta. */
function tkFimVisto(r, agora = new Date()) {
  if (!r?.fim || r.fim >= agora) return r?.fim;
  return tkAndar(tkArred15(agora), Number(r.resto) || 15);
}
/* Clique no ⚠: opções para resolver. */
async function tkAlerta(t, k) {
  if (!t) return;
  const prev = tkPrevMin(t); const feito = taskMs(t.id) / 60e3;
  if (k === 'estourou') {
    const novo = Math.ceil((feito + 30) / 15) * 15;
    const v = await choiceBox({ title: 'Passou do previsto', body: `<b>${esc(t.name)}</b>: ${tkHHMM(feito)} trabalhadas para ${tkHHMM(prev)} previstas.`, opts: [['prev', `Aumentar a previsão para ${tkHHMM(novo)}`], ['feita', 'Marcar como concluída']] });
    if (v === 'prev') db.update('tempo_tasks', t.id, { est_min: novo });
    if (v === 'feita') { const s = statusByCat('work', 'done'); if (s) setTaskStatus(t, s.id); }
    return;
  }
  const r = tkFila(t.project_id)[t.id]; if (!r?.aviso) return toast('Agora dá tempo.');
  const fim = tkArred15(tkFimVisto(r)); const fimTxt = `${ymd(fim)} ${planoHora(fim.getHours() + fim.getMinutes() / 60)}`;
  // a entrega que vale é a do deadline da lista (r.marco); sem deadline, a da própria tarefa
  const opts = [['resolver', 'Resolver: propor novas entregas para o projeto todo'], ['entrega', r.marco ? `Mudar o deadline “${r.marco.nome || 'Entrega'}” para ${tkQuando(fim)}` : `Mudar só esta entrega para ${tkQuando(fim)}`]];
  if (r.aviso.cabe > 0 && r.aviso.cabe < prev) opts.push(['cabe', `Prever só ${tkHHMM(r.aviso.cabe)} (o que cabe até a entrega)`]);
  if (r.antes) opts.push(['antes', `Rever “${r.antes.name}” (é ela que segura)`]);
  const v = await choiceBox({ title: 'Não dá tempo', body: `<b>${esc(t.name)}</b> fica pronta ~<b>${tkQuando(fim)}</b>, mas ${r.marco ? `o deadline “${esc(r.marco.nome || 'Entrega')}” é` : 'a entrega é'} ${tkQuando(r.entrega)}.${r.antes ? `<br><span class="small muted">Ela começa depois de “${esc(r.antes.name)}”, que termina ~${tkQuando(r.ini)}.</span>` : ''}`, opts });
  if (v === 'resolver') return tkResolver(t.project_id);
  if (v === 'entrega' && r.marco) { const [dia, hora] = fimTxt.split(' '); projEntregasSalvar(t.project_id, projEntregas(t.project_id).map(e => e.id === r.marco.id ? { ...e, dia, hora } : e)); if (typeof projPrazoSincronizar === 'function') projPrazoSincronizar(t.project_id); db.emit(); return; }
  if (v === 'entrega') { const [dia, hora] = fimTxt.split(' '); if (dia !== t.deadline) { if (!await taskDeadlineFlow(t, dia)) return; } db.update('tempo_tasks', t.id, { deadline_time: hora }); }
  if (v === 'cabe') { db.update('tempo_tasks', t.id, { est_min: r.aviso.cabe }); tkPinsAcompanharPrevisto(t.id); }
  if (v === 'antes') { TK_ABERTAS.clear(); TK_ABERTAS.add(r.antes.id); render(); setTimeout(() => document.querySelector(`[data-pd="tprev"][data-id="${r.antes.id}"]`)?.focus(), 80); }
}
/* Janela com botões de escolha; devolve a chave escolhida ou null. */
function choiceBox({ title, body, opts }) {
  return new Promise(res => {
    let feito = false;
    const l = openLayer({ html: `<div class="dh">${icon('alert')}<h2>${esc(title)}</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div><div class="db"><p style="margin:0 0 12px">${body}</p><div class="stack" style="gap:6px">${opts.map(([k, l], i) => `<button class="btn${i === 0 ? ' primary' : ''}" style="justify-content:flex-start" data-c="${k}">${esc(l)}</button>`).join('')}</div></div><div class="df"><button class="btn ghost" data-c="__cancelar">Cancelar</button></div>`, onClose: () => { if (!feito) res(null); } });
    l.box.addEventListener('click', (e) => { const b = e.target.closest('[data-c]'); if (!b) return; feito = true; res(b.dataset.c === '__cancelar' ? null : b.dataset.c); l.close(); });
  });
}

/* Resolver: pega todas as tarefas do projeto que não cabem e propõe a entrega nova de cada uma (quando fica pronta
   pela fila, arredondado para cima em 15 min). Mostra antes × depois e só muda ao confirmar (vai para o histórico de prazo). */
const tkArred15 = (d) => { const x = new Date(d); const m = x.getMinutes(); const add = (15 - (m % 15)) % 15; x.setMinutes(m + add, 0, 0); return x; };
function tkProblemas(pid) { const f = tkFila(pid); return db.where('tempo_tasks', t => t.project_id === pid && !t.parent_id && f[t.id]?.aviso).map(t => ({ t, r: f[t.id] })); }
async function tkResolver(pid) {
  const lista = tkProblemas(pid).sort((a, b) => a.r.fim - b.r.fim);
  if (!lista.length) return toast('Tudo cabe no prazo.');
  const prop = lista.map(({ t, r }) => { let n = tkArred15(r.fim);
    // O plano de hoje é montado do começo do dia (não anda com o relógio); então "pronta às 9h15" pode ser um horário que já passou.
    // Nunca propor entrega no passado: vale o próximo quarto de hora, ou o começo do próximo dia útil se o expediente já acabou.
    const agora = tkArred15(new Date());
    if (n < agora) { const cfg = planoCfg(); const h = agora.getHours() + agora.getMinutes() / 60;
      if (h >= cfg.fim) { const d = planoProximoUtil(ymd(new Date())); n = new Date(new Date(d + 'T00:00:00').getTime() + (cfg.inicio + (Number(r.resto || 0) / 60 || 0.25)) * 36e5); n = tkArred15(n); } else n = agora; } return { t, marco: r.marco || null, dia: ymd(n), hora: planoHora(n.getHours() + n.getMinutes() / 60), antes: r.entrega, depois: n }; });
  // V3.05.01 (Tulio, 17/12): tarefa dentro de um deadline da lista → muda o deadline (vale o mais tarde das tarefas dele)
  const porMarco = {}; prop.forEach(x => { if (x.marco && (!porMarco[x.marco.id] || x.depois > porMarco[x.marco.id].depois)) porMarco[x.marco.id] = x; });
  const linhas = prop.map(x => `<tr><td><b>${esc(x.t.name)}</b>${x.marco ? `<div class="small muted">deadline “${esc(x.marco.nome || 'Entrega')}”</div>` : ''}</td><td class="muted">${tkQuando(x.antes)}</td><td>→</td><td><b>${tkQuando(x.depois)}</b></td></tr>`).join('');
  const ok = await confirmBox({ title: 'Novas entregas', body: `Com o tempo previsto e as horas livres do Calendário, estas tarefas ficam prontas depois da entrega. Proposta:<table class="grid static compact" style="margin-top:10px"><thead><tr><th>Tarefa</th><th>Hoje</th><th></th><th>Nova entrega</th></tr></thead><tbody>${linhas}</tbody></table><div class="small muted" style="margin-top:8px">As outras tarefas ficam como estão. Cada mudança vai para o histórico de prazo.</div>`, ok: `Aplicar ${prop.length} mudança${prop.length > 1 ? 's' : ''}` });
  if (!ok) return;
  const ms = Object.values(porMarco);
  if (ms.length) { projEntregasSalvar(pid, projEntregas(pid).map(e => { const x = porMarco[e.id]; return x ? { ...e, dia: x.dia, hora: x.hora } : e; })); if (typeof projPrazoSincronizar === 'function') projPrazoSincronizar(pid); }
  prop.filter(x => !x.marco).forEach(x => { if (x.dia !== x.t.deadline) changeTaskDeadline(x.t, x.dia, 'Reorganizado (não cabia no tempo previsto)'); db.update('tempo_tasks', x.t.id, { deadline_time: x.hora }, true); });
  db.emit(); toast('Entregas reorganizadas');
}
/* Aviso no topo da lista de tarefas quando alguma não cabe. */
function tkResolverBarraHTML(pid) {
  const n = tkProblemas(pid).length; if (!n) return '';
  return `<div class="tk-resolver-inline" role="status"><span class="tk-resolver-label">${TK_TRI('#E5484D', '#fff')}${n} tarefa${n > 1 ? 's' : ''} não cabe${n > 1 ? 'm' : ''} no prazo previsto</span><button class="btn tk-resolver-btn" data-x="tk-resolver" data-id="${pid}" data-tip="Mostra as novas entregas propostas e só muda se você confirmar">Resolver</button></div>`;
}

/* =====================================================================
   PREVISÃO SUGERIDA (aprende com o histórico)
   Tarefa sem previsão digitada usa uma sugestão, em degraus: mesmo nome e tipo → nome parecido → mesmo tipo de
   trabalho → projetos parecidos (horas por tarefa) → horas estimadas do projeto → 1h (chute). Mediana, não média.
   O histórico é toda tarefa concluída com pelo menos 10 min registrados: alimenta-se sozinho.
   ===================================================================== */
const TK_ALIAS = { dooh: 'ooh', kvs: 'kv', key: 'kv', keyvisual: 'kv', reels: 'reel', posts: 'post', stories: 'story', storys: 'story', videos: 'video' };
const tkNorm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\[ajuste[^\]]*\]/g, ' ').replace(/[^a-z0-9 ]+/g, ' ').replace(/\b\d+\b/g, ' ').replace(/\s+/g, ' ').trim();
const tkRaiz = (s) => { const w = tkNorm(s).split(' ').filter(x => x.length > 1)[0] || ''; return TK_ALIAS[w] || w; };
const tkMediana = (a) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const tkCacheKey = () => `${db.writes || 0}|${db.ver || 0}|${Math.floor(Date.now() / 60e3)}`;
let _tkHist = { k: null };
function tkHistorico() {
  const k = tkCacheKey(); if (_tkHist.k === k) return _tkHist;
  const feitas = db.where('tempo_tasks', t => statusCat(t.status_id) === 'done').map(t => {
    const p = db.get('tempo_projects', t.project_id); const min = taskMs(t.id) / 60e3;
    return { id: t.id, nome: tkNorm(t.name), raiz: tkRaiz(t.name), wt: t.work_type_id || p?.work_type_id || null, min, est: Number(t.est_min) || 0, pid: t.project_id };
  }).filter(x => x.min >= 10);
  // projetos concluídos com tempo: horas por tarefa (para quando ainda não há tarefas com tempo)
  const projs = projects().filter(p => statusCat(p.status_id) === 'done' && p.work_type_id).map(p => {
    const n = db.where('tempo_tasks', t => t.project_id === p.id && !t.parent_id).length; const ms = projectMs(p.id);
    return n && ms > 10 * 60e3 ? { wt: p.work_type_id, min: ms / 60e3 / n } : null;
  }).filter(Boolean);
  // seu "otimismo": real ÷ previsto, com 10+ tarefas que tinham previsão
  const pares = feitas.filter(x => x.est > 0).map(x => x.min / x.est);
  const fator = pares.length >= 10 ? Math.min(2.5, Math.max(0.6, tkMediana(pares))) : 1;
  _tkHist = { k, feitas, projs, fator, nFator: pares.length };
  return _tkHist;
}
const tkFaixa = (l) => { const s = l.map(x => x.min).sort((a, b) => a - b); return s.length > 1 ? ` (variou de ${tkHHMM(s[0])} a ${tkHHMM(s[s.length - 1])})` : ''; };
function tkSugestao(t) {
  const H = tkHistorico(); const p = db.get('tempo_projects', t.project_id);
  const wt = t.work_type_id || p?.work_type_id || null; const wtNome = wt ? (db.get('tempo_work_types', wt)?.name || 'este tipo') : '';
  const outras = H.feitas.filter(x => x.id !== t.id); const nome = tkNorm(t.name), raiz = tkRaiz(t.name);
  const arred = (m) => Math.max(15, Math.round(m / 15) * 15);
  const de = (l, txt) => ({ min: arred(tkMediana(l.map(x => x.min))), fonte: `mediana de ${l.length} ${txt}${tkFaixa(l)}`, n: l.length });
  let l = outras.filter(x => x.nome === nome && (!wt || x.wt === wt)); if (nome && l.length) return de(l, `“${t.name}”${wtNome ? ' em ' + wtNome : ''}`);
  l = outras.filter(x => raiz && x.raiz === raiz && (!wt || !x.wt || x.wt === wt)); if (l.length) return de(l, `tarefas “${raiz.toUpperCase()}…”${wtNome ? ' em ' + wtNome : ''}`);
  l = outras.filter(x => wt && x.wt === wt); if (l.length >= 2) return de(l, `tarefas de ${wtNome}`);
  l = H.projs.filter(x => wt && x.wt === wt); if (l.length >= 2) return de(l, `projetos de ${wtNome} (horas por tarefa)`);
  if (p && Number(p.estimated_hours) > 0) {
    const abertas = db.where('tempo_tasks', x => x.project_id === p.id && !x.parent_id && !['done', 'cancelled'].includes(statusCat(x.status_id)));
    const semPrev = abertas.filter(x => !(Number(x.est_min) > 0)).length || 1;
    const sobra = Number(p.estimated_hours) * 60 - projectMs(p.id) / 60e3 - abertas.reduce((s, x) => s + (Number(x.est_min) || 0), 0);
    if (sobra > 0) return { min: arred(sobra / semPrev), fonte: `horas estimadas do projeto divididas entre ${semPrev} tarefa${semPrev > 1 ? 's' : ''} sem previsão`, n: 0 };
  }
  return { min: 60, fonte: 'sem histórico parecido ainda: chute de 1h', n: 0, chute: true };
}
/* Previsão da tarefa: { min, manual, fonte }. A digitada vale; senão a sugestão. */
function tkPrev(t) {
  if (Number(t.est_min) > 0) return { min: Number(t.est_min), manual: true, fonte: 'digitada' };
  const est = typeof estimadoDaTarefa === 'function' ? estimadoDaTarefa(t) : null;
  if (est) return { min: Math.round(est * 60), manual: true, fonte: 'do orçamento' };
  const s = tkSugestao(t); return { ...s, manual: false };
}
const tkPrevMin = (t) => tkPrev(t).min;

/* =====================================================================
   FILA ÚNICA (todos os projetos) = planejado do Calendário
   Suas tarefas abertas, de todos os projetos ativos, uma por vez: ordem das dependências e da entrega mais perto,
   nas horas livres de cada dia útil (rotina, compromissos, to-dos com hora e bloqueios fora; até o limite de horas
   do dia). Blocos fixados à mão (arrastados no Calendário) ficam onde estão e contam para as tarefas daquele projeto.
   Projeto ativo sem tarefas abertas usa as horas estimadas que faltam. Terceiros correm em paralelo.
   ===================================================================== */
/* Ordem da fila. "Sem pressa" (24/11): vai depois de todas as outras e anda conforme entram novas; se tem entrega e ela
   chega perto (2 dias úteis ou menos), volta para a ordem normal para não passar do prazo (e o aviso de prazo aparece). */
function tkSemPressaAtiva(t, agora = new Date()) {
  if (!t || !t.sem_pressa) return false;
  if (!t.deadline) return true;
  let d = new Date(agora); d.setHours(12, 0, 0, 0); let uteis = 0;
  while (ymd(d) < t.deadline && uteis < 3) { d.setDate(d.getDate() + 1); if (typeof planoDiaUtil !== 'function' || planoDiaUtil(ymd(d))) uteis++; }
  return uteis > 2;
}
function tkChave(t, p, agora) {
  const base = `${t.deadline || p.deadline || '9999'}T${t.deadline_time || '99'}|${String(t.order ?? 0).padStart(5, '0')}`;
  return tkSemPressaAtiva(t, agora) ? 'ZZZZ|' + base : base;
}
let _tkMotor = { k: null }; const _tkMotorPor = {};   // V3.04.58: um resultado guardado por horizonte (60, 120, 45 dias): antes um apagava o outro e o plano era refeito várias vezes por tela
const tkUltimoBom = () => _tkMotor.v || null;   // último plano calculado sem erro
function tkMotor(agora = new Date(), dias = 120, opts = null) {
  // opts.pins: conta de "e se" (prévia ao arrastar) com outra lista de fixados — não usa nem guarda o cache
  const previa = !!(opts && opts.pins);
  const k = tkCacheKey() + '|' + dias; if (!previa && _tkMotorPor[dias] && _tkMotorPor[dias].k === k) return _tkMotorPor[dias].v;
  const cfg = planoCfg(); const hoje = ymd(agora);
  // Combinado (24/11): o plano de HOJE não anda com o relógio nem é empurrado pelo que foi registrado. Ele é montado a partir
  // do começo do dia, com o que faltava de cada tarefa ao começar o dia; o registrado de hoje corre em paralelo.
  // Assim nada pula para outro horário ou outro dia ao longo do dia (amanhã em diante continua depois do plano de hoje).
  const nowH = 0; const ancora = new Date(hoje + 'T00:00:00');
  const d0Hoje = ancora.getTime(), d1Hoje = d0Hoje + 864e5; const hojeMs = { t: {}, p: {} };
  db.all('tempo_time_entries').forEach(e => (e.segments || []).forEach(sg => {
    if (!sg.s) return; const a = Math.max(d0Hoje, new Date(sg.s).getTime()), b = Math.min(d1Hoje, sg.e ? new Date(sg.e).getTime() : Date.now()); if (!(b > a)) return;
    if (e.task_id) { hojeMs.t[e.task_id] = (hojeMs.t[e.task_id] || 0) + (b - a); const tk = db.get('tempo_tasks', e.task_id); if (tk?.parent_id) hojeMs.t[tk.parent_id] = (hojeMs.t[tk.parent_id] || 0) + (b - a); }
    if (e.project_id) hojeMs.p[e.project_id] = (hojeMs.p[e.project_id] || 0) + (b - a);
  }));
  const H = tkHistorico();
  const diaDe = (dia, h) => new Date(new Date(dia + 'T00:00:00').getTime() + h * 36e5);
  const fimExp = (dia) => diaDe(dia, cfg.fim);
  // 1) itens
  const ativos = projects().filter(p => !p.archived && ['todo', 'active'].includes(statusCat(p.status_id)) && !statusParado(p.status_id));
  const itens = [];
  ativos.forEach(p => {
    const entDe = typeof projEntregaDasTarefas === 'function' ? projEntregaDasTarefas(p.id) : {};
    const todas = db.where('tempo_tasks', t => t.project_id === p.id && !t.parent_id && t.tipo !== 'reuniao' && !['done', 'cancelled'].includes(statusCat(t.status_id)));   // a tarefa fixa de reuniões fica fora do plano
    // projeto Behance (cases): as tarefas ficam na fila de tarefas, mas só entram no Calendário quando você fixa um bloco delas à mão
    const soFixadas = typeof bhProjeto === 'function' && (bhProjeto() || {}).id === p.id; const fixadas = soFixadas ? new Set(planoPins().map(pn => pn.tid).filter(Boolean)) : null;
    const abertas = todas.filter(t => !statusParado(t.status_id) && (!soFixadas || fixadas.has(t.id)));   // esperando cliente/aprovação: fora da fila
    if (todas.length && !abertas.length) return;
    if (abertas.length) abertas.forEach(t => {
      const pv = tkPrev(t); const feito = Math.max(0, taskMs(t.id) - (hojeMs.t[t.id] || 0)) / 60e3;   // até ontem
      // V3.04.68 (Tulio): uma fonte só. O Calendário e a Time Sheet usam o Previsto da tarefa como está (antes multiplicava pelo seu "otimismo" e virava 00:45 de 00:30)
      const prevSim = pv.min;
      itens.push({ id: t.id, t, p, pid: p.id, nome: t.name, eu: souEu(t.owner), deps: (Array.isArray(t?.depends_on) ? t.depends_on : []).filter(d => abertas.some(x => x.id === d)),
        resto: Math.ceil(Math.max(0, (Number.isFinite(prevSim) ? prevSim : 60) - feito) / 15 - 1e-6) * 15, feitoMin: feito, prev: pv.min, entrega: (() => { if (tkForaDoDeadline(t.id)) return tkEntrega(t); const a = tkEntrega(t), b = tkDataOk(entregaData(entDe[t.id])); if (b) return b; /* V3.05.01 (Tulio, 17/12): o prazo que vale é o do deadline da lista abaixo da tarefa, não a data da própria tarefa */ return a || (p.deadline ? tkDataOk((p.deadline_time ? diaDe(p.deadline, Number(p.deadline_time.slice(0, 2)) + Number(p.deadline_time.slice(3, 5)) / 60) : fimExp(p.deadline))) : null); })(), marco: entDe[t.id] || null, chave: tkChave(t, p, agora) });
    });
    else if (Number(p.estimated_hours) > 0) {
      const falta = Number(p.estimated_hours) * 60 - Math.max(0, projectMs(p.id) - (hojeMs.p[p.id] || 0)) / 60e3;
      if (falta > 3) itens.push({ id: 'p:' + p.id, _q: 1, t: null, p, pid: p.id, nome: p.name, eu: true, deps: [], resto: Math.ceil(falta / 15) * 15, feitoMin: 0, prev: falta, entrega: p.deadline ? (p.deadline_time ? diaDe(p.deadline, Number(p.deadline_time.slice(0, 2)) + Number(p.deadline_time.slice(3, 5)) / 60) : fimExp(p.deadline)) : null, chave: `${p.deadline || '9999'}T99|00000` });
    }
  });
  const porId = Object.fromEntries(itens.map(x => [x.id, x]));
  const ordem = []; const visto = new Set(), andando = new Set();
  const ciclos = [];   // dependências que dão a volta (A espera B e B espera A): o plano as ignora e o diagnóstico avisa
  const ir = (x) => { if (visto.has(x.id) || andando.has(x.id)) return; andando.add(x.id);
    x.deps.map(d => porId[d]).filter(Boolean).sort((a, b) => a.chave.localeCompare(b.chave)).forEach(d => { if (andando.has(d.id)) ciclos.push({ de: x.id, para: d.id }); else ir(d); });
    andando.delete(x.id); visto.add(x.id); ordem.push(x); };
  [...itens].sort((a, b) => a.chave.localeCompare(b.chave)).forEach(ir);
  // 2) dias: janelas livres (menos os blocos fixados) e limite de horas
  // Bloco fixado maior que o que a tarefa precisa (24/11): o bloco encolhe ao tamanho da tarefa e o horário que sobra
  // fica livre — o trabalho solto que vem depois sobe e encosta nele (sem bloco "o plano não usa"). Só nesta conta: o salvo não muda.
  const pins = (() => {
    const l = (previa ? opts.pins : planoPins()).filter(pn => pn.dia >= hoje).map(pn => ({ ...pn }));
    // Pedaços fixados da MESMA tarefa no mesmo dia, com horário livre entre eles (ex.: o almoço encolheu): o de trás sobe e
    // encosta no da frente (24/11). Nunca pula por cima de bloco fixado de outra tarefa. Só nesta conta: o salvo não muda.
    const grupos = {}; l.filter(pn => pn.tid).forEach(pn => (grupos[pn.tid + '|' + pn.dia] ||= []).push(pn));
    // dois fixados da mesma tarefa no mesmo horário (encostados ou um por cima do outro) viram um só
    Object.values(grupos).forEach(g => { g.sort((a, b) => Number(a.ini) - Number(b.ini));
      for (let i = 1; i < g.length; i++) { const a = g[i - 1], b = g[i]; const fa = Number(a.ini) + Number(a.h);
        if (Number(b.ini) < fa - 1e-6) { a.h = Math.max(fa, Number(b.ini) + Number(b.h)) - Number(a.ini); l.splice(l.indexOf(b), 1); g.splice(i, 1); i--; } } });
    Object.values(grupos).filter(g => g.length > 1).forEach(g => {
      g.sort((a, b) => Number(a.ini) - Number(b.ini)); const dia = g[0].dia, tid = g[0].tid;
      const outros = l.filter(pn => pn.dia === dia && pn.tid !== tid).map(pn => [Number(pn.ini), Number(pn.ini) + Number(pn.h)]);
      for (let i = 1; i < g.length; i++) {
        const pe = Number(g[i - 1].ini) + Number(g[i - 1].h), cur = g[i], ci = Number(cur.ini); if (ci <= pe + 0.01) continue;
        // só o horário livre LOGO depois do pedaço da frente (encostado nele); outra tarefa mais adiante não impede
        let livres = planoJanelas(dia, cfg).jan.map(([a, b]) => [Math.max(a, pe), Math.min(b, ci)]).filter(([a, b]) => b - a > 0.24);
        outros.forEach(([p, q]) => { livres = livres.flatMap(([a, b]) => q <= a || p >= b ? [[a, b]] : [[a, Math.min(p, b)], [Math.max(q, a), b]].filter(([u, v]) => v - u > 0.24)); });
        livres = livres.filter(([a]) => a <= pe + 0.01).slice(0, 1);
        if (!livres.length) continue;
        let falta = Number(cur.h); const novos = [];
        livres.forEach(([a, b]) => { if (falta < 0.24) return; const t = Math.min(falta, Math.floor((b - a) * 4 + 1e-6) / 4); if (t < 0.24) return; novos.push({ ...cur, id: novos.length ? cur.id + '~' + novos.length : cur.id, ini: a, h: t }); falta -= t; });
        if (!novos.length) continue;
        if (falta > 0.24) novos.push({ ...cur, id: cur.id + '~r', ini: ci, h: falta });
        l.splice(l.indexOf(cur), 1, ...novos); g.splice(i, 1, ...novos); i += novos.length - 1;
      }
    });
    // depois de juntar: o que passa do que a tarefa precisa é aparado do último pedaço para o primeiro (pedaço inteiro
    // sai se sobrar; o primeiro fica com pelo menos 15 min) — nada de bloco fixado sobrando "sem uso"
    const porTid = {}; l.filter(pn => pn.tid).forEach(pn => (porTid[pn.tid] ||= []).push(pn));
    Object.entries(porTid).forEach(([tid, ps]) => {
      // tarefa que espera outra: os fixados dela podem nem valer (antes de a outra terminar) — não apara, o aviso explica
      const it = itens.find(z => z.t && z.t.id === tid && z.eu); if (!it || it.deps.length) return;
      let sobra = ps.reduce((t, pn) => t + Number(pn.h) * 60, 0) - it.resto; if (sobra < 15) return;
      ps.sort((a, b) => (b.dia + (Number(b.ini) || 0).toFixed(3).padStart(7, '0')).localeCompare(a.dia + (Number(a.ini) || 0).toFixed(3).padStart(7, '0')));   // apara do último para o primeiro
      ps.forEach((pn, i) => { if (sobra < 15) return; const min = i === ps.length - 1 ? 15 : 0; const corta = Math.min(Number(pn.h) * 60 - min, Math.floor(sobra / 15) * 15); if (corta <= 0) return; pn.h = Number(pn.h) - corta / 60; sobra -= corta; });
      ps.filter(pn => Number(pn.h) < 0.24).forEach(pn => l.splice(l.indexOf(pn), 1));
    });
    return l;
  })();
  const janCache = {};
  // Quem espera esta tarefa (direto ou em cadeia): os blocos fixados deles NÃO seguram horário dela, senão um espera o outro (24/11)
  const dependentesDe = (tid) => { const out = new Set(); if (!tid) return out; let mudou = true;
    while (mudou) { mudou = false; itens.forEach(z => { if (z.t && !out.has(z.id) && z.deps.some(d => d === tid || out.has(d))) { out.add(z.id); mudou = true; } }); }
    return out; };
  // solto: os blocos maleáveis da rotina (almoço, jantar, academia) não tiram horário — só quando a tarefa não cabe na entrega (24/11)
  const janDe = (dia, meuTid = null, solto = false) => {
    const ck = dia + '|' + (meuTid || '') + (solto ? '|s' : ''); if (janCache[ck]) return janCache[ck];
    if (!planoDiaUtil(dia)) return (janCache[ck] = { jan: [], fixos: [] });
    const dep = dependentesDe(meuTid);
    const r = planoJanelas(dia, cfg, { solto }); let jan = r.jan;
    pins.filter(pn => pn.dia === dia && !(pn.tid && dep.has(pn.tid))).forEach(pn => { const a = Number(pn.ini), b = a + Number(pn.h); jan = jan.flatMap(([x, y]) => b <= x || a >= y ? [[x, y]] : [[x, Math.min(a, y)], [Math.max(b, x), y]].filter(([u, v]) => v - u > 0.01)); });
    if (dia === hoje) jan = jan.map(([x, y]) => [Math.max(x, Math.ceil(nowH * 4) / 4), y]).filter(([x, y]) => y - x > 0.01);
    return (janCache[ck] = { jan, fixos: r.fixos });
  };
  const usado = {}; const capMin = (dia) => Math.min(planoEsticados()[dia] || cfg.horasDia, 24) * 60;
  pins.forEach(pn => { usado[pn.dia] = (usado[pn.dia] || 0) + Number(pn.h) * 60; });
  // blocos fixados: de uma tarefa (tid) só servem a ela; do projeto (sem tid) servem às tarefas dele, na ordem da fila
  const pinPool = {}; pins.slice().sort((a, b) => (a.dia + (Number(a.ini) || 0).toFixed(3).padStart(7, '0')).localeCompare(b.dia + (Number(b.ini) || 0).toFixed(3).padStart(7, '0'))).forEach(pn => { (pinPool[pn.tid ? 't:' + pn.tid : 'p:' + pn.pid] ||= []).push({ ...pn, cur: Number(pn.ini), b: Number(pn.ini) + Number(pn.h) }); });
  const limite = ymd(new Date(agora.getTime() + dias * 864e5));
  // Regra do fim do dia (24/11): se o que sobra da tarefa depois do expediente é até 1h, o dia estica e ela termina nele;
  // mais que isso, a sobra vai inteira para o próximo dia. Nunca estica por cima de rotina, compromisso ou bloco de outra tarefa.
  const esticaFim = (d, jan, b, bq0, x, falta) => {
    const resta = falta - (bq0 - x) * 60;
    if (resta <= 0.5 || resta > 60.5 || b !== jan[jan.length - 1][1] || b < cfg.fim - 0.01) return bq0;
    const depois = [...janDe(d).fixos.map(f => f[0]), ...pins.filter(pn => pn.dia === d).map(pn => Number(pn.ini))].filter(q => q >= b - 0.01);
    return Math.min(Math.min(24, ...depois), Math.ceil((bq0 + resta / 60) * 4 - 1e-6) / 4);
  };
  // anda `min` minutos a partir de `ini` (na sua fila, gastando a capacidade do dia, ou só calculando para terceiros)
  const andar = (ini, min, gasta, meuTid = null, solto = false, evita = null) => {
    // a tarefa não é dividida por bloco de OUTRA tarefa (fixado à mão): só a rotina, compromissos e o fim do dia dividem.
    // Se no meio dela aparece um bloco de outra tarefa, ela recomeça inteira depois dele (24/11).
    const dep0 = dependentesDe(meuTid);
    const outrosPins = (d) => [...pins.filter(pn => pn.dia === d && !(meuTid && pn.tid === meuTid) && !(pn.tid && dep0.has(pn.tid))).map(pn => [Number(pn.ini), Number(pn.ini) + Number(pn.h)]), ...(evita ? evita(d) : [])];
    const u0 = { ...usado };
    let comeco = ini;
    for (let tent = 0; tent < 60; tent++) {
      let falta = min; const blocos = []; let d = ymd(comeco); let fim = comeco; let ult = null; let conflito = null;
      for (let i = 0; i < dias + 7 && falta > 0.5 && d <= limite && !conflito; i++) {
        let { jan } = janDe(d, meuTid, solto);
        if (evita) evita(d).forEach(([p, q]) => { jan = jan.flatMap(([u, v]) => q <= u || p >= v ? [[u, v]] : [[u, Math.min(p, v)], [Math.max(q, u), v]].filter(([y, z]) => z - y > 0.01)); });
        const h0 = d === ymd(comeco) ? comeco.getHours() + comeco.getMinutes() / 60 : 0;
        for (const [a, b] of jan) {
          if (falta <= 0.5) break;
          let cap = gasta === true ? capMin(d) - (usado[d] || 0) : Infinity; if (cap <= 0.5) break;
          const x = Math.ceil(Math.max(a, h0) * 4 - 1e-6) / 4, bq0 = Math.floor(b * 4 + 1e-6) / 4, bq = esticaFim(d, jan, b, bq0, x, falta); if (bq - x <= 0.01) continue;
          if ((bq - x) * 60 < Math.min(30, falta) - 0.5) continue;
          // já começou: há bloco de outra tarefa entre o último pedaço e este? então não divide — recomeça depois dele
          if (ult) { const entre = []; if (ult.d !== d) for (let z = new Date(ult.d + 'T12:00:00'), k = 0; k < 40; k++) { z.setDate(z.getDate() + 1); const zd = ymd(z); if (zd >= d) break; entre.push(...outrosPins(zd)); }
            const ps = ult.d === d ? outrosPins(d).filter(([p, q]) => p < x - 1e-6 && q > ult.h + 1e-6) : [...outrosPins(ult.d).filter(([, q]) => q > ult.h + 1e-6), ...entre, ...outrosPins(d).filter(([p]) => p < x - 1e-6)];
            if (ps.length) { const q = Math.max(...(ult.d === d ? ps : outrosPins(d).filter(([p]) => p < x - 1e-6)).map(z => z[1]), 0); conflito = q > 0 ? diaDe(d, q) : diaDe(d, x); break; } }
          const take = Math.floor(Math.min(falta, (bq - x) * 60, cap) / 15 + 1e-6) * 15; if (take < 15) continue;
          blocos.push({ dia: d, ini: x, fim: x + take / 60 }); falta -= take; if (gasta) usado[d] = (usado[d] || 0) + take;
          fim = diaDe(d, x + take / 60); ult = { d, h: x + take / 60 };
        }
        const n = new Date(d + 'T12:00:00'); n.setDate(n.getDate() + 1); d = ymd(n);
      }
      if (conflito && conflito > comeco) { Object.keys(usado).forEach(k => delete usado[k]); Object.assign(usado, u0); comeco = conflito; continue; }
      return { blocos, fim: falta > 0.5 ? new Date(limite + 'T23:59:00') : fim, sobrou: falta > 0.5 };
    }
    return andarSimples(ini, min, gasta);
  };
  // versão antiga (divide em qualquer brecha): só se a de cima não achar lugar
  const andarSimples = (ini, min, gasta) => {
    let falta = min; const blocos = []; let d = ymd(ini); let fim = ini;
    for (let i = 0; i < dias + 7 && falta > 0.5 && d <= limite; i++) {
      const { jan } = janDe(d); const h0 = d === ymd(ini) ? ini.getHours() + ini.getMinutes() / 60 : 0;
      for (const [a, b] of jan) {
        if (falta <= 0.5) break;
        let cap = gasta === true ? capMin(d) - (usado[d] || 0) : Infinity; if (cap <= 0.5) break;
        const x = Math.ceil(Math.max(a, h0) * 4 - 1e-6) / 4, bq0 = Math.floor(b * 4 + 1e-6) / 4, bq = esticaFim(d, jan, b, bq0, x, falta); if (bq - x <= 0.01) continue;
        if ((bq - x) * 60 < Math.min(30, falta) - 0.5) continue;
        const take = Math.floor(Math.min(falta, (bq - x) * 60, cap) / 15 + 1e-6) * 15; if (take < 15) continue;
        blocos.push({ dia: d, ini: x, fim: x + take / 60 }); falta -= take; if (gasta) usado[d] = (usado[d] || 0) + take;
        fim = diaDe(d, x + take / 60);
      }
      const n = new Date(d + 'T12:00:00'); n.setDate(n.getDate() + 1); d = ymd(n);
    }
    return { blocos, fim: falta > 0.5 ? new Date(limite + 'T23:59:00') : fim, sobrou: falta > 0.5 };
  };
  // 3) fila
  const res = {}; let cursor = ancora, quem = null;
  ordem.forEach(x => {
    let pronto = ancora, antes = null;
    x.deps.forEach(dd => { const r = res[dd]; if (r && r.fim > pronto) { pronto = r.fim; antes = porId[dd]?.t || null; } });
    let resto = x.resto; const blocos = []; let fim = pronto;
    // blocos fixados à mão deste projeto
    if (x.eu) [...(x.t ? pinPool['t:' + x.t.id] || [] : []), ...(pinPool['p:' + x.pid] || [])].forEach(pn => {
      if (resto <= 0.5) return; let cur = pn.cur; if (pn.dia === hoje) cur = Math.max(cur, nowH); if (pn.dia < hoje || pn.b - cur <= 0.01) return;
      // bloco fixado antes de a tarefa anterior (dependência) terminar: só vale a parte depois dela (24/11)
      if (x.deps.length) { const pd = ymd(pronto); const mot = 'antes:' + (antes?.name || ''); if (pn.dia < pd) { pn.motivo = mot; return; } if (pn.dia === pd) cur = Math.max(cur, pronto.getHours() + pronto.getMinutes() / 60); if (pn.b - cur <= 0.01) { pn.motivo = mot; return; } }
      cur = Math.ceil(cur * 4 - 1e-6) / 4; if (pn.b - cur <= 0.01) return;
      const take = Math.min(resto, (pn.b - cur) * 60); blocos.push({ dia: pn.dia, ini: cur, fim: cur + take / 60, pin: pn.id }); pn.cur = cur + take / 60; resto -= take;
      const f = diaDe(pn.dia, pn.cur); if (f > fim) fim = f;
    });
    let ini = pronto;
    if (resto > 0.5) {
      // a tarefa tem bloco fixado (você puxou)? o que falta dela encosta logo depois dele, mesmo que a fila estivesse em outro lugar (24/11)
      const ultPin = x.t ? blocos.filter(b => b.pin).map(b => diaDe(b.dia, b.fim)).sort((a, b) => b - a)[0] : null;
      // não passa por cima do que outras tarefas já ocupam ali
      const evita = (d) => Object.values(res).flatMap(y => (y.blocos || []).filter(b => b.dia === d).map(b => [b.ini, b.fim]));
      if (x.eu && ultPin) { if (ultPin > ini) ini = ultPin; const antesU = { ...usado }; let r = andar(ini, resto, true, x.t.id, false, evita);
        if (x.entrega && r.fim > x.entrega) { Object.keys(usado).forEach(k => delete usado[k]); Object.assign(usado, antesU); const r2 = andar(ini, resto, 'livre', x.t.id, false, evita); if (r2.fim <= r.fim) r = r2; else { Object.keys(usado).forEach(k => delete usado[k]); Object.assign(usado, antesU); r = andar(ini, resto, true, x.t.id, false, evita); } }
        blocos.push(...r.blocos); fim = r.fim > fim ? r.fim : fim; if (r.fim > cursor) cursor = r.fim; quem = x; }
      else if (x.eu) { if (cursor > ini) { ini = cursor; if (quem) antes = quem.t || quem.p; }
        // passa da entrega respeitando o limite de horas do dia? usa as horas livres além do limite até a entrega (24/11)
        const antesU = { ...usado }; let r = andar(ini, resto, true, x.t?.id);
        const volta = () => { Object.keys(usado).forEach(k => delete usado[k]); Object.assign(usado, antesU); };
        if (x.entrega && r.fim > x.entrega) { volta(); const r2 = andar(ini, resto, 'livre', x.t?.id); if (r2.fim < r.fim) r = r2; else { volta(); r = andar(ini, resto, true, x.t?.id); } }
        // ainda passa da entrega? usa também o horário dos blocos maleáveis da rotina (almoço, jantar, academia), só se adiantar
        if (x.entrega && r.fim > x.entrega) { const u1 = { ...usado }; volta(); const r3 = andar(ini, resto, 'livre', x.t?.id, true);
          if (r3.fim < r.fim) r = r3; else { Object.keys(usado).forEach(k => delete usado[k]); Object.assign(usado, u1); } }
        blocos.push(...r.blocos); fim = r.fim > fim ? r.fim : fim; cursor = r.fim; quem = x; }
      else { const r = andar(ini, resto, false, x.t?.id); fim = r.fim > fim ? r.fim : fim; }
    }
    const inicio = blocos.length ? diaDe(blocos[0].dia, blocos[0].ini) : ini;
    const out = { ...x, ini: inicio, fim, blocos: x.eu ? blocos : [], antes };
    if (x.t && x.prev && x.entrega && fim.getTime() > x.entrega.getTime() + 60e3) {
      out.aviso = { atraso: Math.round((fim - x.entrega) / 60e3), cabe: Math.max(0, Math.floor((tkCabe(ini, x.entrega) + x.feitoMin) / 15) * 15) };
    }
    res[x.id] = out;
  });
  // 3b) preencher buracos (24/11): tarefa sem dependência e sem bloco fixado, que cabe INTEIRA num horário livre mais cedo, vai para lá.
  // O "livre" não deveria existir se há coisa na fila. Nunca divide a tarefa, nunca passa o limite de horas do dia e não mexe em bloco fixado.
  ordem.forEach(x => {
    const r = res[x.id]; if (!r || !x.eu || !x.t || x.deps.length || !r.blocos.length || r.blocos.some(b => b.pin)) return;
    const min = r.blocos.reduce((t, b) => t + (b.fim - b.ini) * 60, 0); if (min < 15) return;
    const o0 = r.blocos[0]; const outros = Object.values(res).filter(y => y !== r && y.blocos && y.blocos.length);
    const horasDia = (dd) => outros.reduce((t, y) => t + y.blocos.filter(b => b.dia === dd).reduce((u, b) => u + b.fim - b.ini, 0), 0);
    for (let d = new Date(hoje + 'T12:00:00'); ymd(d) <= o0.dia; d.setDate(d.getDate() + 1)) {
      const dd = ymd(d); if (!planoDiaUtil(dd)) continue;
      if ((horasDia(dd) + min / 60) > capMin(dd) / 60 + 1e-6) continue;
      let livres = janDe(dd).jan.map(([a, b]) => [Math.ceil(a * 4 - 1e-6) / 4, Math.floor(b * 4 + 1e-6) / 4]);
      outros.forEach(y => y.blocos.filter(b => b.dia === dd).forEach(b => { livres = livres.flatMap(([a, c]) => b.fim <= a || b.ini >= c ? [[a, c]] : [[a, Math.min(b.ini, c)], [Math.max(b.fim + cfg.folga, a), c]].filter(([u, w]) => w - u > 0.01)); }));
      const T = (dia, h) => diaDe(dia, h).getTime();
      const noMeio = (a) => { const A = T(dd, a), B = T(dd, a + min / 60); return outros.some(y => { const bl = y.blocos.filter(b => !b.pin).map(b => [T(b.dia, b.ini), T(b.dia, b.fim)]).sort((p, q) => p[0] - q[0]); return bl.some((pc, i) => i + 1 < bl.length && A < bl[i + 1][0] - 1e3 && B > pc[1] + 1e3); }); };
      const ach = livres.find(([a, b]) => (b - a) * 60 >= min - 0.5 && !(dd === o0.dia && Math.ceil(a * 4 - 1e-6) / 4 >= o0.ini - 1e-6) && !noMeio(Math.ceil(a * 4 - 1e-6) / 4));
      if (!ach) continue;
      const ini = Math.ceil(ach[0] * 4 - 1e-6) / 4;
      if (dd === hoje && ini < nowH - 1e-6) continue;
      r.blocos = [{ dia: dd, ini, fim: ini + min / 60 }]; r.fim = diaDe(dd, ini + min / 60); r.ini = diaDe(dd, ini); r.antes = null; r.buraco = true;
      if (r.aviso && (!x.entrega || r.fim <= x.entrega)) delete r.aviso;
      break;
    }
  });
  // 4) planejado por dia (formato do Calendário)
  const porDia = {};
  for (let d = new Date(hoje + 'T12:00:00'), i = 0; i <= dias; i++, d.setDate(d.getDate() + 1)) {
    const dia = ymd(d); if (!planoDiaUtil(dia)) continue;
    porDia[dia] = { blocos: [], fixos: janDe(dia).fixos, horas: 0, cap: capMin(dia) / 60 };
  }
  Object.values(res).forEach(x => x.blocos.forEach(b => {
    const v = porDia[b.dia] ||= { blocos: [], fixos: [], horas: 0, cap: capMin(b.dia) / 60 };
    const atr = !!(x.entrega && diaDe(b.dia, b.fim) > x.entrega);
    // por que está aqui (dica do bloco): a regra que o colocou neste horário
    const ent = x._ent ||= x.entrega ? `entrega ${_fmtEnt.format(x.entrega)} ${String(x.entrega.getHours()).padStart(2, '0')}h${String(x.entrega.getMinutes()).padStart(2, '0').replace(/^00$/, '')}` : 'sem entrega marcada';
    const porque = b.pin ? 'Você fixou este bloco aqui'
      : x.buraco ? `Encaixado num horário livre mais cedo (cabe inteiro) · ${ent}`
      : x.antes && x.deps.includes(x.antes.id) ? `Espera “${x.antes.name}” terminar · ${ent}`
      : x.antes ? `Fila: vem depois de “${x.antes.name}” (a entrega mais perto vai primeiro) · ${ent}`
      : x.blocos.some(z => z.pin) ? `Continua o bloco que você fixou · ${ent}`
      : `Primeiro da fila · ${ent}`;
    const porque2 = x.t && tkSemPressaAtiva(x.t, agora) && !b.pin ? porque + ' · sem pressa: vai depois de todas as outras' : x.t && x.t.sem_pressa && !b.pin ? porque + ' · era "sem pressa", mas a entrega está perto' : porque;
    v.blocos.push({ pid: x.pid, tid: x.t?.id || null, tarefa: x.t ? x.t.name : null, ini: b.ini, fim: b.fim, h: b.fim - b.ini, atrasado: atr, pins: b.pin ? [String(b.pin).split('~')[0]] : [], espera: x.antes ? (x.antes.name || null) : null, porque: porque2 });
    v.horas += b.fim - b.ini;
  }));
  // pedaços colados da mesma tarefa (mesmo projeto e mesmo nome) viram um bloco só, fixado ou não
  Object.values(porDia).forEach(v => {
    const ord = v.blocos.sort((a, b) => a.ini - b.ini); const out = [];
    ord.forEach(b => {
      const l = out.find(y => y.pid === b.pid && (y.tid === b.tid || (y.tarefa && y.tarefa === b.tarefa)) && Math.abs(y.fim - b.ini) < 0.02);
      if (l) { l.fim = Math.max(l.fim, b.fim); l.h = l.fim - l.ini; l.pins.push(...b.pins.filter(q => !l.pins.includes(q))); l.atrasado = l.atrasado || b.atrasado; } else out.push(b);
    });
    out.forEach(b => { b.pin = b.pins[0] || null; });
    v.blocos = out;
  });
  // 5) o que não cabe, por projeto (para o aviso do Calendário)
  const porProj = {};
  Object.values(res).filter(x => x.entrega && x.fim > x.entrega).forEach(x => { porProj[x.pid] = Math.max(porProj[x.pid] || 0, (x.fim - x.entrega) / 36e5); });
  const estouro = Object.entries(porProj).map(([pid, h]) => ({ p: db.get('tempo_projects', pid), horas: h })).filter(x => x.p);
  // 6) blocos fixados que sobraram: horário segurado que nenhuma tarefa usa (o Calendário avisa e oferece soltar)
  const pinsSobra = [];
  Object.values(pinPool).forEach(l => l.forEach(pn => {
    const ini = Math.ceil((pn.dia === hoje ? Math.max(pn.cur, nowH) : pn.cur) * 4 - 1e-6) / 4;
    if (pn.b - ini < 0.24) return;
    let motivo = pn.motivo || '';
    if (!motivo) {
      const it = pn.tid ? res[pn.tid] : null; const tk = pn.tid ? db.get('tempo_tasks', pn.tid) : null;
      if (it && !it.eu) motivo = 'terceiro';
      else if (pn.tid && !it) motivo = tk && statusParado(tk.status_id) ? 'parada' : tk && !souEu(tk.owner) ? 'terceiro' : 'fora';
      else if (!pn.tid && !Object.values(res).some(r => r.pid === pn.pid && r.eu)) motivo = 'fora';
    }
    const pid0 = String(pn.id).split('~')[0];   // pedaço de um fixado dividido pelo plano: aponta para o fixado salvo
    pinsSobra.push({ pin: pid0, dia: pn.dia, pid: pn.pid, tid: pn.tid || null, ini, fim: pn.b, motivo });
    if (porDia[pn.dia]) (porDia[pn.dia].fantasmas ||= []).push({ pin: pid0, pid: pn.pid, tid: pn.tid || null, ini, fim: pn.b, motivo });
  }));
  const v = { itens: res, porDia, estouro, pinsSobra, ciclos, fator: H.fator, nFator: H.nFator };
  // conferência final (24/11): bloco fixado que sobrou SEM motivo numa tarefa já toda planejada = maior que o necessário.
  // Apara essa sobra e refaz a conta uma vez, para o horário dela ficar livre de verdade (nada de horário "segurado" escondido).
  if (!(opts && opts._r)) {
    const cheia = (tid) => { const it = res[tid]; return it && it.eu && it.blocos.reduce((t, b) => t + (b.fim - b.ini) * 60, 0) >= it.resto - 0.5; };
    const sem = pinsSobra.filter(q => !q.motivo && q.tid && cheia(q.tid));
    if (sem.length) {
      const base = (previa ? opts.pins : planoPins()).map(pn => {
        const sb = sem.filter(q => q.pin === pn.id); if (!sb.length) return pn;
        // a sobra sai do fim do bloco (o bloco pode ter sido dividido/juntado pelo plano: conta pelo tamanho, não pela posição)
        const h = Number(pn.h) - sb.reduce((t, q) => t + (q.fim - q.ini), 0);
        return h > 0.24 ? { ...pn, h: Math.round(h * 4) / 4 } : null;
      }).filter(Boolean);
      const v2 = tkMotor(agora, dias, { pins: base, _r: 1 });
      if (!previa) _tkMotor = _tkMotorPor[dias] = { k, v: v2 }; return v2;
    }
  }
  if (!previa) _tkMotor = _tkMotorPor[dias] = { k, v }; return v;
}

/* =====================================================================
   GAVETA DO PROJETO — Tarefas, igual ao Figma "(VER AQUI)" (V3.03.62)
   Linha: seta em círculo abre os detalhes. Prazo da linha só mostra: Entregue em / Prazo / Entrega estimada.
   ===================================================================== */
const tkDHora = (d) => d ? pdDataHora(ymd(d), planoHora(d.getHours() + d.getMinutes() / 60)) : '—';
const tkDataCurta = (iso) => iso ? `${String(iso).slice(8, 10)}/${String(iso).slice(5, 7)}/${String(iso).slice(2, 4)}` : '';
/* Quando a tarefa foi concluída: último registro de status "concluído"; sem registro, fim da última sessão; senão a última edição. */
function tkConcluidaEm(t) {
  const hs = db.where('tempo_status_history', h => h.entity === 'task' && h.entity_id === t.id && h.type === 'status' && statusCat(h.to) === 'done').sort((a, b) => String(a.at).localeCompare(String(b.at)));
  if (hs.length) return new Date(hs[hs.length - 1].at);
  const ids = [t.id, ...subtasksOf(t.id).map(s => s.id)];
  const fins = db.where('tempo_time_entries', x => ids.includes(x.task_id)).map(x => entryEnd(x)).filter(Boolean).sort();
  if (fins.length) return new Date(fins[fins.length - 1]);
  return t.updated_at ? new Date(t.updated_at) : null;
}
function tkPrazoHTML(t, concluida, estimativa, r, rel) {
  const ativa = !['done', 'cancelled'].includes(statusCat(t.status_id)) && !prazoParado(t);
  let l1 = '', l2 = '', late = false, tip = '';
  if (concluida) { const d = tkConcluidaEm(t); l1 = 'Entregue em'; l2 = tkDHora(d); tip = 'Quando a tarefa foi concluída'; }
  else if (t.deadline) {
    l1 = 'Prazo'; l2 = pdDataHora(t.deadline, t.deadline_time || '');
    const fim = new Date(`${t.deadline}T${t.deadline_time || '23:59'}:00`);
    late = ativa && (fim < new Date() || !!r?.aviso);
    tip = `Prazo definido por você${rel ? '\n' + rel.txt : ''}\nClique para abrir os detalhes e mudar`;
  } else if (estimativa) { l1 = 'Entrega estimada'; l2 = estimativa; late = ativa && !!r?.aviso; tip = `Quando fica pronta pelo planejamento${late ? '\nNão cabe no prazo previsto' : ''}\nClique para abrir os detalhes e definir um prazo`; }
  if (!l1) return `<div class="tk-prazo" data-x="tk-abrir" data-id="${t.id}" data-tip="Sem prazo. Clique para abrir os detalhes e definir"><span class="tk-data"><span class="tk-dv faint">sem prazo</span></span></div>`;
  return `<div class="tk-prazo${late ? ' late' : ''}" data-x="tk-abrir" data-id="${t.id}" data-tip="${esc(tip)}"><span class="tk-data"><span class="tk-dv">${l1}</span><span class="tk-estimativa">${esc(l2)}</span></span></div>`;
}
/* Registro da tarefa (Concluída em / Reaberta em / Mudança de prazo / Status), do mais novo para o mais antigo. */
function tkLogTarefa(t) {
  const hh = (iso) => { const d = new Date(iso); return `${fmtDate(ymd(d))} às ${horaTxt(planoHora(d.getHours() + d.getMinutes() / 60))}`; };
  const st = db.where('tempo_status_history', h => h.entity === 'task' && h.entity_id === t.id && h.type === 'status').map(h => {
    const para = statusCat(h.to), de = statusCat(h.from);
    if (para === 'done') return { at: h.at, k: 'ok', txt: `Concluída em ${hh(h.at)}` };
    if (de === 'done') return { at: h.at, k: 're', txt: `Reaberta em ${hh(h.at)}` };
    return { at: h.at, k: '', txt: `Status ${statusName(h.from)} → ${statusName(h.to)} em ${hh(h.at)}` };
  });
  const pz = db.where('tempo_deadline_changes', d => d.task_id === t.id).map(d => ({ at: d.at, k: 'pz', txt: `Mudança de prazo em ${hh(d.at)}: ${d.from ? fmtDate(d.from) : '—'} → ${d.to ? fmtDate(d.to) : 'sem prazo'}${d.reason ? ' — ' + d.reason : ''}` }));
  const aj = db.where('tempo_tasks', x => x.project_id === t.project_id && ADJUST_RE.test(x.name) && x.name.replace(ADJUST_RE, '') === t.name.replace(ADJUST_RE, '') && x.id !== t.id);
  const pa = aj.length ? [{ at: '', k: 'aj', txt: `Pedido de ajuste (${aj.length})` }] : [];
  return [...st, ...pz].sort((a, b) => String(b.at).localeCompare(String(a.at))).concat(pa);
}
/* Painel "Detalhes da tarefa" (abre pela seta). */
function tkDetHTML(t, fila) {
  const liq = taskMs(t.id); const pv = tkPrev(t);
  const subs = subtasksOf(t.id);
  const log = tkLogTarefa(t);
  const campo = (rot, html, cls = '') => `<div class="tkd-c ${cls}"><span class="tkd-l">${rot}</span>${html}</div>`;
  const subRow = (s) => {
    const feita = statusCat(s.status_id) === 'done'; const ms = db.where('tempo_time_entries', e => e.task_id === s.id).reduce((a, e) => a + entryMs(e), 0);
    const em = feita ? tkConcluidaEm(s) : null;
    return `<div class="tkd-sub${feita ? ' done' : ''}"><button type="button" class="tkd-ck" data-x="tk-toggle-done" data-id="${s.id}" aria-label="${feita ? 'Reabrir subtarefa' : 'Concluir subtarefa'}" data-tip="${feita ? 'Reabrir a subtarefa' : 'Marcar a subtarefa como concluída'}">${feita ? PD_ICO.tick : ''}</button>
      <input class="tkd-sn" value="${esc(s.name)}" data-pd="tname" data-id="${s.id}" aria-label="Nome da subtarefa"><span class="tkd-st" data-tip="Tempo trabalhado na subtarefa">${fmtDur(ms)}</span><span class="tkd-em">${feita && em ? `Concluído em ${fmtDate(ymd(em))} às ${horaTxt(planoHora(em.getHours() + em.getMinutes() / 60))}` : ''}</span>
      <button type="button" class="tkd-sx" data-x="del-task" data-id="${s.id}" aria-label="Apagar subtarefa" data-tip="Apagar esta subtarefa">${PD_ICO.x}</button></div>`;
  };
  return `<div class="tk-det" data-det="${t.id}">
    <h3 class="tkd-h">Detalhes da tarefa</h3>
    <div class="tkd-grid">
      ${campo('Nome da tarefa', `<input class="tkd-v tkd-nome" value="${esc(t.name)}" data-pd="tname" data-id="${t.id}" aria-label="Nome da tarefa">`, 'c-nome')}
      ${campo('Tipo de trabalho', `<span class="tkd-chip">${comboBtn('wt', t.work_type_id, 'task-wt', t.id)}</span>`, 'c-wt')}
      ${campo('Responsável', `<label class="tkd-v tkd-resp" data-tip="Vazio = você; outra pessoa deixa a linha cinza"><input value="${esc(t.owner || '')}" placeholder="Você" data-pd="owner" data-id="${t.id}" aria-label="Responsável"></label>`, 'c-resp')}
      ${campo('Data (prazo)', `<label class="tkd-v tkd-date" data-tip="Prazo da tarefa. Clique para mudar"><span>${t.deadline ? tkDataCurta(t.deadline) : '<i>sem prazo</i>'}</span><input type="date" value="${t.deadline || ''}" data-pd="tdl" data-id="${t.id}" aria-label="Prazo"></label>`, 'c-data')}
      ${campo('Hora', `<label class="tkd-v tkd-hora" data-tip="Hora da entrega. Digite 18h, 18:30…"><input class="tk-hin" data-pd="thora" data-id="${t.id}" value="${horaTxt(t.deadline_time)}" placeholder="--h--" aria-label="Hora do prazo" autocomplete="off"></label>`, 'c-hora')}
      ${campo('Tempo (previsto · trabalhado)', `<div class="tkd-v tkd-tempo"><label class="tkd-prev" data-tip="${esc(`Tempo previsto${pv.manual ? '' : ' (sugestão: ' + pv.fonte + ')'}\nDigite só os números: 15 → 00:15, 200 → 02:00`)}"><input class="tk-prev${pv.manual ? '' : ' sug'}" value="${pv.manual ? tkHHMM(pv.min) : ''}" placeholder="${pv.manual ? '--:--' : tkHHMM(pv.min)}" data-pd="tprev" data-id="${t.id}" aria-label="Tempo previsto" autocomplete="off"></label><span class="tkd-sep">·</span><span class="tkd-trab" data-tip="Tempo trabalhado até agora">${tkHHMM(liq / 60e3)}</span></div>`, 'c-tempo')}
      ${!t.parent_id ? campo('Deadline', `<button type="button" class="tkd-v tkd-tog${tkForaDoDeadline(t.id) ? ' on' : ''}" data-x="tk-forado" data-id="${t.id}" aria-pressed="${tkForaDoDeadline(t.id)}" data-tip="Ligado: a tarefa fica sem prazo, mesmo estando acima de um deadline na lista"><span class="tkd-cb">${PD_ICO.tick}</span>Fora do deadline</button>`, 'c-fora') : '<div class="tkd-c c-fora"></div>'}
      ${campo('Status', `<span class="tkd-chip">${comboBtn('work', t.status_id, 'task-status', t.id, { curto: true, ent: { task: t } })}</span>`, 'c-status')}
      ${campo('Status do projeto', `<label class="tkd-v tkd-tog tkd-herda" data-tip="Ligado: mudar o status do projeto muda o desta tarefa também"><input type="checkbox" data-x-chk="tk-herda" data-id="${t.id}" ${t.status_inherited !== false ? 'checked' : ''}><span class="tkd-cb">${PD_ICO.tick}</span>Segue o projeto</label>`, 'c-herda')}
      ${campo('Prioridade', `<button type="button" class="tkd-v tkd-tog${t.sem_pressa ? ' on' : ''}" data-x="tk-sempressa" data-id="${t.id}" aria-pressed="${t.sem_pressa ? 'true' : 'false'}" data-tip="Sem pressa: vai depois de todas as outras no planejamento; com entrega, volta ao normal 2 dias úteis antes"><span class="tkd-cb">${PD_ICO.tick}</span>Sem pressa</button>`, 'c-sp')}
      ${campo('Depende de', `<div class="tkd-deps">${depsHTML(t)}</div>`, 'c-dep')}
    </div>
    <div class="tkd-sec"><span class="tkd-l">Subtarefas</span>${subs.length ? `<div class="tkd-subs">${subs.map(subRow).join('')}</div>` : ''}
      <form class="tkd-nova" data-form="add-sub"><input type="hidden" name="parent" value="${t.id}"><button type="submit" class="tkd-nova-i" aria-label="Adicionar subtarefa" data-tip="Adicionar a subtarefa">${PD_ICO.plus}</button><input class="tkd-nova-in" name="name" placeholder="Nova subtarefa (Enter para adicionar)" aria-label="Nova subtarefa" autocomplete="off"></form></div>
    ${log.length ? `<div class="tkd-sec"><span class="tkd-l">Registro da tarefa</span><ul class="tkd-log">${log.map(x => `<li class="${x.k}">${esc(x.txt)}</li>`).join('')}</ul></div>` : ''}
    <div class="tkd-acoes"><button type="button" class="btn tkd-apagar" data-x="del-task" data-id="${t.id}" data-tip="Apagar esta tarefa e as subtarefas">Apagar tarefa</button><span class="grow"></span>${!t.parent_id ? `<button type="button" class="btn tkd-aj" data-x="add-adjust" data-id="${t.id}" data-tip="${esc(`Criar o próximo ajuste deste trabalho: “${ajusteProximoNome(t)}”`)}">${icon('plus')} Ajuste</button>` : ''}<button type="button" class="btn tkd-sugerir" data-act="tk-sugerir" data-id="${t.id}" data-tip="Mostra 2 horários livres onde esta tarefa cabe no Calendário">${icon('cal')} Sugerir no calendário</button><button type="button" class="btn tkd-fechar" data-x="tk-abrir" data-id="${t.id}" data-tip="Fechar os detalhes">Fechar detalhes</button></div>
  </div>`;
}
/* Painel "Detalhes" do deadline (abre pela seta). prevTxt = quando fica pronta (ou quando foi entregue). */
function tkEntDetHTML(e, fechada, rot, quando, grupo) {
  const campo = (r, h) => `<div class="tkd-c"><span class="tkd-l">${r}</span>${h}</div>`;
  const data = (dia, f, tip) => `<label class="tkd-v tkd-date" data-tip="${tip}"><span>${dia ? tkDataCurta(dia) : '<i>data</i>'}</span><input type="date" value="${dia || ''}" data-ent-f="${f}" aria-label="Data"></label>`;
  const [qd, qh] = quando;
  return `<div class="tk-ent-det${fechada ? ' fechada' : ''}" data-ent-det="${e.id}">
    <h3 class="tkd-h">Detalhes do deadline</h3>
    <div class="tkd-grid tked-grid">
      ${campo('Nome do deadline', `<input class="tkd-v tkd-nome" value="${esc(e.nome || '')}" data-ent-f="nome" aria-label="Nome do deadline">`).replace('class="tkd-c"', 'class="tkd-c c-nome"')}
      ${campo('Data do deadline', data(e.dia, 'dia', 'Data do deadline. Clique para mudar'))}
      ${campo('Hora do deadline', `<label class="tkd-v tkd-hora" data-tip="Hora do deadline. Digite 18h, 18:30…"><input class="tk-hin ent" data-ent-f="hora" value="${horaTxt(e.hora || '19:00')}" placeholder="19h" aria-label="Hora" autocomplete="off"></label>`)}
      ${campo('Tarefas', `<span class="tkd-v ro">${(grupo || []).length} tarefa${(grupo || []).length === 1 ? '' : 's'}</span>`)}
      ${campo(esc(rot), `<span class="tkd-v tkd-date ro" data-tip="${fechada ? 'Quando a última tarefa terminou' : 'Quando fica pronta pelo planejamento'}"><span>${qd || '—'}</span></span>`)}
      ${campo(fechada ? "Hora da entrega" : "Hora prevista", `<span class="tkd-v tkd-hora ro"><span>${qh || '—'}</span></span>`)}
    </div>
    <div class="tkd-acoes"><button type="button" class="btn tkd-apagar" data-x="ent-del" data-id="${e.id}" data-tip="Apagar este deadline (as tarefas continuam)">Apagar deadline</button>${fechada ? '' : `<button type="button" class="btn tkd-entregue" data-x="ent-entregar" data-id="${e.id}" data-tip="Conclui todas as tarefas deste deadline">Marcar como entregue</button>`}</div>
  </div>`;
}

/* V3.04.10 — Tempo previsto: digitar 0045 vira 00:45 na hora (mesma máscara do campo de hora). */
if (typeof document !== 'undefined') {
  document.addEventListener('input', (e) => {
    const t = e.target; if (!t.matches || !t.matches('input.tk-prev') || t.value.includes(':')) return;
    const g = t.value.replace(/\D/g, '');
    if (g.length === 4 && t.value === g) t.value = `${g.slice(0, 2)}:${g.slice(2)}`;
  }, true);
}

/* V3.04.50: "Sugerir no calendário" (detalhes da tarefa): procura 2 horários livres, a partir de agora, onde o que falta da
   tarefa cabe inteiro (expediente, sem rotina, compromissos nem os blocos das outras tarefas). Só fixa depois da escolha. */
function tkSugerirLugares(t, n = 2) {
  const feito = taskMs(t.id) / 60e3; const falta = Math.max(15, (tkPrevMin(t) || 60) - feito);
  const dur = Math.max(0.25, Math.ceil(falta / 15) / 4);
  let por = {}; try { por = tkMotor(new Date(), 45).porDia || {}; } catch (_) { /* sem plano: só as janelas */ }
  const agora = new Date(); const hoje = ymd(agora); const hAgora = Math.ceil((agora.getHours() + agora.getMinutes() / 60) * 4) / 4;
  const out = []; let dia = hoje;
  for (let i = 0; i < 45 && out.length < n; i++, dia = planoDiaMais(dia, 1)) {
    if (!planoDiaUtil(dia)) continue;
    const ocup = (por[dia]?.blocos || []).filter(b => b.tid !== t.id).map(b => [b.ini, b.fim]).sort((x, y) => x[0] - y[0]);
    for (const [a0, b] of planoJanelas(dia).jan) {
      let a = dia === hoje ? Math.max(a0, hAgora) : a0;
      for (const [p, q] of ocup) { if (a + dur <= p + 1e-6) break; if (q > a && p < a + dur) a = q; }
      if (a + dur <= b + 1e-6) { out.push({ dia, ini: a, fim: a + dur, h: dur }); break; }   // um por dia
    }
  }
  return out;
}
ACTIONS['tk-sugerir'] = async (el) => {
  const t = db.get('tempo_tasks', el.dataset.id); if (!t) return;
  const l = tkSugerirLugares(t);
  if (!l.length) { toast('Não achei horário livre nos próximos 45 dias para esta tarefa.'); return; }
  const rot = (x) => `${x.dia === ymd(new Date()) ? 'Hoje' : fmtDate(x.dia)}, ${planoHora(x.ini)} às ${planoHora(x.fim)}`;
  const v = await choiceBox({ title: 'Sugerir no calendário', body: `Onde “<b>${esc(t.name)}</b>” cabe (${fmtH(l[0].h * 36e5)}). Escolha um para fixar no Calendário.`, opts: l.map((x, i) => [String(i), rot(x)]) });
  if (v === null || v === undefined) return;
  const x = l[Number(v)]; if (!x) return;
  planoMudar('Tarefa no calendário', () => planoPinsSalvar([...planoPins().filter(p => p.tid !== t.id), { id: uid(), dia: x.dia, pid: t.project_id, tid: t.id, ini: x.ini, h: x.h }]), `Fixado: ${rot(x)}`);
};

/* V3.04.53 (Tulio): mudou o Previsto da tarefa → os blocos fixados dela no Calendário (de hoje em diante) acompanham.
   Se os blocos somam mais do que falta (previsto − trabalhado), o excesso sai do ÚLTIMO bloco (e dos anteriores, se
   precisar; bloco que zera some). Se somam menos, ninguém estica: o plano encaixa o resto sozinho. Devolve quanto tirou (h). */
function tkPinsAcompanharPrevisto(tid) {
  const t = db.get('tempo_tasks', tid); if (!t || typeof planoPins !== 'function') return 0;
  const hoje = ymd(new Date());
  const meus = planoPins().filter(p => p.tid === tid && p.dia >= hoje); if (!meus.length) return 0;
  const falta = Math.max(0.25, Math.ceil(Math.max(0, tkPrevMin(t) - taskMs(t.id) / 60e3) / 15) / 4);
  let sobra = meus.reduce((a, p) => a + Number(p.h), 0) - falta; if (sobra < 0.124) return 0;
  const tira = new Set(), novoH = {}; const tirou = sobra;
  meus.slice().sort((a, b) => (b.dia + String(Number(b.ini).toFixed(3)).padStart(7, '0')).localeCompare(a.dia + String(Number(a.ini).toFixed(3)).padStart(7, '0'))).forEach(p => {
    if (sobra < 0.124) return; const h = Number(p.h);
    if (h <= sobra + 1e-6) { tira.add(p.id); sobra -= h; } else { novoH[p.id] = Math.max(0.25, Math.round((h - sobra) * 4) / 4); sobra = 0; }
  });
  planoPinsSalvar(planoPins().filter(p => !tira.has(p.id)).map(p => novoH[p.id] ? { ...p, h: novoH[p.id] } : p));
  return tirou;
}
