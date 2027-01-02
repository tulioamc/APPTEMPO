// Conferência dos reembolsos (28/12): cada teste é um erro que já aconteceu, com nomes e valores inventados.
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');

function setup() {
  const ref = {}, avisos = [], perguntas = [];
  const m = load(['js/config.js', 'js/store.js', 'js/domain.js', 'js/view-expenses.js', 'js/view-reimb.js', 'js/reemb-confere.js', 'js/wa-nfse.js', 'js/despesa-parcelas.js', 'js/wa-tempo.js', 'js/finance-links.js', 'js/finance-bank.js'],
    ['BANK', 'db', 'bankAutoReimb', 'bankCombina', 'rbStatusId', 'rbName', 'ensureStatusKinds', 'tempoLigar', 'tempoReport', 'rbConferir', 'rbConfirmaPedido', 'rbMudaReq', 'rbMesOk', 'rbPrevisao', 'rbTempoMedio', 'rbNotaPedido', 'rbNotaResposta', 'rbNotaTexto', 'rbNotaHTML', 'rbMudaRefund'],
    { ymd: (d) => d.toISOString().slice(0, 10), fmtMoney: (v) => 'R$ ' + v, fmtMoney0: (v) => 'R$ ' + v, fmtDate: (x) => x, esc: (s) => String(s), ACTIONS: {}, CHANGES: {}, VIEWS: {}, S: {}, TABLE_DEFS: {}, toast() {}, render() {}, icon: () => '',
      addNotice(o) { if (!avisos.some(a => a.key === o.key)) avisos.push(o); }, confirmBox: async (o) => { perguntas.push(o); return ref.resposta; } });
  m.db.data = m.db.empty(); m.db.loaded = true; m.ensureStatusKinds();
  const inserts = []; m.db.adapter.client = { from: () => ({ insert: async (rows) => { inserts.push(...rows); return {}; } }) }; m.BANK.links = [];
  const add = (month, name, amount, { pay = 'Pago', req = 'a Fazer', ref: rf = 'Requisitar', ...o } = {}) => m.db.insert('tempo_reimb_rows', { month, name, amount, note: '', files: [], pay_id: m.rbStatusId('reimb_pay', pay), req_id: m.rbStatusId('reimb_req', req), refund_id: m.rbStatusId('reimb_refund', rf), ...o }, true);
  const ler = (r) => m.db.get('tempo_reimb_rows', r.id);
  const pix = (amount, posted_on = new Date().toISOString().slice(0, 10)) => { m.BANK.every = [{ id: 'pix', flow: 'in', category: 'Reembolso Terapias', posted_on, amount }]; };
  return { ...m, ref, avisos, perguntas, inserts, add, ler, pix };
}
const arq = (...t) => t.map(tipo => ({ tipo, path: '/p/' + tipo }));

