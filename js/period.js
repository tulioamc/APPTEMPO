/* Relatório do Time Sheet (caixa principal da tela inicial): o dia de hoje e o resumo de semana, 15 dias ou mês
   no mesmo painel. Abas: Tudo (projetos e pausas), Projetos (só os registrados), Tipos, Pausas, Programas e Arquivos (rosca + lista). Arrastar sobre a linha do tempo faz zoom. */

const TS_PERIODS = [['dia', 'Dia'], ['semana', 'Semana'], ['q15', '15 dias'], ['mes', 'Mês'], ['ano', 'Ano']];
/* Períodos da janela do botão Período (antes "+"): 3 meses e 6 meses terminam no dia aberto, Ano é o ano do dia aberto, "custom" é de um dia a outro. */
const TS_PERIODS_MAIS = [['m3', '3 meses'], ['m6', '6 meses'], ['ano', 'Ano']];
/* Períodos longos: as barras somam por semana ou por mês (de um dia a outro: dias até 31 dias, semanas até 200, depois meses). */
const tsBucket = (p, a, b) => { if (p === 'm3' || p === 'm6') return 'semana'; if (p === 'ano') return 'mes'; if (p !== 'custom') return null; const n = Math.round((b - a) / 864e5) + 1; return n <= 31 ? null : n <= 200 ? 'semana' : 'mes'; };
const TS_VIEWS = [['tudo', 'Tudo'], ['projetos', 'Projetos'], ['tipos', 'Tipos'], ['pausas', 'Pausas'], ['programas', 'Programas'], ['arquivos', 'Arquivos']];
const TS_VIEW_TIP = { tudo: 'Tudo: o bruto do período dividido entre projetos (inclusive sem projeto) e pausas', projetos: 'Só os projetos registrados', tipos: 'Divisão do tempo por tipo de trabalho', pausas: 'Divisão das pausas por motivo; a linha do dia mostra só as pausas', programas: 'Divisão do tempo por programa ou site; a linha do dia mostra só os programas', arquivos: 'Divisão do tempo por arquivo ou página; a linha do dia mostra só os arquivos' };
const PAUSE_LABEL = { mac: 'Ocioso (mouse e teclado)', sono: 'Computador fechado / dormiu', suspenso: 'Página parada', ocioso: 'Ociosidade (navegador)', app: 'WhatsApp / Telegram', WhatsApp: 'WhatsApp Distração', manual: 'Intervalo manual' };
const pauseLabel = (k) => PAUSE_LABEL[k] || k;

/* Início e fim (inclusive) do período que contém o dia. */
function tsPeriodRange(day, p) {
  const d0 = new Date(day); d0.setHours(0, 0, 0, 0);
  if (p === 'semana') { const s = new Date(d0); s.setDate(s.getDate() - ((s.getDay() + 6) % 7)); return [s, new Date(s.getFullYear(), s.getMonth(), s.getDate() + 6)]; }
  if (p === 'q15') return [new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() - 14), d0];
  if (p === 'mes') return [new Date(d0.getFullYear(), d0.getMonth(), 1), new Date(d0.getFullYear(), d0.getMonth() + 1, 0)];
  if (p === 'm3' || p === 'm6') return [new Date(d0.getFullYear(), d0.getMonth() - (p === 'm3' ? 3 : 6), d0.getDate() + 1), d0];
  if (p === 'ano') return [new Date(d0.getFullYear(), 0, 1), new Date(d0.getFullYear(), 11, 31)];
  if (p === 'custom') {
    const f = parseYmd(db.setting('tsFrom', ymd(d0))), t = parseYmd(db.setting('tsTo', ymd(d0)));
    return f <= t ? [f, t] : [t, f];
  }
  return [d0, d0];
}

/* Faixa do dia nos modos pausas, programas ou arquivos (a visão "tudo" é a faixa de sessões, em dayStrip).
   Tem o mesmo formato e o mesmo arrastar para zoom da faixa principal. */
