// Lê os OFX da Nubank no Gmail e grava as movimentações em tempo_bank_txns.
// Chamado pelo botão do app (com token do usuário) ou pela tarefa agendada (com x-sync-secret).
const {
  userFromRequest, rest, parseOfx, classify, gmailAccessToken, gmail, collectOfx,
} = require('../../lib/tempo-server');
const { lerLinhasPdf, parseFaturaLinhas, semDuplicados } = require('../../lib/fatura-pdf');
const { parseFaturaNubank, parseNibo, parseHubFenix, juntarLinks, urlEmail, parsePagamentoNubank, casarFaturaCartao, aplicarPagamentos, COBRANCAS, parseCobranca, escolherDespesa } = require('../../lib/email-links');

// ---------- avisos "Você recebeu uma transferência pelo Pix" (chegam na hora, antes do extrato) ----------
const shiftDay = (ymd, n) => { const d = new Date(ymd + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const b64 = (s) => Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
function bodyText(part) {
  if (!part) return '';
  if (part.mimeType === 'text/plain' && part.body && part.body.data) return b64(part.body.data);
  for (const p of part.parts || []) { const t = bodyText(p); if (t) return t; }
  if (part.mimeType === 'text/html' && part.body && part.body.data) return b64(part.body.data).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  return '';
}
function parsePix(msg) {
  const text = bodyText(msg.payload);
  const valor = (text.match(/Valor recebido[\s\S]{0,80}?R\$\s*([\d.]+,\d{2})/i) || [])[1];
  if (!valor) return null;
  const who = ((text.match(/transfer[êe]ncia pelo Pix de\s+(.+?)\s+e o valor/i) || [])[1] || 'Pix recebido').trim();
  return {
    amount: Number(valor.replace(/\./g, '').replace(',', '.')),
    who,
    posted: new Date(Number(msg.internalDate)).toLocaleDateString('en-CA', { timeZone: 'America/Recife' }),
    entity: /Nu Empresas/i.test(text) ? 'pj' : 'pf',
  };
}
// Acha a linha do extrato (ou o aviso, se o extrato ainda não chegou) que corresponde a um Pix.
const sameName = (memo, who) => !who || String(memo || '').toUpperCase().includes(who.toUpperCase().split(' ')[0]);
async function findPixRow(userId, p, source) {
  const rows = await rest(`tempo_bank_txns?user_id=eq.${userId}&entity=eq.${p.entity}&amount=eq.${p.amount}&flow=eq.in&source=eq.${source}&posted_on=gte.${shiftDay(p.posted, -3)}&posted_on=lte.${shiftDay(p.posted, 3)}&select=id,fitid,memo,counterpart,account_tail,posted_on,scope`);
  return (rows || []).find(r => sameName(r.memo, p.who)) || null;
}

// ---------- fatura do cartão em PDF (V3.04.46): as compras entram como lançamentos do cartão (conta d660) ----------
function acharPdf(part, out = []) {
  if (part.filename && /\.pdf$/i.test(part.filename) && part.body && part.body.attachmentId) out.push({ attachmentId: part.body.attachmentId, filename: part.filename });
  (part.parts || []).forEach(p => acharPdf(p, out));
  return out;
}
async function lerFaturaPdf(token, userId, msg) {
  const pdf = acharPdf(msg.payload)[0]; if (!pdf) return 0;
  const ja = await rest(`tempo_ofx_arquivos?user_id=eq.${userId}&message_id=eq.${msg.id}&nome=eq.${encodeURIComponent(pdf.filename)}&select=id`);
  if (ja && ja[0]) return 0;   // esta fatura já foi lida
  const att = await gmail(token, `messages/${msg.id}/attachments/${pdf.attachmentId}`);
  const buf = Buffer.from(att.data.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
  const r = parseFaturaLinhas(await lerLinhasPdf(buf));
  let novos = [];
  if (r && r.confere && r.lancamentos.length) {
    const ds = r.lancamentos.map(l => l.posted_on).sort();
    const exist = await rest(`tempo_bank_txns?user_id=eq.${userId}&account_tail=eq.d660&posted_on=gte.${shiftDay(ds[0], -3)}&posted_on=lte.${shiftDay(ds[ds.length - 1], 3)}&select=amount,posted_on`);
    novos = semDuplicados(r.lancamentos, exist || []).map((l, i) => {
      const c = classify({ fitid: `pdf-${msg.id}-${i}`, account_tail: 'd660', posted_on: l.posted_on, amount: l.amount, memo: l.memo });
      return { ...c, user_id: userId, source: 'nubank-pdf', entity: 'pf' };
    });
    if (novos.length) await rest('tempo_bank_txns?on_conflict=user_id,fitid', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify(novos) });
  }
  // marca como lida (com o resumo), para não ler de novo a cada sincronização
  await rest('tempo_ofx_arquivos?on_conflict=user_id,message_id,nome', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
    body: JSON.stringify([{ user_id: userId, message_id: msg.id, nome: pdf.filename, conta: 'cartao-pdf', recebido_em: new Date(Number(msg.internalDate)).toISOString(), conteudo: JSON.stringify({ vencimento: r && r.vencimento, total: r && r.total, lido: r && r.lido, confere: !!(r && r.confere), lancamentos: r ? r.lancamentos.length : 0, novos: novos.length }) }]) });
  return novos.length;
}

// ---------- e-mails que viram vínculo nas despesas (fatura do cartão e DAS/Fênix) ----------
const hdr = (msg, n) => ((msg.payload.headers || []).find(h => h.name.toLowerCase() === n) || {}).value || '';
async function ligarDespesa(userId, month, nomes, urls, due, valor) {
  const rows = await rest(`tempo_expenses?user_id=eq.${userId}&month=eq.${month}&name=in.(${nomes.map(n => '"' + n + '"').join(',')})&select=id,note,due_date,amount`);
  let n = 0;
  for (const r of rows || []) {
    // quando o documento traz o valor de verdade, a nota "Valor estimado pelo Tempo" deixa de valer
    const base = valor > 0 && r.amount == null ? String(r.note || '').replace(/^Valor estimado pelo Tempo[^·]*(· )?/, '').trim() : (r.note || '');
    const nova = juntarLinks(base, urls);
    const patch = {};
    if (nova !== (r.note || '')) patch.note = nova;
    if (due && !r.due_date) patch.due_date = due;
    if (valor > 0 && r.amount == null) { patch.amount = valor; if (due) patch.due_date = due; }
    if (!Object.keys(patch).length) continue;
    await rest(`tempo_expenses?id=eq.${r.id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(patch) });
    n++;
  }
  return n;
}
async function ligarEmails(token, integ) {
  let ligados = 0;
  const conta = integ.account_email || 'tulioamc@gmail.com';
  const nub = await gmail(token, 'messages?maxResults=20&q=' + encodeURIComponent('from:todomundo@nubank.com.br subject:"A fatura do seu cartão Nubank está fechada" newer_than:40d'));
  for (const m of nub.messages || []) {
    const msg = await gmail(token, 'messages/' + m.id + '?format=full');
    if (!/est[áa] fechada/i.test(hdr(msg, 'subject'))) continue;
    const f = parseFaturaNubank(bodyText(msg.payload), Number(msg.internalDate));
    if (f) ligados += await ligarDespesa(integ.user_id, f.month, ['Cartão Nubank'], [urlEmail(msg.threadId, conta)], f.due);
    try { await lerFaturaPdf(token, integ.user_id, msg); } catch (e) { console.warn('fatura pdf', e.message); }   // extra: se falhar, o resto segue
  }
  const nibo = await gmail(token, 'messages?maxResults=20&q=' + encodeURIComponent('from:obrigacoes@nibo.com.br subject:"Novos documentos" newer_than:40d'));
  for (const m of nibo.messages || []) {
    const msg = await gmail(token, 'messages/' + m.id + '?format=full');
    const d = parseNibo(bodyText(msg.payload));
    if (d) ligados += await ligarDespesa(integ.user_id, d.month, ['Imposto Simples', 'Fenix'], [d.link, urlEmail(msg.threadId, conta)], d.due);
  }
  // desde 12/2026 o DAS chega pelo sistema próprio da Fênix (Hub Fênix), não mais pelo Nibo; liga só ao imposto e preenche o valor
  const hub = await gmail(token, 'messages?maxResults=20&q=' + encodeURIComponent('from:fenixconsultoria.adm.br "SIMPLES NACIONAL" newer_than:40d'));
  for (const m of hub.messages || []) {
    const msg = await gmail(token, 'messages/' + m.id + '?format=full');
    const d = parseHubFenix(bodyText(msg.payload));
    if (d) ligados += await ligarDespesa(integ.user_id, d.month, ['Imposto Simples'], [d.link, urlEmail(msg.threadId, conta)], d.due, d.valor);
  }
  ligados += await ligarPagamentos(token, integ);
  ligados += await ligarCobrancas(token, integ, conta);
  return ligados;
}

/* pagamentos da fatura (inclusive parciais): soma no valor de 'Cartão Nubank' e explica na note */
async function ligarPagamentos(token, integ) {
  const lista = await gmail(token, 'messages?maxResults=30&q=' + encodeURIComponent('from:todomundo@nubank.com.br subject:"Pagamento de fatura realizado" newer_than:60d'));
  if (!(lista.messages || []).length) return 0;
  const cartao = await rest(`tempo_expenses?user_id=eq.${integ.user_id}&name=in.("Cartão Nubank")&select=id,note,amount,due_date`);
  const porDespesa = new Map();
  for (const m of lista.messages) {
    const msg = await gmail(token, 'messages/' + m.id + '?format=full');
    if (!/pagamento de fatura realizado/i.test(hdr(msg, 'subject'))) continue;
    const p = parsePagamentoNubank(bodyText(msg.payload), Number(msg.internalDate));
    const d = p && casarFaturaCartao(cartao, p.paidOn);
    if (!d) continue;
    if (!porDespesa.has(d.id)) porDespesa.set(d.id, { d, pags: [] });
    porDespesa.get(d.id).pags.push({ ...p, when: Number(msg.internalDate) });
  }
  let n = 0;
  for (const { d, pags } of porDespesa.values()) {
    pags.sort((a, b) => a.when - b.when);
    const patch = aplicarPagamentos(d, pags);
    if (!patch) continue;
    await rest(`tempo_expenses?id=eq.${d.id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(patch) });
    n++;
  }
  return n;
}

/* Claro, SulAmérica e escola: liga o e-mail da cobrança à despesa de mesmo vencimento (só quando é inequívoco) */
async function ligarCobrancas(token, integ, conta) {
  let n = 0;
  for (const cfg of COBRANCAS) {
    const lista = await gmail(token, 'messages?maxResults=20&q=' + encodeURIComponent(`from:${cfg.de} newer_than:40d`));
    for (const m of lista.messages || []) {
      const msg = await gmail(token, 'messages/' + m.id + '?format=full');
      const due = parseCobranca(cfg, hdr(msg, 'subject'), (msg.snippet || '') + ' ' + bodyText(msg.payload));
      if (!due) continue;
      const nomes = cfg.nomes.map(x => '"' + x + '"').join(',');
      const rows = await rest(`tempo_expenses?user_id=eq.${integ.user_id}&month=eq.${due.slice(0, 7)}&name=in.(${nomes})&select=id,name,note,due_date`);
      const r = escolherDespesa(cfg, rows, due);
      if (!r) continue;
      const nova = juntarLinks(r.note, [urlEmail(msg.threadId, conta)]);
      if (nova === (r.note || '')) continue;
      await rest(`tempo_expenses?id=eq.${r.id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ note: nova }) });
      n++;
    }
  }
  return n;
}

async function syncOne(integ) {
  /* trava contra repetição: se já sincronizou há menos de 5 min (outro aparelho, o agendamento ou um clique repetido), não faz de novo.
     Marca o início logo de cara, assim duas chamadas ao mesmo tempo não rodam juntas. Evita sobrecarregar o banco. */
  const ult = integ.last_sync_at ? new Date(integ.last_sync_at).getTime() : 0;
  if (Date.now() - ult < 5 * 60e3) return { conta: integ.account_email, pulado: 'sincronizou há menos de 5 minutos', mensagens: 0, pix_lidos: 0, transacoes_lidas: 0 };
  await rest(`tempo_integrations?id=eq.${integ.id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ last_sync_at: new Date().toISOString() }) });
  const token = await gmailAccessToken(integ.refresh_token);
  const since = integ.last_message_date
    ? new Date(new Date(integ.last_message_date).getTime() - 3 * 864e5)
    : new Date(Date.now() - 60 * 864e5);
  // a Nubank manda do mesmo remetente; o FITID evita duplicar se houver sobreposição
  const q = `from:todomundo@nubank.com.br filename:ofx after:${Math.floor(since.getTime() / 1000)}`;
  const list = await gmail(token, 'messages?maxResults=100&q=' + encodeURIComponent(q));

  // avisos de Pix recebido: entram já, como "novo", e o extrato depois só confirma
  // cursor próprio dos avisos: só lê o que chegou depois da última leitura (um aviso apagado não volta)
  const pixSince = integ.last_pix_date ? new Date(integ.last_pix_date) : new Date(Date.now() - 60 * 864e5);
  const qPix = `from:todomundo@nubank.com.br subject:"transferência pelo Pix" after:${Math.floor(pixSince.getTime() / 1000) - 86400}`;
  const pixList = await gmail(token, 'messages?maxResults=100&q=' + encodeURIComponent(qPix));
  let pixLidos = 0;
  let newestPix = integ.last_pix_date;
  for (const m of pixList.messages || []) {
    const msg = await gmail(token, 'messages/' + m.id + '?format=full');
    const when = Number(msg.internalDate);
    if (when <= pixSince.getTime()) continue;
    if (!newestPix || when > new Date(newestPix).getTime()) newestPix = new Date(when).toISOString();
    const p = parsePix(msg);
    if (!p) continue;
    // se o extrato já trouxe esse Pix, não cria aviso duplicado
    if (await findPixRow(integ.user_id, p, 'nubank')) continue;
    await rest('tempo_bank_txns?on_conflict=user_id,fitid', {
      method: 'POST',
      headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
      body: JSON.stringify([{
        user_id: integ.user_id, fitid: 'pix-' + m.id, source: 'nubank-pix', entity: p.entity,
        posted_on: p.posted, amount: p.amount, flow: 'in', scope: 'externa',
        memo: 'Transferência recebida pelo Pix - ' + p.who, counterpart: p.who, counterpart_doc: null, account_tail: '', category: null,
      }]),
    });
    pixLidos++;
  }

  let lidas = 0;
  let newest = integ.last_message_date;
  for (const m of list.messages || []) {
    const msg = await gmail(token, 'messages/' + m.id + '?format=full');
    const date = new Date(Number(msg.internalDate));
    const subject = ((msg.payload.headers || []).find(h => h.name.toLowerCase() === 'subject') || {}).value || '';
    const entity = /Nu Empresas/i.test(subject) ? 'pj' : 'pf';
    for (const a of collectOfx(msg.payload)) {
      const att = await gmail(token, `messages/${m.id}/attachments/${a.attachmentId}`);
      const text = Buffer.from(att.data.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
      /* guarda uma cópia do arquivo OFX no banco (tabela tempo_ofx_arquivos): dá para reler tudo depois, mesmo se o e-mail for apagado */
      try {
        await rest('tempo_ofx_arquivos?on_conflict=user_id,message_id,nome', {
          method: 'POST',
          headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
          body: JSON.stringify([{ user_id: integ.user_id, message_id: m.id, nome: a.filename || '', conta: entity, recebido_em: date.toISOString(), conteudo: text }]),
        });
      } catch (e) { /* a cópia é extra: se falhar, a leitura segue */ }
      // o cartão é pessoal (PF), mesmo que o e-mail venha com o nome da empresa
      let rows = parseOfx(text).map((t) => { const r = classify(t); const ent = /d660$/.test(r.account_tail || '') ? 'pf' : entity; return { ...r, user_id: integ.user_id, source: 'nubank', entity: ent }; });
      lidas += rows.length;
      /* só processa o que ainda não está no banco: uma consulta por lote em vez de uma por lançamento (antes eram milhares de leituras a cada sincronização) */
      const ids = rows.map(r => r.fitid).filter(Boolean);
      if (ids.length) {
        const ja = new Set();
        for (let i = 0; i < ids.length; i += 150) {
          const lote = ids.slice(i, i + 150).map(f => '"' + String(f).replace(/"/g, '') + '"').join(',');
          const ex = await rest(`tempo_bank_txns?user_id=eq.${integ.user_id}&fitid=in.(${encodeURIComponent(lote)})&select=fitid`);
          (ex || []).forEach(x => ja.add(x.fitid));
        }
        rows = rows.filter(r => !r.fitid || !ja.has(r.fitid));
      }
      for (const r of rows) {
        if (r.flow !== 'in') continue;
        const aviso = await findPixRow(integ.user_id, { amount: r.amount, entity: r.entity, posted: r.posted_on, who: r.counterpart }, 'nubank-pix');
        if (!aviso) continue;
        // o extrato confirma o aviso: mantém o que você já revisou e troca pelos dados oficiais
        await rest(`tempo_bank_txns?id=eq.${aviso.id}`, {
          method: 'PATCH',
          headers: { Prefer: 'return=minimal' },
          body: JSON.stringify({ fitid: r.fitid, source: 'nubank', memo: r.memo, counterpart: r.counterpart, account_tail: r.account_tail, posted_on: r.posted_on, scope: r.scope }),
        });
        r.fitid = null; // já está gravado como aviso confirmado
      }
      /* lançamento do cartão que já entrou pela fatura em CSV ou PDF (fitid csv-…/pdf-…): o OFX confirma e fica com o fitid oficial, sem duplicar */
      for (const r of rows) {
        if (!r.fitid || r.flow !== 'out') continue;
        const ja = await rest(`tempo_bank_txns?user_id=eq.${integ.user_id}&source=in.(nubank-csv,nubank-pdf)&account_tail=eq.${encodeURIComponent(r.account_tail || '')}&amount=eq.${r.amount}&posted_on=gte.${shiftDay(r.posted_on, -1)}&posted_on=lte.${shiftDay(r.posted_on, 1)}&select=id&limit=1`);
        if (ja && ja[0]) { await rest(`tempo_bank_txns?id=eq.${ja[0].id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ fitid: r.fitid, source: 'nubank', memo: r.memo, posted_on: r.posted_on }) }); r.fitid = null; }
      }
      const novos = rows.filter(r => r.fitid);
      if (novos.length) {
        await rest('tempo_bank_txns?on_conflict=user_id,fitid', {
          method: 'POST',
          headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
          body: JSON.stringify(novos),
        });
      }
    }
    if (!newest || date > new Date(newest)) newest = date.toISOString();
  }

  await rest(`tempo_integrations?id=eq.${integ.id}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ last_sync_at: new Date().toISOString(), last_message_date: newest, last_pix_date: newestPix }),
  });
  let vinculos = 0;
  try { vinculos = await ligarEmails(token, integ); } catch (e) { /* o vínculo é extra: se falhar, o extrato já foi gravado */ }
  return { vinculos, conta: integ.account_email, mensagens: (list.messages || []).length, pix_lidos: pixLidos, transacoes_lidas: lidas };
}

module.exports = async (req, res) => {
  let integrations;
  // agendamento diário da Vercel (CRON_SECRET) ou chamada com o segredo antigo (SYNC_SECRET)
  const isScheduled = (process.env.CRON_SECRET && req.headers.authorization === 'Bearer ' + process.env.CRON_SECRET) || (process.env.SYNC_SECRET && req.headers['x-sync-secret'] === process.env.SYNC_SECRET);
  if (isScheduled) {
    integrations = await rest('tempo_integrations?provider=eq.gmail&refresh_token=not.is.null&select=*');
  } else {
    const user = await userFromRequest(req);
    if (!user) return res.status(401).json({ error: 'não autorizado' });
    integrations = await rest(`tempo_integrations?provider=eq.gmail&refresh_token=not.is.null&user_id=eq.${user.id}&select=*`);
  }
  const results = [];
  for (const integ of integrations || []) results.push(await syncOne(integ));
  res.json({ results });
};
