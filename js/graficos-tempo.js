/* Relatório do Time Sheet: tipos de gráfico (Tulio 24/12). O seletor, só com ícones, fica ao lado dos períodos:
   - rosca   = o gráfico de sempre (faixa do dia, barras do período, rosca + lista). É o padrão.
   - linhas  = no dia, uma linha por projeto na régua de horas; até 16 dias, uma linha por dia; até 31 dias, calendário.
   - colunas = no dia, hora a hora; nos outros períodos, uma coluna por dia, semana ou mês, com a linha da meta.
   A escolha fica guardada por período (setting tsGrafico). As abas (Projetos, Tipos, Pausas…) valem nos três. */
const GT_DIAS_LINHA = 16, GT_DIAS_CAL = 31;
/* Tipos que existem para um período com n dias (períodos longos, somados por semana ou mês, não têm linhas). */
function gtTipos(p, nDias, bucket) {
  const linhas = p === 'dia' ? ['linhas', 'Uma linha por projeto, na régua de horas'] : bucket ? null
    : nDias <= GT_DIAS_LINHA ? ['linhas', 'Uma linha por dia: a que horas você trabalhou'] : ['calendario', 'Calendário: dias fortes, dias fracos e meta batida'];
  return [['rosca', 'Rosca e lista'], linhas, ['colunas', p === 'dia' ? 'Colunas: quanto cada hora rendeu' : `Colunas: quanto por ${bucket === 'mes' ? 'mês' : bucket ? 'semana' : 'dia, com a linha da meta'}`]].filter(Boolean);
}
function gtAtual(p, tipos) { const t = (db.setting('tsGrafico', {}) || {})[p]; return tipos.some(x => x[0] === t) ? t : 'rosca'; }
const gtSegHTML = (tipos, cur) => `<div class="seg per-seg per-ico" role="group" aria-label="Tipo de gráfico">${tipos.map(([k, dica]) => `<button type="button" class="per-b${cur === k ? ' on' : ''}" aria-pressed="${cur === k}" aria-label="${esc(dica)}" data-act="ts-grafico" data-v="${k}" data-tip="${esc(dica)}">${perIcon('g-' + k)}</button>`).join('')}</div>`;
ACTIONS['ts-grafico'] = (el) => { db.setSetting('tsGrafico', { ...(db.setting('tsGrafico', {}) || {}), [db.setting('tsPeriod', 'dia')]: el.dataset.v }); db.emit(); };

/* Itens de uma aba com os trechos de cada um: [{ key, nome, cli, cor, pausa, ms, iv: [[início, fim]] }], do maior para o menor.
   As somas são as mesmas da rosca. */
