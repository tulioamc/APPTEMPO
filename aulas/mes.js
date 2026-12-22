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
  /* E ou I no fim (Tulio, 19/12): a troca dele é só E com I, então a escolha é só entre E e I (antes vinham A, O e U de distração) */
  const fim = (lista) => lista.map(([w, fig], k) => letra(w, w.length - 1, k % 2 ? ['I', 'E'] : ['E', 'I'], fig));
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
  /* várias lacunas na mesma palavra (Tulio, 19/12): TENDA treina o T e o D juntos; nunca mais de 3 lacunas, para ele ainda reconhecer a palavra */
  const td = H('T e D', [
    letra('TOMADA', [0, 4], ['D', 'T', 'B', 'L', 'N'], '🔌'), letra('TENDA', [0, 3], ['T', 'N', 'D', 'L', 'B'], '⛺'),
    letra('PIRATA', [0, 4], ['B', 'T', 'P', 'D', 'L'], '🏴‍☠️'), letra('BATATA', [2, 4], ['T', 'D', 'C', 'L', 'P'], '🥔'),
    letra('ESPADA', [2, 4], ['B', 'P', 'D', 'T', 'L'], '🗡️'), letra('SALADA', 4, ['N', 'D', 'T', 'L', 'R'], '🥗'),
    letra('MOTO', 2, ['D', 'L', 'R', 'T', 'C'], '🏍️'), letra('DRAGÃO', 0, ['T', 'D', 'B', 'G', 'P'], '🐉'),
    letra('DIAMANTE', [0, 6, 7], ['T', 'D', 'E', 'I', 'N'], '💎'), letra('CAPACETE', [6, 7], ['D', 'T', 'E', 'I', 'A'], '⛑️'),
    letra('MEDALHA', 2, ['T', 'L', 'R', 'D', 'N'], '🏅'), letra('PATINETE', [2, 6], ['D', 'T', 'L', 'N', 'R'], '🛴'),
    letra('CADEADO', [2, 5], ['T', 'L', 'R', 'N', 'D'], '🔒'), letra('PATO', [0, 2], ['B', 'P', 'T', 'D', 'L'], '🦆')
  ].concat(escreve([['DADO', '🎲'], ['BOTA', '👢'], ['PANDA', '🐼'], ['PEDRA', '🪨'], ['TIGRE', '🐯'], ['TOMADA', '🔌'], ['PATO', '🦆'], ['DOCE', '🍬']], 'TD', 'LB'))
    /* palavras novas de T e D (Tulio, 20/12: é a troca que ele mais erra) */
    .concat([letra('DEDO', [0, 2], ['T', 'D', 'B', 'L', 'N'], '☝️'), letra('TAMBOR', 0, ['D', 'T', 'B', 'P', 'L'], '🥁'), letra('DINOSSAURO', 0, ['T', 'D', 'B', 'P', 'N'], '🦕'),
      letra('TESOURA', 0, ['D', 'T', 'P', 'C', 'L'], '✂️'), letra('TARTARUGA', [0, 3], ['D', 'T', 'R', 'L', 'N'], '🐢'), letra('TUBARÃO', 0, ['D', 'T', 'B', 'P', 'C'], '🦈'),
      letra('TORTA', [0, 3], ['D', 'T', 'L', 'R', 'P'], '🥧'), letra('TELEFONE', 0, ['D', 'T', 'L', 'P', 'B'], '☎️'), letra('DINHEIRO', 0, ['T', 'D', 'B', 'P', 'N'], '💰'), letra('ESTRELA', 2, ['D', 'T', 'R', 'L', 'N'], '⭐')])
    .concat(escreve([['DEDO', '☝️'], ['TORTA', '🥧'], ['TAMBOR', '🥁'], ['DINOSSAURO', '🦕'], ['TESOURA', '✂️'], ['TELEFONE', '☎️']], 'TD', 'LB')));
  /* FOTO (📷) e RODA (🛞) saíram do "Veja a figura e escreva" (Tulio, 21/12): ele escrevia CAMERA e PNEU, outra palavra certa para o desenho.
     E agora, se ele escrever outro nome para a figura, o app não conta erro: a voz diz a palavra certa (padroes.js, outraPalavra). */
  /* D e T depois do N (Tulio, 21/12): é onde a troca dele se concentra (DENTE → DENDE, PANDA → PANTA, DIAMANTE → DIAMANDE).
     Nas trocas surdas/sonoras da pedagogia (Zorzi), este é um lugar só: depois do N a voz já vibra e o T e o D soam parecidos. */
  const ndt = (w, k, fig, j) => letra(w, k, [['T', 'D', 'N', 'L', 'R'], ['D', 'L', 'T', 'N', 'B'], ['N', 'T', 'R', 'D', 'L']][j % 3], fig);
  const ndnt = H('D e T depois do N', [['PANDA', 3, '🐼'], ['MUNDO', 3, '🌎'], ['VENTO', 3, '🌬️'], ['SANTO', 3, '😇'], ['DENTE', 3, '🦷'], ['ONDA', 2, '🌊'], ['PONTE', 3, '🌉'],
    ['LINDO', 3, '🌼'], ['GRANDE', 4, '🐘'], ['ELEFANTE', 6, '🐘'], ['MONTANHA', 3, '🏔️'], ['GIGANTE', 5, '🧌'], ['LENTO', 3, '🐌'], ['BANDEIRA', 3, '🚩'], ['PINTOR', 3, '🎨'], ['DIAMANTE', 6, '💎']].map(([w, k, fig], j) => ndt(w, k, fig, j))
    .concat([erro([['PANTA', '🐼'], ['SOL', '☀️'], ['UVA', '🍇']], 0, 'PANDA', ['T', 'D', 'N', 'L', 'B']), erro([['GATO', '🐱'], ['DENDE', '🦷'], ['LUA', '🌙']], 1, 'DENTE', ['D', 'T', 'N', 'L', 'R']),
      erro([['MALA', '🧳'], ['CASA', '🏠'], ['VENDO', '🌬️']], 2, 'VENTO', ['D', 'T', 'N', 'L', 'R']), erro([['ONTA', '🌊'], ['BOLO', '🎂'], ['OVO', '🥚']], 0, 'ONDA', ['T', 'D', 'N', 'L', 'B']),
      erro([['FOCA', '🦭'], ['ELEFANDE', '🐘'], ['PATO', '🦆']], 1, 'ELEFANTE', ['D', 'T', 'N', 'L', 'R'])])
    .concat(escreve([['PANDA', '🐼'], ['ONDA', '🌊'], ['DENTE', '🦷'], ['ELEFANTE', '🐘'], ['BANDEIRA', '🚩']], 'TD', 'NL')));
  const ei = H('E ou I no fim', fim([['CHAVE', '🔑'], ['NEVE', '❄️']]).concat([letra('PONTE', [3, 4], ['D', 'T', 'E', 'I', 'A'], '🌉'), letra('SABONETE', [6, 7], ['E', 'D', 'I', 'T', 'A'], '🧼')]).concat(fim([ ['ALFACE', '🥬'], ['LEQUE', '🪭'], ['LEITE', '🥛'], ['DENTE', '🦷'], ['TOMATE', '🍅']])) /* MOCHILA, BALEIA e ABELHA terminam em A e saíram (Tulio, 19/12) */
    /* palavras novas (Tulio, 20/12): o erro dele é o E com som de I no fim. KIWI saiu: palavra que termina em I ele nunca troca */
    .concat(fim([['GENTE', '👨‍👩‍👧'], ['PENTE', '🪮'], ['MONTE', '⛰️'], ['QUENTE', '🥵'], ['NOME', '🏷️'], ['FOME', '🍽️'], ['CARNE', '🥩'], ['PACOTE', '📦'], ['CHICLETE', '🫧'], ['CIDADE', '🏙️'], ['CHOCOLATE', '🍫'], ['SORVETE', '🍦']]))
    .concat(escreve([['CARNE', '🥩'], ['MONTE', '⛰️'], ['CIDADE', '🏙️'], ['PACOTE', '📦'], ['QUENTE', '🥵'], ['CHICLETE', '🫧']], 'EI', 'A'))
    .concat(escreve([['CHAVE', '🔑'], ['PONTE', '🌉'], ['SETE', '7️⃣'], ['PENTE', '🪮'], ['NOVE', '9️⃣']], 'EI', 'A')));
  const cg = H('C e G', [
    letra('FOCA', 2, ['G', 'C', 'T', 'R', 'P'], '🦭'), letra('CADEIRA', [0, 2], ['G', 'C', 'D', 'T', 'Q'], '🪑'),
    letra('GORILA', 0, ['C', 'G', 'B', 'D', 'Q'], '🦍'), letra('PIPOCA', [0, 2, 4], ['B', 'G', 'P', 'C', 'Q'], '🍿'),
    letra('MANGA', 3, ['C', 'Q', 'G', 'D', 'B'], '🥭'), letra('CAMELO', 0, ['G', 'C', 'Q', 'P', 'M'], '🐫')
  ].concat(escreve([['COCO', '🥥'], ['GOLFINHO', '🐬'], ['MAGO', '🧙'], ['CAMA', '🛏️']], 'CG', 'T')));
  const mfim = H('M no fim', [
    letra('PUDIM', [2, 4], ['N', 'T', 'M', 'D', 'L'], '🍮'), letra('NUVEM', 4, ['M', 'N', 'S', 'L', 'R'], '☁️'), letra('TREM', 3, ['S', 'N', 'M', 'R', 'L'], '🚆')
  ].concat(escreve([['PUDIM', '🍮'], ['NUVEM', '☁️'], ['TREM', '🚆']], 'MN', 'S'))
    /* palavras novas (Tulio, 20/12) */
    .concat(['JARDIM:🌷', 'BATOM:💄', 'CAPIM:🌾', 'ATUM:🐟', 'HOMEM:👨', 'VIAGEM:✈️', 'SOM:🔊', 'FIM:🔚'].map((x, k) => { const [w, fig] = x.split(':'); return letra(w, w.length - 1, k % 2 ? ['N', 'M', 'S', 'L', 'R'] : ['M', 'S', 'N', 'R', 'L'], fig); }))
    .concat(escreve([['JARDIM', '🌷'], ['BATOM', '💄'], ['ATUM', '🐟'], ['HOMEM', '👨'], ['VIAGEM', '✈️']], 'MN', 'S')));
  const bp = H('B e P', [letra('BALÃO', 0, ['P', 'B', 'D', 'M', 'V'], '🎈'), letra('PIZZA', 0, ['B', 'D', 'P', 'M', 'T'], '🍕'), letra('BORBOLETA', 0, ['P', 'M', 'B', 'D', 'V'], '🦋'), letra('PINGUIM', 0, ['B', 'P', 'Q', 'D', 'M'], '🐧')]);
  const fv = H('F e V', [letra('VULCÃO', 0, ['F', 'V', 'B', 'P', 'T'], '🌋'), letra('FLOR', 0, ['V', 'T', 'F', 'P', 'B'], '🌸'), letra('VIOLÃO', 0, ['F', 'B', 'V', 'P', 'M'], '🎸'), letra('FADA', 0, ['V', 'P', 'B', 'F', 'T'], '🧚')]);
  const jx = H('J e X', [letra('JOANINHA', 0, ['X', 'J', 'G', 'C', 'Z'], '🐞'), letra('XÍCARA', 0, ['J', 'C', 'X', 'S', 'Z'], '☕'), letra('XADREZ', 0, ['J', 'S', 'C', 'X', 'Z'], '♟️'), letra('JUDÔ', 0, ['X', 'J', 'G', 'C', 'Z'], '🥋')]);
  /* GU e QU (Tulio, 21/12): ele esquece o U. O G antes de E e I soa J (GELO, GIRAFA); para soar GUE e GUI, vai o U (GUITARRA, FOGUETE).
     O Q vem sempre com U (QUEIJO). Questões "G ou GU?": a lacuna vale um pedaço da palavra e a regra fica escrita embaixo; ouvir decide.
     Achar o erro: a palavra vem sem o U; ele toca no G (ou no Q) e troca pelo pedaço certo (GU, QU). */
  const ped = (palavra, ini, ok, fig, k) => { const q = /^[QC]/.test(ok), op = q ? ['QU', 'Q', 'C'] : ['G', 'GU'];
    return { t: q ? 'Q ou QU?' : 'G ou GU?', tipo: 'pedaco', palavra, ini, ok, op: op.slice(k % op.length).concat(op.slice(0, k % op.length)), regra: q ? 'q' : 'g', fig }; };
  const erroU = (lista, k, certa) => Object.assign(erro(lista, k, certa, /Q/.test(certa) ? ['Q', 'QU', 'C', 'G'] : ['G', 'J', 'GU', 'C']), { pedacos: true });
  const gu = H('GU e QU', [['GUITARRA', 0, 'GU', '🎸'], ['GELO', 0, 'G', '🧊'], ['QUEIJO', 0, 'QU', '🧀'], ['FOGUETE', 2, 'GU', '🚀'], ['GIRAFA', 0, 'G', '🦒'],
    ['ESQUILO', 2, 'QU', '🐿️'], ['PREGUIÇA', 3, 'GU', '🦥'], ['MÁGICO', 2, 'G', '🪄'], ['MOSQUITO', 3, 'QU', '🦟'], ['ÁGUIA', 1, 'GU', '🦅'], ['GIRASSOL', 0, 'G', '🌻'],
    ['PERIQUITO', 4, 'QU', '🦜'], ['FOGUEIRA', 2, 'GU', '🔥'], ['TIGELA', 2, 'G', '🥣'], ['RAQUETE', 2, 'QU', '🎾'], ['CARANGUEJO', 5, 'GU', '🦀'], ['GATO', 0, 'G', '🐱'],
    ['ETIQUETA', 3, 'QU', '🏷️'], ['HAMBÚRGUER', 6, 'GU', '🍔'], ['CAVALO', 0, 'C', '🐴']].map(([w, i, ok, fig], k) => ped(w, i, ok, fig, k))
    .concat([erroU([['GITARRA', '🎸'], ['GATO', '🐱'], ['LUA', '🌙']], 0, 'GUITARRA'), erroU([['GELO', '🧊'], ['QEIJO', '🧀'], ['BOLO', '🎂']], 1, 'QUEIJO'),
      erroU([['GIRAFA', '🦒'], ['SOL', '☀️'], ['FOGETE', '🚀']], 2, 'FOGUETE'), erroU([['ESQILO', '🐿️'], ['CASA', '🏠'], ['GELO', '🧊']], 0, 'ESQUILO'),
      erroU([['UVA', '🍇'], ['PREGIÇA', '🦥'], ['GIRASSOL', '🌻']], 1, 'PREGUIÇA'), erroU([['MÁGICO', '🪄'], ['PATO', '🦆'], ['MOSQITO', '🦟']], 2, 'MOSQUITO')])
    .concat(escreve([['GUITARRA', '🎸'], ['QUEIJO', '🧀'], ['GELO', '🧊'], ['FOGUETE', '🚀'], ['ESQUILO', '🐿️'], ['GIRAFA', '🦒']], 'GQU', 'C')));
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
    erro([['SABONETI', '🧼'], ['BALÃO', '🎈'], ['MOCHILA', '🎒']], 0, 'SABONETE', ['A', 'E', 'I', 'O', 'U']),
    /* E com som de I no fim (Tulio, 20/12): só E e I para escolher */
    erro([['GENTI', '👨‍👩‍👧'], ['BOLA', '⚽'], ['SAPO', '🐸']], 0, 'GENTE', ['I', 'E']),
    erro([['UVA', '🍇'], ['CARNI', '🥩'], ['LUA', '🌙']], 1, 'CARNE', ['E', 'I']),
    erro([['PENTE', '🪮'], ['GATO', '🐱'], ['MONTI', '⛰️']], 2, 'MONTE', ['I', 'E']),
    erro([['PACOTI', '📦'], ['CASA', '🏠'], ['DENTE', '🦷']], 0, 'PACOTE', ['E', 'I']),
    erro([['FOCA', '🦭'], ['CHICLETI', '🫧'], ['LEITE', '🥛']], 1, 'CHICLETE', ['I', 'E']),
    erro([['CIDADI', '🏙️'], ['PONTE', '🌉'], ['OVO', '🥚']], 0, 'CIDADE', ['E', 'I']),
    erro([['NOME', '🏷️'], ['PATO', '🦆'], ['QUENTI', '🥵']], 2, 'QUENTE', ['I', 'E']),
    erro([['FOMI', '🍽️'], ['CARNE', '🥩'], ['MALA', '🧳']], 0, 'FOME', ['E', 'I']),
    erro([['SORVETE', '🍦'], ['CHOCOLATI', '🍫'], ['BOLO', '🎂']], 1, 'CHOCOLATE', ['I', 'E']),
    /* T e D com palavras novas */
    erro([['TEDO', '☝️'], ['SOL', '☀️'], ['UVA', '🍇']], 0, 'DEDO', ['T', 'D', 'B', 'L', 'N']),
    erro([['GATO', '🐱'], ['DESOURA', '✂️'], ['LUA', '🌙']], 1, 'TESOURA', ['D', 'T', 'P', 'C', 'L']),
    erro([['MALA', '🧳'], ['CASA', '🏠'], ['DORTA', '🥧']], 2, 'TORTA', ['D', 'T', 'L', 'R', 'P']),
    erro([['TINOSSAURO', '🦕'], ['BOLO', '🎂'], ['OVO', '🥚']], 0, 'DINOSSAURO', ['T', 'D', 'B', 'P', 'N'])
  ]);

  /* ---------- MATEMÁTICA (75) ---------- */
  const dezTe = H('13 a 19 × 30 a 90', [
    du(15), du(50), du(18), du(40), pinta(16, 9), pinta(70, 9), pinta(19, 9),
    ch('Qual é o dezessete?', 17, 70, 17), ch('Qual tem 4 dezenas?', 40, 14, 40), ch('Qual é o cinquenta?', 50, 50, 15), ch('Qual tem 9 unidades?', 19, 90, 19),
    ouve(13, 30, 13, 3, 31), ouve(80, 18, 80, 8, 81), ouve(16, 60, 16, 61, 6),
    dita(17), dita(30), dita(90), du(14), ch('Qual é o sessenta?', 60, 16, 60), dita(19), liga([15, 50, 18], [50, 18, 15], { nomes: true }), din(19), din(60)
  ]);
  /* 13 a 19 com a palavra partida (Tulio, 21/12): no 17 e no 19 ele acerta a unidade e erra a dezena (77, 67, 07, 79, 89).
     Na transcodificação numérica é um erro léxico: o "dez" do começo não vira o 1 da frente. Aqui a palavra vem partida: DEZ + SETE = 17. */
  const dezU = (palavra, n) => Object.assign(ex(palavra, n), { t: 'O DEZ do começo é o 1. Escreva o número' });
  const dezMais = H('DEZ + unidade (13 a 19)', [
    dezU('DEZ + SETE', 17), dezU('DEZ + NOVE', 19), dezU('DEZ + SEIS', 16), dezU('DEZ + OITO', 18), dezU('DEZ + TRÊS', 13), dezU('DEZ + QUATRO', 14),
    /* opções (Tulio, 22/12): o certo, o invertido, a unidade repetida e o "10 + unidade" (107), para ver se ele confunde com qualquer um deles */
    ...[[17, 'SETE'], [19, 'NOVE'], [18, 'OITO'], [16, 'SEIS'], [13, 'TRÊS'], [14, 'QUATRO']].map(([n, u], k) => { const d = n % 10, op = [n, d * 10 + 1, d * 11, 100 + d];
      return ar(`DEZ + ${u} é...`, n, ...op.slice(k % 4).concat(op.slice(0, k % 4))); }),
    ex('Dezessete', 17), ex('Dezenove', 19), ex('Dezoito', 18), dita(17), dita(19)
  ]);
  const doze = H('12, 20 e 21', [
    du(21), du(12), du(20), pinta(21), pinta(12),
    ch('Qual tem 1 dezena?', 12, 21, 12), ch('Qual é o vinte?', 20, 20, 12), ch('Qual tem 1 unidade?', 21, 12, 21),
    ouve(21, 12, 20, 21, 2), ouve(12, 21, 12, 20, 22), ouve(20, 21, 2, 20, 12),
    dita(21), dita(12), dita(20), ch('Qual é o doze?', 12, 21, 12), din(21), liga([20, 21, 12], [12, 20, 21], { desenho: true })
  ]);
  /* em 7 de 9 problemas ele montou × ou ÷ no lugar de +: 2 de juntar e 2 de tirar.
     Só 4 porque montar a conta leva o dobro do tempo (Tulio, 19/12) */
  /* nomes dos pontos (Tulio, 20/12): "Escolher a conta" virou "Tipo de operação" e "Por extenso" virou "Palavra para número" */
  const conta = H('Tipo de operação', [
    prob('Bluey tem 4 balões e ganhou mais 3. Quantos balões ela tem agora?', [4, 3], ['bluey-danca']),
    prob('Sonic tinha 8 anéis e perdeu 3. Quantos anéis sobraram?', [8, 3], ['sonic-2'], '−'),
    prob('Rex achou 12 dinossauros de brinquedo e Woody achou 6. Quantos eles acharam juntos?', [12, 6], ['toy-story-rex-1', 'toy-story-woody-1']),
    prob('Bob fez 17 hambúrgueres e vendeu 5. Quantos hambúrgueres sobraram?', [17, 5], ['bob-06'], '−')
  ]);
  const ordem = H('Soma na ordem certa', ['31+15', '42+26', '53+14', '61+28', '17+25', '36+28', '47+16', '124+132', '213+354', '405+163', '25+43', '52+17', '132+215'].map(soma));
  const extenso = H('Palavra para número', [
    ex('Dezenove', 19), ex('Noventa', 90), ex('Quarenta e um', 41), ex('Catorze', 14), ex('Setenta', 70), ex('Dezessete', 17),
    ar('Qual é o dezenove?', 19, 109, 19, 90), ar('Qual é o setenta e um?', 71, 17, 701, 71)
  ]);
  const dez = H('De 10 em 10', [sq([40, 50, 60, 70, 80], 3), sqe([60, 70, 80, 90], 1), sq([20, 30, 40, 50, 60, 70], 4, 5), sq([80, 70, 60, 50], 1, 2), sq([37, 47, 57, 67, 77], 3)]);
  const umEmUm = H('Contar de 1 em 1', [sq([13, 14, 15, 16, 17], 2), sq([59, 60, 61, 62], 1), sq([28, 29, 30, 31, 32], 2, 3), sq([62, 63, 64, 65], 2), sq([18, 19, 20, 21], 2)]);

  /* palavras cruzadas do mês (Tulio, 20/12): uma por ponto que ele mais erra, com palavras novas. Cada uma vale estrelas em dobro.
     Posições geradas por script (cruzam certo e sem letras encostando). d 0 = deitada, 1 = em pé */
  const cruz = (w, h, par, pl) => ({ t: 'Palavras cruzadas', tipo: 'cruzada', dobro: 1, w, h, pl: pl.map(([w, fig, x, y, d]) => ({ w, fig, x, y, d })), teclas: teclado(pl.map(p => p[0]), par, 'AE') });
  const czTD = H('T e D', [cruz(6, 8, 'TD', [['GOTA', '💧', 2, 1, 0], ['TOURO', '🐂', 3, 0, 1], ['TIJOLO', '🧱', 0, 4, 0], ['MOEDA', '🪙', 5, 3, 1], ['ESCADA', '🪜', 0, 7, 0]])]);
  const czEI = H('E ou I no fim', [cruz(7, 9, 'EI', [['SEMENTE', '🌱', 0, 6, 0], ['COFRE', '🐖', 1, 2, 1], ['ALFINETE', '📌', 6, 1, 1], ['BILHETE', '🎟️', 3, 0, 1], ['FILHOTE', '🐶', 0, 8, 0]])]);
  const czM = H('M no fim', [cruz(7, 7, 'MN', [['SIM', '✅', 2, 6, 0], ['GARAGEM', '🚗', 4, 0, 1], ['CORAGEM', '🦁', 0, 0, 0], ['IMAGEM', '🖼️', 1, 4, 0], ['BOM', '👍', 6, 2, 1]])]);
  td.push(...czTD); ei.push(...czEI); mfim.push(...czM);
  /* histórias em quadrinhos do mês (Tulio, 20/12: 6 por mês, feitas no Magnific com a turma original Zum, Bidu, Teco e Dino + o Rafa).
     Português: cada quadradinho numerado é uma questão; só palavras que ainda não estavam nas questões.
     E com som de I no fim (Tulio, 20/12): é aí que ele erra; palavras que terminam em I (KIWI, ABACAXI) não entram.
     Matemática: o quadrinho conta o problema e ele monta a conta (palavras da professora: ganhou, perdeu, acharam). */
  const hq = (img, hab, lista) => H(hab, lista.map(([palavra, falta, op], k) => Object.assign(letra(palavra, falta, op), { t: 'Leia a história e complete', img, quadro: k + 1 })));
  const hqEI = hq('hq/dez26-e-fim.jpg', 'E ou I no fim', [['TOMATE', 5, ['E', 'I']], ['CHICLETE', 7, ['I', 'E']], ['BIGODE', 5, ['E', 'I']], ['PACOTE', 5, ['I', 'E']]]);
  const hqM = hq('hq/dez26-m-fim.jpg', 'M no fim', [['JARDIM', 5, ['N', 'M', 'S', 'R', 'L']], ['BOMBOM', 5, ['M', 'N', 'L', 'S', 'R']], ['TAMBÉM', 5, ['S', 'N', 'R', 'M', 'L']], ['ASSIM', 4, ['N', 'L', 'M', 'S', 'R']]]);
  const hqTD = hq('hq/dez26-t-d.jpg', 'T e D', [['RÁPIDO', 4, ['T', 'D', 'B', 'L', 'N']], ['SKATE', 3, ['D', 'L', 'T', 'P', 'N']], ['TATU', 0, ['D', 'T', 'P', 'B', 'L']], ['DEDO', 0, ['T', 'B', 'D', 'P', 'L']]]);
  const hqMat = H('Tipo de operação', [
    Object.assign(prob('Leia a história. O Rafa tinha 12 figurinhas e ganhou mais 5. Quantas figurinhas ele tem agora?', [12, 5]), { img: 'hq/dez26-figurinhas.jpg' }),
    Object.assign(prob('Leia a história. O Bidu pescou 29 peixes e perdeu 8. Quantos peixes sobraram?', [29, 8], null, '−'), { img: 'hq/dez26-peixes.jpg' }),
    Object.assign(prob('Leia a história. O Rafa achou 14 moedas e o Zum achou 30. Quantas moedas eles acharam juntos?', [14, 30]), { img: 'hq/dez26-moedas.jpg' })
  ]);

  const POR = [].concat(td, ndnt, hqTD, ei, hqEI, cg, gu, mfim, hqM, bp, fv, jx, achar), MAT = [].concat(dezTe, dezMais, doze, conta, hqMat, ordem, extenso, dez, umEmUm);
  /* a letra que ele troca sempre aparece junto (Tulio, 19/12: em NUVEM o V precisa ter o F para escolher).
     Pares dele: T/D, E/I, C/G, B/P, F/V, J/X e M/N. Vale para as opções do "complete" e para o teclado do "escreva". */
  const PAR = { T: 'D', D: 'T', E: 'I', I: 'E', C: 'G', G: 'C', B: 'P', P: 'B', F: 'V', V: 'F', J: 'X', X: 'J', M: 'N', N: 'M' };
  let corrigidas = 0;
  POR.forEach(pg => {
    if (pg.tipo === 'letra') {
      const certas = [].concat(pg.falta).map(k => pg.palavra[k]), op = pg.op.slice();
      certas.forEach(c => { const par = PAR[c]; if (!par || op.includes(par)) return;
        const troca = op.findIndex(x => !certas.includes(x) && !certas.some(y => PAR[y] === x)); if (troca >= 0) op[troca] = par; else op.push(par); });
      if (op.join() !== pg.op.join()) { pg.op = op; corrigidas++; }
    } else if (pg.tipo === 'escreve' && pg.teclas) {
      const falta = [...new Set([...pg.palavra].map(c => PAR[c]).filter(x => x && !pg.teclas.includes(x)))];
      if (falta.length) { pg.teclas = ORDEM.split('').filter(c => (pg.teclas + falta.join('')).includes(c)).join(''); corrigidas++; }
    }
  });
  window.BANCO_MES = { por: POR, mat: MAT, corrigidas };

  /* Um "Começar" só (Tulio, 19/12), no lugar das Tarefinhas 1 a 6: a cada vez o app sorteia do banco do mês (sorteiaMes, em app.js),
     equilibrando o ponto (hab), a relevância (foco do mês pesa 2, manutenção 1) e o estilo (tipo da questão),
     e não repete questão de um ponto/estilo até todas daquele ponto/estilo terem saído.
     Questões novas de 15 em 15 dias: metade de cada ponto abre no dia 1 e a outra metade no dia 16 (pg.libera). */
  const MANUT = ['B e P', 'F e V', 'J e X'], EXTRA = ['Soma na ordem certa', 'Palavra para número', 'De 10 em 10', 'Contar de 1 em 1'];
  [POR, MAT].forEach(lista => { const por = {}; lista.forEach(pg => (por[pg.hab] = por[pg.hab] || []).push(pg));
    Object.values(por).forEach(g => g.forEach((pg, i) => { pg.libera = i < Math.ceil(g.length / 2) ? '2026-12-01' : '2026-12-16'; pg.peso = MANUT.includes(pg.hab) || EXTRA.includes(pg.hab) ? 1 : 2; })); });
  /* família: as sessões antigas das Tarefinhas 1 a 6 (dez26t…) contam como já vistas no sorteio */
  const mes = { id: 'dez26', familia: 'dez26', grupo: 'Tarefa do mês', nome: 'Começar', sub: 'Português e Matemática, em cima do que ele mais errou no mês', paginas: POR.concat(MAT), mista: true, banco: true, mes: true };
  /* um banco só (Tulio, 20/12): cada questão do mês também mora na tarefa do assunto dela, e a Tarefa do mês fica na página principal */
  const ONDE = { 'T e D': 'ptd', 'D e T depois do N': 'ptd', 'DEZ + unidade (13 a 19)': 'm3', 'E ou I no fim': 'pei', 'C e G': 'pcg', 'GU e QU': 'pgu', 'M no fim': 'pmn', 'B e P': 'pbp', 'F e V': 'pfv', 'J e X': 'pjx', 'Achar o erro': 'perr',
    '13 a 19 × 30 a 90': 'm3', '12, 20 e 21': 'm2', 'Soma na ordem certa': 'm1', 'Palavra para número': 'md', 'De 10 em 10': 'm10', 'Contar de 1 em 1': 'm1em1' };
  const todas = MATERIAS.flatMap(m => m.tarefas), daTarefa = id => todas.find(t => t.id === id);
  POR.concat(MAT).forEach(pg => { pg.mes = mes.id;
    const id = pg.hab === 'Tipo de operação' ? (pg.op === '−' ? 's1' : 'm1q') : pg.hab === 'Soma na ordem certa' ? ALVO_SOMA(pg) : ONDE[pg.hab], t = daTarefa(id);
    if (t) t.paginas.push(pg); });
  window.TAREFA_MES = mes;
})();
