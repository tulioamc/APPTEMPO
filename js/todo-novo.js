/* =====================================================================
   TO-DO NOVO (V3.05.95 no computador, V3.05.96 no celular; desenho do Tulio no Figma: TO-DO NOVO)
   Time Sheet: cartão preto. Página To-do: bloco preto com Hoje e Atrasados (lado a lado no computador).
   Computador: as ações da linha aparecem com o mouse em cima.
   Celular (até 860px): tocar na linha ou puxar para o lado abre os botões em sanfona.
   ===================================================================== */
const TDN_LARGO = '(min-width: 861px)';
const todoNovo = () => typeof window !== 'undefined' && !!window.matchMedia;   // sem navegador (testes) vale o desenho antigo
const tdnCel = () => todoNovo() && !window.matchMedia(TDN_LARGO).matches;
if (typeof window !== 'undefined' && window.matchMedia) { try { window.matchMedia(TDN_LARGO).addEventListener('change', () => render()); } catch (e) { /* navegador antigo: muda ao reabrir */ } }

/* Blocos abertos e fechados, guardados por tela (casa = Time Sheet, pag = página To-do). */
const TDN_ABERTO = { 'casa:hoje': true, 'pag:hoje': true, 'pag:atras': true, 'pag:amanha': true, 'pag:prox': true, 'pag:sem': true };
const tdnAberto = (k) => { const m = db.setting('todoBlocos', {}) || {}; return k in m ? !!m[k] : !!TDN_ABERTO[k]; };
ACTIONS['tdn-fold'] = (el) => { const k = el.dataset.k; db.setSetting('todoBlocos', { ...(db.setting('todoBlocos', {}) || {}), [k]: !tdnAberto(k) }); render(); };

const tdnPor = (k) => (a, b) => (a.data?.due || '\uffff').localeCompare(b.data?.due || '\uffff') || (a.created_at || '').localeCompare(b.created_at || '');
/* Separa os to-dos nos blocos da tela. */
function tdnBlocos() {
  const all = db.all('tempo_notices').filter(n => n.kind === 'todo');
  const hoje = todoToday(), am = ymd(new Date(Date.now() + 864e5));
  const ab = all.filter(n => n.status !== 'done').sort(tdnPor()), dia = (n) => todoDueDay(n);
  const alfa = todoSortMode() === 'alpha', ord = (l) => todoManualSort(l);
  const futuro = ab.filter(n => dia(n) && dia(n) > am);
  return { all, abertas: ab, feitas: todoFeitasHoje(all), hoje: ord(ab.filter(n => dia(n) === hoje)), atras: ab.filter(n => dia(n) && dia(n) < hoje), amanha: ord(ab.filter(n => dia(n) === am)), prox: alfa ? ord(futuro) : futuro, sem: ord(ab.filter(n => !dia(n))) };
}

