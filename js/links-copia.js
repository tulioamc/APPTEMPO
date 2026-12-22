/* Cópia de links para a _links (V3.05.47, pasta do job etapa 2). Uma vez por dia o Mac lê os arquivos de cada job novo e
   copia para a _links da frente o que eles usam de fora da pasta do job. Sempre copia, nunca move (LinksRegistro.swift).
   Só entra job com pasta montada pelo Tempo (jobPastas[pid].frentes); nos antigos nada muda.
   Ajuste 'jobLinks': { [projeto]: { em, total, esperando, naoLidos, problemas: [{ origem, frente, estado, tam, por, inicio?, fim? }], vistos: [chave], erro? } }.
   Ajuste 'marcaPastas': { [cliente]: { path, ino, vol, volNome } }: logo e marca do cliente, que ficam sem cópia. */
const LC = { pedido: 0, rodando: false };
const lcTodos = () => db.setting('jobLinks', {}) || {};
const lcDe = (pid) => lcTodos()[pid] || null;
const lcMarca = (cid) => (cid && (db.setting('marcaPastas', {}) || {})[cid]) || null;
const lcMac = () => isMacApp() && !!window.TempoMacLinksCopia;
const lcChave = (x) => [x.frente, x.origem, x.inicio || '', x.fim || '', x.estado].join('|');
const lcNome = (x) => x.inicio ? `${x.inicio.replace(/[ _.-]+$/, '') || 'Sequência'} (sequência)` : String(x.origem || '').split('/').pop();
const LC_ESTADO = {
  conflito: ['c-yellow', 'mudou dos dois lados', 'O original e a cópia foram editados. O que perder vai para a _arquivado'],
  grande: ['c-gray', 'acima de 500 MB', 'Só copio se você mandar'],
  sumiu: ['c-red', 'link quebrado', 'O arquivo não está mais nesse lugar'],
  pasta: ['c-gray', 'pasta inteira', 'O arquivo aponta para uma pasta, sem dizer quais quadros usa'],
  erro: ['c-red', 'não copiou', 'Disco cheio, sem acesso ou arquivo mudando. Tento de novo na próxima conferência']
};
/* Jobs que entram: pasta montada pelo Tempo, encontrada, e projeto ainda aberto. */
function lcVale(pid) {
  const x = jobPastaDe(pid), p = db.get('tempo_projects', pid);
  return !!(x && x.frentes && p && !p.archived && (!x.estado || x.estado === 'ok') && !['done', 'cancelled'].includes(statusCat(p.status_id)));
}
function lcPedir(pids, respostas) {
  if (!db.loaded || !lcMac() || LC.rodando || !pids.length) return false;
  const jobs = pids.map(pid => {
    const x = jobPastaDe(pid), m = lcMarca(db.get('tempo_projects', pid)?.client_id);
    return { pid, path: x.path, ino: x.ino || '', vol: x.vol || '', ...(m ? { marca: { path: m.path, ino: m.ino || '', vol: m.vol || '' } } : {}), ...(respostas ? { respostas } : {}) };
  });
  try { window.webkit.messageHandlers.tempo.postMessage({ type: 'links', acao: 'copiar', jobs }); } catch (e) { return false; }
  LC.pedido = Date.now(); LC.rodando = true;
  return true;
}
function lcVigia() {
  if (LC.rodando && Date.now() - LC.pedido > 2 * 36e5) LC.rodando = false;   // o Mac não respondeu
  if (!db.loaded || !lcMac() || LC.rodando || Date.now() - LC.pedido < 36e5) return;
  const hoje = ymd(new Date()), t = lcTodos();
  lcPedir(Object.keys(jobPastasTodas()).filter(pid => lcVale(pid) && t[pid]?.em !== hoje));
}
/* Resposta do Mac: um resumo por job. Aviso só quando aparece problema que ele ainda não viu. */
function lcCopiados(lista) {
  LC.rodando = false;
  const m = { ...lcTodos() }, hoje = ymd(new Date());
  (lista || []).forEach(r => {
    const p = r && db.get('tempo_projects', r.pid); if (!p) return;
    const antes = m[r.pid] || {};
    if (r.erro) { m[r.pid] = { ...antes, erro: r.erro }; return; }   // sem "em": tenta de novo na próxima hora
    const prob = r.problemas || [], vistos = new Set(antes.vistos || []), novos = prob.filter(x => !vistos.has(lcChave(x)));
    m[r.pid] = { em: hoje, total: r.total || 0, esperando: r.esperando || 0, naoLidos: (r.naoLidos || []).length, problemas: prob, vistos: prob.map(lcChave) };
    if (novos.length) {
      const n = prob.length, q = [...new Set(prob.map(x => (LC_ESTADO[x.estado] || LC_ESTADO.erro)[1]))];
      db.where('tempo_notices', a => a.kind === 'linksjob' && a.status === 'pending' && a.data?.links_pid === r.pid).forEach(a => decideNotice(a, 'accepted', 'Resolvido: entrou no aviso mais novo'));
      addNotice({ kind: 'linksjob', key: `linksjob:${r.pid}:${crypto.randomUUID()}`, title: `${n} link${n === 1 ? '' : 's'} de ${p.name} para resolver`, body: `${q.join(', ')}. Nada foi movido nem apagado.`, data: { links_pid: r.pid } }, true);
    }
  });
  db.setSetting('jobLinks', m);
}
/* Motivo para o aviso sair sozinho (notices.js); null = ainda vale. */
function lcAvisoResolvido(pid) {
  if (!db.get('tempo_projects', pid)) return 'o projeto não existe mais';
  if (!jobPastaDe(pid)) return 'o job não tem mais pasta';
  return (lcDe(pid)?.problemas || []).length ? null : 'os links foram resolvidos';
}
if (window.TempoBridge) window.TempoBridge.linksCopiados = (l) => { try { lcCopiados(l); } catch (e) { console.warn('jobLinks', e); } };
setInterval(lcVigia, 60e3);

