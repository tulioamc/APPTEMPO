// Fila de ajustes de 28/12 (V3.05.82): fim automático pelo começo e data com ano.
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');
const m = load(['js/store.js', 'js/colors.js', 'js/domain.js', 'js/ui.js', 'js/notices.js'], ['todoFimPeloComeco', 'dataCurtaHTML'], { VIEWS: {}, ACTIONS: {}, CHANGES: {}, S: {}, toast: () => {}, render: () => {} });

test('fim vai para 1h depois do começo quando não havia fim', () => {
  assert.equal(m.todoFimPeloComeco('13:20', ''), '14:20');
  assert.equal(m.todoFimPeloComeco('13:20', '16:00', { fimMeu: false }), '14:20');   // fim só de sugestão
  assert.equal(m.todoFimPeloComeco('13:20', '', { dur: 30 }), '13:50');
  assert.equal(m.todoFimPeloComeco('23:30', ''), '');
});
test('fim já colocado só muda se não for depois do começo', () => {
  assert.equal(m.todoFimPeloComeco('13:20', '15:00', { fimMeu: true }), '15:00');
  assert.equal(m.todoFimPeloComeco('13:20', '12:00', { fimMeu: true }), '14:20');
  assert.equal(m.todoFimPeloComeco('', '12:00', { fimMeu: true }), '12:00');
});
test('data de outro ano alarga o campo', () => {
  const y = new Date().getFullYear();
  assert.match(m.dataCurtaHTML(`${y + 1}-01-21`), /class="dcurta ano"/);
  assert.match(m.dataCurtaHTML(`${y}-06-21`), /class="dcurta"/);
});
test('anotação de reembolso: parágrafos na leitura, uma linha ao guardar', () => {
  const t = load(['js/table.js'], ['notaParagrafos', 'notaLinha'], { ACTIONS: {}, CHANGES: {}, S: {}, document: { addEventListener() {} } });
  const n = 'SR 1 - Req em 16/11 · Plano autorizou só R$ 119,34 · Falta o resto';
  assert.equal(t.notaParagrafos(n).split('\n\n').length, 3);
  assert.equal(t.notaLinha(t.notaParagrafos(n)), n);
});
test('deadline sem nome: Entrega 01, 02… segue o maior número usado', () => {
  const d = load(['js/store.js', 'js/domain.js'], ['db', 'entregaNomePadrao', 'projEntregasSalvar'], { VIEWS: {}, ACTIONS: {}, CHANGES: {}, S: {} });
  d.db.data = d.db.empty();
  assert.equal(d.entregaNomePadrao('p'), 'Entrega 01');
  d.projEntregasSalvar('p', [{ id: 'a', nome: 'ENTREGA 01' }, { id: 'b', nome: 'Envio V02' }]);
  assert.equal(d.entregaNomePadrao('p'), 'Entrega 02');
  d.projEntregasSalvar('p', [{ id: 'c', nome: 'Entrega 03' }]);
  assert.equal(d.entregaNomePadrao('p'), 'Entrega 04');
});
