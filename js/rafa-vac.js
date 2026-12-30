/* =====================================================================
   VACINAS DO RAFA — versão digital do cartão físico (caderneta verde "Calendário da Criança e Adolescente"
   + página "Situações Especiais"). Mesmo layout e mesmas posições do cartão, inclusive as caixas em branco:
   uma coluna por vacina, um bloco por dose (1ª, 2ª, 3ª dose, 1º e 2º reforço) e, dentro de cada caixa,
   data e vacina em destaque e lote, validade e vacinador pequenos.
   Os dados vêm do cartão (transcrição de 30/11/2026). Ao editar a primeira caixa, o cartão inteiro passa a
   ficar salvo em tempo_settings.rafaVacinas ({ 'cal|coluna|bloco': { d, v, l, val, q, inc } }); até lá vale a transcrição.
   No fim da tela ficam os cartões avulsos (gripe 2015, VOP 2015, Coronavac 2022, Pfizer 2023, gripe 2026), em ordem de data.
   ===================================================================== */
const VAC_BLOCOS = ['1ª Dose', '2ª Dose', '3ª Dose', '1º Reforço', '2º Reforço'];
const VAC_COLS = [
  { id: 'bcg', n: 'BCG', s: 'Tuberculose' },
  { id: 'hepb', n: 'Hepatite B' },
  { id: 'polio', n: 'Poliomielite', s: 'OPV ou IPV' },
  { id: 'dtp', n: 'DTP', s: 'Difteria, Tétano e Coqueluche' },
  { id: 'hib', n: 'Haemophilus B', s: 'Hib' },
  { id: 'rota', n: 'Rotavírus' },
  { id: 'pn13', n: 'Pneumo Conjugada', s: '13V' },
  { id: 'menc', n: 'Meningo C Conjugada' },
  { id: 'var', n: 'Varicela', s: 'Catapora' },
  { id: 'tri', n: 'Tríplice Viral', s: 'Sarampo, Rubéola e Caxumba' },
  { id: 'hepa', n: 'Hepatite A' },
  { id: 'hpv', n: 'HPV' },
  { id: 'gripe', n: 'Gripe', s: 'Influenza' },
  { id: 'tet', n: 'Tétano / dTpa' },
  { id: 'mq', n: 'Meningo Quadrivalente Conjugada' },
  { id: 'camp', n: 'Campanhas' },
];
const VAC_ESP = [{ id: 'raiva', n: 'Raiva' }, { id: 'pn23', n: 'Pneumo 23V' }, { id: 'menb', n: 'Meningo B' }];
/* Só no layout correto: Febre Amarela e Febre Tifóide, que no cartão físico são títulos dentro das colunas de Pneumo 23V e Meningo B, ganham coluna própria. */
const VAC_ESP_EXTRA = [{ id: 'fa', n: 'Febre Amarela' }, { id: 'tifoide', n: 'Febre Tifóide' }];

/* d = data, v = vacina, l = lote, val = validade, q = vacinador; inc = leitura incerta; imp = texto impresso no cartão; head = título impresso */
const _vac = (d, v, l = '', val = '', q = '', x = {}) => ({ d, v, l, val, q, ...x });
const _HEXA1 = ['17/06/2013', 'Infanrix Hexa', 'A21FB568A', '03/2015', 'Suely'];
const _INF2 = ['22/08/2013', 'Infanrix', 'A20FA841A', '06/14', 'Roberto'];
const _HEXA3 = ['06/11/2013', 'Infanrix Hexa', 'A21CB734A', '04/15', 'Sheila'];
const _PED4 = ['02/10/2014', 'Pediacel', 'C4416AB', '08/15', 'Roberto'];
const _TET5 = ['30/07/2018', 'Tetraxim', 'N1G051M?', '03/19', 'Roberto'];
const VAC_SEED = {
  'cal|bcg': [_vac('10/05/2013', 'BCG', '03P?', '08/14', 'Itala'), null, { imp: 'PPD · Teste de Mantoux' }, null, null],
  'cal|hepb': [_vac('10/05/2013', 'Engerix', 'AHBVC157B3?', '09/14', 'Itala'), _vac('17/06/2013', 'Infanrix Hexa', 'A21FB568A', '03/2015', 'Suely'), _vac(..._HEXA3), null, null],
  'cal|polio': [_vac(..._HEXA1), _vac(..._INF2), _vac(..._HEXA3), _vac(..._PED4), _vac(..._TET5)],
  'cal|dtp': [_vac(..._HEXA1), _vac(..._INF2), _vac(..._HEXA3), _vac(..._PED4), _vac(..._TET5)],
  'cal|hib': [_vac(..._HEXA1), _vac(..._INF2), _vac(..._HEXA3), _vac(..._PED4), null],
  'cal|rota': [_vac('17/06/2013', 'Rotateq', 'H019493', '10/08/2014?', 'Suely'), _vac('22/08/2013', 'Rotateq', '1002640?', '10/14', 'Roberto'), _vac('06/11/2013', 'Rotateq', '5002554?', '11/14', 'Sheila'), null, null],
  'cal|pn13': [_vac('17/06/2013', 'Prevenar', '919554', '02/14', 'Suely'), _vac('22/08/2013', 'Prevenar 13', '920182', '04/14', 'Roberto'), _vac('06/11/2013', 'Prevenar', '920182', '04/14', 'Sheila'), _vac('02/10/2014', 'Prevenar', '922539', '05/15', 'Roberto'), null],
  'cal|menc': [_vac('30/07/2013', 'Menjugate', '726011', '06/15', 'Roberto'), _vac('02/10/2013', 'Meningite C', 'G71146?', '07/15', 'Roberto'), _vac('29/10/2014', 'Menjugate', '814011', '01/16', 'Roberto'), null, null],
  'cal|var': [_vac('09/10/2014', 'Varivax', '379590', '03/16', 'Roberto'), _vac('31/01/2015', 'Varivax', '387778', '04/16', 'Roberto'), null, null, null],
  'cal|tri': [_vac('19/12/2013', 'Priorix', '920473', '05/14', 'Roberto'), _vac('09/10/2014', 'MMR', '391522', '05/16', 'Roberto'), _vac('31/01/2015', 'MMR', '391522', '05/16', 'Roberto'), null, null],
  'cal|hepa': [_vac('29/10/2014', 'Havrix', 'UB745AT', '02/16', 'Roberto'), _vac('21/11/2015', 'Havrix', 'B815AV', '02/17', 'Thalita'), null, null, null],
  /* HPV: o nome da vacina não está escrito no cartão (a data e o lote estão na coluna do HPV); o COVID de 28/11/2026 foi escrito nesta coluna. */
  'cal|hpv': [_vac('28/04/2023', 'HPV', '220004', '03/24', 'ASE?', { inc: true }), null, null, null, _vac('28/11/2026', 'COVID', 'RC2646', '03/27', 'Rosilene (Riomar)')],
  'cal|gripe': [null, _vac('24/04/2015', 'Influenza (Abbott)', 'K07R', '12/15', 'Juliana'), _vac('19/05/2016', 'Influenza', '', '', '(carimbo)'), _vac('09/05/2017', 'Gripe', '', '03/18', '(carimbo)'), _vac('24/04/2019', 'Fluarix Tetra', 'BA358AA', '12/19', 'Roberto')],
  /* escritas como "gripe" nesta coluna no cartão (2018 e 2022) */
  'cal|tet': [{ lapis: '15 a 16 anos' }, null, null, _vac('07/05/2018', 'Gripe', '', '', '(carimbo)'), _vac('26/04/2022', 'Gripe (Fluarix Tetra)', 'AFLBA636AA', '12/2022', 'Macenir')],
  'cal|mq': [_vac('21/11/2015', 'Nimenrix', 'FA128A', '03/17', 'Thalita'), _vac('26/04/2022', 'Menveo', 'AMXA567A', '31/03/2023', 'Macenir'), _vac('30/04/2024', 'Meningo ACWY', '230VML035?', '09/25', 'Sheyla (US J09)'), _vac('20/04/2024', 'Q Denga (dengue)', '548219', '01/25', 'Marisa', { inc: true }), _vac('12/08/2024', '', '', '', '', { inc: true })],
  'cal|camp': [_vac('28/04/2023', 'Gripe', '230068', '02/24', '(riscado)'), _vac('13/04/2024', 'Influenza', '2400753', '01/25', ''), null, _vac('29/07/2025', 'Dengue', '564694', '06/26', 'Sheyla (US J09)'), _vac('29/07/2025', 'Gripe', '2501149', '02/26', 'Sheyla (US J09)')],
  'esp|raiva': [null, null, null, null, null],
  'esp|pn23': [null, null, { head: 'Febre Amarela' }, _vac('28/11/2026', 'Febre Amarela', '258VFA060S?', '08/28', 'Riomar'), null],
  'esp|menb': [_vac('30/07/2018', 'Bexsero', '16H601?', '12/18', 'Roberto'), _vac('07/03/2019', 'Bexsero', 'ABX744AA', '02/20', 'Roberto'), { head: 'Febre Tifóide' }, null, null],
};
const vacSeedMapa = () => {
  const m = {};
  Object.entries(VAC_SEED).forEach(([k, l]) => l.forEach((e, b) => { if (e) m[`${k}|${b}`] = { ...e }; }));
  return m;
};
const vacDados = () => { const s = db.setting('rafaVacinas', null); return s && typeof s === 'object' && !Array.isArray(s) ? s : vacSeedMapa(); };