/* ---------- Visão geral do projeto ---------- */
function lcLinhasHTML(p) {
  const x = jobPastaDe(p.id); if (!x || !x.frentes) return '';
  const l = lcDe(p.id), mac = lcMac(), n = (l?.problemas || []).length, m = lcMarca(p.client_id);
  const texto = !l?.em ? 'Ainda não conferi' : `${l.total} na _links${l.esperando ? ` · ${l.esperando} esperando` : ''}`;
  const dica = !l?.em ? 'Confere uma vez por dia' : `Última conferência: ${fmtDate(l.em)}${l.esperando ? '\nEsperando: arquivo só na nuvem ou HD desligado' : ''}${l.naoLidos ? `\n${l.naoLidos} arquivo${l.naoLidos === 1 ? '' : 's'} sem leitura agora` : ''}`;
  return `<div class="pd-ov-l"><span class="k" data-tip="O que os arquivos do job usam de fora é copiado para a _links da frente. Os originais não saem do lugar">Links do job</span><div class="row"><span data-tip="${esc(dica)}">${texto}</span>${l?.erro ? `<span class="tag c-red" data-tip="Tento de novo sozinho">${l.erro === 'marca' ? 'pasta de marca não encontrada' : l.erro === 'pasta' ? 'pasta não encontrada' : 'não consegui gravar'}</span>` : ''}${n ? `<button type="button" class="btn sm primary" data-x="lc-ver" data-tip="Links que precisam de você">${n} para resolver</button>` : ''}${mac ? '<button type="button" class="btn sm" data-x="lc-agora" data-tip="Confere e copia agora, sem esperar a conferência do dia">Conferir agora</button>' : ''}</div></div>
  ${p.client_id && (mac || m) ? `<div class="pd-ov-l"><span class="k" data-tip="Pasta com logo e marca do cliente. O que está nela é usado de lá, sem cópia por job">Marca do cliente</span><div class="row">${m ? `<span class="jp-nome-t" data-tip="${esc(jobPastaCurta(m.path))}">${esc(jobPastaNome(m.path))}</span>` : ''}${mac ? `<button type="button" class="btn sm" data-x="lc-marca" data-tip="Vale para todos os jobs deste cliente">${m ? 'Trocar' : 'Escolher pasta'}</button>` : ''}</div></div>` : ''}`;
}
/* Cliques da gaveta do projeto; devolve true se era daqui. */
function lcClique(x, pid) {
  if (x === 'lc-ver') { lcAbrir(pid); return true; }
  if (x === 'lc-agora') { toast(LC.rodando ? 'Já estou conferindo.' : !lcVale(pid) ? 'A pasta do job não está disponível agora.' : lcPedir([pid]) ? 'Conferindo os links. Arquivo pesado pode levar alguns minutos.' : 'Não consegui falar com o app do Mac.'); return true; }
  if (x === 'lc-marca') {
    const p = db.get('tempo_projects', pid), c = p && clientOf(p); if (!c) return true;
    jobPastaPost({ acao: 'escolher', pid: `marca:${c.id}`, nome: c.name, titulo: `Pasta de logo e marca: ${c.name}`, inicio: lcMarca(c.id)?.path || jobPastaDe(pid)?.path || '' });
    return true;
  }
  return false;
}
/* Pasta de marca escolhida no seletor do Mac. */
function lcMarcaEscolhida(cid, r) {
  const c = db.get('tempo_clients', cid); if (!c || !r) return;
  if (r.erro) { toast(r.erro); return; }
  // a pasta de um job (ou uma acima dela) como marca deixaria links de fora sem cópia
  const job = Object.values(jobPastasTodas()).find(x => x.path && (x.path === r.path || x.path.startsWith(r.path + '/')));
  if (job) { toast('Essa pasta tem um job dentro. Escolha só a pasta de logo e marca.'); return; }
  db.setSetting('marcaPastas', { ...(db.setting('marcaPastas', {}) || {}), [cid]: { path: r.path, ino: r.ino || '', vol: r.vol || '', volNome: r.volNome || '' } });
  toast(`Marca de ${c.name}: ${jobPastaNome(r.path)}`);
}

