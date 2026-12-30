// Resumo com quatro desenhos da barra (30/12): mesma régua, mesmos dados e as mesmas chaves para arrastar e clicar.
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');
const T = (h) => new Date(`2026-11-30T${h}:00`).toISOString();
const REG = [['Adobe Photoshop', '09:00', '09:20'], ['Google Chrome', '09:20', '09:30'], ['Adobe Photoshop', '09:30', '10:00'], ['Adobe Photoshop', '10:15', '11:00']];
const m = load(['js/store.js', 'js/colors.js', 'js/domain.js', 'js/ui.js', 'js/activity.js', 'js/view-tasks-quotes.js', 'js/view-timesheet.js', 'js/barra-dia.js', 'js/period.js', 'js/barra-resumo.js', 'js/view-timesheet-corrido.js'],
  ['db', 'rbDados', 'rbJunta', 'rbBarraHTML', 'rbSeletorHTML', 'rbTipo', 'actAnalyzeList'], { VIEWS: {}, ACTIONS: {}, CHANGES: {}, S: {}, toast() {}, render() {}, go() {}, isMacApp: () => false, waDistracaoTop: () => [], DEFAULT_PAUSE_APPS: ['WhatsApp'] });
m.db.data = m.db.empty(); m.db.loaded = true;
const e = { id: 'e1', state: 'done', segments: [{ s: T('09:00'), e: T('10:00'), why: 'mac' }, { s: T('10:15'), e: T('11:00') }] };
m.db.data.tempo_time_entries = [e];
const st = Date.parse(T('09:00')), span = 2 * 36e5;
const ctx = (o = {}) => ({ key: 'e1', sess: [{ e, st, span }], totalSpan: span, an: m.actAnalyzeList(REG.map(([app, a, b]) => ({ app, doc: null, folder: null, from: T(a), to: T(b), _i: 0 })), 'program'),
  agl: false, unMs: 0, nSess: 1, tot: span, pausas: [{ kind: 'other', label: 'Pausa', color: '#A1A1AA', ms: 15 * 6e4, detail: [] }], chips: '', chipsPausa: '', de: 'prog', ...o });

test('junta só trechos colados do mesmo programa e da mesma sessão', () => {
  const p = (k, a, b, i = 0) => ({ k, i, a: a * 6e4, b: b * 6e4, l: a, w: b - a });
  assert.deepStrictEqual([...m.rbJunta([p('A', 0, 5), p('A', 5, 9), p('B', 9, 10), p('A', 10, 12), p('A', 20, 22), p('A', 22, 23, 1)])].map(x => [x.k, x.l, x.w]),
    [['A', 0, 9], ['B', 9, 1], ['A', 10, 2], ['A', 20, 2], ['A', 22, 1]]);
});
test('pedaços na posição certa e somando o tempo real, com a pausa no lugar', () => {
  const d = m.rbDados(ctx()), min = {}; d.ps.filter(p => p.k !== 'unspec').forEach(p => {   // sem o log do dia carregado, tudo também conta como não especificado
    min[p.k] = (min[p.k] || 0) + (p.b - p.a) / 6e4; });
  assert.deepStrictEqual({ ...min }, { 'p:Adobe Photoshop': 95, 'p:Google Chrome': 10, 'pk:other': 15 });
  const z = d.ps.find(p => p.k === 'pk:other'); assert.ok(Math.abs(z.l - 50) < .01 && Math.abs(z.w - 12.5) < .01);
});
test('os três desenhos mantêm a régua de arrastar; no aglomerado não há régua', () => {
  for (const tipo of ['trilhas', 'preta', 'colunas']) {
    const h = m.rbBarraHTML(ctx({ tipo }));
    assert.ok(h.includes('res-strip') && h.includes('data-slices=') && h.includes('data-mode="program"'), tipo);
    assert.ok(h.includes('data-g="p:Adobe Photoshop"') && !/NaN|undefined/.test(h), tipo);
    assert.ok(m.rbBarraHTML(ctx({ tipo, de: 'arq' })).includes('res-fstrip'), tipo);
    const a = m.rbBarraHTML(ctx({ tipo, agl: true })); assert.ok(a.includes('res-strip-agl') && !a.includes('data-slices') && !/NaN|undefined/.test(a), tipo);
  }
});
test('escolha guardada; valor desconhecido volta para a atual', () => {
  assert.strictEqual(m.rbTipo(), 'atual'); assert.ok(!m.rbSeletorHTML().includes('data-rbde'));
  m.db.setSetting('resBarra', 'preta'); assert.strictEqual(m.rbTipo(), 'preta'); assert.ok(m.rbSeletorHTML().includes('data-rbde'));
  m.db.setSetting('resBarra', 'x'); assert.strictEqual(m.rbTipo(), 'atual');
});
