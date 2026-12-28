// V3.05.75: bolinhas do deadline (concluídas, em aberto, atrasadas).
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');
const setup = () => {
  const m = load(['js/store.js', 'js/colors.js', 'js/domain.js', 'js/ui.js', 'js/view-timesheet.js', 'js/deadline-novo.js'], ['db', 'entregaContagem', 'entregaBolinhasHTML'], { VIEWS: {}, ACTIONS: {}, CHANGES: {}, S: {}, toast: () => {}, render: () => {} });
  m.db.data = m.db.empty(); m.db.loaded = true;
  m.db.data.tempo_status_options = [['a', 'active', 'Iniciado'], ['d', 'done', 'Concluído'], ['c', 'cancelled', 'Cancelado'], ['p', 'active', 'Aprovação']].map(([id, category, name]) => ({ id, kind: 'work', category, name }));
  m.db.data.tempo_projects = [{ id: 'p1', name: 'P', status_id: 'a' }];
  return m;
};
const t = (id, status_id, extra = {}) => ({ id, project_id: 'p1', name: id, status_id, ...extra });
const agora = new Date('2026-12-28T12:00:00');

test('deadline no futuro: concluída, aberta e atrasada pelo próprio prazo; cancelada fica de fora', () => {
  const m = setup();
  const r = m.entregaContagem({ dia: '2026-12-30', hora: '19:00' }, [t('1', 'd'), t('2', 'a'), t('3', 'a', { deadline: '2026-12-26' }), t('4', 'c'), t('5', 'a', { deadline: '2026-12-28' })], agora);
  assert.equal(r.feitas, 1); assert.equal(r.abertas, 2); assert.equal(r.atrasadas, 1);
});
test('deadline passado: as abertas viram atrasadas, menos as que esperam aprovação', () => {
  const m = setup(); const r = m.entregaContagem({ dia: '2026-12-28', hora: '11:00' }, [t('1', 'a'), t('2', 'p')], agora);
  assert.equal(r.atrasadas, 1); assert.equal(r.abertas, 1);
});
test('bolinha com zero não aparece', () => {
  const m = setup(); const h = m.entregaBolinhasHTML({ dia: null }, [t('1', 'd'), t('2', 'd')]);
  assert.equal((h.match(/tk-ent-qt/g) || []).length, 1); assert.ok(h.includes('tk-ent-qt ok') && h.includes('>2<'));
});