/* Grava uma caixa (e = { d, v, l, val, q }); tudo vazio = caixa limpa. Mexer na caixa tira a marca de "leitura incerta". */
function vacGravar(chave, e) {
  const dados = { ...vacDados() };
  const limpo = { d: (e.d || '').trim(), v: (e.v || '').trim(), l: (e.l || '').trim(), val: (e.val || '').trim(), q: (e.q || '').trim() };
  const lp = (e.lapis || '').trim(); if (lp) limpo.lapis = lp;   /* anotação a lápis do cartão: quando seria a próxima dose */
  if (!limpo.d && !limpo.v && !limpo.l && !limpo.val && !limpo.q && !lp) delete dados[chave]; else dados[chave] = limpo;
  db.setSetting('rafaVacinas', dados);
}

/* ---------- Lugar errado, fora de ordem e cartões avulsos ----------
   Cada vacina tem um tipo (covid, gripe, dengue, febre amarela). Esses tipos só pertencem à coluna da gripe (e às Campanhas e à
   página de Situações Especiais); escritos em outra coluna do cartão, a caixa fica "fora do lugar". Dentro de uma coluna as datas
   precisam crescer de uma dose para a outra; uma data menor que a da caixa anterior é "fora de ordem". Essas caixas ficam esmaecidas
   no cartão e o registro correto aparece nos cartões avulsos, em ordem de data, com covid e gripe reunidas. */
const vacNorm = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const VAC_TIPO_NOME = { covid: 'COVID-19', gripe: 'Gripe', dengue: 'Dengue', fa: 'Febre Amarela', outra: '' };
const VAC_TIPO_DOENCA = { covid: 'covid covid-19 coronavirus sars-cov-2', gripe: 'gripe influenza', dengue: 'dengue', fa: 'febre amarela', outra: '' };
function vacTipo(v) {
  const t = vacNorm(v);
  if (/covid|coronavac|pfizer|sars/.test(t)) return 'covid';
  if (/gripe|influenza|fluarix|vaxigrip/.test(t)) return 'gripe';
  if (/dengue|denga/.test(t)) return 'dengue';
  if (/febre amarela/.test(t)) return 'fa';
  if (/vop|vip|polio/.test(t)) return 'polio';
  return 'outra';
}
const vacDataDe = (d) => { const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(d || '').trim()); return m ? new Date(+m[3], +m[2] - 1, +m[1]).getTime() : null; };
const vacAceita = (sec, col, tipo) => tipo === 'outra' || tipo === 'polio' || sec === 'esp' || col === 'camp' || (col === 'gripe' && tipo === 'gripe');
const vacSlug = (t) => vacNorm(t).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const vacChaveAv = (e) => vacSlug(`${e.d}|${vacTipo(e.v)}|${e.l || e.v}`);
const vacLugarBloco = (sec, b) => (sec === 'cal' ? VAC_BLOCOS[b] : 'Registro ' + (b + 1));

