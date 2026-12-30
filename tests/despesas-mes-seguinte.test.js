// Mês seguinte automático em Despesas: a partir do dia 20, recorrentes e parcelados (nomes e valores fictícios).
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');
const novo = () => {
  const m = load(['js/store.js', 'js/colors.js', 'js/domain.js', 'js/ui.js', 'js/table.js', 'js/notices.js', 'js/view-reimb.js', 'js/view-expenses.js'], ['db', 'exMesSeguinte', 'exNotaCopia', 'exIdFixo', 'noticeButtons'],
    { VIEWS: {}, ACTIONS: {}, CHANGES: {}, S: {}, toast() {}, render() {}, go() {} });
  m.db.data = m.db.empty(); m.db.loaded = true;
  m.add = (o) => m.db.insert('tempo_expenses', { kind: 'out', cat: 'PESSOAL/Moradia', note: '', amount: 100, status: o.kind === 'in' ? 'Recebido' : 'Pago', paid_on: `${o.month}-05`, due_date: `${o.month}-10`, inst_no: null, inst_total: null, order: 0, ...o }, true);
  m.mes = (ym) => m.db.all('tempo_expenses').filter(x => x.month === ym);
  m.um = (ym, nome) => m.mes(ym).find(x => x.name === nome);
  return m;
};
test('parcela 3/9 vira 4/9 com valor, mesmo dia, em aberto e sem comprovante, mesmo com o mês já começado por outra conta', () => {
  const m = novo();
  m.add({ month: '2026-12', kind: 'in', name: 'Acordo', cat: 'EMPRESA/Freelas', amount: 1000, inst_no: 3, inst_total: 9, note: 'LINK COMPROVANTE: /x/com~apple~CloudDocs/a.jpg' });
  m.add({ month: '2027-01', name: 'Imposto', cat: 'EMPRESA/Impostos', amount: null, amount_sug: 1, status: 'Não pago', paid_on: null });
  assert.equal(m.exMesSeguinte('2026-12-19'), false); assert.equal(m.mes('2027-01').length, 1, 'antes do dia 20 não cria');
  assert.equal(m.exMesSeguinte('2026-12-20'), true);
  const r = m.um('2027-01', 'Acordo');
  assert.deepEqual([r.inst_no, r.inst_total, r.amount, r.due_date, r.status, r.paid_on, r.note], [4, 9, 1000, '2027-01-10', 'Não recebido', null, '']);
});
test('valor igual ao mês anterior entra confirmado; valor que varia entra como sugestão', () => {
  const m = novo();
  ['2026-11', '2026-12'].forEach((month, i) => { m.add({ month, name: 'Fixa' }); m.add({ month, name: 'Variável', amount: 100 + i }); });
  m.exMesSeguinte('2026-12-30');
  assert.equal(m.um('2027-01', 'Fixa').amount, 100);
  const v = m.um('2027-01', 'Variável'); assert.equal(v.amount, null); assert.equal(v.amount_sug, 101);
});
test('não duplica, não copia avulso nem "Não teve", e a última parcela só avisa', () => {
  const m = novo();
  m.add({ month: '2026-11', name: 'Conta' }); m.add({ month: '2026-11', name: 'Pulada' });
  m.add({ month: '2026-12', name: 'Conta', due_date: null }); m.add({ month: '2026-12', name: 'Conta' });
  m.add({ month: '2026-12', name: 'Pulada', status: 'Não teve' });
  m.add({ month: '2026-12', name: 'Compra única' });
  m.add({ month: '2026-12', name: 'Chip', inst_no: 1, inst_total: 1 });
  m.add({ month: '2026-12', name: 'Sofá', inst_no: 9, inst_total: 9 });
  m.exMesSeguinte('2026-12-20');
  assert.deepEqual(m.mes('2027-01').map(x => x.name), ['Conta']);
  const av = m.db.all('tempo_notices');
  assert.equal(av.length, 2); assert.ok(av.some(n => /Última parcela: Sofá 9\/9/.test(n.title))); assert.ok(av.some(n => /criei 1 lançamento$/.test(n.title) && /Compra única/.test(n.body)));
  assert.match(m.noticeButtons(av[0]), /notice-ack[\s\S]*notice-open/);
  m.exMesSeguinte('2026-12-21'); assert.equal(m.mes('2027-01').length, 1); assert.equal(m.db.all('tempo_notices').length, 2, 'não avisa de novo');
});
test('apagado ou renomeado por ele não volta; lançamento novo no mês entra no dia seguinte', () => {
  const m = novo();
  ['2026-11', '2026-12'].forEach(month => { m.add({ month, name: 'A' }); m.add({ month, name: 'B' }); });
  m.add({ month: '2026-11', name: 'C' });
  m.exMesSeguinte('2026-12-20');
  m.db.remove('tempo_expenses', m.um('2027-01', 'A').id); m.db.update('tempo_expenses', m.um('2027-01', 'B').id, { name: 'B2' }, true);
  m.add({ month: '2026-12', name: 'C' });
  assert.equal(m.exMesSeguinte('2026-12-20'), false, 'uma vez por dia');
  m.exMesSeguinte('2026-12-21');
  assert.deepEqual(m.mes('2027-01').map(x => x.name).sort(), ['B2', 'C']);
  m.exMesSeguinte('2027-01-03'); assert.equal(m.mes('2027-01').length, 2, 'na virada também não volta');
});
test('app fechado do dia 20 ao fim do mês: completa ao abrir no mês novo', () => {
  const m = novo(); ['2026-11', '2026-12'].forEach(month => m.add({ month, name: 'A' }));
  m.add({ month: '2027-01', name: 'Imposto' });
  assert.equal(m.exMesSeguinte('2027-01-02'), true); assert.ok(m.um('2027-01', 'A'));
});
test('dia 31 vai para o último dia do mês e volta a ser 31 depois', () => {
  const m = novo(); ['2026-12', '2027-01'].forEach(month => m.add({ month, name: 'A', due_date: `${month}-31` }));
  m.exMesSeguinte('2027-01-20'); assert.equal(m.um('2027-02', 'A').due_date, '2027-02-28');
  m.exMesSeguinte('2027-02-20'); assert.equal(m.um('2027-03', 'A').due_date, '2027-03-31');
});
test('marca "Repete todo mês" vale mais que o histórico', () => {
  const m = novo(); ['2026-11', '2026-12'].forEach(month => m.add({ month, name: 'A' })); m.add({ month: '2026-12', name: 'Nova' });
  m.db.setSetting('exRepete', { 'out|a': false, 'out|nova': true });
  m.exMesSeguinte('2026-12-20'); assert.deepEqual(m.mes('2027-01').map(x => x.name), ['Nova']);
});
test('anotação: fica o texto, sai link, comprovante e data; id igual nos dois aparelhos', () => {
  const m = novo();
  assert.equal(m.exNotaCopia('Débito automático · LINK FATURA: https://a.b/c · https://x.y · Pix em 10/12/2026 (comprovante no grupo) · CÓDIGO: 1'), 'Débito automático · CÓDIGO: 1');
  assert.equal(m.exIdFixo('x|2027-01'), m.exIdFixo('x|2027-01')); assert.notEqual(m.exIdFixo('x|2027-01'), m.exIdFixo('x|2027-02'));
  assert.match(m.exIdFixo('x'), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/);
});
