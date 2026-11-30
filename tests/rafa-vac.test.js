// Vacinas do Rafa: cartão digital no mesmo layout do cartão físico.
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');
const setup = () => {
  const m = load(['js/store.js', 'js/colors.js', 'js/domain.js', 'js/ui.js', 'js/rafa-vac.js'], ['db', 'VIEWS', 'vacGravar', 'vacDados', 'VAC_COLS', 'VAC_BLOCOS', 'VAC_SEED'],
    { VIEWS: {}, ACTIONS: {}, CHANGES: {}, S: {}, toast() {}, render() {}, go() {} });
  m.db.data = m.db.empty(); m.db.loaded = true; return m;
};
test('abre com o banco vazio e mostra a transcrição do cartão', () => {
  const m = setup(); const h = m.VIEWS.rafavac().html;
  ['Calendário da Criança e Adolescente', 'Situações Especiais', '10/05/2013', 'Nimenrix', 'Bexsero', 'Febre Amarela', '28/11/2026'].forEach(t => assert.ok(h.includes(t), t));
});
test('mesmas posições do cartão: BCG só na 1ª dose e caixas em branco continuam em branco', () => {
  const m = setup(); const d = m.vacDados();
  assert.equal(d['cal|bcg|0'].v, 'BCG'); assert.equal(d['cal|bcg|1'], undefined);
  assert.equal(d['cal|polio|4'].v, 'Tetraxim'); assert.equal(d['cal|hib|4'], undefined);
  assert.equal(m.VAC_COLS.length, 16); assert.equal(m.VAC_BLOCOS.length, 5);
});
test('editar uma caixa salva o cartão inteiro; limpar deixa em branco', () => {
  const m = setup();
  m.vacGravar('cal|bcg|1', { d: '01/01/2030', v: 'Teste' });
  const d = m.vacDados(); assert.equal(d['cal|bcg|1'].v, 'Teste'); assert.equal(d['cal|bcg|0'].v, 'BCG');
  m.vacGravar('cal|bcg|1', {}); assert.equal(m.vacDados()['cal|bcg|1'], undefined);
});
test('mexer numa caixa incerta tira a marca de incerteza', () => {
  const m = setup(); assert.ok(m.vacDados()['cal|hpv|0'].inc);
  m.vacGravar('cal|hpv|0', { d: '28/04/2023', v: 'HPV' }); assert.ok(!m.vacDados()['cal|hpv|0'].inc);
});
test('cartões avulsos aparecem ao final da tela', () => {
  const m = setup(); const h = m.VIEWS.rafavac().html;
  const i = h.indexOf('Cartões avulsos'); assert.ok(i > h.indexOf('Situações Especiais'));
  ['Coronavac', 'Pfizer pediátrica', 'VOP', '02/04/2026'].forEach(t => assert.ok(h.slice(i).includes(t), t));
});
