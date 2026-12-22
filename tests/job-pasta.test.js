// Pasta do job: sugestão, pergunta ao criar o projeto e o que o Mac devolve ao seguir a pasta.
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');

function setup() {
  const msgs = [];
  const m = load(['js/store.js', 'js/domain.js', 'js/notices.js', 'js/job-pasta.js'], ['db', 'jobPastaSugerir', 'jobPastaPerguntar', 'jobPastaGrava', 'jobPastaDe', 'jobPastaEscolhida', 'jobPastasConferidas', 'jobPastasConferir', 'jobPastaCurta', 'avisosResolvidosSozinhos', 'jobPastaVigia', 'jobFrentesLer', 'jobFrentesSugeridas'],
    { ACTIONS: {}, CHANGES: {}, VIEWS: {}, S: {}, layers: [], toast() {}, render() {}, icon: () => '', esc: (s) => String(s), $: () => null, $$: () => [], FERIAS_HOJE: false, SCAN_SEEN: null, SCAN_CHANGED: false,
      isMacApp: () => true, confirmBox: async () => true, DESIGN_APP_RE: /photoshop/i, actList: () => [] });
  m.ctx.window.webkit = { messageHandlers: { tempo: { postMessage: (x) => msgs.push(x) } } };
  m.ctx.window.TempoMacJobPasta = true; m.ctx.window.TempoMacJobFrentes = true;
  m.ctx.statusCat = (id) => m.db.get('tempo_status_options', id)?.category;   // vem de view-timesheet.js
  m.db.data = m.db.empty(); m.db.loaded = true;
  m.db.insert('tempo_projects', { id: 'p1', name: 'Redes Sociais Dez 2026', created_at: '2026-12-01T12:00:00Z' }, true);
  m.db.insert('tempo_projects', { id: 'p2', name: 'Catálogo', created_at: '2026-12-01T12:00:00Z' }, true);
  return { ...m, msgs };
}

const DRIVE = '/Users/t/Library/CloudStorage/GoogleDrive-a@b.c/Drives compartilhados/CLIENTES 2026/1. BEM BRASIL';

test('sugestão: a pasta acima do modelo (01_ABERTOS, 02_LINKS…)', () => {
  const t = setup();
  assert.equal(t.jobPastaSugerir(['/Users/t/Downloads', '/Users/t/BAQUER Dropbox/X/JOB REEL/01_ABERTOS/_versoes'], 'Outro nome'), '/Users/t/BAQUER Dropbox/X/JOB REEL');
});
test('sugestão: sem o modelo, a pasta que mais parece com o nome do projeto, a mais funda no empate', () => {
  const t = setup();
  assert.equal(t.jobPastaSugerir([`${DRIVE}/REDES SOCIAIS /BEM BRASIL | REDES DEZEMBRO V02/Post 07 - Fim de Ano/Arquivo`], 'Redes Sociais · Dez 2026', 'Bem Brasil'), `${DRIVE}/REDES SOCIAIS /BEM BRASIL | REDES DEZEMBRO V02`);
  assert.equal(t.jobPastaSugerir([`${DRIVE}/CATÁLOGO/Base Catálogo/Fotos Novas`], 'Bem Brasil Embalagem', 'Bem Brasil'), null);
});
test('sugestão: Downloads, Lixeira e temporários nunca entram', () => {
  const t = setup();
  assert.equal(t.jobPastaSugerir(['/Users/t/Downloads/Catálogo', '/private/var/folders/zn/Catálogo', '/Users/t/.Trash/Catálogo'], 'Catálogo'), null);
});

const hojeYmd = () => { const h = new Date(); return `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, '0')}-${String(h.getDate()).padStart(2, '0')}`; };
const novo = (t, o = {}) => t.db.insert('tempo_projects', { id: 'n1', name: 'Reels Natal', client_id: 'c1', created_at: '2027-01-10T12:00:00Z', ...o }, true);

