/* Modo foco: quem liga é você (tela inicial ou barra do Mac), por 30, 60, 90 ou 120 min.
   Durante o foco o app do Mac esconde os apps de distração (os mesmos que pausam a sessão) e pergunta antes de
   abrir um deles ou um site de distração; nada é bloqueado. Mensagem de cliente ou agência avisa mesmo no foco.
   Estado em tempo_settings 'foco' = { inicio, ate, minutos, aberturas: [{ app, at }], avisados: { jid: t } }.
   Cada foco encerrado vai para 'focoLog' (até 200), para as análises. */
const FOCO_OPCOES = [30, 60, 90, 120];
const FOCO_PADRAO = 90;
/* Escondidos só durante o foco (não pausam a sessão, porque também são ferramenta de trabalho): o Claude, no app e no site. Editáveis em 'focoApps' e 'focoSites'. */
const FOCO_APPS_EXTRA = ['Claude'], FOCO_SITES_EXTRA = ['claude.ai'];
/* O próprio Tempo também entra na lista (desmarcável na janela do foco): durante o foco, abrir o Tempo pergunta antes, como qualquer distração. */
const FOCO_APPS_FIXOS = ['Tempo'];
const FOCO_DICAS = { Tempo: 'Durante o foco, abrir o próprio Tempo também pergunta antes (o Tempo não se esconde ao ligar o foco)' };
const focoLista = (...listas) => [...new Set(listas.flatMap(l => l || []).map(x => String(x).trim()).filter(Boolean))];
const FOCO_TIPOS_AVISAM = ['Cliente', 'Misto (mais cliente)', 'Agência'];

/* Tudo o que o foco pode esconder: apps e sites de distração (os mesmos que pausam a sessão), o Claude e o próprio Tempo. */
const focoItens = () => ({ apps: focoLista(db.setting('pauseApps', DEFAULT_PAUSE_APPS), db.setting('focoApps', FOCO_APPS_EXTRA), FOCO_APPS_FIXOS), sites: focoLista(db.setting('pauseSites', DEFAULT_PAUSE_SITES), db.setting('focoSites', FOCO_SITES_EXTRA)) });
function focoAtual() {
  const f = db.setting('foco', null);
  return f && f.ate && (f.pausadoEm || new Date(f.ate).getTime() > Date.now()) ? f : null;
}
function focoLigar(min, sel) {   // sel = { apps, sites } marcados na janela; sem ele, tudo da lista
  min = Math.max(5, Math.min(480, Math.round(Number(min) || FOCO_PADRAO)));
  if (focoAtual()) focoDesligar('trocou');
  const agora = Date.now();
  db.setSetting('foco', { inicio: new Date(agora).toISOString(), ate: new Date(agora + min * 6e4).toISOString(), minutos: min, aberturas: [], avisados: {}, ...(sel ? { apps: sel.apps || [], sites: sel.sites || [] } : {}) });
  focoSyncMac(true);
  toast(`${icon('target', 'ico')} Foco ligado até ${fmtTime(new Date(agora + min * 6e4).toISOString())}`);
  render();
}
/* motivo: 'manual' (você encerrou), 'fim' (acabou o tempo), 'trocou' (ligou outro por cima). */
function focoDesligar(motivo = 'manual') {
  const f = db.setting('foco', null); if (!f || !f.inicio) return;
  const fimMs = motivo === 'fim' ? new Date(f.ate).getTime() : f.pausadoEm ? new Date(f.pausadoEm).getTime() : Math.min(Date.now(), new Date(f.ate).getTime());
  const log = (db.setting('focoLog', []) || []).slice(-199);
  log.push({ inicio: f.inicio, fim: new Date(fimMs).toISOString(), planejado_min: f.minutos,
    real_min: Math.round((fimMs - new Date(f.inicio).getTime()) / 6e4), aberturas: f.aberturas || [], motivo });
  db.setSetting('focoLog', log);
  db.setSetting('foco', null);
  focoSyncMac(true);
  if (motivo === 'fim') { toast('Foco concluído'); notifyNative('Foco concluído', `${f.minutos} min de foco.`); }
  render();
}