/* Segunda linha do item: hora (só quando tem), ligação, duração, adiado e compromisso. */
function tdnMeta(t, comDia) {
  const d = t.data || {}; if (t.status === 'done') return '';
  const p = [];
  if (d.due) {
    const hora = todoSemHora(d) ? '' : d.end ? `${d.due.slice(11, 16)} às ${d.end}` : `${d.deadline ? 'até ' : ''}${d.due.slice(11, 16)}`;
    const txt = [comDia ? fmtDateShort(d.due.slice(0, 10)) : '', hora].filter(Boolean).join(' ');
    if (txt) p.push(`<span class="${hora && todoIsLate(t) ? 'late' : ''}">${esc(txt)}</span>`);
  }
  const lig = d.taskId ? null : d.project_id ? db.get('tempo_projects', d.project_id) : d.client_id ? db.get('tempo_clients', d.client_id) : null;
  if (lig) p.push(`<span>${esc(lig.name)}</span>`);
  if (d.est) { const real = d.taskId ? db.where('tempo_time_entries', e => e.task_id === d.taskId).reduce((s, e) => s + entryMs(e), 0) : 0; p.push(`<span>${real ? todoDurFmt(real / 60000) + ' / ' : 'est. '}${todoDurFmt(d.est)}</span>`); }
  if (d.adiou) p.push(`<span>adiado ${d.adiou}x</span>`);
  if (d.compromisso) p.push('<span>compromisso</span>');
  return p.length ? `<span class="tdn-meta">${p.join(' · ')}</span>` : '';
}
function tdnItemHTML(t, comDia) {
  const feito = t.status === 'done', sel = !feito && (S.todoSel || []).includes(t.id), id = esc(t.id);
  const bt = (act, ic, cor, dica) => `<button type="button" class="tdn-b ${cor}" data-act="${act}" data-id="${id}" aria-label="${dica}" data-tip="${dica}">${icon(ic)}</button>`;
  if (tdnCel()) {
    const x = tdnPux && tdnPux.id === t.id ? tdnPux.x : 0;
    return `<div class="todo tdn-r${feito ? ' done' : ''}${sel ? ' sel' : ''}" data-tid="${id}"${feito || todoSortMode() === 'alpha' ? '' : ' draggable="true"'}${x ? ` style="--dx:${x}px"` : ''}><input type="checkbox" data-act="todo-toggle" data-id="${id}" aria-label="${feito ? 'Reabrir' : 'Concluir'}: ${esc(t.title)}"${feito ? ' checked' : ''}><span class="tdn-tx" data-act="tdn-abre" role="button" tabindex="0" aria-expanded="${!!x}"><span class="tdn-nm">${esc(t.title)}</span>${tdnMeta(t, comDia)}</span>${x ? tdnSanfHTML(t.id, feito, x) : ''}</div>`;
  }
  const dica = [t.title, t.body, feito ? '' : 'Clique para editar. Shift+clique seleciona vários'].filter(Boolean).join('\n');
  return `<div class="todo tdn-r${feito ? ' done' : ''}${sel ? ' sel' : ''}" data-tid="${id}"${feito || todoSortMode() === 'alpha' ? '' : ' draggable="true"'}><input type="checkbox" data-act="todo-toggle" data-id="${id}" aria-label="${feito ? 'Reabrir' : 'Concluir'}: ${esc(t.title)}"${feito ? ' checked' : ''}><span class="tdn-tx" data-act="todo-modal" data-id="${id}" data-tip="${esc(dica)}"><span class="tdn-nm">${esc(t.title)}</span>${tdnMeta(t, comDia)}</span><span class="tdn-ac">${feito ? '' : bt('todo-play', 'play', 'preto', 'Começar registro') + bt('todo-modal', 'edit', 'roxo', 'Editar') + bt('todo-adiar', 'clock', 'ambar', 'Adiar um dia')}${bt('todo-apagar', 'trash', 'verm', 'Apagar')}</span></div>`;
}

