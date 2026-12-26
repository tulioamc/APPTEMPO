// Motivo do ajuste: gravar, trocar e somar o retrabalho por cliente e motivo.
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');
const setup = () => {
  const m = load(['js/store.js', 'js/domain.js', 'js/ajuste-motivo.js'], ['db', 'criarAjuste', 'ajMotivoSalvar', 'ajMotivoTexto', 'ajMotivoPorCliente', 'ajMotivoPrincipal'], { logEvent() {}, statusName: () => '', ACTIONS: {}, CHANGES: {} });
  m.db.data = m.db.empty(); m.db.loaded = true;
  m.db.data.tempo_status_options = [{ id: 's-todo', kind: 'work', category: 'todo', name: 'A fazer' }];
  const c = m.db.insert('tempo_clients', { name: 'LEVE' }, true);
  const p = m.db.insert('tempo_projects', { name: 'P', client_id: c.id, status_id: 's-todo' }, true);
  const novo = (nome) => m.criarAjuste({ project_id: p.id, descricao: nome });
  const sessao = (t, h) => m.db.insert('tempo_time_entries', { project_id: p.id, client_id: c.id, task_id: t.id, state: 'done', segments: [{ s: '2026-12-10T10:00:00.000Z', e: `2026-12-10T${10 + h}:00:00.000Z` }] }, true);
  return { m, c, p, novo, sessao };
};
test('grava o motivo; o texto do "Outro" só vale para Outro', () => {
  const { m, novo } = setup(); const { rv } = novo('KV'); const r = () => m.db.get('tempo_revisions', rv.id);
  assert.equal(m.ajMotivoTexto(r()), '');
  m.ajMotivoSalvar(rv.id, 'outro', '  Prazo da gráfica '); assert.equal(m.ajMotivoTexto(r()), 'Outro: Prazo da gráfica');
  m.ajMotivoSalvar(rv.id, 'erro'); assert.equal(m.ajMotivoTexto(r()), 'Erro meu'); assert.equal(r().motivo_outro, null);
  m.ajMotivoSalvar(rv.id, null); assert.equal(r().motivo, null);
});
test('soma horas e pedidos por cliente e motivo; ajuste sem motivo entra à parte', () => {
  const { m, c, novo, sessao } = setup(); const a = novo('KV'), b = novo('Post'), s = novo('Banner');
  m.ajMotivoSalvar(a.rv.id, 'briefing'); m.ajMotivoSalvar(b.rv.id, 'gosto');
  const es = [sessao(a.nt, 3), sessao(b.nt, 1), sessao(s.nt, 2)];
  const [o] = m.ajMotivoPorCliente(es, m.db.all('tempo_revisions'));
  assert.equal(o.c.id, c.id); assert.equal(o.n, 3); assert.equal(o.ms, 6 * 36e5);
  assert.deepEqual({ ...o.por }, { briefing: 3 * 36e5, gosto: 36e5, '': 2 * 36e5 });
  assert.deepEqual({ ...m.ajMotivoPrincipal(es) }, { nome: 'Briefing mudou', pct: 75 });
});
