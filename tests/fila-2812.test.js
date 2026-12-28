// Fila de ajustes de 28/12: to-do sem hora dentro da grade do Calendário, às 7h, sem ganhar hora no dado.
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');
const setup = () => {
  const m = load(['js/store.js', 'js/colors.js', 'js/domain.js', 'js/ui.js', 'js/notices.js', 'js/plano-seguro.js', 'js/planejamento.js', 'js/plano-extras.js'],
    ['db', 'planoItensDoDia', 'planoTodoMovido', 'todoSemHora'], { VIEWS: {}, ACTIONS: {}, CHANGES: {}, S: {}, toast: () => {}, render: () => {} });
  m.db.data = m.db.empty(); m.db.loaded = true; return m;
};
const todo = (id, due, extra = {}) => ({ id, kind: 'todo', status: 'open', title: id, data: { due, ...extra } });

test('to-dos sem hora viram um bloco só às 7h, separado dos que têm hora', () => {
  const m = setup();
  m.db.data.tempo_notices = [todo('a', '2027-01-05T20:00', { semHora: true }), todo('b', '2027-01-05T20:00', { semHora: true }), todo('c', '2027-01-05T08:00')];
  const it = m.planoItensDoDia('2027-01-05', {});
  const g = it.find(x => x.k === 'todos'); assert.equal(g.a, 7); assert.equal(g.lista.length, 2);
  const c = it.find(x => x.k === 'todo'); assert.equal(c.e.id, 'c'); assert.equal(c.a, 8);
});
test('mudar só o dia mantém o to-do sem hora; mudar o horário dá a hora', () => {
  const m = setup(); const n = todo('a', '2027-01-05T20:00', { semHora: true });
  const d = m.planoTodoMovido(n, '2027-01-06', 7, 7.5, 0); assert.equal(m.todoSemHora(d), true); assert.equal(d.due, '2027-01-06T20:00');
  const h = m.planoTodoMovido(n, '2027-01-05', 9, 9.5, 2); assert.equal(m.todoSemHora(h), false); assert.equal(h.due, '2027-01-05T09:00');
});
