// Financeiro: série mês a mês (Entrada, Saída, Saldo, Terapia, Reembolso, Interno) e dentista fora das terapias.
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');

function setup(txns) {
  const m = load(['js/config.js', 'js/store.js', 'js/domain.js', 'js/view-expenses.js', 'js/view-reimb.js', 'js/finance-bank.js'], ['BANK', 'bankSeriesMes', 'bankTrendChartHTML', 'bankFamily', 'FIN_INICIO_YM'],
    { ymd: (d) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10), fmtMoney0: (v) => 'R$ ' + Math.round(v), esc: (s) => String(s), rbLabel: (m) => m,
      pfMonthLabel: (m) => m, ACTIONS: {}, CHANGES: {}, VIEWS: {}, S: {}, TABLE_DEFS: {}, toast() {}, render() {}, icon: () => '', perTx: (l) => l.map(x => x[1]).join(' ') });
  m.BANK.every = txns; m.BANK.all = { pf: txns, pj: [] };
  return m;
}
const t = (o) => ({ id: Math.random().toString(36), scope: 'externa', entity: 'pf', ...o });

test('série do mês: terapia e reembolso de terapia saem de Saída/Entrada; interno fica à parte; saldo fecha', () => {
  const m = setup([
    t({ posted_on: '2026-10-05', flow: 'in', amount: 20000 }),
    t({ posted_on: '2026-10-06', flow: 'out', amount: -5000, counterpart: 'Aluguel' }),
    t({ posted_on: '2026-10-07', flow: 'out', amount: -1500, category: 'Terapia', counterpart: 'Terapeuta' }),
    t({ posted_on: '2026-10-20', flow: 'in', amount: 600, category: 'Reembolso Terapias' }),
    t({ posted_on: '2026-10-21', flow: 'in', amount: 100, category: 'Reembolso Outros' }),
    t({ posted_on: '2026-10-22', flow: 'in', amount: 22230, scope: 'interna' }),
    t({ posted_on: '2026-10-23', flow: 'out', amount: -1650, scope: 'interna' }),
  ]);
  const r = m.bankSeriesMes('pf')['2026-10'];
  assert.equal(r.ent, 20100);   // reembolso "outros" conta como entrada normal
  assert.equal(r.sai, 5000);
  assert.equal(r.ter, 1500);
  assert.equal(r.rei, 600);
  assert.equal(r.int, 22230 + 1650);
  assert.equal(r.sal, 15100);
});

test('gráfico: desenha as seis linhas e as dicas por mês', () => {
  const m = setup([t({ posted_on: '2026-10-05', flow: 'in', amount: 1000 }), t({ posted_on: '2026-11-05', flow: 'out', amount: -400 })]);
  m.BANK.month = '2026-11';
  const html = m.bankTrendChartHTML('pf', '2026-11');
  assert.equal((html.match(/class="tr-s tr-s-/g) || []).length, 6);
  assert.ok(html.includes('data-tip'));
});

test('dentista continua na família das terapias (tabela), mas sem cobrar reembolso', () => {
  const m = setup([]);
  assert.equal(m.bankFamily('Dentista'), 'dentista');
});

test('reembolso recebido ligado à linha: "a Pagar" vira Feito! com a data do extrato; Negado não muda', () => {
  const m = load(['js/config.js', 'js/store.js', 'js/domain.js', 'js/view-expenses.js', 'js/view-reimb.js', 'js/finance-bank.js'], ['BANK', 'db', 'bankMarcaReembolsadas', 'rbStatusId', 'rbName', 'ensureStatusKinds'],
    { ymd: (d) => d.toISOString().slice(0, 10), fmtMoney0: (v) => 'R$ ' + Math.round(v), esc: (s) => String(s), rbLabel: (x) => x, pfMonthLabel: (x) => x, ACTIONS: {}, CHANGES: {}, VIEWS: {}, S: {}, TABLE_DEFS: {}, toast() {}, render() {}, icon: () => '' });
  m.db.data = m.db.empty(); m.db.loaded = true; m.ensureStatusKinds();
  const a = m.db.insert('tempo_reimb_rows', { month: '2026-11', name: 'Claudiane', amount: 7020, refund_id: m.rbStatusId('reimb_refund', 'a Pagar') }, true);
  const b = m.db.insert('tempo_reimb_rows', { month: '2026-11', name: 'Patrícia', amount: 1050, refund_id: m.rbStatusId('reimb_refund', 'Negado') }, true);
  m.BANK.every = [{ id: 't1', flow: 'in', posted_on: '2026-11-30', amount: 8070 }];
  m.BANK.links = [{ txn_id: 't1', reimb_row_id: a.id }, { txn_id: 't1', reimb_row_id: b.id }];
  assert.equal(m.bankMarcaReembolsadas(), true);
  const ra = m.db.get('tempo_reimb_rows', a.id), rb = m.db.get('tempo_reimb_rows', b.id);
  assert.equal(m.rbName('reimb_refund', ra.refund_id), 'Feito!'); assert.equal(ra.refunded_on, '2026-11-30');
  assert.equal(m.rbName('reimb_refund', rb.refund_id), 'Negado'); assert.ok(!rb.refunded_on);
  assert.equal(m.bankMarcaReembolsadas(), false, 'não repete');
});

test('reembolso parcial segue à procura: vem o que faltava (ou o cheio) e a linha completa', async () => {
  const inserts = [];
  const m = load(['js/config.js', 'js/store.js', 'js/domain.js', 'js/view-expenses.js', 'js/view-reimb.js', 'js/finance-links.js', 'js/finance-bank.js'], ['BANK', 'db', 'bankAutoReimb', 'rbStatusId', 'rbName', 'ensureStatusKinds'],
    { ymd: (d) => d.toISOString().slice(0, 10), fmtMoney0: (v) => 'R$ ' + Math.round(v), esc: (s) => String(s), rbLabel: (x) => x, pfMonthLabel: (x) => x, fmtDate: (x) => x, ACTIONS: {}, CHANGES: {}, VIEWS: {}, S: {}, TABLE_DEFS: {}, toast() {}, render() {}, icon: () => '' });
  m.db.data = m.db.empty(); m.db.loaded = true; m.ensureStatusKinds();
  m.db.adapter.client = { from: () => ({ insert: async (rows) => { inserts.push(...rows); return {}; } }) };
  const p = m.rbStatusId('reimb_refund', 'Parcial (Errado)');
  const h = m.db.insert('tempo_reimb_rows', { month: '2026-11', name: 'Homero', amount: 1000, refund_id: p, note: 'x' }, true);
  m.db.setSetting('rbParcial', { [h.id]: 95.48 });
  m.BANK.links = [{ txn_id: 'velho', reimb_row_id: h.id }];
  m.BANK.every = [{ id: 'novo', flow: 'in', category: 'Reembolso Terapias', posted_on: '2026-12-10', amount: 904.52 }];
  assert.equal(await m.bankAutoReimb(), true);
  assert.deepEqual(inserts.map(x => x.reimb_row_id), [h.id]);
  const r = m.db.get('tempo_reimb_rows', h.id);
  assert.equal(m.rbName('reimb_refund', r.refund_id), 'Feito!'); assert.equal(r.refunded_on, '2026-12-10'); assert.ok(r.note.includes('veio o que faltava'));
  assert.ok(!m.db.setting('rbParcial', {})[h.id]);
});
