/* =====================================================================
   ESPERA DO CLIENTE (V3.05.70, pedido do Tulio 26/12)
   • Conta os dias que cada projeto passa em Aprovação, pelo histórico de status.
   • Depois do limite (setting aprovLimite, 7 dias), o aviso "Parado em Aprovação" oferece uma mensagem de cobrança pronta.
     O app não envia nada: copia o texto e anota a cobrança no histórico do projeto (tipo 'cobranca').
   • Análises › Espera do cliente: quem está esperando agora e quais clientes demoram mais.
   ===================================================================== */
const ESPERA_JUNTAR_MS = 36e5;   // sair e voltar para Aprovação em menos de 1 h (clique errado) não quebra a espera; espera com menos de 1 h não conta
const aprovStatus = () => statuses('work').find(s => s.name === 'Aprovação');
const aprovLimite = () => Math.max(1, Math.round(Number(db.setting('aprovLimite', 7))) || 7);
const diasTxt = (n) => `${n} ${n === 1 ? 'dia' : 'dias'}`;
const esperaDia = (iso) => ymd(new Date(iso));
const esperaDias = (x) => (new Date(x.b || Date.now()) - new Date(x.a)) / 864e5;

/* Períodos do projeto em Aprovação: [{ a, b }]; b null = ainda esperando. Entrada sem registro no histórico (projeto antigo) não conta. */
function aprovPeriodos(p) {
  const ap = aprovStatus(); if (!ap || !p) return [];
  const hs = db.where('tempo_status_history', x => x.entity === 'project' && x.entity_id === p.id && x.type === 'status' && x.at).sort((x, y) => new Date(x.at) - new Date(y.at));
  const out = []; let abre = null;
  hs.forEach(h => {
    if (h.to === ap.id) { if (!abre) abre = h.at; }
    else if (abre) { out.push({ a: abre, b: h.at }); abre = null; }
  });
  if (p.status_id === ap.id) {
    const ini = abre || hs[hs.length - 1]?.at || p.updated_at || p.created_at;
    if (ini) out.push({ a: ini, b: null });
  }
  const juntos = [];
  out.forEach(x => { const u = juntos[juntos.length - 1]; if (u && new Date(x.a) - new Date(u.b) < ESPERA_JUNTAR_MS) u.b = x.b; else juntos.push({ ...x }); });
  return juntos.filter(x => !x.b || new Date(x.b) - new Date(x.a) >= ESPERA_JUNTAR_MS);
}
/* Espera em aberto do projeto: { p, desde, dias, cobrancas: [dia] } ou null se não está em Aprovação. */
function esperaAtual(p) {
  const x = aprovPeriodos(p).pop(); if (!x || x.b) return null;
  const desde = esperaDia(x.a);
  const cobrancas = db.where('tempo_status_history', h => h.entity === 'project' && h.entity_id === p.id && h.type === 'cobranca' && h.at >= x.a).map(h => esperaDia(h.at)).sort();
  return { p, desde, dias: Math.max(0, daysBetween(desde, ymd(new Date()))), cobrancas };
}
const esperasAbertas = () => { const ap = aprovStatus(); return !ap ? [] : projects().filter(p => p.status_id === ap.id).map(esperaAtual).filter(Boolean).sort((a, b) => b.dias - a.dias); };
/* Média de dias por cliente. A espera em aberto entra com os dias até agora, senão quem mais demora ficaria de fora. */
function esperaPorCliente() {
  const m = new Map();
  db.all('tempo_projects').forEach(p => { const c = clientOf(p); if (!c) return;
    aprovPeriodos(p).forEach(x => { const r = m.get(c.id) || { c, dias: [], abertas: 0 }; r.dias.push(esperaDias(x)); if (!x.b) r.abertas++; m.set(c.id, r); }); });
  return [...m.values()].map(r => ({ ...r, n: r.dias.length, media: r.dias.reduce((a, b) => a + b, 0) / r.dias.length, maior: Math.max(...r.dias) })).sort((a, b) => b.media - a.media);
}

/* ---------- aviso ----------
   V3.04.83: o projeto parado em Aprovação pergunta se conclui ou adia. O primeiro aviso vem no limite; depois de adiar
   (setting aprovAdiada { pid: dia }) ou de cobrar, pergunta de novo em 7 dias. */
