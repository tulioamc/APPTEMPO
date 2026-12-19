/* Tarefinhas do mês (Tulio, 19/12/2026): banco de 150 questões, metade Português e metade Matemática,
   montado em cima do que o Rafa mais errou em dezembro. Cada questão tem `hab` (a habilidade que ela avalia):
   o Teste do mês sorteia pela habilidade e troca a palavra/número de um mês para o outro.
   Figuras: emoji nas questões simples; Magnific só para quadrinhos e situações. */
(function () {
  /* ---------- ajudantes (os mesmos formatos de tasks.js) ---------- */
  const ORDEM = 'QWERTYUIOPASDFGHJKLÇZXCVBNMÉ';
  const teclado = (palavras, par, extra) => { const set = new Set((palavras.join('') + par + extra).split('')); return ORDEM.split('').filter(c => set.has(c)).join(''); };
  const H = (hab, lista) => lista.map(pg => Object.assign(pg, { hab }));
  const letra = (palavra, falta, op, fig) => ({ t: 'Complete com a letra que falta', tipo: 'letra', palavra, falta, op, ...(fig ? { fig } : {}) });
  const escreve = (lista, par, extra) => { const tec = teclado(lista.map(x => x[0]), par, extra); return lista.map(([palavra, fig]) => ({ t: 'Veja a figura e escreva', tipo: 'escreve', palavra, fig, teclas: tec })); };
  const vog = ['E', 'I', 'A', 'O', 'U'], mist = k => vog.slice(k % 5).concat(vog.slice(0, k % 5));
  const fim = (lista) => lista.map(([w, fig], k) => letra(w, w.length - 1, mist(k + 1), fig));
  const erro = (lista, k, certa, op) => ({ t: 'Qual palavra está errada?', tipo: 'achaErro', palavras: lista.map(([w, fig]) => ({ w, fig })), erro: k, certa, op });
  const ch = (q, ok, a, b) => ({ t: 'Toque na resposta', tipo: 'choose', itens: [{ q, ok, op: [a, b] }], blocos: true });
  const ouve = (ok, ...op) => ({ t: 'Ouça e toque', tipo: 'hear', itens: [{ ok, op }] });
  const du = v => ({ t: 'Conte e escreva o número', tipo: 'du', itens: [v] });
  const pinta = (v, barras) => ({ t: 'Pinte: cada coluna = 10, cada bolinha = 1', tipo: 'paint', itens: [v], ...(barras ? { barras } : {}) });
  const dita = v => ({ t: 'Ouça e escreva', tipo: 'dictation', itens: [v] });
  const din = v => ({ t: 'Quanto dinheiro tem?', tipo: 'money', itens: [v] });
  const liga = (a, b, extra) => Object.assign({ t: extra.nomes ? 'Ligue o número ao nome' : 'Ligue o desenho ao número', tipo: 'link', itens: [a, b] }, extra);
  const prob = (q, nums, fig, op) => ({ t: 'Problema', tipo: 'problem', q, itens: [nums], ...(fig ? { fig } : {}), ...(op ? { op } : {}) });
  const soma = s => ({ t: 'Some e escreva na ordem certa', tipo: 'sum', itens: [s.split('+').map(Number)] });
  const ex = (palavra, n) => ({ t: 'Leia e escreva o número', tipo: 'extenso', palavra, itens: [n] });
  const ar = (q, ok, ...op) => ({ t: 'Cuidado! Toque no certo', tipo: 'choose', itens: [{ q, ok, op }] });
  const sq = (lista, ...vazias) => ({ t: 'Complete a sequência', tipo: 'seq', itens: [lista], vazias, ...(lista[1] < lista[0] ? { dir: -1 } : {}) });
  const sqe = (lista, ...vazias) => Object.assign(sq(lista, ...vazias), { t: 'Leia e complete em número', escrito: true });

  /* ---------- PORTUGUÊS (75) ---------- */
  const td = H('T e D', [
    letra('TOMADA', 4, ['D', 'T', 'B', 'L', 'N'], '🔌'), letra('TENDA', 3, ['T', 'N', 'D', 'L', 'B'], '⛺'),
    letra('PIRATA', 4, ['D', 'L', 'R', 'T', 'C'], '🏴‍☠️'), letra('BATATA', 2, ['T', 'D', 'C', 'L', 'P'], '🥔'),
    letra('ESPADA', 4, ['T', 'L', 'D', 'N', 'R'], '🗡️'), letra('SALADA', 4, ['N', 'D', 'T', 'L', 'R'], '🥗'),
    letra('MOTO', 2, ['D', 'L', 'R', 'T', 'C'], '🏍️'), letra('DRAGÃO', 0, ['T', 'D', 'B', 'G', 'P'], '🐉'),
    letra('DIAMANTE', 6, ['D', 'N', 'T', 'S', 'L'], '💎'), letra('CAPACETE', 6, ['L', 'T', 'D', 'R', 'S'], '⛑️'),
    letra('MEDALHA', 2, ['T', 'L', 'R', 'D', 'N'], '🏅'), letra('PATINETE', 6, ['D', 'T', 'L', 'N', 'R'], '🛴'),
    letra('CADEADO', 5, ['T', 'L', 'R', 'N', 'D'], '🔒'), letra('TENDA', 0, ['D', 'T', 'P', 'B', 'L'], '⛺')
  ].concat(escreve([['FOTO', '📷'], ['BOTA', '👢'], ['PANDA', '🐼'], ['PEDRA', '🪨'], ['TIGRE', '🐯'], ['TOMADA', '🔌'], ['RODA', '🛞'], ['DOCE', '🍬']], 'TD', 'LB')));
  const ei = H('E ou I no fim', fim([['CHAVE', '🔑'], ['NEVE', '❄️'], ['PONTE', '🌉'], ['SABONETE', '🧼'], ['ALFACE', '🥬'], ['LEQUE', '🪭'], ['KIWI', '🥝'], ['MOCHILA', '🎒'], ['BALEIA', '🐋'], ['ABELHA', '🐝']])
    .concat(escreve([['CHAVE', '🔑'], ['PONTE', '🌉'], ['SETE', '7️⃣'], ['ESCOVA', '🪥'], ['NOVE', '9️⃣']], 'EI', 'A')));
  const cg = H('C e G', [
    letra('FOCA', 2, ['G', 'C', 'T', 'R', 'P'], '🦭'), letra('CADEIRA', 0, ['G', 'Q', 'C', 'T', 'P'], '🪑'),
    letra('GORILA', 0, ['C', 'G', 'B', 'D', 'Q'], '🦍'), letra('PIPOCA', 4, ['G', 'Q', 'T', 'C', 'S'], '🍿'),
    letra('MANGA', 3, ['C', 'Q', 'G', 'D', 'B'], '🥭'), letra('CAMELO', 0, ['G', 'C', 'Q', 'P', 'M'], '🐫')
  ].concat(escreve([['COCO', '🥥'], ['GOLFINHO', '🐬'], ['MAGO', '🧙'], ['CAMA', '🛏️']], 'CG', 'T')));
  const mfim = H('M no fim', [
    letra('PUDIM', 4, ['N', 'M', 'S', 'R', 'L'], '🍮'), letra('NUVEM', 4, ['M', 'N', 'S', 'L', 'R'], '☁️'), letra('TREM', 3, ['S', 'N', 'M', 'R', 'L'], '🚆')
  ].concat(escreve([['PUDIM', '🍮'], ['NUVEM', '☁️'], ['TREM', '🚆']], 'MN', 'S')));
  const bp = H('B e P', [letra('BALÃO', 0, ['P', 'B', 'D', 'M', 'V'], '🎈'), letra('PIZZA', 0, ['B', 'D', 'P', 'M', 'T'], '🍕'), letra('BORBOLETA', 0, ['P', 'M', 'B', 'D', 'V'], '🦋'), letra('PINGUIM', 0, ['B', 'P', 'Q', 'D', 'M'], '🐧')]);
  const fv = H('F e V', [letra('VULCÃO', 0, ['F', 'V', 'B', 'P', 'T'], '🌋'), letra('FLOR', 0, ['V', 'T', 'F', 'P', 'B'], '🌸'), letra('VIOLÃO', 0, ['F', 'B', 'V', 'P', 'M'], '🎸'), letra('FADA', 0, ['V', 'P', 'B', 'F', 'T'], '🧚')]);
  const jx = H('J e X', [letra('JOANINHA', 0, ['X', 'J', 'G', 'C', 'Z'], '🐞'), letra('XÍCARA', 0, ['J', 'C', 'X', 'S', 'Z'], '☕'), letra('XADREZ', 0, ['J', 'S', 'C', 'X', 'Z'], '♟️'), letra('JUDÔ', 0, ['X', 'J', 'G', 'C', 'Z'], '🥋')]);
  const achar = H('Achar o erro', [
    erro([['CHAVI', '🔑'], ['GATO', '🐱'], ['LUA', '🌙']], 0, 'CHAVE', ['I', 'E', 'A', 'O', 'U']),
    erro([['BOTA', '👢'], ['MODO', '🏍️'], ['SOL', '☀️']], 1, 'MOTO', ['D', 'T', 'L', 'N', 'P']),
    erro([['PANDA', '🐼'], ['FOGA', '🦭'], ['UVA', '🍇']], 1, 'FOCA', ['G', 'C', 'R', 'T', 'P']),
    erro([['TREN', '🚆'], ['CASA', '🏠'], ['BOLO', '🎂']], 0, 'TREM', ['N', 'M', 'S', 'R', 'L']),
    erro([['PIPOCA', '🍿'], ['CADEIRE', '🪑'], ['DADO', '🎲']], 1, 'CADEIRA', ['E', 'A', 'I', 'O', 'U']),
    erro([['ESPATA', '🗡️'], ['PEIXE', '🐟'], ['VACA', '🐄']], 0, 'ESPADA', ['T', 'D', 'B', 'L', 'N']),
    erro([['MALA', '🧳'], ['NEVI', '❄️'], ['DOCE', '🍬']], 1, 'NEVE', ['I', 'A', 'E', 'O', 'U']),
    erro([['FOCA', '🦭'], ['BALEIA', '🐋'], ['DIGRE', '🐯']], 2, 'TIGRE', ['D', 'T', 'P', 'B', 'L']),
    erro([['GAMA', '🛏️'], ['PONTE', '🌉'], ['FADA', '🧚']], 0, 'CAMA', ['G', 'C', 'Q', 'R', 'M']),
    erro([['SABONETI', '🧼'], ['BALÃO', '🎈'], ['MOCHILA', '🎒']], 0, 'SABONETE', ['A', 'E', 'I', 'O', 'U'])
  ]);

  /* ---------- MATEMÁTICA (75) ---------- */
  const dezTe = H('13 a 19 × 30 a 90', [
    du(15), du(50), du(18), du(40), pinta(16, 9), pinta(70, 9), pinta(19, 9),
    ch('Qual é o dezessete?', 17, 70, 17), ch('Qual tem 4 dezenas?', 40, 14, 40), ch('Qual é o cinquenta?', 50, 50, 15), ch('Qual tem 9 unidades?', 19, 90, 19),
    ouve(13, 30, 13, 3, 31), ouve(80, 18, 80, 8, 81), ouve(16, 60, 16, 61, 6),
    dita(17), dita(30), dita(90), liga([15, 50, 18], [50, 18, 15], { nomes: true }), din(19), din(60)
  ]);
  const doze = H('12, 20 e 21', [
    du(21), du(12), du(20), pinta(21), pinta(12),
    ch('Qual tem 1 dezena?', 12, 21, 12), ch('Qual é o vinte?', 20, 20, 12), ch('Qual tem 1 unidade?', 21, 12, 21),
    ouve(21, 12, 20, 21, 2), ouve(12, 21, 12, 20, 22), ouve(20, 21, 2, 20, 12),
    dita(21), dita(12), din(21), liga([20, 21, 12], [12, 20, 21], { desenho: true })
  ]);
  /* em 7 de 9 problemas ele montou × ou ÷ no lugar de +: aqui metade é de juntar e metade de tirar */
  const conta = H('Escolher a conta', [
    prob('Bluey tem 4 balões e ganhou mais 3. Quantos balões ela tem agora?', [4, 3], ['bluey-danca']),
    prob('Sonic tinha 8 anéis e perdeu 3. Quantos anéis sobraram?', [8, 3], ['sonic-2'], '−'),
    prob('Rex achou 12 dinossauros de brinquedo e Woody achou 6. Quantos eles acharam juntos?', [12, 6], ['toy-story-rex-1', 'toy-story-woody-1']),
    prob('Bob fez 17 hambúrgueres e vendeu 5. Quantos hambúrgueres sobraram?', [17, 5], ['bob-06'], '−'),
    prob('Patrick comeu 5 sorvetes de manhã e 4 de tarde. Quantos sorvetes ele comeu?', [5, 4], ['patrick-03']),
    prob('Tails tinha 19 parafusos e usou 7 no avião. Quantos parafusos sobraram?', [19, 7], ['tails-3'], '−'),
    prob('Knuckles guardou 21 esmeraldas e depois guardou mais 15. Quantas esmeraldas ele guardou?', [21, 15], ['knuckles-2']),
    prob('Jessie tinha 26 ferraduras e deu 13 para o Woody. Quantas ficaram com ela?', [26, 13], ['toy-story-jessie-1'], '−'),
    prob('Darwin tem 8 peixinhos e Gumball tem 7. Quantos peixinhos eles têm juntos?', [8, 7], ['darwin-04']),
    prob('Homem-Cão tinha 35 ossos e enterrou 21. Quantos ossos ele ainda tem?', [35, 21], ['dogman-1'], '−'),
    prob('Luigi pegou 30 moedas e Mario pegou 14. Quantas moedas eles pegaram juntos?', [30, 14], ['luigi', 'mario-1']),
    prob('Shadow tinha 14 anéis e Amy pegou 4. Quantos anéis ficaram com o Shadow?', [14, 4], ['shadow-2', 'amy'], '−')
  ]);
  const ordem = H('Soma na ordem certa', ['31+15', '42+26', '53+14', '61+28', '17+25', '36+28', '47+16', '124+132', '213+354', '405+163'].map(soma));
  const extenso = H('Por extenso', [
    ex('Dezenove', 19), ex('Noventa', 90), ex('Quarenta e um', 41), ex('Catorze', 14), ex('Setenta', 70), ex('Dezessete', 17),
    ar('Qual é o dezenove?', 19, 109, 19, 90), ar('Qual é o setenta e um?', 71, 17, 701, 71)
  ]);
  const dez = H('De 10 em 10', [sq([40, 50, 60, 70, 80], 3), sqe([60, 70, 80, 90], 1), sq([20, 30, 40, 50, 60, 70], 4, 5), sq([80, 70, 60, 50], 1, 2), sq([37, 47, 57, 67, 77], 3)]);
  const umEmUm = H('Contar de 1 em 1', [sq([13, 14, 15, 16, 17], 2), sq([59, 60, 61, 62], 1), sq([28, 29, 30, 31, 32], 2, 3), sq([62, 63, 64, 65], 2), sq([18, 19, 20, 21], 2)]);

  const POR = [].concat(td, ei, cg, mfim, bp, fv, jx, achar), MAT = [].concat(dezTe, doze, conta, ordem, extenso, dez, umEmUm);
  window.BANCO_MES = { por: POR, mat: MAT };

  /* 3 tarefinhas de 25 por matéria: cada habilidade é repartida entre as três (uma questão para cada, em rodízio),
     e dentro da tarefinha as questões da mesma habilidade ficam juntas (o teclado do "escreva" é o mesmo). */
  const reparte = lista => { const por = {}; lista.forEach(pg => (por[pg.hab] = por[pg.hab] || []).push(pg)); const out = [[], [], []]; let k = 0;
    Object.values(por).forEach(g => g.forEach(pg => out[k++ % 3].push(pg))); return out; };
  const [p1, p2, p3] = reparte(POR), [m1, m2, m3] = reparte(MAT);
  const T = (id, nome, sub, paginas) => ({ id, grupo: 'Tarefinhas de dezembro', nome, sub, paginas });
  const mat = MATERIAS.find(m => m.id === 'mat'), por = MATERIAS.find(m => m.id === 'por');
  mat.tarefas.push(T('dez26m1', 'Tarefinha 1', '13 × 30, 12/20/21, escolher a conta e mais', m1), T('dez26m2', 'Tarefinha 2', '13 × 30, 12/20/21, escolher a conta e mais', m2), T('dez26m3', 'Tarefinha 3', '13 × 30, 12/20/21, escolher a conta e mais', m3));
  por.tarefas.push(T('dez26p1', 'Tarefinha 1', 'T e D, E ou I no fim, C e G e mais', p1), T('dez26p2', 'Tarefinha 2', 'T e D, E ou I no fim, C e G e mais', p2), T('dez26p3', 'Tarefinha 3', 'T e D, E ou I no fim, C e G e mais', p3));
  const tema = (ids) => ({ nome: 'Tarefinhas de dezembro', icone: '⭐', sub: 'Feitas em cima do que ele mais errou no mês', subs: [{ nome: '', ids }] });
  TEMAS.mat.unshift(tema(['dez26m1', 'dez26m2', 'dez26m3']));
  TEMAS.por.unshift(tema(['dez26p1', 'dez26p2', 'dez26p3']));
})();
