/* =====================================================================
   DIAS DE RAFA — calendário mensal da escala com a mãe.
   Cada dia: quem fica com ele (letra grande), horário e observações.
   T = Túlio (azul), A = Amanda (rosa), T/A = troca no mesmo dia.
   As semanas aparecem sempre completas: os dias do mês anterior e do
   próximo que completam a semana aparecem esmaecidos, mas editáveis.
   ===================================================================== */
const RF = { ym: null, mode: 'month', year: null };
const RF_WD = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const RF_MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const RF_NOME = { T: 'Túlio', A: 'Amanda', M: 'Maria Adélia (mãe do Túlio)', X: 'Troca' };
const rafaWd = (y, m, d) => (new Date(y, m - 1, d).getDay() + 6) % 7; /* 0 = segunda */

/* ---------- Escala automática (decidida em 20/11/2026) ----------
   Segunda e quarta = T; terça e quinta = A; sexta alterna T/A semana sim, semana não (âncora 'rafaSextaRef' = uma
   sexta T). Sábado e domingo não são preenchidos sozinhos. O app só preenche dia vazio ou que ele mesmo preencheu
   (auto = true); o que você marcou à mão nunca é mexido, e mexer num dia vale só para aquele dia. */
const rafaDiaDe = (dia) => db.all('tempo_rafa_days').find(x => x.day === dia) || null;
const rafaQuem = (dia) => rafaDiaDe(dia)?.who || null;
function rafaSextaRef() {
  const ref = db.setting('rafaSextaRef', null); if (ref) return ref;
  // primeira vez: parte da sexta mais recente marcada (T ou A)
  const sx = db.all('tempo_rafa_days').filter(r => (r.who === 'T' || r.who === 'A') && new Date(r.day + 'T12:00:00').getDay() === 5).sort((a, b) => b.day.localeCompare(a.day))[0];
  if (!sx) return null;
  const d = new Date(sx.day + 'T12:00:00'); if (sx.who === 'A') d.setDate(d.getDate() + 7);
  return ymd(d);
}
function rafaQuemAuto(dia) {
  const wd = new Date(dia + 'T12:00:00').getDay();
  if (wd === 1 || wd === 3) return 'T';
  if (wd === 2 || wd === 4) return 'A';
  if (wd === 5) { const ref = rafaSextaRef(); if (!ref) return null; const sem = Math.round((new Date(dia + 'T12:00:00') - new Date(ref + 'T12:00:00')) / (7 * 864e5)); return ((sem % 2) + 2) % 2 === 0 ? 'T' : 'A'; }
  return null;
}
let _rafaAutoEm = 0;
/* Preenche de hoje até ~4 meses. Grava calado (sem redesenhar a tela). */
function rafaAutoPreencher(forcar = false) {
  if (!forcar && Date.now() - _rafaAutoEm < 10 * 60e3) return 0;
  _rafaAutoEm = Date.now();
  let n = 0; const d = new Date(); d.setHours(12, 0, 0, 0);
  for (let i = 0; i < 125; i++, d.setDate(d.getDate() + 1)) {
    const dia = ymd(d); const q = rafaQuemAuto(dia); const r = rafaDiaDe(dia);
    if (r && !r.auto) continue;                       // à mão: não mexe
    if (!q) { if (r && r.auto && r.who) { db.update('tempo_rafa_days', r.id, { who: null }, true); n++; } continue; }
    if (!r) { db.insert('tempo_rafa_days', { day: dia, who: q, auto: true }, true); n++; }
    else if (r.who !== q) { db.update('tempo_rafa_days', r.id, { who: q }, true); n++; }
  }
  return n;
}
/* Marca um dia à mão (o app não mexe mais nele). */
function rafaMarcar(dia, patch) {
  const r = rafaDiaDe(dia);
  if (r) db.update('tempo_rafa_days', r.id, { ...patch, auto: false }, true); else db.insert('tempo_rafa_days', { day: dia, ...patch, auto: false }, true);
}

