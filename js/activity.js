/* Atividade por programa e por arquivo dentro de cada sessão.
   Registro bruto: db.setting('act:<entryId>') = [{from,to,app,doc,folder}] — cada versão fica separada.
   Agrupamento automático: mesmo programa e (mesmo nome em qualquer pasta, ou mesmo nome sem número de versão na mesma pasta).
   Ajuste manual: db.setting('actLinks') = {itemKey: groupId}. "Desfazer" vira 'solo:<chave>'; "Agrupar" copia o id do grupo de destino.
   Mover: o tempo do grupo sai desta sessão e vira uma sessão nova no projeto/tarefa escolhido. */

const ACT_COLORS = GRAF_CORES;   // paleta única dos gráficos (colors.js)
const ACT_START_H = 7, ACT_SPAN = 17 * 3600000;
const ACT_PALETTE = [...new Set([...GRAF_CORES, ...['#F59E0B', '#7C3AED', '#2563EB', '#60A5FA', '#DB2777', '#059669', '#EF4444', '#14B8A6', '#84CC16', '#F97316', '#EAB308', '#22C55E', '#06B6D4', '#0EA5E9', '#6366F1', '#8B5CF6', '#EC4899', '#F43F5E', '#A3E635', '#FDE047'].map(corGraf)])];
/* cor escolhida por grupo (chave = id do grupo): db.setting('actColors') */
const actColorMap = () => db.setting('actColors', {}) || {};
/* Cor global por ferramenta (programa ou site do Chrome): chave 'n:<nome>'. Mudou uma vez, muda em todas as sessões,
   na faixa "por programa", na faixa "por arquivo" (sites) e no resumo de semana/mês. */
const CHROME_SITE_NAMES = ['Behance', 'Pinterest', 'Magnific', 'Reunião', 'Claude', 'ChatGPT', 'Docs', 'Sheets', 'Slides', 'Gmail', 'Drive'];
/* o app do ChatGPT e o site contam como a mesma ferramenta */
// loginwindow = tela de bloqueio/login do macOS (Mac bloqueado, descanso de tela com senha, acordando do repouso)
const toolAlias = (app) => (/chatgpt/i.test(String(app || '')) ? 'ChatGPT' : /^loginwindow$/i.test(String(app || '').trim()) ? 'Tela bloqueada' : app);
/* Cadastro único de programas (Configurações → Programas): nome que aparece, palavra que identifica o app e cor.
   Tudo que mostra programa (faixas, caixinhas, Resumo, relatórios) lê daqui. */
const PROG_DEFAULTS = [
  { match: 'illustrator', name: 'Illustrator', color: '#F97316' }, { match: 'photoshop', name: 'Photoshop', color: '#1D6FE0' },
  { match: 'after effects', name: 'After Effects', color: '#7C3AED' }, { match: 'premiere', name: 'Premiere', color: '#6D28D9' },
  { match: 'cinema 4d', name: 'Cinema 4D', color: '#0891B2' }, { match: 'audition', name: 'Audition', color: '#00A58C' },
  { match: 'acrobat', name: 'Acrobat', color: '#B91C1C' }, { match: 'claude', name: 'Claude', color: '#C8A02A' },
  { match: 'chatgpt', name: 'ChatGPT', color: '#10A37F' }, { match: 'gpt', name: 'ChatGPT', color: '#10A37F' },
  { match: 'magnific', name: 'Magnific', color: '#111827' }, { match: 'whatsapp', name: 'WhatsApp', color: '#47BD86' },
  { match: 'telegram', name: 'Telegram', color: '#229ED9' }, { match: 'tempo', name: 'Tempo', color: '#2563EB' },
  { match: 'ajustes', name: 'Ajustes do Sistema', color: '#64748B' }, { match: 'figma', name: 'Figma', color: '#A259FF' },
  { match: 'chrome', name: 'Google Chrome', color: '#EA4335' }, { match: 'docs', name: 'Google Docs', color: '#4285F4' },
  { match: 'sheets', name: 'Google Sheets', color: '#0F9D58' }, { match: 'slides', name: 'Google Slides', color: '#F4B400' },
  { match: 'gmail', name: 'Gmail', color: '#D93025' }, { match: 'drive', name: 'Google Drive', color: '#1FA463' },
];
const programas = () => { const v = db.setting('programas', null); return Array.isArray(v) ? v : PROG_DEFAULTS; };
const programFor = (app) => { const a = String(app || '').toLowerCase(); return programas().find(p => p.match && a.includes(String(p.match).toLowerCase())) || null; };
const shortProgram = (app) => { const p = programFor(app); return p ? p.name : toolAlias(app); };
/* Site do Chrome: os da lista e os que você aceitou registrar no Mac (o Mac só manda nome de site no Chrome).
   "Outros sites" não é site: fica como item do próprio Chrome. */
const isChromeSite = (app, doc) => !!doc && /chrome/i.test(String(app || '')) && doc !== 'Outros sites';
/* WhatsApp se divide pela conversa: contato de trabalho = "WhatsApp Cliente" (verde pastel, liso);
   o resto = "WhatsApp Distração" (verde claro, a mesma cor da listra de pausa). */
const WA_CLIENTE = 'WhatsApp Cliente', WA_DISTRACAO = 'WhatsApp Distração';
const waToolName = (doc) => (typeof waContato === 'function' && waEhTrabalho(waContato(doc)) ? WA_CLIENTE : WA_DISTRACAO);
const toolName = (r) => (/whatsapp/i.test(String(r.app || '')) ? waToolName(r.doc) : isChromeSite(r.app, r.doc) ? r.doc : toolAlias(r.app));
/* cor padrão estável por nome (o mesmo nome sempre tem a mesma cor padrão, em qualquer sessão) */
/* cor padrão de cada programa/site (a mesma em todos os gráficos); o que não estiver aqui ganha uma cor pelo nome */
const actDefaultColor = (name) => {
  const n = String(name).toLowerCase();
  let h = 0; for (const ch of String(name)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return ACT_COLORS[h % ACT_COLORS.length];
};
const colorKeyOf = (gid) => {
  if (gid.startsWith('site:')) return 'n:' + gid.slice(5);   // site do Chrome: cor global da ferramenta, igual em todas as faixas
  if (gid.startsWith('p:')) return 'n:' + gid.slice(2);
  if (gid.startsWith('a:')) {
    const parts = gid.slice(2).split('|');
    if (parts.length >= 3 && isChromeSite(parts[0], parts[parts.length - 1])) return 'n:' + parts[parts.length - 1];
  }
  return gid;
};
const actCorEscolhida = (c) => !!c && Object.values(actColorMap()).some(v => String(v).toUpperCase() === String(c).toUpperCase());   // cor que você escolheu à mão fica exatamente como escolheu
const toolColor = (name) => { const c = toolColorBruta(name); return actCorEscolhida(c) ? c : corGraf(c); };
const toolColorBruta = (name) => actColorMap()['n:' + name] || (name === WA_DISTRACAO ? PAUSE_HATCH.whatsapp : name === WA_CLIENTE ? faixaCor('waCli').a : null) || programFor(name)?.color || actDefaultColor(name);
/* Cor de um grupo na faixa:
   - programa e site do Chrome: a cor da ferramenta (global, 'n:<nome>');
   - arquivo de um programa: herda a cor do programa (a não ser que a cor do próprio arquivo tenha sido escolhida);
   - sem nada disso: cor da lista, por posição. */
function groupColor(gid, i) { const c = groupColorBruta(gid, i); return actCorEscolhida(c) ? c : corGraf(c); }
function groupColorBruta(gid, i) {
  const ck = colorKeyOf(gid);
  if (ck.startsWith('n:')) return toolColor(ck.slice(2));
  if (gid.startsWith('a:')) {
    const parts = gid.slice(2).split('|');
    // conversa do WhatsApp: verde de cliente ou verde de distração, pelo contato
    if (/whatsapp/i.test(parts[0])) return actColorMap()[gid] || toolColor(waToolName(parts[parts.length - 1]));
    return actColorMap()[gid] || toolColor(parts[0]);
  }
  if (gid.startsWith('app:')) return actColorMap()[gid] || toolColor(gid.slice(4));
  return actColorMap()[gid] || ACT_COLORS[i % ACT_COLORS.length];
}
/* Cor de um grupo pelo que ele contém: cor escolhida para o próprio grupo; senão, site do Chrome com a cor do site;
   senão, a cor do programa do item principal (o arquivo/site herda do programa mãe, qualquer que seja o agrupamento:
   pasta, prefixo, separado, juntado à mão). */
function actCorDoGrupo(gid, items, i) {
  const m = actColorMap(); const ck = colorKeyOf(gid);
  if (gid.startsWith('p:')) return groupColor(gid, i);
  if (m[gid]) return m[gid];
  if (ck !== gid && m[ck]) return m[ck];
  const it = (items || [])[0];
  if (!it) return groupColor(gid, i);
  const app = String(it.app || '').replace(/[\u200e\u200f]/g, '').trim();
  if (/whatsapp/i.test(app)) return toolColor(waToolName(it.doc));
  if (isChromeSite(app, it.doc)) return toolColor(it.doc);
  return toolColor(toolAlias(app));
}
/* O programa manda nos arquivos/sites dele: mudar a cor do programa tira as cores próprias dos arquivos daquele
   programa (eles passam a herdar). Mudar a cor de um arquivo não mexe no programa. */
function actLimparCoresArquivos(m, nome) {
  const n = String(nome || '').toLowerCase(); if (!n) return m;
  const curto = String(shortProgram(nome) || '').toLowerCase();   // "Adobe Illustrator 2027 (Beta)" e "Illustrator" são o mesmo programa
  Object.keys(m).forEach(k => {
    let app = null;
    if (k.startsWith('a:')) app = k.slice(2).split('|')[0];
    else if (k.startsWith('app:')) app = k.slice(4);
    if (app !== null) { const a = String(app).replace(/[\u200e\u200f]/g, '').trim(); if (a.toLowerCase() === n || String(shortProgram(a)).toLowerCase() === curto) delete m[k]; }
    // WhatsApp Cliente / Distração: as conversas daquele tipo seguem a cor nova
    if (k.startsWith('a:') && /whatsapp/i.test(String(app || '')) && String(waToolName(k.split('|').pop())).toLowerCase() === n) delete m[k];
  });
  return m;
}
function actSetColor(gid, color) {
  const key = colorKeyOf(gid); const m = { ...actColorMap() };
  if (key.startsWith('n:')) actLimparCoresArquivos(m, key.slice(2));
  delete m[gid];   // cor antiga guardada só para este grupo não pode esconder a nova
  if (color) m[key] = color; else delete m[key];
  db.setSetting('actColors', m); db.emit();
}
const actSwatches = (gid) => `<div class="act-swatches">${ACT_PALETTE.map(c => `<button type="button" class="act-swatch" data-x="act-color" data-c="${c}" style="background:${c}" aria-label="Cor ${c}"></button>`).join('')}<button type="button" class="act-swatch none" data-x="act-color" data-c="" aria-label="Cor padrão">×</button><label class="act-swatch" data-tip="Outra cor" style="position:relative;background:conic-gradient(#EF4444,#F59E0B,#84CC16,#06B6D4,#2563EB,#DB2777,#EF4444);cursor:pointer"><input type="color" data-x="act-custom" data-g="${esc(gid || '')}" value="#2563eb" style="position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;border:0;padding:0" aria-label="Outra cor"></label></div>`;

/* ---------- LISTA ÚNICA DE ATIVIDADE ----------
   Todo registro do Mac fica numa lista só: o log do dia (actlog:), a lixeira (lixeira:) e, para dias antigos,
   as cópias que as sessões guardavam (act:<sessão>, só leitura). Cada registro tem um programa e um arquivo/site.
   A sessão dona de cada minuto é a que tem esse horário nos intervalos dela — e o banco não deixa duas sessões
   terem o mesmo horário (tempo_time_claims). Por isso um registro nunca aparece em duas tarefas. */
let ACT_POOL = null;
function actPool() {
  const rows = db.data.tempo_settings || [];
  const rev = (db.setRev || 0) + '|' + rows.length;
  if (ACT_POOL && ACT_POOL.rev === rev && ACT_POOL.rows === rows) return ACT_POOL.byDay;
  const seen = new Map();
  const add = (r, prio) => {
    if (!r || !r.from || !r.to || !r.app) return;
    const k = r.from + '|' + r.app + '|' + (r.doc || '');
    const cur = seen.get(k);
    if (!cur || prio > cur.p) seen.set(k, { p: prio, r });
  };
  rows.forEach(x => {
    if (!x || !x.key || !x.value) return;
    if (x.key.startsWith('actlog:') && Array.isArray(x.value)) x.value.forEach(r => add(r, 3));
    else if (x.key.startsWith('lixeira:') && Array.isArray(x.value.records)) x.value.records.forEach(r => add(r, 2));
    else if (x.key.startsWith('act:') && Array.isArray(x.value)) x.value.forEach(r => add(r, 1));
  });
  const byDay = new Map();
  seen.forEach(({ r }) => { const d = ymd(new Date(r.from)); if (!byDay.has(d)) byDay.set(d, []); byDay.get(d).push(r); });
  byDay.forEach(l => l.sort((a, b) => new Date(a.from) - new Date(b.from)));
  ACT_POOL = { rev, rows, byDay };
  return byDay;
}
/* Registros da lista única entre a e b (ms), já cortados no intervalo. */
function actPoolBetween(a, b) {
  const pool = actPool(); const out = [];
  const d = new Date(a); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - 1);   // registro que começou no dia anterior
  for (; d.getTime() <= b; d.setDate(d.getDate() + 1)) {
    (pool.get(ymd(d)) || []).forEach(r => {
      const x = Math.max(a, new Date(r.from).getTime()), y = Math.min(b, new Date(r.to).getTime());
      if (y > x) out.push(x === new Date(r.from).getTime() && y === new Date(r.to).getTime() ? r : { ...r, from: new Date(x).toISOString(), to: new Date(y).toISOString() });
    });
  }
  return out;
}
const ACT_LIST_MEMO = new Map();
/* Atividade de uma sessão = a lista única dentro dos intervalos dela (sem os apps de pausa, que viram pausa). */
function actList(entryId) {
  const e = db.get('tempo_time_entries', entryId); if (!e) return [];
  const aberto = (e.segments || []).some(x => x.s && !x.e);
  const memoKey = (db.setRev || 0) + '|' + (db.data.tempo_settings || []).length + '|' + JSON.stringify(e.segments) + (aberto ? '|' + Math.floor(Date.now() / 30e3) : '');
  const m = ACT_LIST_MEMO.get(entryId); if (m && m.k === memoKey) return m.v;
  const v = [];
  // buraco curto (menos que o limite de parado, 2 min) entre dois registros: você estava lendo/pensando no mesmo
  // programa, ou trocou rápido de app (menos de 10 s não entra no registro). O tempo fica com o programa de antes.
  const lim = (typeof idleLimit === 'function' ? idleLimit() : 2) * 60e3;
  (e.segments || []).forEach(s => {
    if (!s.s) return;
    const sa = new Date(s.s).getTime(), sb = s.e ? new Date(s.e).getTime() : Date.now();
    const rs = [];
    actPoolBetween(sa, sb).forEach(r => { if ((!(typeof pausaRec === 'function' && pausaRec(r)) || actWaTrabalho(r)) && !/spotify/i.test(String(r.app || ''))) rs.push(r); });
    rs.sort((p, q) => new Date(p.from) - new Date(q.from));
    rs.forEach((r, i) => {
      const fim = new Date(r.to).getTime();
      const prox = i < rs.length - 1 ? new Date(rs[i + 1].from).getTime() : (s.e ? sb : null);
      v.push(prox && prox > fim && prox - fim < lim ? { ...r, to: new Date(prox).toISOString(), _estendido: true } : r);
    });
  });
  if (ACT_LIST_MEMO.size > 400) ACT_LIST_MEMO.clear();
  ACT_LIST_MEMO.set(entryId, { k: memoKey, v });
  return v;
}

