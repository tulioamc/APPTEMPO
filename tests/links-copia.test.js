// Cópia de links do job: quem entra na conferência do dia, avisos do que precisa de resposta e pasta de marca.
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');

function setup() {
  const msgs = [];
  const m = load(['js/store.js', 'js/domain.js', 'js/notices.js', 'js/job-pasta.js', 'js/downloads-limpeza.js', 'js/links-copia.js'], ['db', 'LC', 'lcVigia', 'lcCopiados', 'lcDe', 'lcPedir', 'lcMarca', 'lcListaHTML', 'lcLinhasHTML', 'jobPastaEscolhida', 'jobPastaGrava', 'avisosResolvidosSozinhos'],
    { ACTIONS: {}, CHANGES: {}, VIEWS: {}, S: {}, layers: [], toast() {}, render() {}, icon: () => '', esc: (s) => String(s), $: () => null, $$: () => [], FERIAS_HOJE: false, SCAN_SEEN: null, SCAN_CHANGED: false, todoAlarmSync() {}, isMacApp: () => true, DESIGN_APP_RE: /x/ });
  m.ctx.window.webkit = { messageHandlers: { tempo: { postMessage: (x) => msgs.push(JSON.parse(JSON.stringify(x))) } } };
  m.ctx.window.TempoMacLinksCopia = true;
  m.ctx.statusCat = (id) => m.db.get('tempo_status_options', id)?.category;
  m.db.data = m.db.empty(); m.db.loaded = true;
  m.db.insert('tempo_clients', { id: 'c1', name: 'Tugi' }, true);
  m.db.insert('tempo_status_options', { id: 'd', kind: 'work', name: 'Concluído', category: 'done' }, true);
  [['novo', {}], ['velho', {}], ['feito', { status_id: 'd' }]].forEach(([id, o]) => m.db.insert('tempo_projects', { id, name: id, client_id: 'c1', ...o }, true));
  m.jobPastaGrava('novo', { path: '/j/novo', ino: '1', vol: 'v', estado: 'ok', frentes: ['1. Design'] });
  m.jobPastaGrava('velho', { path: '/j/velho', ino: '2', vol: 'v', estado: 'ok' });
  m.jobPastaGrava('feito', { path: '/j/feito', ino: '3', vol: 'v', estado: 'ok', frentes: ['1. Design'] });
  const avisos = () => m.db.where('tempo_notices', n => n.kind === 'linksjob' && n.status === 'pending');
  return { ...m, msgs, avisos };
}
const sumiu = { origem: '/x/foto.png', frente: '1. Design', estado: 'sumiu', tam: 0, por: ['/j/novo/1. Design/a.ai'] };

test('uma vez por dia, e só job com pasta montada pelo Tempo e projeto aberto', () => {
  const t = setup(); t.lcVigia(); t.lcVigia();
  assert.equal(t.msgs.length, 1); assert.deepEqual(t.msgs[0].jobs.map(j => j.pid), ['novo']);
  t.lcCopiados([{ pid: 'novo', total: 3, problemas: [] }]); t.LC.pedido = 0; t.lcVigia();
  assert.equal(t.msgs.length, 1); assert.equal(t.lcDe('novo').total, 3); assert.equal(t.avisos().length, 0);
});
test('app do Mac antigo não recebe o pedido; erro do Mac tenta de novo depois', () => {
  const t = setup(); t.ctx.window.TempoMacLinksCopia = false; t.lcVigia(); assert.equal(t.msgs.length, 0);
  t.ctx.window.TempoMacLinksCopia = true; t.lcVigia(); t.lcCopiados([{ pid: 'novo', erro: 'pasta' }]); t.LC.pedido = 0; t.lcVigia();
  assert.equal(t.msgs.length, 2);
});
test('problema novo avisa uma vez; resolvido, o aviso sai sozinho', () => {
  const t = setup(); t.lcCopiados([{ pid: 'novo', problemas: [sumiu] }]); t.lcCopiados([{ pid: 'novo', problemas: [sumiu] }]);
  assert.equal(t.avisos().length, 1);
  t.lcCopiados([{ pid: 'novo', problemas: [sumiu, { ...sumiu, origem: '/x/b.mov', estado: 'grande', tam: 6e8 }] }]);
  assert.equal(t.avisos().length, 1); assert.match(t.avisos()[0].title, /^2 links/);
  assert.match(t.lcListaHTML('novo'), /Copiar[\s\S]*Deixar assim/);
  t.lcCopiados([{ pid: 'novo', problemas: [] }]); t.avisosResolvidosSozinhos(); assert.equal(t.avisos().length, 0);
});
test('pasta de marca: vale para o cliente e vai junto no pedido; pasta com job dentro é recusada', async () => {
  const t = setup(); await t.jobPastaEscolhida('marca:c1', { path: '/j', ino: '9', vol: 'v' }); assert.equal(t.lcMarca('c1'), null);
  await t.jobPastaEscolhida('marca:c1', { path: '/marca/Tugi', ino: '9', vol: 'v' }); t.lcPedir(['novo']);
  assert.deepEqual(t.msgs[0].jobs[0].marca, { path: '/marca/Tugi', ino: '9', vol: 'v' });
});
test('Visão geral: projeto antigo não mostra a linha de links', () => {
  const t = setup(); assert.equal(t.lcLinhasHTML(t.db.get('tempo_projects', 'velho')), '');
  assert.match(t.lcLinhasHTML(t.db.get('tempo_projects', 'novo')), /Links do job/);
});
