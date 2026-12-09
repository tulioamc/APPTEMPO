// Localização pelo iPhone (V3.04.45): o app Atalhos manda "chegou" ou "saiu" de um lugar.
// POST { chave, evento: "chegou" | "saiu", lugar: "Agência X" }. A chave é a que aparece em Configurações › Integrações
// (setting localChave). O evento entra no setting localEventos (os 400 últimos); o app lê e pergunta se inicia ou encerra a reunião.
const { rest } = require('../../lib/tempo-server');

const limpa = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);

module.exports = async (req, res) => {
  if (req.method === 'GET') return res.json({ ok: true, uso: 'POST { chave, evento: "chegou" | "saiu", lugar }' });
  if (req.method !== 'POST') return res.status(405).json({ error: 'use POST' });
  let b = req.body || {};
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } }
  const q = req.query || {};
  const chave = limpa(b.chave || q.chave, 80);
  const ev = limpa(b.evento || q.evento, 20).toLowerCase();
  const evento = /^(cheg|entr|arriv)/.test(ev) ? 'chegou' : /^(sa|leav|sai)/.test(ev) ? 'saiu' : '';
  const lugar = limpa(b.lugar || q.lugar, 80) || 'Lugar sem nome';
  if (!chave || chave.length < 16) return res.status(401).json({ error: 'chave ausente' });
  if (!evento) return res.status(400).json({ error: 'evento deve ser "chegou" ou "saiu"' });
  const linhas = await rest('tempo_settings?key=eq.localChave&select=user_id,value');
  const dono = (linhas || []).find(l => l.value === chave);
  if (!dono) return res.status(401).json({ error: 'chave inválida' });
  const atual = await rest(`tempo_settings?key=eq.localEventos&user_id=eq.${dono.user_id}&select=id,value`);
  const novo = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), evento, lugar, em: new Date().toISOString() };
  if (atual && atual[0]) {
    const lista = (Array.isArray(atual[0].value) ? atual[0].value : []).concat(novo).slice(-400);
    await rest(`tempo_settings?id=eq.${atual[0].id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ value: lista, updated_at: new Date().toISOString() }) });
  } else {
    await rest('tempo_settings', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ user_id: dono.user_id, key: 'localEventos', value: [novo] }) });
  }
  res.json({ ok: true, recebido: `${evento === 'chegou' ? 'Chegou em' : 'Saiu de'} ${lugar}` });
};