/* flags = caixas fora do lugar ou de ordem { chave: { tipo: 'lugar'|'ordem', ref, motivo } }; links = caixas de gripe e dengue no lugar certo, que também levam aos avulsos; e a lista dos cartões avulsos (fixos + os que vêm do cartão). */
function vacAnalise(dados) {
  const flags = {}, links = {}, derivados = [];
  VAC_COLS.forEach(c => {
    let maxAnt = null, antLugar = '', antData = '';
    for (let b = 0; b < VAC_BLOCOS.length; b++) {
      const e = dados[`cal|${c.id}|${b}`]; if (!e || !e.v) continue;
      const tipo = vacTipo(e.v), lugarErrado = !vacAceita('cal', c.id, tipo), t = vacDataDe(e.d);
      const foraOrdem = c.id !== 'camp' && t != null && maxAnt != null && t < maxAnt;
      const nomeTipo = VAC_TIPO_NOME[tipo] || e.v;
      let motivo = '';
      if (lugarErrado) motivo = `Fora do lugar: ${nomeTipo} de ${e.d} estava escrita na coluna ${c.n}, ${vacLugarBloco('cal', b)}.`;
      if (foraOrdem) motivo += `${motivo ? ' ' : ''}Fora de ordem: a data ${e.d} vem antes de ${antData}, da caixa anterior (${antLugar}).`;
      const chave = `cal|${c.id}|${b}`, ref = vacChaveAv(e);
      if (motivo) flags[chave] = { tipo: lugarErrado ? 'lugar' : 'ordem', ref, motivo };
      else if (tipo === 'gripe' || tipo === 'dengue') links[chave] = { ref, motivo: `${nomeTipo} de ${e.d}: ficou reunida com as outras de ${nomeTipo.toLowerCase()} nos cartões avulsos.` };
      if (motivo || tipo === 'gripe' || tipo === 'dengue' || c.id === 'camp') {
        const origem = lugarErrado ? `Estava na coluna ${c.n} do cartão (lugar errado${foraOrdem ? ' e fora de ordem' : ''})`
          : foraOrdem ? `Estava fora de ordem na coluna ${c.n} do cartão` : (c.id === 'camp' ? 'Campanhas do cartão' : `Coluna ${c.n} do cartão`);
        derivados.push({ d: e.d, v: e.v, l: e.l, val: e.val, q: e.q, c: origem });
      }
      if (t != null && (maxAnt == null || t >= maxAnt)) { maxAnt = t; antLugar = vacLugarBloco('cal', b); antData = e.d; }
    }
  });
  const vistos = new Set(), itens = [];
  [...VAC_AVULSOS, ...derivados].forEach(e => { const k = vacChaveAv(e); if (vistos.has(k)) return; vistos.add(k); itens.push({ ...e, tipo: vacTipo(e.v), key: k }); });
  const ordena = (x, y) => (vacDataDe(x.d) ?? 9e15) - (vacDataDe(y.d) ?? 9e15);
  const grupos = [
    { id: 'covid', titulo: 'COVID-19', itens: itens.filter(e => e.tipo === 'covid').sort(ordena) },
    { id: 'gripe', titulo: 'Gripe', itens: itens.filter(e => e.tipo === 'gripe').sort(ordena) },
    { id: 'dengue', titulo: 'Dengue', itens: itens.filter(e => e.tipo === 'dengue').sort(ordena) },
    { id: 'outras', titulo: 'Outras vacinas e campanhas', itens: itens.filter(e => !['covid', 'gripe', 'dengue'].includes(e.tipo)).sort(ordena) },
  ].filter(g => g.itens.length);
  return { flags, links, grupos };
}

/* Busca por nome da vacina, doença ou data: todas as palavras precisam aparecer. */
const vacBate = (q, texto) => { const ps = vacNorm(q).split(/\s+/).filter(Boolean); if (!ps.length) return true; const t = vacNorm(texto); return ps.every(p => t.includes(p)); };
const vacTextoCaixa = (e, col) => [e.v, e.d, e.l, e.q, col && col.n, col && col.s, VAC_TIPO_DOENCA[vacTipo(e.v)]].filter(Boolean).join(' ');


/* Cores e ordem das colunas (V3.03.56): caixa preenchida e em dia = verdinho; coluna atrasada (gripe sem dose do ano a partir de 1º/abril) ou com registro errado/fora do lugar = vermelha e vai para a primeira posição; depois gripe, covid e dengue. */
let VAC_RED = new Set();
function vacVermelhas(dados) {
  const red = new Set();
  const { flags, grupos } = vacAnalise(dados);
  Object.keys(flags).forEach(k => red.add(k.split('|')[1]));
  const hoje = ymd(new Date()), ano = Number(hoje.slice(0, 4));
  if (hoje >= `${ano}-04-01`) {
    const g = (grupos.find(x => x.id === 'gripe') || { itens: [] }).itens;
    if (!g.some(e => vacDataDe(e.d) != null && new Date(vacDataDe(e.d)).getFullYear() === ano)) red.add('gripe');
  }
  return red;
}
function vacOrdenaCols(cols, red) {
  const pri = (c) => (red.has(c.id) ? 0 : 1);
  const base = ['gripe', 'covid', 'dengue'];
  const rank = (c) => { const i = base.indexOf(c.id); return i < 0 ? 9 : i; };
  return cols.map((c, i) => ({ c, i })).sort((a, b) => (pri(a.c) - pri(b.c)) || (rank(a.c) - rank(b.c)) || (a.i - b.i)).map(x => x.c);
}
function vacCaixa(sec, col, nomeCol, b, e, ctx = {}) {
  const chave = `${sec}|${col}|${b}`;
  const lugar = `${nomeCol} · ${sec === 'cal' ? VAC_BLOCOS[b] : 'Registro ' + (b + 1)}`;
  if (e && e.head) return `<div class="vc-cell vc-head" data-tip="Título impresso no cartão, sem registro">${esc(e.head)}</div>`;
  if (e && e.imp) return `<div class="vc-cell vc-imp" data-tip="Texto impresso no cartão, sem registro">${esc(e.imp)}</div>`;
  const cheio = !!(e && (e.d || e.v || e.l || e.val || e.q));
  if (!cheio && e && e.lapis) {
    const tipLp = `${lugar}\nA lápis no cartão: ${e.lapis}\n(previsão de quando seria a próxima dose${e.inc ? '; lido da foto, conferir no cartão físico' : ''})\nClique para editar.`;
    const ql = ctx.q || '', bateLp = ql && vacBate(ql, e.lapis + ' lapis proxima dose');
    return `<button type="button" class="vc-cell vc-lapis${bateLp ? ' vc-achou' : ''}${ql && !bateLp ? ' vc-sem' : ''}" data-act="vac-edit" data-sec="${sec}" data-col="${col}" data-b="${b}" data-tip="${esc(tipLp)}" aria-label="${esc(lugar)}"><span class="vc-lp-t">a lápis · próxima dose</span><span class="vc-lp-v">${esc(e.lapis)}</span>${e.inc ? '<span class="vc-q" aria-hidden="true">?</span>' : ''}</button>`;
  }
  const pequeno = cheio ? [e.l && 'Lote ' + e.l, e.val && 'val. ' + e.val, e.q].filter(Boolean).join(' · ') : '';
  const tip = cheio ? [lugar, [e.v, e.d && 'em ' + e.d].filter(Boolean).join(' '), e.l && 'Lote: ' + e.l, e.val && 'Validade: ' + e.val, e.q && 'Vacinador: ' + e.q, e.inc ? 'Leitura incerta: conferir no cartão físico' : ''].filter(Boolean).join('\n') : `${lugar}\nSem registro no cartão. Clique para preencher.`;
  const fl = cheio && ctx.flags ? ctx.flags[chave] : null;
  const lk = cheio && !fl && ctx.links ? ctx.links[chave] : null;
  const q = ctx.q || '';
  const colInfo = (sec === 'cal' ? VAC_COLS : VAC_ESP).find(c => c.id === col);
  const bate = q && cheio && vacBate(q, vacTextoCaixa(e, colInfo));
  const cls = `vc-cell${cheio ? ' cheio' : ''}${cheio && !fl ? (VAC_RED.has(col) ? ' vc-red' : ' vc-ok') : ''}${fl ? ' vc-fora' : ''}${bate ? ' vc-achou' : ''}${q && !bate ? ' vc-sem' : ''}`;
  const dicaFl = fl ? `${tip}\n${fl.motivo}\nO registro correto está em "Cartões avulsos". Clique para ver onde.` : lk ? `${tip}\nReunida nos "Cartões avulsos". Clique para ver.` : tip;
  const ato = (fl || lk) ? `data-act="vac-achar" data-ref="${(fl || lk).ref}" data-motivo="${esc((fl || lk).motivo)}" data-sec="${sec}" data-col="${col}" data-b="${b}"` : `data-act="vac-edit" data-sec="${sec}" data-col="${col}" data-b="${b}"`;
  return `<button type="button" class="${cls}" ${ato} data-tip="${esc(dicaFl)}" aria-label="${esc(lugar)}">
    ${cheio ? `<span class="vc-d">${esc(e.d || '—')}</span><span class="vc-v">${esc(e.v || '')}</span>${pequeno ? `<span class="vc-s">${esc(pequeno)}</span>` : ''}${e.inc ? '<span class="vc-q" aria-hidden="true">?</span>' : ''}` : ''}
  </button>`;
}

