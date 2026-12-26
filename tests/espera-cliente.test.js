// Tempo parado no cliente (V3.05.70): dias em Aprovação, aviso no limite, cobrança e média por cliente.
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');

const D = 864e5, ha = (d, h = 0) => new Date(Date.now() - d * D - h * 36e5).toISOString();
const setup = () => {
  const m = load(['js/store.js', 'js/domain.js', 'js/notices.js', 'js/espera-cliente.js'], ['db', 'aprovPeriodos', 'esperaAtual', 'esperaPorCliente', 'aprovacaoAvisos', 'cobrancaTexto', 'cobrancaRegistrar', 'ymd'],
    { ACTIONS: {}, CHANGES: {}, VIEWS: {}, S: {}, toast() {}, render() {}, icon: () => '', $: () => null, $$: () => [] });
  m.db.data = m.db.empty();
  m.db.data.tempo_status_options = [['ini', 'Iniciado', 'active'], ['ap', 'Aprovação', 'active'], ['ok', 'Concluído', 'done']].map(([id, name, category], order) => ({ id, name, category, order, kind: 'work' }));
  m.db.data.tempo_clients = [{ id: 'c1', name: 'Rápido' }, { id: 'c2', name: 'Lento' }];
  m.proj = (id, client_id, status_id, hist) => {
    m.db.data.tempo_projects.push({ id, name: 'P ' + id, client_id, status_id, updated_at: ha(0) });
    hist.forEach(([from, to, at], i) => m.db.data.tempo_status_history.push({ id: id + i, entity: 'project', entity_id: id, project_id: id, type: 'status', from, to, at }));
    return m.db.get('tempo_projects', id);
  };
  m.avisos = () => m.db.where('tempo_notices', n => n.kind === 'aprovacao');
  m.hoje = () => m.ymd(new Date());
  return m;
};

test('períodos: junta saída e volta em minutos, ignora clique errado e entrada sem registro', () => {
  const m = setup();
  const p = m.proj('a', 'c1', 'ok', [['ini', 'ap', ha(10)], ['ap', 'ok', ha(9, 1)], ['ok', 'ap', ha(9, 0.9)], ['ap', 'ok', ha(3)]]);
  const x = m.aprovPeriodos(p); assert.equal(x.length, 1); assert.equal(Math.round((new Date(x[0].b) - new Date(x[0].a)) / D), 7);
  assert.equal(m.aprovPeriodos(m.proj('b', 'c1', 'ok', [['ok', 'ap', ha(5, 0.01)], ['ap', 'ok', ha(5)]])).length, 0);
  assert.equal(m.aprovPeriodos(m.proj('c', 'c1', 'ok', [['ap', 'ok', ha(5)]])).length, 0);
  assert.equal(m.esperaAtual(p), null);
});

test('aviso só a partir do limite, uma vez; mudar o limite adianta', () => {
  const m = setup(); m.proj('a', 'c1', 'ap', [['ini', 'ap', ha(5)]]);
  m.aprovacaoAvisos(m.hoje()); assert.equal(m.avisos().length, 0);
  m.db.setSetting('aprovLimite', 5); m.aprovacaoAvisos(m.hoje()); m.aprovacaoAvisos(m.hoje()); assert.equal(m.avisos().length, 1);
});

test('cobrar: anota no histórico, tira o aviso, espera 7 dias e não zera a contagem', () => {
  const m = setup(); const p = m.proj('a', 'c1', 'ap', [['ini', 'ap', ha(8)]]);
  m.aprovacaoAvisos(m.hoje()); assert.equal(m.avisos()[0].status, 'pending');
  const antes = m.cobrancaTexto(m.esperaAtual(p)); m.cobrancaRegistrar(p);
  assert.equal(m.avisos()[0].status, 'accepted');
  const e = m.esperaAtual(p); assert.equal(e.dias, 8); assert.equal(e.cobrancas.length, 1); assert.notEqual(m.cobrancaTexto(e), antes);
  m.aprovacaoAvisos(m.hoje()); assert.equal(m.avisos().length, 1);
  m.aprovacaoAvisos(m.ymd(new Date(Date.now() + 7 * D))); assert.equal(m.avisos().length, 2);
});

test('clientes: quem demora mais primeiro, com a espera em aberto na conta', () => {
  const m = setup(); m.proj('a', 'c1', 'ok', [['ini', 'ap', ha(10)], ['ap', 'ok', ha(8)]]); m.proj('b', 'c2', 'ap', [['ini', 'ap', ha(12)]]);
  const r = m.esperaPorCliente(); assert.deepEqual([...r.map(x => x.c.name)], ['Lento', 'Rápido']);
  assert.equal(Math.round(r[0].media), 12); assert.equal(r[0].abertas, 1); assert.equal(Math.round(r[1].media), 2);
});