/* WhatsApp com contato ou grupo de trabalho conta como trabalho: entra nas faixas (antes ficava como "Não especificado"). */
function actWaTrabalho(r) {
  if (!/^whatsapp$/i.test(String(r.app || '').trim()) || typeof waContato !== 'function' || typeof waEhTrabalho !== 'function') return false;
  const c = waContato(r.doc); return !!(c && waEhTrabalho(c));
}

/* A atividade já está na lista única (log do dia): a sessão enxerga sozinha o que cai nos intervalos dela. */
function recordActivity(a, seg) { /* nada a gravar: ver actList */ }

const actKeyOf = (x) => [x.app || '', x.folder || '', x.doc || ''].join('|');
/* "Video Promo 01.aep" -> "video promo.aep" (só número de versão separado por espaço, _ ou -) */
const actStripVer = (doc) => String(doc || '').toLowerCase().replace(/[\s_-]+(v\s?\d{1,3}|\d{1,3})(?=\.[^.]+$|$)/, '').trim();

/* Agrupamento automático por união: mesmo nome em qualquer pasta, ou mesmo nome sem versão na mesma pasta. */
function actRoots(keys) {
  const parent = {}; keys.forEach(k => { parent[k.key] = k.key; });
  const find = (x) => (parent[x] === x ? x : (parent[x] = find(parent[x])));
  for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) {
    const a = keys[i], b = keys[j];
    if (!a.doc || !b.doc || a.app !== b.app) continue;
    const same = a.doc.toLowerCase() === b.doc.toLowerCase() || (a.folder === b.folder && actStripVer(a.doc) === actStripVer(b.doc));
    if (same) parent[find(a.key)] = find(b.key);
  }
  return find;
}

/* Analisa a sessão: grupos (ordenados por tempo e com cor) e cada registro bruto com seu grupo.
   mode 'program' agrupa por programa; 'file' agrupa por arquivo (com os ajustes manuais). */
function actAnalyze(entryId, mode) { return actAnalyzeList(actList(entryId), mode); }
/* Nomes longos: "magnific__upscale-...-94894.png" vira "magnific__" (prefixo antes de "__") e ellipsis no meio. */
/* Arquivos do mesmo programa Adobe/Maxon (ex.: todos os do Photoshop) ficam num grupo só na aba de arquivos; o [+] abre a lista para separar. */
const appFamily = (app) => {
  const a = String(app || '');
  if (/^adobe\b/i.test(a) || /\b(photoshop|illustrator|after effects|premiere|indesign|animate|audition|lightroom)\b/i.test(a)) return 'Adobe';
  if (/cinema ?4d|maxon|redshift|zbrush/i.test(a)) return 'Maxon';
  return null;
};
const docPre = (doc) => { const m = String(doc || '').match(/^(.+?__)/); return m ? m[1] : null; };
const shortName = (s, max = 30) => { s = String(s || ''); return s.length > max ? s.slice(0, max - 1).trimEnd() + '…' : s; };   // nome longo: só o começo, três pontinhos e corta
const ACT_BROWSER_RE = /chrome|safari|edge|firefox|arc|brave|opera|vivaldi/i; /* registros de navegador são sites, não programas */
function actAnalyzeList(list0, mode) {
  // Terminal e Finder não têm arquivo nem pasta na análise (registros antigos podem ter guardado nome de usuário ou pasta): viram só o app
  // Programa: o navegador conta como programa (Chrome), além dos sites dentro dele. Arquivo: sem navegador (os sites ficam em Site).
const list = list0.filter(x => mode === "site" ? ACT_BROWSER_RE.test(String(x.app || "")) : mode === "file" ? !ACT_BROWSER_RE.test(String(x.app || "")) : true).map(x => (/^(terminal|finder)$/i.test(String(x.app || '')) ? { ...x, doc: null, folder: null } : x));
  if (!list.length) return { groups: [], records: [] };
  const info = {};
  list.forEach(x => { const k = actKeyOf(x); info[k] = info[k] || { key: k, app: x.app, doc: x.doc, folder: x.folder }; });
  const find = actRoots(Object.values(info));
  const links = db.setting('actLinks', {}) || {};
  const gidOf = (x) => {
    if (mode === "site") return "site:" + (String(x.doc || "").trim() || "(sem título)");
    if (mode === "program") return "p:" + (/whatsapp/i.test(String(x.app || '')) ? waToolName(x.doc) : toolAlias(x.app));
    const k = actKeyOf(x);
    if (links[k]) return links[k];
    const fam = appFamily(x.app);
    if (fam) return 'app:' + String(x.app || '').toLowerCase();
    const pre = docPre(x.doc);
    return pre ? 'pre:' + (x.folder || '') + '|' + pre.toLowerCase() : 'a:' + find(k);
  };
  const groups = {};
  const records = list.map(x => {
    const id = gidOf(x), ms = new Date(x.to) - new Date(x.from), k = actKeyOf(x);
    const g = groups[id] || (groups[id] = { id, items: {}, ms: 0 });
    const it = g.items[k] || (g.items[k] = { key: k, app: x.app, doc: x.doc, ms: 0 });
    it.ms += ms; g.ms += ms;
    return { ...x, gid: id, ms };
  });
  // Apps de sistema e de pouca utilidade (ajustes, fotos, extensões, Spotify, teclado...) viram a pasta "Outros".
  // Cada um continua com o próprio endereço, tempo e organização: só fica oculto nos chips e aparece ao abrir "Outros".
  const OTHERS_RE = /ajustes do sistema|system settings|system preferences|^fotos$|^photos$|itens de in[ií]cio|extens[õo]es|^notas$|^notes$|spotify|^teclado$|^keyboard$|armazenamento|^storage$|^rel[óo]gio$|^clock$|configura[çc][õo]es/i;
  // Também vão para "Outros" os que somam pouco (menos de 5 min), fora os 4 maiores de cada lista.
  let arr = Object.values(groups);
  const topIds = new Set([...arr].sort((a, b) => b.ms - a.ms).slice(0, 4).map(g => g.id));
  const semOutros = new Set(db.setting('actSemOutros', []) || []);   // separados de "Outros" à mão: ficam fora sempre
  const isOther = (g) => { const its = Object.values(g.items); if (its.some(it => semOutros.has(it.key))) return false; return its.length > 0 && (its.every(it => OTHERS_RE.test(String(it.app || '').trim())) || (!topIds.has(g.id) && g.ms < 5 * 60e3)); };
  const oth = arr.filter(isOther);
  if (oth.length) {
    const ids = new Set(oth.map(g => g.id));
    arr = arr.map(g => (ids.has(g.id) ? { ...g, parent: 'outros', hidden: true } : g));
    arr.push({ id: 'outros', items: oth.flatMap(g => Object.values(g.items)), ms: oth.reduce((t, g) => t + g.ms, 0) });
  }
  const sorted = arr.sort((a, b) => b.ms - a.ms).map((g, i) => {
    const items = Object.values(g.items).sort((a, b) => b.ms - a.ms);
    // Terminal: a janela não tem nome de arquivo útil (aparece com o nome de usuário), então aparece como "Terminal" e em cinza
    const termOnly = items.every(it => /^terminal$/i.test(String(it.app || '')));
    const nameOf = (it) => (/^terminal$/i.test(String(it.app || '')) ? 'Terminal' : (it.doc || it.app));
    const names = [...new Set(items.map(nameOf))];
    let label;
    if (mode === 'program') label = /whatsapp/i.test(String(items[0].app || '')) ? String(g.id).slice(2) : shortProgram(items[0].app);
    else if (String(g.id).startsWith('app:')) label = shortProgram(items[0].app);
    else if (String(g.id).startsWith('pre:')) {
      const exts = [...new Set(items.map(it => (String(it.doc || '').match(/\.[^.]+$/) || [''])[0]))];
      label = docPre(items[0].doc) + (exts.length === 1 ? exts[0] : '');
    } else label = names.length <= 2 ? names.map(n => shortName(n, names.length === 2 ? 22 : 30)).join(' · ') : `${names.slice(0, 2).map(n => shortName(n, 22)).join(' · ')} +${names.length - 2}`;
    if (g.id === 'outros') return { id: 'outros', items, ms: g.ms, label: 'Outros', color: '#94A3B8' };
    if (g.parent) return { id: g.id, items, ms: g.ms, label, color: actCorDoGrupo(g.id, items, i), parent: g.parent, hidden: true };
    const color = termOnly ? '#374151' : actCorDoGrupo(g.id, items, i);
    return { id: g.id, items, ms: g.ms, label, color };
  });
  // "Outros" fica sempre por último, em todas as listas e barras
  return { groups: [...sorted.filter(g => g.id !== 'outros'), ...sorted.filter(g => g.id === 'outros')], records };
}

function actUngroup(g) {
  const links = { ...(db.setting('actLinks', {}) || {}) };
  g.items.forEach(i => { links[i.key] = 'solo:' + i.key; });
  db.setSetting('actLinks', links); db.emit();
}
/* Tira um grupo da pasta "Outros" de vez (antes, separava mas ele voltava por ter menos de 5 min). */
function actTirarDeOutros(g) {
  const set = new Set(db.setting('actSemOutros', []) || []);
  Object.values(g.items || {}).forEach(i => set.add(i.key));
  db.setSetting('actSemOutros', [...set]); db.emit();
}
/* Separa só os arquivos marcados: cada um vira um grupo próprio. */
function actSplit(keys) {
  const links = { ...(db.setting('actLinks', {}) || {}) };
  keys.forEach(k => { links[k] = 'solo:' + k; });
  db.setSetting('actLinks', links); db.emit();
}
function actMerge(g, targetId) {
  const links = { ...(db.setting('actLinks', {}) || {}) };
  g.items.forEach(i => { links[i.key] = targetId; });
  db.setSetting('actLinks', links); db.emit();
}

