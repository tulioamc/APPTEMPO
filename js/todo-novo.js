/* =====================================================================
   TO-DO NOVO (V3.05.95 no computador, V3.05.96 no celular; desenho do Tulio no Figma: TO-DO NOVO)
   Time Sheet: cartão na lateral. Página To-do: Hoje e Atrasados (lado a lado no computador).
   Computador (V3.05.101): fundo branco, Hoje preto, outros blocos cinza. Celular: tudo preto.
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
  return { all, abertas: ab, feitas: todoFeitasHoje(all), hoje: ord(ab.filter(n => dia(n) === hoje)), atras: ab.filter(n => dia(n) && dia(n) < hoje), amanha: ord(ab.filter(n => dia(n) === am)), prox: alfa ? ord(futuro) : ord(futuro).sort((a, b) => dia(a).localeCompare(dia(b))), sem: ord(ab.filter(n => !dia(n))) };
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
    return `<div class="todo tdn-r${feito ? ' done' : ''}${sel ? ' sel' : ''}" data-tid="${id}"${feito || todoSortMode() === 'alpha' ? '' : ` draggable="true" data-dia="${todoDueDay(t) || ''}"`}${x ? ` style="--dx:${x}px"` : ''}><input type="checkbox" data-act="todo-toggle" data-id="${id}" aria-label="${feito ? 'Reabrir' : 'Concluir'}: ${esc(t.title)}"${feito ? ' checked' : ''}><span class="tdn-tx" data-act="tdn-abre" role="button" tabindex="0" aria-expanded="${!!x}"><span class="tdn-nm">${esc(t.title)}</span>${tdnMeta(t, comDia)}</span>${x ? tdnSanfHTML(t.id, feito, x) : ''}</div>`;
  }
  const dica = [t.title, t.body, feito ? '' : 'Clique para editar. Shift+clique seleciona vários'].filter(Boolean).join('\n');
  return `<div class="todo tdn-r${feito ? ' done' : ''}${sel ? ' sel' : ''}" data-tid="${id}"${feito || todoSortMode() === 'alpha' ? '' : ` draggable="true" data-dia="${todoDueDay(t) || ''}"`}><input type="checkbox" data-act="todo-toggle" data-id="${id}" aria-label="${feito ? 'Reabrir' : 'Concluir'}: ${esc(t.title)}"${feito ? ' checked' : ''}><span class="tdn-tx" data-act="todo-modal" data-id="${id}" data-tip="${esc(dica)}"><span class="tdn-nm">${esc(t.title)}</span>${tdnMeta(t, comDia)}</span><span class="tdn-ac">${feito ? '' : bt('todo-play', 'play', 'preto', 'Começar registro') + bt('todo-modal', 'edit', 'roxo', 'Editar') + bt('todo-adiar', 'clock', 'ambar', 'Adiar um dia')}${bt('todo-apagar', 'trash', 'verm', 'Apagar')}</span></div>`;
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
  return Object.keys(by).sort().reverse().map(d => { const ab = !fech.includes(d), nm = tdnDiaNome(d); return `<div class="tdn-box" data-cx="feitas:${d}"><div class="tdn-h"><b>${nm}</b><span class="tdn-q ok">${by[d].length}</span><span class="grow"></span><button type="button" class="tdn-cv" data-act="tdn-feitos" data-set="todoFold" data-day="${d}" aria-expanded="${ab}" aria-label="${ab ? 'Fechar' : 'Abrir'} ${nm}">${icon(ab ? 'chevU' : 'chevD')}</button></div>${ab ? `<div class="tdn-l">${by[d].map(t => tdnItemHTML(t)).join('')}</div>` : ''}</div>`; }).join('') || '<div class="tdn-box"><div class="tdn-vz">Nada concluído ainda.</div></div>';
}
/* Barra do dia: um pedaço por to-do; acima de 20, barra contínua. */
function tdnProgHTML(b) {
  const f = b.feitas.length, falta = b.hoje.length + b.atras.length, n = f + falta;
  const barra = n > 20 ? `<div class="tdn-bar uma"><i style="--p:${f / n}"></i></div>` : `<div class="tdn-bar">${Array.from({ length: n || 1 }, (_, i) => `<i${i < f ? ' class="f"' : ''}></i>`).join('')}</div>`;
  return `${barra}<div class="tdn-n"><b>${falta ? `Falta${falta === 1 ? '' : 'm'} ${falta}` : n ? 'Tudo feito' : 'Nada para hoje'}</b>${n ? `<span>${f} de ${n} feita${n === 1 ? '' : 's'}</span>` : ''}</div>`;
}
const tdnFormHTML = (ph) => `<form class="tdn-f" onsubmit="event.preventDefault();ACTIONS['todo-add']()"><input id="todo-new" placeholder="${ph}" aria-label="Novo to-do" autocomplete="off" oninput="todoAlarmPeek(this)"><label id="todo-alarm-wrap" class="row gap-s small" style="display:none;align-items:center;white-space:nowrap"><input type="checkbox" id="todo-alarm"> Alarme</label><button class="tdn-mais" data-act="todo-add" aria-label="Adicionar" data-tip="Adicionar">${icon('plus')}</button></form>`;

