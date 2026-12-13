/* Conteúdo das aulinhas. Cada página: {t: título, tipo, itens}. */
(function () {
  const sums = (t, list) => { const out = []; list.forEach(s => out.push({ t, tipo: 'sum', itens: [s.split('+').map(Number)] })); return out; };
  const prob = (q, nums) => ({ t: 'Problema', tipo: 'problem', q, itens: [nums] });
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
      prob('João tinha 3 maçãs e ganhou 4 laranjas. Quantas frutas ele tem?', [3, 4]),
      prob('Ana tinha 23 figurinhas e ganhou 14. Quantas ela tem agora?', [23, 14]),
      prob('A escola tem 142 meninos e 135 meninas. Quantos alunos são?', [142, 135]),
      prob('Pedro tinha 8 carrinhos e ganhou 5. Quantos carrinhos ele tem?', [8, 5]),
      prob('Bia leu 27 páginas ontem e 18 hoje. Quantas páginas ela leu?', [27, 18]),
      prob('Na mesa há 2 copos, 3 pratos e 4 colheres. Quantos objetos são?', [2, 3, 4]),
      prob('Lia comeu 7 uvas, depois 5 e depois 4. Quantas uvas ela comeu?', [7, 5, 4]),
      prob('No parque há 3 cães, 2 gatos, 1 pato e 2 pássaros. Quantos bichos são?', [3, 2, 1, 2]),
      prob('Davi juntou 6, 5, 3 e 4 moedas. Quantas moedas ele juntou?', [6, 5, 3, 4])
    ]);
  const n = [];
  const P = (t, tipo, itens, extra) => n.push(Object.assign({ t, tipo, itens }, extra));
  [12, 21, 20, 21, 20, 12].forEach(v => P('Conte e escreva o número', 'du', [v]));
  [12, 20, 21].forEach(v => P('Toque para pintar: barra = 10, bolinha = 1', 'paint', [v]));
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
  ['2', '5'].forEach(d => { P('Comece na bolinha e siga a seta', 'trace', [d], { modo: 'guia' }); P('Passe o lápis por cima', 'trace', [d], { modo: 'pontos' }); P('Agora escreva sozinho', 'trace', [d], { modo: 'livre' }); });

  /* Tarefa 3: pares 13/30 a 19/90, misturados */
  const m = [];
  const Q = (t, tipo, itens, extra) => m.push(Object.assign({ t, tipo, itens }, extra));
  [14, 70, 16, 30, 19, 50].forEach(v => Q('Conte e escreva o número', 'du', [v]));
  [17, 60, 13, 80].forEach(v => Q('Toque para pintar: barra = 10, bolinha = 1', 'paint', [v], { barras: 9 }));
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

  /* Traçado: 2, 5, 6 e 9 (os que ele inverte). A bolinha amarela mostra o caminho. */
  const tr = [];
  ['2', '5', '6', '9'].forEach(d => { tr.push({ t: 'Siga a bolinha amarela com o lápis', tipo: 'trace', itens: [d], modo: 'guia' }, { t: 'Passe o lápis por cima, começando na bolinha', tipo: 'trace', itens: [d], modo: 'pontos' }, { t: 'Agora escreva sozinho', tipo: 'trace', itens: [d], modo: 'livre' }); });

  window.MATERIAS = [
    { id: 'mat', nome: 'MATEMÁTICA', tarefas: [{ id: 'mat1b', nome: 'Tarefa 1', sub: 'Somar', paginas: soma }, { id: 'mat2b', nome: 'Tarefa 2', sub: '12, 20 e 21', paginas: n }, { id: 'mat3', nome: 'Tarefa 3', sub: '13 e 30 até 19 e 90', paginas: m }, { id: 'mattr', nome: 'Traçado', sub: '2, 5, 6 e 9', paginas: tr }] },
    { id: 'por', nome: 'PORTUGUÊS', tarefas: [] }
  ];
})();
