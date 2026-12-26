/* =====================================================================
   ANÁLISES — abas calculadas na hora (V3.00.34):
   • Simulador "e se": valor da hora, horas por dia, férias e projetos hipotéticos → receita, meta e agenda
   • Seus horários: em que hora e em que dia da semana você mais produz (últimos 90 dias)
   • Retrospectiva: o ano em números (horas, recebido, hora real, clientes) e sugestão de reajuste
   Valores em R$ ficam atrás do olhinho (o mesmo da meta do mês: db.setting metaOlho).
   ===================================================================== */
const AX = { ese: null };
const axOlho = () => !!db.setting('metaOlho', false);
const axR$ = (v) => axOlho() ? fmtMoney0(v) : '<span data-tip="Valor escondido: clique no olhinho para mostrar">••••</span>';
const axOlhoBtn = () => `<button class="btn sm icon ghost" data-act="meta-olho" data-tip="Mostrar ou esconder os valores em R$">${icon(axOlho() ? 'eye' : 'eyeOff')}</button>`;
const axMeses = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

/* ---------- Simulador "e se" ---------- */
function axEseIni() {
  if (AX.ese) return AX.ese;
  const c = { horas: 8, dias: 5, ...(db.setting('calcHora', {}) || {}) };
  AX.ese = { hora: Number(precoBase().hora) || 200, horasDia: Number(c.horas) || 8, diasSem: Number(c.dias) || 5, feriasSem: 4, aproveit: 75, projs: [] };
  return AX.ese;
}
function axEseCalc(s) {
  const semanasAno = Math.max(0, 52 - s.feriasSem);
  const horasMes = s.horasDia * s.diasSem * semanasAno / 12;            // capacidade bruta
  const faturaveis = horasMes * s.aproveit / 100;                     // nem toda hora vira projeto pago
  const receitaMes = faturaveis * s.hora;
  const meta = Number(db.setting('metaFinanceira', 30000)) || 0;
  const horaParaMeta = faturaveis ? meta / faturaveis : 0;
  // agenda dos próximos 30 dias: horas livres no plano atual × projetos hipotéticos
  let livre = null; try { const porDia = planejar(planoProjetos(), new Date(), 40).porDia || {}; livre = 0;
    for (let i = 0; i < 30; i++) { const d = new Date(); d.setDate(d.getDate() + i); const c = planoCapacidade(ymd(d), porDia); if (c) livre += c.livre; } } catch (e) { livre = null; }
  const hipH = s.projs.reduce((t, p) => t + (Number(p.h) || 0), 0), hipV = s.projs.reduce((t, p) => t + (Number(p.v) || 0), 0);
  return { horasMes, faturaveis, receitaMes, meta, horaParaMeta, livre, hipH, hipV };
}
function axEseHTML() {
  const s = axEseIni(), r = axEseCalc(s);
  const campo = (k, lab, step, suf, tip) => `<label class="ax-campo" data-tip="${esc(tip)}"><span class="small muted">${lab}</span><span class="row" style="gap:6px;align-items:center"><input class="input sm mono" type="number" step="${step}" min="0" value="${s[k]}" data-ax-ese="${k}" aria-label="${lab}">${suf ? `<span class="small muted">${suf}</span>` : ''}</span></label>`;
  const pctMeta = r.meta ? Math.round(r.receitaMes / r.meta * 100) : 0;
  const cabe = r.livre == null ? null : r.hipH <= r.livre;
  const linhas = s.projs.map((p, i) => `<div class="ax-proj"><input class="input sm" value="${esc(p.n || '')}" placeholder="Projeto hipotético" data-ax-p="${i}" data-k="n" aria-label="Nome"><input class="input sm mono" type="number" min="0" value="${p.h || ''}" placeholder="horas" data-ax-p="${i}" data-k="h" aria-label="Horas"><input class="input sm mono" type="number" min="0" value="${p.v || ''}" placeholder="R$" data-ax-p="${i}" data-k="v" aria-label="Valor"><span class="small muted mono" data-tip="Hora deste projeto (valor ÷ horas)">${p.h && p.v ? axR$(p.v / p.h) + '/h' : ''}</span><button class="btn sm icon ghost" data-act="ax-proj-del" data-i="${i}" data-tip="Tirar este projeto da simulação">${icon('x')}</button></div>`).join('');
  return `<div class="grid2" style="align-items:start">
    <div class="panel"><div class="panel-h"><h3>E se…</h3><span class="grow"></span><button class="btn sm ghost" data-act="ax-ese-reset" data-tip="Volta aos seus valores atuais">Voltar ao atual</button></div><div class="panel-b stack" style="gap:12px">
      <div class="ax-campos">${campo('hora', 'Valor da hora', 5, 'R$', 'Quanto você cobra por hora no orçamento')}${campo('horasDia', 'Horas por dia', 0.5, 'h', 'Horas de trabalho por dia útil')}${campo('diasSem', 'Dias por semana', 1, '', 'Dias de trabalho por semana')}${campo('feriasSem', 'Férias no ano', 1, 'semanas', 'Semanas sem trabalhar no ano (férias e folgas)')}${campo('aproveit', 'Horas que viram projeto', 5, '%', 'Parte das horas que é trabalho pago (o resto: reunião não cobrada, administrativo, portfólio)')}</div>
      <div class="lbl">Projetos hipotéticos</div>${linhas || '<div class="small muted">Nenhum. Adicione um para ver se cabe na agenda.</div>'}
      <button class="btn sm" style="align-self:flex-start" data-act="ax-proj-add" data-tip="Adiciona um projeto imaginário à simulação">${icon('plus')} Projeto</button>
    </div></div>
    <div class="panel"><div class="panel-h"><h3>Resultado</h3><span class="grow"></span>${axOlhoBtn()}</div><div class="panel-b stack" style="gap:10px">
      <div class="ax-kpis">
        <div class="kpi"><span class="k">Receita por mês</span><span class="v">${axR$(r.receitaMes)}</span><span class="s" data-tip="Horas que viram projeto × valor da hora">${fmtH(r.faturaveis * 36e5).replace(':', 'h')} pagas de ${fmtH(r.horasMes * 36e5).replace(':', 'h')}</span></div>
        <div class="kpi ${pctMeta >= 100 ? 'tom-ok' : pctMeta >= 80 ? 'tom-warn' : 'tom-bad'}"><span class="k">Meta do mês</span><span class="v">${pctMeta}%</span><span class="s">de ${axR$(r.meta)}</span></div>
        <div class="kpi"><span class="k">Hora para bater a meta</span><span class="v">${axR$(r.horaParaMeta)}</span><span class="s">com essas horas</span></div>
      </div>
      ${s.projs.length ? `<div class="small" style="padding-top:4px">${cabe == null ? 'Não consegui ler a agenda agora.' : cabe ? `Cabe: os projetos somam ${fmtH(r.hipH * 36e5).replace(':', 'h')} e há ${fmtH(r.livre * 36e5).replace(':', 'h')} livres nos próximos 30 dias.` : `<b style="color:var(--danger)">Não cabe</b>: os projetos somam ${fmtH(r.hipH * 36e5).replace(':', 'h')} e só há ${fmtH(r.livre * 36e5).replace(':', 'h')} livres nos próximos 30 dias; faltam ${fmtH((r.hipH - r.livre) * 36e5).replace(':', 'h')}.`} Somam ${axR$(r.hipV)} (${r.meta ? Math.round(r.hipV / r.meta * 100) : 0}% da meta de um mês).</div>` : `<div class="small muted">${r.livre != null ? `Agenda: ${fmtH(r.livre * 36e5).replace(':', 'h')} livres nos próximos 30 dias, pelo plano atual.` : ''}</div>`}
      <div class="small muted">Nada aqui é salvo: é só para testar. Para mudar o valor da hora de verdade, use Configurações › Valor da hora.</div>
    </div></div></div>`;
}
ACTIONS['ax-proj-add'] = () => { axEseIni().projs.push({ n: '', h: 20, v: 4000 }); render(); };
ACTIONS['ax-proj-del'] = (el) => { axEseIni().projs.splice(Number(el.dataset.i), 1); render(); };
ACTIONS['ax-ese-reset'] = () => { AX.ese = null; render(); };
if (typeof document !== 'undefined') document.addEventListener('change', (ev) => {
  const t = ev.target; if (!t || !t.dataset) return;
  if (t.dataset.axEse) { axEseIni()[t.dataset.axEse] = Number(t.value) || 0; render(); }
  else if (t.dataset.axP != null) { const p = axEseIni().projs[Number(t.dataset.axP)]; if (p) { p[t.dataset.k] = t.dataset.k === 'n' ? t.value : Number(t.value) || 0; render(); } }
});

