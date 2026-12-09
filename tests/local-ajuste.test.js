// V3.04.45: avisos de chegada/saída do iPhone e pergunta "é ajuste?" ao registrar em projeto já enviado.
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');
function setup() {
  const avisos = [];
  const m = load(['js/store.js', 'js/domain.js', 'js/reuniao-auto.js', 'js/local-iphone.js'], ['db', 'localProcessar', 'localProjetoDoLugar', 'localEhCasa', 'ajustePerguntarTarefa', 'localChave', 'ACTIONS', 'localTrajetos', 'localResumoLugares'],
    { ACTIONS: {}, CHANGES: {}, VIEWS: {}, S: {}, toast() {}, render() {}, icon: () => '', esc: (x) => String(x), fmtTime: (x) => new Date(x).toTimeString().slice(0, 5), fmtDate: (x) => String(x).slice(0, 10), ymd: (d) => d.toISOString().slice(0, 10),
      notifyNative() {}, actPoolBetween: () => [], actList: () => [], logRecsDay: () => [], openEntryModal() {}, projects: () => m.db.all('tempo_projects'), clientOf: (p) => m.db.get('tempo_clients', p.client_id),
      addNotice: (o) => { if (avisos.some(a => a.key === o.key)) return null; avisos.push(o); return m.db.insert('tempo_notices', { status: 'pending', ...o }, true); },
      decideNotice: (n, st) => m.db.update('tempo_notices', n.id, { status: st }, true), statusCat: (id) => m.db.get('tempo_status_options', id)?.category });
  m.db.data = m.db.empty(); m.db.loaded = true; m.avisos = avisos;
  const D = m.db;
  D.insert('tempo_status_options', { id: 'sa', kind: 'work', name: 'Em andamento', category: 'active' }, true);
  D.insert('tempo_agencies', { id: 'ag', name: 'Agência Fole' }, true);
  D.insert('tempo_clients', { id: 'cl', name: 'Padaria Boa', agency_id: 'ag' }, true);
  D.insert('tempo_projects', { id: 'p1', name: 'Embalagem', client_id: 'cl', status_id: 'sa' }, true);
  return m;
}
test('chave gerada uma vez, com 24 letras', () => {
  const t = setup(); const k = t.localChave(); assert.equal(k.length, 24); assert.equal(t.localChave(), k); assert.notEqual(t.localChave(true), k);
});
test('o lugar acha o projeto pelo cliente ou pela agência; casa não pergunta', () => {
  const t = setup();
  assert.equal(t.localProjetoDoLugar('Padaria Boa (loja)', Date.now())?.id, 'p1');
  assert.equal(t.localProjetoDoLugar('Agencia Fole', Date.now())?.id, 'p1');
  assert.equal(t.localProjetoDoLugar('Shopping', Date.now()), null);
  assert.ok(t.localEhCasa('Casa')); assert.ok(!t.localEhCasa('Casa da Padaria'));
});
test('sem a opção de reunião ligada, chegar não pergunta nada', () => {
  const t = setup(); t.db.setSetting('localEventos', [{ id: 'z1', evento: 'chegou', lugar: 'Padaria Boa', em: new Date().toISOString() }]);
  assert.equal(t.localProcessar(), 0);
});
test('chegou vira aviso uma vez só; casa e evento velho não', () => {
  const t = setup(); t.db.setSetting('localReuniao', true); const agora = new Date().toISOString();
  t.db.setSetting('localEventos', [{ id: 'a1', evento: 'chegou', lugar: 'Padaria Boa', em: agora }, { id: 'a2', evento: 'chegou', lugar: 'Casa', em: agora }, { id: 'a3', evento: 'chegou', lugar: 'Padaria Boa', em: new Date(Date.now() - 9 * 3600e3).toISOString() }]);
  assert.equal(t.localProcessar(), 1); assert.equal(t.localProcessar(), 0);
  assert.equal(t.avisos.length, 1); assert.equal(t.avisos[0].data.pid, 'p1');
});
test('iniciar reunião pela chegada e encerrar pela saída, na hora dos eventos', () => {
  const t = setup(); t.db.setSetting('localReuniao', true); const ch = new Date(Date.now() - 50 * 60e3).toISOString();
  t.db.setSetting('localEventos', [{ id: 'b1', evento: 'chegou', lugar: 'Padaria Boa', em: ch }]); t.localProcessar();
  const n = t.db.all('tempo_notices')[0]; t.ACTIONS['local-iniciar']({ dataset: { id: n.id } });
  const e = t.db.all('tempo_time_entries')[0]; assert.equal(e.project_id, 'p1'); assert.equal(e.segments[0].s, ch);
  const sai = new Date(Date.now() - 5 * 60e3).toISOString();
  t.db.setSetting('localEventos', [{ id: 'b1', evento: 'chegou', lugar: 'Padaria Boa', em: ch }, { id: 'b2', evento: 'saiu', lugar: 'Padaria Boa', em: sai }]); t.localProcessar();
  const n2 = t.db.all('tempo_notices').find(x => x.data.evento === 'saiu'); assert.ok(n2);
  t.ACTIONS['local-encerrar']({ dataset: { id: n2.id } });
  const fim = t.db.get('tempo_time_entries', e.id); assert.equal(fim.state, 'done'); assert.equal(fim.segments[fim.segments.length - 1].e, sai);
});
test('ajuste: só pergunta em tarefa anterior ao envio, que não é ajuste nem Reuniões', () => {
  const t = setup(); const D = t.db;
  D.update('tempo_projects', 'p1', { sent_at: '2026-12-01T12:00:00Z' }, true);
  D.insert('tempo_tasks', { id: 't1', project_id: 'p1', name: 'Arte final', created_at: '2026-11-20T10:00:00Z' }, true);
  D.insert('tempo_tasks', { id: 't2', project_id: 'p1', name: 'Arte final (Ajuste 01)', created_at: '2026-12-02T10:00:00Z' }, true);
  D.insert('tempo_tasks', { id: 't3', project_id: 'p1', name: 'Nova peça', created_at: '2026-12-03T10:00:00Z' }, true);
  const e = (tid) => ({ project_id: 'p1', task_id: tid });
  assert.equal(t.ajustePerguntarTarefa(e('t1'))?.id, 't1');
  assert.equal(t.ajustePerguntarTarefa(e('t2')), null);
  assert.equal(t.ajustePerguntarTarefa(e('t3')), null);
  D.setSetting('ajusteNaoPerguntar', ['t1']); assert.equal(t.ajustePerguntarTarefa(e('t1')), null);
  D.update('tempo_projects', 'p1', { sent_at: null }, true); D.setSetting('ajusteNaoPerguntar', []); assert.equal(t.ajustePerguntarTarefa(e('t1')), null);
});

