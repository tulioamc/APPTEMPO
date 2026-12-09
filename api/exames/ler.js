// Lê as páginas de um exame com IA e devolve a proposta (título, data, tipo, palavras-chave, resumo, atenção, blocos).
// Aceita OPENAI_API_KEY (GPT) ou ANTHROPIC_API_KEY (Claude) no Vercel; com texto (OCR) usa modelo pequeno e barato; sem ela responde 501 e o app usa "Colar resultado da IA".
const { userFromRequest } = require('../../lib/tempo-server');

const PROMPT = `Estas são as páginas de um exame médico de uma pessoa da família (Rafael, criança, ou Tulio, adulto), ou de um relatório sobre o Rafael (escola, terapia como fono, TO, psicologia, ou consulta médica). Leia tudo e responda SÓ com um JSON válido, sem texto antes nem depois, neste formato:
{"paciente":"Rafael|Tulio|Outro|","titulo":"nome curto do exame","tipo":"categoria curta do exame (1 a 3 palavras); relatório da escola = Escola, de terapia = Terapia","data":"AAAA-MM-DD ou vazio","laboratorio":"","medico":"","palavras":["palavras-chave para busca: exames, substâncias, órgãos, termos do laudo, laboratório, médico"],"resumo":"2 a 5 frases em linguagem simples: o essencial primeiro","atencao":["só o que merece atenção: fora da referência, tendência, o que perguntar ao médico"],"blocos":[{"t":"texto","titulo":"","texto":""},{"t":"tabela","titulo":"","colunas":[],"linhas":[[]]},{"t":"grafico","titulo":"","pagina":1,"recorte":[x,y,largura,altura],"descricao":""},{"t":"imagem","titulo":"","pagina":1,"recorte":[0,0,1,1],"descricao":""}]}
Regras: "paciente" é Rafael se o nome for Rafael/Rafa ou "RN de Amanda"/"recém-nascido de Amanda" (é o Rafael bebê), Tulio se for Tulio/Túlio, Outro se for outra pessoa, vazio se o nome não aparece. "blocos" traz TUDO o que está escrito, na ordem do papel (tabelas com unidades e valores de referência). "pagina" começa em 1; "recorte" são frações de 0 a 1 da página. Não invente nada; o que estiver ilegível vira "[ilegível]". Datas em AAAA-MM-DD.`;

const PROMPT_TXT = PROMPT.replace('Estas são as páginas de um exame médico', 'Abaixo está o TEXTO (lido por OCR ou do PDF) de um exame médico').replace('"pagina" começa em 1; "recorte" são frações de 0 a 1 da página.', 'Não há imagens: não use blocos "grafico" nem "imagem"; tabelas viram bloco "tabela" (reconstrua colunas e linhas a partir do texto).');

/* Regras de nome e categoria; recebem as categorias e os nomes que já existem para manter tudo padronizado. */
const REGRAS = `Regras de padronização (siga SEMPRE):
- "titulo" é o nome padrão do exame, sem data, sem laboratório, sem nome do paciente, em português, no singular, com a primeira letra maiúscula (ex.: "Hemograma completo", "Gasometria arterial", "Ultrassonografia do crânio (transfontanela)"). Quando a amostra ou o material diferenciar, coloque entre parênteses (ex.: "Bilirrubina (soro)"). O mesmo exame tem SEMPRE o mesmo nome, mesmo quando muda o laboratório, a data ou a forma de escrever no papel. Se o documento reúne vários exames diferentes, use o nome do tipo de avaliação (ex.: "Avaliação cardiológica").`;
const lista = (a, max, tam) => (Array.isArray(a) ? a : []).map(x => String(x || '').trim().slice(0, tam)).filter(Boolean).slice(0, max);
const montaExtra = (b) => {
  const tipos = lista(b.tipos, 80, 40), nomes = lista(b.nomes, 150, 90);
  return '\n\n' + REGRAS + (tipos.length ? `\n- Categorias ("tipo") que já existem: ${tipos.join('; ')}. Se o exame se encaixa em uma delas, use exatamente o mesmo texto. Se for diferente de todas, crie uma categoria nova, curta, no mesmo estilo (ela será adicionada à lista).` : '') + (nomes.length ? `\n- Nomes de exame já usados: ${nomes.join('; ')}. Se este é o mesmo exame de algum deles, use exatamente o mesmo nome; só crie um nome novo se for um exame diferente.` : '');
};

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
    let out, uso = null, modelo = null;
    if (oa) {   // GPT: modelo pequeno por padrão (EXAMES_MODEL troca)
      const content = texto ? [{ type: 'text', text: PROMPT_TXT + montaExtra(b) + '\n\n' + texto }] : [...imgs.map(m => ({ type: 'image_url', image_url: { url: `data:${m[1]};base64,${m[2]}`, detail: 'high' } })), { type: 'text', text: PROMPT + montaExtra(b) }];
      const r = await fetch('https://api.openai.com/v1/chat/completions', { method: 'POST', headers: { Authorization: 'Bearer ' + oa, 'content-type': 'application/json' }, body: JSON.stringify({ model: process.env.EXAMES_MODEL || 'gpt-4o-mini', messages: [{ role: 'user', content }], response_format: { type: 'json_object' } }) });
      const j = await r.json(); if (!r.ok) return res.status(502).json({ error: (j.error && j.error.message) || 'falha na IA' });
      out = (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || ''; uso = j.usage ? { input_tokens: j.usage.prompt_tokens, output_tokens: j.usage.completion_tokens } : null; modelo = j.model;
    } else {    // Claude
      const content = texto ? [{ type: 'text', text: PROMPT_TXT + montaExtra(b) + '\n\n' + texto }] : [...imgs.map(m => ({ type: 'image', source: { type: 'base64', media_type: m[1], data: m[2] } })), { type: 'text', text: PROMPT + montaExtra(b) }];
      const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'x-api-key': an, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' }, body: JSON.stringify({ model: process.env.EXAMES_MODEL || (texto ? 'claude-haiku-5-5' : 'claude-sonnet-5-5'), max_tokens: 16000, messages: [{ role: 'user', content }] }) });
      const j = await r.json(); if (!r.ok) return res.status(502).json({ error: (j.error && j.error.message) || 'falha na IA' });
      out = (j.content || []).map(c => c.text || '').join(''); uso = j.usage || null; modelo = j.model;
      if (j.stop_reason === 'max_tokens') return res.status(502).json({ error: 'resposta cortada (exame muito longo)' });
    }
    res.json({ texto: out, usage: uso, model: modelo });
  } catch (e) { res.status(502).json({ error: String(e.message || e) }); }
};