/* ---------- Seus horários ---------- */
function axHorariosDados(dias = 90) {
  const fim = Date.now(), ini = fim - dias * 864e5;
  const porHora = Array(24).fill(0), porDiaSem = Array(7).fill(0); const diasCom = new Set();
  db.all('tempo_time_entries').forEach(e => (e.segments || []).forEach(sg => {
    if (!sg.s) return; let a = Math.max(ini, new Date(sg.s).getTime()); const b = Math.min(fim, sg.e ? new Date(sg.e).getTime() : fim);
    while (a < b) { const d = new Date(a); const prox = new Date(d); prox.setMinutes(60, 0, 0); const fatia = Math.min(b, prox.getTime()) - a;
      porHora[d.getHours()] += fatia; porDiaSem[d.getDay()] += fatia; diasCom.add(ymd(d)); a += fatia; }
  }));
  const nDias = Math.max(1, diasCom.size);
  const semanas = Math.max(1, dias / 7);
  return { porHora: porHora.map(ms => ms / nDias), porDiaSem: porDiaSem.map(ms => ms / semanas), nDias };
}
function axHorariosHTML() {
  const d = axHorariosDados();
  if (d.nDias < 5) return '<section class="card"><div class="muted">Ainda há poucos dias com registro. A análise aparece quando houver pelo menos 5 dias nos últimos 90.</div></section>';
  const maxH = Math.max(1, ...d.porHora); const horas = [...Array(24).keys()].filter(h => h >= 6 && h <= 23);
  // melhor bloco de 3 horas seguidas
  let melhor = 6, mv = -1; for (let h = 6; h <= 21; h++) { const v = d.porHora[h] + d.porHora[h + 1] + d.porHora[h + 2]; if (v > mv) { mv = v; melhor = h; } }
  const fortes = new Set([melhor, melhor + 1, melhor + 2]);
  const cols = horas.map(h => `<div class="fm-col" data-tip="${h}h–${h + 1}h: média de ${Math.round(d.porHora[h] / 60000)} min por dia com registro"><div class="fm-bar"><i style="height:${Math.max(2, d.porHora[h] / maxH * 100).toFixed(1)}%;background:${fortes.has(h) ? 'var(--v3-menta, #BFE6CF)' : 'var(--v3-ceu, #C9DDF5)'}"></i></div><span>${h}h</span></div>`).join('');
  const ordemDias = [1, 2, 3, 4, 5, 6, 0], nomes = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const maxD = Math.max(1, ...d.porDiaSem); const melhorDia = ordemDias.reduce((a, b) => d.porDiaSem[b] > d.porDiaSem[a] ? b : a, 1);
  const barrasDias = ordemDias.map(i => `<div class="bar-row"><span class="lab">${nomes[i]}</span><div class="bar-track"><div class="bar-fill fill" style="--tb:${i === melhorDia ? 'var(--v3-menta, #BFE6CF)' : 'var(--v3-ceu, #C9DDF5)'};width:${(d.porDiaSem[i] / maxD * 100).toFixed(1)}%"></div></div><span class="val" data-tip="Média por semana nos últimos 90 dias">${fmtH(d.porDiaSem[i]).replace(':', 'h')}</span></div>`).join('');
  return `<div class="panel"><div class="panel-h"><h3>Em que hora você mais produz</h3><span class="grow"></span><span class="small muted">últimos 90 dias · ${d.nDias} dias com registro</span></div><div class="panel-b">
      <div class="fm-graf">${cols}</div>
      <div class="small" style="margin-top:12px">Seu melhor horário é <b>das ${melhor}h às ${melhor + 3}h</b>: é quando mais sai registro. Guarde esse horário para o trabalho que exige mais foco (criação, animação) e empurre reunião e administrativo para fora dele.</div>
    </div></div>
    <div class="panel"><div class="panel-h"><h3>Em que dia da semana</h3><span class="grow"></span><span class="small muted">horas por semana, em média</span></div><div class="panel-b"><div class="bars">${barrasDias}</div>
      <div class="small" style="margin-top:10px">O dia mais produtivo é <b>${nomes[melhorDia].toLowerCase()}</b>.</div></div></div>`;
}

