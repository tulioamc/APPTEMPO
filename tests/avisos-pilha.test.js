const test = require('node:test'); const assert = require('node:assert'); const { load } = require('./helpers');
const setup = () => { const m = load(['js/store.js', 'js/domain.js', 'js/notices.js', 'js/local-iphone.js'], ['db', 'NOTICE_SAIDA', 'NOTICE_ICONE', 'noticeButtons', 'noticeBtnsTexto', 'avisosLateralHTML', 'avisosToastHTML', 'avisosResolvidosSozinhos', 'S'],
  { ACTIONS: {}, CHANGES: {}, VIEWS: {}, S: {}, FERIAS_HOJE: null, esc: (t) => String(t), icon: (n) => `<svg data-i="${n}"></svg>`, toast: () => {}, render: () => {}, go: () => {}, openProject: () => {}, iaPerguntarAviso: () => {}, fmtTime: () => '10:00', fmtDate: (d) => d, fmtMoney: (v) => v });
  m.db.data = m.db.empty(); return m; };

const casos = (m) => [...Object.keys(m.NOTICE_SAIDA).map(kind => ({ kind, data: {} })),
  { kind: 'downloads', data: { lista: 'x' } }, { kind: 'downloads', data: { uso: 1 } }, { kind: 'nfse', data: { saida: 1, linha: 1 } }, { kind: 'nfse', data: { entrada: 1, linha: 1 } },
  { kind: 'aprovacao', data: { pid: 'p' } }, { kind: 'behance', data: { origem: 'p' } }, { kind: 'orcamento', data: { rodx: 3 } }, { kind: 'orcamento', data: { ajLivre: 'd' } },
  { kind: 'ferias', data: { prazos: ['p'] } }, { kind: 'local', data: { evento: 'saiu' } }, { kind: 'local', data: { pid: 'p' } }, { kind: 'cobranca', entity: 'project', entity_id: 'p', data: { project_id: 'p' } }];

test('botões dos avisos: todos têm ícone, nome na dica e nenhum ícone repetido no mesmo aviso', () => {
  const m = setup();
  casos(m).forEach((c, i) => {
    const n = { id: 'n' + i, status: 'pending', title: 't', ...c }; const html = m.noticeButtons(n); const nome = JSON.stringify(c);
    const bts = html.match(/<button[\s\S]*?<\/button>/g) || []; assert.ok(bts.length, nome);
    assert.equal(bts.length, (m.noticeBtnsTexto(n).match(/<button/g) || []).length, nome);
    const ics = bts.map(b => { if (!b.includes('nt-ic')) { assert.ok(b.includes('notice-play'), `sem ícone: ${nome} ${b}`); return 'play'; }
      assert.match(b, /aria-label="[^"]+"/); assert.match(b, /data-tip="[^"]+"/); return /data-i="(\w+)"/.exec(b)[1]; });
    // ordem do Tulio: Ok e Resolver pretos na frente, verde em seguida, X por último
    const ack = bts.findIndex(b => b.includes('notice-ack"')), abre = ics.indexOf('abrir'), verde = bts.findIndex(b => b.includes('btn sm ok')), x = ics.indexOf('x');
    if (ack >= 0) { assert.equal(ack, 0, nome); assert.ok(bts[0].includes('primary'), nome); }
    if (abre >= 0) { assert.equal(abre, ack + 1, nome); assert.ok(bts[abre].includes('primary'), nome); }
    if (verde >= 0) assert.equal(verde, (ack >= 0) + (abre >= 0), nome);
    if (x >= 0) assert.equal(x, ics.length - 1, nome);
    assert.equal(new Set(ics).size, ics.length, `ícone repetido em ${nome}: ${ics}`);
  });
});

test('avisos na lateral: empilhados mostram só o mais novo; expandir mostra todos', () => {
  const m = setup(); const pend = ['a', 'b', 'c'].map(id => ({ id, kind: 'conta', status: 'pending', title: 'Aviso ' + id, data: {} }));
  const caixas = (h) => (h.match(/class="side-notice"/g) || []).length;
  let h = m.avisosLateralHTML(pend); assert.equal(caixas(h), 1); assert.ok(h.includes('Aviso a') && h.includes('Expandir') && h.includes('>3<'));
  m.S.avisosAbertos = true; h = m.avisosLateralHTML(pend); assert.equal(caixas(h), 3); assert.ok(h.includes('Recolher') && !h.includes('nt-pilha'));
  h = m.avisosLateralHTML(pend.slice(0, 1)); assert.equal(caixas(h), 1); assert.ok(!h.includes('avisos-expandir'));
  assert.ok(m.avisosLateralHTML([]).includes('Sem avisos pendentes'));
});

test('o "Bom dia!" que ficou pendente sai sozinho, mesmo o de hoje', () => {
  const m = setup(); const d = new Date(); const hoje = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const n = m.db.insert('tempo_notices', { kind: 'bomdia', key: 'bomdia:' + hoje, title: 'Bom dia!', status: 'pending', data: {} }, true);
  m.avisosResolvidosSozinhos(); assert.equal(m.db.get('tempo_notices', n.id).status, 'accepted');
});

test('toast dos avisos: guardado vira sino e reabre quando chega aviso novo', () => {
  const m = setup(); const pend = ['a', 'b'].map(id => ({ id, kind: 'conta', status: 'pending', title: 'Aviso ' + id, data: {} }));
  assert.equal(m.avisosToastHTML([], []), '');
  assert.ok(m.avisosToastHTML(pend, []).includes('avisos-guardar'));
  assert.ok(m.avisosToastHTML(pend, ['a', 'b']).includes('nt-sino'));
  assert.ok(m.avisosToastHTML([{ ...pend[0], id: 'novo' }, ...pend], ['a', 'b']).includes('Expandir'));
});
