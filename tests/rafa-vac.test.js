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
  const m = setup(); m.db.setSetting('rafaVacLayout', 'fisico'); const h = m.VIEWS.rafavac().html;
  const i = h.indexOf('<h3>Cartões avulsos</h3>'); assert.ok(i > h.indexOf('Situações Especiais'));
  ['Coronavac', 'Pfizer pediátrica', 'VOP', '02/04/2026'].forEach(t => assert.ok(h.slice(i).includes(t), t));
});
test('vacina fora do lugar ou fora de ordem fica sinalizada e aparece nos avulsos', () => {
  const m = setup(); const x = load(['js/store.js', 'js/colors.js', 'js/domain.js', 'js/ui.js', 'js/rafa-vac.js'], ['db', 'vacDados', 'vacAnalise', 'vacBate'], { VIEWS: {}, ACTIONS: {}, CHANGES: {}, S: {}, toast() {}, render() {}, go() {} });
  x.db.data = x.db.empty(); x.db.loaded = true;
  const { flags, grupos } = x.vacAnalise(x.vacDados());
  assert.equal(flags['cal|hpv|4'].tipo, 'lugar');                 // COVID escrita na coluna do HPV
  assert.equal(flags['cal|tet|3'].tipo, 'lugar'); assert.equal(flags['cal|tet|4'].tipo, 'lugar');   // gripe na coluna do tétano
  assert.ok(/Fora do lugar/.test(flags['cal|mq|3'].motivo) && /Fora de ordem/.test(flags['cal|mq|3'].motivo));   // dengue na coluna do meningo, antes da data anterior
  assert.equal(flags['cal|gripe|1'], undefined); assert.equal(flags['cal|camp|0'], undefined);   // gripe e campanhas no lugar certo não esmaecem
  assert.deepEqual(grupos.map(g => g.id), ['covid', 'gripe', 'dengue', 'outras']);
  const datas = (g) => g.itens.map(e => e.d.split('/').reverse().join(''));
  grupos.forEach(g => assert.deepEqual(datas(g), [...datas(g)].sort()));
  assert.ok(grupos[0].itens.some(e => e.d === '28/11/2026'));    // a covid do HPV está junto das outras covid
  assert.equal(grupos[1].itens.filter(e => e.d === '24/04/2015').length, 1);   // gripe de 2015 não repete
  assert.ok(grupos[1].itens.some(e => e.d === '07/05/2018') && grupos[1].itens.some(e => e.d === '29/07/2025'));
  assert.deepEqual(grupos[2].itens.map(e => e.d), ['20/04/2024', '29/07/2025']);   // as dengues juntas
  const an = x.vacAnalise(x.vacDados());
  assert.ok(an.links['cal|gripe|1'] && an.links['cal|camp|0'] && an.links['cal|camp|3']);   // gripe e dengue no lugar certo também levam aos avulsos
  assert.equal(an.links['cal|bcg|0'], undefined);
});
test('busca por nome, doença ou data', () => {
  const x = load(['js/store.js', 'js/colors.js', 'js/domain.js', 'js/ui.js', 'js/rafa-vac.js'], ['vacBate'], { VIEWS: {}, ACTIONS: {}, CHANGES: {}, S: {}, toast() {}, render() {}, go() {} });
  assert.ok(x.vacBate('influenza', 'Gripe 2024 gripe influenza')); assert.ok(x.vacBate('04/2024', '20/04/2024 Dengue'));
  assert.ok(!x.vacBate('covid', 'Gripe 24/04/2015')); assert.ok(x.vacBate('', 'qualquer')); assert.ok(x.vacBate('DENGUE', 'Dengue'));
});
test('a tela abre com busca e destaca o que combina', () => {
  const m = setup(); m.db.setSetting('rafaVacLayout', 'fisico'); const h = m.VIEWS.rafavac().html;
  assert.ok(h.includes('data-input="vac-busca"')); assert.ok(h.includes('vc-fora')); assert.ok(h.includes('COVID-19'));
});
test('layout correto: covid, gripe e pólio avulsa nas colunas próprias, sem avulsos embaixo', () => {
  const m = setup(); m.db.setSetting('rafaVacLayout', 'correto');
  const h = m.VIEWS.rafavac().html;
  assert.ok(!h.includes('<h3>Cartões avulsos</h3>') && !h.includes('<h3>Situações Especiais</h3>'));
  assert.ok(h.includes('Meningo B') && h.includes('Bexsero'), 'situações especiais na mesma tabela');
  ['COVID-19', 'Coronavac', '06/02/2022', '22/04/2023', '18/08/2015', '02/04/2026', '24/04/2015'].forEach(t => assert.ok(h.includes(t), t));
  assert.ok(h.includes('Registro 6'), 'VOP avulsa na linha 6 da coluna de pólio');
  assert.ok(h.indexOf('24/04/2015') < h.indexOf('02/04/2026'), 'gripe em ordem de data');
  assert.ok(h.includes('Febre Tifóide') && h.includes('28/11/2026'), 'febre amarela e tifóide com coluna própria');
  m.db.setSetting('rafaVacLayout', 'fisico');
  assert.ok(m.VIEWS.rafavac().html.includes('<h3>Cartões avulsos</h3>'));
});
test('anotação a lápis do cartão aparece na caixa e some ao apagar', () => {
  const m = setup(); let h = m.VIEWS.rafavac().html;
  assert.ok(h.includes('15 a 16 anos') && !h.includes('>6 meses<'));
  m.vacGravar('cal|var|2', { lapis: '4 anos' }); assert.equal(m.vacDados()['cal|var|2'].lapis, '4 anos');
});
test('avisos de próxima dose: gripe do ano e dTpa aos 15 anos, sem repetir', () => {
  const m = load(['js/store.js', 'js/colors.js', 'js/domain.js', 'js/ui.js', 'js/rafa-vac.js'], ['db', 'vacinaAvisos'],
    { VIEWS: {}, ACTIONS: {}, CHANGES: {}, S: {}, toast() {}, render() {}, go() {}, addNotice(o) { (m_.n ||= []).push(o); }, rcFicha: () => [{ k: 'Nascimento', v: '10/05/2013' }] });
  const m_ = global.m_ = {}; m.db.data = m.db.empty(); m.db.loaded = true;
  m.vacinaAvisos('2027-04-02'); assert.ok(m_.n.some(n => n.key === 'vacgripe:2027'));
  assert.ok(!m_.n.some(n => n.key === 'vacdtpa'));
  m_.n = []; m.vacinaAvisos('2026-12-01'); assert.ok(!m_.n.some(n => n.key === 'vacgripe:2026'), 'gripe de 2026 já tomada');
  m_.n = []; m.vacinaAvisos('2028-05-11'); assert.ok(m_.n.some(n => n.key === 'vacdtpa'));
});

test('layout correto é o padrão: gripe, covid e dengue nas primeiras colunas e caixas em dia verdinhas', () => {
  const m = setup(); const h = m.VIEWS.rafavac().html;
  assert.ok(h.includes('vc-ok'));
  const i = (t) => h.indexOf('<span>' + t + '</span>');
  assert.ok(i('Gripe') < i('COVID-19') && i('COVID-19') < i('Dengue') && i('Dengue') < i('BCG'));
});
