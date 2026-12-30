// Barra do dia preta com luz (30/12): só junta trechos seguidos do mesmo cliente, com pouco intervalo e sem outro no meio.
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');
const m = load(['js/store.js', 'js/colors.js', 'js/domain.js', 'js/ui.js', 'js/activity.js', 'js/view-tasks-quotes.js', 'js/view-timesheet.js', 'js/barra-dia.js', 'js/period.js'],
  ['db', 'bdJunta', 'dayStrip'], { VIEWS: {}, ACTIONS: {}, CHANGES: {}, S: {}, toast() {}, render() {}, go() {}, isMacApp: () => false });
const M = 60000, x = (k, a, b, o = {}) => ({ k, a: a * M, b: b * M, nome: k, ...o });
const res = (l) => [...m.bdJunta(l)].map(u => [u.k, u.a / M, u.b / M, u.t / M]);

test('mesmo cliente em seguida junta até 10 min de intervalo; mais que isso, não', () => {
  assert.deepStrictEqual(res([x('A', 0, 5), x('A', 15, 20), x('A', 31, 40)]), [['A', 0, 20, 10], ['A', 31, 40, 9]]);
});
test('outro cliente no meio, mesmo curto, separa', () => {
  assert.deepStrictEqual(res([x('A', 0, 5), x('B', 5, 6), x('A', 6, 9)]), [['A', 0, 5, 5], ['B', 5, 6, 1], ['A', 6, 9, 3]]);
});
test('trecho repetido por cima não conta duas vezes', () => {
  assert.deepStrictEqual(res([x('A', 0, 10), x('A', 5, 12)]), [['A', 0, 12, 12]]);
});
test('a barra desenha um bloco por cliente e escapa o texto', () => {
  m.db.data = m.db.empty(); m.db.loaded = true;
  const T = (h) => new Date(`2026-11-30T${h}:00`).toISOString();
  m.db.data.tempo_clients = [{ id: 'c1', name: '<b>ACME', color: '#F5A973' }];
  m.db.data.tempo_projects = [{ id: 'p1', name: 'Site', client_id: 'c1' }];
  const h = m.dayStrip([{ id: 'e1', project_id: 'p1', state: 'done', segments: [{ s: T('09:00'), e: T('10:00') }, { s: T('10:05'), e: T('11:00') }] }], new Date('2026-11-30T12:00:00'));
  assert.strictEqual((h.match(/class="seg-b bd-b/g) || []).length, 1);
  assert.ok(h.includes('data-report="1"') && !h.includes('<b>ACME'));
});
