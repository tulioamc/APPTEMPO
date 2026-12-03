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
