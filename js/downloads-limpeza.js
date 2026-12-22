/* Limpeza da Downloads (V3.05.44, pasta do job etapa 3). Regra do Tulio (22/12): de 7 em 7 dias, o que está na Downloads
   há mais de 45 dias sem uso, abertura ou link vai para a Lixeira. Só imagem, vídeo e arquivo de design; a lista aparece 7 dias antes.
   Quem confere e tira é o Mac (DownloadsLimpeza.swift); aqui ficam a agenda, a lista, o que ele mandou manter e os avisos.
   Ajuste 'downloadsLimpeza': { off?, ultimo, uso7, lista: { criada, sai, itens: [{ path, ino, tam, tipo, ult }] }, manter: { path: ino },
   feito: { em, n, tam }, uso: [{ path, chegou, por }], usoVisto: [path], ver: { em, conferidos, comLink, … } }.
   Uma vez por dia o Mac confere tudo (é o que sabe quais links existem); a lista nova só sai no ciclo de 7 dias. */
const DL_CICLO = 7, DL_DIAS = 45, DL_USO = 30;
const dlDados = () => db.setting('downloadsLimpeza', {}) || {};
const dlGrava = (d) => db.setSetting('downloadsLimpeza', d);
const dlMac = () => isMacApp() && !!window.TempoMacDownloads;
const dlSoma = (itens) => (itens || []).reduce((s, x) => s + (Number(x.tam) || 0), 0);
const dlTam = (b) => { b = Number(b) || 0; const [v, u] = b >= 1e9 ? [b / 1e9, 'GB'] : b >= 1e6 ? [b / 1e6, 'MB'] : [b / 1e3, 'KB']; return `${v.toLocaleString('pt-BR', { maximumFractionDigits: v < 10 ? 1 : 0 })} ${u}`; };
const dlRel = (p) => String(p || '').replace(/^\/Users\/[^/]+\/Downloads\//, '');
const dlNome = (p) => String(p || '').split('/').pop();
const dlArqs = (n) => `${n.toLocaleString('pt-BR')} arquivo${n === 1 ? '' : 's'}`;
const dlMais = (dia, n) => { const d = parseYmd(dia); d.setDate(d.getDate() + n); return ymd(d); };
const dlMantido = (d, x) => (d.manter || {})[x.path] === x.ino;
/* O que da lista vai mesmo sair (sem os mantidos). */
const dlSaem = (d) => (d.lista?.itens || []).filter(x => !dlMantido(d, x));

/* ---------- conferência no Mac ---------- */
const DL = { pedido: 0, limpou: false };   // último pedido ao Mac nesta abertura do app, e se ele levava a lista para tirar
/* Arquivos da Downloads que o Tempo viu abertos e as pastas dos programas de criação, nas sessões recentes. */
function dlDoTempo() {
  const usados = {}, pastas = new Set(), limite = Date.now() - 90 * 864e5;
  if (typeof actList === 'function') db.where('tempo_time_entries', e => { const s = entryStart(e); return s && new Date(s).getTime() > limite; }).forEach(e => (actList(e.id) || []).forEach(r => {
    if (!r || !r.folder) return;
    if (DESIGN_APP_RE.test(String(r.app || ''))) pastas.add(r.folder);
    if (r.doc && /\/Downloads(\/|$)/.test(r.folder)) { const p = `${r.folder}/${r.doc}`, em = new Date(r.to).toISOString(); if (!usados[p] || usados[p] < em) usados[p] = em; }
  }));
  return { usados, pastas: [...pastas] };
}
function dlVarrer(limpar = []) {
  if (!db.loaded || !dlMac()) return false;
  const pastas = typeof jobPastasTodas === 'function' ? Object.values(jobPastasTodas()).filter(x => x.path && (!x.estado || x.estado === 'ok')) : [];
  const jobs = pastas.map(x => x.path), novos = pastas.filter(x => x.frentes?.length).map(x => x.path);   // novos: o Mac baixa da nuvem o que faltar (Tulio 22/12)
  DL.pedido = Date.now(); DL.limpou = limpar.length > 0;
  try { window.webkit.messageHandlers.tempo.postMessage({ type: 'downloads', acao: 'varrer', jobs, novos, ...dlDoTempo(), limpar: limpar.map(x => ({ path: x.path, ino: x.ino })) }); return true; } catch (e) { return false; }
}
/* Uma vez por dia. Chegou o dia de sair: a mesma conferência já leva o que a lista mostrou. */
function dlVigia() {
  if (!db.loaded || !dlMac()) return;
  const d = dlDados(), hoje = ymd(new Date());
  const venceu = !!d.lista && d.lista.sai <= hoje;
  if (d.off || (d.ver?.em === hoje && !venceu) || Date.now() - DL.pedido < 36e5) return;
  dlVarrer(venceu ? dlSaem(d) : []);
}
/* Resposta do Mac. */
function dlVarridos(r) {
  if (!r) return;
  const hoje = ymd(new Date()), d = { ...dlDados() };
  if (r.erro) { d.ver = { ...(d.ver || {}), erro: r.erro, erroEm: hoje }; dlGrava(d); return; }
  const cand = r.candidatos || [], feitos = r.feitos || [];
  d.ver = { em: hoje, conferidos: r.conferidos || 0, comLink: r.comLink || 0, pendentes: r.pendentes || 0, segurados: r.segurados || 0, maisAntigo: r.maisAntigo || null };
  if (feitos.length) {
    const tam = dlSoma(feitos); d.feito = { em: hoje, n: feitos.length, tam };
    addNotice({ kind: 'downloads', key: `dl-feito:${hoje}:${feitos[0].ino}`, title: `Downloads: ${dlArqs(feitos.length)} na Lixeira (${dlTam(tam)})`, body: `Estavam parados há mais de ${DL_DIAS} dias. Se precisar de algum, dá para devolver pela Lixeira do Mac.${(r.falhas || []).length ? ` ${dlArqs(r.falhas.length)} não ${r.falhas.length === 1 ? 'saiu' : 'saíram'}; tento de novo no próximo ciclo.` : ''}`, data: { info: true } }, true);
  }
  // quem foi usado de novo, ou já saiu, deixa a lista mostrada
  if (d.lista) { const ainda = new Set(cand.map(x => x.path + '|' + x.ino)); d.lista = { ...d.lista, itens: d.lista.itens.filter(x => ainda.has(x.path + '|' + x.ino)) }; }
  if (d.lista && (!dlSaem(d).length || (DL.limpou && d.lista.sai <= hoje))) d.lista = null;
  // ciclo novo: lista do que sai daqui a 7 dias
  if (!d.off && !d.lista && (!d.ultimo || feitos.length || daysBetween(d.ultimo, hoje) >= DL_CICLO)) {
    d.ultimo = hoje;
    const itens = cand.filter(x => !dlMantido(d, x));
    if (itens.length) {
      d.lista = { criada: hoje, sai: dlMais(hoje, DL_CICLO), itens };
      const titulo = `Downloads: ${dlArqs(itens.length)} para sair em ${fmtDateShort(d.lista.sai)} (${dlTam(dlSoma(itens))})`, corpo = `Parados há mais de ${DL_DIAS} dias, sem uso, abertura nem link. Vão para a Lixeira se você não mandar manter.`;
      if (addNotice({ kind: 'downloads', key: `dl-lista:${hoje}`, title: titulo, body: corpo, data: { lista: hoje } }, true) && typeof notifyNative === 'function') notifyNative(titulo, corpo);
    }
  }
  // em uso há mais de 30 dias e ainda na Downloads: um aviso por ciclo, só quando aparece arquivo novo
  d.uso = r.uso || [];
  const visto = new Set(d.usoVisto || []), novos = d.uso.filter(x => !visto.has(x.path));
  if (!d.off && novos.length && (!d.uso7 || daysBetween(d.uso7, hoje) >= DL_CICLO)) {
    d.uso7 = hoje; d.usoVisto = d.uso.map(x => x.path);
    addNotice({ kind: 'downloads', key: `dl-uso:${hoje}`, title: `${dlArqs(d.uso.length)} da Downloads em uso e sem organizar`, body: `Estão ligados a arquivos de trabalho e na Downloads há mais de ${DL_USO} dias. Não vão para a Lixeira enquanto tiverem link.`, data: { uso: hoje } }, true);
  }
  dlGrava(d);
}
/* Motivo para o aviso sair sozinho (notices.js); null = ainda vale. */
function dlAvisoResolvido(x) {
  const d = dlDados();
  if (x.lista) return d.off ? 'a limpeza está desligada' : d.lista?.criada === x.lista && dlSaem(d).length ? null : 'a lista já foi resolvida';
  if (x.uso) return (d.uso || []).length ? null : 'os arquivos já foram organizados';
  return null;
}
if (window.TempoBridge) window.TempoBridge.downloadsVarridos = (r) => { try { dlVarridos(r); } catch (e) { console.warn('downloads', e); } };
setInterval(dlVigia, 60e3);

/* ---------- lista ---------- */
function dlListaHTML(uso) {
  const d = dlDados(), mac = dlMac();
  const nome = (x) => mac ? `<button type="button" class="btn sm ghost dl-n" data-dl="mostrar" data-p="${esc(x.path)}" data-tip="Mostrar no Finder"><span>${esc(dlNome(x.path))}</span></button>` : `<span class="dl-n">${esc(dlNome(x.path))}</span>`;
  const pasta = (x) => { const p = dlRel(x.path).split('/').slice(0, -1).join(' › '); return p ? `<span class="small muted dl-p">${esc(p)}</span>` : ''; };
  const topo = (t) => `<div class="dh"><h2>${t}</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div>`;
  if (uso) return `${topo('Em uso na Downloads')}<div class="db stack"><span class="small muted">Há mais de ${DL_USO} dias na Downloads e ligados a um arquivo de trabalho. Enquanto tiverem link, não vão para a Lixeira.</span>
    <div class="dl-l">${(d.uso || []).map(x => `<div class="dl-i uso"><div class="dl-t">${nome(x)}${pasta(x)}</div><span class="small dl-q" data-tip="${esc((x.por || []).join('\n'))}">${esc(dlNome((x.por || [])[0]))}${(x.por || []).length > 1 ? ` e mais ${x.por.length - 1}` : ''}</span></div>`).join('') || '<span class="faint small">Nenhum.</span>'}</div></div>`;
  const l = d.lista, itens = l?.itens || [], saem = dlSaem(d);
  if (!itens.length) return `${topo('Limpeza da Downloads')}<div class="db stack"><span class="muted">Nada para sair agora.</span></div>`;
  return `${topo(`Sai da Downloads em ${fmtDateShort(l.sai)}`)}<div class="db stack"><span class="small muted">Parados há mais de ${DL_DIAS} dias, sem uso, abertura nem link. Vão para a Lixeira do Mac; o que for usado até lá sai da lista sozinho.</span>
    <div class="dl-l">${itens.map((x, i) => { const m = dlMantido(d, x); return `<div class="dl-i ${m ? 'fica' : ''}"><div class="dl-t">${nome(x)}${pasta(x)}</div><span class="small mono" data-tip="Última vez que foi usado, aberto ou baixado">${fmtDate(new Date(x.ult).toISOString())}</span><span class="small mono dl-b">${dlTam(x.tam)}</span><button type="button" class="btn sm ${m ? 'primary' : ''}" data-dl="manter" data-i="${i}" data-tip="${m ? 'Volta para a lista do que sai' : 'Fica na Downloads e não entra mais na limpeza'}">${m ? 'Mantido' : 'Manter'}</button></div>`; }).join('')}</div></div>
    <div class="df"><span class="small muted">${saem.length ? `${dlArqs(saem.length)} · ${dlTam(dlSoma(saem))}` : 'Nada vai sair'}</span><span class="grow"></span><button type="button" class="btn" data-dl="todos" data-tip="Nenhum destes sai, nem nos próximos ciclos">Manter todos</button>${mac && saem.length ? '<button type="button" class="btn primary" data-dl="agora" data-tip="Não espera os 7 dias. O Mac confere de novo antes de tirar">Mandar para a Lixeira agora</button>' : ''}</div>`;
}
function dlAbrir(uso) {
  const l = openLayer({ wide: true, render: () => dlListaHTML(uso) });
  l.box.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-dl]'); if (!b) return;
    const d = { ...dlDados() }, manter = { ...(d.manter || {}) }, itens = d.lista?.itens || [];
    if (b.dataset.dl === 'mostrar') { try { window.webkit.messageHandlers.tempo.postMessage({ type: 'downloads', acao: 'mostrar', path: b.dataset.p }); } catch (x) { /* só no Mac */ } return; }
    if (b.dataset.dl === 'agora') {
      const saem = dlSaem(d); if (!saem.length) return;
      if (!await confirmBox({ title: 'Mandar para a Lixeira agora?', body: `${dlArqs(saem.length)} (${dlTam(dlSoma(saem))}) da Downloads. Dá para devolver pela Lixeira do Mac.`, ok: 'Mandar para a Lixeira' })) return;
      if (dlVarrer(saem)) { toast('Conferindo e mandando para a Lixeira. O Tempo avisa quando terminar.'); l.close(); }
      return;
    }
    if (b.dataset.dl === 'todos') itens.forEach(x => { manter[x.path] = x.ino; });
    else { const x = itens[Number(b.dataset.i)]; if (!x) return; if (dlMantido(d, x)) delete manter[x.path]; else manter[x.path] = x.ino; }
    dlGrava({ ...d, manter }); l.refresh();   // reconstrói: o botão muda de cor com o mouse em cima
  });
}
ACTIONS['dl-lista'] = () => dlAbrir(false);
ACTIONS['dl-uso'] = () => dlAbrir(true);
ACTIONS['dl-conferir'] = () => { if (dlVarrer([])) toast('Conferindo a Downloads. Pode levar alguns minutos na primeira vez.'); };

