// V3.05.48: reunião detectada pelo Mac com outra sessão aberta (22/12: a sessão era pausada e a reunião não era gravada).
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');
const MIN = 60e3, iso = (ms) => new Date(ms).toISOString();
function setup(titulo) {
  const agora = Date.now();
  const m = load(['js/store.js', 'js/domain.js', 'js/reuniao-auto.js'], ['db', 'reuniaoComecou', 'reuniaoTerminou', 'reuniaoNomeParecido', 'startEntry'],
    { ACTIONS: {}, CHANGES: {}, VIEWS: {}, S: {}, toast() {}, render() {}, esc: (x) => String(x), fmtTime: (x) => String(x), fmtDur: (x) => String(x), ymd: (d) => new Date(d).toISOString().slice(0, 10),
      actPoolBetween: () => [], actList: () => [], logRecsDay: () => [], openEntryModal() {}, projects: () => m.db.all('tempo_projects'), clientOf: (p) => m.db.get('tempo_clients', p.client_id),
      agendaTodosEventos: () => (titulo ? [{ titulo, ini: iso(agora - 5 * MIN), fim: iso(agora + 40 * MIN), diaTodo: false }] : []), statusCat: (id) => m.db.get('tempo_status_options', id)?.category });
  m.db.data = m.db.empty(); m.db.loaded = true; m.agora = agora;
  const D = m.db;
  D.insert('tempo_status_options', { id: 'sa', kind: 'work', name: 'Em andamento', category: 'active' }, true);
  D.insert('tempo_work_types', { id: 'wr', name: 'Reunião' }, true);
  D.insert('tempo_clients', { id: 'cl', name: 'BEM BRASIL' }, true);
  D.insert('tempo_projects', { id: 'cat', name: 'Catálogo 2027', client_id: 'cl', status_id: 'sa' }, true);
  D.insert('tempo_projects', { id: 'pro', name: 'Promoção 20 Anos', client_id: 'cl', status_id: 'sa' }, true);
  D.insert('tempo_time_entries', { id: 'kv', project_id: 'pro', state: 'running', segments: [{ s: iso(agora - 60 * MIN), e: null }], edits: [] }, true);
  return m;
}
const reunioes = (m) => m.db.all('tempo_time_entries').filter(e => e.id !== 'kv');
test('com sessão rodando: ela para no início da chamada, a reunião grava e depois a sessão volta', () => {
  const m = setup('Promo 20 anos Bem Brasil'), ini = iso(m.agora - 2 * MIN);
  m.reuniaoComecou(ini);
  const r = reunioes(m); assert.equal(r.length, 1); assert.equal(r[0].state, 'running');
  assert.equal(r[0].project_id, 'pro'); assert.equal(r[0].segments[0].s, ini);
  assert.equal(m.db.get('tempo_time_entries', 'kv').segments[0].e, ini);
  m.reuniaoComecou(iso(m.agora)); assert.equal(reunioes(m).length, 1);   // app do Mac reabriu no meio da chamada
  m.reuniaoTerminou(iso(m.agora));
  assert.equal(m.db.get('tempo_time_entries', r[0].id).state, 'done');
  assert.equal(m.db.get('tempo_time_entries', 'kv').state, 'running');
});
test('com sessão já pausada também grava, e ela continua pausada no fim', () => {
  const m = setup('Promo 20 anos Bem Brasil');
  m.db.update('tempo_time_entries', 'kv', { state: 'paused', segments: [{ s: iso(m.agora - 60 * MIN), e: iso(m.agora - 30 * MIN) }] }, true);
  m.reuniaoComecou(iso(m.agora - MIN)); assert.equal(reunioes(m).length, 1);
  m.reuniaoTerminou(iso(m.agora)); assert.equal(m.db.get('tempo_time_entries', 'kv').state, 'paused');
});
test('título só com o cliente fica no projeto da sessão aberta; números não se confundem', () => {
  const m = setup('Call Bem Brasil'); m.reuniaoComecou(iso(m.agora - MIN)); assert.equal(reunioes(m)[0].project_id, 'pro');
  assert.ok(m.reuniaoNomeParecido('reuniao 2026', 'catalogo 2027') === 0);
});
test('início comum continua barrado com sessão pausada', () => {
  const m = setup(); m.db.update('tempo_time_entries', 'kv', { state: 'paused', segments: [{ s: iso(m.agora - 60 * MIN), e: iso(m.agora - 30 * MIN) }] }, true);
  assert.equal(m.startEntry({ project_id: 'cat' }), null);
});
