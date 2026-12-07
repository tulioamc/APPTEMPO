// Calendário do Rafa (etapa 1): demandas, responsáveis, choques, lados e migração do M.
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');
const setup = () => {
  const m = load(['js/store.js', 'js/colors.js', 'js/domain.js', 'js/ui.js', 'js/view-rafa.js', 'js/rafa-cal.js'],
    ['db', 'RC', 'rcDemandas', 'rcDiaHTML', 'rcChoques', 'rcSemQuem', 'rcStatsMes', 'rcMigrarM', 'rcFixosTulio', 'rcLado', 'rcCor', 'rcBaseComHistorico', 'rcRotErro', 'rafaCount'],
    { VIEWS: {}, ACTIONS: {}, CHANGES: {}, S: {}, toast() {}, render() {}, go() {} });
  m.db.data = m.db.empty(); m.db.loaded = true; return m;
};
const seg = '2027-12-06'; // segunda (sempre no futuro: o teste de "ainda não cobra" falhava no próprio dia)
test('lados: Tulio/Adélia/Alice são do Tulio; Amanda/Buba/Fernanda/Niegile da Amanda', () => {
  const m = setup(); ['T', 'AD', 'AL'].forEach(i => assert.equal(m.rcLado(i), 'T')); ['A', 'BU', 'FE', 'NI'].forEach(i => assert.equal(m.rcLado(i), 'A'));
});
test('compromisso sem responsável é apontado e vira horas do lado certo', () => {
  const m = setup();
  m.db.setSetting('rafaComp', [{ id: 'c1', titulo: 'Terapia', dia: seg, ini: '10:00', fim: '11:00', precisa: true, quem: '' }, { id: 'c2', titulo: 'Médico', dia: seg, ini: '14:00', fim: '15:30', precisa: true, quem: 'FE' }, { id: 'c0', titulo: 'Passado', dia: '2020-01-06', ini: '10:00', fim: '11:00', precisa: true, quem: '' }]);
  assert.equal(m.rcSemQuem(seg).length, 0);   // futuro sem responsável: ainda não cobra
  assert.equal(m.rcSemQuem('2020-01-06').length, 1);   // passou sem dizer quem foi: cobra
  const s = m.rcStatsMes(seg.slice(0, 7)); assert.equal(s.h.A, 1.5); assert.equal(s.h.T, 0);
});
test('choque: mesma pessoa com menos de 30 min (10 se online)', () => {
  const m = setup();
  m.db.setSetting('rafaComp', [{ id: 'a', titulo: 'A', dia: seg, ini: '09:00', fim: '10:00', quem: 'T' }, { id: 'b', titulo: 'B', dia: seg, ini: '10:20', fim: '11:00', quem: 'T' }]);
  assert.equal(m.rcChoques(seg).length, 1);
  m.db.setSetting('rafaComp', [{ id: 'a', titulo: 'A', dia: seg, ini: '09:00', fim: '10:00', quem: 'T' }, { id: 'b', titulo: 'B', dia: seg, ini: '10:20', fim: '11:00', quem: 'T', modo: 'online' }]);
  assert.equal(m.rcChoques(seg).length, 0);
  m.db.setSetting('rafaComp', [{ id: 'a', titulo: 'A', dia: seg, ini: '09:00', fim: '10:00', quem: 'T' }, { id: 'b', titulo: 'B', dia: seg, ini: '10:30', fim: '11:00', quem: 'A' }]);
  assert.equal(m.rcChoques(seg).length, 0);
});
test('rotina por período sobrepõe ou corre junto; fora do período vale a Normal', () => {
  const m = setup();
  const it = (id, t) => ({ id, titulo: t, dias: [0, 1, 2, 3, 4], ini: '07:30', fim: '08:00', quem: 'T', precisa: true });
  m.db.setSetting('rafaRotina', { base: [it('b1', 'Escola')], alt: [{ id: 'f', nome: 'Férias', ini: '2026-12-07', fim: '2026-12-11', modo: 'sobrepoe', itens: [it('f1', 'Colônia')] }] });
  assert.deepEqual(m.rcDemandas('2026-12-08').map(d => d.titulo), ['Colônia']);
  assert.deepEqual(m.rcDemandas('2026-12-14').map(d => d.titulo), ['Escola']);
  const r = m.db.setting('rafaRotina'); r.alt[0].modo = 'paralelo'; m.db.setSetting('rafaRotina', r);
  assert.equal(m.rcDemandas('2026-12-08').length, 2);
});
test('o que é do Tulio entra no Calendário dele; do Adélia/Amanda não', () => {
  const m = setup();
  m.db.setSetting('rafaComp', [{ id: 'a', titulo: 'Terapia', dia: seg, ini: '09:00', fim: '10:00', quem: 'T' }, { id: 'b', titulo: 'Médico', dia: seg, ini: '11:00', fim: '12:00', quem: 'AD' }]);
  const f = m.rcFixosTulio(seg); assert.equal(f.length, 1); assert.equal(f[0][2], 'Rafa: Terapia'); assert.equal(f[0][0], 9);
});
test('M vira T (migração e contagem)', () => {
  const m = setup();
  m.db.insert('tempo_rafa_days', { day: '2026-12-02', who: 'M' }, true);
  assert.equal(m.rafaCount(m.db.all('tempo_rafa_days')).T, 1);
  m.rcMigrarM(); assert.equal(m.db.all('tempo_rafa_days')[0].who, 'T');
});
test('mexer na rotina Normal vale de hoje em diante (antigo termina ontem)', () => {
  const m = setup(); const o = [{ id: 'x', titulo: 'Escola', dias: [0], ini: '07:00', fim: '08:00', quem: 'T', precisa: true, desde: '2026-01-01', ate: null }];
  const r = m.rcBaseComHistorico(o, [{ ...o[0], quem: 'A' }], '2026-12-10');
  assert.equal(r.length, 2); assert.equal(r[0].ate, '2026-12-09'); assert.equal(r[1].desde, '2026-12-10'); assert.equal(r[1].quem, 'A');
});
test('choque ignora dois itens da rotina, mas vale para compromisso novo contra a rotina', () => {
  const m = setup(); const it = (id, ini, fim) => ({ id, titulo: id, dias: [0], ini, fim, quem: 'T', precisa: true });
  m.db.setSetting('rafaRotina', { base: [it('r1', '08:00', '09:00'), it('r2', '09:05', '10:00')], alt: [] });
  assert.equal(m.rcChoques(seg).length, 0);
  m.db.setSetting('rafaComp', [{ id: 'c', titulo: 'Novo', dia: seg, ini: '10:10', fim: '11:00', quem: 'T' }]);
  assert.equal(m.rcChoques(seg).length, 1);
});
test('sessão aberta com o computador mudo há mais de 1 h encerra no último registro do Mac', () => {
  const m = load(['js/store.js', 'js/colors.js', 'js/domain.js', 'js/activity-log.js'], ['db', 'semSinalAutoEnd'], { VIEWS: {}, ACTIONS: {}, CHANGES: {}, S: {}, toast() {}, render() {}, go() {} });
  m.db.data = m.db.empty(); m.db.loaded = true;
  m.db.setSetting('actlog:2026-11-28', [{ rid: 'a', from: '2026-11-28T22:10:00Z', to: '2026-11-28T22:15:32Z', app: 'WhatsApp' }]);
  const e = m.db.insert('tempo_time_entries', { state: 'running', segments: [{ s: '2026-11-28T20:35:10Z', e: '2026-11-28T22:14:41Z' }, { s: '2026-11-28T22:15:32Z', e: null }], edits: [] }, true);
  const cut = m.semSinalAutoEnd(e, new Date('2026-11-30T00:50:00Z').getTime());
  assert.ok(cut); const d = m.db.get('tempo_time_entries', e.id); assert.equal(d.state, 'done'); assert.equal(d.segments.length, 1);
  const e2 = m.db.insert('tempo_time_entries', { state: 'running', segments: [{ s: '2026-12-01T10:00:00Z', e: null }], edits: [] }, true);
  assert.equal(m.semSinalAutoEnd(e2, new Date('2026-12-01T14:00:00Z').getTime()), null);   // sem registro do Mac: sessão manual, não mexe
});
test('qual melhor horário: lê datas, dias da semana e horários em texto', () => {
  const m = load(['js/store.js', 'js/colors.js', 'js/domain.js', 'js/ui.js', 'js/view-rafa.js', 'js/rafa-cal.js'], ['db', 'rcLerLinha', 'rcMelhores'], { VIEWS: {}, ACTIONS: {}, CHANGES: {}, S: {}, toast() {}, render() {}, go() {} });
  m.db.data = m.db.empty(); m.db.loaded = true; const H = '2026-11-29';
  let r = m.rcLerLinha('Dia 21/12 a partir das 10h', H); assert.deepEqual(r.datas, ['2026-12-21']); assert.equal(r.ini, 10);
  r = m.rcLerLinha('Dia 23/12 às 9h', H); assert.equal(r.exato, 9);
  r = m.rcLerLinha('Dia 25/12 entre 15h e 17h', H); assert.equal(r.ini, 15); assert.equal(r.fim, 17);
  r = m.rcLerLinha('segundas e terças entre 10 e 15 de dezembro', H); assert.deepEqual(r.dias, [0, 1]); assert.equal(r.datas.length, 6);
  r = m.rcLerLinha('quartas ou quintas, em dezembro, pela manhã', H); assert.deepEqual(r.dias, [2, 3]); assert.equal(r.fim, 12); assert.equal(r.datas.length, 31);
  m.db.setSetting('rafaComp', [{ id: 'a', titulo: 'X', dia: '2026-12-21', ini: '10:00', fim: '12:00', quem: 'A' }]);
  const res = m.rcMelhores('Dia 21/12 a partir das 10h', 1, 'A', false, new Date('2026-11-29T23:00:00Z').getTime());
  assert.equal(res.lista[0].h >= 12.5, true);   // 10h–12h ocupado + 30 min de margem
});
test('levar na escola: quem dormiu com ele na noite anterior', () => {
  const m = setup();
  m.db.insert('tempo_rafa_days', { day: '2026-12-06', who: 'A' }, true);
  m.db.insert('tempo_rafa_days', { day: '2026-12-07', who: 'T' }, true);
  m.db.setSetting('rafaRotina', { base: [{ id: 'l', titulo: 'Levar na escola', dias: [0, 1], ini: '06:45', fim: '07:15', quem: '@dorme', precisa: true }], alt: [] });
  assert.equal(m.rcDemandas('2026-12-07')[0].quem, 'A');
  assert.equal(m.rcDemandas('2026-12-08')[0].quem, 'T');
  assert.equal(m.rcFixosTulio('2026-12-08').length, 0);   // o seu Calendário já tem "Levar o Rafa à escola"
});
test('compromisso do Rafa com outra pessoa aparece na agenda do Tulio sem ocupar; rotina não', () => {
  const m = load(['js/store.js', 'js/colors.js', 'js/domain.js', 'js/ui.js', 'js/view-rafa.js', 'js/rafa-cal.js'], ['db', 'rcEventosTulio'], { VIEWS: {}, ACTIONS: {}, CHANGES: {}, S: {}, toast() {}, render() {}, go() {} });
  m.db.data = m.db.empty(); m.db.loaded = true;
  m.db.setSetting('rafaComp', [{ id: 'd', titulo: 'Dentista', dia: '2026-12-18', ini: '09:00', fim: '10:00', quem: 'A' }]);
  m.db.setSetting('rafaRotina', { base: [{ id: 'r', titulo: 'Aloma', dias: [4], ini: '14:00', fim: '14:50', quem: 'AD' }], alt: [] });
  const ev = m.rcEventosTulio('2026-12-18'); assert.equal(ev.length, 1); assert.equal(ev[0].ocupa, false); assert.match(ev[0].titulo, /Dentista \(Amanda\)/);
});
test('horário mudado só num dia vale só naquele dia', () => {
  const m = setup();
  m.db.setSetting('rafaRotina', { base: [{ id: 'a', titulo: 'Aloma', dias: [0], ini: '14:00', fim: '14:50', quem: 'AD', precisa: true }], alt: [] });
  m.db.setSetting('rafaRotDia', { '2026-12-07|a': { ini: '15:00', fim: '15:50' } });
  assert.equal(m.rcDemandas('2026-12-07')[0].ini, 15);
  assert.equal(m.rcDemandas('2026-12-14')[0].ini, 14);
});
test('almoço automático entre escola e terapia, até 14h no máximo, com quem leva para a terapia', () => {
  const m = setup(); const R = (id, t, ini, fim, quem, precisa = true, dias = [0, 1, 2]) => ({ id, titulo: t, dias, ini, fim, quem, precisa });
  m.db.setSetting('rafaRotina', { base: [R('e', 'Escola', '07:15', '11:45', '', false), R('b', 'Buscar na Escola', '11:45', '12:00', 'T'), R('a', 'Aloma', '14:00', '14:50', 'AD', true, [0]), R('i', 'Escola integral', '13:30', '15:00', 'AD', true, [2])], alt: [] });
  const al = (d) => m.rcDemandas(d).find(x => x.id === 'almoco');
  let a = al('2026-12-07'); assert.equal(a.ini, 12); assert.equal(a.fim, 14); assert.equal(a.quem, 'AD');   // seg: até a Aloma, com a Adélia
  a = al('2026-12-08'); assert.equal(a.fim, 14); assert.equal(a.quem, 'T');                              // ter: sem terapia, até 14h, quem buscou
  a = al('2026-12-09'); assert.equal(a.fim, 13.5);                                                         // qua: até a escola integral
  m.db.setSetting('rafaQuemDia', { '2026-12-07|almoco': 'A' }); assert.equal(al('2026-12-07').quem, 'A'); assert.equal(al('2026-12-14').quem, 'AD');
});

