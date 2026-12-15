// Avisos que você já resolveu por outro caminho saem sozinhos (25/11).
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');

const setup = () => {
  const m = load(['js/store.js', 'js/domain.js', 'js/notices.js'], ['db', 'avisosResolvidosSozinhos', 'NOTICE_SAIDA'],
    { ACTIONS: {}, CHANGES: {}, VIEWS: {}, S: {}, toast() {}, render() {}, icon: () => '', esc: (s) => String(s), $: () => null, $$: () => [], FERIAS_HOJE: false, SCAN_SEEN: null, SCAN_CHANGED: false, todoAlarmSync() {} });
  m.db.data = m.db.empty();
  return m;
};
const aviso = (m, o) => m.db.insert('tempo_notices', { status: 'pending', decision: '', data: {}, ...o }, true);

test('pausa sugerida: some quando a sessão foi encerrada ou o trecho já virou pausa; fica se ainda é trabalho', () => {
  const m = setup();
  m.db.insert('tempo_time_entries', { id: 'run', state: 'running', segments: [{ s: '2026-11-25T10:00:00Z', e: '2026-11-25T10:30:00Z' }, { s: '2026-11-25T10:40:00Z', e: null }] }, true);
  m.db.insert('tempo_time_entries', { id: 'fim', state: 'done', segments: [{ s: '2026-11-25T08:00:00Z', e: '2026-11-25T09:00:00Z' }] }, true);
  const jaCortada = aviso(m, { kind: 'pause', data: { entry_id: 'run', from: '2026-11-25T10:31:00Z', to: '2026-11-25T10:39:00Z' } });
  const aindaTrabalho = aviso(m, { kind: 'pause', data: { entry_id: 'run', from: '2026-11-25T10:05:00Z', to: '2026-11-25T10:20:00Z' } });
  const encerrada = aviso(m, { kind: 'pause', data: { entry_id: 'fim', from: '2026-11-25T08:10:00Z', to: '2026-11-25T08:20:00Z' } });
  const sumiu = aviso(m, { kind: 'start', data: { entry_id: 'apagada' } });
  m.avisosResolvidosSozinhos();
  const st = (n) => m.db.get('tempo_notices', n.id).status;
  assert.strictEqual(st(jaCortada), 'accepted');
  assert.strictEqual(st(aindaTrabalho), 'pending');
  assert.strictEqual(st(encerrada), 'accepted');
  assert.strictEqual(st(sumiu), 'accepted');
  assert.ok(m.db.get('tempo_notices', jaCortada.id).decision.startsWith('Resolvido'));
});

test('sem sessões carregadas não resolve nada (dados ainda chegando)', () => {
  const m = setup();
  const n = aviso(m, { kind: 'pause', data: { entry_id: 'x', from: '2026-11-25T10:31:00Z', to: '2026-11-25T10:39:00Z' } });
  m.avisosResolvidosSozinhos();
  assert.strictEqual(m.db.get('tempo_notices', n.id).status, 'pending');
});

test('dia útil sem registro: conta só o trabalho do dia (pausas fora) e some quando as horas entram', () => {
  const m = load(['js/store.js', 'js/domain.js', 'js/notices.js'], ['db', 'trabalhoDoDiaMs', 'avisosResolvidosSozinhos'],
    { ACTIONS: {}, CHANGES: {}, VIEWS: {}, S: {}, toast() {}, render() {}, icon: () => '', esc: (s) => String(s), $: () => null, $$: () => [], FERIAS_HOJE: false, SCAN_SEEN: null, SCAN_CHANGED: false, todoAlarmSync() {} });
  m.db.data = m.db.empty();
  const d = '2026-11-24', t = (h) => new Date(`${d}T${h}:00`).toISOString();
  // o motivo da pausa fica no segmento ANTES da lacuna: 09:00–09:20 trabalho, pausa até 09:50, 09:50–10:00 trabalho
  m.db.insert('tempo_time_entries', { id: 'a', state: 'done', segments: [{ s: t('09:00'), e: t('09:20'), why: 'WhatsApp' }, { s: t('09:50'), e: t('10:00') }] }, true);
  assert.equal(m.trabalhoDoDiaMs(d), 30 * 6e4);
  const n = m.db.insert('tempo_notices', { kind: 'semreg', status: 'pending', decision: '', data: { dia: d } }, true);
  m.avisosResolvidosSozinhos(); assert.equal(m.db.get('tempo_notices', n.id).status, 'pending');
  m.db.insert('tempo_time_entries', { id: 'b', state: 'done', segments: [{ s: t('14:00'), e: t('16:00') }] }, true);
  m.avisosResolvidosSozinhos(); assert.equal(m.db.get('tempo_notices', n.id).status, 'accepted');
});

