const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');
const novo = (exp, reimb) => {
  const m = load(['js/store.js', 'js/docs-nuvem.js'], ['db', 'docsCaminhos', 'docsObjeto'], { window: { TempoBridge: {} }, isMacApp: () => false, setTimeout: () => 0, setInterval: () => 0 });
  m.db.data = m.db.empty(); m.db.data.tempo_expenses = exp; m.db.data.tempo_reimb_rows = reimb || [];
  return m;
};
test('junta os caminhos do iCloud das anotações e dos reembolsos, sem repetir', () => {
  const p = '/Users/x/Library/Mobile Documents/com~apple~CloudDocs/_FINANCEIRO/PF/COMPROVANTES/2026_12/Escola_2026_12_Comprovante.pdf';
  const m = novo([{ note: `LINK NF: https://a.com/x · LINK COMPROVANTE: ${p}` }, { note: `LINK COMPROVANTE: ${p}` }], [{ files: [{ tipo: 'nota', path: '/Users/x/Library/Mobile Documents/com~apple~CloudDocs/_RAFAEL/_Terapias/2026_12/Raquel_2026_12_Nota.jpg' }] }]);
  const c = m.docsCaminhos();
  assert.equal(c.length, 2); assert.ok(c.includes(p));
});
test('nome do objeto na nuvem: sem acento nem espaço, dentro da pasta do usuário', () => {
  const m = novo([]);
  const o = m.docsObjeto('u1', '/Users/x/Library/Mobile Documents/com~apple~CloudDocs/_RAFAEL/_Terapias/2026_12/Patrícia_2026_12_Nota.pdf', 'pdf');
  assert.ok(o.startsWith('u1/_RAFAEL/_Terapias/2026_12/Patricia_2026_12_Nota-')); assert.ok(o.endsWith('.pdf'));
});
