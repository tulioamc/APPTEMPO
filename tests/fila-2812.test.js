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
  m.db.data.tempo_notices = [todo('a', '2027-01-05T20:00', { semHora: true }), todo('b', '2027-01-05T20:00', { semHora: true }), todo('c', '2027-01-05T15:00')];
  const it = m.planoItensDoDia('2027-01-05', {});
  const g = it.find(x => x.k === 'todos'); assert.equal(g.a, 7); assert.equal(g.lista.length, 2);
  const c = it.find(x => x.k === 'todo'); assert.equal(c.e.id, 'c'); assert.equal(c.a, 15);
});
test('mudar só o dia mantém o to-do sem hora; mudar o horário dá a hora', () => {
  const m = setup(); const n = todo('a', '2027-01-05T20:00', { semHora: true });
  const d = m.planoTodoMovido(n, '2027-01-06', 7, 7.5, 0); assert.equal(m.todoSemHora(d), true); assert.equal(d.due, '2027-01-06T20:00');
  const h = m.planoTodoMovido(n, '2027-01-05', 9, 9.5, 2); assert.equal(m.todoSemHora(h), false); assert.equal(h.due, '2027-01-05T09:00');
});
test('continuar de onde parou: uma linha por tarefa, sem concluídas nem projetos encerrados', () => {
  const m = load(['js/store.js', 'js/colors.js', 'js/domain.js', 'js/ui.js', 'js/view-timesheet.js'], ['db', 'recentSelections'], { VIEWS: {}, ACTIONS: {}, CHANGES: {}, S: {}, toast: () => {}, render: () => {} });
  m.db.data = m.db.empty(); m.db.loaded = true;
  m.db.data.tempo_status_options = ['active', 'done'].map(c => ({ id: 's-' + c, kind: 'work', category: c, name: c }));
  m.db.data.tempo_projects = [{ id: 'p', name: 'P', status_id: 's-active' }, { id: 'q', name: 'Q', status_id: 's-done' }];
  m.db.data.tempo_tasks = [{ id: 'a', project_id: 'p', name: 'A', status_id: 's-active' }, { id: 'b', project_id: 'p', name: 'B', status_id: 's-done' }];
  const e = (id, project_id, task_id, dia, work_type_id) => ({ id, project_id, task_id, work_type_id, state: 'stopped', started_at: `2026-12-${dia}T10:00:00Z`, segments: [{ s: `2026-12-${dia}T10:00:00Z`, e: `2026-12-${dia}T11:00:00Z` }] });
  m.db.data.tempo_time_entries = [e('1', 'p', 'a', 20, 'x'), e('2', 'p', 'a', 21, 'y'), e('3', 'p', 'b', 22), e('4', 'q', null, 23), e('5', 'p', null, 19)];
  assert.deepEqual([...m.recentSelections(20).map(r => r.label)], ['A', 'P']);
});
test('sigla do cliente', () => {
  const m = load(['js/store.js', 'js/colors.js', 'js/domain.js', 'js/ui.js'], ['db', 'siglaAuto', 'clientSigla', 'setClientSigla'], { VIEWS: {}, ACTIONS: {}, CHANGES: {}, S: {} });
  const s = { 'BEM BRASIL': 'BB', BRENDA: 'BRE', EGB: 'EGB', APPS: 'APPS', 'BAU DA SORTE': 'BS', 'Shopping Rio Mar': 'SRM', 'REI DO C.': 'RC' };
  Object.keys(s).forEach(k => assert.equal(m.siglaAuto(k), s[k]));
  m.db.data = m.db.empty(); m.db.loaded = true; const c = { id: 'c', name: 'BRENDA' };
  assert.equal(m.clientSigla(c), 'BRE'); m.setClientSigla(c, 'bd'); assert.equal(m.clientSigla(c), 'BD'); m.setClientSigla(c, ''); assert.equal(m.clientSigla(c), 'BRE');
});
