// Tipos de gráfico do relatório do Time Sheet (24/12): seletor, somas iguais às da rosca e escolha por período.
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');
const abre = () => {
  const S = { tsDay: '2026-11-30' };
  const m = load(['js/store.js', 'js/colors.js', 'js/domain.js', 'js/ui.js', 'js/activity.js', 'js/view-tasks-quotes.js', 'js/view-timesheet.js', 'js/barra-dia.js', 'js/period.js', 'js/graficos-tempo.js'],
    ['db', 'reportPanelHTML', 'ACTIONS', 'S', 'gtItens', 'gtTipos', 'gtAtual', 'gtGrupos', 'perIcon'],
    { VIEWS: {}, ACTIONS: {}, CHANGES: {}, S, toast() {}, render() {}, go() {}, isMacApp: () => false, hkPct: (v, t) => Math.round(v / t * 100) + '%' });
  m.db.data = m.db.empty(); m.db.loaded = true;
  const T = (h) => new Date(`2026-11-30T${h}:00`).toISOString();
  m.db.data.tempo_clients = [{ id: 'c1', name: 'ACME', color: '#F5A973' }];
  m.db.data.tempo_projects = [{ id: 'p1', name: 'Site', client_id: 'c1' }, { id: 'p2', name: 'Vídeo', client_id: 'c1' }];
  m.db.data.tempo_time_entries = [
    { id: 'e1', project_id: 'p1', state: 'done', segments: [{ s: T('09:00'), e: T('10:00'), why: 'WhatsApp' }, { s: T('10:15'), e: T('11:15') }] },
    { id: 'e2', project_id: 'p2', state: 'done', segments: [{ s: T('14:00'), e: T('14:30') }] }];
  return m;
};
const dia = new Date('2026-11-30T12:00:00');

test('sem escolha, continua a rosca; o seletor tem um ícone por tipo e nenhum nome escrito', () => {
  const m = abre(), h = m.reportPanelHTML(dia);
  assert.ok(h.includes('rep-ring') && !h.includes('class="gt"'));
  const seg = h.match(/<div class="seg per-seg per-ico"[\s\S]*?<\/div>/)[0];
  assert.strictEqual((seg.match(/<button/g) || []).length, 3);
  assert.strictEqual((seg.match(/per-b on/g) || []).length, 1);
  assert.ok(!seg.includes('pl-fn'));
  ['rosca', 'linhas', 'colunas', 'calendario'].forEach(k => assert.match(m.perIcon('g-' + k), /<(path|circle|rect)/));
});
test('itens somam o mesmo que o relatório: projetos primeiro, pausas no fim', () => {
  const m = abre(), it = m.gtItens(m.db.data.tempo_time_entries, 'tudo');
  assert.deepStrictEqual([...it].map(i => [i.nome, i.ms / 6e4]), [['Site', 120], ['Vídeo', 30], ['WhatsApp Distração', 15]]);
  assert.strictEqual(m.gtGrupos(it).length, 2, 'mesmo cliente = uma cor só');
  assert.strictEqual(m.gtItens(m.db.data.tempo_time_entries, 'pausas').length, 1);
});
test('a escolha vale só para o período em que foi feita e desenha em todos os períodos e abas', () => {
  const m = abre();
  m.ACTIONS['ts-grafico']({ dataset: { v: 'linhas' } });
  assert.ok(m.reportPanelHTML(dia).includes('class="gt"'));
  m.db.setSetting('tsPeriod', 'semana'); assert.ok(m.reportPanelHTML(dia).includes('rep-ring'));
  for (const p of ['dia', 'semana', 'q15', 'mes', 'm3', 'ano']) for (const v of ['tudo', 'projetos', 'tipos', 'pausas', 'programas', 'arquivos']) for (const t of ['linhas', 'colunas', 'calendario']) {
    m.db.setSetting('tsPeriod', p); m.db.setSetting('tsReportView', v); m.db.setSetting('tsGrafico', { [p]: t });
    const h = m.reportPanelHTML(dia); assert.ok(!/NaN|undefined|Infinity/.test(h), `${p} ${v} ${t}`);
  }
});
test('período longo não tem linhas; mês tem calendário no lugar', () => {
  const m = abre(), k = (...a) => [...m.gtTipos(...a)].map(x => x[0]);
  assert.deepStrictEqual(k('ano', 365, 'mes'), ['rosca', 'colunas']);
  assert.deepStrictEqual(k('mes', 31, null), ['rosca', 'calendario', 'colunas']);
  assert.deepStrictEqual(k('semana', 7, null), ['rosca', 'linhas', 'colunas']);
});