const tdnChev = (k, nome) => { const ab = tdnAberto(k); return `<button type="button" class="tdn-cv" data-act="tdn-fold" data-k="${k}" aria-expanded="${ab}" aria-label="${ab ? 'Fechar' : 'Abrir'} ${nome}" data-tip="${ab ? 'Fechar' : 'Abrir'}">${icon(ab ? 'chevU' : 'chevD')}</button>`; };
function tdnCaixa(k, nome, itens, { feitas = [], comDia, vazio = '' } = {}) {
  if (!itens.length && !feitas.length && !vazio) return '';
  const ab = tdnAberto(k);
  return `<div class="tdn-box" data-cx="${k}"><div class="tdn-h"><b>${nome}</b><span class="tdn-q" data-tip="Abertos">${itens.length}</span>${feitas.length ? `<span class="tdn-q ok" data-tip="Concluídos hoje">${feitas.length}</span>` : ''}<span class="grow"></span>${tdnChev(k, nome)}</div>${ab ? `<div class="tdn-l">${itens.map(t => tdnItemHTML(t, comDia)).join('')}${!itens.length && vazio ? `<div class="tdn-vz">${vazio}</div>` : ''}${feitas.map(t => tdnItemHTML(t)).join('')}</div>` : ''}</div>`;
}
/* Blocos coloridos com um quadro branco por dia: Atrasados (vermelho, do mais recente ao mais antigo) e, no celular, Próximos (âmbar, do mais perto ao mais longe). */
const tdnDiaNome = (d) => { const t = (n) => ymd(new Date(Date.now() + n * 864e5)); return d === t(0) ? 'Hoje' : d === t(-1) ? 'Ontem' : d === t(1) ? 'Amanhã' : `${WEEKDAYS[parseYmd(d).getDay()]}, ${fmtDateShort(d)}`; };
function tdnDiasHTML(k, nome, cor, itens, sobe, botao = '') {
  if (!itens.length) return '';
  const cel = tdnCel(), by = {}; itens.forEach(t => { const d = todoDueDay(t); (by[d] = by[d] || []).push(t); });
  const fech = cel ? [] : db.setting('todoFoldOpen', []) || [], chaves = Object.keys(by).sort(); if (!sobe) chaves.reverse();
  const dias = chaves.map(d => {
    const fe = fech.includes(d), nm = tdnDiaNome(d);
    const cab = cel ? `<div class="tdn-dh">${nm}</div>` : `<button type="button" class="tdn-dh" data-act="todo-fold" data-set="todoFoldOpen" data-day="${d}" aria-expanded="${!fe}" data-tip="${fe ? 'Abrir' : 'Fechar'} este dia">${nm}${fe ? ` · ${by[d].length}` : ''}<span class="tdn-dcv">${icon(fe ? 'chevR' : 'chevD')}</span></button>`;
    return `<div class="todo-day tdn-dia">${cab}${fe ? '' : todoManualSort(by[d]).map(t => tdnItemHTML(t)).join('')}</div>`;
  }).join('');
  return `<div class="tdn-box tdn-dd ${cor}" data-cx="${k}"><div class="tdn-h"><b>${nome}</b><span class="tdn-q">${itens.length}</span><span class="grow"></span>${botao}${tdnChev(k, nome)}</div>${tdnAberto(k) ? `<div class="tdn-dias">${dias}</div>` : ''}</div>`;
}
const tdnAtrasHTML = (k, itens) => tdnDiasHTML(k, 'Atrasados', 'tdn-atras', itens, false, '<button type="button" class="tdn-tz" data-act="tdn-trazer" data-tip="Escolher quais passam para hoje">Trazer para hoje</button>');
/* Celular, aba Concluídas: um cartão por dia. */
function tdnFeitasHTML(all) {
  const by = {}, fech = db.setting('todoFold', []) || [];
  all.filter(n => n.status === 'done' && n.decision !== 'Dispensado').forEach(n => { const d = ymd(new Date(n.decided_at || n.created_at || Date.now())); (by[d] = by[d] || []).push(n); });
  return Object.keys(by).sort().reverse().map(d => { const ab = !fech.includes(d), nm = tdnDiaNome(d); return `<div class="tdn-box"><div class="tdn-h"><b>${nm}</b><span class="tdn-q ok">${by[d].length}</span><span class="grow"></span><button type="button" class="tdn-cv" data-act="tdn-feitos" data-set="todoFold" data-day="${d}" aria-expanded="${ab}" aria-label="${ab ? 'Fechar' : 'Abrir'} ${nm}">${icon(ab ? 'chevU' : 'chevD')}</button></div>${ab ? `<div class="tdn-l">${by[d].map(t => tdnItemHTML(t)).join('')}</div>` : ''}</div>`; }).join('') || '<div class="tdn-box"><div class="tdn-vz">Nada concluído ainda.</div></div>';
}
/* Barra do dia: um pedaço por to-do; acima de 20, barra contínua. */
function tdnProgHTML(b) {
  const f = b.feitas.length, falta = b.hoje.length + b.atras.length, n = f + falta;
  const barra = n > 20 ? `<div class="tdn-bar uma"><i style="--p:${f / n}"></i></div>` : `<div class="tdn-bar">${Array.from({ length: n || 1 }, (_, i) => `<i${i < f ? ' class="f"' : ''}></i>`).join('')}</div>`;
  return `${barra}<div class="tdn-n"><b>${falta ? `Falta${falta === 1 ? '' : 'm'} ${falta}` : n ? 'Tudo feito' : 'Nada para hoje'}</b>${n ? `<span>${f} de ${n} feita${n === 1 ? '' : 's'}</span>` : ''}</div>`;
}
const tdnFormHTML = (ph) => `<form class="tdn-f" onsubmit="event.preventDefault();ACTIONS['todo-add']()"><input id="todo-new" placeholder="${ph}" aria-label="Novo to-do" autocomplete="off" oninput="todoAlarmPeek(this)"><label id="todo-alarm-wrap" class="row gap-s small" style="display:none;align-items:center;white-space:nowrap"><input type="checkbox" id="todo-alarm"> Alarme</label><button class="tdn-mais" data-act="todo-add" aria-label="Adicionar" data-tip="Adicionar">${icon('plus')}</button></form>`;

/* Cartão da lateral do Time Sheet. */
function tdnCasaHTML() {
  const b = tdnBlocos(), n = b.feitas.length, k = 'casa:feitos', ab = tdnAberto(k);
  const hojeAb = tdnAberto('casa:hoje');
  const pe = n ? `<div class="tdn-fe"><button type="button" class="tdn-fh" data-act="tdn-fold" data-k="${k}" aria-expanded="${ab}" data-tip="${ab ? 'Fechar' : 'Ver os concluídos de hoje'}"><i class="tdn-ok"></i><b>${n} concluído${n === 1 ? '' : 's'} hoje</b><span class="grow"></span><span class="tdn-cv">${icon(ab ? 'chevU' : 'chevD')}</span></button>${ab ? b.feitas.map(t => tdnItemHTML(t)).join('') : ''}</div>` : '';
  const hoje = `<div class="tdn-box" data-cx="casa:hoje"><div class="tdn-h"><b>Hoje</b><span class="tdn-q" data-tip="Abertos">${b.hoje.length}</span><span class="grow"></span>${tdnChev('casa:hoje', 'Hoje')}</div>${hojeAb ? `<div class="tdn-l">${b.hoje.map(t => tdnItemHTML(t)).join('') || '<div class="tdn-vz">Nada aberto para hoje.</div>'}</div>` : ''}${pe}</div>`;
  return `<div class="card tdn casa"><div class="tdn-t"><b>To-do</b><button type="button" class="tdn-p" data-act="go" data-route="todo" data-tip="Abre a página To-do">Ver todos</button></div>
    ${tdnFormHTML('Ex.: Pegar Rafa às 16h')}<div class="tdn-prog">${tdnProgHTML(b)}</div>${todoSelBarHTML()}
    ${hoje}${tdnAtrasHTML('casa:atras', b.atras)}${tdnCaixa('casa:prox', 'Próximos', [...b.amanha, ...b.prox, ...b.sem], { comDia: true })}</div>`;
}

