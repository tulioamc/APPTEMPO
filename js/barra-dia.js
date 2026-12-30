/* =====================================================================
   BARRA DO DIA, preta com luz (V3.05.112, escolhida pelo Tulio em 30/12)
   A linha do tempo do Relatório (Dia), nas abas Tudo, Projetos, Tipos, Pausas, Programas e Arquivos.
   - Só junta trechos SEGUIDOS do mesmo cliente (mesma cor), com até BD_JUNTA de intervalo e sem outro no meio.
     Nunca escolher "quem trabalhou mais": isso pintava um cliente com a cor do outro.
   - A largura segue o tempo real; trecho curto fica fininho, sem engordar nem cobrir o vizinho.
   - Os detalhes aparecem na linha de cima, no lugar da dica. Arrastar continua abrindo o zoom (range.js).
   ===================================================================== */
const BD_JUNTA = 10 * 60000, BD_MIN = .35;   // BD_MIN: menor largura, em % da barra (uns 1,5 px)

function bdJunta(lista, lim = BD_JUNTA) {
  const out = [];
  lista.filter(x => x.b > x.a).sort((x, y) => x.a - y.a || x.b - y.b).forEach(x => {
    const u = out[out.length - 1];
    if (u && u.k === x.k && !u.vivo && x.a - u.b <= lim) {
      u.t += Math.max(0, x.b - Math.max(u.b, x.a)); u.b = Math.max(u.b, x.b); u.vivo = !!x.vivo;
      if (!u.nomes.includes(x.nome)) u.nomes.push(x.nome);
    } else out.push({ ...x, t: x.b - x.a, nomes: [x.nome] });
  });
  return out;
}
/* cor muito escura some no preto: clareia só o bastante para aparecer */
function bdCor(c) {
  const h = hexOf(c), [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  return .3 * r + .59 * g + .11 * b < 70 ? `color-mix(in srgb, ${h} 55%, #fff)` : h;
}
const bdHora = (ms) => fmtTime(new Date(ms).toISOString());

/* blocos: [{k, a, b, cor, tit, nome, vivo}] em ms; fios: pausas longas dentro do mesmo registro */
function barraDiaHTML(entries, day, blocos, fios, resumo) {
  const [h0, h1] = stripWindow(entries, day), span = (h1 - h0) * 3600000;
  const base = new Date(day); base.setHours(h0, 0, 0, 0); const t0 = base.getTime();
  const corta = (x) => ({ ...x, a: Math.max(t0, x.a), b: Math.min(t0 + span, x.b) });
  const pct = (t) => (t - t0) / span * 100;
  const bs = bdJunta(blocos.map(corta));
  const info = (tit, sub, a, b, dur, vivo, cor) => `data-bd="${esc(JSON.stringify({ tit, sub, h: `${bdHora(a)}–${vivo ? 'agora' : bdHora(b)}`, dur: fmtDur(dur), cor }))}"`;
  let html = '<span class="bd-trilho"></span>', fim = 0;
  (fios || []).map(corta).filter(f => f.b > f.a && !bs.some(b => b.a <= f.a && b.b >= f.b)).forEach(f => {
    html += `<span class="bd-fio" ${info('Pausa', f.nome, f.a, f.b, f.b - f.a, false, f.cor)} style="--c:${bdCor(f.cor)};left:calc(${pct(f.a)}% - 3px);width:calc(${pct(f.b) - pct(f.a)}% + 6px)"></span>`;
  });
  bs.forEach(x => {
    const l = Math.min(100 - BD_MIN, Math.max(fim, pct(x.a))), w = Math.max(BD_MIN, pct(x.b) - l); fim = l + w;
    const sub = x.nomes.filter(Boolean).length > 1 ? `${x.nomes.length} tarefas` : x.nomes[0] || '';
    html += `<span class="seg-b bd-b${w < 1.4 ? ' fino' : w < 5 ? ' medio' : ''}${x.vivo ? ' vivo' : ''}" ${x.vivo ? `data-strip-live="${t0}"` : ''} data-st="${l / 100 * span}" ${info(x.tit, sub, x.a, x.b, x.t, x.vivo, bdCor(x.cor))} style="--c:${bdCor(x.cor)};left:${l}%;width:${w < 1.4 ? w + '%' : `calc(${w}% - 1px)`}"></span>`;
  });
  const t = Date.now() - t0, tem = t >= 0 && t <= span, n = h1 - h0, passo = [1, 2, 3, 4, 6].find(s => n / s <= 6) || 6;
  let eixo = '';
  for (let h = h0; h <= h1; h += passo) { const p = (h - h0) / n * 100; eixo += `<span data-p="${p}" style="left:${p}%${tem && Math.abs(p - t / span * 100) < 10 ? ';visibility:hidden' : ''}">${pad(h)}h</span>`; }
  if (tem) eixo += `<b class="bd-agora" data-now-needle="${t0}" data-span="${span}" style="left:${bdPilula(t / span * 100)}%">${bdHora(Date.now())}</b>`;
  return `<div class="bd-noite"><div class="bd-lin"><span class="bd-base">${resumo}</span><span class="bd-info" aria-live="off"></span></div>
    <div class="day-strip bd" data-report="1" data-t0="${t0}" data-span="${span}" data-ents="${entries.map(e => e.id).join(',')}" role="img" aria-label="Linha do tempo do dia">${html}${nowNeedleHTML(base, span)}</div>
    <div class="day-axis horas">${eixo}</div></div>`;
}
const bdPilula = (p) => Math.min(94, Math.max(6, p));   // a pílula da hora não sai da caixa

function bdResumo(entries, um, varios, n) {
  if (!entries.length) return '<b>Nenhum registro</b>';
  const ini = Math.min(...entries.flatMap(e => (e.segments || []).filter(s => s.s).map(s => new Date(s.s).getTime())));
  if (!n) return `<b>${um === 'pausa' ? 'Nenhuma' : 'Nenhum'} ${um}</b>`;
  return `<b>${n} ${n === 1 ? um : varios}</b>${isFinite(ini) ? `<span>Começou às ${bdHora(ini)}</span>` : ''}`;
}

/* Tudo, Projetos e Tipos: os registros na cor do projeto ou cliente */
function dayStrip(entries, day) {
  const blocos = [], fios = [];
  entries.forEach(e => {
    const w = db.get('tempo_work_types', e.work_type_id), path = entryPath(e);
    const cor = hexOf(path.project?.color || path.client?.color || w?.color), tit = path.client?.name || path.project?.name || 'Sem projeto', nome = entryTitle(e);
    (e.segments || []).forEach(s => { if (s.s) blocos.push({ k: `${path.client?.id || path.project?.id || '_'}|${cor}`, a: new Date(s.s).getTime(), b: s.e ? new Date(s.e).getTime() : Date.now(), vivo: !s.e, cor, tit, nome }); });
    bdPausas(e).forEach(g => fios.push({ ...g, cor, nome: pauseLabel(g.why || 'manual') }));
  });
  return barraDiaHTML(entries, day, blocos, fios, bdResumo(entries, 'registro', 'registros', entries.length));
}
/* pausas do registro, mais o que foi aceito como pausa por programa */
function bdPausas(e) {
  return [...pauseGapsOf([e]).map(g => ({ a: new Date(g.s).getTime(), b: new Date(g.e).getTime(), why: g.why })),
    ...db.all('tempo_notices').filter(n => n.kind === 'pause' && n.status === 'accepted' && n.data?.source === 'app' && n.data?.entry_id === e.id)
      .map(n => ({ a: new Date(n.data.from).getTime(), b: new Date(n.data.to).getTime(), why: n.data.app || 'app' }))];
}
/* Pausas, Programas e Arquivos: a mesma barra com outro recheio */
function reportStrip(entries, day, mode) {
  const blocos = [];
  if (mode === 'pausas') {
    entries.forEach(e => bdPausas(e).forEach(p => blocos.push({ ...p, k: String(p.why || 'manual') + p.a, cor: pauseHatch(p.why), tit: 'Pausa', nome: pauseLabel(p.why || 'manual') })));
    return barraDiaHTML(entries, day, blocos, [], bdResumo(entries, 'pausa', 'pausas', blocos.length));
  }
  const gs = new Set();
  entries.forEach(e => {
    const A = actAnalyze(e.id, mode === 'programas' ? 'program' : 'both');
    A.records.forEach(r => { const g = A.groups.find(x => x.id === r.gid); if (!g) return; gs.add(g.id); blocos.push({ k: g.id, a: new Date(r.from).getTime(), b: new Date(r.to).getTime(), cor: g.color, tit: g.label, nome: '' }); });
  });
  return barraDiaHTML(entries, day, blocos, [], bdResumo(entries, mode === 'programas' ? 'programa' : 'arquivo ou site', mode === 'programas' ? 'programas' : 'arquivos e sites', gs.size));
}

/* ---------- mouse: os detalhes entram na linha de cima ---------- */
let bdAtual = null;
function bdLimpa() {
  if (!bdAtual) return;
  const cx = bdAtual.closest('.bd-noite'); bdAtual.classList.remove('eu'); bdAtual = null;
  if (cx) cx.classList.remove('hv', 'marca');
}
function bdMostra(el) {
  if (el === bdAtual && el.classList.contains('eu')) return;
  bdLimpa(); const cx = el.closest('.bd-noite'), lin = cx && cx.querySelector('.bd-info'); if (!lin) return;
  const d = JSON.parse(el.dataset.bd);
  lin.innerHTML = `<span class="bd-t"><i style="--c:${esc(d.cor)}"></i><b>${esc(d.tit)}</b>${d.sub ? ` · ${esc(d.sub)}` : ''}</span><span>${d.h} · <b>${d.dur}</b></span>`;
  bdAtual = el; el.classList.add('eu'); cx.classList.add('hv');
}
/* o bloco embaixo do mouse, com 4 px de folga para acertar os fininhos */
function bdAcha(fx, x) {
  let achou = null, menor = 4.01;
  fx.querySelectorAll('.bd-b, .bd-fio').forEach(el => { const r = el.getBoundingClientRect(), d = x < r.left ? r.left - x : x > r.right ? x - r.right : 0; if (d < menor || (d === menor && d === 0 && el.classList.contains('bd-b'))) { menor = d; achou = el; } });
  return achou;
}
if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('pointermove', (ev) => {
    const arr = typeof actDrag !== 'undefined' && actDrag && actDrag.strip.classList.contains('bd') ? actDrag : null;
    if (arr) {   // arrastando para o zoom: mostra o trecho marcado
      if (!arr.moved) return;
      const cx = arr.strip.closest('.bd-noite'), lin = cx && cx.querySelector('.bd-info'); if (!lin) return;
      const t0 = +arr.strip.dataset.t0, sp = +arr.strip.dataset.span, a = t0 + Math.min(arr.x0, arr.x1) * sp, b = t0 + Math.max(arr.x0, arr.x1) * sp;
      if (bdAtual) bdLimpa();
      lin.innerHTML = `<span class="bd-t"><b>${bdHora(a)}–${bdHora(b)}</b></span><span><b>${fmtDur(b - a)}</b> · solte para abrir</span>`; cx.classList.add('marca'); return;
    }
    const fx = ev.target.closest && ev.target.closest('.day-strip.bd');
    const el = fx ? bdAcha(fx, ev.clientX) : null;
    if (el) bdMostra(el); else bdLimpa();
  });
  document.addEventListener('pointerdown', (ev) => { if (ev.pointerType === 'mouse') return; const fx = ev.target.closest && ev.target.closest('.day-strip.bd'), el = fx && bdAcha(fx, ev.clientX); if (el) bdMostra(el); else bdLimpa(); });
  document.addEventListener('mouseup', () => document.querySelectorAll('.bd-noite.marca').forEach(x => x.classList.remove('marca')));
}
