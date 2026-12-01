/* GRUPO "tempo" DO WHATSAPP (1/12)
   Tudo o que você joga no grupo "tempo" o app lê (OCR no Mac) e liga ao lugar certo, junto da leitura habitual do zap.
   Hoje: PROTOCOLO DE REEMBOLSO (print "Solicitação recebida" ou "Histórico") → acha a linha do mês pelo valor, põe o número
   da solicitação (SR) e o protocolo na Anotação, marca o Requerimento como Feito (ou Refeito) e deixa o link do print.
   O Mac guarda o print em _RAFAEL/_Terapias/<Ano_Mes>/protocolo. Se o leitor não entende o que chegou, pergunta à API (chave dos Ajustes). */

const tempoBR = (s) => { s = String(s || '').trim(); if (!s) return null; const n = Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s); return Number.isFinite(n) ? n : null; };

/* Protocolos que o texto do print traz: [{ sr, valor, protocolo }] (o Histórico traz vários). */
function tempoProtocolos(texto) {
  const t = String(texto || '');
  const out = [];
  t.split(/(?=\bSR\s*\d{10})/i).forEach(bloco => {
    const sr = (bloco.match(/^SR\s*(\d{10})/i) || [])[1]; if (!sr) return;
    const v = (bloco.match(/Valor apresentado:?\s*R\$\s*([\d.]+,\d{2}|\d+[.,]\d{2})/i) || [])[1];
    if (v) out.push({ sr, valor: tempoBR(v), protocolo: null });
  });
  if (out.length) return out;
  const sr = (t.match(/Solicita[çc][aã]o\D{0,15}(\d{10})/i) || [])[1];
  if (!sr) return [];
  const protocolo = (t.match(/Protocolo\D{0,6}(\d{16,24})/i) || [])[1] || null;
  const v = (t.match(/Valor\s*\(R\$\)\D{0,6}([\d.]+,\d{2})/i) || [])[1];
  return [{ sr, valor: tempoBR(v), protocolo }];
}

/* A API entende o que o leitor de texto não entendeu. Devolve { protocolos: [...] } ou { outro: 'resumo' }. */
async function tempoPelaAPI(texto) {
  const key = db.setting('anthropicKey', ''); if (!key) throw new Error('sem chave');
  const sistema = 'Você lê o texto (OCR) de um print que um pai mandou no grupo "tempo" do WhatsApp para o app Tempo. Se for protocolo/solicitação de reembolso de plano de saúde, responda SÓ JSON: {"protocolos":[{"sr":"número da solicitação (10 dígitos)","protocolo":"número do protocolo ou null","valor":número,"beneficiario":"nome ou null"}]}. Se for outra coisa, responda SÓ {"outro":"o que é, em uma frase"}.';
  const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
    body: JSON.stringify({ model: 'claude-sonnet-5-5', max_tokens: 600, system: sistema, messages: [{ role: 'user', content: String(texto || '').slice(0, 6000) }] }) });
  const j = await r.json(); if (!r.ok) throw new Error(j?.error?.message || 'erro da API');
  const m = (j.content || []).map(c => c.text || '').join('').match(/\{[\s\S]*\}/); if (!m) throw new Error('resposta sem JSON');
  return JSON.parse(m[0]);
}

