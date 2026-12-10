/* =====================================================================
   TEMPO INTELLIGENCE — ANEXOS (V3.04.61)
   Imagem, PDF, vídeo, texto/CSV, planilha (xlsx/xls) e Word (docx) na conversa, pelo clipe, colando (⌘V)
   ou arrastando para a janela. Tudo é preparado AQUI, antes de ir ao servidor:
   - imagem: reduzida para no máximo 1568px e JPEG (o que a IA aproveita) → bloco image;
   - PDF até 2,8 MB → bloco document (a IA lê texto e figuras); maior → texto extraído com pdf.js, ou as
     primeiras páginas como imagem se for escaneado;
   - vídeo: a API não recebe vídeo; vão até 8 quadros espaçados, com o tempo de cada um;
   - texto/CSV/JSON/planilha/Word: vira texto (até 120 mil caracteres).
   O Vercel aceita até ~4,5 MB por envio: iaCabe() tira dos envios as imagens/PDFs de mensagens antigas
   quando passa disso. No histórico salvo, anexos viram só o nome (iaSalvar).
   ===================================================================== */

const IA_ANX_MAX = 8, IA_ANX_TXT = 120000, IA_ANX_PDF = 2.8e6, IA_ANX_ENVIO = 4.0e6;
const IA_ANX_ACCEPT = 'image/*,application/pdf,video/*,.txt,.csv,.tsv,.md,.json,.xml,.html,.ics,.log,.xlsx,.xls,.ods,.docx';
const IA_CDN = { pdf: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js', pdfw: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js',
  xlsx: 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js', docx: 'https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js' };
const IA_TIPO_ROT = { imagem: 'Imagem', pdf: 'PDF', video: 'Vídeo', texto: 'Texto', planilha: 'Planilha', word: 'Word', print: 'Print da tela' };
const IA_TIPO_ICO = { imagem: 'camera', print: 'camera', pdf: 'doc', video: 'video', texto: 'text', planilha: 'table', word: 'doc' };

IA.anexos = IA.anexos || []; IA.anexando = 0;

function iaScript(src) {
  return new Promise((ok, falha) => {
    if (document.querySelector(`script[src="${src}"]`)) { const s = document.querySelector(`script[src="${src}"]`); if (s.dataset.ok) return ok(); s.addEventListener('load', () => ok()); s.addEventListener('error', () => falha(new Error('não carregou'))); return; }
    const s = document.createElement('script'); s.src = src; s.onload = () => { s.dataset.ok = '1'; ok(); }; s.onerror = () => falha(new Error('Não consegui carregar o leitor desse arquivo (sem internet?)')); document.head.appendChild(s);
  });
}
const iaB64 = (dataUrl) => String(dataUrl).slice(String(dataUrl).indexOf(',') + 1);
const iaLerURL = (f) => new Promise((ok, falha) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => falha(r.error); r.readAsDataURL(f); });
function iaCanvasJPEG(fonte, w, h, max, q) {
  const k = Math.min(1, max / Math.max(w, h)); const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(fonte, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', q);
}
const iaImgBloco = (dataUrl) => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: iaB64(dataUrl) } });
const iaTipoDe = (f) => {
  const n = String(f.name || '').toLowerCase(), t = String(f.type || '');
  if (t.startsWith('image/') || /\.(png|jpe?g|gif|webp|heic|bmp)$/.test(n)) return 'imagem';
  if (t === 'application/pdf' || n.endsWith('.pdf')) return 'pdf';
  if (t.startsWith('video/') || /\.(mp4|mov|m4v|webm)$/.test(n)) return 'video';
  if (/\.(xlsx|xls|ods)$/.test(n)) return 'planilha';
  if (n.endsWith('.docx')) return 'word';
  if (t.startsWith('text/') || /\.(txt|csv|tsv|md|json|xml|html|ics|log)$/.test(n) || t === 'application/json') return 'texto';
  return null;
};
const iaCabecalho = (a, extra) => ({ type: 'text', text: `Arquivo anexado: ${a.nome} (${IA_TIPO_ROT[a.tipo]}${extra ? ', ' + extra : ''})` });
const iaTextoBloco = (a, txt, extra) => { const t = String(txt || ''); const corte = t.length > IA_ANX_TXT; return { type: 'text', text: `Arquivo anexado: ${a.nome} (${IA_TIPO_ROT[a.tipo]}${extra ? ', ' + extra : ''}${corte ? ', cortado nos primeiros ' + IA_ANX_TXT.toLocaleString('pt-BR') + ' caracteres' : ''})\n<arquivo>\n${t.slice(0, IA_ANX_TXT)}\n</arquivo>` }; };
const iaTempo = (s) => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