test('"Começar…?" some sozinho quando a sessão já roda há mais de 1h ou a sessão atual já cobre a atividade', () => {
  const m = setup(); const iso = (x) => new Date(x).toISOString(); const agora = Date.now();
  m.db.insert('tempo_time_entries', { id: 'velha', state: 'running', segments: [{ s: iso(agora - 90 * 60000), e: null }] }, true);
  m.db.insert('tempo_time_entries', { id: 'nova', state: 'running', segments: [{ s: iso(agora - 10 * 60000), e: null }] }, true);
  const a = aviso(m, { kind: 'start', data: { entry_id: 'velha' } });
  m.avisosResolvidosSozinhos();
  assert.strictEqual(m.db.get('tempo_notices', a.id).status, 'accepted');
  const m2 = setup();
  m2.db.insert('tempo_time_entries', { id: 'prov', state: 'running', segments: [{ s: iso(agora - 10 * 60000), e: null }] }, true);
  const b = aviso(m2, { kind: 'start', data: { entry_id: 'prov' } });
  m2.avisosResolvidosSozinhos();
  assert.strictEqual(m2.db.get('tempo_notices', b.id).status, 'pending');   // recente e é a provisória: fica
});

test('V3.04.94: trecho seguido de pausa conta como trabalho (o "31min" com 06:05 no dia)', () => {
  const m = load(['js/store.js', 'js/domain.js', 'js/notices.js'], ['db', 'trabalhoDoDiaMs', 'avisosResolvidosSozinhos'],
    { ACTIONS: {}, CHANGES: {}, VIEWS: {}, S: {}, toast() {}, render() {}, icon: () => '', esc: (s) => String(s), $: () => null, $$: () => [], FERIAS_HOJE: false, SCAN_SEEN: null, SCAN_CHANGED: false, todoAlarmSync() {} });
  m.db.data = m.db.empty();
  const hoje = new Date(); const d = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;
  const t = (h) => new Date(`${d}T${h}:00`).toISOString();
  const n = m.db.insert('tempo_notices', { kind: 'semreg', key: 'semreg:' + d, status: 'pending', decision: '', title: 'Hoje tem só 31min registrado', data: { dia: d } }, true);
  m.db.insert('tempo_time_entries', { id: 'x', state: 'done', segments: [{ s: t('00:10'), e: t('00:30') }] }, true);
  m.avisosResolvidosSozinhos();
  assert.equal(m.db.get('tempo_notices', n.id).status, 'pending');
  assert.equal(m.db.get('tempo_notices', n.id).title, 'Hoje tem só 20min registrado');   // o título acompanha o valor de agora
  m.db.insert('tempo_time_entries', { id: 'y', state: 'done', segments: [{ s: t('00:40'), e: t('01:30'), why: 'WhatsApp' }, { s: t('01:40'), e: t('02:00') }] }, true);
  m.avisosResolvidosSozinhos();
  assert.equal(m.db.get('tempo_notices', n.id).status, 'accepted');
});

test('V3.04.94: avisos de outro dia, semana ou mês saem sozinhos', () => {
  const m = setup();
  m.db.insert('tempo_time_entries', { id: 'fim', state: 'done', segments: [{ s: '2026-11-25T08:00:00Z', e: '2026-11-25T09:00:00Z' }] }, true);
  const st = (n) => m.db.get('tempo_notices', n.id).status;
  const bom = aviso(m, { kind: 'bomdia', key: 'bomdia:2020-01-02' });
  const sem = aviso(m, { kind: 'semana', key: 'semana:2020-01-03' });
  const fee = aviso(m, { kind: 'horas', key: 'fee:client:x:2020-01:80' });
  const act = aviso(m, { kind: 'activity', data: { entry_id: 'fim' } });
  const pre = aviso(m, { kind: 'ferias', key: 'preferias:2020-01-10', data: { inicio: '2020-01-10', fim: '2020-01-20' } });
  const sal = aviso(m, { kind: 'salvar', key: 'salvar:PS|x:2020-01-02:1' });
  m.avisosResolvidosSozinhos();
  [bom, sem, fee, act, pre, sal].forEach(n => assert.equal(st(n), 'accepted', n.kind));
});

