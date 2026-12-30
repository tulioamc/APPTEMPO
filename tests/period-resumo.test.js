const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');
test('resumo do dia mostra só o planejado e alterna com o relatório', () => {
  const m = load(['js/store.js', 'js/colors.js', 'js/domain.js', 'js/ui.js', 'js/activity.js', 'js/view-tasks-quotes.js', 'js/view-timesheet.js', 'js/barra-dia.js', 'js/period.js', 'js/graficos-tempo.js'], ['db', 'reportPanelHTML', 'ACTIONS', 'S'],
    { VIEWS: {}, ACTIONS: {}, CHANGES: {}, S: { tsDay: '2026-11-30' }, toast() {}, render() {}, go() {}, isMacApp: () => false });
  m.db.data = m.db.empty(); m.db.loaded = true;
  const h0 = m.reportPanelHTML(new Date('2026-11-30T12:00:00'));
  assert.ok(h0.includes('>Resumo</button>') && h0.includes('Relatório') && h0.includes('rep-hero'));
  m.db.setSetting('tsModo', 'resumo');
  const h = m.reportPanelHTML(new Date('2026-12-07T12:00:00'));
  assert.ok(h.includes('Nada planejado para este dia.') && h.includes('data-modo="relatorio"'));
  assert.ok(!h.includes('rep-hero') && !h.includes('Bruto'), 'sem gráficos nem registrado');
});
test('resumo do dia: check de compromisso vira "visto" do dia e não mexe em mais nada', async () => {
  const m = load(['js/store.js', 'js/colors.js', 'js/domain.js', 'js/ui.js', 'js/activity.js', 'js/view-tasks-quotes.js', 'js/view-timesheet.js', 'js/barra-dia.js', 'js/period.js', 'js/graficos-tempo.js'], ['db', 'reportPanelHTML', 'ACTIONS', 'S'],
    { VIEWS: {}, ACTIONS: {}, CHANGES: {}, S: { tsDay: '2026-11-30' }, toast() {}, render() {}, go() {}, isMacApp: () => false });
  m.db.data = m.db.empty(); m.db.loaded = true;
  await m.ACTIONS['resumo-chk']({ checked: true, dataset: { k: 'c|x1', dia: '2026-11-30' } });
  assert.equal(m.db.setting('resumoChecks', {})['2026-11-30']['c|x1'], true);
  await m.ACTIONS['resumo-chk']({ checked: false, dataset: { k: 'c|x1', dia: '2026-11-30' } });
  assert.ok(!m.db.setting('resumoChecks', {})['2026-11-30']['c|x1']);
});