/* Notas do dia (várias), cada uma de Tulio (T), Amanda (A) ou neutra (N). Guardadas em diaNotas { dia: [{ t, q }] };
   a nota antiga (campo note do dia + rafaNotaQuem) vale como a primeira enquanto o dia não for salvo de novo. */
const rafaNotaQuem = (dia) => (db.setting('rafaNotaQuem', {}) || {})[dia] || 'N';
function rafaNotas(dia) {
  const l = (db.setting('diaNotas', {}) || {})[dia]; if (Array.isArray(l)) return l;
  const r = rafaDiaDe(dia); return r && r.note ? [{ t: r.note, q: rafaNotaQuem(dia) }] : [];
}
const RF_NQ = [['T', 'Tulio'], ['A', 'Amanda'], ['N', 'Neutro']];
const rafaNotaLinhaHTML = (n) => `<div class="rf-nota nq-${n.q || 'N'}" data-q="${n.q || 'N'}"><textarea class="input" rows="1" placeholder="ex.: dentista às 16h10">${esc(n.t || '')}</textarea><div class="seg">${RF_NQ.map(([k, l]) => `<button type="button" class="${(n.q || 'N') === k ? 'on' : ''}" data-act="rafa-nq" data-q="${k}">${l}</button>`).join('')}</div><button type="button" class="icon-btn ghost" data-act="rafa-nota-del" data-tip="Tirar nota" aria-label="Tirar nota">×</button></div>`;
ACTIONS['rafa-nq'] = (el) => { const l = el.closest('.rf-nota'); if (!l) return; l.dataset.q = el.dataset.q; l.className = 'rf-nota nq-' + el.dataset.q; el.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); };
ACTIONS['rafa-nota-add'] = () => { const box = document.getElementById('rf-notas'); if (!box) return; box.insertAdjacentHTML('beforeend', rafaNotaLinhaHTML({ t: '', q: 'N' })); box.lastElementChild.querySelector('textarea').focus(); };
ACTIONS['rafa-al'] = (el) => { const on = !el.classList.contains('on'); el.classList.toggle('on', on); el.setAttribute('aria-pressed', on); };
ACTIONS['rafa-nota-del'] = (el) => el.closest('.rf-nota')?.remove();
function rafaMap() {
  const map = {};
  db.all('tempo_rafa_days').forEach(r => { map[r.day] = r; });
  return map;
}

function rafaCount(rows) {
  const c = { T: 0, A: 0, M: 0, X: 0, vazio: 0 };
  rows.forEach(r => { const w = r.who === 'M' ? 'T' : r.who; if (w && c[w] !== undefined) c[w]++; else c.vazio++; });   /* M (Maria Adélia) virou T */
  return c;
}

/* soma por dia da semana, só dos dias marcados */
function rafaByWeekday(rows) {
  const out = RF_WD.map(() => ({ T: 0, A: 0, M: 0, X: 0 }));
  rows.forEach(r => {
    if (!r.who) return;
    const [y, m, d] = r.day.split('-').map(Number);
    out[rafaWd(y, m, d)][r.who === 'M' ? 'T' : r.who]++;
  });
  return out;
}