/* Texto padrão que o app escreve na Anotação (sempre o mesmo formato; ninguém escreve à mão): "SR 3178119956 · Protocolo 0062… · Pedido 01/12". */
const tempoNotaPadrao = (p, dia) => `SR ${p.sr}${p.protocolo ? ` · Protocolo ${p.protocolo}` : ''}${dia ? ` · Pedido ${String(dia).slice(8, 10)}/${String(dia).slice(5, 7)}` : ''}`;
/* Liga um protocolo à linha do mês. Devolve { ok, nome } ou { ok: false, motivo }. */
function tempoLigar(p, ym, arquivo, dia) {
  const sr = String(p.sr);
  const doMes = db.all('tempo_reimb_rows').filter(r => r.month === ym);
  const jaTem = doMes.find(r => String(r.note || '').includes(sr));
  const iguais = doMes.filter(r => nfseIgual(r.amount ?? r.suggested_amount, p.valor));
  const row = jaTem || (iguais.length === 1 ? iguais[0] : iguais.find(r => !/\b\d{10}\b/.test(String(r.note || ''))) || null);
  if (!row) return { ok: false, motivo: iguais.length > 1 ? `há mais de uma linha com ${fmtMoney(p.valor)} em ${rbLabel(ym)}` : `não achei linha de ${rbLabel(ym)} com ${p.valor ? fmtMoney(p.valor) : 'esse valor'}` };
  // Refeito: o mês anterior do mesmo nome foi negado/pago a menos, sem reembolso, e é o mesmo valor
  const prev = db.all('tempo_reimb_rows').find(r => r.month === rbAddMonth(ym, -1) && r.name === row.name);
  let status = 'Feito';
  if (prev && !prev.refunded_on && nfseIgual(prev.amount, row.amount ?? p.valor)) {
    if (/negad/i.test(prev.note || '')) status = 'Refeito (Negado da primeira vez)';
    else if (/parcial|pagaram menos|autorizou só/i.test(prev.note || '')) status = 'Refeito - Pagaram Menos na primeira';
  }
  const atual = rbName('reimb_req', row.req_id);
  const upd = {};
  const rotulo = tempoNotaPadrao(p, dia);
  const nota = String(row.note || '').trim();
  // tira do texto qualquer versão antiga deste mesmo protocolo (ex.: escrita à mão) e põe o padrão no fim
  const resto = nota.split(' · ').filter(x => x && !x.includes(sr) && !/^Protocolo \d|^protocolo \d|^Pedido \d|em análise|solicitada em/i.test(x)).join(' · ');
  const novaNota = [resto, rotulo].filter(Boolean).join(' · ');
  if (novaNota !== nota) upd.note = novaNota;
  if (!/^Refeito/.test(atual)) { const id = rbStatusId('reimb_req', status); if (id) upd.req_id = id; }
  if (!row.req_on) upd.req_on = dia;
  if (!row.amount && p.valor) { upd.amount = p.valor; upd.suggested_amount = null; }
  if (Object.keys(upd).length) db.update('tempo_reimb_rows', row.id, upd, true);
  if (arquivo) {
    const fs = Array.isArray(row.files) ? row.files : []; const nfc = (x) => String(x || '').normalize('NFC');
    if (!fs.some(f => nfc(f.path) === nfc(arquivo))) db.update('tempo_reimb_rows', row.id, { files: [...fs, { tipo: 'protocolo', path: nfc(arquivo) }] }, true);
  }
  return { ok: true, nome: row.name, status };
}

/* Item do Mac: { id, contato: 'tempo', tipo: 'tempo', texto, data, arquivo }. */
function tempoReport(it) {
  const ym = nfseJanelaMes(it.data); if (!ym) return;
  const aviso = (key, title, body) => addNotice({ kind: 'reembolso', key, title, body, entity: 'reimb', data: {} });
  const lista = tempoProtocolos(it.texto);
  const aplicar = (ps) => ps.forEach(p => {
    const key = 'proto:' + p.sr;
    const r = tempoLigar(p, ym, it.arquivo, it.data);
    if (r.ok) aviso(key, `Protocolo SR ${p.sr} ligado a ${r.nome} (${p.valor ? fmtMoney(p.valor) : 'valor?'})`, `Requerimento: ${r.status}.${p.protocolo ? ` Protocolo ${p.protocolo}.` : ''} Os números estão na Anotação e o print foi guardado na pasta "protocolo".`);
    else aviso(key, `Protocolo SR ${p.sr}: não consegui ligar`, `${r.motivo[0].toUpperCase() + r.motivo.slice(1)}. Confira em Reembolsos.`);
  });
  if (lista.length) { aplicar(lista); return; }
  // o leitor não entendeu: pergunta à API
  tempoPelaAPI(it.texto).then(res => {
    if (Array.isArray(res.protocolos) && res.protocolos.length) { aplicar(res.protocolos.map(p => ({ sr: String(p.sr).replace(/\D/g, ''), valor: Number(p.valor) || null, protocolo: p.protocolo ? String(p.protocolo).replace(/\D/g, '') : null })).filter(p => p.sr.length === 10)); db.emit(); }
    else aviso('tempo:' + it.id, 'Grupo "tempo": não sei o que fazer com isto', `${res.outro || 'Conteúdo não reconhecido'}. Ainda não tenho rotina para esse tipo de coisa.`);
  }).catch(e => { aviso('tempo:' + it.id, 'Grupo "tempo": não consegui ler o que chegou', e.message === 'sem chave' ? 'Não é um protocolo que eu conheça e não há chave da API nos Ajustes para eu tentar entender.' : `A API não respondeu (${e.message}).`); db.emit(); });
}