function aprovacaoAvisos(today) {
  const lim = aprovLimite(), adiadas = db.setting('aprovAdiada', {}) || {};
  esperasAbertas().forEach(({ p, desde, cobrancas }) => {
    const ad = adiadas[p.id] && adiadas[p.id] >= desde ? adiadas[p.id] : '';
    if (daysBetween(ad || desde, today) < (ad ? 7 : lim)) return;
    const cl = clientOf(p), ult = cobrancas[cobrancas.length - 1];
    addNotice({ kind: 'aprovacao', key: `aprov:${p.id}:${ad || desde}`, title: `Parado em Aprovação: ${p.name}`, body: `${cl ? cl.name + ' · ' : ''}esperando desde ${fmtDate(desde)}${ult ? `, última cobrança em ${fmtDate(ult)}` : ''}. Cobrar uma resposta ou concluir o projeto?`, entity: 'project', entity_id: p.id, project_id: p.id, data: { pid: p.id } }, true);
  });
}
function aprovAdiar(pid) { db.setSetting('aprovAdiada', { ...(db.setting('aprovAdiada', {}) || {}), [pid]: ymd(new Date()) }); }
ACTIONS['aprov-ok'] = (el) => {
  const n = db.get('tempo_notices', el.dataset.id); const p = n && db.get('tempo_projects', n.data?.pid); if (!n) return;
  const conc = statusByCat('work', 'done');
  if (p && conc && statusCat(p.status_id) !== 'done') setProjectStatus(p, conc.id);
  decideNotice(n, 'accepted', 'Projeto concluído'); toast(p ? `${esc(p.name)}: Concluído` : 'Concluído'); render();
};
ACTIONS['aprov-adiar'] = (el) => {
  const n = db.get('tempo_notices', el.dataset.id); if (!n) return;
  aprovAdiar(n.data?.pid); decideNotice(n, 'accepted', 'Adiado uma semana'); toast('Pergunto de novo daqui a 7 dias'); render();
};

/* ---------- mensagem de cobrança ---------- */
function cobrancaTexto(e) {
  const c = clientOf(e.p), nome = `“${e.p.name}”${c ? ` (${c.name})` : ''}`, dia = fmtDate(e.desde).slice(0, 5);
  return e.cobrancas.length
    ? `Oi! Tudo bem? Passando de novo para saber do projeto ${nome}, que está em aprovação desde ${dia}. Vocês têm uma previsão de retorno? Assim consigo organizar a agenda por aqui.`
    : `Oi! Tudo bem? Vocês conseguiram ver o projeto ${nome}? Está em aprovação desde ${dia}. Se precisar de algum ajuste, me avisa que já organizo por aqui.`;
}
/* Anota a cobrança no histórico, tira o aviso aberto do projeto e só pergunta de novo daqui a 7 dias. */
function cobrancaRegistrar(p) {
  const c = clientOf(p);
  logEvent('project', p.id, 'cobranca', `Mensagem de cobrança copiada${c ? ` para mandar a ${c.name}` : ''}`);
  aprovAdiar(p.id);
  db.where('tempo_notices', n => n.kind === 'aprovacao' && n.data?.pid === p.id && ['pending', 'snoozed'].includes(n.status)).forEach(n => decideNotice(n, 'accepted', 'Cliente cobrado'));
  db.emit();
}
ACTIONS['aprov-cobrar'] = (el) => {
  const pid = el.dataset.pid || db.get('tempo_notices', el.dataset.id)?.data?.pid;
  const p = db.get('tempo_projects', pid); const e = p && esperaAtual(p); if (!e) return toast('Este projeto não está mais em Aprovação.');
  const ult = e.cobrancas[e.cobrancas.length - 1];
  const l = openLayer({
    html: `<div class="dh"><h2>Cobrar resposta</h2></div><div class="db"><div class="stack" style="gap:12px">
      <div class="row" style="gap:8px;flex-wrap:wrap">${clientTag(clientOf(p))}<b>${esc(p.name)}</b></div>
      <div class="small muted">Em Aprovação há ${diasTxt(e.dias)}, desde ${fmtDate(e.desde)}.${ult ? ` Última cobrança em ${fmtDate(ult)}.` : ''}</div>
      <div class="field"><label for="ec-txt">Mensagem</label><textarea id="ec-txt" class="input" rows="5" autofocus>${esc(cobrancaTexto(e))}</textarea></div>
      <div class="small muted">O app não envia nada. Ao copiar, a cobrança fica anotada no histórico do projeto e o aviso volta em 7 dias.</div></div></div>
      <div class="df"><button class="btn" data-x="no">Cancelar</button><button class="btn primary" data-x="copiar" data-tip="Copia o texto para você colar no WhatsApp ou no e-mail">${icon('copy')} Copiar mensagem</button></div>`
  });
  l.box.addEventListener('click', async (ev) => {
    const b = ev.target.closest('[data-x]'); if (!b) return; if (b.dataset.x === 'no') return l.close();
    const ta = l.box.querySelector('#ec-txt');
    try { await navigator.clipboard.writeText(ta.value); } catch (er) { ta.focus(); ta.select(); return toast('Não consegui copiar. O texto está selecionado: use ⌘C.'); }
    l.close(); cobrancaRegistrar(p); toast('Mensagem copiada. É só colar na conversa.');
  });
};

