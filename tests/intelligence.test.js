// Tempo Intelligence: consultas que a IA pode pedir e o ciclo de conversa (com a IA simulada).
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');
function setup(extra = {}) {
  const m = load(['js/store.js', 'js/domain.js', 'js/intelligence.js'], ['db', 'iaExecutar', 'iaPerguntar', 'iaMd', 'IA', 'VIEWS', 'iaConvs', 'IA_TOOLS'],
    { ACTIONS: {}, CHANGES: {}, VIEWS: {}, S: {}, toast() {}, render() {}, icon: () => '', confirmBox: async () => true,
      statusCat: (id) => m.db.get('tempo_status_options', id)?.category, bankToken: async () => 'tk', ...extra });
  m.db.data = m.db.empty(); m.db.loaded = true;
  const D = m.db;
  D.insert('tempo_status_options', { id: 's1', kind: 'project', name: 'Em andamento', category: 'active' }, true);
  D.insert('tempo_agencies', { id: 'ag', name: 'Agência X' }, true);
  D.insert('tempo_clients', { id: 'cl', name: 'Cliente Y', agency_id: 'ag' }, true);
  D.insert('tempo_projects', { id: 'p1', name: 'Filme', client_id: 'cl', status_id: 's1', budget: 3000 }, true);
  D.insert('tempo_payments', { id: 'pg', project_id: 'p1', amount: 1000, date: '2026-11-10' }, true);
  D.insert('tempo_time_entries', { id: 'e1', project_id: 'p1', state: 'done', segments: [{ s: new Date(2026, 10, 9, 9).toISOString(), e: new Date(2026, 10, 9, 11, 30).toISOString() }, { s: new Date(2026, 10, 10, 14).toISOString(), e: new Date(2026, 10, 10, 15).toISOString() }] }, true);
  D.insert('tempo_expenses', { id: 'x1', kind: 'out', month: '2026-11', cat: 'Alimentação', name: 'Mercado', amount: 200, status: 'Pago' }, true);
  D.insert('tempo_expenses', { id: 'x2', kind: 'out', month: '2026-11', cat: 'Casa', name: 'Luz', amount: 50, status: 'Não teve' }, true);
  D.insert('tempo_notices', { id: 't1', kind: 'todo', status: 'open', title: 'Mandar orçamento', data: { due: '2020-01-02' } }, true);
  return m;
}
test('horas por projeto, dia da semana e hora do dia, recortadas no período', () => {
  const t = setup();
  const r = t.iaExecutar('horas_trabalhadas', { de: '2026-11-01', ate: '2026-11-30', agrupar: 'projeto' });
  assert.equal(r.total, '03:30'); assert.equal(r.grupos[0].nome, 'Filme');
  assert.equal(t.iaExecutar('horas_trabalhadas', { de: '2026-11-10', ate: '2026-11-10', agrupar: 'dia' }).total, '01:00');
  const h = t.iaExecutar('horas_trabalhadas', { de: '2026-11-01', ate: '2026-11-30', agrupar: 'hora_do_dia' });
  assert.deepEqual(h.grupos.map(g => g.nome), ['09h', '10h', '11h', '14h']); assert.equal(h.grupos[2].horas, '00:30');
  assert.equal(t.iaExecutar('horas_trabalhadas', { de: '2026-11-01', ate: '2026-11-30', agrupar: 'dia_da_semana' }).grupos[0].nome, 'segunda');
});
test('projetos, recebimentos, despesas e to-dos', () => {
  const t = setup();
  const p = t.iaExecutar('projetos', {}).projetos[0];
  assert.equal(p.em_aberto, 2000); assert.equal(p.agencia, 'Agência X'); assert.equal(p.horas, '03:30');
  const r = t.iaExecutar('recebimentos_pj', { de: '2026-11-01', ate: '2026-11-30', agrupar: 'cliente' });
  assert.equal(r.total, 1000); assert.equal(r.em_aberto_hoje, 2000);
  const d = t.iaExecutar('despesas_pf', { de_mes: '2026-11', ate_mes: '2026-11', agrupar: 'categoria' });
  assert.equal(d.total, 200, '"Não teve" fica de fora');
  assert.equal(t.iaExecutar('todos', { estado: 'atrasados' }).quantidade, 1);
  assert.ok(t.iaExecutar('inventada', {}).erro);
});
test('conversa: a IA pede uma consulta, recebe o resultado e responde; tudo fica salvo', async () => {
  const pedidos = [];
  const respostas = [
    { content: [{ type: 'tool_use', id: 'u1', name: 'recebimentos_pj', input: { de: '2026-11-01', ate: '2026-11-30', agrupar: 'mes' } }], stop_reason: 'tool_use' },
    { content: [{ type: 'text', text: 'Você recebeu **R$ 1.000,00** em novembro.' }], stop_reason: 'end_turn' },
  ];
  const t = setup({ fetch: async (url, o) => { pedidos.push(JSON.parse(o.body)); return { ok: true, status: 200, json: async () => respostas.shift() }; } });
  await t.iaPerguntar('Quanto recebi em novembro?');
  assert.equal(pedidos.length, 2);
  const res = pedidos[1].messages[2].content[0];
  assert.equal(res.type, 'tool_result'); assert.equal(JSON.parse(res.content).total, 1000);
  assert.equal(t.iaConvs().length, 1);
  const html = t.VIEWS.intel().html;
  assert.match(html, /Consultou recebimentos/); assert.match(html, /<b>R\$ 1\.000,00<\/b>/);
});
test('erro da IA: a pergunta volta para a caixa e nada fica salvo', async () => {
  const t = setup({ fetch: async () => ({ ok: false, status: 501, json: async () => ({ error: 'sem-chave' }) }) });
  await t.iaPerguntar('Oi');
  assert.match(t.IA.erro, /chave/); assert.equal(t.IA.rascunho, 'Oi'); assert.equal(t.iaConvs().length, 0);
});
test('texto da IA é escapado', () => {
  const t = setup();
  assert.equal(t.iaMd('<img> **a**\n- b'), '<p>&lt;img&gt; <b>a</b></p><ul><li>b</li></ul>');
});