/* Manda o estado para o app do Mac (só quando muda). */
let _focoEnviado = '';
function focoSyncMac(forcar) {
  if (!isMacApp()) return;
  const f = focoAtual();
  const msg = { type: 'foco', ate: f && !f.pausadoEm ? f.ate : null,   // pausado: o Mac para de esconder até voltar
    apps: (f && f.apps) || focoItens().apps, sites: (f && f.sites) || focoItens().sites };   // só o que você marcou ao ligar
  const s = JSON.stringify(msg);
  if (!forcar && s === _focoEnviado) return;
  _focoEnviado = s;
  try { window.webkit.messageHandlers.tempo.postMessage(msg); } catch (e) {}
}
/* A cada 15 s: encerra o foco que passou da hora e mantém o Mac em dia (o foco pode ter sido ligado em outro aparelho). */
setInterval(() => {
  if (!db.loaded) return;
  const f = db.setting('foco', null);
  if (f && f.sessao && (db.get('tempo_time_entries', f.sessao) || {}).state === 'done') focoDesligar('manual');   // terminou a tarefa: o foco acaba junto
  else if (f && f.ate && !f.pausadoEm && new Date(f.ate).getTime() <= Date.now()) focoDesligar('fim');
  else if (f && f.ate && focoPausaPasso(f)) { /* pausou, voltou ou acabou a pausa */ }
  else focoSyncMac(false);
  const g = focoAtual();
  if (g) document.querySelectorAll('[data-foco-resta]').forEach(el => { el.textContent = g.pausadoEm ? 'Foco pausado' : `Foco · ${fmtH(Math.ceil((new Date(g.ate).getTime() - Date.now()) / 6e4) * 6e4)}`; });
}, 15000);

/* V3.04.83 (Tulio): sem registro rodando, o foco fica em pausa (o relógio dele para). Voltou a registrar em menos de 1 h:
   continua de onde parou (o fim anda o tanto que ficou pausado). Passou de 1 h pausado: o foco termina. */
const FOCO_PAUSA_MAX = 60 * 60e3;
function focoPausaPasso(f, agora = Date.now()) {
  const rodando = typeof openEntries === 'function' && openEntries().some(e => e.state === 'running');
  if (!f.pausadoEm) {
    if (rodando) return false;
    db.setSetting('foco', { ...f, pausadoEm: new Date(agora).toISOString() }); focoSyncMac(true);
    toast('Foco em pausa: nenhum registro rodando. Volte em até 1 h e ele continua de onde parou.'); render(); return true;
  }
  const parado = agora - new Date(f.pausadoEm).getTime();
  if (rodando && parado <= FOCO_PAUSA_MAX) {
    const { pausadoEm, ...resto } = f;
    db.setSetting('foco', { ...resto, ate: new Date(new Date(f.ate).getTime() + parado).toISOString() }); focoSyncMac(true);
    toast('Foco voltou de onde parou'); render(); return true;
  }
  if (parado > FOCO_PAUSA_MAX) { focoDesligar('pausa'); return true; }
  return false;
}
/* Abriu um app ou site de distração mesmo no foco (o Mac avisa). */
function focoAbriu(app) {
  const f = focoAtual(); if (!f) return;
  db.setSetting('foco', { ...f, aberturas: [...(f.aberturas || []), { app: String(app || ''), at: nowISO() }] });
}
/* Mensagem de cliente ou agência chegou durante o foco: avisa (uma vez por mensagem). */
function focoAvisarClientes(d) {
  const f = focoAtual(); if (!f || !d || !Array.isArray(d.conversas)) return 0;
  const ini = new Date(f.inicio).getTime() / 1000;
  const vistos = { ...(f.avisados || {}) }; let n = 0;
  d.conversas.forEach(cv => {
    if (!cv || !cv.jid || !(cv.lastIn > ini) || cv.lastIn <= (vistos[cv.jid] || 0) || cv.lastIn <= (cv.lastOut || 0)) return;
    const c = db.all('tempo_wa_contacts').find(x => x.jid === cv.jid) || waContato(cv.name);
    if (!FOCO_TIPOS_AVISAM.includes(waTipoNome(c))) return;
    vistos[cv.jid] = cv.lastIn; n++;
    notifyNative(`${cv.name || 'Cliente'} mandou mensagem`, 'Chegou durante o foco.');
  });
  if (n) db.setSetting('foco', { ...f, avisados: vistos });
  return n;
}
if (typeof waReportConversas === 'function') {
  const _waRC = waReportConversas;
  waReportConversas = async (d) => { await _waRC(d); try { focoAvisarClientes(d); } catch (e) { console.warn('focoAvisarClientes', e); } };
}
if (window.TempoBridge) {
  window.TempoBridge.focoMenu = (min) => (Number(min) > 0 ? focoLigar(min) : focoDesligar('manual'));
  window.TempoBridge.focoAbriu = (app) => focoAbriu(app);
}

