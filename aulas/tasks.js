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
      prob('Sonic tinha 23 anéis. Pegou mais 14. Quantos anéis ele tem agora?', [23, 14], ['sonic-1']),
      prob('Robotnik fez 142 robôs grandes e 135 robôs pequenos. Quantos robôs ele fez?', [142, 135]),
      prob('Knuckles quebrou 8 pedras. Depois quebrou mais 5. Quantas pedras ele quebrou?', [8, 5], ['knuckles-1']),
      prob('Sonic deu 27 voltas na pista. Metal Sonic deu 18. Quantas voltas eles deram juntos?', [27, 18], ['sonic-2']),
      prob('Na oficina do Tails há 2 aviões, 3 carros e 4 robôs. Quantos brinquedos são?', [2, 3, 4], ['tails-1']),
      prob('Shadow pegou 7 anéis, depois 5 e depois 4. Quantos anéis ele pegou?', [7, 5, 4], ['shadow-1']),
      prob('Sonic e Tails acharam 3 esmeraldas, 2 escudos, 1 mola e 2 anéis. Quantas coisas eles acharam?', [3, 2, 1, 2], ['sonic-3', 'tails-1']),
      prob('Sonic pegou 6 anéis, Tails 5, Knuckles 3 e Amy 4. Quantos anéis eles pegaram juntos?', [6, 5, 3, 4], ['sonic-1', 'knuckles-2', 'amy', 'tails-2'])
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

  /* Cada atividade tem no máximo 30 questões. As maiores foram divididas em partes.
     grupo = nome da tarefa na tela; nome = parte. Ids novos: os relatórios antigos usam legado.js. */
  const T = (id, grupo, nome, sub, paginas) => ({ id, grupo, nome, sub, paginas });
  window.MATERIAS = [
    { id: 'mat', nome: 'MATEMÁTICA', tarefas: [
      T('m1p1', 'Tarefa 1 · Somar', 'Parte 1', 'Somas simples, 2 e 3 algarismos', soma.slice(0, 25)),
      T('m1p2', 'Tarefa 1 · Somar', 'Parte 2', 'Somas com reserva (vai um)', soma.slice(25, 45)),
      T('m1p3', 'Tarefa 1 · Somar', 'Parte 3', 'Somar 3 e 4 números', soma.slice(45).filter(pg => pg.tipo !== 'problem')),
      T('m1p4', 'Tarefa 1 · Somar', 'Parte 4', 'Problemas com Sonic e amigos', soma.slice(45).filter(pg => pg.tipo === 'problem')),
      T('m2', 'Tarefa 2 · 12, 20 e 21', 'Atividade completa', 'Contar, pintar, ouvir, ligar, dinheiro e ditado', n),
      T('m3p1', 'Tarefa 3 · 13 e 30 até 19 e 90', 'Parte 1', 'Contar, pintar e escolher', m.slice(0, 16)),
      T('m3p2', 'Tarefa 3 · 13 e 30 até 19 e 90', 'Parte 2', 'Ouvir, ligar, dinheiro e ditado', m.slice(16)),
      T('mtr', 'Traçado · 2, 5, 6 e 9', 'Atividade completa', 'Sem sair da faixa · precisa de lápis', tr),
      T('mq1', 'Qual número é…? · invertidos', 'Parte 1', '2 e 5: contas e leitura, escolher o certo e escrever', qi1),
      T('mq2', 'Qual número é…? · invertidos', 'Parte 2', '6, 9, 7, 3 e 1: contas e leitura, escolher o certo e escrever', qi2),
      T('m10', 'Tarefa 4 · De 10 em 10 (60, 70, 80, 90)', 'Atividade completa', 'Do fácil ao difícil: completar a sequência, com números e por extenso', dez),
      T('mdp1', 'Desafio · cascas de banana', 'Parte 1', 'Ler e escrever: 9, 6, 2, 5, 69, 96, 16, 61, 19, 91', des.slice(0, 14)),
      T('mdp2', 'Desafio · cascas de banana', 'Parte 2', 'Ler e escrever: 13, 31, 25, 52, 12, 21 e mais', des.slice(14))
    ] },
    { id: 'por', nome: 'PORTUGUÊS', tarefas: [] }
  ];
  /* temas da Matemática: tema > (subtema) > tarefas. Para acrescentar uma tarefa, ponha o id dela em ids. */
  window.TEMAS = {
    mat: [
      { nome: 'Números', icone: '🔢', sub: 'Dezenas, números trocados e leitura', subs: [{ nome: '', ids: ['m2', 'm3p1', 'm3p2', 'm10', 'mdp1', 'mdp2'] }] },
      { nome: 'Caligrafia', icone: '✏️', sub: 'Traçado e escrita dos algarismos', subs: [{ nome: '', ids: ['mtr', 'mq1', 'mq2'] }] },
      { nome: 'Operações', icone: '➕', sub: 'Soma, subtração, multiplicação...', subs: [{ nome: 'Soma', ids: ['m1p1', 'm1p2', 'm1p3', 'm1p4'] }, { nome: 'Subtração', ids: [] }, { nome: 'Multiplicação', ids: [] }] }
    ]
  };
})();
