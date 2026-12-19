const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');

test('inserção duplicada de configuração atualiza a linha que já existe', async () => {
  let updated = null, phase = 'lookup';
  const client = {
    from(table) {
      assert.equal(table, 'tempo_settings');
      return {
        insert: async () => ({ status: 409, error: { code: '23505', message: 'duplicate key value violates unique constraint tempo_settings_user_id_key_key' } }),
        select() {
          return {
            eq(_field, value) {
              if (phase === 'write') {
                assert.equal(value, 'setting-existing');
                return { select: () => ({ maybeSingle: async () => ({ data: { id: 'setting-existing' }, error: null }) }) };
              }
              assert.equal(value, 'rafaRotina');
              return { maybeSingle: async () => { phase = 'write'; return { data: { id: 'setting-existing' }, error: null }; } };
            }
          };
        },
        update(body) { updated = body; return { eq: (_field, id) => ({ select: () => ({ maybeSingle: async () => ({ data: { id }, error: null }) }) }) }; }
      };
    }
  };
  const m = load(['js/auth.js'], ['SupabaseAdapter']);
  const adapter = new m.SupabaseAdapter(client);
  adapter.payload = (_table, row) => row;
  const result = await adapter.exec({ k: 'insert', t: 'tempo_settings', id: 'new-local-id', body: { key: 'rafaRotina', value: { alt: [{ id: 'edited' }] } } });
  assert.deepEqual(updated, { key: 'rafaRotina', value: { alt: [{ id: 'edited' }] } });
  assert.equal(result.data.id, 'setting-existing');
});

test('V3.05.11: configuração que já existe no banco junta com a do aparelho (log do dia não some)', () => {
  const { settingMerge } = load(['js/auth.js'], ['settingMerge']);
  const manha = [{ rid: 'a', from: '2026-12-19T14:00:00Z', app: 'Figma' }, { rid: 'b', from: '2026-12-19T15:00:00Z', app: 'Figma' }];
  const tarde = [{ rid: 'c', from: '2026-12-19T17:05:00Z', app: 'Tempo' }];
  assert.deepEqual(settingMerge('actlog:2026-12-19', manha, tarde).map(x => x.rid), ['a', 'b', 'c']);
  // lixeira: junta os registros
  const lx = settingMerge('lixeira:2026-12-18', { savedAt: 'x', records: manha }, { savedAt: 'y', records: tarde });
  assert.equal(lx.savedAt, 'y'); assert.equal(lx.records.length, 3);
  // objeto: junta as chaves; valor simples fica com o do aparelho
  assert.deepEqual(JSON.parse(JSON.stringify(settingMerge('pausasAte', { s1: 1, s2: 2 }, { s2: 5, s3: 3 }))), { s1: 1, s2: 5, s3: 3 });
  assert.equal(settingMerge('todoFixedDay', '2026-12-18', '2026-12-19'), '2026-12-19');
  // aparelho sem valor não apaga o do banco
  assert.equal(settingMerge('x', manha, null).length, 2);
});

test('V3.05.11: inserção duplicada grava a união, sem a data de criação do aparelho', async () => {
  let updated = null;
  const client = {
    from() {
      return {
        insert: async () => ({ status: 409, error: { code: '23505', message: 'duplicate key value violates unique constraint tempo_settings_user_id_key_key' } }),
        select() { return { eq: () => ({ maybeSingle: async () => ({ data: { id: 'srv', value: [{ rid: 'a', from: '2026-12-19T14:00:00Z' }] }, error: null }) }) }; },
        update(body) { updated = body; return { eq: (_f, id) => ({ select: () => ({ maybeSingle: async () => ({ data: { id }, error: null }) }) }) }; }
      };
    }
  };
  const m = load(['js/auth.js'], ['SupabaseAdapter']);
  const adapter = new m.SupabaseAdapter(client);
  adapter.payload = (_t, row) => ({ ...row });
  await adapter.exec({ k: 'insert', t: 'tempo_settings', id: 'loc', body: { id: 'loc', created_at: 'agora', key: 'actlog:2026-12-19', value: [{ rid: 'c', from: '2026-12-19T17:05:00Z' }] } });
  assert.deepEqual(updated.value.map(x => x.rid), ['a', 'c']);
  assert.equal(updated.created_at, undefined);
});
