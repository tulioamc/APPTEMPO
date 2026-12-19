// Metas de Rafa ↔ Google Doc "RAFA - Terapias, Escola e Médicos", aba "METAS 2026" (V3.05.05).
// GET ?start=1  (token do app): devolve a URL para autorizar o Google Docs (uma vez).
// GET           (token do app): situação da conexão.
// POST          (token do app, ou x-sync-secret / CRON_SECRET da tarefa da noite): sincroniza nas duas vias.
//   1) app → doc: o que o app marcou como pendente (nd, docAntes, doc_apagar) é escrito sob a meta e o chip de nota acompanha;
//   2) doc → app: relê a aba e traz entradas novas ou editadas (doc:true) e o chip de nota que mudou no doc.
const crypto = require('crypto');
const { userFromRequest, rest, gmailAccessToken } = require('../../lib/tempo-server');
const R = require('../../lib/rafa-doc');

const ABA = 't.ornf4r6zatum';
const hojeRecife = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);

async function gdoc(token, path, opts = {}) {
  const r = await fetch('https://docs.googleapis.com/v1/documents/' + path, { ...opts, headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', ...(opts.headers || {}) } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error((j.error && j.error.message) || 'google docs ' + r.status); e.status = r.status; throw e; }
  return j;
}
const lerDoc = (token, id) => gdoc(token, encodeURIComponent(id) + '?includeTabsContent=true');
const lerMetas = async (uid) => { const x = await rest(`tempo_settings?key=eq.rafaMetas&user_id=eq.${uid}&select=id,value`); return x && x[0]; };

async function sincroniza(integ) {
  const uid = integ.user_id; const token = await gmailAccessToken(integ.refresh_token);
  const linha = await lerMetas(uid); if (!linha || !linha.value || !linha.value.doc_id) return { pulado: 'sem metas ou sem doc' };
  const docId = linha.value.doc_id;
  // 1) app → doc
  let doc = await lerDoc(token, docId); let tab = R.achaAba(doc.tabs, ABA); if (!tab) throw new Error('aba METAS 2026 não encontrada no doc');
  let paras = R.paragrafos(tab); let trs = R.trechos(paras, linha.value.metas || []); const opcoes = R.opcoesChips(tab);
  const ops = []; const semTrecho = [];
  (linha.value.metas || []).forEach(m => {
    const pend = (m.registros || []).some(r => r.nd) || (m.notas || []).some(n => n.nd) || (m.doc_apagar || []).length;
    if (!pend) return;
    if (!trs[m.id]) { semTrecho.push(m.titulo); return; }
    ops.push(...R.pendencias(m, paras, trs[m.id], R.entradas(paras, trs[m.id]), opcoes).ops);
  });
  const reqs = R.pedidos(ops, ABA);
  if (reqs.length) {
    await gdoc(token, encodeURIComponent(docId) + ':batchUpdate', { method: 'POST', body: JSON.stringify({ requests: reqs, writeControl: { requiredRevisionId: doc.revisionId } }) });
    doc = await lerDoc(token, docId); tab = R.achaAba(doc.tabs, ABA); paras = R.paragrafos(tab);
  }
  // 2) doc → app, sobre o banco relido agora (o app pode ter gravado no meio)
  const fresca = await lerMetas(uid); const v = fresca.value; const hoje = hojeRecife();
  trs = R.trechos(paras, v.metas || []);
  let importados = 0, mudou = ops.length > 0;
  (v.metas || []).forEach(m => {
    R.marcaEnviado(m, ops);
    const tr = trs[m.id]; if (!tr) return;
    const r = R.importa(m, R.entradas(paras, tr), R.textoTrecho(paras, tr), R.chipDe(paras, tr), hoje);
    if (!r.mudou) return;
    importados += Math.max(0, r.registros.length - (m.registros || []).length) + Math.max(0, r.notas.length - (m.notas || []).length);
    m.registros = r.registros; m.notas = r.notas; m.doc_chip = r.doc_chip; mudou = true;
  });
  v.doc_sync = { em: new Date().toISOString(), escritas: ops.filter(o => o.tipo !== 'perdida').length, importados, sem_trecho: semTrecho };
  await rest(`tempo_settings?id=eq.${fresca.id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ value: v, updated_at: new Date().toISOString() }) });
  await rest(`tempo_integrations?id=eq.${integ.id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ last_sync_at: new Date().toISOString() }) });
  return { ...v.doc_sync, mudou };
}

module.exports = async (req, res) => {
  const agendado = (process.env.CRON_SECRET && req.headers.authorization === 'Bearer ' + process.env.CRON_SECRET) || (process.env.SYNC_SECRET && req.headers['x-sync-secret'] === process.env.SYNC_SECRET);
  const user = agendado ? null : await userFromRequest(req);
  if (!agendado && !user) return res.status(401).json({ error: 'entre na sua conta' });
  try {
    if (req.method === 'GET' && req.query && req.query.start) {
      const state = crypto.randomBytes(24).toString('hex');
      await rest('tempo_integrations?on_conflict=user_id,provider', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ user_id: user.id, provider: 'gdocs', oauth_state: state }) });
      const params = new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID, redirect_uri: 'https://apptempo-abon.vercel.app/api/gmail/callback', response_type: 'code',
        scope: 'openid email https://www.googleapis.com/auth/documents', access_type: 'offline', prompt: 'consent select_account', state,
      });
      return res.json({ url: 'https://accounts.google.com/o/oauth2/v2/auth?' + params.toString() });
    }
    const filtro = user ? `&user_id=eq.${user.id}` : '';
    const integs = ((await rest(`tempo_integrations?provider=eq.gdocs${filtro}&select=id,user_id,account_email,last_sync_at,refresh_token`)) || []).filter(i => i.refresh_token);
    if (req.method === 'GET') return res.json({ conectado: integs.length > 0, conta: integs[0] ? integs[0].account_email : null, ultimo: integs[0] ? integs[0].last_sync_at : null });
    if (req.method !== 'POST') return res.status(405).end();
    if (!integs.length) return res.json({ conectado: false });
    const out = [];
    for (const i of integs) {
      try { out.push({ conta: i.account_email, ...(await sincroniza(i)) }); }
      catch (e) {
        console.error('rafa/doc sync', e.status || '', e.message);
        out.push({ conta: i.account_email, erro: e.status === 403 ? 'sem-permissao' : e.status === 400 ? 'doc-mudou' : e.message, detalhe: e.message, status: e.status || null });
      }
    }
    res.json({ conectado: true, contas: out });
  } catch (e) { console.error('rafa/doc', e.message); res.status(500).json({ error: e.message }); }
};