ACTIONS['foco-ligar'] = (el) => focoLigar(Number(el.dataset.min) || FOCO_PADRAO);
ACTIONS['foco-desligar'] = () => focoDesligar('manual');
/* Botão da tela inicial, do mesmo tamanho do "Iniciar registro". */
function focoBtnHTML(cartao = false) {
  const f = focoAtual();
  if (!f && cartao) return tcBtn('Foco', 'target', 34, 'data-act="foco-abrir"', 'WhatsApp, Claude e distrações escondidos; cliente ainda avisa');
  if (!f) return `<button class="btn" data-act="foco-abrir" data-tip="WhatsApp, Claude e distrações escondidos; cliente ainda avisa">${icon('target')} Foco</button>`;
  const resta = Math.ceil((new Date(f.ate).getTime() - Date.now()) / 6e4);
  if (f.pausadoEm) return `<button class="btn foco-on" data-act="foco-abrir" data-tip="Foco em pausa: nenhum registro rodando. Volte a registrar em até 1 h e ele continua de onde parou. Clique para encerrar.">${icon('target')} <span data-foco-resta>Foco pausado</span></button>`;
  return `<button class="btn foco-on" data-act="foco-abrir" data-tip="Foco até ${fmtTime(f.ate)}. Clique para encerrar.">${icon('target')} <span data-foco-resta>Foco · ${fmtH(resta * 6e4)}</span></button>`;
}
/* Escolha do que fica escondido: bolinhas (ligada = escondido). sel = { apps, sites } do foco ativo; sem ele, vale o que você desmarcou da última vez. */
function focoSelecaoHTML(sel) {
  const it = focoItens(); const off = db.setting('focoDesmarcados', { apps: [], sites: [] }) || {};
  const marcado = (k, x) => sel ? (sel[k] || []).includes(x) : !(off[k] || []).includes(x);
  const grupo = (tit, k, lista) => lista.length ? `<div class="field"><span class="lbl">${tit}</span><div class="foco-chips">${lista.map(x => `<label class="foco-chip" ${FOCO_DICAS[x] ? `data-tip="${esc(FOCO_DICAS[x])}"` : `data-tip="Marcado = ${esc(x)} fica escondido durante o foco"`}><input type="checkbox" data-foco-${k}="${esc(x)}"${marcado(k, x) ? ' checked' : ''}><i></i>${esc(x)}</label>`).join('')}</div></div>` : '';
  return grupo('Apps', 'apps', it.apps) + grupo('Sites', 'sites', it.sites);
}
const focoMarcados = (box) => { const m = (k) => [...box.querySelectorAll(`[data-foco-${k}]`)].filter(c => c.checked).map(c => c.getAttribute(`data-foco-${k}`)); return { apps: m('apps'), sites: m('sites') }; };
/* "HH:MM" de hoje (ou de amanhã, se já passou) → minutos a partir de agora. */
function focoMinAteHora(hhmm) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm || ''); if (!m) return 0;
  const d = new Date(); d.setHours(Number(m[1]), Number(m[2]), 0, 0); if (d <= new Date()) d.setDate(d.getDate() + 1);
  return Math.round((d - Date.now()) / 6e4);
}
/* Clique: sem foco, pergunta o tempo (30/60/90/120 ou outro); com foco, oferece encerrar. */
ACTIONS['foco-abrir'] = async () => {
  const f = focoAtual();
  if (f) { focoEditar(f); return; }
  const rodando = db.all('tempo_time_entries').find(e => e.state === 'running');
  const l = openLayer({ html: `<div class="dh">${icon('target')}<h2>Foco</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div>
    <div class="db stack"><div class="small muted">Marque o que fica escondido durante o foco; mensagem de cliente ainda avisa.</div>
      ${focoSelecaoHTML(null)}
      <div class="small muted">Por quanto tempo? <span class="faint">(vale o que você escolheu ou digitou por último)</span></div>
      <div class="row" style="gap:6px;flex-wrap:wrap" data-foco-chips>${FOCO_OPCOES.map(m => `<button type="button" class="btn ${m === FOCO_PADRAO ? 'primary' : ''}" data-min="${m}">${m} min</button>`).join('')}</div>
      <div class="row" style="gap:10px;align-items:center;flex-wrap:wrap"><label for="foco-outro" class="small">Outro</label><input id="foco-outro" class="input sm" type="number" min="5" max="480" step="5" placeholder="minutos" style="width:110px">
        <label for="foco-hora" class="small">ou terminar às</label><input id="foco-hora" class="input sm hora" type="text" inputmode="numeric" maxlength="5" placeholder="00:00" autocomplete="off" data-tip="Hora em que o foco termina hoje (se já passou, amanhã)"></div>
      <label class="foco-chip" style="align-self:flex-start" data-tip="${rodando ? 'O foco termina sozinho quando você encerrar a sessão que está rodando (tarefa ou projeto), valendo para qualquer tempo escolhido' : 'Precisa de uma sessão rodando'}"><input type="checkbox" id="foco-fimtarefa"${rodando ? '' : ' disabled'}><i></i>Terminar quando acabar a tarefa</label>
      <div class="row" style="justify-content:flex-end"><button type="button" class="btn primary" data-x="ativar">Ativar</button></div></div>` });
  // o que vale é o último que você mexeu: um botão de minutos, o campo "Outro" ou a hora
  let modo = { t: 'chip', v: FOCO_PADRAO };
  const chips = [...l.box.querySelectorAll('[data-min]')];
  const marca = (min) => chips.forEach(c => c.classList.toggle('primary', Number(c.dataset.min) === min));
  chips.forEach(c => c.addEventListener('click', () => { modo = { t: 'chip', v: Number(c.dataset.min) }; marca(modo.v); l.box.querySelector('#foco-outro').value = ''; l.box.querySelector('#foco-hora').value = ''; }));
  const entrada = (id, t) => l.box.querySelector(id).addEventListener('input', (e) => { if (!e.target.value) return; modo = { t, v: e.target.value }; marca(-1); l.box.querySelector(t === 'min' ? '#foco-hora' : '#foco-outro').value = ''; });
  entrada('#foco-outro', 'min'); entrada('#foco-hora', 'hora');
  const ativar = () => {
    const min = modo.t === 'chip' ? modo.v : modo.t === 'min' ? Number(modo.v) : focoMinAteHora(horaNorm(l.box.querySelector('#foco-hora').value) || '');
    if (!(min >= 5)) { toast(modo.t === 'hora' ? 'A hora de término precisa ser daqui a 5 minutos ou mais.' : 'Digite os minutos (5 ou mais).'); return; }
    const todos = focoItens(); const sel = focoMarcados(l.box);
    db.setSetting('focoDesmarcados', { apps: todos.apps.filter(x => !sel.apps.includes(x)), sites: todos.sites.filter(x => !sel.sites.includes(x)) });   // lembra o que você desmarcou para a próxima vez
    const fimTarefa = l.box.querySelector('#foco-fimtarefa')?.checked && rodando ? rodando.id : null;
    l.close(); focoLigar(min, sel);
    if (fimTarefa) { const f = db.setting('foco', null); if (f) db.setSetting('foco', { ...f, sessao: fimTarefa }); }
  };
  l.box.querySelector('[data-x="ativar"]').addEventListener('click', ativar);
  l.box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('#foco-outro,#foco-hora')) { e.preventDefault(); ativar(); } });
};

