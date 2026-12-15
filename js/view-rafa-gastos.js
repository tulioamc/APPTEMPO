/* Gastos do Rafa (V3.04.66, refeito do zero a pedido do Tulio em 10/12/2026).
   Uma lista por mês dos gastos do Rafa, cada um com a data em que foi pago e uma chave "Dividido com Amanda" ou "Só eu".
   De onde vêm os gastos (sem digitar de novo):
   - extrato (tempo_bank_txns): saídas com a etiqueta Rafa, ISAAC/escola, SulAmérica (plano cheio, ≥ R$ 1.500), dentista;
     farmácias sem etiqueta aparecem como sugestão para confirmar;
   - Despesas (tempo_expenses): "Escola Rafa", "Plano de Saúde", "Matrícula"… que não têm pagamento ligado no extrato
     (o vínculo é tempo_bank_txns.expense_id); se o pagamento está ligado, o mês da despesa vale como mês do gasto;
   - lançamentos manuais desta tela (pago em dinheiro, por outra conta…).
   Quanto a Amanda pagou: transferências dela no extrato (mais lançamentos "Amanda…" Recebido em Despesas sem extrato e manuais).
   Conta: Amanda deveria = metade dos gastos marcados "Dividido". Plano de saúde entra cheio (o dele, o dela e o do Rafa) e é
   dividido 50/50. Pagou a mais = pagou − deveria; o saldo soma mês a mês desde GR_SALDO_DESDE (antes fica 0).
   Tudo o que o Tulio muda (categoria, chave, mês, tirar, incluir, manuais) fica no ajuste "gastosRafa". */
