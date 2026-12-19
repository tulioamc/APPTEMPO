// Metas de Rafa ↔ Google Doc: leitura da aba, importação (doc → app) e escritas (app → doc).
// Doc e metas inventados (os reais ficam só no banco e no doc do Tulio).
const test = require('node:test'), assert = require('node:assert');
const R = require('../lib/rafa-doc');

const OPC = [['Não Avaliado', 'o-na'], ['Ótimo', 'o-ot'], ['Bom', 'o-bom'], ['Médio', 'o-med'], ['Precisa Melhorar', 'o-pm'], ['Bem Ruim', 'o-ruim']];
/* Monta uma aba no formato da API: [estilo, texto, chip?]. */
function aba(linhas) {
  let i = 1; const content = [{ endIndex: 1, sectionBreak: {} }];
  linhas.forEach(([estilo, texto, chip]) => {
    const els = []; const ini = i;
    els.push({ startIndex: i, endIndex: i + texto.length, textRun: { content: texto } }); i += texto.length;
    if (chip) { els.push({ startIndex: i, endIndex: i + 1, dropdown: { dropdownId: 'chip-' + ini, dropdownProperties: { displayValue: chip, dropdownDefinitionId: 'def' } } }); i += 1; }
    els.push({ startIndex: i, endIndex: i + 1, textRun: { content: '\n' } }); i += 1;
    content.push({ startIndex: ini, endIndex: i, paragraph: { paragraphStyle: { namedStyleType: estilo }, elements: els } });
  });
  return { tabProperties: { tabId: 't.m' }, documentTab: { body: { content }, dropdownDefinitions: { def: { dropdownDefinitionId: 'def', dropdownDefinitionProperties: { options: OPC.map(([d, o]) => ({ displayValue: d, optionId: o })) } } } } };
}
const DOC = () => aba([
  ['HEADING_1', 'CASA'],
  ['NORMAL_TEXT', ''],
  ['NORMAL_TEXT', 'Amarrar sapato\t\t', 'Médio'],
  ['SUBTITLE', '03.10.2026 - Demora, mas consegue.'],
  ['SUBTITLE', 'Falta prática.'],
  ['NORMAL_TEXT', ''],
  ['NORMAL_TEXT', 'Escovar dentes\t', 'Bom'],
  ['SUBTITLE', 'Objetivo: escovar sozinho.'],
  ['SUBTITLE', '02/10/26 - Segue o guia.'],
  ['NORMAL_TEXT', ''],
  ['NORMAL_TEXT', 'Agrupador'],
  ['NORMAL_TEXT', 'Adaptações Artes\t\t02.10.26 - Traz fichas.'],
  ['HEADING_1', 'OUTRA'],
]);
const METAS = () => [
  { id: 'a', titulo: 'Amarrar o sapato', doc_ancora: 'Amarrar sapato', doc_chip: 'medio', notas: [{ data: '2026-11-30', mes: true, nota: 'medio' }], registros: [{ data: '2026-10-03', texto: 'Demora, mas consegue.\nFalta prática.', doc: true }] },
  { id: 'b', titulo: 'Escovar os dentes', doc_ancora: 'Escovar dentes', doc_chip: 'bom', registros: [{ data: '2026-10-02', texto: 'Segue o guia.', doc: true }] },
  { id: 'c', titulo: 'Adaptações em Artes', doc_ancora: 'Adaptações Artes', registros: [] },
];
const ler = (tab, metas) => { const paras = R.paragrafos(tab); return { paras, trs: R.trechos(paras, metas) }; };
/* Aplica os pedidos num texto simples (índices = posições), para conferir o resultado. */
function aplica(tab, reqs) {
  const paras = R.paragrafos(tab); const body = []; paras.forEach(p => { const t = p.texto + (p.chips.length ? '§' : '') + '\n'; t.split('').forEach((c, k) => { body[p.inicio + k] = c; }); });
  reqs.forEach(r => {
    if (r.insertText) body.splice(r.insertText.location.index, 0, ...r.insertText.text.split(''));
    if (r.deleteContentRange) { const a = r.deleteContentRange.range; body.splice(a.startIndex, a.endIndex - a.startIndex); }
  });
  return body.filter(c => c !== undefined).join('');
}

test('acha o trecho de cada meta e separa as entradas datadas (texto antes da data é descrição)', () => {
  const metas = METAS(); const { paras, trs } = ler(DOC(), metas);
  assert.deepEqual(R.entradas(paras, trs.a).map(e => [e.data, e.texto]), [['2026-10-03', 'Demora, mas consegue.\nFalta prática.']]);
  assert.deepEqual(R.entradas(paras, trs.b).map(e => [e.data, e.texto]), [['2026-10-02', 'Segue o guia.']]);
  assert.deepEqual(R.entradas(paras, trs.c).map(e => [e.data, e.texto]), [['2026-10-02', 'Traz fichas.']]);
  assert.equal(trs.b.paras.length, 3, '"Agrupador" depois da linha em branco não entra no trecho de "Escovar dentes"');
  assert.equal(R.chipDe(paras, trs.a).nota, 'medio');
});

