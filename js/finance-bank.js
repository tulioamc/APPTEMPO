/* =====================================================================
   EXTRATOS BANCÁRIOS (Gmail → Nubank). Lançamentos vêm de tempo_bank_txns,
   separados por entidade (pf / pj) e marcados "novo" até você revisar.
   ===================================================================== */
const bankUiLoad = () => { try { return JSON.parse(localStorage.getItem('tempo.bankUi') || '{}'); } catch (e) { return {}; } };
const bankUiSave = () => { try { localStorage.setItem('tempo.bankUi', JSON.stringify({ gg: BANK.ggOpen, ex: BANK.exOpen })); } catch (e) { /* sem armazenamento: vale só nesta sessão */ } };
const BANK = { status: null, txns: { pf: [], pj: [] }, all: { pf: [], pj: [] }, month: null, mode: { pf: 'novo', pj: 'novo' }, busy: false, checkedAt: 0, msg: '', ggOpen: bankUiLoad().gg || {}, exOpen: bankUiLoad().ex || {} };
async function bankToken() {
  const { data } = await db.adapter.client.auth.getSession();
  return data && data.session ? data.session.access_token : null;
}
async function bankApi(path, opts = {}) {
  const token = await bankToken();
  const r = await fetch('/api/gmail/' + path, { ...opts, headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || ('falha ' + r.status));
  return j;
}
// Busca todas as linhas em páginas: o servidor corta cada resposta em 1000 linhas, então um limite fixo escondia os meses mais antigos.
async function bankFetchAll(build) {
  /* páginas de 1000 linhas; depois da primeira, pede 3 de uma vez (em paralelo) até vir uma página curta */
  const page = async (n) => { const { data, error } = await build().range(n * 1000, n * 1000 + 999); if (error) throw error; return data || []; };
  const out = []; let n = 0;
  const first = await page(n++); out.push(...first); if (first.length < 1000) return out;
  for (;;) {
    const wave = await Promise.all([page(n), page(n + 1), page(n + 2)]); n += 3;
    for (const d of wave) out.push(...d);
    if (wave.some(d => d.length < 1000)) break;
  }
  return out;
}
async function bankLoadRaw() {
  const cl = db.adapter?.client; if (!cl) return;   /* sem banco (modo de teste): nada a carregar */
  const sorted = (q) => q.order('posted_on', { ascending: false }).order('id');
  // uma leitura só da tabela (antes eram três): as listas de PF e PJ saem dela, filtrando aqui
  // resumo: lançamento conta para PJ se marcado como PJ, senão para a conta de origem
  const every = await bankFetchAll(() => sorted(cl.from('tempo_bank_txns').select('*')));
  for (const entity of ['pf', 'pj']) BANK.txns[entity] = every.filter(t => t.entity === entity && t.review_status === BANK.mode[entity]);   // meses antes de jan/2026 aparecem na tabela (incompletos), mas ficam fora das análises e gráficos
  // regra fixa: assinaturas de trabalho e contabilidade/impostos da empresa contam sempre como PJ (o PF continua mostrando; o PJ não mostra gasto pessoal)
  const sempre = every.filter(bankPjSempre);
  if (sempre.length) {
    const txt = (t) => `${t.counterpart || ''} ${t.memo || ''}`;
    const ids = sempre.map(t => t.id), ass = sempre.filter(t => PJ_NOMES_ASS.test(txt(t)) && (!t.category || t.category === 'Assinaturas')).map(t => t.id);
    sempre.forEach(t => { t.biz_entity = 'pj'; if (ass.includes(t.id)) t.category = 'Assinaturas'; });
    const now = new Date().toISOString();
    try {
      await cl.from('tempo_bank_txns').update({ biz_entity: 'pj', updated_at: now }).in('id', ids);
      if (ass.length) await cl.from('tempo_bank_txns').update({ category: 'Assinaturas', updated_at: now }).in('id', ass);
    } catch (e) { /* se não gravar agora, a regra roda de novo na próxima carga */ }
  }
  for (const e of ['pf', 'pj']) BANK.all[e] = every.filter(t => (t.biz_entity || t.entity) === e);
  BANK.every = every;
  BANK.learned = bankBuildLearned(every);
  BANK.links = bankLinksJuntos(await bankFetchAll(() => cl.from('tempo_bank_reimb_links').select('*').order('reimb_row_id')));
  BANK.plinks = await bankFetchAll(() => cl.from('tempo_bank_payment_links').select('*').order('txn_id'));
  bankSyncIncomeRows();
}
// Pagamentos às terapeutas e à dentista ligam sozinhos à linha da tabela de terapias do mesmo mês (pelo nome).
const bankFamily = (name) => {
  const n = String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\(\d+\)/g, '').replace(/^dra\.?\s+/, '').trim();
  if (/^patricia/.test(n) || /psicomotricidade|psicomotrocidade/.test(n)) return 'patricia';
  if (/^(claudiane|clau)(\s|$)/.test(n)) return 'claudiane';
  if (/^(at|sarah)$/.test(n) || /sarah egiza/.test(n)) return 'at';   // a linha se chamava "AT" até 28/12
  if (/^adelia/.test(n)) return 'adelia';
  if (/^aloma/.test(n)) return 'aloma';
  if (/^raquel/.test(n)) return 'raquel';
  if (/^homero/.test(n)) return 'homero';
  if (/^dentista/.test(n)) return 'dentista';   // fica na tabela das terapias, mas a linha é "Não se aplica": não cobra reembolso
  return null;
};
// Pagamento ligado a uma linha de Reembolsos marcada "Não se aplica" (ex.: dentista): aparece na tabela, mas não é terapia reembolsável.
const bankSemReemb = (t) => { if (!t.reimb_row_id) return false; const r = db.get('tempo_reimb_rows', t.reimb_row_id); return !!r && rbName('reimb_refund', r.refund_id) === 'Não se aplica'; };
async function bankAutoTherapy() {
  const every = BANK.every || [];
  const taken = new Set(every.map(x => x.reimb_row_id).filter(Boolean));
  const rows = db.all('tempo_reimb_rows');
  const todo = [];
  every.forEach(t => {
    if (t.flow !== 'out' || t.scope === 'interna' || t.reimb_row_id || t.expense_id) return;
    const fam = bankFamily(t.counterpart || t.memo); if (!fam) return;
    const ym = (t.posted_on || '').slice(0, 7), amt = Math.abs(Number(t.amount));
    const c = rows.filter(r => r.month === ym && !taken.has(r.id) && bankFamily(r.name) === fam);
    if (!c.length) {
      // Pagamento de terapia sem linha no mês: cria a linha já com a data paga.
      const n = rows.filter(r => r.month === ym).length;
      const row = db.insert('tempo_reimb_rows', { month: ym, name: t.counterpart, note: '', amount: amt, date: null, paid_on: t.posted_on, order: n,
        pay_id: rbStatusId('reimb_pay', 'Pago'), refund_id: rbStatusId('reimb_refund', 'Requisitar'), req_id: rbStatusId('reimb_req', 'a Fazer') });
      rows.push(row); taken.add(row.id);
      todo.push({ id: t.id, rowId: row.id, created: row.id });
      return;
    }
    const best = c.slice().sort((a, b) => Math.abs(Number(a.amount) - amt) - Math.abs(Number(b.amount) - amt))[0];
    taken.add(best.id);
    // O extrato vale: valor e data pagos vêm do banco.
    const diffs = {};
    if (best.paid_on !== t.posted_on) diffs.paid_on = t.posted_on;
    if (Math.abs(Number(best.amount) - amt) > 0.005) diffs.amount = amt;
    if (rbStatusId('reimb_pay', 'Pago') && best.pay_id !== rbStatusId('reimb_pay', 'Pago')) diffs.pay_id = rbStatusId('reimb_pay', 'Pago');
    if (Object.keys(diffs).length) db.update('tempo_reimb_rows', best.id, diffs);
    todo.push({ id: t.id, rowId: best.id });
  });
  if (!todo.length) return false;
  const cl = db.adapter.client;
  for (let i = 0; i < todo.length; i++) {
    const x = todo[i];
    const { error } = await cl.from('tempo_bank_txns').update({ reimb_row_id: x.rowId, category: bankSemReemb({ reimb_row_id: x.rowId }) ? 'Saúde' : 'Terapia', updated_at: new Date().toISOString() }).eq('id', x.id);
    if (error) { toast('Erro: ' + error.message); todo.slice(i).forEach(y => { if (y.created) db.remove('tempo_reimb_rows', y.created, true); }); break; }
  }
  return true;
}
// Guarda, por contraparte, se a categoria veio do app (sugestão) ou foi escolhida por você.
function bankMarkCats(cps, cat, auto) {
  const map = { ...db.setting('bankAutoCat', {}) };
  cps.forEach(cp => { if (auto) map[cp] = cat; else delete map[cp]; });
  db.setSetting('bankAutoCat', map);
}
// Reembolso recebido pode cobrir várias terapias: cada linha de terapia liga a um lançamento (tempo_bank_reimb_links).
const bankLinksOf = (txnId) => (BANK.links || []).filter(l => l.txn_id === txnId).map(l => l.reimb_row_id);
// Linhas de terapia já ligadas a um reembolso recebido. Pagamento à terapeuta não ocupa a linha.
const bankTakenRows = () => new Set((BANK.links || []).map(l => l.reimb_row_id).filter(Boolean));
// A tabela guarda um vínculo por terapia. O segundo reembolso de uma terapia Parcial fica na configuração rbLinks2: [{ reimb_row_id, txn_id }].
const bankLinksJuntos = (tabela) => tabela.concat((db.setting('rbLinks2', []) || []).filter(l => !tabela.some(x => x.reimb_row_id === l.reimb_row_id && x.txn_id === l.txn_id)));
async function bankGravaLinks(rowIds, txnId) {
  const taken = bankTakenRows(), novo = (r) => ({ reimb_row_id: r, txn_id: txnId });
  const tabela = rowIds.filter(r => !taken.has(r)).map(novo), extra = rowIds.filter(r => taken.has(r)).map(novo);
  if (tabela.length) { const { error } = await db.adapter.client.from('tempo_bank_reimb_links').insert(tabela); if (error) return error; }
  if (extra.length) db.setSetting('rbLinks2', [...(db.setting('rbLinks2', []) || []), ...extra]);
  (BANK.links = BANK.links || []).push(...tabela, ...extra);
  return null;
}
function bankTiraLinks2(txnIds) {
  const l = db.setting('rbLinks2', []) || [], fica = l.filter(x => !txnIds.includes(x.txn_id));
  if (fica.length !== l.length) db.setSetting('rbLinks2', fica);
}
const rbEhParcial = (r) => ['Parcial (Errado)', 'a Pagar (refeito)'].includes(rbName('reimb_refund', r.refund_id));
// Terapia como candidata: valor cheio e, na Parcial, também só o que falta para completar.
function bankCandsDe(r) {
  const c = Math.round(Number(r.amount) * 100), par = rbEhParcial(r), rec = Number((db.setting('rbParcial', {}) || {})[r.id]);
  return [{ id: r.id, c, v: par ? 'cheio' : '' }, ...(par && rec > 0 ? [{ id: r.id, c: c - Math.round(rec * 100), v: 'falta' }] : [])];
}
// Parcial que recebeu o valor cheio ou o que faltava: está completa.
function bankCompletaParcial(itens, txn) {
  const feito = rbStatusId('reimb_refund', 'Feito!'); if (!feito) return;
  itens.filter(r => r.v).forEach(r => {
    const row = db.get('tempo_reimb_rows', r.id); if (!row) return;
    const m = { ...db.setting('rbParcial', {}) }; delete m[row.id]; db.setSetting('rbParcial', m);
    db.update('tempo_reimb_rows', row.id, { refund_id: feito, refunded_on: txn?.posted_on || null, note: rbNotaResposta(row.note, 'Feito', txn?.posted_on, `Reembolso completo (${r.v === 'falta' ? 'veio o que faltava' : 'veio o valor cheio'})`) }, true);
  });
}
// Conjunto de linhas cuja soma é exatamente o valor (em centavos). Candidatas na ordem dada (mês atual primeiro).
function bankSubsetFor(cands, target) {
  const reach = new Map([[0, []]]);
  for (const r of cands) {
    const c = r.c !== undefined ? r.c : Math.round(Number(r.amount) * 100);
    for (const [sum, ids] of [...reach.entries()]) {
      const ns = sum + c;
      if (ns <= target && !reach.has(ns) && !ids.some(x => (x.id || x) === r.id)) reach.set(ns, [...ids, r.v ? { id: r.id, v: r.v } : r.id]);
    }
    if (reach.has(target)) break;
  }
  return reach.get(target) || null;
}
/* Conferência (28/12): a soma bater não basta. A terapia só pode ser deste Pix se já estava paga e pedida ao plano nesse dia.
   Negada só entra se o pedido foi refeito. Campo vazio em linha antiga não elimina. */
