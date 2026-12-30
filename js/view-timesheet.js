/* =====================================================================
   TIME SHEET — tela inicial
   ===================================================================== */
function selPath(sel) {
  const a = db.get('tempo_agencies', sel.agency_id), c = db.get('tempo_clients', sel.client_id), p = db.get('tempo_projects', sel.project_id), t = db.get('tempo_tasks', sel.task_id), s = db.get('tempo_tasks', sel.sub_id);
  const parts = [a ? a.name : (c && !c.agency_id ? 'Direto' : null), c?.name, p?.name, t?.name, s?.name].filter(Boolean);
  return parts;
}
/* Caminho com links: agência, cliente, projeto e tarefa abrem a mesma janela de sempre (tarefa abre o projeto). */
function selPathLinksHTML(sel) {
  const a = db.get('tempo_agencies', sel.agency_id), c = db.get('tempo_clients', sel.client_id), p = db.get('tempo_projects', sel.project_id), t = db.get('tempo_tasks', sel.task_id), sb = db.get('tempo_tasks', sel.sub_id);
  const ag = a || (c?.agency_id ? db.get('tempo_agencies', c.agency_id) : null);
  // Chips no padrão do app: agência (caixa alta), cliente e projeto coloridos; tarefas em chip neutro. Cada chip abre o item.
  const link = (html, attrs) => `<a href="#" class="path-chip" ${attrs}>${html}</a>`;
  const neutro = (txt) => `<span class="tag tg">${esc(txt)}</span>`;
  const parts = [
    ag ? link(agencyTag(ag), `data-act="party-open" data-kind="agency" data-id="${ag.id}"`) : (c && !c.agency_id ? '<span class="faint small">Direto</span>' : null),
    c ? link(tag(c.name, c.color, { fg: partyFg('client', c.id) }), `data-act="party-open" data-kind="client" data-id="${c.id}"`) : null,
    p ? link(tag(p.name, p.color || c?.color), `data-act="proj-open" data-id="${p.id}"`) : null,
    t && p ? link(neutro(t.name), `data-act="proj-open" data-id="${p.id}" data-tab="tasks"`) : null,
    sb && p ? link(neutro(sb.name), `data-act="proj-open" data-id="${p.id}" data-tab="tasks"`) : null,
  ].filter(Boolean);
  if (!parts.length) return pathHTML([]);
  return `<span class="path-chips">${parts.join('<span class="sep">›</span>')}</span>`;
}
/* Caminho do cronômetro: [sigla][cliente] em chips (padrão do app) e depois projeto › tarefa › etapa; sem cliente, o texto de sempre. */
function timerPathHTML(sel) {
  const pj = db.get('tempo_projects', sel.project_id);
  const c = db.get('tempo_clients', sel.client_id) || (pj ? clientOf(pj) : null);
  if (!c) return pathHTML(selPath(sel));
  // 27/11: na pílula só agência, cliente e projeto; a tarefa (e a subtarefa) vem embaixo, fora da pílula (timerTarefaHTML)
  return clientTag(c) + (pj ? `<span class="timer-proj">${esc(pj.name)}</span>` : '');
}
function timerTarefaHTML(sel) {
  const pj = db.get('tempo_projects', sel.project_id); const c = db.get('tempo_clients', sel.client_id) || (pj ? clientOf(pj) : null);
  if (!c) return '';
  const t = [db.get('tempo_tasks', sel.task_id)?.name, db.get('tempo_tasks', sel.sub_id)?.name].filter(Boolean);
  return t.length ? `<div class="timer-tarefa">${pathHTML(t)}</div>` : '';
}
function pathHTML(parts) { return parts.length ? parts.map((x, i) => i === parts.length - 1 ? `<b>${esc(x)}</b>` : `<span>${esc(x)}</span><span class="sep">›</span>`).join('') : '<span class="faint">Sessão avulsa, sem projeto</span>'; }
function entrySel(e) { const t = db.get('tempo_tasks', e.task_id); return { agency_id: e.agency_id || '', client_id: e.client_id || '', project_id: e.project_id || '', task_id: t?.parent_id ? t.parent_id : (t?.id || ''), sub_id: t?.parent_id ? t.id : '' }; }
function selToEntry(sel) {
  const p = db.get('tempo_projects', sel.project_id); const c = p ? clientOf(p) : db.get('tempo_clients', sel.client_id);
  return { agency_id: c ? (c.agency_id || null) : (sel.agency_id && sel.agency_id !== '__none' ? sel.agency_id : null), client_id: c?.id || null, project_id: p?.id || null, task_id: sel.sub_id || sel.task_id || null };
}

/* Resumo do dia: bruto, trabalho, pausas, meta do dia e lacunas (intervalos sem registro acima de 15 min). */
function dayReviewHTML(day, entries) {
  const metaH = Number(db.setting('metaDia', 6)) || 6;
  const metaMs = metaH * 3600000;
  const trab = entries.reduce((s, e) => s + entryMs(e), 0);
  const bruto = unionBrutoMs(entries);
  const pct = Math.min(100, trab / metaMs * 100);
  const ivs = entries.flatMap(e => (e.segments || []).filter(x => x.e).map(x => [new Date(x.s).getTime(), new Date(x.e).getTime()])).sort((a, b) => a[0] - b[0]);
  const gaps = []; let end = null;
  ivs.forEach(([a, b]) => { if (end !== null && a - end > 15 * 60000) gaps.push([end, a]); end = end === null ? b : Math.max(end, b); });
  if (!entries.length) return '';
  return `<div class="card" style="margin:0 0 12px">
    <div class="row between"><b>Resumo do dia</b><span class="faint small">Meta <input class="input sm mono" type="number" min="1" step="0.5" value="${metaH}" data-on="meta-dia" style="width:64px;text-align:right"> h</span></div>
    <div class="small muted" style="margin-top:4px">${btpLineHTML(bruto, trab, Math.max(0, bruto - trab), { cap: true })}</div>
    <div style="height:6px;border-radius:4px;background:var(--surface-2);overflow:hidden;margin:8px 0"><span style="display:block;height:100%;width:${pct}%;background:var(--accent)"></span></div>
    <div class="small" data-tip="${esc(`Meta do dia: ${fmtH(metaH * 36e5)}\nTrabalhado: ${fmtDur(trab)} · ${Math.round(trab / metaMs * 100)}%`)}">${pct >= 100 ? 'Meta batida' : `Faltam ${fmtDur(Math.max(0, metaMs - trab))} para a meta`}</div>
    ${gaps.length ? `<div class="lbl" style="margin-top:10px">Lacunas</div>${gaps.map(([a, b]) => `<div class="row between small"><span class="mono" data-act="gap-log" data-a="${a}" data-b="${b}" style="cursor:pointer;text-decoration:underline dotted" data-tip="Ver a atividade desta lacuna">${fmtTime(new Date(a).toISOString())}–${fmtTime(new Date(b).toISOString())}</span><span class="row" style="gap:8px"><span class="mono">${fmtDur(b - a)}</span><button class="btn sm" data-act="ts-manual" data-a="${a}" data-b="${b}">Lançar</button></span></div>`).join('')}` : ''}
  </div>`;
}
CHANGES['meta-dia'] = (el) => { db.setSetting('metaDia', Number(el.value) || 6); render(); };

VIEWS.timesheet = () => {
  const a = activeEntry();
  const day = parseYmd(S.tsDay);
  // a sessão em andamento fica sempre em cima; as outras seguem por horário (mais recente primeiro)
  const entries = entriesOn(day).sort((x, y) => (y.state === 'running') - (x.state === 'running'));
  const dayMs = entries.reduce((s, e) => s + entryMs(e), 0);
  const brutoDay = unionBrutoMs(entries);
  const ws = new Date(day); ws.setDate(ws.getDate() - ((ws.getDay() + 6) % 7));
  const week = [...Array(7)].map((_, i) => { const d = new Date(ws); d.setDate(d.getDate() + i); return { d, ms: entriesOn(d).reduce((s, e) => s + entryMs(e), 0) }; });
  const weekMs = week.reduce((s, x) => s + x.ms, 0); const maxW = Math.max(...week.map(x => x.ms), 3600000);
  const byType = {}; entries.forEach(e => { const k = e.work_type_id || '_'; byType[k] = (byType[k] || 0) + entryMs(e); });
  const typeRows = Object.entries(byType).sort((x, y) => y[1] - x[1]);

  let timer;
  if (a) {
    const sel = entrySel(a);
    timer = `<div class="timer-card ${a.state === 'running' ? 'running' : 'pausada'}">
      <div class="row between"><span class="timer-state"><span class="dot ${a.state === 'running' ? 'live' : 'paused'}"></span>${a.state === 'running' ? 'Registrando' : 'Pausado'} · desde ${fmtTime(entryStart(a))}</span>${wtTag(a.work_type_id)}</div>
      <div class="timer-digits" data-tick="${a.id}" data-fmt="big">${bigClock(entryMs(a))}</div>
      <div class="timer-path">${timerPathHTML(sel)}</div>${timerTarefaHTML(sel)}${hjProximaLinha(a)}
      <div class="timer-actions grade">
        ${a.state === 'running' ? `<button class="btn tc-g" data-act="ts-pause" data-tip="Pausa o cronômetro">${icon('pause')} Pausar</button>` : `<button class="btn primary tc-g" data-act="ts-resume" data-tip="Retoma o cronômetro">${icon('play')} Retomar</button>`}
        <button class="btn danger tc-g" data-act="ts-stop" data-tip="Encerra a sessão">${icon('stop')} Encerrar</button>
        ${tcLinhas([
          typeof etapaMae === 'function' && etapaMae(a) ? tcBtn('Concluir etapa', 'flag', 98, `data-act="etapa-fim" data-id="${a.id}"`, `Divide a tarefa sem parar o cronômetro\nTerminou uma parte? Dê um nome a ela. O tempo fica guardado e a próxima começa a contar.\nEtapa atual desde ${fmtTime(etapaInicio(a))}`) : '',
          tcBtn('Trocar de projeto', 'trocar', 114, 'data-act="ts-switch"', 'Encerra e começa em outro projeto'),
          tcBtn('Ajustar tempo', 'scissors', 94, `data-act="corte-sessao" data-id="${a.id}"`, 'Cortar, mover e trocar a tarefa dos trechos da sessão'),
          tcBtn('Início pelo log', 'logRelogio', 94, `data-act="ts-log-start" data-id="${a.id}"`, 'Puxa o início da sessão para trás, usando a atividade do log'),
          focoBtnHTML(true),
          tcBtn('Sessão atual', 'edit', 82, `data-act="ts-edit" data-id="${a.id}"`, 'Abre a janela completa da sessão')
        ])}
      </div>
      ${typeof etapasHTML === 'function' ? etapasHTML(a) : ''}
      ${sessionSumHTML(a)}
      ${pauseSuggestionsHTML(a)}
    </div>`;
  } else {
    const rec = recentSelections(REC_MAX);
    timer = `<div class="timer-card">
      <span class="timer-state"><span class="dot"></span>Sem sessão ativa</span>
      <div class="timer-digits faint">00:00<span class="sec">:00</span></div>
      <div class="timer-actions linha1"><button class="btn primary" data-act="ts-start">${icon('play')} Iniciar</button>${focoBtnHTML(true)}${tcBtn('Esqueci de iniciar', 'relogioEx', 116, 'data-act="ts-forgot"', 'Começa o registro na hora em que você realmente começou')}</div>
      ${rec.length ? `<span class="lbl rec-t">Continuar de onde parou</span><div class="rec-cx"><div class="rec-l">${rec.map(recLinhaHTML).join('')}</div></div>` : ''}
    </div>`;
  }

  const strip = dayStrip(entries, day);
  const html = `
  <div class="ts-hero">
    ${timer}
    ${reportPanelHTML(day)}
  </div>
  ${metaMesStripHTML()}
  ${fechamentoHTML()}${hojeTarefasHTML(a)}
  ${rafaHojeHTML()}
  ${activeProjectsHTML(a)}
  <div class="panel">
    <div class="panel-h">
      <div class="date-nav">${diaNavHTML(S.tsDay, 'ts-date')}${!isToday(day) ? `<button class="btn sm" data-act="ts-day" data-day="${ymd(new Date())}">Hoje</button>` : ''}</div>
      <span class="grow"></span><div class="seg ts-ver"><button type="button" class="${corridoOn() ? '' : 'on'}" data-act="ts-view" data-v="dia">Dia</button><button type="button" class="${corridoOn() ? 'on' : ''}" data-act="ts-view" data-v="corrido">Recentes</button></div><span class="muted small">${corridoOn() ? 'projetos mais recentes' : entries.length + (entries.length === 1 ? ' sessão' : ' sessões')}</span>
      <button class="btn sm ts-manual-b" data-act="ts-manual">${icon('plus')} Apontamento manual</button>
    </div>
    <div class="panel-b tight">
      ${corridoOn() ? corridoHTML() : entries.length ? entryHeadHTML() + groupedRowsHTML(entries) : `<div class="empty">${icon('clock')}<b>Nenhum registro em ${isToday(day) ? 'hoje' : fmtDate(S.tsDay)}</b><span>Inicie o cronômetro ou lance um apontamento manual se esqueceu de registrar.</span></div>`}
    </div>
  </div>`;
  return { title: 'Time Sheet', actions: `${focoBtnHTML()}${a ? '' : `<button class="btn primary" data-act="ts-start">${icon('play')} Iniciar</button>`}`, html: `<div class="home-grid"><div class="home-main">${html}</div>${sidePanelHTML()}</div>` };
};

/* Janela da linha do dia: da hora cheia antes do primeiro registro até a hora cheia depois do último (mínimo de 4 h). Sem registro: 8h às 18h. */
function stripWindow(entries, day) {
  const d0 = new Date(day); d0.setHours(0, 0, 0, 0); const base = d0.getTime(), DIA = 864e5, H = 36e5;
  let lo = Infinity, hi = -Infinity;
  entries.forEach(e => (e.segments || []).forEach(s => {
    const a = new Date(s.s) - base, b = (s.e ? new Date(s.e) : Date.now()) - base;
    if (b <= 0 || a >= DIA) return;
    lo = Math.min(lo, Math.max(0, a)); hi = Math.max(hi, Math.min(DIA, b));
  }));
  if (!isFinite(lo)) { lo = 8 * H; hi = 18 * H; }
  let h0 = Math.floor(lo / H), h1 = Math.ceil(hi / H);
  while (h1 - h0 < 4) { if (h1 < 24) h1++; if (h1 - h0 < 4 && h0 > 0) h0--; }
  return [h0, h1];
}
/* Eixo de horas da linha do dia: um rótulo a cada 1, 2, 3, 4 ou 6 h (no máximo 8 intervalos), na posição certa. */
function dayAxisHTML(h0, h1) {
  const n = h1 - h0, step = [1, 2, 3, 4, 6].find(s => n / s <= 8) || 6;
  let out = '';
  for (let h = h0; h <= h1; h += step) out += `<span style="left:${(h - h0) / n * 100}%">${pad(h)}h</span>`;
  return `<div class="day-axis horas">${out}</div>`;
}
function dayStrip(entries, day) {
  const [h0, h1] = stripWindow(entries, day); const span = (h1 - h0) * 3600000;
  const base = new Date(day); base.setHours(h0, 0, 0, 0);
  let bars = '';
  entries.forEach(e => {
    const w = db.get('tempo_work_types', e.work_type_id);
    const path = entryPath(e); const col = path.project?.color || path.client?.color || w?.color;
    e.segments.forEach((s, i) => {
      const st = Math.max(0, new Date(s.s) - base), en = Math.min(span, (s.e ? new Date(s.e) : Date.now()) - base);
      if (en <= 0 || st >= span) return;
      bars += `<span class="seg-b fill" ${!s.e ? `data-strip-live="${base.getTime()}"` : ''} data-st="${st}" style="--tb:${hexOf(col)};left:${st / span * 100}%;width:${Math.max(.3, (en - st) / span * 100)}%" data-tip="${esc(`${entryTitle(e)}\n${fmtTime(s.s)} – ${s.e ? fmtTime(s.e) : 'agora'} · ${fmtDur((s.e ? new Date(s.e) : Date.now()) - new Date(s.s))}`)}"></span>`;
    });
    db.all('tempo_notices').filter(n => n.kind === 'pause' && n.status === 'accepted' && n.data?.source === 'app' && n.data?.entry_id === e.id).forEach(n => {
      const st = Math.max(0, new Date(n.data.from) - base), en = Math.min(span, new Date(n.data.to) - base);
      if (en <= 0 || st >= span) return;
      bars += `<span class="seg-b pausa" style="--ph:${pauseHatch(n.data.app || 'app')};--pg:${pauseGapOf(pauseHatch(n.data.app || 'app'))};left:${st / span * 100}%;width:${Math.max(.3, (en - st) / span * 100)}%" data-tip="${esc(`Marcada como pausa${n.data.app ? ' (' + n.data.app + ')' : ''}\n${fmtTime(n.data.from)} – ${fmtTime(n.data.to)} · ${fmtDur(new Date(n.data.to) - new Date(n.data.from))}`)}"></span>`;
    });
    pauseGapsOf([e]).forEach(g => {
      const st = Math.max(0, new Date(g.s) - base), en = Math.min(span, new Date(g.e) - base);
      if (en <= 0 || st >= span) return;
      bars += `<span class="seg-b pausa" style="--ph:${pauseHatch(g.why)};--pg:${pauseGapOf(pauseHatch(g.why))};left:${st / span * 100}%;width:${Math.max(.3, (en - st) / span * 100)}%" data-tip="${esc(`Pausa${g.why ? ' (' + g.why + ')' : ''}\n${fmtTime(g.s)} – ${fmtTime(g.e)} · ${fmtDur(new Date(g.e) - new Date(g.s))}`)}"></span>`;
    });
  });
  return `<div class="day-strip" data-report="1" data-t0="${base.getTime()}" data-span="${span}" data-ents="${entries.map(e => e.id).join(',')}" aria-label="Linha do tempo do dia">${bars}${nowNeedleHTML(base, span)}</div>${dayAxisHTML(h0, h1)}`;
}
/* Agulha: onde estamos no dia (só no dia de hoje, entre 7h e 24h). */
function nowNeedleHTML(base, span) {
  const t = Date.now() - base.getTime();
  if (t < 0 || t > span) return '';
  return `<span class="now-needle" data-now-needle="${base.getTime()}" data-span="${span}" style="left:${t / span * 100}%" data-tip="Agora"></span>`;
}
function updateNowNeedle(el) { const t = Date.now() - Number(el.dataset.nowNeedle), span = Number(el.dataset.span); if (t < 0 || t > span) { el.style.display = 'none'; return; } el.style.left = (t / span * 100) + '%'; }
function updateLiveStrip(el) { const span = Number(el.closest('.day-strip').dataset.span); const st = Number(el.dataset.st); const en = Math.min(span, Date.now() - Number(el.dataset.stripLive)); el.style.width = Math.max(.3, (en - st) / span * 100) + '%'; }

