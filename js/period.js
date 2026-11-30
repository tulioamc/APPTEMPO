/* Relatório do Time Sheet (caixa principal da tela inicial): o dia de hoje e o resumo de semana, 15 dias ou mês
   no mesmo painel. Abas: Tudo (como era), Projetos, Tipos, Pausas, Programas e Arquivos (rosca + lista). Arrastar sobre a linha do tempo faz zoom. */

const TS_PERIODS = [['dia', 'Dia'], ['semana', 'Semana'], ['q15', '15 dias'], ['mes', 'Mês']];
const TS_VIEWS = [['tudo', 'Tudo'], ['projetos', 'Projetos'], ['tipos', 'Tipos'], ['pausas', 'Pausas'], ['programas', 'Programas'], ['arquivos', 'Arquivos']];
const TS_VIEW_TIP = { tudo: 'Tudo: o resumo completo, com tipos, pausas, programas, arquivos e projetos', projetos: 'Divisão do tempo por projeto, com as pausas', tipos: 'Divisão do tempo por tipo de trabalho', pausas: 'Divisão das pausas por motivo; a linha do dia mostra só as pausas', programas: 'Divisão do tempo por programa ou site; a linha do dia mostra só os programas', arquivos: 'Divisão do tempo por arquivo ou página; a linha do dia mostra só os arquivos' };
const PAUSE_LABEL = { mac: 'Ocioso (mouse e teclado)', sono: 'Computador fechado / dormiu', suspenso: 'Página parada', ocioso: 'Ociosidade (navegador)', app: 'WhatsApp / Telegram', WhatsApp: 'WhatsApp Distração', manual: 'Intervalo manual' };
const pauseLabel = (k) => PAUSE_LABEL[k] || k;

/* Início e fim (inclusive) do período que contém o dia. */
function tsPeriodRange(day, p) {
  const d0 = new Date(day); d0.setHours(0, 0, 0, 0);
  if (p === 'semana') { const s = new Date(d0); s.setDate(s.getDate() - ((s.getDay() + 6) % 7)); return [s, new Date(s.getFullYear(), s.getMonth(), s.getDate() + 6)]; }
  if (p === 'q15') return [new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() - 14), d0];
  if (p === 'mes') return [new Date(d0.getFullYear(), d0.getMonth(), 1), new Date(d0.getFullYear(), d0.getMonth() + 1, 0)];
  return [d0, d0];
}

/* Faixa do dia nos modos pausas, programas ou arquivos (a visão "tudo" é a faixa de sessões, em dayStrip).
   Tem o mesmo formato e o mesmo arrastar para zoom da faixa principal. */
function reportStrip(entries, day, mode) {
  const START = 0, END = 24; const span = (END - START) * 3600000; // 24 h: meio-dia no centro
  const base = new Date(day); base.setHours(START, 0, 0, 0);
  const clip = (t) => Math.min(span, Math.max(0, t - base));
  let bars = '';
  if (mode === 'pausas') {
    entries.forEach(e => {
      const lista = [
        ...pauseGapsOf([e]).map(g => ({ s: new Date(g.s).getTime(), e: new Date(g.e).getTime(), why: g.why })),
        ...db.all('tempo_notices').filter(n => n.kind === 'pause' && n.status === 'accepted' && n.data?.source === 'app' && n.data?.entry_id === e.id)
          .map(n => ({ s: new Date(n.data.from).getTime(), e: new Date(n.data.to).getTime(), why: n.data.app || 'app' })),
      ];
      lista.forEach(p => {
        const st = clip(p.s), en = clip(p.e); if (en <= st) return;
        bars += `<span class="seg-b pausa" style="--ph:${pauseHatch(p.why)};--pg:${pauseGapOf(pauseHatch(p.why))};left:${st / span * 100}%;width:${Math.max(.3, (en - st) / span * 100)}%" data-tip="${esc(`Pausa ${fmtTime(new Date(p.s).toISOString())}–${fmtTime(new Date(p.e).toISOString())} · ${fmtDur(p.e - p.s)}\n${pauseWhy(p.why)}`)}"></span>`;
      });
    });
  } else {
    entries.forEach(e => {
      const A = actAnalyze(e.id, mode === "programas" ? "program" : "both");
      A.records.forEach(r => {
        const g = A.groups.find(x => x.id === r.gid); if (!g) return;
        const st = clip(new Date(r.from).getTime()), en = clip(new Date(r.to).getTime()); if (en <= st) return;
        bars += `<span class="seg-b fill act-b" style="--tb:${g.color};left:${st / span * 100}%;width:${Math.max(.3, (en - st) / span * 100)}%" data-tip="${esc(actTip(g))}"></span>`;
      });
    });
  }
  return `<div class="day-strip" data-report="1" data-t0="${base.getTime()}" data-span="${span}" data-ents="${entries.map(e => e.id).join(',')}" aria-label="Linha do tempo do dia">${bars}${nowNeedleHTML(base, span)}</div><div class="day-axis">${[0, 3, 6, 9, 12, 15, 18, 21].map(h => `<span>${pad(h)}h</span>`).join('')}<span>24h</span></div>`;
}