/* ---------- mover o tempo de um arquivo para outro projeto/tarefa ---------- */
function actMergeIntervals(iv) {
  const s = iv.slice().sort((p, q) => p.a - q.a); const out = [];
  s.forEach(c => { const last = out[out.length - 1]; if (last && c.a <= last.b) last.b = Math.max(last.b, c.b); else out.push({ ...c }); });
  return out;
}
/* Segmentos de sessão (ISO) com os trechos "cortes" (ms) retirados. Trecho aberto (e null) continua aberto. */
function actSubtract(segs, cuts, movedTo = null) {
  const out = [];
  segs.forEach(s => {
    let pieces = [{ s: new Date(s.s).getTime(), e: s.e ? new Date(s.e).getTime() : null, why: s.why, movedTo: s.movedTo || null }];
    cuts.forEach(c => {
      pieces = pieces.flatMap(p => {
        const pe = p.e ?? Infinity;
        if (c.b <= p.s || c.a >= pe) return [p];
        const res = [];
        if (c.a > p.s) res.push({ s: p.s, e: c.a, why: c.b < pe ? 'moved' : p.why, movedTo: c.b < pe ? movedTo : p.movedTo });   // o corte vira lacuna "movida", não pausa
        if (c.b < pe) res.push({ s: c.b, e: p.e, why: p.why, movedTo: p.movedTo });
        return res;
      });
    });
    out.push(...pieces);
  });
  const vivos = out.filter(p => p.e === null || p.e > p.s).sort((p, q) => p.s - q.s);
  // o espaço que ficou depois de um trecho, se foi (mesmo que em parte) levado pelo corte, é "movido" e não pausa —
  // vale também quando o corte começa exatamente onde o trecho termina (antes ficava com o motivo da pausa, ex.: WhatsApp)
  vivos.forEach((p, i) => {
    const nx = vivos[i + 1]; if (p.e === null || !nx) return;
    if (movedTo && cuts.some(c => c.a < nx.s && c.b > p.e)) { p.why = 'moved'; p.movedTo = movedTo; }
  });
  return vivos
    .map(p => ({ s: new Date(p.s).toISOString(), e: p.e === null ? null : new Date(p.e).toISOString(), ...(p.why ? { why: p.why } : {}), ...(p.movedTo ? { movedTo: p.movedTo } : {}) }));
}
/* Partes dos segmentos que caem dentro dos cortes: é o tempo que vai para o novo registro. */
function actIntersect(segs, cuts, now) {
  const out = [];
  segs.forEach(s => {
    const a = new Date(s.s).getTime(), b = s.e ? new Date(s.e).getTime() : now;
    cuts.forEach(c => { const x = Math.max(a, c.a), y = Math.min(b, c.b); if (y > x) out.push({ s: new Date(x).toISOString(), e: new Date(y).toISOString() }); });
  });
  return out.sort((p, q) => new Date(p.s) - new Date(q.s));
}

/* Separa registros entre os trechos marcados (ranges em ms) e o resto; quem cruza a borda é cortado. Sem trechos, tudo é "dentro". */
function actClipRecs(recs, ranges) {
  const inside = [], outside = [];
  recs.forEach(x => {
    const a = new Date(x.from).getTime(), b = new Date(x.to).getTime();
    if (!(b > a)) return;
    if (!ranges) { inside.push(x); return; }
    ranges.forEach(r => { const s0 = Math.max(a, r.a), e0 = Math.min(b, r.b); if (e0 > s0) inside.push({ ...x, from: new Date(s0).toISOString(), to: new Date(e0).toISOString() }); });
    let pieces = [{ a, b }];
    ranges.forEach(r => { pieces = pieces.flatMap(p => { if (r.b <= p.a || r.a >= p.b) return [p]; const out = []; if (r.a > p.a) out.push({ a: p.a, b: r.a }); if (r.b < p.b) out.push({ a: r.b, b: p.b }); return out; }); });
    pieces.filter(p => p.b > p.a).forEach(p => outside.push({ ...x, from: new Date(p.a).toISOString(), to: new Date(p.b).toISOString() }));
  });
  return { inside, outside };
}
/* Registros de um programa (grupo) dentro de uma sessão. */
function progRecsOf(entryId, g) {
  const keys = new Set(g.items.map(i => i.key));
  return actList(entryId).filter(x => keys.has(actKeyOf(x)));
}
/* Tempo de um programa nas sessões dadas (todo o tempo, ou só dentro dos trechos marcados). */
function progMsOf(ids, gid, ranges) {
  return ids.reduce((sum, id) => {
    const g = [...actAnalyze(id, "program").groups, ...actAnalyze(id, "both").groups, ...actAnalyze(id, "site").groups].find(x => x.id === gid); if (!g) return sum;
    if (!ranges) return sum + g.ms;
    return sum + actClipRecs(progRecsOf(id, g), ranges).inside.reduce((t, x) => t + (new Date(x.to) - new Date(x.from)), 0);
  }, 0);
}

function actMoveGroup(entryId, g, pick, ranges = null) {
  const e = db.get('tempo_time_entries', entryId); if (!e) return false;
  const keys = new Set(g.items.map(i => i.key));
  const list = actList(entryId);
  const parts = actClipRecs(progRecsOf(entryId, g), ranges ? actMergeIntervals(ranges) : null);
  const mine = parts.inside, leftover = parts.outside;
  const cuts = actMergeIntervals(mine.map(x => ({ a: new Date(x.from).getTime(), b: new Date(x.to).getTime() })).filter(c => c.b > c.a));
  const now = Date.now();
  const moved = actIntersect(e.segments || [], cuts, now);
  if (!moved.length) return false;
  const p = db.get('tempo_projects', pick.project_id); if (!p) return false;
  const c = clientOf(p);
  const rest = actSubtract(e.segments || [], cuts, p.id);
  const label = tkProjectLabel(p);
  // a sessão de origem perde esse tempo antes (o banco não aceita o mesmo horário em duas sessões)
  if (!rest.length && e.state !== 'running') db.remove('tempo_time_entries', e.id, true);
  else db.update('tempo_time_entries', e.id, { segments: rest.length ? rest : [{ s: nowISO(), e: null }], edits: [...(e.edits || []), { at: nowISO(), reason: `${g.label} movido para ${label}`, before: e.segments }] }, true);
  // trava: se o mesmo tempo já está lançado nesse projeto, não cria duplicata (só tira da origem)
  if (!segsCoveredIn(moved, p.id, e.id)) {
    // o registro novo leva o tempo do arquivo e os registros brutos dele
    // o espaço entre os pedaços recebidos não é tempo deste projeto: guarda de onde era (a origem) e não entra em pausa nem no bruto
    moved.forEach((x, i) => { if (i < moved.length - 1 && new Date(moved[i + 1].s) > new Date(x.e)) { x.why = 'moved'; x.movedFrom = e.project_id; } });
    const nova = db.insert('tempo_time_entries', {
      project_id: p.id, client_id: c?.id || null, agency_id: c?.agency_id || null, task_id: pick.task_id || null,
      work_type_id: lastWorkType(p.id), revision_id: null, notes: `Movido de outra sessão: ${g.label}`,
      state: 'done', segments: moved, edits: [{ at: nowISO(), reason: `Arquivo ${g.label} movido para ${label}`, before: e.segments }],
    });
  }
  if (typeof repairMovedGaps === 'function') repairMovedGaps(3);
  db.emit();
  return true;
}

/* Dica do bloco: cada grupo com o tempo de cada versão/arquivo. */
// 1ª linha = nome do grupo + tempo total (vira o título da dica); depois, um arquivo por linha
const actTip = (g) => { const its = (g.items || []).slice().sort((a, b) => b.ms - a.ms); const top = its.slice(0, 12).map(i => `${shortName(actItemName(i), 48)}: ${fmtDur(i.ms)}`); if (its.length > 12) top.push(`+${its.length - 12} outros: ${fmtDur(its.slice(12).reduce((t, i) => t + i.ms, 0))}`); return `${g.label} ${fmtDur(g.ms)}\n${top.join('\n')}`; };
/* Nome curto de um item: arquivo (sem o caminho) ou site; janelas internas dos programas viram "Janela: <nome>". */
function actItemName(i) {
  if (!i.doc) return shortProgram(i.app);
  if (appFamily(i.app)) { const inf = actDocInfo(i.app, i.doc); return inf.win ? 'Janela: ' + inf.name : inf.name; }
  return i.doc;
}

/* Uma faixa só, com 100% da largura = todo o tempo da sessão. Cada trecho ocupa a parte proporcional ao seu tempo;
   o que não tem registro fica cinza. Os pausas saem da conta (a faixa mostra só o tempo trabalhado). */
/* Motivo de uma pausa (o campo "why" fica no trabalho que vem antes da pausa; ver entryGaps). */
const PAUSE_WHY = { mac: 'Ocioso (mouse e teclado parados) ou computador dormiu', app: 'WhatsApp / Telegram', WhatsApp: 'WhatsApp Distração', suspenso: 'Página parada (computador dormiu)', 'Tela bloqueada': 'Tela bloqueada', 'Sem registro': 'Sem registro do computador (desligado ou fora)', ocioso: 'Ociosidade (navegador)' };
const pauseWhy = (why) => PAUSE_WHY[why] || why || 'Intervalo manual';
/* pausa de app (WhatsApp, Telegram…) aparece em verde claro; ociosidade fica cinza */
const isAppPause = (why) => !!why && (why === 'app' || (db.setting('pauseApps', DEFAULT_PAUSE_APPS) || []).some(x => String(x).trim().toLowerCase() === String(why).trim().toLowerCase()));
/* Cor da listra de cada tipo de pausa (igual na linha do tempo principal e nas faixas da sessão):
   ociosidade = azul bem claro · WhatsApp (e apps de mensagem) = verde claro · Telegram = azul escuro · outros = cinza */
/* Cores das faixas (Preferências › Cores das faixas): cada item listrado tem a cor da listra (a) e a do fundo (b). */
const FAIXA_CORES = {
  unspec: { nome: 'Em uso agora / Não especificado', dica: 'Trabalho ainda sem programa registrado (liso)', a: '#CBD5E1', b: '#CBD5E1', liso: true },
  idle: { nome: 'Pausa: parado', dica: 'Ocioso, sono, sem registro, tela bloqueada', a: '#60A5FA', b: '#DBEAFE' },
  other: { nome: 'Pausa: outras', dica: 'Pausa manual e demais motivos', a: '#A1A1AA', b: '#E4E4E7' },
  whatsapp: { nome: 'WhatsApp Distração', dica: 'Pausa: conversa com amigos', a: '#6CF1AE', b: '#3FBF7F' },
  waCli: { nome: 'WhatsApp Produtivo', dica: 'Trabalho: contato ou grupo de cliente (liso, não é pausa)', a: '#A7F3D0', b: '#A7F3D0', liso: true },
  instagram: { nome: 'Instagram', dica: 'Pausa', a: '#F9A8D4', b: '#FCE7F3' },
  telegram: { nome: 'Telegram', dica: 'Pausa', a: '#6E8FE0', b: '#C9DBFB' },
};
const faixaCor = (k) => { const d = FAIXA_CORES[k] || FAIXA_CORES.other; const m = (db.setting('faixaCores', {}) || {})[k] || {}; return { a: m.a || d.a, b: m.b || d.b }; };
/* As faixas leem as cores por variáveis de CSS (não precisa redesenhar cada tela ao mudar). */
function faixaCoresAplicar() {
  if (typeof document === 'undefined' || !document.documentElement?.style?.setProperty) return;
  const st = document.documentElement.style;
  Object.keys(FAIXA_CORES).forEach(k => { const c = faixaCor(k); st.setProperty(`--fx-${k}-a`, c.a); st.setProperty(`--fx-${k}-b`, c.b); });
}
const PAUSE_HATCH = {};
['idle', 'whatsapp', 'telegram', 'instagram', 'other'].forEach(k => Object.defineProperty(PAUSE_HATCH, k, { get: () => faixaCor(k).a, enumerable: true }));
/* Cor do espaço entre as listras: o fundo escolhido para o mesmo tipo de pausa. */
const pauseGapOf = (c) => { for (const k of ['idle', 'whatsapp', 'telegram', 'instagram', 'other']) { const x = faixaCor(k); if (x.a === c) return x.b; } return c && c.length === 7 ? c + '52' : 'transparent'; };
const pauseKind = (why) => {
  const w = String(why || '').trim().toLowerCase();
  if (!w) return 'other';
  if (/servi[cç]os/.test(w)) return 'idle';   // WhatsApp com Serviços: pausa neutra, não distração
  if (w.includes('telegram')) return 'telegram';
  if (w.includes('instagram')) return 'instagram';
  if (w === 'app' || w.includes('whatsapp') || isAppPause(why)) return 'whatsapp';
  if (w === 'mac' || w === 'ocioso' || w.includes('ocios') || w.includes('bloquead') || w === 'sem registro' || w === 'loginwindow') return 'idle';
  return 'other';
};
const pauseHatch = (why) => PAUSE_HATCH[pauseKind(why)];

