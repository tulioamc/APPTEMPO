const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');
test('resumo do dia renderiza', () => {
  const m = load(['js/store.js','js/colors.js','js/domain.js','js/ui.js','js/activity.js','js/view-tasks-quotes.js','js/view-timesheet.js','js/period.js'], ['db','reportPanelHTML','ACTIONS','S'],
    { VIEWS: {}, ACTIONS: {}, CHANGES: {}, S: { tsDay: '2026-11-30' }, toast() {}, render() {}, go() {}, isMacApp: () => false });
  m.db.data = m.db.empty(); m.db.loaded = true;
  const h0 = m.reportPanelHTML(new Date('2026-11-30T12:00:00'));
  assert.ok(h0.includes('Resumo do dia') && h0.includes('Relatório'));
  m.db.setSetting('tsModo', 'resumo');
  const h = m.reportPanelHTML(new Date('2026-11-30T12:00:00'));
  assert.ok(h.includes('Nenhum registro de tempo neste dia.') && h.includes('data-modo="relatorio"'));
});