test('projeto novo: pergunta até ter pasta, "não tem pasta" ou "agora não" no mesmo dia', () => {
  const t = setup(); const p = novo(t);
  assert.equal(t.jobPastaPerguntar(p), true);
  t.jobPastaGrava('n1', { adiada: hojeYmd() }); assert.equal(t.jobPastaPerguntar(p), false);
  t.jobPastaGrava('n1', { adiada: '2020-01-01' }); assert.equal(t.jobPastaPerguntar(p), true);
  t.jobPastaGrava('n1', { sem: true }); assert.equal(t.jobPastaPerguntar(p), false);
  t.jobPastaGrava('n1', { path: '/x' }); assert.equal(t.jobPastaPerguntar(p), false);
});
test('nunca pergunta em projeto antigo, importado, Contínuo, concluído nem no app do Mac antigo', () => {
  const t = setup();
  t.db.insert('tempo_status_options', { id: 'c', kind: 'work', name: 'Contínuo', category: 'active' }, true);
  t.db.insert('tempo_status_options', { id: 'd', kind: 'work', name: 'Concluído', category: 'done' }, true);
  assert.equal(t.jobPastaPerguntar(novo(t, { id: 'a', created_at: '2026-12-22T19:00:00Z' })), false);
  assert.equal(t.jobPastaPerguntar(novo(t, { id: 'b', imported_from: 'notion' })), false);
  assert.equal(t.jobPastaPerguntar(novo(t, { id: 'c1', status_id: 'c' })), false);
  assert.equal(t.jobPastaPerguntar(novo(t, { id: 'd1', status_id: 'd' })), false);
  const p = novo(t); t.ctx.window.TempoMacJobFrentes = false;
  assert.equal(t.jobPastaPerguntar(p), false);
});
test('frentes: uma por linha, sem número, sem barra e sem repetir', () => {
  const t = setup();
  assert.deepEqual([...t.jobFrentesLer('1. Roteiro\n 2) Concept \n\nroteiro\nFoto/Vídeo\n.oculta')], ['Roteiro', 'Concept', 'Foto-Vídeo', 'oculta']);
  assert.deepEqual([...t.jobFrentesSugeridas(novo(t, { id: 'm', name: 'Mascote Tutu' }))], ['Ilustração', 'Animação']);
});
test('projeto recém-criado: pergunta uma vez e pede ao Mac para montar', async () => {
  const t = setup(); const pedidas = [];
  t.ctx.confirmBox = async (o) => { pedidas.push(o.title); return true; };
  t.ctx.$ = () => ({ value: 'Roteiro\nAnimação', checked: true });
  t.jobPastaVigia(); assert.equal(pedidas.length, 0);   // só há projetos antigos
  novo(t); t.jobPastaVigia(); t.jobPastaVigia(); await new Promise(r => setImmediate(r)); t.jobPastaVigia();
  assert.equal(pedidas.length, 1);
  const m = t.msgs.find(x => x.acao === 'montar');
  assert.equal(m.pid, 'n1'); assert.equal(m.existente, false); assert.equal(m.cliente, true); assert.deepEqual([...m.frentes], ['Roteiro', 'Animação']);
  await t.jobPastaEscolhida('n1', { path: '/j/Reels Natal', ino: '5', vol: 'V', frentes: ['1. Roteiro', '2. Animação'] });
  assert.deepEqual([...t.jobPastaDe('n1').frentes], ['1. Roteiro', '2. Animação']);
  t.jobPastasConferidas([{ pid: 'n1', de: '/j/Reels Natal', estado: 'ok', path: '/k/Reels', ino: '5', vol: 'V' }]);
  assert.equal(t.jobPastaDe('n1').frentes.length, 2);   // seguir a pasta não perde as frentes
});

test('segue a pasta movida ou renomeada e guarda o caminho novo', async () => {
  const t = setup();
  await t.jobPastaEscolhida('p1', { path: '/a/JOB', ino: '10', vol: 'V', volNome: 'HD' });
  t.jobPastasConferir();
  assert.equal(t.msgs[0].acao, 'conferir'); assert.equal(t.msgs[0].lista[0].ino, '10');
  t.jobPastasConferidas([{ pid: 'p1', de: '/a/JOB', estado: 'ok', path: '/b/JOB NOVO', ino: '10', vol: 'V', volNome: 'HD' }]);
  assert.equal(t.jobPastaDe('p1').path, '/b/JOB NOVO');
  // resposta atrasada sobre a pasta antiga não desfaz
  t.jobPastasConferidas([{ pid: 'p1', de: '/a/JOB', estado: 'sumiu' }]);
  assert.equal(t.jobPastaDe('p1').estado, 'ok');
});
test('HD desligado = fora do ar, sem aviso; sumiu = aviso, que sai sozinho quando ela volta', async () => {
  const t = setup(); const avisos = () => t.db.where('tempo_notices', n => n.kind === 'pasta' && n.status === 'pending').length;
  await t.jobPastaEscolhida('p1', { path: '/a/JOB', ino: '10', vol: 'V' });
  t.jobPastasConferidas([{ pid: 'p1', de: '/a/JOB', estado: 'fora' }]);
  assert.equal(t.jobPastaDe('p1').estado, 'fora'); assert.equal(avisos(), 0);
  t.jobPastasConferidas([{ pid: 'p1', de: '/a/JOB', estado: 'sumiu' }]);
  t.avisosResolvidosSozinhos(); assert.equal(avisos(), 1);
  t.jobPastasConferidas([{ pid: 'p1', de: '/a/JOB', estado: 'ok', path: '/a/JOB', ino: '10', vol: 'V' }]);
  t.avisosResolvidosSozinhos(); assert.equal(avisos(), 0);
});
test('sem mudança, a conferência não grava nada', async () => {
  const t = setup();
  await t.jobPastaEscolhida('p1', { path: '/a/JOB', ino: '10', vol: 'V', volNome: 'HD' });
  const rev = t.db.setRev;
  t.jobPastasConferidas([{ pid: 'p1', de: '/a/JOB', estado: 'ok', path: '/a/JOB', ino: '10', vol: 'V', volNome: 'HD' }]);
  assert.equal(t.db.setRev, rev);
});