/* abre o editor de um dia */
ACTIONS['rafa-open'] = (el) => {
  const iso = el.dataset.day;
  const row = db.all('tempo_rafa_days').find(x => x.day === iso) || {};
  const [y, m, d] = iso.split('-').map(Number);
  const titulo = `${RF_WD[rafaWd(y, m, d)]}, ${d} de ${RF_MES[m - 1]} de ${y}`;
  const cur = row.who === 'M' ? 'T' : (row.who || '');
  const btn = (who, rot) => `<button type="button" class="rf-pick rf-pk-${who || 'none'}${cur === who ? ' on' : ''}" data-act="rafa-pick" data-who="${who}" aria-pressed="${cur === who}">${rot}</button>`;
  openLayer({
    html: `<div class="dh"><h2>${esc(titulo)}</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div>
    <div class="db">
      <div class="small muted" style="margin-bottom:6px">Quem fica com o Rafa</div>
      <div class="rf-picks">${btn('T', 'T')}${btn('A', 'A')}${btn('X', 'T/A')}${btn('', 'Limpar')}</div>
      <input type="hidden" id="rf-who" value="${esc(cur)}">
      <div class="field" style="margin-top:14px"><span class="lbl">Horário</span>
        <input id="rf-hora" class="input" value="${esc(row.horario || '')}" placeholder="ex.: 8h às 18h"></div>
      <div class="field" style="margin-top:10px"><span class="lbl">Notas do dia <span class="faint">(aparecem também no Calendário)</span></span>
        <div id="rf-notas" class="stack" style="gap:6px">${rafaNotas(iso).map(rafaNotaLinhaHTML).join('')}</div>
        <button type="button" class="btn sm ghost" data-act="rafa-nota-add" style="align-self:flex-start;margin-top:4px">${icon('plus')} Adicionar nota</button></div>
      ${typeof alMarcar === 'function' ? `<div class="field" style="margin-top:10px"><span class="lbl">Alice <span class="faint">(marcar à mão; o WhatsApp também marca sozinho)</span></span>
        <div class="row" style="gap:6px">${[['M', 'AL:M · Menstruação', 'm'], ['C', 'AL:C · Cistite', 'c']].map(([k, l, c]) => `<button type="button" class="btn sm al-tg ${alTem(iso, k) ? 'on' : ''}" data-act="rafa-al" data-k="${k}" aria-pressed="${alTem(iso, k)}"><span class="al-chip ${c}">${l.split(' · ')[0]}</span> ${l.split(' · ')[1]}</button>`).join('')}</div></div>` : ''}
      <div class="row" style="justify-content:flex-end;gap:8px;margin-top:16px">
        <button class="btn ghost" data-act="close-layer">Cancelar</button>
        <button class="btn" data-act="rafa-save" data-day="${iso}">Salvar</button>
      </div>
    </div>`,
  });
};