/* Continuar de onde parou: uma linha por tarefa (ou projeto), da mais recente para a mais antiga. O CSS mostra só as linhas
   que cabem inteiras na caixa roxa. Concluído, cancelado e arquivado ficam de fora: não há o que continuar. */
const REC_MAX = 20;
function recentSelections(n) {
  const seen = new Set(); const out = []; const fim = (x) => ['done', 'cancelled'].includes(statusCat(x.status_id));
  [...db.all('tempo_time_entries')].sort((a, b) => new Date(entryStart(b)) - new Date(entryStart(a))).forEach(e => {
    if (!e.project_id || out.length >= n) return; const key = e.project_id + '|' + (e.task_id || '');
    if (seen.has(key)) return; seen.add(key);
    const p = db.get('tempo_projects', e.project_id), t = db.get('tempo_tasks', e.task_id);
    if (!p || p.archived || fim(p) || (t && fim(t))) return;
    out.push({ key, sel: entrySel(e), wt: e.work_type_id, p, t, label: t?.name || p.name || '' });
  });
  return out;
}
function recPrazoHTML(x) {
  if (!x?.deadline) return '';
  const d = daysBetween(ymd(new Date()), x.deadline), dm = fmtDate(x.deadline).slice(0, 5);
  if (prazoParado(x) || d > 1) return `<span class="rec-pz">${dm}</span>`;
  return d < 0 ? `<span class="rec-pz late">${-d}d atrsd</span>` : `<span class="rec-pz perto">${d ? 'Amanhã' : 'Hoje'}</span>`;
}
function recLinhaHTML(r) {
  const c = clientOf(r.p), pz = r.t?.deadline ? r.t : r.p;
  const dica = `${selPath(r.sel).join(' › ')}${pz.deadline ? `\nPrazo: ${fmtDate(pz.deadline)}` : ''}\nClique para começar a registrar`;
  return `<button type="button" class="rec-li" aria-label="${esc(`Continuar ${c ? c.name + ', ' : ''}${r.label}`)}" data-act="ts-quick" data-k="${esc(r.key)}" data-tip="${esc(dica)}">${c ? `<span class="tag tg rec-cli" style="${cssTb(c.color)}${partyFg('client', c.id) ? ';color:' + partyFg('client', c.id) : ''}"><span class="s">${esc(clientSigla(c))}</span><span class="f">${esc(c.name)}</span></span>` : ''}<span class="rec-n">${esc(r.label)}</span>${recPrazoHTML(pz)}${icon('play')}</button>`;
}

CHANGES['ts-notes'] = (el) => { const a = activeEntry(); if (a) db.update('tempo_time_entries', a.id, { notes: el.value }, true); };
CHANGES['ts-date'] = (el) => { if (el.value) { S.tsDay = el.value; render(); } };
ACTIONS['ts-shift'] = (el) => { const d = parseYmd(S.tsDay); d.setDate(d.getDate() + Number(el.dataset.d)); S.tsDay = ymd(d); render(); };
ACTIONS['ts-day'] = (el) => { S.tsDay = el.dataset.day; if (S.route !== 'timesheet') go('timesheet'); else render(); };
/* V3.05.102: o botão termina de quicar e só então a janela sobe (antes ela abria por cima da animação) */
let _tsAbrindo = 0;
ACTIONS['ts-start'] = (el) => {
  if (_tsAbrindo) return;
  const anima = typeof anPode === 'function' && anPode() && el && el.closest && el.closest('.btn');
  if (!anima) return openStartModal();
  _tsAbrindo = setTimeout(() => { _tsAbrindo = 0; openStartModal(); }, 300);
};
ACTIONS['ts-quick'] = async (el) => {
  const r = recentSelections(REC_MAX).find(x => x.key === el.dataset.k); if (!r) return;
  if (activeEntry() && !await encerrarParaIniciar(selToEntry(r.sel))) return;
  startEntry({ ...selToEntry(r.sel), work_type_id: r.wt, notes: '', revision_id: null }); toast('Registro iniciado');
};
ACTIONS['ts-pause'] = () => { const a = activeEntry(); if (a?.state === 'running') { pauseEntry(a); toast('Sessão pausada'); } };
/* Tempo pausado: o registro de atividade continua gravando sozinho. Ao retomar, separa o que foi WhatsApp (ou
   app de pausa), ocioso (sem nenhum registro) e outras atividades. Só pergunta se "outras" passar de 15 min
   ou de 10,1% do tempo pausado; caso contrário, ignora. Nunca computa sozinho. */
const PAUSA_MAX_OUTRAS_MS = 15 * 60e3, PAUSA_MAX_OUTRAS_PCT = 0.101;
const PAUSA_LONGA_MS = 30 * 60e3;   // pausa longa (ou com bloqueio do Mac): o padrão no retorno é não computar
function pausaRec(r) {
  const app = String(r.app || '').trim().toLowerCase();
  const apps = (db.setting('pauseApps', DEFAULT_PAUSE_APPS) || []).map(x => String(x).trim().toLowerCase()).filter(Boolean);
  if (apps.includes(app)) return true;
  if (app === 'loginwindow') return true;   // Mac bloqueado nunca é trabalho
  if (BROWSER_RE.test(String(r.app || ''))) {
    const sites = (db.setting('pauseSites', DEFAULT_PAUSE_SITES) || []).map(x => String(x).trim().toLowerCase()).filter(Boolean);
    return sites.some(x => String(r.doc || '').toLowerCase().includes(x));
  }
  return false;
}
function unionMs(arr) {
  const srt = arr.slice().sort((x, y) => x[0] - y[0]); let tot = 0, cur = null;
  srt.forEach(([a, b]) => { if (!cur) cur = [a, b]; else if (a <= cur[1]) cur[1] = Math.max(cur[1], b); else { tot += cur[1] - cur[0]; cur = [a, b]; } });
  if (cur) tot += cur[1] - cur[0];
  return tot;
}
/* Há bloqueio ou suspensão do Mac (registro de loginwindow) entre s e e? */
function bloqueioEntre(s, e) {
  const days = [...new Set([ymd(new Date(s)), ymd(new Date(e))])];
  const recs = days.flatMap(d => logRecsDay(d));
  return recs.some(r => String(r.app || '').toLowerCase() === 'loginwindow' && new Date(r.to).getTime() > s && new Date(r.from).getTime() < e);
}
/* Tira dos intervalos os trechos de Mac bloqueado (loginwindow) de 2 min ou mais, dividindo o intervalo se preciso. */
function tiraBloqueios(segs, minMs = 2 * 60e3) {
  let tirado = 0; const out = [];
  segs.forEach(sg => {
    if (!sg.e) { out.push(sg); return; }
    const S = new Date(sg.s).getTime(), E = new Date(sg.e).getTime();
    const days = [...new Set([ymd(new Date(S)), ymd(new Date(E))])];
    const locks = days.flatMap(d => logRecsDay(d)).filter(r => String(r.app || '').toLowerCase() === 'loginwindow')
      .map(r => [Math.max(S, new Date(r.from).getTime()), Math.min(E, new Date(r.to).getTime())]).filter(([a, b]) => b - a >= minMs).sort((x, y) => x[0] - y[0]);
    let cur = S;
    locks.forEach(([a, b]) => { if (b <= cur) return; if (a > cur) out.push({ ...sg, s: new Date(cur).toISOString(), e: new Date(a).toISOString() }); tirado += b - Math.max(a, cur); cur = Math.max(cur, b); });
    if (E > cur) out.push({ ...sg, s: new Date(cur).toISOString(), e: new Date(E).toISOString() });
  });
  return { segs: out.filter(x => !x.e || new Date(x.e) > new Date(x.s)), tirado };
}
function analisePausa(s, e) {
  const total = e - s;
  if (total <= 0) return { total: 0, pergunta: false };
  const days = [...new Set([ymd(new Date(s)), ymd(new Date(e))])];
  const recs = days.flatMap(d => logRecsDay(d));
  const pausa = [], outras = [], porApp = {};
  recs.forEach(r => {
    const a = Math.max(s, new Date(r.from).getTime()), b = Math.min(e, new Date(r.to).getTime());
    if (b <= a) return;
    if (pausaRec(r)) pausa.push([a, b]);
    else { outras.push([a, b]); const k = shortProgram(r.app) || r.app; porApp[k] = (porApp[k] || 0) + (b - a); }
  });
  const other = unionMs(outras), whats = unionMs(pausa);
  const idle = Math.max(0, total - unionMs([...pausa, ...outras]));
  const pergunta = other > PAUSA_MAX_OUTRAS_MS || other / total > PAUSA_MAX_OUTRAS_PCT;
  const resumo = Object.entries(porApp).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([k]) => k).join(', ');
  return { total, whats, idle, other, pergunta, resumo };
}
ACTIONS['ts-resume'] = async () => {
  const a = activeEntry(); if (a?.state !== 'paused') return;
  const last = a.segments?.[a.segments.length - 1];
  const pIni = last?.e ? new Date(last.e).getTime() : null;
  const tRet = Date.now();
  resumeEntry(a); toast('Sessão retomada');
  if (!pIni) return;
  const an = analisePausa(pIni, Date.now());
  const bloqueio = last?.why === 'mac';   // o Mac bloqueou ou dormiu durante a pausa
  const longa = an.total >= PAUSA_LONGA_MS || bloqueio;
  if (!an.pergunta && !longa) return;
  if (typeof openCorte === 'function') return openCorte({ from: pIni, to: tRet, origemId: a.id, titulo: 'Computar o tempo pausado?' });
  const ok = await confirmBox({
    title: 'Computar o tempo pausado?',
    body: `Enquanto a sessão estava pausada (${fmtDur(an.total)}), ${fmtDur(an.other)} foram em outras atividades${an.resumo ? ` (${esc(an.resumo)})` : ''}. WhatsApp (${fmtDur(an.whats)}) e ociosidade (${fmtDur(an.idle)}) foram ignorados.${longa ? `<br><span class="small muted">${bloqueio ? 'O Mac bloqueou durante a pausa. ' : ''}Pausa longa: o padrão é não computar, a menos que você tenha trabalhado nesse tempo.</span>` : ''}`,
    ok: 'Escolher projeto ou tarefa', no: 'Não computar', padraoNao: longa });
  if (!ok) return;
  carveOutSegments(a.id, pIni, tRet);   // o intervalo sai das pausas da sessão original (um horário, uma sessão)
  const e = db.insert('tempo_time_entries', { project_id: null, client_id: null, agency_id: null, task_id: null, work_type_id: null, notes: 'Tempo pausado', revision_id: null, state: 'done', segments: [{ s: new Date(pIni).toISOString(), e: new Date(tRet).toISOString() }], edits: [] });
  openEntryModal(e.id);
};
ACTIONS['ts-stop'] = async () => { let a = activeEntry(); if (!a) return; const todas = openEntries();
  const ps = pausesOf(a.id);
  if (ps.length) { const n = ps.length; const ok = await confirmBox({ title: `${n} pausa(s) sugerida(s)`, body: `Antes de encerrar: inserir ${n === 1 ? 'a pausa sugerida' : 'as ' + n + ' pausas sugeridas'} na sessão? <br><span class="small muted">Se não, as sugestões ficam registradas como ignoradas na aba Avisos.</span>`, ok: 'Inserir e encerrar' }); if (ok) ps.forEach(n => applyPause(db.get('tempo_time_entries', a.id), n)); else ps.forEach(n => decideNotice(n, 'ignored', 'Ignorada ao encerrar a sessão')); a = db.get('tempo_time_entries', a.id); }
  for (const x of todas) { await stopEntryAsk(x); if (typeof etapaFechaAoEncerrar === 'function') etapaFechaAoEncerrar(x.id); } toast(todas.length > 1 ? `${todas.length} sessões encerradas` : `Sessão encerrada · ${fmtDur(entryMs(a))}`, { actions: [{ label: 'Revisar', run: () => openEntryModal(a.id) }] }); };
/* Troca de projeto sem pausar: a sessão atual fica aberta, mas parada, e o tempo enquanto a outra roda vira "Trabalho em …". */
function switchTo(proj, taskId) {
  const cur = db.all('tempo_time_entries').find(e => e.state === 'running') || null;
  const same = (x) => x.project_id === proj.id && (x.task_id || null) === (taskId || null);
  if (cur && same(cur)) return toast('Já está nesse projeto.');
  // volta para a sessão que já existe desse projeto (mesma tarefa de preferência); só cria outra se não houver nenhuma
  const outras = openEntries().filter(x => x.id !== cur?.id && x.project_id === proj.id);
  const alvo = outras.find(same) || outras[0] || null;
  if (cur) pauseEntry(cur, null, { to: proj.id });
  if (alvo) { if (alvo.state === 'paused') resumeEntry(alvo); }
  else { const c = clientOf(proj); db.insert('tempo_time_entries', { agency_id: c?.agency_id || null, client_id: c?.id || null, project_id: proj.id, task_id: taskId || null, work_type_id: lastWorkType(proj.id), revision_id: null, notes: '', state: 'running', segments: [{ s: nowISO(), e: null }], edits: [] }); }
  db.emit();
  toast(`Agora em ${tkProjectLabel(proj)}`);
}
ACTIONS['ts-switch'] = () => {
  const l = openLayer({
    render: () => `<div class="dh"><h2>Trocar de projeto</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div>
      <div class="db stack" style="gap:8px">
        <div class="field"><label for="sw-proj">Projeto</label><select id="sw-proj" class="input"><option value="">Escolha um projeto</option>${tkProjectsSorted().map(p => `<option value="${esc(p.id)}">${esc(tkProjectLabel(p))}</option>`).join('')}</select></div>
        <div class="field"><label for="sw-task">Tarefa (opcional)</label><select id="sw-task" class="input" disabled><option value="">Sem tarefa</option></select></div>
        <div class="row"><button class="btn primary" data-x="sw-ok">Trocar</button><span class="small muted">A sessão atual fica aberta e para de contar até você voltar.</span></div>
      </div>`,
    onMount: (ly) => {
      const proj = ly.box.querySelector('#sw-proj'), task = ly.box.querySelector('#sw-task');
      proj.addEventListener('change', () => { const ts = proj.value ? db.where('tempo_tasks', t => t.project_id === proj.value && !t.parent_id) : []; task.innerHTML = `<option value="">Sem tarefa</option>${ts.map(t => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('')}`; task.disabled = !proj.value; });
      ly.box.addEventListener('click', (ev) => { const b = ev.target.closest('[data-x="sw-ok"]'); if (!b) return; if (!proj.value) return toast('Escolha um projeto.'); const p = db.get('tempo_projects', proj.value); ly.close(); switchTo(p, task.value || null); });
    },
  });
};
ACTIONS['ts-edit'] = (el) => openEntryModal(el.dataset.id);
/* Projetos ativos: um card por projeto com status "ativo". Mostra o tempo de hoje e da semana, fixa projetos
   (ficam no topo) e ordena pelos usados por último. Iniciar, ou trocar o cronômetro para ele se já estiver rodando. */
