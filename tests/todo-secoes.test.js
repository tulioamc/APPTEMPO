const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');
test('lista de to-dos separa Hoje, Atrasados e Próximos, nessa ordem', () => {
  const m = load(['js/store.js', 'js/colors.js', 'js/domain.js', 'js/ui.js', 'js/notices.js'], ['db', 'todoGroupsHTML'],
    { VIEWS: {}, ACTIONS: {}, CHANGES: {}, S: {}, toast() {}, render() {}, go() {}, isMacApp: () => false });
  m.db.data = m.db.empty(); m.db.loaded = true;
  const hoje = new Date(), d = (n) => { const x = new Date(hoje); x.setDate(x.getDate() + n); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  const mk = (title, due) => ({ id: title, kind: 'todo', status: 'open', title, data: due ? { due: due + 'T09:00' } : {} });
  const html = m.todoGroupsHTML([mk('PROX', d(3)), mk('ATRAS', d(-2)), mk('HOJE', d(0)), mk('SEMDATA', null)]);
  const i = (x) => html.indexOf(x);
  assert.ok(i('Hoje ·') >= 0 && i('Hoje ·') < i('HOJE') && i('HOJE') < i('Atrasados ·'));
  assert.ok(i('Atrasados ·') < i('ATRAS') && i('ATRAS') < i('Próximos ·') && i('Próximos ·') < i('PROX') && i('PROX') < i('SEMDATA'));
});