/* Página To-do. */
function tdnPaginaHTML() {
  const cel = tdnCel(), b = tdnBlocos(), tab = (cel ? ['hoje', 'open', 'feitas'] : ['hoje', 'open', 'feitas', 'todas']).includes(S.todoTab) ? S.todoTab : 'hoje';
  const TABS = [['hoje', 'Hoje', b.hoje.length + b.atras.length], ['open', 'Abertas', b.abertas.length], ['feitas', 'Concluídas'], ['todas', 'Todas']].slice(0, cel ? 3 : 4);
  const alfa = todoSortMode() === 'alpha';
  const sug = tab === 'hoje' || tab === 'open' ? todoSuggestions() : [], fixos = tab === 'open' ? db.setting('todoFixed', []) || [] : [];
  const cx = (nome, corpo) => `<div class="tdn-box"><div class="tdn-h"><b>${nome}</b></div>${corpo}</div>`;
  const sugHTML = sug.length ? cx('Sugestões', sug.map(x => `<div class="tdn-r tdn-sg"><span class="tdn-tx">${esc(x.title)}${x.deadline ? `<span class="tdn-meta"><span class="${x.deadline === todoToday() ? 'late' : ''}">${x.deadline === todoToday() ? 'entrega hoje' : 'prazo ' + fmtDate(x.deadline)}</span></span>` : ''}</span><button type="button" class="tdn-p" data-act="todo-suggest" data-title="${esc(x.title)}" data-deadline="${x.deadline || ''}" data-task="${x.taskId || ''}">Criar to-do</button></div>`).join('')) : '';
  const fixHTML = fixos.length ? cx('Fixos', fixos.map(f => `<div class="tdn-r tdn-sg"><span class="tdn-tx">${esc(f.title)}<span class="tdn-meta">${f.days.length === 7 ? 'todo dia' : f.days.map(d => TODO_DAY_NAMES[d]).join(', ')}</span></span><button type="button" class="tdn-b verm" data-act="todo-fixed-del" data-id="${esc(f.id)}" aria-label="Remover fixo" data-tip="Remover fixo">${icon('trash')}</button></div>`).join('')) : '';
  let corpo;
  if (cel && tab === 'feitas') corpo = tdnFeitasHTML(b.all);
  else if (tab === 'feitas' || tab === 'todas') corpo = `<div class="tdn-hist">${tab === 'todas' ? todoTodasHTML(b.all) : todoGroupsHTML(b.all.filter(n => n.status === 'done' && n.decision !== 'Dispensado'))}</div>`;
  else {
    const hoje = tdnCaixa('pag:hoje', 'Hoje', b.hoje, { feitas: b.feitas, vazio: 'Nada aberto para hoje.' }), atras = tdnAtrasHTML('pag:atras', b.atras);
    const am = tab === 'open' && !cel ? tdnCaixa('pag:amanha', 'Amanhã', b.amanha) : '', px = tab !== 'open' ? '' : cel ? tdnDiasHTML('pag:prox', 'Próximos', 'tdn-ambar', [...b.amanha, ...b.prox], true) : tdnCaixa('pag:prox', 'Próximos', b.prox, { comDia: true }), sd = tab === 'open' ? tdnCaixa('pag:sem', 'Sem data', b.sem) : '';
    const esq = hoje + am + fixHTML, dir = atras + px + sd + sugHTML;
    corpo = `<div class="tdn-cols${dir ? '' : ' uma'}"><div>${esq}</div>${dir ? `<div>${dir}</div>` : ''}</div>`;
  }
  const tabs = `<div class="tdn-tabs">${TABS.map(([v, l, n]) => `<button type="button" class="${tab === v ? 'on' : ''}" data-act="todo-tab" data-v="${v}" aria-pressed="${tab === v}">${l}${n ? ' ' + n : ''}</button>`).join('')}</div>`;
  const dica = cel && tab !== 'feitas' && b.abertas.length && (S.todoDicaFica || !db.setting('todoDicaPuxar', false)) ? '<div class="tdn-dica"><span>Toque na linha ou puxe para o lado para editar, adiar ou apagar.</span><button type="button" data-act="tdn-dica-ok">Ok</button></div>' : '';
  if (cel) return `<div class="tdn-pag tdn-cel"><div class="tdn pag">${tabs}<div class="tdn-prog">${tdnProgHTML(b)}</div>${dica}${todoSelBarHTML()}${corpo}</div>${todoRelatorioHTML(b.all)}<div class="tdn-pe">${tdnFormHTML('Ex.: Pegar Rafa às 16h')}</div></div>`;
  return `<div class="tdn-pag"><div class="tdn pag"><div class="tdn-topo">${tabs}${tdnFormHTML('Ex.: Pegar Rafa às 16h · fixo: Pagar Rafa !seg,qua')}<button type="button" class="tdn-p" data-act="todo-sort" data-v="${alfa ? 'manual' : 'alpha'}" data-tip="${alfa ? 'Em ordem alfabética. Clique para voltar à sua ordem' : 'Na sua ordem (arraste para mudar). Clique para ver de A a Z'}">${alfa ? 'Minha ordem' : 'A–Z'}</button></div>
    <div class="tdn-prog">${tdnProgHTML(b)}</div>${todoSelBarHTML()}${corpo}</div>${todoRelatorioHTML(b.all)}</div>`;
}