function reportStrip(entries, day, mode) {
  const [h0, h1] = stripWindow(entries, day); const span = (h1 - h0) * 3600000;
  const base = new Date(day); base.setHours(h0, 0, 0, 0);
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
  return `<div class="day-strip" data-report="1" data-t0="${base.getTime()}" data-span="${span}" data-ents="${entries.map(e => e.id).join(',')}" aria-label="Linha do tempo do dia">${bars}${nowNeedleHTML(base, span)}</div>${dayAxisHTML(h0, h1)}`;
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
  projItems.forEach(it => { const w = it.ms / total * 100; if (w <= 0) return; parts += `<span class="seg-b act-b" data-tip="${esc(it.label)} · ${fmtDur(it.ms)}" style="--tb:${it.color};left:${off}%;width:${Math.max(.3, w)}%"></span>`; off += w; });
  const pauseItems = [...pz.entries()].sort((a, b) => b[1] - a[1]).map(([k, ms]) => ({ label: 'Pausa · ' + pauseLabel(k), ms, color: pauseHatch(k), key: k }));
  const PB = pauseBucketsOf(pauseItems.map(it => ({ key: it.key, label: it.label.replace(/^Pausa · /, ''), ms: it.ms })));
  PB.forEach(bk => { const w = bk.ms / total * 100; if (w <= 0) return; parts += `<span class="seg-b pausa" data-tip="${esc(bk.label)} · ${fmtDur(bk.ms)}" style="--ph:${bk.color};--pg:${pauseGapOf(bk.color)};left:${off}%;width:${Math.max(.3, w)}%"></span>`; off += w; });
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

/* Seletor do topo da caixa: Relatório (como era) ou Resumo do dia. Fica salvo em 'tsModo'. */
/* V3.05.57 (Tulio 23/12): um só seletor de dia no Time Sheet (Relatório, Resumo do dia e lista de sessões): ‹ 23/12 ›, sem o ano
   (o ano só aparece quando não é o atual). O campo de data fica por cima do texto, transparente: tocar na data abre o calendário. */
const diaSemAno = (d) => (String(d).slice(0, 4) === String(new Date().getFullYear()) ? fmtDateShort(d) : fmtDate(d));
const diaNavHTML = (dia, id = '') => `<div class="seg dia-nav" role="group" aria-label="Dia mostrado"><button type="button" class="dia-nav-b" data-act="ts-shift" data-d="-1" aria-label="Dia anterior" data-tip="Dia anterior">${icon('chevL')}</button><label class="dia-nav-d" data-tip="Escolher o dia"><span>${diaSemAno(dia)}</span><input type="date"${id ? ` id="${id}"` : ''} value="${dia}" data-on="ts-date" aria-label="Escolher o dia"></label><button type="button" class="dia-nav-b" data-act="ts-shift" data-d="1" aria-label="Próximo dia" data-tip="Próximo dia">${icon('chevR')}</button></div>`;
const horaCurta = (ms) => { const m = Math.round(ms / 6e4); return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; };
const repModoSeg = (cur) => `<div class="seg rep-modo">${[['relatorio', 'Relatório', 'Gráficos e listas do período: projetos, tipos, pausas, programas e arquivos'], ['resumo', 'Resumo', 'O dia escolhido em poucas linhas: trabalho, projetos, tarefas, to-dos e compromissos']].map(([k, l, tp]) => `<button type="button" class="btn sm ${cur === k ? 'primary' : ''}" data-act="ts-modo" data-modo="${k}" data-tip="${esc(tp)}">${l}</button>`).join('')}</div>`;
ACTIONS['ts-modo'] = (el) => { db.setSetting('tsModo', el.dataset.modo === 'resumo' ? 'resumo' : 'relatorio'); db.emit(); };

/* check do Resumo do dia: to-do = conclui o to-do de verdade; job planejado = pergunta se conclui a tarefa; o resto = "visto" do dia */
function resumoMarcar(dia, k, v) { const m = { ...db.setting('resumoChecks', {}) }; const d = { ...(m[dia] || {}) }; if (v) d[k] = true; else delete d[k]; m[dia] = d; db.setSetting('resumoChecks', m); }
ACTIONS['resumo-chk'] = async (el) => {
  const k = el.dataset.k, dia = el.dataset.dia, v = el.checked; const [tipo, a] = k.split('|');
  if (tipo === 't') { const n = db.get('tempo_notices', a); if (n && (n.status === 'done') !== v) ACTIONS['todo-toggle']({ dataset: { id: a } }); return; }
  resumoMarcar(dia, k, v);
  if (tipo === 'b' && v && a) {
    const t = db.get('tempo_tasks', a);
    if (t && statusCat(t.status_id) !== 'done') {
      const ok = await confirmBox({ title: 'Marcar a tarefa como concluída?', body: `<b>${esc(t.name)}</b> vai para “Concluído”.`, ok: 'Sim, concluir', no: 'Só marcar no resumo' });
      if (ok) { const fim = statuses('work').find(x => x.category === 'done'); if (fim) { setTaskStatus(t, fim.id); toast('Tarefa concluída'); } }
    }
  }
  db.emit();
};
ACTIONS['resumo-det'] = (el) => {
  const k = el.dataset.k, dia = el.dataset.dia; const [tipo, a, b2, c2] = k.split('|');
  const hora = (h) => `${String(Math.floor(h + 1e-9)).padStart(2, '0')}:${String(Math.round(((h + 1e-9) % 1) * 60)).padStart(2, '0')}`;
  const li = []; let titulo = 'Detalhes';
  if (tipo === 'b') {
    const t = a && db.get('tempo_tasks', a), pr = db.get('tempo_projects', b2); titulo = t ? t.name : (pr?.name || 'Bloco');
    li.push(['Horário', `${hora(Number(c2))}`], ['Projeto', pr?.name || '—']);
    if (t) { li.push(['Status', statusName(t.status_id)]); if (t.deadline) li.push(['Prazo', fmtDate(t.deadline)]); if (t.notes) li.push(['Notas', t.notes]); }
  } else if (tipo === 't') {
    const n = db.get('tempo_notices', a); if (!n) return; titulo = n.title; const d = n.data || {};
    li.push(['Quando', d.due ? `${fmtDate(d.due.split('T')[0])}${typeof todoSemHora === 'function' && todoSemHora(d) ? '' : ' · ' + d.due.split('T')[1]}` : '—'], ['Situação', n.status === 'done' ? 'Feito' : 'A fazer']);
    if (d.est) li.push(['Estimativa', (typeof todoDurFmt === 'function' ? todoDurFmt(d.est) : fmtH(d.est * 6e4))]); if (n.body) li.push(['Nota', n.body]);
  } else if (tipo === 'c') {
    const e = (typeof planoEventos === 'function' ? planoEventos(dia) : []).find(x => String(x.id) === a); if (!e) return; titulo = e.titulo;
    li.push(['Horário', e.diaTodo ? 'Dia todo' : `${hora(e.ini)}–${hora(e.fim)}`], ['Origem', e.origem === 'google' ? 'Google Agenda' + (e.agenda ? ' · ' + e.agenda : '') : 'Compromisso']);
  } else if (tipo === 'e') {
    const pr = db.get('tempo_projects', a); const x = (typeof projEntregas === 'function' ? projEntregas(a) : []).filter(e => e.dia === dia)[Number(b2)]; titulo = x?.nome || 'Entrega';
    li.push(['Projeto', pr?.name || '—'], ['Hora', x?.hora || 'no dia']);
  } else if (tipo === 'p') {
    const t = db.get('tempo_tasks', a); if (!t) return; titulo = t.name; li.push(['Projeto', db.get('tempo_projects', t.project_id)?.name || '—'], ['Prazo', fmtDate(t.deadline) + (t.deadline_time ? ' · ' + t.deadline_time : '')], ['Status', statusName(t.status_id)]);
  }
  openLayer({ html: `<div class="dh"><h2>${esc(titulo)}</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar" data-tip="Fechar">${icon('x')}</button></div><div class="db stack" style="gap:8px">${li.map(([l, v]) => `<div class="rep-li rs-li"><span class="lbl" style="min-width:96px">${esc(l)}</span><span class="grow">${esc(String(v))}</span></div>`).join('')}</div>` });
};

/* Resumo do dia = só o PLANEJADO do dia aberto (nada de gráficos nem do que foi registrado: isso é o Relatório).
   De manhã: o que há para fazer (blocos do plano, to-dos, compromissos, entregas). À noite: o que faltou. */
function resumoDiaPanelHTML(day) {
  const dia = ymd(day), hoje = ymd(new Date());
  const agoraH = new Date().getHours() + new Date().getMinutes() / 60;
  let porDia = {}; try { porDia = typeof planejar === 'function' ? planejar(planoProjetos(), new Date(), 100).porDia : {}; } catch (e) { console.warn('resumo do dia', e); }
  const hora = (h) => `${String(Math.floor(h + 1e-9)).padStart(2, '0')}:${String(Math.round(((h + 1e-9) % 1) * 60)).padStart(2, '0')}`;
  const dur = (h) => fmtDur(Math.round(h * 36e5));
  // blocos planejados: hoje e futuro vêm do plano; dia passado, da foto da manhã daquele dia
  const fotos = typeof planoFotos === 'function' ? planoFotos() : {};
  const brutos = dia < hoje ? (fotos[dia] || []) : (porDia[dia]?.blocos || []);
  const feitos = typeof planoFeitosDoDia === 'function' && dia <= hoje ? planoFeitosDoDia(dia) : [];
  const cumprido = (b) => feitos.filter(f => f.pid === b.pid).reduce((t, f) => t + Math.max(0, Math.min(f.fim, b.fim) - Math.max(f.ini, b.ini)), 0);
  const blocos = [...brutos].sort((x, y) => x.ini - y.ini).map(b => {
    const passou = dia < hoje || (dia === hoje && b.fim <= agoraH);
    const ok = dia <= hoje && cumprido(b) >= (b.fim - b.ini) * 0.5;
    return { ...b, estado: ok ? 'feito' : passou ? 'faltou' : 'falta' };
  });
  const nomeBloco = (b) => { const t = b.tid && db.get('tempo_tasks', b.tid); const pr = db.get('tempo_projects', b.pid); return t ? t.name : (pr?.name || 'Bloco'); };
  const chipProj = (pid) => { const pr = db.get('tempo_projects', pid); if (!pr) return ''; const c = clientOf(pr); const cor = corGraf(hexOf((c && c.color) || agOfProject(pr)?.color || 'gray')) || GRAF_CORES[0];
    return `<span class="act-chip${c ? ' act-chip-cli' : ''}" style="--tb:${cor}"><i></i>${c ? `<span class="act-sig">${esc(c.name)}</span>` : ''}${esc(pr.name)}</span>`; };
  const tag = (e) => `<span class="small ${e === 'faltou' ? '' : 'muted'}" style="${e === 'faltou' ? 'font-weight:600' : ''}">${e === 'feito' ? 'feito' : e === 'faltou' ? 'faltou' : 'a fazer'}</span>`;
  const checks = db.setting('resumoChecks', {})[dia] || {};
  // cada linha: check ao lado + clique na linha abre os detalhes
  const linha = (k, marcado, a, b, c = '') => `<div class="rep-li rs-li" data-act="resumo-det" data-dia="${dia}" data-k="${esc(k)}" style="cursor:pointer"><input type="checkbox" data-act="resumo-chk" data-dia="${dia}" data-k="${esc(k)}" ${marcado ? 'checked' : ''} aria-label="Marcar como feito" data-tip="Marcar como feito"><span class="mono small muted" style="min-width:96px">${a}</span><span class="grow">${b}</span>${c}</div>`;
  // to-dos, compromissos e entregas
  const evs = typeof planoEventos === 'function' ? planoEventos(dia) : [];
  const todos = evs.filter(e => e.origem === 'todo').sort((x, y) => (x.diaTodo ? -1 : 0) - (y.diaTodo ? -1 : 0) || x.ini - y.ini);
  const comp = evs.filter(e => e.origem !== 'todo' && e.origem !== 'desloc').sort((x, y) => x.ini - y.ini);
  const entregas = projects().filter(p => !p.archived && ['todo', 'active'].includes(statusCat(p.status_id))).flatMap(p => (typeof projEntregas === 'function' ? projEntregas(p.id) : []).filter(e => e.dia === dia).map(e => ({ p, e })));
  const prazos = db.all('tempo_tasks').filter(t => t.deadline === dia && !t.parent_id && !['done', 'cancelled'].includes(statusCat(t.status_id)));
  const todoEstado = (e) => (e.feito ? 'feito' : dia < hoje || (dia === hoje && !e.diaTodo && e.fim <= agoraH) ? 'faltou' : 'falta');
  const totalH = blocos.reduce((t, b) => t + (b.fim - b.ini), 0);
  const faltouB = blocos.filter(b => b.estado === 'faltou'), faltouT = todos.filter(e => todoEstado(e) === 'faltou');
  const faltouH = faltouB.reduce((t, b) => t + (b.fim - b.ini), 0);
  const frase = [
    blocos.length ? `${dur(totalH)} planejadas em ${blocos.length} ${blocos.length === 1 ? 'bloco' : 'blocos'}` : 'Nenhum bloco de trabalho planejado',
    todos.length ? `${todos.length} ${todos.length === 1 ? 'to-do' : 'to-dos'}` : '', comp.length ? `${comp.length} ${comp.length === 1 ? 'compromisso' : 'compromissos'}` : '',
    entregas.length + prazos.length ? `${entregas.length + prazos.length} ${entregas.length + prazos.length === 1 ? 'entrega' : 'entregas'}` : ''].filter(Boolean).join(' · ') + '.';
  const faltou = (dia <= hoje && (faltouB.length || faltouT.length))
    ? `Faltou: ${[faltouB.length ? `${faltouB.length} ${faltouB.length === 1 ? 'bloco' : 'blocos'} (${dur(faltouH)})` : '', faltouT.length ? `${faltouT.length} ${faltouT.length === 1 ? 'to-do' : 'to-dos'}` : ''].filter(Boolean).join(' e ')}.`
    : (dia <= hoje && (blocos.some(b => b.estado !== 'falta') || todos.length) ? 'Nada ficou faltando do que já passou do horário.' : '');
  const bloco = (titulo, corpo) => `<div class="stack" style="gap:6px"><span class="lbl">${titulo}</span><div class="rep-list">${corpo}</div></div>`;
  const vazio = !blocos.length && !todos.length && !comp.length && !entregas.length && !prazos.length;
  return `<div class="panel report-panel">
    <div class="panel-h">
      ${repModoSeg('resumo')}<span class="grow"></span>
      ${diaNavHTML(dia)}
    </div>
    <div class="panel-b stack" style="gap:16px">
      <div class="stack" style="gap:4px"><div data-tip="Só o que estava planejado para este dia. O que foi registrado fica no Relatório.">${esc(frase)}</div>${faltou ? `<div class="small" style="font-weight:600">${esc(faltou)}</div>` : ''}</div>
      ${vazio ? '<div class="muted small">Nada planejado para este dia.</div>' : ''}
      ${blocos.length ? bloco('Para fazer', blocos.map(b => { const k = `b|${b.tid || ''}|${b.pid}|${b.ini}`; const t = b.tid && db.get('tempo_tasks', b.tid); return linha(k, !!checks[k] || (t && statusCat(t.status_id) === 'done'), `${hora(b.ini)}–${hora(b.fim)}`, `${chipProj(b.pid)} <span>${esc(nomeBloco(b))}</span>`, dia <= hoje ? tag(b.estado) : `<span class="mono small muted">${dur(b.fim - b.ini)}</span>`); }).join('')) : ''}
      ${todos.length ? bloco('To-dos', todos.map(e => linha('t|' + e.id, e.feito, e.diaTodo ? 'sem hora' : `${hora(e.ini)}–${hora(e.fim)}`, `<span${e.feito ? ' class="muted" style="text-decoration:line-through"' : ''}>${esc(e.titulo)}</span>`, dia <= hoje ? tag(todoEstado(e)) : '')).join('')) : ''}
      ${comp.length ? bloco('Compromissos', comp.map(e => { const k = 'c|' + e.id; return linha(k, !!checks[k], e.diaTodo ? 'dia todo' : `${hora(e.ini)}–${hora(e.fim)}`, `<span${checks[k] ? ' class="muted" style="text-decoration:line-through"' : ''}>${esc(e.titulo)}</span>`); }).join('')) : ''}
      ${(entregas.length || prazos.length) ? bloco('Entregas', [...entregas.map((x, n) => { const k = `e|${x.p.id}|${n}`; return linha(k, !!checks[k], x.e.hora || 'no dia', `${chipProj(x.p.id)} <span>${esc(x.e.nome || 'Entrega')}</span>`); }), ...prazos.map(t => { const k = 'p|' + t.id; return linha(k, !!checks[k], t.deadline_time || 'no dia', `${chipProj(t.project_id)} <span>${esc(t.name)}</span>`); })].join('')) : ''}
    </div>
  </div>`;
}

/* Caixa "Relatório do Time Sheet". */
function reportPanelHTML(day) {
  if (db.setting('tsModo', 'relatorio') === 'resumo') return resumoDiaPanelHTML(day);
  const p = db.setting('tsPeriod', 'dia');
  const v = db.setting('tsReportView', 'tudo');
  const [a, b] = tsPeriodRange(day, p);
  const days = [];
  for (let d = new Date(a); d <= b; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) days.push(new Date(d));
  const msOf = (en) => en.reduce((t, e) => t + entryMs(e), 0);
  const dayList = days.map(d => { const en = entriesOn(d); return { d, en, ms: msOf(en) }; });
  const es = dayList.flatMap(x => x.en);
  const net = msOf(es);
  const bruto = unionBrutoMs(es);

  // barras: no modo dia, a semana do dia; nos períodos longos, uma barra por semana ou por mês; nos outros, os dias do período
  const ws = new Date(day); ws.setHours(0, 0, 0, 0); ws.setDate(ws.getDate() - ((ws.getDay() + 6) % 7));
  const bucket = tsBucket(p, a, b);
  let chart;
  if (p === 'dia') chart = [...Array(7)].map((_, i) => { const d = new Date(ws); d.setDate(d.getDate() + i); return { d, ms: msOf(entriesOn(d)) }; });
  else if (bucket) {
    const groups = new Map();
    dayList.forEach(x => {
      const k = bucket === 'mes' ? `${x.d.getFullYear()}-${x.d.getMonth()}` : ymd(new Date(x.d.getFullYear(), x.d.getMonth(), x.d.getDate() - ((x.d.getDay() + 6) % 7)));
      const g = groups.get(k) || { d: x.d, to: x.d, ms: 0 }; g.to = x.d; g.ms += x.ms; groups.set(k, g);
    });
    chart = [...groups.values()].map(g => ({ ...g, bucket, label: bucket === 'mes' ? g.d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '') : String(g.d.getDate()), tip: bucket === 'mes' ? g.d.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }) : `Semana de ${fmtDate(ymd(g.d))} a ${fmtDate(ymd(g.to))}` }));
  } else chart = dayList.map(x => ({ d: x.d, ms: x.ms }));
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

  const perOutro = !TS_PERIODS.some(x => x[0] === p);   // 3 meses, 6 meses ou de um dia a outro: quem fica aceso é o botão Período
  const perDica = p === 'custom' ? `${fmtDate(ymd(a))} a ${fmtDate(ymd(b))}. Clique para trocar` : 'Escolher outro período: 3 meses, 6 meses ou de um dia a outro';
  const perBarra = perSeg([...TS_PERIODS.map(([k, nome]) => ({ k, nome, on: p === k, attrs: `data-tsp="${k}"` })),
    { k: 'custom', nome: (perOutro && TS_PERIODS_MAIS.find(x => x[0] === p) || [0, 'Período'])[1], on: perOutro, attrs: `data-act="ts-periodo-mais" data-tip="${esc(perDica)}"` }], 'Período do relatório', 'per-ts');
  const tipos = gtTipos(p, days.length, bucket), tipo = gtAtual(p, tipos), classico = tipo === 'rosca';   // graficos-tempo.js
  const stripHTML = !classico ? '' : p === 'dia' ? (['tudo', 'projetos', 'tipos'].includes(v) ? dayStrip(es, day) : reportStrip(es, day, v)) : '';

  // semana (modo dia): sete botões com o total de cada dia; nos outros períodos, as barras dos dias como antes
  const metaH = Number(db.setting('metaDia', 6)) || 6;
  const dayTip = (x) => esc(`${WEEKDAYS[x.d.getDay()]} ${fmtDate(ymd(x.d))}\nTrabalho: ${fmtDur(x.ms)}\n${Math.round(x.ms / (metaH * 36e5) * 100)}% da meta do dia (${fmtH(metaH * 36e5)})\nClique para abrir o dia`);
  const weekHTML = `<div class="rep-wk" aria-label="Semana">${chart.map(x => { const on = ymd(x.d) === S.tsDay; return `<button class="btn sm rep-wk-d${on ? ' primary' : ''}" data-act="ts-day" data-day="${ymd(x.d)}" data-tip="${dayTip(x)}"><span>${WEEKDAYS[x.d.getDay()]}</span><b>${x.ms > 0 ? horaCurta(x.ms) : '–'}</b></button>`; }).join('')}</div>`;
  const chartHTML = () => `<div class="stack" style="gap:6px">
      <div class="row between"><span class="lbl">${bucket === 'mes' ? 'Meses do período' : bucket ? 'Semanas do período' : 'Dias do período'}</span><span class="mono small" data-tip="${esc(`Total ${fmtDur(chartSum)}\nTrabalho somado ${bucket === 'mes' ? 'dos meses' : bucket ? 'das semanas' : 'dos dias'} mostrados.\nMédia por ${bucket === 'mes' ? 'mês' : bucket ? 'semana' : 'dia'} com registro: ${fmtDur(chartSum / Math.max(1, chart.filter(x => x.ms > 0).length))}`)}">${fmtDur(chartSum)}</span></div>
      <div style="display:grid;grid-template-columns:repeat(${chart.length},1fr);gap:${chart.length > 8 ? 3 : 6}px;align-items:end;height:70px">
        ${chart.map(x => `<button data-act="${bucket ? 'ts-bucket' : 'ts-day'}" data-day="${ymd(x.d)}" ${bucket ? `data-p="${bucket}"` : `data-agg-day="${ymd(x.d)}"`} data-tip="${bucket ? esc(`${x.tip}\nTrabalho: ${fmtDur(x.ms)}\nClique para abrir ${bucket === 'mes' ? 'o mês' : 'a semana'}`) : dayTip(x)}" style="border:0;background:none;padding:0;min-width:0;display:flex;flex-direction:column;align-items:stretch;justify-content:flex-end;height:100%;gap:4px"><span style="display:block;height:${Math.max(3, x.ms / maxW * 46)}px;border-radius:3px;background:${bucket || ymd(x.d) !== S.tsDay ? 'var(--surface-3)' : 'var(--accent)'}"></span><span class="small faint" style="text-align:center;font-size:11px">${x.label || (chart.length <= 7 ? WEEKDAYS[x.d.getDay()] : x.d.getDate())}</span></button>`).join('')}
      </div>
      ${bucket ? '' : `<div class="ts-agg-box" id="ts-agg-box" data-agg-cur="${ymd(day)}">${dayAggHTML(day)}</div>
      <div hidden id="ts-agg-store-html">${chart.map(x => `<span data-store="${ymd(x.d)}">${dayAggHTML(x.d)}</span>`).join('')}</div>`}
    </div>`;

  // abas Projetos, Tipos, Pausas, Programas, Arquivos: rosca + lista
  let abaHTML = '';
  const proj = new Map();
  es.forEach(e => { const k = e.project_id || '_'; proj.set(k, (proj.get(k) || 0) + entryMs(e)); });
  const projItems = [...proj.entries()].map(([k, ms]) => {
    const pr = db.get('tempo_projects', k); const c = pr ? clientOf(pr) : null;
    return { label: pr?.name || 'Sem projeto', cli: c ? c.name : '', registrado: !!pr, ms, color: hexOf((c && c.color) || (pr && agOfProject(pr)?.color) || 'gray') };
  }).sort((x, y) => y.ms - x.ms);
  let list, cLbl, cVal, cSub = '';
  if (v === 'tudo') {   // tudo: projetos (com "Sem projeto") e as pausas
    list = [...projItems];
    pauseBucketsOf([...pauses.entries()].map(([k, ms]) => ({ key: k, label: pauseLabel(k), ms }))).forEach(b => list.push({ label: b.label, more: b.kind === 'other' && b.n > 1 ? b.n : 0, ms: b.ms, color: b.color, tipExtra: (b.detail || []).join('\n') }));
    cLbl = 'Bruto'; cVal = bruto; cSub = `trabalho ${fmtDur(net)}`;
  } else {
    list = v === 'projetos' ? projItems.filter(i => i.registrado) : { tipos: typeItems, pausas: pauseItems, programas: progItems, arquivos: fileItems }[v] || [];
    cLbl = (TS_VIEWS.find(x => x[0] === v) || [, ''])[1]; cVal = list.reduce((t, i) => t + i.ms, 0);
  }
  abaHTML = classico ? repAbaHTML(list, cLbl, cVal, cSub) : gtCorpoHTML(tipo, { p, v, es, dayList, day, bucket });
  const pausaMs = Math.max(0, bruto - net);

  return `<div class="panel report-panel">
    <div class="panel-h">
      ${repModoSeg('relatorio')}<span class="grow"></span>
      ${p === 'dia' ? diaNavHTML(S.tsDay) : `<span class="seg dia-nav dia-nav-per" data-tip="Período mostrado">${p === 'ano' ? a.getFullYear() : `${diaSemAno(ymd(a))} a ${diaSemAno(ymd(b))}`}</span>`}
    </div>
    <div class="panel-b stack" style="gap:16px">
      <div class="row" style="flex-wrap:wrap;gap:8px;align-items:center">${perBarra}${gtSegHTML(tipos, tipo)}</div>
      <div class="rep-hero">
        <div data-tip="Trabalho do período (líquido, sem pausas)"><div class="rep-hl">Trabalho</div><div class="rep-big mono" ${p === 'dia' ? `data-tick-day="${S.tsDay}"` : ''}>${fmtDur(net)}</div></div>
        <div class="rep-sub">
          <div data-tip="${esc(`Bruto ${fmtDur(bruto)}\nDo início ao fim das sessões, sem contar duas vezes o mesmo horário. Inclui as pausas.`)}"><div class="rep-hl">Bruto</div><b class="mono">${fmtDur(bruto)}</b></div>
          <div data-tip="${esc(`Pausas ${fmtDur(pausaMs)} · ${bruto > 0 ? Math.round(pausaMs / bruto * 100) : 0}% do bruto\nParado, tela bloqueada, Mac dormindo, WhatsApp e pausas manuais. Pausa nunca é trabalho.`)}"><div class="rep-hl">Pausas</div><b class="mono">${fmtDur(pausaMs)}</b></div>
        </div>
      </div>
      ${p === 'dia' && S.tsDay === ymd(new Date()) ? metaDiaHTML(net, metaH) : ''}${p === 'dia' ? weekHTML : classico ? chartHTML() : ''}
      ${stripHTML}
      <div class="stack" style="gap:12px">${perSeg(TS_VIEWS.map(([k, nome]) => ({ k, nome, on: v === k, attrs: `data-tsv="${k}" data-tip="${esc(TS_VIEW_TIP[k])}"` })), 'O que o gráfico mostra', 'per-ts')}${abaHTML}</div>
    </div>
  </div>`;
}

