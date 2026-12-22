// Ajuste de tarefa: nova tarefa "nome original (Ajuste 01)", depois (Ajuste 02); formatos antigos continuam contando.
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');
test('ajuste vira "nome (Ajuste NN)" e conta os anteriores, inclusive no formato antigo', () => {
  const m = load(['js/store.js', 'js/domain.js'], ['db', 'createAdjustTask', 'ADJUST_RE', 'ajusteProximoNome'], { logEvent() {} });
  m.db.data = m.db.empty(); m.db.loaded = true;
  m.db.data.tempo_status_options = [{ id: 's-todo', kind: 'work', category: 'todo', name: 'A fazer' }];
  const t = m.db.insert('tempo_tasks', { project_id: 'p1', name: 'Bolsa Térmica', status_id: 's-todo' }, true);
  const a1 = m.createAdjustTask(t, null, '');
  assert.equal(a1.name, 'Bolsa Térmica (Ajuste 01)');
  assert.equal(m.ajusteProximoNome(a1), 'Bolsa Térmica (Ajuste 02)');   // "+ Ajuste" a partir do próprio ajuste conta na original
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

test('prazo do projeto = último deadline da lista; ajuste depois dele deixa o projeto sem prazo', () => {
  const m = load(['js/store.js', 'js/domain.js'], ['db', 'createAdjustTask', 'projPrazoDaLista', 'projPrazoSincronizar', 'projEntregasSalvar'], { logEvent() {}, statusName: () => '' });
  m.db.data = m.db.empty(); m.db.loaded = true;
  m.db.data.tempo_status_options = [{ id: 's-todo', kind: 'work', category: 'todo', name: 'A fazer' }, { id: 's-done', kind: 'work', category: 'done', name: 'Concluído' }];
  const p = m.db.insert('tempo_projects', { name: 'P', status_id: 's-done', deadline: '2026-12-01' }, true);
  const a = m.db.insert('tempo_tasks', { project_id: p.id, name: 'A', status_id: 's-done', order: 0 }, true);
  const b = m.db.insert('tempo_tasks', { project_id: p.id, name: 'B', status_id: 's-done', order: 1 }, true);
  m.projEntregasSalvar(p.id, [{ id: 'e1', nome: 'Entrega 1', dia: '2026-12-03', hora: '18:00', depois: a.id }, { id: 'e2', nome: 'Final', dia: '2026-12-05', hora: null, depois: b.id }]);
  m.projPrazoSincronizar(p.id);
  assert.equal(m.db.get('tempo_projects', p.id).deadline, '2026-12-05');
  const aj = m.createAdjustTask(b, null, '');
  assert.ok(aj.order > b.order);
  assert.equal(m.db.get('tempo_projects', p.id).deadline, null);
  m.projEntregasSalvar(p.id, [...m.db.setting('projEntregas')[p.id], { id: 'e3', nome: 'Ajuste', dia: '2026-12-10', hora: '12:00', depois: aj.id }]);
  m.projPrazoSincronizar(p.id);
  const pr = m.db.get('tempo_projects', p.id);
  assert.equal(pr.deadline, '2026-12-10'); assert.equal(pr.deadline_time, '12:00');
});