function vacGrade(sec, cols, dados, rotulos, ctx = {}) {
  if (sec === 'cal') { VAC_RED = vacVermelhas(dados); cols = vacOrdenaCols(cols, VAC_RED); }
  const topo = cols.map(c => `<div class="vc-h${VAC_RED.has(c.id) && sec === 'cal' ? ' vc-red-h' : ''}" data-tip="${esc(c.n + (c.s ? ' (' + c.s + ')' : ''))}"><span>${esc(c.n)}</span>${c.s ? `<small>${esc(c.s)}</small>` : ''}</div>`).join('');
  const linhas = rotulos.map((rot, b) => `<div class="vc-rot" data-tip="${esc(sec === 'cal' ? rot + ' de cada vacina' : 'Registro ' + (b + 1))}">${esc(rot)}</div>${cols.map(c => vacCaixa(sec, c.id, c.n, b, dados[`${sec}|${c.id}|${b}`], ctx)).join('')}`).join('');
  return `<div class="vc-wrap"><div class="vc-grid" style="grid-template-columns:76px repeat(${cols.length}, minmax(138px, 1fr))"><div class="vc-h vc-h0" data-tip="Dose ou reforço">Vacinas</div>${topo}${linhas}</div></div>`;
}

ACTIONS['vac-edit'] = (el) => {
  const { sec, col } = el.dataset, b = Number(el.dataset.b);
  const cols = sec === 'cal' ? VAC_COLS : [...VAC_ESP, ...VAC_ESP_EXTRA];
  const nomeCol = (cols.find(c => c.id === col) || {}).n || col;
  const e = vacDados()[`${sec}|${col}|${b}`] || {};
  const lugar = sec === 'cal' ? VAC_BLOCOS[b] : 'Registro ' + (b + 1);
  const campo = (id, rot, val, ph, extra = '') => `<div class="field"${extra}><label for="${id}">${rot}</label><input id="${id}" class="input" value="${esc(val || '')}" placeholder="${esc(ph)}" autocomplete="off"></div>`;
  openLayer({
    html: `<div class="dh"><h2>${esc(nomeCol)} · ${esc(lugar)}</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar" data-tip="Fechar">${icon('x')}</button></div>
    <div class="db stack" style="gap:10px">
      ${campo('vc-d', 'Data', e.d, 'dd/mm/aaaa')}
      ${campo('vc-v', 'Vacina', e.v, 'ex.: Infanrix Hexa')}
      <div class="small muted" style="margin-top:2px">Detalhes</div>
      ${campo('vc-l', 'Lote', e.l, '')}${campo('vc-val', 'Validade', e.val, 'mm/aa')}${campo('vc-q', 'Vacinador', e.q, '')}
      ${campo('vc-lp', 'A lápis no cartão (próxima dose)', e.lapis, 'ex.: 6 meses')}
    </div>
    <div class="df">${(e.d || e.v || e.l || e.val || e.q || e.lapis) ? `<button class="btn" data-act="vac-limpar" data-key="${sec}|${col}|${b}" data-tip="Deixa a caixa em branco, como no cartão">Limpar caixa</button><span class="grow"></span>` : ''}<button class="btn" data-act="close-layer">Cancelar</button><button class="btn primary" data-act="vac-save" data-key="${sec}|${col}|${b}">Salvar</button></div>`,
  });
  setTimeout(() => document.getElementById('vc-d')?.focus(), 30);
};

ACTIONS['vac-save'] = async (el) => {
  const v = (id) => (document.getElementById(id)?.value || '').trim();
  const e = { d: v('vc-d'), v: v('vc-v'), l: v('vc-l'), val: v('vc-val'), q: v('vc-q'), lapis: v('vc-lp') };
  try { if (typeof db.refresh === 'function') await db.refresh(); } catch (x) { /* segue com o que tem */ }
  vacGravar(el.dataset.key, e);
  db.emit();
  document.querySelector('[data-act="close-layer"]')?.click();
  toast('Vacina salva');
};
ACTIONS['vac-limpar'] = async (el) => {
  try { if (typeof db.refresh === 'function') await db.refresh(); } catch (x) { /* segue com o que tem */ }
  vacGravar(el.dataset.key, {});
  db.emit();
  document.querySelector('[data-act="close-layer"]')?.click();
  toast('Caixa limpa');
};

const VAC_AVULSOS = [
  { d: '24/04/2015', v: 'Gripe (Influenza, Abbott)', l: 'K07R', val: '12/2015', q: 'Juliana', c: 'Etiqueta de gripe (também no cartão verde)' },
  { d: '18/08/2015', v: 'VOP (pólio oral) · Campanha', q: '(rubrica)', c: 'Cartão PNI-Recife' },
  { d: '06/02/2022', v: 'COVID-19 Coronavac · 1ª dose', l: '210480', val: '09/2022', q: 'Unicap', c: 'Cartão Recife Contra a Covid-19' },
  { d: '06/03/2022', v: 'COVID-19 Coronavac · 2ª dose', l: '210527', val: '10/2022', q: 'Unicap', c: 'Cartão Recife Contra a Covid-19' },
  { d: '22/04/2023', v: 'COVID-19 Pfizer pediátrica · 3ª dose', l: 'GG3661', val: '06/2023', q: 'Shopping RioMar', c: 'Cartão Recife Contra a Covid-19 (azul)' },
  { d: '02/04/2026', v: 'Gripe (Influenza)', l: '2600940', val: '02/2027', q: 'Unid. 103', c: 'Comprovante PNI Recife Cuida' }
];
const vacAvulsosHTML = (grupos, q) => {
  const card = (e) => {
    const peq = [e.l ? 'lote ' + e.l : '', e.val ? 'val. ' + e.val : '', e.q || '', e.c || ''].filter(Boolean).join(' · ');
    return `<div class="vc-cell cheio vc-av${q ? ' vc-achou' : ''}" data-av="${e.key}" style="cursor:default"><div class="vc-d">${esc(e.d)}</div><div class="vc-v">${esc(e.v)}</div><div class="vc-s">${esc(peq)}</div></div>`;
  };
  const vis = grupos.map(g => ({ ...g, itens: g.itens.filter(e => vacBate(q, vacTextoCaixa(e, null) + ' ' + (e.c || ''))) })).filter(g => g.itens.length);
  if (!vis.length) return '<div class="muted small">Nenhum cartão avulso encontrado.</div>';
  return `<div class="stack" style="gap:14px">${vis.map(g => `<div class="stack" style="gap:6px"><span class="lbl">${esc(g.titulo)} <span class="faint">${g.itens.length}</span></span><div class="vc-wrap"><div class="vc-grid" style="grid-template-columns:repeat(auto-fill,minmax(190px,1fr));min-width:0">${g.itens.map(card).join('')}</div></div></div>`).join('')}</div>`;
};