function apStats(p) {
  const hojeIni = new Date(); hojeIni.setHours(0, 0, 0, 0);
  const semIni = prodPeriodRange('semana').a;
  let hoje = 0, semana = 0, last = 0, total = 0;
  db.where('tempo_time_entries', e => e.project_id === p.id).forEach(e => {
    const st = new Date(entryStart(e)).getTime(); const ms = entryMs(e);
    last = Math.max(last, st); total += ms;
    if (st >= hojeIni.getTime()) hoje += ms;
    if (st >= semIni) semana += ms;
  });
  return { hoje, semana, last, total };
}
/* Meta do mês na tela Hoje: barrinha e % sempre visíveis; os valores em R$ ficam atrás do olhinho (db.setting metaOlho). */
function metaMesStripHTML() {
  const goal = Number(db.setting('metaFinanceira', 0)) || 0; if (!goal) return '';
  const mk = ymd(new Date()).slice(0, 7);
  const recebido = db.all('tempo_payments').filter(p => String(p.date || '').startsWith(mk)).reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const pct = Math.min(100, recebido / goal * 100);
  const aberto = !!db.setting('metaOlho', false);
  const txt = recebido >= goal ? 'meta batida' : `meta não batida, faltam ${Math.round(100 - pct)}%`;
  const valor = aberto ? `${fmtMoney0(recebido)} de ${fmtMoney0(goal)}` : '••••';
  return `<div class="panel"><div class="panel-b row between" style="flex-wrap:wrap;gap:10px;align-items:center">
    <span class="lbl" style="display:inline">Meta do mês</span>
    <div class="pm-bar" style="flex:1;min-width:160px"><span style="width:${Math.round(pct)}%"></span></div>
    <span class="small">${txt}</span>
    <span class="mono small muted">${valor}</span>
    <button class="btn sm icon ghost" data-act="meta-olho" aria-label="Mostrar ou esconder valores" data-tip="Mostrar ou esconder valores">${icon(aberto ? 'eye' : 'eyeOff')}</button></div></div>`;
}
ACTIONS['meta-olho'] = () => { db.setSetting('metaOlho', !db.setting('metaOlho', false)); render(); };
/* Celular: "Rafa hoje" — o que sobra para o Tulio fazer com o Rafa hoje (levar, buscar, terapia). Escondido no computador (CSS). */
function rafaHojeHTML() {
  if (typeof rcDemandas !== 'function') return '';
  let ds = []; try { ds = rcDemandas(ymd(new Date())).filter(d => d.quem === 'T' && !d.dorme && !d.auto).sort((a, b) => a.ini - b.ini); } catch (e) { return ''; }
  if (!ds.length) return '';
  const h = (x) => planoHora(x);
  const agora = new Date().getHours() + new Date().getMinutes() / 60;
  return `<div class="panel rf-hoje"><div class="panel-h"><h3>Rafa hoje</h3><span class="small muted">com você</span><span class="grow"></span><button class="btn sm" data-act="go" data-route="rafacal" data-tip="Abrir o Calendário Rafa">Calendário</button></div>
    <div class="panel-b tight">${ds.map(d => `<button class="rf-hl${d.fim <= agora ? ' feita' : ''}" data-act="go" data-route="rafacal"><span class="hj-h mono">${h(d.ini)}</span><b>${esc(d.titulo)}</b><span class="small muted">até ${h(d.fim)}</span></button>`).join('')}</div></div>`;
}
/* Tarefas do dia: o que o planejamento pôs hoje (de agora em diante), na ordem, e os to-dos com hora de hoje. */
function hojeTarefasHTML(cur) {
  if (typeof planejar !== 'function' || typeof planoProjetos !== 'function') return '';
  const hoje = ymd(new Date()); let porDia = {};
  try { porDia = planejar(planoProjetos(), new Date(), 3).porDia || {}; } catch (e) { return ''; }
  const grupos = []; (porDia[hoje]?.blocos || []).slice().sort((x, y) => x.ini - y.ini).forEach(b => {
    const k = b.tid || 'p:' + b.pid; const g = grupos.find(x => x.k === k);
    if (g) { g.h += b.fim - b.ini; g.fim = Math.max(g.fim, b.fim); } else grupos.push({ k, tid: b.tid, pid: b.pid, ini: b.ini, fim: b.fim, h: b.fim - b.ini, atrasado: b.atrasado });
  });
  const todos = typeof planoEventos === 'function' ? planoEventos(hoje).filter(e => e.origem === 'todo' && !e.diaTodo) : [];
  const fechado = !!db.setting('hjFechado', false);
  const feito = typeof planoFeitosDoDia === 'function' ? planoFeitosDoDia(hoje).reduce((t, f) => t + (f.fim - f.ini), 0) : 0;
  const plan = grupos.reduce((t, g) => t + g.h, 0);
  const linha = (g) => { const p = db.get('tempo_projects', g.pid); const t = g.tid ? db.get('tempo_tasks', g.tid) : null; const c = p && clientOf(p);
    const feita = !!g.feita; const rodando = !feita && cur && cur.state === 'running' && cur.project_id === g.pid && (!g.tid || cur.task_id === g.tid);
    const ck = !g.tid ? '<span></span>' : feita ? `<button class="hj-ck ok" data-act="hj-reabrir" data-tid="${g.tid}" aria-label="Reabrir tarefa">${icon('ok')}</button>`
      : `<button class="hj-ck${rodando ? ' rodando' : ''}" data-act="hj-feita" data-tid="${g.tid}" aria-label="Concluir tarefa" data-tip="Concluir${rodando ? ' e passar para a próxima tarefa' : ''}"></button>`;
    const acao = feita ? '<span></span>' : rodando ? '<span class="hj-agora">Em andamento</span>' : `<button class="btn sm icon hj-play" data-act="hj-play" data-pid="${g.pid}" data-tid="${g.tid || ''}" aria-label="Iniciar o cronômetro nesta tarefa">${icon('play')}</button>`;
    return `<div class="hj-l${feita ? ' feita' : ''}">${ck}<span class="hj-h mono">${planoHora(g.ini)}</span><button class="hj-n" data-act="proj-open" data-id="${g.pid}" data-tab="tasks"${g.tid ? ` data-tk="${g.tid}"` : ''}><b>${esc(t ? t.name : p?.name || 'Projeto')}</b>${t && p ? `<span class="small hj-sub">${esc(p.name)}</span>` : ''}</button>${acao}${c ? clientTag(c) : '<span></span>'}${(() => { if (!g.h) return '<span class="mono small hj-dur"></span>'; if (feita) return `<span class="mono small hj-dur">${fmtH(g.h * 36e5)} <span class="hj-est">(feito)</span></span>`;
      // V3.04.68: o mesmo Previsto da gaveta do projeto. Se a tarefa continua em outro dia, mostra só o pedaço de hoje e avisa na dica
      const pv = t && typeof tkPrevMin === 'function' ? tkPrevMin(t) : 0; const hojeMin = Math.round(g.h * 60); const parte = pv && Math.abs(pv - hojeMin) > 1;
      return `<span class="mono small hj-dur"${parte ? ` data-tip="${esc(`Previsto da tarefa: ${fmtH(pv * 6e4)}. Hoje o Calendário reserva ${fmtH(hojeMin * 6e4)} (o resto fica em outro dia ou já foi feito).`)}"` : ''}>${fmtH(g.h * 36e5)} <span class="hj-est">${parte ? '(hoje)' : '(previsto)'}</span></span>`; })()}</div>`; };
  const linhaTodo = (e) => `<div class="hj-l${e.feito ? ' feita' : ''}"><button class="hj-ck${e.feito ? ' ok' : ''}" data-act="todo-toggle" data-id="${e.id}" aria-label="${e.feito ? 'Reabrir' : 'Concluir'} to-do">${e.feito ? icon('ok') : ''}</button><span class="hj-h mono">${planoHora(e.ini)}</span><button class="hj-n" data-act="todo-modal" data-id="${e.id}"><b>${esc(e.titulo)}</b><span class="small hj-sub">to-do</span></button><span></span><span></span><span></span></div>`;
  // tarefas concluídas hoje (com tempo registrado hoje) também aparecem, em verde, na hora em que começou o trabalho nelas
  const h0 = new Date(hoje + 'T00:00:00').getTime(); const ja = new Set(grupos.map(g => g.tid));
  const feitasHoje = {}; db.all('tempo_time_entries').forEach(e => { if (!e.task_id || ja.has(e.task_id)) return; const t = db.get('tempo_tasks', e.task_id); if (!t || statusCat(t.status_id) !== 'done') return;
    (e.segments || []).forEach(sg => { const a = Math.max(h0, new Date(sg.s).getTime()), b = Math.min(h0 + 864e5, sg.e ? new Date(sg.e).getTime() : Date.now()); if (b <= a) return;
      const f = feitasHoje[t.id] ||= { tid: t.id, pid: e.project_id, ini: 24, h: 0, feita: true }; f.ini = Math.min(f.ini, (a - h0) / 36e5); f.h += (b - a) / 36e5; }); });
  /* V3.04.31: o que ainda não foi feito vem primeiro (por horário); o que já foi feito fica embaixo */
  const itens = [...grupos.map(g => ({ t: g.ini, f: !!g.feita, h: linha(g) })), ...Object.values(feitasHoje).map(g => ({ t: g.ini, f: true, h: linha(g) })), ...todos.map(e => ({ t: e.ini, f: !!e.feito, h: linhaTodo(e) }))].sort((x, y) => (x.f - y.f) || (x.t - y.t));
  const resumo = `${fmtH(feito * 36e5)} feito · ${fmtH(plan * 36e5)} planejado`;
  /* V3.04.46: o dia não fecha mais às 19h30; fecha depois da meia-noite, parado há 1 h (ver fechamentoHTML) */
  const fimDia = false;
  const corpo = (HJ_PRAZOS ? hjPrazosHTML() : fimDia ? hjFimDoDiaHTML(hoje) : (itens.length ? itens.map(x => x.h).join('') : '<div class="empty small">Nada planejado para o resto do dia.</div>'));
  const titulo = HJ_PRAZOS ? 'Próximos prazos' : fimDia ? 'Fim do dia' : 'Tarefas de hoje';
  return `<div class="panel hj-panel${fechado ? ' fechado' : ''}"><div class="panel-h"><button class="btn sm icon ghost" data-act="hj-toggle" aria-expanded="${!fechado}" data-tip="${fechado ? 'Mostrar' : 'Esconder'}">${icon(fechado ? 'chevR' : 'chevD')}</button><h3 data-act="hj-toggle" style="cursor:pointer">${titulo}</h3><span class="small muted">${resumo}</span>${hjSaudeChip()}<span class="grow"></span>${fimDia || HJ_VER_LISTA ? `<button class="btn sm ghost" data-act="hj-lista">${HJ_VER_LISTA ? 'Ver resumo' : 'Ver lista'}</button>` : ''}<button class="btn sm hj-bt-prazos${HJ_PRAZOS ? ' on' : ' ghost'}" data-act="hj-prazos" data-tip="Entregas e prazos dos próximos 14 dias">${icon('flag')} Próximos prazos</button><button class="btn sm ghost hj-bt-cal" data-act="hj-cal" data-tip="Abre o Calendário na semana de hoje">Ver no Calendário</button></div>${fechado ? '' : `<div class="panel-b tight">${corpo}</div>`}</div>`;
}
let HJ_PRAZOS = false, HJ_VER_LISTA = false;
/* Chip do plano na tela inicial: só aparece quando há aviso (clique abre a janela de conserto). */
function hjSaudeChip() { try { const s = typeof planoSaudeHTML === 'function' ? planoSaudeHTML() : ''; return s.includes('pl-saude ok') ? '' : s; } catch (e) { return ''; } }
/* Linha no box de registro: o que o plano tem agora ou logo depois (fora o que já está rodando). */
function hjProximaLinha(a) {
  try {
    if (typeof planejar !== 'function' || typeof planoProjetos !== 'function') return '';
    const n = new Date(); const h = n.getHours() + n.getMinutes() / 60; const hoje = ymd(n);
    const bl = (planejar(planoProjetos(), n, 3).porDia[hoje]?.blocos || []).filter(b => b.fim > h && !(a && a.project_id === b.pid && (!b.tid || a.task_id === b.tid))).sort((x, y) => x.ini - y.ini)[0];
    if (!bl) return '';
    const t = bl.tid && db.get('tempo_tasks', bl.tid); const p = db.get('tempo_projects', bl.pid); const hm = (x) => planoHora(x);
    return `<div class="timer-prox small muted">${bl.ini <= h ? 'No plano agora' : 'Depois no plano'}: <b>${esc(t ? t.name : p?.name || 'Projeto')}</b> ${bl.ini <= h ? 'até ' + hm(bl.fim) : 'às ' + hm(bl.ini)}</div>`;
  } catch (e) { return ''; }
}
ACTIONS['hj-prazos'] = () => { HJ_PRAZOS = !HJ_PRAZOS; db.emit(); };
ACTIONS['hj-lista'] = () => { HJ_VER_LISTA = !HJ_VER_LISTA; db.emit(); };
/* Próximos prazos (14 dias): entregas (deadlines) dos projetos, prazos das tarefas abertas e dos projetos. */
function hjPrazosHTML() {
  const hoje = ymd(new Date()), lim = ymd(new Date(Date.now() + 14 * 864e5)); const out = [];
  const ativos = db.all('tempo_projects').filter(p => !p.archived && ['todo', 'active'].includes(statusCat(p.status_id)));
  ativos.forEach(p => {
    (typeof projEntregas === 'function' ? projEntregas(p.id) : []).forEach(e => { if (e.dia && e.dia <= lim) out.push({ dia: e.dia, hora: e.hora || '19:00', nome: e.nome || 'Entrega', tipo: 'entrega', p }); });
    tasksOf(p.id).filter(t => t.deadline && t.deadline <= lim && !['done', 'cancelled'].includes(statusCat(t.status_id))).forEach(t => out.push({ dia: t.deadline, hora: t.deadline_time || '', nome: t.name, tipo: 'tarefa', p, tid: t.id }));
    if (p.deadline && p.deadline <= lim) out.push({ dia: p.deadline, hora: '', nome: p.name, tipo: 'projeto', p });
  });
  for (let i = out.length - 1; i >= 0; i--) if (out[i].dia < hoje && prazoParado(out[i].tid ? db.get('tempo_tasks', out[i].tid) : out[i].p)) out.splice(i, 1);   // em Aprovação, prazo que passou não é atraso
  out.sort((a, b) => (a.dia + a.hora).localeCompare(b.dia + b.hora));
  if (!out.length) return '<div class="empty small">Nenhum prazo nos próximos 14 dias.</div>';
  const rel = (d) => { const n = daysBetween(hoje, d); return n < 0 ? `<b class="late">${-n}d atrasado</b>` : n === 0 ? '<b class="tk-rel hoje">Hoje</b>' : n === 1 ? '<b class="tk-rel amanha">Amanhã</b>' : `em ${n} dias`; };
  return out.slice(0, 15).map(x => { const c = clientOf(x.p);
    return `<div class="hj-l hj-prazo${x.tipo === 'entrega' ? ' ent' : ''}"><span class="hj-pz-ic">${icon('flag')}</span><span class="hj-h mono">${fmtDate(x.dia).slice(0, 5)}${x.hora ? '<br>' + x.hora : ''}</span><button class="hj-n" data-act="proj-open" data-id="${x.p.id}" data-tab="tasks"${x.tid ? ` data-tk="${x.tid}"` : ''}><b>${x.tipo === 'entrega' ? 'DEADLINE · ' : ''}${esc(x.nome)}</b>${x.tipo !== 'projeto' ? `<span class="small hj-sub">${esc(x.p.name)}</span>` : '<span class="small hj-sub">prazo do projeto</span>'}</button><span class="small">${rel(x.dia)}</span>${c ? clientTag(c) : '<span></span>'}<span></span></div>`; }).join('');
}
/* Fim do dia (depois das 19h30): o que foi feito, o que não rolou e "Empurrar para amanhã". */
function hjFimDoDiaHTML(hoje) {
  const h0 = new Date(hoje + 'T00:00:00').getTime(); const feitos = {};
  db.all('tempo_time_entries').forEach(e => (e.segments || []).forEach(sg => { if (!sg.s) return; const a = Math.max(h0, new Date(sg.s).getTime()), b = Math.min(h0 + 864e5, sg.e ? new Date(sg.e).getTime() : Date.now()); if (b <= a) return;
    const k = (e.project_id || '_') + '|' + (e.task_id || ''); const f = feitos[k] ||= { pid: e.project_id, tid: e.task_id, ms: 0 }; f.ms += b - a; }));
  const lf = Object.values(feitos).sort((a, b) => b.ms - a.ms).map(f => { const p = db.get('tempo_projects', f.pid); const t = f.tid ? db.get('tempo_tasks', f.tid) : null; const ok = t && statusCat(t.status_id) === 'done';
    return `<div class="hj-l${ok ? ' feita' : ''}">${t ? `<button class="hj-ck${ok ? ' ok' : ''}" data-act="${ok ? 'hj-reabrir' : 'hj-feita'}" data-tid="${t.id}" aria-label="${ok ? 'Reabrir tarefa' : 'Concluir tarefa'}" data-tip="${ok ? 'Reabrir tarefa' : 'Concluir tarefa'}">${ok ? icon('ok') : ''}</button>` : '<span class="hj-ck" data-tip="Registro sem tarefa: não há o que concluir"></span>'}<span></span><span class="hj-n"><b>${esc(t ? t.name : p?.name || 'Sem projeto')}</b>${t && p ? `<span class="small hj-sub">${esc(p.name)}</span>` : ''}</span><span></span>${p && clientOf(p) ? clientTag(clientOf(p)) : '<span></span>'}<span class="mono small hj-dur">${fmtH(f.ms)}</span></div>`; }).join('');
  const pr = typeof planoVsReal === 'function' ? planoVsReal(hoje) : null;
  const nao = (pr?.blocos || []).filter(b => !b.ok); const porP = {}; nao.forEach(b => { porP[b.pid] = (porP[b.pid] || 0) + (b.fim - b.ini); });
  const pend = db.all('tempo_tasks').filter(t => t.deadline && t.deadline <= hoje && !prazoParado(t) && !['done', 'cancelled'].includes(statusCat(t.status_id)) && db.get('tempo_projects', t.project_id) && ['todo', 'active'].includes(statusCat(db.get('tempo_projects', t.project_id).status_id)));
  const ln = [...Object.entries(porP).map(([pid, h]) => { const p = db.get('tempo_projects', pid); return `<div class="hj-l"><span></span><span></span><span class="hj-n"><b>${esc(p?.name || '')}</b><span class="small hj-sub">planejado, ainda não aconteceu</span></span><span></span>${p && clientOf(p) ? clientTag(clientOf(p)) : '<span></span>'}<span class="mono small hj-dur">${fmtH(h * 36e5)}</span></div>`; }),
    ...pend.map(t => { const p = db.get('tempo_projects', t.project_id); return `<div class="hj-l"><span></span><span></span><button class="hj-n" data-act="proj-open" data-id="${p.id}" data-tab="tasks" data-tk="${t.id}"><b>${esc(t.name)}</b><span class="small hj-sub">${esc(p.name)} · prazo ${t.deadline === hoje ? 'hoje' : fmtDate(t.deadline)}</span></button><span></span>${clientOf(p) ? clientTag(clientOf(p)) : '<span></span>'}<span></span></div>`; })].join('');
  /* V3.04.45: fechamento do dia completo: horas do dia, o que ficou pronto e o que fica para amanhã */
  const totMs = Object.values(feitos).reduce((t, f) => t + f.ms, 0);
  const doneIds = new Set(statuses('work').filter(x => x.category === 'done').map(x => x.id));
  const prontas = new Set([...db.where('tempo_status_history', h => h.entity === 'task' && h.type === 'status' && doneIds.has(h.to) && ymd(new Date(h.at)) === hoje).map(h => h.entity_id),
    ...Object.values(feitos).filter(f => f.tid && statusCat(db.get('tempo_tasks', f.tid)?.status_id) === 'done').map(f => f.tid)]
    .filter(id => statusCat(db.get('tempo_tasks', id)?.status_id) === 'done'));
  const am = hjAmanha(hoje);
  const passado = hoje < ymd(new Date());   // fechamento de um dia que já acabou (mostrado na manhã seguinte)
  const nomeDia = passado ? 'no dia' : 'hoje', nomeProx = passado ? 'Hoje' : 'Amanhã';
  const fech = `<div class="hj-fech"><div data-tip="Tempo registrado ${nomeDia}, sem as pausas"><span class="lbl">Horas ${nomeDia}</span><b class="mono">${fmtH(totMs)}</b></div><div data-tip="Tarefas concluídas ${nomeDia}"><span class="lbl">Prontas</span><b class="mono">${prontas.size}</b></div><div data-tip="O que o Calendário pôs para ${nomeProx.toLowerCase()}"><span class="lbl">${nomeProx}</span><b class="mono">${fmtH(am.h * 36e5)}</b></div></div>`;
  const prontasSoHist = [...prontas].filter(id => !Object.values(feitos).some(f => f.tid === id)).map(id => { const t = db.get('tempo_tasks', id); const p = db.get('tempo_projects', t.project_id);
    return `<div class="hj-l feita"><button class="hj-ck ok" data-act="hj-reabrir" data-tid="${t.id}" aria-label="Reabrir tarefa" data-tip="Reabrir tarefa">${icon('ok')}</button><span></span><span class="hj-n"><b>${esc(t.name)}</b>${p ? `<span class="small hj-sub">${esc(p.name)}</span>` : ''}</span><span></span>${p && clientOf(p) ? clientTag(clientOf(p)) : '<span></span>'}<span class="mono small hj-dur">—</span></div>`; }).join('');
  return `${fech}<div class="hj-sec">Feito ${nomeDia}${pr ? ` · ${pr.pct}% do plano` : ''}</div>${lf || prontasSoHist ? lf + prontasSoHist : `<div class="empty small">Nada registrado ${nomeDia}.</div>`}
    <div class="hj-sec"${passado ? ' data-tip="O planejado que não aconteceu já foi replanejado no Calendário"' : ' data-tip="O dia só fecha na virada: até lá, o que não aconteceu ainda pode acontecer. O “Não rolou” definitivo aparece no Calendário a partir de amanhã."'}>${passado ? 'Não rolou' : 'Falta fazer'}</div>${ln || '<div class="empty small">Tudo o que estava planejado aconteceu.</div>'}
    <div class="hj-sec">${nomeProx}</div>${am.html || `<div class="empty small">Nada planejado para ${nomeProx.toLowerCase()} ainda.</div>`}
    ${passado ? '' : `<div class="row" style="justify-content:flex-end;padding:10px 14px"><button class="btn sm primary" data-act="pl-empurrar" data-dia="${hoje}" data-tip="Leva para amanhã o que estava planejado para hoje e não aconteceu">Empurrar para amanhã</button></div>`}`;
}
/* V3.04.46 (Tulio 09/12): o dia fecha depois da meia-noite, sem sessão rodando e com a última parada há 1 h ou mais.
   Aí a tela inicial mostra o fechamento de ontem (horas, prontas, o que ficou e o plano de hoje) até o "Ok, visto". */