function gtItens(es, v) {
  const m = new Map();
  const add = (key, a, b, novo) => { if (!(b > a)) return; let i = m.get(key); if (!i) m.set(key, i = { key, cli: '', ms: 0, iv: [], ...novo() }); i.ms += b - a; i.iv.push([a, b]); };
  const T = (x) => (x ? new Date(x).getTime() : Date.now());
  es.forEach(e => {
    if (v === 'tudo' || v === 'projetos') {
      const pr = db.get('tempo_projects', e.project_id); if (v === 'projetos' && !pr) return;
      const c = pr ? clientOf(pr) : null;
      (e.segments || []).forEach(s => add('p:' + (pr ? pr.id : '_'), T(s.s), T(s.e), () => ({ nome: pr ? pr.name : 'Sem projeto', cli: c ? c.name : '', cor: corGraf(hexOf((c && c.color) || (pr && agOfProject(pr)?.color) || 'gray')) })));
    }
    if (v === 'tipos') { const w = db.get('tempo_work_types', e.work_type_id); (e.segments || []).forEach(s => add('t:' + (w ? w.id : '_'), T(s.s), T(s.e), () => ({ nome: w ? w.name : 'Sem tipo', cor: corGraf(hexOf(w?.color || 'gray')) }))); }
    if (v === 'tudo' || v === 'pausas') pauseGapsOf([e]).forEach(g => {
      const k = pauseKind(g.why || 'manual'), wa = k === 'whatsapp' || k === 'instagram';
      if (v === 'pausas') add('z:' + (g.why || 'manual'), T(g.s), T(g.e), () => ({ nome: pauseLabel(g.why || 'manual'), cor: pauseHatch(g.why || 'manual'), pausa: true }));
      else add('z:' + (wa ? k : 'outras'), T(g.s), T(g.e), () => ({ nome: k === 'whatsapp' ? 'WhatsApp Distração' : wa ? 'Instagram' : 'Outras pausas', cor: wa ? PAUSE_HATCH[k] : '#A1A1AA', pausa: true }));
    });
    if (v === 'programas' || v === 'arquivos') actList(e.id).forEach(r => {
      if (/spotify/i.test(String(r.app || ''))) return;   // música não entra no rastreio
      if (v === 'programas') { const n = toolName(r); add('g:' + n, T(r.from), T(r.to), () => ({ nome: shortProgram(n), cor: toolColor(n) })); return; }
      if (!r.doc || String(r.app).toLowerCase().includes(r.doc.toLowerCase()) || isChromeSite(r.app, r.doc)) return;
      add(`a:${r.app}|${r.doc}`, T(r.from), T(r.to), () => ({ nome: `${r.doc} · ${shortProgram(r.app)}`, cor: corGraf(actColorMap()[`a:${r.app}|${r.doc}`] || toolColor(toolAlias(r.app))) }));
    });
  });
  return [...m.values()].sort((a, b) => (a.pausa ? 1 : 0) - (b.pausa ? 1 : 0) || b.ms - a.ms);
}
/* Grupos das colunas e da legenda: por cliente nos projetos, por item nas outras abas; passou de 7, o resto vira "Outros". */
function gtGrupos(itens) {
  const m = new Map();
  itens.forEach(i => { const k = i.cli ? 'c:' + i.cli : i.pausa ? 'z:' + i.cor : i.key; if (!m.has(k)) m.set(k, { nome: i.cli || i.nome, cor: i.cor, pausa: i.pausa, ms: 0, keys: new Set() }); const g = m.get(k); g.ms += i.ms; g.keys.add(i.key); });
  m.forEach(g => { if (g.pausa && g.keys.size > 1) g.nome += ` +${g.keys.size - 1}`; });   // motivos de pausa com a mesma cor andam juntos
  const gs = [...m.values()].sort((a, b) => (a.pausa ? 1 : 0) - (b.pausa ? 1 : 0) || b.ms - a.ms);
  if (gs.length <= 8) return gs;
  const resto = gs.slice(7);
  return [...gs.slice(0, 7), { nome: `Outros ${resto.length}`, cor: GRAF_CINZA, ms: resto.reduce((t, g) => t + g.ms, 0), keys: new Set(resto.flatMap(g => [...g.keys])) }];
}
const gtFundo = (i) => (i.pausa ? `repeating-linear-gradient(135deg,${i.cor} 0 3px,color-mix(in oklab,${i.cor} 35%,var(--surface)) 3px 6px)` : i.cor);
const gtNome = (i) => `${i.cli ? `[${i.cli}] ` : ''}${i.nome}`;
const gtHora = (t) => fmtTime(new Date(t).toISOString());