/* Layout correto: covid, gripe e dengue vão para colunas próprias (em ordem de data) e a pólio avulsa entra na coluna de pólio; nada fica solto embaixo. As caixas que vieram do cartão continuam editáveis (abrem a caixa de origem). */
const VAC_COL_COVID = { id: 'covid', n: 'COVID-19', s: 'Coronavac, Pfizer' };
const VAC_COL_DENGUE = { id: 'dengue', n: 'Dengue' };
const VAC_COL_OUTRAS = { id: 'outras', n: 'Outras vacinas', s: 'Cartões avulsos' };
function vacLayoutCorreto(dados) {
  const anuais = ['covid', 'gripe', 'dengue'];
  const mover = [], ficam = { ...dados }, vistos = new Set();
  const add = (it) => { const k = vacChaveAv(it.e); if (vistos.has(k)) { const ant = mover.find(m => vacChaveAv(m.e) === k); if (ant && !ant.src && it.src) ant.src = it.src; return; } vistos.add(k); mover.push(it); };
  VAC_COLS.forEach(c => { for (let b = 0; b < VAC_BLOCOS.length; b++) {
    const chave = `cal|${c.id}|${b}`, e = dados[chave]; if (!e || !e.v || e.head || e.imp) continue;
    if (anuais.includes(vacTipo(e.v))) { add({ e, tipo: vacTipo(e.v), src: { sec: 'cal', col: c.id, b }, de: `${c.n}, ${vacLugarBloco('cal', b)}` }); delete ficam[chave]; }
  } });
  const soltos = [];
  VAC_AVULSOS.forEach(e => { const tipo = vacTipo(e.v); const it = { e, tipo, src: null, de: e.c || 'Cartão avulso' }; if (anuais.includes(tipo)) add(it); else soltos.push(it); });
  const ordena = (x, y) => (vacDataDe(x.e.d) ?? 9e15) - (vacDataDe(y.e.d) ?? 9e15);
  const porCol = { covid: [], gripe: [], dengue: [] };
  mover.forEach(it => porCol[it.tipo].push(it)); anuais.forEach(k => porCol[k].sort(ordena));
  const lugares = {}; /* `${col}|${linha}` -> item (pólio e outras: avulsos que não têm caixa no cartão) */
  const extras = [];
  soltos.forEach(it => {
    if (it.tipo === 'polio') { let b = VAC_BLOCOS.length; while (dados[`cal|polio|${b}`] || lugares[`polio|${b}`]) b++; lugares[`polio|${b}`] = it; }
    else extras.push(it);
  });
  extras.sort(ordena);
  const campSobra = VAC_BLOCOS.some((_, b) => { const e = ficam[`cal|camp|${b}`]; return e && (e.d || e.v); });
  const cols = [];
  VAC_COLS.forEach(c => { if (c.id === 'camp' && !campSobra) return; cols.push(c); if (c.id === 'gripe') { cols.push(VAC_COL_COVID); if (porCol.dengue.length) cols.push(VAC_COL_DENGUE); } });
  if (extras.length) cols.push(VAC_COL_OUTRAS);
  const linhasPolio = Object.keys(lugares).map(k => +k.split('|')[1] + 1);
  const nLin = Math.max(VAC_BLOCOS.length, ...anuais.map(k => porCol[k].length), extras.length, ...linhasPolio);
  return { cols, ficam, porCol, lugares, extras, nLin };
}
function vacCelulaCorreta(it, col, q) {
  const e = it.e, bate = q && vacBate(q, vacTextoCaixa(e, col));
  const cls = `vc-cell cheio${VAC_RED.has(col.id) ? ' vc-red' : ' vc-ok'}${bate ? ' vc-achou' : ''}${q && !bate ? ' vc-sem' : ''}`;
  const pequeno = [e.l && 'Lote ' + e.l, e.val && 'val. ' + e.val, e.q].filter(Boolean).join(' · ');
  const tip = [`${col.n}`, [e.v, e.d && 'em ' + e.d].filter(Boolean).join(' '), e.l && 'Lote: ' + e.l, e.val && 'Validade: ' + e.val, e.q && 'Vacinador: ' + e.q,
    it.src ? `No cartão físico: ${it.de}.\nClique para editar a caixa de origem.` : `Veio de: ${it.de}.\nCartão avulso, sem edição aqui.`].filter(Boolean).join('\n');
  const miolo = `<span class="vc-d">${esc(e.d || '—')}</span><span class="vc-v">${esc(e.v || '')}</span>${pequeno ? `<span class="vc-s">${esc(pequeno)}</span>` : ''}`;
  return it.src
    ? `<button type="button" class="${cls}" data-act="vac-edit" data-sec="${it.src.sec}" data-col="${it.src.col}" data-b="${it.src.b}" data-tip="${esc(tip)}" aria-label="${esc(col.n + ' ' + (e.d || ''))}">${miolo}</button>`
    : `<div class="${cls}" style="cursor:default" data-tip="${esc(tip)}">${miolo}</div>`;
}
function vacGradeCorreta(dados, q) {
  const L = vacLayoutCorreto(dados);
  const rot = (b) => (b < VAC_BLOCOS.length ? VAC_BLOCOS[b] : 'Registro ' + (b + 1));
  const esp = [...VAC_ESP, ...VAC_ESP_EXTRA].map(c => ({ ...c, s: 'Situação especial', esp: true }));
  const faItens = [];   /* vacinas de febre amarela escritas nas colunas especiais do cartão: vão para a coluna própria */
  VAC_ESP.forEach(c => VAC_BLOCOS.forEach((_, b) => { const e = dados[`esp|${c.id}|${b}`]; if (e && e.v && !e.head && !e.imp && vacTipo(e.v) === 'fa') faItens.push({ e, tipo: 'fa', src: { sec: 'esp', col: c.id, b }, de: `${c.n}, Registro ${b + 1}` }); }));
  faItens.sort((x, y) => (vacDataDe(x.e.d) ?? 9e15) - (vacDataDe(y.e.d) ?? 9e15));
  const movidoFA = new Set(faItens.map(it => `${it.src.col}|${it.src.b}`));
  VAC_RED = vacVermelhas(dados);
  if (!L.cols.some(c => c.id === 'dengue')) { const i = L.cols.findIndex(c => c.id === 'covid'); L.cols.splice(i + 1, 0, VAC_COL_DENGUE); }
  L.cols = [...vacOrdenaCols(L.cols, VAC_RED), ...esp];
  const topo = L.cols.map(c => `<div class="vc-h${VAC_RED.has(c.id) ? ' vc-red-h' : ''}" data-tip="${esc(c.n + (c.s ? ' (' + c.s + ')' : '') + (VAC_RED.has(c.id) ? '\nAtrasada ou com registro errado: veja as caixas' : ''))}"><span>${esc(c.n)}</span>${c.s ? `<small>${esc(c.s)}</small>` : ''}</div>`).join('');
  const vazio = (c, b) => `<div class="vc-cell" data-tip="${esc(c.n + ' · ' + rot(b) + '\nSem registro')}"></div>`;
  const linhas = Array.from({ length: L.nLin }, (_, b) => `<div class="vc-rot" data-tip="${esc(b < VAC_BLOCOS.length ? rot(b) + ' de cada vacina (nas colunas de gripe, covid e dengue, a ordem é por data)' : 'Registro ' + (b + 1))}">${esc(rot(b))}</div>${L.cols.map(c => {
    if (c.esp) {
      if (b >= VAC_BLOCOS.length) return vazio(c, b);
      if (c.id === 'fa' && faItens[b]) return vacCelulaCorreta(faItens[b], c, q);
      const e = dados[`esp|${c.id}|${b}`];
      if (e && (e.head || e.imp)) return vazio(c, b);   /* título impresso no cartão: sai, a coluna própria já tem o nome */
      if (movidoFA.has(`${c.id}|${b}`)) return vazio(c, b);
      return vacCaixa('esp', c.id, c.n, b, e, { q });
    }
    if (L.porCol[c.id]) {
      const it = L.porCol[c.id][b]; if (it) return vacCelulaCorreta(it, c, q);
      const bl = VAC_BLOCOS.findIndex((_, i) => { const e = dados[`cal|${c.id}|${i}`]; return e && e.lapis && !(e.d || e.v); });
      return bl >= 0 && b === L.porCol[c.id].length ? vacCaixa('cal', c.id, c.n, bl, dados[`cal|${c.id}|${bl}`], { q }) : vazio(c, b);
    }
    if (c.id === 'outras') { const it = L.extras[b]; return it ? vacCelulaCorreta(it, c, q) : vazio(c, b); }
    const lug = L.lugares[`${c.id}|${b}`]; if (lug) return vacCelulaCorreta(lug, c, q);
    return b < VAC_BLOCOS.length ? vacCaixa('cal', c.id, c.n, b, L.ficam[`cal|${c.id}|${b}`], { q }) : vazio(c, b);
  }).join('')}`).join('');
  const nEsp = q ? [...VAC_ESP, ...VAC_ESP_EXTRA].reduce((t, c) => t + VAC_BLOCOS.filter((_, b) => { const e = dados[`esp|${c.id}|${b}`]; return e && e.v && vacBate(q, vacTextoCaixa(e, c)); }).length, 0) : 0;
  const nAchou = nEsp + (q ? [...Object.values(L.porCol).flat(), ...L.extras, ...Object.values(L.lugares)].filter(it => vacBate(q, vacTextoCaixa(it.e, null))).length : 0);
  return { html: `<div class="vc-wrap"><div class="vc-grid" style="grid-template-columns:76px repeat(${L.cols.length}, minmax(138px, 1fr))"><div class="vc-h vc-h0" data-tip="Dose, reforço ou ordem do registro">Vacinas</div>${topo}${linhas}</div></div>`, nAchou, L };
}

