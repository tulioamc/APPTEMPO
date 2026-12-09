// V3.04.46: fatura do cartão em PDF → lançamentos (linhas como o pdf.js devolve).
const test = require('node:test'), assert = require('node:assert');
const { parseFaturaLinhas, semDuplicados } = require('../lib/fatura-pdf');
const linhas = [
  'FULANO', 'FATURA 10 JAN 2027 | EMISSÃO E ENVIO 03 JAN 2027',
  'Total a pagar | R$ 999,99',
  'Total de compras de todos os cartões, 03 DEZ a 03 JAN | R$ 160,00', 'IOF de compras internacionais | R$ 1,00', 'Outros lançamentos | R$ 50,00',
  'TRANSAÇÕES | DE 03 DEZ A 03 JAN', 'Tulio A M Couceiro | R$ 100,00',
  '28 DEZ | •••• 5036 | Mercado Bom | R$ 1.020,00', '28 DEZ | IOF de "Loja X" | R$ 1,50', '29 DEZ | IOF de volta de Loja X | −R$ 0,50',
  '02 JAN | •••• 9919 | Loja X | R$ 10,00', 'USD 5.00',
  'Compras de Alice P G | R$ 60,00', '30 DEZ | •••• 0295 | Farmácia | R$ 60,00',
  'Pagamentos e Financiamentos | -R$ 900,00', '03 DEZ | Pagamento em 03 DEZ | −R$ 900,00', '13 DEZ | Saque Exterior | R$ 50,00',
];
test('lê compras, IOF, estorno, cartão adicional e financiamento; pula o pagamento; ano da virada', () => {
  const r = parseFaturaLinhas(linhas);
  assert.equal(r.vencimento, '2027-01');
  assert.deepEqual(r.lancamentos.map(x => [x.posted_on, x.amount, x.memo]), [
    ['2026-12-28', -1020, 'Mercado Bom'], ['2026-12-28', -1.5, 'IOF de "Loja X"'], ['2026-12-29', 0.5, 'IOF de volta de Loja X'],
    ['2027-01-02', -10, 'Loja X'], ['2026-12-30', -60, 'Farmácia (Alice P G)'], ['2026-12-13', -50, 'Saque Exterior']]);
  assert.equal(r.total, 211); assert.equal(r.confere, false);   // a soma lida (1141) não bate com o resumo inventado
});
test('sem duplicar o que o OFX já trouxe (1 centavo de folga, até 2 dias), contando repetidos', () => {
  const l = [{ posted_on: '2026-11-15', amount: -10 }, { posted_on: '2026-11-15', amount: -10 }, { posted_on: '2026-11-12', amount: -0.07 }, { posted_on: '2026-11-20', amount: -5 }];
  const ex = [{ posted_on: '2026-11-14', amount: '-10' }, { posted_on: '2026-11-12', amount: -0.06 }, { posted_on: '2026-11-25', amount: -5 }];
  assert.deepEqual(semDuplicados(l, ex).map(x => x.posted_on), ['2026-11-15', '2026-11-20']);
});
test('resumo com "Outros lançamentos" negativo (estorno) também confere', () => {
  const r = parseFaturaLinhas(['FATURA 10 NOV 2026', 'Total de compras de todos os cartões, 03 OUT a 03 NOV | R$ 100,00', 'IOF de compras internacionais | R$ 0,00', 'Outros lançamentos | −R$ 30,00',
    '05 OUT | •••• 1111 | Loja | R$ 100,00', '06 OUT | Estorno de "Loja" | −R$ 30,00']);
  assert.equal(r.total, 70); assert.equal(r.lido, 70); assert.equal(r.confere, true);
});