function diaParaFechar(agora = Date.now()) {
  const d = new Date(agora); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - 1); const ontem = ymd(d);
  if (db.all('tempo_time_entries').some(e => e.state === 'running')) return null;
  let ult = 0; db.all('tempo_time_entries').forEach(e => (e.segments || []).forEach(sg => { if (sg.e) ult = Math.max(ult, new Date(sg.e).getTime()); }));
  if (ult && agora - ult < 36e5) return null;
  if (db.setting('fechVisto', '') === ontem) return null;
  const h0 = parseYmd(ontem).getTime();
  const teve = db.all('tempo_time_entries').some(e => (e.segments || []).some(sg => sg.s && new Date(sg.s).getTime() < h0 + 864e5 && (sg.e ? new Date(sg.e).getTime() : agora) > h0));
  return teve ? ontem : null;
}
function fechamentoHTML() {
  let dia = null; try { dia = diaParaFechar(); } catch (e) { return ''; } if (!dia) return '';
  return `<div class="panel hj-panel hj-fechamento"><div class="panel-h"><h3>Fechamento de ontem</h3><span class="small muted">${fmtDate(dia)}</span><span class="grow"></span><button class="btn sm" data-act="fech-visto" data-dia="${dia}" data-tip="Tira o fechamento da tela inicial">Ok, visto</button></div><div class="panel-b tight">${hjFimDoDiaHTML(dia)}</div></div>`;
}
ACTIONS['fech-visto'] = (el) => { db.setSetting('fechVisto', el.dataset.dia); db.emit(); };
/* Amanhã no fechamento do dia: blocos que o plano pôs (juntos por tarefa) e to-dos com hora. */
function hjAmanha(hoje) {
  const d = parseYmd(hoje); d.setDate(d.getDate() + 1); const am = ymd(d);
  let bl = []; try { bl = (typeof planejar === 'function' ? planejar(planoProjetos(), new Date(), 3).porDia[am]?.blocos : null) || []; } catch (e) { bl = []; }
  const gs = []; bl.slice().sort((x, y) => x.ini - y.ini).forEach(b => { const k = b.tid || 'p:' + b.pid; const g = gs.find(x => x.k === k); if (g) g.h += b.fim - b.ini; else gs.push({ k, tid: b.tid, pid: b.pid, ini: b.ini, h: b.fim - b.ini }); });
  const tds = typeof planoEventos === 'function' ? planoEventos(am).filter(e => e.origem === 'todo' && !e.diaTodo) : [];
  const h = gs.reduce((t, g) => t + g.h, 0);
  const html = [...gs.map(g => { const p = db.get('tempo_projects', g.pid); const t = g.tid ? db.get('tempo_tasks', g.tid) : null; const c = p && clientOf(p);
      return { ini: g.ini, h: `<div class="hj-l"><span></span><span class="hj-h mono">${planoHora(g.ini)}</span><button class="hj-n" data-act="proj-open" data-id="${g.pid}" data-tab="tasks"${g.tid ? ` data-tk="${g.tid}"` : ''}><b>${esc(t ? t.name : p?.name || 'Projeto')}</b>${t && p ? `<span class="small hj-sub">${esc(p.name)}</span>` : ''}</button><span></span>${c ? clientTag(c) : '<span></span>'}<span class="mono small hj-dur">${fmtH(g.h * 36e5)}</span></div>` }; }),
    ...tds.map(e => ({ ini: e.ini, h: `<div class="hj-l"><span></span><span class="hj-h mono">${planoHora(e.ini)}</span><button class="hj-n" data-act="todo-modal" data-id="${e.id}"><b>${esc(e.titulo)}</b><span class="small hj-sub">to-do</span></button><span></span><span></span><span></span></div>` }))]
    .sort((a, b) => a.ini - b.ini).map(x => x.h).join('');
  return { h, html };
}
let HJ_ORDEM = [];
/* Concluir na lista de hoje: marca a tarefa como feita; se a sessão estava nela, a sessão passa para a próxima tarefa da lista. */
ACTIONS['hj-feita'] = (el) => {
  const t = db.get('tempo_tasks', el.dataset.tid); if (!t) return;
  const done = statuses('work').find(s => s.category === 'done'); if (!done) return;
  const cur = activeEntry(); const nela = cur && cur.state === 'running' && (cur.task_id === t.id || (cur.project_id === t.project_id && !cur.task_id));
  const i = HJ_ORDEM.findIndex(x => x.tid === t.id); const prox = HJ_ORDEM.slice(i + 1).find(x => x.tid !== t.id);
  setTaskStatus(t, done.id);
  if (!nela) { toast(`“${t.name}” concluída`); return; }
  if (!prox) { toast(`“${t.name}” concluída. Não há próxima tarefa planejada hoje; a sessão continua.`); return; }
  const nt = db.get('tempo_tasks', prox.tid); const pr = db.get('tempo_projects', prox.pid); if (!nt || !pr) return;
  const c = clientOf(pr);
  stopEntry(db.get('tempo_time_entries', cur.id), nowISO(), null);
  startEntry({ agency_id: c?.agency_id || null, client_id: c?.id || null, project_id: pr.id, task_id: nt.parent_id || nt.id, work_type_id: nt.work_type_id || pr.work_type_id || null, revision_id: null, notes: '' });
  db.emit(); toast(`“${t.name}” concluída · agora em “${nt.name}”`);
};
ACTIONS['hj-reabrir'] = (el) => { const t = db.get('tempo_tasks', el.dataset.tid); const st = statuses('work').find(x => x.category === 'todo'); if (t && st) setTaskStatus(t, st.id); };
ACTIONS['hj-toggle'] = (el) => painelAbreFecha(el, 'hjFechado');
ACTIONS['hj-cal'] = () => { if (typeof PLANO !== 'undefined') { PLANO.modo = 'dia'; PLANO.dia = null; } go('plano'); };
ACTIONS['hj-play'] = (el) => {
  const pr = db.get('tempo_projects', el.dataset.pid); if (!pr) return; const c = clientOf(pr); const t = el.dataset.tid ? db.get('tempo_tasks', el.dataset.tid) : null;
  openStartModal({ agency_id: c?.agency_id || '__none', client_id: pr.client_id, project_id: pr.id, task_id: t ? (t.parent_id || t.id) : '', sub_id: t && t.parent_id ? t.id : '' });
};
function activeProjectsHTML(cur) {
  const fixados = db.setting('apFixados', []) || [];
  const base = db.where('tempo_projects', p => !p.archived && statusCat(p.status_id) === 'active').map(p => ({ p, st: apStats(p), fixo: fixados.includes(p.id) }));
  if (!base.length) return '';
  const fechado = !!db.setting('apFechado', false);
  /* fixados, depois atrasados e prazos dos próximos 7 dias (o mais urgente antes), depois os usados por último */
  const hojeAp = ymd(new Date()), urg = (p) => { if (!p.deadline || prazoParado(p)) return 99; const n = daysBetween(hojeAp, p.deadline); return n <= 7 ? n : 99; };
  base.sort((x, y) => (y.fixo - x.fixo) || (urg(x.p) - urg(y.p)) || (y.st.last - x.st.last) || String(x.p.name).localeCompare(String(y.p.name), 'pt-BR'));
  const cards = base.map(({ p, st, fixo }) => {
    const c = clientOf(p);
    let acao;
    if (cur && cur.project_id === p.id) acao = '<span class="hj-agora">agora</span>';
    else if (cur) acao = `<button class="btn sm" data-act="ts-switch-proj" data-id="${esc(p.id)}" data-tip="Trocar a sessão para este projeto">${icon('play')} Trocar</button>`;
    else acao = `<button class="btn sm primary" data-act="ts-start-proj" data-id="${esc(p.id)}">${icon('play')} Iniciar</button>`;
    const est = Number(p.estimated_hours) > 0 ? Number(p.estimated_hours) * 3600e3 : 0;
    const estPct = est ? st.total / est * 100 : 0;
    const ultima = st.last ? `${fmtDate(ymd(new Date(st.last)))} às ${fmtTime(new Date(st.last).toISOString())}` : 'nunca';
    const pin = `<button class="btn sm icon ghost ap-pin${fixo ? ' on' : ''}" data-act="ap-pin" data-id="${esc(p.id)}" data-tip="${fixo ? 'Desafixar' : 'Fixar no topo'}" aria-label="${fixo ? 'Desafixar' : 'Fixar no topo'}">${icon('pin')}</button>`;
    return `<div class="ap-cardw${fixo ? ' ap-fixo' : ''}">${pjcHTML(p, { extra: `<div class="pjc-acoes"><span class="small muted mono" data-tip="${esc(`Hoje ${fmtDur(st.hoje)} · semana ${fmtDur(st.semana)}\nTotal ${fmtDur(st.total)}${est ? ` de ${Number(p.estimated_hours)} h estimadas` : ''}\nÚltima sessão: ${ultima}`)}">hoje ${fmtDur(st.hoje)}</span><span class="grow"></span>${pin}${acao}</div>` })}</div>`;
  }).join('');
  return `<div class="panel${fechado ? ' fechado' : ''}"><div class="panel-h"><button class="btn sm icon ghost" data-act="ap-toggle" aria-expanded="${!fechado}" data-tip="${fechado ? 'Mostrar' : 'Esconder'}">${icon(fechado ? 'chevR' : 'chevD')}</button><h3 data-act="ap-toggle" style="cursor:pointer">Projetos ativos</h3><span class="small muted">${base.length}</span></div>${fechado ? '' : `<div class="panel-b"><div class="ap-grid">${cards}</div></div>`}</div>`;
}
ACTIONS['ap-toggle'] = (el) => painelAbreFecha(el, 'apFechado');
ACTIONS['ap-resumo'] = (el) => openProject(el.dataset.id, 'overview');
ACTIONS['ap-card'] = (el) => openProject(el.dataset.id, 'tasks');
ACTIONS['ap-pin'] = (el) => {
  const id = el.dataset.id; const list = [...(db.setting('apFixados', []) || [])];
  const k = list.indexOf(id); if (k >= 0) list.splice(k, 1); else list.push(id);
  db.setSetting('apFixados', list);
};
ACTIONS['ts-start-proj'] = async (el) => {
  const p = db.get('tempo_projects', el.dataset.id); if (!p) return;
  if (activeEntry() && !await encerrarParaIniciar(selToEntry({ project_id: p.id }))) return;
  const sel = { project_id: p.id };
  startEntry({ ...selToEntry(sel), work_type_id: defaultWorkType(sel) || null, notes: '', revision_id: null });
  toast(`Registro iniciado em ${p.name}`);
};
ACTIONS['ts-switch-proj'] = (el) => { const p = db.get('tempo_projects', el.dataset.id); if (p) switchTo(p, null); };
/* Apontamento manual (sessão já encerrada). Na lacuna, já vem com o intervalo dela. */
ACTIONS['ts-manual'] = (el) => {
  const a = Number(el?.dataset?.a), b = Number(el?.dataset?.b);
  if (a && b) openEntryModal(null, new Date(a).toISOString(), new Date(b).toISOString());
  else openEntryModal(null);
};
/* Esqueci de iniciar: escolhe a hora em que começou e inicia o cronômetro a partir dela. */
ACTIONS['ts-forgot'] = () => openForgotModal();

