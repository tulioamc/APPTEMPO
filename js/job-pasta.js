/* Pasta do job (V3.05.41, etapa 1).
   Ao começar um job no app do Mac, o Tempo pergunta qual é a pasta dele e guarda, no ajuste 'jobPastas',
   { [projeto]: { path, ino, vol, volNome, estado, em } }. Quem acha a pasta é o Mac (JobPastas.swift): pelo número dela
   no disco (ino + vol), que não muda quando a pasta é movida ou renomeada. O site só pergunta, guarda e mostra.
   estado: 'ok' · 'fora' (o HD dela está desligado) · 'lixeira' · 'sumiu'.
   Sem pasta: { sem: true } (não perguntar mais) ou { adiada: 'AAAA-MM-DD' } (perguntar de novo em outro dia). */
const jobPastasTodas = () => db.setting('jobPastas', {}) || {};
const jobPastaDe = (pid) => { const x = jobPastasTodas()[pid]; return x && x.path ? x : null; };
const jobPastaNome = (path) => String(path || '').split('/').filter(Boolean).pop() || '';
const jobPastaMac = () => isMacApp() && !!window.TempoMacJobPasta;   // app do Mac antigo não sabe seguir a pasta: não pergunta
function jobPastaPost(msg) { try { window.webkit.messageHandlers.tempo.postMessage({ type: 'jobPasta', ...msg }); return true; } catch (e) { return false; } }
function jobPastaGrava(pid, dados) {
  const m = { ...jobPastasTodas() };
  if (dados) m[pid] = dados; else delete m[pid];
  db.setSetting('jobPastas', m);
}
/* Caminho curto para mostrar: sem /Users/nome e com o nome que o Finder usa para as nuvens. */
function jobPastaCurta(path) {
  return String(path || '').replace(/^\/Users\/[^/]+\//, '').replace(/^Library\/CloudStorage\/GoogleDrive-[^/]+\//, 'Google Drive/').replace(/^Library\/CloudStorage\//, '').split('/').map(x => x.trim()).filter(Boolean).join(' › ');
}

/* ---------- sugestão ---------- */
/* Pasta do job a partir das pastas dos arquivos já usados no projeto (a mais recente primeiro):
   1) a pasta que tem dentro o modelo (01_ABERTOS, 02_LINKS, 03_PREVIEW, 04_FINAL); 2) a que mais parece com o nome do projeto. */
const JOB_MODELO_RE = /^0[1-4][ _-](abertos|links|preview|final)$/i;
const JOB_FORA_RE = /^\/private\/|\/var\/folders\/|\/Downloads(\/|$)|\/\.Trash(\/|$)/i;
const jobPalavras = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter(x => x.length >= 3 || /^\d+$/.test(x));
function jobPastaSugerir(pastas, nome, cliente = '') {
  const boas = (pastas || []).filter(p => p && p.startsWith('/') && !JOB_FORA_RE.test(p));
  for (const p of boas) { const ps = p.split('/'); const i = ps.findIndex(x => JOB_MODELO_RE.test(x)); if (i > 1) return ps.slice(0, i).join('/'); }
  const doCliente = new Set(jobPalavras(cliente));
  const quer = [...new Set(jobPalavras(nome))].filter(x => !doCliente.has(x) && !/^\d+$/.test(x));
  if (!quer.length) return null;
  const casa = (a, b) => a === b || (a.length >= 3 && b.length >= 3 && !/^\d/.test(a) && (a.startsWith(b) || b.startsWith(a)));   // Dez = Dezembro
  let melhor = null;
  boas.forEach(p => {
    const ps = p.split('/');
    for (let i = ps.length - 1; i > 2; i--) {   // do mais fundo para o mais raso; no empate fica o mais fundo
      const tem = jobPalavras(ps[i]); const n = quer.filter(q => tem.some(t => casa(q, t))).length;
      if (n && (!melhor || n > melhor.n)) melhor = { n, path: ps.slice(0, i + 1).join('/') };
    }
  });
  return melhor && melhor.n >= Math.min(2, quer.length) ? melhor.path : null;
}
/* Pastas dos arquivos de criação das últimas sessões do projeto, da mais recente para a mais antiga. */
function jobPastasUsadas(pid) {
  if (typeof actList !== 'function') return [];
  const recs = db.where('tempo_time_entries', e => e.project_id === pid && entryStart(e))
    .sort((a, b) => new Date(entryStart(b)) - new Date(entryStart(a))).slice(0, 12)
    .flatMap(e => actList(e.id) || []).filter(r => r && r.folder && DESIGN_APP_RE.test(String(r.app || '')))
    .sort((a, b) => new Date(b.to) - new Date(a.to));
  return [...new Set(recs.map(r => r.folder))];
}
function jobPastaSugestao(p) {
  const s = jobPastaSugerir(jobPastasUsadas(p.id), p.name, clientOf(p)?.name || '');
  return s && !Object.entries(jobPastasTodas()).some(([id, x]) => id !== p.id && x.path === s) ? s : null;   // já é de outro job: não sugere
}

/* ---------- pergunta ao começar ---------- */
function jobPastaPerguntar(e) {
  if (!jobPastaMac() || !e || e.state === 'done' || !e.project_id) return null;
  const p = db.get('tempo_projects', e.project_id);
  if (!p || projContinuo(p)) return null;   // Contínuo (fee, reunião de pauta) não é job
  const x = jobPastasTodas()[p.id];
  if (x && (x.path || x.sem || x.adiada === ymd(new Date()))) return null;
  return p;
}
const jobPastaPergunta = { aberta: false };
async function jobPastaAoIniciar(entryId, tentativas = 40) {
  const p = jobPastaPerguntar(db.get('tempo_time_entries', entryId));
  if (!p || jobPastaPergunta.aberta) return;
  // outra pergunta na tela (ex.: "Este tempo é ajuste?"): espera ela fechar; se demorar, pergunta no próximo começo
  if (layers.some(l => l.box.classList.contains('modal'))) { if (tentativas > 0) setTimeout(() => jobPastaAoIniciar(entryId, tentativas - 1), 1500); return; }
  jobPastaPergunta.aberta = true;
  try {
    const sug = jobPastaSugestao(p);
    const r = await confirmBox({
      title: 'Qual é a pasta deste job?',
      body: `<div class="stack jp-corpo"><b>${esc(p.name)}</b>${sug
        ? `<div class="jp-sug"><span class="small muted">Parece ser esta, pelos arquivos que você já abriu:</span><b>${esc(jobPastaNome(sug))}</b><span class="small muted">${esc(jobPastaCurta(sug))}</span><button type="button" class="btn sm" data-x="outra" data-tip="Abre o seletor para escolher outra pasta">Escolher outra</button></div>`
        : '<span>Escolha a pasta principal do job, a que tem 01_ABERTOS, 02_LINKS, 03_PREVIEW e 04_FINAL dentro.</span>'}<span class="small muted">Se você mover ou renomear a pasta depois, o Tempo continua achando.</span></div>`,
      ok: sug ? 'Usar esta pasta' : 'Escolher pasta', no: 'Agora não',
      extra: [['sem', 'Não tem pasta', 'Não pergunta mais neste projeto. Dá para escolher depois, na Visão geral do projeto']]
    });
    if (r === 'sem') jobPastaGrava(p.id, { sem: true });
    else if (r === false) jobPastaGrava(p.id, { adiada: ymd(new Date()) });
    else if (r === true && sug) jobPastaPost({ acao: 'usar', pid: p.id, path: sug });
    else jobPastaEscolher(p.id);
  } finally { jobPastaPergunta.aberta = false; }
}
/* Começou um job: sessão rodando com um projeto. Vale para o play, para "Trocar de projeto" e para a sessão avulsa que
   ganhou projeto depois (o jeito mais comum quando o Tempo detecta o Photoshop sozinho). */
let _jobVisto = '';
function jobPastaVigia() {
  if (!db.loaded || !jobPastaMac()) return;
  const e = activeEntry(); const k = e && e.state === 'running' && e.project_id ? `${e.id}:${e.project_id}` : '';
  if (k === _jobVisto) return;
  _jobVisto = k;
  if (k) setTimeout(() => jobPastaAoIniciar(e.id), 900);
}
setInterval(jobPastaVigia, 2000);
function jobPastaEscolher(pid) {
  if (!jobPastaMac()) return toast('A pasta do job é escolhida no app do Mac.');
  const p = db.get('tempo_projects', pid); if (!p) return;
  const x = jobPastaDe(pid);
  // abre o seletor perto de onde a pasta deve estar: a atual, a sugerida, o último arquivo usado ou a do job escolhido por último
  const ult = Object.values(jobPastasTodas()).filter(y => y.path).sort((a, b) => String(b.em || '').localeCompare(String(a.em || '')))[0];
  const inicio = x?.path || jobPastaSugestao(p) || jobPastasUsadas(pid).find(f => !JOB_FORA_RE.test(f)) || ult?.path || '';
  jobPastaPost({ acao: 'escolher', pid, nome: p.name, inicio });
}

/* ---------- respostas do Mac ---------- */
/* Escolhida no seletor ou aceita na sugestão. r: { path, ino, vol, volNome } ou { erro }. */
async function jobPastaEscolhida(pid, r) {
  const p = db.get('tempo_projects', pid); if (!p || !r) return;
  if (r.erro) { toast(r.erro); return; }
  const outros = Object.entries(jobPastasTodas()).filter(([id, x]) => id !== pid && x.path && ((x.ino && x.ino === r.ino && x.vol === r.vol) || x.path === r.path)).map(([id]) => db.get('tempo_projects', id)?.name).filter(Boolean);
  if (outros.length && !await confirmBox({ title: 'Esta pasta já é de outro job', body: `“${esc(jobPastaNome(r.path))}” já está ligada a <b>${outros.map(esc).join(', ')}</b>. Usar também em <b>${esc(p.name)}</b>?`, ok: 'Usar nos dois' })) return;
  const antes = jobPastaDe(pid);
  jobPastaGrava(pid, { path: r.path, ino: r.ino || '', vol: r.vol || '', volNome: r.volNome || '', estado: 'ok', em: nowISO() });
  if (!antes || antes.path !== r.path) logEvent('project', pid, 'pasta', `Pasta do job: ${jobPastaNome(r.path)}`, antes?.path || null, r.path);
  toast(`Pasta do job: ${jobPastaNome(r.path)}`);
}
/* Conferência: o Mac devolve onde cada pasta está agora. Só grava o que mudou. */
function jobPastasConferidas(lista) {
  const m = { ...jobPastasTodas() }; let mudou = false;
  (lista || []).forEach(r => {
    const x = m[r.pid]; if (!x || !x.path || !r.estado) return;
    if (r.de !== x.path) return;   // a pasta foi trocada no app enquanto o Mac conferia a antiga
    const novo = { ...x, estado: r.estado };
    if (r.estado === 'ok') Object.assign(novo, { path: r.path, ino: r.ino || x.ino, vol: r.vol || x.vol, volNome: r.volNome || x.volNome });
    if (['estado', 'path', 'ino', 'vol', 'volNome'].every(k => (novo[k] || '') === (x[k] || ''))) return;
    m[r.pid] = novo; mudou = true;
    if (novo.path !== x.path) logEvent('project', r.pid, 'pasta', `Pasta do job ${jobPastaNome(novo.path) === jobPastaNome(x.path) ? 'mudou de lugar' : `agora se chama ${jobPastaNome(novo.path)}`}`, x.path, novo.path);
    const p = db.get('tempo_projects', r.pid);
    if (p && ['sumiu', 'lixeira'].includes(novo.estado) && novo.estado !== x.estado) addNotice({
      kind: 'pasta', key: `pasta:${r.pid}:${ymd(new Date())}`, title: novo.estado === 'lixeira' ? `A pasta do job ${p.name} está na Lixeira` : `Não acho mais a pasta do job ${p.name}`,
      body: `Era ${jobPastaCurta(x.path)}. ${novo.estado === 'lixeira' ? 'Tire da Lixeira ou escolha outra.' : 'Ela pode ter sido apagada ou levada para outro disco.'}`, data: { pasta_pid: r.pid } }, true);
  });
  if (mudou) db.setSetting('jobPastas', m);
}
/* Motivo para o aviso da pasta sair sozinho (notices.js); null = ainda vale. */
function jobPastaAvisoResolvido(pid) {
  const x = jobPastaDe(pid);
  if (!db.get('tempo_projects', pid)) return 'o projeto não existe mais';
  if (!x) return 'o job não tem mais pasta';
  return ['sumiu', 'lixeira'].includes(x.estado) ? null : 'a pasta foi encontrada';
}
let _jobConferidoEm = 0;
function jobPastasConferir(minMs = 0) {
  if (!db.loaded || !jobPastaMac() || Date.now() - _jobConferidoEm < minMs) return;
  const lista = Object.entries(jobPastasTodas()).filter(([pid, x]) => x.path && db.get('tempo_projects', pid)).map(([pid, x]) => ({ pid, path: x.path, ino: x.ino || '', vol: x.vol || '' }));
  if (!lista.length) return;
  _jobConferidoEm = Date.now();
  jobPastaPost({ acao: 'conferir', lista });
}
if (window.TempoBridge) {
  window.TempoBridge.jobPastaEscolhida = (pid, r) => { jobPastaEscolhida(pid, r); };
  window.TempoBridge.jobPastasConferidas = (l) => { try { jobPastasConferidas(l); } catch (e) { console.warn('jobPastas', e); } };
}
setInterval(() => jobPastasConferir(5 * 60e3), 20000);
window.addEventListener('focus', () => jobPastasConferir(60e3));

/* ---------- Visão geral do projeto ---------- */
function jobPastaLinhaHTML(p) {
  const x = jobPastaDe(p.id), mac = jobPastaMac();
  if (!x && !mac) return '';
  const est = { fora: ['fora do ar', `O disco ${x?.volNome ? `“${x.volNome}”` : 'dela'} está desligado. Volta sozinha quando ele for ligado`], lixeira: ['na Lixeira', 'Tire da Lixeira ou escolha outra pasta'], sumiu: ['não encontrada', 'Foi apagada ou levada para outro disco. Escolha a pasta de novo'] }[x?.estado];
  const nome = !x ? '' : mac && !est
    ? `<button type="button" class="btn sm jp-nome" data-x="jp-abrir" data-tip="${esc(`Abrir no Finder\n${jobPastaCurta(x.path)}`)}">${icon('folder')} <span>${esc(jobPastaNome(x.path))}</span></button>`
    : `<span class="jp-nome-t" data-tip="${esc(jobPastaCurta(x.path))}">${esc(jobPastaNome(x.path))}</span>`;
  return `<div class="pd-ov-l"><span class="k" data-tip="A pasta do job no computador. O Tempo continua achando mesmo se ela for movida ou renomeada">Pasta do job</span><div class="row">${nome}${est ? `<span class="tag ${x.estado === 'fora' ? 'c-gray' : 'c-red'}" data-tip="${esc(est[1])}">${est[0]}</span>` : ''}${mac ? `<button type="button" class="btn sm" data-x="jp-trocar" data-tip="${x ? 'Escolher outra pasta para este job' : 'Escolher a pasta deste job'}">${x ? 'Trocar' : 'Escolher pasta'}</button>` : ''}</div></div>`;
}
/* Cliques da gaveta do projeto; devolve true se era daqui. */
function jobPastaClique(x, pid) {
  if (x === 'jp-trocar') { jobPastaEscolher(pid); return true; }
  if (x === 'jp-abrir') { const j = jobPastaDe(pid); if (j) jobPastaPost({ acao: 'abrir', pid, path: j.path, ino: j.ino || '', vol: j.vol || '' }); return true; }
  return false;
}
ACTIONS['jp-aviso'] = (el) => { const n = db.get('tempo_notices', el.dataset.id); if (n?.data?.pasta_pid) jobPastaEscolher(n.data.pasta_pid); };