/* V3.05.111: sem nada aberto e com algo já feito hoje, a frase vira a comemoração (js/animacoes-5.js). */
const tdnVazioHoje = (b) => b.feitas.length && !b.atras.length && typeof a5TudoHTML === 'function' ? a5TudoHTML() : 'Nada aberto para hoje.';
/* Cartão da lateral do Time Sheet. */
function tdnCasaHTML() {
  const b = tdnBlocos(), n = b.feitas.length, k = 'casa:feitos', ab = tdnAberto(k);
  const hojeAb = tdnAberto('casa:hoje');
  const pe = n ? `<div class="tdn-fe"><button type="button" class="tdn-fh" data-act="tdn-fold" data-k="${k}" aria-expanded="${ab}" data-tip="${ab ? 'Fechar' : 'Ver os concluídos de hoje'}"><i class="tdn-ok"></i><b>${n} concluído${n === 1 ? '' : 's'} hoje</b><span class="grow"></span><span class="tdn-cv">${icon(ab ? 'chevU' : 'chevD')}</span></button>${ab ? b.feitas.map(t => tdnItemHTML(t)).join('') : ''}</div>` : '';
  const hoje = `<div class="tdn-box" data-cx="casa:hoje"><div class="tdn-h"><b>Hoje</b><span class="tdn-q" data-tip="Abertos">${b.hoje.length}</span><span class="grow"></span>${tdnChev('casa:hoje', 'Hoje')}</div>${hojeAb ? `<div class="tdn-l">${b.hoje.map(t => tdnItemHTML(t)).join('') || `<div class="tdn-vz">${tdnVazioHoje(b)}</div>`}</div>` : ''}${pe}</div>`;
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
    /* V3.05.119 (Tulio): no celular, Hoje e Abertas são a mesma lista. As abertas ficam embaixo de Hoje; tocar em Abertas corre até elas e abre. */
    const hoje = tdnCaixa('pag:hoje', 'Hoje', b.hoje, { feitas: b.feitas, vazio: tdnVazioHoje(b) }), atras = tdnAtrasHTML('pag:atras', b.atras);
    const am = tab === 'open' && !cel ? tdnCaixa('pag:amanha', 'Amanhã', b.amanha) : '', px = cel ? tdnDiasHTML('cel:prox', 'Próximos', 'tdn-ambar', [...b.amanha, ...b.prox], true) : tab !== 'open' ? '' : tdnCaixa('pag:prox', 'Próximos', b.prox, { comDia: true }), sd = cel || tab === 'open' ? tdnCaixa(cel ? 'cel:sem' : 'pag:sem', 'Sem data', b.sem) : '';
    const esq = hoje + am + fixHTML, dir = atras + px + sd + sugHTML;
    corpo = `<div class="tdn-cols${dir ? '' : ' uma'}"><div>${esq}</div>${dir ? `<div${cel ? ' data-abertas' : ''}>${dir}</div>` : ''}</div>`;
  }
  const tabs = `<div class="tdn-tabs">${TABS.map(([v, l, n]) => `<button type="button" class="${tab === v ? 'on' : ''}" data-act="todo-tab" data-v="${v}" aria-pressed="${tab === v}">${l}${n ? ' ' + n : ''}</button>`).join('')}</div>`;
  const dica = cel && tab !== 'feitas' && b.abertas.length && (S.todoDicaFica || !db.setting('todoDicaPuxar', false)) ? '<div class="tdn-dica"><span>Toque na linha ou puxe para o lado para editar, adiar ou apagar.</span><button type="button" data-act="tdn-dica-ok">Ok</button></div>' : '';
  if (cel) return `<div class="tdn-pag tdn-cel"><div class="tdn pag">${tabs}<div class="tdn-prog">${tdnProgHTML(b)}</div>${dica}${todoSelBarHTML()}${corpo}</div>${todoRelatorioHTML(b.all)}<div class="tdn-pe">${tdnFormHTML('Ex.: Pegar Rafa às 16h')}</div></div>`;
  return `<div class="tdn-pag"><div class="tdn pag"><div class="tdn-topo">${tabs}${tdnFormHTML('Ex.: Pegar Rafa às 16h · fixo: Pagar Rafa !seg,qua')}<button type="button" class="tdn-p" data-act="todo-sort" data-v="${alfa ? 'manual' : 'alpha'}" data-tip="${alfa ? 'Em ordem alfabética. Clique para voltar à sua ordem' : 'Na sua ordem (arraste para mudar). Clique para ver de A a Z'}">${alfa ? 'Minha ordem' : 'A–Z'}</button></div>
    <div class="tdn-prog">${tdnProgHTML(b)}</div>${todoSelBarHTML()}${corpo}</div>${todoRelatorioHTML(b.all)}</div>`;
}

