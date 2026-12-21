/* Padrões de erro do Rafa (Tulio, 21/12/2026): o mesmo cálculo no relatório do Aulinhas (Área do adulto) e na Avaliação do Tempo (Metas de Rafa).
   Lê os erros de cada questão ({ e: esperado, v: o que ele respondeu }) e acha padrões que se repetem, com o nome que a pedagogia usa.
   Fontes dos nomes:
   - Português: classificação dos erros ortográficos de Zorzi (Zorzi e Ciasca, Revista CEFAC, 2008): trocas surdas/sonoras, apoio na oralidade,
     representações múltiplas; trocas de sonoridade na escrita infantil (Cristofolini, Working Papers em Linguística, UFSC, 2011).
   - Matemática: transcodificação numérica (erros léxicos e sintáticos, Orozco e Hederich; justaposição, Orozco), resumidos no capítulo
     "Transcodificação Numérica" do LEDUM/UFC.
   - GU e QU (Tulio, 21/12): regularidade contextual (Morais, "Ortografia: ensinar e aprender"): o G antes de E e I soa J, e para o som de
     GUE/GUI vai o U; o Q vem sempre com U. Esquecer o U é omissão de letra; pôr U onde não precisa é generalização de regra (Zorzi).
   - "D e T depois do N" e "outra palavra para a figura" são o que os dados do Rafa mostraram; não achei estudo que fale deles com esse recorte.
   O detector de contexto é genérico: se uma troca se concentra depois de uma letra (ou no começo/fim da palavra), ele mostra isso sozinho. */
