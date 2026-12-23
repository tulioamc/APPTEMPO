// Troca automática de links: quando pergunta ao Mac, rodada interrompida e o aviso final.
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');
function setup(modo = { modo: 'ocioso' }) {
  const msgs = [];
  const m = load(['js/store.js', 'js/domain.js', 'js/notices.js', 'js/links-troca.js'], ['db', 'LT', 'ltVigia', 'ltTrocados', 'ltDados', 'ltGrava', 'ltCiclo', 'ltPainelHTML', 'ltListaHTML', 'ymd'],
    { ACTIONS: {}, CHANGES: {}, VIEWS: {}, S: {}, layers: [], toast() {}, render() {}, icon: () => '', esc: (s) => String(s), $: () => null, $$: () => [], document: { getElementById: () => null, addEventListener() {} }, FERIAS_HOJE: false, SCAN_SEEN: null, SCAN_CHANGED: false, todoAlarmSync() {}, isMacApp: () => true, notifyNative() {},
      jobPastasTodas: () => ({ p1: {}, p2: {} }), lcVale: (p) => p === 'p1', jobPastaDe: () => ({ path: '/J', ino: '1', vol: 'v' }), LC: { rodando: false, pedido: Date.now() }, lcDe: () => null });
  m.db.data = m.db.empty(); m.db.loaded = true; m.ctx.window.TempoMacLinksTroca = true; m.ctx.window.TempoMacLinks = true;
  m.ctx.window.webkit = { messageHandlers: { tempo: { postMessage: (x) => msgs.push(JSON.parse(JSON.stringify(x))) } } };
  m.ltGrava(modo);
  return { ...m, msgs, avisos: () => m.db.where('tempo_notices', n => n.kind === 'trocalinks') };
}
const linha = (nome, fim = 'trocado') => ({ pid: 'p1', nome, fim, n: 2, motivo: 'x' });

test('desligada não pergunta; ligada manda só os jobs novos', () => {
  const a = setup({}); a.ltVigia(); assert.equal(a.msgs.length, 0);
  const t = setup(); t.ltVigia(); t.ltVigia();
  assert.equal(t.msgs.length, 1); assert.deepEqual(t.msgs[0].jobs.map(x => x.pid), ['p1']); assert.equal(t.msgs[0].parado, 20);
});
test('Mac em uso: pergunta de novo depois; rodada completa só uma vez por dia', () => {
  const t = setup(); t.ltVigia(); t.ltTrocados({ agora: false }); assert.equal(t.ltDados().em, undefined);
  t.LT.pedido = 0; t.ltVigia(); assert.equal(t.msgs.length, 2);
  t.ltTrocados({ agora: true, parou: false, linhas: [], esperando: 1, fora: [] });
  assert.equal(t.ltDados().em, t.ymd(new Date())); assert.equal(t.avisos().length, 0);
  t.LT.pedido = 0; t.ltVigia(); assert.equal(t.msgs.length, 2);
});
test('o que ficou esperando tenta de novo uma hora depois, no mesmo dia', () => {
  const t = setup(); t.ltVigia(); t.ltTrocados({ agora: true, parou: false, linhas: [linha('a.aep')], esperando: 1, espera: [{ nome: 'b.ai', motivo: 'O Illustrator está aberto.' }] });
  assert.match(t.ltListaHTML(), /b\.ai[\s\S]*Illustrator está aberto/);
  t.ltGrava({ ...t.ltDados(), tentar: Date.now() - 1 }); t.LT.pedido = 0; t.ltVigia(); assert.equal(t.msgs.length, 2);
  t.ltTrocados({ agora: true, parou: false, linhas: [linha('b.ai')], esperando: 0, espera: [] });
  assert.equal(t.ltDados().ultima.linhas.map(x => x.nome).join(), 'a.aep,b.ai'); assert.equal(t.ltDados().tentar, undefined); assert.equal(t.avisos().length, 2);
  t.LT.pedido = 0; t.ltVigia(); assert.equal(t.msgs.length, 2);
});
test('espera a conferência dos links do dia terminar', () => {
  const t = setup(); t.ctx.LC.rodando = true; t.ltVigia(); assert.equal(t.msgs.length, 0);
  t.ctx.LC.rodando = false; t.ctx.LC.pedido = 0; t.ltVigia(); assert.equal(t.msgs.length, 0);
  t.ctx.LC.pedido = Date.now(); t.ltVigia(); assert.equal(t.msgs.length, 1);
});
test('rodada interrompida junta com a próxima num aviso só', () => {
  const t = setup(); t.ltVigia(); t.ltTrocados({ agora: true, parou: true, linhas: [linha('a.psd')] });
  assert.equal(t.avisos().length, 0);
  t.LT.pedido = 0; t.ltVigia(); t.ltTrocados({ agora: true, parou: false, linhas: [linha('b.ai'), linha('c.aep', 'erro')] });
  assert.equal(t.avisos().length, 1); assert.match(t.avisos()[0].title, /2 arquivos/); assert.match(t.avisos()[0].body, /1 com erro/);
  assert.equal(t.ltDados().ultima.linhas.length, 3); assert.equal(t.ltDados().linhas, undefined); assert.match(t.ltListaHTML(), /c\.aep/);
});
test('sobrou de ontem sem terminar: avisa mesmo com o Mac em uso', () => {
  const t = setup({ modo: 'ocioso', linhas: [linha('a.psd')], desde: '2020-01-01' }); t.ltVigia(); t.ltTrocados({ agora: false });
  assert.equal(t.avisos().length, 1); assert.equal(t.ltDados().em, undefined);
});
test('horário: só na janela, e a madrugada é do dia em que começou', () => {
  const t = setup({ modo: 'hora', hora: '23:30' }), d = t.ltDados(), h = (x) => new Date(x);
  assert.equal(t.ltCiclo(d, h('2026-12-22T20:00:00')), null);
  assert.equal(t.ltCiclo(d, h('2026-12-22T23:40:00')), '2026-12-22');
  assert.equal(t.ltCiclo(d, h('2026-12-23T01:00:00')), '2026-12-22');
  assert.equal(t.ltCiclo({ ...d, em: '2026-12-22' }, h('2026-12-23T01:00:00')), null);
  assert.equal(t.ltCiclo(d, h('2026-12-23T04:00:00')), null);
});