test('trajetos: casa → escola → casa e casa → escola → agência (sem a volta)', () => {
  const t = setup(); const h = (hm) => `2026-12-08T${hm}:00-03:00`;
  const evs = [
    { evento: 'saiu', lugar: 'Casa', em: h('07:00') }, { evento: 'chegou', lugar: 'Escola do Rafa', em: h('07:18') }, { evento: 'saiu', lugar: 'Escola do Rafa', em: h('07:25') }, { evento: 'chegou', lugar: 'Casa', em: h('07:41') },
    { evento: 'saiu', lugar: 'casa', em: h('11:40') }, { evento: 'chegou', lugar: 'Escola do Rafa', em: h('12:00') }, { evento: 'saiu', lugar: 'Escola do Rafa', em: h('12:10') }, { evento: 'chegou', lugar: 'Agência', em: h('12:40') },
  ];
  const r = t.localTrajetos(evs);
  assert.equal(r.length, 2);
  assert.equal(r[0].paradas[0].ida, 18 * 60e3); assert.equal(r[0].paradas[0].la, 7 * 60e3); assert.equal(r[0].volta, 16 * 60e3); assert.equal(r[0].total, 41 * 60e3);
  assert.equal(r[1].fim, null); assert.equal(r[1].paradas[1].ida, 30 * 60e3);
  const l = t.localResumoLugares(r); const esc = l.find(x => x.lugar === 'Escola do Rafa');
  assert.equal(esc.n, 2); assert.equal(esc.mIda, 19 * 60e3); assert.equal(esc.mVolta, 16 * 60e3);
});

test('fechamento: ontem só fecha sem sessão rodando e parado há 1 h', () => {
  const m = load(['js/store.js', 'js/domain.js', 'js/view-timesheet.js'], ['db', 'diaParaFechar'], { ACTIONS: {}, CHANGES: {}, VIEWS: {}, S: {}, toast() {}, render() {}, icon: () => '' });
  m.db.data = m.db.empty(); m.db.loaded = true;
  const agora = new Date(2026, 11, 9, 1, 50).getTime(); const iso = (h, mi, d = 8) => new Date(2026, 11, d, h, mi).toISOString();
  m.db.insert('tempo_time_entries', { id: 'a', state: 'done', segments: [{ s: iso(20, 0), e: iso(23, 30) }] }, true);
  assert.equal(m.diaParaFechar(agora), '2026-12-08');
  m.db.update('tempo_time_entries', 'a', { segments: [{ s: iso(20, 0), e: iso(1, 10, 9) }] }, true);
  assert.equal(m.diaParaFechar(agora), null);   // parou há 40 min
  m.db.update('tempo_time_entries', 'a', { state: 'running', segments: [{ s: iso(20, 0), e: null }] }, true);
  assert.equal(m.diaParaFechar(agora), null);   // ainda rodando
  m.db.update('tempo_time_entries', 'a', { state: 'done', segments: [{ s: iso(20, 0), e: iso(23, 0) }] }, true);
  m.db.setSetting('fechVisto', '2026-12-08'); assert.equal(m.diaParaFechar(agora), null);
});