/* Botões do topo (celular): a ordem A–Z fica ao lado do ✱. */
const tdnTopoHTML = () => { if (!tdnCel()) return ''; const alfa = todoSortMode() === 'alpha'; return `<button type="button" class="btn tdn-az${alfa ? ' on' : ''}" data-act="todo-sort" data-v="${alfa ? 'manual' : 'alpha'}" aria-pressed="${alfa}" aria-label="${alfa ? 'Voltar à minha ordem' : 'Ordenar de A a Z'}">A–Z</button>`; };
ACTIONS['tdn-feitos'] = (el) => ACTIONS['todo-fold'](el);
ACTIONS['tdn-dica-ok'] = () => { S.todoDicaFica = false; db.setSetting('todoDicaPuxar', true); render(); };

/* ---- Celular: puxar a linha abre os botões em sanfona (escolha do Tulio, 29/12) ----
   A dobra fica na divisão entre os botões: Editar entra, Adiar sai, Apagar entra. O fundo da sanfona é preto.
   tdnPux guarda a linha aberta e quanto; o HTML da linha sai daí, então um redesenho no meio não fecha nada. */
let tdnPux = null;
const TDN_W = 66, tdnBts = (feito) => (feito ? [] : [['todo-modal', 'edit', 'roxo', 'Editar'], ['todo-adiar', 'clock', 'ambar', 'Adiar']]).concat([['todo-apagar', 'trash', 'verm', 'Apagar']]);
function tdnDobra(n, i, x) {
  const c = Math.min(1, Math.max(0, -x / (n * TDN_W))), a = Math.acos(c), k = Math.max(1, -x / (n * TDN_W)), z = -TDN_W * Math.sin(a), f = (v) => +v.toFixed(3);
  return `transform:translate3d(${f(-(n - i) * TDN_W * c * k)}px,0,${i % 2 ? f(z) : 0}px) rotateY(${f(i % 2 ? -a : a)}rad) scaleX(${f(k)});--s:${f(Math.sin(a))}${c < .02 ? ';visibility:hidden' : ''}`;
}
function tdnSanfHTML(id, feito, x) {
  const l = tdnBts(feito);
  return `<span class="tdn-sf" style="width:${Math.max(0, -x)}px">${l.map(([act, ic, cor, nm], i) => `<button type="button" class="${cor}" data-act="${act}" data-id="${esc(id)}" style="${tdnDobra(l.length, i, x)}">${icon(ic)}<b>${nm}</b></button>`).join('')}</span>`;
}
const tdnLinha = (id) => id ? document.querySelector(`.tdn .tdn-r[data-tid="${CSS.escape(id)}"]`) : null;
/* Põe a linha aberta em x pixels (0 = fechada). */
function tdnPoe(id, x) {
  const r = tdnLinha(id); x = Math.round(x * 10) / 10; tdnPux = x ? { id, x } : null; if (!r) return;
  let sf = r.querySelector('.tdn-sf'); const tx = r.querySelector('.tdn-tx');
  if (!x) { r.removeAttribute('style'); if (sf) sf.remove(); if (tx) tx.setAttribute('aria-expanded', 'false'); return; }
  r.setAttribute('style', `--dx:${x}px`); if (tx) tx.setAttribute('aria-expanded', 'true');
  if (!sf) { r.insertAdjacentHTML('beforeend', tdnSanfHTML(id, r.classList.contains('done'), x)); return; }
  sf.setAttribute('style', `width:${Math.max(0, -x)}px`); const b = [...sf.children]; b.forEach((e, i) => e.setAttribute('style', tdnDobra(b.length, i, x)));
}
let tdnQuadro = 0;
function tdnVai(id, alvo) {
  cancelAnimationFrame(tdnQuadro); const de = tdnPux && tdnPux.id === id ? tdnPux.x : 0;
  if (afSemMovimento()) return tdnPoe(id, alvo);
  const t0 = performance.now(), f = (t) => { const k = Math.min(1, Math.max(0, (t - t0) / 260)); tdnPoe(id, k < 1 ? de + (alvo - de) * (1 - (1 - k) ** 3) : alvo); if (k < 1) tdnQuadro = requestAnimationFrame(f); };
  tdnQuadro = requestAnimationFrame(f);
}
const tdnFecha = () => { if (tdnPux) { cancelAnimationFrame(tdnQuadro); const id = tdnPux.id; tdnLinha(id) ? tdnVai(id, 0) : tdnPoe(id, 0); } };
const tdnAbreEm = (r) => -TDN_W * tdnBts(r.classList.contains('done')).length;
ACTIONS['tdn-abre'] = (el) => {
  const r = el.closest('.tdn-r'), id = r.dataset.tid, aberta = !!tdnPux && tdnPux.id === id;
  if (tdnPux && !aberta) tdnPoe(tdnPux.id, 0);
  tdnVai(id, aberta ? 0 : tdnAbreEm(r)); tdnAprendeu();
};
/* Já usou: a dica não aparece na próxima vez que o app abrir; agora ela fica, para a lista não pular debaixo do dedo. */
const tdnAprendeu = () => { if (!db.setting('todoDicaPuxar', false)) { S.todoDicaFica = true; db.setSetting('todoDicaPuxar', true); } };
if (typeof window !== 'undefined' && window.matchMedia && typeof document !== 'undefined') {
  let d = null, puxou = 0;
  document.addEventListener('pointerdown', (e) => {
    if (!tdnCel() || !e.target.closest) return;
    const r = e.target.closest('.tdn .tdn-r[data-tid]');
    if (tdnPux && (!r || r.dataset.tid !== tdnPux.id)) tdnFecha();   // tocou fora: fecha a que estava aberta
    d = r && e.isPrimary ? { r, id: r.dataset.tid, x: e.clientX, y: e.clientY, t: Date.now(), base: tdnPux && tdnPux.id === r.dataset.tid ? tdnPux.x : 0, vai: false } : null;
  }, true);
  document.addEventListener('pointermove', (e) => {
    if (!d || !e.isPrimary) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.vai) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { d = null; return; }
      if (Math.abs(dx) < 8 || (dx > 0 && !d.base)) return;
      d.vai = true; cancelAnimationFrame(tdnQuadro); try { d.r.setPointerCapture(e.pointerId); } catch (x) { /* o ponteiro já saiu */ }
    }
    const max = tdnAbreEm(d.r); let x = d.base + dx; if (x > 0) x = 0; if (x < max) x = max + (x - max) * .25;
    tdnPoe(d.id, x);
  }, { passive: true });
  const solta = (e) => {
    if (!d || !d.vai) { d = null; return; }
    const max = tdnAbreEm(d.r), x = tdnPux ? tdnPux.x : 0, rapido = Date.now() - d.t < 260 && Math.abs(e.clientX - d.x) > 30, abre = e.type !== 'pointercancel' && (rapido ? e.clientX < d.x : x < max * (d.base ? .75 : .45));
    puxou = Date.now(); tdnVai(d.id, abre ? max : 0); if (abre) tdnAprendeu(); d = null;
  };
  document.addEventListener('pointerup', solta); document.addEventListener('pointercancel', solta);
  document.addEventListener('dragstart', (e) => { if (d && d.vai) e.preventDefault(); }, true);
  document.addEventListener('click', (e) => {
    if (!tdnCel() || !e.target.closest) return;
    if (Date.now() - puxou < 350) { puxou = 0; if (e.target.closest('.tdn-r')) { e.preventDefault(); e.stopPropagation(); } return; }   // o clique que sobra depois de puxar
    if (e.target.closest('.tdn-sf button')) { setTimeout(tdnFecha, 0); return; }
    if (e.target.matches('.tdn .tdn-r[data-tid]')) e.target.querySelector(e.clientX - e.target.getBoundingClientRect().left < 48 ? 'input' : '.tdn-tx').click();   // folga em volta da bolinha e do nome
  }, true);
}

