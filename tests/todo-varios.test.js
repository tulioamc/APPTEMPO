// To-do: selecionar vários e editar em grupo (2/12) — só os campos mexidos valem; título e hora de cada um ficam.
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');
const setup = () => {
  const m = load(['js/store.js', 'js/domain.js', 'js/ui.js', 'js/notices.js'], ['db', 'todoAplicarVarios', 'todoMoverDia', 'todoSelIds'],
    { VIEWS: {}, ACTIONS: {}, CHANGES: {}, S: {}, toast() {}, render() {}, go() {} });
  m.db.data = m.db.empty(); m.db.loaded = true;
  const novo = (title, data, body = '') => m.db.insert('tempo_notices', { kind: 'todo', status: 'open', title, body, data }, true).id;
  return { m, novo };
};
test('mudar só a data: cada um mantém a hora; título não muda', () => {
  const { m, novo } = setup();
  const a = novo('A', { due: '2026-12-01T15:15', end: '15:45' }), b = novo('B', { due: '2026-12-03T09:00' }), c = novo('C', {});
  m.todoAplicarVarios([a, b, c], { dia: '2026-12-05' });
  const g = (id) => m.db.get('tempo_notices', id);
  assert.equal(g(a).data.due, '2026-12-05T15:15'); assert.equal(g(a).data.end, '15:45'); assert.equal(g(a).title, 'A');
  assert.equal(g(b).data.due, '2026-12-05T09:00');
  assert.equal(g(c).data.due, '2026-12-05T20:00'); assert.equal(g(c).data.semHora, true);
  assert.equal(g(a).data.adiou, 1); assert.equal(g(b).data.adiou, 1);
});
test('campos não mexidos ficam; mexidos valem para todos', () => {
  const { m, novo } = setup();
  const a = novo('A', { due: '2026-12-01T10:00', project_id: 'p1', est: 30 }, 'nota A'), b = novo('B', { client_id: 'c1' }, 'nota B');
  m.todoAplicarVarios([a, b], { est: 15, lig: 'p:p9' });
  const g = (id) => m.db.get('tempo_notices', id);
  assert.equal(g(a).data.est, 15); assert.equal(g(b).data.est, 15);
  assert.equal(g(a).data.project_id, 'p9'); assert.equal(g(b).data.project_id, 'p9'); assert.equal(g(b).data.client_id, undefined);
  assert.equal(g(a).body, 'nota A'); assert.equal(g(b).body, 'nota B');
  assert.equal(g(a).data.due, '2026-12-01T10:00'); assert.equal(g(b).data.due, undefined);
});
test('hora nova vale para todos com data; apagar a data tira prazo e fim', () => {
  const { m, novo } = setup();
  const a = novo('A', { due: '2026-12-01T20:00', semHora: true }), b = novo('B', { due: '2026-12-02T08:00', end: '09:00' });
  m.todoAplicarVarios([a, b], { hora: '14:00' });
  assert.equal(m.db.get('tempo_notices', a).data.due, '2026-12-01T14:00'); assert.equal(m.db.get('tempo_notices', a).data.semHora, false);
  m.todoAplicarVarios([a, b], { dia: '' });
  assert.equal(m.db.get('tempo_notices', b).data.due, undefined); assert.equal(m.db.get('tempo_notices', b).data.end, undefined);
});
test('para hoje mantém a hora; sem data vira dia sem hora; concluído não mexe', () => {
  const { m, novo } = setup();
  const a = novo('A', { due: '2026-11-29T20:00', semHora: true }), b = novo('B', { due: '2026-12-07T08:15', end: '08:30' }), c = novo('C', {});
  const d = m.db.insert('tempo_notices', { kind: 'todo', status: 'done', title: 'D', data: { due: '2026-11-01T10:00' } }, true).id;
  [a, b, c, d].forEach(id => m.todoMoverDia(id, '2026-12-02'));
  const g = (id) => m.db.get('tempo_notices', id).data;
  assert.equal(g(a).due, '2026-12-02T20:00'); assert.equal(g(a).semHora, true); assert.equal(g(a).adiou, 1);
  assert.equal(g(b).due, '2026-12-02T08:15'); assert.equal(g(b).adiou, undefined);
  assert.equal(g(c).due, '2026-12-02T20:00'); assert.equal(g(c).semHora, true);
  assert.equal(g(d).due, '2026-11-01T10:00');
});
