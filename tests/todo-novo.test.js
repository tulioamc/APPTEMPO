// V3.05.95: To-do novo no computador (js/todo-novo.js); no celular continua o desenho de antes.
const test = require('node:test'), assert = require('node:assert'); const { load } = require('./helpers.js');
const setup = () => {
  const m = load(['js/store.js', 'js/domain.js', 'js/ui.js', 'js/notices.js', 'js/todo-novo.js'], ['db', 'ymd', 'todoNovo', 'todoItemHTML', 'tdnItemHTML', 'tdnBlocos', 'tdnProgHTML', 'tdnCasaHTML', 'tdnPaginaHTML'], { VIEWS: {}, ACTIONS: {}, CHANGES: {}, S: {}, toast() {}, render() {}, go() {}, isMacApp: () => false });
  m.db.data = m.db.empty();
  const dia = n => m.ymd(new Date(Date.now() + n * 864e5)), novo = (title, d, extra = {}) => m.db.insert('tempo_notices', { kind: 'todo', title, status: 'open', data: d === null ? {} : { due: dia(d) + 'T09:00', semHora: true }, ...extra }, true);
  return { ...m, dia, novo };
};
test('sem tela larga (celular) o item continua no desenho antigo', () => {
  const m = setup(), t = m.novo('Regar plantas', 0);
  assert.equal(m.todoNovo(), false); assert.ok(!m.todoItemHTML(t).includes('tdn-r'));
});
test('blocos: hoje, atrasados, amanhã, próximos e sem data; nada se perde', () => {
  const m = setup(); m.novo('a', 0); m.novo('b', -2); m.novo('c', 1); m.novo('d', 5); m.novo('e', null);
  m.novo('f', 0, { status: 'done', decided_at: new Date().toISOString() });
  const b = m.tdnBlocos(), n = k => b[k].map(t => t.title).join();
  assert.deepEqual(['hoje', 'atras', 'amanha', 'prox', 'sem', 'feitas'].map(n), ['a', 'b', 'c', 'd', 'e', 'f']);
  assert.match(m.tdnProgHTML(b), /Faltam 2.*1 de 3 feitas/);
  const casa = m.tdnCasaHTML(); assert.ok(casa.includes('1 concluído hoje') && casa.includes('Próximos') && casa.includes('Atrasados'));
  m.ctx.S.todoTab = 'open'; const pag = m.tdnPaginaHTML(); ['a', 'b', 'c', 'd', 'e'].forEach(x => assert.ok(pag.includes(`<span class="tdn-nm">${x}</span>`), x));
});
test('item: título escapado, ações só no aberto e check com to-do-toggle', () => {
  const m = setup(), t = m.novo('<b>x</b>', 0), h = m.tdnItemHTML(t);
  assert.ok(!h.includes('<b>x') && h.includes('data-act="todo-toggle"') && h.includes('data-act="todo-adiar"'));
  t.status = 'done'; assert.ok(!m.tdnItemHTML(t).includes('todo-adiar'));
});