const PadroesErro = (() => {
  const SONORA = { T: 'D', D: 'T', P: 'B', B: 'P', F: 'V', V: 'F', C: 'G', G: 'C', X: 'J', J: 'X', S: 'Z', Z: 'S' };
  const SURDAS = 'TPFCXS';
  const MIN = 2; /* um padrão aparece com 2 ocorrências ou mais */
  const CAT = {
    'nd-nt': { mat: 'por', nome: 'D e T depois do N', termo: 'Troca surda/sonora num lugar só: logo depois do N',
      explica: 'Depois do N a voz já está vibrando, e o T e o D soam quase iguais. Ele troca nos dois sentidos (DENTE vira DENDE, PANDA vira PANTA): está tentando acertar sem ter ainda a regra para esse lugar.',
      sug: 'Treinar ND contra NT (PANDA, MUNDO, VENTO, SANTO). Peça para ele falar a palavra devagar com a mão na garganta: no D vibra, no T não.' },
    'surda-sonora': { mat: 'por', nome: 'Troca surda/sonora', termo: 'Trocas surdas/sonoras (Zorzi): T/D, P/B, F/V, C/G, X/J',
      explica: 'São pares de letras que só mudam pela vibração da voz. É uma das categorias de erro mais descritas na escrita infantil.',
      sug: 'Mão na garganta para sentir a vibração, palavra falada devagar, e as duas letras sempre juntas entre as opções.' },
    'e-i-fim': { mat: 'por', nome: 'E com som de I no fim', termo: 'Apoio na oralidade (Zorzi): escreve como fala',
      explica: 'No fim da palavra o E soa como I (DENTE, PENTE). Ele escreve o som que ouve, não a letra.',
      sug: 'Lembrar a regra: no fim, quando soa I fraquinho, quase sempre é E. Só E e I entre as opções.' },
    'm-n-fim': { mat: 'por', nome: 'N no lugar do M no fim', termo: 'Representações múltiplas (Zorzi): o mesmo som com duas letras',
      explica: 'O som nasal do fim pode ser M ou N, e só a regra decide. No fim da palavra é M (TREM, PUDIM).',
      sug: 'Regra curta: no fim da palavra, o nasal é M.' },
    'gu-qu': { mat: 'por', nome: 'Esqueceu o U do GU e do QU', termo: 'Omissão de letra numa regularidade contextual (Morais): GUE/GUI e QUE/QUI levam U',
      explica: 'O G antes de E e I tem som de J (GELO, GIRAFA). Para soar GUE e GUI, precisa do U (GUITARRA, FOGUETE). O Q vem sempre com U (QUEIJO). Ele escreve só o som que ouve e o U, que não se fala, fica de fora.',
      sug: 'Ler em voz alta como ficou sem o U (GITARRA soa JITARRA) e comparar com a palavra certa. Banco "GU e QU" no Aulinhas.' },
    'gu-sobra': { mat: 'por', nome: 'Pôs U onde não precisa (GUELO)', termo: 'Generalização de regra (Zorzi): usa a regra nova onde ela não vale',
      explica: 'Ele aprendeu que GUE e GUI levam U e passou a pôr o U também onde o G tem som de J (GELO, GIRAFA).',
      sug: 'Separar os dois sons: GE e GI soam JE e JI, sem U; GUE e GUI soam GUE e GUI, com U.' },
    'outra-palavra': { mat: 'por', nome: 'Escreveu outro nome para a figura', termo: 'Não é erro de escrita: ele deu outro nome certo para o desenho',
      explica: 'Ele reconheceu o desenho e escreveu outra palavra (FOTO virou CAMERA, RODA virou PNEU). Isso mede a figura, não a ortografia.',
      sug: 'A figura foi trocada ou a voz passa a dizer a palavra. Essas respostas não contam como erro de escrita.' },
    'tecla': { mat: '', nome: 'Apertou a mesma tecla várias vezes', termo: 'Sinal de cansaço ou de atenção dispersa',
      explica: 'Uma resposta como OOOOOOO não é tentativa de escrever: costuma aparecer quando ele cansou ou se distraiu.',
      sug: 'Uma pausa curta depois de uns 15 minutos, ou atividades Média ou Curta.' },
    'teen-dezena': { mat: 'mat', nome: '13 a 19: acerta a unidade e erra a dezena', termo: 'Erro léxico na transcodificação: o "dez" do começo não vira 1',
      explica: 'Ele ouve "dezessete", escreve o 7 certo, mas põe outro algarismo na frente (77, 67, 07). Ele ainda não liga o "dez" ao 1.',
      sug: 'Partir a palavra: DEZ + SETE = 17. O dez do começo é sempre o 1 da frente.' },
    'teen-enta': { mat: 'mat', nome: 'Trocou -ze por -enta (13 e 30)', termo: 'Erro léxico: confunde os números de 13 a 19 com as dezenas redondas',
      explica: 'Treze e trinta, catorze e quarenta começam com o mesmo som. Ele troca a família do número.',
      sug: 'Comparar os dois lado a lado (14 e 40) dizendo quantas dezenas cada um tem.' },
    'como-fala': { mat: 'mat', nome: 'Escreveu como se fala (19 vira 109)', termo: 'Erro sintático por justaposição: um pedaço escrito para cada palavra falada',
      explica: 'Ele escreve o "dez" (10) e depois o "nove" (9), um do lado do outro, em vez de juntar num número só.',
      sug: 'Mostrar que dezenove tem só 2 algarismos: 1 dezena e 9 unidades.' },
    'inverte': { mat: 'mat', nome: 'Inverteu a ordem dos algarismos (12 e 21)', termo: 'Erro sintático de posição: a ordem dezena-unidade',
      explica: 'Os algarismos estão certos, mas na ordem trocada.', sug: 'Antes de escrever, falar qual é a dezena e qual é a unidade.' },
    'espelho': { mat: 'mat', nome: 'Algarismo espelhado (2 e 5, 6 e 9)', termo: 'Espelhamento (reversão) de algarismos',
      explica: 'Escolheu ou escreveu o algarismo virado ao contrário.', sug: 'Traçar o algarismo grande, com o ponto de começo marcado.' }
  };
  const repetida = v => typeof v === 'string' && v.length >= 4 && /^(.)\1+$/.test(v.toUpperCase());
  /* parecido: maior sequência comum (LCS) sobre o tamanho da palavra mais longa */
  function lcs(a, b) { const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = a[i - 1] === b[j - 1] ? d[i - 1][j - 1] + 1 : Math.max(d[i - 1][j], d[i][j - 1]); return d[m][n]; }
  const sem = s => String(s || '').toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-ZÇ]/g, '');
  /* Outra palavra: 3 letras ou mais, não é tecla repetida e quase nada em comum com a palavra certa (menos de 40%). */
  function outraPalavra(certa, escrita) {
    const a = sem(certa), b = sem(escrita); if (b.length < 3 || !a || repetida(b)) return false;
    return lcs(a, b) / Math.max(a.length, b.length) < .4;
  }
  /* GU e QU: a palavra escrita é a certa sem um U do GU (antes de E/I) ou do QU; ou o contrário, um U a mais depois do G */
  function semU(certa, escrita) {
    const a = sem(certa), b = sem(escrita); if (!a || b.length !== a.length - 1) return false;
    for (let k = 1; k < a.length; k++) if (a[k] === 'U' && (a[k - 1] === 'Q' || (a[k - 1] === 'G' && 'EI'.includes(a[k + 1] || ''))) && a.slice(0, k) + a.slice(k + 1) === b) return true;
    return false;
  }
  const uAMais = (certa, escrita) => semU(escrita, certa);
  const lugar = (w, k) => k === 0 ? 'no começo' : k === w.length - 1 ? 'no fim' : 'depois do ' + w[k - 1];
  /* Erros de Português: cada letra trocada, com o que vem antes (só quando a palavra escrita tem o mesmo tamanho) */
  function letras(e, v) {
    const a = String(e || '').toUpperCase(), b = String(v || '').toUpperCase(); if (!a || a.length !== b.length || a === b) return [];
    const out = []; for (let k = 0; k < a.length; k++) if (a[k] !== b[k] && b[k] !== '_' && b[k] !== '?') out.push({ k, de: a[k], para: b[k], antes: a[k - 1] || '', w: a, lugar: lugar(a, k) });
    return out;
  }
  /* Um erro → lista de [id do padrão, exemplo, extra] */
  function classifica(pg, er) {
    const { e, v } = er || {}, tipo = pg && pg.tipo, out = [];
    if (tipo === 'trace') return out;
    if (repetida(v)) return [['tecla', `${e} → ${v}`]];
    if (typeof e === 'string' && /^[A-ZÀ-ÚÇ]+$/.test(e)) {
      if (tipo === 'achaErro' && v === 'outra palavra') return out;
      if (semU(e, v)) return [['gu-qu', `${e} → ${String(v).toUpperCase()}`]];
      if (uAMais(e, v)) return [['gu-sobra', `${e} → ${String(v).toUpperCase()}`]];
      if (['escreve', 'cruzada'].includes(tipo) && outraPalavra(e, v)) return [['outra-palavra', `${e} → ${v}`]];
      letras(e, v).forEach(x => {
        const ex = `${x.w} → ${String(v).toUpperCase()}`;
        if (x.k === x.w.length - 1 && x.de === 'E' && x.para === 'I') return out.push(['e-i-fim', ex]);
        if (x.k === x.w.length - 1 && x.de === 'M' && x.para === 'N') return out.push(['m-n-fim', ex]);
        if (SONORA[x.de] === x.para) {
          if (x.antes === 'N' && 'TD'.includes(x.de)) out.push(['nd-nt', ex, x]);
          else out.push(['surda-sonora', ex, x]);
        }
      });
      return out;
    }
    if (typeof v === 'string' && /^\de$/.test(v) && Number(v[0]) !== Number(e)) return [['espelho', `${e} → ${v[0]} invertido`]];
    if (typeof e !== 'number') return out;
    const s = String(v == null ? '' : v).trim(), n = Number(s); if (!s || isNaN(n)) return out;
    if (e > 10 && e < 100 && e % 10 && s === String(e - e % 10) + (e % 10)) return [['como-fala', `${e} → ${s}`]];
    if (e > 12 && e < 20 && n === (e % 10) * 10) return [['teen-enta', `${e} → ${s}`]];
    if (e >= 30 && e < 100 && e % 10 === 0 && n === 10 + e / 10) return [['teen-enta', `${e} → ${s}`]];
    if (e >= 13 && e <= 19 && s.length === 2 && s[1] === String(e % 10) && s[0] !== '1') return [['teen-dezena', `${e} → ${s}`]];
    if (e >= 10 && e < 100 && e % 11 && s === String(e).split('').reverse().join('')) return [['inverte', `${e} → ${s}`]];
    if (e < 10 && n < 10 && ['25', '69'].includes([e, n].sort().join(''))) return [['espelho', `${e} → ${s}`]];
    return out;
  }
  /* itens: [{ pg, erros, dia }] (uma questão feita). Devolve os padrões com 2 ocorrências ou mais, do mais frequente para o menos. */
  function analisa(itens) {
    const P = {}, ctx = {};
    (itens || []).forEach(({ pg, erros, dia }) => (erros || []).forEach(er => classifica(pg, er).forEach(([id, ex, x]) => {
      const c = CAT[id], p = P[id] = P[id] || { id, ...c, n: 0, ex: {}, dias: {}, ult: '', dir: { sonorizou: 0, dessonorizou: 0 } };
      p.n++; p.ex[ex] = (p.ex[ex] || 0) + 1; if (dia) { p.dias[dia] = 1; if (dia > p.ult) p.ult = dia; }
      if (x && SONORA[x.de] === x.para) { p.dir[SURDAS.includes(x.de) ? 'sonorizou' : 'dessonorizou']++;
        /* contexto genérico: onde as trocas surdas/sonoras acontecem. Só na escrita livre (escrever pela figura, cruzadas):
           no completar a letra o lugar da lacuna foi escolhido por nós, e contaria o lugar da lacuna, não o dele. */
        if (!['escreve', 'cruzada'].includes(pg && pg.tipo)) return; const k = x.lugar; const z = ctx[k] = ctx[k] || { n: 0, ex: {} }; z.n++; z.ex[ex] = 1; }
    })));
    const lista = Object.values(P).filter(p => p.n >= MIN).map(p => {
      const exs = Object.entries(p.ex).sort((a, b) => b[1] - a[1]).map(([t, k]) => k > 1 ? `${t} (${k}×)` : t);
      return { ...p, exemplos: exs.slice(0, 5), nd: Object.keys(p.dias).length };
    });
    /* contexto que concentra metade das trocas surdas/sonoras (3 ou mais), fora o "depois do N", que já tem nome */
    const totSS = Object.values(ctx).reduce((a, z) => a + z.n, 0);
    Object.entries(ctx).filter(([k, z]) => k !== 'depois do N' && z.n >= 3 && z.n / totSS >= .5).forEach(([k, z]) => lista.push({
      id: 'ctx-' + k, mat: 'por', nome: `Trocas surdas/sonoras ${k}`, termo: 'Contexto que concentra as trocas (achado nos dados dele)',
      explica: `Metade ou mais das trocas de T/D, P/B, F/V, C/G e X/J acontecem ${k} da palavra.`, sug: `Treinar palavras com essas letras ${k}.`,
      n: z.n, exemplos: Object.keys(z.ex).slice(0, 5), nd: 0, ult: '' }));
    lista.forEach(p => { if (p.dir && (p.id === 'nd-nt' || p.id === 'surda-sonora')) {
      const { sonorizou: a, dessonorizou: b } = p.dir; p.direcao = a && b ? `nos dois sentidos: ${a}× trocou a surda pela sonora (ex.: T por D) e ${b}× o contrário` : a ? 'sempre a surda pela sonora (ex.: T por D)' : 'sempre a sonora pela surda (ex.: D por T)'; } });
    return lista.sort((a, b) => b.n - a.n);
  }
  return { CAT, analisa, classifica, outraPalavra, repetida, semU };
})();
if (typeof window !== 'undefined') window.PadroesErro = PadroesErro;
