const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');

test('Dias de Rafa: visão anual mostra os 12 meses com pontos coloridos e sem edição', () => {
  const m = load(['js/store.js', 'js/domain.js', 'js/ui.js', 'js/view-rafa.js'],
    ['db', 'VIEWS', 'ACTIONS'], { VIEWS: {}, ACTIONS: {}, CHANGES: {}, S: {}, toast() {}, render() {}, go() {} });
  m.db.data = m.db.empty(); m.db.loaded = true;
  const ano = new Date().getFullYear();
  const dia = (mes, dia) => `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
  m.db.insert('tempo_rafa_days', { day: dia(1, 1), who: 'T' }, true);
  m.db.insert('tempo_rafa_days', { day: dia(1, 2), who: 'A', auto: true }, true);
  m.ACTIONS['rafa-mode']({ dataset: { mode: 'year' } });
  const html = m.VIEWS.rafa().html;
  assert.equal((html.match(/class="rf-year-month"/g) || []).length, 12);
  assert.equal((html.match(/class="rf-year-dot(?:\\s|")/g) || []).length, (ano % 4 === 0 && (ano % 100 !== 0 || ano % 400 === 0)) ? 366 : 365);
  assert.match(html, /rf-year-dot rf-T/);
  assert.match(html, /rf-year-dot rf-A rf-auto/);
  assert.doesNotMatch(html, /data-act="rafa-open"/);
  assert.match(html, /data-mode="month"/);
});
