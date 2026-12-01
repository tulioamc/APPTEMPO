// Uso do app: soma por tela, apelidos, telas removidas e intervalo dos períodos.
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');
const L = () => load(['js/domain.js', 'js/uso.js'], ['USO', 'usoSoma', 'usoIntervalo', 'usoDur', 'usoListaHTML'], {
  S: { route: 'timesheet' }, NAV: [{ id: 'timesheet', label: 'Time Sheet' }, { id: 'productivity', label: 'Produtividade' }], REL_TABS: [['productivity', 'Produtividade']],
  VIEWS: {}, ACTIONS: {}, esc: (s) => String(s), isMacApp: () => false, GRAF_CORES: ['#111'],
});
test('soma por tela, apelido e tela removida', () => {
  const { USO, usoSoma } = L();
  USO.rows = [
    { dia: '2026-12-01', tela: 'timesheet', dispositivo: 'mac', aparelho: 'a', segundos: 600, aberturas: 3 },
    { dia: '2026-12-01', tela: 'timesheet', dispositivo: 'celular', aparelho: 'b', segundos: 60, aberturas: 1 },
    { dia: '2026-12-01', tela: 'relatorios', dispositivo: 'mac', aparelho: 'a', segundos: 100, aberturas: 1 },
    { dia: '2026-12-01', tela: 'telaantiga', dispositivo: 'mac', aparelho: 'a', segundos: 30, aberturas: 1 },
    { dia: '2026-11-01', tela: 'timesheet', dispositivo: 'mac', aparelho: 'a', segundos: 999, aberturas: 9 },
  ];
  const r = usoSoma('2026-12-01', '2026-12-01');
  assert.deepEqual(r.map(x => [x.id, x.s, x.existe]), [['timesheet', 660, true], ['productivity', 100, true], ['telaantiga', 30, false]]);
  assert.equal(usoSoma('2026-12-01', '2026-12-01', 'celular')[0].s, 60);
});
test('intervalos', () => {
  const { usoIntervalo } = L();
  assert.equal(usoIntervalo('dia')[0], usoIntervalo('dia')[1]);
  assert.equal(usoIntervalo('mes')[0].slice(8), '01');
  assert.equal(usoIntervalo('sempre')[0], '0000-01-01');
});