/* Faixa agregada de um dia: cada projeto soma o seu tempo (cor do cliente/agência), pausas pela cor da categoria. */
function dayAggHTML(d) {
  const ds = entriesOn(d);
  if (!ds.length) return '<div class="muted small">Sem registro neste dia.</div>';
  const bruto = unionBrutoMs(ds);
  const proj = new Map(), pz = new Map();
  ds.forEach(e => { const k = e.project_id || '_'; proj.set(k, (proj.get(k) || 0) + entryMs(e)); });
  ds.forEach(e => pauseGapsOf([e]).forEach(g => { const k = g.why || 'manual'; pz.set(k, (pz.get(k) || 0) + (new Date(g.e) - new Date(g.s))); }));
  const sumP = [...proj.values()].reduce((t, x) => t + x, 0), sumZ = [...pz.values()].reduce((t, x) => t + x, 0);
  const rest = Math.max(0, bruto - sumP - sumZ);
  const total = Math.max(1, sumP + sumZ + rest);
  let off = 0, parts = '';
  const projItems = [...proj.entries()].sort((a, b) => b[1] - a[1]).map(([k, ms]) => {
    const pr = db.get('tempo_projects', k);
    const c = pr ? clientOf(pr) : null;
    const col = hexOf((c && c.color) || (pr && agOfProject(pr)?.color) || 'gray');
    return { label: (c ? `[${c.name}] ` : '') + (pr?.name || 'Sem projeto'), cli: c ? c.name : '', nome: pr?.name || 'Sem projeto', ms, color: col };   // cliente antes do projeto (24/11)
  });
  projItems.forEach(it => { const w = it.ms / total * 100; if (w <= 0) return; parts += `<span class="seg-b act-b" title="${esc(it.label)} · ${fmtDur(it.ms)}" style="--tb:${it.color};left:${off}%;width:${Math.max(.3, w)}%"></span>`; off += w; });
  const pauseItems = [...pz.entries()].sort((a, b) => b[1] - a[1]).map(([k, ms]) => ({ label: 'Pausa · ' + pauseLabel(k), ms, color: pauseHatch(k), key: k }));
  const PB = pauseBucketsOf(pauseItems.map(it => ({ key: it.key, label: it.label.replace(/^Pausa · /, ''), ms: it.ms })));
  PB.forEach(bk => { const w = bk.ms / total * 100; if (w <= 0) return; parts += `<span class="seg-b pausa" title="${esc(bk.label)} · ${fmtDur(bk.ms)}" style="--ph:${bk.color};--pg:${pauseGapOf(bk.color)};left:${off}%;width:${Math.max(.3, w)}%"></span>`; off += w; });
  if (rest > 1000 && off < 100) parts += `<span class="act-track" style="left:${off}%;width:${100 - off}%"></span>`;
  const chip = (it) => `<span class="act-chip${it.cli ? ' act-chip-cli' : ''}" style="--tb:${it.color}" data-tip="${esc(it.label + ' · ' + fmtDur(it.ms))}"><i></i>${it.cli ? `<span class="act-sig">${esc(it.cli)}</span>` : ''}${esc(it.cli ? it.nome : it.label)} <span class="faint">${fmtDur(it.ms)}</span></span>`;
  const pauseChips = PB.map(pauseBucketChip).join('');
  return `<div class="act-strip" style="height:30px">${parts}</div>
    <div class="act-chips">${projItems.map(chip).join('')}${pauseChips}</div>`;
}

