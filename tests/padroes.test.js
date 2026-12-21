// Padrões de erro do Rafa (aulas/padroes.js): o mesmo cálculo no Aulinhas e no Tempo. Exemplos tirados dos erros reais de dezembro.
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');
const { PadroesErro: P } = load(['aulas/padroes.js'], ['PadroesErro']);
const q = (tipo, palavra, erros, dia = '2026-12-19') => ({ pg: { tipo, palavra }, dia, erros: erros.map(([e, v]) => ({ e, v })) });
const ITENS = [
  q('escreve', 'PANDA', [['PANDA', 'PANTA']]), q('escreve', 'DENTE', [['DENTE', 'DENDE'], ['DENTE', 'DENTI']]), q('letra', 'DIAMANTE', [['DIAMANTE', 'DIAMANDE']]),
  q('letra', 'TIA', [['TIA', 'DIA']]), q('letra', 'TUDO', [['TUDO', 'DUDO']]), q('letra', 'PONTE', [['PONTE', 'PONTI']]),
  q('escreve', 'FOTO', [['FOTO', 'CAMERA'], ['FOTO', 'CA']]), q('escreve', 'RODA', [['RODA', 'BINEL'], ['RODA', 'ROTA']]), q('escreve', 'PONTE', [['PONTE', 'OOOOOOO']]),
  q('escreve', 'TREM', [['TREM', 'TREN']]), q('escreve', 'NUVEM', [['NUVEM', 'NUVEN']]),
  q('dictation', null, [[17, '77'], [17, '67'], [17, '07'], [17, '70']]), q('extenso', null, [[19, '69'], [19, '99']]), q('choose', null, [[19, 109], [71, 701], [19, 90], [13, 30]]),
  q('choose', null, [[12, 21], [21, 12]]), q('trace', null, [['traço do 5', 'saiu da linha']])
];
test('acha os padrões com o nome da pedagogia', () => {
  const ps = P.analisa(ITENS), id = Object.fromEntries(ps.map(p => [p.id, p]));
  assert.equal(id['nd-nt'].n, 3);                       // PANTA, DENDE, DIAMANDE
  assert.match(id['nd-nt'].direcao, /dois sentidos/);   // T→D e D→T
  assert.equal(id['surda-sonora'].n, 3);                // DIA, DUDO, ROTA
  assert.equal(id['e-i-fim'].n, 2);
  assert.equal(id['m-n-fim'].n, 2);
  assert.equal(id['outra-palavra'].n, 2);               // CAMERA, BINEL (CA é curto demais)
  assert.equal(id['teen-dezena'].n, 5);                 // 77, 67, 07, 69, 99
  assert.equal(id['teen-enta'].n, 3);                   // 70, 90, 30
  assert.equal(id['como-fala'].n, 2);                   // 109, 701
  assert.equal(id['inverte'].n, 2);
  assert.ok(!id['tecla'], 'uma tecla repetida só não vira padrão');
  assert.ok(ps.every(p => p.n >= 2));
});
test('outra palavra para a figura e tecla repetida', () => {
  assert.equal(P.outraPalavra('FOTO', 'CAMERA'), true);
  assert.equal(P.outraPalavra('TOMATE', 'MACA'), true);
  assert.equal(P.outraPalavra('DENTE', 'DENDE'), false);
  assert.equal(P.outraPalavra('PUDIM', 'PUTIN'), false);
  assert.equal(P.outraPalavra('DOCE', 'TOCI'), false);
  assert.equal(P.outraPalavra('PONTE', 'OOOOOOO'), false);
  assert.equal(P.repetida('OOOOOOO'), true);
});
test('contexto genérico só na escrita livre', () => {
  const ps = P.analisa([q('letra', 'TIA', [['TIA', 'DIA']]), q('letra', 'TIA', [['TIA', 'DIA']]), q('letra', 'TUDO', [['TUDO', 'DUDO']])]);
  assert.ok(!ps.some(p => p.id.startsWith('ctx-')));
  const ps2 = P.analisa([q('escreve', 'TOMADA', [['TOMADA', 'TOMATA']]), q('escreve', 'SALADA', [['SALADA', 'SALATA']]), q('escreve', 'ESPADA', [['ESPADA', 'ESPATA']]), q('escreve', 'DOCE', [['DOCE', 'TOCE']])]);
  const c = ps2.find(p => p.id.startsWith('ctx-')); assert.ok(c); assert.equal(c.nome, 'Trocas surdas/sonoras depois do A'); assert.equal(c.n, 3);
});
test('GU e QU: esqueceu o U e pôs U onde não precisa (21/12)', () => {
  const ps = P.analisa([q('pedaco', 'GUITARRA', [['GUITARRA', 'GITARRA']]), q('achaErro', 'QUEIJO', [['QUEIJO', 'QEIJO']]), q('escreve', 'FOGUETE', [['FOGUETE', 'FOGETE']]),
    q('pedaco', 'GELO', [['GELO', 'GUELO']]), q('pedaco', 'GIRAFA', [['GIRAFA', 'GUIRAFA']]), q('escreve', 'GATO', [['GATO', 'GAT']])]);
  const id = Object.fromEntries(ps.map(p => [p.id, p]));
  assert.equal(id['gu-qu'].n, 3);
  assert.equal(id['gu-sobra'].n, 2);
  assert.equal(P.semU('AGUA', 'AGA'), false);   // GU antes de A não é a regra do U mudo
  assert.match(id['gu-qu'].termo, /Morais/);
});