/* ---- Ações novas ---- */
/* Criou sem data (ou para outro dia) e o item foi para um bloco que não está à vista: avisa onde ficou. */
const tdnAddAntes = ACTIONS['todo-add'];
ACTIONS['todo-add'] = (el) => {
  const tinha = new Set(db.where('tempo_notices', n => n.kind === 'todo').map(n => n.id)); tdnAddAntes(el);
  if (!todoNovo()) return;
  const n = db.where('tempo_notices', x => x.kind === 'todo' && !tinha.has(x.id))[0]; if (!n) return;
  const dia = todoDueDay(n), casa = S.route !== 'todo'; if (dia === todoToday() || (casa ? tdnAberto('casa:prox') : S.todoTab === 'open')) return;
  toast(`Criado ${dia ? 'para ' + fmtDateShort(dia) : 'sem data'}: está em ${casa ? 'Próximos' : 'Abertas'}`, { ms: 6000, actions: [{ label: 'Pôr em hoje', run: () => { todoMoverDia(n.id, todoToday()); db.emit(); todoAlarmSync(); } }] });
};
ACTIONS['todo-adiar'] = (el) => {
  const n = db.get('tempo_notices', el.dataset.id); if (!n || n.status === 'done') return;
  const hoje = todoToday(), de = todoDueDay(n), base = parseYmd(de && de > hoje ? de : hoje); base.setDate(base.getDate() + 1);
  const dia = ymd(base); todoMoverDia(n.id, dia); db.emit(); todoAlarmSync();
  toast(`Adiado para ${dia === ymd(new Date(Date.now() + 864e5)) ? 'amanhã' : fmtDateShort(dia)}`, { ms: 5000, actions: [{ label: 'Desfazer', run: () => db.undo() }] });
};
ACTIONS['todo-apagar'] = (el) => { ACTIONS['todo-del'](el); toast('To-do apagado', { ms: 5000, actions: [{ label: 'Desfazer', run: () => db.undo() }] }); };
ACTIONS['tdn-trazer'] = () => {
  const l = tdnBlocos().atras.slice().sort((a, b) => b.data.due.localeCompare(a.data.due)); if (!l.length) return;
  const ly = openLayer({ html: `<div class="dh"><h2>Trazer para hoje</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div>
    <div class="db stack tdn-esc"><label class="check small"><input type="checkbox" data-todos checked> Todos</label>${l.map(n => `<label class="check"><input type="checkbox" data-tz="${esc(n.id)}" checked><span class="grow">${esc(n.title)}</span><span class="small muted">${fmtDateShort(todoDueDay(n))}</span></label>`).join('')}</div>
    <div class="df"><span class="grow"></span><button class="btn" data-act="close-layer">Cancelar</button><button class="btn primary" data-x="ok">Trazer ${l.length}</button></div>` });
  const cks = () => [...ly.box.querySelectorAll('[data-tz]')], ok = ly.box.querySelector('[data-x="ok"]'), todos = ly.box.querySelector('[data-todos]');
  ly.box.addEventListener('change', (e) => {
    if (e.target === todos) cks().forEach(c => { c.checked = todos.checked; });
    const n = cks().filter(c => c.checked).length; todos.checked = n === l.length; ok.textContent = `Trazer ${n}`; ok.disabled = !n;
  });
  ok.addEventListener('click', () => { const ids = cks().filter(c => c.checked).map(c => c.dataset.tz); ids.forEach(id => todoMoverDia(id, todoToday())); ly.close(); db.emit(); todoAlarmSync(); toast(`${ids.length} ${ids.length === 1 ? 'to-do' : 'to-dos'} para hoje`); });
};