/* Pausas agrupadas: WhatsApp (verde), Instagram (rosa) e todas as outras num chip cinza "Pausa +N". */
function pauseBucketsOf(items) {
  const B = { whatsapp: { label: 'WhatsApp Distração', color: PAUSE_HATCH.whatsapp, ms: 0 }, instagram: { label: 'Instagram', color: PAUSE_HATCH.instagram, ms: 0 }, other: { label: 'Pausa', color: '#A1A1AA', ms: 0, n: 0, detail: [] } };
  items.forEach(it => {
    const k = pauseKind(it.key); const b = (k === 'whatsapp' || k === 'instagram') ? B[k] : B.other;
    b.ms += it.ms;
    if (b === B.other) { b.n++; b.detail.push(`${it.label} · ${fmtDur(it.ms)}`); }
  });
  return ['whatsapp', 'instagram', 'other'].map(k => ({ kind: k, ...B[k] })).filter(b => b.ms > 0);
}
const pauseBucketChip = (b) => `<span class="act-chip act-chip-total" data-hl="pk:${b.kind}" style="--tb:${b.color}" data-tip="${esc((b.kind === 'whatsapp' && (b.detail || []).length ? 'Conversas que mais tomaram tempo\n' : '') + (b.detail || []).join('\n'))}"><i></i>${b.kind === 'other' ? `Pausa <span class="act-more">+${b.n}</span>` : esc(b.label)} <span class="faint">${fmtDur(b.ms)}</span></span>`;

/* Caixa "Relatório do Time Sheet". */
/* "Por projeto" começa fechado e só abre quando o Tulio pedir; a tela é redesenhada de tempos em tempos, então lembramos o que ele abriu. */
const REP_ABERTOS = new Set();
document.addEventListener('toggle', (e) => {
  const d = e.target; if (!d || !d.dataset || !d.dataset.rep) return;
  if (d.open) REP_ABERTOS.add(d.dataset.rep); else REP_ABERTOS.delete(d.dataset.rep);
}, true);