/* ---------- lacunas e início pelo log de atividade ---------- */
const logDayRecs = (day) => (db.setting(logKeyOf(day), null) || []).slice().sort((x, y) => new Date(x.from) - new Date(y.from));
const hmOf = (iso) => `${pad(new Date(iso).getHours())}:${pad(new Date(iso).getMinutes())}`;
function logSuggestions(day, after = null) {
  const recs = logDayRecs(day).filter(r => after == null || new Date(r.to).getTime() > after)
    .map(r => (after != null && new Date(r.from).getTime() < after ? { ...r, from: new Date(after).toISOString() } : r));
  if (!recs.length) return [];
  const nomeDe = (r) => (/^terminal$/i.test(r.app) ? 'Terminal' : shortProgram(r.app));
  const out = [{ iso: recs[0].from, label: after != null ? `Primeira atividade depois da última sessão (${nomeDe(recs[0])})` : 'Abriu o computador' }];
  const seen = new Set(after != null ? [nomeDe(recs[0])] : []);
  recs.forEach(r => {
    if (r.from === recs[0].from) return;
    const k = /^terminal$/i.test(r.app) ? 'Terminal' : shortProgram(r.app);
    if (seen.has(k)) return; seen.add(k);
    out.push({ iso: r.from, label: `Usou ${k} pela primeira vez` });
  });
  // reuniões: cada vez que entrou numa chamada (Meet, Zoom, Teams), com o nome da chamada; vêm primeiro na lista do horário
  const ehChamada = (r) => /reuni|meet\.google|^meet\b|google meet|zoom|teams|facetime|whereby/i.test(`${r.doc || ''} ${r.app || ''}`);
  const nomeChamada = (r) => { const t = `${r.doc || ''} ${r.app || ''}`; return /zoom/i.test(t) ? 'Zoom' : /teams/i.test(t) ? 'Teams' : /facetime/i.test(t) ? 'FaceTime' : 'Meet'; };
  let fimUlt = 0;
  recs.filter(ehChamada).forEach(r => {
    const a = new Date(r.from).getTime();
    if (a - fimUlt > 5 * 60e3) out.push({ iso: r.from, label: `Iniciou o ${nomeChamada(r)} (reunião)`, reuniao: true });
    fimUlt = Math.max(fimUlt, new Date(r.to).getTime());
  });
  out.sort((x, y) => new Date(x.iso) - new Date(y.iso) || (y.reuniao ? 1 : 0) - (x.reuniao ? 1 : 0));
  return out.slice(0, 14);
}
function openForgotModal() {
  if (activeEntry()) return toast('Já existe uma sessão ativa. Use "Início pelo log" para puxar o início.');
  openStartPicker({ day: ymd(new Date()), title: 'Esqueci de iniciar', hint: 'Depois você escolhe o projeto, e o cronômetro segue contando.', onPick: (ms) => openStartModal(null, ms) });
}
/* Sugestões a partir do fim da última sessão (antes disso o tempo já está registrado). */
function startSuggestions(day, before = null, excludeId = null) {
  const lim = before ?? Date.now();
  const after = lastEndBefore(lim, excludeId);
  const sugs = logSuggestions(day, after).filter(x => new Date(x.iso).getTime() < lim);
  return { after, sugs };
}
/* Escolha de horário de início a partir do log do dia. before: só horários antes desse instante (sessão ativa). */
function openStartPicker({ day, title, hint = '', before = null, excludeId = null, onPick }) {
  const today = day;
  const { after, sugs } = startSuggestions(today, before, excludeId);
  const l = openLayer({ html: `<div class="dh"><h2>${esc(title)}</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div>
    <div class="db"><div class="stack" style="gap:8px">
      <span class="small muted">${after ? `Sugestões do log desde o fim da última sessão (${hmOf(new Date(after).toISOString())}).` : `Sugestões do log de atividade de ${esc(fmtDate(today))}.`} Marque uma para começar a partir dali, ou digite a hora.</span>
      ${sugs.length ? sugs.map(x => `<label class="row" style="gap:10px;align-items:center;padding:4px 0"><input type="checkbox" data-fg="${new Date(x.iso).getTime()}"><span class="mono small">${hmOf(x.iso)}</span><span${x.reuniao ? ' style="font-weight:600"' : ''}>${x.reuniao ? `${icon('users', 'ico')} ` : ''}${esc(x.label)}</span></label>`).join('') : '<div class="empty small">Sem sugestões de registro neste dia.</div>'}
      <div class="row" style="gap:8px;align-items:center"><span class="small">Ou hora manual</span><input id="fg-hora" class="input sm mono hora" maxlength="5" placeholder="00:00" inputmode="numeric"></div>
    </div></div>
    <div class="df"><span class="left small muted">${esc(hint)}</span><button class="btn" data-act="close-layer">Cancelar</button><button class="btn primary" data-fg-go>Continuar</button></div>` });
  l.box.addEventListener('change', (e) => {
    if (!e.target.matches('[data-fg]')) return;
    l.box.querySelectorAll('[data-fg]').forEach(x => { if (x !== e.target) x.checked = false; });
  });
  l.box.addEventListener('click', (e) => {
    if (!e.target.closest('[data-fg-go]')) return;
    const chk = l.box.querySelector('[data-fg]:checked');
    const hora = (l.box.querySelector('#fg-hora')?.value || '').trim();
    let start = null;
    if (/^\d{1,2}:\d{2}$/.test(hora)) start = new Date(`${today}T${hora.padStart(5, '0')}`).getTime();
    else if (chk) start = Number(chk.dataset.fg);
    if (!start) return toast('Escolha uma sugestão ou digite a hora');
    if (after && start < after) { start = after; toast(`Ajustei para ${hmOf(new Date(after).toISOString())}, fim da sessão anterior, para não sobrepor.`); }
    l.close();
    onPick(start);
  });
}
/* Sessão ativa: muda o início para um horário escolhido e leva para a sessão a atividade do log entre esse horário e o início atual. */
ACTIONS['ts-log-start'] = (el) => {
  const a = db.get('tempo_time_entries', el.dataset.id); if (!a || a.state === 'done') return;
  const oldMs = new Date(entryStart(a)).getTime();
  openStartPicker({ day: ymd(new Date(oldMs)), title: 'Início pelo log', hint: 'A atividade do log até o início atual entra na sessão.', before: oldMs, excludeId: a.id, onPick: (ms) => {
    ms = freeStartFrom(ms, a.id);
    if (ms >= oldMs) return toast('Esse horário já está em outra sessão. Escolha um horário antes do início atual.');
    if (ms > Date.now()) return toast('O início não pode ser no futuro.');
    const segs = clone(a.segments); segs[0] = { ...segs[0], s: new Date(ms).toISOString() };
    db.update('tempo_time_entries', a.id, { segments: segs });
    const np = applyRetroPauses(db.get('tempo_time_entries', a.id), ms, oldMs);
    const n = actPoolBetween(ms, oldMs).length;
    toast(`Início ajustado. ${n} registro(s) do log entraram na sessão${np ? ` e ${np} pausa(s)` : ''}.`);
    render();
  } });
};
/* Lacuna: mostra a atividade registrada no log dentro do intervalo. */
ACTIONS['gap-log'] = (el) => {
  const a = Number(el.dataset.a), b = Number(el.dataset.b);
  const recs = logDayRecs(ymd(new Date(a))).filter(r => new Date(r.to) > a && new Date(r.from) < b);
  const rows = recs.length ? recs.map(r => `<div class="row between small" style="padding:4px 0"><span class="mono">${hmOf(r.from)}–${hmOf(r.to)}</span><span style="flex:1;margin:0 10px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(shortProgram(r.app))}${r.doc ? ' · ' + esc(r.doc) : ''}</span><span class="mono">${fmtDur(new Date(r.to) - new Date(r.from))}</span></div>`).join('') : '<div class="empty small">Nenhuma atividade registrada neste intervalo.</div>';
  openLayer({ html: `<div class="dh"><h2>Lacuna · ${hmOf(a)}–${hmOf(b)}</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div><div class="db"><div class="stack" style="gap:2px">${rows}</div></div>` });
};

/* ---------- seletor hierárquico ---------- */
function pickerHTML(sel, q = '') {
  const opt = (x, key, cur) => `<button type="button" class="popt ${cur === x.id ? 'on' : ''}" data-act="pk" data-k="${key}" data-v="${x.id}">${x.color ? `<span class="cdot fill" style="--tb:${hexOf(x.color)}"></span>` : ''}<span class="n">${esc(x.name)}</span></button>`;
  // 27/11: no topo de Agência, Cliente e Projeto, os usados no último mês (mais recente primeiro); depois uma linha e todos em ordem alfabética
  const usoRec = (() => { const lim = Date.now() - 31 * 864e5, u = {}; db.all('tempo_time_entries').forEach(e => { const t = new Date(e.segments?.[0]?.s || 0).getTime(); if (t < lim) return; ['agency_id', 'client_id', 'project_id'].forEach(k => { if (e[k] && (!u[e[k]] || u[e[k]] < t)) u[e[k]] = t; }); }); return u; })();
  /* V3.05.53 (Tulio): tarefa e subtarefa abertas em cima, concluídas embaixo; dentro de cada grupo, a ordem das etapas */
  const abertasAntes = (items, key, cur) => {
    const feita = (x) => statusCat(x.status_id) === 'done'; const ab = items.filter(x => !feita(x)), fe = items.filter(feita);
    return ab.map(x => opt(x, key, cur)).join('') + (fe.length ? `${ab.length ? '<span class="pcol-sep" aria-hidden="true"></span>' : ''}<span class="pcol-sub">Concluídas</span>${fe.map(x => opt(x, key, cur)).join('')}` : '');
  };
  const col = (title, items, key, cur, extra = '', depois = '') => {
    const alfa = ['agency_id', 'client_id', 'project_id'].includes(key) ? items.slice().sort((a, b) => String(a.name).localeCompare(String(b.name), 'pt-BR')) : items;   // tarefas mantêm a ordem das etapas
    const rec = ['agency_id', 'client_id', 'project_id'].includes(key) ? items.filter(x => usoRec[x.id]).sort((a, b) => usoRec[b.id] - usoRec[a.id]) : [];
    const lista = rec.length && rec.length < items.length ? `<span class="pcol-sub">Recentes</span>${rec.map(x => opt(x, key, cur)).join('')}<span class="pcol-sep" aria-hidden="true"></span>${alfa.map(x => opt(x, key, cur)).join('')}` : ['task_id', 'sub_id'].includes(key) ? abertasAntes(items, key, cur) : alfa.map(x => opt(x, key, cur)).join('');
    return `<div class="pcol"><div class="pcol-h">${title}</div><div class="pcol-b">${extra}${items.length ? lista : `<span class="faint small" style="padding:6px 8px">${x_empty(key, sel)}</span>`}${depois}</div></div>`;
  };
  const ags = agencies();
  const cls = sel.agency_id ? clients(sel.agency_id) : clients();
  const situ = db.setting('pkSitu', 'active') === 'all' ? 'all' : 'active';
  const okSitu = (p) => situ === 'all' ? statusCat(p.status_id) !== 'cancelled' : !['done', 'cancelled'].includes(statusCat(p.status_id));
  const prs = projects().filter(p => sel.client_id ? p.client_id === sel.client_id : sel.agency_id ? cls.some(c => c.id === p.client_id) : true).filter(okSitu).sort((a, b) => a.name.localeCompare(b.name));
  // Projetos já fechados ficam no fim da coluna; clicar em um pergunta "Reabrir projeto?" (o modo "Todos" já os mostra na lista)
  const fechados = situ === 'all' ? [] : projects().filter(p => statusCat(p.status_id) === 'done')
    .filter(p => sel.client_id ? p.client_id === sel.client_id : sel.agency_id ? cls.some(c => c.id === p.client_id) : true).sort((a, b) => a.name.localeCompare(b.name));
  const fechadosHTML = fechados.length ? `<span class="pcol-sub">Fechados</span>${fechados.map(p => `<button type="button" class="popt fechado" data-act="pk-fechado" data-v="${p.id}" data-tip="Projeto fechado: clique para reabrir"><span class="n">${esc(p.name)}</span></button>`).join('')}` : '';
  // V3.04.83 (Tulio): tarefa cancelada não aparece no seletor (só se já estiver escolhida)
  const vivaTk = (t) => statusCat(t.status_id) !== 'cancelled' || t.id === sel.task_id || t.id === sel.sub_id;
  const tks = sel.project_id ? tasksOf(sel.project_id).filter(vivaTk) : [];
  const sbs = sel.task_id ? subtasksOf(sel.task_id).filter(vivaTk) : [];
  let results = '';
  if (q.trim().length > 1) {
    const qq = q.toLowerCase(); const hits = [];
    projects().filter(okSitu).forEach(p => { if (p.name.toLowerCase().includes(qq) || clientOf(p)?.name.toLowerCase().includes(qq)) hits.push({ k: 'project_id', id: p.id, label: p.name, sub: clientOf(p)?.name }); });
    db.all('tempo_tasks').forEach(t => { if (t.name.toLowerCase().includes(qq) && statusCat(t.status_id) !== 'cancelled') { const p = db.get('tempo_projects', t.project_id); hits.push({ k: t.parent_id ? 'sub_id' : 'task_id', id: t.id, label: t.name, sub: p?.name }); } });
    results = `<div class="panel" style="max-height:200px;overflow:auto">${hits.length ? hits.slice(0, 12).map(h => `<button type="button" class="popt" style="width:100%" data-act="pk" data-k="${h.k}" data-v="${h.id}"><span class="n"><b>${esc(h.label)}</b> <span class="faint">· ${esc(h.sub || '')}</span></span></button>`).join('') : '<div class="faint small" style="padding:10px">Nada encontrado.</div>'}</div>`;
  }
  return `<div class="stack" style="gap:8px">
    <div class="row" style="gap:8px"><div class="grow" style="position:relative"><input id="pk-q" class="input" placeholder="Buscar projeto ou tarefa…" value="${esc(q)}" data-input="pk-q" autocomplete="off"></div><div class="seg" style="display:flex;gap:4px"><button type="button" class="btn sm ${situ === 'active' ? 'primary' : ''}" data-act="pk-situ" data-v="active">Ativos</button><button type="button" class="btn sm ${situ === 'all' ? 'primary' : ''}" data-act="pk-situ" data-v="all">Todos</button></div>${Object.values(sel).some(Boolean) ? '<button type="button" class="btn sm ghost" data-act="pk-clear">Limpar seleção</button>' : ''}</div>
    ${results}
    <div class="picker">
      ${col('Agência', ags, 'agency_id', sel.agency_id, pkNovoBtn('agency', true) + `<button type="button" class="popt none ${sel.agency_id === '__none' ? 'on' : ''}" data-act="pk" data-k="agency_id" data-v="__none"><span class="n">Sem agência (direto)</span></button>`)}
      ${col('Cliente', cls, 'client_id', sel.client_id, pkNovoBtn('client', !!sel.agency_id))}
      ${col('Projeto', prs, 'project_id', sel.project_id, pkNovoBtn('project', !!sel.client_id), fechadosHTML)}
      ${col('Tarefa', tks, 'task_id', sel.task_id, pkNovoBtn('task', !!sel.project_id))}
      ${col('Subtarefa <span style="text-transform:none;letter-spacing:0">(opcional)</span>', sbs, 'sub_id', sel.sub_id, pkNovoBtn('sub', !!sel.task_id))}
    </div>
    <div class="timer-path small">${pathHTML(selPath(sel))}</div>
  </div>`;
}
function x_empty(key, sel) {
  return { agency_id: 'Nenhuma agência cadastrada', client_id: 'Nenhum cliente', project_id: 'Nenhum projeto', task_id: sel.project_id ? 'Sem tarefas' : 'Escolha um projeto', sub_id: sel.task_id ? 'Sem subtarefas' : '—' }[key];
}
const statusCat = (id) => db.get('tempo_status_options', id)?.category;
/* Aplica um clique no seletor, preenchendo níveis superiores quando a relação é única. */
function pickApply(sel, k, v) {
  const order = ['agency_id', 'client_id', 'project_id', 'task_id', 'sub_id'];
  if (sel[k] === v && k !== 'agency_id') { sel[k] = ''; order.slice(order.indexOf(k) + 1).forEach(x => sel[x] = ''); return; }
  sel[k] = v; order.slice(order.indexOf(k) + 1).forEach(x => sel[x] = '');
  if (k === 'sub_id') { const s = db.get('tempo_tasks', v); sel.sub_id = v; sel.task_id = s.parent_id; k = 'task_id'; v = s.parent_id; sel.sub_id = s.id; }
  if (k === 'task_id') { const t = db.get('tempo_tasks', v); sel.project_id = t.project_id; }
  if (['task_id', 'project_id'].includes(k) || sel.project_id) { const p = db.get('tempo_projects', sel.project_id); if (p) { sel.client_id = p.client_id; } }
  if (sel.client_id) { const c = db.get('tempo_clients', sel.client_id); sel.agency_id = c?.agency_id || '__none'; }
}
/* "+ Novo …" no topo de cada coluna do seletor. Só fica clicável (roxo) quando o nível anterior está escolhido;
   antes disso, o clique avisa o que falta escolher. */
