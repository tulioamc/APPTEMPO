// Grupo "tempo" do WhatsApp: protocolos de reembolso ligam à linha do mês pelo valor (1/12).
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');

function setup() {
  const ref = {};
  const m = load(['js/store.js', 'js/domain.js', 'js/view-reimb.js', 'js/wa-nfse.js', 'js/despesa-parcelas.js', 'js/wa-tempo.js'],
    ['db', 'rbStatusId', 'rbName', 'tempoProtocolos', 'tempoLigar', 'tempoReport', 'DEFAULT_STATUS'],
    { ACTIONS: {}, CHANGES: {}, VIEWS: {}, S: {}, TABLE_DEFS: {}, toast() {}, render() {}, icon: () => '', esc: (s) => String(s), fmtMoney: (v) => 'R$ ' + v,
      addNotice(o) { return ref.db.insert('tempo_notices', { status: 'pending', data: {}, ...o }, true); }, decideNotice() {} });
  const { db } = m; ref.db = db; db.data = db.empty(); db.loaded = true;
  Object.entries(m.DEFAULT_STATUS).forEach(([kind, list]) => list.forEach(([name, color], i) => db.insert('tempo_status_options', { kind, name, color, order: i }, true)));
  return m;
}
const UNICO = 'Solicitação recebida!\nN° Solicitação\n3178119956\nProtocolo\n00624620261201048290\nBeneficiário\nRAFAEL\nValor (R$)\n1.960,00\nDocumentos\n5 anexos';
const HIST = 'Histórico\nSR 3178119505\nExames e outras terapias\nData da solicitação: 01/12/2026\nValor apresentado: R$ 1500,00\nEm análise\nSR 3178119956\nValor apresentado: R$ 1960,00\nEm análise\nSR 3178028744\nExames';

test('lê o print de "Solicitação recebida" e o do Histórico', () => {
  const t = setup();
  assert.deepEqual(JSON.parse(JSON.stringify(t.tempoProtocolos(UNICO))), [{ sr: '3178119956', valor: 1960, protocolo: '00624620261201048290' }]);
  const h = t.tempoProtocolos(HIST);
  assert.equal(h.length, 2); assert.equal(h[0].sr, '3178119505'); assert.equal(h[0].valor, 1500); assert.equal(h[1].valor, 1960);
  assert.equal(t.tempoProtocolos('uma foto qualquer').length, 0);
});

test('liga pelo valor, põe SR e protocolo na nota e marca o requerimento como Feito', () => {
  const t = setup();
  const novo = (name, amount) => t.db.insert('tempo_reimb_rows', { month: '2026-12', name, amount, note: '', req_id: t.rbStatusId('reimb_req', 'a Fazer') }, true);
  const aloma = novo('Aloma', 1960); novo('Raquel', 1500);
  t.tempoReport({ id: 'x', contato: 'tempo', tipo: 'tempo', texto: UNICO, data: '2026-12-01', arquivo: '/p/Protocolo_3178119956.jpg' });
  const r = t.db.get('tempo_reimb_rows', aloma.id);
  assert.equal(r.note, 'SR 3178119956 (Pedido 01) - Req em 01/12\n\n01/12 - Pedido 01 - Protocolo 00624620261201048290');
  assert.equal(t.rbName('reimb_req', r.req_id), 'Feito'); assert.equal(r.req_on, '2026-12-01');
  assert.equal(r.files[0].tipo, 'protocolo');
  // de novo: não duplica
  t.tempoReport({ id: 'x', contato: 'tempo', tipo: 'tempo', texto: UNICO, data: '2026-12-01', arquivo: '/p/Protocolo_3178119956.jpg' });
  assert.equal(t.db.get('tempo_reimb_rows', aloma.id).note.split('3178119956').length, 2);
});

test('mesmo valor negado no mês anterior: requerimento vira Refeito', () => {
  const t = setup();
  t.db.insert('tempo_reimb_rows', { month: '2026-11', name: 'Patrícia', amount: 1050, note: '3176540136 - NEGADO: prestador sem CNES', refunded_on: null }, true);
  const r = t.db.insert('tempo_reimb_rows', { month: '2026-12', name: 'Patrícia', amount: 1050, note: '', req_id: t.rbStatusId('reimb_req', 'a Fazer') }, true);
  t.tempoLigar({ sr: '3178000001', valor: 1050, protocolo: null }, '2026-12', null, '2026-12-01');
  assert.equal(t.rbName('reimb_req', t.db.get('tempo_reimb_rows', r.id).req_id), 'Refeito (Negado)');
});

test('sem linha com o valor: avisa em vez de chutar', () => {
  const t = setup();
  const r = t.tempoLigar({ sr: '3178000002', valor: 777, protocolo: null }, '2026-12', null, '2026-12-01');
  assert.equal(r.ok, false);
});

test('comprovante de Pix do aluguel (Hudson) marca a linha "Aluguel" do mês como Paga, mesmo sem valor lançado', () => {
  const t = setup();
  const r = t.db.insert('tempo_expenses', { kind: 'out', name: 'Aluguel', month: '2026-12', amount: null, status: 'Não pago', note: '', due_date: '2026-12-10' }, true);
  t.tempoReport({ id: 'h1', contato: 'tempo', tipo: 'tempo', texto: 'Comprovante de Pix\nValor R$ 3.900,00\nPara Hudson Silva\n10 DEZ 2026 - 09:12:00', data: '2026-12-10', arquivo: '/p/Comprovante_Aluguel.jpg' });
  const x = t.db.get('tempo_expenses', r.id);
  assert.equal(x.status, 'Pago'); assert.equal(Number(x.amount), 3900); assert.ok(String(x.note).includes('LINK COMPROVANTE: /p/Comprovante_Aluguel.jpg'));
});