/* Espaço "fora" de um lançamento (trecho movido ou trabalho recebido), na faixa de qualquer tela. */
/* Sessão do outro projeto que ocupa o trecho movido (para mostrar a tarefa). */
function actMovedDest(pid, a, b) {
  if (!pid || !a || !b) return null;
  const A = new Date(a).getTime(), B = new Date(b).getTime();
  return db.all('tempo_time_entries').find(x => x.project_id === pid && (x.segments || []).some(s => s.s && new Date(s.s).getTime() < B && (s.e ? new Date(s.e).getTime() : Date.now()) > A)) || null;
}
function actMovedSpanHTML(seg, x, w, gapEnd = null) {
  const recebido = !!seg.troca || (!seg.movedTo && !!seg.movedFrom);   // troca de projeto ou pedaços recebidos: o trabalho foi em outro projeto
  const idOutro = seg.movedTo || seg.movedFrom || '';
  const dst = db.get('tempo_projects', idOutro);
  const dEnt = actMovedDest(idOutro, seg.e, gapEnd);
  const tarefa = dEnt?.task_id ? db.get('tempo_tasks', dEnt.task_id)?.name : null;
  const nome = dst ? tkProjectLabel(dst) + (tarefa ? ' › ' + tarefa : '') : null;
  const quando = seg.e && gapEnd ? `\n${fmtTime(seg.e)}–${fmtTime(gapEnd)} · ${fmtDur(new Date(gapEnd) - new Date(seg.e))}` : '';
  const cor = dst ? hexOf(dst.color || clientOf(dst)?.color || 'gray') : '#94A3B8';
  const texto = recebido ? 'Trabalho em ' + (nome || 'outro projeto') : (nome ? 'Movido → ' + nome : 'Movido');
  const dica = recebido ? texto + quando + '\nClique para abrir'
    : (nome ? 'Movido para ' + nome + quando + '\nClique para abrir'
      : 'Movido para [destino não registrado]' + quando + '\nObs.: este trecho está marcado como movido, mas o projeto de destino não ficou gravado. Abra a sessão para conferir ou refazer a movimentação.');
  return `<span class="act-moved" data-pid="${esc(idOutro)}" style="left:${x}%;width:${w}%;--mv:${esc(cor)}" data-tip="${esc(dica)}"></span>`;   // o texto aparece só no hover (data-tip)
}
/* Trabalho sem registro de programa: intervalos trabalhados da sessão que nenhum registro de atividade cobre
   (app do Mac fechado, trabalho fora do computador, celular). Conta como trabalho, não como pausa. Só trechos de 1 min ou mais. */
/* Trabalho sem registro de programa. Na faixa: trechos de 1 min ou mais (emendando registros a até 15 s).
   No total (chip): tudo o que não tem programa, sem emendar e sem mínimo, para os chips somarem o Produtivo. */
function actUnspecOf(e, at = Date.now(), { min = 60e3, emenda = 15e3 } = {}) {
  const rec = actList(e.id).map(r => [new Date(r.from).getTime(), new Date(r.to).getTime()]).filter(([a, b]) => b > a).sort((p, q) => p[0] - q[0]);
  const cov = []; rec.forEach(([a, b]) => { const l = cov[cov.length - 1]; if (l && a <= l[1] + emenda) l[1] = Math.max(l[1], b); else cov.push([a, b]); });
  const out = [];
  (e.segments || []).forEach(s => {
    if (!s.s) return;
    let a = new Date(s.s).getTime(); const b = s.e ? new Date(s.e).getTime() : at;
    cov.forEach(([c, d]) => { if (d <= a || c >= b) return; if (c > a) out.push([a, c]); a = Math.max(a, d); });
    if (b > a) out.push([a, b]);
  });
  return out.filter(([a, b]) => b - a >= min && b > a);
}
const actUnspecMs = (list) => list.reduce((t, e) => t + actUnspecOf(e, Date.now(), { min: 0, emenda: 0 }).reduce((s, [a, b]) => s + (b - a), 0), 0);
const ACT_UNSPEC_TIP = 'Trabalho ainda sem programa: normalmente o programa em uso agora (só entra no registro quando você troca de app). Parado menos de 2 min fica com o programa de antes; 2 min ou mais vira pausa.';
function actUnspecSpanHTML(a, b, x, w) {
  const agora = Date.now() - b < 30e3;   // trecho que vai até agora: é o programa em uso, ainda não registrado
  const nome = agora ? 'Em uso agora' : 'Não especificado';
  const dica = agora ? 'Programa que você está usando agora: entra no registro quando você trocar de app.' : 'Trabalho sem programa registrado.';
  return `<span class="seg-b unspec" data-g="unspec" style="left:${x}%;width:${w}%" data-tip="${esc(`${nome} ${fmtTime(new Date(a).toISOString())}–${fmtTime(new Date(b).toISOString())} · ${fmtDur(b - a)}\n${dica}`)}"></span>`;
}
/* Chip do trabalho sem programa: com sessão rodando, é quase sempre o programa em uso agora. */
function actUnspecChipHTML(ms, list = []) {
  const agora = list.some(e => (e.segments || []).some(s => s.s && !s.e));
  const nome = agora ? 'Em uso agora' : 'Não especificado';
  return ms > 0 ? `<span class="act-chip act-unspec" data-g="unspec" style="--tb:var(--fx-unspec-a)" data-tip="${esc(ACT_UNSPEC_TIP + '\nTotal: ' + fmtDur(ms))}"><i></i>${nome} <span class="faint">${fmtDur(ms)}</span></span>` : '';
}

/* Checkbox "Mostrar trabalho em outros projetos": aparece só se houver espaços "fora" nas sessões. Igual na revisão e no resumo. */
/* Chaves do timesheet: alternância em outro projeto (só se houver) e esconder pausas. As duas vêm desligadas. */
/* Esconder pausas/tempo ocioso: tira das faixas as pausas e o "Não especificado" (o tempo continua salvo).
   Aglomerar: cada programa/arquivo vira um bloco só, somando o tempo. Corrido: tira os espaços parados e junta os blocos
   na ordem em que aconteceram. Só na tela da sessão; tudo vem desligado. */
const actHidePausas = () => !!db.setting('actHidePausas', false);
const actAglomerar = () => !!db.setting('actAglomerar', false);
const actCorrido = () => !!db.setting('actCorrido', false);
const actSemParado = () => actHidePausas() || actCorrido();
function actForaToggleHTML(ents, layout = false) {
  const ck = (x, on, lab, tip) => `<label class="row small" style="gap:6px;cursor:pointer"${tip ? ` data-tip="${esc(tip)}"` : ''}><input type="checkbox" data-x="${x}" ${on ? 'checked' : ''}> ${lab}</label>`;
  const alt = '';   // trecho em outro projeto aparece sempre (meio cinza, meio na cor do projeto); não conta em nada
  const pz = ck('act-pausa-toggle', actHidePausas(), 'Esconder pausas/tempo ocioso', 'Tira das faixas as pausas e o "Não especificado". O tempo continua salvo.');
  const lay = layout ? ck('act-agl-toggle', actAglomerar(), 'Aglomerar', 'Cada programa ou arquivo vira um bloco só, somando o tempo da sessão.')
    + ck('act-cor-toggle', actCorrido(), 'Corrido', 'Tira os espaços parados (pausas e sem registro) e junta os blocos, na ordem em que aconteceram.') : '';
  return `<div class="row" style="gap:18px;flex-wrap:wrap">${alt}${pz}${lay}</div>`;
}
/* Clique nas chaves das faixas (sessão e resumo). Devolve true se tratou. */
function actToggleClick(x) {
  const k = { 'act-pausa-toggle': 'actHidePausas', 'act-agl-toggle': 'actAglomerar', 'act-cor-toggle': 'actCorrido', 'act-fora-toggle': 'actShowAlt' }[x];
  if (!k) return false; db.setSetting(k, !db.setting(k, false)); return true;
}
function actStripHTML(e, A, mode = '') {
  const now = Date.now();
  const segs = (e.segments || []).map(s => ({ a: new Date(s.s).getTime(), b: s.e ? new Date(s.e).getTime() : now, why: s.why || null }))
    .filter(x => x.b > x.a).sort((p, q) => p.a - q.a);
  if (!segs.length) return '';
  // a faixa cobre a sessão inteira (do começo ao fim); as pausas (espaços entre trabalhos) ficam hachuradas
  const t0 = segs[0].a, t1 = Math.max(...segs.map(x => x.b)), span = t1 - t0;
  if (span <= 0) return '';
  const pct = (t) => (Math.min(Math.max(t, t0), t1) - t0) / span * 100;
  const hhmm = (t) => fmtTime(new Date(t).toISOString());
  const byId = Object.fromEntries(A.groups.map(g => [g.id, g]));
  // Aglomerar / Corrido: faixa só com os blocos de programa/arquivo, sem os espaços parados
  if (actAglomerar() || actCorrido()) return actStripJuntoHTML(e, A, mode, byId, t0, t1);
  let pauses = '';
  for (let i = 1; i < segs.length && !actHidePausas(); i++) {
    const a = segs[i - 1].b, b = segs[i].a;
    if (b <= a || isForaWhy(segs[i - 1].why)) continue;
    pauses += `<span class="seg-b pausa act-pause" data-pk="${pauseKind(segs[i - 1].why || 'manual')}" style="--ph:${pauseHatch(segs[i - 1].why)};--pg:${pauseGapOf(pauseHatch(segs[i - 1].why))};left:${pct(a)}%;width:${Math.max(.3, pct(b) - pct(a))}%" data-tip="${esc(`Pausa ${hhmm(a)}–${hhmm(b)} · ${fmtDur(b - a)}\n${pauseWhy(segs[i - 1].why)}`)}"></span>`;
  }
  let bars = '';
  // trechos que saíram desta sessão para outro projeto: lacuna clicável com o destino
  const mostrarFora = true;   // sempre: o trecho em outro projeto aparece com a estética de movido
  for (let i = 0; i < segs.length - 1 && mostrarFora; i++) {
    const a = e.segments[i].e, b = e.segments[i + 1].s;
    if (e.segments[i].why !== 'moved' || !a || !b || new Date(b) <= new Date(a)) continue;
    const x = pct(new Date(a).getTime()), y = pct(new Date(b).getTime());
    bars += actMovedSpanHTML(e.segments[i], x, Math.max(.3, y - x), b);
  }
  A.records.forEach(r => {
    const g = byId[r.gid]; if (!g) return;
    const x = pct(new Date(r.from).getTime()), y = pct(new Date(r.to).getTime());
    if (y <= x) return;
    bars += `<span class="seg-b fill act-b" data-g="${esc(g.id)}"${actWaTrabalho(r) ? ' data-wa="1"' : ''}${g.parent ? ` data-par="${esc(g.parent)}" data-tbc="${esc(g.color)}"` : ''} data-a="${new Date(r.from).getTime()}" data-b="${new Date(r.to).getTime()}" style="--tb:${g.parent ? '#94A3B8' : g.color};left:${x}%;width:${Math.max(.3, y - x)}%" data-tip="${esc(actTip(g))}"></span>`;
  });
  // trabalhado mas sem registro de programa: "Não especificado" (não é pausa)
  if (!actHidePausas()) actUnspecOf(e).forEach(([a, b]) => { const x = pct(a), y = pct(b); if (y > x) bars += actUnspecSpanHTML(a, b, x, Math.max(.3, y - x)); });
  // trechos marcados para mover (seleção em andamento nesta sessão)
  if (mode === 'program' && ACT_SEL && ACT_SEL.key === e.id) {
    ACT_SEL.ranges.concat(ACT_SEL.drag ? [ACT_SEL.drag] : []).forEach(r => { const x = pct(r.a), y = pct(r.b); if (y > x) bars += `<span class="res-sel-range" style="left:${x}%;width:${Math.max(.3, y - x)}%"></span>`; });
  }
  return `<div class="act-strip" data-ent="${esc(e.id)}" data-mode="${mode}" data-t0="${t0}" data-span="${span}" style="position:relative">${pauses}${bars}</div>`;
}