test('protocolo não liga a terapia que ainda não estava paga, só porque o valor bate', () => {
  const t = setup(); const r = t.add('2026-12', 'A', 600, { pay: 'a Pagar' });
  const x = t.tempoLigar({ sr: '3000000001', valor: 600 }, '2026-12', null, '2026-12-13');
  assert.equal(x.ok, false); assert.match(x.motivo, /não estava paga/);
  assert.equal(t.ler(r).note, ''); assert.equal(t.rbName('reimb_req', t.ler(r).req_id), 'a Fazer');
});
test('vale a data do pedido que está no print, não o dia em que ele chegou', () => {
  const t = setup(); const r = t.add('2026-12', 'A', 600, { paid_on: '2026-12-10' });
  t.tempoReport({ id: 'x', contato: 'tempo', texto: 'Histórico\nSR 3000000001\nData da solicitação: 15/09/2026\nValor apresentado: R$ 600,00\nNegado', data: '2026-12-13' });
  assert.equal(t.ler(r).note, ''); assert.match(t.avisos[0].title, /não consegui ligar/);
});
test('protocolo mandado depois do dia 20 liga à terapia paga do mês, não à do mês seguinte', () => {
  const t = setup(); const dez = t.add('2026-12', 'A', 600, { paid_on: '2026-12-28' }), jan = t.add('2027-01', 'A', null, { pay: 'a Pagar', suggested_amount: 600 });
  assert.equal(t.tempoLigar({ sr: '3000000001', valor: 600 }, '2027-01', '/p/x.jpg', '2026-12-28').ym, '2026-12');
  assert.equal(t.ler(dez).req_on, '2026-12-28'); assert.equal(t.ler(jan).note, '');
});
test('duas terapias possíveis, ou um pedido com dois meses: avisa quais são e não escolhe', () => {
  const t = setup(); t.add('2026-12', 'A', 600); t.add('2026-12', 'B', 600);
  assert.match(t.tempoLigar({ sr: '3000000001', valor: 600 }, '2026-12', null, '2026-12-13').motivo, /mais de uma/);
  const u = setup(); u.add('2026-11', 'A', 600); u.add('2026-10', 'A', 500);
  assert.match(u.tempoLigar({ sr: '3000000001', valor: 1100 }, '2026-12', null, '2026-12-13').motivo, /a soma bate/);
});
test('número já anotado: volta para a mesma linha, sem reescrever a anotação', () => {
  const t = setup(); const nota = 'pago · Completado pelo pedido refeito 3000000001';
  const velha = t.add('2026-09', 'A', 600, { req: 'Feito', ref: 'Feito!', note: nota }), nova = t.add('2026-12', 'A', 600);
  assert.equal(t.tempoLigar({ sr: '3000000001', valor: 600 }, '2026-12', '/p/x.jpg', '2026-12-13').ym, '2026-09');
  assert.equal(t.ler(velha).note, nota); assert.equal(t.ler(velha).files.length, 1); assert.equal(t.ler(nova).note, '');
});
test('Pix: liga sozinho só quando uma única combinação de terapias pagas e pedidas fecha', async () => {
  const t = setup(), f = { req: 'Feito', ref: 'a Pagar' }, ym = new Date().toISOString().slice(0, 7);
  const a = t.add(ym, 'A', 1000, f); t.add(ym, 'B', 1000); t.add(ym, 'C', 1000, { pay: 'a Pagar', ref: 'a Pagar' }); t.add(ym, 'D', 1000, { req: 'Feito', ref: 'Negado' });
  t.pix(1000); assert.equal(await t.bankAutoReimb(), true);
  assert.equal(t.inserts.length, 1); assert.equal(t.inserts[0].reimb_row_id, a.id); assert.equal(t.avisos.length, 0);
  const u = setup(); u.add(ym, 'A', 1000, f); u.add(ym, 'B', 400, f); u.add(ym, 'C', 600, f);
  u.pix(1000); await u.bankAutoReimb(); await u.bankAutoReimb();
  assert.equal(u.inserts.length, 0); assert.equal(u.avisos.length, 1); assert.match(u.avisos[0].body, /Mais de uma/);
  const v = setup(); v.add(ym, 'A', 1000, f); v.pix(95.48); await v.bankAutoReimb();
  assert.equal(v.inserts.length, 0); assert.match(v.avisos[0].body, /pago a menos/);
});
test('Pix antigo sem par não gera aviso; pedido feito depois do Pix não conta', async () => {
  const t = setup(); t.add('2026-01', 'A', 1000, { req: 'Feito', ref: 'a Pagar', req_on: '2026-01-20' });
  t.pix(1000, '2026-01-10'); assert.equal(await t.bankAutoReimb(), false); assert.equal(t.avisos.length, 0);
});
test('conferência: aponta contradições e o que falta antes de pedir; linha certa não aparece', () => {
  const t = setup(), tipos = () => t.rbConferir('2026-12-28');
  t.add('2026-12', 'Certa', 100, { req: 'Feito', ref: 'a Pagar', paid_on: '2026-12-01', req_on: '2026-12-01', files: arq('nota', 'comprovante') });
  t.add('2027-01', 'Futura', null, { pay: 'a Pagar' });
  assert.equal(tipos().length, 0);
  t.add('2026-12', 'Cedo', 100, { req: 'Feito', ref: 'Negado', paid_on: '2026-12-28', req_on: '2026-12-11', files: arq('nota') });
  assert.equal(tipos().length, 1); assert.match(tipos()[0].txt, /antes do pagamento/);
  t.add('2026-11', 'AT', 900, { req: 'Feito', ref: 'Negado', files: arq('nota', 'ata') }); t.add('2026-12', 'AT', 800, { files: arq('nota', 'comprovante') });
  const at = tipos().find(x => x.tipo === 'pedir'); assert.match(at.txt, /falta a ata/); assert.match(at.txt, /negado/);
  t.add('2026-10', 'Sem', 100, { req: 'Feito', ref: 'Feito!' }); t.add('2027-01', 'Falta', 100, { req: 'Feito', ref: 'Feito!' });
  assert.ok(!tipos().some(x => x.tipo === 'guarda' && /Sem/.test(x.txt)), 'antes de 2027 não cobra arquivo'); assert.ok(tipos().some(x => x.tipo === 'guarda' && /Falta/.test(x.txt)));
  t.add('2026-12', 'X', 1, { req: 'Feito', ref: 'Negado', note: '3000000009', files: arq('nota') }); t.add('2026-09', 'X', 1, { req: 'Feito', ref: 'Feito!', note: '3000000009' });
  assert.ok(tipos().some(x => x.tipo === 'erro' && /3000000009/.test(x.txt)));
});
test('marcar como pedido com algo faltando pergunta antes', async () => {
  const t = setup(), r = t.add('2026-12', 'A', 100), feito = t.rbStatusId('reimb_req', 'Feito');
  t.ref.resposta = false; await t.rbConfirmaPedido(t.ler(r), t.rbMudaReq(r, feito)); assert.equal(t.rbName('reimb_req', t.ler(r).req_id), 'a Fazer');
  t.ref.resposta = true; await t.rbConfirmaPedido(t.ler(r), t.rbMudaReq(r, feito)); assert.equal(t.ler(r).req_id, feito); assert.equal(t.perguntas.length, 2);
});
test('Refazer: conta como pedido por fazer, pergunta ao virar Refeito e não casa com Pix', async () => {
  const t = setup(), ym = new Date().toISOString().slice(0, 7), r = t.add(ym, 'A', 100, { req: 'Refazer', ref: 'Negado', note: 'SR 3000000001 · Pedido 16/11 · NEGADO' });
  const l = t.rbConferir(); assert.equal(l.length, 1); assert.equal(l[0].tipo, 'pedir'); assert.match(l[0].txt, /refazer/);
  t.pix(100); assert.equal(await t.bankAutoReimb(), false);
  t.ref.resposta = false; await t.rbConfirmaPedido(t.ler(r), t.rbMudaReq(t.ler(r), t.rbStatusId('reimb_req', 'Feito'))); assert.equal(t.perguntas.length, 1); assert.equal(t.rbName('reimb_req', t.ler(r).req_id), 'Refazer');
  t.tempoLigar({ sr: '3000000001', valor: 100 }, ym, null, ym + '-28'); assert.equal(t.ler(r).note, 'SR 3000000001 · Pedido 16/11 · NEGADO');
  const x = t.tempoLigar({ sr: '3000000002', valor: 100 }, ym, null, ym + '-28'); assert.match(x.status, /^Refeito/); assert.equal(t.rbName('reimb_refund', t.ler(r).refund_id), 'a Pagar');
});
test('pago a menos e refeito: "a Pagar (refeito)" espera só o resto, sem virar Feito! pelo primeiro Pix', async () => {
  const t = setup(), rq = (n) => t.rbStatusId('reimb_req', n), ref = (r) => t.rbName('reimb_refund', t.ler(r).refund_id);
  const p = (m) => t.add(m, 'Y', 1000, { req: 'Feito', ref: 'Parcial (Errado)', note: '3000000010', files: arq('nota') }), a = p('2026-10'), b = p('2026-11');
  const junto = () => t.rbConferir('2026-12-28').some(x => /3000000010/.test(x.txt));
  assert.ok(junto());
  [a, b].forEach(r => t.db.update('tempo_reimb_rows', r.id, t.rbMudaReq(t.ler(r), rq('Refeito (Pagaram menos)')), true));
  assert.equal(ref(a), 'a Pagar (refeito)'); assert.ok(!junto(), 'um pedido só para os dois meses não é erro');
  t.db.setSetting('rbParcial', { [b.id]: 95.48 }); t.BANK.links = [{ txn_id: 'velho', reimb_row_id: b.id }];
  const hoje = new Date().toISOString().slice(0, 10), velho = { id: 'velho', flow: 'in', category: 'Reembolso Terapias', posted_on: hoje, amount: 95.48 };
  t.BANK.every = [velho]; await t.bankAutoReimb(); assert.equal(ref(b), 'a Pagar (refeito)');
  t.db.update('tempo_reimb_rows', b.id, { month: hoje.slice(0, 7) }, true); t.db.update('tempo_reimb_rows', a.id, { month: '2020-01' }, true);
  t.BANK.every = [velho, { ...velho, id: 'novo', amount: 904.52 }]; await t.bankAutoReimb(); assert.equal(ref(b), 'Feito!');
});
test('nomes curtos de "Refeito": renomeia no lugar e, se o antigo voltar, junta as linhas no novo', () => {
  const t = setup(), nomes = () => t.db.all('tempo_status_options').filter(s => s.kind === 'reimb_req' && /^Refeito/.test(s.name)).map(s => s.name).sort();
  const novo = t.db.get('tempo_status_options', t.rbStatusId('reimb_req', 'Refeito (Negado)')), r = t.add('2026-11', 'Z', 10, { req: 'Refeito (Negado)' });
  t.db.update('tempo_status_options', novo.id, { name: 'Refeito (Negado da primeira vez)' }, true); t.ensureStatusKinds();
  assert.equal(t.ler(r).req_id, novo.id); assert.deepEqual(nomes(), ['Refeito (Negado)', 'Refeito (Pagaram menos)']);
  const velho = t.db.insert('tempo_status_options', { kind: 'reimb_req', name: 'Refeito (Negado da primeira vez)', color: 'purple', category: 'open', order: 9 }, true);
  t.db.update('tempo_reimb_rows', r.id, { req_id: velho.id }, true); t.ensureStatusKinds();
  assert.equal(t.ler(r).req_id, novo.id); assert.equal(nomes().length, 2);
});
test('"Tudo ok": só mês que já passou, todo pago e todo reembolsado', () => {
  const t = setup(), a = t.add('2020-01', 'A', 100, { req: 'Feito', ref: 'Feito!' }); t.add('2020-01', 'B', null);
  assert.equal(t.rbMesOk('2020-01'), true); assert.equal(t.rbMesOk('2020-02'), false, 'mês vazio');
  t.db.update('tempo_reimb_rows', a.id, { refund_id: t.rbStatusId('reimb_refund', 'Negado') }, true); assert.equal(t.rbMesOk('2020-01'), false);
  t.add('2999-01', 'A', 100, { req: 'Feito', ref: 'Feito!' }); assert.equal(t.rbMesOk('2999-01'), false, 'mês que não passou');
});
test('previsão: média dos pedidos aceitos de primeira de cada terapia; negado e refeito não contam', () => {
  const t = setup(), pago = (nome, req_on, refunded_on, req = 'Feito') => t.add('2026-11', nome, 100, { req, ref: 'Feito!', req_on, refunded_on });
  pago('Claú', '2026-11-16', '2026-11-26'); pago('Clau', '2026-11-17', '2026-12-01'); pago('Clau', '2026-11-16', '2027-02-26', 'Refeito (Negado)'); pago('Clau', '2026-08-01', '2026-10-30');
  assert.deepEqual({ ...t.rbTempoMedio('clau') }, { dias: 12, n: 2 }); assert.equal(t.rbTempoMedio('Nova'), null);
  const nova = (nome, o) => t.rbPrevisao(t.add('2026-12', nome, 100, { req: 'Feito', ref: 'a Pagar', req_on: '2026-12-01', ...o }));
  assert.equal(nova('Clau').data, '2026-12-14', '13/12 é domingo: vai para a segunda');
  assert.equal(nova('Nova').data, '2026-12-15', 'sem medida: 10 dias úteis');
  assert.equal(nova('Clau', { note: 'Pgto previsto para 29/12' }).data, '2026-12-29'); assert.equal(nova('Clau', { req_on: '2026-12-28', note: 'previsto para 05/01' }).data, '2027-01-05');
});
test('anotação no padrão: pedidos em cima, histórico embaixo; um pedido só que deu certo fica só a SR', () => {
  const t = setup(), P = (nota, sr, dia, protocolo) => t.rbNotaPedido(nota, { sr, dia, protocolo });
  let n = P('', '3000000001', '2026-11-16'); assert.equal(n, 'SR 3000000001 (Pedido 01) - Req em 16/11\n\n16/11 - Pedido 01');
  assert.equal(P(n, '3000000001', '2026-11-16'), n, 'o mesmo número não entra duas vezes');
  assert.equal(t.rbNotaResposta(n, 'Feito', '2026-11-26', 'Reembolsado'), 'SR 3000000001');
  assert.equal(t.rbNotaResposta(n + '\nPaciente certo: X', 'Feito', '2026-11-26', 'Reembolsado'), 'SR 3000000001\n\nPaciente certo: X', 'o que você escreveu fica');
  n = t.rbNotaResposta(n, 'Negado') + '\nxx/12 - Pedido 01 - Negado (PDF)'; n = P(n, '3000000002', '2026-12-28', '00624620261228039601');
  const certo = 'SR 3000000001 (Pedido 01) - Req em 16/11 (Negado)\nSR 3000000002 (Pedido 02) - Req em 28/12\n\n16/11 - Pedido 01\nxx/12 - Pedido 01 - Negado (PDF)\n28/12 - Pedido 02 (1º pedido em 16/11) - Protocolo 00624620261228039601';
  assert.equal(n, certo); assert.equal(t.rbNotaTexto(certo.replace(/\n+/g, ' · ')), certo, 'juntado por uma versão antiga, volta aos dois blocos');
  assert.ok(t.rbNotaResposta(n, 'Feito', '2027-01-10', 'Reembolsado').endsWith('\n10/01 - Pedido 02 - Reembolsado'));
  assert.equal(P('minha observação · SR 3000000003 · Pedido 08/12', '3000000003', '2026-12-01'), 'SR 3000000003 (Pedido 01) - Req em 01/12\n\nminha observação\n01/12 - Pedido 01');
  const html = t.rbNotaHTML({ note: n, files: [{ tipo: 'negativa', path: '/p/Devolucao_3000000001.pdf' }] }); assert.match(html, /Pedido 01 - Negado <button[^>]+Devolucao_3000000001\.pdf/);
  const r = t.add('2026-12', 'A', 1, { req: 'Feito', ref: 'a Pagar', note: 'só um texto' }); assert.ok(!('note' in t.rbMudaRefund(t.ler(r), t.rbStatusId('reimb_refund', 'Negado'))), 'fora do padrão, não mexe');
});