async function iaImagem(f) {
  const url = await iaLerURL(f);
  const img = await new Promise((ok, falha) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => falha(new Error('Não consegui abrir essa imagem')); i.src = url; });
  return { jpg: iaCanvasJPEG(img, img.naturalWidth, img.naturalHeight, 1568, 0.88), thumb: iaCanvasJPEG(img, img.naturalWidth, img.naturalHeight, 120, 0.7) };
}
async function iaVideo(f) {
  const url = URL.createObjectURL(f);
  try {
    const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
    await new Promise((ok, falha) => { v.onloadeddata = ok; v.onerror = () => falha(new Error('Não consegui abrir esse vídeo (formato não suportado?)')); setTimeout(() => falha(new Error('O vídeo demorou demais para abrir')), 20000); });
    const dur = isFinite(v.duration) ? v.duration : 0; const n = dur > 0 ? Math.min(8, Math.max(1, Math.ceil(dur / 2))) : 1;
    const quadros = [];
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? Math.min(dur / 2, 0.1) : (dur * (i + 0.5)) / n;
      await new Promise((ok) => { v.onseeked = ok; v.currentTime = t; setTimeout(ok, 4000); });
      quadros.push({ t, jpg: iaCanvasJPEG(v, v.videoWidth, v.videoHeight, 1024, 0.75) });
    }
    return { dur, quadros, thumb: iaCanvasJPEG(v, v.videoWidth, v.videoHeight, 120, 0.7) };
  } finally { URL.revokeObjectURL(url); }
}
async function iaPdfJs() { await iaScript(IA_CDN.pdf); pdfjsLib.GlobalWorkerOptions.workerSrc = IA_CDN.pdfw; return pdfjsLib; }