/* Régua de horas h0–h1: rótulos embaixo e linhas finas dentro de cada faixa. */
function gtRegua(h0, h1) {
  const n = h1 - h0, passo = [1, 2, 3, 4, 6].find(s => n / s <= 7) || 6; let ax = '', gr = '';
  for (let h = h0; h <= h1; h += passo) { const x = (h - h0) / n * 100; ax += `<span style="left:${x}%"${x > 99 ? ' class="fim"' : (h - h0) / passo % 2 ? ' class="alt"' : ''}>${pad(h)}h</span>`; if (h > h0 && h < h1) gr += `<s style="left:${x}%"></s>`; }
  return { eixo: `<div class="gt-eixo" aria-hidden="true">${ax}</div>`, grade: gr };
}
/* Um trecho dentro da faixa que começa em t0 e dura span; '' se estiver fora. */
function gtTrecho(a, b, t0, span, estilo, dica) {
  const x = Math.max(0, a - t0), y = Math.min(span, b - t0); if (!(y > x)) return '';
  return `<u style="left:${(x / span * 100).toFixed(2)}%;width:${Math.max(.35, (y - x) / span * 100).toFixed(2)}%;${estilo}"${dica ? ` data-tip="${esc(dica)}"` : ''}></u>`;
}
const gtLinhaHTML = (i, tot, faixa) => `<div class="gt-li"><div class="gt-top"><span class="gt-nome" data-tip="${esc(gtNome(i))}">${i.cli ? `<span class="gt-cli" style="background:${i.cor}">${esc(i.cli)}</span>` : ''}<span>${esc(i.nome)}</span></span><b class="mono">${fmtDur(i.ms)}</b><span class="faint mono">${hkPct(i.ms, tot)}</span></div>${faixa}</div>`;
/* Lista com barra: até n itens à vista, o resto recolhido; as pausas vêm depois de um traço. */
function gtListaHTML(itens, faixaDe, n = 7) {
  const tot = itens.reduce((t, i) => t + i.ms, 0), maior = Math.max(1, ...itens.map(i => i.ms));
  const barra = (i) => `<div class="gt-fx gt-bar"><u style="left:0;width:${(i.ms / maior * 100).toFixed(1)}%;background:${gtFundo(i)}"></u></div>`;
  const li = (i) => gtLinhaHTML(i, tot, (faixaDe || barra)(i));
  const trab = itens.filter(i => !i.pausa), pz = itens.filter(i => i.pausa);
  const bloco = (xs) => xs.slice(0, n).map(li).join('') + (xs.length > n ? `<details class="rep-more"><summary class="small muted" style="cursor:pointer;padding:6px 0">+${xs.length - n} outros (clique para ver todos)</summary><div class="gt">${xs.slice(n).map(li).join('')}</div></details>` : '');
  return bloco(trab) + (trab.length && pz.length ? '<div class="gt-sep"></div>' : '') + bloco(pz);
}
const gtLegendaHTML = (gs) => (gs.length < 2 ? '' : `<div class="gt-leg">${gs.map(g => `<span><i style="background:${gtFundo(g)}"></i>${esc(g.nome)}</span>`).join('')}</div>`);