test('rotina escolhe horário e local de acordo com quem dormiu na noite anterior', () => {
  const m = setup();
  m.db.insert('tempo_rafa_days', { day: '2026-12-06', who: 'T' }, true);
  m.db.insert('tempo_rafa_days', { day: '2026-12-07', who: 'A' }, true);
  const porDormiu = {
    T: { ini: '07:00', fim: '09:00', titulo: 'Fabi/Sarah · casa do Túlio' },
    A: { ini: '09:00', fim: '11:00', titulo: 'Fabi/Sarah · casa da Amanda' }
  };
  m.db.setSetting('rafaRotina', {
    base: [{
      id: 'at', titulo: 'Fabi/Sarah (AT)', dias: [0, 1],
      ini: '07:00', fim: '09:00', quem: '', precisa: false,
      porDormiu
    }],
    alt: []
  });

  const t = m.rcDemandas('2026-12-07')[0];
  assert.equal(t.ini, 7);
  assert.equal(t.fim, 9);
  assert.equal(t.titulo, 'Fabi/Sarah · casa do Túlio');

  const a = m.rcDemandas('2026-12-08')[0];
  assert.equal(a.ini, 9);
  assert.equal(a.fim, 11);
  assert.equal(a.titulo, 'Fabi/Sarah · casa da Amanda');

  m.db.setSetting('rafaRotDia', { '2026-12-08|at': { ini: '10:00', fim: '11:00' } });
  assert.equal(m.rcDemandas('2026-12-08')[0].ini, 10); // ajuste manual do dia tem prioridade
});