/* V3.05.111: meta do dia de hoje, embaixo do trabalho. Anda sozinha e comemora uma vez por dia (js/animacoes-5.js). */
function metaDiaHTML(net, metaH) {
  const k = Math.min(1, net / (metaH * 36e5)), hoje = ymd(new Date()); let foi = ''; try { foi = localStorage.getItem('metaDiaFesta') || ''; } catch (e) { /* sem guarda */ }
  const ok = k >= 1 && foi === hoje, h = fmtDur(metaH * 36e5);
  return `<div class="rep-meta${ok ? ' ok' : ''}" data-meta-dia="${hoje}" data-tip="${esc(`Meta do dia: ${h}\nTrabalhado: ${fmtDur(net)} · ${Math.round(net / (metaH * 36e5) * 100)}%`)}"><div class="rep-meta-b"><i style="transform:scaleX(${k.toFixed(4)})"></i></div><span class="rep-meta-p">${ok && typeof A5_TIQUE === 'string' ? A5_TIQUE + 'Meta do dia' : 'Meta ' + h}</span></div>`;
}

/* Rosca + lista de uma aba do relatório. A rosca mostra a parte de cada item; no centro, o total da aba. */
function repAbaHTML(list, cLbl, cVal, cSub) {
  const rows = list.filter(i => i.ms > 0);
  if (!rows.length) return '<div class="muted small">Nada neste período.</div>';
  const tot = rows.reduce((s, i) => s + i.ms, 0);
  const R = 80, C = 2 * Math.PI * R; let off = 0;
  /* V3.04.83 (Tulio): itens com a mesma cor (ex.: projetos do mesmo cliente) ganham uma variação leve só no gráfico:
     cada repetição gira um pouco o tom (~3%) e muda de leve a luz e a saturação, para dar para separar na rosca. */
  const base = rows.map(i => corGraf(i.color) || GRAF_CORES[0]); const vistos = {};
  const cores = base.map(c => { const k = String(c).toLowerCase(); const n = vistos[k] = (vistos[k] ?? -1) + 1; return n ? corVariar(c, n) : c; });
  const colOf = (i) => cores[rows.indexOf(i)] || base[0];
  const tipOf = (i) => esc(`${i.cli ? '[' + i.cli + '] ' : ''}${i.label}\n${fmtDur(i.ms)} · ${hkPct(i.ms, tot)}${i.tipExtra ? '\n' + i.tipExtra : ''}`);
  const arcs = rows.map((i, ri) => { const len = i.ms / tot * C; const a = `<circle data-ri="${ri}" cx="108" cy="108" r="${R}" fill="none" stroke="${colOf(i)}" stroke-width="26" stroke-dasharray="${len.toFixed(2)} ${(C - len).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" data-tip="${tipOf(i)}"></circle>`; off += len; return a; }).join('');
  const chip = (i) => `<span class="act-chip${i.cli ? ' act-chip-cli' : ''}" style="--tb:${colOf(i)}"><i></i>${i.cli ? `<span class="act-sig">${esc(i.cli)}</span>` : ''}${esc(i.label)}${i.more ? ` <span class="act-more">+${i.more}</span>` : ''}</span>`;
  const li = (i) => `<div class="rep-li" data-ri="${rows.indexOf(i)}" data-tip="${tipOf(i)}">${chip(i)}<b class="mono">${fmtDur(i.ms)}</b><span class="faint mono">${hkPct(i.ms, tot)}</span></div>`;
  const top = rows.slice(0, 8), more = rows.slice(8);
  return `<div class="rep-aba">
    <div class="rep-ring"><svg viewBox="0 0 216 216" role="img" aria-label="${esc(cLbl + ' ' + fmtDur(cVal))}"><circle cx="108" cy="108" r="${R}" fill="none" stroke="var(--surface-2)" stroke-width="26"></circle><g transform="rotate(-90 108 108)">${arcs}</g></svg>
      <div class="rep-ring-c"><span class="rep-hl">${esc(cLbl)}</span><b class="mono">${fmtDur(cVal)}</b>${cSub ? `<small>${esc(cSub)}</small>` : ''}</div></div>
    <div class="rep-list">${top.map(li).join('')}${more.length ? `<details class="rep-more"><summary class="small muted" style="cursor:pointer;padding:6px 0">+${more.length} outros (clique para ver todos)</summary>${more.map(li).join('')}</details>` : ''}</div>
  </div>`;
}

