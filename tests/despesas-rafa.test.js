// Gastos do Rafa (refeito em 10/12/2026): gastos do extrato e de Despesas, chave Dividido/Só eu, plano cheio ÷ 2, pagamentos da Amanda.
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');
function setup(txns, despesas = [], cfg = null) {
  const m = load(['js/store.js', 'js/domain.js', 'js/view-rafa-gastos.js'], ['db', 'grTudo', 'grAmanda', 'grResumo', 'grCfg'],
    { ACTIONS: {}, CHANGES: {}, VIEWS: {}, S: {}, toast() {}, render() {}, icon: () => '', BANK: { every: txns } });
  m.db.data = m.db.empty(); despesas.forEach(r => m.db.data.tempo_expenses.push(r));
  if (cfg) m.db.setSetting('gastosRafa', cfg);
  return m;
}
const out = (id, d, v, cp, extra = {}) => ({ id, posted_on: d, amount: -v, flow: 'out', scope: 'externa', counterpart: cp, tag: null, ...extra });
const amanda = (id, d, v, extra = {}) => ({ id, posted_on: d, amount: v, flow: 'in', scope: 'externa', counterpart: 'Amanda Cabral', ...extra });
test('escola e plano cheio entram divididos; Amanda deve metade', () => {
  const m = setup([out('a', '2026-10-01', 2588, 'ISAAC', { tag: 'Rafa' }), out('b', '2026-10-01', 2651.41, 'SUL AMERICA')]);
  const x = m.grResumo().meses['2026-10'];
  assert.equal(x.total, 5239.41); assert.equal(x.deve, 2619.71);
  assert.deepEqual(x.itens.map(i => i.cat).sort(), ['Escola', 'Plano de saúde']);
});
test('pagamento ligado a uma despesa conta no mês da despesa (plano pago em 27/10 é de novembro)', () => {
  const m = setup([out('b', '2026-10-27', 2651.41, 'SulAmérica', { expense_id: 'e1' })], [{ id: 'e1', month: '2026-11', kind: 'out', name: 'Plano de Saúde', amount: 2651.41, status: 'Pago' }]);
  const r = m.grResumo(); assert.equal(r.meses['2026-10'].total, 0); assert.equal(r.meses['2026-11'].total, 2651.41);
});
test('despesa sem pagamento no extrato entra; com pagamento da mesma categoria no mês, não duplica', () => {
  const desp = [{ id: 'e1', month: '2026-12', kind: 'out', name: 'Escola Rafa + Taxa', amount: 2588, status: 'Pago', paid_on: '2026-12-06' },
    { id: 'e2', month: '2026-09', kind: 'out', name: 'Escola Rafa + Taxa', amount: 2600, status: 'Pago' }, { id: 'e3', month: '2026-12', kind: 'out', name: 'Plano Saúde Alice', amount: 1399, status: 'Pago' }];
  const m = setup([out('a', '2026-09-03', 2588, 'ISAAC', { tag: 'Rafa' })], desp);
  const r = m.grResumo(); assert.equal(r.meses['2026-12'].total, 2588); assert.equal(r.meses['2026-09'].total, 2588);
});
test('farmácia sem etiqueta é sugestão; ao incluir entra como remédio dividido', () => {
  const t = [out('f', '2026-10-11', 55.05, 'Drogasil', { category: 'Remédios' })];
  assert.equal(setup(t).grResumo().meses['2026-10'].sug.length, 1);
  const x = setup(t, [], { itens: { f: { in: true } } }).grResumo().meses['2026-10'];
  assert.equal(x.itens[0].cat, 'Remédios'); assert.equal(x.deve, 27.53);
});
test('chave Só eu e regra da categoria tiram da conta da Amanda', () => {
  const t = [out('a', '2026-10-01', 2588, 'ISAAC'), out('c', '2026-10-15', 255, 'Cristiana Abrantes da Fonte', { tag: 'Cristiana' })];
  let x = setup(t).grResumo().meses['2026-10'];
  assert.equal(x.deve, 1294 + 127.5 - 0);
  x = setup(t, [], { itens: { a: { div: false } }, regras: { Dentista: false } }).grResumo().meses['2026-10']; assert.equal(x.deve, 0);
});
test('etiqueta Alice nunca entra', () => {
  assert.equal(setup([out('x', '2026-10-05', 100, 'Drogasil', { tag: 'Alice' })]).grResumo().meses['2026-10'].sug.length, 0);
});
test('pagamentos da Amanda: extrato vale; lançamento em Despesas só no mês sem extrato; pagou a mais e saldo', () => {
  const desp = [{ id: 'e1', month: '2026-03', kind: 'in', name: 'Amanda - Contas Rafa', amount: 2554, status: 'Recebido' }, { id: 'e2', month: '2026-08', kind: 'in', name: 'Amanda - Contas Rafa', amount: 2669, status: 'Recebido' }];
  const m = setup([amanda('p1', '2026-03-02', 2370), amanda('p2', '2026-03-10', 300), out('a', '2026-03-06', 2000, 'ISAAC')], desp);
  const r = m.grResumo(); assert.equal(r.meses['2026-03'].pagou, 2670); assert.equal(r.meses['2026-08'].pagou, 2669);
  assert.equal(r.meses['2026-03'].dif, 1670);
});
test('mover pagamento de mês e não contar', () => {
  const m = setup([amanda('p1', '2026-10-13', 4720)], [], { amanda: { p1: { ym: '2026-09' } } });
  const r = m.grResumo(); assert.equal(r.meses['2026-09'].pagou, 4720); assert.equal(r.meses['2026-10'].pagou, 0);
  assert.equal(setup([amanda('p1', '2026-10-13', 4720)], [], { amanda: { p1: { fora: true } } }).grResumo().meses['2026-10'].pagou, 0);
});