/* ---- Animação de concluir e reabrir ("Varrida", escolhida em 29/12) ----
   O verde corre da bolinha até o fim da linha e o texto é riscado; antes de terminar, a linha já começa a andar, sem parada.
   Quando a linha continua na mesma lista, a tela vai logo para o estado final e a animação só mostra o caminho. */
const tdnDesenha = () => { if (typeof _rolouEm !== 'undefined') _rolouEm = 0; render({ soSeMudou: true }); };   // no celular o redesenho espera a rolagem parar; aqui precisa ser já
const TDN_CURVA = 'cubic-bezier(.45, 0, .15, 1)';
function tdnPinta(r, feito, fill) {
  const adia = feito && typeof anFeito === 'function' ? anFeito(r.querySelector('input[type=checkbox]'), true) : 0;   // a bolinha abre em "Feito" e o verde segue dela pela linha
  const ms = feito ? 340 : 240, ck = r.querySelector('input[type=checkbox]'), nm = r.querySelector('.tdn-nm');
  const cheio = 'circle(110% at 24px 50%)', nada = 'circle(0px at 24px 50%)', op = { duration: ms, delay: adia, easing: 'cubic-bezier(.4, 0, .6, 1)', fill };
  if (ck && !adia) ck.animate([{ transform: 'scale(1)' }, { transform: 'scale(.72)', offset: .3 }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' });
  if (nm) nm.animate([{ backgroundSize: feito ? '0 1px' : '100% 1px' }, { backgroundSize: feito ? '100% 1px' : '0 1px' }], op);
  return r.animate([{ opacity: 1, clipPath: feito ? nada : cheio }, { opacity: 1, clipPath: feito ? cheio : nada }], { ...op, pseudoElement: '::before' });
}
function tdnTroca(el, n) {
  const r = el.closest ? el.closest('.tdn .tdn-r') : null;
  if (!r || !r.animate || !todoNovo() || afSemMovimento()) return false;
  if (r._indo) return true;
  if (tdnPux) { cancelAnimationFrame(tdnQuadro); tdnPoe(tdnPux.id, 0); }
  const feito = n.status !== 'done', id = n.id, lista = r.closest('.tdn-l');
  const grava = () => db.update('tempo_notices', id, { status: feito ? 'done' : 'open', decided_at: feito ? nowISO() : null }, true);
  const fica = !!(lista && r.closest('[data-cx="pag:hoje"]') && todoDueDay(n) === todoToday());
  r._indo = true;
  const espera = (feito ? 230 : 130) + (feito && typeof anPode === 'function' && anPode() && typeof AN_FEITO !== 'undefined' ? AN_FEITO : 0), anda = feito ? 440 : 360;
  requestAnimationFrame(() => {   // depois do clique: o navegador ainda ia devolver a caixinha ao estado antigo
    if (fica && lista.isConnected) {
      const linhas = () => [...lista.querySelectorAll(':scope > .tdn-r')], y0 = new Map(linhas().map(x => [x.dataset.tid, x.getBoundingClientRect().top - lista.getBoundingClientRect().top]));
      grava(); tdnDesenha(); db.emit(); r._indo = false;
      linhas().forEach(x => {
        x.getAnimations({ subtree: true }).forEach(a => a.cancel());
        const meu = x.dataset.tid === id; if (meu) { x._indo = false; tdnPinta(x, feito, 'backwards'); }
        const de = y0.get(x.dataset.tid), dy = de === undefined ? 0 : de - (x.getBoundingClientRect().top - lista.getBoundingClientRect().top); if (!dy) return;
        if (meu) x.style.zIndex = 2;
        const solta = () => { x.style.zIndex = ''; };
        x.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: anda, delay: espera, easing: TDN_CURVA, fill: 'backwards' }).finished.then(solta, solta);
      });
      return;
    }
    /* A linha sai daqui (Time Sheet, Atrasados, outro dia): grava já, anda e só então redesenha. */
    grava(); r.classList.add(feito ? 'vai' : 'volta'); tdnPinta(r, feito, 'both');
    const prog = r.closest('.tdn').querySelector('.tdn-prog'); if (prog) morphInto(prog, tdnProgHTML(tdnBlocos()));
    const cx = r.closest('.tdn-box'), pe = feito && cx && cx.querySelector(':scope > .tdn-fe'), op = { duration: anda, delay: espera, easing: TDN_CURVA, fill: 'both' }, c = getComputedStyle(r);
    let alvo = r, copia = null;
    if (pe) {   // desce até a faixa verde de concluídos e some atrás dela
      copia = r.cloneNode(true); copia.removeAttribute('data-tid'); copia.classList.add('tdn-copia'); copia.setAttribute('aria-hidden', 'true');
      const t = r.getBoundingClientRect(), b = cx.getBoundingClientRect(); copia.style.top = t.top - b.top + 'px'; copia.style.height = t.height + 'px'; cx.appendChild(copia); tdnPinta(copia, true, 'both');
      copia.animate([{ transform: 'none' }, { transform: `translateY(${pe.getBoundingClientRect().top - t.top - t.height}px)` }], op);
      r.style.visibility = 'hidden';
    }
    const zero = { height: '0px', minHeight: '0px', paddingTop: '0px', paddingBottom: '0px', borderTopWidth: '0px', opacity: pe ? 1 : 0 };
    alvo.animate([{ height: c.height, minHeight: '0px', paddingTop: c.paddingTop, paddingBottom: c.paddingBottom, borderTopWidth: c.borderTopWidth, opacity: 1 }, zero], op);
    setTimeout(() => { if (copia) copia.remove(); tdnDesenha(); db.emit(); r._indo = false; if (r.isConnected) { r.getAnimations({ subtree: true }).forEach(a => a.cancel()); r.classList.remove('vai', 'volta'); r.style.visibility = ''; } }, espera + anda);
  });
  return true;
}