/* ---------- Configurações › Integrações ---------- */
CHANGES['dl-liga'] = () => { const d = { ...dlDados() }; if (d.off) delete d.off; else { d.off = true; d.lista = null; } dlGrava(d); render(); };
function dlPainelHTML() {
  const d = dlDados(), v = d.ver, m = v?.maisAntigo, n = dlSaem(d).length;
  const linha = (k, t) => `<div class="row between"><span class="muted">${k}</span><span>${t}</span></div>`;
  const parado = m ? daysBetween(ymd(new Date(m.ult)), ymd(new Date())) : 0;
  return `<div class="panel"><div class="panel-h"><h3>Limpeza da Downloads</h3><span class="small muted">app do Mac</span></div><div class="panel-b stack small">
    <div class="muted">De 7 em 7 dias, imagens, vídeos e arquivos de design parados há mais de ${DL_DIAS} dias vão para a Lixeira, com a lista mostrada 7 dias antes. PDFs, planilhas, zips, fontes e nomes de documento (boleto, nota, contrato) nunca saem.</div>
    <label class="check"><input type="checkbox" ${d.off ? '' : 'checked'} data-on="dl-liga"> Limpar a Downloads</label>
    ${v?.em ? `${linha('Última conferência', fmtDate(v.em))}${linha('Imagens, vídeos e design', dlArqs(v.conferidos))}${linha('Em uso por algum arquivo de trabalho', dlArqs(v.comLink))}${m ? linha('Parado há mais tempo, sem link', `<span data-tip="${esc(dlRel(m.path))}">${parado} dia${parado === 1 ? '' : 's'}</span>`) : ''}${v.segurados ? linha('Mantidos por dúvida', `<span data-tip="Algum arquivo de trabalho não pôde ser lido e pode estar usando estes">${dlArqs(v.segurados)}</span>`) : ''}${linha('Para sair', n ? `${dlArqs(n)} em ${fmtDateShort(d.lista.sai)}` : 'nada agora')}` : '<div class="faint">Ainda não conferi a Downloads.</div>'}
    ${v?.erro && v.erroEm >= (v.em || '') ? `<div class="row"><span class="tag c-red">${v.erro === 'sem-acesso' ? 'sem acesso à Downloads' : 'busca do Mac indisponível'}</span><span class="muted">${v.erro === 'sem-acesso' ? 'Libere em Ajustes do Sistema › Privacidade e Segurança › Arquivos e Pastas › Tempo.' : 'O Spotlight não respondeu. Tento de novo depois; nada sai enquanto isso.'}</span></div>` : ''}
    <div class="row" style="gap:8px;flex-wrap:wrap">${d.lista ? '<button class="btn sm primary" data-act="dl-lista" data-tip="O que vai para a Lixeira e o que manter">Ver lista</button>' : ''}${(d.uso || []).length ? '<button class="btn sm" data-act="dl-uso" data-tip="Arquivos da Downloads ligados a trabalhos há mais de 30 dias">Ver em uso</button>' : ''}${dlMac() ? '<button class="btn sm" data-act="dl-conferir" data-tip="Confere de novo agora. Não tira nada">Conferir agora</button>' : ''}</div>
  </div></div>`;
}
