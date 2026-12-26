/* Conteúdo das aulinhas. Cada página: {t: título, tipo, itens}. */
(function () {
  const sums = (t, list) => { const out = []; list.forEach(s => out.push({ t, tipo: 'sum', itens: [s.split('+').map(Number)] })); return out; };
  /* fig = personagens no cantinho (ids de aulas/mascotes): metade à esquerda, metade à direita */
  const prob = (q, nums, fig) => ({ t: 'Problema', tipo: 'problem', q, itens: [nums], ...(fig ? { fig } : {}) });
  const soma = [].concat(
    sums('Somar', ['2+3','4+1','5+2','3+3','6+2','1+7','4+4','7+0','2+5','3+6','0+6','8+1','5+4','1+3','2+2']),
    sums('Somar 2 algarismos', ['12+15','23+41','34+25','51+36','62+17']),
    sums('Somar 3 algarismos', ['123+145','231+452','314+275','502+346','641+228']),
    sums('Somar com reserva', ['5+7','8+4','9+6','6+6','7+8','9+9','4+8','3+9','8+7','5+6']),
    sums('2 algarismos com reserva', ['18+15','27+34','36+27','45+38','19+19','28+46','57+25','39+42','66+18','47+29']),
    sums('Somar 3 números', ['1+3+5','2+2+4','4+1+2','3+3+3']),
    sums('3 números com reserva', ['5+6+2','7+4+3','8+5+4','9+3+6']),
    sums('Somar 4 números', ['1+4+2+1','2+2+3+1','3+1+1+2','4+2+1+2']),
    sums('4 números com reserva', ['4+5+3+2','6+4+2+3','7+3+5+1','5+5+4+2']),
    [
      prob('Amy pegou 3 maçãs e 4 laranjas. Quantas frutas ela pegou?', [3, 4], ['amy']),
      prob('Sonic tinha 23 anéis. Ganhou mais 14. Quantos anéis ele tem agora?', [23, 14], ['sonic-1']),
      prob('Robotnik juntou 142 robôs grandes e 135 robôs pequenos. Quantos robôs ele juntou?', [142, 135]),
      prob('Knuckles achou 8 esmeraldas. Depois achou mais 5. Quantas esmeraldas ele achou?', [8, 5], ['knuckles-1']),
      prob('Sonic encontrou 27 molas. Metal Sonic encontrou 18. Quantas molas eles encontraram juntos?', [27, 18], ['sonic-2']),
      prob('Tails comprou 2 aviões, 3 carros e 4 robôs. Quantos brinquedos ele comprou?', [2, 3, 4], ['tails-1']),
      prob('Shadow recebeu 7 anéis, depois 5 e depois 4. Quantos anéis ele recebeu?', [7, 5, 4], ['shadow-1']),
      prob('Sonic e Tails acharam 3 esmeraldas, 2 escudos, 1 mola e 2 anéis. Quantas coisas eles acharam?', [3, 2, 1, 2], ['sonic-3', 'tails-1']),
      prob('Sonic juntou 6 anéis, Tails 5, Knuckles 3 e Amy 4. Quantos anéis eles juntaram?', [6, 5, 3, 4], ['sonic-1', 'knuckles-2', 'amy', 'tails-2'])
    ]);
  const n = [];
  const P = (t, tipo, itens, extra) => n.push(Object.assign({ t, tipo, itens }, extra));
  [12, 21, 20, 21, 20, 12].forEach(v => P('Conte e escreva o número', 'du', [v]));
  [12, 20, 21].forEach(v => P('Pinte: cada coluna = 10, cada bolinha = 1', 'paint', [v]));
  const ch = (q, ok, a, b) => ({ q, ok, op: [a, b] });
  P('Toque na resposta', 'choose', [ch('Qual tem 2 dezenas?', 21, 12, 21)], { blocos: true });
  P('Toque na resposta', 'choose', [ch('Qual tem 2 unidades?', 12, 21, 12)], { blocos: true });
  P('Toque na resposta', 'choose', [ch('Qual é o doze?', 12, 20, 12)], { blocos: true });
  P('Toque na resposta', 'choose', [ch('Qual é o vinte e um?', 21, 12, 21)], { blocos: true });
  [[12, 12, 20, 21], [20, 21, 12, 20], [21, 20, 21, 12], [20, 21, 20, 12], [12, 12, 21, 20], [21, 20, 12, 21]].forEach(([ok, ...op]) => P('Ouça e toque', 'hear', [{ ok, op }]));
  P('Ligue o número ao nome', 'link', [[12, 20, 21], [20, 21, 12]], { nomes: true });
  P('Ligue o desenho ao número', 'link', [[21, 12, 20], [12, 20, 21]], { desenho: true });
  [12, 21, 20].forEach(v => P('Quanto dinheiro tem?', 'money', [v]));
  [12, 21, 20, 12, 21, 20].forEach(v => P('Ouça e escreva', 'dictation', [v]));

  /* Tarefa 3: pares 13/30 a 19/90, misturados */
  const m = [];
  const Q = (t, tipo, itens, extra) => m.push(Object.assign({ t, tipo, itens }, extra));
  [14, 70, 16, 30, 19, 50].forEach(v => Q('Conte e escreva o número', 'du', [v]));
  [17, 60, 13, 80].forEach(v => Q('Pinte: cada coluna = 10, cada bolinha = 1', 'paint', [v], { barras: 9 }));
  Q('Toque na resposta', 'choose', [ch('Qual é o quinze?', 15, 50, 15)], { blocos: true });
  Q('Toque na resposta', 'choose', [ch('Qual tem 1 dezena?', 17, 17, 70)], { blocos: true });
  Q('Toque na resposta', 'choose', [ch('Qual é o sessenta?', 60, 16, 60)], { blocos: true });
  Q('Toque na resposta', 'choose', [ch('Qual tem 8 unidades?', 18, 80, 18)], { blocos: true });
  Q('Toque na resposta', 'choose', [ch('Qual é o treze?', 13, 13, 30)], { blocos: true });
  Q('Toque na resposta', 'choose', [ch('Qual tem 9 dezenas?', 90, 19, 90)], { blocos: true });
  [[40, 14, 40, 18], [19, 90, 19, 16], [70, 17, 70, 60], [16, 60, 16, 19], [80, 18, 80, 30], [13, 30, 13, 17]].forEach(([ok, ...op]) => Q('Ouça e toque', 'hear', [{ ok, op }]));
  Q('Ligue o número ao nome', 'link', [[14, 40, 19], [40, 19, 14]], { nomes: true });
  Q('Ligue o número ao nome', 'link', [[30, 13, 70], [13, 70, 30]], { nomes: true });
  Q('Ligue o desenho ao número', 'link', [[18, 80, 15], [80, 15, 18]], { desenho: true });
  [15, 90, 17, 40].forEach(v => Q('Quanto dinheiro tem?', 'money', [v]));
  [16, 90, 13, 60, 18, 30].forEach(v => Q('Ouça e escreva', 'dictation', [v]));

  /* Traçado: 2, 5, 6 e 9 (os que ele inverte). A linha tem que ficar dentro da faixa cinza.
     Primeiro um número por vez (grande, médio, pequeno, sozinho), depois misturados no tamanho de caderno. */
  const tr = [];
  ['2', '5', '6', '9'].forEach(d => tr.push(
    { t: 'Siga a bolinha amarela sem sair da faixa', tipo: 'trace', itens: [d], modo: 'guia' },
    { t: 'Passe o lápis por cima, sem sair da faixa', tipo: 'trace', itens: [d], modo: 'pontos' },
    { t: 'Agora pequeno, do tamanho do caderno', tipo: 'trace', itens: [d], modo: 'pequeno' },
    { t: 'Agora escreva sozinho', tipo: 'trace', itens: [d], modo: 'livre' }));
  [['9', '6', '2', '5'], ['6', '9', '5', '2'], ['2', '9', '6', '5'], ['5', '6', '9', '2'], ['6', '6', '9', '9'], ['1', '6', '6', '1'], ['1', '9', '9', '1'], ['1', '3', '3', '1']].forEach(l => tr.push({ t: 'Misturados: cuidado com a ordem', tipo: 'trace', itens: l, modo: 'pequeno' }));

  /* Desafio: aparece o nome escrito e ele digita o número, sem dica. Com cascas de banana (69 e 96, 16 e 61...). */
  const ex = (palavra, n) => ({ t: 'Leia e escreva o número', tipo: 'extenso', palavra, itens: [n] });
  const ar = (q, ok, ...op) => ({ t: 'Cuidado! Toque no certo', tipo: 'choose', itens: [{ q, ok, op }] });
  const ou = (ok, ...op) => ({ t: 'Ouça e toque', tipo: 'hear', itens: [{ ok, op }] });
  const des = [
    ex('Nove', 9), ex('Seis', 6), ex('Dois', 2), ex('Cinco', 5),
    ex('Sessenta e nove', 69), ex('Noventa e seis', 96), ar('Qual é o sessenta e nove?', 69, 96, 69, 609),
    ex('Dezesseis', 16), ex('Sessenta e um', 61), ar('Qual é o dezesseis?', 16, 61, 60, 16),
    ex('Dezenove', 19), ex('Noventa e um', 91), ex('Noventa', 90), ar('Qual é o noventa e um?', 91, 19, 901, 91),
    ex('Treze', 13), ex('Trinta e um', 31), ex('Trinta', 30), ou(31, 13, 30, 31, 3),
    ex('Vinte e cinco', 25), ex('Cinquenta e dois', 52), ar('Qual é o cinquenta e dois?', 52, 25, 52, 502),
    ex('Doze', 12), ex('Vinte e um', 21), ex('Vinte', 20), ou(12, 21, 20, 12, 2),
    ex('Sessenta', 60), ex('Dezesseis', 16), ex('Noventa e nove', 99), ex('Sessenta e seis', 66),
    ou(96, 69, 96, 66, 99), ex('Cinquenta e nove', 59), ex('Noventa e cinco', 95)
  ];

  /* "Qual número é...?": escolhe entre o certo e o invertido, cobre o modelo e escreve sozinho (sem modelo).
     Algarismo + 'e' = espelhado (ex.: '2e' é o 2 invertido). Número de dois algarismos: escolhe e traça os dois. */
  const qi = lista => { const out = []; lista.forEach(([q, ok, ...op], k) => { const pos = [1, 3, 0, 2][k % 4], ops = op.slice(); ops.splice(pos, 0, ok);
    out.push({ t: 'Toque no número certo', tipo: 'choose', glifos: true, itens: [{ q, ok, op: ops}] });
    const ds = ok.split('');
    if (ds.length === 1) out.push({ t: 'Passe o lápis por cima, sem sair da faixa', tipo: 'trace', itens: [ok], modo: 'pontos' }, { t: 'Agora escreva o ' + ok + ' sozinho, nas duas caixas', tipo: 'trace', itens: [ok], modo: 'sem' });
    else out.push({ t: 'Escreva por cima, no tamanho do caderno', tipo: 'trace', itens: ds, modo: 'pequeno' }); }); return out; };
  const qi1 = qi([['Quanto é 1 + 1?', '2', '2e', '6', '6e'], ['Quanto é 3 + 2?', '5', '5e', '2', '2e'], ['Qual número é "dois"?', '2', '2e', '5', '5e'], ['Qual número é "cinco"?', '5', '5e', '2', '2e'],
    ['Quanto é 1 + 4?', '5', '5e', '4', '2'], ['Quanto é 2 + 0?', '2', '2e', '5', '5e'], ['Qual número é "vinte e cinco"?', '25', '52', '2e5', '25e'], ['Qual número é "cinquenta e dois"?', '52', '25', '5e2', '52e']]);
  const qi2 = qi([['Quanto é 3 + 3?', '6', '6e', '9', '9e'], ['Quanto é 4 + 5?', '9', '9e', '6', '6e'], ['Qual número é "sete"?', '7', '7e', '1', '1e'], ['Quanto é 1 + 2?', '3', '3e', '2', '5'],
    ['Quanto é 5 + 2?', '7', '7e', '2', '5'], ['Qual número é "dezesseis"?', '16', '61', '1e6', '16e'], ['Qual número é "noventa e seis"?', '96', '69', '9e6', '96e'], ['Qual número é "trinta e sete"?', '37', '73', '3e7', '37e']]);

  /* De 10 em 10: o Rafa pula do 60 direto para o 90. Começa fácil (1 lacuna no fim) e vai ficando difícil:
     lacunas no meio, 70 e 80 juntos, para trás, e começando de números que não terminam em 0. */
  const sq = (lista, ...vazias) => ({ t: 'Complete a sequência', tipo: 'seq', itens: [lista], vazias, ...(lista[1] < lista[0] ? { dir: -1 } : {}) });
  /* escrita: os números prontos aparecem por extenso; ele completa em número (pedido do Tulio: o 5+0, 6+0 dava a resposta) */
  const sqe = (lista, ...vazias) => Object.assign(sq(lista, ...vazias), { t: 'Leia e complete em número', escrito: true });
  const dez = [ /* as por extenso (sqe) ficam intercaladas com as outras, pedido do Tulio */
    sqe([50, 60, 70], 2),
    sq([10, 20, 30, 40, 50], 4),
    sq([30, 40, 50, 60, 70], 3),
    sqe([50, 60, 70, 80], 2),
    { t: 'Toque na resposta', tipo: 'choose', itens: [ch('Depois do 60 vem…', 70, 90, 70)], blocos: true },
    sq([50, 60, 70, 80], 2),
    sqe([60, 70, 80, 90], 2),
    sq([60, 70, 80, 90], 2),
    { t: 'Ouça e toque', tipo: 'hear', itens: [{ ok: 80, op: [90, 18, 80, 60] }] },
    sqe([40, 50, 60, 70, 80], 3, 4),
    sq([50, 60, 70, 80, 90], 2, 3),
    { t: 'Toque na resposta', tipo: 'choose', itens: [ch('O que vem entre 70 e 90?', 80, 80, 90)], blocos: true },
    sqe([60, 70, 80, 90], 1, 2),
    sq([40, 50, 60, 70, 80, 90], 1, 3, 4),
    sq([90, 80, 70, 60, 50], 2),
    sqe([90, 80, 70, 60], 2),
    sq([90, 80, 70, 60, 50], 1, 2),
    sq([41, 51, 61, 71, 81], 3, 4),
    sq([36, 46, 56, 66, 76, 86], 4, 5),
    sq([92, 82, 72, 62, 52], 1, 2),
    sq([28, 38, 48, 58, 68, 78, 88], 0, 4, 5)
  ];


  /* ---------- Lote de 15/12 ---------- */
  /* Depois de acertar o número do problema, ele escolhe como se fala (pedido do Tulio: a confusão é entre o algarismo e o nome falado).
     As opções são números mostrados por extenso (porNome), para o relatório saber qual ele trocou. */
  const NOME_OP = { 5: [5, 50, 15], 12: [12, 20, 21], 13: [13, 30, 3], 16: [16, 60, 6], 18: [18, 80, 8], 19: [19, 90, 9], 20: [20, 12, 2], 21: [21, 12, 20], 30: [30, 13, 3], 40: [40, 14, 4], 60: [60, 16, 6], 90: [90, 19, 9] };
  let giro = 0;
  const roda = (l, k) => l.slice(k % l.length).concat(l.slice(0, k % l.length));
  const nome = n => ({ t: 'Como se fala?', tipo: 'choose', porNome: true, num: n, itens: [{ q: 'Como se fala este número?', ok: n, op: roda(NOME_OP[n] || [n], giro++) }] });
  const conta = (ns, op) => op === '−' ? ns.slice(1).reduce((a, b) => a - b, ns[0]) : ns.reduce((a, b) => a + b);
  const comNome = lista => lista.flatMap(pg => [pg, nome(conta(pg.itens[0], pg.op))]);
  const turma = comNome([
    prob('Bob Esponja ganhou 5 hambúrgueres de manhã e 7 de tarde. Quantos hambúrgueres ele ganhou?', [5, 7], ['bob-02']),
    prob('Patrick achou 8 conchas e Bob achou 4. Quantas conchas eles acharam?', [8, 4], ['patrick-01', 'bob-03']),
    prob('Gumball tinha 13 figurinhas e ganhou mais 8. Quantas figurinhas ele tem agora?', [13, 8], ['gumball-01']),
    prob('Darwin encontrou 10 peixinhos e depois mais 10. Quantos peixinhos ele encontrou?', [10, 10], ['darwin-01']),
    prob('Mario pegou 16 moedas na primeira fase e 14 na segunda. Quantas moedas ele pegou?', [16, 14], ['mario-1']),
    prob('Luigi comprou 25 cogumelos e Mario comprou 15. Quantos cogumelos eles compraram juntos?', [25, 15], ['luigi', 'mario-2']),
    prob('Bingo recebeu 6 adesivos e Bluey recebeu 7. Quantos adesivos elas receberam juntas?', [6, 7], ['bingo-e-bluey']),
    prob('Rex juntou 12 folhas de manhã e 7 de tarde. Quantas folhas ele juntou?', [12, 7], ['toy-story-rex-1']),
    prob('Woody tinha 24 brinquedos na caixa. Buzz acrescentou mais 36. Quantos brinquedos tem na caixa agora?', [24, 36], ['toy-story-woody-1', 'toy-story-buzz-1']),
    prob('Homem-Cão pegou 45 bandidos num mês e 45 no outro. Quantos bandidos ele pegou?', [45, 45], ['dogman-1']),
    prob('Na festa da Fenda do Biquíni, Lula ganhou 4 presentes, Pérola ganhou 5 e Bob ganhou 7. Quantos presentes eles ganharam?', [4, 5, 7], ['lula', 'perola']),
    prob('Jessie achou 6 ferraduras, Woody achou 7 e Betty achou 5. Quantas ferraduras eles acharam?', [6, 7, 5], ['toy-story-jessie-1', 'toy-story-woody-1', 'toy-story-betty-1'])
  ]);
  /* Subtração sem "pedir emprestado": op '−' na conta armada e no problema */
  const menos = (t, list) => list.map(x => ({ t, tipo: 'sum', op: '−', itens: [x.split('-').map(Number)] }));
  const probM = (q, nums, fig) => Object.assign(prob(q, nums, fig), { op: '−' });
  const sub1 = [].concat(
    menos('Subtrair', ['5-2', '7-3', '9-4', '8-5', '6-6', '9-1', '8-2']),
    menos('Subtrair 2 algarismos', ['15-3', '18-6', '29-7', '25-12', '38-15', '47-23', '59-34', '68-41']),
    comNome([
      probM('Sonic tinha 9 anéis e perdeu 4. Quantos anéis sobraram?', [9, 4], ['sonic-1']),
      probM('Bob tinha 15 hambúrgueres e deu 3 para o Patrick. Quantos hambúrgueres sobraram?', [15, 3], ['bob-04', 'patrick-02']),
      probM('Mario tem 28 moedas e Luigi tem 8. Qual a diferença entre as moedas deles?', [28, 8], ['mario-2', 'luigi']),
      probM('Gumball tinha 27 figurinhas e emprestou 6 para o Darwin. Quantas ficaram com ele?', [27, 6], ['gumball-02', 'darwin-02']),
      probM('Homem-Cão quer pegar 48 bandidos e já pegou 18. Quanto falta para chegar a 48?', [48, 18], ['dogman-1'])
    ]));

  /* Português: letras que ele troca (T/D, B/P, C/G, F/V, J/X), pelos relatórios da fono e da psicopedagoga.
     letra: a palavra com uma letra vazia e 5 opções (a certa, a que ele troca e 3 que fazem sentido); figura ou ouvir para saber qual é a palavra.
     escreve: vê a figura (emoji bem óbvio), pode ouvir, e escreve num teclado só com as letras que precisa + o par que ele troca + algumas. */
  const letra = (palavra, falta, op, fig) => ({ t: 'Complete com a letra que falta', tipo: 'letra', palavra, falta, op, ...(fig ? { fig } : {}) });
  const ORDEM = 'QWERTYUIOPASDFGHJKLÇZXCVBNMÉ';
  const teclado = (palavras, par, extra) => { const set = new Set((palavras.join('') + par + extra).split('')); return ORDEM.split('').filter(c => set.has(c)).join(''); };
  const grupoPt = (par, extra, completar, escrever) => { const tec = teclado(escrever.map(x => x[0]), par, extra);
    return completar.map(x => letra(...x)).concat(escrever.map(([palavra, fig]) => ({ t: 'Veja a figura e escreva', tipo: 'escreve', palavra, fig, teclas: tec }))); };
  const ptTD = grupoPt('TD', 'LF', [['TIA', 0, ['D', 'T', 'F', 'L', 'V']], ['DADO', 0, ['T', 'L', 'D', 'N', 'M'], '🎲'], ['PATO', 2, ['L', 'R', 'D', 'T', 'C'], '🦆'], ['DENTE', 3, ['S', 'D', 'L', 'R', 'T'], '🦷']],
    [['TOMATE', '🍅'], ['TREM', '🚆'], ['GATO', '🐱'], ['DADO', '🎲'], ['DENTE', '🦷'], ['CADEIRA', '🪑']]);
  const ptBP = grupoPt('BP', 'MD', [['BOLA', 0, ['P', 'B', 'G', 'M', 'C'], '⚽'], ['PATO', 0, ['B', 'G', 'P', 'M', 'R'], '🦆'], ['BANANA', 0, ['D', 'M', 'C', 'B', 'P'], '🍌'], ['PEIXE', 0, ['B', 'D', 'F', 'M', 'P'], '🐟']],
    [['BOLO', '🎂'], ['BOTA', '👢'], ['BANANA', '🍌'], ['PORCO', '🐷'], ['PIPOCA', '🍿'], ['PEIXE', '🐟']]);
  const ptCG = grupoPt('CG', 'MP', [['GATO', 0, ['C', 'G', 'R', 'P', 'M'], '🐱'], ['CASA', 0, ['G', 'M', 'C', 'P', 'R'], '🏠'], ['GALO', 0, ['R', 'P', 'V', 'G', 'C'], '🐓'], ['FOGO', 2, ['D', 'L', 'T', 'C', 'G'], '🔥']],
    [['CASA', '🏠'], ['CARRO', '🚗'], ['CAVALO', '🐴'], ['GATO', '🐱'], ['GALO', '🐓'], ['FOGO', '🔥']]);
  const ptFV = grupoPt('FV', 'BT', [['FACA', 0, ['V', 'F', 'T', 'P', 'M'], '🔪'], ['VACA', 0, ['F', 'M', 'V', 'P', 'B'], '🐄'], ['UVA', 1, ['B', 'N', 'S', 'V', 'F'], '🍇'], ['FOCA', 0, ['T', 'B', 'R', 'F', 'V'], '🦭']],
    [['FACA', '🔪'], ['FOGO', '🔥'], ['FOCA', '🦭'], ['VACA', '🐄'], ['UVA', '🍇'], ['VELA', '🕯️']]);
  const ptJX = grupoPt('JX', 'SG', [['JANELA', 0, ['X', 'J', 'C', 'G', 'L'], '🪟'], ['CAIXA', 3, ['J', 'S', 'X', 'C', 'R'], '📦'], ['ABACAXI', 5, ['S', 'C', 'R', 'J', 'X'], '🍍'], ['JACARÉ', 0, ['C', 'G', 'L', 'X', 'J'], '🐊']],
    [['JANELA', '🪟'], ['JACARÉ', '🐊'], ['CAIXA', '📦'], ['ABACAXI', '🍍'], ['PEIXE', '🐟'], ['LIXO', '🗑️']]);
  /* história em quadrinhos (imagem feita pelo Tulio): cada quadradinho numerado é uma questão de completar a letra */
  const hq = (img, lista) => lista.map(([palavra, falta, op], k) => Object.assign(letra(palavra, falta, op), { t: 'Leia a história e complete', img, quadro: k + 1 }));
  const hqTD1 = hq('hq/td-1.jpg', [['DOCE', 0, ['T', 'D', 'B', 'L', 'N']], ['LADRÃO', 2, ['D', 'T', 'G', 'N', 'R']], ['PATO', 2, ['B', 'D', 'T', 'L', 'C']], ['TUDO', 0, ['D', 'L', 'T', 'P', 'M']]]);
  /* quadrinhos feitos no Magnific (15/12) com o Rafa, o cachorro policial e o gato */
  const hqBP1 = hq('hq/bp-1.jpg', [['BOLO', 0, ['P', 'B', 'D', 'M', 'L']], ['PARE', 0, ['B', 'P', 'T', 'M', 'R']], ['PISCINA', 0, ['P', 'B', 'D', 'F', 'M']], ['BAGUNÇA', 0, ['D', 'P', 'B', 'V', 'M']]]);
  const hqCG1 = hq('hq/cg-1.jpg', [['GATO', 0, ['C', 'G', 'R', 'P', 'M']], ['CARRO', 0, ['G', 'C', 'B', 'T', 'R']], ['GALO', 0, ['R', 'C', 'G', 'P', 'V']], ['CASA', 0, ['G', 'M', 'C', 'P', 'R']]]);
  const hqFV1 = hq('hq/fv-2.jpg', [['VACA', 0, ['F', 'V', 'B', 'M', 'P']], ['FUGIU', 0, ['V', 'F', 'T', 'P', 'S']], ['VOANDO', 0, ['F', 'B', 'V', 'L', 'T']], ['FIM', 0, ['V', 'F', 'S', 'M', 'R']]]);
  const hqJX1 = hq('hq/jx-1.jpg', [['JOGO', 0, ['X', 'J', 'G', 'C', 'L']], ['JANELA', 0, ['J', 'X', 'C', 'G', 'P']], ['LIXO', 2, ['S', 'J', 'X', 'C', 'R']], ['PEIXE', 3, ['J', 'S', 'X', 'C', 'R']]]);
  /* separar: a frase vem toda junta; ele toca entre as letras e aperta ESPAÇO */
  const sep = ['O GATO PULA', 'EU GOSTO DE BOLO', 'O SONIC CORRE', 'A VACA COME CAPIM', 'RAFA JOGA BOLA', 'O MARIO PEGA MOEDAS', 'O PEIXE NADA', 'O CACHORRO LATE']
    .map(frase => ({ t: 'Separe as palavras', tipo: 'separa', frase }));

  /* E ou I no fim da palavra (Tulio, 15/12: ele escreve DENTI no lugar de DENTE) */
  /* só E e I nas opções (Tulio, 19/12: ele não confunde A, a troca é E com I) */
  const mist = (k) => k % 2 ? ['I', 'E'] : ['E', 'I'];
  const fimEI = [['DENTE', '🦷', 0], ['LEITE', '🥛', 2], ['PEIXE', '🐟', 1], ['TOMATE', '🍅', 3], ['SORVETE', '🍦', 4], ['FOGUETE', '🚀', 2], ['CHOCOLATE', '🍫', 0], ['ELEFANTE', '🐘', 3]]
    .map(([w, fig, k]) => letra(w, w.length - 1, mist(k), fig));
  const escEI = [['DENTE', '🦷'], ['LEITE', '🥛'], ['PEIXE', '🐟'], ['TOMATE', '🍅'], ['SORVETE', '🍦'], ['FOGUETE', '🚀']];
  const ptEI = fimEI.concat(escEI.map(([palavra, fig]) => ({ t: 'Veja a figura e escreva', tipo: 'escreve', palavra, fig, teclas: teclado(escEI.map(x => x[0]), 'EI', 'A') })));
  /* achar o erro: 3 palavras, uma está errada; ele toca na letra errada e escolhe a certa */
  const erro = (lista, k, certa, op) => ({ t: 'Qual palavra está errada?', tipo: 'achaErro', palavras: lista.map(([w, fig]) => ({ w, fig })), erro: k, certa, op });
  const perr = [
    erro([['DENTE', '🦷'], ['TOMATI', '🍅'], ['BOLA', '⚽']], 1, 'TOMATE', ['I', 'E', 'A', 'O', 'U']),
    erro([['LEITI', '🥛'], ['GATO', '🐱'], ['CASA', '🏠']], 0, 'LEITE', ['A', 'E', 'O', 'I', 'U']),
    erro([['PATO', '🦆'], ['VACA', '🐄'], ['TOMADE', '🍅']], 2, 'TOMATE', ['D', 'T', 'L', 'N', 'P']),
    erro([['SAPO', '🐸'], ['PEIXI', '🐟'], ['UVA', '🍇']], 1, 'PEIXE', ['I', 'O', 'E', 'A', 'U']),
    erro([['BATO', '🦆'], ['BOLO', '🎂'], ['SOL', '☀️']], 0, 'PATO', ['B', 'D', 'P', 'M', 'G']),
    erro([['DENTE', '🦷'], ['LUA', '🌙'], ['GASA', '🏠']], 2, 'CASA', ['G', 'C', 'P', 'M', 'R']),
    erro([['FACA', '🔪'], ['FOGUETI', '🚀'], ['MEL', '🍯']], 1, 'FOGUETE', ['E', 'I', 'A', 'O', 'U']),
    erro([['VOCA', '🦭'], ['RATO', '🐭'], ['OVO', '🥚']], 0, 'FOCA', ['V', 'B', 'F', 'T', 'P']),
    erro([['JANELA', '🪟'], ['BOLA', '⚽'], ['SORVETI', '🍦']], 2, 'SORVETE', ['A', 'I', 'O', 'E', 'U']),
    erro([['PEIXE', '🐟'], ['XANELA', '🪟'], ['DADO', '🎲']], 1, 'JANELA', ['X', 'J', 'G', 'C', 'L']),
    erro([['CHOCOLATI', '🍫'], ['PIPOCA', '🍿'], ['GATO', '🐱']], 0, 'CHOCOLATE', ['I', 'A', 'E', 'O', 'U']),
    erro([['MALA', '🧳'], ['LUA', '🌙'], ['ELEFANTI', '🐘']], 2, 'ELEFANTE', ['E', 'O', 'I', 'A', 'U'])
  ];
  /* palavras cruzadas (desafio): 5 palavras cada, pistas em emoji, cada uma vale o dobro de estrelas. Posições geradas sem letras encostando. */
  const cruz = (w, h, pl) => ({ t: 'Palavras cruzadas', tipo: 'cruzada', dobro: 1, w, h, pl, teclas: teclado(pl.map(p => p.w), 'EI', 'ADT') });
  const P_ = (w, fig, x, y, d) => ({ w, fig, x, y, d });
  const pcz = [
    cruz(5, 8, [P_('GATO', '🐱', 2, 0, 1), P_('PATO', '🦆', 1, 1, 0), P_('BOLA', '⚽', 1, 3, 0), P_('LEITE', '🥛', 3, 3, 1), P_('DENTE', '🦷', 0, 6, 0)]),
    cruz(8, 5, [P_('UVA', '🍇', 1, 0, 1), P_('SOL', '☀️', 3, 1, 0), P_('SAPO', '🐸', 3, 1, 1), P_('CASA', '🏠', 0, 2, 0), P_('PEIXE', '🐟', 3, 3, 0)]),
    cruz(6, 8, [P_('PIPOCA', '🍿', 2, 0, 1), P_('BOLO', '🎂', 1, 3, 0), P_('MALA', '🧳', 1, 5, 0), P_('LUA', '🌙', 3, 5, 1), P_('TOMATE', '🍅', 0, 7, 0)]),
    cruz(8, 6, [P_('OVO', '🥚', 2, 0, 1), P_('MEL', '🍯', 5, 1, 1), P_('FOGUETE', '🚀', 1, 2, 0), P_('FADA', '🧚', 1, 2, 1), P_('RATO', '🐭', 0, 5, 0)])
  ];

  /* M ou N · guiada (Tulio, 25/12): aula especial, fora do plano da semana e da Tarefa do mês; só abre quando o adulto escolher. o M no fim parou em ~50% (ele escreve TREN, CORAGEN). Antes da letra, ele fala a palavra devagar
     olhando no espelho e responde "A sua boca fechou?"; depois vem a dica (boca fechou = M, boca aberta = N) e ele escolhe.
     Três pontos próprios, para não misturar com o "M no fim" normal: M no fim, M antes de P e B, e N antes das outras letras
     (N no fim quase não existe no dia a dia, então o contraste com o N fica no meio da palavra). */
  const gd = (hab, onde) => ([palavra, falta, fig]) => ({ t: 'Fale devagar e olhe no espelho', tipo: 'letra', guiada: onde, hab, palavra, falta, op: ['M', 'N'], fig });
  const gFim = [['TREM', 3, '🚆'], ['PUDIM', 4, '🍮'], ['CORAGEM', 6, '🦁'], ['JARDIM', 5, '🌷'], ['NUVEM', 4, '☁️'], ['BOMBOM', 5, '🍬'],
    ['VIAGEM', 5, '✈️'], ['CAPIM', 4, '🌾'], ['GARAGEM', 6, '🚗'], ['BATOM', 4, '💄'], ['MARROM', 5, '🟫'], ['FIM', 2, '🏁']].map(gd('M no fim (guiada)', 'fim'));
  const gPB = [['BOMBA', 2, '💣'], ['POMBO', 2, '🕊️'], ['LÂMPADA', 2, '💡'], ['TAMBOR', 2, '🥁'], ['BOMBEIRO', 2, '🧑‍🚒'],
    ['COMPUTADOR', 2, '💻'], ['ZUMBI', 2, '🧟'], ['CAMPAINHA', 2, '🛎️'], ['CAMBALHOTA', 2, '🤸']].map(gd('M antes de P e B (guiada)', 'pb'));
  const gN = [['DENTE', 2, '🦷'], ['PANDA', 2, '🐼'], ['MUNDO', 2, '🌎'], ['ONDA', 1, '🌊'], ['LARANJA', 4, '🍊'],
    ['ELEFANTE', 5, '🐘'], ['MONTANHA', 2, '🏔️'], ['SANDUÍCHE', 2, '🥪'], ['MANGA', 2, '🥭']].map(gd('N antes das outras letras (guiada)', 'n'));
  /* misturadas: fim, N, P/B, e um M no fim a mais a cada três rodadas (o foco é o M no fim) */
  const pmng = []; for (let r = 0; r < 9; r++) { pmng.push(gFim.shift(), gN[r], gPB[r]); if (r % 3 === 2) pmng.push(gFim.shift()); }

  /* Cada atividade tem no máximo 30 questões. As maiores foram divididas em partes.
     grupo = nome da tarefa na tela; nome = parte. Ids novos: os relatórios antigos usam legado.js. */
  /* as histórias em quadrinhos ficam dentro da tarefa da letra (Tulio, 20/12) */
  const T = (id, grupo, nome, sub, paginas) => ({ id, grupo, nome, sub, paginas });
  window.MATERIAS = [
    { id: 'mat', nome: 'MATEMÁTICA', tarefas: [
      /* banco de questões (Tulio, 20/12): cada tarefa é um banco só, sem "Parte 1, 2, 3"; ao começar ele escolhe 10, 20 ou 30 questões.
         Os ids antigos das partes (m1p1…, m3p1…, mq1/mq2, mdp1/mdp2) continuam nos registros, que guardam as próprias questões. */
      /* Soma separada por assunto (Tulio, 20/12: 109 questões num banco só era demais) */
      T('m1s', 'Soma simples', 'Atividade completa', 'Sem reserva: 1, 2 e 3 algarismos', []),
      T('m1r', 'Soma com reserva', 'Atividade completa', 'Vai um: 1 e 2 algarismos', []),
      T('m1n', 'Somar 3 e 4 números', 'Atividade completa', 'Três e quatro números, com e sem reserva', []),
      T('m1q', 'Problemas de soma', 'Atividade completa', 'Sonic, Mario, Bluey e a turma do álbum: montar a conta e resolver', []),
      T('s1', 'Subtração', 'Atividade completa', 'Sem pedir emprestado: contas e problemas', sub1),
      T('m2', 'Confunde 12, 20 e 21', 'Atividade completa', 'Contar, pintar, ouvir, ligar, dinheiro e ditado', n),
      T('m3', 'Confunde 13 e 30 até 19 e 90', 'Atividade completa', 'Contar, pintar, escolher, ouvir, ligar, dinheiro e ditado', m),
      T('mtr', 'Traçado · 2, 5, 6 e 9', 'Atividade completa', 'Sem sair da faixa · precisa de lápis', tr),
      T('mq', 'Desenho invertido', 'Atividade completa', '2, 5, 6, 9, 7, 3 e 1: contas e leitura, escolher o certo e escrever', qi1.concat(qi2)),
      T('m10', 'De 10 em 10 (60, 70, 80, 90)', 'Atividade completa', 'Do fácil ao difícil: completar a sequência, com números e por extenso', dez),
      T('m1em1', 'Contar de 1 em 1', 'Atividade completa', 'Completar a sequência passando pela dezena', []),
      T('md', 'Desafio · cascas de banana', 'Atividade completa', 'Ler e escrever: 9, 6, 2, 5, 69, 96, 16, 61, 13, 31, 25, 52 e mais', des)
    ] },
    { id: 'por', nome: 'PORTUGUÊS', tarefas: [
      T('ptd', 'Letras que ele troca', 'T e D', 'Completar a letra, escrever pela figura e a história em quadrinhos', ptTD.concat(hqTD1)),
      T('pbp', 'Letras que ele troca', 'B e P', 'Completar a letra, escrever pela figura e a história em quadrinhos', ptBP.concat(hqBP1)),
      T('pcg', 'Letras que ele troca', 'C e G', 'Completar a letra, escrever pela figura e a história em quadrinhos', ptCG.concat(hqCG1)),
      T('pfv', 'Letras que ele troca', 'F e V', 'Completar a letra, escrever pela figura e a história em quadrinhos', ptFV.concat(hqFV1)),
      T('pjx', 'Letras que ele troca', 'J e X', 'Completar a letra, escrever pela figura e a história em quadrinhos', ptJX.concat(hqJX1)),
      T('psep', 'Frases', 'Separar as palavras', 'Tocar entre as letras e pôr o espaço', sep),
      T('pmn', 'Letras que ele troca', 'M no fim', 'Completar a letra e escrever pela figura', []),
      T('pmng', 'Letras que ele troca', 'M ou N · guiada', 'Aula especial com o espelho: boca fechada é M, boca aberta é N', pmng),
      T('pgu', 'Letras que ele troca', 'GU e QU', 'G ou GU, Q ou QU, achar a palavra sem o U e escrever pela figura', []),
      T('pei', 'Letras que ele troca', 'E e I no fim', 'Completar a última letra e escrever pela figura', ptEI),
      T('perr', 'Achar o erro', 'Qual palavra está errada?', 'Tocar na letra errada e trocar pela certa', perr),
      T('pcz', 'Palavras cruzadas', 'Desafio · estrelas em dobro', '4 cruzadinhas com figuras', pcz)
    ] }
  ];
  /* temas da Matemática: tema > (subtema) > tarefas. Para acrescentar uma tarefa, ponha o id dela em ids. */
  /* a letra que ele troca sempre aparece junto (Tulio, 19/12), igual ao banco do mês (mes.js) */
  (() => {
    const PAR = { T: 'D', D: 'T', E: 'I', I: 'E', C: 'G', G: 'C', B: 'P', P: 'B', F: 'V', V: 'F', J: 'X', X: 'J', M: 'N', N: 'M' };
    window.MATERIAS.forEach(m => (m.tarefas || []).forEach(t => (t.paginas || []).forEach(pg => {
      if (pg.tipo === 'letra' && pg.op) {
        const certas = [].concat(pg.falta).map(k => pg.palavra[k]), op = pg.op.slice();
        certas.forEach(c => { const par = PAR[c]; if (!par || op.includes(par)) return;
          const troca = op.findIndex(x => !certas.includes(x) && !certas.some(y => PAR[y] === x)); if (troca >= 0) op[troca] = par; else op.push(par); });
        pg.op = op;
      } else if (pg.tipo === 'escreve' && pg.teclas) {
        const falta = [...new Set([...pg.palavra].map(c => PAR[c]).filter(x => x && !pg.teclas.includes(x)))];
        if (falta.length) pg.teclas = ORDEM.split('').filter(c => (pg.teclas + falta.join('')).includes(c)).join('');
      }
    })));
  })();
  /* em qual tarefa de soma a questão mora: problema, 3 ou mais números, com reserva (soma das unidades passa de 9) ou simples */
  window.ALVO_SOMA = pg => { if (pg.tipo !== 'sum') return 'm1q'; /* problemas e o "Como se fala?" que vem depois */ const n = pg.itens[0]; if (n.length > 2) return 'm1n';
    let vai = 0; for (let k = 0; k < 4; k++) { const c = n.reduce((a, x) => a + Math.floor(x / 10 ** k) % 10, 0) + vai; if (c > 9) return 'm1r'; vai = 0; } return 'm1s'; };
  { const todas = window.MATERIAS[0].tarefas; soma.concat(turma).forEach(pg => todas.find(t => t.id === window.ALVO_SOMA(pg)).paginas.push(pg)); }
  window.TEMAS = {
    mat: [
      { nome: 'Números', icone: '🔢', sub: 'Dezenas, números trocados e leitura', subs: [{ nome: '', ids: ['m2', 'm3', 'm10', 'm1em1', 'md'] }] },
      { nome: 'Caligrafia', icone: '✏️', sub: 'Traçado e escrita dos algarismos', subs: [{ nome: '', ids: ['mtr', 'mq'] }] },
      { nome: 'Operações', icone: '➕', sub: 'Soma, subtração, multiplicação...', subs: [{ nome: 'Soma', ids: ['m1s', 'm1r', 'm1n', 'm1q'] }, { nome: 'Subtração', ids: ['s1'] }, { nome: 'Multiplicação', ids: [] }] }
    ],
    por: [
      { nome: 'Letras que ele troca', icone: '🔤', sub: 'T e D, E e I no fim, GU e QU, B e P, C e G, F e V, J e X, M no fim, M ou N guiada', subs: [{ nome: '', ids: ['ptd', 'pei', 'pgu', 'pbp', 'pcg', 'pfv', 'pjx', 'pmn', 'pmng'] }] },
      { nome: 'Frases', icone: '✂️', sub: 'Separar as palavras', subs: [{ nome: '', ids: ['psep'] }] },
      { nome: 'Achar o erro', icone: '🔎', sub: 'Qual palavra está errada?', subs: [{ nome: '', ids: ['perr'] }] },
      { nome: 'Palavras cruzadas', icone: '🧩', sub: 'Desafio · estrelas em dobro', subs: [{ nome: '', ids: ['pcz'] }] }
    ]
  };
})();
