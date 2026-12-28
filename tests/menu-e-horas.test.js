// V3.05.76: menu com um grupo aberto por vez, durações em 00:00 e dinheiro inteiro nas tabelas.
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');

const setup = () => {
  const m = load(['js/store.js', 'js/domain.js', 'js/ui.js', 'js/table.js', 'js/app.js'], ['db', 'sidebarNavHTML', 'navAberto', 'navGrupoDe', 'fmtDur', 'gridTable', 'ACTIONS', 'S'], { exRows: () => [], nfFaltando: () => [], rbStatusId: () => '', nomeDe: () => '', exMonths: () => [], exNow: () => '2026-12' });
  m.db.data = m.db.empty(); m.ctx.render = () => {};
  return m;
};
const abertos = (h) => [...h.matchAll(/data-g="([^"]+)" aria-expanded="true"/g)].map(x => x[1]);

test('os quatro primeiros são fixos e só um grupo fica aberto', () => {
  const m = setup(); m.S.route = 'projects';
  let h = m.sidebarNavHTML();
  assert.deepEqual(abertos(h), ['Trabalho']);
  ['timesheet', 'todo', 'plano', 'intel', 'projects'].forEach(r => assert.ok(h.includes(`data-route="${r}"`), r));
  assert.ok(!h.includes('data-route="expenses"'));
  m.db.setSetting('navAberto', 'PF'); h = m.sidebarNavHTML();
  assert.deepEqual(abertos(h), ['PF']); assert.ok(h.includes('data-route="expenses"') && !h.includes('data-route="projects"'));
  assert.match(h, /da-tela" data-act="nav-fold" data-g="Trabalho"/);
  m.db.setSetting('navAberto', ''); h = m.sidebarNavHTML();
  assert.deepEqual(abertos(h), []); assert.ok(h.includes('data-route="timesheet"'));
});
test('duração sempre em 00:00', () => {
  const m = setup();
  assert.deepEqual([0, 45, 60, 140, 6005].map(x => m.fmtDur(x * 6e4)), ['00:00', '00:45', '01:00', '02:20', '100:05']);
});
test('coluna de dinheiro não fica menor que o valor, nem estreitada à mão; Agência sai uma vez e pode voltar', () => {
  const m = setup();
  m.db.setSetting('tables', { projects: { order: ['agency', 'v'], hidden: [], widths: { v: 40 }, sorts: [] } });
  const cols = { agency: { label: 'Agência', cell: () => 'x' }, v: { label: 'Valor', money: true, val: r => r.v, cell: r => 'R$ 92.300,00' } };
  const t = () => m.gridTable({ id: 'projects', cols, rows: [{ id: 'a', v: 92300 }] });
  const h = t(); assert.ok(Number(/col data-col="v" style="width:(\d+)px/.exec(h)[1]) >= 140);
  assert.ok(!h.includes('col data-col="agency"'));
  m.S.tables.projects.hidden = []; assert.ok(t().includes('col data-col="agency"'));
});
