// Cache do aparelho: avisos resolvidos há mais de 30 dias ficam de fora; o resto (e a memória) não muda.
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');
test('cache sem avisos antigos resolvidos', () => {
  const { db } = load(['js/store.js'], ['db']);
  const dia = (n) => new Date(Date.now() - n * 864e5).toISOString();
  db.data = { tempo_notices: [
    { id: 1, status: 'accepted', decided_at: dia(40) }, { id: 2, status: 'accepted', decided_at: dia(5) },
    { id: 3, status: 'pending', decided_at: dia(90) }, { id: 4, status: 'ignored', decided_at: null }, { id: 5, status: 'snoozed', decided_at: dia(60) },
  ], tempo_projects: [{ id: 'p' }] };
  const c = db.dadosParaCache();
  assert.deepEqual(c.tempo_notices.map(n => n.id), [2, 3, 4, 5]);
  assert.equal(db.data.tempo_notices.length, 5);   // a memória fica inteira
  assert.equal(c.tempo_projects.length, 1);
});