/* Celular: Abertas abre os blocos dela (com a animação do chevron) e leva a tela até lá; Hoje volta ao topo. */
const tdnAbaAntes = ACTIONS['todo-tab'];
ACTIONS['todo-tab'] = (el) => {
  const v = el.dataset.v, noCel = tdnCel(); tdnAbaAntes(el); if (!noCel || v === 'feitas') return;
  if (typeof _rolouEm !== 'undefined') _rolouEm = 0; render();
  const vai = (alvo) => { const s = { behavior: afSemMovimento() ? 'auto' : 'smooth' }; if (alvo) alvo.scrollIntoView({ ...s, block: 'start' }); else window.scrollTo({ ...s, top: 0 }); };
  if (v !== 'open') return vai(null);
  document.querySelectorAll('.tdn-cel [data-abertas] [data-act="tdn-fold"][aria-expanded="false"]').forEach(b => b.click());
  setTimeout(() => { if (S.route === 'todo' && S.todoTab === 'open') vai(document.querySelector('.tdn-cel [data-abertas]')); }, 60);
};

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
    if (!d || !e.isPrimary) return; if (tdnArr) { d = null; return; }   // segurou e está mudando a ordem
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

const tdnDesenha = () => { if (typeof _rolouEm !== 'undefined') _rolouEm = 0; render({ soSeMudou: true }); };   // no celular o redesenho espera a rolagem parar; aqui precisa ser já
const TDN_CURVA = 'cubic-bezier(.45, 0, .15, 1)';
/* ---- V3.05.105 "Feito que viaja" (ideia do Tulio, 29/12, a partir do B3 da página de teste) ----
   Concluir: o verde sai do check e toma a linha, cobrindo o texto, e aparece "Feito". A linha inteira viaja até os concluídos;
   ao chegar, uma máscara corre pela barra, "Feito" some e o texto volta, riscado.
   Reabrir: o contrário com "Reaberto". A máscara cobre a linha, ela volta para o bloco do dia e lá o verde recolhe para dentro do check.
   A capa é um elemento de verdade por cima da linha (o WebKit do app do Mac nem sempre anima pseudoelementos). */
const TDN_CAPA_IN = 560, TDN_CAPA_REABRE = 400, TDN_SAI = 460, TDN_RECOLHE_DIA = 520;
const tdnEspera = (feito) => feito ? TDN_CAPA_IN + 160 : TDN_CAPA_REABRE + 120;
const TDN_TIQUE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
function tdnCapa(r, txt, aberto) { r.querySelectorAll(':scope > .tdn-capa').forEach(x => x.remove()); const c = document.createElement('span'); c.className = 'tdn-capa' + (aberto ? ' aberto' : ''); c.setAttribute('aria-hidden', 'true'); c.innerHTML = `<span class="tdn-capa-ck">${TDN_TIQUE}</span><span class="tdn-capa-t">${txt}</span>`; r.append(c);
  /* a bolinha da capa fica exatamente em cima do check, e a palavra onde começa o texto */
  const ck = r.querySelector('input[type=checkbox], .tdn-ok'), nm = r.querySelector('.tdn-tx, .tdn-nm');
  if (ck) { c.firstChild.style.left = ck.offsetLeft + ck.offsetWidth / 2 - 10 + 'px'; c.firstChild.style.top = ck.offsetTop + ck.offsetHeight / 2 - 10 + 'px'; }
  c.lastChild.style.left = (nm ? nm.offsetLeft : ck ? ck.offsetLeft + ck.offsetWidth + 10 : 44) + 'px';
  return c; }