const GR_DESDE = '2026-01';
const GR_SALDO_DESDE = '2026-11';   // Tulio 15/12: zeraram as contas em novembro; antes disso o saldo fica R$ 0,00
const GR_CATS = ['Escola', 'Matrícula', 'Plano de saúde', 'Remédios', 'Material escolar', 'Dentista', 'Outros'];
const GR_DIV_PADRAO = { 'Escola': true, 'Matrícula': true, 'Plano de saúde': true, 'Remédios': true, 'Dentista': true };
const GR_ESCOLA = /isaac/i;
const GR_MATERIAL = /col[eé]gio|escola|livraria|papelaria/i;
const GR_PLANO = /sul ?am[eé]rica/i;
const GR_DENTISTA = /cristiana\s+abrantes|crescer\s*odonto/i;
const GR_FARMACIA = /farm|drog|raia|pague ?menos|rd saude|gradar|pharma/i;
const GR = { ym: null, novo: false };
const grId = () => Math.random().toString(36).slice(2, 10);
const grCfg = () => { const c = db.setting('gastosRafa', null) || {}; return { regras: c.regras || {}, itens: c.itens || {}, manuais: c.manuais || [], amanda: c.amanda || {}, amandaManual: c.amandaManual || [] }; };
const grSalva = (c) => db.setSetting('gastosRafa', c);
const grYm = (s) => String(s || '').slice(0, 7);
const grMesAdd = (ym, n) => { const [y, m] = ym.split('-').map(Number); const x = new Date(y, m - 1 + n, 1); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`; };
const grHoje = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const grMeses = () => { const a = []; for (let m = GR_DESDE, h = grHoje(); m <= h; m = grMesAdd(m, 1)) a.push(m); return a; };
const grNomeMes = (ym) => { const s = new Date(ym + '-15T12:00:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }); return s.charAt(0).toUpperCase() + s.slice(1); };
const grDiv = (cfg, cat) => (cat in cfg.regras ? !!cfg.regras[cat] : !!GR_DIV_PADRAO[cat]);
const grBank = () => (typeof BANK !== 'undefined' && BANK.every) || [];
const grLoad = () => { if (typeof BANK === 'undefined' || BANK.every || BANK.grPediu || typeof bankLoadTxns !== 'function') return; BANK.grPediu = true; bankLoadTxns().then(() => render()).catch(() => {}); };
const grNome = (t) => String(t.counterpart || t.memo || 'Gasto').replace(/\s*\(Transferência enviada\)/i, '').trim();

/* Categoria que o app sugere para uma saída do extrato. */
function grCatAuto(t) {
  const n = String(t.counterpart || '') + ' ' + String(t.memo || '');
  if (/matr[ií]cula/i.test(n)) return 'Matrícula';
  if (GR_ESCOLA.test(n)) return 'Escola';
  if (GR_PLANO.test(n)) return 'Plano de saúde';
  if (GR_DENTISTA.test(n)) return 'Dentista';
  if (GR_FARMACIA.test(n) || t.category === 'Remédios') return 'Remédios';
  if (GR_MATERIAL.test(n) || /amzn.*livro/i.test(n)) return 'Material escolar';
  return 'Outros';
}
/* Saída do extrato: entra sozinha (true), é sugestão ('sug') ou não tem a ver com o Rafa (false). */
function grAutoEntra(t) {
  if (t.flow !== 'out' || t.scope === 'interna' || !(Number(t.amount) < 0)) return false;
  if (t.tag && t.tag !== 'Rafa' && t.tag !== 'Cristiana') return false;   // Alice e outras etiquetas: não é do Rafa
  const n = String(t.counterpart || '') + ' ' + String(t.memo || '');
  if (t.tag === 'Rafa' || GR_ESCOLA.test(n) || GR_DENTISTA.test(n)) return true;
  if (GR_PLANO.test(n) && Math.abs(Number(t.amount)) >= 1500) return true;
  if (/col[eé]gio saber viver/i.test(n)) return true;
  if (!t.tag && (GR_FARMACIA.test(n) || t.category === 'Remédios')) return 'sug';
  return false;
}
const grDespRafa = (r) => r.kind === 'out' && r.status !== 'Não teve' && !/alice/i.test(r.name || '') && (/escola|matr[ií]cula|rafa/i.test(r.name || '') || /^plano de sa[uú]de$/i.test(String(r.name || '').trim()));
const grCatDesp = (r) => (/matr[ií]cula/i.test(r.name) ? 'Matrícula' : /escola/i.test(r.name) ? 'Escola' : /plano/i.test(r.name) ? 'Plano de saúde' : /rem[eé]dio|farm/i.test(r.name) ? 'Remédios' : 'Outros');

/* Todos os gastos (e sugestões) de todos os meses, já com mês, categoria e chave. */
function grTudo(cfg = grCfg()) {
  const despesas = db.all('tempo_expenses'), despDe = {}; despesas.forEach(r => { despDe[r.id] = r; });
  const ligadas = new Set(grBank().map(t => t.expense_id).filter(Boolean));
  const itens = [], sug = [];
  grBank().forEach(t => {
    const o = cfg.itens[t.id] || {}, auto = grAutoEntra(t);
    if (!auto && !o.in) return;
    const ligada = t.expense_id && despDe[t.expense_id];
    const ym = o.ym || (ligada && ligada.month) || grYm(t.posted_on);
    if (ym < GR_DESDE) return;
    const cat = o.cat || grCatAuto(t);
    const x = { id: t.id, src: 'extrato', data: t.posted_on, nome: grNome(t), valor: Math.abs(Number(t.amount)), cat, ym, despesa: ligada ? ligada.name : '' };
    if (o.fora) return;
    if (auto === 'sug' && !o.in) { sug.push(x); return; }
    itens.push({ ...x, div: 'div' in o ? !!o.div : grDiv(cfg, cat) });
  });
  /* Despesas sem pagamento ligado: entram se o extrato ainda não tem um gasto da mesma categoria naquele mês. */
  despesas.filter(r => grDespRafa(r) && !ligadas.has(r.id) && Number(r.amount) > 0).forEach(r => {
    const id = 'e:' + r.id, o = cfg.itens[id] || {}; if (o.fora) return;
    const cat = o.cat || grCatDesp(r), ym = o.ym || r.month; if (!ym || ym < GR_DESDE) return;
    if (!o.in && itens.some(x => x.src === 'extrato' && x.ym === ym && x.cat === cat)) return;
    itens.push({ id, src: 'despesa', data: r.paid_on || '', nome: r.name, valor: Number(r.amount), cat, ym, despesa: r.name, div: 'div' in o ? !!o.div : grDiv(cfg, cat) });
  });
  cfg.manuais.forEach(m => { const cat = m.cat || 'Outros'; itens.push({ id: 'm:' + m.id, mid: m.id, src: 'manual', data: m.data || '', nome: m.nome || '', valor: Number(m.valor) || 0, cat, ym: m.ym || grYm(m.data) || grHoje(), div: 'div' in m ? !!m.div : grDiv(cfg, cat) }); });
  const ord = (a, b) => (a.data || a.ym).localeCompare(b.data || b.ym) || b.valor - a.valor;
  return { itens: itens.sort(ord), sug: sug.sort(ord) };
}
/* Pagamentos da Amanda: transferências dela no extrato; lançamentos "Amanda…" Recebido só nos meses sem transferência no extrato; manuais. */
function grAmanda(cfg = grCfg()) {
  const l = [], ligadas = new Set(grBank().map(t => t.expense_id).filter(Boolean)), despDe = {};
  db.all('tempo_expenses').forEach(r => { despDe[r.id] = r; });
  grBank().filter(t => t.flow === 'in' && t.scope !== 'interna' && /amanda/i.test(t.counterpart || '') && Number(t.amount) > 0).forEach(t => {
    const o = cfg.amanda[t.id] || {}, lig = t.expense_id && despDe[t.expense_id];
    const ym = o.ym || (lig && lig.month) || grYm(t.posted_on);
    if (ym < GR_DESDE) return;
    l.push({ id: t.id, src: 'extrato', data: t.posted_on, valor: Number(t.amount), ym, fora: !!o.fora });
  });
  db.all('tempo_expenses').filter(r => r.kind === 'in' && /amanda/i.test(r.name || '') && r.status === 'Recebido' && Number(r.amount) > 0 && !ligadas.has(r.id)).forEach(r => {
    const id = 'e:' + r.id, o = cfg.amanda[id] || {}, ym = o.ym || r.month; if (!ym || ym < GR_DESDE) return;
    if (l.some(x => x.src === 'extrato' && x.ym === ym)) return;   // o extrato do mês já diz quanto ela mandou
    l.push({ id, src: 'despesa', data: r.paid_on || '', valor: Number(r.amount), ym, fora: !!o.fora });
  });
  cfg.amandaManual.forEach(m => l.push({ id: 'm:' + m.id, mid: m.id, src: 'manual', data: m.data || '', valor: Number(m.valor) || 0, ym: m.ym || grYm(m.data) || grHoje(), fora: false }));
  return l.sort((a, b) => (a.data || a.ym).localeCompare(b.data || b.ym));
}
/* Números de cada mês e saldo acumulado. */
function grResumo(cfg = grCfg()) {
  const { itens, sug } = grTudo(cfg), pg = grAmanda(cfg);
  let saldo = 0; const meses = {};
  grMeses().forEach(ym => {
    const g = itens.filter(x => x.ym === ym), p = pg.filter(x => x.ym === ym && !x.fora);
    const total = g.reduce((t, x) => t + x.valor, 0), dividido = g.filter(x => x.div).reduce((t, x) => t + x.valor, 0);
    const deve = Math.round(dividido * 50) / 100, pagou = p.reduce((t, x) => t + x.valor, 0), dif = Math.round((pagou - deve) * 100) / 100;
    saldo = ym < GR_SALDO_DESDE ? 0 : Math.round((saldo + dif) * 100) / 100;
    meses[ym] = { ym, itens: g, sug: sug.filter(x => x.ym === ym), pagamentos: pg.filter(x => x.ym === ym), total, dividido, soEu: total - dividido, deve, pagou, dif, saldo };
  });
  return { meses, saldo };
}
const grDifTxt = (v) => (Math.abs(v) < 0.005 ? 'Quites' : v > 0 ? `Pagou a mais ${fmtMoney(v)}` : `Faltou ${fmtMoney(-v)}`);
const grDifCor = (v) => (Math.abs(v) < 0.005 ? '' : v > 0 ? 'color:var(--ok-ink)' : 'color:var(--danger)');

function grLinha(x) {
  const origem = x.src === 'extrato' ? (x.despesa ? `Extrato · ligado a "${x.despesa}" em Despesas` : 'Extrato bancário') : x.src === 'despesa' ? 'Lançado em Despesas (sem pagamento ligado no extrato)' : 'Lançado nesta tela';
  const nome = x.src === 'manual' ? `<input class="input gr-in" value="${esc(x.nome)}" placeholder="Ex.: farmácia, uniforme" data-on="gr-man" data-id="${x.mid}" data-k="nome" aria-label="Descrição">` : `<span data-tip="${esc(origem)}">${esc(x.nome)}</span>`;
  const data = x.src === 'manual' ? `<input class="input gr-in gr-dt" type="date" value="${esc(x.data)}" data-on="gr-man" data-id="${x.mid}" data-k="data" aria-label="Data do pagamento">` : `<span class="mono">${x.data ? fmtDateShort(x.data) : '—'}</span>`;
  const valor = x.src === 'manual' ? `<input class="input gr-in gr-v" type="number" step="0.01" min="0" value="${x.valor || ''}" data-on="gr-man" data-id="${x.mid}" data-k="valor" aria-label="Valor">` : `<span class="mono">${fmtMoney(x.valor)}</span>`;
  return `<tr>
    <td class="gr-c-dt">${data}</td>
    <td>${nome}</td>
    <td><select class="input gr-in gr-cat" data-on="gr-cat" data-id="${esc(x.id)}" aria-label="Categoria" data-tip="Categoria do gasto">${GR_CATS.map(c => `<option${c === x.cat ? ' selected' : ''}>${c}</option>`).join('')}</select></td>
    <td class="gr-num">${valor}</td>
    <td><div class="seg gr-seg">${[[1, 'Dividido'], [0, 'Só eu']].map(([v, l]) => `<button type="button" class="${(x.div ? 1 : 0) === v ? 'on' : ''}" data-act="gr-div" data-id="${esc(x.id)}" data-v="${v}" data-tip="${v ? 'Dividido com a Amanda: ela paga metade' : 'Só você paga: não entra na conta da Amanda'}">${l}</button>`).join('')}</div></td>
    <td class="gr-num mono">${x.div ? fmtMoney(x.valor / 2) : '<span class="faint">—</span>'}</td>
    <td class="gr-acts"><button class="btn sm icon ghost" data-act="gr-mover" data-id="${esc(x.id)}" data-d="-1" aria-label="Mês anterior" data-tip="Contar no mês anterior">${icon('chevL')}</button><button class="btn sm icon ghost" data-act="gr-mover" data-id="${esc(x.id)}" data-d="1" aria-label="Próximo mês" data-tip="Contar no próximo mês">${icon('chevR')}</button><button class="btn sm icon ghost" data-act="gr-tirar" data-id="${esc(x.id)}" aria-label="Tirar" data-tip="${x.src === 'manual' ? 'Apagar este lançamento' : 'Não é do Rafa: tirar da lista'}">${icon('x')}</button></td></tr>`;
}

VIEWS.shared = () => {
  grLoad();
  const cfg = grCfg(), r = grResumo(cfg), meses = grMeses();
  const ym = GR.ym && r.meses[GR.ym] ? GR.ym : meses[meses.length - 1]; GR.ym = ym;
  const m = r.meses[ym];
  const nav = `<div class="row gr-nav"><button type="button" class="btn sm rc-circ" data-act="gr-mes" data-d="-1" aria-label="Mês anterior" data-tip="Ver o mês anterior"${ym <= GR_DESDE ? ' disabled' : ''}>‹</button><b class="gr-mes" data-tip="Mês dos gastos abaixo">${grNomeMes(ym)}</b><button type="button" class="btn sm rc-circ" data-act="gr-mes" data-d="1" aria-label="Próximo mês" data-tip="Ver o próximo mês"${ym >= grHoje() ? ' disabled' : ''}>›</button>${ym !== grHoje() ? `<button type="button" class="btn sm rc-pill" data-act="gr-mes" data-d="0" data-tip="Voltar para o mês atual">Este mês</button>` : ''}</div>`;
  const kpis = `<div class="kpis gr-kpis">
    <div class="kpi"><span class="k">Gastos do Rafa</span><span class="v mono">${fmtMoney(m.total)}</span><span class="s">dividido ${fmtMoney(m.dividido)} · só eu ${fmtMoney(m.soEu)}</span></div>
    <div class="kpi"><span class="k">Amanda deveria pagar</span><span class="v mono">${fmtMoney(m.deve)}</span><span class="s">metade do dividido</span></div>
    <div class="kpi"><span class="k">Amanda pagou</span><span class="v mono">${fmtMoney(m.pagou)}</span><span class="s">${m.pagamentos.filter(p => !p.fora).length} pagamento(s)</span></div>
    <div class="kpi"><span class="k">Pagou a mais</span><span class="v mono" style="${grDifCor(m.dif)}">${fmtMoney(m.dif)}</span><span class="s" data-tip="Soma das diferenças desde ${grNomeMes(GR_SALDO_DESDE).toLowerCase()}: positivo = ela pagou a mais; negativo = ficou faltando">saldo acumulado <b class="mono" style="${grDifCor(r.saldo)}">${fmtMoney(m.saldo)}</b></span></div>
  </div>`;
  const tab = `<div class="panel"><div class="panel-h"><h3>Gastos de ${grNomeMes(ym).toLowerCase()}</h3><span class="grow"></span><button class="btn sm" data-act="gr-novo" data-tip="Gasto que não aparece no extrato (dinheiro, outra conta…)">+ Gasto</button></div><div class="panel-b tight">
    <table class="grid gr-tbl"><thead><tr><th>Pago em</th><th>Gasto</th><th>Categoria</th><th class="gr-num">Valor</th><th>Divisão</th><th class="gr-num">Parte da Amanda</th><th></th></tr></thead>
    <tbody>${m.itens.map(grLinha).join('') || '<tr><td colspan="7" class="small muted">Nenhum gasto do Rafa neste mês.</td></tr>'}</tbody>
    <tfoot><tr><td colspan="3"><b>Soma</b></td><td class="gr-num mono"><b>${fmtMoney(m.total)}</b></td><td class="small muted">dividido ${fmtMoney(m.dividido)}</td><td class="gr-num mono"><b>${fmtMoney(m.deve)}</b></td><td></td></tr></tfoot></table></div></div>`;
  const sug = m.sug.length ? `<div class="panel gr-sug"><div class="panel-h"><h3>Farmácias deste mês</h3><span class="small muted">É do Rafa? Inclua para entrar na conta.</span></div><div class="panel-b tight"><table class="grid gr-tbl"><tbody>${m.sug.map(x => `<tr><td class="gr-c-dt mono">${fmtDateShort(x.data)}</td><td>${esc(x.nome)}</td><td class="gr-num mono">${fmtMoney(x.valor)}</td><td class="gr-acts"><button class="btn sm" data-act="gr-incluir" data-id="${esc(x.id)}" data-tip="É do Rafa: entra como ${esc(x.cat)}">Incluir</button><button class="btn sm ghost" data-act="gr-tirar" data-id="${esc(x.id)}" data-tip="Não é do Rafa: some desta lista">Não é</button></td></tr>`).join('')}</tbody></table></div></div>` : '';
  const pag = `<div class="panel"><div class="panel-h"><h3>Pagamentos da Amanda</h3><span class="grow"></span><button class="btn sm" data-act="gr-pnovo" data-tip="Pagamento que não aparece no extrato">+ Pagamento</button></div><div class="panel-b tight"><table class="grid gr-tbl"><tbody>${m.pagamentos.map(p => `<tr class="${p.fora ? 'gr-fora' : ''}"><td class="gr-c-dt">${p.src === 'manual' ? `<input class="input gr-in gr-dt" type="date" value="${esc(p.data)}" data-on="gr-pman" data-id="${p.mid}" data-k="data" aria-label="Data">` : `<span class="mono">${p.data ? fmtDateShort(p.data) : '—'}</span>`}</td><td>${p.src === 'extrato' ? 'Transferência da Amanda' : p.src === 'despesa' ? 'Recebido (lançado em Despesas)' : 'Lançado nesta tela'}${p.fora ? ' <span class="faint">· não conta</span>' : ''}</td><td class="gr-num">${p.src === 'manual' ? `<input class="input gr-in gr-v" type="number" step="0.01" min="0" value="${p.valor || ''}" data-on="gr-pman" data-id="${p.mid}" data-k="valor" aria-label="Valor">` : `<span class="mono">${fmtMoney(p.valor)}</span>`}</td><td class="gr-acts"><button class="btn sm icon ghost" data-act="gr-pmover" data-id="${esc(p.id)}" data-d="-1" aria-label="Mês anterior" data-tip="Contar no mês anterior">${icon('chevL')}</button><button class="btn sm icon ghost" data-act="gr-pmover" data-id="${esc(p.id)}" data-d="1" aria-label="Próximo mês" data-tip="Contar no próximo mês">${icon('chevR')}</button><button class="btn sm icon ghost" data-act="gr-ptirar" data-id="${esc(p.id)}" aria-label="${p.fora ? 'Voltar a contar' : 'Não contar'}" data-tip="${p.src === 'manual' ? 'Apagar este lançamento' : p.fora ? 'Voltar a contar este pagamento' : 'Não é para o Rafa: não contar'}">${icon(p.fora ? 'plus' : 'x')}</button></td></tr>`).join('') || '<tr><td colspan="4" class="small muted">Nenhum pagamento neste mês.</td></tr>'}</tbody>
    <tfoot><tr><td colspan="2"><b>Pagou</b></td><td class="gr-num mono"><b>${fmtMoney(m.pagou)}</b></td><td></td></tr></tfoot></table></div></div>`;
  const hist = `<div class="panel"><div class="panel-h"><h3>Mês a mês</h3></div><div class="panel-b tight"><table class="grid gr-tbl gr-hist">
    <thead><tr><th>Mês</th><th class="gr-num">Gastos</th><th class="gr-num">Dividido</th><th class="gr-num">Amanda deveria</th><th class="gr-num">Pagou</th><th class="gr-num">A mais</th><th class="gr-num">Saldo</th></tr></thead>
    <tbody>${[...meses].reverse().map(k => { const x = r.meses[k]; return `<tr class="${k === ym ? 'on' : ''}" data-act="gr-ir" data-ym="${k}" data-tip="Abrir ${grNomeMes(k).toLowerCase()}"><td><b>${grNomeMes(k)}</b></td><td class="gr-num mono">${fmtMoney(x.total)}</td><td class="gr-num mono">${fmtMoney(x.dividido)}</td><td class="gr-num mono">${fmtMoney(x.deve)}</td><td class="gr-num mono">${fmtMoney(x.pagou)}</td><td class="gr-num mono" style="${grDifCor(x.dif)}">${fmtMoney(x.dif)}</td><td class="gr-num mono" style="${grDifCor(x.saldo)}">${fmtMoney(x.saldo)}</td></tr>`; }).join('')}</tbody></table></div></div>`;
  const regras = `<details class="panel gr-regras"><summary class="panel-h"><h3>Regra de cada categoria</h3><span class="small muted">vale para gastos novos e para os que você não mudou</span></summary><div class="panel-b gr-regras-l">${GR_CATS.map(c => `<div class="row between"><span>${c}</span><div class="seg gr-seg">${[[1, 'Dividido'], [0, 'Só eu']].map(([v, l]) => `<button type="button" class="${(grDiv(cfg, c) ? 1 : 0) === v ? 'on' : ''}" data-act="gr-regra" data-c="${c}" data-v="${v}" data-tip="${c}: ${v ? 'dividido com a Amanda' : 'só você paga'}">${l}</button>`).join('')}</div></div>`).join('')}</div></details>`;
  return { title: 'Gastos do Rafa', html: `<div class="gr">${nav}${kpis}${tab}${sug}${pag}${hist}${regras}</div>` };
};

/* Relatórios › Filho: o mesmo mês a mês, com os dias que o Rafa ficou com você. */
VIEWS.relfilho = () => {
  grLoad();
  const r = grResumo(), meses = grMeses();
  const diasT = (ym) => { if (typeof rafaQuem !== 'function') return null; const [y, m] = ym.split('-').map(Number); let n = 0; const fim = new Date(y, m, 0).getDate(); for (let i = 1; i <= fim; i++) if (rafaQuem(`${ym}-${String(i).padStart(2, '0')}`) === 'T') n++; return n; };
  const ano = String(new Date().getFullYear()), lista = meses.map(k => r.meses[k]), doAno = lista.filter(x => x.ym.startsWith(ano));
  const soma = (l, k) => l.reduce((t, x) => t + x[k], 0);
  const kpis = `<div class="kpis gr-kpis">
    <div class="kpi"><span class="k">Gasto em ${ano}</span><span class="v mono">${fmtMoney(soma(doAno, 'total'))}</span><span class="s">média ${fmtMoney(soma(doAno, 'total') / (doAno.length || 1))} por mês</span></div>
    <div class="kpi"><span class="k">Amanda deveria</span><span class="v mono">${fmtMoney(soma(doAno, 'deve'))}</span><span class="s">em ${ano}</span></div>
    <div class="kpi"><span class="k">Amanda pagou</span><span class="v mono">${fmtMoney(soma(doAno, 'pagou'))}</span><span class="s">em ${ano}</span></div>
    <div class="kpi"><span class="k">Saldo acumulado</span><span class="v mono" style="${grDifCor(r.saldo)}">${fmtMoney(r.saldo)}</span><span class="s">${grDifTxt(r.saldo).replace(/ R\$.*/, '')}</span></div></div>`;
  const tab = `<div class="panel"><div class="panel-h"><h3>Mês a mês</h3><span class="grow"></span><button class="btn sm" data-act="go" data-route="shared" data-tip="Abrir Gastos do Rafa para ver ou mudar os gastos">Abrir Gastos do Rafa</button></div><div class="panel-b tight"><table class="grid gr-tbl gr-hist">
    <thead><tr><th>Mês</th><th class="gr-num">Gastos</th><th class="gr-num">Amanda deveria</th><th class="gr-num">Pagou</th><th class="gr-num">A mais</th><th class="gr-num">Saldo</th><th class="gr-num" data-tip="Dias T no Dias de Rafa (com você)">Dias com você</th></tr></thead>
    <tbody>${[...lista].reverse().map(x => `<tr data-act="gr-ir" data-ym="${x.ym}" data-rota="shared" data-tip="Abrir ${grNomeMes(x.ym).toLowerCase()} em Gastos do Rafa"><td><b>${grNomeMes(x.ym)}</b></td><td class="gr-num mono">${fmtMoney(x.total)}</td><td class="gr-num mono">${fmtMoney(x.deve)}</td><td class="gr-num mono">${fmtMoney(x.pagou)}</td><td class="gr-num mono" style="${grDifCor(x.dif)}">${fmtMoney(x.dif)}</td><td class="gr-num mono" style="${grDifCor(x.saldo)}">${fmtMoney(x.saldo)}</td><td class="gr-num mono">${diasT(x.ym) ?? '—'}</td></tr>`).join('')}</tbody></table></div></div>`;
  return { title: 'Gastos e dias do Rafa', html: `<div class="gr">${kpis}${tab}</div>` };
};

/* ---- ações ---- */
const grMuda = (fn) => { const c = grCfg(); fn(c); grSalva(c); render(); };
const grItem = (c, id) => (c.itens[id] = c.itens[id] || {});
const grAchaItem = (id) => { const t = grTudo(); return t.itens.find(x => x.id === id) || t.sug.find(x => x.id === id); };
ACTIONS['gr-mes'] = (el) => { const d = Number(el.dataset.d); GR.ym = d ? grMesAdd(GR.ym || grHoje(), d) : grHoje(); if (GR.ym < GR_DESDE) GR.ym = GR_DESDE; if (GR.ym > grHoje()) GR.ym = grHoje(); render(); };
ACTIONS['gr-ir'] = (el) => { GR.ym = el.dataset.ym; if (el.dataset.rota && typeof go === 'function') go(el.dataset.rota); else render(); };
ACTIONS['gr-div'] = (el) => grMuda(c => { const id = el.dataset.id, v = el.dataset.v === '1'; if (id.startsWith('m:')) { const m = c.manuais.find(x => x.id === id.slice(2)); if (m) m.div = v; } else grItem(c, id).div = v; });
ACTIONS['gr-regra'] = (el) => grMuda(c => { c.regras[el.dataset.c] = el.dataset.v === '1'; });
ACTIONS['gr-incluir'] = (el) => grMuda(c => { const o = grItem(c, el.dataset.id); o.in = true; delete o.fora; });
ACTIONS['gr-tirar'] = (el) => {
  const id = el.dataset.id, x = grAchaItem(id);
  grMuda(c => { if (id.startsWith('m:')) c.manuais = c.manuais.filter(m => m.id !== id.slice(2)); else { const o = grItem(c, id); o.fora = true; delete o.in; } });
  if (x && !id.startsWith('m:') && typeof toast === 'function') toast(`“${x.nome}” saiu dos gastos do Rafa.`);
};
ACTIONS['gr-mover'] = (el) => {
  const id = el.dataset.id, x = grAchaItem(id); if (!x) return; const ym = grMesAdd(x.ym, Number(el.dataset.d));
  grMuda(c => { if (id.startsWith('m:')) { const m = c.manuais.find(k => k.id === id.slice(2)); if (m) m.ym = ym; } else grItem(c, id).ym = ym; });
  if (typeof toast === 'function') toast(`“${x.nome}” agora conta em ${grNomeMes(ym).toLowerCase()}.`);
};
ACTIONS['gr-novo'] = () => grMuda(c => { c.manuais.push({ id: grId(), nome: '', valor: 0, cat: 'Outros', data: '', ym: GR.ym || grHoje() }); });
ACTIONS['gr-pnovo'] = () => grMuda(c => { c.amandaManual.push({ id: grId(), valor: 0, data: '', ym: GR.ym || grHoje() }); });
ACTIONS['gr-pmover'] = (el) => {
  const id = el.dataset.id, p = grAmanda().find(x => x.id === id); if (!p) return; const ym = grMesAdd(p.ym, Number(el.dataset.d));
  grMuda(c => { if (id.startsWith('m:')) { const m = c.amandaManual.find(k => k.id === id.slice(2)); if (m) m.ym = ym; } else (c.amanda[id] = c.amanda[id] || {}).ym = ym; });
  if (typeof toast === 'function') toast(`Pagamento de ${fmtMoney(p.valor)} agora conta em ${grNomeMes(ym).toLowerCase()}.`);
};
ACTIONS['gr-ptirar'] = (el) => grMuda(c => { const id = el.dataset.id; if (id.startsWith('m:')) c.amandaManual = c.amandaManual.filter(m => m.id !== id.slice(2)); else { const o = (c.amanda[id] = c.amanda[id] || {}); o.fora = !o.fora; } });
CHANGES['gr-cat'] = (el) => grMuda(c => { const id = el.dataset.id; if (id.startsWith('m:')) { const m = c.manuais.find(x => x.id === id.slice(2)); if (m) m.cat = el.value; } else grItem(c, id).cat = el.value; });
CHANGES['gr-man'] = (el) => grMuda(c => { const m = c.manuais.find(x => x.id === el.dataset.id); if (!m) return; const k = el.dataset.k; m[k] = k === 'valor' ? (Number(el.value) || 0) : el.value; if (k === 'data' && el.value) m.ym = grYm(el.value); });
CHANGES['gr-pman'] = (el) => grMuda(c => { const m = c.amandaManual.find(x => x.id === el.dataset.id); if (!m) return; const k = el.dataset.k; m[k] = k === 'valor' ? (Number(el.value) || 0) : el.value; if (k === 'data' && el.value) m.ym = grYm(el.value); });
