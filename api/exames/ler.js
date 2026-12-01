// Lê as páginas de um exame com IA e devolve a proposta (título, data, tipo, palavras-chave, resumo, atenção, blocos).
// Aceita OPENAI_API_KEY (GPT) ou ANTHROPIC_API_KEY (Claude) no Vercel; com texto (OCR) usa modelo pequeno e barato; sem ela responde 501 e o app usa "Colar resultado da IA".
const { userFromRequest } = require('../../lib/tempo-server');

const PROMPT = `Estas são as páginas de um exame médico de uma pessoa da família (Rafael, criança, ou Tulio, adulto). Leia tudo e responda SÓ com um JSON válido, sem texto antes nem depois, neste formato:
{"paciente":"Rafael|Tulio|Outro|","titulo":"nome curto do exame","tipo":"Sangue|Urina|Fezes|Imagem|Audiometria|Visão|Cardíaco|Neuro|Outro","data":"AAAA-MM-DD ou vazio","laboratorio":"","medico":"","palavras":["palavras-chave para busca: exames, substâncias, órgãos, termos do laudo, laboratório, médico"],"resumo":"2 a 5 frases em linguagem simples: o essencial primeiro","atencao":["só o que merece atenção: fora da referência, tendência, o que perguntar ao médico"],"blocos":[{"t":"texto","titulo":"","texto":""},{"t":"tabela","titulo":"","colunas":[],"linhas":[[]]},{"t":"grafico","titulo":"","pagina":1,"recorte":[x,y,largura,altura],"descricao":""},{"t":"imagem","titulo":"","pagina":1,"recorte":[0,0,1,1],"descricao":""}]}
Regras: "paciente" é Rafael se o nome for Rafael/Rafa ou "RN de Amanda"/"recém-nascido de Amanda" (é o Rafael bebê), Tulio se for Tulio/Túlio, Outro se for outra pessoa, vazio se o nome não aparece. "blocos" traz TUDO o que está escrito, na ordem do papel (tabelas com unidades e valores de referência). "pagina" começa em 1; "recorte" são frações de 0 a 1 da página. Não invente nada; o que estiver ilegível vira "[ilegível]". Datas em AAAA-MM-DD.`;

const PROMPT_TXT = PROMPT.replace('Estas são as páginas de um exame médico', 'Abaixo está o TEXTO (lido por OCR ou do PDF) de um exame médico').replace('"pagina" começa em 1; "recorte" são frações de 0 a 1 da página.', 'Não há imagens: não use blocos "grafico" nem "imagem"; tabelas viram bloco "tabela" (reconstrua colunas e linhas a partir do texto).');

module.exports = async (req, res) => {
  const user = await userFromRequest(req);
  if (!user) return res.status(401).json({ error: 'entre na sua conta' });
  const oa = process.env.OPENAI_API_KEY, an = process.env.ANTHROPIC_API_KEY;
  if (!oa && !an) return res.status(501).json({ error: 'sem-chave' });
  if (req.method !== 'POST') return res.status(405).json({ error: 'use POST' });
  const b = req.body || {}, texto = typeof b.texto === 'string' ? b.texto.trim().slice(0, 60000) : '';
  const paginas = Array.isArray(b.paginas) ? b.paginas : [];
  if (!texto && (!paginas.length || paginas.length > 8)) return res.status(400).json({ error: 'mande o texto ou de 1 a 8 páginas' });
  const imgs = texto ? [] : paginas.map(p => /^data:(image\/[a-z]+);base64,(.+)$/i.exec(String(p))).filter(Boolean);
  if (!texto && !imgs.length) return res.status(400).json({ error: 'páginas inválidas' });
  try {
    let out;
    if (oa) {   // GPT: modelo pequeno por padrão (EXAMES_MODEL troca)
      const content = texto ? [{ type: 'text', text: PROMPT_TXT + '\n\n' + texto }] : [...imgs.map(m => ({ type: 'image_url', image_url: { url: `data:${m[1]};base64,${m[2]}`, detail: 'high' } })), { type: 'text', text: PROMPT }];
      const r = await fetch('https://api.openai.com/v1/chat/completions', { method: 'POST', headers: { Authorization: 'Bearer ' + oa, 'content-type': 'application/json' }, body: JSON.stringify({ model: process.env.EXAMES_MODEL || 'gpt-4o-mini', messages: [{ role: 'user', content }], response_format: { type: 'json_object' } }) });
      const j = await r.json(); if (!r.ok) return res.status(502).json({ error: (j.error && j.error.message) || 'falha na IA' });
      out = (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '';
    } else {    // Claude
      const content = texto ? [{ type: 'text', text: PROMPT_TXT + '\n\n' + texto }] : [...imgs.map(m => ({ type: 'image', source: { type: 'base64', media_type: m[1], data: m[2] } })), { type: 'text', text: PROMPT }];
      const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'x-api-key': an, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' }, body: JSON.stringify({ model: process.env.EXAMES_MODEL || (texto ? 'claude-haiku-5-5' : 'claude-sonnet-5-5'), max_tokens: 8000, messages: [{ role: 'user', content }] }) });
      const j = await r.json(); if (!r.ok) return res.status(502).json({ error: (j.error && j.error.message) || 'falha na IA' });
      out = (j.content || []).map(c => c.text || '').join('');
    }
    res.json({ texto: out });
  } catch (e) { res.status(502).json({ error: String(e.message || e) }); }
};