/* ---------- Avisos de próxima dose (Avisos + "Criar to-do") ----------
   Gripe: todo ano, a partir de 1º de abril, se ainda não há dose do ano no cartão. dTpa: a partir dos 15 anos (nascimento da Ficha do Rafa),
   se não há dose de tétano/dTpa depois dos 14. Um aviso por motivo (a chave evita repetir). */
function vacinaAvisos(today) {
  if (typeof addNotice !== 'function') return;
  const dados = vacDados(), { grupos } = vacAnalise(dados);
  const ano = Number(today.slice(0, 4));
  if (today >= `${ano}-04-01`) {
    const gripes = (grupos.find(g => g.id === 'gripe') || { itens: [] }).itens;
    const doAno = gripes.some(e => (vacDataDe(e.d) != null) && new Date(vacDataDe(e.d)).getFullYear() === ano);
    if (!doAno) {
      const ult = gripes.length ? gripes[gripes.length - 1].d : null;
      addNotice({ kind: 'vacina', key: `vacgripe:${ano}`, title: `Vacina da gripe do Rafa de ${ano}`, body: `Ainda não há dose de gripe de ${ano} no cartão${ult ? ` (a última foi em ${ult})` : ''}. A campanha costuma começar em abril.`, data: {} }, true);
    }
  }
  const f = typeof rcFicha === 'function' ? rcFicha() : [];
  const nasc = ((f.find(x => /nascimento/i.test(x.k) && x.v) || {}).v || '').slice(0, 10);
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(nasc);
  if (m) {
    const q15 = `${+m[3] + 15}-${m[2]}-${m[1]}`, q14 = new Date(+m[3] + 14, +m[2] - 1, +m[1]).getTime();
    if (today >= q15) {
      const tem = Object.keys(dados).some(k => /^cal\|tet\|/.test(k) && /dtpa|tetano|boostrix|adacel/.test(vacNorm(dados[k].v)) && (vacDataDe(dados[k].d) || 0) >= q14);
      if (!tem) addNotice({ kind: 'vacina', key: 'vacdtpa', title: 'Reforço de tétano/dTpa do Rafa', body: 'Ele fez 15 anos e o cartão indica o reforço entre 15 e 16 anos (anotado a lápis). Ainda não há dose de dTpa depois dos 14 anos.', data: {} }, true);
    }
  }
}
/* V3.04.94: o aviso de vacina ainda vale? false = a dose já está no cartão; null = não dá para saber (cartão não carregado). */
function vacinaAvisoVale(key, today) {
  const dados = vacDados(); if (!dados || !Object.keys(dados).length) return null;
  const mg = /^vacgripe:(\d{4})$/.exec(key || '');
  if (mg) {
    const ano = Number(mg[1]); const gripes = (vacAnalise(dados).grupos.find(g => g.id === 'gripe') || { itens: [] }).itens;
    return !gripes.some(e => (vacDataDe(e.d) != null) && new Date(vacDataDe(e.d)).getFullYear() === ano);
  }
  if (key === 'vacdtpa') {
    const f = typeof rcFicha === 'function' ? rcFicha() : [];
    const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(((f.find(x => /nascimento/i.test(x.k) && x.v) || {}).v || '').slice(0, 10)); if (!m) return null;
    const q14 = new Date(+m[3] + 14, +m[2] - 1, +m[1]).getTime();
    return !Object.keys(dados).some(k => /^cal\|tet\|/.test(k) && /dtpa|tetano|boostrix|adacel/.test(vacNorm(dados[k].v)) && (vacDataDe(dados[k].d) || 0) >= q14);
  }
  return null;
}
ACTIONS['vac-aviso-todo'] = (el) => {
  const n = db.get('tempo_notices', el.dataset.id); if (!n) return;
  db.insert('tempo_notices', { kind: 'todo', key: '', status: 'open', title: n.title, body: n.body || '', data: { due: ymd(new Date()) + 'T09:00', end: null, semHora: true, deadline: false }, decision: '', decided_at: null, snooze_until: null }, true);
  decideNotice(n, 'accepted', 'Virou to-do'); db.emit(); toast('To-do criado');
};

