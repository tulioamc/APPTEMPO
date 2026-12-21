// Metas de Rafa: nota atual = última registrada; resumo conta por nota; busca e filtro por grupo; tela desenha sem erro.
// Dados de exemplo inventados (os reais ficam só no banco).
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');
const EXEMPLO = {
  areas: [{ nome: 'AVDs', grupo: 'casa' }, { nome: 'Matemática', grupo: 'terapias' }],
  profissionais: [{ id: 'p1', nome: 'Profissional Um', papel: 'Teste', cor: '#2f6fd6' }, { id: 'familia', nome: 'Família', papel: 'Casa', cor: '#9a6b4b' }],
  metas: [
    { id: 'a', area: 'AVDs', profissional: 'familia', titulo: 'Amarrar o sapato', notas: [{ data: '2026-11-30', mes: true, nota: 'medio' }, { data: '2026-12-19', nota: 'bom' }], registros: [{ data: '2026-12-19', texto: 'fez sozinho' }] },
    { id: 'b', area: 'Matemática', profissional: 'p1', titulo: 'Números de 12 a 19', notas: [{ data: '2026-11-30', mes: true, nota: 'ruim' }] },
    { id: 'c', area: 'Matemática', profissional: 'p1', titulo: 'Divisão' },
  ],
  relatorios: [{ id: 'r1', data: '2026-12-16', profissional: 'p1', tipo: 'reuniao', titulo: 'Reunião de teste', palavras_chave: ['soma', 'leitura'], resumo: 'Resumo.' }],
};
const setup = (dados) => {
  const m = load(['js/store.js', 'js/colors.js', 'js/domain.js', 'js/ui.js', 'aulas/padroes.js', 'js/rafa-metas.js'], ['db', 'VIEWS', 'RM', 'rmNotaAtual', 'rmMetasFiltradas', 'rmResumoHTML', 'rmRelsHTML', 'rmPeriodos', 'rmJuntaPeriodos', 'rmSecoes', 'rmPoeNota', 'rmResponsaveis', 'rmPodeMudar', 'rmEnvolvidosHTML', 'rmProfPill', 'rmDocErroCurto', 'rmAvalia', 'rmPontosDaQuestao', 'RMA', 'rmAvaliacaoHTML'],
    { VIEWS: {}, ACTIONS: {}, CHANGES: {}, S: {}, toast() {}, render() {}, go() {} });
  m.db.data = m.db.empty(); m.db.loaded = true;
  if (dados) m.db.setSetting('rafaMetas', JSON.parse(JSON.stringify(dados)));
  return m;
};
test('nota atual é a última; sem nota é "Não avaliado"', () => {
  const m = setup(EXEMPLO); const d = m.db.setting('rafaMetas');
  assert.equal(m.rmNotaAtual(d.metas[0]), 'bom');
  assert.equal(m.rmNotaAtual(d.metas[1]), 'ruim');
  assert.equal(m.rmNotaAtual(d.metas[2]), 'na');
});
test('busca sem acento e filtro por grupo e por nota', () => {
  const m = setup(EXEMPLO); const d = m.db.setting('rafaMetas');
  m.RM.q = 'matematica'; assert.deepEqual(m.rmMetasFiltradas(d).map(x => x.id), ['b', 'c']);
  m.RM.q = ''; m.RM.grupo = 'casa'; assert.deepEqual(m.rmMetasFiltradas(d).map(x => x.id), ['a']);
  m.RM.grupo = 'todas'; m.RM.nota = 'ruim'; assert.deepEqual(m.rmMetasFiltradas(d).map(x => x.id), ['b']);
  m.RM.nota = '';
});
test('resumo mostra contagem e "pedem foco"; tela desenha com e sem dados', () => {
  const m = setup(EXEMPLO); const d = m.db.setting('rafaMetas');
  const r = m.rmResumoHTML(d);
  assert.match(r, /Bem ruim <b class="mono">1<\/b>/);
  assert.match(r, /Pedem foco agora/);
  assert.match(m.rmRelsHTML(d), /Reunião de teste/);
  let v = m.VIEWS.rafametas(); assert.equal(v.title, 'Metas de Rafa'); assert.match(v.html, /data-act="rm-area" data-v="AVDs"/); assert.doesNotMatch(v.html, /Amarrar o sapato/);
  m.RM.areas.add('AVDs'); m.RM.abertas.add('a'); v = m.VIEWS.rafametas(); assert.match(v.html, /Amarrar o sapato/); assert.match(v.html, /Anotações desse período/);
  const vazio = setup(null).VIEWS.rafametas(); assert.match(vazio.html, /ainda não foram carregadas/);
  assert.doesNotMatch(v.html, /Reunião de teste/);
  const rv = m.VIEWS.rafarels(); assert.equal(rv.title, 'Relatórios de Rafa'); assert.match(rv.html, /Reunião de teste/); assert.match(rv.html, /data-rm-rq/);
  m.RM.rq = 'leitura'; assert.match(m.rmRelsHTML(d), /1 de 1/); m.RM.rq = 'nada disso'; assert.match(m.rmRelsHTML(d), /Nenhum relatório/); m.RM.rq = '';
  m.RM.q = 'leitura'; assert.match(m.rmRelsHTML(d), /Reunião de teste/); m.RM.q = '';
});

