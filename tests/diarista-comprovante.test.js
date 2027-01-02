// Comprovante de Pix da Genier no grupo "tempo": liga à despesa Diarista, confere o valor e marca como Pago.
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');
const novo = (linhas) => {
  const m = load(['js/store.js', 'js/domain.js', 'js/wa-nfse.js', 'js/despesa-parcelas.js', 'js/wa-tempo.js'], ['db', 'tempoComprovanteReport', 'tempoPagamentoDe'], { ACTIONS: {}, CHANGES: {}, addNotice: (n) => { (novo.avisos = novo.avisos || []).push(n); }, fmtMoney: (v) => 'R$ ' + v, fmtDate: (d) => d });
  m.db.data = m.db.empty(); m.db.data.tempo_expenses = linhas; m.db.data.tempo_notices = [];
  return m;
};
const it = { id: 'c1', data: '2026-12-06', arquivo: '/icloud/_FINANCEIRO/PF/COMPROVANTES/2026_12/Diarista_2026_12_Comprovante.png', texto: 'Comprovante Pix Valor R$ 800,00 Data 06/12/2026 Para Genier da Silva Bezerra' };

test('reconhece a Genier no texto do comprovante', () => {
  const m = novo([]);
  assert.ok(m.tempoPagamentoDe(it.texto));
  assert.equal(m.tempoPagamentoDe('Para Outra Pessoa'), null);
});
test('valor igual: marca a Diarista como Pago e guarda o link', () => {
  const m = novo([{ id: 'd1', month: '2026-12', kind: 'out', name: 'Diarista', amount: 800, status: 'Não pago', note: '' }]);
  m.tempoComprovanteReport(it, m.tempoPagamentoDe(it.texto));
  const r = m.db.data.tempo_expenses[0];
  assert.equal(r.status, 'Pago'); assert.equal(r.paid_on, '2026-12-06'); assert.ok(r.note.includes('LINK COMPROVANTE: ' + it.arquivo));
});
test('valor diferente: não marca, só pergunta', () => {
  const m = novo([{ id: 'd1', month: '2026-12', kind: 'out', name: 'Diarista', amount: 640, status: 'Não pago', note: '' }]);
  m.tempoComprovanteReport(it, m.tempoPagamentoDe(it.texto));
  assert.equal(m.db.data.tempo_expenses[0].status, 'Não pago');
});
test('Fênix e escola: reconhece o destinatário e marca pela data do comprovante', () => {
  const m = novo([{ id: 'f1', month: '2026-12', kind: 'out', name: 'Fenix', amount: null, status: 'Não pago', note: '' }]);
  const t = { ...it, texto: 'Comprovante Pix Valor R$ 214,00 Data 08/12/2026 Para Fenix Innovation Ltda' };
  assert.equal(m.tempoPagamentoDe(t.texto).rotulo, 'Fênix');
  m.tempoComprovanteReport(t, m.tempoPagamentoDe(t.texto));
  const r = m.db.data.tempo_expenses[0];
  assert.equal(r.status, 'Pago'); assert.equal(r.paid_on, '2026-12-08'); assert.equal(r.amount, 214);
});
test('destinatário desconhecido: liga pelo valor quando só uma despesa bate', () => {
  const m = novo([{ id: 'e1', month: '2026-12', kind: 'out', name: 'Escola Rafa + Taxa', amount: 2588, status: 'Não pago', note: '' }, { id: 'e2', month: '2026-12', kind: 'out', name: 'Luz', amount: 100, status: 'Não pago', note: '' }]);
  const t = 'Pix enviado R$ 2.588,00 em 05/12/2026 para Fulano XYZ';
  const cfg = m.tempoPagamentoDe(t); assert.equal(cfg.rotulo, 'Escola Rafa + Taxa');
  m.tempoComprovanteReport({ ...it, texto: t }, cfg);
  assert.equal(m.db.data.tempo_expenses[0].status, 'Pago');
});
test('comprovante do Nubank: data por extenso e destinatário PJBank (Fênix)', () => {
  const m = novo([{ id: 'f1', month: '2026-12', kind: 'out', name: 'Fenix', amount: null, status: 'Não pago', note: '' }]);
  const t = { ...it, texto: 'Comprovante de pagamento 06 DEZ 2026 - 23:47:04 Valor R$ 214,00 Pix Nome PJBANK PAGAMENTOS S.A.' };
  m.tempoComprovanteReport(t, m.tempoPagamentoDe(t.texto));
  const r = m.db.data.tempo_expenses[0];
  assert.equal(r.status, 'Pago'); assert.equal(r.paid_on, '2026-12-06');
});
test('duas faturas Claro: cada comprovante cai na despesa de mesmo valor, mesmo já paga', () => {
  const m = novo([{ id: 'c1', month: '2026-12', kind: 'out', name: 'Claro (celular e Internet)', amount: 340.53, status: 'Pago', paid_on: '2026-12-06', note: '' }, { id: 'c2', month: '2026-12', kind: 'out', name: 'Claro (chip da viagem)', amount: 301.4, status: 'Pago', paid_on: '2026-12-06', note: '' }]);
  const t = { ...it, texto: '06 DEZ 2026 - 23:55:05 Valor R$ 301,40 Pix CLARO S A' };
  assert.equal(m.tempoPagamentoDe(t.texto).rotulo, 'Claro (chip da viagem)');
  m.tempoComprovanteReport(t, m.tempoPagamentoDe(t.texto));
  assert.ok(m.db.data.tempo_expenses[1].note.includes('LINK COMPROVANTE'));
  assert.equal(m.db.data.tempo_expenses[0].note, '');
});