VIEWS.rafavac = () => {
  const dados = vacDados();
  const q = (S.vacQ || '').trim();
  const lay = db.setting('rafaVacLayout', 'correto') === 'fisico' ? 'fisico' : 'correto';
  const { flags, links, grupos } = vacAnalise(dados);
  const ctx = { flags, links, q };
  const n = Object.keys(dados).filter(k => { const e = dados[k]; return e && (e.d || e.v); }).length;
  const incertas = Object.values(dados).filter(e => e && e.inc).length;
  const foraN = Object.keys(flags).length;
  const correta = lay === 'correto' ? vacGradeCorreta(dados, q) : null;
  const nCartao = q && !correta ? [...VAC_COLS.map(c => ['cal', c]), ...VAC_ESP.map(c => ['esp', c])].reduce((t, [sec, c]) => t + VAC_BLOCOS.filter((_, b) => { const e = dados[`${sec}|${c.id}|${b}`]; return e && e.v && vacBate(q, vacTextoCaixa(e, c)); }).length, 0) : 0;
  const nAvulsos = q ? grupos.reduce((t, g) => t + g.itens.filter(e => vacBate(q, vacTextoCaixa(e, null) + ' ' + (e.c || ''))).length, 0) : 0;
  const contagem = !q ? '' : correta
    ? `<span class="small muted" data-tip="Caixas do calendário e das situações especiais que combinam com a busca">${correta.nAchou} encontradas</span>`
    : `<span class="small muted" data-tip="Caixas do cartão e cartões avulsos que combinam com a busca">${nCartao} no cartão · ${nAvulsos} nos avulsos</span>`;
  const layouts = [['fisico', 'Layout do cartão físico', 'Como está escrito no cartão de papel: cada vacina na posição em que foi anotada, e as de gripe, covid e dengue também reunidas nos cartões avulsos, embaixo'], ['correto', 'Layout correto', 'Covid, gripe e dengue em colunas próprias, em ordem de data, e a pólio avulsa na coluna de pólio. Nada fica solto embaixo']];
  const seg = `<div class="seg" style="display:flex;gap:6px;flex-wrap:wrap">${layouts.map(([k, l, tp]) => `<button type="button" class="btn sm ${lay === k ? 'primary' : ''}" data-act="vac-layout" data-v="${k}" data-tip="${esc(tp)}">${l}</button>`).join('')}</div>`;
  const aviso = correta
    ? `Layout correto: covid, gripe e dengue ficam cada uma na sua coluna, em ordem de data (a linha mostra a ordem, não a dose). A pólio avulsa (VOP) entra na coluna de pólio. As situações especiais (raiva, pneumo 23V, meningo B, febre amarela e febre tifóide) ficam na mesma tabela, nas últimas colunas. Clique numa caixa para editar${incertas ? ` · <span class="vc-q vc-q-i" aria-hidden="true">?</span> ${incertas === 1 ? 'leitura incerta' : incertas + ' leituras incertas'}, para conferir no cartão físico` : ''} · caixas que vieram de cartões avulsos não são editáveis aqui.`
    : `Mesmo layout e mesmas posições do cartão físico: cada caixa mostra a data e a vacina, e embaixo, pequeno, lote, validade e vacinador. Caixa mais clara = em branco no cartão. Clique numa caixa para editar${incertas ? ` · <span class="vc-q vc-q-i" aria-hidden="true">?</span> ${incertas === 1 ? 'leitura incerta' : incertas + ' leituras incertas'}, para conferir no cartão físico` : ''}${foraN ? ` · ${foraN === 1 ? 'caixa esmaecida está' : foraN + ' caixas esmaecidas estão'} fora do lugar ou fora de ordem: clique nela para ver onde está a correta, nos cartões avulsos` : ''}${Object.keys(links).length ? ' · as de gripe e dengue levam aos cartões avulsos ao clicar (para editar, use o botão do aviso)' : ''}.`;
  return { title: 'Vacinas do Rafa', html: `
  <div class="filters" style="margin-bottom:12px">${seg}<input class="input search" placeholder="Buscar vacina, doença ou data" aria-label="Buscar vacina, doença ou data" value="${esc(S.vacQ || '')}" data-input="vac-busca" data-tip="Procura pelo nome da vacina, pela doença (ex.: gripe, covid, sarampo) ou pela data (ex.: 2024 ou 04/2024). As caixas que combinam ficam em destaque.">${contagem}${q ? `<button type="button" class="btn icon ghost" data-act="vac-busca-limpar" aria-label="Limpar busca" data-tip="Limpar a busca">${icon('x')}</button>` : ''}</div>
  <div class="panel"><div class="panel-h"><h3>${correta ? 'Calendário da Criança e Adolescente e Situações Especiais' : 'Calendário da Criança e Adolescente'}</h3><span class="grow"></span><button type="button" class="btn sm" data-act="vac-fonte" data-tip="Fotos originais do cartão, guardadas como registro (baixe com um clique)">${icon('doc')} Fonte</button><span class="small muted" data-tip="Quantidade de caixas com data ou vacina preenchidas">${n} ${n === 1 ? 'registro' : 'registros'}</span></div><div class="panel-b">
    <div class="small muted" style="margin-bottom:10px">${aviso}</div>
    ${correta ? correta.html : vacGrade('cal', VAC_COLS, dados, VAC_BLOCOS, ctx)}
  </div></div>
  ${correta ? '' : `<div class="panel" style="margin-top:14px"><div class="panel-h"><h3>Situações Especiais</h3></div><div class="panel-b">
    ${vacGrade('esp', VAC_ESP, dados, ['1º', '2º', '3º', '4º', '5º'], { q })}
  </div></div>
  <div class="panel" style="margin-top:14px"><div class="panel-h"><h3>Cartões avulsos</h3><span class="grow"></span><span class="small muted" data-tip="Cartões soltos e as vacinas de gripe, dengue, campanhas e as fora do lugar do cartão, reunidas aqui em ordem de data (covid, gripe, dengue e depois as outras)">${grupos.reduce((t, g) => t + g.itens.length, 0)} registros</span></div><div class="panel-b">${vacAvulsosHTML(grupos, q)}</div></div>`}` };
};

ACTIONS['vac-layout'] = (el) => { db.setSetting('rafaVacLayout', el.dataset.v === 'correto' ? 'correto' : 'fisico'); db.emit(); };

CHANGES['vac-busca'] = (el) => { S.vacQ = el.value; render(); };
ACTIONS['vac-busca-limpar'] = () => { S.vacQ = ''; render(); };

/* Clicar numa caixa esmaecida: mostra o aviso e leva até o registro correto, nos cartões avulsos. */
ACTIONS['vac-achar'] = (el) => {
  const { ref, motivo, sec, col, b } = el.dataset;
  const ir = () => {
    const alvo = document.querySelector(`[data-av="${ref}"]`); if (!alvo) return;
    alvo.scrollIntoView({ behavior: 'smooth', block: 'center' });
    alvo.classList.add('vc-foco'); setTimeout(() => alvo.classList.remove('vc-foco'), 2800);
  };
  if (!document.querySelector(`[data-av="${ref}"]`) && S.vacQ) { S.vacQ = ''; render(); setTimeout(ir, 60); } else ir();
  toast(`${esc(motivo)} Está nos cartões avulsos (destacado).`, { actions: [{ label: 'Editar esta caixa', run: () => ACTIONS['vac-edit']({ dataset: { sec, col, b } }) }] });
};