/* ---------- lista para resolver ---------- */
function lcListaHTML(pid) {
  const l = lcDe(pid), prob = l?.problemas || [], mac = lcMac();
  const bot = (i, quer, nome, tip, cor = '') => `<button type="button" class="btn sm ${cor}" data-lc="${quer}" data-i="${i}" data-tip="${tip}">${nome}</button>`;
  return `<div class="dh"><h2>Links para resolver</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div><div class="db stack"><span class="small muted">Links de ${esc(db.get('tempo_projects', pid)?.name || '')} que precisam de você. Os originais nunca são movidos nem apagados.</span>
    <div class="dl-l">${prob.map((x, i) => { const [cor, nome, tip] = LC_ESTADO[x.estado] || LC_ESTADO.erro; return `<div class="lc-i"><div class="dl-t"><span class="dl-n" data-tip="${esc(jobPastaCurta(x.origem))}">${esc(lcNome(x))}</span><span class="small muted lc-p">${esc(x.frente)} · usado em ${esc((x.por || []).map(y => y.split('/').pop()).join(', '))}</span></div><span class="tag ${cor}" data-tip="${esc(tip)}">${nome}${x.estado === 'grande' ? ` (${dlTam(x.tam)})` : ''}</span>${mac ? `<div class="row gap-s">${x.estado === 'conflito' ? bot(i, 'original', 'Vale o original', 'Copia o original de novo; a cópia de agora vai para a _arquivado', 'primary') + bot(i, 'copia', 'Vale a cópia', 'Mantém a cópia como está') : ''}${x.estado === 'grande' ? bot(i, 'copiar', 'Copiar', 'Copia mesmo sendo grande', 'primary') : ''}${x.estado !== 'conflito' ? bot(i, 'deixar', 'Deixar assim', 'Não copia e não avisa mais deste link') : ''}</div>` : ''}</div>`; }).join('') || '<span class="faint small">Nada para resolver.</span>'}</div></div>`;
}
function lcAbrir(pid) {
  const l = openLayer({ wide: true, render: () => lcListaHTML(pid) });
  l.box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-lc]'); if (!b) return;
    const t = lcTodos(), d = t[pid], x = d?.problemas?.[Number(b.dataset.i)]; if (!x) return;
    if (LC.rodando) return toast('Ainda estou conferindo. Tente em um minuto.');
    if (!lcVale(pid)) return toast('A pasta do job não está disponível agora.');
    if (!lcPedir([pid], [{ origem: x.origem, frente: x.frente, inicio: x.inicio, fim: x.fim, quer: b.dataset.lc }].map(r => JSON.parse(JSON.stringify(r))))) return toast('Não consegui falar com o app do Mac.');
    // sai da lista já; se não der certo, a resposta do Mac traz de volta
    db.setSetting('jobLinks', { ...t, [pid]: { ...d, problemas: d.problemas.filter(y => y !== x) } });
    l.refresh();
  });
}
ACTIONS['lc-aviso'] = (el) => { const n = db.get('tempo_notices', el.dataset.id); if (n?.data?.links_pid) lcAbrir(n.data.links_pid); };