/* recortes da capa medidos na própria linha: a bolinha do check, um pouco depois dela, a linha toda e nada (a máscara saiu pela direita) */
function tdnCortes(r) {
  const ck = r.querySelector('input[type=checkbox], .tdn-ok') || r.firstElementChild, w = r.offsetWidth, h = r.offsetHeight, k = 11;
  const x = ck ? ck.offsetLeft + ck.offsetWidth / 2 : 24, y = ck ? ck.offsetTop + ck.offsetHeight / 2 : h / 2;
  return { bola: `inset(${y - k}px ${w - x - k}px ${h - y - k}px ${x - k}px round ${k}px)`, meio: `inset(0px ${Math.max(0, w - x - 60)}px 0px 0px round ${k}px)`, cheia: 'inset(0px 0px 0px 0px round 0px)', fora: 'inset(0px 0px 0px 100% round 0px)' };
}
function tdnPinta(r, feito) {
  const c = tdnCapa(r, feito ? 'Feito' : 'Reaberto', !feito), k = tdnCortes(r), t = c.lastChild, ck = r.querySelector('input[type=checkbox]');
  if (ck) ck.animate([{ transform: 'scale(1)' }, { transform: 'scale(.82)', offset: .35 }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' });
  if (feito) {
    c.animate([{ clipPath: k.bola }, { clipPath: k.meio, offset: .28, easing: 'cubic-bezier(.22, 1, .36, 1)' }, { clipPath: k.cheia }], { duration: TDN_CAPA_IN, easing: 'cubic-bezier(.3, .7, .3, 1)', fill: 'both' });
    t.animate([{ opacity: 0, transform: 'translateX(-10px)' }, { opacity: 1, transform: 'none' }], { duration: 360, delay: 200, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'both' });
    const p = c.querySelector('path'); if (p) p.animate([{ strokeDashoffset: '24px' }, { strokeDashoffset: '0px' }], { duration: 300, delay: 60, easing: 'cubic-bezier(.33, 1, .68, 1)', fill: 'both' });
  } else {
    c.animate([{ clipPath: k.fora }, { clipPath: k.cheia }], { duration: TDN_CAPA_REABRE, easing: 'cubic-bezier(.65, 0, .35, 1)', fill: 'both' });
    t.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 120, fill: 'both' });
  }
  return c;
}
/* depois de pousar: a capa sai de cima da linha, que já está no lugar certo (a cópia que voou fica parada por cima até acabar) */
function tdnPousa(v, feito) {
  const l = v.querySelector('.tdn-r'), c = l && l.querySelector('.tdn-capa'); if (!c) return v.remove();
  const k = tdnCortes(l); let a;
  if (feito) a = c.animate([{ clipPath: k.cheia }, { clipPath: k.fora }], { duration: TDN_SAI, easing: 'cubic-bezier(.65, 0, .35, 1)', fill: 'both' });
  else { c.lastChild.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, easing: 'cubic-bezier(.6, 0, .9, .35)', fill: 'both' }); a = c.animate([{ clipPath: k.cheia }, { clipPath: k.meio, offset: .7, easing: 'cubic-bezier(.55, 0, .45, 1)' }, { clipPath: k.bola, opacity: 1, offset: .92 }, { clipPath: k.bola, opacity: 0 }], { duration: TDN_RECOLHE_DIA, easing: 'cubic-bezier(.55, 0, .45, 1)', fill: 'both' }); }
  a.onfinish = a.oncancel = () => v.remove(); setTimeout(() => v.remove(), (feito ? TDN_SAI : TDN_RECOLHE_DIA) + 300);
}
/* ---- Concluir e reabrir (V3.05.101) ----
   1. A linha é pintada onde está. O bloco inteiro fica travado (_trava, js/morph.js): nenhum redesenho, nem o da sincronização, corta a animação no meio.
   2. A tela final é montada de uma vez e a linha viaja do lugar antigo ao novo (primeiro na horizontal, depois na vertical),
      enquanto o lugar antigo fecha e o novo abre. Marcou vários em seguida: viajam juntos.
   No fim destrava e redesenha; como a tela já é a final, nada pula. */
