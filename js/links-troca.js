/* Troca de links por script do próprio programa (V3.05.46, pasta do job etapa 4). Quem troca é o Mac (LinksTroca.swift e
   LinksTrocaMac.swift): Photoshop, Illustrator e After, sempre numa cópia, e o arquivo só é substituído depois de conferido.
   Teste: o arquivo escolhido é copiado com os links para uma pasta à parte e a troca acontece lá.
   Automática: só nos jobs com pasta montada pelo Tempo, com o Mac parado há 20 min ou a partir de um horário. Cada rodada para se ele
   voltar a mexer no Mac e continua na próxima parada; quando chega ao fim, sai um aviso só.
   Ajuste 'linksTroca': { modo: 'ocioso' | 'hora' (sem = desligada), hora, em: último ciclo completo, desde, linhas: [ainda sem aviso],
   tentar: quando voltar ao que ficou esperando,
   ultima: { em, linhas, esperando, espera: [{ nome, motivo }], fora }, teste: resposta do Mac { nome, pasta, linhas, copiados, sem } ou { erro } }. */
const LT = { rodando: false, trocando: 0, pedido: 0, ciclo: '' };
const LT_PARADO = 20, LT_PARADO_HORA = 5, LT_JANELA = 240, LT_ESPERA = 60;   // minutos: parado, parado no horário escolhido, por quanto tempo ele tenta, e quando volta ao que ficou esperando
const ltDados = () => db.setting('linksTroca', {}) || {};
const ltGrava = (d) => db.setSetting('linksTroca', d);
const ltMac = () => isMacApp() && !!window.TempoMacLinks;
const ltPost = (msg) => { try { window.webkit.messageHandlers.tempo.postMessage({ type: 'links', ...msg }); return true; } catch (e) { return false; } };
const LT_FIM = { trocado: ['c-green', 'trocado'], esperar: ['c-gray', 'espera'], pulou: ['c-yellow', 'pulou'], erro: ['c-red', 'não trocou'] };
const LT_SEM = { grande: 'acima de 500 MB', nuvem: 'só na nuvem', sumiu: 'link quebrado', fora: 'HD desligado', pasta: 'pasta sem lista de quadros', erro: 'não copiou', conflito: 'mudou dos dois lados' };
function ltLinhaHTML(x) {
  const [cor, nome] = LT_FIM[x.fim] || LT_FIM.erro;
  return `<div class="row between" style="gap:12px;align-items:flex-start"><span style="min-width:0;overflow-wrap:anywhere">${esc(x.nome)}<br><span class="muted">${x.fim === 'trocado' ? `${x.n} link${x.n === 1 ? '' : 's'}` : esc(x.motivo || '')}</span></span><span class="tag ${cor}">${nome}</span></div>`;
}
function ltTesteHTML(t) {
  if (LT.rodando) return '<div class="muted">Testando. O programa abre escondido; um arquivo pesado pode levar alguns minutos.</div>';
  if (!t) return '';
  if (t.erro) return `<div class="row"><span class="tag c-red">não testei</span><span class="muted">${esc(t.erro)}</span></div>`;
  const l = t.linhas || [], sem = t.sem || [];
  return `<div><b>Teste: ${esc(t.nome)}</b> <span class="muted">· ${t.copiados} link${t.copiados === 1 ? '' : 's'} copiado${t.copiados === 1 ? '' : 's'}</span></div>
    ${l.map(ltLinhaHTML).join('') || '<div class="muted">Esse arquivo não tem link de fora para trocar.</div>'}
    ${sem.length ? `<div class="muted">Sem cópia: ${sem.slice(0, 8).map(x => `${esc(x.nome)} (${LT_SEM[x.estado] || esc(x.estado)})`).join(', ')}${sem.length > 8 ? ` e mais ${sem.length - 8}` : ''}.</div>` : ''}`;
}
/* Ciclo do dia que ainda falta fazer, ou null. No horário, a madrugada depois da meia-noite ainda é do dia em que começou. */
function ltCiclo(d, agora = new Date()) {
  if (!d.modo) return null;
  let dia = new Date(agora);
  if (d.modo === 'hora') {
    const [h, m] = String(d.hora || '02:00').split(':').map(Number), passou = (agora.getHours() * 60 + agora.getMinutes() - h * 60 - m + 1440) % 1440;
    if (passou >= LT_JANELA) return null;
    dia = new Date(agora.getTime() - passou * 60e3);
  }
  const c = ymd(dia);
  return d.em === c && !(d.tentar && +agora >= d.tentar) ? null : c;
}
/* De 5 em 5 minutos pergunta ao Mac se já dá: quem sabe se ele está parado é o Mac. */
function ltVigia() {
  if (!db.loaded || !isMacApp() || !window.TempoMacLinksTroca || LT.rodando) return;
  if (LT.trocando && Date.now() - LT.trocando < 6 * 36e5) return;
  const d = ltDados(), ciclo = ltCiclo(d);
  if (!ciclo || Date.now() - LT.pedido < 5 * 60e3) return;
  const pids = Object.keys(jobPastasTodas()).filter(lcVale);
  // a conferência do dia (links-copia.js) vai primeiro: é ela que acha o que tem para trocar
  if (LC.rodando || (Date.now() - LC.pedido >= 36e5 && pids.some(p => lcDe(p)?.em !== ymd(new Date())))) return;
  const jobs = pids.map(pid => { const x = jobPastaDe(pid); return { pid, path: x.path, ino: x.ino || '', vol: x.vol || '' }; });
  LT.pedido = Date.now();
  if (jobs.length && ltPost({ acao: 'trocar', jobs, parado: d.modo === 'hora' ? LT_PARADO_HORA : LT_PARADO })) { LT.trocando = Date.now(); LT.ciclo = ciclo; }
}
/* Resposta do Mac: { agora: false } = ele está usando. O aviso sai quando a rodada termina, ou no dia seguinte se ela não terminou. */
function ltTrocados(r) {
  const ciclo = LT.ciclo; LT.trocando = 0;
  const d = { ...ltDados() }, sobra = d.linhas?.length && d.desde < ciclo;
  if (!r?.agora && !sobra) return;
  const linhas = [...(d.linhas || []), ...(r?.linhas || [])], fim = r?.agora && !r.parou;
  if (fim) { d.em = ciclo; delete d.tentar; if (r.esperando) d.tentar = Date.now() + LT_ESPERA * 60e3; }   // o que esperou (programa aberto, sincronizando) tenta de novo no mesmo dia
  if (!fim && !sobra) { if (linhas.length) { d.linhas = linhas; d.desde = d.desde || ciclo; } ltGrava(d); return; }
  delete d.linhas; delete d.desde;
  if (linhas.length || fim) d.ultima = { em: ciclo, linhas: [...(d.ultima?.em === ciclo ? d.ultima.linhas : []), ...linhas], esperando: r?.esperando || 0, espera: r?.espera || [], fora: r?.fora || [] };
  ltGrava(d);
  if (linhas.length) {
    const n = (f) => linhas.filter(x => x.fim === f).length, t = n('trocado'), p = n('pulou'), e = n('erro');
    addNotice({ kind: 'trocalinks', key: `trocalinks:${ciclo}:${linhas.length}:${linhas[0].nome}`, title: `Links trocados em ${t} arquivo${t === 1 ? '' : 's'}`, body: [p ? `${p} ${p === 1 ? 'pulado' : 'pulados'}` : '', e ? `${e} com erro` : '', 'O arquivo de antes está na _arquivado'].filter(Boolean).join('. ') + '.', data: { info: true } }, true);
  }
  ltPinta();
}
function ltListaHTML() {
  const u = ltDados().ultima, l = u?.linhas || [], grupos = [...new Set(l.map(x => x.pid))];
  return `<div class="dh"><h2>Troca de links</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div><div class="db stack small">${u ? `<span class="muted">Rodada de ${fmtDate(u.em)}. O arquivo de antes fica na _arquivado da frente. O que foi pulado ou deu erro ficou como estava.</span>` : ''}
    ${grupos.map(g => `<b>${esc(db.get('tempo_projects', g)?.name || 'Projeto')}</b>${l.filter(x => x.pid === g).map(ltLinhaHTML).join('')}`).join('') || '<span class="faint">Nada foi trocado.</span>'}
    ${u?.espera?.length ? `<b>Esperando</b>${u.espera.map(x => ltLinhaHTML({ ...x, fim: 'esperar' })).join('')}` : u?.esperando ? `<span class="muted">${u.esperando} esperando: programa aberto, só na nuvem ou sincronizando.</span>` : ''}${u?.fora?.length ? `<span class="muted">Fora do ar (HD desligado ou pasta não encontrada): ${esc(u.fora.map(x => db.get('tempo_projects', x)?.name || 'projeto').join(', '))}.</span>` : ''}</div>`;
}
function ltPainelHTML() {
  const d = ltDados(), t = d.teste, u = d.ultima, modo = d.modo || '';
  const seg = [['', 'Desligada', 'Nenhum arquivo é trocado sozinho'], ['ocioso', 'Mac parado', `Com o Mac sem uso há ${LT_PARADO} minutos`], ['hora', 'Horário', 'A partir da hora escolhida, se você não estiver usando o Mac']];
  return `<div class="panel" id="lt-painel"><div class="panel-h"><h3>Troca de links</h3><span class="small muted">app do Mac</span></div><div class="panel-b stack small">
    <div class="muted">Troca, dentro do Photoshop, Illustrator e After, o link do original pela cópia que está na _links. Só nos projetos novos, um arquivo por vez, com o programa fechado. Se você voltar a usar o Mac, termina o arquivo do momento e para.</div>
    <div class="row" style="gap:12px;flex-wrap:wrap"><div class="seg" role="group" aria-label="Quando trocar">${seg.map(([k, n, tip]) => `<button type="button" class="${modo === k ? 'on' : ''}" aria-pressed="${modo === k}" data-act="lt-modo" data-m="${k}" data-tip="${tip}">${n}</button>`).join('')}</div>${modo === 'hora' ? `<input class="input sm hora" type="text" inputmode="numeric" maxlength="5" placeholder="00:00" autocomplete="off" value="${esc(d.hora || '02:00')}" data-on="lt-hora" aria-label="Horário" data-tip="Hora em que a troca pode começar">` : ''}</div>
    ${u ? `<div class="row between"><span class="muted">Última rodada: ${fmtDate(u.em)}</span><button class="btn sm" data-act="lt-ver" data-tip="O que trocou, pulou e deu erro">${u.linhas.length ? `Ver ${u.linhas.length} arquivo${u.linhas.length === 1 ? '' : 's'}` : 'Ver'}</button></div>` : ''}
    ${ltTesteHTML(t)}
    <div class="row" style="gap:8px;flex-wrap:wrap">${ltMac() ? `<button class="btn sm" data-act="lt-testar" ${LT.rodando ? 'disabled' : ''} data-tip="Copia o arquivo e os links para uma pasta à parte e troca lá. O programa dele precisa estar fechado">Testar numa cópia</button>` : '<span class="faint">Precisa do app do Mac atualizado.</span>'}${t?.pasta && ltMac() && !LT.rodando ? '<button class="btn sm" data-act="lt-mostrar" data-tip="Mostrar a pasta de teste no Finder">Ver no Finder</button>' : ''}</div>
  </div></div>`;
}
/* ---------- Dropbox (Dropbox.swift): alcança o "somente online" sem baixar para a pasta ---------- */
const DBX = { estado: null, codigo: false, pediu: false };   // estado: resposta do Mac { ligado, nome, erro }
const dbxPost = (msg) => { try { window.webkit.messageHandlers.tempo.postMessage({ type: 'dropbox', ...msg }); return true; } catch (e) { return false; } };
function dbxPainelHTML() {
  const mac = isMacApp() && !!window.TempoMacDropbox, e = DBX.estado;
  if (mac && !DBX.pediu) { DBX.pediu = true; setTimeout(() => dbxPost({ acao: 'estado' }), 0); }
  return `<div class="panel" id="dbx-painel"><div class="panel-h"><h3>Dropbox</h3><span class="small muted">app do Mac</span></div><div class="panel-b stack small">
    <div class="muted">Para arquivos “somente online” dos projetos novos: o Tempo baixa uma cópia temporária, ajusta e envia de volta. No Mac o arquivo continua “somente online”, e a versão de antes fica na _arquivado.</div>
    ${!mac ? '<span class="faint">Precisa do app do Mac atualizado.</span>' : !e ? '<span class="faint">Conferindo.</span>' : e.ligado ? `<div class="row between"><span>${e.erro ? `<span class="tag c-red">sem resposta</span> <span class="muted">${esc(e.erro)}</span>` : `<span class="tag c-green">conectado</span> ${esc(e.nome || '')}`}</span><button class="btn sm" data-act="dbx-desligar" data-tip="Apaga o acesso guardado neste Mac">Desconectar</button></div>${e.falha ? `<div class="muted">Último arquivo que não baixou: ${esc(e.falha)}</div>` : ''}` : ''}
    ${mac && e && (!e.ligado || e.erro) ? `${e.erro && !e.ligado ? `<span class="muted">${esc(e.erro)}</span>` : ''}<div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn sm ${DBX.codigo ? '' : 'primary'}" data-act="dbx-conectar" data-tip="Abre o Dropbox no navegador para você autorizar">Conectar Dropbox</button>${DBX.codigo ? '<input class="input sm grow" id="dbx-codigo" type="text" autocomplete="off" spellcheck="false" placeholder="Cole aqui o código que o Dropbox mostrou" aria-label="Código do Dropbox"><button class="btn sm primary" data-act="dbx-codigo">Confirmar</button>' : ''}</div>` : ''}
  </div></div>`;
}
function dbxPinta() { const p = document.getElementById('dbx-painel'); if (p) p.outerHTML = dbxPainelHTML(); }
ACTIONS['dbx-conectar'] = () => { if (dbxPost({ acao: 'conectar' })) { DBX.codigo = true; dbxPinta(); } };
ACTIONS['dbx-codigo'] = () => { const c = (document.getElementById('dbx-codigo')?.value || '').trim(); if (!c) return toast('Cole o código do Dropbox primeiro.'); if (dbxPost({ acao: 'codigo', codigo: c })) { DBX.codigo = false; DBX.estado = null; dbxPinta(); } };
ACTIONS['dbx-desligar'] = async () => { if (await confirmBox({ title: 'Desconectar o Dropbox?', body: 'Os arquivos “somente online” voltam a esperar você baixar pelo Finder. Nada é apagado.', ok: 'Desconectar' })) { dbxPost({ acao: 'desligar' }); DBX.estado = null; dbxPinta(); } };

function ltPinta() { const p = document.getElementById('lt-painel'); if (p) p.outerHTML = ltPainelHTML(); }
ACTIONS['lt-modo'] = (el) => { const d = { ...ltDados() }; if (el.dataset.m) d.modo = el.dataset.m; else delete d.modo; if (d.modo === 'hora' && !d.hora) d.hora = '02:00'; LT.pedido = 0; ltGrava(d); ltPinta(); };
CHANGES['lt-hora'] = (el) => { const h = horaNorm(el.value); if (h) ltGrava({ ...ltDados(), hora: h }); ltPinta(); };
ACTIONS['lt-ver'] = () => openLayer({ wide: true, render: ltListaHTML });
ACTIONS['lt-testar'] = () => { if (LT.trocando) return toast('A troca automática está rodando. Tente daqui a pouco.'); if (!LT.rodando) ltPost({ acao: 'testar' }); };
ACTIONS['lt-mostrar'] = () => { const p = ltDados().teste?.pasta; if (p) ltPost({ acao: 'mostrar', path: p }); };
if (window.TempoBridge) {
  window.TempoBridge.dropboxEstado = (r) => { DBX.estado = r || { ligado: false }; if (r?.ligado) DBX.codigo = false; dbxPinta(); };
  window.TempoBridge.linksTestando = () => { LT.rodando = true; ltPinta(); };
  window.TempoBridge.linksTestado = (r) => { LT.rodando = false; ltGrava({ ...ltDados(), teste: r || { erro: 'O Mac não respondeu.' } }); ltPinta(); };
  window.TempoBridge.linksTrocados = (r) => { try { ltTrocados(r); } catch (e) { console.warn('linksTroca', e); } };
}
setInterval(ltVigia, 60e3);