/* Transforma um arquivo no anexo pronto: { id, tipo, nome, info, thumb, blocos } */
async function iaPrepara(f) {
  const tipo = iaTipoDe(f); const a = { id: uid(), tipo, nome: f.name || (tipo === 'imagem' ? 'imagem colada' : 'arquivo'), info: '', thumb: '', blocos: [] };
  if (!tipo) throw new Error(`"${a.nome}" não dá para mandar. Vai: imagem, PDF, vídeo, texto/CSV, planilha ou Word.`);
  if (tipo === 'imagem') { const r = await iaImagem(f); a.thumb = r.thumb; a.blocos = [iaCabecalho(a), iaImgBloco(r.jpg)]; return a; }
  if (tipo === 'video') {
    const r = await iaVideo(f); a.thumb = r.thumb; a.info = `${iaTempo(r.dur)} · ${r.quadros.length} quadros`;
    a.blocos = [{ type: 'text', text: `Arquivo anexado: ${a.nome} (vídeo de ${iaTempo(r.dur)}; a IA não recebe vídeo, então seguem ${r.quadros.length} quadros espaçados, sem o som. Cada imagem vem depois do seu tempo.)` }];
    r.quadros.forEach(q => { a.blocos.push({ type: 'text', text: `Quadro em ${iaTempo(q.t)}` }, iaImgBloco(q.jpg)); });
    return a;
  }
  if (tipo === 'pdf') {
    if (f.size <= IA_ANX_PDF) { const url = await iaLerURL(f); a.info = (f.size / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' MB'; a.blocos = [iaCabecalho(a), { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: iaB64(url) }, title: a.nome }]; return a; }
    // PDF grande demais para um envio: manda o texto; se for escaneado (sem texto), as primeiras páginas como imagem
    const lib = await iaPdfJs(); const pdf = await lib.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }).promise;
    let txt = '';
    for (let p = 1; p <= pdf.numPages && txt.length < IA_ANX_TXT; p++) { const c = await (await pdf.getPage(p)).getTextContent(); txt += `\n--- página ${p} ---\n` + c.items.map(i => i.str + (i.hasEOL ? '\n' : ' ')).join(''); }
    if (txt.replace(/--- página \d+ ---|\s/g, '').length > 200) { a.info = `${pdf.numPages} pág. · só o texto`; a.blocos = [iaTextoBloco(a, txt, `${pdf.numPages} páginas, grande demais para ir inteiro: segue só o texto`)]; return a; }
    const n = Math.min(pdf.numPages, 10); a.info = `${n} de ${pdf.numPages} pág. como imagem`; a.blocos = [iaCabecalho(a, `PDF escaneado de ${pdf.numPages} páginas; seguem as ${n} primeiras como imagem`)];
    for (let p = 1; p <= n; p++) { const pg = await pdf.getPage(p); const vp = pg.getViewport({ scale: 1 }); const vp2 = pg.getViewport({ scale: Math.min(2, 1400 / Math.max(vp.width, vp.height)) }); const c = document.createElement('canvas'); c.width = vp2.width; c.height = vp2.height; await pg.render({ canvasContext: c.getContext('2d'), viewport: vp2 }).promise; a.blocos.push({ type: 'text', text: `Página ${p}` }, iaImgBloco(c.toDataURL('image/jpeg', 0.75))); }
    return a;
  }
  if (tipo === 'planilha') {
    await iaScript(IA_CDN.xlsx); const wb = XLSX.read(new Uint8Array(await f.arrayBuffer()), { type: 'array' });
    const txt = wb.SheetNames.map(n => `### Aba "${n}" (CSV)\n` + XLSX.utils.sheet_to_csv(wb.Sheets[n])).join('\n\n');
    a.info = `${wb.SheetNames.length} aba${wb.SheetNames.length > 1 ? 's' : ''}`; a.blocos = [iaTextoBloco(a, txt, a.info)]; return a;
  }
  if (tipo === 'word') { await iaScript(IA_CDN.docx); const r = await mammoth.extractRawText({ arrayBuffer: await f.arrayBuffer() }); a.blocos = [iaTextoBloco(a, r.value)]; return a; }
  a.blocos = [iaTextoBloco(a, await f.text())]; return a;
}

async function iaAnexar(lista) {
  const files = [...(lista || [])]; if (!files.length || IA.busy) return;
  const vagas = IA_ANX_MAX - IA.anexos.length - IA.anexando;
  if (vagas <= 0) { toast(`No máximo ${IA_ANX_MAX} anexos por mensagem`); return; }
  if (files.length > vagas) toast(`Só cabem mais ${vagas}; o resto ficou de fora`);
  const usar = files.slice(0, vagas); IA.anexando += usar.length; IA.erro = ''; iaAtualiza();
  for (const f of usar) {
    try { IA.anexos.push(await iaPrepara(f)); }
    catch (e) { IA.erro = String(e.message || e); }
    finally { IA.anexando--; iaAtualiza(); }
  }
}

