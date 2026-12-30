// V3.05.117: cada item do menu lateral tem o seu ícone, sem repetir, e um gesto que aponta para partes que existem.
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');
const m = load(['js/store.js', 'js/domain.js', 'js/ui.js', 'js/app.js', 'js/abre-fecha.js', 'js/animacoes.js', 'js/icones-menu.js'], ['NAV', 'ICONS', 'MENU_GESTOS', 'MENU_MOVE'], { setTimeout: () => 0 });
const itens = m.NAV.filter(n => n.id);

test('todo item do menu tem ícone, e nenhum se repete', () => {
  itens.forEach(n => assert.match(m.ICONS[n.icon] || '', /<(path|circle|rect|line)/, n.id));
  assert.equal(new Set(itens.map(n => m.ICONS[n.icon])).size, itens.length);
});
test('todo item tem gesto, e cada parte animada existe no desenho', () => {
  itens.forEach(n => {
    const g = m.MENU_GESTOS[n.id], partes = (m.ICONS[n.icon].match(/<\w/g) || []).length; assert.ok(g && g.length, n.id);
    g.forEach(([p, nome]) => { assert.ok(p >= -1 && p < partes, `${n.id}: parte ${p}`); assert.ok(m.MENU_MOVE[nome], nome); });
  });
});
