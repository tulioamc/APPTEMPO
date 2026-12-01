// Lê as páginas de um exame com IA e devolve a proposta (título, data, tipo, palavras-chave, resumo, atenção, blocos).
// Só funciona com a chave ANTHROPIC_API_KEY configurada no Vercel; sem ela responde 501 e o app usa "Colar resultado da IA".
const { userFromRequest } = require('../../lib/tempo-server');

const PROMPT = `Estas são as páginas de um exame médico do Rafa (criança). Leia tudo e responda SÓ com um JSON válido, sem texto antes nem depois, neste formato:
{"titulo":"nome curto do exame","tipo":"Sangue|Urina|Fezes|Imagem|Audiometria|Visão|Cardíaco|Neuro|Outro","data":"AAAA-MM-DD ou vazio","laboratorio":"","medico":"","palavras":["palavras-chave para busca: exames, substâncias, órgãos, termos do laudo, laboratório, médico"],"resumo":"2 a 5 frases em linguagem simples: o essencial primeiro","atencao":["só o que merece atenção: fora da referência, tendência, o que perguntar ao médico"],"blocos":[{"t":"texto","titulo":"","texto":""},{"t":"tabela","titulo":"","colunas":[],"linhas":[[]]},{"t":"grafico","titulo":"","pagina":1,"recorte":[x,y,largura,altura],"descricao":""},{"t":"imagem","titulo":"","pagina":1,"recorte":[0,0,1,1],"descricao":""}]}
Regras: "blocos" traz TUDO o que está escrito, na ordem do papel (tabelas com unidades e valores de referência). "pagina" começa em 1; "recorte" são frações de 0 a 1 da página. Não invente nada; o que estiver ilegível vira "[ilegível]". Datas em AAAA-MM-DD.`;

module.exports = async (req, res) => {
  const user = await userFromRequest(req);
  if (!user) return res.status(401).json({ error: 'entre na sua conta' });
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return res.status(501).json({ error: 'sem-chave' });
  if (req.method !== 'POST') return res.status(405).json({ error: 'use POST' });
  const paginas = (req.body && req.body.paginas) || [];
  if (!Array.isArray(paginas) || !paginas.length || paginas.length > 8) return res.status(400).json({ error: 'mande de 1 a 8 páginas' });
  const content = paginas.map(p => { const m = /^data:(image\/[a-z]+);base64,(.+)$/i.exec(String(p)); return m ? { type: 'image', source: { type: 'base64', media_type: m[1], data: m[2] } } : null; }).filter(Boolean);
  if (!content.length) return res.status(400).json({ error: 'páginas inválidas' });
  content.push({ type: 'text', text: PROMPT });
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: process.env.EXAMES_MODEL || 'claude-sonnet-5-5', max_tokens: 8000, messages: [{ role: 'user', content }] }),
    });
    const j = await r.json();
    if (!r.ok) return res.status(502).json({ error: (j.error && j.error.message) || 'falha na IA' });
    const txt = (j.content || []).map(c => c.text || '').join('');
    res.json({ texto: txt });
  } catch (e) { res.status(502).json({ error: String(e.message || e) }); }
};
