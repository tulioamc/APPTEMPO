const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');

test('Dias de Rafa: visão anual mostra os 12 meses com pontos coloridos e sem edição', () => {
  const m = load(['js/store.js', 'js/domain.js', 'js/ui.js', 'js/view-rafa.js'],
    ['db', 'VIEWS', 'ACTIONS'], { VIEWS: {}, ACTIONS: {}, CHANGES: {}, S: {}, toast() {}, render() {}, go() {} });
  m.db.data = m.db.empty(); m.db.loaded = true;
  m.db.insert('tempo_rafa_days', { day: '2026-01-01', who: 'T' }, true);
  m.db.insert('tempo_rafa_days', { day: '2026-01-02', who: 'A', auto: true }, true);
  m.ACTIONS['rafa-mode']({ dataset: { mode: 'year' } });
  const html = m.VIEWS.rafa().html;
  assert.equal((html.match(/class="rf-year-month"/g) || []).length, 12);
  assert.equal((html.match(/class="rf-year-dot/g) || []).length, 365);
  assert.match(html, /rf-year-dot rf-T/);
  assert.match(html, /rf-year-dot rf-A rf-auto/);
  assert.doesNotMatch(html, /data-act="rafa-open"/);
  assert.match(html, /data-mode="month"/);
});
