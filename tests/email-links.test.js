const test = require('node:test'), assert = require('node:assert');
const { parseFaturaNubank, parseNibo, juntarLinks } = require('../lib/email-links');
test('fatura Nubank: mês e vencimento vêm do texto', () => {
  const f = parseFaturaNubank('Sua fatura já está fechada, vence no dia *10 de dezembro* e você', Date.parse('2026-12-03T04:53:41Z'));
  assert.deepEqual(f, { due: '2026-12-10', month: '2026-12' });
  assert.equal(parseFaturaNubank('Extrato do mês', Date.now()), null);
});
test('fatura que fecha em dezembro e vence em janeiro cai no ano seguinte', () => {
  assert.equal(parseFaturaNubank('vence no dia *10 de janeiro*', Date.parse('2026-12-28T10:00:00Z')).month, '2027-01');
});
test('Nibo: só o DAS; devolve link e mês do vencimento', () => {
  const t = 'Documento DAS - DOCUMENTO DE ARRECADAÇÃO DO\nSIMPLES NACIONAL <https://go.nibo.com.br/37db12b3fd624e88a985bf6a1c6c0abb>\n10/2026 23/11/2026';
  assert.deepEqual(parseNibo(t), { link: 'https://go.nibo.com.br/37db12b3fd624e88a985bf6a1c6c0abb', due: '2026-11-23', month: '2026-11' });
  assert.equal(parseNibo('Como receber e consultar documentos'), null);
});
test('juntar links: acrescenta, não repete e não apaga', () => {
  const u = 'https://mail.google.com/mail/?authuser=a@b.c#all/1';
  assert.equal(juntarLinks('', [u]), 'LINK FATURA: ' + u);
  assert.equal(juntarLinks('Nota minha', [u]), 'Nota minha · LINK FATURA: ' + u);
  const once = juntarLinks('x', [u]);
  assert.equal(juntarLinks(once, [u]), once);
  assert.equal(juntarLinks('LINK FATURA: https://go.nibo.com.br/a', [u]), 'LINK FATURA: https://go.nibo.com.br/a · ' + u);
});
