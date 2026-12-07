// Ajuste de tarefa: nova tarefa "nome original (Ajuste 01)", depois (Ajuste 02); formatos antigos continuam contando.
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');
test('ajuste vira "nome (Ajuste NN)" e conta os anteriores, inclusive no formato antigo', () => {
  const m = load(['js/store.js', 'js/domain.js'], ['db', 'createAdjustTask', 'ADJUST_RE'], { logEvent() {} });
  m.db.data = m.db.empty(); m.db.loaded = true;
  m.db.data.tempo_status_options = [{ id: 's-todo', kind: 'work', category: 'todo', name: 'A fazer' }];
  const t = m.db.insert('tempo_tasks', { project_id: 'p1', name: 'Bolsa Térmica', status_id: 's-todo' }, true);
  const a1 = m.createAdjustTask(t, null, '');
  assert.equal(a1.name, 'Bolsa Térmica (Ajuste 01)');
  const a2 = m.createAdjustTask(a1, null, '');
  assert.equal(a2.name, 'Bolsa Térmica (Ajuste 02)');
  m.db.insert('tempo_tasks', { project_id: 'p1', name: 'Ajuste 03: Bolsa Térmica', status_id: 's-todo' }, true);
  assert.equal(m.createAdjustTask(t, null, '').name, 'Bolsa Térmica (Ajuste 04)');
  assert.ok(m.ADJUST_RE.test('Bolsa Térmica (Ajuste 01)') && !m.ADJUST_RE.test('Bolsa Térmica'));
});

test('ajuste reabre projeto concluído e ele volta para A fazer', () => {
  const m = load(['js/store.js', 'js/domain.js'], ['db', 'createAdjustTask'], { logEvent() {}, statusName: () => '' });
  m.db.data = m.db.empty(); m.db.loaded = true;
  m.db.data.tempo_status_options = [{ id: 's-todo', kind: 'work', category: 'todo', name: 'A fazer' }, { id: 's-done', kind: 'work', category: 'done', name: 'Concluído' }];
  const p = m.db.insert('tempo_projects', { name: 'P', status_id: 's-done' }, true);
  const t = m.db.insert('tempo_tasks', { project_id: p.id, name: 'Bolsa', status_id: 's-done' }, true);
  m.createAdjustTask(t, null, '');
  assert.equal(m.db.get('tempo_projects', p.id).status_id, 's-todo');
});