/* Faixa aglomerada (um bloco por grupo, somado) ou corrida (blocos na ordem, sem os espaços parados). Sem pausas. */
function actStripJuntoHTML(e, A, mode, byId, t0, t1) {
  const recs = A.records.map(r => ({ r, g: byId[r.gid], a: Math.max(t0, new Date(r.from).getTime()), b: Math.min(t1, new Date(r.to).getTime()) }))
    .filter(x => x.g && x.b > x.a).sort((p, q) => p.a - q.a);
  if (!recs.length) return `<div class="act-strip" data-ent="${esc(e.id)}" data-mode="${mode}" style="position:relative"></div>`;
  const bar = (g, l, w, tip) => `<span class="seg-b fill act-b" data-g="${esc(g.id)}"${g.parent ? ` data-par="${esc(g.parent)}" data-tbc="${esc(g.color)}"` : ''} style="--tb:${g.parent ? '#94A3B8' : g.color};left:${l}%;width:${Math.max(.3, w)}%" data-tip="${esc(tip)}"></span>`;
  let bars = '';
  if (actAglomerar()) {
    // soma por grupo, na ordem da primeira aparição
    const ord = []; const ms = {};
    recs.forEach(x => { if (!(x.g.id in ms)) { ms[x.g.id] = 0; ord.push(x.g); } ms[x.g.id] += x.b - x.a; });
    const tot = Object.values(ms).reduce((t, v) => t + v, 0) || 1; let off = 0;
    ord.forEach(g => { const w = ms[g.id] / tot * 100; bars += bar(g, off, w, `${g.label} · ${fmtDur(ms[g.id])}`); off += w; });
  } else {
    // corrido: só o tempo coberto por registros; os buracos entre eles somem
    const cov = []; recs.forEach(x => { const c = cov[cov.length - 1]; if (c && x.a <= c[1]) c[1] = Math.max(c[1], x.b); else cov.push([x.a, x.b]); });
    const tot = cov.reduce((t, [a, b]) => t + b - a, 0) || 1;
    const map = (t) => { let acc = 0; for (const [a, b] of cov) { if (t <= a) break; acc += Math.min(t, b) - a; } return acc / tot * 100; };
    recs.forEach(x => { const l = map(x.a), r = map(x.b); if (r > l) bars += bar(x.g, l, r - l, actTip(x.g)); });
  }
  return `<div class="act-strip" data-ent="${esc(e.id)}" data-mode="${mode}" style="position:relative">${bars}</div>`;
}

const ACT_FV_MODES = ["file", "site", "both"];
const ACT_FV_LBL = { file: "Arquivo", site: "Site", both: "Arquivo / site" };
/* Arquivo e Site são dois botões liga/desliga; os dois ligados = "both" (padrão).
   Não deixa desligar os dois: clicar no único ligado não faz nada. */
const actFileView = () => { const v = db.setting('actFileView2', 'both'); return ACT_FV_MODES.includes(v) ? v : 'both'; };
ACTIONS["act-fview"] = (el) => {
  const on = { file: true, site: true }; const cur = actFileView();
  if (cur !== 'both') { on.file = cur === 'file'; on.site = cur === 'site'; }
  on[el.dataset.v] = !on[el.dataset.v];
  if (!on.file && !on.site) return;
  db.setSetting("actFileView2", on.file && on.site ? 'both' : on.file ? 'file' : 'site'); db.emit(); actSecRepaint(el);
};
/* Setinha de esconder/mostrar a barra e os chips de "Por programa" e "Por arquivo / site" (igual à de Subtarefas). Fica salvo. */
const actFechado = (k) => !!(db.setting('actFechado', {}) || {})[k];
ACTIONS["act-fold"] = (el) => { const m = { ...(db.setting('actFechado', {}) || {}) }; m[el.dataset.k] = !m[el.dataset.k]; db.setSetting('actFechado', m); db.emit(); actSecRepaint(el); };
/* Dentro de uma janela (ex.: Sessão atual), a tela de baixo se redesenha mas a janela não: redesenha só o bloco de atividade. */
function actSecRepaint(el) {
  const box = el?.closest?.('[data-act-sec]'); if (!box || !box.isConnected) return;
  const e = db.get('tempo_time_entries', box.dataset.actSec); if (!e) return;
  const t = document.createElement('div'); t.innerHTML = actSectionHTML(e);
  if (t.firstElementChild) box.replaceWith(t.firstElementChild);
}
const actFoldBtn = (k) => `<button type="button" class="btn sm icon ghost sb-fold" data-act="act-fold" data-k="${k}" aria-expanded="${!actFechado(k)}" aria-label="${actFechado(k) ? 'Mostrar' : 'Esconder'} a barra e os menus" data-tip="${actFechado(k) ? 'Mostrar' : 'Esconder'} a barra e os menus">${icon(actFechado(k) ? 'chevR' : 'chevD')}</button>`;
/* Itens que estão dentro do chip "Outros" (para o balãozinho do hover). */
function actOthMembersAttr(A) {
  const m = A.groups.filter(x => x.parent === 'outros').map(x => ({ l: x.label, ms: x.ms, c: x.color }));
  return m.length ? ` data-members="${esc(JSON.stringify(m))}"` : '';
}
function actChipsHTML(A, mode) {
  return `<div class="act-chips">${A.groups.filter(g => !g.hidden).map(g => `<button type="button" class="act-chip" data-x="act-chip"${g.id === 'outros' ? ' data-hl="outros"' + actOthMembersAttr(A) : ''} data-g="${esc(g.id)}" data-ms="${g.ms}" data-mode="${mode}" data-label="${esc(g.label)}" style="--tb:${g.color}" data-tip="${esc(actTip(g))}"><i></i>${esc(g.label)}${mode !== "site" && g.items.length > 1 ? ` <span class="act-more" data-tip="Ver os ${g.items.length} arquivos">+${g.items.length}</span>` : ''} <span class="faint">${fmtDur(g.ms)}</span></button>`).join('')}</div>`;
}

/* Tempo "fora" da sessão (trechos movidos para outro projeto ou troca de projeto): só para mostrar. */
function actForaMs(e) { const f = actForaSplit(e); return f.sub + f.outro; }
/* Separa o tempo "fora": o que foi para subtarefas do mesmo projeto (sub) e o que foi para outro projeto (outro). */
function actForaSplit(e) {
  const sg = e.segments || []; const r = { sub: 0, outro: 0 };
  for (let i = 0; i < sg.length - 1; i++) if (isForaWhy(sg[i].why) && sg[i].e && sg[i + 1].s) {
    const ms = Math.max(0, new Date(sg[i + 1].s) - new Date(sg[i].e));
    if (sg[i].movedTo && sg[i].movedTo === e.project_id && !sg[i].troca) r.sub += ms; else r.outro += ms;
  }
  return r;
}
/* Pausas da sessão em caixinhas: o total, e dentro dele ócio, bloqueada, WhatsApp, Telegram e manual, com o tempo de cada um. */
function pauseChipsHTML(e) {
  const items = pauseGapsOf([e]).map(g => ({ key: g.why || 'manual', label: pauseLabel(g.why || 'manual'), ms: new Date(g.e) - new Date(g.s) })).filter(x => x.ms > 0);
  if (!items.length && !actForaMs(e)) return '';
  const total = items.reduce((t, x) => t + x.ms, 0);
  const fora = actForaSplit(e);
  const foraChip = (fora.outro > 0 ? `<span class="act-chip act-chip-fora" style="--tb:#94A3B8" data-tip="${esc('Tempo desta sessão que foi registrado em outro projeto (movido ou troca de projeto).\nSó aparece aqui: não conta como pausa, nem como trabalho, nem no bruto desta sessão.')}"><i></i>Outro projeto <span class="faint">${fmtDur(fora.outro)}</span></span>` : '')
    + (fora.sub > 0 ? `<span class="act-chip act-chip-fora" style="--tb:#94A3B8" data-tip="${esc('Tempo desta sessão que você levou para subtarefas (etapas) do mesmo projeto.\nNão é pausa: está nas sessões das subtarefas, na seção Subtarefas.')}"><i></i>Em subtarefas <span class="faint">${fmtDur(fora.sub)}</span></span>` : '');
  return `<div class="act-chips"><span class="act-chip act-chip-total" style="--tb:#A9B0BE">Pausas <span class="faint">${fmtDur(total)}</span></span>${foraChip}${pauseBucketsOf(items).map(b => b.kind === 'whatsapp' ? { ...b, detail: waDistracaoTop([e]) } : b).map(pauseBucketChip).join('')}</div>`;
}
/* Conversas de WhatsApp (não de trabalho) que mais tomaram tempo nas sessões: para o balãozinho do chip. */
function waDistracaoTop(es, n = 8) {
  const by = {};
  es.forEach(e => {
    const segs = (e.segments || []).filter(s => s.s); if (!segs.length) return;
    const a = new Date(segs[0].s).getTime(), b = Math.max(...segs.map(s => s.e ? new Date(s.e).getTime() : Date.now()));
    actPoolBetween(a, b).forEach(r => {
      if (!/whatsapp/i.test(String(r.app || '')) || actWaTrabalho(r)) return;
      const k = String(r.doc || '(sem conversa)').replace(/[\u200e\u200f]/g, '').trim() || '(sem conversa)';
      by[k] = (by[k] || 0) + (new Date(r.to) - new Date(r.from));
    });
  });
  const l = Object.entries(by).sort((x, y) => y[1] - x[1]);
  return l.slice(0, n).map(([k, ms]) => `${k} · ${fmtDur(ms)}`).concat(l.length > n ? [`+${l.length - n} conversas`] : []);
}

/* Bloco da tela "Revisar sessão": uma faixa por programa e uma por arquivo. */
function actSectionHTML(e) {
  if (!actList(e.id).length) return '';
  const prog = actAnalyze(e.id, 'program');
  const sec = (title, mode, A) => `<div class="act-sec"><div class="row between"><span class="lbl">${title}</span></div>${actStripHTML(e, A, mode)}${actChipsHTML(A, mode)}</div>`;
  const fv = actFileView();
  const file = actAnalyze(e.id, fv);
  const fvBtns = ['file', 'site'].map(v => `<button class="btn sm ${fv === v || fv === 'both' ? 'primary' : ''}" data-act="act-fview" data-v="${v}" aria-pressed="${fv === v || fv === 'both'}">${ACT_FV_LBL[v]}</button>`).join('');
  const fileSec = `<div class="act-sec"><div class="row between"><span class="row" style="gap:4px;min-width:0">${actFoldBtn('arq')}<span class="lbl">${ACT_FV_LBL[fv]}</span></span><span class="row" style="gap:4px">${fvBtns}</span></div>${actFechado('arq') ? '' : `${actStripHTML(e, file, fv)}${actChipsHTML(file, fv)}`}</div>`;
  const toggle = actForaToggleHTML([e], true);
  const secP = `<div class="act-sec"><div class="row between"><span class="row" style="gap:4px;min-width:0">${actFoldBtn('prog')}<span class="lbl">Por programa</span></span></div>${actFechado('prog') ? '' : `${actStripHTML(e, prog, 'program')}${actChipsHTML(prog, 'program').replace(/<\/div>$/, (actHidePausas() ? '' : actUnspecChipHTML(actUnspecMs([e]), [e])) + '</div>')}`}</div>`;
  return `<div class="stack" style="gap:8px" data-act-sec="${esc(e.id)}">${toggle}${actSelBarHTML(e.id)}${secP}${fileSec}${actSemParado() ? '' : `<div class="act-sec"><div class="row between"><span class="lbl">Pausas</span></div>${pauseChipsHTML(e)}</div>`}<span class="small muted">Passe o mouse para ver o tempo. Faixa hachurada = pausa. Clique num arquivo para desfazer, juntar versões ou mover para outro projeto.</span></div>`;
}

/* Log discreto no fim do formulário da sessão: cada registro de atividade (programa e arquivo) e cada pausa, por horário.
   Linhas de texto antigas (legado, em Notas) também entram aqui, para não sumirem. */
function actLogFootHTML(e, legacyLines) {
  const rows = (legacyLines || []).map(l => ({ k: l.slice(0, 5), line: l }));
  actList(e.id).forEach(r => rows.push({ k: fmtTime(r.from), line: `${fmtTime(r.from)}–${fmtTime(r.to)}  ${r.app}${r.doc ? ' · ' + r.doc : ''}` }));
  const segs = e.segments || [];
  for (let i = 0; i < segs.length - 1 && !actHidePausas(); i++) {
    const a = segs[i].e, b = segs[i + 1].s;
    if (a && b && new Date(b) > new Date(a)) rows.push({ k: fmtTime(a), line: `${fmtTime(a)}–${fmtTime(b)}  pausa · ${pauseWhy(segs[i].why)}` });
  }
  if (!rows.length) return '';
  rows.sort((p, q) => (p.k < q.k ? -1 : p.k > q.k ? 1 : 0));
  return `<div class="act-foot"><span class="lbl">Log</span><div class="act-log">${rows.map(r => esc(r.line)).join('<br>')}</div></div>`;
}

/* Título de janela de programa Adobe/Maxon → arquivo ou janela do sistema.
   "Adobe After Effects 2026 - /Users/.../Brenda Reel_01.aep *" → arquivo "Brenda Reel_01.aep" (o caminho fica na dica).
   Sem caminho e sem "Programa ano - " na frente (Save As, Composition Settings, Import File…) = janela do sistema. */