/* Variação leve de uma cor (hex ou rgb): n = 1, 2, 3... alterna para os dois lados do tom, da luz e da saturação. */
function corVariar(cor, n) {
  let r, g, b; const m = String(cor).match(/^#?([0-9a-f]{6})$/i), m3 = String(cor).match(/^#([0-9a-f]{3})$/i), mr = String(cor).match(/rgba?\((\d+)[ ,]+(\d+)[ ,]+(\d+)/i);
  if (m) [r, g, b] = [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)); else if (m3) [r, g, b] = [...m3[1]].map(x => parseInt(x + x, 16)); else if (mr) [r, g, b] = [mr[1], mr[2], mr[3]].map(Number); else return cor;
  r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, sa = 0; const l = (mx + mn) / 2;
  if (mx !== mn) { const d = mx - mn; sa = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; }
  const lado = n % 2 ? 1 : -1, passo = Math.ceil(n / 2);
  const h2 = (h + lado * .03 * passo + 1) % 1, s2 = Math.min(1, Math.max(0, sa - .05 * passo)), l2 = Math.min(.9, Math.max(.15, l + lado * .04 * passo));
  const q = l2 < .5 ? l2 * (1 + s2) : l2 + s2 - l2 * s2, p = 2 * l2 - q;
  const f = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < .5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return '#' + [f(h2 + 1 / 3), f(h2), f(h2 - 1 / 3)].map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join('');
}
/* V3.04.83 (Tulio): passar o mouse num pedaço da rosca ou na legenda apaga os outros e destaca só esse. */
if (typeof document !== 'undefined') {
  document.addEventListener('mouseover', (ev) => {
    const it = ev.target.closest?.('.rep-aba [data-ri]'); const aba = ev.target.closest?.('.rep-aba');
    document.querySelectorAll('.rep-aba.rep-foco').forEach(a => { if (a !== aba || !it) { a.classList.remove('rep-foco'); a.querySelectorAll('.rep-on').forEach(x => x.classList.remove('rep-on')); } });
    if (!it || !aba) return;
    aba.querySelectorAll('.rep-on').forEach(x => x.classList.remove('rep-on'));
    aba.classList.add('rep-foco'); aba.querySelectorAll(`[data-ri="${it.dataset.ri}"]`).forEach(x => x.classList.add('rep-on'));
  });
}
/* Troca o período ou a aba: ficam salvos (db.setting 'tsPeriod' e 'tsReportView') e a tela é redesenhada. */
document.addEventListener('click', (ev) => {
  const p = ev.target.closest?.('[data-tsp]');
  if (p) { db.setSetting('tsPeriod', p.dataset.tsp); db.emit(); return; }
  const v = ev.target.closest?.('[data-tsv]');
  if (v) { db.setSetting('tsReportView', v.dataset.tsv); db.emit(); }
});