test('grupo de terapeuta expande períodos e Fabi/Sarah recebe a cor da casa correta', () => {
  const m = setup();
  m.db.insert('tempo_rafa_days', { day: '2026-12-06', who: 'T' }, true);
  m.db.insert('tempo_rafa_days', { day: '2026-12-07', who: 'A' }, true);
  const porDormiu = {
    T: { ini: '07:00', fim: '09:00', titulo: 'Fabi/Sarah · casa do Túlio' },
    A: { ini: '09:00', fim: '11:00', titulo: 'Fabi/Sarah · casa da Amanda' }
  };
  m.db.setSetting('rafaRotina', {
    base: [],
    alt: [{
      id: 'ferias', nome: 'Férias', ini: '2026-12-07', fim: '2026-12-08', modo: 'sobrepoe',
      itens: [{
        id: 'ter-at', titulo: 'Fabi/Sarah (AT)', periodos: [
          { id: 'at-07', desde: '2026-12-07', ate: '2026-12-07', dias: [0], ini: '07:00', fim: '09:00', quem: '', precisa: false, porDormiu },
          { id: 'at-08', desde: '2026-12-08', ate: '2026-12-08', dias: [1], ini: '07:00', fim: '09:00', quem: '', precisa: false, porDormiu }
        ]
      }]
    }]
  });
  const t = m.rcDemandas('2026-12-07');
  const a = m.rcDemandas('2026-12-08');
  assert.equal(t.length, 1);
  assert.equal(t[0].titulo, 'Fabi/Sarah · casa do Túlio');
  assert.equal(t[0].ini, 7);
  assert.equal(t[0].cor, m.rcCor('T'));
  assert.equal(a.length, 1);
  assert.equal(a[0].titulo, 'Fabi/Sarah · casa da Amanda');
  assert.equal(a[0].ini, 9);
  assert.equal(a[0].cor, m.rcCor('A'));
});

