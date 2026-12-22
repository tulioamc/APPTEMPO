// Limpeza da Downloads: ciclo de 7 dias, lista mostrada antes, o que foi mandado manter e os avisos.
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');

function setup() {
  const msgs = [];
  const m = load(['js/store.js', 'js/domain.js', 'js/notices.js', 'js/downloads-limpeza.js'], ['db', 'dlVigia', 'dlVarridos', 'dlDados', 'dlGrava', 'dlSaem', 'dlTam', 'dlListaHTML', 'dlPainelHTML', 'avisosResolvidosSozinhos', 'DL', 'ymd', 'noticeBtnsBase'],
    { ACTIONS: {}, CHANGES: {}, VIEWS: {}, S: {}, layers: [], toast() {}, render() {}, icon: () => '', esc: (s) => String(s), $: () => null, $$: () => [], FERIAS_HOJE: false, SCAN_SEEN: null, SCAN_CHANGED: false, todoAlarmSync() {}, isMacApp: () => true, DESIGN_APP_RE: /illustrator/i, notifyNative() {} });
  m.db.data = m.db.empty(); m.db.loaded = true;
  m.ctx.window.TempoMacDownloads = true;
  m.ctx.window.webkit = { messageHandlers: { tempo: { postMessage: (x) => msgs.push(JSON.parse(JSON.stringify(x))) } } };
  const dia = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return m.ymd(d); };
  const avisos = (k) => m.db.where('tempo_notices', n => n.kind === 'downloads' && n.status === 'pending' && String(n.key).startsWith(k)).length;
  const outroDia = () => { m.DL.pedido = 0; const d = { ...m.dlDados() }; d.ver = { ...d.ver, em: dia(-1) }; m.dlGrava(d); };
  return { ...m, msgs, dia, avisos, outroDia };
}
const arq = (n, tam = 1e6) => ({ path: `/Users/t/Downloads/${n}`, ino: 'i' + n, tam, tipo: 'imagem', ult: Date.now() - 50 * 864e5 });

test('confere uma vez por dia; a primeira conferência não tira nada', () => {
  const t = setup(); t.dlVigia(); t.dlVigia();
  assert.equal(t.msgs.length, 1); assert.deepEqual(t.msgs[0].limpar, []);
  t.dlVarridos({ candidatos: [arq('a.png'), arq('b.png')], conferidos: 10 });
  assert.equal(t.dlDados().lista.sai, t.dia(7)); assert.equal(t.avisos('dl-lista'), 1);
  t.DL.pedido = 0; t.dlVigia(); assert.equal(t.msgs.length, 1);   // já conferiu hoje
});
test('antes do dia não pede para tirar; no dia pede só o que não foi mantido', () => {
  const t = setup(); t.dlVarridos({ candidatos: [arq('a.png'), arq('b.png'), arq('c.png')] });
  t.outroDia(); t.dlVigia(); assert.deepEqual(t.msgs.at(-1).limpar, []);
  t.dlVarridos({ candidatos: [arq('a.png'), arq('b.png')] });   // c foi usado de novo
  assert.equal(t.dlDados().lista.itens.length, 2);
  const d = { ...t.dlDados(), manter: { '/Users/t/Downloads/b.png': 'ib.png' } }; d.lista = { ...d.lista, sai: t.dia(0) }; t.dlGrava(d);
  t.outroDia(); t.dlVigia();
  assert.deepEqual(t.msgs.at(-1).limpar, [{ path: '/Users/t/Downloads/a.png', ino: 'ia.png' }]);
  t.dlVarridos({ candidatos: [arq('b.png'), arq('novo.png')], feitos: [arq('a.png')] });
  assert.equal(t.dlDados().feito.n, 1); assert.equal(t.avisos('dl-feito'), 1);
  assert.deepEqual([...t.dlDados().lista.itens].map(x => x.ino), ['inovo.png']);   // próximo ciclo, sem o mantido
});
test('conferir à mão no dia da saída não perde a vez da lista', () => {
  const t = setup(); t.dlVarridos({ candidatos: [arq('a.png')] });
  t.dlGrava({ ...t.dlDados(), lista: { ...t.dlDados().lista, sai: t.dia(0) } });
  t.DL.limpou = false; t.dlVarridos({ candidatos: [arq('a.png')] });
  assert.ok(t.dlDados().lista); t.DL.pedido = 0; t.dlVigia(); assert.equal(t.msgs.at(-1).limpar.length, 1);
});
test('ciclo de 7 dias: arquivo que fica parado no meio espera o próximo', () => {
  const t = setup(); t.dlVarridos({ candidatos: [] }); assert.equal(t.dlDados().ultimo, t.dia(0));
  t.dlVarridos({ candidatos: [arq('a.png')] }); assert.ok(!t.dlDados().lista);
  t.dlGrava({ ...t.dlDados(), ultimo: t.dia(-7) }); t.dlVarridos({ candidatos: [arq('a.png')] }); assert.ok(t.dlDados().lista);
});
test('erro do Mac ou limpeza desligada: nada sai', () => {
  const t = setup(); t.dlVarridos({ candidatos: [arq('a.png')] }); const antes = t.dlDados().lista;
  t.dlVarridos({ erro: 'sem-acesso' }); assert.deepEqual(t.dlDados().lista, antes); assert.match(t.dlPainelHTML(), /sem acesso/);
  t.dlGrava({ ...t.dlDados(), off: true, lista: null }); t.outroDia(); t.dlVigia(); assert.equal(t.msgs.length, 0);
  t.avisosResolvidosSozinhos(); assert.equal(t.avisos('dl-lista'), 0);
});
test('em uso há mais de 30 dias: um aviso por ciclo, só com arquivo novo, e some quando organiza', () => {
  const t = setup(), uso = (n) => ({ path: `/Users/t/Downloads/${n}`, chegou: 0, por: ['/j/cena.aep'] });
  t.dlVarridos({ uso: [uso('a.png')] }); assert.equal(t.avisos('dl-uso'), 1);
  t.dlGrava({ ...t.dlDados(), uso7: t.dia(-8) }); t.dlVarridos({ uso: [uso('a.png')] }); assert.equal(t.avisos('dl-uso'), 1);
  assert.match(t.dlListaHTML(true), /cena\.aep/);
  t.dlVarridos({ uso: [] }); t.avisosResolvidosSozinhos(); assert.equal(t.avisos('dl-uso'), 0);
});
test('tamanhos e botões do aviso', () => {
  const t = setup(); assert.equal(t.dlTam(1652592947), '1,7 GB'); assert.equal(t.dlTam(850500), '851 KB');
  assert.match(t.noticeBtnsBase({ id: 1, status: 'pending', kind: 'downloads', data: { lista: 'x' } }), /dl-lista.*Ok</);
});