let tdnMov = null;
const tdnTexto = (e) => e ? e.dataset.day || e.textContent : '';
const tdnChaveCx = (e) => e ? e.dataset.cx || '' : '';
const tdnChave = (c) => [tdnChaveCx(c.closest('[data-cx]')), c.classList[0], tdnTexto(c.querySelector(':scope > [data-day], :scope > .tdn-dh'))].join('|');
const tdnConts = (raiz) => [...raiz.querySelectorAll('.tdn-l, .tdn-dia, .tdn-fe, .todo-day')].filter(c => !c.closest('.tdn-ex'));
const tdnRaizHTML = (raiz) => { const t = document.createElement('template'); t.innerHTML = raiz.classList.contains('casa') ? tdnCasaHTML() : tdnPaginaHTML(); return t.content.querySelector('.tdn').innerHTML; };
function tdnTroca(el, n) {
  const r = el.closest ? el.closest('.tdn .tdn-r') : null;
  if (!r || !r.animate || !todoNovo() || afSemMovimento()) return false;
  const raiz = r.closest('.tdn'), id = n.id, ck = r.querySelector('input[type=checkbox]');
  if (r._indo) { requestAnimationFrame(() => { ck.checked = db.get('tempo_notices', id)?.status === 'done'; }); return true; }
  if (tdnPux) { cancelAnimationFrame(tdnQuadro); tdnPoe(tdnPux.id, 0); }
  if (tdnMov && (tdnMov.fase === 2 || tdnMov.raiz !== raiz)) tdnMov.fim();
  const feito = n.status !== 'done';
  const m = tdnMov = tdnMov || { raiz, fase: 1, ids: new Map(), extras: [], anims: [], esconde: [], fim: () => tdnAcaba(m) };
  r._indo = true; raiz._trava = true; m.ids.set(id, { r, feito }); clearTimeout(m.t);
  const espera = tdnEspera(feito);
  db.update('tempo_notices', id, { status: feito ? 'done' : 'open', decided_at: feito ? nowISO() : null }, true);
  requestAnimationFrame(() => {   // depois do clique: o navegador ainda ia devolver a caixinha ao estado antigo
    if (tdnMov !== m || !r.isConnected) return;
    ck.checked = feito; r.classList.add(feito ? 'vai' : 'volta'); tdnPinta(r, feito);
    const prog = raiz.querySelector('.tdn-prog'); if (prog) morphInto(prog, tdnProgHTML(tdnBlocos()));
  });
  m.t = setTimeout(() => { try { tdnViaja(m); } catch (e) { console.warn('[Tempo] to-do', e); m.fim(); } }, espera);
  return true;
}
function tdnLimpa(m) { m.ids.forEach(({ r }) => { r._indo = false; r.getAnimations({ subtree: true }).forEach(a => a.cancel()); r.classList.remove('vai', 'volta', 'recolhe', 'tira'); r.querySelectorAll(':scope > .an-feito, :scope > .tdn-verde, :scope > .tdn-capa').forEach(x => x.remove()); }); }
function tdnAcaba(m) {
  if (tdnMov !== m) return; tdnMov = null; clearTimeout(m.t); tdnLimpa(m);
  m.extras.forEach(x => x.remove()); m.anims.forEach(a => a.cancel()); m.esconde.forEach(x => { x.style.visibility = ''; });
  (m.voos || []).forEach(({ v, feito, pousa, t }) => { if (!pousa || performance.now() - t < 420) v.remove(); else tdnPousa(v, feito); });   // chegou: a capa sai de cima; interrompido no meio: some já
  m.raiz._trava = false; const c = m.raiz.closest('.content'); if (c) c._tempoHtml = null;
  if (m.raiz.isConnected) morphInto(m.raiz, tdnRaizHTML(m.raiz));
  db.emit();
}
/* Para onde vai quando o lugar exato não está à vista (bloco fechado): o bloco do dia dele. */
function tdnDestino(raiz, n) {
  const casa = raiz.classList.contains('casa'), cx = (k) => raiz.querySelector(`[data-cx="${casa ? 'casa' : 'pag'}:${k}"]`), d = todoDueDay(n), hoje = todoToday();
  if (n.status === 'done') return casa ? raiz.querySelector('.tdn-fe') : cx('hoje');
  if (d === hoje) return cx('hoje'); if (d && d < hoje) return cx('atras');
  return casa ? cx('prox') : !d ? cx('sem') : d === ymd(new Date(Date.now() + 864e5)) ? cx('amanha') || cx('prox') : cx('prox');
}
function tdnViaja(m) {
  const raiz = m.raiz; if (!raiz.isConnected) return m.fim();
  m.fase = 2;
  /* como estava */
  const sc = []; for (let x = raiz.parentElement; x; x = x.parentElement) if (x.scrollTop) sc.push([x, x.scrollTop]);
  const cxAntes = new Set([...raiz.querySelectorAll('[data-cx]')].map(tdnChaveCx)), ctAntes = new Map(tdnConts(raiz).map(c => [tdnChave(c), c])), cols = raiz.querySelector('.tdn-cols'), duas = cols && cols.children.length;
  const vz = new Map([...raiz.querySelectorAll('.tdn-l > .tdn-vz')].map(v => [tdnChave(v.parentElement), v.cloneNode(true)]));
  const fixa = (e) => { const c = e.cloneNode(true); [c, ...c.querySelectorAll('[id],[data-tid],[data-cx]')].forEach(x => { x.removeAttribute('id'); x.removeAttribute('data-tid'); }); c.classList.add('tdn-ex'); c.setAttribute('aria-hidden', 'true'); return c; };
  const some = (e) => { e.querySelectorAll('.tdn-r:is(.vai, .volta)').forEach(x => { x.style.visibility = 'hidden'; }); if (e.matches('.tdn-r')) e.style.visibility = 'hidden'; return e; };
  const itens = [...m.ids].map(([id, { r, feito }]) => {
    const c = r.parentElement, b = r.closest('.tdn-box'), k = tdnChave(c), depois = []; for (let x = r.nextElementSibling; x; x = x.nextElementSibling) if (x.dataset.tid && !m.ids.has(x.dataset.tid)) depois.push(x.dataset.tid);
    const irm = (e, f) => { const l = []; for (let x = e.nextElementSibling; x; x = x.nextElementSibling) l.push(f(x)); return l; }, cs = getComputedStyle(r);
    return { id, feito, k, cx: tdnChaveCx(b), de: r.getBoundingClientRect(), cor: [cs.backgroundColor, cs.color], depois, col: cols && b ? [...cols.children].indexOf(b.parentElement) : -1, linha: some(fixa(r)), cont: some(fixa(c)), contDepois: irm(c, x => x.matches('.tdn-dia, .todo-day') ? tdnChave(x) : ''), caixa: b ? some(fixa(b)) : null, caixaDepois: b ? irm(b, tdnChaveCx) : [] };
  });
  /* como fica */
  tdnLimpa(m); morphInto(raiz, tdnRaizHTML(raiz));
  const cts = new Map(tdnConts(raiz).map(c => [tdnChave(c), c])), cx = (k) => k ? raiz.querySelector(`[data-cx="${k}"]:not(.tdn-ex)`) : null, cols2 = raiz.querySelector('.tdn-cols');
  itens.forEach(i => {
    i.n = db.get('tempo_notices', i.id); i.el = i.n ? raiz.querySelector(`.tdn-r[data-tid="${CSS.escape(i.id)}"]`) : null; const a = i.el || (i.n && tdnDestino(raiz, i.n)); if (!a) return;
    const q = a.getBoundingClientRect(), faixa = a.matches('.tdn-fe'); i.para = i.el ? q : { left: q.left, width: q.width, top: faixa ? q.bottom - i.de.height : q.top, height: i.de.height }; i.alvo = a;
  });
  const D = 460, op = { duration: D, easing: TDN_CURVA, fill: 'both' }, anda = (e, q, o) => { const a = e.animate(q, { ...op, ...o }); m.anims.push(a); return a; };
  const dobra = (e, abre) => {   // abre ou fecha o espaço de uma linha, de um dia ou de um bloco inteiro
    const c = getComputedStyle(e), g = getComputedStyle(e.parentElement), h = e.offsetHeight, vao = g.display.includes('flex') ? parseFloat(g.rowGap) || 0 : 0;
    const q = [{ height: h + 'px', minHeight: '0px', paddingTop: c.paddingTop, paddingBottom: c.paddingBottom, borderTopWidth: c.borderTopWidth, marginTop: c.marginTop, overflow: 'hidden', flexShrink: 0 }, { height: '0px', minHeight: '0px', paddingTop: '0px', paddingBottom: '0px', borderTopWidth: '0px', marginTop: -vao + 'px', overflow: 'hidden', flexShrink: 0 }];
    anda(e, abre ? q.reverse() : q);
  };
  const novos = new Set(), fora = new Set(), poe = (pai, e, ref) => { pai.insertBefore(e, ref || null); m.extras.push(e); fora.add(e); };
  /* o lugar novo abre */
  if (cols2 && cols && cols2.children.length > duas) { const w = cols2.clientWidth, v = (w - 12) / 2; if (getComputedStyle(cols2).gridTemplateColumns.split(' ').length > 1) anda(cols2, [{ gridTemplateColumns: `${w}px 0px`, columnGap: '0px' }, { gridTemplateColumns: `${v}px ${v}px`, columnGap: '12px' }]); }
  itens.forEach(i => {
    if (!i.el) { if (i.alvo && i.alvo.matches('.tdn-fe') && !ctAntes.has(tdnChave(i.alvo))) novos.add(i.alvo); else if (i.alvo && i.alvo.dataset.cx && !cxAntes.has(i.alvo.dataset.cx)) novos.add(i.alvo); return; }
    const c = i.el.parentElement, b = i.el.closest('[data-cx]'); novos.add(b && !cxAntes.has(b.dataset.cx) ? b : !ctAntes.has(tdnChave(c)) ? c : i.el);
    (i.feito ? [...i.el.children] : [i.el]).forEach(x => { x.style.visibility = 'hidden'; m.esconde.push(x); });   // concluído: o lugar abre já verde
  });
  raiz.querySelectorAll('.tdn-l > .tdn-vz').forEach(v => { if (!vz.has(tdnChave(v.parentElement)) && cxAntes.has(tdnChaveCx(v.closest('[data-cx]')))) novos.add(v); });
  /* o lugar antigo fecha */
  const feitos = new Set();
  itens.forEach(i => {
    const c = cts.get(i.k);
    if (c) return poe(c, i.linha, i.depois.map(t => c.querySelector(`:scope > .tdn-r[data-tid="${CSS.escape(t)}"]`)).find(Boolean) || (i.el && i.el.parentElement === c && i.feito ? [...c.children].find(x => x.matches('.tdn-r.done')) : null));
    const b = cx(i.cx);
    if (b) {
      if (feitos.has(i.k)) return; feitos.add(i.k);
      const pai = i.cont.matches('.tdn-dia') ? b.querySelector('.tdn-dias') : b; if (pai) poe(pai, i.cont, i.contDepois.map(k => cts.get(k)).find(x => x && x.parentElement === pai)); return;
    }
    if (!i.caixa || feitos.has(i.cx)) return; feitos.add(i.cx);
    if (!cols2 || i.col < 0) return poe(raiz, i.caixa, i.caixaDepois.map(cx).find(Boolean));
    if (cols2.children[i.col]) return poe(cols2.children[i.col], i.caixa, i.caixaDepois.map(cx).find(Boolean));
    const w = cols2.clientWidth, v = (w - 12) / 2, k = document.createElement('div'), lado = w > 640; k.style.cssText = 'overflow:hidden;min-width:0'; k.className = 'tdn-ex'; k.append(i.caixa); if (lado) i.caixa.style.width = v + 'px'; cols2.append(k); m.extras.push(k);
    if (lado) { anda(cols2, [{ gridTemplateColumns: `${v}px ${v}px`, columnGap: '12px' }, { gridTemplateColumns: `${w}px 0px`, columnGap: '0px' }]); } else fora.add(k);
  });
  vz.forEach((v, k) => { const c = cts.get(k); if (c && !c.querySelector(':scope > .tdn-vz:not(.tdn-ex)')) { v.classList.add('tdn-ex'); poe(c, v, c.firstChild); } });
  novos.forEach(e => dobra(e, true)); fora.forEach(e => dobra(e, false));
  sc.forEach(([x, y]) => { x.scrollTop = y; });
  /* a linha viaja por cima da tela */
  itens.forEach(i => {
    if (!i.para) return;
    const v = document.createElement('div'), dx = i.para.left - i.de.left, dy = i.para.top - i.de.top, longe = Math.abs(dx) > 40, cxA = i.alvo.closest('[data-cx]'), pe = cxA && !cxA.matches('.tdn-dd') && cxA.getBoundingClientRect().bottom - i.para.top - i.para.height < 12;
    v.className = 'tdn tdn-voo'; v.setAttribute('aria-hidden', 'true'); v.style.cssText = `left:${i.de.left}px;top:${i.de.top}px;width:${i.de.width}px`;
    v.innerHTML = `<div class="tdn-box${cxA && cxA.classList.contains('tdn-dd') ? ' tdn-dd' : ''}">${tdnItemHTML(i.n)}</div>`; if (cxA) v.firstChild.dataset.cx = cxA.dataset.cx;
    const l = v.querySelector('.tdn-r'); l.removeAttribute('data-tid'); l.querySelectorAll('.tdn-ac').forEach(x => x.remove()); document.body.append(v); (m.voos = m.voos || []).push({ v, feito: i.feito, pousa: !!i.el, t: performance.now() });
    v.firstChild.removeAttribute('data-act'); l.style.minHeight = i.de.height + 'px'; const cs = getComputedStyle(l), z = v.offsetWidth ? v.getBoundingClientRect().width / v.offsetWidth : 1;
    tdnCapa(l, i.feito ? 'Feito' : 'Reaberto', !i.feito).style.clipPath = 'inset(0px 0px 0px 0px round 0px)';   // a linha voa coberta pela capa, como estava ao sair
    const y = longe ? { delay: D * .4, duration: D * .6 } : {}, x = longe ? { duration: D * .6 } : {};
    const voa = (e, q, o) => e.animate(q, { ...op, ...o });
    voa(v, [{ translate: '0px', width: i.de.width / z + 'px' }, { translate: dx / z + 'px', width: i.para.width / z + 'px' }], x);
    voa(v.firstChild, [{ translate: '0px 0px' }, { translate: `0px ${dy / z}px` }], y);
    voa(v.firstChild, [{ borderRadius: '0px', boxShadow: '0 0 0 rgba(0,0,0,0)' }, { borderRadius: '10px', boxShadow: '0 8px 22px rgba(0,0,0,.22)', offset: .25 }, { borderRadius: '10px', boxShadow: '0 8px 22px rgba(0,0,0,.22)', offset: .7 }, { borderRadius: pe ? '0px 0px 20px 20px' : '0px', boxShadow: '0 0 0 rgba(0,0,0,0)' }]);
    if (!i.el) voa(v, [{ opacity: 1 }, { opacity: 1, offset: .55 }, { opacity: 0 }]);   // some dentro da faixa verde ou do bloco fechado
  });
  m.t = setTimeout(m.fim, D);
}
if (typeof window !== 'undefined' && window.matchMedia && typeof document !== 'undefined') document.addEventListener('click', (e) => { if (tdnMov && !(e.target.matches && e.target.matches('.tdn .tdn-r input[type=checkbox]'))) tdnMov.fim(); }, true);   // clicou em outra coisa no meio: termina já

