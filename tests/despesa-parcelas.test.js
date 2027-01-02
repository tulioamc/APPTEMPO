// Despesa com parcelas atrasadas somadas (valores fictícios): só vira Pago quando todas saírem; as outras linhas seguem a regra normal.
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');
const novo = (extra = []) => {
  const avisos = [];
  const m = load(['js/config.js', 'js/store.js', 'js/domain.js', 'js/view-expenses.js', 'js/view-reimb.js', 'js/wa-nfse.js', 'js/despesa-parcelas.js', 'js/wa-tempo.js', 'js/finance-links.js', 'js/finance-bank.js'],
    ['db', 'BANK', 'tempoReport', 'exParcelaPaga', 'exParcelaSolta', 'bankAutoFixed'], { ACTIONS: {}, CHANGES: {}, VIEWS: {}, INPUTS: {}, S: {}, BANK_VIEWS: {}, icon: () => '', esc: String, render: () => {}, addNotice: (n) => avisos.push(n), toast: () => {}, fmtMoney: (v) => 'R$ ' + v, fmtDate: (d) => d });
  m.db.data = m.db.empty(); m.db.data.tempo_notices = [];
  m.db.data.tempo_expenses = [{ id: 'j', month: '2027-01', kind: 'out', name: 'Plano Saúde Alice', amount: 400, status: 'Não pago', note: '' }, { id: 'f', month: '2027-02', kind: 'out', name: 'Plano Saúde Alice', amount: 100, status: 'Não pago', note: '' }, ...extra];
  m.db.setSetting('exJuntas', { j: { partes: [{ nome: 'novembro', valor: 200 }, { nome: 'dezembro', valor: 100, previsto: true }, { nome: 'janeiro', valor: 100 }] } });
  m.db.adapter.client = { from: () => ({ update: () => ({ eq: async () => ({}) }) }) };
  m.avisos = avisos; m.j = () => m.db.get('tempo_expenses', 'j'); m.f = () => m.db.get('tempo_expenses', 'f');
  return m;
};
const comp = (id, valor, dia, tipo = 'pagamento') => ({ id, data: dia.iso, arquivo: `/x/${id}.jpg`, texto: `Comprovante de ${tipo} ${dia.br} Valor R$ ${valor} Favorecido CAIXA DE ASSISTENCIA DOS\nFUNCIONARIOS DO BANC` });
const d4 = { iso: '2027-01-04', br: '04 JAN 2027' }, d20 = { iso: '2027-01-20', br: '20 JAN 2027' }, d28 = { iso: '2027-01-28', br: '28 JAN 2027' };
const txn = (id, v, dia, expense_id = null) => ({ id, flow: 'out', scope: 'externa', counterpart: 'CAIXA DE ASSISTENCIA', amount: -v, posted_on: dia, expense_id });

test('agendamento não paga nada', () => {
  const m = novo(); m.tempoReport(comp('a', '200,00', d4, 'agendamento'));
  assert.equal(m.j().status, 'Não pago'); assert.equal(m.j().amount, 400); assert.match(m.avisos[0].title, /Agendamento/); assert.equal(m.avisos[0].kind, 'reembolso');
});
test('novembro e janeiro pagos: continua em aberto, sem perguntar; dezembro com juros fecha a conta', () => {
  const m = novo();
  m.tempoReport(comp('a', '200,00', d4)); m.tempoReport(comp('b', '100,00', d4));
  assert.equal(m.j().status, 'Não pago'); assert.equal(m.j().amount, 400);
  assert.ok(m.avisos.every(a => a.kind === 'reembolso')); assert.match(m.avisos[1].body, /janeiro paga.*falta dezembro/);
  m.tempoReport(comp('c', '103,00', d20));
  assert.equal(m.j().status, 'Pago'); assert.equal(m.j().amount, 403); assert.equal(m.j().paid_on, '2027-01-20'); assert.equal(m.f().status, 'Não pago');
});
test('valor que não é de nenhuma parcela não mexe na despesa', () => {
  const m = novo(); m.tempoReport(comp('a', '55,00', d4)); assert.equal(m.j().status, 'Não pago'); assert.equal(m.j().amount, 400);
});
test('extrato: paga parcela por parcela, não conta o comprovante duas vezes e não toca em fevereiro', async () => {
  const m = novo([{ id: 'o', month: '2026-12', kind: 'out', name: 'Plano Saúde Alice', amount: 200, status: 'Pago', note: '' }]);
  m.tempoReport(comp('b', '100,00', d4));
  m.BANK.every = [txn('t0', 200, '2026-12-07', 'o'), txn('t1', 200, '2027-01-04'), txn('t2', 100, '2027-01-04')];
  await m.bankAutoFixed();
  assert.equal(m.j().status, 'Não pago'); assert.equal(m.j().amount, 400);
  m.BANK.every.forEach(t => { if (t.id !== 't0') t.expense_id = 'j'; });
  m.BANK.every.push(txn('t3', 100, d28.iso)); await m.bankAutoFixed();
  assert.equal(m.j().status, 'Pago'); assert.equal(m.j().paid_on, d28.iso); assert.equal(m.f().status, 'Não pago');
  m.exParcelaSolta(m.j(), 't3'); assert.equal(m.j().status, 'Não pago');
});
test('sem parcelas somadas, a regra de sempre: valor igual marca como Pago', () => {
  const m = novo(); m.db.setSetting('exJuntas', {}); m.db.data.tempo_expenses.shift();
  m.tempoReport({ ...comp('a', '100,00', { iso: '2027-02-10', br: '10 FEV 2027' }), texto: 'Comprovante de pagamento 10 FEV 2027 Valor R$ 100,00 Favorecido CASSI' });
  assert.equal(m.f().status, 'Pago');
});