function actDocInfo(app, doc) {
  let d = String(doc || '').trim().replace(/\s*\*\s*$/, '');
  if (!d || d.toLowerCase() === String(app || '').trim().toLowerCase() || d.toLowerCase() === shortProgram(app).toLowerCase()) return { win: true, name: d || shortProgram(app) };
  const m = d.match(/^(?:adobe\s+)?[^/]*?\b(?:19|20)\d{2}(?:\.\d+)*\s+-\s+(.+)$/i) || d.match(/^(?:cinema 4d|redshift|zbrush)[^-/]*-\s+(.+)$/i);
  let rest = m ? m[1].trim() : d;
  rest = rest.replace(/\s+@\s+\d[\s\S]*$/, '');          // Photoshop: "arquivo.psd @ 50% (RGB/8)"
  const br = rest.match(/^\[(.+?)\]/); if (br) rest = br[1].replace(/\s*\*\s*$/, '').trim(); // Cinema 4D: "[cena.c4d] - Main"
  if (rest.includes('/')) { const name = rest.split('/').pop().trim() || rest; return { win: false, name, path: rest }; }
  if (m) return { win: false, name: rest, path: '' };
  return { win: true, name: d };
}
/* Linhas da janela do grupo: um arquivo por linha (mesmo arquivo com e sem "*" vira um só); janelas do sistema numa linha só. */
function actRowsOf(g) {
  const fam = String(g.id).startsWith('app:');
  if (!fam) return g.items.map(i => ({ keys: [i.key], name: i.doc || i.app, tip: i.doc || i.app, ms: i.ms }));
  const files = new Map(); const wins = { keys: [], names: new Map(), ms: 0 };
  g.items.forEach(i => {
    const inf = actDocInfo(i.app, i.doc);
    if (inf.win) { wins.keys.push(i.key); wins.ms += i.ms; wins.names.set(inf.name, (wins.names.get(inf.name) || 0) + i.ms); return; }
    const k = (inf.path || inf.name).toLowerCase();
    const r = files.get(k) || { keys: [], name: inf.name, tip: inf.path || inf.name, ms: 0 };
    r.keys.push(i.key); r.ms += i.ms; files.set(k, r);
  });
  const out = [...files.values()].sort((a, b) => b.ms - a.ms);
  if (wins.keys.length) out.push({ keys: wins.keys, name: 'Janelas do sistema', win: true, ms: wins.ms, tip: [...wins.names.entries()].sort((a, b) => b[1] - a[1]).map(([n, ms]) => `${n} · ${fmtDur(ms)}`).join('\n') });
  return out;
}