const PK_NOVO = {
  agency: ['+ Nova agência', ''], client: ['+ Novo cliente', 'agência (ou "Sem agência")'],
  project: ['+ Novo projeto', 'cliente'], task: ['+ Nova tarefa', 'projeto'], sub: ['+ Nova subtarefa', 'tarefa'],
};
function pkNovoBtn(kind, ok) {
  const [lab, falta] = PK_NOVO[kind];
  return `<button type="button" class="popt pk-new ${ok ? '' : 'off'}" data-act="pk-new" data-kind="${kind}" ${ok ? '' : `data-falta="${esc(falta)}" data-tip="${esc('Selecione ' + falta + ' antes')}"`}><span class="n">${lab}</span></button>`;
}
function pkNovo(btn, sel, draw) {
  const kind = btn.dataset.kind;
  if (btn.dataset.falta) return toast(`Necessário selecionar ${btn.dataset.falta} antes.`);
  if (kind === 'agency') return openPartyForm('agency', null, (a) => { if (a) pickApply(sel, 'agency_id', a.id); draw(); });
  if (kind === 'client') return openPartyForm('client', null, (c) => { if (c) pickApply(sel, 'client_id', c.id); draw(); }, sel.agency_id && sel.agency_id !== '__none' ? { agency_id: sel.agency_id } : {});
  if (kind === 'project') return openProjectForm(null, sel.client_id, (p) => { pickApply(sel, 'project_id', p.id); draw(); });
  const sub = kind === 'sub'; const p = db.get('tempo_projects', sel.project_id); if (!p) return;
  const pai = sub ? db.get('tempo_tasks', sel.task_id) : null;
  const l = openLayer({
    html: `<div class="dh"><h2>${sub ? 'Nova subtarefa' : 'Nova tarefa'}</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div>
    <div class="db stack" style="gap:10px"><div class="small muted">${esc(p.name)}${pai ? ' › ' + esc(pai.name) : ''}</div>
      <div class="field"><label for="pkn-n">Nome</label><input id="pkn-n" class="input" autocomplete="off"></div></div>
    <div class="df"><button class="btn" data-act="close-layer">Cancelar</button><button class="btn primary" data-x="ok">Criar</button></div>`
  });
  const criar = () => {
    const nome = l.box.querySelector('#pkn-n').value.trim(); if (!nome) return toast('Dê um nome.');
    const t = db.insert('tempo_tasks', { project_id: p.id, parent_id: pai ? pai.id : null, name: nome, status_id: newTaskStatusId(p.id), status_inherited: true, deadline: null, notes: '', order: 99, work_type_id: pai?.work_type_id || null }, true);
    reopenProjectIfDone(p.id);
    logEvent('task', p.id, 'created', `${sub ? 'Subtarefa' : 'Tarefa'} “${nome}” criada`, null, null, { project_id: p.id });
    l.close(); if (t) pickApply(sel, sub ? 'sub_id' : 'task_id', t.id); db.emit(); draw();
  };
  setTimeout(() => l.box.querySelector('#pkn-n')?.focus(), 30);
  l.box.addEventListener('click', (e) => { if (e.target.closest('[data-x="ok"]')) criar(); });
  l.box.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); criar(); } });
}
function bindPicker(layer, sel, rerender) {
  let q = '';
  const host = layer.box.querySelector('[data-picker]');
  const draw = () => { host.innerHTML = pickerHTML(sel, q); rerender && rerender(); };
  host.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act="pk"]'); const c = e.target.closest('[data-act="pk-clear"]');
    const si = e.target.closest('[data-act="pk-situ"]'); if (si) { e.stopPropagation(); db.setSetting('pkSitu', si.dataset.v); draw(); return; }
    if (c) { e.stopPropagation(); Object.keys(sel).forEach(k => sel[k] = ''); q = ''; draw(); return; }
    const fe = e.target.closest('[data-act="pk-fechado"]');
    if (fe) { e.stopPropagation(); const pid = fe.dataset.v; const pr = db.get('tempo_projects', pid);
      confirmBox({ title: 'Reabrir projeto?', body: `“${esc(pr?.name || '')}” está fechado. Reabrir e usar neste registro?`, ok: 'Reabrir' }).then(ok => { if (!ok) return; reopenProjectIfDone(pid); pickApply(sel, 'project_id', pid); draw(); }); return; }
    const np = e.target.closest('[data-act="pk-new"]');
    if (np) { e.stopPropagation(); pkNovo(np, sel, draw); return; }
    if (!b) return; e.stopPropagation(); pickApply(sel, b.dataset.k, b.dataset.v);
    if (['project_id', 'task_id', 'sub_id'].includes(b.dataset.k)) q = '';
    draw();
  }, true);
  host.addEventListener('input', (e) => { if (e.target.id === 'pk-q') { q = e.target.value; const pos = e.target.selectionStart; draw(); const i = host.querySelector('#pk-q'); i.focus(); i.setSelectionRange(pos, pos); } });
  draw();
}
const blankSel = () => ({ agency_id: '', client_id: '', project_id: '', task_id: '', sub_id: '' });
function defaultWorkType(sel) { const t = db.get('tempo_tasks', sel.sub_id) || db.get('tempo_tasks', sel.task_id); const p = t?.parent_id ? db.get('tempo_tasks', t.parent_id) : null; return t?.work_type_id || p?.work_type_id || db.get('tempo_projects', sel.project_id)?.work_type_id || ''; }

/* "Comecei às": vazio = agora. Mostra as sugestões do log desde a última sessão. */
function startFieldHTML(startMs) {
  const { sugs } = startSuggestions(ymd(new Date()));
  const val = startMs ? hmOf(new Date(startMs).toISOString()) : '';
  return `<div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><label class="small" for="st-ini">Comecei às</label><input id="st-ini" class="input sm mono" name="started_at" placeholder="agora" value="${val}" inputmode="numeric" style="width:90px">${sugs.length ? `<select class="input sm" style="width:auto" onchange="if(this.value)document.getElementById('st-ini').value=this.value"><option value="">Sugestões do log</option>${sugs.map(x => `<option value="${hmOf(x.iso)}">${hmOf(x.iso)} · ${esc(x.label)}</option>`).join('')}</select>` : ''}<span class="small muted">Vazio começa agora.</span></div>`;
}
/* hh:mm de hoje → ms; vazio → null; inválido → false. */
function parseStartField(v) {
  v = String(v || '').trim(); if (!v) return null;
  if (!/^\d{1,2}:\d{2}$/.test(v)) return false;
  const t = new Date(`${ymd(new Date())}T${v.padStart(5, '0')}`).getTime();
  return Number.isFinite(t) ? t : false;
}

/* Revisão ao iniciar: mostra a última sessão concluída daquela tarefa antes de começar. */
function lastSessionText(sel) {
  const tid = sel.sub_id || sel.task_id; if (!tid) return '';
  const last = db.where('tempo_time_entries', e => e.state === 'done' && e.task_id === tid).sort((a, b) => (entryStart(b) || '').localeCompare(entryStart(a) || ''))[0];
  if (!last) return '';
  const note = (last.notes || '').split('\n').find(l => l.trim() && !/^\d{2}:\d{2}–/.test(l));
  return `Última sessão desta tarefa: ${fmtDate(ymd(new Date(entryStart(last))))} · ${fmtTime(entryStart(last))}–${fmtTime(entryEnd(last))} · ${fmtDur(entryMs(last))}${note ? ' · ' + note : ''}`;
}
/* V3.04.06 — Play com outro registro rodando: em vez de negar, pergunta se encerra o atual.
   Não → continua no registro de antes. Sim → encerra (e computa) todas as sessões abertas e devolve true. */
/* Caminho em chips: (agência) (cliente) Projeto › Tarefa. Usado na pergunta de encerrar o registro. */
function entryChipsHTML(e) {
  const x = entryPath(e);
  const head = x.client ? clientTag(x.client) : (x.agency ? agencyTag(x.agency) : '');
  const rest = [x.project?.name, (x.subtask || x.task)?.name].filter(Boolean).map(n => `<b>${esc(n)}</b>`);
  if (!head && !rest.length) return '<b>Sem projeto</b>';
  return `${head ? `<div style="display:flex;gap:6px;margin-bottom:4px">${head}</div>` : ''}${rest.length ? `<div class="small">${rest.join(' <span class="faint">›</span> ')}</div>` : ''}`;
}
async function encerrarParaIniciar(destino) {
  const a = activeEntry(); if (!a) return true;
  const ok = await confirmBox({
    title: 'Encerrar o registro atual?',
    body: `<div>Está registrando em:</div><div style="margin:6px 0 14px">${entryChipsHTML(a)}<div class="small muted">(${fmtDur(entryMs(a))})</div></div><div>Encerrar e começar novo registro${destino ? ' em:' : ''}</div>${destino ? `<div style="margin:6px 0 14px">${entryChipsHTML(destino)}</div>` : ''}<div>com cronômetro zerado?</div>`,
    ok: 'Encerrar e começar', no: 'Continuar no atual',
    // V3.04.83 (Tulio): o registro atual está sem projeto → oferece colocar ele (desde o começo) no destino novo
    extra: !a.project_id && destino?.project_id ? [['juntar', 'Colocar este registro nele', 'O tempo que já está rodando passa para o projeto/tarefa novo, sem zerar o cronômetro']] : [] });
  if (ok === 'juntar') {
    db.update('tempo_time_entries', a.id, { agency_id: destino.agency_id || null, client_id: destino.client_id || null, project_id: destino.project_id, task_id: destino.task_id || null });
    if (destino.project_id) iniciarProjetoSeAFazer(destino.project_id);
    if (destino.task_id) iniciarTarefaSeAFazer(destino.task_id);
    db.emit(); toast('O registro atual passou para o projeto novo'); return false;
  }
  if (!ok) { toast('Continua no registro atual'); return false; }
  const todas = openEntries(); const ms = entryMs(a);
  for (const x of todas) { await stopEntryAsk(x); if (typeof etapaFechaAoEncerrar === 'function') etapaFechaAoEncerrar(x.id); }
  toast(`Registro anterior encerrado · ${fmtDur(ms)}`);
  await perguntaConcluiu(a);
  return !activeEntry();
}
/* V3.04.07 — Depois de encerrar para começar outro: a tarefa (ou o projeto, se não havia tarefa) que ficou para trás foi concluída?
   Não → só troca. Sim → status vira Concluído em todos os lugares (propaga como qualquer conclusão). */
async function perguntaConcluiu(e) {
  const t = e.task_id ? db.get('tempo_tasks', e.task_id) : null;
  const pr = db.get('tempo_projects', e.project_id);
  const alvo = t || pr; if (!alvo) return;
  const feito = statuses('work').find(x => x.category === 'done'); if (!feito) return;
  if (statusCat(alvo.status_id) === 'done' || (!t && (projContinuo(alvo) || statusName(alvo.status_id) === 'Aprovação'))) return;
  const ok = await confirmBox({
    title: t ? 'Concluir a tarefa?' : 'Terminou o projeto?',
    body: `<div>Você encerrou o registro em:</div><div style="margin:6px 0 14px">${entryChipsHTML(e)}</div><div>${t ? 'Marcar a tarefa como concluída?' : 'Mandar o projeto para Aprovação? Depois de 7 dias sem mudança, pergunto se conclui.'}</div>`,
    ok: t ? 'Concluir tarefa' : 'Mandar para Aprovação', no: 'Não, só trocar de registro', verde: !!t });
  if (!ok) return;
  const aprov = statuses('work').find(x => x.name === 'Aprovação');   // V3.04.83: projeto terminado vai para Aprovação (conclui depois de 7 dias)
  if (t) setTaskStatus(db.get('tempo_tasks', t.id), feito.id); else setProjectStatus(db.get('tempo_projects', pr.id), (aprov || feito).id);
  db.emit(); toast(t ? 'Tarefa concluída' : (aprov ? 'Projeto em Aprovação. Em 7 dias pergunto se conclui' : 'Projeto concluído'));
}
function presetLabel(preset) {
  const p = db.get('tempo_projects', preset?.project_id); if (!p) return '';
  const t = db.get('tempo_tasks', preset.sub_id) || db.get('tempo_tasks', preset.task_id);
  return [tkProjectLabel(p), t?.name].filter(Boolean).join(' · ');
}
async function openStartModal(preset, startMs = null) {
  // V3.04.83 (Tulio): play numa tarefa (gaveta do projeto, aba Tarefas) começa direto, sem abrir esta janela
  const direto = !!(preset && preset.project_id && preset.task_id) && startMs == null;
  if (activeEntry() || direto) {
    if (activeEntry() && !await encerrarParaIniciar(preset?.project_id ? selToEntry(preset) : null)) return;
    // já sabe o destino (play de tarefa ou projeto): começa direto, cronômetro do zero
    if (preset && preset.project_id) {
      const sel = { ...preset }; const e = startEntry({ ...selToEntry(sel), work_type_id: defaultWorkType(sel) || null, notes: '', revision_id: null });
      if (e) { db.emit(); toast(`Registro iniciado em ${presetLabel(preset)}`); }
      return;
    }
  }
  const sel = Object.assign(blankSel(), preset || {});
  // sem nada escolhido: já vem com a sugestão marcada (pasta do arquivo aberto desde a última sessão, ou a última sessão)
  let sugTxt = '';
  if (!preset || !Object.values(preset).some(Boolean)) { const sg = sugestaoProjeto(null); if (sg) { Object.assign(sel, sg.sel); sugTxt = sg.motivo; } }
  const now = new Date(); const nightOrWeekend = now.getDay() === 0 || now.getDay() === 6 || now.getHours() >= 22 || now.getHours() < 8;
  const ctxRule = db.all('tempo_reminders').find(r => r.kind === 'context' && r.nightWeekendOnly);
  const l = openLayer({
    wide: true,
    html: `<div class="dh">${icon('play')}<h2>Iniciar registro</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div>
    <div class="db">
      ${sugTxt && sel.project_id ? `<div class="banner info small" style="margin-bottom:8px">${icon('bell')} Sugestão já marcada ${esc(sugTxt)}. Se estiver certo, é só iniciar; senão, escolha outro.</div>` : ''}
      <div data-picker></div>
      <div id="st-last" class="small muted"></div>
      <div class="grid2">
        <div class="field"><label for="st-wt">Tipo de trabalho</label><select id="st-wt" class="input" name="work_type_id">${options(workTypes(), defaultWorkType(sel), { empty: true, emptyLabel: 'Sem tipo' })}</select></div>
        <div class="field"><label for="st-notes">Notas</label><input id="st-notes" class="input" name="notes" placeholder="Opcional"></div>
      </div>
      ${startFieldHTML(startMs)}
      ${nightOrWeekend ? `<div class="banner info small">${icon('bell')} ${ctxRule?.active ? 'Fora do horário comercial: o lembrete de hora em hora está ativo.' : 'Fora do horário comercial. O lembrete “Noite e fim de semana” está desligado nas Preferências.'}</div>`
        : `<label class="check small"><input type="checkbox" name="hourly" id="st-hourly"> Lembrar de hora em hora enquanto esta sessão estiver ativa</label>`}
    </div>
    <div class="df"><span class="left small muted">Sem seleção, vira uma sessão avulsa.</span><button class="btn" data-act="close-layer">Cancelar</button><button class="btn primary" data-x="go">${icon('play')} Iniciar</button></div>`
  });
  const showLast = () => { const el = $('#st-last', l.box); if (el) el.textContent = lastSessionText(sel); };
  bindPicker(l, sel, () => { const w = $('#st-wt', l.box); const d = defaultWorkType(sel); if (d && w) w.value = d; showLast(); });
  showLast();
  if (typeof anJanelaSobe === 'function') anJanelaSobe(l);   // V3.05.102: sobe de baixo e as partes se montam
  l.box.addEventListener('click', (e) => {
    if (!e.target.closest('[data-x="go"]')) return;
    const f = formData(l.box);
    const ini = parseStartField(f.started_at);
    if (ini === false) return toast('Use a hora no formato 00:00.');
    if (ini && ini > Date.now()) return toast('O início não pode ser no futuro.');
    /* V3.05.102: a janela desce primeiro e só depois o cronômetro começa, para a animação do Iniciar aparecer na frente (a hora conta do clique) */
    const clique = Date.now(); l.close(); const sai = l._anSai || 0;
    const comeca = () => {
    const ent = startEntry({ ...selToEntry(sel), work_type_id: f.work_type_id || null, notes: f.notes || '', revision_id: null }, ini || (sai ? clique : null));
    if (ent && ini && Math.abs(new Date(entryStart(ent)).getTime() - ini) > 60e3) toast(`Começa às ${fmtTime(entryStart(ent))}: antes disso o tempo já está em outra sessão.`);
    if (f.hourly) db.insert('tempo_reminders', { name: 'De hora em hora (sessão atual)', kind: 'stop', active: true, days: 'date', date: ymd(new Date()), customDays: [], freq: 'interval', time: '00:00', intervalHours: 1, nightWeekendOnly: false, done: false, lastFired: new Date().toISOString(), entry_id: ent?.id }, true);
    toast(ini ? `Registro iniciado desde ${fmtTime(entryStart(ent))}` : 'Registro iniciado'); if (S.route !== 'timesheet') render();
    };
    if (sai) setTimeout(comeca, sai - 60); else comeca();
  });
}