/* Dia, linhas: cada item na régua de horas. O tom claro liga trechos com menos de 20 min entre eles. */
function gtDiaLinhas(itens, es, day) {
  const [h0, h1] = stripWindow(es, day), R = gtRegua(h0, h1), base = new Date(day); base.setHours(h0, 0, 0, 0); const t0 = base.getTime(), span = (h1 - h0) * 36e5;
  const faixa = (i) => {
    const iv = [...i.iv].sort((a, b) => a[0] - b[0]), elos = [];
    if (!i.pausa) iv.forEach(([a, b]) => { const u = elos[elos.length - 1]; if (u && a - u[1] <= 12e5) u[1] = Math.max(u[1], b); else elos.push([a, b]); });
    return `<div class="gt-fx">${elos.map(([a, b]) => gtTrecho(a, b, t0, span, `background:color-mix(in oklab,${i.cor} 32%,var(--surface))`)).join('')}${iv.map(([a, b]) => gtTrecho(a, b, t0, span, `background:${i.cor}`, `${gtNome(i)}\n${gtHora(a)} – ${gtHora(b)} · ${fmtDur(b - a)}`)).join('')}${R.grade}</div>`;
  };
  return gtListaHTML(itens, faixa) + R.eixo;
}
/* Colunas empilhadas. cols = [{ rot, topo, attrs, dica, partes: [{ cor, pausa, ms }] }] (partes de baixo para cima). */
function gtColunasHTML(cols, max, { meta = 0, linhas = [], alt = 170, larga = false } = {}) {
  const y = (ms) => (ms / max * 100).toFixed(2) + '%';
  return `<div class="gt-cols${larga ? ' larga' : ''}${cols.length > 20 ? ' fina' : ''}" style="--n:${cols.length}"><div class="gt-plot" style="height:${alt}px">${linhas.map(v => `<div class="gt-h" style="bottom:${y(v)}"></div>`).join('')}${cols.map(c => `<${c.attrs ? 'button type="button"' : 'div'} class="gt-col" ${c.attrs || ''} data-tip="${esc(c.dica)}" aria-label="${esc(c.dica)}">${c.topo ? `<span class="gt-v mono">${c.topo}</span>` : ''}${[...c.partes].reverse().filter(p => p.ms / max * alt >= 1).map(p => `<u style="height:${y(p.ms)};background:${gtFundo(p)}"></u>`).join('')}</${c.attrs ? 'button' : 'div'}>`).join('')}${meta ? `<div class="gt-meta" style="bottom:${y(meta)}"><span>meta ${horaCurta(meta)}</span></div>` : ''}</div>
    <div class="gt-rot" aria-hidden="true">${cols.map(c => `<span${c.on ? ' class="on"' : ''}>${c.rot}</span>`).join('')}</div></div>`;
}
const gtPartes = (gs, somaDe) => gs.map(g => ({ nome: g.nome, cor: g.cor, pausa: g.pausa, ms: somaDe(g) })).filter(p => p.ms > 0);
const gtDicaPartes = (ps) => ps.map(p => `${p.nome} · ${fmtDur(p.ms)}`).join('\n');
/* Dia, colunas: os minutos de cada hora. */
function gtDiaColunas(itens, es, day) {
  const [h0, h1] = stripWindow(es, day), gs = gtGrupos(itens), base = new Date(day); base.setHours(0, 0, 0, 0); const t0 = base.getTime(), cols = [];
  for (let h = h0; h < h1; h++) {
    const a = t0 + h * 36e5, b = a + 36e5;
    const ps = gtPartes(gs, g => itens.filter(i => g.keys.has(i.key)).reduce((t, i) => t + i.iv.reduce((s, x) => s + Math.max(0, Math.min(b, x[1]) - Math.max(a, x[0])), 0), 0));
    cols.push({ rot: h1 - h0 > 16 && (h - h0) % 2 ? '' : pad(h), partes: ps, dica: `${pad(h)}h às ${pad(h + 1)}h\n${gtDicaPartes(ps) || 'Sem registro'}` });
  }
  const max = Math.max(36e5, ...cols.map(c => c.partes.reduce((t, p) => t + p.ms, 0)));   // duas sessões ao mesmo tempo podem passar de 60 min
  return gtColunasHTML(cols, max, { linhas: [18e5, 36e5], alt: 150 }) + gtLegendaHTML(gs) + '<div class="gt-sep"></div>' + gtListaHTML(itens);
}
/* Trechos de cada item por dia de início da sessão (o mesmo critério do total de cada dia no app). */
function gtPorDia(dayList, v) { return dayList.map(x => ({ d: x.d, itens: gtItens(x.en, v) })); }
/* Período, linhas: uma faixa por dia, com a mesma régua de horas para todos. */
function gtPeriodoLinhas(dias, itens) {
  const gs = gtGrupos(itens), iv = itens.flatMap(i => i.iv.map(x => ({ i, a: x[0], b: x[1] })));
  const cor = (i) => (gs.find(g => g.keys.has(i.key)) || i);
  const noDia = (d) => { const t = d.getTime(), f = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime(); return iv.filter(x => x.b > t && x.a < f).map(x => ({ ...x, a: Math.max(x.a, t), b: Math.min(x.b, f) })); };
  const linhas = dias.map(x => ({ d: x.d, ms: x.itens.reduce((t, i) => t + i.ms, 0), tr: noDia(x.d) }));
  let h0 = 24, h1 = 0; linhas.forEach(l => l.tr.forEach(x => { h0 = Math.min(h0, Math.floor((x.a - l.d) / 36e5)); h1 = Math.max(h1, Math.ceil((x.b - l.d) / 36e5)); }));
  if (h1 <= h0) { h0 = 8; h1 = 18; }
  h1 = Math.min(24, h1); const R = gtRegua(h0, h1), span = (h1 - h0) * 36e5;
  return `<div class="gt-dias${dias.length > 7 ? ' fina' : ''}">${linhas.map(l => `<button type="button" class="gt-dia" data-act="gt-dia" data-day="${ymd(l.d)}" aria-label="${esc(`${WEEKDAYS[l.d.getDay()]} ${fmtDateShort(ymd(l.d))}: ${fmtDur(l.ms)}`)}"><span>${WEEKDAYS[l.d.getDay()]} ${pad(l.d.getDate())}</span><span class="gt-fx">${l.tr.map(x => gtTrecho(x.a, x.b, l.d.getTime() + h0 * 36e5, span, `background:${cor(x.i).cor}`, `${gtNome(x.i)}\n${gtHora(x.a)} – ${gtHora(x.b)} · ${fmtDur(x.b - x.a)}`)).join('')}${R.grade}</span><b class="mono">${l.ms >= 6e4 ? horaCurta(l.ms) : '–'}</b></button>`).join('')}<div class="gt-dia"><span></span>${R.eixo}<span></span></div></div>${gtLegendaHTML(gs)}`;
}
/* Abrir o dia clicado, já no período Dia. */
ACTIONS['gt-dia'] = (el) => { db.setSetting('tsPeriod', 'dia'); S.tsDay = el.dataset.day; render(); };
/* Período, calendário: a cor é a quantidade de tempo; preto = bateu a meta (só nas abas de trabalho). */
function gtCalendario(dias, meta) {
  const v = dias.map(x => x.itens.reduce((t, i) => t + i.ms, 0)), topo = meta || Math.max(36e5, ...v) + 1;
  const faixa = (ms) => (ms < 6e4 ? 0 : meta && ms >= meta ? 4 : ms < topo * .25 ? 1 : ms < topo * .625 ? 2 : 3);
  const h = (x) => horaCurta(topo * x);
  const vazios = (dias[0].d.getDay() + 6) % 7;
  return `<div class="gt-cal">${[1, 2, 3, 4, 5, 6, 0].map(w => `<span class="gt-cal-h">${WEEKDAYS[w]}</span>`).join('')}${'<span></span>'.repeat(vazios)}${dias.map((x, i) => `<button type="button" class="gt-cel n${faixa(v[i])}" data-act="gt-dia" data-day="${ymd(x.d)}" data-tip="${esc(`${WEEKDAYS[x.d.getDay()]} ${fmtDateShort(ymd(x.d))}\n${v[i] >= 6e4 ? fmtDur(v[i]) + (meta ? ` · ${Math.round(v[i] / meta * 100)}% da meta` : '') : 'Sem registro'}\nClique para abrir o dia`)}"><span>${x.d.getDate()}</span><b class="mono">${v[i] >= 6e4 ? horaCurta(v[i]) : ''}</b></button>`).join('')}</div>
    <div class="gt-leg"><span><i class="n1"></i>até ${h(.25)}</span><span><i class="n2"></i>até ${h(.625)}</span><span><i class="n3"></i>${meta ? `até ${h(1)}` : `mais de ${h(.625)}`}</span>${meta ? `<span><i class="n4"></i>bateu a meta</span>` : ''}</div>`;
}
/* Período, colunas: um dia, uma semana ou um mês por coluna, empilhado por cliente. */
function gtPeriodoColunas(dias, itens, bucket, meta) {
  const gs = gtGrupos(itens), grupos = new Map();
  dias.forEach(x => {
    const seg = new Date(x.d.getFullYear(), x.d.getMonth(), x.d.getDate() - ((x.d.getDay() + 6) % 7));
    const k = bucket === 'mes' ? ymd(x.d).slice(0, 7) : bucket ? ymd(seg) : ymd(x.d);
    if (!grupos.has(k)) grupos.set(k, { d: x.d, ate: x.d, itens: [] }); const g = grupos.get(k); g.ate = x.d; g.itens.push(...x.itens);
  });
  const n = grupos.size;
  const cols = [...grupos.values()].map((c, i) => {
    const ps = gtPartes(gs, g => c.itens.filter(x => g.keys.has(x.key)).reduce((t, x) => t + x.ms, 0)), ms = ps.reduce((t, p) => t + p.ms, 0);
    const nome = bucket === 'mes' ? c.d.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }) : bucket ? `${fmtDateShort(ymd(c.d))} a ${fmtDateShort(ymd(c.ate))}` : `${WEEKDAYS[c.d.getDay()]} ${fmtDateShort(ymd(c.d))}`;
    const rot = bucket === 'mes' ? c.d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '') : bucket ? (n > 14 && i % 4 ? '' : fmtDateShort(ymd(c.d))) : n <= 7 ? WEEKDAYS[c.d.getDay()] : n > 16 && c.d.getDate() % 5 && c.d.getDate() !== 1 ? '' : c.d.getDate() === 31 ? '' : c.d.getDate();
    return { rot, ms, partes: ps, topo: n <= 7 && ms >= 6e4 ? horaCurta(ms) : '', on: !bucket && ymd(c.d) === S.tsDay,
      attrs: bucket ? `data-act="ts-bucket" data-p="${bucket}" data-day="${ymd(c.d)}"` : `data-act="gt-dia" data-day="${ymd(c.d)}"`,
      dica: `${nome}${ms ? ` · ${fmtDur(ms)}` : ''}\n${gtDicaPartes(ps) || 'Sem registro'}\nClique para abrir ${bucket === 'mes' ? 'o mês' : bucket ? 'a semana' : 'o dia'}` };
  });
  const alvo = bucket ? 0 : meta, max = Math.max(36e5, alvo, ...cols.map(c => c.ms)) * (n <= 7 ? 1.12 : 1.03);
  return gtColunasHTML(cols, max, { meta: alvo, alt: n <= 7 ? 200 : 170, larga: n <= 7 }) + gtLegendaHTML(gs);
}