function bankPodeSerDoPix(r, t) {
  const dia = String(t.posted_on || '').slice(0, 10), req = rbName('reimb_req', r.req_id), ref = rbName('reimb_refund', r.refund_id);
  if (rbName('reimb_pay', r.pay_id) === 'a Pagar' || ['a Fazer', 'Falta Nota', 'Não se aplica'].includes(req) || /^Refazer/.test(req) || ref === 'Não se aplica') return false;
  if (ref === 'Negado' && !/^Refeito/.test(req)) return false;
  return ![r.paid_on, r.req_on].some(d => d && String(d).slice(0, 10) > dia);
}
/* Quantas combinações fecham o valor (para de contar em 2). Só há certeza quando é uma só. */
function bankCombina(rows, alvo) {
  let ways = new Map([[0, { n: 1, ids: [] }]]);
  rows.slice().sort((a, b) => Number(b.amount) - Number(a.amount)).slice(0, 30).forEach(r => {
    const prox = new Map(ways);
    for (const [soma, w] of ways) for (const c of bankCandsDe(r)) {
      const s = soma + c.c; if (s > alvo || c.c <= 0) continue;
      const ja = prox.get(s);
      prox.set(s, { n: Math.min(2, (ja ? ja.n : 0) + w.n), ids: ja ? ja.ids : [...w.ids, c.v ? { id: r.id, v: c.v } : r.id] });
    }
    ways = prox;
  });
  const w = alvo > 0 && ways.get(alvo);
  return w ? { n: w.n, ids: w.n === 1 ? w.ids : null } : { n: 0, ids: null };
}
/* Pix do plano que o app não consegue ligar com certeza: avisa uma vez, em vez de chutar ou ficar calado. Só os dos últimos 45 dias. */
function bankAvisaPixSemPar(t, n) {
  if (typeof addNotice !== 'function' || !t.posted_on || Date.now() - new Date(String(t.posted_on).slice(0, 10) + 'T12:00').getTime() > 45 * 864e5) return;
  addNotice({ kind: 'reembolso', key: 'rb-pix:' + t.id, title: `Reembolso de ${fmtMoney(Math.abs(Number(t.amount)))}: diga quais terapias ele pagou`,
    body: `Pix de ${fmtDate(t.posted_on)}. ${n > 1 ? 'Mais de uma combinação de terapias fecha esse valor' : 'Nenhuma combinação das terapias já pedidas fecha esse valor (o plano pode ter pago a menos)'}. Confira no demonstrativo do plano e use Vincular nesse lançamento, em PF › Financeiro.`,
    entity: 'reimb', data: { txn: t.id } }, true);
}
const bankSkipKey = 'bankReimbSkip';
// Lançamento de reembolso de terapia liga sozinho às linhas cuja soma é exatamente o valor recebido.
async function bankAutoReimb() {
  const skip = db.setting(bankSkipKey, {});
  const taken = bankTakenRows();
  const rows = db.all('tempo_reimb_rows');
  const todo = [];
  (BANK.every || []).forEach(t => {
    if (t.flow !== 'in' || !isReembTer(t.category) || skip[t.id] || bankLinksOf(t.id).length) return;
    const months = bankReimbMonths(t);
    const alvo = Math.round(Math.abs(Number(t.amount)) * 100);
    const doPeriodo = rows.filter(r => months.includes(r.month) && Number(r.amount) > 0 && bankPodeSerDoPix(r, t));
    // Primeiro só o que ainda espera reembolso; se nada fechar, entram também as já marcadas Feito! que estão sem Pix.
    const livres = doPeriodo.filter(r => !taken.has(r.id)), abertas = livres.filter(r => rbName('reimb_refund', r.refund_id) !== 'Feito!');
    let comb = bankCombina(abertas, alvo);
    if (!comb.n) comb = bankCombina(livres, alvo);
    // Parcial que já tem um reembolso segue à procura, mas só liga sozinha se o Pix for exatamente dela.
    // Somada com outras terapias é palpite: aí você escolhe em Vincular.
    if (!comb.n) {
      const so = doPeriodo.filter(r => taken.has(r.id) && rbEhParcial(r)).flatMap(bankCandsDe).filter(c => c.c === alvo);
      comb = { n: so.length, ids: so.length === 1 ? so : null };
    }
    const ids = comb.n === 1 ? comb.ids : null;
    if (!ids || !ids.length) { bankAvisaPixSemPar(t, comb.n); return; }
    ids.forEach(x => taken.add(x.id || x));
    todo.push({ txn: t.id, ids });
  });
  for (const x of todo) {
    const error = await bankGravaLinks(x.ids.map(r => r.id || r), x.txn);
    if (error) { toast('Erro ao ligar o reembolso às terapias: ' + error.message); break; }
    bankCompletaParcial(x.ids, (BANK.every || []).find(t => t.id === x.txn));
  }
  const marcou = bankMarcaReembolsadas();
  return !!todo.length || marcou;
}
// Linha ligada a um reembolso recebido: Reembolso em aberto ("Requisitar" ou "a Pagar") vira "Feito!" e "Reembolsado em" ganha a data do extrato.
// Só mexe em quem ainda está em aberto (Negado, Parcial e "a Pagar (refeito)" ficam como estão: o vínculo que já existe é o da primeira parte).
function bankMarcaReembolsadas() {
  const feito = rbStatusId('reimb_refund', 'Feito!'); if (!feito) return false;
  const txns = new Map((BANK.every || []).map(t => [t.id, t]));
  let mexeu = false;
  (BANK.links || []).forEach(l => {
    const t = txns.get(l.txn_id), r = db.get('tempo_reimb_rows', l.reimb_row_id);
    if (!t || !r || t.flow !== 'in' || !rbRefundAberto(r.refund_id)) return;
    db.update('tempo_reimb_rows', r.id, { refund_id: feito, refunded_on: r.refunded_on || t.posted_on, ...rbNotaUpd(r, 'Feito', r.refunded_on || t.posted_on, 'Reembolsado') }, true); mexeu = true;
  });
  if (mexeu) db.emit();
  return mexeu;
}
// Sugestões por nome/CNAE viram categoria de verdade (só saídas, e só contrapartes ainda sem categoria).
// Modo viagem: saída pessoal sem categoria dentro de um período de viagem (Ajustes → Férias e viagens) vira Viagem.
async function bankAutoViagem() {
  const viagens = (db.setting('viagens', []) || []).filter(v => v.inicio && v.fim);
  if (!viagens.length) return false;
  const ids = (BANK.every || []).filter(t => t.flow === 'out' && t.entity === 'pf' && !t.category && t.scope !== 'interna' && t.review_status !== 'revisado'
    && viagens.some(v => t.posted_on >= v.inicio && t.posted_on <= v.fim)).map(t => t.id);
  if (!ids.length) return false;
  const { error } = await db.adapter.client.from('tempo_bank_txns').update({ category: 'Viagem', updated_at: new Date().toISOString() }).in('id', ids);
  if (error) { toast('Erro: ' + error.message); return false; }
  (BANK.every || []).forEach(t => { if (ids.includes(t.id)) t.category = 'Viagem'; });
  return true;
}
// IOF de compra internacional e a devolução ("IOF de volta de X") formam um par: a cobrança vira Viagem e a devolução
// "Reembolso Outros→Viagem", que se anulam. Assinatura no exterior (ex.: Anthropic) fica em Assinaturas.
// Não mexe no que você já revisou.
async function bankAutoIof() {
  const every = BANK.every || [];
  const isOut = (t) => t.flow === 'out' && /^IOF de compra internacional/i.test(t.counterpart || '');
  const volta = (t) => t.flow === 'in' && (/^IOF de volta de\s+(.+)/i.exec(t.counterpart || '') || [])[1];
  const livre = (t) => t.review_status !== 'revisado' && t.scope !== 'interna';
  const base = (merch) => (merch && suggestCat(merch, null) === 'Assinaturas') ? 'Assinaturas' : 'Viagem';
  const usados = new Set(); const set = {};
  const dia = (d) => new Date((d || '') + 'T12:00').getTime();
  every.filter(t => volta(t)).forEach(v => {
    const b = base(volta(v));
    const par = every.find(o => isOut(o) && !usados.has(o.id) && Math.abs(Math.abs(Number(o.amount)) - Number(v.amount)) < 0.005 && Math.abs(dia(o.posted_on) - dia(v.posted_on)) <= 5 * 864e5);
    if (par) { usados.add(par.id); if (livre(par) && par.category !== b) (set[b] ||= []).push(par.id); }
    const cv = REEMB_OUT + '→' + b;
    if (livre(v) && v.category !== cv) (set[cv] ||= []).push(v.id);
  });
  every.filter(o => isOut(o) && !usados.has(o.id) && !o.category && livre(o)).forEach(o => (set.Viagem ||= []).push(o.id));
  const cats = Object.keys(set); if (!cats.length) return false;
  const cl = db.adapter.client;
  for (const c of cats) {
    const { error } = await cl.from('tempo_bank_txns').update({ category: c, updated_at: new Date().toISOString() }).in('id', set[c]);
    if (error) { toast('Erro: ' + error.message); break; }
    every.forEach(t => { if (set[c].includes(t.id)) t.category = c; });
  }
  return true;
}
async function bankAutoCategory() {
  const every = BANK.every || [];
  const has = new Set(every.filter(x => x.category).map(x => x.counterpart || '—'));
  const groups = {};
  every.forEach(t => {
    if (t.category || t.scope === 'interna') return;
    const k = t.counterpart || '—';
    if (has.has(k)) return;
    const sug = t.flow === 'out' ? suggestCat(k, t.counterpart_doc) : suggestIncCat(k);
    if (!sug) return;
    const g = (groups[sug] = groups[sug] || { ids: [], cps: new Set() });
    g.ids.push(t.id); g.cps.add(k);
  });
  Object.values(groups).forEach(g => { g.cps = [...g.cps]; });
  const cats = Object.keys(groups);
  if (!cats.length) return false;
  const cl = db.adapter.client;
  for (const c of cats) {
    const { error } = await cl.from('tempo_bank_txns').update({ category: c, updated_at: new Date().toISOString() }).in('id', groups[c].ids);
    if (error) { toast('Erro: ' + error.message); break; }
    bankMarkCats(groups[c].cps, c, true);
  }
  return true;
}
// Entrada da conta PJ: contraparte já ligada a um projeto vira pagamento daquele projeto (valor com folga de 6%; senão cria).
// Contraparte marcada como Fee (sem projeto fixo) recebe a categoria Fee.
const bankIsPJ = (t) => (BANK.all.pj || []).some(x => x.id === t.id);
// Quem pagou indica o cliente/agência (aprendido dos vínculos anteriores); o projeto sai dos que ainda têm algo a receber.
// Ordem: parcela prevista com esse valor › projeto cujo saldo bate › projeto recorrente (fee) com valores parecidos ›
// único projeto em aberto que comporta o valor. Sem candidato claro, fica sem vínculo (não joga em projeto encerrado).
function bankProjetoDoPix(hist, amt, dia, taken) {
  if (!hist || !hist.length) return null;
  const perto = (v) => v != null && Math.abs(Number(v) - amt) <= Math.max(5, Number(v) * 0.06);
  const clis = new Set(), ags = new Set();
  hist.forEach(h => { const pr = db.get('tempo_projects', h.pid); const c = pr && db.get('tempo_clients', pr.client_id); if (c) { clis.add(c.id); if (c.agency_id) ags.add(c.agency_id); } });
  const cands = db.all('tempo_projects').filter(pr => {
    if (pr.archived || statusCat(pr.status_id) === 'cancelled') return false;
    const c = db.get('tempo_clients', pr.client_id); return c && (clis.has(c.id) || (c.agency_id && ags.has(c.agency_id)));
  });
  const ids = new Set(cands.map(x => x.id));
  const prev = db.all('tempo_payments').filter(x => ids.has(x.project_id) && !taken.has(x.id) && x.date == null && perto(x.amount));
  if (prev.length) return prev[0].project_id;
  const rem = (pr) => { const r = remainingOf(pr); return r == null ? null : Number(r); };
  const saldo = cands.filter(pr => perto(rem(pr))).sort((a, b) => String(a.deadline || '9').localeCompare(String(b.deadline || '9')));
  if (saldo.length) return saldo[0].id;
  const rec = {}; hist.filter(h => ids.has(h.pid) && perto(h.amt)).forEach(h => { rec[h.pid] = (rec[h.pid] || 0) + 1; });
  const recTop = Object.entries(rec).filter(([pid, n]) => n >= 2 && rem(db.get('tempo_projects', pid)) !== 0).sort((a, b) => b[1] - a[1])[0];
  if (recTop) return recTop[0];
  const cabe = cands.filter(pr => { const r = rem(pr); return r != null && r >= amt * 0.94; });
  return cabe.length === 1 ? cabe[0].id : null;
}
async function bankAutoPJ() {
  const cl = db.adapter.client; const learned = {}; const lastFee = {};
  (BANK.every || []).forEach(t => {
    if (t.flow !== 'in' || !t.counterpart || !(bankIsPJ(t) || t.payment_id)) return;   // PF também aprende, desde que você já tenha ligado um pagamento dessa pessoa
    // aprende todos os vínculos da contraparte (valor → projeto), não só o primeiro
    if (t.payment_id) { const p = db.get('tempo_payments', t.payment_id); if (p) (learned[bankCpKey(t.counterpart)] ||= []).push({ pid: p.project_id, amt: Math.abs(Number(t.amount)) }); }
    if (t.category === 'Fee' && (t.posted_on || '') > (lastFee[t.counterpart] || '')) lastFee[t.counterpart] = t.posted_on;
  });
  // Fee só vale enquanto a contraparte ainda paga fee (último fee nos últimos 60 dias).
  const cutoff = new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10);
  const fee = new Set(Object.keys(lastFee).filter(k => lastFee[k] >= cutoff));
  const taken = new Set((BANK.every || []).map(t => t.payment_id).filter(Boolean));
  let did = false;
  for (const t of (BANK.every || [])) {
    if (t.flow !== 'in' || t.payment_id || !t.counterpart || !(bankIsPJ(t) || learned[bankCpKey(t.counterpart)])) continue;
    // Regras de Fee: Brenda (e Pala Films, alias) só vira fee a partir de 12/01/2026; depois disso, valor < 15.000 não é fee.
    const feeOk = !((/brenda|pala films/i.test(t.counterpart) && (t.posted_on || '') < '2026-01-12') || ((t.posted_on || '') >= '2026-01-12' && Math.abs(Number(t.amount)) < 15000));
    if (fee.has(t.counterpart) && feeOk && !t.category) {
      const { error } = await cl.from('tempo_bank_txns').update({ category: 'Fee', updated_at: new Date().toISOString() }).eq('id', t.id);
      if (error) { toast('Erro: ' + error.message); break; }
      t.category = 'Fee'; did = true; continue;
    }
    const amt = Math.abs(Number(t.amount));
    const pid = bankProjetoDoPix(learned[bankCpKey(t.counterpart)], amt, t.posted_on, taken); if (!pid) continue;
    const perto = (v) => v != null && Math.abs(Number(v) - amt) <= Math.max(5, Number(v) * 0.06);
    let p = db.all('tempo_payments').find(x => x.project_id === pid && !taken.has(x.id) && (x.date == null || x.date === t.posted_on) && perto(x.amount));
    let created = null;
    if (!p) { p = db.insert('tempo_payments', { project_id: pid, amount: amt, date: t.posted_on, note: 'Extrato' }); created = p.id; }
    else db.update('tempo_payments', p.id, { amount: amt, date: t.posted_on });
    taken.add(p.id);
    const { error } = await cl.from('tempo_bank_txns').update({ payment_id: p.id, updated_at: new Date().toISOString() }).eq('id', t.id);
    if (error) { toast('Erro: ' + error.message); if (created) db.remove('tempo_payments', created, true); break; }
    t.payment_id = p.id; did = true;
  }
  return did;
}
// Fatura do cartão paga no mês → linha "Cartão…" de Despesas do mesmo mês. Duas faturas no mês somam.
// Sem linha de cartão no mês, cria "Cartão Nubank". Lançamento que você ligou à mão a outra coisa fica como está.
async function bankAutoCartao() {
  const cl = db.adapter?.client; if (!cl) return false;
  const fat = (BANK.every || []).filter(t => t.flow === 'out' && t.scope === 'cartao' && /fatura/i.test(t.counterpart || '') && t.posted_on);
  if (!fat.length) return false;
  const porMes = {}; fat.forEach(t => (porMes[t.posted_on.slice(0, 7)] ||= []).push(t));
  let did = false;
  for (const [ym, lista] of Object.entries(porMes)) {
    const rows = db.all('tempo_expenses').filter(e => e.kind === 'out' && e.month === ym && /cart[aã]o|fatura/i.test(e.name || ''));
    let e = rows.find(x => lista.some(t => t.expense_id === x.id)) || rows.find(x => /nubank/i.test(x.name)) || rows[0];
    const ultimo = lista.map(t => t.posted_on).sort().pop();
    if (!e) {
      e = db.insert('tempo_expenses', { month: ym, kind: 'out', name: 'Cartão Nubank', cat: 'PESSOAL/Cartão e dívidas', note: '', amount: 0, amount_sug: null, due_date: null, paid_on: ultimo, status: 'Pago', inst_no: null, inst_total: null, order: db.all('tempo_expenses').filter(x => x.month === ym).length });
      did = true;
    }
    for (const t of lista) {
      if (t.expense_id) continue;
      const { error } = await cl.from('tempo_bank_txns').update({ expense_id: e.id, updated_at: new Date().toISOString() }).eq('id', t.id);
      if (error) { toast('Erro: ' + error.message); return did; }
      t.expense_id = e.id; did = true;
    }
    const soma = Math.round(lista.filter(t => t.expense_id === e.id).reduce((x, t) => x + Math.abs(Number(t.amount)), 0) * 100) / 100;
    if (soma && (Math.abs(Number(e.amount || 0) - soma) > 0.004 || e.status !== 'Pago' || e.paid_on !== ultimo || e.amount_sug != null)) {
      db.update('tempo_expenses', e.id, { amount: soma, amount_sug: null, status: 'Pago', paid_on: ultimo }); did = true;
    }
  }
  return did;
}
async function bankLoadTxns() {
  await bankLoadRaw();
  let changed = await bankAutoTherapy();
  if (await bankAutoViagem()) changed = true;
  if (await bankAutoIof()) changed = true;
  if (await bankAutoCategory()) changed = true;
  if (await bankAutoReimb()) changed = true;
  if (await bankAutoCartao()) changed = true;
  if (await bankAutoFixed()) changed = true;
  if (await bankAutoPJ()) changed = true;
  if (changed) await bankLoadRaw();
}
// Conta do mês do lançamento ou do seguinte (conta de novembro paga no fim de outubro). Em aberto vem antes da já paga à mão; empate → mesmo mês.
const bankNextYm = (ym) => { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
// O mês seguinte só entra se o lançamento é do fim do mês (a partir do dia 25, quando a tabela do próximo já abre): pagamento de novembro nunca marca dezembro.
const bankMonthsFor = (ym, dia) => (dia != null && Number(dia) < 25) ? [ym] : [ym, bankNextYm(ym)];
const bankDone = (e) => e.status === 'Pago' || e.status === 'Recebido';
const bankPickExp = (list, ym) => list.slice().sort((a, b) => (bankDone(a) - bankDone(b)) || ((a.month !== ym) - (b.month !== ym)))[0] || null;
// Mesma pessoa escrita de jeitos diferentes no extrato ("HUDSON ALVES PINHEIRO" e "Hudson Alves Pinheiro (Transferência enviada)").
const bankCpKey = (cp) => String(cp || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\(.*?\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
// Gasto fixo aprendido: a contraparte → nomes de gasto fixo que você já vinculou a ela.
function bankFixedLearned() {
  const map = {};
  (BANK.every || []).forEach(t => {
    if (!t.expense_id || !t.counterpart) return;
    const e = db.get('tempo_expenses', t.expense_id); if (!e || !e.name) return;
    const k = t.flow + '|' + bankCpKey(t.counterpart); // entrada e saída aprendem separado (ex.: BRENDA → Salário)
    (map[k] = map[k] || new Set()).add(e.name);
    const dg = bankDocDigits(t.counterpart_doc); if (dg) (map['doc|' + t.flow + '|' + dg] = map['doc|' + t.flow + '|' + dg] || new Set()).add(e.name);   // a mesma pessoa/empresa também é reconhecida pelo CPF/CNPJ
  });
  // Regras combinadas à mão (ex.: comprovante de Pix do primeiro mês): { nome, doc, gasto, flow } → o gasto fixo desse nome
  (db.setting('bankPagadores', []) || []).forEach(r => {
    if (!r || !r.gasto) return; const fl = r.flow || 'out';
    if (r.nome) { const k = fl + '|' + bankCpKey(r.nome); (map[k] = map[k] || new Set()).add(r.gasto); }
    const dg = bankDocDigits(r.doc); if (dg) (map['doc|' + fl + '|' + dg] = map['doc|' + fl + '|' + dg] || new Set()).add(r.gasto);
  });
  return map;
}
const bankDocDigits = (d) => { const x = String(d || '').replace(/\D/g, ''); return x.length === 14 || x.length === 11 ? x : ''; };   // CNPJ ou CPF inteiro (CPF mascarado do extrato não vale)
const bankLearnedNames = (learned, t) => learned[t.flow + '|' + bankCpKey(t.counterpart)] || learned['doc|' + t.flow + '|' + bankDocDigits(t.counterpart_doc)] || null;
// Saída de uma contraparte já vinculada a um gasto fixo: liga sozinha ao gasto do mesmo nome e mês (valor com folga de 6%).
async function bankAutoFixed() {
  const learned = bankFixedLearned();
  const taken = new Set((BANK.every || []).map(t => t.expense_id).filter(Boolean));
  const expenses = db.all('tempo_expenses');
  const todo = [];
  (BANK.every || []).forEach(t => {
    const names = bankLearnedNames(learned, t);
    if (t.expense_id || t.scope === 'interna' || !t.counterpart || !names) return;
    const ym = (t.posted_on || '').slice(0, 7), amt = Math.abs(Number(t.amount));
    const kind = t.flow === 'in' ? 'in' : 'out';
    const meses = bankMonthsFor(ym, (t.posted_on || '').slice(8, 10));
    const junta = exJuntaDoBanco(names, t); if (junta) { taken.add(junta.id); todo.push({ t, e: junta }); return; }   // despesa com parcelas somadas
    // Mês do lançamento ou o seguinte: se o deste mês já está ligado (ex.: salário de outubro pago em 30/09), vai para o próximo.
    let e = bankPickExp(expenses.filter(x => x.kind === kind && meses.includes(x.month) && !taken.has(x.id) && (x.amount ?? x.amount_sug) != null
      && names.has(x.name) && Math.abs(Number(x.amount ?? x.amount_sug) - amt) <= Math.max(5, Number(x.amount ?? x.amount_sug) * 0.06)), ym);
    if (!e) {
      if (kind === 'in') return; // entrada sem linha no mês: espera a tabela do mês existir (abre no dia 25)
      // Sem gasto fixo deste nome no mês: cria com o valor do banco (não cria duplicado se já existe um com esse nome).
      if (expenses.some(x => x.kind === 'out' && meses.includes(x.month) && names.has(x.name) && !taken.has(x.id))) return;
      e = db.insert('tempo_expenses', { month: ym, kind: 'out', name: [...names][0], cat: '', note: '', amount: amt, due_date: null, paid_on: t.posted_on, status: 'Pago', inst_no: null, inst_total: null, order: expenses.filter(x => x.month === ym).length });
      expenses.push(e);
      taken.add(e.id); todo.push({ t, e, created: true });
      return;
    }
    taken.add(e.id); todo.push({ t, e });
  });
  if (!todo.length) return false;
  for (let i = 0; i < todo.length; i++) {
    const { t, e } = todo[i];
    const { error } = await db.adapter.client.from('tempo_bank_txns').update({ expense_id: e.id, updated_at: new Date().toISOString() }).eq('id', t.id);
    if (error) { toast('Erro: ' + error.message); todo.slice(i).forEach(y => { if (y.created) db.remove('tempo_expenses', y.e.id, true); }); break; }
    exPagaPeloBanco(e, t);
  }
  return true;
}
// Resumo geral: entradas, saídas e sobra (sem movimentos internos) e onde o dinheiro saiu.
// Filtro escondido das saídas (busca por nome, categoria, meio, conta e valor).
const bnorm = (x) => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
function bankFilterOn() { const f = BANK.f || {}; return !!(f.q || f.cat || f.meth || f.acc || f.min || f.max); }
function bankFilterHTML(catBy) {
  const f = BANK.f || {};
  const cats = [...new Set(Object.values(catBy).concat(bankCats()))].filter(c => c && c !== '__none').sort((a, b) => a.localeCompare(b, 'pt-BR'));
  return `<div class="panel-b" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;align-items:end;border-bottom:1px solid var(--line)">
    <div class="field"><label for="bf-q">Nome</label><input id="bf-q" class="input" value="${esc(f.q || '')}" placeholder="Buscar por nome" data-on="bank-f" data-k="q"></div>
    <div class="field"><label for="bf-cat">Categoria</label><select id="bf-cat" class="input" data-on="bank-f" data-k="cat"><option value="">Todas</option><option value="__none" ${f.cat === '__none' ? 'selected' : ''}>Sem categoria</option>${cats.map(c => `<option value="${esc(c)}" ${f.cat === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
    <div class="field"><label for="bf-meth">Meio</label><select id="bf-meth" class="input" data-on="bank-f" data-k="meth"><option value="">Todos</option>${METHODS.map(x => `<option value="${x}" ${f.meth === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
    <div class="field"><label for="bf-acc">Conta</label><select id="bf-acc" class="input" data-on="bank-f" data-k="acc"><option value="">Todas</option><option value="pf" ${f.acc === 'pf' ? 'selected' : ''}>PF</option><option value="pj" ${f.acc === 'pj' ? 'selected' : ''}>PJ</option></select></div>
    <div class="field"><label for="bf-min">Valor mínimo</label><input id="bf-min" class="input" type="number" min="0" value="${esc(f.min || '')}" data-on="bank-f" data-k="min"></div>
    <div class="field"><label for="bf-max">Valor máximo</label><input id="bf-max" class="input" type="number" min="0" value="${esc(f.max || '')}" data-on="bank-f" data-k="max"></div>
    <div class="row"><button class="btn sm ghost" data-act="bank-f-clear">Limpar filtro</button></div>
  </div>`;
}
/* V3.05.82: clicar numa fatia ou na legenda do relatório filtra a lista ao lado. Vários itens somam; clicar de novo tira.
   O relatório continua inteiro (o filtro vale só para a lista), para dar para escolher mais de um. */
const REP_DIMS = ['cat', 'meio', 'conta'];
const bankRepSel = (dim) => (BANK.repSel || {})[dim] || [];
const bankRepOn = () => REP_DIMS.some(d => bankRepSel(d).length > 0);
const bankRepPassa = (chaves) => REP_DIMS.every(d => { const s = bankRepSel(d); return !s.length || s.includes(chaves[d]); });
ACTIONS['bank-repf'] = (el) => {
  const d = el.dataset.dim, k = el.dataset.seg, s = bankRepSel(d);
  if (!bankRepOn()) BANK.exRep = {};   // com o filtro ligado, o extrato do mês já aparece aberto
  BANK.repSel = { ...(BANK.repSel || {}), [d]: s.includes(k) ? s.filter(x => x !== k) : [...s, k] }; render();
};
document.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('.dn-seg[role="button"]')) { e.preventDefault(); e.target.click(); } });
ACTIONS['bank-repf-clear'] = () => { BANK.repSel = {}; render(); };
const bankExAberto = (m) => (bankRepOn() ? (BANK.exRep || {})[m] !== false : (BANK.exOpen || {})[m] === true);
function bankRepChips() {
  if (!bankRepOn()) return '';
  return `<div class="bank-repf"><span class="small muted">Filtrado por</span>${REP_DIMS.flatMap(d => bankRepSel(d).map(k => `<button class="btn sm" data-act="bank-repf" data-dim="${d}" data-seg="${esc(k)}" data-tip="Tirar este filtro">${esc(k)} ${icon('x')}</button>`)).join('')}<button class="btn sm ghost" data-act="bank-repf-clear">Limpar</button></div>`;
}
CHANGES['bank-f'] = (el) => { BANK.f = { ...(BANK.f || {}), [el.dataset.k]: el.value }; render(); };
ACTIONS['bank-f-toggle'] = () => { BANK.fOpen = !BANK.fOpen; render(); };
ACTIONS['bank-f-clear'] = () => { BANK.f = {}; render(); };
// Relatório de entradas: período (mês, últimos 3, últimos X, ano, tudo) e agrupamento por cliente ou por mês.
const inAddM = (ym, n) => { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
function bankInReportHTML(entity, ym, base, excl) {
  const P = BANK.inP || 'mes';
  const X = Math.max(1, Number(BANK.inX) || 6);
  const years = [...new Set(base.filter(t => t.flow === 'in' && t.posted_on).map(t => t.posted_on.slice(0, 4)))].sort().reverse();
  const Y = BANK.inY || ym.slice(0, 4);
  const range = P === 'mes' ? [ym, ym] : P === 'q3' ? [inAddM(ym, -2), ym] : P === 'mx' ? [inAddM(ym, -(X - 1)), ym] : P === 'ano' ? [Y + '-01', Y + '-12'] : ['0000-00', '9999-12'];
  const selM = BANK.inSel || {};
  const inRange = (t) => { const m = (t.posted_on || '').slice(0, 7); return P === 'sel' ? !!selM[m] : (m >= range[0] && m <= range[1] && (P === 'mes' || m >= FIN_INICIO_YM)); };
  const allMonths = [...new Set(base.filter(t => t.flow === 'in' && t.scope === 'externa' && t.posted_on && !excl(t)).map(t => t.posted_on.slice(0, 7)))].sort().reverse();
  const ins = base.filter(t => t.flow === 'in' && t.scope === 'externa' && !excl(t) && inRange(t));
  const total = ins.reduce((s, t) => s + Math.abs(Number(t.amount)), 0);
  const byMes = {}, byCli = {}, agOf = {};
  const pl = BANK.plinks || [];
  const addC = (k, v, ag) => { byCli[k] = (byCli[k] || 0) + v; if (ag) agOf[k] = ag; };
  ins.forEach(t => {
    const a = Math.abs(Number(t.amount));
    const m = (t.posted_on || '').slice(0, 7);
    byMes[m] = (byMes[m] || 0) + a;
    const links = pl.filter(l => l.txn_id === t.id);
    const parts = links.length ? links.map(l => ({ v: Number(l.amount), pid: l.payment_id })) : (t.payment_id ? [{ v: a, pid: t.payment_id }] : []);
    if (!parts.length) {
      const cp = t.counterpart || '—';
      if (!bankIsPJ(t)) addC(cp, a);
      else addC(cp + (t.category === 'Fee' ? ' · Fee' : ' · sem vínculo'), a);
      return;
    }
    parts.forEach(pt => {
      const p = db.get('tempo_payments', pt.pid);
      const pr = p && db.get('tempo_projects', p.project_id);
      const c = pr && clientOf(pr);
      if (!c) { addC((t.counterpart || '—') + ' · sem projeto', pt.v); return; }
      const ag = c.agency_id ? db.get('tempo_agencies', c.agency_id) : null;
      addC(c.name, pt.v, ag ? ag.name : 'Cliente direto');
    });
  });
  const cliRows = Object.entries(byCli).sort((a, b) => b[1] - a[1]);
  const mesRows = Object.entries(byMes).sort((a, b) => a[0] < b[0] ? 1 : -1);
  const V = BANK.inV || 'cli';
  const rows = V === 'cli' ? cliRows : mesRows;
  const mx = Math.max(1, ...rows.map(r => r[1]));
  const nMeses = Object.keys(byMes).length;
  const bars = rows.length ? `<div style="display:flex;flex-direction:column;gap:10px">${rows.map(([k, v]) => `<div style="display:flex;align-items:center;gap:12px"><span class="small" style="flex:0 0 150px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" data-tip="${esc(k)}">${esc(V === 'mes' ? rbLabel(k) : k)}${V === 'cli' && agOf[k] ? ` <span class="faint">· ${esc(agOf[k])}</span>` : ''}</span><div style="flex:1;min-width:0;height:16px;border-radius:8px;background:var(--surface-2);overflow:hidden"><div style="height:100%;width:${v / mx * 100}%;border-radius:8px;background:var(--accent,#22a06b)"></div></div><span class="mono small" style="flex:0 0 112px;text-align:right;white-space:nowrap">${fmtMoney0(v)} <span class="faint" style="display:inline-block;min-width:3ch;text-align:right">${total ? Math.round(v / total * 100) : 0}%</span></span></div>`).join('')}</div>` : '<div class="empty small">Nenhuma entrada no período.</div>';
  const segP = [['mes', 'Mês', 'mes'], ['q3', 'Últimos 3 meses', 'm3'], ['mx', 'Últimos ' + X + ' meses', 'm' + X], ['ano', 'Ano', 'ano'], ['sel', 'Meses escolhidos', 'custom'], ['tudo', 'Tudo', 'sempre']];
  const monthChips = P === 'sel' ? `<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:10px">${allMonths.map(m => `<button class="btn sm ${selM[m] ? '' : 'ghost'}" data-act="bank-insel" data-v="${m}">${rbLabel(m)}</button>`).join('')}</div>` : '';
  const yearSel = P === 'ano' ? `<select data-on="bank-iny" class="input" style="width:auto;padding:4px 8px">${years.map(y => `<option value="${y}" ${y === Y ? 'selected' : ''}>${y}</option>`).join('')}</select>` : '';
  const xInp = P === 'mx' ? `<input type="number" min="1" value="${X}" data-on="bank-inx" class="input" style="width:70px;padding:4px 6px">` : '';
  return `<div class="panel bank-report" style="margin-bottom:12px"><div class="panel-h"><h3>Entradas</h3><span class="small muted">${entity === 'pf' ? 'PF e PJ' : 'só PJ'} · ${ins.length} lançamento(s)</span></div><div class="panel-b">
    <div class="row" style="gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px">${perTx(segP, P, 'bank-inp', 'Período das entradas')}${xInp}${yearSel}</div>
    <div class="row" style="gap:16px;align-items:baseline;flex-wrap:wrap;margin-bottom:10px"><span><span class="small muted">Total</span> <b class="mono">${fmtMoney0(total)}</b></span><span><span class="small muted">Média por mês</span> <b class="mono">${fmtMoney0(nMeses ? total / nMeses : 0)}</b></span><span><span class="small muted">Meses com entrada</span> <b class="mono">${nMeses}</b></span></div>
    <div class="seg" style="margin-bottom:12px">${[['cli', 'Por cliente'], ['mes', 'Por mês']].map(([k, l]) => `<button class="${V === k ? 'on' : ''}" data-act="bank-inv" data-v="${k}">${l}</button>`).join('')}</div>
    ${monthChips}
    ${bars}
  </div></div>`;
}

/* Gráfico de linhas ao lado das Entradas: Entrada, Saída, Saldo, Terapia, Reembolso e Interno mês a mês (mesmas regras da linha do mês). */
const TR_SERIES = [['ent', 'Entrada', 'Dinheiro que entrou na PF ou na PJ (sem reembolso de terapia)'], ['sai', 'Saída', 'Tudo que saiu, menos terapias'], ['sal', 'Saldo', 'Entrada − Saída, sem terapias e sem interno'],
  ['ter', 'Terapia', 'Terapias pagas'], ['rei', 'Reembolso', 'Reembolso de terapia recebido'], ['int', 'Interno', 'Resgates, aplicações e transferências entre as suas contas']];
function bankSeriesMes(entity, dias) {
  const every = BANK.every || [];
  const catBy = {}, cnt = {}; const cbk = (t) => (t.counterpart || '—') + '|' + (t.flow || '');
  every.forEach(x => { if (x.category) { const c = (cnt[cbk(x)] ||= {}); c[x.category] = (c[x.category] || 0) + 1; } });
  Object.entries(cnt).forEach(([k, c]) => { catBy[k] = Object.entries(c).sort((a, b) => b[1] - a[1])[0][0]; });
  const isTher = (t) => t.flow === 'out' && !bankSemReemb(t) && (!!t.reimb_row_id || (t.category || catBy[cbk(t)]) === 'Terapia');
  const pool = entity === 'pf' ? every : (BANK.all[entity] || []);
  const mine = (t) => (t.biz_entity || t.entity) === entity;
  const out = {};
  const m0 = (m) => (out[m] ||= { ent: 0, sai: 0, est: 0, ter: 0, rei: 0, int: 0 });
  pool.forEach(t => {
    if (!t.posted_on) return;
    const m = t.posted_on.slice(0, 7), a = Math.abs(Number(t.amount)), r = m0(m);
    if (t.scope === 'interna') { if (mine(t)) r.int += a; return; }
    if (t.scope !== 'externa') return;
    if (t.flow === 'in') { if (isReembTer(t.category)) r.rei += a; else if (/^Estorno/.test(t.category || '')) r.est += a; else r.ent += a; }
    else if (isTher(t)) r.ter += a; else r.sai += a;
    if (dias) {   // mesmas regras, lançamento a lançamento (para o Saldo detalhado)
      const ev = (dias.ev ||= []), nome = t.counterpart || t.memo || '';
      if (t.flow === 'in') { if (isReembTer(t.category)) return; ev.push({ dt: t.posted_on, v: /^Estorno/.test(t.category || '') ? a : a, nome }); }
      else if (!isTher(t)) ev.push({ dt: t.posted_on, v: -a, nome });
    }
  });
  Object.values(out).forEach(r => { r.sai -= r.est; r.sal = Math.round(r.ent) - Math.round(r.sai); });
  return out;
}
const trAbbr = (n) => { const a = Math.abs(n), sg = n < 0 ? '−' : ''; return a >= 1000 ? `${sg}${(a / 1000).toFixed(a >= 10000 ? 0 : 1).replace('.', ',')} mil` : `${sg}${Math.round(a)}`; };
function bankTrendChartHTML(entity, ym) {
  const MODO = BANK.trM || 'normal';
  if (MODO !== 'normal') return bankTrendSaldoHTML(entity, ym, MODO);
  const P = BANK.trP || 'm6', off = BANK.trOff || {};
  const data = bankSeriesMes(entity);
  const cur = ymd(new Date()).slice(0, 7);
  const all = []; for (let m = FIN_INICIO_YM; m <= cur; m = inAddM(m, 1)) all.push(m);
  const Y = ym.slice(0, 4);
  let months = P === 'tudo' ? all : P === 'ano' ? all.filter(m => m.startsWith(Y)) : all.filter(m => m >= inAddM(ym, P === 'm3' ? -2 : -5) && m <= ym);
  months = months.filter(m => m >= FIN_INICIO_YM);
  if (!months.length) months = [ym];
  const val = (m, k) => (data[m] || {})[k] || 0;
  const shown = TR_SERIES.filter(([k]) => off[k] !== true);
  const W = trLargura(), H = 230, L = 48, R = 24, T = 12, B = 26; trMedeLogo();
  const vs = shown.flatMap(([k]) => months.map(m => val(m, k)));
  let lo = Math.min(0, ...(vs.length ? vs : [0])), hi = Math.max(0, ...(vs.length ? vs : [0]));
  if (hi === lo) hi = lo + 1;
  const raw = (hi - lo) / 4, mag = Math.pow(10, Math.floor(Math.log10(raw))), step = [1, 2, 2.5, 5, 10].map(f => f * mag).find(x => x >= raw) || raw;
  lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step;
  const x = (i) => L + (months.length === 1 ? (W - L - R) / 2 : (i * (W - L - R)) / (months.length - 1));
  const y = (v) => T + (hi - v) / (hi - lo) * (H - T - B);
  const ticks = []; for (let v = lo; v <= hi + step / 2; v += step) ticks.push(v);
  const grid = ticks.map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="tr-grid${v === 0 ? ' zero' : ''}"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" class="tr-t">${trAbbr(v)}</text>`).join('');
  const xl = months.map((m, i) => `<text x="${x(i)}" y="${H - 8}" text-anchor="middle" class="tr-t">${pfMonthLabel(m)}</text>`).join('');
  const lines = shown.map(([k]) => {
    const pts = months.map((m, i) => `${x(i).toFixed(1)},${y(val(m, k)).toFixed(1)}`);
    return `<g class="tr-s tr-s-${k}">${months.length > 1 ? `<polyline points="${pts.join(' ')}" fill="none" stroke-width="1.25" stroke-linejoin="round" stroke-linecap="round"/>` : ''}${months.map((m, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(val(m, k)).toFixed(1)}" r="2.5" class="tr-pt"/>`).join('')}</g>`;
  }).join('');
  const colW = months.length === 1 ? W - L - R : (W - L - R) / (months.length - 1);
  const cols = months.map((m, i) => {
    const tip = `${rbLabel(m)}\n` + shown.map(([k, lab]) => `${lab}: ${fmtMoney0(val(m, k))}`).join('\n');
    return `<g class="tr-col"><line x1="${x(i)}" x2="${x(i)}" y1="${T}" y2="${H - B}" class="tr-guide"/><rect x="${(x(i) - colW / 2).toFixed(1)}" y="${T}" width="${colW.toFixed(1)}" height="${H - T - B}" class="tr-hit" data-tip="${esc(tip)}"/></g>`;
  }).join('');
  const tot = (k) => months.reduce((a, m) => a + val(m, k), 0);
  const chips = TR_SERIES.map(([k, lab, tip]) => `<button class="tr-chip ${off[k] === true ? 'off' : ''}" data-act="bank-trs" data-v="${k}" aria-pressed="${off[k] !== true}" data-tip="${esc(tip)}. Total no período: ${fmtMoney0(tot(k))}. Clique para ${off[k] === true ? 'mostrar' : 'esconder'} a linha"><span class="tr-dot tr-s-${k}"></span>${lab} <b class="mono">${fmtMoney0(tot(k))}</b></button>`).join('');
  const seg = trPeriodoSeg(P);
  return `<div class="panel bank-trend"><div class="panel-h"><h3>Mês a mês</h3><span class="small muted">${entity === 'pf' ? 'PF e PJ' : 'só PJ'} · ${months.length === 1 ? rbLabel(months[0]) : `${pfMonthLabel(months[0])} a ${pfMonthLabel(months[months.length - 1])}`}</span></div><div class="panel-b">
    <div class="row" style="gap:10px;flex-wrap:wrap;margin-bottom:12px">${seg}${trModoSeg('normal')}</div>
    <div class="tr-legend">${chips}</div>
    <svg class="tr-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Entrada, saída, saldo, terapia, reembolso e interno por mês">${grid}${xl}${lines}${cols}</svg>
  </div></div>`;
}
const trPeriodoSeg = (cur) => perTx([['m3', '3 meses', 'm3'], ['m6', '6 meses', 'm6'], ['ano', 'Ano', 'ano'], ['tudo', 'Tudo', 'sempre']], cur, 'bank-trp', 'Período do gráfico');
const trModoSeg = (cur) => perTx([['normal', 'Normal', 'normal'], ['saldo', 'Saldo', 'saldo'], ['dia', 'Saldo detalhado', 'saldodia']], cur, 'bank-trm', 'Modo do gráfico', 'Normal: todas as linhas. Saldo: só entrada e saída, com o espaço entre elas pintado (verde = sobrou, vermelho = faltou). Saldo detalhado: a linha segue o saldo de cada mês entrada por entrada e saída por saída.');
/* Faixas entre duas curvas (ou entre uma curva e o zero): verde clarinho onde a primeira fica acima, vermelho clarinho onde fica abaixo. */
function trBandas(xs, A, B, y) {
  const out = [];
  for (let i = 0; i < xs.length - 1; i++) {
    const d0 = A[i] - B[i], d1 = A[i + 1] - B[i + 1], seg = (x0, x1, a0, a1, b0, b1, pos) => out.push({ pos, d: `M${x0.toFixed(1)},${y(a0).toFixed(1)}L${x1.toFixed(1)},${y(a1).toFixed(1)}L${x1.toFixed(1)},${y(b1).toFixed(1)}L${x0.toFixed(1)},${y(b0).toFixed(1)}Z` });
    if (d0 === 0 && d1 === 0) continue;
    if (d0 * d1 >= 0) { seg(xs[i], xs[i + 1], A[i], A[i + 1], B[i], B[i + 1], (d0 + d1) >= 0); continue; }
    const f = d0 / (d0 - d1), xc = xs[i] + (xs[i + 1] - xs[i]) * f, vc = A[i] + (A[i + 1] - A[i]) * f;
    seg(xs[i], xc, A[i], vc, B[i], vc, d0 > 0); seg(xc, xs[i + 1], vc, A[i + 1], vc, B[i + 1], d1 > 0);
  }
  return out.map(b => `<path d="${b.d}" fill="${b.pos ? 'var(--tr-ent)' : 'var(--tr-sai)'}" fill-opacity=".16" stroke="none"/>`).join('');
}
const trDot = (cx, cy, c) => `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="2.5" fill="var(--surface)" stroke="${c}" stroke-width="1.25"/>`;
/* Os gráficos "Mês a mês" são desenhados na largura real do painel (1 unidade = 1 px), para letra e linha não engrossarem
   quando o painel é largo. A largura é medida depois de desenhar; se mudou, desenha de novo uma vez. */
function trLargura() { return Math.max(360, Math.round(BANK.trW || 560)); }
let trMedeT = null;
function trMedeLogo() {
  clearTimeout(trMedeT);
  trMedeT = setTimeout(() => {
    const el = document.querySelector('.bank-trend .tr-svg'); if (!el) return;
    const w = Math.round(el.getBoundingClientRect().width);
    if (w > 0 && Math.abs(w - trLargura()) > 4) { BANK.trW = w; render(); }
  }, 0);
}
window.addEventListener('resize', () => { if (document.querySelector('.bank-trend')) trMedeLogo(); });
function bankTrendSaldoHTML(entity, ym, MODO) {
  const P = BANK.trP || 'm6', cur = ymd(new Date()).slice(0, 7), dias = {};
  const data = bankSeriesMes(entity, MODO === 'dia' ? dias : null);
  const all = []; for (let m = FIN_INICIO_YM; m <= cur; m = inAddM(m, 1)) all.push(m);
  const Y = ym.slice(0, 4);
  let months = P === 'tudo' ? all : P === 'ano' ? all.filter(m => m.startsWith(Y)) : all.filter(m => m >= inAddM(ym, P === 'm3' ? -2 : -5) && m <= ym);
  months = months.filter(m => m >= FIN_INICIO_YM); if (!months.length) months = [ym];
  const val = (m, k) => (data[m] || {})[k] || 0;
  const W = trLargura(), H = 230, L = 48, R = 24, T = 12, B = 26; trMedeLogo();
  const seg = trPeriodoSeg(P);
  const topo = `<div class="row" style="gap:10px;flex-wrap:wrap;margin-bottom:12px">${seg}${trModoSeg(MODO)}</div>`;
  let xs, A, Bv, labels, pts = null;
  if (MODO === 'dia') {   // saldo acumulado dentro de cada mês, um ponto por entrada ou saída (a linha segue o saldo lançamento a lançamento)
    pts = []; const hoje = ymd(new Date()), t0 = new Date(months[0] + '-01T12:00:00'), dIdx = (dt) => (new Date(dt + 'T12:00:00') - t0) / 864e5;
    const evs = (dias.ev || []).slice().reverse().sort((a, b) => a.dt < b.dt ? -1 : a.dt > b.dt ? 1 : 0);
    months.forEach(m => {
      let acc = 0; const [yy, mm] = m.split('-').map(Number), ult = new Date(yy, mm, 0).getDate(), doMes = evs.filter(e => e.dt.slice(0, 7) === m);
      pts.push({ m, dt: `${m}-01`, v: 0, x: dIdx(`${m}-01`), ini: true });
      const porDia = {}; doMes.forEach(e => { (porDia[e.dt] ||= []).push(e); });
      Object.entries(porDia).forEach(([dt, l]) => l.forEach((e, k) => { acc += e.v; pts.push({ m, dt, v: acc, x: dIdx(dt) + (k + 1) / (l.length + 1) * 0.9, e }); }));
      const fimDt = `${m}-${String(ult).padStart(2, '0')}`, ultDt = fimDt > hoje ? hoje : fimDt;
      pts.push({ m, dt: ultDt, v: acc, x: dIdx(ultDt) + 0.95, fim: true });
    });
    if (pts.length < 3) return `<div class="panel bank-trend"><div class="panel-h"><h3>Mês a mês</h3></div><div class="panel-b">${topo}<div class="empty small">Sem lançamentos neste período.</div></div></div>`;
    const x0 = pts[0].x, xN = pts[pts.length - 1].x || 1;
    xs = pts.map(p => L + (p.x - x0) / Math.max(1, xN - x0) * (W - L - R)); A = pts.map(p => p.v); Bv = pts.map(() => 0);
    labels = months.map(m => { const i = pts.findIndex(p => p.m === m); return `<text x="${xs[i]}" y="${H - 8}" text-anchor="start" class="tr-t">${pfMonthLabel(m)}</text>`; }).join('');
  } else {
    xs = months.map((_, i) => L + (months.length === 1 ? (W - L - R) / 2 : i * (W - L - R) / (months.length - 1)));
    A = months.map(m => val(m, 'ent')); Bv = months.map(m => val(m, 'sai'));
    labels = months.map((m, i) => `<text x="${xs[i]}" y="${H - 8}" text-anchor="middle" class="tr-t">${pfMonthLabel(m)}</text>`).join('');
  }
  const vs = [...A, ...Bv, 0]; let lo = Math.min(...vs), hi = Math.max(...vs); if (hi === lo) hi = lo + 1;
  const raw = (hi - lo) / 4, mag = Math.pow(10, Math.floor(Math.log10(raw))), step = [1, 2, 2.5, 5, 10].map(f => f * mag).find(x => x >= raw) || raw;
  lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step;
  const y = (v) => T + (hi - v) / (hi - lo) * (H - T - B);
  const ticks = []; for (let v = lo; v <= hi + step / 2; v += step) ticks.push(v);
  const grid = ticks.map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="tr-grid${v === 0 ? ' zero' : ''}"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" class="tr-t">${trAbbr(v)}</text>`).join('');
  const path = (arr) => arr.map((v, i) => `${i ? 'L' : 'M'}${xs[i].toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  let corpo, dots, cols;
  const n = xs.length, cw = n === 1 ? W - L - R : (W - L - R) / (n - 1);
  if (MODO === 'dia') {
    corpo = trBandas(xs, A, Bv, y) + `<path d="${path(A)}" fill="none" stroke="var(--tr-sal)" stroke-width="1.25" stroke-linejoin="round"/>`;
    dots = pts.map((p, i) => p.fim ? trDot(xs[i], y(p.v), 'var(--tr-sal)') : '').join('');
    cols = pts.map((p, i) => { const w = Math.max(3, ((xs[i + 1] ?? xs[i] + 6) - (xs[i - 1] ?? xs[i] - 6)) / 2); return `<rect x="${(xs[i] - w / 2).toFixed(1)}" y="${T}" width="${w.toFixed(1)}" height="${H - T - B}" class="tr-hit" data-tip="${esc(p.e ? `${fmtDate(p.dt)} · ${p.e.nome}\n${p.e.v >= 0 ? 'Entrou' : 'Saiu'} ${fmtMoney0(Math.abs(p.e.v))}\nSaldo do mês até aqui: ${fmtMoney0(p.v)}` : `${fmtDate(p.dt)}\nSaldo do mês: ${fmtMoney0(p.v)}`)}"/>`; }).join('');
  } else {
    corpo = trBandas(xs, A, Bv, y) + `<path d="${path(A)}" fill="none" stroke="var(--tr-ent)" stroke-width="1.25" stroke-linejoin="round"/><path d="${path(Bv)}" fill="none" stroke="var(--tr-sai)" stroke-width="1.25" stroke-linejoin="round"/>`;
    dots = months.map((m, i) => trDot(xs[i], y(A[i]), 'var(--tr-ent)') + trDot(xs[i], y(Bv[i]), 'var(--tr-sai)')).join('');
    cols = months.map((m, i) => `<rect x="${(xs[i] - cw / 2).toFixed(1)}" y="${T}" width="${cw.toFixed(1)}" height="${H - T - B}" class="tr-hit" data-tip="${esc(`${rbLabel(m)}\nEntrada: ${fmtMoney0(A[i])}\nSaída: ${fmtMoney0(Bv[i])}\nSaldo: ${fmtMoney0(A[i] - Bv[i])}`)}"/>`).join('');
  }
  const chip = (c, t, tip) => `<span class="tr-chip"${tip ? ` data-tip="${esc(tip)}"` : ''}><i class="tr-dot" style="--c:${c}"></i>${t}</span>`;
  const leg = MODO === 'dia' ? chip('var(--tr-sal)', 'Saldo do mês, lançamento a lançamento', 'Cada entrada sobe a linha e cada saída desce, desde o dia 1 do mês. Passe o mouse para ver qual foi. A bolinha marca o fim do mês (ou hoje).') + chip('var(--tr-ent)', 'Sobrando / faltando', 'Verde clarinho: o mês está sobrando. Vermelho clarinho: está faltando.')
    : chip('var(--tr-ent)', 'Entrada') + chip('var(--tr-sai)', 'Saída') + chip('var(--tr-sal)', 'Saldo = espaço entre as linhas', 'Verde clarinho quando a entrada é maior (sobrou), vermelho clarinho quando a saída é maior (faltou).');
  return `<div class="panel bank-trend"><div class="panel-h"><h3>Mês a mês</h3><span class="small muted">${entity === 'pf' ? 'PF e PJ' : 'só PJ'}</span></div><div class="panel-b">${topo}
    <div class="tr-legend">${leg}</div>
    <svg class="tr-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${MODO === 'dia' ? 'Saldo do mês dia a dia' : 'Entrada e saída por mês com o saldo entre elas'}">${grid}${labels}${corpo}${dots}${cols}</svg>
  </div></div>`;
}
ACTIONS['bank-trm'] = (el) => { BANK.trM = el.dataset.v; render(); };
ACTIONS['bank-trp'] = (el) => { BANK.trP = el.dataset.v; render(); };
ACTIONS['bank-trs'] = (el) => { BANK.trOff = { ...(BANK.trOff || {}) }; const k = el.dataset.v; BANK.trOff[k] = BANK.trOff[k] !== true; render(); };
ACTIONS['bank-inp'] = (el) => { BANK.inP = el.dataset.v; if (BANK.inP === 'sel' && !Object.keys(BANK.inSel || {}).length) BANK.inSel = { [bankMonthNow()]: true }; render(); };
ACTIONS['bank-insel'] = (el) => { const sel = { ...(BANK.inSel || {}) }; const m = el.dataset.v; if (sel[m]) delete sel[m]; else sel[m] = true; BANK.inSel = sel; render(); };
const bankMonthNow = () => (BANK.month || ymd(new Date()).slice(0, 7));
ACTIONS['bank-inv'] = (el) => { BANK.inV = el.dataset.v; render(); };
CHANGES['bank-inx'] = (el) => { BANK.inX = Math.max(1, Number(el.value) || 6); render(); };
CHANGES['bank-iny'] = (el) => { BANK.inY = el.value; render(); };
function bankSummaryHTML(entity) {
  const ym = BANK.month || ymd(new Date()).slice(0, 7);
  const key = entity + ':' + ym;
  const closed = db.setting('closedMonths', {})[key];
  const inBase = entity === 'pf' ? (BANK.every || []) : (BANK.all[entity] || []);   // PF financeiro = PF + PJ como uma conta só
  const inMonth = inBase.filter(t => t.scope === 'externa' && (t.posted_on || '').slice(0, 7) === ym);
  // Saídas: PF mostra tudo (contas PF e PJ); PJ mostra só o que é PJ
  const poolOut = (entity === 'pf' ? (BANK.every || []) : (BANK.all.pj || [])).filter(t => t.scope === 'externa' && t.flow === 'out');
  // Categoria por contraparte e fluxo: entrada e saída da mesma contraparte podem ter categorias diferentes.
  const cbk = (t) => (t.counterpart || '—') + '|' + (t.flow || '');
  const catBy = {};
  // categoria da contraparte = a mais usada (uma exceção marcada num lançamento não muda as outras)
  const catCount = {};
  (BANK.every || []).forEach(x => { if (x.category) { const c = (catCount[cbk(x)] ||= {}); c[x.category] = (c[x.category] || 0) + 1; } });
  Object.entries(catCount).forEach(([k, c]) => { catBy[k] = Object.entries(c).sort((a, b) => b[1] - a[1])[0][0]; });
  // terapia ligada à tabela, ou ainda sem ligar mas já com a categoria Terapia: nos dois casos é reembolsável
  const isTher = (t) => t.flow === 'out' && !bankSemReemb(t) && (!!t.reimb_row_id || (t.category || catBy[cbk(t)]) === 'Terapia');
  const isReimb = (t) => t.flow === 'in' && isReembCat(t.category);
  const isExt = (t) => t.flow === 'in' && /^Estorno/.test(t.category || '');
  const extSum = inBase.filter(t => isExt(t) && (t.posted_on || '').slice(0, 7) === ym).reduce((s, t) => s + Math.abs(Number(t.amount)), 0);
  const ent = inMonth.filter(t => t.flow === 'in' && !isReimb(t) && !isExt(t)).reduce((s, t) => s + Number(t.amount), 0);
  const outMonth = poolOut.filter(t => (t.posted_on || '').slice(0, 7) === ym);
  const sai = outMonth.filter(t => !isTher(t)).reduce((s, t) => s + Number(t.amount), 0) + extSum;
  const reimbIn = inMonth.filter(isReimb).reduce((s, t) => s + Number(t.amount), 0);
  const ther = Math.abs(outMonth.filter(isTher).reduce((s, t) => s + Number(t.amount), 0));
  const cartao = Math.abs((BANK.all[entity] || []).filter(t => t.scope === 'cartao' && (t.posted_on || '').slice(0, 7) === ym).reduce((s, t) => s + Number(t.amount), 0));
  const origin = entity === 'pf' ? (BANK.origin || 'all') : 'all';
  const originOf = (t) => (/d660$/.test(t.account_tail || '') ? 'cartao' : 'conta');
  const f = BANK.f || {};
  const catOf = (t) => t.category || catBy[cbk(t)] || null;
  BANK_CATOF = catOf;
  const passes = (t) => {
    if (origin !== 'all' && originOf(t) !== origin) return false;
    const k = t.counterpart || '—';
    if (f.q && !bnorm(k).includes(bnorm(f.q))) return false;
    if (f.cat === '__none' ? !!catOf(t) : (f.cat && catOf(t) !== f.cat)) return false;
    if (f.meth && bankMethod(t) !== f.meth) return false;
    if (f.acc && t.entity !== f.acc) return false;
    const a = Math.abs(Number(t.amount) || 0);
    if (f.min && a < Number(f.min)) return false;
    if (f.max && a > Number(f.max)) return false;
    return true;
  };
  // Transferências internas (PJ → PF) ficam fora dos totais, mas podem aparecer na lista da PJ.
  const listPool = entity === 'pj' && BANK.showT !== false ? poolOut.concat((BANK.all.pj || []).filter(t => t.flow === 'out' && t.scope === 'interna')) : poolOut;
  // chaves de um lançamento nos gráficos do relatório; o estorno conta na categoria que ele abate, como na rosca
  const catKey = (t) => (isTher(t) ? THER_LABEL : t.flow === 'in' && abatesCat(t.category) ? t.category.split('→')[1] : (catOf(t) || 'Sem categoria'));
  const passaLista = (t) => passes(t) && (!bankRepOn() || (t.scope !== 'interna' && bankRepPassa({ cat: catKey(t), meio: bankMethod(t), conta: (t.biz_entity || t.entity).toUpperCase() })));
  const outsAll = listPool.filter(passaLista).sort((a, b) => (b.posted_on || '').localeCompare(a.posted_on || ''));
  const showTBtn = entity === 'pj' ? `<button class="btn sm ghost" data-act="bank-showt">${BANK.showT !== false ? 'Ocultar' : 'Mostrar'} transferências para PF</button>` : '';
  const barInner = `${BANK.cmp ? '<button class="btn sm" data-act="bank-cmp" style="border:1px solid var(--line,#d8dbe0)">← Voltar ao mês</button>' : ''}${showTBtn}`;
  const bar = barInner ? `<div class="row" style="gap:8px;align-items:center;margin-bottom:8px;flex-wrap:wrap">${barInner}</div>` : '';
  const closeRow = `<div class="row" style="gap:8px;align-items:center;justify-content:flex-end;margin-top:10px;flex-wrap:wrap">${closed ? `<span class="tag tg" style="background:var(--surface-2)">Mês fechado em ${fmtDate(closed.closed_at)}</span><button class="btn sm ghost" data-act="bank-reopen" data-entity="${entity}" data-ym="${ym}">Reabrir</button>` : `<button class="btn sm ghost" data-act="bank-close" data-entity="${entity}" data-ym="${ym}">Fechar mês</button>`}</div>`;
  const rowHTML = (t) => {
    const k = t.counterpart || '—';
    const cat = catOf(t);
    const sug = cat ? null : (t.flow === 'out' ? suggestCat(k, t.counterpart_doc) : suggestIncCat(k));
    const autoCat = db.setting('bankAutoCat', {});
    if (t.counterpart_doc) bankCnpjLookup(t.counterpart_doc);
    const info = t.counterpart_doc && cnpjCache()[String(t.counterpart_doc).replace(/\D/g, '')];
    const eff = t.biz_entity || t.entity;
    return `<div class="bank-row" data-bid="${t.id}">
      <span><input type="checkbox" data-on="bank-sel" data-id="${t.id}" ${BANK.sel && BANK.sel[t.id] ? 'checked' : ''} aria-label="Selecionar lançamento"></span>
      <span class="mono small">${fmtDateShort(t.posted_on)}</span>
      <span class="bn" data-tip="${esc(info?.nome || k)}">${esc(k)}${alias(k) ? ` <span class="faint">· ${esc(alias(k))}</span>` : ''} <button class="bank-cat-btn faint small" data-act="bank-alias" data-cp="${esc(k)}" data-tip="Dar apelido">✎</button></span>
      <span class="mono small" style="color:${t.scope === 'interna' ? 'var(--accent)' : t.flow === 'in' ? 'var(--ok)' : 'var(--danger)'}">${dotHTML(t.scope === 'interna' ? '#2563eb' : t.flow === 'in' ? COR_OK : '#d64545', t.scope === 'interna' ? 'Interno' : t.flow === 'in' ? 'Entrada' : 'Saída')}${fmtMoney(Math.abs(Number(t.amount)))}</span>
      <span class="small muted">${bankMethod(t)}</span>
      <span><button class="bank-cat-btn" data-act="bank-biz" data-id="${t.id}" data-tip="Trocar entre PF e PJ">${accTag(eff)}</button></span>
      <span>${cat ? `<button class="bank-cat-btn" data-act="bank-cat" data-entity="${t.entity}" data-cp="${esc(k)}" data-flow="${t.flow}">${catTag(cat)}${subTag(t)}${autoCat[k] === cat ? ' <span class="faint small">sugerido</span>' : ''}</button>`
        : sug ? `<span class="bank-cat-btn" style="cursor:default">${catTag(sug)} <span class="faint small">sugerido</span></span>`
        : `<button class="btn sm ghost" data-act="bank-cat" data-entity="${t.entity}" data-cp="${esc(k)}" data-flow="${t.flow}"><span class="tg-f">Definir categoria</span><span class="tg-a">Definir</span></button>`}${t.tag ? ` <span class="tag tg" style="${cssTb(TAG_COLOR[t.tag] || '#8a8f98')}">${esc(t.tag)}</span>` : ''}</span>
      <span class="small muted bm">${bankRowExtra(t)}</span></div>`;
  };
  BANK.openM = BANK.openM || {};
  // Filtro da lista: cinco tipos que você liga e desliga (todos ligados no começo).
  BANK.tipos = BANK.tipos || { entrada: true, saida: true, terapia: true, reembolso: true, interno: true };
  const tipoDe = (t) => (t.scope === 'interna' ? 'interno' : t.flow === 'in' ? (isReembTer(t.category) ? 'reembolso' : 'entrada') : (isTher(t) ? 'terapia' : 'saida'));
  // PF financeiro = PF + PJ como uma conta só (igual às saídas e ao resumo do mês): o que entra na PJ conta como entrada do mês;
  // o repasse PJ → PF é interno e não conta de novo. Resgate, aplicação e caixinha também ficam em Interno.
  const inPool = entity === 'pf' ? (BANK.every || []).filter(t => t.scope !== 'interna' || (t.biz_entity || t.entity) === 'pf') : (BANK.all[entity] || []);
  const inList = inPool.filter(t => t.flow === 'in' && passaLista(t));
  const internasOut = entity === 'pf' ? (BANK.all.pf || []).filter(t => t.flow === 'out' && t.scope === 'interna' && passaLista(t)) : [];
  const listAll = outsAll.concat(inList, internasOut).filter(t => BANK.tipos[tipoDe(t)] !== false).sort((a, b) => (b.posted_on || '').localeCompare(a.posted_on || ''));
  const months = [...new Set(listAll.map(t => (t.posted_on || '').slice(0, 7)))];
  const groups = months.map(m => {
    const open = BANK.openM[entity + ':' + m] ?? (m === ym);
    const items = listAll.filter(t => (t.posted_on || '').slice(0, 7) === m);
    const real = items.filter(t => t.scope !== 'interna');
    // Entradas: tudo que entra na PF ou na PJ (o repasse PJ → PF é interno e não conta de novo); só o reembolso de terapia sai daqui.
    // Saídas: tudo menos terapias; estorno abate. Saldo = Entradas − Saídas (sem terapias e sem interno).
    const absT = (t) => Math.abs(Number(t.amount));
    const somar = (arr) => arr.reduce((a, t) => a + absT(t), 0);
    const estM = somar(real.filter(isExt)), reimbM = somar(real.filter(t => t.flow === 'in' && isReembTer(t.category))), therM = somar(real.filter(isTher));
    const tot = somar(real.filter(t => t.flow === 'out' && !isTher(t))) - estM;
    const totIn = somar(real.filter(t => t.flow === 'in' && !isReembTer(t.category) && !isExt(t)));
    const trf = items.filter(t => t.scope === 'interna').reduce((s, t) => s + absT(t), 0);
    const saldo = Math.round(totIn) - Math.round(tot), sOk = true;   // arredondado como as colunas, para a conta fechar na tela
    const col = (cls, tip, lab, val) => `<span class="bg-c ${cls}" data-tip="${tip}"><span class="bg-l">${lab}</span><span class="bg-v">${val}</span></span>`;
    return `<div class="bank-group">
      <button class="bank-ghead bank-gcols" data-act="bank-mtoggle" data-k="${entity}:${m}" aria-expanded="${open}"><span class="bg-m">${icon(open ? 'chevD' : 'chevR')}${rbLabel(m)}${m < FIN_INICIO_YM ? ' <span class="tag tg bg-inc" style="background:var(--warn-soft);color:var(--warn)" data-tip="Antes de jan/2026 não há extrato nem cartão completos. Este mês aparece aqui, mas fica fora das análises e dos gráficos.">Incompleto</span>' : ''}</span>${
        col('', 'Quantidade de lançamentos do mês (sem as transferências internas)', 'Lançamentos', real.length)}${
        col('in', 'Tudo que entrou na PF ou na PJ (o repasse PJ → PF não conta de novo). Só o reembolso de terapia fica de fora', 'Entradas', fmtMoney0(totIn))}${
        col('out', 'Tudo que saiu, menos terapias; estornos abatem', 'Saídas', fmtMoney0(tot))}${
        col(sOk && saldo < 0 ? 'out' : sOk && saldo > 0 ? 'in' : '', 'Saldo = Entradas − Saídas, sem terapias e sem interno. Verde se sobrou, vermelho se faltou', 'Saldo', sOk ? fmtMoney0(saldo) : '—')}${
        col('', 'Terapias pagas no mês (o plano devolve depois)', 'Terapias', therM ? fmtMoney0(therM) : '—')}${
        col('', 'Reembolso de terapia recebido no mês. Outros reembolsos contam como entrada normal', 'Reembolso', reimbM ? fmtMoney0(reimbM) : '—')}${
        col('int', 'Resgates e aplicações (RDB, caixinha, investimentos) e transferências entre as suas contas: não entram nos totais', 'Interno', trf ? fmtMoney0(trf) : '—')}</button>
      ${open && entity === 'pf' ? bankNotasMesHTML(m, real) : ''}
      ${open ? (() => { const exo = bankExAberto(m); return `<div class="gg-head ex-head small muted" data-act="bank-extoggle" data-m="${m}" data-tip="${exo ? 'Recolher' : 'Abrir'} o extrato do mês (todos os lançamentos)"><button class="btn sm ghost gg-tg" data-act="bank-extoggle" data-m="${m}" aria-expanded="${exo}" data-tip="${exo ? 'Recolher' : 'Abrir'} o extrato do mês">${icon(exo ? 'chevD' : 'chevR')}</button><span class="ex-t">Extrato do mês</span><span data-tip="Lançamentos do mês, sem as transferências internas">(${real.length})</span></div>${exo ? `<div class="bank-rows bank-head"><span></span><span>Data</span><span>Descrição</span><span>Valor</span><span>Meio</span><span>Conta</span><span>Categoria</span><span>Onde foi</span></div>${items.map((t, i) => (i === 0 || items[i - 1].posted_on !== t.posted_on ? bankDiaHTML(t.posted_on) : '') + rowHTML(t)).join('')}` : ''}`; })() : ''}
    </div>`;
  }).join('');
  const sum = (arr, fn) => arr.reduce((acc, x) => { const k = fn(x); acc[k] = (acc[k] || 0) + Math.abs(Number(x.amount)); return acc; }, {});
  /* Relatório por período (V2.06.193): mês, 3 meses, 6 meses, 1 ano ou desde jan/2026; total somado ou média por mês. Termina no mês escolhido. */
  const repP = BANK.repP || 'm1', repMedia = BANK.repMedia === true;
  const repMeses = (() => { const a = []; const n = repP === 'm3' ? 3 : repP === 'm6' ? 6 : repP === 'ano' ? 12 : repP === 'tudo' ? 999 : 1; for (let i = 0, m = ym; i < n && m >= FIN_INICIO_YM; i++, m = inAddM(m, -1)) a.push(m); return a.length ? a : [ym]; })();
  /* Média por mês não conta o mês atual (1/12): ele ainda está incompleto (no dia 1 não tem gasto) e puxaria a média para baixo. */
  const repMesesBase = repMeses;
  const repMesesMedia = repMedia && repP !== 'm1' ? repMesesBase.filter(m => m !== ymd(new Date()).slice(0, 7)) : repMesesBase;
  const repMesesU = repMesesMedia.length ? repMesesMedia : repMesesBase;
  const repSet = new Set(repMesesU), repDiv = repMedia ? repMesesU.length : 1;
  const monthOuts = poolOut.filter(t => repSet.has((t.posted_on || '').slice(0, 7))).filter(passes);
  // Terapia reembolsável fica separada e sempre no fim da lista, mesmo sendo o maior valor
  const catSums = sum(monthOuts, catKey);
  // Estorno "Estorno→Categoria" abate essa categoria
  (BANK.all[entity] || []).filter(t => t.flow === 'in' && abatesCat(t.category) && repSet.has((t.posted_on || '').slice(0, 7))).forEach(t => { const tg = t.category.split('→')[1]; catSums[tg] = (catSums[tg] || 0) - Math.abs(Number(t.amount)); });
  const byCat = Object.entries(catSums).filter(([k, v]) => k !== THER_LABEL && v > 0 && (BANK.reemb === true || !isReembCat(k))).sort((a, b) => b[1] - a[1]);
  if (catSums[THER_LABEL] && BANK.reemb === true) byCat.push([THER_LABEL, catSums[THER_LABEL]]);
  const byMeth = Object.entries(sum(monthOuts, bankMethod)).sort((a, b) => b[1] - a[1]);
  const byCp = Object.entries(sum(monthOuts, t => t.counterpart || '—')).sort((a, b) => b[1] - a[1]).slice(0, 10);
  const bars = (arr) => (arr.length ? stdBarsHTML(arr.map(([k, v]) => ({ key: k, label: k, v })), fmtMoney0) : '<div class="empty small">Sem saídas neste mês.</div>');
  const byAcc = Object.entries(sum(monthOuts, t => (t.biz_entity || t.entity).toUpperCase())).sort((a, b) => b[1] - a[1]);
  if (repDiv > 1) [byCat, byMeth, byCp, byAcc].forEach(l => l.forEach(x => { x[1] = x[1] / repDiv; }));
  const views = { cat: ['Categoria', () => donutHTML(byCat, 'Por categoria', chartCat, true, 'cat')], meio: ['Meio', () => donutHTML(byMeth, 'Por meio', undefined, false, 'meio')], conta: ['PF / PJ', () => donutHTML(byAcc, 'PF e PJ', (k) => exColor(k === 'PJ' ? 'EMPRESA' : 'PESSOAL'), false, 'conta')], onde: ['Onde foi', () => bars(byCp)] };
  const cur = views[BANK.rep] ? BANK.rep : 'cat';
  const tabs = `<div style="margin-bottom:12px">${perTx(Object.entries(views).map(([k, [l]]) => [k, l, k]), cur, 'bank-rep', 'Ver o relatório por')}</div>`;
  const report = `<div class="panel bank-report"><div class="panel-h"><h3 class="row" style="gap:6px;align-items:center;flex-wrap:wrap">Relatório de <select data-on="bank-rmonth" class="input" style="width:auto;font:inherit;font-weight:600;padding:4px 8px">${[...new Set([ym, ...(BANK.all[entity] || []).filter(t => t.posted_on).map(t => t.posted_on.slice(0, 7))])].sort().reverse().map(m => `<option value="${m}" ${m === ym ? 'selected' : ''}>${rbLabel(m)}</option>`).join('')}</select></h3></div><div class="panel-b"><div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:10px">${perTx([['m1', 'Mês', 'mes'], ['m3', '3 meses', 'm3'], ['m6', '6 meses', 'm6'], ['ano', '1 ano', 'ano'], ['tudo', 'Sempre', 'sempre']], repP, 'bank-repp', 'Período do relatório', 'Período do relatório, terminando no mês escolhido ao lado. Sempre = desde janeiro de 2026')}${repP !== 'm1' ? `<div class="seg" data-tip="Total: soma de todos os meses do período. Média: o total dividido pelo número de meses">${[[false, 'Total'], [true, 'Média por mês']].map(([k, l]) => `<button class="${repMedia === k ? 'on' : ''}" data-act="bank-repm" data-v="${k}">${l}</button>`).join('')}</div>` : ''}</div>${repP !== 'm1' ? `<div class="small muted" style="margin-bottom:8px">${repMesesU.length === 1 ? rbLabel(repMesesU[0]) : `${pfMonthLabel(repMesesU[repMesesU.length - 1])} a ${pfMonthLabel(repMesesU[0])}`} · ${repMesesU.length} ${repMesesU.length === 1 ? 'mês' : 'meses'}${repP === 'tudo' ? ' · a partir de janeiro de 2026' : ''}${repMedia ? ` · média por mês${repMesesU.length < repMesesBase.length ? ' (sem o mês atual, que ainda está incompleto)' : ''}` : ' · total'}</div>` : ''}${tabs}<label class="row" style="gap:6px;margin:-4px 0 10px;align-items:center"><input type="checkbox" data-on="bank-reemb" ${BANK.reemb === true ? 'checked' : ''}> Mostrar reembolsos no relatório</label>${views[cur][1]()}</div></div>`;
  const dot = (c) => `<span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${c};margin-right:6px;vertical-align:middle"></span>`;
  const GREEN = COR_OK, RED = GRAF_CORES[7];
  const fOn = bankFilterOn() || BANK.fOpen;
  if (BANK.cmp) return `${bar}${compareHTML(entity)}`;
  const inRep = bankInReportHTML(entity, ym, inBase, (t) => isExt(t) || (BANK.reemb !== true && isReimb(t)));
  const nSel = Object.keys(BANK.sel || {}).length;
  const selBar = nSel ? `<div class="row" style="gap:8px;align-items:center;margin-bottom:8px;flex-wrap:wrap;padding:8px 12px;background:var(--surface-2);border-radius:10px"><b class="small">${nSel} selecionado(s)</b><button class="btn sm primary" data-act="bank-bulk-cat">Mudar categoria</button><button class="btn sm danger" data-act="bank-bulk-del">Excluir</button><button class="btn sm ghost" data-act="bank-bulk-clear">Limpar seleção</button></div>` : '';
  /* 30/11 celular: os cartões de totais ficam num bloco "Resumo" fechado; só são montados quando abre */
  const celRes = !!(window.matchMedia && window.matchMedia('(max-width: 760px)').matches);
  const resOpen = BANK.resOpen === true;
  const kpisHTML = (!celRes || resOpen) ? `<div class="kpis">
    <div class="kpi tom-pos"><span class="k">${dot(GREEN)}Entradas</span><span class="v">${fmtMoney0(ent)}</span><span class="s">externas, sem reembolsos</span></div>
    <div class="kpi tom-neg"><span class="k">${dot(RED)}Saídas</span><span class="v">${fmtMoney0(Math.abs(sai))}</span><span class="s">${entity === 'pf' ? 'PF + PJ, sem terapias' : 'só PJ, sem terapias'}</span></div>
    <div class="kpi tom-neu"><span class="k">${dot(GREEN)}Reembolsos recebidos</span><span class="v">${fmtMoney0(reimbIn)}</span><span class="s">plano de saúde</span></div>
    <div class="kpi tom-cinza"><span class="k">${dot(RED)}Terapias pagas</span><span class="v">${fmtMoney0(ther)}</span><span class="s">pagas pelo PF</span></div>
    <div class="kpi ${ent + sai > 0 ? 'tom-pos' : ent + sai < 0 ? 'tom-neg' : 'tom-cinza'}"><span class="k">Sobra</span><span class="v">${fmtMoney0(ent + sai)}</span><span class="s">entradas − saídas</span></div>
    ${cartao ? `<div class="kpi tom-cinza"><span class="k">Fatura do cartão</span><span class="v">${fmtMoney0(cartao)}</span><span class="s">paga · conta uma vez, pelos itens</span></div>` : ''}
  </div>` : '';
  const resHead = `<div class="gg-head ex-head small muted bank-res-head" data-act="bank-restoggle" data-tip="${resOpen ? 'Fechar' : 'Abrir'} o resumo do mês (entradas, saídas, sobra…)"><button class="btn sm ghost gg-tg" data-act="bank-restoggle" aria-expanded="${resOpen}" data-tip="${resOpen ? 'Fechar' : 'Abrir'} o resumo">${icon(resOpen ? 'chevD' : 'chevR')}</button><span class="ex-t">Resumo</span></div>`;
  const segsHTML = `<div style="display:flex;flex-wrap:wrap;gap:28px;align-items:center;margin-bottom:10px">${entity === 'pf' ? `<div class="seg">${[['all', 'Tudo'], ['conta', 'Conta'], ['cartao', 'Cartão']].map(([k, l]) => `<button class="${origin === k ? 'on' : ''}" data-act="bank-origin" data-v="${k}">${l}</button>`).join('')}</div>` : ''}${`<div class="seg">${[['entrada', 'Entrada', 'Dinheiro que entrou'], ['saida', 'Saída', 'Tudo que saiu, menos terapias'], ['terapia', 'Terapia', 'Pagamentos de terapia'], ['reembolso', 'Reembolso', 'Reembolso de terapia recebido'], ['interno', 'Interno', 'Resgates, aplicações e transferências entre as suas contas']].map(([k, l, tip]) => `<button class="${BANK.tipos[k] !== false ? 'on' : ''}" data-act="bank-tipo" data-v="${k}" data-tip="${tip}. Clique para ${BANK.tipos[k] !== false ? 'esconder' : 'mostrar'} na lista" aria-pressed="${BANK.tipos[k] !== false}">${l}</button>`).join('')}</div>`}</div>`;
  return `${bar}${selBar}${resHead}${kpisHTML}
  <div class="bank-layout">
    <div class="panel bank-list"><div class="panel-h"><h3>Saídas</h3><span class="small muted">${entity === 'pf' ? 'PF e PJ' : 'só PJ'} · por mês</span><span class="grow"></span><span class="row" style="gap:4px;align-items:center"><button class="btn sm ghost" data-act="bank-mprev" data-tip="Mês anterior">‹</button><button class="btn sm" data-act="bank-mnow" style="min-width:150px">${rbLabel(ym)}</button><button class="btn sm ghost" data-act="bank-mnext" data-tip="Próximo mês">›</button></span>${celRes && !BANK.cmp ? '' : `<button class="btn sm ${BANK.cmp ? 'on' : ''}" data-act="bank-cmp" style="margin-left:6px">${BANK.cmp ? 'Voltar ao mês' : 'Comparar meses'}</button>`}<button class="btn sm ${fOn ? 'on' : ''}" data-act="bank-f-toggle" style="margin-left:6px">${icon('search')} Filtrar${bankFilterOn() ? ' · ativo' : ''}</button></div>
      ${fOn ? bankFilterHTML(catBy) : ''}${celRes && (fOn || origin !== 'all' || Object.values(BANK.tipos).some(v => v === false)) ? `<div class="panel-b bank-f-segs" style="padding-bottom:0">${segsHTML}</div>` : ''}
      <div class="panel-b">${celRes ? '' : segsHTML}${bankRepChips()}<div class="pf-meses-rol" style="max-height:65vh;overflow:auto">${groups || '<div class="empty small">Nenhum lançamento.</div>'}</div></div></div>
    ${report}
  </div>
  <div class="bank-layout bank-below">${inRep}${bankTrendChartHTML(entity, ym)}</div>${closeRow}`;
}
CHANGES['bank-month'] = (el) => { BANK.month = el.value; render(); };
ACTIONS['bank-origin'] = (el) => { BANK.origin = el.dataset.v; render(); };
ACTIONS['bank-tipo'] = (el) => { BANK.tipos = BANK.tipos || { entrada: true, saida: true, terapia: true, reembolso: true, interno: true }; const k = el.dataset.v; BANK.tipos[k] = BANK.tipos[k] === false; render(); };
ACTIONS['bank-showt'] = () => { BANK.showT = BANK.showT === false; render(); };
ACTIONS['bank-repp'] = (el) => { BANK.repP = el.dataset.v; render(); };
ACTIONS['bank-repm'] = (el) => { BANK.repMedia = el.dataset.v === 'true'; render(); };
ACTIONS['bank-rep'] = (el) => { BANK.rep = el.dataset.v; render(); };
/* Notas do mês e grandes gastos (V2.06.194): texto curto sob a data do mês e lista dos gastos acima de R$ 300 com a explicação guardada. */
/* Subcategoria por lançamento (V2.06.196): fica em tempo_settings.txnSub {id: 'Livros'} e aparece como "Compras › Livros" na lista; a categoria continua sendo Compras. */
const txnSubs = () => db.setting('txnSub', {}) || {};
const subTag = (t) => { const v = txnSubs()[t.id]; return v ? ` <span class="small muted" data-tip="Subcategoria de ${esc(t.category || '')}">› ${esc(v)}</span>` : ''; };
const GRANDE_MIN = 300;
const grandesNotas = () => db.setting('grandesNotas', {}) || {};
const grandesMercado = () => db.setting('grandesMercado', []) || [];
/* Fixos saem sozinhos da lista: nome que aparece em 4 meses ou mais (aluguel, escola, plano, imposto…) ou categoria Moradia. */
const ggKey = (cp) => String(cp || '').replace(/\(.*?\)/g, ' ').toLowerCase().normalize('NFD').replace(/[^a-z]/g, '').slice(0, 9);   // só as letras do começo: "Dm *Dropbox32x5…", "Dm*Dropboxm39…" e "Dm*Dropbox1k6…" viram o mesmo nome
let _fixosKey = null, _fixosSet = null;
function bankFixos() {
  const all = BANK.every || []; const key = all.length;
  if (_fixosKey === key && _fixosSet) return _fixosSet;
  const meses = {};
  all.forEach(t => { if (t.flow !== 'out' || t.scope === 'interna' || !t.counterpart) return; (meses[ggKey(t.counterpart)] = meses[ggKey(t.counterpart)] || new Set()).add((t.posted_on || '').slice(0, 7)); });
  _fixosSet = new Set(Object.entries(meses).filter(([, v]) => v.size >= 4).map(([k]) => k)); _fixosKey = key;
  return _fixosSet;
}
const grandeOculto = (t) => ['Moradia', 'Assinaturas'].includes(t.category) || /sul ?am[eé]rica|dropbox|energ|celpe|neoenergia/i.test(t.counterpart || '') || bankFixos().has(ggKey(t.counterpart)) || new Set(grandesMercado().map(ggKey)).has(ggKey(t.counterpart));
function bankGrandesDoMes(real) {
  return real.filter(t => t.flow === 'out' && !(t.reimb_row_id || t.category === 'Terapia') && Math.abs(Number(t.amount)) >= GRANDE_MIN && !grandeOculto(t)).sort((a, b) => Math.abs(Number(b.amount)) - Math.abs(Number(a.amount)));
}
// Introdução do mês: 1ª linha = manchete, o resto = submanchete (texto corrido). Lápis abre o editor.
const mnParts = (txt) => { const [h, ...r] = String(txt || '').split('\n'); return { h: h.trim(), s: r.join('\n').trim() }; };
function mnotaHTML(m, txt) {
  const { h, s } = mnParts(txt);
  if ((BANK.mnEdit || {})[m]) return `<div class="mn-edit"><input class="input mn-hi" value="${esc(h)}" placeholder="Manchete do mês (ex.: Mês da viagem e da saúde cara)" data-on="bank-mnota" data-m="${m}" data-tip="Frase curta que resume o mês. Salva ao sair do campo."><textarea class="input mn-si" rows="3" placeholder="Submanchete: o que explica os valores e o que teve de diferente além dos grandes gastos…" data-on="bank-mnota" data-m="${m}" data-tip="Explicação corrida do mês. Salva ao sair do campo.">${esc(s)}</textarea><button class="btn sm ghost" data-act="bank-medit" data-m="${m}" data-tip="Terminar a edição">${icon('check')} Pronto</button></div>`;
  return `<div class="mn-view"><div class="grow">${h ? `<div class="mn-h">${esc(h)}</div>` : ''}${s ? `<div class="mn-s">${esc(s)}</div>` : ''}${!h && !s ? '<div class="mn-s faint">Sem introdução neste mês. Clique no lápis para escrever.</div>' : ''}</div><button class="btn sm icon ghost" data-act="bank-medit" data-m="${m}" aria-label="Editar a introdução do mês" data-tip="Editar a introdução do mês (manchete e explicação)">${icon('edit')}</button></div>`;
}
function bankNotasMesHTML(m, real) {
  const txt = (db.setting('monthNotes', {}) || {})[m] || '';
  const notas = grandesNotas(), lista = bankGrandesDoMes(real);
  const ocultos = real.filter(t => t.flow === 'out' && !(t.reimb_row_id || t.category === 'Terapia') && Math.abs(Number(t.amount)) >= GRANDE_MIN && grandeOculto(t));
  const ocNomes = [...new Set(ocultos.map(t => t.counterpart || '—'))].join(', ');
  const classes = [...new Set(Object.values(notas).map(n => n.classe).filter(Boolean))].sort();
  const open = (BANK.ggOpen || {})[m] === true;
  const porClasse = {};
  lista.forEach(t => { const n = notas[t.id]; const c = (n && n.classe) || catLabel(t.category) || 'Sem categoria'; porClasse[c] = (porClasse[c] || 0) + Math.abs(Number(t.amount)); });
  const classeTag = (c, extra = '') => `<span class="tag tg" style="${cssTb(exColor(exKeyOf(c)))}">${esc(catLabel(c))}${extra}</span>`;
  const resumo = Object.entries(porClasse).sort((a, b) => b[1] - a[1]).map(([c, v]) => c === 'Sem categoria' ? `<span class="tag tg" style="${cssTb('#C9D1DC')}">${esc(c)} <span class="mono">${fmtMoney0(v)}</span></span>` : classeTag(c, ` <span class="mono">${fmtMoney0(v)}</span>`)).join(' ');
  const rows = lista.map(t => { const n = notas[t.id] || {}; const cp = t.counterpart || '—'; const pess = t.tag || '';
    return `<div class="gg-row"><span class="mono">${fmtDateShort(t.posted_on)}</span><span class="gg-n" data-tip="${esc(cp)}">${esc(cp)}</span><span class="mono">${fmtMoney0(Math.abs(Number(t.amount)))}</span>
      <input class="input gg-in" value="${esc(n.nota || '')}" placeholder="O que foi" data-on="gg-nota" data-id="${t.id}" data-tip="Explicação deste gasto. Salva ao sair do campo.">
      <input class="input gg-in gg-cl" style="${cssTb(exColor(exKeyOf(n.classe || t.category || 'Outros')))};background:var(--tb);color:var(--tt);border-color:transparent;border-radius:999px;font-weight:600;text-align:center" list="gg-classes" value="${esc(n.classe || catLabel(t.category) || '')}" placeholder="Classe" data-on="gg-classe" data-id="${t.id}" data-tip="Classe do gasto. Começa com a categoria que o lançamento já tem; troque por outra (Viagem, Presente, Carnaval…) se quiser separar melhor.">
      <select class="input gg-in gg-pe" data-on="gg-pessoa" data-id="${t.id}" data-tip="De quem é o gasto. Rafa entra na divisão com a Amanda; Alice fica separado."><option value="">Eu</option><option value="Rafa" ${pess === 'Rafa' ? 'selected' : ''}>Rafa</option><option value="Alice" ${pess === 'Alice' ? 'selected' : ''}>Alice</option></select>
      <button class="btn sm ghost gg-bt" data-act="bank-mercado" data-cp="${esc(t.counterpart || '')}" data-tip="Mercado: tira este nome da lista de grandes gastos, em todos os meses.">mercado</button>
      <button class="btn sm ghost gg-bt" data-act="bank-mercado" data-cp="${esc(t.counterpart || '')}" data-tip="Fixo (aluguel, escola, imposto…): tira este nome da lista, em todos os meses.">fixo</button></div>`; }).join('');
  return `<div class="bank-notas">
    ${mnotaHTML(m, txt)}
    ${lista.length || ocultos.length ? `<div class="gg-head small muted" data-act="bank-ggtoggle" data-m="${m}" style="cursor:pointer" data-tip="${open ? 'Recolher' : 'Abrir'} a lista de grandes gastos"><button class="btn sm ghost gg-tg" data-act="bank-ggtoggle" data-m="${m}" aria-expanded="${open}" data-tip="${open ? 'Recolher' : 'Abrir'} a lista de grandes gastos">${icon(open ? 'chevD' : 'chevR')}</button><span class="ex-t" data-tip="Saídas acima de R$ 300 no mês, sem terapias e sem os fixos.">Grandes gastos</span><span data-tip="Quantidade de grandes gastos no mês">(${lista.length})</span>${resumo}${ocultos.length ? `<span class="faint" data-tip="Ocultos por serem fixos ou mercado: ${esc(ocNomes)}">· ${ocultos.length} ocultos</span>` : ''}</div>` : ''}
    ${open && lista.length ? `<datalist id="gg-classes">${classes.map(c => `<option value="${esc(c)}">`).join('')}</datalist>${rows}` : ''}
  </div>`;
}
const ggSalva = (id, campo, v) => { const all = { ...grandesNotas() }; const cur = all[id] || { nota: '', classe: '' }; all[id] = { ...cur, [campo]: v.trim() }; if (!all[id].nota && !all[id].classe) delete all[id]; db.setSetting('grandesNotas', all); render(); };
CHANGES['gg-nota'] = (el) => ggSalva(el.dataset.id, 'nota', el.value);
CHANGES['gg-classe'] = (el) => ggSalva(el.dataset.id, 'classe', el.value);
CHANGES['gg-pessoa'] = async (el) => {
  const { error } = await db.adapter.client.from('tempo_bank_txns').update({ tag: el.value || null, updated_at: new Date().toISOString() }).eq('id', el.dataset.id);
  if (error) return toast('Erro: ' + error.message);
  await bankLoadTxns(); render();
};
/* celular: grandes gastos abrem numa janela (só o que serve para conferir: dia, nome, valor e classe) */
function bankGgModal(m) {
  const notas = grandesNotas();
  const real = (BANK.every || []).filter(t => (t.posted_on || '').slice(0, 7) === m && t.scope !== 'interna');
  const lista = bankGrandesDoMes(real);
  const tot = lista.reduce((a, t) => a + Math.abs(Number(t.amount)), 0);
  openLayer({ kind: 'modal', html: `<div class="dh"><h2>Grandes gastos</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar" data-tip="Fechar">${icon('x')}</button></div>
    <div class="db bd"><div class="bd-val">${fmtMoney0(tot)}</div>${lista.map(t => { const n = notas[t.id] || {}; const c = n.classe || catLabel(t.category) || '';
      return `<div class="bd-l"><span class="bd-r mono">${fmtDateShort(t.posted_on)}</span><span class="bd-v" style="flex:1;text-align:left"><b>${esc(t.counterpart || '—')}</b>${n.nota ? `<div class="small muted">${esc(n.nota)}</div>` : ''}${c ? `<span class="tag tg" style="${cssTb(exColor(exKeyOf(c)))}">${esc(catLabel(c))}</span>` : ''}</span><span class="mono">${fmtMoney0(Math.abs(Number(t.amount)))}</span></div>`; }).join('') || '<div class="empty small">Nenhum grande gasto.</div>'}</div>` });
}
ACTIONS['bank-ggtoggle'] = (el) => { if (window.matchMedia && window.matchMedia('(max-width: 760px)').matches) return bankGgModal(el.dataset.m); BANK.ggOpen = BANK.ggOpen || {}; BANK.ggOpen[el.dataset.m] = BANK.ggOpen[el.dataset.m] !== true; bankUiSave(); render(); };
ACTIONS['bank-restoggle'] = () => { BANK.resOpen = BANK.resOpen !== true; render(); };
ACTIONS['bank-extoggle'] = (el) => { if (bankRepOn()) { BANK.exRep = { ...(BANK.exRep || {}), [el.dataset.m]: !bankExAberto(el.dataset.m) }; return render(); } BANK.exOpen = BANK.exOpen || {}; BANK.exOpen[el.dataset.m] = BANK.exOpen[el.dataset.m] !== true; bankUiSave(); render(); };
CHANGES['bank-mnota'] = (el) => { const box = el.closest('.mn-edit'); const h = box.querySelector('.mn-hi').value.trim(), sb = box.querySelector('.mn-si').value.trim(); const all = { ...(db.setting('monthNotes', {}) || {}) }; const v = [h, sb].filter(Boolean).join('\n'); if (v) all[el.dataset.m] = v; else delete all[el.dataset.m]; db.setSetting('monthNotes', all); };
ACTIONS['bank-medit'] = (el) => { BANK.mnEdit = BANK.mnEdit || {}; BANK.mnEdit[el.dataset.m] = !BANK.mnEdit[el.dataset.m]; render(); };
ACTIONS['bank-mercado'] = (el) => { const cp = el.dataset.cp; if (!cp) return; db.setSetting('grandesMercado', [...new Set([...grandesMercado(), cp])]); toast('“' + cp + '” saiu dos grandes gastos.'); render(); };
ACTIONS['bank-mtoggle'] = (el) => { BANK.openM = BANK.openM || {}; const k = el.dataset.k; const [ent, m] = k.split(':'); const cur = BANK.openM[k] ?? (m === (BANK.month || ymd(new Date()).slice(0, 7)) && ent); BANK.openM[k] = !cur; render(); };
// Categorias de gasto: as padrão mais as que o Tulio criar.
// Mesmas categorias e cores da tela de Despesas (PF/PJ), mais as de extrato.
let BANK_CATS = [...new Set([...Object.values(EX_CATS).flat(), 'Terapia', 'Estorno'])];   // mesmos tipos de Despesas, mais os especiais do extrato
const exKeyOf = (name) => { for (const [g, subs] of Object.entries(EX_CATS)) if (subs.includes(name)) return `${g}/${name}`; return `PESSOAL/${name}`; };
// Reembolso Outros→Compras aparece como "Reembolso > Compras" (o valor guardado não muda).
const catLabel = (name) => String(name || '').replace(/^Reembolso Outros→/, 'Reembolso > ');
// Cor da marcação de pessoa: Alice rosinha, Rafa azulzinha.
const TAG_COLOR = { Alice: GRAF_CORES[4], Rafa: GRAF_CORES[0] };
const catAbrev = (l) => { l = String(l || ''); if (/^reembolso/i.test(l)) return 'Reemb.'; if (/^assinaturas$/i.test(l)) return 'Ass.'; if (/^alimenta/i.test(l)) return 'Alim.'; if (/^transporte$/i.test(l)) return 'Transp.'; return l.length > 9 ? l.slice(0, 6) + '.' : l; };
const catTag = (name) => { if (!name) return ''; const l = catLabel(name), a = catAbrev(l); return `<span class="tag tg" style="${cssTb(exColor(exKeyOf(name)))}">${a !== l ? `<span class="tg-f">${esc(l)}</span><span class="tg-a">${esc(a)}</span>` : esc(l)}</span>`; };
const accTag = (acc) => `<span class="tag tg abbr" style="${cssTb(exColor(acc === 'pj' ? 'EMPRESA' : 'PESSOAL'))}">${acc === 'pj' ? 'PJ' : 'PF'}</span>`;
const THER_LABEL = 'Terapia reembolsável';
// Categorias que costumam ser da empresa (PJ) por padrão.
const PJ_CATS = ['Contabilidade', 'Impostos'];
/* Gastos que são sempre da empresa, qualquer que seja a conta de onde saíram: assinaturas de ferramentas de trabalho (Magnific, Claude, ChatGPT,
   Adobe, Dropbox, Maxon/Cinema 4D, Octane/Otoy, Midjourney, Turbosquid/Shutterstock, Envato, Wix), material de trabalho (Kalunga, Nagem)
   e contabilidade/impostos da empresa (Fênix, DAS-Simples, MEI, Receita Federal, prefeitura). Imposto pessoal (IPVA, Detran, tarifa do banco) fica de fora. */
const PJ_NOMES_ASS = /adobe|magnific|freepik|anthropic|claude\.?ai|\bclaude\b|openai|chatgpt|dropbox|maxon|cinema ?4d|\bc4d\b|octane|otoy|midjourney|turbosquid|shutterstock|envato|\bwix\b/i;
const PJ_NOMES_IMP = /f[eê]nix|das[- ]?simples|simples nacional|\bmei\b|receita federal|\bdarf\b|pref(eitura)?\.? ?mun|munic[ií]pio do recife/i;   // PJBank não é PJ (pedido do Tulio, 10/12/2026)
// Material de trabalho comprado em loja: conta como PJ, mas a categoria fica a que você escolher.
const PJ_NOMES_MAT = /kalunga|\bnagem\b/i;
// A mensalidade da Fênix sai pelo PJBank (~R$ 214/mês): esse valor conta como PJ; outros pagamentos ao PJBank ficam como estão.
const bankFenixPjbank = (t) => /pjbank/i.test(`${t.counterpart || ''} ${t.memo || ''}`) && Math.abs(Number(t.amount)) >= 200 && Math.abs(Number(t.amount)) <= 250;
const bankPjSempre = (t) => t.scope !== 'interna' && (
  ((t.flow === 'out' || /iof de volta/i.test(t.memo || '')) && !t.biz_entity && t.entity !== 'pj' && (PJ_NOMES_ASS.test(`${t.counterpart || ''} ${t.memo || ''}`) || PJ_NOMES_IMP.test(`${t.counterpart || ''} ${t.memo || ''}`) || PJ_NOMES_MAT.test(`${t.counterpart || ''} ${t.memo || ''}`) || bankFenixPjbank(t)))
  || (t.flow === 'in' && t.category === 'Freelas' && (t.biz_entity || t.entity) !== 'pj'));   // Freela recebido é sempre da empresa
const bankCats = () => [...new Set([...BANK_CATS, ...db.setting('bankCats', [])])];
// Sugestão automática pelo nome do estabelecimento. Só sugere; quem confirma é você.
const CAT_RULES = [
  [/hudson|aluguel/i, 'Moradia'],
  [/livrar|livro|leitura|kindle|estante virtual|saraiva|amazon.*(ebook|kindle)/i, 'Livros'],
  [/amazon|shopee|mercadolivre|mercado livre|magalu|magazine|shein|aliexpress|americanas|renner|c&a|zara|riachuelo|melimais/i, 'Compras'],
  [/mercad|supermerc|atacad|varej|hortifr|padaria|a[cç]ougue|sacol[aã]o|assa[ií]|carrefour|p[ãa]o de a[cç]|feira|multifood|ampm|am\/pm|conveni|biscuit|bisc|rosarinho|palato|recibom|maralco|clube portugues|minuto pa|bembom|benfica|gaivota|novo mercatto|bem mais|spress|freitas varejo|mercadinho/i, 'Alimentação'],
  [/ifd|ifood|rappi|uber ?eats|delivery|restaur|lanche|pizza|hamburg|burger|sushi|teppan|china in box|donut|popeyes|deli\b|frios|cafe|caf[eé]|sorvet|doceria|bistr|churr/i, 'Alimentação'],
  [/farma\b|medicament|drogasil|extra farma|dose certa|rd saude|tradicao medic/i, 'Remédios'],
  [/\bbar\b|boteco|cervej|chopp|cinema|cinemark|ingresso|teatro|show|sympla|steam|playstation|playst|xbox|kaizen|barraca|esperanto|choribar|rosa e silva/i, 'Lazer'],
  [/posto|gasolin|combust|ipiranga|shell|petrobras|petrocal|petroservice|multipostos|auto posto|estacion|uber(?! ?eats)|99app|\b99\b|cabify|pedagio|ped[aá]gio|estacionamento|park\b|parking|detran|cloudpark|pop \d|nutag/i, 'Transporte'],
  [/barbear|cabeleireir|beleza|perfum|cosm[eé]t|est[eé]tica|sal[aã]o|manicure|depila|kali/i, 'Estética'],
  [/farm[aá]c|drogaria|droga|raia|pacheco|laborat|consult[oó]rio|cl[ií]nica|hospital|academ|smart fit|dentist|fitness|assistencia dos funcion|caixa de assist/i, 'Saúde'],
  [/inditex|centauro|osklen|\bosk\b/i, 'Roupas'],
  [/booking|airasia|12go|2c2p|hotel|flight|cars on/i, 'Viagem'],
  [/contador|contabil|cart[oó]rio|junta comercial|receita federal|receita|\bdas\b|inss|darf|simples nacional|cnpj|registro|taxa|pjbank/i, 'Contabilidade'],
  [/netflix|spotify|magnific|freepik|apple|dropbox|google|youtube|adobe|icloud|prime|hbo|disney|notion|chatgpt|openai|anthropic|claude|cinema 4d|linkedin|mubi|microsoft|onedrive/i, 'Assinaturas'],
  [/celpe|enel|energia|[aá]gua|compesa|sabesp|claro|vivo|tim |oi |internet|gás|gas /i, 'Contas da casa'],
  [/kalunga/i, 'Material de Trabalho'],
];
// Atividade principal (CNAE) da empresa -> categoria.
function cnaeCat(c) {
  const p = String(c || '');
  if (/^4711|^4721|^5611|^5612|^5620/.test(p)) return 'Alimentação';
  if (/^5630|^9001|^9329/.test(p)) return 'Lazer';
  if (/^4731/.test(p)) return 'Transporte';
  if (/^4771/.test(p)) return 'Saúde';
  if (/^49|^50|^51|^52/.test(p)) return 'Transporte';
  if (/^35|^61/.test(p)) return 'Contas da casa';
  if (/^62|^63/.test(p)) return 'Assinaturas';
  if (/^86/.test(p)) return 'Saúde';
  if (/^47/.test(p)) return 'Compras';
  return null;
}
const cnpjCache = () => db.setting('cnpjCache', {});
const cnpjPending = new Set();
// Consulta o CNPJ na BrasilAPI (uma vez por CNPJ; guarda no banco de configurações).
async function bankCnpjLookup(doc) {
  const digits = String(doc || '').replace(/\D/g, '');
  if (digits.length !== 14 || cnpjCache()[digits] || cnpjPending.has(digits)) return;
  cnpjPending.add(digits);
  try {
    const r = await fetch('https://brasilapi.com.br/api/cnpj/v1/' + digits);
    if (!r.ok) throw new Error(r.status);
    const j = await r.json();
    db.setSetting('cnpjCache', { ...cnpjCache(), [digits]: { nome: j.nome_fantasia || j.razao_social || '', cnae: j.cnae_fiscal ? String(j.cnae_fiscal) : '' } });
    render();
  } catch (e) { /* sem internet ou CNPJ inválido: segue com as regras por nome */ }
  finally { cnpjPending.delete(digits); }
}
// Sugestão: primeiro pela atividade da empresa (CNPJ), depois pelo nome.
// Meio de pagamento pela origem do lançamento (conta de cartão, memo do Pix, etc.).
const METHODS = ['Crédito', 'Débito', 'Pix', 'Outro'];
const GREEN = COR_OK, RED = GRAF_CORES[7], PF_C = GRAF_CORES[0], PJ_C = GRAF_CORES[2];
const CHART_PAL = GRAF_CORES;
const CAT_COLORS = ['#B9C8F5', '#A8DCC4', '#F5B5B5', '#F2D39B', '#D2BEF5', '#A6E3E1', '#F7C2DA', '#C9D1DC', '#D7EFA6', '#F8E08E', '#B7D9F7', '#E8C79B', '#C7CBFA', '#B6E2C6', '#F1B3C0', '#A7E6DC', '#E3B8F5', '#F2D27A', '#A5EDEF', '#FBC7A4', '#C3CAD6', '#CFE7A0'];
const chartCat = (k) => exColor(exKeyOf(k));   // mesma cor que o tipo tem em Despesas
const palColor = (name) => { if (bankCats().includes(String(name))) return exColor(exKeyOf(String(name))); let h = 0; for (const c of String(name)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return CHART_PAL[h % CHART_PAL.length]; };
const dotHTML = (c, title = '') => `<span data-tip="${esc(title)}" style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${c};margin-right:6px;vertical-align:middle;flex:none"></span>`;
// Rosca centralizada com chips claros na legenda (mesmas cores das categorias)
const chipHTML = (c, label, val, pct, hex) => `<span class="tag tg" style="${cssTb(hex)}">${esc(label)} <span class="mono">${fmtMoney0(val)}</span>${pct !== undefined ? ` <span style="opacity:.7">${pct}%</span>` : ''}</span>`;
function donutHTML(arr, centerLabel = 'Total', colorFn = (k) => palColor(k), legendBelow = false, dim = '') {
  const tot = arr.reduce((a, x) => a + x[1], 0);
  if (!tot) return '<div class="empty small">Sem saídas neste mês.</div>';
  const R = 70, C = 2 * Math.PI * R; let acc = 0; const gap = arr.length > 1 ? 2 : 0;
  const colorOf = (k) => (k === THER_LABEL ? GRAF_CINZA : corGraf(colorFn(k)));
  // dim = gráfico que filtra a lista (bank-repf): os escolhidos ficam cheios, o resto esmaece e o centro mostra a soma
  const sel = dim ? bankRepSel(dim).filter(k => arr.some(x => x[0] === k)) : [];
  const soma = arr.reduce((a, x) => a + (sel.includes(x[0]) ? x[1] : 0), 0), pctDe = (v) => Math.round(v / tot * 100) + '%';
  const d1 = !sel.length ? centerLabel : sel.length === 1 ? sel[0] : `${sel.length} escolhidos`, d2 = fmtMoney0(sel.length ? soma : tot), d3 = sel.length ? pctDe(soma) : '';
  const at = (k) => `data-seg="${esc(k)}" class="dn-seg${sel.length && !sel.includes(k) ? ' fora' : ''}"${dim ? ` data-act="bank-repf" data-dim="${dim}"` : ''}`;
  const atLeg = (k) => (dim ? ` role="button" tabindex="0" aria-pressed="${sel.includes(k)}" data-tip="${sel.includes(k) ? 'Tirar o filtro da lista' : 'Filtrar a lista ao lado'}"` : '');
  const segs = arr.map(([k, v]) => { const f = v / tot; const len = Math.max(0, f * C - gap); const seg = `<circle ${at(k)} r="${R}" cx="110" cy="110" fill="none" stroke="${colorOf(k)}" stroke-width="26" stroke-dasharray="${len} ${C}" stroke-dashoffset="${-acc * C}" transform="rotate(-90 110 110)"><title>${esc(k)}: ${fmtMoney0(v)} (${Math.round(f * 100)}%)</title></circle>`; acc += f; return seg; }).join('');
  const legend = arr.map(([k, v]) => { const pct = Math.round(v / tot * 100); return `<div ${at(k)}${atLeg(k)} data-val="${esc(fmtMoney0(v))}" data-pct="${pct}%">${chipHTML(colorOf(k), k, v, pct, colorOf(k))}</div>`; }).join('');
  const svg = `<svg viewBox="0 0 220 220" width="220" height="220" role="img" aria-label="${esc(centerLabel)}">${segs}
      <text class="dc1" x="110" y="95" text-anchor="middle" font-size="12" fill="var(--fg-3)">${esc(d1)}</text>
      <text class="dc2" x="110" y="115" text-anchor="middle" font-size="15" font-weight="600" fill="currentColor">${d2}</text>
      <text class="dc3" x="110" y="133" text-anchor="middle" font-size="12" fill="var(--fg-3)">${d3}</text></svg>`;
  if (legendBelow) return `<div data-donut data-d1="${esc(d1)}" data-d2="${esc(d2)}" data-d3="${d3}" style="display:flex;flex-direction:column;align-items:center;gap:18px">
    ${svg}
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:8px 18px;width:100%;max-width:680px">${legend}</div>
  </div>`;
  return `<div data-donut data-d1="${esc(d1)}" data-d2="${esc(d2)}" data-d3="${d3}" style="display:flex;gap:28px;align-items:center;justify-content:center;flex-wrap:wrap">
    <div style="display:flex;flex-direction:column;align-items:flex-start;gap:6px;max-width:300px">${legend}</div>
    ${svg}
  </div>`;
}
// Ao passar o mouse numa categoria (no gráfico ou na legenda), destaca só ela.
const donutFocus = (box, key) => {
  box.querySelectorAll('[data-seg]').forEach(x => { x.style.opacity = !key ? '' : x.dataset.seg === key ? '1' : '0.25'; });
  const leg = key ? Array.from(box.querySelectorAll('[data-val]')).find(x => x.dataset.seg === key) : null;
  const c1 = box.querySelector('.dc1'), c2 = box.querySelector('.dc2'), c3 = box.querySelector('.dc3');
  if (c1) c1.textContent = key || box.dataset.d1;
  if (c2) c2.textContent = key ? (leg ? leg.dataset.val : '') : box.dataset.d2;
  if (c3) c3.textContent = key ? (leg ? leg.dataset.pct : '') : (box.dataset.d3 || '');
};
document.addEventListener('mouseover', (e) => { const el = e.target.closest && e.target.closest('[data-seg]'); const box = el && el.closest('[data-donut]'); if (box) donutFocus(box, el.dataset.seg); });
document.addEventListener('mouseout', (e) => { const el = e.target.closest && e.target.closest('[data-seg]'); const box = el && el.closest('[data-donut]'); if (box) donutFocus(box, null); });
function bankMethod(t) {
  if (/d660$/.test(t.account_tail || '')) return 'Crédito';
  const m = String(t.memo || '');
  if (/pix/i.test(m)) return 'Pix';
  if (/d[ée]bito/i.test(m)) return 'Débito';
  return 'Outro';
}
// Entradas: sugestão de reembolso pelo nome (mesmo critério das saídas).
// Reembolso com nome de compra (ex.: "reembolso amazon") sugere "Reembolso Outros→Compras": abate Compras.
// Entrada cujo nome bate com uma compra (ex.: AMAZON) é reembolso dessa categoria: "Reembolso Outros→Compras".
function suggestIncCat(name) {
  if (/sul\s*america/i.test(name || '')) return REEMB_TER;
  const t = suggestCat(name, null);
  if (t) return REEMB_OUT + '→' + t;
  if (/reembols|estorno|devol/i.test(name || '')) return REEMB_OUT;
  return null;
}
// Aprendizado: o conjunto de palavras do nome (sem "da/de/do", parênteses e "transferência") que sempre levou
// à mesma categoria, em 2+ contrapartes e 80%+. O nome precisa conter TODAS essas palavras, em qualquer ordem:
// "Cristiana Abrantes da Fonte" só casa se tiver as três juntas, nunca só "Fonte Abrantes".
const LEARN_STOP = new Set(['da', 'de', 'do', 'dos', 'das', 'e', 'a', 'o', 'the', 'and', 'com', 'para', 'pela', 'ltda', 'sa', 'pix', 'me', 'eireli', 'pagamento', 'transferencia', 'enviada', 'recebida', 'compra', 'debito', 'credito', 'parcelado', 'parcela', 'brasil', 'comercio', 'servicos']);
const normWords = (name) => bnorm(String(name || '').replace(/\(.*?\)/g, ' ')).split(/[^a-z0-9]+/).filter(w => w && !LEARN_STOP.has(w) && !/^\d+$/.test(w));
function bankBuildLearned(every) {
  const per = {};   // contraparte -> categoria dominante (saídas)
  (every || []).forEach(t => {
    if (t.flow !== 'out' || !t.category || !t.counterpart || /^(Estorno|Reembolso|Terapia)/.test(t.category)) return;
    per[t.counterpart] = per[t.counterpart] || {};
    per[t.counterpart][t.category] = (per[t.counterpart][t.category] || 0) + 1;
  });
  const sets = {};   // conjunto de palavras -> { categoria: nº de contrapartes }
  Object.entries(per).forEach(([cp, cats]) => {
    const best = Object.entries(cats).sort((a, b) => b[1] - a[1])[0][0];
    const w = [...new Set(normWords(cp))].filter(x => x.length >= 3);
    if (w.length < 2) return;
    const key = w.sort().join('|');
    sets[key] = sets[key] || {};
    sets[key][best] = (sets[key][best] || 0) + 1;
  });
  const out = [];
  Object.entries(sets).forEach(([key, cats]) => {
    const total = Object.values(cats).reduce((a, b) => a + b, 0);
    const [cat, n] = Object.entries(cats).sort((a, b) => b[1] - a[1])[0];
    if (total >= 2 && n / total >= 0.8) out.push({ words: key.split('|'), cat, n: total });
  });
  return out.sort((a, b) => b.n - a.n);
}
function suggestCat(name, doc) {
  // regras por nome guardadas nos Ajustes (bankCatRules: [{ txt, cat }]), ex.: um Pix avulso que você já avisou o que é
  const nk = bankCpKey(name);
  const regra = (db.setting('bankCatRules', []) || []).find(r => r && r.txt && r.cat && nk.includes(bankCpKey(r.txt)));
  if (regra) return regra.cat;
  const digits = String(doc || '').replace(/\D/g, '');
  const c = digits && cnpjCache()[digits];
  if (c && c.cnae) { const v = cnaeCat(c.cnae); if (v) return v; }
  const hit = CAT_RULES.find(([re]) => re.test(name || ''));
  if (hit) return hit[1];
  const ws = new Set(normWords(name));
  const learnedHit = (BANK.learned || []).find(r => r.words.every(x => ws.has(x)));
  return learnedHit ? learnedHit.cat : null;
}
// Estorno: pergunta de qual categoria abater.
function bankEstornoTarget(cp) {
  const cats = bankCats().filter(c => c !== 'Estorno' && c !== 'Terapia');
  return new Promise(res => {
    let done = false;
    const l = openLayer({
      html: `<div class="dh"><h2>Abater de qual categoria?</h2></div><div class="db"><p style="margin:0">“${esc(cp)}” · o valor sai dessa categoria no relatório.</p>
        <div class="row" style="flex-wrap:wrap;gap:6px">${cats.map(c => `<button class="btn sm tg" data-t="${esc(c)}" style="${cssTb(exColor(exKeyOf(c)))}">${esc(c)}</button>`).join('')}</div>
        <div class="field"><label for="bext-new">Outra categoria</label><div class="row"><input id="bext-new" class="input" placeholder="Nova categoria"><button class="btn sm" data-t="__new">Usar</button></div></div></div>`,
      onClose: () => { if (!done) res(null); }
    });
    l.box.addEventListener('click', (e) => {
      const b = e.target.closest('[data-t]'); if (!b) return;
      let v = b.dataset.t;
      if (v === '__new') v = $('#bext-new', l.box).value.trim();
      if (!v) return toast('Digite o nome da categoria.');
      done = true; res(v); l.close();
    });
  });
}
// Entrada só mostra opções de entrada; Estorno continua aqui e, ao escolher, pede a saída a abater.
// Reembolsos recebidos: de terapia (liga à tabela de terapias) ou de outras coisas que você pagou (liga a um gasto).
const REEMB_TER = 'Reembolso Terapias', REEMB_OUT = 'Reembolso Outros';
// Reembolso Outros aponta a categoria que abate ("Reembolso Outros→Lazer"), como o Estorno.
const isReembTer = (c) => c === REEMB_TER || c === 'Reembolso';
const isReembOut = (c) => c === REEMB_OUT || /^Reembolso Outros→/.test(c || '');
const isReembCat = (c) => c === REEMB_TER || isReembOut(c) || c === 'Reembolso';
const abatesCat = (c) => /^Estorno→/.test(c || '') || (isReembOut(c) && BANK.reemb === true && /→/.test(c));
const BANK_IN_CATS = ['Renda', 'Freelas', REEMB_TER, REEMB_OUT, 'Estorno'];
function bankCatDialog(cp, bulk, flow) {
  // Estorno e reembolso só existem em entradas.
  const cats = (flow === 'in' ? BANK_IN_CATS : bankCats().filter(c => c !== 'Estorno' && !isReembCat(c))).slice().sort((a, b) => a.localeCompare(b, 'pt-BR'));
  return new Promise(res => {
    let done = false;
    const l = openLayer({
      html: `<div class="dh"><h2>Categoria</h2></div><div class="db"><p style="margin:0">${bulk ? `“${esc(cp)}”. Só os lançamentos selecionados.` : `“${esc(cp)}”. Vale para todos os lançamentos com esse nome.`}</p>
        <div class="field"><span class="lbl">Conta</span><div class="seg" id="bcat-biz"><button data-biz="pf" class="on">PF</button><button data-biz="pj">PJ</button></div></div>
        <div class="row" style="flex-wrap:wrap;gap:6px">${cats.map(c => `<button class="btn sm tg" data-cat="${esc(c)}" style="${cssTb(exColor(exKeyOf(c)))}">${esc(c)}</button>`).join('')}</div>
        <div class="field"><label for="bcat-new">Outra categoria</label><div class="row"><input id="bcat-new" class="input" placeholder="Nova categoria"><button class="btn sm" data-cat="__new">Usar</button></div></div>
        <div class="field"><span class="lbl">Pessoa (opcional)</span><div class="seg" id="bcat-tag"><button data-tag="">Eu</button><button data-tag="Rafa">Rafa</button><button data-tag="Alice">Alice</button></div></div></div>`,
      onClose: () => { if (!done) res(null); }
    });
    let bizTouched = false;
    const pickBiz = (b) => { bizTouched = true; l.box.querySelectorAll('#bcat-biz button').forEach(x => x.classList.toggle('on', x === b)); };
    l.box.addEventListener('click', async (e) => {
      const bz = e.target.closest('#bcat-biz [data-biz]'); if (bz) return pickBiz(bz);
      const tg = e.target.closest('#bcat-tag [data-tag]');
      if (tg) { done = true; res({ tagOnly: true, tag: tg.dataset.tag || null }); l.close(); return; }
      const b = e.target.closest('[data-cat]'); if (!b) return;
      let v = b.dataset.cat;
      if (v === '__new') v = $('#bcat-new', l.box).value.trim();
      if (!v) return toast('Digite o nome da categoria.');
      let biz = bizTouched ? (l.box.querySelector('#bcat-biz button.on')?.dataset.biz || 'pf') : 'pf';
      if (v === 'Estorno' || v === REEMB_OUT) {
        const target = await bankEstornoTarget(cp);
        if (!target) return;
        v = (v === 'Estorno' ? 'Estorno→' : REEMB_OUT + '→') + target;
        if (!bizTouched) biz = null;   // estorno fica na conta de origem, a não ser que você troque
      }
      done = true; res({ cat: v, biz }); l.close();
    });
  });
}
// Apelido: um nome amigável (ex.: "Diogo Oliveira" → "Kinay") mostrado em cor mais clara ao lado do nome original.
/* ---------- celular: dia como título e lançamento numa linha só; toque abre os detalhes ---------- */
let BANK_CATOF = null;
const BANK_DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
function bankDiaTxt(iso) { const d = new Date(iso + 'T12:00:00'); return `${BANK_DIAS[d.getDay()]}, ${fmtDateShort(iso)}`; }
const bankDiaHTML = (iso) => `<div class="bank-dia">${bankDiaTxt(iso)}</div>`;
function bankDetalheHTML(t) {
  const cat = (BANK_CATOF ? BANK_CATOF(t) : t.category) || null; const k = t.counterpart || '—'; const eff = t.biz_entity || t.entity;
  const linha = (rot, v) => `<div class="bd-l"><span class="bd-r">${rot}</span><span class="bd-v">${v}</span></div>`;
  const entra = t.scope === 'interna' ? 'var(--accent)' : t.flow === 'in' ? 'var(--ok)' : 'var(--danger)';
  const extra = typeof bankRowExtra === 'function' ? bankRowExtra(t) : '';
  return `<div class="dh"><div class="bd-t"><b>${esc(k)}</b>${alias(k) ? ` <span class="faint">· ${esc(alias(k))}</span>` : ''}</div><span class="grow"></span><button class="btn sm ghost" data-act="bank-alias" data-cp="${esc(k)}" data-tip="Dar um apelido a este nome">Apelido</button><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar" data-tip="Fechar">${icon('x')}</button></div>
    <div class="db bd">
      <div class="bd-val" style="color:${entra}">${t.flow === 'in' ? '+ ' : '− '}${fmtMoney(Math.abs(Number(t.amount)))}</div>
      ${linha('Data', esc(fmtDate(t.posted_on)))}
      ${linha('Meio', esc(bankMethod(t)))}
      ${linha('Tipo', t.scope === 'interna' ? 'Interna' : t.scope === 'cartao' ? 'Cartão' : 'Externa')}
      ${linha('Conta', `<button class="bank-cat-btn" data-act="bank-biz" data-id="${t.id}" data-tip="Trocar entre PF e PJ">${accTag(eff)}</button>`)}
      ${linha('Categoria', cat ? `<button class="bank-cat-btn" data-act="bank-cat" data-entity="${t.entity}" data-cp="${esc(k)}" data-flow="${t.flow}">${catTag(cat)}${subTag(t)}</button>` : `<button class="btn sm" data-act="bank-cat" data-entity="${t.entity}" data-cp="${esc(k)}" data-flow="${t.flow}">Definir categoria</button>`)}
      ${t.tag ? linha('Etiqueta', `<span class="tag tg" style="${cssTb(TAG_COLOR[t.tag] || '#8a8f98')}">${esc(t.tag)}</span>`) : ''}
      ${t.memo && t.memo !== k ? linha('Descrição', esc(t.memo)) : ''}
      ${extra ? `<div class="bd-x">${extra}</div>` : ''}
    </div>`;
}
function bankDetalhe(id) {
  const t = (BANK.every || []).concat(BANK.all.pf || [], BANK.all.pj || [], BANK.txns.pf || [], BANK.txns.pj || []).find(x => x.id === id); if (!t) return;
  const l = openLayer({ kind: 'modal', render: () => bankDetalheHTML(t) });
  /* qualquer botão de dentro faz sua ação e a janela fecha (a tela atrás se atualiza) */
  l.box.addEventListener('click', (e) => { if (e.target.closest('[data-act]')) setTimeout(() => l.close(), 0); });
}
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('click', (e) => {
  if (!window.matchMedia || !window.matchMedia('(max-width: 760px)').matches) return;
  const r = e.target.closest && e.target.closest('.content .bank-row[data-bid], .content table.bank-ext tr[data-bid]'); if (!r) return;
  if (e.target.closest('input, a, [data-act]')) return;
  bankDetalhe(r.dataset.bid);
});

const alias = (cp) => (db.setting('bankAliases', {}) || {})[cp] || '';
ACTIONS['bank-alias'] = (el) => {
  const cp = el.dataset.cp, cur = alias(cp);
  const l = openLayer({
    html: `<div class="dh"><h2>Apelido</h2></div><div class="db"><p style="margin:0">“${esc(cp)}” aparece com este apelido ao lado do nome original. Deixe vazio para remover.</p>
      <div class="field"><label for="bal-v">Apelido</label><input id="bal-v" class="input" value="${esc(cur)}" placeholder="Ex.: Kinay" autocomplete="off"></div>
      <div class="row" style="gap:8px;justify-content:flex-end"><button class="btn sm ghost" data-t="cancel">Cancelar</button><button class="btn sm primary" data-t="ok">Salvar</button></div></div>`
  });
  l.box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'bal-v') l.box.querySelector('[data-t=ok]').click(); });
  l.box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-t]'); if (!b) return;
    if (b.dataset.t === 'ok') {
      const v = l.box.querySelector('#bal-v').value.trim();
      const map = { ...(db.setting('bankAliases', {}) || {}) };
      if (v) map[cp] = v; else delete map[cp];
      db.setSetting('bankAliases', map);
      render();
    }
    l.close();
  });
  setTimeout(() => { const i = l.box.querySelector('#bal-v'); if (i) { i.focus(); i.select(); } }, 0);
};
ACTIONS['bank-cat'] = async (el) => {
  const entity = el.dataset.entity, cp = el.dataset.cp;
  const pick = el.dataset.v ? { cat: el.dataset.v, biz: PJ_CATS.includes(el.dataset.v) ? 'pj' : null } : await bankCatDialog(cp, false, el.dataset.flow);
  if (!pick) return;
  if (pick.tagOnly) {
    const qt0 = db.adapter.client.from('tempo_bank_txns').update({ tag: pick.tag, updated_at: new Date().toISOString() });
    const qt = el.dataset.flow ? qt0.eq('flow', el.dataset.flow) : qt0;
    const { error: et } = cp === '—' ? await qt.is('counterpart', null) : await qt.eq('counterpart', cp);
    if (et) return toast('Erro: ' + et.message);
    await bankLoadTxns(); return render();
  }
  const { cat, biz } = pick;
  // Só as linhas do mesmo fluxo (entrada ou saída): categorizar uma entrada não muda as saídas da mesma contraparte.
  const q = db.adapter.client.from('tempo_bank_txns').update({ category: cat, ...(biz ? { biz_entity: biz } : {}), updated_at: new Date().toISOString() });
  const qf = el.dataset.flow ? q.eq('flow', el.dataset.flow) : q;
  const { error } = cp === '—' ? await qf.is('counterpart', null) : await qf.eq('counterpart', cp);
  if (error) return toast('Erro: ' + error.message);
  bankMarkCats([cp], cat, false);
  await bankLoadTxns();
  if (!/^(Estorno|Reembolso Outros)→/.test(cat) && !BANK_CATS.includes(cat) && !db.setting('bankCats', []).includes(cat)) db.setSetting('bankCats', [...db.setting('bankCats', []), cat]);
  render();
};
CHANGES['bank-sel'] = (el) => {
  BANK.sel = { ...(BANK.sel || {}) };
  if (el.checked) BANK.sel[el.dataset.id] = true; else delete BANK.sel[el.dataset.id];
  render();
};
ACTIONS['bank-bulk-clear'] = () => { BANK.sel = {}; render(); };
// Excluir lançamentos selecionados (apaga também os vínculos com reembolsos/pagamentos).
ACTIONS['bank-bulk-del'] = async () => {
  const ids = Object.keys(BANK.sel || {});
  if (!ids.length) return;
  if (!await confirmBox({ title: `Excluir ${ids.length} lançamento(s)?`, body: 'Essa ação não pode ser desfeita.', ok: 'Excluir', danger: true })) return;
  const cl = db.adapter.client;
  const r1 = await cl.from('tempo_bank_reimb_links').delete().in('txn_id', ids);
  if (r1.error) return toast('Erro: ' + r1.error.message);
  const r2 = await cl.from('tempo_bank_payment_links').delete().in('txn_id', ids);
  if (r2.error) return toast('Erro: ' + r2.error.message);
  const r3 = await cl.from('tempo_bank_txns').delete().in('id', ids);
  if (r3.error) return toast('Erro: ' + r3.error.message);
  bankTiraLinks2(ids);
  BANK.sel = {};
  await bankLoadTxns();
  toast(`${ids.length} lançamento(s) excluídos`);
  render();
};
ACTIONS['bank-cmp'] = () => { BANK.cmp = !BANK.cmp; render(); };
CHANGES['bank-rmonth'] = (el) => { BANK.month = el.value; render(); };
// Soma de um mês: entradas, saídas (sem terapias), sobra e saídas por categoria.
function monthSnap(entity, ym) {
  const withRe = BANK.reemb === true;
  const cats = {}; let ent = 0, sai = 0;
  // Mesma resolução do relatório: categoria pela contraparte e fluxo (como no donut), senão a própria categoria.
  const cm = {};
  (BANK.every || []).forEach(x => { if (x.category) cm[(x.counterpart || '—') + '|' + (x.flow || '')] = x.category; });
  (BANK.all[entity] || []).forEach(t => {
    if (t.scope === 'interna' || t.scope === 'cartao' || !t.posted_on || t.posted_on.slice(0, 7) !== ym) return;   // pagamento de fatura não é gasto: as compras do cartão já entram
    const v = Math.abs(Number(t.amount)), c = cm[(t.counterpart || '—') + '|' + (t.flow || '')] || t.category || 'Sem categoria';
    if (t.flow === 'out' && !bankSemReemb(t) && (t.reimb_row_id || c === 'Terapia')) return;   // terapias ficam fora da comparação
    if (!withRe && isReembCat(c)) return;
    if (t.flow === 'in') {
      if (abatesCat(c)) { const tg = c.split('→')[1]; cats[tg] = (cats[tg] || 0) - v; return; }   // estorno abate a categoria
      if (/^Estorno/.test(c)) return;
      ent += v; return;
    }
    sai += v; cats[c] = (cats[c] || 0) + v;
  });
  return { ent, sai, sobra: ent - sai, cats };
}
const CMP_COLS = GRAF_CORES.slice(0, 6);
const cmpMonthsOf = () => { const cur = BANK.month || ymd(new Date()).slice(0, 7); return (BANK.cmpList && BANK.cmpList.length) ? BANK.cmpList : [cur, bankPrevYm(cur)]; };
CHANGES['bank-cmp-add'] = (el) => { const v = el.value; if (!v) return; const l = cmpMonthsOf(); if (!l.includes(v) && l.length < CMP_COLS.length) BANK.cmpList = [...l, v]; render(); };
ACTIONS['bank-cmp-rm'] = (el) => { const v = el.dataset.k; const l = cmpMonthsOf(); if (l.length > 1) BANK.cmpList = l.filter(m => m !== v); render(); };
// Comparador: quantos meses quiser (até 6), lado a lado, com números, barras e tabela.
function compareHTML(entity) {
  const GREEN = COR_OK, RED = GRAF_CORES[7];
  const months = [...new Set((BANK.all[entity] || []).filter(t => t.scope !== 'interna' && t.posted_on).map(t => t.posted_on.slice(0, 7)))].sort().reverse();
  const L = cmpMonthsOf();
  const col = (i) => CMP_COLS[i % CMP_COLS.length];
  const snaps = L.map(m => monthSnap(entity, m));
  const two = L.length === 2;
  const addOpts = `<option value="">+ mês</option>` + months.filter(m => !L.includes(m)).map(m => `<option value="${m}">${rbLabel(m)}</option>`).join('');
  const diff = (a, b, inverse) => {
    const d = a - b, pct = b ? Math.round(d / Math.abs(b) * 100) : null;
    const good = inverse ? d <= 0 : d >= 0;
    return `<span style="color:${d === 0 ? 'var(--fg-2)' : good ? 'var(--ok-ink)' : RED};font-weight:600">${d === 0 ? '—' : (d > 0 ? '▲ ' : '▼ ') + fmtMoney0(Math.abs(d))}${pct !== null && d !== 0 ? ` <span class="small">(${pct > 0 ? '+' : ''}${pct}%)</span>` : ''}</span>`;
  };
  const kpi = (label, key, inverse) => `<div class="kpi" style="flex:1;min-width:200px">
      <span class="k">${label}</span>
      <div style="display:flex;flex-wrap:wrap;gap:2px 14px">${L.map((m, i) => `<span class="v" style="color:${col(i)};${L.length > 2 ? 'font-size:1.05em' : ''}">${fmtMoney0(snaps[i][key])}</span>`).join('')}</div>
      ${two ? `<span class="s">${diff(snaps[0][key], snaps[1][key], inverse)}</span>` : ''}</div>`;
  const keys = [...new Set(snaps.flatMap(s => Object.keys(s.cats)))]
    .filter(k => snaps.some(s => Math.abs(s.cats[k] || 0) > 0))
    .sort((x, y) => Math.max(...snaps.map(s => Math.abs(s.cats[y] || 0))) - Math.max(...snaps.map(s => Math.abs(s.cats[x] || 0))));
  const mx = Math.max(1, ...keys.flatMap(k => snaps.map(s => Math.abs(s.cats[k] || 0))));
  const bar = (v, c) => `<div style="height:9px;border-radius:5px;background:${c};width:${Math.max(0, Math.abs(v) / mx * 100)}%;min-width:${v ? 2 : 0}px"></div>`;
  const rows = keys.map(k => `<div style="display:grid;grid-template-columns:minmax(120px,190px) 1fr;gap:12px;align-items:center;padding:7px 0;border-bottom:1px solid var(--line)">
      <span style="font-size:.92em">${esc(k)}</span>
      <div style="display:grid;gap:4px">${L.map((m, i) => { const v = snaps[i].cats[k] || 0; return `<div class="row" style="gap:8px;align-items:center">${bar(v, col(i))}<span class="mono small" style="white-space:nowrap;color:${col(i)}">${fmtMoney0(v)}</span></div>`; }).join('')}</div>
    </div>`).join('');
  const tableRows = keys.map(k => `<tr><td>${esc(k)}</td>${L.map((m, i) => `<td class="num" style="color:${col(i)}">${fmtMoney0(snaps[i].cats[k] || 0)}</td>`).join('')}${two ? `<td class="num">${diff(snaps[0].cats[k] || 0, snaps[1].cats[k] || 0, true)}</td>` : ''}</tr>`).join('');
  const chips = L.map((m, i) => `<span style="display:inline-flex;align-items:center;gap:6px;padding:3px 4px 3px 10px;border:1px solid var(--line,#d8dbe0);border-radius:999px;font-size:.9em"><span style="width:9px;height:9px;border-radius:50%;background:${col(i)}"></span>${rbLabel(m)}${L.length > 1 ? `<button data-act="bank-cmp-rm" data-k="${m}" data-tip="Remover" style="border:0;background:none;cursor:pointer;color:var(--fg-3);font-size:1.15em;line-height:1;padding:0 4px">×</button>` : ''}</span>`).join('');
  return `<div class="panel" style="margin-bottom:14px"><div class="panel-h"><h3>Comparar meses</h3><span class="faint small">${BANK.reemb === true ? 'com reembolsos' : 'sem reembolsos'}</span></div>
    <div class="panel-b">
      <div class="row" style="gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:14px">
        ${chips}
        ${L.length < CMP_COLS.length ? `<select data-on="bank-cmp-add" class="input" style="width:auto;padding:3px 8px;font-size:.9em">${addOpts}</select>` : ''}
      </div>
      <div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:16px">
        ${kpi('Entradas', 'ent', false)}
        ${kpi('Saídas', 'sai', true)}
        ${kpi('Sobra', 'sobra', false)}
      </div>
      <div class="row small" style="gap:16px;margin-bottom:6px;flex-wrap:wrap"><b>Saídas por categoria</b>${L.map((m, i) => `<span style="color:${col(i)}">● ${rbLabel(m)}</span>`).join('')}</div>
      ${keys.length ? rows : '<div class="empty small">Nenhuma saída nesses meses.</div>'}
      <div style="margin-top:16px;overflow:auto"><table class="grid compact"><thead><tr><th>Categoria</th>${L.map((m, i) => `<th class="num" style="color:${col(i)}">${rbLabel(m)}</th>`).join('')}${two ? '<th class="num">Diferença</th>' : ''}</tr></thead><tbody>${tableRows}</tbody></table></div>
      <details style="margin-top:16px"><summary class="small" style="cursor:pointer"><b>Todos os meses</b></summary><div style="margin-top:10px">${trendHTML(entity)}</div></details>
    </div></div>`;
}
// Troca de mês pelos botões ‹ ›; o nome do mês volta ao mês atual ao clicar nele.
const bankShiftMonth = (d) => { const [y, m] = (BANK.month || ymd(new Date()).slice(0, 7)).split('-').map(Number); const dt = new Date(y, m - 1 + d, 1); BANK.month = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`; render(); };
ACTIONS['bank-mprev'] = () => bankShiftMonth(-1);
ACTIONS['bank-mnext'] = () => bankShiftMonth(1);
ACTIONS['bank-mnow'] = () => { BANK.month = null; render(); };
CHANGES['bank-reemb'] = (el) => { BANK.reemb = el.checked; render(); };
// Comparar meses: categorias (saídas) e totais de entrada, saída e sobra, mês a mês. Mostra até 12 meses.
function trendHTML(entity) {
  const withRe = BANK.reemb === true;
  const txns = (BANK.all[entity] || []).filter(t => t.scope !== 'interna' && t.posted_on);
  const months = [...new Set(txns.map(t => t.posted_on.slice(0, 7)))].filter(m => m >= FIN_INICIO_YM).sort().slice(-12);
  const cats = {}; const ent = {}; const sai = {};
  const add = (bag, k, ym, v) => { bag[k] = bag[k] || {}; bag[k][ym] = (bag[k][ym] || 0) + v; };
  txns.forEach(t => {
    const ym = t.posted_on.slice(0, 7), v = Math.abs(Number(t.amount)), c = t.category || 'Sem categoria';
    if (t.flow === 'in') {
      if (/^Estorno/.test(c)) return;                       // estorno não é entrada
      if (!withRe && isReembCat(c)) return;
      add(ent, 'Entradas', ym, v);
    } else {
      if (!withRe && isReembCat(c)) return;
      if (abatesCat(c)) { add(cats, c.split('→')[1], ym, -v); add(sai, 'Saídas', ym, v); return; }
      add(cats, c, ym, v); add(sai, 'Saídas', ym, v);
    }
  });
  const sumRow = (row) => Object.values(row || {}).reduce((a, b) => a + b, 0);
  const cell = (row, ym) => { const v = (row || {})[ym] || 0; return v ? fmtMoney0(v) : '<span class="faint">—</span>'; };
  const catList = Object.keys(cats).sort((a, b) => sumRow(cats[b]) - sumRow(cats[a]));
  const line = (label, row, cls, bold) => `<tr><td ${bold ? 'style="font-weight:600"' : ''}>${label}</td>${months.map(m => `<td class="num ${cls || ''}">${cell(row, m)}</td>`).join('')}<td class="num" style="font-weight:600">${fmtMoney0(sumRow(row))}</td></tr>`;
  const sobra = {}; months.forEach(m => { sobra[m] = (ent.Entradas || {})[m] || 0; sobra[m] -= (sai.Saídas || {})[m] || 0; });
  const sobraCells = months.map(m => `<td class="num">${sobra[m] ? fmtMoney0(sobra[m]) : '<span class="faint">—</span>'}</td>`).join('');
  const sobraTotal = Object.values(sobra).reduce((a, b) => a + b, 0);
  return `<div class="panel"><div class="panel-h"><h3>Comparar meses · ${entity === 'pj' ? 'PJ' : 'PF e PJ'}</h3><span class="faint small">${withRe ? 'com reembolsos' : 'sem reembolsos'}</span></div>
    <div class="panel-b" style="overflow:auto"><table class="grid compact"><thead><tr><th>Categoria</th>${months.map(m => `<th class="num">${m.slice(5)}/${m.slice(2, 4)}</th>`).join('')}<th class="num">Total</th></tr></thead><tbody>
      ${line('Entradas', ent.Entradas, 'bank-in')}
      ${line('Saídas', sai.Saídas, 'bank-out', true)}
      <tr><td style="font-weight:600">Sobra</td>${sobraCells}<td class="num" style="font-weight:600">${fmtMoney0(sobraTotal)}</td></tr>
      <tr><td colspan="${months.length + 2}" class="faint small" style="padding-top:12px">Saídas por categoria</td></tr>
      ${catList.map(c => line(esc(c), cats[c])).join('')}
    </tbody></table></div></div>`;
}
ACTIONS['bank-bulk-cat'] = async () => {
  const ids = Object.keys(BANK.sel || {});
  if (!ids.length) return;
  const flows = new Set(ids.map(id => ((BANK.every || []).find(x => x.id === id) || {}).flow));
  const pick = await bankCatDialog(`${ids.length} lançamento(s)`, true, flows.size === 1 ? [...flows][0] : null);
  if (!pick) return;
  if (pick.tagOnly) {
    const { error: et } = await db.adapter.client.from('tempo_bank_txns').update({ tag: pick.tag, updated_at: new Date().toISOString() }).in('id', ids);
    if (et) return toast('Erro: ' + et.message);
    BANK.sel = {}; await bankLoadTxns(); return render();
  }
  const { cat, biz } = pick;
  const { error } = await db.adapter.client.from('tempo_bank_txns').update({ category: cat, ...(biz ? { biz_entity: biz } : {}), updated_at: new Date().toISOString() }).in('id', ids);
  if (error) return toast('Erro: ' + error.message);
  bankMarkCats(ids.map(id => ((BANK.every || []).find(x => x.id === id) || {}).counterpart || '—'), cat, false);
  await bankLoadTxns();
  if (!/^(Estorno|Reembolso Outros)→/.test(cat) && !BANK_CATS.includes(cat) && !db.setting('bankCats', []).includes(cat)) db.setSetting('bankCats', [...db.setting('bankCats', []), cat]);
  BANK.sel = {};
  toast(`${ids.length} lançamento(s) atualizados`);
  render();
};
ACTIONS['bank-close'] = (el) => {
  const entity = el.dataset.entity, ym = el.dataset.ym, key = entity + ':' + ym;
  const all = (BANK.all[entity] || []).filter(t => t.scope === 'externa' && (t.posted_on || '').slice(0, 7) === ym);
  const ent = all.filter(t => t.flow === 'in').reduce((s, t) => s + Number(t.amount), 0);
  const sai = all.filter(t => t.flow === 'out').reduce((s, t) => s + Number(t.amount), 0);
  const closed = db.setting('closedMonths', {});
  db.setSetting('closedMonths', { ...closed, [key]: { entradas: ent, saidas: Math.abs(sai), sobra: ent + sai, closed_at: new Date().toISOString() } });
  toast('Mês fechado: ' + ym);
  render();
};
ACTIONS['bank-reopen'] = (el) => {
  const closed = { ...db.setting('closedMonths', {}) };
  delete closed[el.dataset.entity + ':' + el.dataset.ym];
  db.setSetting('closedMonths', closed); render();
};
// A conta PF da Nubank não manda extrato sozinha e o Nubank só entrega um mês por vez: pedido no meio do mês, o final fica de fora.
// Quando o mês passado ainda não chegou até os últimos dias, vira um to-do para pedir o extrato do mês fechado; some quando os dados chegam.
function bankExtratoAviso(hoje) {
  const todos = (BANK.every || []).filter(t => t.entity === 'pf' && !/d660$/.test(t.account_tail || '') && t.posted_on);
  if (!todos.length) return;
  const d = hoje ? new Date(hoje + 'T12:00:00') : new Date();
  const fim = new Date(d.getFullYear(), d.getMonth(), 0, 12);   // último dia do mês passado
  const ym = ymd(fim).slice(0, 7), limite = ymd(new Date(fim.getTime() - 2 * 864e5));
  const ultimo = todos.reduce((m, t) => (t.posted_on > m ? t.posted_on : m), '');
  const key = 'extrato-pf:' + ym;
  const ja = db.all('tempo_notices').find(n => n.key === key);
  if (ultimo >= limite) { if (ja && ja.status === 'open') db.update('tempo_notices', ja.id, { status: 'done', decision: 'Resolvido: extrato chegou', decided_at: new Date().toISOString() }); return; }
  if (ja) return;   // já criado (aberto ou concluído): não recria
  db.insert('tempo_notices', { kind: 'todo', key, status: 'open', decision: '', decided_at: null, snooze_until: null, title: `Pedir o extrato PF de ${rbLabel(ym)} ao Nubank`, body: `A conta PF não envia extrato sozinha, e o Nubank só entrega um mês por vez. Peça o extrato do mês já fechado e mande para o Gmail. Hoje os dados chegam até ${fmtDate(ultimo)}.`, data: { auto: true } }, true);
}
// Sincroniza ao abrir a tela se a última leitura tiver mais de 2h.
// checkedAt evita loop: render() chama a tela de novo, e a checagem não roda de novo por 60s.
async function bankRefresh(force) {
  if (!db.adapter || !db.adapter.client || BANK.busy) return;
  if (!force && (BANK.rotaLida === S.route || Date.now() - BANK.checkedAt < 60000)) return;   // lê uma vez ao entrar na tela; depois só pelo botão Atualizar
  BANK.rotaLida = S.route; BANK.checkedAt = Date.now(); BANK.busy = true;
  // mostra logo o que já está salvo; a busca no Gmail atualiza em seguida
  try { await bankLoadTxns(); BANK.busy = true; render(); } catch (e) { /* segue para a busca */ }
  try {
    BANK.status = await bankApi('status');
    const ult = BANK.status.last_sync_at ? new Date(BANK.status.last_sync_at).getTime() : 0;
    if (BANK.status.connected && (force || Date.now() - ult > 15 * 60e3)) {   // sincronização automática no máximo a cada 15 min (vale para todos os aparelhos); o botão Atualizar força
      // sincroniza sempre que a tela financeira (ou o app) pede; o intervalo de 60 s evita repetir à toa
      const r = await bankApi('sync', { method: 'POST' });
      const lidas = r.results.reduce((s, x) => s + (x.transacoes_lidas || 0), 0);
      BANK.msg = 'Última leitura: ' + lidas + ' movimentações';
      BANK.status = await bankApi('status');
    }
    await bankLoadTxns();
  } catch (e) { BANK.msg = 'Erro: ' + e.message; }
  finally { BANK.busy = false; try { bankExtratoAviso(); } catch (e) { /* aviso extra não trava a leitura */ } render(); setTimeout(pixAlert, 400); }
}
function bankPanel(entity) {
  const st = BANK.status, connected = !!(st && st.connected);
  const label = entity === 'pf' ? 'PF' : 'PJ';
  const reviewedNow = BANK.mode[entity] === 'revisado';
  const head = `<div class="panel-h"><h3>Extratos ${label}${reviewedNow ? ' · revisadas' : ''}</h3><span class="grow"></span>${connected
    ? `<button class="btn sm" data-act="bank-sync">Atualizar</button>`
    : `<button class="btn sm primary" data-act="bank-connect">Conectar Gmail</button>`}</div>`;
  const sub = connected
    ? `<div class="panel-b small muted" style="padding:8px 16px">Conta: ${esc(st.account_email || '')} · última leitura: ${st.last_sync_at ? fmtDate(st.last_sync_at) : 'nunca'}${BANK.msg ? ' · ' + esc(BANK.msg) : ''}</div>`
    : `<div class="panel-b small muted" style="padding:8px 16px">Conecte o Gmail que recebe os extratos da Nubank. Nada entra no Financeiro sem você revisar.</div>`;
  const rows = BANK.txns[entity] || [];
  const body = rows.length
    ? `<table class="grid compact fin bank-ext"><tbody>${rows.map((t, i) => `${i === 0 || rows[i - 1].posted_on !== t.posted_on ? `<tr class="bank-dia-tr"><td colspan="5">${bankDiaTxt(t.posted_on)}</td></tr>` : ''}<tr data-bid="${t.id}"><td class="mono small">${fmtDateShort(t.posted_on)}</td><td>${esc(t.counterpart || t.memo)}</td><td class="num">${fmtMoney(t.amount)}</td><td>${t.scope === 'interna' ? '<span class="tag tg" style="background:var(--surface-2);color:var(--fg-3)">Interna</span>' : t.scope === 'cartao' ? '<span class="tag tg" style="background:var(--surface-2);color:var(--fg-3)">Cartão</span>' : '<span class="tag tg">Externa</span>'}</td><td>${bankRowExtra(t)}</td></tr>`).join('')}</tbody></table>`
    : `<div class="empty small">${reviewedNow ? 'Nenhuma movimentação revisada.' : 'Nenhuma movimentação nova.'}</div>`;
  const reviewed = BANK.mode[entity] === 'revisado';
  const foot = `<div class="panel-b" style="padding:8px 16px;display:flex;gap:8px;justify-content:flex-end"><button class="btn sm ghost" data-act="bank-mode" data-entity="${entity}">${reviewed ? 'Ver novas' : 'Ver revisadas'}</button>${rows.length && !reviewed ? `<button class="btn sm" data-act="bank-review-all" data-entity="${entity}">Marcar como revisadas</button>` : ''}</div>`;
  return `<div class="panel">${head}${sub}<div class="panel-b tight bank-rol" style="max-height:320px;overflow:auto">${body}</div>${foot}</div>`;
}
