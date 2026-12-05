// Conta de luz que o Hudson manda no WhatsApp: valor e vencimento vão para a despesa "Energia".
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');
const novo = (linhas) => {
  const m = load(['js/store.js', 'js/domain.js', 'js/wa-nfse.js'], ['db', 'energiaReport', 'energiaParse'], { ACTIONS: {}, CHANGES: {} });
  m.db.data = m.db.empty(); m.db.data.tempo_expenses = linhas;
  return m;
};
const it = { id: 'x', data: '2026-11-25', arquivo: '/Users/t/Library/Mobile Documents/com~apple~CloudDocs/_FINANCEIRO/PF/Neoenergia.pdf', texto: 'NEOENERGIA REF:MÊS/ANO TOTAL A PAGAR R$ VENCIMENTO 11/2026 276,24 03/12/2026' };

test('lê valor e vencimento e preenche a Energia do mês do vencimento, sem duplicar', () => {
  const m = novo([{ id: 'e1', month: '2026-12', name: 'Energia', note: '', amount: null, status: 'Não pago' }]);
  assert.equal(m.energiaReport(it), true);
  m.energiaReport(it);
  const r = m.db.data.tempo_expenses[0];
  assert.equal(r.amount, 276.24); assert.equal(r.due_date, '2026-12-03');
  assert.equal(r.note, 'LINK FATURA: ' + it.arquivo);
});

test('linha já Paga só ganha o link', () => {
  const m = novo([{ id: 'e1', month: '2026-12', name: 'Energia', note: '', amount: 300, status: 'Pago' }]);
  m.energiaReport(it);
  assert.equal(m.db.data.tempo_expenses[0].amount, 300);
  assert.match(m.db.data.tempo_expenses[0].note, /LINK FATURA/);
});

test('PDF que não dá para ler não mexe na despesa', () => {
  const m = novo([{ id: 'e1', month: '2026-12', name: 'Energia', note: '', amount: 300, status: 'Não pago' }]);
  assert.equal(m.energiaReport({ ...it, texto: '' }), false);
  assert.equal(m.db.data.tempo_expenses[0].amount, 300);
});