/* Botão Período: janela com 3 meses, 6 meses, ano ou de um dia a outro. */
ACTIONS['ts-periodo-mais'] = () => {
  const [a, b] = tsPeriodRange(parseYmd(S.tsDay), db.setting('tsPeriod', 'dia'));
  const l = openLayer({
    html: `<div class="dh"><h2>Período do relatório</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar" data-tip="Fechar">${icon('x')}</button></div>
    <div class="db stack" style="gap:16px">
      <div class="field"><label>Atalhos</label><div class="row" style="gap:6px;flex-wrap:wrap">${TS_PERIODS_MAIS.map(([k, t]) => `<button class="btn sm" data-pp="${k}" data-tip="${esc(k === 'ano' ? 'O ano do dia aberto' : `Os últimos ${k === 'm3' ? 3 : 6} meses, até o dia aberto`)}">${t}</button>`).join('')}</div></div>
      <div class="field"><label>De um dia a outro</label><div class="row" style="gap:8px;flex-wrap:wrap;align-items:center"><input type="date" class="input sm" id="ts-de" value="${ymd(a)}" aria-label="Dia inicial" data-tip="Primeiro dia do período"><span class="muted small">até</span><input type="date" class="input sm" id="ts-ate" value="${ymd(b)}" aria-label="Dia final" data-tip="Último dia do período"></div></div>
    </div>
    <div class="df"><button class="btn" data-pp="">Cancelar</button><button class="btn primary" data-pp="custom" data-tip="Mostrar o relatório do primeiro ao último dia escolhidos">Aplicar</button></div>`,
  });
  l.box.addEventListener('click', (e) => {
    const x = e.target.closest('[data-pp]'); if (!x) return;
    const k = x.dataset.pp;
    if (k === 'custom') {
      const de = l.box.querySelector('#ts-de').value, ate = l.box.querySelector('#ts-ate').value;
      if (!de || !ate) { toast('Escolha o dia inicial e o dia final'); return; }
      db.setSetting('tsFrom', de); db.setSetting('tsTo', ate);
    }
    if (k) db.setSetting('tsPeriod', k);
    l.close(); if (k) db.emit();
  });
};
/* Clicar numa barra de semana ou de mês abre aquela semana ou aquele mês. */
ACTIONS['ts-bucket'] = (el) => { db.setSetting('tsPeriod', el.dataset.p); S.tsDay = el.dataset.day; render(); };
document.addEventListener('click', (ev) => {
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
