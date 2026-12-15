const test = require('node:test'), assert = require('node:assert');
const { parseFaturaNubank, parseNibo, parseHubFenix, juntarLinks } = require('../lib/email-links');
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
test('Hub Fênix: DAS com vencimento, valor e link', () => {
  const t = 'Protocolo PRT 2026/000007\nDocumentos DAS 11/2026 · vence 21/12/2026 · R$ 1.283,64\nOutro\nVer os documentos\n<https://sistema-fenix.onrender.com/pr/UarrnhnjTAtKZMn_Vsfj8GtoOORE5RIs>';
  assert.deepEqual(parseHubFenix(t), { link: 'https://sistema-fenix.onrender.com/pr/UarrnhnjTAtKZMn_Vsfj8GtoOORE5RIs', due: '2026-12-21', month: '2026-12', valor: 1283.64 });
  assert.equal(parseHubFenix('Seguem os documentos da folha'), null);
});
test('juntar links: acrescenta, não repete e não apaga', () => {
  const u = 'https://mail.google.com/mail/?authuser=a@b.c#all/1';
  assert.equal(juntarLinks('', [u]), 'LINK FATURA: ' + u);
  assert.equal(juntarLinks('Nota minha', [u]), 'Nota minha · LINK FATURA: ' + u);
  const once = juntarLinks('x', [u]);
  assert.equal(juntarLinks(once, [u]), once);
  assert.equal(juntarLinks('LINK FATURA: https://go.nibo.com.br/a', [u]), 'LINK FATURA: https://go.nibo.com.br/a · ' + u);
});

const { parsePagamentoNubank, casarFaturaCartao, aplicarPagamentos, COBRANCAS, parseCobranca, escolherDespesa } = require('../lib/email-links');
test('pagamento Nubank: lê o valor e o dia (Recife); outro texto não é adivinhado', () => {
  const t = 'Olá, Tulio. O pagamento de R$ 1.654,25 da sua fatura foi realizado com sucesso e o limite já está disponível.';
  assert.deepEqual(parsePagamentoNubank(t, Date.parse('2026-11-03T11:28:58Z')), { amount: 1654.25, paidOn: '2026-11-03' });
  assert.equal(parsePagamentoNubank('Transferência realizada com sucesso', Date.now()), null);
});
test('pagamento casa com a fatura de vencimento mais próximo (até 12 dias)', () => {
  const ds = [{ id: 'o', due_date: '2026-10-01' }, { id: 'n', due_date: '2026-11-01' }, { id: 'd', due_date: '2026-12-10' }, { id: 'x', due_date: '0020-01-10' }];
  assert.equal(casarFaturaCartao(ds, '2026-11-03').id, 'n');
  assert.equal(casarFaturaCartao(ds, '2026-12-09').id, 'd');
  assert.equal(casarFaturaCartao(ds, '2026-11-20'), null); // longe de tudo: não chuta
});
test('somar pagamentos: amount vazio recebe a soma e a note explica; repetir não muda nada', () => {
  const r = { amount: null, note: 'LINK FATURA: u', due_date: '2026-12-10' };
  const p = aplicarPagamentos(r, [{ amount: 1000 }, { amount: 654.25 }]);
  assert.equal(p.amount, 1654.25);
  assert.match(p.note, /^LINK FATURA: u · Valor soma os pagamentos da fatura lidos nos e-mails do Nubank \(R\$ 1\.000,00 \+ R\$ 654,25 = R\$ 1\.654,25\)$/);
  assert.equal(aplicarPagamentos({ ...r, ...p }, [{ amount: 1000 }, { amount: 654.25 }]), null);
  const q = aplicarPagamentos({ ...r, ...p }, [{ amount: 1000 }, { amount: 654.25 }, { amount: 100 }]);
  assert.equal(q.amount, 1754.25); assert.match(q.note, /LINK FATURA: u · Valor soma .* \+ R\$ 100,00 = R\$ 1\.754,25\)$/);
});
test('somar pagamentos: valor escrito à mão, editado depois ou menor nunca é sobrescrito', () => {
  assert.equal(aplicarPagamentos({ amount: '10590.23', note: 'Valor soma dois pagamentos da fatura em 03/11 (R$ 8.935,98 + R$ 1.654,25)' }, [{ amount: 1654.25 }]), null);
  const r = { amount: 1654.25, note: 'Valor é o pagamento da fatura lido no e-mail do Nubank (R$ 1.654,25)' };
  assert.equal(aplicarPagamentos({ ...r, amount: 2000 }, [{ amount: 1654.25 }, { amount: 5 }]), null);
  assert.equal(aplicarPagamentos(r, [{ amount: 100 }]), null);
  assert.equal(aplicarPagamentos(r, []), null);
});
test('cobranças: lê o vencimento só do e-mail certo', () => {
  const [claro, sul, escola] = COBRANCAS;
  assert.equal(parseCobranca(claro, 'Sua Fatura Digital Claro chegou', 'sua conta Claro com vencimento em 12/12/2026. Consulte'), '2026-12-12');
  assert.equal(parseCobranca(sul, '📬 Seu boleto SulAmérica Saúde Chegou!', 'vencimento para o dia 01/12/2026'), '2026-12-01');
  assert.equal(parseCobranca(sul, '📬 Seu boleto SulAmérica Saúde, vence hoje!', 'vencimento para o dia 01/12/2026'), null);
  assert.equal(parseCobranca(escola, '🚨Seu vencimento está próximo!🚨', 'com vencimento em *07/12/2026*. Abaixo'), '2026-12-07');
});
test('cobranças: despesa certa pelo vencimento; ambígua ou já com link fica de fora', () => {
  const [claro, , escola] = COBRANCAS;
  const cel = { id: 'a', due_date: '2026-12-10', note: '' }, chip = { id: 'b', due_date: '2026-12-12', note: '' };
  assert.equal(escolherDespesa(claro, [cel, chip], '2026-12-12').id, 'b');
  assert.equal(escolherDespesa(claro, [cel, chip], '2026-12-15'), null); // dois nomes e nenhuma data igual: não chuta
  assert.equal(escolherDespesa(escola, [{ id: 'e', due_date: '2026-12-05', note: '' }], '2026-12-07').id, 'e'); // nome único no mês
  assert.equal(escolherDespesa(escola, [{ id: 'e', due_date: '2026-12-05', note: 'LINK FATURA: x' }], '2026-12-07'), null);
});
