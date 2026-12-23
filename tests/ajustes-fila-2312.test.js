// Fila de ajustes de 23/12: prazo do projeto × último deadline, data no nome do deadline, ajustes livres, itens iguais no Calendário.
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');
const setup = () => {
  const m = load(['js/store.js', 'js/colors.js', 'js/domain.js', 'js/ui.js', 'js/notices.js', 'js/plano-seguro.js', 'js/planejamento.js', 'js/plano-extras.js', 'js/view-rafa.js', 'js/tarefas-prazo.js'],
    ['db', 'changeDeadline', 'projEntregas', 'projEntregasSalvar', 'projPrazoSincronizar', 'projPrazoNaLista', 'entregaLer', 'ajustesLivres', 'planoJuntaRafa', 'planoMesmaCoisa', 'ymd'], { VIEWS: {}, ACTIONS: {}, CHANGES: {}, S: {}, toast: () => {}, render: () => {}, statusCat: (id) => String(id || '').replace(/^s-/, '') || undefined });
  m.db.data = m.db.empty(); m.db.loaded = true;
  m.db.data.tempo_status_options = ['todo', 'active', 'done', 'cancelled'].map(c => ({ id: 's-' + c, kind: 'work', category: c, name: c }));
  return m;
};
const tarefa = (id, order) => ({ id, project_id: 'p', parent_id: null, name: id, status_id: 's-todo', depends_on: [], order });

test('mudar o prazo do projeto muda o último deadline da lista e não volta', () => {
  const m = setup();
  m.db.data.tempo_projects = [{ id: 'p', name: 'P', status_id: 's-active', deadline: '2026-12-17', deadline_time: '19:00' }];
  m.db.data.tempo_tasks = [tarefa('t1', 0)];
  m.projEntregasSalvar('p', [{ id: 'e1', nome: 'Entrega', dia: '2026-12-17', hora: '19:00', depois: 't1' }]);
  m.changeDeadline(m.db.get('tempo_projects', 'p'), '2026-12-22', '');
  assert.equal(m.projEntregas('p')[0].dia, '2026-12-22'); assert.equal(m.projEntregas('p')[0].hora, '19:00');
  assert.equal(m.projPrazoSincronizar('p'), false);
  assert.equal(m.db.get('tempo_projects', 'p').deadline, '2026-12-22');
});
test('com tarefa depois do último deadline, o prazo novo vira um deadline no fim', () => {
  const m = setup();
  m.db.data.tempo_projects = [{ id: 'p', name: 'P', status_id: 's-active', deadline: null }];
  m.db.data.tempo_tasks = [tarefa('t1', 0), tarefa('t2', 1)];
  m.projEntregasSalvar('p', [{ id: 'e1', nome: 'Entrega', dia: '2026-12-10', hora: '19:00', depois: 't1' }]);
  m.changeDeadline(m.db.get('tempo_projects', 'p'), '2026-12-22', '');
  assert.equal(m.projEntregas('p').length, 2); assert.equal(m.projEntregas('p')[1].depois, 't2'); assert.equal(m.projEntregas('p')[0].dia, '2026-12-10');
  m.projPrazoSincronizar('p'); assert.equal(m.db.get('tempo_projects', 'p').deadline, '2026-12-22');
  m.changeDeadline(m.db.get('tempo_projects', 'p'), null, ''); m.projPrazoSincronizar('p');
  assert.equal(m.db.get('tempo_projects', 'p').deadline, null);
});
test('projeto sem deadlines na lista não ganha nenhum', () => {
  const m = setup(); m.db.data.tempo_projects = [{ id: 'p', name: 'P', deadline: null }]; m.db.data.tempo_tasks = [tarefa('t1', 0)];
  m.changeDeadline(m.db.get('tempo_projects', 'p'), '2026-12-22', ''); assert.equal(m.projEntregas('p').length, 0);
});
test('deadline: data e hora saem do nome', () => {
  const m = setup(); const hoje = m.ymd(new Date());
  const a = m.entregaLer('Entre Ajustes Post Fim do Ano hoje 19h');
  assert.equal(a.nome, 'Entre Ajustes Post Fim do Ano'); assert.equal(a.dia, hoje); assert.equal(a.hora, '19:00');
  const b = m.entregaLer('Entrega final 18h30'); assert.equal(b.nome, 'Entrega final'); assert.equal(b.dia, null); assert.equal(b.hora, '18:30');
  const c = m.entregaLer('KV amanhã'); assert.equal(c.nome, 'KV'); assert.ok(c.dia > hoje); assert.equal(c.hora, null);
  const d = m.entregaLer('ENTREGA 02'); assert.equal(d.nome, 'ENTREGA 02'); assert.equal(d.dia, null);
});
test('ajustes livres: só a agência escolhida, até desligar', () => {
  const m = setup();
  m.db.data.tempo_agencies = [{ id: 'a', name: 'BRENDA' }, { id: 'b', name: 'Outra' }]; m.db.data.tempo_clients = [{ id: 'c', name: 'Loja', agency_id: 'a' }, { id: 'd', name: 'Outro', agency_id: 'b' }];
  assert.equal(m.ajustesLivres({ client_id: 'c' }), true); assert.equal(m.ajustesLivres({ client_id: 'd' }), false);
  m.db.setSetting('ajustesLivres', { ate: null }); assert.equal(m.ajustesLivres({ client_id: 'c' }), false);
});
test('compromisso igual do Rafa e da agenda vira um bloco só', () => {
  const m = setup();
  const fixo = { k: 'fixo', a: 14, b: 15, n: 'Rafa: Fulana AEE', m: { rafaCal: true } };
  const todo = { k: 'todo', a: 14, b: 15, e: { titulo: 'Reunião com Fulana AEE' } };
  const r = m.planoJuntaRafa([fixo, todo]); assert.equal(r.length, 1); assert.equal(r[0]._rafa, true);
  assert.equal(m.planoJuntaRafa([fixo, { k: 'todo', a: 14, b: 15, e: { titulo: 'Ligar para o banco' } }]).length, 2);
  assert.equal(m.planoJuntaRafa([fixo, { k: 'todo', a: 16, b: 17, e: { titulo: 'Reunião com Fulana AEE' } }]).length, 2);
});
