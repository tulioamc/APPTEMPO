// Plano da Alice: o Mac manda o PDF salvo no iCloud + código; o site liga à despesa "Plano Saúde Alice" do mês.
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');

test('plano da Alice vira pílula "Plano" e código na anotação, sem duplicar', () => {
  const m = load(['js/store.js', 'js/domain.js', 'js/wa-nfse.js'], ['db', 'planoAliceReport'], { ACTIONS: {}, CHANGES: {} });
  m.db.data = m.db.empty();
  m.db.data.tempo_expenses = [{ id: 'e1', month: '2026-12', name: 'Plano Saúde Alice', note: '' }];
  const it = { id: 'x', data: '2026-12-02', arquivo: '/Users/t/Library/Mobile Documents/com~apple~CloudDocs/_RAFAEL/_Plano Alice/2026_12/PlanoAlice_2026_12.pdf', codigo: '123456' };
  assert.equal(m.planoAliceReport(it), true);
  const n = m.db.data.tempo_expenses[0].note;
  assert.match(n, /LINK PLANO: .*PlanoAlice_2026_12\.pdf · CÓDIGO: 123456/);
  m.planoAliceReport(it);
  assert.equal(m.db.data.tempo_expenses[0].note, n);
});

test('sem a despesa do mês não inventa linha', () => {
  const m = load(['js/store.js', 'js/domain.js', 'js/wa-nfse.js'], ['db', 'planoAliceReport'], { ACTIONS: {}, CHANGES: {} });
  m.db.data = m.db.empty(); m.db.data.tempo_expenses = [];
  assert.equal(m.planoAliceReport({ id: 'y', data: '2026-12-02', arquivo: '/a.pdf' }), false);
});
