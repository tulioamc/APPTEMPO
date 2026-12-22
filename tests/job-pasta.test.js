// Pasta do job: sugestão, pergunta ao começar e o que o Mac devolve ao seguir a pasta.
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');

function setup() {
  const msgs = [];
  const m = load(['js/store.js', 'js/domain.js', 'js/notices.js', 'js/job-pasta.js'], ['db', 'jobPastaSugerir', 'jobPastaPerguntar', 'jobPastaGrava', 'jobPastaDe', 'jobPastaEscolhida', 'jobPastasConferidas', 'jobPastasConferir', 'jobPastaCurta', 'avisosResolvidosSozinhos', 'jobPastaVigia'],
    { ACTIONS: {}, CHANGES: {}, VIEWS: {}, S: {}, layers: [], toast() {}, render() {}, icon: () => '', esc: (s) => String(s), $: () => null, $$: () => [], FERIAS_HOJE: false, SCAN_SEEN: null, SCAN_CHANGED: false,
      isMacApp: () => true, confirmBox: async () => true, DESIGN_APP_RE: /photoshop/i, actList: () => [] });
  m.ctx.window.webkit = { messageHandlers: { tempo: { postMessage: (x) => msgs.push(x) } } };
  m.ctx.window.TempoMacJobPasta = true;
  m.db.data = m.db.empty(); m.db.loaded = true;
  m.db.insert('tempo_projects', { id: 'p1', name: 'Redes Sociais Dez 2026' }, true);
  m.db.insert('tempo_projects', { id: 'p2', name: 'Catálogo' }, true);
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

test('pergunta uma vez: não repete com pasta, com "não tem pasta" nem no mesmo dia do "agora não"', () => {
  const t = setup(); const e = { project_id: 'p1', state: 'running' };
  assert.equal(t.jobPastaPerguntar(e).id, 'p1');
  const hoje = new Date(); const d = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;
  t.jobPastaGrava('p1', { adiada: d }); assert.equal(t.jobPastaPerguntar(e), null);
  t.jobPastaGrava('p1', { adiada: '2020-01-01' }); assert.equal(t.jobPastaPerguntar(e).id, 'p1');
  t.jobPastaGrava('p1', { sem: true }); assert.equal(t.jobPastaPerguntar(e), null);
  t.jobPastaGrava('p1', { path: '/x' }); assert.equal(t.jobPastaPerguntar(e), null);
});
test('não pergunta sem projeto, em projeto Contínuo nem no app do Mac antigo', () => {
  const t = setup();
  assert.equal(t.jobPastaPerguntar({ project_id: null, state: 'running' }), null);
  t.db.insert('tempo_status_options', { id: 'c', kind: 'work', name: 'Contínuo', category: 'active' }, true);
  t.db.update('tempo_projects', 'p1', { status_id: 'c' }, true);
  assert.equal(t.jobPastaPerguntar({ project_id: 'p1', state: 'running' }), null);
  t.ctx.window.TempoMacJobPasta = false;
  assert.equal(t.jobPastaPerguntar({ project_id: 'p2', state: 'running' }), null);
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
test('sessão avulsa que ganha projeto depois também pergunta, uma vez só', async () => {
  const t = setup(); const pedidas = [];
  t.ctx.confirmBox = async (o) => { pedidas.push(o.title); return false; };
  t.ctx.setTimeout = (fn) => { fn(); };
  t.db.insert('tempo_time_entries', { id: 's1', project_id: null, state: 'running', segments: [{ s: new Date().toISOString(), e: null }] }, true);
  t.jobPastaVigia(); assert.equal(pedidas.length, 0);
  t.db.update('tempo_time_entries', 's1', { project_id: 'p2' }, true);
  t.jobPastaVigia(); t.jobPastaVigia(); await new Promise(r => setImmediate(r));
  assert.equal(pedidas.length, 1);
});