/* Faixa de anexos acima da caixa de texto */
function iaAnexosHTML() {
  if (!IA.anexos.length && !IA.anexando) return '';
  const chip = (a) => `<span class="ia-anx" data-tip="${esc(a.nome + (a.info ? ' · ' + a.info : ''))}">${a.thumb ? `<img class="ia-anx-img" src="${a.thumb}" alt="">` : `<span class="ia-anx-img ia-anx-ico">${icon(IA_TIPO_ICO[a.tipo] || 'doc')}</span>`}<span class="ia-anx-n">${esc(a.nome)}</span>${a.info ? `<span class="ia-anx-i">${esc(a.info)}</span>` : ''}<button class="btn icon sm ghost" data-act="ia-anx-tira" data-id="${a.id}" aria-label="Tirar anexo" data-tip="Tirar este anexo">${icon('x')}</button></span>`;
  return `<div class="ia-anexos">${IA.anexos.map(chip).join('')}${IA.anexando ? `<span class="ia-anx"><span class="ia-anx-img ia-anx-ico"><span class="ia-pt"></span></span><span class="ia-anx-n">Preparando ${IA.anexando > 1 ? IA.anexando + ' arquivos' : 'o arquivo'}…</span></span>` : ''}</div>`;
}
const iaClipeHTML = () => `<button class="btn icon" data-act="ia-anx" aria-label="Anexar arquivo" data-tip="Anexar imagem, PDF, vídeo, texto, planilha ou Word. Também dá para colar (⌘V) ou arrastar para cá" ${IA.busy ? 'disabled' : ''}>${icon('clipe')}</button>`;

ACTIONS['ia-anx'] = () => {
  const inp = document.createElement('input'); inp.type = 'file'; inp.multiple = true; inp.accept = IA_ANX_ACCEPT; inp.style.display = 'none';
  inp.addEventListener('change', () => { iaAnexar(inp.files); inp.remove(); }); document.body.appendChild(inp); inp.click();
};
ACTIONS['ia-anx-tira'] = (el) => { IA.anexos = IA.anexos.filter(a => a.id !== el.dataset.id); iaAtualiza(); };

/* colar e arrastar: ouvidos no documento, então valem mesmo depois de a tela redesenhar */
const iaAlvoChat = (el) => el && el.closest && el.closest('.ia-chat, .ia-janela');
const iaTemArquivo = (e) => [...((e.dataTransfer && e.dataTransfer.types) || [])].includes('Files');
document.addEventListener('paste', (e) => {
  if (!iaAlvoChat(e.target)) return;
  const fs = [...((e.clipboardData && e.clipboardData.files) || [])];
  if (!fs.length) return;
  e.preventDefault(); iaAnexar(fs);
});
document.addEventListener('dragover', (e) => { const a = iaAlvoChat(e.target); if (!a || !iaTemArquivo(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; a.classList.add('ia-solta'); });
document.addEventListener('dragleave', (e) => { const a = iaAlvoChat(e.target); if (a && !a.contains(e.relatedTarget)) a.classList.remove('ia-solta'); });
document.addEventListener('drop', (e) => { const a = iaAlvoChat(e.target); if (!a || !iaTemArquivo(e)) return; e.preventDefault(); a.classList.remove('ia-solta'); iaAnexar(e.dataTransfer.files); });

/* Mantém o envio abaixo do limite do servidor: tira imagens/PDFs das mensagens mais antigas (a resposta delas já foi dada). */
function iaCabe(messages) {
  const pesa = (b) => b && (b.type === 'image' || b.type === 'document');
  let msgs = messages, tam = JSON.stringify(msgs).length;
  if (tam <= IA_ANX_ENVIO) return msgs;
  msgs = messages.map(m => Array.isArray(m.content) ? { ...m, content: m.content.slice() } : m);
  const humano = (m) => m.role === 'user' && !(Array.isArray(m.content) && m.content.some(b => b.type === 'tool_result'));
  let ult = msgs.length - 1; while (ult > 0 && !humano(msgs[ult])) ult--;   // a pergunta atual (e os anexos dela) vai sempre inteira
  for (let i = 0; i < ult && tam > IA_ANX_ENVIO; i++) {
    const m = msgs[i]; if (m.role !== 'user' || !Array.isArray(m.content)) continue;
    m.content = m.content.map(b => { if (!pesa(b)) return b; tam -= JSON.stringify(b).length; return { type: 'text', text: '[anexo enviado antes, já analisado]' }; });
  }
  if (tam > IA_ANX_ENVIO) throw new Error('Os anexos passam do limite de 4 MB por envio. Mande menos arquivos de uma vez, ou um PDF menor.');
  return msgs;
}