test('Fabi/Sarah mantém a cor e o horário da casa padrão quando não há registro da noite anterior', () => {
  const m = setup();
  const porDormiu = {
    T: { ini: '07:00', fim: '09:00', titulo: 'Fabi/Sarah · casa do Túlio' },
    A: { ini: '09:00', fim: '11:00', titulo: 'Fabi/Sarah · casa da Amanda' }
  };
  m.db.setSetting('rafaRotina', {
    base: [],
    alt: [{
      id: 'ferias', nome: 'Férias', ini: '2026-12-14', fim: '2026-12-14', modo: 'sobrepoe',
      itens: [{
        id: 'ter-at', titulo: 'Fabi/Sarah (AT)', periodos: [
          { id: 'at-14', desde: '2026-12-14', ate: '2026-12-14', dias: [0], ini: '07:00', fim: '09:00', quem: '', precisa: false, porDormiu, fallbackLado: 'A' }
        ]
      }]
    }]
  });
  const d = m.rcDemandas('2026-12-14')[0];
  assert.equal(d.titulo, 'Fabi/Sarah · casa da Amanda');
  assert.equal(d.ini, 9);
  assert.equal(d.fim, 11);
  assert.equal(d.cor, m.rcCor('A'));
});

test('editor impede períodos da mesma terapeuta com data, dia e horário sobrepostos', () => {
  const m = setup();
  m.RC.rot = {
    alt: [{
      nome: 'Férias',
      itens: [{
        titulo: 'Aloma',
        periodos: [
          { id: 'p1', desde: '2027-01-01', ate: '2027-01-15', dias: [0, 3], ini: '14:00', fim: '14:50' },
          { id: 'p2', desde: '2027-01-10', ate: '2027-01-20', dias: [3], ini: '14:30', fim: '15:00' }
        ]
      }]
    }]
  };
  assert.match(m.rcRotErro(), /se sobrepõem/);
  m.RC.rot.alt[0].itens[0].periodos[1].desde = '2027-01-16';
  assert.equal(m.rcRotErro(), '');
});

