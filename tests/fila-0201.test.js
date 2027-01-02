const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const { load, ROOT } = require('./helpers');
const css = fs.readFileSync(path.join(ROOT, 'css/styles.css'), 'utf8');
const base = fs.readFileSync(path.join(__dirname, 'fila-2812.test.js'), 'utf8');
const setup = new Function('load', 'assert', `${base.slice(base.indexOf('function setup') >= 0 ? base.indexOf('function setup') : base.indexOf('const setup'), base.indexOf("\ntest("))}; return setup;`)(load, assert);
const todo = (id, due, x = {}) => ({ id, kind: 'todo', status: 'open', title: id, data: { due, ...x } });
const itens = (m, ns) => { m.db.data.tempo_notices = ns; return m.planoItensDoDia('2027-01-05', {}).filter(x => x.k === 'todo' || x.k === 'todos'); };

test('calendário: to-dos sem hora grudam nos que têm hora por perto', () => {
  const m = setup(), S = { semHora: true };
  const perto = itens(m, [todo('a', '2027-01-05T20:00', S), todo('b', '2027-01-05T20:00', S), todo('c', '2027-01-05T07:30'), todo('d', '2027-01-05T07:45')]);
  assert.equal(perto.length, 1); assert.deepEqual([...perto[0].lista].map(e => e.id), ['a', 'b', 'c', 'd']); assert.ok(perto[0].misto);
  const longe = itens(m, [todo('a', '2027-01-05T20:00', S), todo('b', '2027-01-05T20:00', S), todo('c', '2027-01-05T15:00')]);
  assert.equal(longe.length, 2);
  const um = itens(m, [todo('a', '2027-01-05T20:00', S), todo('c', '2027-01-05T07:30')]);
  assert.equal(um.length, 1); assert.equal(um[0].lista.length, 2);
});
test('tipo de trabalho novo: não repete nome e traz de volta o arquivado', () => {
  const m = load(['js/store.js', 'js/domain.js', 'js/ui.js', 'js/view-import.js', 'js/tipo-novo.js'], ['db', 'wtCriar', 'wtOptions'], { VIEWS: {}, ACTIONS: {}, CHANGES: {}, S: {}, toast: () => {}, render: () => {} });
  m.db.emit = () => {}; m.db.data.tempo_work_types = [{ id: 'x', name: 'Animação 2D', color: 'blue', order: 0, archived: true }];
  assert.equal(m.wtCriar('  animacao 2d ').id, 'x'); assert.equal(m.db.get('tempo_work_types', 'x').archived, false);
  assert.equal(m.wtCriar('   '), null);
  const n = m.wtCriar('Roteiro'); assert.equal(n.name, 'Roteiro'); assert.match(m.wtOptions(n.id, 'Sem tipo'), /Roteiro[\s\S]*\+ Novo tipo de trabalho/);
});
test('o app do Mac só entende user-select com prefixo', () => assert.match(css, /\.pl-grade, \[data-dg\][^{]*\{ -webkit-user-select: none/));
