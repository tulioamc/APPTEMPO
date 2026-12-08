/* Uso do app (1/12): registra quanto tempo cada tela do Tempo ficou aberta e quantas vezes foi aberta, por aparelho
   (Mac, celular, navegador). Só conta com a janela visível. Guarda por dia em tempo_uso (uma linha por dia, tela e aparelho).
   A tela fica em Relatórios > Geral > "Uso do app" e um resumo entra no fim da análise semanal e mensal.
   Guarda o id da tela, não o nome: se a tela mudar de nome, o nome novo aparece aqui; se sumir do app, aparece em cinza. */
const USO = { rows: null, carregando: false, periodo: 'semana', aparelho: 'todos', local: {}, sujo: new Set(), ultimaRota: null, tick: Date.now() };
/* tela que mudou de id → id novo (o histórico continua junto) */
const USO_ALIAS = { relatorios: 'productivity' };
const usoAparelho = () => { try { let a = localStorage.getItem('tempo-aparelho'); if (!a) { a = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2)).slice(0, 12); localStorage.setItem('tempo-aparelho', a); } return a; } catch (e) { return 'sem-storage'; } };
const usoDisp = () => (typeof isMacApp === 'function' && isMacApp()) ? 'mac' : (/iPhone|iPad|Android|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent)) ? 'celular' : 'navegador');
const USO_DISPS = [['todos', 'Todos'], ['mac', 'Mac'], ['celular', 'Celular'], ['navegador', 'Navegador']];
const usoChave = (dia) => 'tempo-uso:' + dia;
function usoLeLocal(dia) { if (USO.local[dia]) return USO.local[dia]; let o = {}; try { o = JSON.parse(localStorage.getItem(usoChave(dia)) || '{}') || {}; } catch (e) { o = {}; } return (USO.local[dia] = o); }
function usoSalvaLocal(dia) { try { localStorage.setItem(usoChave(dia), JSON.stringify(USO.local[dia] || {})); } catch (e) { /* sem espaço: só perde o rascunho local */ } }
function usoTick() {
  const agora = Date.now(), delta = Math.min(agora - USO.tick, 15000); USO.tick = agora;
  const rota = typeof S !== 'undefined' ? S.route : null; if (!rota) return;
  const dia = ymd(agora), o = usoLeLocal(dia);
  if (USO.ultimaRota !== rota) { USO.ultimaRota = rota; if (document.visibilityState === 'visible') { (o[rota] = o[rota] || [0, 0])[1]++; USO.sujo.add(dia); } }
  if (document.visibilityState === 'visible' && (typeof document.hasFocus !== 'function' || document.hasFocus()) && delta > 0) { (o[rota] = o[rota] || [0, 0])[0] += delta / 1000; USO.sujo.add(dia); }
  usoSalvaLocal(dia);
}
async function usoEnvia() {
  const c = window.tempoClient; if (!c || !USO.sujo.size) return;
  try {
    const { data: { user } } = await c.auth.getUser(); if (!user) return;
    const ap = usoAparelho(), disp = usoDisp(), dias = [...USO.sujo]; const linhas = [];
    dias.forEach(dia => Object.entries(usoLeLocal(dia)).forEach(([tela, [s, a]]) => linhas.push({ user_id: user.id, dia, tela, aparelho: ap, dispositivo: disp, segundos: Math.round(s), aberturas: a, atualizado_em: new Date().toISOString() })));
    if (!linhas.length) return;
    const r = await c.from('tempo_uso').upsert(linhas, { onConflict: 'user_id,dia,tela,aparelho' });
    if (!r.error) { dias.forEach(d => USO.sujo.delete(d)); USO.rows = null; }
  } catch (e) { /* tenta de novo no próximo minuto */ }
}
async function usoCarrega() {
  const c = window.tempoClient; if (!c || USO.carregando) return; USO.carregando = true;
  try {
    const out = []; for (let i = 0; i < 50; i++) { const { data, error } = await c.from('tempo_uso').select('dia,tela,dispositivo,aparelho,segundos,aberturas').order('dia').range(i * 1000, i * 1000 + 999); if (error) throw error; out.push(...(data || [])); if (!data || data.length < 1000) break; }
    USO.rows = out;
  } catch (e) { USO.rows = USO.rows || []; } finally { USO.carregando = false; if (typeof S !== 'undefined' && (S.route === 'usoapp' || S.route === 'analises')) render(); }
}
/* período → [de, ate] em AAAA-MM-DD */
function usoIntervalo(p) {
  const h = new Date(), hoje = ymd(h);
  if (p === 'dia') return [hoje, hoje];
  if (p === 'semana') { const s = new Date(h); s.setDate(h.getDate() - ((h.getDay() + 6) % 7)); return [ymd(s), hoje]; }
  if (p === 'mes') return [`${hoje.slice(0, 7)}-01`, hoje];
  if (p === 'ano') return [`${hoje.slice(0, 4)}-01-01`, hoje];
  return ['0000-01-01', '9999-12-31'];
}
const usoTelaAtual = (id) => USO_ALIAS[id] || id;
const usoNomes = () => { const m = {}; NAV.filter(n => n.id).forEach(n => { m[n.id] = n.label; }); REL_TABS.forEach(([k, l]) => { if (!m[k]) m[k] = l; }); return m; };
/* soma por tela (já com os apelidos aplicados) */
function usoSoma(de, ate, disp = 'todos') {
  const nomes = usoNomes(), por = {};
  (USO.rows || []).filter(r => r.dia >= de && r.dia <= ate && (disp === 'todos' || r.dispositivo === disp)).forEach(r => {
    const id = usoTelaAtual(r.tela), o = por[id] = por[id] || { id, s: 0, a: 0, mac: 0, celular: 0, navegador: 0 };
    o.s += r.segundos; o.a += r.aberturas; o[r.dispositivo] = (o[r.dispositivo] || 0) + r.segundos;
  });
  return Object.values(por).map(o => ({ ...o, nome: nomes[o.id] || o.id.replace(/[-_]/g, ' '), existe: !!nomes[o.id] })).sort((x, y) => y.s - x.s);
}
const usoDur = (s) => s < 60 ? `${Math.round(s)} s` : fmtDur(s * 1000);
const usoCor = (id) => GRAF_CORES[[...String(id)].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % GRAF_CORES.length];
function usoListaHTML(rows, limite = 0) {
  if (!rows.length) return '<div class="muted small">Ainda sem registro neste período.</div>';
  const max = rows[0].s || 1, lista = limite ? rows.slice(0, limite) : rows;
  return `<div class="uso-lista">${lista.map(r => {
    const tip = `${r.nome}${r.existe ? '' : ' (tela que não existe mais)'}\nMac: ${usoDur(r.mac)} · Celular: ${usoDur(r.celular)} · Navegador: ${usoDur(r.navegador)}\nAberta ${r.a} vez(es)`;
    return `<div class="uso-lin${r.existe ? '' : ' velha'}" data-tip="${esc(tip)}"><span class="uso-pill" style="${r.existe ? `background:${usoCor(r.id)}` : ''}">${esc(r.nome)}</span><span class="uso-bar"><i style="width:${Math.max(2, r.s / max * 100).toFixed(1)}%${r.existe ? `;background:${usoCor(r.id)}` : ''}"></i></span><span class="uso-t mono">${usoDur(r.s)}</span><span class="uso-n small muted">${r.a}×</span></div>`;
  }).join('')}</div>`;
}
const USO_PER = [['dia', 'Dia'], ['semana', 'Semana'], ['mes', 'Mês'], ['ano', 'Ano'], ['sempre', 'Sempre']];
VIEWS.usoapp = () => {
  if (USO.rows === null) usoCarrega();
  usoEnvia();
  const [de, ate] = usoIntervalo(USO.periodo), rows = usoSoma(de, ate, USO.aparelho);
  const tot = rows.reduce((s, r) => s + r.s, 0), ab = rows.reduce((s, r) => s + r.a, 0);
  const seg = (lista, cur, act) => `<div class="seg" style="display:flex;gap:6px;flex-wrap:wrap">${lista.map(([k, l]) => `<button class="btn sm ${cur === k ? 'primary' : ''}" data-act="${act}" data-v="${k}">${l}</button>`).join('')}</div>`;
  return {
    title: 'Uso do app',
    actions: '',
    html: `<div class="stack" style="gap:14px">
      <div class="uso-filtros"><div class="uso-grupo"><span class="uso-rot" data-tip="Quanto tempo olhar para trás">Período</span>${seg(USO_PER, USO.periodo, 'uso-per')}</div><span class="uso-sep" aria-hidden="true"></span><div class="uso-grupo"><span class="uso-rot" data-tip="De qual aparelho contar o uso">Aparelho</span>${seg(USO_DISPS, USO.aparelho, 'uso-disp')}</div></div>
      <section class="card stack" style="gap:10px">
        <div class="row small muted" style="gap:14px;flex-wrap:wrap"><span data-tip="Tempo com a tela aberta e a janela à frente">Tempo no app: <b class="mono">${usoDur(tot)}</b></span><span data-tip="Quantas vezes você entrou em alguma tela">Aberturas: <b>${ab}</b></span>${USO.rows === null ? '<span>Carregando…</span>' : ''}</div>
        ${usoListaHTML(rows)}
        <div class="small muted">Telas em cinza não existem mais no app; telas que mudaram de nome aparecem com o nome novo.</div>
      </section>${typeof iaConsumoHTML === 'function' ? iaConsumoHTML(USO.periodo) : ''}</div>`,
  };
};
ACTIONS['uso-per'] = (el) => { USO.periodo = el.dataset.v; render(); };
ACTIONS['uso-disp'] = (el) => { USO.aparelho = el.dataset.v; render(); };
/* fim do relatório semanal e mensal: as telas mais usadas no período do relatório (sem muito destaque) */
function usoBlocoRelatorio(v, t) {
  if (!t || !['semana', 'mes'].includes(t.id)) return '';
  const de = String(anIni(v) || '').slice(0, 10), ate = String(anFim(v) || '').slice(0, 10); if (!de || !ate) return '';
  if (USO.rows === null) { usoCarrega(); return ''; }
  const rows = usoSoma(de, ate); if (!rows.length) return '';
  return anSec('Telas do app que você mais usou', usoListaHTML(rows, 8), { ic: 'chart', largo: true, recolhe: true });
}
usoTick();
setInterval(usoTick, 5000);
setInterval(usoEnvia, 60000);
document.addEventListener('visibilitychange', () => { usoTick(); if (document.visibilityState === 'hidden') usoEnvia(); });
window.addEventListener('pagehide', usoEnvia);
