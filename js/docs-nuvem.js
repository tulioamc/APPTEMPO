/* Documentos na nuvem (V3.03.100): cópia leve dos PDFs/JPGs ligados em Despesas e Reembolsos, para abrir pelo celular.
   O app do Mac manda o arquivo (já ≤ 1 MB, o menor entre PDF e JPG) e este módulo guarda no bucket privado "docs".
   No celular, tocar no link do iCloud pede um link temporário desse bucket. */
const DOCS_RE = /((?:~|\/)[^·\n]*?com~apple~CloudDocs\/[^·\n]*?\.(?:pdf|png|jpe?g|heic))/gi;
const docsCli = () => db.adapter && db.adapter.client;
const docsKey = (p) => String(p || '').normalize('NFC').split('com~apple~CloudDocs/')[1] || String(p || '').split('/').pop();
function docsObjeto(uid, path, ext) {
  const k = docsKey(path).replace(/\.[^./]+$/, '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9._\/-]+/g, '_');
  let h = 0; for (const c of String(path).normalize('NFC')) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `${uid}/${k}-${h.toString(36)}.${ext}`;
}
/* Todos os caminhos do iCloud citados nas Anotações de despesas e nos Arquivos de reembolsos. */
function docsCaminhos() {
  const set = new Set();
  const add = (s) => { for (const m of String(s || '').matchAll(DOCS_RE)) set.add(m[1].normalize('NFC')); };
  (db.all('tempo_expenses') || []).forEach(r => add(r.note));
  (db.all('tempo_reimb_rows') || []).forEach(r => (Array.isArray(r.files) ? r.files : []).forEach(f => add(f && f.path)));
  return [...set];
}
const docsMac = () => typeof isMacApp === 'function' && isMacApp();
let DOCS_FEITOS = null, DOCS_OCUP = false;
async function docsSync() {
  const cli = docsCli(); if (!docsMac() || !cli || DOCS_OCUP) return;
  DOCS_OCUP = true;
  try {
    if (!DOCS_FEITOS) { const { data, error } = await cli.from('tempo_docs').select('path'); if (error) return; DOCS_FEITOS = new Set((data || []).map(x => String(x.path).normalize('NFC'))); }
    const falta = docsCaminhos().filter(p => !DOCS_FEITOS.has(p) && !DOCS_TENTOU.has(p)).slice(0, 8);
    falta.forEach(p => DOCS_TENTOU.add(p));
    if (falta.length) window.webkit.messageHandlers.tempo.postMessage({ type: 'docsPedir', paths: falta });
  } catch (e) { console.warn('docsSync', e); } finally { DOCS_OCUP = false; }
}
const DOCS_TENTOU = new Set();
/* O Mac devolveu o arquivo (base64, já leve). Guarda no bucket e registra o caminho. */
async function docsRecebido(path, ext, b64) {
  const cli = docsCli(); if (!cli || !b64) return;
  try {
    const { data: u } = await cli.auth.getUser(); const uid = u && u.user && u.user.id; if (!uid) return;
    const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    const obj = docsObjeto(uid, path, ext);
    const { error } = await cli.storage.from('docs').upload(obj, bin, { upsert: true, contentType: ext === 'pdf' ? 'application/pdf' : 'image/jpeg' });
    if (error) throw error;
    const p = String(path).normalize('NFC');
    await cli.from('tempo_docs').upsert({ path: p, obj, bytes: bin.length, ext }, { onConflict: 'path' });
    if (DOCS_FEITOS) DOCS_FEITOS.add(p);
    setTimeout(docsSync, 800);   // próximo lote
  } catch (e) { console.warn('docsRecebido', e); }
}
/* Celular/navegador: abre a cópia da nuvem (link temporário de 1 hora). */
async function docsAbrir(path) {
  const cli = docsCli(); if (!cli) return false;
  const w = window.open('', '_blank');   // abre já, antes do await, para o iPhone não bloquear
  try {
    const { data, error } = await cli.from('tempo_docs').select('obj').eq('path', String(path).normalize('NFC')).maybeSingle();
    if (error || !data) { if (w) w.close(); return false; }
    const { data: s, error: e2 } = await cli.storage.from('docs').createSignedUrl(data.obj, 3600);
    if (e2 || !s) { if (w) w.close(); return false; }
    if (w) w.location.href = s.signedUrl; else location.href = s.signedUrl;
    return true;
  } catch (e) { if (w) w.close(); return false; }
}
if (window.TempoBridge) window.TempoBridge.docPronto = (path, ext, b64) => docsRecebido(path, ext, b64);
if (typeof setTimeout === 'function' && typeof window !== 'undefined') {
  setTimeout(() => { try { docsSync(); } catch (e) { /* segue */ } }, 20000);
  setInterval(() => { try { docsSync(); } catch (e) { /* segue */ } }, 300000);
}
