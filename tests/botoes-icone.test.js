const { test } = require('node:test');
const assert = require('node:assert');
const { load } = require('./helpers');

const m = load(['js/ui.js'], ['perIcon', 'perSeg', 'perTx', 'perW', 'PER_NW'], { esc: (s) => String(s) });

test('todo ícone usado nos grupos existe', () => {
  for (const k of ['dia', 'semana', 'mes', 'mesant', 'm3', 'm6', 'd90', 'ano', 'custom', 'sempre', 'cat', 'meio', 'conta', 'onde', 'normal', 'saldo', 'saldodia', 'agencia', 'cliente', 'projetos', 'tarefa', 'tipos', 'tabela', 'quadro', 'lista', 'cal', 'ese', 'horarios', 'retro', 'tudo', 'mac', 'celular', 'navegador'])
    assert.match(m.perIcon(k), /<(path|circle|rect)/, k);
});

test('todo nome tem largura, inclusive "Últimos X meses" com X livre', () => {
  for (const nome of Object.keys(m.PER_NW)) assert.ok(m.perW({ k: '-', nome }) > 0, nome);
  assert.ok(m.perW({ k: 'm12', nome: 'Últimos 12 meses' }) > m.perW({ k: 'm6', nome: 'Últimos 6 meses' }));
  assert.match(m.perIcon('m12'), />12</);
});

test('perTx marca só o escolhido e leva a ação e o valor', () => {
  const h = m.perTx([['a', 'Tabela', 'tabela'], ['b', 'Lista', 'lista']], 'b', 'proj-view', 'Ver');
  assert.strictEqual((h.match(/per-b on/g) || []).length, 1);
  assert.match(h, /per-b on"[^>]*data-act="proj-view" data-v="b"/);
});