test('apagar ocorrência de Fabi/Sarah em um dia preserva a recorrência e a regra dinâmica nos outros', () => {
  const m = setup();
  const porDormiu = {
    T: { ini: '07:00', fim: '09:00', titulo: 'Fabi/Sarah · casa do Túlio' },
    A: { ini: '09:00', fim: '11:00', titulo: 'Fabi/Sarah · casa da Amanda' }
  };
  m.db.setSetting('rafaRotina', { base: [], alt: [{
    id: 'ferias', nome: 'Férias', ini: '2026-12-07', fim: '2026-12-31', modo: 'sobrepoe',
    itens: [{ id: 'ter-at', titulo: 'Fabi/Sarah (AT)', periodos: [{
      id: 'at-period', desde: '2026-12-07', ate: '2026-12-31', dias: [0],
      ini: '07:00', fim: '09:00', quem: '', precisa: false, porDormiu, fallbackLado: 'A'
    }] }]
  }] });
  const diaApagado = '2026-12-07', diaSeguinte = '2026-12-14';
  assert.equal(m.rcDemandas(diaApagado)[0].titulo, 'Fabi/Sarah · casa da Amanda');
  m.db.setSetting('rafaRotOcultos', { [diaApagado + '|at-period']: true });
  assert.equal(m.rcDemandas(diaApagado).length, 0);
  const proxima = m.rcDemandas(diaSeguinte);
  assert.equal(proxima.length, 1);
  assert.equal(proxima[0].titulo, 'Fabi/Sarah · casa da Amanda');
  assert.equal(proxima[0].ini, 9);
});

test('detalhe diário oferece a lixeira na ocorrência e identifica que a exclusão é só do dia', () => {
  const m = setup();
  m.db.setSetting('rafaRotina', { base: [{ id: 'at', titulo: 'Fabi/Sarah (AT)', dias: [0], ini: '07:00', fim: '09:00', quem: '', precisa: false }], alt: [] });
  const html = m.rcDiaHTML('2026-12-07');
  assert.match(html, /data-act="rc-ocorrencia-apagar"/);
  assert.match(html, /Apagar somente esta ocorrência/);
  assert.match(html, /data-day="2026-12-07"/);
});