test('V3.04.97: prazo vencido não vale para projeto em Aprovação, Enviado, Contínuo ou concluído', () => {
  const m = load(['js/store.js', 'js/domain.js', 'js/notices.js'], ['db', 'prazoAvisoVale'],
    { ACTIONS: {}, CHANGES: {}, VIEWS: {}, S: {}, toast() {}, render() {}, icon: () => '', esc: (s) => String(s), $: () => null, $$: () => [], FERIAS_HOJE: false, SCAN_SEEN: null, SCAN_CHANGED: false, todoAlarmSync() {},
      statusCat: (id) => m.db.get('tempo_status_options', id)?.category });
  m.db.data = m.db.empty();
  const st = (nome, cat) => m.db.insert('tempo_status_options', { kind: 'work', name: nome, category: cat }, true).id;
  const proj = (sid) => ({ name: 'P', status_id: sid, deadline: '2026-12-14' });
  assert.strictEqual(m.prazoAvisoVale(proj(st('Aprovação', 'active'))), false);
  assert.strictEqual(m.prazoAvisoVale(proj(st('Enviado', 'active'))), false);
  assert.strictEqual(m.prazoAvisoVale(proj(st('Contínuo', 'active'))), false);
  assert.strictEqual(m.prazoAvisoVale(proj(st('Concluído', 'done'))), false);
  assert.strictEqual(m.prazoAvisoVale(proj(st('Iniciado', 'active'))), true);
  assert.strictEqual(m.prazoAvisoVale({ ...proj(st('A fazer', 'todo')), deadline: null }), false);
});

test('V3.04.98: todo tipo de aviso criado no app tem regra de saída (NOTICE_SAIDA) e os de regra são conferidos', () => {
  const fs = require('fs'), path = require('path');
  const raiz = path.join(__dirname, '..', 'js');
  const fonte = fs.readdirSync(raiz).filter(f => f.endsWith('.js')).map(f => fs.readFileSync(path.join(raiz, f), 'utf8')).join('\n');
  const kinds = new Set();
  // addNotice({ kind: 'x' ... }), kind: cond ? 'a' : 'b', e os atalhos aviso('nfse', ...) do wa-tempo
  for (const m of fonte.matchAll(/addNotice\(\{\s*kind:\s*([^,]+),/g)) for (const k of m[1].matchAll(/'([a-z-]+)'/g)) kinds.add(k[1]);
  for (const m of fonte.matchAll(/aviso\('(nfse|reembolso)'/g)) kinds.add(m[1]);
  assert.ok(kinds.size >= 20, 'achou os tipos: ' + [...kinds].join(', '));
  const { NOTICE_SAIDA } = setup();
  const semRegra = [...kinds].filter(k => !NOTICE_SAIDA[k]);
  assert.deepStrictEqual(semRegra, [], 'tipo de aviso sem regra de saída em NOTICE_SAIDA (notices.js)');
  const notices = fs.readFileSync(path.join(raiz, 'notices.js'), 'utf8');
  const semConferencia = Object.keys(NOTICE_SAIDA).filter(k => NOTICE_SAIDA[k] === 'regra' && !new RegExp(`n\\.kind === '${k}'`).test(notices));
  assert.deepStrictEqual(semConferencia, [], 'tipo marcado como regra mas sem conferência em avisoDesatualizado/avisosResolvidosSozinhos');
});

test('V3.04.98: aviso que só informa algo já feito sai sozinho depois de 2 dias', () => {
  const m = setup();
  const velho = new Date(Date.now() - 3 * 864e5).toISOString(), novo = new Date().toISOString();
  const a = aviso(m, { kind: 'reembolso', key: 'proto:1', created_at: velho, data: { info: true } });
  const b = aviso(m, { kind: 'reembolso', key: 'proto:2', created_at: novo, data: { info: true } });
  const c = aviso(m, { kind: 'reembolso', key: 'tempo:3', created_at: velho, data: {} });   // pede ação: fica
  m.db.insert('tempo_expenses', { month: '2026-12', name: 'Plano Saúde Alice' }, true);
  const pl = aviso(m, { kind: 'reembolso', key: 'plano-alice:9', created_at: novo, data: { ym: '2026-12', despesa: 'Plano Saúde Alice' } });
  m.avisosResolvidosSozinhos();
  const st = (n) => m.db.get('tempo_notices', n.id).status;
  assert.strictEqual(st(a), 'accepted');
  assert.strictEqual(st(b), 'pending');
  assert.strictEqual(st(c), 'pending');
  assert.strictEqual(st(pl), 'accepted');
});