/* Janela de um grupo de arquivos: desfazer, juntar com outro grupo ou mover o tempo para outro projeto/tarefa. */
/* entryId pode ser uma sessão ou uma lista (Resumo): as opções são as mesmas da sessão em andamento. */
function openActGroup(entryId, gid, onDone) {
  const ids = [].concat(entryId);
  if (gid === 'outros') return openOthersPanel(ids, 'both', onDone);
  const lista = ids.flatMap(id => actList(id));
  const A = ["both", "site", "file"].map(m => actAnalyzeList(lista, m)).find(x => x.groups.some(g => g.id === gid)) || actAnalyzeList(lista, "both");
  const g = A.groups.find(x => x.id === gid); if (!g) return;
  const others = A.groups.filter(x => x.id !== gid);
  openLayer({
    render: () => `<div class="dh"><h2>${esc(g.label)}</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div>
      <div class="db stack" style="gap:8px">
        <span class="lbl">${String(g.id).startsWith('app:') ? 'Tempo por arquivo' : 'Tempo por versão'}</span>
        ${actRowsOf(g).map(r => `<label class="row between" style="cursor:pointer;gap:10px"><span class="row" style="gap:8px;min-width:0">${g.items.length > 1 ? `<input type="checkbox" data-sel="${esc(r.keys.join('\n'))}">` : ''}<span data-tip="${esc(r.tip)}" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap${r.win ? ';color:var(--fg-2)' : ''}">${esc(r.name)}</span></span><span class="mono small">${fmtDur(r.ms)}</span></label>`).join('')}
        <div class="row between"><span class="lbl">Total</span><span class="mono small">${fmtDur(g.ms)}</span></div>
        ${g.items.length > 1 ? `<div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn" data-x="act-split">Separar selecionados</button><button class="btn ghost" data-x="act-ungroup">Desfazer agrupamento</button></div>` : ''}
        ${others.length ? `<div class="field"><label for="act-target">Agrupar com outro</label><select id="act-target" class="input">${others.map(o => `<option value="${esc(o.id)}">${esc(o.label)}</option>`).join('')}</select></div><div class="row"><button class="btn" data-x="act-merge">Agrupar</button></div>` : ''}
        <div class="field"><label for="act-proj">Mover este tempo para o projeto</label><select id="act-proj" class="input"><option value="">Escolha um projeto</option>${tkProjectsSorted().map(p => `<option value="${esc(p.id)}">${esc(tkProjectLabel(p))}</option>`).join('')}</select></div>
        <div class="field"><label for="act-task">Tarefa (opcional)</label><select id="act-task" class="input" disabled><option value="">Sem tarefa</option></select></div>
        <div class="field"><label>Cor</label><div><button class="btn" data-x="act-cor">Mudar cor…</button></div></div>
        <div class="row"><button class="btn" data-x="act-move">Mover</button><span class="small muted">Sai desta sessão e vai para o projeto escolhido.</span></div>
      </div>
      <div class="df"><button class="btn" data-act="close-layer">Fechar</button></div>`,
    onMount: (ly) => {
      const proj = ly.box.querySelector('#act-proj'), task = ly.box.querySelector('#act-task');
      proj.addEventListener('change', () => {
        const tasks = proj.value ? db.where('tempo_tasks', t => t.project_id === proj.value) : [];
        task.innerHTML = `<option value="">Sem tarefa</option>${tasks.map(t => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('')}`;
        task.disabled = !proj.value;
      });
      ly.box.addEventListener('click', async (ev) => {
        const b = ev.target.closest('[data-x]'); if (!b) return;
        const x = b.dataset.x;
        if (x === 'act-cor') { openActColor(g.id, g.label || '', () => { ly.close(); onDone && onDone(); }); return; }
        if (x === 'act-ungroup') { actUngroup(g); }
        else if (x === 'act-split') { const keys = [...ly.box.querySelectorAll('[data-sel]:checked')].flatMap(c => c.dataset.sel.split('\n')); if (!keys.length) return toast('Marque os arquivos que quer separar.'); actSplit(keys); }
        else if (x === 'act-merge') { actMerge(g, ly.box.querySelector('#act-target').value); }
        else if (x === 'act-move') {
          if (!proj.value) return toast('Escolha um projeto.');
          const label = tkProjectLabel(db.get('tempo_projects', proj.value));
          if (!await confirmBox({ title: 'Mover tempo?', body: `O tempo de ${g.label} sai desta sessão e vai para ${label}.`, ok: 'Mover' })) return;
          const chaves = new Set(g.items.map(i => i.key)); let movidos = 0;
          ids.forEach(id => { const g2 = ["both", "site", "file"].flatMap(m => actAnalyze(id, m).groups).find(x => !x.hidden && x.id !== 'outros' && x.items.some(i => chaves.has(i.key))); if (g2 && actMoveGroup(id, g2, { project_id: proj.value, task_id: task.value || null })) movidos++; });
          if (!movidos) return toast('Nada para mover.');
          toast('Tempo movido');
        }
        else return;
        ly.close(); onDone && onDone();
      });
    },
  });
}

/* Move o tempo de um programa (das sessões dadas, em todos os trechos ou só nos marcados) para um projeto/tarefa. */
function openProgMove(entryIds, gid, label, opts = {}) {
  const ranges = opts.ranges && opts.ranges.length ? opts.ranges : null;
  const N = progMsOf(entryIds, gid, ranges);
  openLayer({
    render: () => `<div class="dh"><h2>${esc(label)}</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div>
      <div class="db stack" style="gap:10px">
        <div class="row between"><span class="lbl">${ranges ? 'Trechos marcados' : 'Todos os trechos'}</span><span class="mono small">${fmtDur(N)}</span></div>
        <div class="field"><label for="pm-proj">Mover para o projeto</label><select id="pm-proj" class="input"><option value="">Escolha um projeto</option>${tkProjectsSorted().map(p => `<option value="${esc(p.id)}">${esc(tkProjectLabel(p))}</option>`).join('')}</select></div>
        <div class="field"><label for="pm-task">Tarefa (opcional)</label><select id="pm-task" class="input" disabled><option value="">Sem tarefa</option></select></div>
        <div class="row" style="gap:8px"><button class="btn" data-x="pm-move">Mover</button><span class="small muted">${ranges ? 'Só os trechos marcados saem da sessão.' : 'Só o que aparece aqui, agora. Não se repete em outros trechos ou no futuro.'}</span></div>
      </div>
      <div class="df"><button class="btn" data-act="close-layer">Fechar</button></div>`,
    onMount: (ly) => {
      const proj = ly.box.querySelector('#pm-proj'), task = ly.box.querySelector('#pm-task');
      proj.addEventListener('change', () => {
        const tasks = proj.value ? db.where('tempo_tasks', t => t.project_id === proj.value) : [];
        task.innerHTML = `<option value="">Sem tarefa</option>${tasks.map(t => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('')}`;
        task.disabled = !proj.value;
      });
      ly.box.addEventListener('click', async (ev) => {
        const b = ev.target.closest('[data-x="pm-move"]'); if (!b) return;
        if (!proj.value) return toast('Escolha um projeto.');
        if (!N) return toast('Nada para mover.');
        const dest = tkProjectLabel(db.get('tempo_projects', proj.value));
        const quem = ranges ? `Os trechos marcados de ${label}` : `Todo o tempo de ${label} nesta(s) sessão(ões)`;
        if (!await confirmBox({ title: 'Mover programa?', body: `${quem} vai para ${dest}.`, ok: 'Mover' })) return;
        let moved = 0;
        entryIds.forEach(id => { const g = [...actAnalyze(id, "program").groups, ...actAnalyze(id, "both").groups, ...actAnalyze(id, "site").groups].find(x => x.id === gid); if (g && actMoveGroup(id, g, { project_id: proj.value, task_id: task.value || null }, ranges)) moved++; });
        if (!moved) return toast('Nada para mover.');
        toast('Tempo movido');
        ly.close(); opts.onDone && opts.onDone();
      });
    },
  });
}

/* Seleção de trechos na faixa "Por programa" (revisão ou resumo): arrastar marca trechos do programa. */
let ACT_SEL = null;   // { key, entryIds, gid, label, ranges: [{a,b}], drag, dragging, start, redraw, done }
const ACT_MIN_MS = 60000;
const actSelKey = (ids) => ids.join(',');
function actSelBarHTML(key) {
  if (!ACT_SEL || ACT_SEL.key !== key) return '';
  const tot = ACT_SEL.ranges.length ? progMsOf(ACT_SEL.entryIds, ACT_SEL.gid, ACT_SEL.ranges) : 0;
  return `<div class="res-sel-bar"><span class="small">Arraste sobre a faixa <b>Por programa</b> para marcar trechos de <b>${esc(ACT_SEL.label)}</b>.</span>
    <span class="mono small muted">${esc(ACT_SEL.label)} ${fmtDur(tot)} nesses trechos</span><span class="grow"></span>
    <button class="btn sm ghost" data-x="act-sel-cancel">Cancelar</button><button class="btn sm ghost" data-x="act-sel-clear">Limpar</button><button class="btn sm primary" data-x="act-sel-done" ${ACT_SEL.ranges.length ? '' : 'disabled'}>Concluir</button></div>`;
}
/* Faixa com vários dias/sessões (resumo cronológico) tem data-slices; faixa de uma sessão usa t0 e span. */
function resPctToMs(slices, pct) {
  const s = slices.find(x => pct >= x.l && pct <= x.l + x.w) || (pct < slices[0].l ? slices[0] : slices[slices.length - 1]);
  return s.st + (s.w > 0 ? Math.min(s.w, Math.max(0, pct - s.l)) / s.w : 0) * s.span;
}
const actStripTime = (st, x) => {
  const r = st.getBoundingClientRect(); const p = Math.min(1, Math.max(0, (x - r.left) / r.width));
  if (st.dataset.slices) return resPctToMs(JSON.parse(st.dataset.slices), p * 100);
  return +st.dataset.t0 + p * +st.dataset.span;
};
/* Acrescenta um trecho marcado: só une com os vizinhos se houver sobreposição de fato (trechos colados continuam separados). */
function actAddRange(ranges, d) {
  const out = ranges.map(r => ({ ...r })).sort((p, q) => p.a - q.a);
  const hit = out.filter(r => r.a < d.b && d.a < r.b);
  if (!hit.length) return [...out, { ...d }].sort((p, q) => p.a - q.a);
  const a = Math.min(d.a, ...hit.map(r => r.a)), b = Math.max(d.b, ...hit.map(r => r.b));
  return out.filter(r => !hit.includes(r)).concat([{ a, b }]).sort((p, q) => p.a - q.a);
}
function actSelOverlays(key, slices) {
  if (!ACT_SEL || ACT_SEL.key !== key) return '';
  let out = '';
  ACT_SEL.ranges.concat(ACT_SEL.drag ? [ACT_SEL.drag] : []).forEach(r => slices.forEach(s => {
    const a = Math.max(r.a, s.st), b = Math.min(r.b, s.st + s.span); if (b <= a) return;
    out += `<span class="res-sel-range" style="left:${s.l + (a - s.st) / s.span * s.w}%;width:${Math.max(.3, (b - a) / s.span * s.w)}%"></span>`;
  }));
  return out;
}
document.addEventListener('mousedown', (ev) => {
  if (!ACT_SEL || ev.button !== 0) return;
  const st = ev.target.closest?.('.act-strip[data-mode="program"]'); if (!st || st.dataset.ent !== ACT_SEL.key) return;
  ev.preventDefault();
  const t = actStripTime(st, ev.clientX);
  ACT_SEL.dragging = true; ACT_SEL.start = t; ACT_SEL.drag = { a: t, b: t }; ACT_SEL.redraw();
});
document.addEventListener('mousemove', (ev) => {
  if (!ACT_SEL || !ACT_SEL.dragging) return;
  const st = document.querySelector(`.act-strip[data-mode="program"][data-ent="${ACT_SEL.key}"]`); if (!st) return;
  const t = actStripTime(st, ev.clientX);
  ACT_SEL.drag = { a: Math.min(ACT_SEL.start, t), b: Math.max(ACT_SEL.start, t) }; ACT_SEL.redraw();
});
document.addEventListener('mouseup', () => {
  if (!ACT_SEL || !ACT_SEL.dragging) return;
  ACT_SEL.dragging = false; const d = ACT_SEL.drag; ACT_SEL.drag = null;
  if (!d) { ACT_SEL.redraw(); return; }
  if (d.b - d.a < ACT_MIN_MS) console.log('[tempo-sel] arraste descartado (curto):', d.b - d.a, 'ms');
  else {
    const antes = ACT_SEL.ranges.length;
    ACT_SEL.ranges = actAddRange(ACT_SEL.ranges, d);
    if (ACT_SEL.ranges.length === antes) console.log('[tempo-sel] trecho unido a outro:', d);
  }
  ACT_SEL.redraw();
});
document.addEventListener('click', (ev) => {
  const b = ev.target.closest?.('[data-x^="act-sel-"]'); if (!b || !ACT_SEL) return;
  const x = b.dataset.x;
  if (x === 'act-sel-cancel') { const s0 = ACT_SEL; ACT_SEL = null; return s0.redraw(); }
  if (x === 'act-sel-clear') { ACT_SEL.ranges = []; return ACT_SEL.redraw(); }
  if (x === 'act-sel-done' && ACT_SEL.ranges.length) { const s0 = ACT_SEL; ACT_SEL = null; return openProgMove(s0.entryIds, s0.gid, s0.label, { ranges: s0.ranges, onDone: s0.done }); }
});
/* Menu do programa (clicar no chip ou num trecho): esse trecho, todos os trechos, selecionar trechos ou mudar cor.
   opts.seg: trecho clicado; opts.redraw: atualiza a tela; opts.done: depois de mover. */
function openProgChoice(entryIds, gid, label, opts = {}) {
  if (gid === 'outros') return openOthersPanel(entryIds, 'program', opts.redraw);
  const seg = opts.seg || null;
  openLayer({
    render: () => `<div class="dh"><h2>${esc(label)}</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div>
      <div class="db stack" style="gap:8px">
        ${seg ? `<button class="btn" data-x="pc-seg">Esse trecho <span class="mono small muted">${fmtDur(seg.b - seg.a)}</span></button>` : ''}
        <button class="btn" data-x="pc-all">Todos os trechos de ${esc(label)} <span class="mono small muted">${fmtDur(progMsOf(entryIds, gid, null))}</span></button>
        <button class="btn" data-x="pc-sel">Selecionar trechos</button>
        <button class="btn ghost" data-x="pc-color">Mudar cor</button>
      </div>`,
    onMount: (ly) => ly.box.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-x]'); if (!b) return;
      const x = b.dataset.x;
      ly.close();
      const done = opts.done || opts.redraw;
      if (x === 'pc-color') return openActColor(gid, label, opts.redraw);
      if (x === 'pc-seg') return openProgMove(entryIds, gid, label, { ranges: [seg], onDone: done });
      if (x === 'pc-all') return openProgMove(entryIds, gid, label, { onDone: done });
      if (x === 'pc-sel') { ACT_SEL = { key: actSelKey(entryIds), entryIds, gid, label, ranges: [], drag: null, dragging: false, start: 0, redraw: opts.redraw, done }; opts.redraw(); }
    }),
  });
}

/* Janela de cor de um programa, site ou grupo: paleta de cores bem diferentes entre si, "recentes", hexadecimal, OK para aplicar. */
const ACT_PALETA = ['#EF4444', '#F97316', '#F59E0B', '#EAB308', '#84CC16', '#22C55E', '#14B8A6', '#06B6D4', '#3B82F6', '#6366F1', '#8B5CF6', '#EC4899',
  '#FCA5A5', '#FDBA74', '#FCD34D', '#BEF264', '#86EFAC', '#5EEAD4', '#7DD3FC', '#93C5FD', '#A5B4FC', '#C4B5FD', '#F9A8D4', '#94A3B8'];
const actHex = (v) => { let h = String(v || '').trim().replace(/^#?/, '#'); if (/^#[0-9a-f]{3}$/i.test(h)) h = '#' + h.slice(1).split('').map(x => x + x).join(''); return /^#[0-9a-f]{6}$/i.test(h) ? h.toUpperCase() : ''; };
/* Cor de hoje do grupo (a que aparece na faixa). */
function actCorAtual(gid) {
  const ck = colorKeyOf(gid); const m = actColorMap();
  const c = ck.startsWith('n:') ? toolColor(ck.slice(2)) : (m[gid] || groupColor(gid, 0));
  return actHex(c) || '';
}
/* Que programas e sites usam cada cor (só os que você pintou; arquivos não entram). */
function actQuemUsa() {
  const out = {}; const add = (c, n) => { const k = actHex(c); if (!k || !n) return; (out[k] = out[k] || []).includes(n) || out[k].push(n); };
  Object.entries(actColorMap()).forEach(([k, c]) => { if (k.startsWith('n:')) add(c, k.slice(2)); else if (k.startsWith('app:')) add(c, shortProgram(k.slice(4))); });
  (typeof programas === 'function' ? programas() : []).forEach(p => { if (!actColorMap()['n:' + p.name]) add(p.color, p.name); });
  return out;
}
const actRecentes = () => (db.setting('actCoresRecentes', []) || []).map(actHex).filter(Boolean);
let ACT_COLOR_CTX = null;
function openActColor(gid, label, onDone) {
  const atual = actCorAtual(gid); let pend = atual; let mudou = false;
  const quem = actQuemUsa(); const rec = actRecentes();
  const dica = (c) => { const n = (quem[c] || []).filter(x => x !== label); return `${c}${n.length ? ' · usada em ' + n.join(', ') : ''}`; };
  const sw = (c) => `<button type="button" class="cp-sw" data-c="${c}" style="--c:${c}" data-tip="${esc(dica(c))}" aria-label="Cor ${c}"></button>`;
  const extra = atual && !ACT_PALETA.includes(atual) && !rec.includes(atual) ? [atual] : [];
  const l = openLayer({ html: `<div class="dh"><h2>Cor de ${esc(label || 'grupo')}</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div>
    <div class="db stack cp" style="gap:14px">
      <div class="cp-grid">${ACT_PALETA.map(sw).join('')}</div>
      ${rec.length || extra.length ? `<div class="field"><span class="lbl">Cores recentes</span><div class="cp-grid cp-rec">${[...extra, ...rec].map(sw).join('')}</div></div>` : ''}
      <div class="row" style="gap:10px;align-items:center;flex-wrap:wrap"><span class="cp-prev" data-cp="prev" data-tip="Cor escolhida"></span>
        <label class="small" for="cp-hex">Hexadecimal</label><input id="cp-hex" class="input sm mono" style="width:110px" maxlength="7" placeholder="#RRGGBB" autocomplete="off" data-tip="Digite a cor em hexadecimal (ex.: #3B82F6)">
        <label class="cp-nat" data-tip="Abrir o seletor de cores do sistema"><input type="color" id="cp-nat" value="${atual || '#3B82F6'}"><span>Mais cores…</span></label></div>
      <div class="small muted">Escolha a cor e confirme em OK. Passe o mouse numa cor para ver onde ela já é usada.</div>
    </div>
    <div class="df"><button class="btn ghost" data-cp="padrao" data-tip="Volta para a cor padrão deste item">Cor padrão</button><span class="grow"></span><button class="btn" data-act="close-layer">Cancelar</button><button class="btn primary" data-cp="ok" disabled>OK</button></div>` });
  const q = (s) => l.box.querySelector(s);
  const mostra = () => {
    const prev = q('[data-cp="prev"]'); if (prev) prev.style.background = pend || 'transparent';
    l.box.querySelectorAll('.cp-sw').forEach(b => b.classList.toggle('on', actHex(b.dataset.c) === pend));
    q('#cp-hex').value = pend || ''; if (pend) q('#cp-nat').value = pend;
    q('[data-cp="ok"]').disabled = !mudou;
  };
  const escolhe = (c) => { pend = c; mudou = true; mostra(); };
  l.box.addEventListener('click', (ev) => {
    const sb = ev.target.closest('.cp-sw'); if (sb) return escolhe(actHex(sb.dataset.c));
    const b = ev.target.closest('[data-cp]'); if (!b) return;
    if (b.dataset.cp === 'padrao') { pend = ''; mudou = true; mostra(); }
    else if (b.dataset.cp === 'ok') {
      actSetColor(gid, pend || '');
      if (pend) db.setSetting('actCoresRecentes', [pend, ...actRecentes().filter(x => x !== pend)].slice(0, 12));
      l.close(); toast('Cor aplicada'); onDone && onDone();
    }
  });
  q('#cp-hex').addEventListener('input', (ev) => { const h = actHex(ev.target.value); if (h && ev.target.value.replace('#', '').length >= 3) { pend = h; mudou = true; const prev = q('[data-cp="prev"]'); prev.style.background = h; l.box.querySelectorAll('.cp-sw').forEach(x => x.classList.toggle('on', actHex(x.dataset.c) === h)); q('#cp-nat').value = h; q('[data-cp="ok"]').disabled = false; } });
  q('#cp-nat').addEventListener('input', (ev) => escolhe(actHex(ev.target.value)));
  mostra();
  ACT_COLOR_CTX = { onDone, layer: l };
}

/* Balãozinho do chip "Outros": ao passar o mouse, lista os itens de dentro (cada um com a cor original). */
let actOthPop = null;
document.addEventListener('mouseover', (e) => {
  const c = e.target.closest?.('[data-members]'); if (!c) return;
  let arr = []; try { arr = JSON.parse(c.dataset.members) || []; } catch (x) { arr = []; }
  if (!arr.length) return;
  if (!actOthPop) { actOthPop = document.createElement('div'); actOthPop.className = 'act-oth-pop'; document.body.appendChild(actOthPop); }
  actOthPop.innerHTML = arr.map(m => `<span class="act-chip" style="--tb:${esc(m.c)}"><i></i>${esc(m.l)} <span class="faint">${fmtDur(m.ms)}</span></span>`).join('');
  const r = c.getBoundingClientRect();
  actOthPop.style.left = Math.max(8, Math.min(r.left, window.innerWidth - 340)) + 'px';
  actOthPop.style.top = (r.bottom + 6) + 'px';
  actOthPop.style.display = 'flex';
});
document.addEventListener('mouseout', (e) => {
  if (!actOthPop) return; const c = e.target.closest?.('[data-members]'); if (!c) return;
  if (e.relatedTarget?.closest?.('[data-members]') === c) return;
  actOthPop.style.display = 'none';
});

/* Destaque: ao passar o mouse sobre um trecho ou chip, os outros grupos da mesma faixa esmaecem. */
document.addEventListener('mouseover', (e) => {
  const t = e.target.closest?.('.act-b[data-g], .act-chip[data-g]'); if (!t || t.dataset.hl) return;
  const wrap = t.closest('.act-sec'); if (!wrap) return;
  const g = t.dataset.g;
  wrap.classList.add('focus');
  wrap.querySelectorAll('.act-b, .act-chip').forEach(x => x.classList.toggle('on', x.dataset.g === g));
});
document.addEventListener('mouseout', (e) => {
  const t = e.target.closest?.('.act-b[data-g], .act-chip[data-g]'); if (!t) return;
  const next = e.relatedTarget?.closest?.('.act-b[data-g], .act-chip[data-g]');
  if (next && t.closest('.act-sec') === next.closest('.act-sec')) return;
  const wrap = t.closest('.act-sec'); if (!wrap) return;
  wrap.classList.remove('focus');
  wrap.querySelectorAll('.on').forEach(x => x.classList.remove('on'));
});

/* Aba Tempo do projeto: faixa de programas e de arquivos somando todas as sessões do projeto.
   A faixa tem 100% = tempo líquido do projeto; o que não tem registro fica cinza. */
function actProjectHTML(entries) {
  const list = entries.flatMap(e => actList(e.id));
  const total = entries.reduce((s, e) => s + entryMs(e), 0);
  if (!list.length || !total) return '';
  const sec = (title, mode) => {
    const A = actAnalyzeList(list, mode);
    let off = 0, bars = '';
    const vis = A.groups.filter(g => !g.hidden);   // os pequenos ficam dentro de "Outros"
    vis.forEach(g => {
      const w = Math.min(100 - off, g.ms / total * 100); if (w <= 0) return;
      bars += `<span class="seg-b fill act-b" data-g="${esc(g.id)}" style="--tb:${g.color};left:${off}%;width:${Math.max(.3, w)}%" data-tip="${esc(actTip(g) + '\n' + usePctTxt(g.ms / total * 100) + ' do trabalho do projeto')}"></span>`;
      off += w;
    });
    const un = mode === 'program' ? actUnspecMs(entries) : 0;
    if (un > 0 && off < 100) { const w = Math.min(100 - off, un / total * 100); bars += `<span class="seg-b unspec" data-g="unspec" style="left:${off}%;width:${Math.max(.3, w)}%" data-tip="${esc(ACT_UNSPEC_TIP + '\nTotal: ' + fmtDur(un))}"></span>`; off += w; }
    const chip = (g) => g.id === 'outros'
      ? `<span class="act-chip" data-g="outros" data-hl="outros"${actOthMembersAttr(A)} style="--tb:${g.color}"><i></i>Outros <span class="faint">${fmtH(g.ms)}</span></span>`
      : `<span class="act-chip" data-g="${esc(g.id)}" style="--tb:${g.color}" data-tip="${esc(actTip(g) + '\n' + usePctTxt(g.ms / total * 100) + ' do trabalho do projeto')}"><i></i>${esc(g.label)} <span class="faint">${fmtH(g.ms)}</span></span>`;
    const k = mode === 'program' ? 'prog' : 'arq';
    return `<div class="act-sec"><div class="row between"><span class="row" style="gap:4px;min-width:0">${actFoldBtn(k)}<span class="lbl">${title}</span></span></div>${actFechado(k) ? '' : `<div class="act-strip">${bars}</div><div class="act-chips">${vis.map(chip).join('')}${mode === 'program' ? actUnspecChipHTML(un) : ''}</div>`}</div>`;
  };
  return `<div class="stack" style="gap:10px;margin-bottom:14px">${sec('Por programa', 'program')}${sec('Por arquivo / página', 'both')}</div>`;
}


/* Seleção múltipla: Shift + clique num programa/arquivo (chips) marca vários e mostra a soma deles, com o % do total.
   Funciona igual na revisão, no resumo e onde houver chips de tempo. O clique sem Shift continua como antes. */
function actPickPaint(box) {
  const set = new Set((box.dataset.pick || '').split('|').filter(Boolean));
  const chips = [...box.querySelectorAll('[data-g][data-ms]')];
  chips.forEach(c => c.classList.toggle('is-pick', set.has(c.dataset.g)));
  const total = chips.reduce((t, c) => t + Number(c.dataset.ms || 0), 0);
  const picked = chips.filter(c => set.has(c.dataset.g)).reduce((t, c) => t + Number(c.dataset.ms || 0), 0);
  let sum = box.nextElementSibling && box.nextElementSibling.classList.contains('act-pick-sum') ? box.nextElementSibling : null;
  if (!set.size) { if (sum) sum.remove(); }
  else {
    if (!sum) { sum = document.createElement('div'); sum.className = 'act-pick-sum'; box.insertAdjacentElement('afterend', sum); }
    const names = chips.filter(c => set.has(c.dataset.g)).map(c => esc(c.dataset.label || '')).join(' + ');
    const pct = total > 0 ? ` · ${(picked / total * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% do total` : '';
    sum.innerHTML = `<span><b>${set.size} selecionado(s)</b>: ${names}</span><span class="mono">${fmtDur(picked)}${pct}</span><button type="button" class="btn sm ghost" data-pickclear>Limpar</button>`;
  }
  const root = box.parentElement || box;
  root.querySelectorAll('[data-g].act-b, .act-b[data-g]').forEach(b => b.classList.toggle('act-dim', set.size > 0 && !set.has(b.dataset.g)));
}
document.addEventListener('click', (ev) => {
  const clr = ev.target.closest && ev.target.closest('[data-pickclear]');
  if (clr) {
    ev.preventDefault(); ev.stopImmediatePropagation();
    const box = clr.closest('.act-pick-sum')?.previousElementSibling; if (box && box.classList.contains('act-chips')) { box.dataset.pick = ''; actPickPaint(box); }
    return;
  }
  if (!ev.shiftKey) return;
  const chip = ev.target.closest && ev.target.closest('.act-chip[data-g], [data-x="res-prog"][data-g]');
  if (!chip) return;
  const box = chip.closest('.act-chips'); if (!box) return;
  ev.preventDefault(); ev.stopImmediatePropagation();
  const set = new Set((box.dataset.pick || '').split('|').filter(Boolean));
  const g = chip.dataset.g; if (set.has(g)) set.delete(g); else set.add(g);
  box.dataset.pick = [...set].join('|');
  actPickPaint(box);
}, true);

/* Painel "Outros": lista os apps dentro da pasta, cada um com o tempo e a opção de separar. */
function actOthersOf(entryIds, mode) {
  const recs = entryIds.flatMap(id => actList(id));
  return actAnalyzeList(recs, mode).groups.filter(g => g.parent === 'outros');
}
function openOthersPanel(entryIds, mode, redraw) {
  const mem = actOthersOf(entryIds, mode);
  const total = mem.reduce((t, g) => t + g.ms, 0);
  openLayer({
    render: () => `<div class="dh"><h2>Outros</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div>
      <div class="db stack" style="gap:8px">
        <div class="row between small muted"><span>${mem.length} item(ns)</span><span class="mono">${fmtDur(total)}</span></div>
        ${mem.map(g => `<div class="row between"><span>${esc(g.label)}</span><span class="row" style="gap:10px"><span class="mono small">${fmtDur(g.ms)}</span><button class="btn sm ghost" data-x="oth-split" data-g="${esc(g.id)}">Separar</button></span></div>`).join('') || '<span class="muted small">Nada aqui.</span>'}
      </div>`,
    onMount: (ly) => ly.box.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-x="oth-split"]'); if (!b) return;
      const g = mem.find(x => x.id === b.dataset.g); if (!g) return;
      actTirarDeOutros(g); toast(`${g.label} separado de Outros`); ly.close(); if (redraw) redraw();
    }),
  });
}


/* Destaque de pasta e de pausas agrupadas: ao passar o mouse no chip "Outros" ou "Pausa +N"/"WhatsApp",
   os trechos do grupo acendem nas próprias cores e o resto da faixa esmaece. Vale para revisão e resumo. */
function actHlPaint(root, tok, on) {
  root.querySelectorAll('.usage-sub').forEach(el => { el.style.background = on && el.dataset.par === tok ? el.dataset.tbc : ''; });
  root.querySelectorAll('.usage-subarc').forEach(el => el.setAttribute('stroke', on && el.dataset.par === tok ? el.dataset.tbc : '#CBD5E1'));
  root.querySelectorAll('.seg-b.act-b[data-g], .seg-b.pausa, .usage-seg[data-g], .prod-seg[data-g], .usage-arc[data-g]').forEach(el => {
    const isOth = tok === 'outros' && el.dataset.par === 'outros';
    const isPk = tok.startsWith('pk:') && el.dataset.pk === tok.slice(3);
    const isG = (el.classList.contains('usage-seg') || el.classList.contains('prod-seg') || el.classList.contains('usage-arc')) && el.dataset.g === tok;
    if (!on) { el.classList.remove('act-dim', 'act-hl'); if (el.dataset.tbc) el.style.setProperty('--tb', '#94A3B8'); return; }
    if (isOth || isPk || isG) { el.classList.add('act-hl'); el.classList.remove('act-dim'); if (isOth && el.dataset.tbc) el.style.setProperty('--tb', el.dataset.tbc); }
    else el.classList.add('act-dim');
  });
}
function actHlRoot(chip) {
  let n = chip;
  while (n && n.parentElement && !n.querySelector('.seg-b.act-b[data-g], .seg-b.pausa, .usage-seg[data-g], .prod-seg[data-g], .usage-arc[data-g]')) n = n.parentElement;
  return n || chip.parentElement;
}
document.addEventListener('mouseover', (e) => {
  const c = e.target.closest?.('[data-hl]'); if (!c) return;
  actHlPaint(actHlRoot(c), c.dataset.hl, true);
});
document.addEventListener('mouseout', (e) => {
  const c = e.target.closest?.('[data-hl]'); if (!c || (e.relatedTarget && c.contains(e.relatedTarget))) return;
  actHlPaint(actHlRoot(c), c.dataset.hl, false);
});

/* Padrão de gráficos: itens e chips com data-hk dentro de um [data-hkroot]. Passar o mouse acende o item de mesma
   chave (no gráfico e na legenda) e esmaece o resto. Shift + clique seleciona mais de um (como na timesheet): os
   escolhidos acendem, o resto esmaece e aparece a soma deles. Clique simples sem Shift limpa a seleção. */
const HK_PICKS = new WeakMap();
const HK_FMT = { dur: (v) => fmtDur(v), h: (v) => fmtH(v), money: (v) => fmtMoney0(v) };
const hkPicksOf = (root) => HK_PICKS.get(root) || new Set();
/* "Demais" (subs) e as fatias de rosca do Demais ganham a cor do programa agrupado quando a chave ativa é o Demais. */
function hkColorSubs(root, keys) {
  root.querySelectorAll('.usage-sub').forEach(el => { el.style.background = keys.has(el.dataset.par) ? el.dataset.tbc : ''; });
  root.querySelectorAll('.usage-subarc').forEach(el => el.setAttribute('stroke', keys.has(el.dataset.par) ? el.dataset.tbc : '#CBD5E1'));
}
function hkPaint(root, key, on) {
  if (hkPicksOf(root).size) return; /* com seleção, o hover não mexe */
  root.querySelectorAll('[data-hk]').forEach(el => { el.classList.toggle('hk-dim', on && el.dataset.hk !== key); el.classList.toggle('hk-hl', on && el.dataset.hk === key); });
  hkColorSubs(root, new Set(on ? [key] : []));
}
function hkRender(root) {
  const picks = hkPicksOf(root);
  root.querySelectorAll('[data-hk]').forEach(el => {
    const sel = picks.has(el.dataset.hk);
    el.classList.toggle('hk-pick', picks.size > 0 && sel);
    el.classList.toggle('hk-dim', picks.size > 0 && !sel);
    el.classList.remove('hk-hl');
  });
  hkColorSubs(root, picks);
  root.querySelectorAll(':scope > .hk-sum').forEach(x => x.remove());
  if (!picks.size) return;
  const seen = new Set(); let sum = 0, n = 0;
  root.querySelectorAll('[data-hkv][data-hk]').forEach(el => { if (picks.has(el.dataset.hk) && !seen.has(el.dataset.hk)) { seen.add(el.dataset.hk); sum += Number(el.dataset.hkv) || 0; n++; } });
  const tot = Number(root.dataset.hktot) || 0; const fmt = HK_FMT[root.dataset.hkfmt];
  const pct = (tot > 0 ? sum / tot * 100 : 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%';
  const div = document.createElement('div'); div.className = 'hk-sum small';
  div.textContent = `${n} selecionado(s) · ${pct}${fmt ? ' · ' + fmt(sum) : ''}`;
  root.appendChild(div);
}
document.addEventListener('mouseover', (e) => { const c = e.target.closest?.('[data-hk]'); const root = c?.closest('[data-hkroot]'); if (c && root) hkPaint(root, c.dataset.hk, true); });
document.addEventListener('mouseout', (e) => { const c = e.target.closest?.('[data-hk]'); const root = c?.closest('[data-hkroot]'); if (c && root && !(e.relatedTarget && c.contains(e.relatedTarget))) hkPaint(root, c.dataset.hk, false); });
/* Só o Shift mexe na seleção. O clique simples segue a função que cada gráfico já tem. */
document.addEventListener('click', (e) => {
  if (!e.shiftKey) return;
  const c = e.target.closest?.('[data-hk]'); const root = c?.closest('[data-hkroot]');
  if (!c || !root) return;
  e.preventDefault();
  const set = new Set(hkPicksOf(root));
  if (set.has(c.dataset.hk)) set.delete(c.dataset.hk); else set.add(c.dataset.hk);
  HK_PICKS.set(root, set); hkRender(root);
});