/* ---- Mudar a ordem (V3.05.101): a linha segue o ponteiro, as vizinhas abrem espaço e ela pousa com mola, como nas tarefas do projeto ----
   Computador: arrastar. Celular: segurar um instante e arrastar. Só entre itens do mesmo dia. */
let tdnArr = null;
if (typeof window !== 'undefined' && window.matchMedia && typeof document !== 'undefined') {
  const pega = (e) => { const r = e.target.closest ? e.target.closest('.tdn .tdn-r[draggable="true"]') : null; return r && !e.target.closest('input, button, .tdn-sf') ? r : null; };
  document.addEventListener('dragstart', (e) => { if (e.target.closest && e.target.closest('.tdn .tdn-r')) { e.preventDefault(); e.stopPropagation(); } }, true);
  document.addEventListener('pointerdown', (e) => {
    const r = pega(e); if (!r || tdnArr || !e.isPrimary || e.button !== 0 || e.shiftKey || e.metaKey || e.ctrlKey) return;
    const toque = e.pointerType !== 'mouse', id = r.dataset.tid, y0 = e.clientY, x0 = e.clientX;
    let vivo = false, segura = 0, el = r, outros = [], hs = [], h = 0, base = 0, grab = 0, k0 = -1, fimRef = null, lista = null, z = 1, y = y0, quadro = 0, rola = 0, sc = null;
    const topo = () => lista.getBoundingClientRect().top + base;
    const posicao = () => {
      const t0 = topo(), total = hs.reduce((s, x) => s + x, 0), top = Math.max(t0 - 8, Math.min(t0 + total + 8, y - grab)), meio = top + h / 2;
      let acc = t0, k = 0; for (let i = 0; i < outros.length; i++) { if (acc + hs[i] / 2 < meio) k = i + 1; acc += hs[i]; }
      if (k !== k0) {
        const antes = outros.map(x => x.getBoundingClientRect().top);
        outros.forEach(x => { x.style.transition = 'none'; x.style.transform = ''; });
        lista.insertBefore(el, outros[k] || fimRef);
        outros.forEach((x, i) => { const dy = (antes[i] - x.getBoundingClientRect().top) / z; if (Math.abs(dy) > .5) x.style.transform = `translateY(${dy}px)`; });
        void lista.offsetHeight; outros.forEach(x => { x.style.transition = 'transform .26s cubic-bezier(.3, .7, .2, 1)'; x.style.transform = ''; }); k0 = k;
      }
      let nat = t0; for (let i = 0; i < k; i++) nat += hs[i];
      el.style.transform = `translateY(${(top - nat) / z}px)`;
    };
    const comeca = () => {
      if (tdnMov) tdnMov.fim(); el = document.querySelector(`.tdn .tdn-r[draggable="true"][data-tid="${CSS.escape(id)}"]`); if (!el) return larga();
      if (tdnPux) { cancelAnimationFrame(tdnQuadro); tdnPoe(tdnPux.id, 0); }
      lista = el.parentElement; const todas = [...lista.children].filter(x => x.matches('.tdn-r[draggable="true"]') && x.dataset.dia === el.dataset.dia);
      if (todas.length < 2) return larga();
      vivo = true; tdnArr = id; document.body.classList.add('pl-arrastando'); getSelection()?.removeAllRanges?.();
      const q = el.getBoundingClientRect(); z = el.offsetHeight ? q.height / el.offsetHeight : 1; h = q.height; grab = y0 - q.top; outros = todas.filter(x => x !== el); hs = outros.map(x => x.getBoundingClientRect().height);
      base = todas[0].getBoundingClientRect().top - lista.getBoundingClientRect().top; fimRef = todas[todas.length - 1].nextElementSibling; k0 = todas.indexOf(el); el.classList.add('voa');
      for (sc = lista; sc && sc !== document.body; sc = sc.parentElement) { if (/auto|scroll/.test(getComputedStyle(sc).overflowY) && sc.scrollHeight > sc.clientHeight) break; } if (!sc || sc === document.body) sc = document.scrollingElement;
      rola = setInterval(() => { const a = sc === document.scrollingElement ? 0 : sc.getBoundingClientRect().top, b = sc === document.scrollingElement ? innerHeight : sc.getBoundingClientRect().bottom, d = y < a + 50 ? y - a - 50 : y > b - 50 ? y - b + 50 : 0; if (d) { sc.scrollTop += Math.max(-18, Math.min(18, d / 3)); posicao(); } }, 16);
      if (toque && navigator.vibrate) navigator.vibrate(12);
    };
    const move = (ev) => {
      if (ev.pointerId !== e.pointerId) return; y = ev.clientY;
      if (!vivo) { const d = Math.hypot(ev.clientX - x0, y - y0); if (toque) { if (d > 8) larga(); return; } if (d < 5) return; comeca(); if (!vivo) return; }
      if (!quadro) quadro = requestAnimationFrame(() => { quadro = 0; if (vivo) posicao(); });
    };
    const larga = () => { clearTimeout(segura); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', solta); window.removeEventListener('pointercancel', solta); };
    const solta = (ev) => {
      if (ev.pointerId !== e.pointerId) return; larga(); if (!vivo) return;
      if (quadro) { cancelAnimationFrame(quadro); quadro = 0; posicao(); } vivo = false; clearInterval(rola);
      const mata = (c) => { c.stopPropagation(); c.preventDefault(); }; window.addEventListener('click', mata, { capture: true, once: true }); setTimeout(() => window.removeEventListener('click', mata, true), 60);
      const calmo = afSemMovimento(); el.classList.add('pousa'); el.style.transition = calmo ? 'none' : 'transform .42s cubic-bezier(.25, 1.45, .45, 1)'; el.style.transform = '';
      setTimeout(() => {
        const ids = [...lista.children].filter(x => x.matches('.tdn-r[draggable="true"]')).map(x => x.dataset.tid), tem = new Set(ids);
        [el, ...outros].forEach(x => { x.removeAttribute('style'); x.classList.remove('voa', 'pousa'); });
        tdnArr = null; document.body.classList.remove('pl-arrastando');
        db.setSetting('todoOrder', [...ids, ...(db.setting('todoOrder', []) || []).filter(x => !tem.has(x))]); render();
      }, calmo ? 0 : 430);
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', solta); window.addEventListener('pointercancel', solta);
    if (toque) segura = setTimeout(comeca, 350);
  });
  if (typeof toqueAtivo === 'function') toqueAtivo('.tdn .tdn-r', (e) => { if (tdnArr) e.preventDefault(); });
}