/* Aglomerado: uma barra por projeto e outra por tarefa, somando o tempo bruto do período (início ao fim, com pausas). */
function porProjetoHTML(es) {
  const proj = new Map(), tar = new Map();
  es.forEach(e => {
    const ep = entryPath(e); const bruto = entryBruIntervals(e).reduce((s, [a, b]) => s + (b - a), 0);
    if (!bruto) return;
    const pk = ep.project ? ep.project.name : 'Sem projeto';
    const cli = ep.project ? clientOf(ep.project) : null;
    const g = proj.get(pk) || { label: pk, ms: 0, color: hexOf((cli && cli.color) || (ep.project && agOfProject(ep.project)?.color) || 'gray') };   // cor herdada do cliente
    g.ms += bruto; proj.set(pk, g);
    const tk = ep.task ? `${pk} · ${ep.task.name}` : `${pk} · sem tarefa`;
    const t = tar.get(tk) || { label: tk, ms: 0, color: g.color }; t.ms += bruto; tar.set(tk, t);
  });
  const lista = (m) => [...m.values()].sort((a, b) => b.ms - a.ms).map(x => ({ key: x.label, label: x.label, v: x.ms, color: x.color }));
  const pl = lista(proj); if (!pl.length) return '';
  const total = pl.reduce((s, x) => s + x.v, 0);
  const tl = lista(tar);
  return `<details class="rep-det" data-rep="porprojeto"${REP_ABERTOS.has("porprojeto") ? " open" : ""} style="border-top:1px solid var(--line);padding-top:8px">
    <summary style="cursor:pointer;font-weight:600"><span class="lbl" style="display:inline">Por projeto (bruto do período)</span> <span class="mono small muted">${fmtDur(total)}</span></summary>
    <div class="stack" style="gap:6px;margin-top:10px">${stdBarsHTML(pl, fmtDur, total)}
      ${tl.length > 1 ? `<details class="rep-more"><summary class="small muted" style="cursor:pointer;padding:4px 0">Por tarefa (${tl.length})</summary><div style="margin-top:6px">${stdBarsHTML(tl, fmtDur, total)}</div></details>` : ''}
    </div></details>`;
}
function reportPanelHTML(day) {
  const p = db.setting('tsPeriod', 'dia');
  const v = db.setting('tsReportView', 'tudo');
  const [a, b] = tsPeriodRange(day, p);
  const days = [];
  for (let d = new Date(a); d <= b; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) days.push(new Date(d));
  const es = days.flatMap(d => entriesOn(d));
  const net = es.reduce((s, e) => s + entryMs(e), 0);
  const bruto = unionBrutoMs(es);

  // barras dos dias: no modo dia, a semana do dia; nos outros, os dias do período
  const ws = new Date(day); ws.setHours(0, 0, 0, 0); ws.setDate(ws.getDate() - ((ws.getDay() + 6) % 7));
  const chartDays = p === 'dia' ? [...Array(7)].map((_, i) => { const d = new Date(ws); d.setDate(d.getDate() + i); return d; }) : days;
  const chart = chartDays.map(d => ({ d, ms: entriesOn(d).reduce((s, e) => s + entryMs(e), 0) }));
  const chartSum = chart.reduce((s, x) => s + x.ms, 0);
  const maxW = Math.max(3600000, ...chart.map(x => x.ms));

  const pauses = new Map(), progs = new Map(), files = new Map(), types = new Map();
  es.forEach(e => {
    pauseGapsOf([e]).forEach(g => { const k = g.why || 'manual'; pauses.set(k, (pauses.get(k) || 0) + (new Date(g.e) - new Date(g.s))); });
    const tk = e.work_type_id || '_'; types.set(tk, (types.get(tk) || 0) + entryMs(e));
    actList(e.id).forEach(r => {
      if (/spotify/i.test(String(r.app || ''))) return; // música não entra no rastreio
      const ms = new Date(r.to) - new Date(r.from); if (!(ms > 0)) return;
      const tn = toolName(r); progs.set(tn, (progs.get(tn) || 0) + ms);
      const fk = `${r.app}|${r.doc || ''}`;
      const f = files.get(fk) || { label: r.doc ? `${r.doc} · ${shortProgram(r.app)}` : shortProgram(r.app), app: r.app, doc: r.doc || null, ms: 0 };
      f.ms += ms; files.set(fk, f);
    });
  });

  const items = (m, labelOf, colorOf) => [...m.entries()].map(([k, ms]) => ({ label: labelOf(k), ms, color: colorOf(k) })).sort((x, y) => y.ms - x.ms);
  const typeItems = items(types, k => { const w = db.get('tempo_work_types', k); return w?.name || 'Sem tipo'; }, k => hexOf(db.get('tempo_work_types', k)?.color || 'gray'));
  const pauseItems = items(pauses, pauseLabel, k => pauseHatch(k));
  const progItems = items(progs, k => shortProgram(k), k => toolColor(k));
  // arquivos sem nome próprio (só o programa), nomes iguais ao do programa e sites do Chrome já aparecem em "Programas e sites"
  const fileItems = [...files.values()].filter(f => f.doc && !f.app.toLowerCase().includes(f.doc.toLowerCase()) && !isChromeSite(f.app, f.doc))
    .sort((x, y) => y.ms - x.ms).map(f => ({ label: f.label, ms: f.ms, color: actColorMap()['a:' + `${f.app}|${f.doc || ''}`] || toolColor(toolAlias(f.app)) }));

  const section = (title, list) => {
    const total = list.reduce((s, i) => s + i.ms, 0);
    let body = '<div class="muted small">Nada neste período.</div>';
    if (list.length) {
      const max = Math.max(1, ...list.map(i => i.ms));
      const toItem = (i) => ({ key: i.label, label: i.label, v: i.ms, color: i.color });
      const head = stdBarsHTML(list.slice(0, 8).map(toItem), fmtDur, total);
      const more = list.length > 8 ? stdBarsHTML(list.slice(8).map(toItem), fmtDur, total) : '';
      body = `${head}${more ? `<details class="rep-more"><summary class="small muted" style="cursor:pointer;padding:4px 0">+${list.length - 8} outros (clique para ver todos)</summary><div style="margin-top:6px">${more}</div></details>` : ''}`;
    }
    return `<details class="rep-det" style="border-top:1px solid var(--line);padding-top:8px">
      <summary style="cursor:pointer;font-weight:600"><span class="lbl" style="display:inline">${title}</span> <span class="mono small muted" ${list.length ? `data-tip="${esc(`${title}\n${fmtDur(total)} em ${list.length} ${list.length === 1 ? 'item' : 'itens'}\nMaior: ${list[0].label} · ${fmtDur(list[0].ms)}`)}"` : ''}>${list.length ? fmtDur(total) : ''}</span></summary>
      <div class="stack" style="gap:6px;margin-top:10px">${body}</div>
    </details>`;
  };
  const sections = [];
  if (p === 'dia' && v === 'tudo') sections.push(section('Tipos de trabalho', typeItems));
  if (v === 'tudo' || v === 'pausas') sections.push(section('Pausas por motivo', pauseItems));
  if (v === 'tudo' || v === 'programas') sections.push(section('Programas e sites (Claude, GPT, Illustrator…)', progItems));
  if (v === 'tudo' || v === 'arquivos') sections.push(section('Arquivos e páginas', fileItems));

  const seg = (list, cur, attr, tips = {}) => `<div class="seg" style="display:flex;gap:6px;flex-wrap:wrap">${list.map(([k, l]) => `<button class="btn sm ${cur === k ? 'primary' : ''}" ${attr}="${k}"${tips[k] ? ` data-tip="${esc(tips[k])}"` : ''}>${l}</button>`).join('')}</div>`;
  const stripHTML = p === 'dia' ? (['tudo', 'projetos', 'tipos'].includes(v) ? dayStrip(es, day) : reportStrip(es, day, v)) : '';

  // semana (modo dia): sete botões com o total de cada dia; nos outros períodos, as barras dos dias como antes
  const metaH = Number(db.setting('metaDia', 6)) || 6;
  const dayTip = (x) => esc(`${WEEKDAYS[x.d.getDay()]} ${fmtDate(ymd(x.d))}\nTrabalho: ${fmtDur(x.ms)}\n${Math.round(x.ms / (metaH * 36e5) * 100)}% da meta do dia (${metaH} h)\nClique para abrir o dia`);
  const weekHTML = `<div class="rep-wk" aria-label="Semana">${chart.map(x => { const on = ymd(x.d) === S.tsDay; return `<button class="btn sm rep-wk-d${on ? ' primary' : ''}" data-act="ts-day" data-day="${ymd(x.d)}" data-tip="${dayTip(x)}"><span>${WEEKDAYS[x.d.getDay()]}</span><b>${x.ms > 0 ? fmtDur(x.ms) : '–'}</b></button>`; }).join('')}</div>`;
  const chartHTML = () => `<div class="stack" style="gap:6px">
      <div class="row between"><span class="lbl">Dias do período</span><span class="mono small" data-tip="${esc(`Total ${fmtDur(chartSum)}\nTrabalho somado dos dias mostrados.\nMédia por dia com registro: ${fmtDur(chartSum / Math.max(1, chart.filter(x => x.ms > 0).length))}`)}">${fmtDur(chartSum)}</span></div>
      <div style="display:grid;grid-template-columns:repeat(${chart.length},1fr);gap:${chart.length > 8 ? 3 : 6}px;align-items:end;height:70px">
        ${chart.map(x => `<button data-act="ts-day" data-day="${ymd(x.d)}" data-agg-day="${ymd(x.d)}" data-tip="${dayTip(x)}" style="border:0;background:none;padding:0;min-width:0;display:flex;flex-direction:column;align-items:stretch;justify-content:flex-end;height:100%;gap:4px"><span style="display:block;height:${Math.max(3, x.ms / maxW * 46)}px;border-radius:3px;background:${ymd(x.d) === S.tsDay ? 'var(--accent)' : 'var(--surface-3)'}"></span><span class="small ${ymd(x.d) === S.tsDay ? '' : 'faint'}" style="text-align:center;font-size:11px">${chart.length <= 7 ? WEEKDAYS[x.d.getDay()] : x.d.getDate()}</span></button>`).join('')}
      </div>
      <div class="ts-agg-box" id="ts-agg-box" data-agg-cur="${ymd(day)}">${dayAggHTML(day)}</div>
      <div hidden id="ts-agg-store-html">${chart.map(x => `<span data-store="${ymd(x.d)}">${dayAggHTML(x.d)}</span>`).join('')}</div>
    </div>`;

  // abas Projetos, Tipos, Pausas, Programas, Arquivos: rosca + lista
  let abaHTML = '';
  if (v === 'tudo') abaHTML = `<div class="stack" style="gap:6px">${sections.join('')}</div>${porProjetoHTML(es)}`;
  else {
    let list, cLbl, cVal, cSub = '';
    if (v === 'projetos') {
      const proj = new Map();
      es.forEach(e => { const k = e.project_id || '_'; proj.set(k, (proj.get(k) || 0) + entryMs(e)); });
      list = [...proj.entries()].map(([k, ms]) => {
        const pr = db.get('tempo_projects', k); const c = pr ? clientOf(pr) : null;
        return { label: pr?.name || 'Sem projeto', sub: c ? c.name : '', ms, color: hexOf((c && c.color) || (pr && agOfProject(pr)?.color) || 'gray') };
      }).sort((x, y) => y.ms - x.ms);
      pauseBucketsOf([...pauses.entries()].map(([k, ms]) => ({ key: k, label: pauseLabel(k), ms }))).forEach(b => list.push({ label: b.label, sub: b.kind === 'other' && b.n > 1 ? `${b.n} motivos` : '', ms: b.ms, color: b.color, tipExtra: (b.detail || []).join('\n') }));
      cLbl = 'Bruto'; cVal = bruto; cSub = `trabalho ${fmtDur(net)}`;
    } else {
      list = { tipos: typeItems, pausas: pauseItems, programas: progItems, arquivos: fileItems }[v] || [];
      cLbl = (TS_VIEWS.find(x => x[0] === v) || [, ''])[1]; cVal = list.reduce((t, i) => t + i.ms, 0);
    }
    abaHTML = repAbaHTML(list, cLbl, cVal, cSub);
  }
  const pausaMs = Math.max(0, bruto - net);

  return `<div class="panel report-panel">
    <div class="panel-h">
      <h3>Relatório do Time Sheet</h3><span class="grow"></span>
      ${p === 'dia' ? `<button class="btn sm icon" data-act="ts-shift" data-d="-1" aria-label="Dia anterior" data-tip="Dia anterior">${icon('chevL')}</button>` : ''}
      <span class="small muted" data-tip="Período mostrado">${fmtDate(ymd(a))}${ymd(a) !== ymd(b) ? ' a ' + fmtDate(ymd(b)) : ''}</span>
      ${p === 'dia' ? `<button class="btn sm icon" data-act="ts-shift" data-d="1" aria-label="Próximo dia" data-tip="Próximo dia">${icon('chevR')}</button>` : ''}
    </div>
    <div class="panel-b stack" style="gap:16px">
      <div class="row" style="flex-wrap:wrap;gap:8px">${seg(TS_PERIODS, p, 'data-tsp')}</div>
      <div class="rep-hero">
        <div data-tip="Trabalho do período (líquido, sem pausas)"><div class="rep-hl">Trabalho</div><div class="rep-big mono" ${p === 'dia' ? `data-tick-day="${S.tsDay}"` : ''}>${fmtDur(net)}</div></div>
        <div class="rep-sub">
          <div data-tip="${esc(`Bruto ${fmtDur(bruto)}\nDo início ao fim das sessões, sem contar duas vezes o mesmo horário. Inclui as pausas.`)}"><div class="rep-hl">Bruto</div><b class="mono">${fmtDur(bruto)}</b></div>
          <div data-tip="${esc(`Pausas ${fmtDur(pausaMs)} · ${bruto > 0 ? Math.round(pausaMs / bruto * 100) : 0}% do bruto\nParado, tela bloqueada, Mac dormindo, WhatsApp e pausas manuais. Pausa nunca é trabalho.`)}"><div class="rep-hl">Pausas</div><b class="mono">${fmtDur(pausaMs)}</b></div>
        </div>
      </div>
      ${p === 'dia' ? weekHTML : chartHTML()}
      ${stripHTML}
      <div class="stack" style="gap:12px">${seg(TS_VIEWS, v, 'data-tsv', TS_VIEW_TIP)}${abaHTML}</div>
    </div>
  </div>`;
}