/* Projeto sugerido para uma sessão sem projeto: 1) pasta do arquivo aberto já ligada a um projeto (o mais recente);
   2) a última sessão com projeto. Devolve { sel, motivo } ou null. */
function sugestaoProjeto(e) {
  // sem sessão (Iniciar registro): o registro do computador desde o fim da última sessão (até 3 h atrás)
  const agora = Date.now();
  const desde = e ? null : Math.max(agora - 3 * 3600e3, ...db.all('tempo_time_entries').map(x => new Date(entryEnd(x) || 0).getTime()).filter(t => t <= agora));
  const base = e ? (typeof actList === 'function' ? actList(e.id) : []) : (typeof actPoolBetween === 'function' ? actPoolBetween(desde, agora) : []);
  const recs = base.slice().sort((a, b) => new Date(b.from) - new Date(a.from));
  for (const r of recs) {
    const rule = r.folder ? folderRule(r.folder) : null; const p = rule && db.get('tempo_projects', rule.project_id);
    if (p) { const sel = blankSel(); pickApply(sel, 'project_id', p.id); return { sel, motivo: `(pelo arquivo ${shortProgram(r.app)}${r.doc ? ' · ' + r.doc : ''})` }; }
  }
  const ini = e ? new Date(entryStart(e)).getTime() : agora;
  const prev = db.where('tempo_time_entries', x => (!e || x.id !== e.id) && x.project_id && new Date(entryStart(x)).getTime() < ini)
    .sort((a, b) => new Date(entryStart(b)) - new Date(entryStart(a)))[0];
  if (prev) return { sel: entrySel(prev), motivo: `(pela última sessão, ${fmtTime(entryStart(prev))})` };
  return null;
}

/* ---------- editar / apontamento manual ---------- */
function openEntryModal(id, startIso = null, endIso = null) {
  const e = id ? db.get('tempo_time_entries', id) : null;
  const sel = e ? entrySel(e) : blankSel();
  const today = S.tsDay || ymd(new Date());
  let segs = e ? clone(e.segments) : startIso
    ? [{ s: startIso, e: endIso || new Date(Math.max(Date.now(), new Date(startIso).getTime() + 60000)).toISOString() }]
    : [{ s: new Date(`${today}T09:00`).toISOString(), e: new Date(`${today}T10:00`).toISOString() }];
  let showPicker = !e;
  // sessão sem projeto: já abre o seletor com uma sugestão marcada (pela pasta do arquivo aberto ou pela última sessão)
  let sugTxt = '';
  if (e && !e.project_id) {
    showPicker = true;
    const sg = sugestaoProjeto(e);
    if (sg) { Object.assign(sel, sg.sel); sugTxt = sg.motivo; }
  }
  const LOG_RE = /^\d{2}:\d{2}–\d{2}:\d{2} .+$/;
  const allLines = (e?.notes || '').split('\n');
  const logLines = allLines.filter(l => LOG_RE.test(l));
  const userNotes = allLines.filter(l => !LOG_RE.test(l)).join('\n');
  let openSeg = null; // intervalo com a caixa aberta para edição
  const hm = (iso) => `${pad(new Date(iso).getHours())}:${pad(new Date(iso).getMinutes())}`;
  const partesDe = (iso) => iso ? { d: fmtDate(ymd(new Date(iso))), t: hm(iso) } : { d: '', t: '' };
  const campoTempo = (i, k, iso, aberto) => {
    const p = partesDe(iso);
    return `<input class="input sm seg-d" data-seg="${i}" data-k="${k}" data-part="d" value="${p.d}" placeholder="dd/mm/aaaa" inputmode="numeric" autocomplete="off" aria-label="Data ${k === 's' ? 'de início' : 'de fim'}">
      <input class="input sm seg-t" data-seg="${i}" data-k="${k}" data-part="t" value="${p.t}" placeholder="${aberto ? 'em andamento' : '00:00'}" inputmode="numeric" autocomplete="off" aria-label="Hora ${k === 's' ? 'de início' : 'de fim'}">`;
  };
  const segBox = (i) => {
    const s = segs[i];
    const head = `<button type="button" class="tbox ${openSeg === i ? 'on' : ''}" data-x="edit-seg" data-i="${i}"><span>${hm(s.s)}</span><span class="faint">→</span><span>${s.e ? hm(s.e) : 'agora'}</span><span class="tlabel">Trabalhado</span></button>`;
    if (openSeg !== i) return head;
    const aberto = !s.e && e && e.state !== 'done' && i === segs.length - 1;
    return head + `<div class="seg-edit">
      <div class="seg-linha">${campoTempo(i, 's', s.s, false)}<span class="faint">→</span>${campoTempo(i, 'e', s.e, aberto)}</div>
      ${segs.length > 1 ? `<button class="btn sm ghost" data-x="delseg" data-i="${i}" aria-label="Remover intervalo">${icon('x')} Remover intervalo</button>` : ''}
    </div>`;
  };
  const segDaysHTML = () => {
    const items = [];
    segs.forEach((s, i) => {
      if (i > 0 && segs[i - 1].e && s.s && new Date(s.s) > new Date(segs[i - 1].e)) items.push({ gap: true, from: segs[i - 1].e, to: s.s, day: ymd(new Date(segs[i - 1].e)) });
      if (s.e && s.s === s.e) return;   // intervalo de duração zero: só separa duas pausas de motivos diferentes
      items.push({ i, day: ymd(new Date(s.s)) });
    });
    const days = [...new Set(items.map(x => x.day))];
    return days.map(day => `<div class="seg-day"><div class="seg-day-h">${fmtDate(day)}</div>${items.filter(x => x.day === day).map(x => x.gap
      ? `<div class="tbox gap"><span>${hm(x.from)}</span><span class="faint">→</span><span>${hm(x.to)}</span><span class="tlabel">Pausa</span></div>`
      : segBox(x.i)).join('')}</div>`).join('');
  };
  const render_ = () => {
    const p = db.get('tempo_projects', sel.project_id);
    const revs = p ? db.where('tempo_revisions', r => r.project_id === p.id) : [];
    const total = segs.reduce((s, x) => s + ((x.e ? new Date(x.e) : Date.now()) - new Date(x.s)), 0);
    return `<div class="dh">${icon(e ? 'edit' : 'plus')}<h2>${e ? (e.state === 'done' ? 'Editar sessão' : 'Sessão atual') : 'Apontamento manual'}</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div>
    <div class="db">
      ${showPicker ? `${sugTxt && sel.project_id ? `<div class="banner info small" style="margin-bottom:8px">${icon('bell')} Sugestão já marcada ${esc(sugTxt)}. Se estiver certo, é só salvar; senão, escolha outro.</div>` : ''}<div data-picker></div>` : `<div class="row subtle-box"><div class="timer-path grow">${selPathLinksHTML(sel)}</div><button class="btn sm" data-x="pick">Alterar</button></div>`}
      <div class="grid2">
        <div class="field"><label for="em-wt">Tipo de trabalho</label><select id="em-wt" class="input" name="work_type_id">${options(workTypes(), e?.work_type_id || defaultWorkType(sel), { empty: true, emptyLabel: 'Sem tipo' })}</select></div>
        <div class="field"><label for="em-rev">Ajuste</label><select id="em-rev" class="input" name="revision_id" ${revs.length ? '' : 'disabled'}>${options(revs, e?.revision_id, { empty: true, emptyLabel: revs.length ? 'Não é ajuste' : 'Projeto sem ajustes', label: r => `Ajuste ${r.number} — ${r.description.slice(0, 40)}` })}</select></div>
      </div>
      ${e ? `<div class="act-sec"><div class="lbl">Produtividade</div>${prodMiniHTML([e])}</div>` : ''}
      ${e ? actSectionHTML(e) : ''}
      ${e && typeof tsTarefasSecaoHTML === 'function' ? tsTarefasSecaoHTML(db.get('tempo_time_entries', e.id) || e) : ''}
      ${e && typeof sbSecaoHTML === 'function' ? (typeof sbReintegra === 'function' && sbReintegra(e), sbSecaoHTML(db.get('tempo_time_entries', e.id) || e)) : ''}
      <div class="field"><label for="em-notes">Notas</label><textarea id="em-notes" class="input" name="notes">${esc(userNotes)}</textarea></div>
      <div class="grid2" style="align-items:start">
        <div class="stack" style="gap:8px">
          <div class="row between"><span class="lbl">Intervalos trabalhados</span><span class="mono small">Total ${fmtDur(total)}</span></div>
          ${segDaysHTML()}
          <div class="row"><button class="btn sm" data-x="addseg">${icon('plus')} Adicionar intervalo (após pausa)</button>${e && e.state !== 'done' ? '<span class="small muted">Deixe o último fim vazio para continuar contando.</span>' : ''}</div>
        </div>
        <div>${e ? actLogFootHTML(e, logLines) : ''}</div>
      </div>
      ${e ? `<div class="field"><label for="em-reason">Motivo da correção</label><input id="em-reason" class="input" name="reason" placeholder="Ex.: esqueci de pausar no almoço"><span class="hint">Fica guardado no histórico da sessão junto com os horários anteriores.</span></div>` : ''}
      ${e?.edits?.length ? `<div class="stack" style="gap:6px"><span class="lbl">Histórico de correções</span><div class="timeline">${e.edits.slice().reverse().map(x => `<div class="tl"><span class="w">${fmtDateTime(x.at)}</span><span class="b"></span><span>${esc(x.reason || 'Sem motivo informado')}<br><span class="faint small">Antes: ${x.before.map(s => `${fmtTime(s.s)}–${s.e ? fmtTime(s.e) : '…'}`).join(', ')}</span></span></div>`).join('')}</div></div>` : ''}
    </div>
    <div class="df">${e ? `<button class="btn danger left" data-x="del">${icon('trash')} Excluir</button>` : ''}<button class="btn" data-act="close-layer">Cancelar</button>${e && e.state === 'running' ? `<button class="btn" data-x="pause">${icon('pause')} Pausar</button>` : ''}${e && e.state === 'paused' ? `<button class="btn" data-x="resume">${icon('play')} Retomar</button>` : ''}${e && e.state !== 'done' ? `<button class="btn" data-x="stop">${icon('stop')} Encerrar</button>` : ''}<button class="btn primary" data-x="save">Salvar</button></div>`;
  };
  const syncRev = (ly) => {
    const r = ly.box.querySelector('#em-rev'); const w = ly.box.querySelector('#em-wt'); if (!r) return;
    const revs = sel.project_id ? db.where('tempo_revisions', x => x.project_id === sel.project_id) : [];
    r.disabled = !revs.length; r.innerHTML = options(revs, '', { empty: true, emptyLabel: revs.length ? 'Não é ajuste' : 'Projeto sem ajustes', label: x => `Ajuste ${x.number} — ${x.description.slice(0, 40)}` });
    const d = defaultWorkType(sel); if (d && w) w.value = d;
  };
  const l = openLayer({ wide: true, render: render_, onClose: () => { ACT_SEL = null; if (typeof sbReset === 'function') sbReset(); if (window.actRedrawHook === hook) window.actRedrawHook = null; }, onMount: (ly) => { if (showPicker) bindPicker(ly, sel, () => syncRev(ly)); } });
  const keepForm = () => { const f = formData(l.box); return f; };
  // Mover tempo (faixas, subtarefas, etapas) muda os intervalos da sessão no banco: a lista do formulário acompanha, senão o "Salvar" devolveria o que saiu.
  let snap = e ? JSON.stringify(e.segments) : null;
  const resync = () => { if (!e) return; const live = db.get('tempo_time_entries', e.id); if (!live) return; const agora = JSON.stringify(live.segments); if (agora !== snap) { snap = agora; segs.splice(0, segs.length, ...clone(live.segments)); } };
  const hook = () => { if (!layers.includes(l)) return; if (e && !db.get('tempo_time_entries', e.id)) return l.close(); redraw(); };
  window.actRedrawHook = hook;   // a faixa de atividade chama isto depois de mover um intervalo
  const redraw = () => { resync(); const f = keepForm(); l.refresh(); ['work_type_id', 'revision_id', 'notes', 'reason'].forEach(k => { const el = l.box.querySelector(`[name="${k}"]`); if (el && f[k] !== undefined) el.value = f[k]; }); };
  const sbCtx = { get e() { return db.get('tempo_time_entries', e.id) || e; }, refresh: () => hook() };
  l.box.addEventListener('change', (ev) => { if (e && typeof sbChange === 'function') sbChange(ev, sbCtx); });
  l.box.addEventListener('input', (ev) => { if (e && typeof sbInput === 'function') sbInput(ev, sbCtx); });
  l.box.addEventListener('keydown', (ev) => { if (e && typeof sbTecla === 'function') sbTecla(ev, sbCtx); });
  l.box.addEventListener('change', (ev) => {
    const i = ev.target.dataset.seg; if (i === undefined) return;
    const k = ev.target.dataset.k;
    const dEl = l.box.querySelector(`[data-seg="${i}"][data-k="${k}"][data-part="d"]`);
    const tEl = l.box.querySelector(`[data-seg="${i}"][data-k="${k}"][data-part="t"]`);
    const dia = parseDataBR(dEl.value), hora = parseHora(tEl.value);
    if (!dia && !hora && k === 'e' && !dEl.value.trim() && !tEl.value.trim()) { segs[i].e = null; return redraw(); }
    if (!dia || !hora) { toast('Use data dd/mm/aaaa e hora 00:00.'); return redraw(); }
    segs[i][k] = new Date(`${dia}T${hora}`).toISOString(); redraw();
  });
  l.box.addEventListener('click', async (ev) => {
    if (e && typeof sbClick === 'function' && sbClick(ev, sbCtx)) return;
    // trecho movido: clicar abre o projeto de destino
    const mv = ev.target.closest('.act-moved[data-pid]');
    if (mv && mv.dataset.pid) { l.close(); return openProject(mv.dataset.pid); }
    // clicar num trecho da faixa "Por programa": esse trecho / todos / selecionar
    const sg = ev.target.closest('.act-strip[data-mode="program"] .act-b[data-g]');
    if (sg && !ACT_SEL) {
      const chip = Array.from(l.box.querySelectorAll('[data-x="act-chip"]')).find(c => c.dataset.g === sg.dataset.g);
      return openProgChoice([e.id], sg.dataset.g, chip ? chip.dataset.label : 'Programa', { seg: { a: +sg.dataset.a, b: +sg.dataset.b }, redraw });
    }
    const b = ev.target.closest('[data-x]'); if (!b) return;
    const x = b.dataset.x;
    if (actToggleClick(x)) return redraw();
    if (x === 'edit-seg') { const i = Number(b.dataset.i); openSeg = openSeg === i ? null : i; redraw(); return; }
    if (x === 'pick') { showPicker = true; redraw(); }
    if (x === "act-chip") { if ((b.dataset.mode !== "program")) openActGroup(e.id, b.dataset.g, redraw); else openProgChoice([e.id], b.dataset.g, b.dataset.label || 'Programa', { redraw }); return; }
    if (x === 'addseg') { const last = segs[segs.length - 1]; const base = last.e ? new Date(last.e) : new Date(); const s = new Date(base.getTime() + 30 * 60000); segs.push({ s: s.toISOString(), e: new Date(s.getTime() + 3600000).toISOString() }); redraw(); }
    if (x === 'delseg') { segs.splice(Number(b.dataset.i), 1); openSeg = null; redraw(); }
    if (x === 'pause' || x === 'resume' || x === 'stop') {
      const cur = db.get('tempo_time_entries', e.id); if (!cur) return;
      l.close();
      if (x === 'pause') { pauseEntry(cur); toast('Sessão pausada'); }
      else if (x === 'resume') { resumeEntry(cur); toast('Sessão retomada'); }
      else await ACTIONS['ts-stop']();
      return;
    }
    if (x === 'del') {
      if (!await confirmBox({ title: 'Excluir sessão?', body: `A sessão de ${fmtDur(entryMs(e))} sai dos totais e relatórios. Não dá para desfazer.`, ok: 'Excluir', danger: true })) return;
      db.remove('tempo_time_entries', e.id); l.close(); toast('Sessão excluída');
    }
    if (x === 'save') {
      const f = formData(l.box);
      const running = e && e.state !== 'done';
      // intervalo vazio (fim = início) não trava o salvamento: some
      { const ok = segs.filter(sg => !(sg.s && sg.e && new Date(sg.e).getTime() === new Date(sg.s).getTime())); if (ok.length && ok.length < segs.length) segs.splice(0, segs.length, ...ok); }
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i]; const lastOpen = running && i === segs.length - 1;
        if (!s.s || (!s.e && !lastOpen)) return toast('Preencha início e fim de todos os intervalos.');
        if (s.e && new Date(s.e) <= new Date(s.s)) return toast('O fim de um intervalo precisa ser depois do início.');
        if (i && new Date(s.s) < new Date(segs[i - 1].e)) return toast('Os intervalos não podem se sobrepor.');
      }
      if (!running && new Date(segs[segs.length - 1].e) > new Date()) return toast('O apontamento não pode terminar no futuro.');
      // nunca sobrepor: só confere os intervalos novos ou alterados (dados antigos não travam a edição)
      const antes = new Set((e?.segments || []).map(x => `${x.s}|${x.e}`));
      const ov = overlapOf(segs.filter(x => !antes.has(`${x.s}|${x.e}`)), e?.id || null);
      // intervalo longo com bloqueio do Mac dentro: quase sempre é tempo fora. Pede confirmação antes de contar.
      const bloq = segs.filter(s => s.e && new Date(s.e) - new Date(s.s) >= 60 * 60e3 && bloqueioEntre(new Date(s.s).getTime(), new Date(s.e).getTime()));
      if (bloq.length) {
        const r = await escolhaBox({ title: 'Intervalo com bloqueio do Mac', body: `${bloq.length === 1 ? 'Um intervalo longo' : bloq.length + ' intervalos longos'} tem o Mac bloqueado dentro dele. Se você estava fora, o tempo não deveria contar.<br><span class="small muted">“Ajustar automaticamente” tira da sessão os trechos em que o Mac ficou bloqueado (2 min ou mais).</span>`,
          opcoes: [{ id: 'salva', label: 'Salvar mesmo assim' }, { id: 'volta', label: 'Voltar e ajustar' }, { id: 'auto', label: 'Ajustar automaticamente' }] });
        if (!r || r === 'volta') return;
        if (r === 'auto') {
          const { segs: novos, tirado } = tiraBloqueios(segs);
          if (!novos.length) return toast('A sessão inteira foi com o Mac bloqueado. Ajuste ou exclua a sessão.');
          segs.splice(0, segs.length, ...novos);
          toast(tirado ? `Tirei ${fmtDur(tirado)} de Mac bloqueado da sessão` : 'Não havia bloqueio de 2 min ou mais para tirar');
        }
      }
      if (ov) return toast(`Esse horário já está em outra sessão (${entryTitle(ov.entry)}, ${fmtTime(new Date(ov.a).toISOString())}–${fmtTime(new Date(ov.b).toISOString())}). Ajuste para não sobrepor.`);
      const data = { ...selToEntry(sel), work_type_id: f.work_type_id || null, revision_id: f.revision_id || null, notes: [(f.notes || '').replace(/\s+$/, ''), ...logLines].filter(Boolean).join('\n'), segments: segs };
      if (e) {
        const changed = JSON.stringify(e.segments) !== JSON.stringify(segs);
        if (running) { data.state = segs[segs.length - 1].e ? 'paused' : 'running'; }
        db.update('tempo_time_entries', e.id, { ...data, edits: changed || f.reason ? auditEdit(e, e.segments, f.reason) : e.edits });
        toast('Sessão atualizada');
      } else {
        db.insert('tempo_time_entries', { ...data, state: 'done', edits: [], manual: true });
        S.tsDay = ymd(segs[0].s); toast('Apontamento lançado');
      }
      l.close();
    }
  });
}

