/* Metas de Rafa ↔ Google Doc (aba "METAS 2026"), nas duas vias (V3.05.05).
   Funções puras: ler a aba em parágrafos, achar o trecho de cada meta, separar as entradas datadas,
   comparar com o banco (doc → app) e montar as escritas no doc (app → doc).
   Cada meta do banco guarda "doc_ancora": o texto exato do título dela no doc (ex.: "Partir comida").
   Entrada no doc = linha que começa com data ("03.10.2026 - texto", "02/10/26 - texto" ou a data sozinha) e as linhas
   seguintes até a próxima data. Texto antes da primeira data é a descrição da meta e não entra.
   Nota escrita pelo app: "19.12.2026 - Nota: Bom." na primeira linha da entrada. */

const NOTAS = [['otimo', 'Ótimo'], ['bom', 'Bom'], ['medio', 'Médio'], ['precisa', 'Precisa melhorar'], ['ruim', 'Bem ruim'], ['na', 'Não avaliado']];
const notaNome = (id) => (NOTAS.find(n => n[0] === id) || NOTAS[5])[1];
const semAcento = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const notaId = (nome) => { const x = NOTAS.find(n => semAcento(n[1]) === semAcento(nome).trim()); return x ? x[0] : null; };
/* Comparação tolerante: sem acento, sem espaços nem pontuação (o doc tem quebras e espaços que o banco não tem). */
const chave = (s) => semAcento(s).replace(/[^a-z0-9]+/g, '');

/* Parágrafos da aba, com posição (índices do Google Docs) e texto sem o "\n" final. Tabelas ficam de fora. */
function paragrafos(tab) {
  const corpo = ((tab && tab.documentTab && tab.documentTab.body) || {}).content || [];
  return corpo.filter(el => el.paragraph).map(el => ({
    inicio: el.startIndex, fim: el.endIndex,
    estilo: (el.paragraph.paragraphStyle || {}).namedStyleType || 'NORMAL_TEXT',
    texto: el.paragraph.elements.map(e => (e.textRun || {}).content || '').join('').replace(/\n$/, ''),
    // posição no doc de cada letra do texto (o chip ocupa uma posição que não aparece no texto)
    pos: el.paragraph.elements.flatMap(e => (e.textRun ? [...Array(e.textRun.content.length).keys()].map(k => e.startIndex + k) : [])),
    // chip de lista suspensa (a nota da meta no doc): Ótimo, Bom, Médio, Precisa Melhorar, Bem Ruim, Não Avaliado
    chips: el.paragraph.elements.filter(e => e.dropdown).map(e => ({ id: e.dropdown.dropdownId, def: (e.dropdown.dropdownProperties || {}).dropdownDefinitionId, valor: (e.dropdown.dropdownProperties || {}).displayValue || '' })),
  }));
}
function achaAba(abas, id) {
  for (const t of abas || []) { if (t.tabProperties && t.tabProperties.tabId === id) return t; const r = achaAba(t.childTabs, id); if (r) return r; }
  return null;
}
/* Opções das listas suspensas da aba: {definição: {nota: optionId}}. */
function opcoesChips(tab) {
  const defs = ((tab && tab.documentTab) || {}).dropdownDefinitions || {}; const out = {};
  Object.values(defs).forEach(d => { out[d.dropdownDefinitionId] = {}; ((d.dropdownDefinitionProperties || {}).options || []).forEach(o => { const n = notaId(o.displayValue); if (n) out[d.dropdownDefinitionId][n] = o.optionId; }); });
  return out;
}
/* Chip de nota no título da meta (o primeiro que for uma das 6 notas). */
function chipDe(paras, tr) { if (!tr) return null; const c = (paras[tr.titulo].chips || []).find(x => notaId(x.valor)); return c ? { ...c, nota: notaId(c.valor) } : null; }

/* Título do parágrafo: o que vem antes do primeiro tab (na parte da escola o texto segue na mesma linha, depois de tabs). */
const tituloDe = (p) => p.texto.split('\t')[0].trim();
const resto = (p) => { const i = p.texto.indexOf('\t'); return i < 0 ? '' : p.texto.slice(i).trim(); };

