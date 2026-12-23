// "Se está em Aprovação, não está atrasado" (Tulio, 23/12).
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');

const setup = () => {
  const m = load(['js/store.js', 'js/domain.js', 'js/view-timesheet.js', 'js/view-shared.js'], ['db', 'prazoParado', 'pjcPrazoHTML'],
    { ACTIONS: {}, CHANGES: {}, VIEWS: {}, S: {}, toast() {}, render() {}, icon: () => '', esc: (s) => String(s), fmtDate: (d) => d.split('-').reverse().join('/') });
  m.db.data = m.db.empty();
  [['fazer', 'A fazer', 'todo'], ['and', 'Em andamento', 'active'], ['apr', 'Aprovação', 'active'], ['env', 'Enviado', 'active']]
    .forEach(([id, name, category]) => m.db.insert('tempo_status_options', { id, name, category, kind: 'work' }, true));
  return m;
};

test('card: prazo vencido em Aprovação ou Enviado mostra só a data; em andamento continua atrasado', () => {
  const m = setup();
  ['apr', 'env'].forEach(s => { const h = m.pjcPrazoHTML({ status_id: s, deadline: '2026-01-18' }); assert.ok(!/atrasado|late/.test(h), h); assert.ok(h.includes('18/01')); });
  assert.match(m.pjcPrazoHTML({ status_id: 'and', deadline: '2026-01-18' }), /late.*atrasado/);
});

test('tarefa aberta de projeto em Aprovação também não atrasa', () => {
  const m = setup();
  m.db.insert('tempo_projects', { id: 'p1', status_id: 'apr' }, true); m.db.insert('tempo_projects', { id: 'p2', status_id: 'and' }, true);
  assert.strictEqual(m.prazoParado({ project_id: 'p1', status_id: 'fazer' }), true);
  assert.strictEqual(m.prazoParado({ project_id: 'p2', status_id: 'fazer' }), false);
  assert.strictEqual(m.prazoParado({ project_id: 'p2', status_id: 'apr' }), true);
});