/* ---------- Retrospectiva e reajuste ---------- */
function axRetroDados(ano) {
  const h = Array(12).fill(0), r = Array(12).fill(0); const cli = {}; let concl = 0;
  db.all('tempo_time_entries').forEach(e => { const s = entryStart(e); if (!s || !s.startsWith(String(ano))) return; h[Number(s.slice(5, 7)) - 1] += entryMs(e); });
  db.all('tempo_payments').forEach(p => { if (!(p.date || '').startsWith(String(ano))) return; const m = Number(p.date.slice(5, 7)) - 1; const v = Number(p.amount) || 0; r[m] += v;
    const pr = db.get('tempo_projects', p.project_id); const c = pr ? clientOf(pr) : null; const k = c?.name || 'Sem cliente'; cli[k] = (cli[k] || 0) + v; });
  projects().forEach(p => { if (statusCat(p.status_id) === 'done' && String(p.completed_at || '').startsWith(String(ano))) concl++; });
  const horas = h.reduce((a, b) => a + b, 0) / 36e5, rec = r.reduce((a, b) => a + b, 0);
  return { h, r, horas, rec, hora: horas ? rec / horas : null, cli: Object.entries(cli).sort((a, b) => b[1] - a[1]), concl };
}
function axRetroHTML() {
  const ano = new Date().getMonth() >= 10 ? new Date().getFullYear() : new Date().getFullYear() - 1;   // de novembro em diante, o ano corrente
  const a = axRetroDados(ano), b = axRetroDados(ano - 1);
  if (!a.horas && !a.rec) return `<section class="card"><div class="muted">Sem registros nem pagamentos em ${ano} ainda.</div></section>`;
  const varPct = (x, y) => (x && y) ? `<span class="small ${x >= y ? '' : 'muted'}" style="color:var(${x >= y ? '--ok' : '--danger'})">${x >= y ? '+' : ''}${Math.round((x / y - 1) * 100)}% vs ${ano - 1}</span>` : '';
  const maxR = Math.max(1, ...a.r), maxH = Math.max(1, ...a.h);
  const meses = a.r.map((v, i) => `<div class="fm-col" data-tip="${axMeses[i]}: ${axOlho() ? fmtMoney0(v) : '••••'} recebidos · ${fmtH(a.h[i]).replace(':', 'h')} registradas"><div class="fm-bar" style="gap:2px"><i style="height:${Math.max(2, v / maxR * 100).toFixed(1)}%;background:var(--v3-menta, #BFE6CF)"></i><i style="height:${Math.max(2, a.h[i] / maxH * 100).toFixed(1)}%;background:var(--v3-ceu, #C9DDF5)"></i></div><span>${axMeses[i]}</span></div>`).join('');
  const hora = Number(precoBase().hora) || 0;
  const ipca = Number(db.setting('reajusteIpca', 4.5)) || 0;
  const sugerida = Math.round(hora * (1 + ipca / 100) / 5) * 5;
  const real = a.hora;
  const conselho = !real ? '' : real < hora * 0.8
    ? `A hora real do ano (${axR$(real)}) ficou bem abaixo da hora cobrada (${axR$(hora)}): antes de reajustar, o que mais pesa é estimar melhor as horas e cobrar os ajustes extras.`
    : `A hora real do ano (${axR$(real)}) ${real >= hora ? 'passou' : 'ficou perto'} da hora cobrada (${axR$(hora)}): dá para reajustar com segurança.`;
  const top = a.cli.slice(0, 5);
  return `<div class="panel"><div class="panel-h"><h3>Retrospectiva ${ano}</h3><span class="grow"></span>${axOlhoBtn()}</div><div class="panel-b stack" style="gap:14px">
      <div class="ax-kpis">
        <div class="kpi"><span class="k">Recebido</span><span class="v">${axR$(a.rec)}</span><span class="s">${varPct(a.rec, b.rec) || 'no ano'}</span></div>
        <div class="kpi"><span class="k">Horas registradas</span><span class="v">${fmtH(a.horas * 36e5).replace(':', 'h')}</span><span class="s">${varPct(a.horas, b.horas) || 'sem pausas'}</span></div>
        <div class="kpi"><span class="k">Hora real</span><span class="v">${a.hora ? axR$(a.hora) : '—'}</span><span class="s" data-tip="Recebido no ano ÷ horas registradas no ano">${varPct(a.hora, b.hora) || 'recebido ÷ horas'}</span></div>
        <div class="kpi"><span class="k">Projetos concluídos</span><span class="v">${a.concl}</span><span class="s">${b.concl ? `${b.concl} em ${ano - 1}` : 'no ano'}</span></div>
      </div>
      <div class="rep-leg small"><span><i style="background:var(--v3-menta, #BFE6CF)"></i>Recebido</span><span><i style="background:var(--v3-ceu, #C9DDF5)"></i>Horas</span></div>
      <div class="fm-graf">${meses}</div>
      ${top.length ? `<div><div class="lbl">Quem mais pagou</div><div class="bars">${top.map(([n, v]) => `<div class="bar-row"><span class="lab">${esc(n)}</span><div class="bar-track"><div class="bar-fill fill" style="--tb:${corGraf(hexOf('blue'))};width:${(v / top[0][1] * 100).toFixed(1)}%"></div></div><span class="val">${a.rec ? Math.round(v / a.rec * 100) : 0}%</span></div>`).join('')}</div></div>` : ''}
    </div></div>
    <div class="panel"><div class="panel-h"><h3>Reajuste para ${ano + 1}</h3></div><div class="panel-b stack" style="gap:10px">
      <div class="row" style="gap:10px;align-items:center;flex-wrap:wrap"><span class="small">Inflação do ano (IPCA)</span><input class="input sm mono" style="width:80px" type="number" step="0.1" value="${ipca}" data-ax-ipca aria-label="IPCA em %" data-tip="Inflação usada para o reajuste; troque pelo IPCA oficial quando sair"><span class="small muted">%</span></div>
      <div class="small">Hora atual ${axR$(hora)} → sugerida <b>${axR$(sugerida)}</b> (só a inflação, arredondada).</div>
      ${conselho ? `<div class="small">${conselho}</div>` : ''}
      <button class="btn sm" style="align-self:flex-start" data-act="ax-reajustar" data-v="${sugerida}" data-tip="Troca o valor padrão da hora nos orçamentos para o sugerido">Usar ${axOlho() ? fmtMoney0(sugerida) : 'a sugerida'} como nova hora</button>
    </div></div>`;
}
if (typeof document !== 'undefined') document.addEventListener('change', (ev) => { const t = ev.target; if (t && t.dataset && t.dataset.axIpca !== undefined) { db.setSetting('reajusteIpca', Number(String(t.value).replace(',', '.')) || 0); render(); } });
ACTIONS['ax-reajustar'] = async (el) => {
  const v = Number(el.dataset.v); if (!v) return;
  const ok = await confirmBox({ title: 'Trocar o valor da hora?', body: `O valor padrão da hora nos orçamentos passa para ${fmtMoney0(v)}. Orçamentos já feitos não mudam.`, ok: 'Trocar' }); if (!ok) return;
  const atual = db.setting('precoBase', null) || {}; db.setSetting('precoBase', { ...atual, hora: v }); toast('Valor da hora atualizado'); render();
};

/* Abas extras das Análises (calculadas na hora, não dependem das análises agendadas) */
const AX_ABAS = [{ id: 'ese', label: 'E se…', html: axEseHTML }, { id: 'horarios', label: 'Seus horários', html: axHorariosHTML }, { id: 'espera', label: 'Espera do cliente', html: () => esperaHTML() }, { id: 'retro', label: 'Retrospectiva', html: axRetroHTML }];