/* Corpo do relatório nos tipos novos (a rosca continua em period.js). Nas colunas, no calendário e nas linhas por dia da aba
   Tudo entra só o trabalho, para bater com o total e com a meta; as pausas aparecem na lista. */
function gtCorpoHTML(tipo, { p, v, es, dayList, day, bucket }) {
  const itens = gtItens(es, v).filter(i => i.ms >= 1e3);
  if (!itens.length) return '<div class="muted small">Nada neste período.</div>';
  if (p === 'dia') return `<div class="gt">${(tipo === 'linhas' ? gtDiaLinhas : gtDiaColunas)(itens, es, day)}</div>`;
  const meta = ['tudo', 'projetos', 'tipos'].includes(v) ? (Number(db.setting('metaDia', 6)) || 6) * 36e5 : 0;
  const vis = v === 'tudo' ? itens.filter(i => !i.pausa) : itens;
  const dias = gtPorDia(dayList, v).map(x => (v === 'tudo' ? { ...x, itens: x.itens.filter(i => !i.pausa) } : x));
  const graf = tipo === 'linhas' ? gtPeriodoLinhas(dias, vis) : tipo === 'calendario' ? gtCalendario(dias, meta) : gtPeriodoColunas(dias, vis, bucket, meta);
  return `<div class="gt">${graf}<div class="gt-sep"></div>${gtListaHTML(itens)}</div>`;
}