/* Trecho de cada meta: do título até o próximo título de meta, cabeçalho de seção (Título 1/2) ou subtítulo de tópico (Título 4). */
function trechos(paras, metas) {
  const ancoras = new Map(); metas.forEach(m => { if (m.doc_ancora) ancoras.set(chave(m.doc_ancora), m.id); });
  const out = {}; let atual = null;
  paras.forEach((p, i) => {
    const k = chave(tituloDe(p)); const id = k && ancoras.get(k);
    if (id && !out[id] && (p.estilo === 'NORMAL_TEXT' || /^HEADING_[3-6]$/.test(p.estilo))) { atual = { id, titulo: i, paras: [] }; out[id] = atual; return; }
    if (/^(HEADING_[1-4]|TITLE)$/.test(p.estilo)) { atual = null; return; }
    // depois de uma linha em branco, texto normal sem data é outro assunto (ex.: "Mastigação", que agrupa duas metas)
    const ant = paras[i - 1];
    if (atual && p.estilo === 'NORMAL_TEXT' && p.texto.trim() && ant && !ant.texto.trim() && !RE_DATA.test(p.texto.trim())) { atual = null; return; }
    if (atual) atual.paras.push(i);
  });
  return out;
}

const RE_DATA = /^(\d{1,2})[./](\d{1,2})[./](\d{2,4})\s*[-–—:]?\s*/;
const RE_DATA_FIM = /(\d{2})\.(\d{2})\.(\d{4})\s*$/;
const ano4 = (a) => (a.length === 2 ? '20' + a : a);
const ymdDe = (d, m, a) => `${ano4(a)}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

/* Entradas datadas de um trecho. Cada entrada sabe de quais parágrafos veio (para o app editar ou apagar no doc). */
function entradas(paras, tr) {
  if (!tr) return [];
  const linhas = [];
  const inline = resto(paras[tr.titulo]); if (inline) linhas.push({ t: inline, p: tr.titulo, inl: paras[tr.titulo].texto.lastIndexOf(inline) });
  tr.paras.forEach(i => paras[i].texto.split(/[\u000b\n]/).forEach(t => linhas.push({ t, p: i })));
  const lista = []; let e = null;
  linhas.forEach(({ t, p, inl }) => {
    const s = t.trim(); let m = RE_DATA.exec(s);
    if (m && Number(m[2]) >= 1 && Number(m[2]) <= 12) {
      e = { data: ymdDe(m[1], m[2], m[3]), linhas: [s.slice(m[0].length).trim()], ps: [p] }; if (inl != null) e.inl = inl; lista.push(e); return;
    }
    m = RE_DATA_FIM.exec(s);
    if (m && !e) { e = { data: ymdDe(m[1], m[2], m[3]), linhas: [], ps: [p] }; lista.push(e); return; }
    if (e) { e.linhas.push(s); if (s && !e.ps.includes(p)) e.ps.push(p); }
  });
  return lista.map(x => {
    const ls = x.linhas.filter(Boolean); let nota = null;
    const n = ls.length ? /^nota:\s*([^.\n]+?)\s*\.?\s*$/i.exec(ls[0]) || /^nota:\s*([^.]+)\.\s*/i.exec(ls[0]) : null;
    if (n && notaId(n[1])) { nota = notaId(n[1]); ls[0] = ls[0].slice(n[0].length).trim(); if (!ls[0]) ls.shift(); }
    return { data: x.data, texto: ls.join('\n'), nota, ps: x.ps, inl: x.inl };
  });
}

/* Texto inteiro do trecho (título e tudo), para conferir se algo ainda está lá. */
const textoTrecho = (paras, tr) => (tr ? chave([tr.titulo, ...tr.paras].map(i => paras[i].texto).join(' ')) : '');

/* Doc → app: devolve a lista nova de registros e notas da meta e se mudou algo.
   - entrada do doc que o banco não tem: entra marcada doc:true;
   - registro doc:true com a mesma data e texto diferente: o doc foi editado, o banco acompanha;
   - registro doc:true que sumiu do doc: sai do banco (quem apagou foi o doc);
   - o que ainda espera ir para o doc (nd) e o que nunca foi do doc fica como está. */
function importa(meta, ents, todo = '', chip = null, hoje = '') {
  const regs = JSON.parse(JSON.stringify(meta.registros || [])); const notas = JSON.parse(JSON.stringify(meta.notas || []));
  let mudou = false; const usados = new Set();
  ents.forEach(e => {
    if (e.texto) {
      let i = regs.findIndex((r, k) => !usados.has(k) && r.data === e.data && chave(r.texto) === chave(e.texto));
      if (i < 0) i = regs.findIndex((r, k) => !usados.has(k) && chave(r.texto) === chave(e.texto) && r.doc);
      if (i < 0) {
        i = regs.findIndex((r, k) => !usados.has(k) && r.doc === true && !r.nd && r.data === e.data && !ents.some(o => o !== e && o.data === r.data && chave(o.texto) === chave(r.texto)));
        if (i >= 0) { regs[i].texto = e.texto; mudou = true; }
      }
      if (i < 0) { regs.push({ data: e.data, texto: e.texto, doc: true, por: 'doc' }); i = regs.length - 1; mudou = true; }
      else if (!regs[i].doc) { regs[i].doc = true; mudou = true; }
      usados.add(i);
    }
    if (e.nota) {
      const n = notas.find(x => x.data === e.data && !x.mes);
      if (!n) { notas.push({ data: e.data, nota: e.nota, doc: true, por: 'doc' }); mudou = true; }
      else if (!n.nd && n.nota !== e.nota) { n.nota = e.nota; n.doc = true; mudou = true; }
      else if (!n.doc) { n.doc = true; mudou = true; }
    }
  });
  // só sai do banco o que sumiu de verdade do trecho (texto sem data, como a descrição, não conta como apagado)
  // chip do doc: se mudou desde a última leitura e não bate com a nota atual do app, vira nota nova de hoje
  let docChip = meta.doc_chip;
  if (chip && chip.nota !== meta.doc_chip) {
    const ult = notas.slice().sort((a, b) => String(a.data).localeCompare(String(b.data))).pop();
    if (meta.doc_chip !== undefined && (!ult || ult.nota !== chip.nota) && hoje) {
      const n = notas.find(x => x.data === hoje && !x.mes);
      if (n) { n.nota = chip.nota; n.doc = n.doc || 'chip'; } else notas.push({ data: hoje, nota: chip.nota, doc: 'chip', por: 'doc' });
    }
    docChip = chip.nota; mudou = true;
  }
  const fica = regs.filter((r, k) => usados.has(k) || r.doc !== true || r.nd || (todo && todo.includes(chave(r.texto))));
  if (fica.length !== regs.length) mudou = true;
  const notasFica = notas.filter(n => n.doc !== true || n.nd || ents.some(e => e.nota && e.data === n.data));
  if (notasFica.length !== notas.length) mudou = true;
  return { registros: fica, notas: notasFica, doc_chip: docChip, mudou };
}

const dataDoc = (ymd) => { const [a, m, d] = String(ymd).split('-'); return `${d}.${m}.${a}`; };
/* Texto da entrada como o app escreve no doc. */
function textoEntrada(data, nota, texto) {
  const ls = String(texto || '').split(/\n+/).map(s => s.trim()).filter(Boolean);
  const primeira = nota ? `Nota: ${notaNome(nota)}.` + (ls.length ? ' ' + ls.shift() : '') : (ls.shift() || '');
  return [`${dataDoc(data)} - ${primeira}`, ...ls].join('\n');
}

/* App → doc: o que a meta tem pendente (nd) vira escrita no doc.
   - registro/nota nd sem "docAntes": entrada nova no fim do trecho da meta (nota e anotação do mesmo dia juntas);
   - registro nd com "docAntes" {data, texto}: troca a entrada antiga do doc pela nova (texto vazio = apagar).
   Devolve operações com posições; o chamador aplica de trás para frente. */
function pendencias(meta, paras, tr, ents, opcoes = null) {
  const ops = []; if (!tr) return { ops, semTrecho: true };
  const regs = meta.registros || [], notas = meta.notas || [], apagar = meta.doc_apagar || [];
  const fimTrecho = (() => { const ult = [tr.titulo, ...tr.paras].filter(i => i === tr.titulo || paras[i].texto.trim()).pop(); return paras[ult].fim - 1; })();
  const acha = (alvo) => (alvo.texto != null ? ents.find(e => e.data === alvo.data && chave(e.texto) === chave(alvo.texto)) : ents.find(e => e.data === alvo.data && alvo.nota && e.nota === alvo.nota));
  /* Faixa da entrada no doc. Entrada na mesma linha do título (parte da escola): do texto dela até o fim da linha, sem o "\n". */
  const faixa = (e) => {
    const ps = e.ps.filter(i => i !== tr.titulo); const t = paras[tr.titulo];
    if (e.inl != null && t.pos[e.inl] != null) {
      const fimT = t.pos[t.texto.length - 1] + 1;
      return ps.length ? { inicio: t.pos[e.inl], fim: paras[ps[ps.length - 1]].fim, inline: true } : { inicio: t.pos[e.inl], fim: fimT, inline: true, soLinha: true };
    }
    return ps.length ? { inicio: paras[ps[0]].inicio, fim: paras[ps[ps.length - 1]].fim } : null;
  };
  // edições e apagados de entradas que já estavam no doc ("docAntes" = como a entrada estava: {data, texto} ou {data, nota})
  const trocas = [];
  regs.forEach((r, i) => { if (r.nd && r.docAntes) trocas.push({ antes: r.docAntes, de: 'r', i, data: r.data, texto: r.texto }); });
  notas.forEach((n, i) => { if (n.nd && n.docAntes) trocas.push({ antes: n.docAntes, de: 'n', i, data: n.data, nota: n.nota }); });
  apagar.forEach(a => trocas.push({ antes: a, apaga: true }));
  trocas.forEach(t => {
    const e = acha(t.antes); const f = e && faixa(e);
    const item = t.de === 'r' ? { de: 'r', data: t.data, texto: t.texto } : t.de === 'n' ? { de: 'n', data: t.data, nota: t.nota } : null;
    if (!f) { ops.push({ tipo: 'perdida', meta: meta.id, item }); return; }
    let data = e.data, nota = e.nota, texto = e.texto;
    if (t.apaga) { if (t.antes.nota && !t.antes.texto) nota = null; else texto = ''; }
    else if (t.de === 'r') { data = t.data; texto = t.texto; }
    else { data = t.data; nota = t.nota; }
    // fim sem o "\n" final quando a entrada termina numa linha própria (apagar leva a linha; trocar mantém)
    const fimTxt = f.soLinha ? f.fim : f.fim - 1;
    if (!nota && !String(texto || '').trim()) ops.push({ tipo: 'apagar', inicio: f.inicio, fim: f.inline ? fimTxt : f.fim, meta: meta.id });
    else ops.push({ tipo: 'trocar', inicio: f.inicio, fim: fimTxt, texto: textoEntrada(data, nota, texto), meta: meta.id, item });
  });
  // entradas novas (nota + anotação do mesmo dia numa entrada só)
  const novos = {};
  regs.forEach((r, i) => { if (r.nd && !r.docAntes) (novos[r.data] = novos[r.data] || { regs: [], nota: null }).regs.push(i); });
  notas.forEach((n, i) => { if (n.nd && !n.mes) (novos[n.data] = novos[n.data] || { regs: [], nota: null }).nota = i; });
  Object.keys(novos).sort().forEach(data => {
    const g = novos[data]; const nota = g.nota != null ? notas[g.nota].nota : null;
    const texto = g.regs.map(i => regs[i].texto).join('\n');
    const itens = g.regs.map(i => ({ de: 'r', data, texto: regs[i].texto })); if (g.nota != null) itens.push({ de: 'n', data, nota });
    ops.push({ tipo: 'inserir', em: fimTrecho, texto: textoEntrada(data, nota, texto), meta: meta.id, itens });
  });
  // chip de nota: acompanha a nota mais recente do app quando houve mudança de nota no app
  const chip = chipDe(paras, tr); const mexeuNota = notas.some(n => n.nd) || apagar.some(a => a.nota);
  if (chip && mexeuNota && opcoes && opcoes[chip.def]) {
    const ult = notas.filter(n => !n._sai).slice().sort((a, b) => String(a.data).localeCompare(String(b.data))).pop();
    const alvo = ult ? ult.nota : 'na'; const opt = opcoes[chip.def][alvo];
    if (opt && alvo !== chip.nota) ops.push({ tipo: 'chip', dropdownId: chip.id, optionId: opt, nota: alvo, meta: meta.id });
  }
  return { ops };
}

/* Pedidos do Google Docs (batchUpdate) para as operações, de trás para frente para os índices não mudarem. */
function pedidos(ops, tabId) {
  const reqs = [];
  const ord = ops.filter(o => o.tipo !== 'perdida' && o.tipo !== 'chip').map(o => ({ ...o, pos: o.tipo === 'inserir' ? o.em : o.inicio })).sort((a, b) => b.pos - a.pos);
  const estilo = (ini, fim) => [
    { updateParagraphStyle: { range: { startIndex: ini, endIndex: fim, tabId }, paragraphStyle: { namedStyleType: 'SUBTITLE' }, fields: 'namedStyleType' } },
    { updateTextStyle: { range: { startIndex: ini, endIndex: fim, tabId }, textStyle: {}, fields: 'bold,italic,underline,strikethrough,backgroundColor,foregroundColor' } },
  ];
  ord.forEach(o => {
    if (o.tipo === 'inserir') {
      const t = '\n' + o.texto; reqs.push({ insertText: { location: { index: o.em, tabId }, text: t } });
      reqs.push(...estilo(o.em + 1, o.em + t.length));
    } else if (o.tipo === 'apagar') {
      reqs.push({ deleteContentRange: { range: { startIndex: o.inicio, endIndex: o.fim, tabId } } });
    } else if (o.tipo === 'trocar') {
      reqs.push({ deleteContentRange: { range: { startIndex: o.inicio, endIndex: o.fim, tabId } } });
      reqs.push({ insertText: { location: { index: o.inicio, tabId }, text: o.texto } });
      reqs.push(...estilo(o.inicio, o.inicio + o.texto.length));
    }
  });
  ops.filter(o => o.tipo === 'chip').forEach(o => reqs.push({ updateDropdownProperties: { dropdownId: o.dropdownId, tabId, dropdownProperties: { selectedOptionId: o.optionId }, fields: 'selectedOptionId' } }));
  return reqs;
}

/* Depois de escrever: tira o "pendente" do que foi para o doc. Acha os itens pelo conteúdo (o banco pode ter sido relido). */
function marcaEnviado(meta, ops) {
  const m = meta; m.registros = m.registros || []; m.notas = m.notas || [];
  const acha = (it) => (it.de === 'n' ? m.notas.find(n => n.nd && n.data === it.data && n.nota === it.nota) : m.registros.find(r => r.nd && r.data === it.data && r.texto === it.texto));
  ops.filter(o => o.meta === m.id).forEach(o => {
    if (o.tipo === 'inserir') o.itens.forEach(it => { const x = acha(it); if (x) { delete x.nd; x.doc = true; } });
    if (o.tipo === 'trocar' && o.item) { const x = acha(o.item); if (x) { delete x.nd; delete x.docAntes; x.doc = true; } }
    // perdida: a entrada antiga não está mais no doc; o item segue pendente e entra como novo na próxima rodada
    if (o.tipo === 'perdida' && o.item) { const x = acha(o.item); if (x) delete x.docAntes; }
    if (o.tipo === 'chip') m.doc_chip = o.nota;
  });
  if (ops.some(o => o.meta === m.id) && m.doc_apagar) delete m.doc_apagar;
}

module.exports = { opcoesChips, chipDe, notaId, textoTrecho, paragrafos, achaAba, trechos, entradas, importa, pendencias, pedidos, marcaEnviado, textoEntrada, chave, tituloDe, NOTAS };