/* ---------- gaveta do projeto (Visão geral) ---------- */
function esperaLinhaHTML(p) {
  const e = esperaAtual(p); if (!e) return '';
  const ult = e.cobrancas[e.cobrancas.length - 1];
  return `<div class="pd-ov-l"><span class="k" data-tip="Dias desde que o projeto entrou em Aprovação">Esperando cliente</span><div class="row"><span>${diasTxt(e.dias)}, desde ${fmtDate(e.desde)}${ult ? ` · cobrado em ${fmtDate(ult)}` : ''}</span><button class="btn sm" data-act="aprov-cobrar" data-pid="${p.id}" data-tip="Abre uma mensagem de cobrança pronta para copiar">Cobrar</button></div></div>`;
}

/* ---------- Análises › Espera do cliente ---------- */
function esperaHTML() {
  const lim = aprovLimite(), abertas = esperasAbertas(), cls = esperaPorCliente();
  const linhas = abertas.map(e => { const ult = e.cobrancas[e.cobrancas.length - 1];
    return `<div class="ec-l"><button class="ec-nome" data-act="proj-open" data-id="${e.p.id}" data-tip="Abrir o projeto">${esc(e.p.name)}</button><span class="ec-cli">${clientTag(clientOf(e.p))}</span>
      <span class="ec-cob small muted">${ult ? `cobrado em ${fmtDate(ult).slice(0, 5)}` : ''}</span><span class="ec-dias mono${e.dias >= lim ? ' passou' : ''}" data-tip="Em Aprovação desde ${fmtDate(e.desde)}">${diasTxt(e.dias)}</span>
      <button class="btn sm" data-act="aprov-cobrar" data-pid="${e.p.id}" data-tip="Abre uma mensagem de cobrança pronta para copiar">Cobrar</button></div>`; }).join('');
  const max = Math.max(1, ...cls.map(r => r.media)), f = (d) => { const t = d.toLocaleString('pt-BR', { maximumFractionDigits: 1 }); return `${t} ${t === '1' ? 'dia' : 'dias'}`; };
  const barras = cls.map((r, i) => `<div class="bar-row" data-tip="${esc(`${r.n} ${r.n === 1 ? 'espera' : 'esperas'}, a maior de ${f(r.maior)}${r.abertas ? `\n${r.abertas} ainda em aberto` : ''}`)}"><span class="lab">${clientTag(r.c)}</span><div class="bar-track"><div class="bar-fill fill" style="--tb:${i ? 'var(--v3-ceu, #C9DDF5)' : 'var(--v3-pessego, #FFE2DE)'};width:${Math.max(1, r.media / max * 100).toFixed(1)}%"></div></div><span class="val">${f(r.media)} <span class="muted">· ${r.n} ${r.n === 1 ? 'espera' : 'esperas'}</span></span></div>`).join('');
  return `<div class="panel"><div class="panel-h"><h3>Esperando agora</h3><span class="grow"></span><label class="row small muted" style="gap:8px;align-items:center" data-tip="Com quantos dias em Aprovação o app avisa e sugere a cobrança">Avisar com<input class="input sm mono" style="width:64px;color:var(--fg)" type="number" min="1" step="1" value="${lim}" data-ec-lim aria-label="Dias em Aprovação até o aviso">dias</label></div>
      <div class="panel-b">${linhas ? `<div class="ec-lista">${linhas}</div>` : '<div class="muted">Nenhum projeto em Aprovação.</div>'}</div></div>
    <div class="panel"><div class="panel-h"><h3>Quem demora mais a responder</h3><span class="grow"></span><span class="small muted">média de dias em Aprovação</span></div>
      <div class="panel-b">${barras ? `<div class="bars ec-bars">${barras}</div><div class="small muted" style="margin-top:12px">Conta do dia em que o projeto entra em Aprovação até mudar de status. As esperas em aberto entram com os dias até hoje.</div>` : '<div class="muted">Ainda não há projeto que tenha passado por Aprovação.</div>'}</div></div>`;
}
if (typeof document !== 'undefined') document.addEventListener('change', (ev) => { const t = ev.target; if (t && t.dataset && t.dataset.ecLim !== undefined) { db.setSetting('aprovLimite', Math.max(1, Math.round(Number(t.value)) || 7)); if (typeof scanAlerts === 'function') scanAlerts(); render(); } });