/* Rosca + lista de uma aba do relatório. A rosca mostra a parte de cada item; no centro, o total da aba. */
function repAbaHTML(list, cLbl, cVal, cSub) {
  const rows = list.filter(i => i.ms > 0);
  if (!rows.length) return '<div class="muted small">Nada neste período.</div>';
  const tot = rows.reduce((s, i) => s + i.ms, 0);
  const R = 80, C = 2 * Math.PI * R; let off = 0;
  const colOf = (i) => corGraf(i.color) || GRAF_CORES[0];
  const tipOf = (i) => esc(`${i.label}${i.sub ? ' · ' + i.sub : ''}\n${fmtDur(i.ms)} · ${hkPct(i.ms, tot)}${i.tipExtra ? '\n' + i.tipExtra : ''}`);
  const arcs = rows.map(i => { const len = i.ms / tot * C; const a = `<circle cx="108" cy="108" r="${R}" fill="none" stroke="${colOf(i)}" stroke-width="26" stroke-dasharray="${len.toFixed(2)} ${(C - len).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" data-tip="${tipOf(i)}"></circle>`; off += len; return a; }).join('');
  const li = (i) => `<div class="rep-li" data-tip="${tipOf(i)}"><i style="background:${colOf(i)}"></i><span class="rep-n"><span>${esc(i.label)}</span>${i.sub ? `<small>${esc(i.sub)}</small>` : ''}</span><b class="mono">${fmtDur(i.ms)}</b><span class="faint mono">${hkPct(i.ms, tot)}</span></div>`;
  const top = rows.slice(0, 8), more = rows.slice(8);
  return `<div class="rep-aba">
    <div class="rep-ring"><svg viewBox="0 0 216 216" role="img" aria-label="${esc(cLbl + ' ' + fmtDur(cVal))}"><circle cx="108" cy="108" r="${R}" fill="none" stroke="var(--surface-2)" stroke-width="26"></circle><g transform="rotate(-90 108 108)">${arcs}</g></svg>
      <div class="rep-ring-c"><span class="rep-hl">${esc(cLbl)}</span><b class="mono">${fmtDur(cVal)}</b>${cSub ? `<small>${esc(cSub)}</small>` : ''}</div></div>
    <div class="rep-list">${top.map(li).join('')}${more.length ? `<details class="rep-more"><summary class="small muted" style="cursor:pointer;padding:6px 0">+${more.length} outros (clique para ver todos)</summary>${more.map(li).join('')}</details>` : ''}</div>
  </div>`;
}

/* Troca o período ou o filtro: ficam salvos (db.setting 'tsPeriod' e 'tsReportView') e a tela é redesenhada. */
document.addEventListener('click', (ev) => {
  const p = ev.target.closest?.('[data-tsp]');
  if (p) { db.setSetting('tsPeriod', p.dataset.tsp); db.emit(); return; }
  const v = ev.target.closest?.('[data-tsv]');
  if (v) { db.setSetting('tsReportView', v.dataset.tsv); db.emit(); }
});

/* Passar o mouse (ou tocar) num dia mostra a faixa agregada dele logo abaixo do gráfico. */
document.addEventListener('mouseover', (e) => {
  const b = e.target.closest?.('[data-agg-day]'); if (!b) return;
  const box = document.getElementById('ts-agg-box'); if (!box || box.dataset.aggCur === b.dataset.aggDay) return;
  const src = document.querySelector(`#ts-agg-store-html [data-store="${b.dataset.aggDay}"]`); if (!src) return;
  box.innerHTML = src.innerHTML; box.dataset.aggCur = b.dataset.aggDay;
});
