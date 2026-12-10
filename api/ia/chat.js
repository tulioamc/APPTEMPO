// Tempo Intelligence (V3.04.36): ponte entre o app e a IA. Só guarda a chave e repassa a conversa.
// As ferramentas de consulta rodam no app (js/intelligence.js), com os dados já carregados e as mesmas contas das telas:
// a IA nunca lê o banco direto nem altera nada. Chave: ANTHROPIC_API_KEY no Vercel (IA_MODEL troca o modelo).
const { userFromRequest } = require('../../lib/tempo-server');

const MAX_MSGS = 80;

module.exports = async (req, res) => {
  const user = await userFromRequest(req);
  if (!user) return res.status(401).json({ error: 'entre na sua conta' });
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return res.status(501).json({ error: 'sem-chave' });
  if (req.method !== 'POST') return res.status(405).json({ error: 'use POST' });
  const b = req.body || {};
  // só role e content seguem para a IA (o app guarda junto o resumo dos anexos, em m.anexos)
  const messages = Array.isArray(b.messages) ? b.messages.slice(-MAX_MSGS).map(m => ({ role: m.role, content: m.content })) : [];
  // V3.04.62: o raciocínio interno (thinking) das respostas de perguntas anteriores fica preso ao prompt de quando foi feito;
  // como o prompt muda (tela, fatos do dia), reenviá-lo dá "Invalid signature". Só a rodada atual (com ferramentas) precisa dele.
  const humano = (m) => m.role === 'user' && !(Array.isArray(m.content) && m.content.some(c => c && c.type === 'tool_result'));
  let atual = messages.length - 1; while (atual > 0 && !humano(messages[atual])) atual--;
  messages.forEach((m, i) => {
    if (i >= atual || m.role !== 'assistant' || !Array.isArray(m.content)) return;
    const c = m.content.filter(x => !x || (x.type !== 'thinking' && x.type !== 'redacted_thinking'));
    m.content = c.length ? c : [{ type: 'text', text: '(sem texto)' }];
  });
  if (!messages.length) return res.status(400).json({ error: 'conversa vazia' });
  const tools = Array.isArray(b.tools) ? b.tools.slice(0, 40) : [];
  const system = typeof b.system === 'string' ? b.system.slice(0, 30000) : '';
  const maxTok = Math.min(4000, Math.max(200, Number(b.max_tokens) || 4000));
  // V3.04.38: cache do início da conversa (sistema, ferramentas e histórico) para as rodadas seguintes custarem menos
  const cache = { type: 'ephemeral' };
  const toolsC = tools.map((t, i) => i === tools.length - 1 ? { ...t, cache_control: cache } : t);
  const msgs = messages.map((m, i) => {
    if (i !== messages.length - 1) return m;
    const c = typeof m.content === 'string' ? [{ type: 'text', text: m.content }] : (Array.isArray(m.content) ? m.content.slice() : []);
    if (c.length) c[c.length - 1] = { ...c[c.length - 1], cache_control: cache };
    return { ...m, content: c };
  });
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: process.env.IA_MODEL || 'claude-sonnet-5-5', max_tokens: maxTok, ...(system ? { system: [{ type: 'text', text: system, cache_control: cache }] } : {}), ...(tools.length ? { tools: toolsC } : {}), messages: msgs }),
    });
    const j = await r.json();
    if (!r.ok) return res.status(502).json({ error: (j.error && j.error.message) || 'falha na IA' });
    res.json({ content: j.content || [], stop_reason: j.stop_reason, usage: j.usage || null, model: j.model });
  } catch (e) { res.status(502).json({ error: String(e.message || e) }); }
};