test('doc → app: igual não muda; novo entra; editado acompanha; apagado sai; chip novo vira nota de hoje', () => {
  const metas = METAS(); const { paras, trs } = ler(DOC(), metas);
  const imp = (m, tab = DOC()) => { const x = ler(tab, metas); return R.importa(m, R.entradas(x.paras, x.trs[m.id]), R.textoTrecho(x.paras, x.trs[m.id]), R.chipDe(x.paras, x.trs[m.id]), '2026-12-19'); };
  assert.equal(imp(metas[0]).mudou, false);
  assert.equal(imp(metas[1]).mudou, false);
  const c = imp(metas[2]); assert.equal(c.mudou, true); assert.deepEqual(c.registros, [{ data: '2026-10-02', texto: 'Traz fichas.', doc: true, por: 'doc' }]);
  void paras; void trs;
  // editado no doc
  const t2 = DOC(); t2.documentTab.body.content[9].paragraph.elements[0].textRun.content = '02/10/26 - Segue o guia impresso.';
  const fixIdx = (tab) => R.paragrafos(tab); fixIdx(t2);
  const ed = imp(metas[1], aba([['NORMAL_TEXT', 'Escovar dentes\t', 'Bom'], ['SUBTITLE', '02/10/26 - Segue o guia impresso.']]));
  assert.deepEqual(ed.registros.map(r => r.texto), ['Segue o guia impresso.']);
  // apagado no doc
  const ap = imp(metas[1], aba([['NORMAL_TEXT', 'Escovar dentes\t', 'Bom'], ['SUBTITLE', 'Objetivo: escovar sozinho.']]));
  assert.deepEqual(ap.registros, []);
  // pendente do app (nd) não some mesmo sem estar no doc
  const m = { ...metas[1], registros: [{ data: '2026-12-19', texto: 'novo', nd: true }] };
  assert.equal(imp(m, aba([['NORMAL_TEXT', 'Escovar dentes\t', 'Bom']])).registros.length, 1);
  // chip mudou no doc
  const ch = imp(metas[0], aba([['NORMAL_TEXT', 'Amarrar sapato\t\t', 'Ótimo'], ['SUBTITLE', '03.10.2026 - Demora, mas consegue.'], ['SUBTITLE', 'Falta prática.']]));
  assert.equal(ch.doc_chip, 'otimo'); assert.deepEqual(ch.notas.pop(), { data: '2026-12-19', nota: 'otimo', doc: 'chip', por: 'doc' });
  // entrada com nota escrita pelo app
  const n = imp({ id: 'a', doc_ancora: 'Amarrar sapato', doc_chip: 'bom', registros: [] }, aba([['NORMAL_TEXT', 'Amarrar sapato\t\t', 'Bom'], ['SUBTITLE', '19.12.2026 - Nota: Bom. Fez sozinho.']]));
  assert.deepEqual(n.notas, [{ data: '2026-12-19', nota: 'bom', doc: true, por: 'doc' }]);
  assert.deepEqual(n.registros, [{ data: '2026-12-19', texto: 'Fez sozinho.', doc: true, por: 'doc' }]);
});

test('app → doc: nota + anotação nova, edição, apagado e chip', () => {
  const metas = METAS(); const tab = DOC(); const { paras, trs } = ler(tab, metas); const opc = R.opcoesChips(tab);
  metas[0].notas.push({ data: '2026-12-19', nota: 'bom', nd: true });
  metas[0].registros.push({ data: '2026-12-19', texto: 'Fez o laço sozinho.', nd: true });
  const rb = metas[1].registros[0]; rb.docAntes = { data: rb.data, texto: rb.texto }; rb.texto = 'Segue o guia e confere no espelho.'; rb.nd = true;
  metas[2].doc_apagar = [{ data: '2026-10-02', texto: 'Traz fichas.' }];
  const ops = []; metas.forEach(m => ops.push(...R.pendencias(m, paras, trs[m.id], R.entradas(paras, trs[m.id]), opc).ops));
  assert.deepEqual(ops.map(o => o.tipo).sort(), ['apagar', 'chip', 'inserir', 'trocar']);
  const chip = ops.find(o => o.tipo === 'chip'); assert.equal(chip.optionId, 'o-bom');
  const reqs = R.pedidos(ops, 't.m'); const txt = aplica(tab, reqs);
  assert.match(txt, /Falta prática\.\n19\.12\.2026 - Nota: Bom\. Fez o laço sozinho\.\n\nEscovar/);
  assert.match(txt, /Objetivo: escovar sozinho\.\n02\.10\.2026 - Segue o guia e confere no espelho\.\n/);
  assert.doesNotMatch(txt, /Traz fichas/);
  assert.ok(reqs.some(r => r.updateDropdownProperties && r.updateDropdownProperties.dropdownId === chip.dropdownId));
  // depois de escrito, nada fica pendente
  metas.forEach(m => R.marcaEnviado(m, ops));
  assert.ok(metas.every(m => (m.registros || []).every(r => !r.nd && !r.docAntes) && (m.notas || []).every(n => !n.nd) && !m.doc_apagar));
  assert.equal(metas[0].doc_chip, 'bom');
});