/* ---------- Fonte: as fotos originais do cartão, guardadas como registro ----------
   Ficam na tabela tempo_vacina_fontes (fora da sincronização geral, por causa do tamanho das imagens, como a fila de ajustes).
   Não aparecem na tela: só o botão "Fonte" abre a lista, e cada foto é baixada por um clique. */
const VAC_FONTES_NOMES = {
  IMG_8926: 'Caderneta verde: Situações Especiais', IMG_8927: 'COVID: Pfizer pediátrica, 3ª dose (2023)', IMG_8928: 'COVID: Coronavac, 2 doses (2022)',
  IMG_8929: 'Etiqueta de gripe (2015)', IMG_8930: 'Cartão PNI-Recife: VOP (2015)', IMG_8931: 'Caderneta verde: página esquerda',
  IMG_8932: 'Caderneta verde: página direita', IMG_8933: 'Comprovante de gripe (2026)',
};
const VF = { lista: null, erro: '', ly: null };
const vfCli = () => db.adapter && db.adapter.client;
const vfNomeDe = (arq) => VAC_FONTES_NOMES[String(arq || '').replace(/\.[a-z]+$/i, '')] || String(arq || 'Foto').replace(/\.[a-z]+$/i, '');
const vfNomeArq = (nome) => nome.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'foto';
function vfReduz(src) {   /* mantém boa qualidade: lado maior 2400 px, JPEG 0,9 */
  return new Promise((ok) => {
    const im = new Image();
    im.onload = () => { const k = Math.min(1, 2400 / Math.max(im.width, im.height)); const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', 0.9)); };
    im.onerror = () => ok(null); im.src = src;
  });
}
const vfLer = (f) => new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => ok(null); r.readAsDataURL(f); });
async function vfCarregar() {
  const cli = vfCli(); if (!cli) { VF.erro = 'Sem conexão com o banco agora.'; VF.lista = []; return; }
  const { data, error } = await cli.from('tempo_vacina_fontes').select('id,nome,arquivo,ordem,created_at').order('ordem').order('created_at');
  if (error) { VF.erro = /relation|does not exist|schema cache/i.test(error.message || '') ? 'A tabela das fotos ainda não foi criada no banco.' : 'Não consegui ler as fotos: ' + (error.message || 'erro'); VF.lista = []; return; }
  VF.erro = ''; VF.lista = data || [];
}
function vfHTML() {
  const l = VF.lista;
  const linhas = l === null ? '<div class="an-sk" role="status" aria-label="Carregando"><i></i><i></i><i></i><i></i></div>' : l.length ? l.map(f => `<div class="vf-lin"><span class="grow">${esc(f.nome || 'Foto')}</span><button type="button" class="btn sm" data-act="vf-baixar" data-id="${f.id}" data-tip="Baixar a foto original (JPEG)">${icon('doc')} Baixar</button><button type="button" class="btn sm ghost" data-act="vf-del" data-id="${f.id}" data-nome="${esc(f.nome || 'Foto')}" data-tip="Remover esta foto do registro">${icon('trash')}</button></div>`).join('') : '<div class="small muted">Nenhuma foto guardada ainda.</div>';
  return `<div class="dh"><h2>Fonte: fotos do cartão</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar" data-tip="Fechar">${icon('x')}</button></div>
    <div class="db stack" style="gap:8px">${VF.erro ? `<div class="banner info">${esc(VF.erro)}</div>` : ''}${linhas}</div>
    <div class="df"><label class="btn" data-tip="Guarda fotos novas como fonte. Os nomes IMG_8926 a IMG_8933 já ganham o título certo.">${icon('plus')} Anexar fotos<input type="file" accept="image/*" multiple hidden data-vf-arq></label>${VF.lista && VF.lista.length > 1 ? `<button type="button" class="btn" data-act="vf-baixar-todas" data-tip="Baixa todas as fotos, uma depois da outra">${icon('doc')} Baixar todas</button>` : ''}<span class="grow"></span><button class="btn" data-act="close-layer">Fechar</button></div>`;
}
const vfPintar = () => { if (VF.ly && VF.ly.box) VF.ly.box.innerHTML = vfHTML(); };
ACTIONS['vac-fonte'] = async () => {
  VF.lista = null; VF.erro = '';
  VF.ly = openLayer({ html: vfHTML() });
  VF.ly.box.addEventListener('change', async (e) => {
    const inp = e.target.closest('[data-vf-arq]'); if (!inp) return;
    const arqs = [...inp.files]; inp.value = ''; const cli = vfCli(); if (!arqs.length) return;
    if (!cli) return toast('Sem conexão com o banco agora');
    let n = 0, ord = (VF.lista || []).length;
    for (const f of arqs) {
      const bruto = await vfLer(f); const img = bruto && await vfReduz(bruto); if (!img) { toast('Não consegui ler ' + f.name); continue; }
      const { error } = await cli.from('tempo_vacina_fontes').insert({ nome: vfNomeDe(f.name), arquivo: f.name, imagem: img, ordem: ord++ });
      if (error) { VF.erro = /relation|does not exist|schema cache/i.test(error.message || '') ? 'A tabela das fotos ainda não foi criada no banco.' : 'Não consegui guardar ' + f.name + ': ' + (error.message || 'erro'); vfPintar(); return; }
      n++;
    }
    await vfCarregar(); vfPintar(); if (n) toast(n === 1 ? 'Foto guardada' : n + ' fotos guardadas');
  });
  await vfCarregar(); vfPintar();
};
async function vfBaixar(id) {
  const cli = vfCli(); if (!cli) return toast('Sem conexão com o banco agora');
  const { data, error } = await cli.from('tempo_vacina_fontes').select('nome,imagem').eq('id', id).single();
  if (error || !data) return toast('Não consegui baixar a foto');
  const a = document.createElement('a'); a.href = data.imagem; a.download = `vacina-rafa-${vfNomeArq(data.nome)}.jpg`; document.body.appendChild(a); a.click(); a.remove();
}
ACTIONS['vf-baixar'] = (el) => vfBaixar(el.dataset.id);
ACTIONS['vf-baixar-todas'] = async () => { for (const f of (VF.lista || [])) { await vfBaixar(f.id); await new Promise(r => setTimeout(r, 400)); } };
ACTIONS['vf-del'] = async (el) => {
  if (!(await confirmBox({ title: 'Remover esta foto?', body: el.dataset.nome + ' sai do registro. Não dá para desfazer.', ok: 'Remover' }))) return;
  const cli = vfCli(); if (!cli) return toast('Sem conexão com o banco agora');
  const { error } = await cli.from('tempo_vacina_fontes').delete().eq('id', el.dataset.id);
  if (error) return toast('Não consegui remover');
  await vfCarregar(); vfPintar();
};