test('períodos: nota antiga do doc vira período; anotações ficam com a última nota antes delas', () => {
  const m = setup(EXEMPLO);
  const meta = { id: 'x', notas: [{ data: '2026-11-30', mes: true, nota: 'medio' }, { data: '2026-12-19', nota: 'bom' }],
    registros: [{ data: '2026-09-20', texto: 'antes' }, { data: '2026-09-29', texto: 'Nota 2 de 3.' }, { data: '2026-10-02', texto: 'outubro' }, { data: '2026-12-01', texto: 'dezembro' }, { data: '2026-12-19', texto: 'hoje' }] };
  const p = m.rmPeriodos(meta);
  // a nota antiga (com 1 anotação) junta com a nota de nov, que não tinha anotação em nov (V3.05.12)
  assert.deepEqual(p.map(x => x.antes ? 'antes' : x.antiga ? 'antiga' + x.antiga.n : x.nota.nota), ['antes', 'medio', 'bom']);
  assert.deepEqual(p.map(x => x.regs.map(r => r.texto)), [['antes'], ['outubro', 'dezembro'], ['hoje']]);
  assert.equal(p[1].juntou.n, '2');
});
test('relatório: o índice do doc some e as seções começam no texto', () => {
  const m = setup(EXEMPLO);
  const s = m.rmSecoes([['p', 'Nome \n01.01.2026'], ['h', 'RESUMO'], ['p', 'r'], ['h', 'ÍNDICE'], ['li', 'A'], ['h', 'A'], ['h', 'B'], ['p', 'texto a'], ['h', 'C'], ['p', 'texto c']]);
  assert.deepEqual(s.map(x => x.titulo), ['RESUMO', 'B', 'C']);
});

test('nota pela lista: a da linha troca com a data de hoje; nota antiga do histórico é marcada para pedir confirmação', () => {
  const m = setup(EXEMPLO);
  m.RM.areas.add('AVDs'); m.RM.abertas.add('a'); const v = m.VIEWS.rafametas().html;
  assert.match(v, /data-act="rm-nsel" data-id="a" aria-haspopup/);
  assert.match(v, /data-act="rm-nsel" data-id="a" data-k="0"[^>]*pede confirmação/);
  assert.match(v, /data-act="rm-nsel" data-id="a" data-k="1"[^>]*Clique para (trocar a nota|dar a nota deste mês)/);
  const mm = { notas: [{ data: '2026-12-19', nota: 'bom', doc: true }] };
  m.rmPoeNota(mm, '2026-12-19', 'otimo'); assert.equal(mm.notas.length, 1); assert.equal(mm.notas[0].nota, 'otimo'); assert.deepEqual(mm.notas[0].docAntes, { data: '2026-12-19', nota: 'bom' });
  m.rmPoeNota(mm, '2026-12-20', 'medio'); assert.equal(mm.notas.length, 2);
});

test('quem pode mudar: Tulio sempre; terapeutas da meta ou, sem elas, as da área (pode ter mais de uma); nota nova guarda quem deu', () => {
  const m = setup(EXEMPLO);
  const d = { areas: [{ nome: 'Fono', responsaveis: ['p1', 'p3'] }, { nome: 'AVDs', responsaveis: [] }], metas: [] };
  const m1 = { area: 'Fono' }, m2 = { area: 'Fono', responsaveis: ['p2'] }, m3 = { area: 'AVDs' };
  assert.deepEqual(m.rmResponsaveis(d, m1), ['p1', 'p3']); assert.deepEqual(m.rmResponsaveis(d, m2), ['p2']); assert.deepEqual(m.rmResponsaveis(d, m3), []);
  assert.equal(m.rmPodeMudar(d, m3), true);
  assert.equal(m.rmPodeMudar(d, m1, 'p1'), true); assert.equal(m.rmPodeMudar(d, m1, 'p3'), true); assert.equal(m.rmPodeMudar(d, m2, 'p1'), false); assert.equal(m.rmPodeMudar(d, m3, 'p1'), false);
  const mm = {}; m.rmPoeNota(mm, '2026-12-19', 'bom'); assert.equal(mm.notas[0].por, 'tulio'); assert.ok(mm.notas[0].em);
});