/* Dica flutuante (estilo 4, 24/11): lilás clarinho com borda, título azul e seta apontando para o elemento.
   Vale para data-tip e, automaticamente, para o title de qualquer elemento e o aria-label de botões só com ícone,
   datas e horas (o title vira data-tip para não aparecer a dica nativa do sistema). Com mais de uma linha, a primeira
   é o título. Aparece depois de 300 ms parado em cima; elementos grandes (barras, blocos) ancoram no mouse. */
let stripTip = null, tipAlvo = null, tipTimer = null, tipMouse = { x: 0, y: 0 };
const TIP_SEL = '[data-tipg], [data-tip], [title], button[aria-label], a[aria-label], select[aria-label], input[type="date"][aria-label], input.hora[aria-label], .tk-hin[aria-label]';
function tipAlvoDe(t) {
  // o mais perto do mouse ganha (ex.: o pin dentro do bloco da rotina mostra a dica dele, não a do bloco)
  for (let el = t?.closest?.(TIP_SEL); el; el = el.parentElement?.closest?.(TIP_SEL)) {
    if (el.dataset.tip || el.dataset.tipg) return el;
    const ti = el.getAttribute('title'); if (ti) { el.dataset.tip = ti; el.removeAttribute('title'); return el; }
    const al = el.getAttribute('aria-label');
    if (al && ((el.tagName !== 'BUTTON' && el.tagName !== 'A') || !el.textContent.trim())) { el.dataset.tip = al; return el; }
  }
  return null;
}
function tipPos() {
  if (!stripTip || !tipAlvo || !tipAlvo.isConnected) return;
  const r = tipAlvo.getBoundingClientRect(); const grande = r.height > 60 || r.width > 260;
  const ax = grande ? tipMouse.x : r.left + Math.min(r.width / 2, 14);
  const topo = grande ? tipMouse.y - 10 : r.top - 8, base = grande ? tipMouse.y + 18 : r.bottom + 8;
  const w = stripTip.offsetWidth, h = stripTip.offsetHeight;
  const x = Math.max(8, Math.min(ax - 14, innerWidth - w - 8));
  const embaixo = topo - h < 8;
  stripTip.classList.toggle('embaixo', embaixo);
  stripTip.style.setProperty('--seta', Math.max(8, Math.min(ax - x - 5, w - 18)) + 'px');
  stripTip.style.left = x + 'px'; stripTip.style.top = (embaixo ? base : topo - h) + 'px';
}
function tipMostra() {
  if (document.body && document.body.classList.contains('pl-arrastando')) return;
  if (!tipAlvo || !tipAlvo.isConnected || !(tipAlvo.dataset.tip || tipAlvo.dataset.tipg)) return;
  if (!stripTip) { stripTip = document.createElement('div'); stripTip.className = 'strip-tip'; stripTip.setAttribute('role', 'tooltip'); document.body.appendChild(stripTip); }
  if (tipAlvo.dataset.tipg && typeof tipGrafHTML === 'function') { stripTip.innerHTML = tipGrafHTML(tipAlvo.dataset.tipg); stripTip.classList.add('tip-graf'); stripTip.style.display = 'block'; tipPos(); return; }
  stripTip.classList.remove('tip-graf');
  let dica = tipAlvo.dataset.tip;
  if (tipAlvo.matches('.tc-linha > .tc-ic') && getComputedStyle(tipAlvo).getPropertyValue('--sem-nome').trim() === '1') { const n = tipAlvo.getAttribute('aria-label'); if (!dica.startsWith(n + '\n')) dica = n + '\n' + dica; }   // sem espaço para o nome abrir: ele vai na dica
  const [tit, ...linhas] = dica.split('\n');
  const tempo = (l) => { const m = l.match(/^(.*): (\S[^:]*)$/); return m ? `${esc(m[1])}: <b>${esc(m[2])}</b>` : esc(l); };
  stripTip.innerHTML = linhas.length ? `<div class="tip-h">${esc(tit)}</div>${linhas.map(l => `<div>${tempo(l)}</div>`).join('')}` : `<div class="tip-u">${esc(tit)}</div>`;
  stripTip.style.display = 'block'; tipPos();
}
const tipEsconde = () => { clearTimeout(tipTimer); tipTimer = null; tipAlvo = null; if (stripTip) stripTip.style.display = 'none'; };
document.addEventListener('mouseover', (e) => {
  if (e.buttons || (document.body && document.body.classList.contains('pl-arrastando'))) return;   // V3.04.56: arrastando (bloco, linha, barra), nenhuma dica aparece no caminho
  const b = tipAlvoDe(e.target); if (!b) return; if (b === tipAlvo) return;
  tipAlvo = b; tipMouse = { x: e.clientX, y: e.clientY }; clearTimeout(tipTimer);
  if (stripTip && stripTip.style.display === 'block') tipMostra();   // já estava aberta: troca na hora
  else tipTimer = setTimeout(tipMostra, 300);
});
document.addEventListener('mousemove', (e) => {
  tipMouse = { x: e.clientX, y: e.clientY };
  if (stripTip && stripTip.style.display === 'block' && tipAlvo) { const r = tipAlvo.getBoundingClientRect(); if (r.height > 60 || r.width > 260) tipPos(); }
});
document.addEventListener('mouseout', (e) => { if (tipAlvo && !(e.relatedTarget && tipAlvo.contains(e.relatedTarget))) { const nx = tipAlvoDe(e.relatedTarget); if (nx !== tipAlvo) tipEsconde(); } });
document.addEventListener('mousedown', tipEsconde, true);
document.addEventListener('scroll', tipEsconde, true);
/* Trecho movido para outro projeto: ao passar o mouse, os outros trechos da faixa esmaecem. */
document.addEventListener('mouseover', (e) => { const m = e.target.closest?.('.act-moved'); const st = m?.closest('.act-strip'); if (!st) return; st.classList.add('mv-focus'); m.classList.add('mv-on'); });
document.addEventListener('mouseout', (e) => { const m = e.target.closest?.('.act-moved'); const st = m?.closest('.act-strip'); if (!st) return; st.classList.remove('mv-focus'); m.classList.remove('mv-on'); });


/* Sessões do mesmo projeto, tarefa e título (ex.: várias do "Time Sheet") viram um item recolhível.
   Ao abrir, mostram todas; as tags de tipo de todas as sessões do grupo aparecem no item. Sessões em andamento ficam sozinhas. */
function entrySub(e) {
  const x = entryPath(e);
  return [x.agency?.name || (x.client ? 'Direto' : null), x.client?.name, x.project?.name, x.subtask ? x.task?.name : null].filter(Boolean).join(' › ');
}
/* Caminho da sessão: agência e cliente em caixinhas coloridas; projeto e tarefas em texto puro. */
function entryPathHTML(e) {
  const x = entryPath(e);
  const head = x.client ? clientTag(x.client) : (x.agency ? agencyTag(x.agency) : '');
  const rest = [x.project?.name, x.subtask ? x.task?.name : null].filter(Boolean).map(n => esc(n));
  if (!head && !rest.length) return 'Sem projeto';
  return `<span class="row" style="gap:6px;flex-wrap:wrap">${head}${head && rest.length ? '<span class="faint">›</span>' : ''}${rest.join(' <span class="faint">›</span> ')}</span>`;
}
function entryRowHTML(e, sess) {
  const x = entryPath(e); const sub = entrySub(e);
  // sess: número da sessão dentro de um grupo — o nome e o caminho já estão na linha de cima, então não repete.
  const nome = sess ? `<span data-tip="${esc(entryTitle(e))}">Sessão ${String(sess).padStart(2, '0')}</span>` : esc(entryTitle(e));
  return `<div class="entry" data-act="ts-edit" data-id="${e.id}">
          <span class="when">${fmtTime(entryStart(e))}–${e.state === 'done' ? fmtTime(entryEnd(e)) : '…'}</span>
          <div class="what${sess ? ' sess' : ''}"><div class="t">${nome} ${e.state !== 'done' ? `<span class="tag pill c-blue small">${e.state === 'running' ? 'em andamento' : 'pausada'}</span>` : ''}${e.edits?.length ? ' <span class="inh" data-tip="Editada">editada</span>' : ''}${e.revision_id ? ' <span class="inh">revisão</span>' : ''}</div>
          ${sess ? '' : `<div class="p">${entryPathHTML(e)}${e.notes && x.project ? ' · ' + esc(e.notes.split('\n')[0]) : ''}</div>`}</div>
          <span class="ent-tag">${wtTag(e.work_type_id)}<button class="btn icon ghost ent-cut" data-act="corte-sessao" data-id="${e.id}" aria-label="Ajustar tempo" data-tip="Ajustar tempo (cortar e mover trechos)">${icon('scissors')}</button></span><span class="dur" data-tip="${esc(`Trabalho ${fmtDur(entryMs(e))}\nBruto ${fmtDur(entryBrutoMs(e))} · pausas ${fmtDur(pauseGapsOf([e]).reduce((t, g) => t + (new Date(g.e) - new Date(g.s)), 0))}\n${(e.segments || []).length} intervalo(s)`)}" ${e.state !== 'done' ? `data-tick="${e.id}"` : ''}>${e.state !== 'done' ? fmtClock(entryMs(e)) : fmtDur(entryMs(e))}</span><span class="ent-caret" aria-hidden="true"></span>
        </div>`;
}
/* Cabeçalho das colunas da lista do dia (mesma grade das linhas). */
function entryHeadHTML() {
  return `<div class="entry-head"><span>Horário</span><span>Tarefa</span><span>Categoria</span><span class="r">Tempo</span><span></span></div>`;
}
function groupedRowsHTML(entries, opts = {}) {
  const groups = new Map();
  entries.forEach(e => {
    const key = e.state === 'done' ? `${entryTitle(e)}|${entrySub(e)}` : `run:${e.id}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(e);
  });
  return [...groups.values()].map(list => {
    if (list.length === 1) return entryRowHTML(list[0]);
    const first = list.reduce((m, e) => (new Date(entryStart(e)) < new Date(m) ? entryStart(e) : m), entryStart(list[0]));
    const last = list.reduce((m, e) => (new Date(entryEnd(e)) > new Date(m) ? entryEnd(e) : m), entryEnd(list[0]));
    const tags = [...new Set(list.map(e => e.work_type_id || ''))].map(id => wtTag(id || null)).join('');
    const total = list.reduce((s, e) => s + entryMs(e), 0);
    return `<details class="grp-det">
      <summary class="entry grp-sum" data-act="ts-resumo" data-title="${esc(entryTitle(list[0]))}" data-ids="${list.map(e => e.id).join(',')}">
        <span class="when">${fmtTime(first)}–${fmtTime(last)}</span>
        <div class="what"><div class="t">${esc(entryTitle(list[0]))} <span class="tag pill small">${list.length} sessões</span></div><div class="p">${entryPathHTML(list[0])}</div></div>
        <span class="ent-tag">${tags}</span><span class="dur" data-tip="${esc(`${list.length} sessões · trabalho ${fmtDur(total)}\nMédia por sessão: ${fmtDur(total / list.length)}\nMaior: ${fmtDur(Math.max(...list.map(entryMs)))}`)}">${fmtDur(total)}</span><button type="button" class="grp-caret" data-act="grp-caret" aria-label="Ver sessões" data-tip="Ver sessões">${icon('chevD')}</button>
      </summary>
      <div class="grp-kids">${list.map((e, i) => entryRowHTML(e, opts.sess ? i + 1 : 0)).join('')}</div>
    </details>`;
  }).join('');
}

/* Resumo da sessão: projetos em texto pequeno e, no espaço de baixo do cartão roxo, Bruto, Pausa, Líquido e os totais da tarefa e do projeto grandes
   numa caixa branca (V3.05.82, Tulio). Os números andam com o cronômetro (relógio em app.js), sem redesenhar a tela. */
function sessTempos(a) {
  const gaps = pauseGapsOf([a]), pausa = gaps.reduce((t, g) => t + (new Date(g.e) - new Date(g.s)), 0), bruto = unionBrutoMs([a]), liq = entryMs(a);
  const t = a.task_id && db.get('tempo_tasks', a.task_id), p = a.project_id && db.get('tempo_projects', a.project_id);
  return [['Bruto', bruto, 'Do início da sessão até agora, com as pausas.'], ['Pausa', pausa, `${gaps.length} pausa(s) na sessão. Pausa nunca é trabalho.`],
    ['Líquido', liq, `${bruto ? Math.round(liq / bruto * 100) : 0}% do bruto. Só o tempo trabalhado.`],
    ...(t ? [['Nesta tarefa', taskMs(t.id) + (t.parent_id && typeof sbSubMs === 'function' ? sbSubMs(t.id) : 0), `${t.name}\nTudo que já foi trabalhado nela, com esta sessão.`]] : []),
    ...(p ? [['Neste projeto', projectMs(p.id), `${p.name}\nTudo que já foi trabalhado nele, com esta sessão.`]] : [])];
}
function sessTemposTick(el) {
  const a = db.get('tempo_time_entries', el.dataset.sess); if (!a) return;
  const v = sessTempos(a); el.querySelectorAll('b').forEach((b, i) => { const t = v[i] ? fmtDur(v[i][1]) : b.textContent; if (b.textContent !== t) b.textContent = t; });
}
function sessionSumHTML(a) {
  const ids = [a.project_id, ...(a.segments || []).map(x => x.movedTo)].filter(Boolean);
  const nomes = [...new Set(ids)].map(id => db.get('tempo_projects', id)).filter(Boolean).map(p => p.name);
  return `<div class="small muted">Projetos: ${nomes.map(esc).join(', ') || '—'}</div>
    <div class="sess-tp" data-sess="${a.id}"><div class="sess-l">${sessTempos(a).map(([l, ms, d]) => `<div data-tip="${esc(d)}"><span>${l}</span><b class="mono">${fmtDur(ms)}</b></div>`).join('')}</div></div>`;
}