ACTIONS['rafa-pick'] = (el) => {
  document.getElementById('rf-who').value = el.dataset.who;
  $$('.rf-pick').forEach(b => { const on = b === el; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
};

ACTIONS['rafa-save'] = (el) => {
  const iso = el.dataset.day;
  const patch = {
    who: document.getElementById('rf-who').value || null,
    horario: document.getElementById('rf-hora').value.trim() || null,
  };
  const notas = [...document.querySelectorAll('#rf-notas .rf-nota')].map(l => ({ t: l.querySelector('textarea').value.trim(), q: l.dataset.q || 'N' })).filter(n => n.t);
  patch.note = notas.map(n => n.t).join(' · ') || null;
  const antes = rafaQuem(iso);
  rafaMarcar(iso, patch);
  const todas = { ...(db.setting('diaNotas', {}) || {}) };
  if (notas.length) todas[iso] = notas; else delete todas[iso];
  db.setSetting('diaNotas', todas);
  if (typeof alMarcar === 'function') document.querySelectorAll('.al-tg').forEach(b => { const on = b.classList.contains('on'); if (on !== alTem(iso, b.dataset.k)) alMarcar(iso, b.dataset.k, on); });
  db.emit();
  document.querySelector('[data-act="close-layer"]')?.click();
  rafaPerguntarFimDeSemana(iso, patch.who);
  rafaPerguntarSextas(iso, antes, patch.who);
};
/* V3.04.83 (Tulio): trocou uma sexta de T para A (ou o contrário) → pergunta se as sextas seguintes trocam também.
   Sim: a alternância passa a partir desta sexta (semana sim, semana não); sextas marcadas à mão continuam como estão. */
async function rafaPerguntarSextas(iso, antes, who) {
  if ((who !== 'T' && who !== 'A') || new Date(iso + 'T12:00:00').getDay() !== 5) return;
  const ant = antes === 'M' ? 'T' : antes; if (ant === who || rafaQuemAuto(iso) === who) return;
  const prox = new Date(iso + 'T12:00:00'); prox.setDate(prox.getDate() + 7); const outro = who === 'T' ? 'A' : 'T';
  const ok = await confirmBox({ title: 'Trocar as sextas seguintes?', body: `Esta sexta ficou <b>${who}</b>. Quer que a alternância mude daqui para a frente? A próxima (${prox.getDate()}/${prox.getMonth() + 1}) fica <b>${outro}</b>, a outra <b>${who}</b>, e assim por diante. As sextas que você marcou à mão não mudam.`, ok: 'Sim, alternar daqui em diante', no: 'Não, só esta' });
  if (!ok) return;
  const ref = new Date(iso + 'T12:00:00'); if (who === 'A') ref.setDate(ref.getDate() + 7);
  db.setSetting('rafaSextaRef', ymd(ref)); const n = rafaAutoPreencher(true); db.emit(); render();
  toast(`Sextas trocadas daqui em diante${n ? ` (${n} dia${n > 1 ? 's' : ''})` : ''}`);
}
/* Domingo T → "marcar o sábado como A?" (e o contrário; vale para sábado → domingo também). */
async function rafaPerguntarFimDeSemana(iso, who) {
  if (who !== 'T' && who !== 'A') return;
  const d = new Date(iso + 'T12:00:00'); const wd = d.getDay(); if (wd !== 0 && wd !== 6) return;
  const par = new Date(d); par.setDate(d.getDate() + (wd === 0 ? -1 : 1)); const pdia = ymd(par);
  const outro = who === 'T' ? 'A' : 'T'; if (rafaQuem(pdia) === outro) return;
  const nome = wd === 0 ? 'sábado' : 'domingo';
  if (await confirmBox({ title: `Marcar o ${nome} como ${outro}?`, body: `${nome[0].toUpperCase() + nome.slice(1)}, ${par.getDate()}/${par.getMonth() + 1}: ${RF_NOME[outro]}.`, ok: `Marcar ${outro}` })) { rafaMarcar(pdia, { who: outro }); db.emit(); }
}

ACTIONS['rafa-nav'] = (el) => {
  const [y, m] = RF.ym.split('-').map(Number);
  const d = new Date(y, m - 1 + Number(el.dataset.d), 1);
  RF.ym = ymd(d).slice(0, 7);
  render();
};

ACTIONS['rafa-today'] = () => { RF.ym = ymd(new Date()).slice(0, 7); RF.year = new Date().getFullYear(); render(); };
ACTIONS['rafa-mode'] = (el) => { RF.mode = el.dataset.mode === 'year' ? 'year' : 'month'; render(); };
ACTIONS['rafa-year-nav'] = (el) => { RF.year = (RF.year || Number((RF.ym || ymd(new Date()).slice(0, 7)).slice(0, 4))) + Number(el.dataset.d); render(); };

VIEWS.rafa = () => {
  if (typeof rcMigrarM === 'function') rcMigrarM();
  rafaAutoPreencher();
  const ym = RF.ym || ymd(new Date()).slice(0, 7);
  RF.ym = ym;
  const [y, m] = ym.split('-').map(Number);
  const map = rafaMap();
  const total = new Date(y, m, 0).getDate();

  /* semanas completas: da segunda do primeiro dia até o domingo do último */
  const first = new Date(y, m - 1, 1);
  const last = new Date(y, m - 1, total);
  const start = new Date(first); start.setDate(first.getDate() - rafaWd(y, m, 1));
  const end = new Date(last); end.setDate(last.getDate() + (6 - rafaWd(y, m, total)));
  const weeks = [];
  for (let cur = new Date(start); cur <= end;) {
    const w = [];
    for (let i = 0; i < 7; i++) { w.push(new Date(cur)); cur.setDate(cur.getDate() + 1); }
    weeks.push(w);
  }

  const cellHTML = (dt) => {
    const iso = ymd(dt);
    const inMes = dt.getMonth() === m - 1;
    const r = map[iso] || {};
    const who = r.who === 'M' ? 'T' : (r.who || null);
    const we = rafaWd(dt.getFullYear(), dt.getMonth() + 1, dt.getDate()) >= 5 ? ' rf-we' : '';
    const off = inMes ? '' : ' rf-off';
    const tip = [who ? RF_NOME[who] : 'Sem marcação', r.auto && who ? 'marcado pelo app' : '', r.horario, r.note].filter(Boolean).join(' · ');
    return `<button type="button" class="rf-cell rf-${who || 'none'}${we}${off}${r.auto && who ? ' rf-auto' : ''}" data-act="rafa-open" data-day="${iso}" data-tip="${esc(tip + (who ? ' · arraste para outro dia para trocar' : ''))}"${who ? ' draggable="true"' : ''} data-rf-drag="${iso}">
      <span class="rf-top"><span class="rf-n">${dt.getDate()}</span>${r.horario ? `<span class="rf-hr">${esc(r.horario)}</span>` : ''}</span>
      <span class="rf-w">${who === 'X' ? 'T/A' : (who || '·')}</span>
      ${rafaNotas(iso).map(n => `<span class="rf-obs nq-${n.q || 'N'}">${esc(n.t)}</span>`).join('')}${typeof rcComps === 'function' ? rcComps().filter(c => c.dia === iso).sort((x, y) => (x.ini || '').localeCompare(y.ini || '')).map(c => `<span class="rf-obs rf-comp" style="color:${c.quem ? rcCor(c.quem) : '#111'}" data-tip="${esc(`${rfCompDiaTodo(c) ? 'Dia todo' : c.ini + '–' + c.fim} ${c.titulo}${c.quem ? '\nCom ' + rcNome(c.quem) : ''}`)}">${esc(rfCompDiaTodo(c) ? c.titulo + ' (Dia todo)' : rcFh(rcHora(c.ini)) + ' ' + c.titulo)}</span>`).join('') : ''}</button>`;
  };

  const weekRows = weeks.map(w => {
    const rows = w.map(dt => map[ymd(dt)]).filter(r => r && r.who);
    const c = rafaCount(rows);
    const lab = (c.T || c.A || c.X) ? `<span class="rf-t">T${c.T}</span> <span class="rf-a">A${c.A}</span>${c.X ? ` <span class="rf-x">T/A${c.X}</span>` : ''}` : '<span class="faint">—</span>';
    return `<div class="rf-row">${w.map(cellHTML).join('')}<div class="rf-sum">${lab}</div></div>`;
  }).join('');

  /* totais do mês (só dias do próprio mês) */
  const monthRows = Object.values(map).filter(r => r.day.startsWith(ym));
  const mc = rafaCount(monthRows);
  const mwe = { T: 0, A: 0 };
  monthRows.forEach(r => {
    const [yy, mm, dd] = r.day.split('-').map(Number);
    const w = r.who === 'M' ? 'T' : r.who;
    if (w && rafaWd(yy, mm, dd) >= 5 && mwe[w] !== undefined) mwe[w]++;
  });

  /* totais do ano */
  const yearRows = Object.values(map).filter(r => r.day.startsWith(String(y)));
  const yc = rafaCount(yearRows);
  const wdRows = rafaByWeekday(yearRows);
  const wdTable = RF_WD.map((nome, i) => `<tr><td>${nome}</td><td class="mono" style="text-align:right">${wdRows[i].T}</td><td class="mono" style="text-align:right">${wdRows[i].A}</td><td class="mono" style="text-align:right">${wdRows[i].X}</td></tr>`).join('');

  const byMonth = RF_MES.map((nome, i) => {
    const rows = yearRows.filter(r => Number(r.day.slice(5, 7)) === i + 1);
    if (!rows.length) return '';
    const c = rafaCount(rows);
    return `<tr><td>${nome}</td><td class="mono" style="text-align:right">${c.T}</td><td class="mono" style="text-align:right">${c.A}</td><td class="mono" style="text-align:right">${c.X}</td><td class="mono" style="text-align:right">${c.vazio}</td></tr>`;
  }).join('');

  const mesTitulo = `${RF_MES[m - 1][0].toUpperCase()}${RF_MES[m - 1].slice(1)} de ${y}`;

  /* Visão anual: cartões do Figma por dispositivo, apenas leitura. */
  const anoVisao = RF.year || y;
  const mesesAno = RF_MES.map((nome, mi) => {
    const qtd = new Date(anoVisao, mi + 1, 0).getDate();
    const inicio = rafaWd(anoVisao, mi + 1, 1); // Alinha a primeira data à semana Seg–Dom do calendário mensal.
    const vazios = Array.from({ length: inicio }, () => '<span class="rf-year-empty" aria-hidden="true"></span>').join('');
    const c = { T: 0, A: 0, X: 0 };   /* contagem sai dos mesmos pontos desenhados: nunca diverge deles */
    const dias = Array.from({ length: qtd }, (_, di) => {
      const dt = new Date(anoVisao, mi, di + 1);
      const iso = ymd(dt), r = map[iso] || {};
      const who = r.who === 'M' ? 'T' : (r.who || null);
      if (who && c[who] !== undefined) c[who]++;
      const classes = ['rf-year-dot', 'rf-' + (who || 'none'), r.auto && who ? 'rf-auto' : ''].filter(Boolean).join(' ');
      const tip = [`${di + 1} de ${nome} de ${anoVisao}`, who ? RF_NOME[who] : 'Sem marcação', r.auto && who ? 'Preenchido pelo app' : ''].filter(Boolean).join(' · ');
      return `<span class="${classes}" data-tip="${esc(tip)}" aria-label="${esc(tip)}"></span>`;
    }).join('');
    const nomeMes = nome.charAt(0).toUpperCase() + nome.slice(1);
    return `<section class="rf-year-month" aria-label="${esc(nomeMes)} ${anoVisao}"><div class="rf-year-card">
      <div class="rf-year-name">${esc(nomeMes)} ${anoVisao}</div>
      <div class="rf-year-dots">${vazios}${dias}</div>
      <div class="rf-year-counts">
        <span class="rf-year-count-t" data-tip="${c.T} noites com Túlio"><b>T</b> ${String(c.T).padStart(2, '0')}</span>
        <span class="rf-year-count-a" data-tip="${c.A} noites com Amanda"><b>A</b> ${String(c.A).padStart(2, '0')}</span>
        <span class="rf-year-count-x" data-tip="${c.X} trocas no dia"><b>T/A</b> ${String(c.X).padStart(2, '0')}</span>
      </div>
      </div></section>`;
  }).join('');
  if (RF.mode === 'year') return { title: 'Dias de Rafa', html: `
    <div class="rf-year-surface">
      <div class="rf-year-toolbar">
        <b class="rf-year-title">${anoVisao}</b>
        <div class="rf-year-actions">
          <div class="seg"><button type="button" data-act="rafa-mode" data-mode="month">Mensal</button><button type="button" class="on" data-act="rafa-mode" data-mode="year">Anual</button></div>
          <button class="btn sm ghost" data-act="rafa-year-nav" data-d="-1" data-tip="Ano anterior" aria-label="Ano anterior">‹</button>
          <button class="btn sm ghost" data-act="rafa-year-nav" data-d="1" data-tip="Próximo ano" aria-label="Próximo ano">›</button>
          <button class="btn sm ghost" data-act="rafa-today">Hoje</button>
        </div>
      </div>
      <div class="rf-year-grid">${mesesAno}</div>
      <div class="rf-year-legend"><span><i class="rf-year-key rf-T"></i>Túlio</span><span><i class="rf-year-key rf-A"></i>Amanda</span><span><i class="rf-year-key rf-X"></i>Troca no dia</span><span><i class="rf-year-key rf-none"></i>Sem marcação</span><span class="muted">Mais claro: preenchido pelo app</span></div>
    </div>` };

  return { title: 'Dias de Rafa', html: `
  <div class="row" style="gap:8px;align-items:center;margin-bottom:14px;flex-wrap:wrap">
    <div class="seg"><button type="button" class="on" data-act="rafa-mode" data-mode="month">Mensal</button><button type="button" data-act="rafa-mode" data-mode="year">Anual</button></div>
    <span class="grow"></span>
    <button class="btn sm ghost" data-act="rafa-nav" data-d="-1">‹</button>
    <button class="btn sm ghost" data-act="rafa-today">Hoje</button>
    <button class="btn sm ghost" data-act="rafa-nav" data-d="1">›</button>
  </div>
  <div class="panel"><div class="panel-b">
    <div class="row between" style="margin-bottom:10px;flex-wrap:wrap;gap:8px">
      <b>${mesTitulo}</b>
      <span class="small muted">Com quem Rafa dorme. Clique em um dia para editar.</span>
    </div>
    <div class="rf-head">${RF_WD.map(d => `<div>${d}</div>`).join('')}<div>Semana</div></div>
    ${weekRows}
  </div></div>

  <div class="grid2" style="margin-top:14px">
    <div class="panel"><div class="panel-h"><h3>Este mês</h3></div><div class="panel-b">
      <div class="row between"><span>Túlio</span><span class="mono">${mc.T} ${mc.T === 1 ? 'dia' : 'dias'}</span></div>
      <div class="row between"><span>Amanda</span><span class="mono">${mc.A} ${mc.A === 1 ? 'dia' : 'dias'}</span></div>
      <div class="row between"><span>Troca no dia</span><span class="mono">${mc.X}</span></div>
      <div class="row between"><span>Sem marcação</span><span class="mono">${total - (mc.T + mc.A + mc.X)}</span></div>
      <div class="row between small muted" style="margin-top:8px"><span>Fim de semana: Túlio ${mwe.T} · Amanda ${mwe.A}</span></div>
    </div></div>
    <div class="panel"><div class="panel-h"><h3>Ano ${y}</h3></div><div class="panel-b">
      <div class="row between"><span>Túlio</span><span class="mono">${yc.T} dias</span></div>
      <div class="row between"><span>Amanda</span><span class="mono">${yc.A} dias</span></div>
      <div class="row between"><span>Troca no dia</span><span class="mono">${yc.X}</span></div>
      <div class="row between"><span>Sem marcação</span><span class="mono">${yc.vazio}</span></div>
    </div></div>
  </div>

  <div class="grid2" style="margin-top:14px">
    <div class="panel"><div class="panel-h"><h3>Por dia da semana (ano)</h3></div><div class="panel-b">
      <table class="rf-tbl"><thead><tr><th>Dia</th><th style="text-align:right">Túlio</th><th style="text-align:right">Amanda</th><th style="text-align:right">Troca</th></tr></thead><tbody>${wdTable}</tbody></table>
    </div></div>
    <div class="panel"><div class="panel-h"><h3>Por mês (ano)</h3></div><div class="panel-b">
      <table class="rf-tbl"><thead><tr><th>Mês</th><th style="text-align:right">Túlio</th><th style="text-align:right">Amanda</th><th style="text-align:right">Troca</th><th style="text-align:right">Vazio</th></tr></thead><tbody>${byMonth}</tbody></table>
    </div></div>
  </div>` };
};

/* Arrastar um dia para cima de outro troca quem fica com o Rafa nos dois (A ↔ T). Horário e nota ficam em cada dia. */
/* Arrastar um dia para outro: troca as letras. Se o destino está vazio, a letra MUDA de dia (a origem fica vazia), nunca copia.
   Grava o destino primeiro e a origem depois, conferindo no fim; tem "Desfazer". */
function rafaTrocar(a, b) {
  if (!a || !b || a === b) return;
  const wa = rafaDiaDe(a)?.who || null, wb = rafaDiaDe(b)?.who || null;
  if (wa === wb) return;
  rafaMarcar(b, { who: wa }); rafaMarcar(a, { who: wb });
  if ((rafaDiaDe(a)?.who || null) !== wb) { const r = rafaDiaDe(a); if (r) db.update('tempo_rafa_days', r.id, { who: wb, auto: false }, true); }
  db.emit();
  const desfazer = () => { rafaMarcar(a, { who: wa }); rafaMarcar(b, { who: wb }); db.emit(); toast('Desfeito'); };
  toast(wb ? `Trocado: ${fmtDate(a)} agora ${wb}, ${fmtDate(b)} agora ${wa}.` : `Movido: ${wa} saiu de ${fmtDate(a)} e foi para ${fmtDate(b)}.`, { actions: [{ label: 'Desfazer', run: desfazer }] });
}
if (typeof document !== 'undefined' && document.addEventListener) {
  let rfDe = null;
  document.addEventListener('dragstart', (e) => { const c = e.target.closest && e.target.closest('[data-rf-drag]'); if (!c) return; rfDe = c.dataset.rfDrag; try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', rfDe); } catch (x) {} c.classList.add('rf-arrastando'); });
  document.addEventListener('dragover', (e) => { if (!rfDe) return; const c = e.target.closest && e.target.closest('[data-rf-drag]'); if (!c) return; e.preventDefault(); document.querySelectorAll('.rf-alvo').forEach(x => x !== c && x.classList.remove('rf-alvo')); c.classList.add('rf-alvo'); });
  document.addEventListener('drop', (e) => { if (!rfDe) return; const c = e.target.closest && e.target.closest('[data-rf-drag]'); if (!c) return; e.preventDefault(); e.stopPropagation(); const de = rfDe; rfDe = null; rafaTrocar(de, c.dataset.rfDrag); });
  document.addEventListener('dragend', () => { rfDe = null; document.querySelectorAll('.rf-alvo,.rf-arrastando').forEach(x => x.classList.remove('rf-alvo', 'rf-arrastando')); });
}


/* Hover do calendário anual: 0→24f ao entrar e 24→36f ao sair. */
(() => {
  if (window.__rfYearHoverMotionBound) return;
  window.__rfYearHoverMotionBound = true;
  let ponteiroAnterior = null;
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') ponteiroAnterior = { x: e.clientX, y: e.clientY };
  }, { passive: true });
  document.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return;
    const mes = e.target.closest?.('.rf-year-month');
    if (!mes || mes.contains(e.relatedTarget)) return;
    const rect = mes.getBoundingClientRect();
    const dx = ponteiroAnterior ? e.clientX - ponteiroAnterior.x : 0;
    // CSS positivo gira no sentido horário: direita→esquerda é positivo.
    const sentido = Math.abs(dx) > 0.5 ? (dx < 0 ? 1 : -1) : (e.clientX >= (rect.left + rect.right) / 2 ? 1 : -1);
    const graus = 2 + Math.random() * 2;
    mes.style.setProperty('--rf-year-tilt', `${(sentido * graus).toFixed(2)}deg`);
  });
})();

/* V3.04.34 — compromisso do Rafa que vale o dia todo: sem "0h", com "(Dia todo)" depois do nome (fila 3b4ab383) */
function rfCompDiaTodo(c) { if (c.diaTodo) return true; const a = typeof rcHora === 'function' ? rcHora(c.ini) : 0, b = typeof rcHora === 'function' ? rcHora(c.fim) : 0; return a <= 0.01 && b >= 23.9; }