/* Clicar no foco ativo: editar o que fica escondido, voltar a bloquear o que foi liberado, mudar o horário final ou encerrar. */
function focoEditar(f) {
  const ab = (f.aberturas || []).length;
  const hh = fmtTime(f.ate);
  const l = openLayer({ html: `<div class="dh">${icon('target')}<h2>Foco ativo</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div>
    <div class="db stack"><div class="small muted">Até ${hh}${ab ? ` · ${ab} ${ab === 1 ? 'abertura' : 'aberturas'} de distração` : ''}${f.sessao ? ' · termina quando a sessão acabar' : ''}. Marcado = fica escondido.</div>
      ${focoSelecaoHTML({ apps: f.apps || focoItens().apps, sites: f.sites || focoItens().sites })}
      <div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><label for="foco-hora2" class="small">Terminar às</label><input id="foco-hora2" class="input sm hora" type="text" inputmode="numeric" maxlength="5" placeholder="00:00" autocomplete="off" value="${esc(hh)}" data-tip="Muda a hora em que o foco termina"></div>
      <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn" data-x="rebloquear" data-tip="Tudo que você liberou (3 minutos ou por hoje) volta a ser escondido e a perguntar">Bloquear de novo o que liberei</button><span class="grow"></span><button class="btn danger" data-x="encerrar">Encerrar foco</button><button class="btn primary" data-x="salvar">Salvar</button></div></div>` });
  l.box.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-x]'); if (!b) return;
    if (b.dataset.x === 'rebloquear') { try { window.webkit.messageHandlers.tempo.postMessage({ type: 'focoRevogar' }); } catch (er) {} toast('O que estava liberado voltou a ser bloqueado.'); return; }
    if (b.dataset.x === 'encerrar') { l.close(); focoDesligar('manual'); return; }
    if (b.dataset.x === 'salvar') {
      const sel = focoMarcados(l.box); const cur = focoAtual(); if (!cur) { l.close(); return; }
      const min = focoMinAteHora(l.box.querySelector('#foco-hora2').value);
      const hora = l.box.querySelector('#foco-hora2').value; const mudou = hora && hora !== hh;
      db.setSetting('foco', { ...cur, apps: sel.apps, sites: sel.sites, ...(mudou && min >= 1 ? { ate: new Date(Date.now() + min * 6e4).toISOString(), minutos: Math.round((Date.now() + min * 6e4 - new Date(cur.inicio).getTime()) / 6e4) } : {}) });
      focoSyncMac(true); l.close(); render(); toast('Foco atualizado');
    }
  });
}