test('gráfico de evolução: só com a meta aberta e 2 notas ou mais; um ponto por nota, com a cor dela', () => {
  const m = setup(EXEMPLO);
  m.RM.areas.add('AVDs'); m.RM.areas.add('Matemática'); assert.doesNotMatch(m.VIEWS.rafametas().html, /rm-graf/);
  m.RM.abertas.add('a'); m.RM.abertas.add('b'); const v = m.VIEWS.rafametas().html;
  assert.equal((v.match(/class="rm-graf"/g) || []).length, 1);
  assert.match(v, /Evolução das notas: Médio \(nov\/2026\), Bom \(/);
  assert.equal((v.match(/class="rm-gp"/g) || []).length, 2);
});

test('quem está envolvido: lista da meta, lugar do título ou a pessoa; pílula escura tem letra branca', () => {
  const m = setup(EXEMPLO); const d = m.db.setting('rafaMetas');
  assert.match(m.rmEnvolvidosHTML({ titulo: 'Reduzir telas: casa da Amanda', profissional: 'familia' }, d), />Família</);
  assert.equal((m.rmEnvolvidosHTML({ titulo: 'X', envolvidos: ['familia', 'Casa da avó'] }, d).match(/Família/g) || []).length, 1);
  assert.match(m.rmEnvolvidosHTML({ titulo: 'X', profissional: 'p1' }, d), />Profissional Um</);
  const dois = m.rmEnvolvidosHTML({ titulo: 'X', envolvidos: ['p1', 'Escola'] }, d); assert.match(dois, />Profissional Um</); assert.match(dois, />Escola</);
  assert.match(m.rmProfPill({ nome: 'Escura', cor: '#13998a' }), /--tt:#FFFFFF/);
  assert.doesNotMatch(m.rmProfPill({ nome: 'Clara', cor: '#FBE7A6' }), /--tt:#FFFFFF/);
});
test('erro do doc em poucas palavras', () => {
  const m = setup(EXEMPLO);
  assert.equal(m.rmDocErroCurto({ erro: 'sem-permissao', detalhe: 'Google Docs API has not been used in project 1 before or it is disabled' }), 'API do Docs desligada');
  assert.equal(m.rmDocErroCurto({ erro: 'google token: {"error":"invalid_grant"}' }), 'conectar de novo');
  assert.equal(m.rmDocErroCurto({ erro: 'aba METAS 2026 não encontrada no doc' }), 'aba não achada');
});

test('filtro por quem está envolvido', () => {
  const m = setup(EXEMPLO); const d = m.db.setting('rafaMetas');
  m.RM.quem = 'p1'; assert.deepEqual(m.rmMetasFiltradas(d).map(x => x.id), ['b', 'c']);
  m.RM.quem = 'familia'; assert.deepEqual(m.rmMetasFiltradas(d).map(x => x.id), ['a']); m.RM.quem = '';
  assert.match(m.rmResumoHTML(d), /data-act="rm-fquem" data-v="p1"/);
});

test('junta período sem nota (1 anotação) com a nota seguinte sem anotação no mês; nada some', () => {
  const m = setup(EXEMPLO);
  const meta = { notas: [{ data: '2026-11-30', mes: true, nota: 'precisa' }], registros: [{ data: '2026-09-29', texto: 'Nota 1 de 3.' }, { data: '2026-10-03', texto: 'cortar com a faca' }] };
  const p = m.rmPeriodos(meta);
  assert.equal(p.length, 1); assert.equal(p[0].nota.nota, 'precisa'); assert.deepEqual(p[0].regs.map(r => r.texto), ['cortar com a faca']); assert.equal(p[0].juntou.n, '1');
  const dois = { notas: [{ data: '2026-11-30', mes: true, nota: 'precisa' }], registros: [{ data: '2026-10-02', texto: 'a' }, { data: '2026-10-10', texto: 'b' }] };
  assert.equal(m.rmPeriodos(dois).length, 2);
  const depois = { notas: [{ data: '2026-11-30', mes: true, nota: 'medio' }], registros: [{ data: '2026-10-10', texto: 'a' }, { data: '2026-12-06', texto: 'b' }] };
  const pd = m.rmPeriodos(depois); assert.equal(pd.length, 1); assert.deepEqual(pd[0].regs.map(r => r.texto), ['a', 'b']);
  const longe = { notas: [{ data: '2026-11-30', mes: true, nota: 'medio' }], registros: [{ data: '2026-06-01', texto: 'a' }] };
  assert.equal(m.rmPeriodos(longe).length, 2);
});

test('aba Metas do mês em cima do box Pedem foco (dados do banco)', () => {
  const m = setup(EXEMPLO); const d = m.db.setting('rafaMetas');
  assert.doesNotMatch(m.rmResumoHTML(d), /rm-abas/);
  const mes = new Date().toISOString().slice(0, 7);
  m.db.setSetting('rafaPlanoMes', { [mes]: { titulo: 'Metas do teste', resumo: 'R', blocos: [{ titulo: 'Português', itens: ['T e D'] }], falta: ['Teste do mês'] } });
  assert.match(m.rmResumoHTML(d), /data-act="rm-faba" data-v="mes"[^>]*>Metas do teste</);
  const h = m.rmResumoHTML(d); // abre na aba do mês assert.match(h, /T e D/); assert.match(h, /Ainda falta programar/); assert.doesNotMatch(h, /<h3>Pedem foco agora/);
  m.RM.focoAba = 'foco'; assert.match(m.rmResumoHTML(d), /<h3>Pedem foco agora/); m.RM.focoAba = 'mes';
});

test('avaliação do mês: acerto de primeira por fundamento, mais erra e pode sair (5+ respostas, 90%+)', () => {
  const m = setup(EXEMPLO);
  const pgT = { t: 'Complete', tipo: 'letra', palavra: 'PATO', hab: 'T e D' }, pgN = { t: 'Conte', tipo: 'du', itens: [14] };
  const ses = (ini, erros) => ({ dados: { quem: 'rafael', tarefa: 'm3p1', inicio: ini, paginas: [pgT, pgN], pg: [{ feito: 1, ...(erros ? { erros: [{ v: 'D' }] } : {}) }, { feito: 1 }] } });
  const dez = Date.parse('2026-12-10T15:00:00Z');
  const l = [ses(dez, true), ses(dez, false), ses(dez, false), ses(dez, false), ses(dez, false), { dados: { quem: 'adulto', paginas: [pgT], pg: [{ feito: 1 }] } }, ses(Date.parse('2026-11-10T15:00:00Z'), true)];
  const a = m.rmAvalia(l, '2026-12');
  assert.equal(a.tot, 10); assert.equal(a.ok, 9);
  assert.deepEqual(a.hab['T e D'], { n: 5, ok: 4, mat: 'Português' }); assert.deepEqual(a.hab['13 a 19 × 30 a 90'], { n: 5, ok: 5, mat: 'Matemática' });
  assert.equal(a.erra[0].nome, 'Complete: PATO'); assert.equal(a.acerta[0].nome, 'Conte: 14');
});

test('pontos que não melhoram: mesma regra do Aulinhas', () => {
  const m = setup(EXEMPLO);
  const pg = { t: 'Complete', tipo: 'letra', palavra: 'PATO', hab: 'T e D' };
  const dia = (d, certos, total) => ({ dados: { quem: 'rafael', inicio: Date.parse(d + 'T15:00:00Z'), paginas: Array(total).fill(pg), pg: Array.from({ length: total }, (_, i) => i < certos ? { feito: 1 } : { feito: 1, erros: [{}] }) } });
  let a = m.rmAvalia([dia('2026-12-10', 3, 5), dia('2026-12-12', 3, 5)], '2026-12');
  assert.equal(a.parados.length, 1); assert.equal(a.parados[0].nome, 'T e D');
  a = m.rmAvalia([dia('2026-12-10', 3, 5), dia('2026-12-12', 5, 5)], '2026-12'); assert.equal(a.parados.length, 0); assert.equal(a.acompanhados, 1);
});

test('fundamentos ordenam da pior para a melhor nota; sem respostas fica no fim', () => {
  const m = setup(EXEMPLO);
  const pg = (hab) => ({ t: 'Q', tipo: 'x', palavra: hab, hab });
  const sess = { dados: { quem: 'rafael', inicio: Date.parse('2026-12-10T15:00:00Z'), paginas: [pg('A'), pg('B'), pg('B')], pg: [{ feito: 1 }, { feito: 1 }, { feito: 1, erros: [{}] }] } };
  Object.assign(m.RMA, { mes: '2026-12', sessoes: [sess], rodando: false, erro: '' }); m.RM.avAberta = true;
  const pl = { mes: '2026-12', fundamentos: ['A', 'C', 'B'] };
  const ordem = (h) => [...h.matchAll(/rm-av-f"><span>([ABC])</g)].map(x => x[1]);
  assert.deepEqual(ordem(m.rmAvaliacaoHTML(pl)), ['A', 'C', 'B']);
  m.RM.avOrdem = 'pior'; assert.deepEqual(ordem(m.rmAvaliacaoHTML(pl)), ['B', 'A', 'C']);
  m.RM.avOrdem = 'melhor'; assert.deepEqual(ordem(m.rmAvaliacaoHTML(pl)), ['A', 'B', 'C']);
  m.RM.avOrdem = ''; m.RM.avAberta = false;
});

test('filtro por matéria na Avaliação: as matérias vêm dos dados', () => {
  const m = setup(EXEMPLO);
  const sess = { dados: { quem: 'rafael', inicio: Date.parse('2026-12-10T15:00:00Z'), paginas: [{ t: 'Complete', tipo: 'letra', palavra: 'PATO', hab: 'T e D' }, { t: 'Conte', tipo: 'du', itens: [14], hab: 'Dezenas' }], pg: [{ feito: 1, erros: [{}] }, { feito: 1, erros: [{}] }] } };
  Object.assign(m.RMA, { mes: '2026-12', sessoes: [sess], rodando: false, erro: '' }); m.RM.avAberta = true;
  const pl = { mes: '2026-12', fundamentos: ['T e D', 'Dezenas'] };
  let h = m.rmAvaliacaoHTML(pl); assert.match(h, /data-act="rm-av-mat" data-v="Português"/); assert.match(h, /data-v="Matemática"/);
  m.RM.avMat = 'Português'; h = m.rmAvaliacaoHTML(pl); assert.match(h, />T e D</); assert.doesNotMatch(h, />Dezenas</); assert.doesNotMatch(h, /Conte: 14/);
  m.RM.avMat = ''; m.RM.avAberta = false;
});

test('ordenar em pílulas e listas de questões com chevron (fechadas)', () => {
  const m = setup(EXEMPLO);
  const sess = { dados: { quem: 'rafael', inicio: Date.parse('2026-12-10T15:00:00Z'), paginas: [{ t: 'Complete', tipo: 'letra', palavra: 'PATO', hab: 'T e D' }], pg: [{ feito: 1, erros: [{}] }] } };
  Object.assign(m.RMA, { mes: '2026-12', sessoes: [sess], rodando: false, erro: '' }); m.RM.avAberta = true;
  const pl = { mes: '2026-12', fundamentos: ['T e D'] };
  let h = m.rmAvaliacaoHTML(pl);
  assert.match(h, /data-act="rm-av-ord" data-v="pior"[^>]*>Mais errada primeiro/); assert.match(h, /data-act="rm-av-q" data-v="erra"/); assert.doesNotMatch(h, /Complete: PATO/);
  m.RM.avQ.erra = true; h = m.rmAvaliacaoHTML(pl); assert.match(h, /Complete: PATO/); m.RM.avQ.erra = false; m.RM.avAberta = false;
});

test('conta por lacuna e tentativa até ficar certa; trocas com direção', () => {
  const m = setup(EXEMPLO);
  // exemplo do Tulio: -OMA-E, TOMADE e depois TOMATE
  const toma = { tipo: 'letra', palavra: 'TOMATE', falta: [0, 4], hab: 'T e D' };
  assert.deepEqual(m.rmPontosDaQuestao(toma, 'T e D', { erros: [{ t: 1, v: 'TOMADE' }] }), [['T e D', true], ['T e D', false], ['T e D', true]]);
  const pg = { tipo: 'letra', palavra: 'DIAMANTE', falta: [0, 6, 7], hab: 'T e D' };
  assert.deepEqual(m.rmPontosDaQuestao(pg, 'T e D', { erros: [{ t: 1, v: 'DIAMANTI' }, { t: 2, v: 'DIAMANDI' }, { t: 3, v: 'DIAMANDE' }] }),
    [['T e D', true], ['D e T depois do N', true], ['E ou I no fim', false], ['E ou I no fim', false], ['E ou I no fim', true]]);   // o T logo depois do N tem ponto próprio (21/12)
  assert.deepEqual(m.rmPontosDaQuestao({ tipo: 'letra', palavra: 'PATO', falta: 2 }, 'T e D', {}), [['T e D', true]]);
  const sess = (pgx, erros) => ({ dados: { quem: 'rafael', inicio: Date.parse('2026-12-10T15:00:00Z'), paginas: [pgx], pg: [{ feito: 1, erros }] } });
  const a = m.rmAvalia([sess(toma, [{ t: 1, v: 'TOMADE' }]), sess({ tipo: 'letra', palavra: 'DADO', falta: [0], hab: 'T e D' }, [{ t: 1, v: 'TADO' }])], '2026-12');
  assert.deepEqual([a.hab['T e D'].n, a.hab['T e D'].ok], [5, 3]);
  assert.deepEqual(a.trocas.map(t => `${t.esperado}>${t.escrito}:${t.n}`).sort(), ['D>T:1', 'T>D:1']);
});

test('relatório completo do mês e meses anteriores', () => {
  const m = setup(EXEMPLO);
  const pgs = [{ t: 'Complete', tipo: 'letra', palavra: 'TOMATE', falta: [0, 4], hab: 'T e D' }, { t: 'Conte', tipo: 'du', itens: [14], hab: '13 a 19 × 30 a 90' }];
  const ses = (d, erros) => ({ dados: { quem: 'rafael', inicio: Date.parse(d + 'T15:00:00Z'), paginas: pgs, pg: [{ feito: 1, s: 10, erros }, { feito: 1, s: 20, erros: [{ v: '41' }] }] } });
  Object.assign(m.RMA, { mes: 'tudo', sessoes: [ses('2026-11-20', []), ses('2026-12-10', [{ t: 1, v: 'TOMADE' }]), ses('2026-12-12', [])], rodando: false, erro: '' });
  m.db.setSetting('rafaPlanoMes', { '2026-12': { titulo: 'Metas de dezembro', fundamentos: ['T e D'] } });
  m.RM.relMes = '2026-12';
  const h = m.VIEWS.rafaaval().html;
  assert.match(h, /Por fundamento/); assert.match(h, /T virou D/); assert.match(h, /Por número/); assert.match(h, /<b>14<\/b>/); assert.match(h, /41/); assert.match(h, /Por dia/);
  assert.match(h, /data-act="rm-rel-mes" data-v="2026-11"/);
  m.RM.relMes = '';
});

test('padrões de erro entram na avaliação e no relatório', () => {
  const m = setup(EXEMPLO);
  const pgs = [{ t: 'Escreva', tipo: 'escreve', palavra: 'PANDA', hab: 'T e D' }, { t: 'Escreva', tipo: 'escreve', palavra: 'DENTE', hab: 'T e D' }, { t: 'Ouça', tipo: 'dictation', itens: [17], hab: '13 a 19 × 30 a 90' }];
  const ses = { dados: { quem: 'rafael', inicio: Date.parse('2026-12-19T15:00:00Z'), paginas: pgs, pg: [{ feito: 1, erros: [{ e: 'PANDA', v: 'PANTA' }] }, { feito: 1, erros: [{ e: 'DENTE', v: 'DENDE' }] }, { feito: 1, erros: [{ e: 17, v: '77' }, { e: 17, v: '67' }] }] } };
  const a = m.rmAvalia([ses], '2026-12');
  assert.deepEqual(a.padroes.map(p => p.id).sort(), ['nd-nt', 'teen-dezena']);
  Object.assign(m.RMA, { mes: 'tudo', sessoes: [ses], rodando: false, erro: '' }); m.RM.avAberta = true;
  m.db.setSetting('rafaPlanoMes', { '2026-12': { titulo: 'Metas de dezembro', fundamentos: ['T e D'] } });
  const h = m.rmAvaliacaoHTML({ mes: '2026-12', fundamentos: ['T e D'] });
  assert.match(h, /Padrões de erro/); assert.match(h, /D e T depois do N/); assert.match(h, /DEZ \+ SETE/);
});
