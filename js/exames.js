/* Exames do Rafa e do Tulio (01/12/2026): a mesma tela e o mesmo código para os dois; a coluna `paciente` separa as listas.
   Fotos do exame → "scanner" no próprio navegador (acha a folha, endireita a perspectiva, limpa o fundo e o contraste) →
   páginas JPEG + PDF único. No app do Mac, o PDF e as fotos originais (reduzidas) vão para o iCloud: _RAFAEL/_Exames.
   O conteúdo lido (resumo, pontos de atenção, textos, tabelas, gráficos e imagens) entra num formato fixo (ver EXM_FORMATO),
   que o GPT (ou outra IA) devolve e você cola na tela do exame. Tabela tempo_exames, fora da sincronização geral (imagens). */
const EXM = { lista: null, carregando: false, erro: '', q: '', tipo: '', ano: '', novo: null };
const exmCli = () => db.adapter && db.adapter.client;
const exmPessoa = () => (typeof S !== 'undefined' && S.route === 'examestulio') ? 'Tulio' : 'Rafael';
/* O nome no papel decide a lista: Tulio/Túlio → Tulio; Rafael, Rafa, RN ou recém-nascido de Amanda → Rafael. */
const exmQuem = (t, padrao) => { const x = String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); if (/tulio/.test(x)) return 'Tulio'; if (/rafael|rafa\b|recem.?nascido|\brn\b/.test(x)) return 'Rafael'; return padrao; };
/* V3.04.45: relatórios da escola e das terapias do Rafa entram na mesma tela, com os tipos Escola e Terapia */
const EXM_TIPOS_BASE = ['Sangue', 'Urina', 'Fezes', 'Imagem', 'Audiometria', 'Visão', 'Cardíaco', 'Neuro', 'Escola', 'Terapia'];
const exmNorm = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
/* Categorias: as que já existem nos exames + as básicas. A IA casa com uma delas ou cria uma nova, que entra aqui sozinha. */
const exmTipos = () => { const m = new Map(); [...(EXM.lista || []).map(e => e.tipo), ...EXM_TIPOS_BASE].filter(Boolean).forEach(t => { const k = exmNorm(t); if (!m.has(k)) m.set(k, t); }); return [...m.values()].sort((a, b) => a.localeCompare(b, 'pt')); };
const exmTipoDe = (novo, atual) => { const t = String(novo || '').trim().slice(0, 40); if (!t) return atual || ''; const k = exmNorm(t), ex = exmTipos().find(x => exmNorm(x) === k); return ex || t.charAt(0).toUpperCase() + t.slice(1); };
const exmTiposLista = () => `<datalist id="exm-tipos">${exmTipos().map(t => `<option value="${esc(t)}">`).join('')}</datalist>`;
/* Chave de "exames iguais": o nome sem acento, sem parênteses e sem pontuação (Bilirrubina (soro) = Bilirrubina). */
const exmChave = (e) => exmNorm(e.titulo).replace(/\(.*?\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();

/* ---------- formato que a IA devolve ---------- */
const EXM_FORMATO = `{
  "paciente": "Rafael | Tulio | Outro",
  "titulo": "Hemograma completo",
  "tipo": "Sangue",
  "data": "2026-11-28",
  "laboratorio": "",
  "medico": "",
  "palavras": ["hemograma", "hemoglobina", "ferro", "nome do laboratório"],
  "resumo": "2 a 5 frases: o que o exame mostra, em linguagem simples.",
  "atencao": ["cada ponto de atenção, curto (valor fora da referência, o que observar, perguntar ao médico)"],
  "blocos": [
    { "t": "texto", "titulo": "Laudo", "texto": "texto do exame, igual ao papel" },
    { "t": "tabela", "titulo": "Hemácias", "colunas": ["Exame", "Resultado", "Referência"], "linhas": [["Hemoglobina", "13,2 g/dL", "11,5–15,5"]] },
    { "t": "grafico", "titulo": "Curva", "pagina": 1, "recorte": [0.05, 0.4, 0.9, 0.3], "descricao": "o que o gráfico mostra" },
    { "t": "imagem", "titulo": "Radiografia", "pagina": 2, "recorte": [0, 0, 1, 1], "descricao": "" }
  ]
}`;
const EXM_PROMPT = () => `Estas são as páginas de um exame médico de uma pessoa da família, Rafael (o Rafa, filho do Tulio) ou o próprio Tulio, ou de um relatório sobre o Rafa (escola, terapia como fono, TO, psicologia, ou consulta médica). Leia tudo e responda SÓ com um JSON, sem texto antes nem depois, neste formato:\n\n${EXM_FORMATO}\n\nRegras:\n- "paciente": "Rafael" se o nome for Rafael/Rafa ou "RN de Amanda"/"recém-nascido de Amanda" (é o Rafael bebê); "Tulio" se for Tulio/Túlio; "Outro" se for outra pessoa; vazio se o nome não aparece.\n- "titulo", "tipo", "data": proponha a partir do papel. Relatório da escola tem tipo "Escola"; de terapia, "Terapia".\n- "palavras": palavras-chave para busca (exames, substâncias, órgãos, termos do laudo, laboratório, médico).\n- "resumo": primeiro o essencial, em linguagem simples (2 a 5 frases).\n- "atencao": só o que merece atenção (fora da referência, tendência, o que perguntar ao médico). Lista vazia se está tudo normal.\n- "blocos": TUDO o que está escrito no exame, na ordem do papel: "texto" para laudos e observações, "tabela" para resultados (mantenha unidades e valores de referência), "grafico" e "imagem" apontam a "pagina" (1 = primeira foto enviada) e o "recorte" [x, y, largura, altura] em frações de 0 a 1 da página.\n- Não invente nada que não esteja no exame. Se algo estiver ilegível, escreva "[ilegível]".\n- Datas no formato AAAA-MM-DD.`;

/* ---------- scanner: acha a folha, endireita e limpa ---------- */
const exmCarrega = (src) => new Promise((ok) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = src; });
const exmLerArquivo = (f) => new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => ok(null); r.readAsDataURL(f); });
function exmCanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
function exmReduzImg(im, lado) { const k = Math.min(1, lado / Math.max(im.naturalWidth || im.width, im.naturalHeight || im.height)); const c = exmCanvas((im.naturalWidth || im.width) * k, (im.naturalHeight || im.height) * k); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); return c; }

/* Quatro cantos (frações 0–1: tl, tr, br, bl) da folha: região clara e grande, pontas extremas. Sem achar, usa a foto inteira. */
function exmAchaCantos(im) {
  const full = [[0, 0], [1, 0], [1, 1], [0, 1]];
  try {
    const W = 160, k = W / (im.naturalWidth || im.width), H = Math.max(8, Math.round((im.naturalHeight || im.height) * k));
    const c = exmCanvas(W, H), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, W, H);
    const d = g.getImageData(0, 0, W, H).data, L = new Float32Array(W * H), hist = new Array(256).fill(0);
    for (let i = 0; i < W * H; i++) { const v = Math.round(0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]); L[i] = v; hist[v]++; }
    // Otsu
    let tot = W * H, sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i];
    let sB = 0, wB = 0, best = 0, th = 128;
    for (let i = 0; i < 256; i++) { wB += hist[i]; if (!wB) continue; const wF = tot - wB; if (!wF) break; sB += i * hist[i]; const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) ** 2; if (v > best) { best = v; th = i; } }
    const m = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) m[i] = L[i] > th ? 1 : 0;
    // maior região clara
    const vis = new Int32Array(W * H).fill(-1); let melhor = null, idc = 0;
    for (let s = 0; s < W * H; s++) {
      if (!m[s] || vis[s] >= 0) continue;
      const pts = [s]; vis[s] = idc; let qi = 0;
      while (qi < pts.length) { const p = pts[qi++], x = p % W, y = (p / W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const n = ny * W + nx; if (m[n] && vis[n] < 0) { vis[n] = idc; pts.push(n); } } }
      if (!melhor || pts.length > melhor.length) melhor = pts; idc++;
    }
    if (!melhor || melhor.length < W * H * 0.2 || melhor.length > W * H * 0.97) return full;
    let tl = null, tr = null, br = null, bl = null, a = 1e9, b = -1e9, cc = -1e9, dd = 1e9;
    for (const p of melhor) { const x = p % W, y = (p / W) | 0, s1 = x + y, s2 = x - y; if (s1 < a) { a = s1; tl = [x, y]; } if (s1 > b) { b = s1; br = [x, y]; } if (s2 > cc) { cc = s2; tr = [x, y]; } if (s2 < dd) { dd = s2; bl = [x, y]; } }
    const q = [tl, tr, br, bl].map(([x, y]) => [Math.min(1, (x + 0.5) / W), Math.min(1, (y + 0.5) / H)]);
    const area = Math.abs((q[0][0] * q[1][1] - q[1][0] * q[0][1]) + (q[1][0] * q[2][1] - q[2][0] * q[1][1]) + (q[2][0] * q[3][1] - q[3][0] * q[2][1]) + (q[3][0] * q[0][1] - q[0][0] * q[3][1])) / 2;
    return area < 0.2 ? full : q;
  } catch (e) { return full; }
}

/* Resolve a homografia (retângulo de destino → quadrilátero de origem). */
function exmHomografia(dst, src) {
  const A = [], B = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = dst[i], [u, v] = src[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); B.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); B.push(v);
  }
  const n = 8;
  for (let i = 0; i < n; i++) {
    let mx = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[mx][i])) mx = r;
    [A[i], A[mx]] = [A[mx], A[i]]; [B[i], B[mx]] = [B[mx], B[i]];
    for (let r = i + 1; r < n; r++) { const f = A[r][i] / (A[i][i] || 1e-12); for (let c = i; c < n; c++) A[r][c] -= f * A[i][c]; B[r] -= f * B[i]; }
  }
  const h = new Array(n);
  for (let i = n - 1; i >= 0; i--) { let s = B[i]; for (let c = i + 1; c < n; c++) s -= A[i][c] * h[c]; h[i] = s / (A[i][i] || 1e-12); }
  return h;
}

/* Endireita: quadrilátero (frações) vira um retângulo; depois aplica o filtro. Devolve canvas.
   filtro: "original" (só endireita), "quadro" (papel branco, cores mantidas) ou "pb" (preto e branco de scanner); forca 0–1. */
function exmEndireita(im, cantos, ladoMax = 1700, op = {}) {
  const filtro = op.filtro || 'quadro', forca = op.forca == null ? 0.6 : op.forca;
  const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height;
  const P = cantos.map(([x, y]) => [x * iw, y * ih]);
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  let w = Math.max(dist(P[0], P[1]), dist(P[3], P[2])), h = Math.max(dist(P[0], P[3]), dist(P[1], P[2]));
  const k = Math.min(1, ladoMax / Math.max(w, h)); w = Math.max(2, Math.round(w * k)); h = Math.max(2, Math.round(h * k));
  const out = exmCanvas(w, h), og = out.getContext('2d');
  const sc = exmCanvas(iw, ih), sg = sc.getContext('2d', { willReadFrequently: true }); sg.drawImage(im, 0, 0);
  const S = sg.getImageData(0, 0, iw, ih).data, O = og.createImageData(w, h), D = O.data;
  const H = exmHomografia([[0, 0], [w, 0], [w, h], [0, h]], P);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const den = H[6] * x + H[7] * y + 1, u = (H[0] * x + H[1] * y + H[2]) / den, v = (H[3] * x + H[4] * y + H[5]) / den;
    const o = (y * w + x) * 4;
    if (u < 0 || v < 0 || u >= iw - 1 || v >= ih - 1) { D[o] = D[o + 1] = D[o + 2] = 255; D[o + 3] = 255; continue; }
    const x0 = u | 0, y0 = v | 0, fx = u - x0, fy = v - y0, i00 = (y0 * iw + x0) * 4, i10 = i00 + 4, i01 = i00 + iw * 4, i11 = i01 + 4;
    for (let c = 0; c < 3; c++) D[o + c] = S[i00 + c] * (1 - fx) * (1 - fy) + S[i10 + c] * fx * (1 - fy) + S[i01 + c] * (1 - fx) * fy + S[i11 + c] * fx * fy;
    D[o + 3] = 255;
  }
  if (filtro !== 'original') {
    if (filtro === 'pb') for (let i = 0; i < w * h; i++) { const g = 0.299 * D[i * 4] + 0.587 * D[i * 4 + 1] + 0.114 * D[i * 4 + 2]; D[i * 4] = D[i * 4 + 1] = D[i * 4 + 2] = g; }
    // o papel vira branco: ponto branco = percentil entre 92 (suave) e 68 (forte); o preto sobe um pouco
    const hist = new Array(256).fill(0); for (let i = 0; i < w * h; i += 3) hist[Math.round(0.299 * D[i * 4] + 0.587 * D[i * 4 + 1] + 0.114 * D[i * 4 + 2])]++;
    const tot = hist.reduce((a, b) => a + b, 0); let acc = 0, lo = 0, hi = 255;
    for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc >= tot * 0.01) { lo = i; break; } }
    const pc = 0.92 - 0.24 * forca; acc = 0; for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc >= tot * pc) { hi = i; break; } }
    hi = Math.max(hi, lo + 40);
    const lut = new Uint8ClampedArray(256);
    for (let i = 0; i < 256; i++) { let v = Math.min(1, Math.max(0, (i - lo) / (hi - lo))); if (filtro === 'pb') v = v + (v * v * (3 - 2 * v) - v) * (0.4 + 0.6 * forca); lut[i] = v * 255; }
    for (let i = 0; i < w * h; i++) { D[i * 4] = lut[D[i * 4]]; D[i * 4 + 1] = lut[D[i * 4 + 1]]; D[i * 4 + 2] = lut[D[i * 4 + 2]]; }
  }
  og.putImageData(O, 0, 0);
  return out;
}
/* Gira a foto 90° no sentido horário (devolve data URL) e os cantos junto, na ordem que mantém a página em pé. */
async function exmGiraFoto(src, cantos) {
  const im = await exmCarrega(src), w = im.naturalWidth || im.width, h = im.naturalHeight || im.height, c = exmCanvas(h, w), g = c.getContext('2d');
  g.translate(h, 0); g.rotate(Math.PI / 2); g.drawImage(im, 0, 0);
  const m = ([x, y]) => [1 - y, x];
  return { src: c.toDataURL('image/jpeg', 0.9), cantos: [m(cantos[3]), m(cantos[0]), m(cantos[1]), m(cantos[2])] };
}

/* ---------- PDF (uma página A4 por foto escaneada; sem biblioteca) ---------- */
const exmB64Bytes = (dataUrl) => { const b = atob(String(dataUrl).split(',')[1] || ''); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
function exmDimJpeg(u) { let i = 2; while (i < u.length) { if (u[i] !== 0xFF) { i++; continue; } const m = u[i + 1]; if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) return { h: (u[i + 5] << 8) | u[i + 6], w: (u[i + 7] << 8) | u[i + 8] }; i += 2 + ((u[i + 2] << 8) | u[i + 3]); } return { w: 1000, h: 1400 }; }
function exmPDF(paginas) {
  const enc = new TextEncoder(), partes = [], offs = [];
  let tam = 0; const put = (x) => { const u = typeof x === 'string' ? enc.encode(x) : x; partes.push(u); tam += u.length; };
  const obj = (n, cab, stream) => { offs[n] = tam; put(`${n} 0 obj\n${cab}\n`); if (stream) { put('stream\n'); put(stream); put('\nendstream\n'); } put('endobj\n'); };
  const n = paginas.length, kids = paginas.map((_, i) => `${3 + i * 3} 0 R`).join(' ');
  put('%PDF-1.4\n%âãÏÓ\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>'); obj(2, `<< /Type /Pages /Kids [${kids}] /Count ${n} >>`);
  paginas.forEach((p, i) => {
    const jpg = exmB64Bytes(p), { w, h } = exmDimJpeg(jpg), A4w = 595.28, A4h = 841.89, mg = 14;
    const k = Math.min((A4w - mg * 2) / w, (A4h - mg * 2) / h), dw = w * k, dh = h * k, x = (A4w - dw) / 2, y = (A4h - dh) / 2;
    const base = 3 + i * 3, cont = `q ${dw.toFixed(2)} 0 0 ${dh.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /Im0 Do Q`;
    obj(base, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4w} ${A4h}] /Resources << /XObject << /Im0 ${base + 1} 0 R >> >> /Contents ${base + 2} 0 R >>`);
    obj(base + 1, `<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>`, jpg);
    obj(base + 2, `<< /Length ${cont.length} >>`, cont);
  });
  const xref = tam, total = 3 + n * 3;
  put(`xref\n0 ${total}\n0000000000 65535 f \n`); for (let i = 1; i < total; i++) put(String(offs[i]).padStart(10, '0') + ' 00000 n \n');
  put(`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  const out = new Uint8Array(tam); let o = 0; partes.forEach(u => { out.set(u, o); o += u.length; });
  return out;
}
const exmBytesB64 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
const exmNomeArq = (e) => `${e.data_exame || (e.created_at || '').slice(0, 10) || 'sem-data'}_${String(e.titulo || 'Exame').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'Exame'}`;
async function exmBaixaPDF(e) {
  toast('Preparando o PDF…'); const pags = await exmGarantePaginas(e); if (!pags.length) return toast('Este exame não tem páginas.');
  if (exmMac()) { await exmManda({ ...e, paginas: pags, originais: [] }); return toast('PDF salvo de novo na pasta do iCloud.'); }   // no app do Mac o download por link não funciona: o PDF vai para a pasta
  const url = URL.createObjectURL(new Blob([exmPDF(pags)], { type: 'application/pdf' })), nome = exmNomeArq(e) + '.pdf';
  const l = openLayer({ html: `<div class="dh"><h2>PDF pronto</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div><div class="db stack" style="gap:10px"><div class="small muted">${esc(nome)} · ${pags.length} ${pags.length === 1 ? 'página' : 'páginas'}</div><div class="row" style="gap:8px;flex-wrap:wrap"><a class="btn primary" href="${url}" download="${esc(nome)}" data-tip="Baixa o PDF">Baixar</a><a class="btn" href="${url}" target="_blank" rel="noopener" data-tip="Abre o PDF em outra aba">Abrir</a></div></div>`, onClose: () => setTimeout(() => URL.revokeObjectURL(url), 60000) });
}

/* ---------- banco ---------- */
const EXM_LEVE = 'id,paciente,titulo,tipo,data_exame,laboratorio,medico,palavras,texto_ocr,resumo,atencao,blocos,icloud_em,created_at,updated_at';
/* Se a aba fechou ou recarregou no meio do processamento, retoma sozinho: exames recentes ainda sem resumo voltam a ser lidos (1 vez por abertura do app). */
const EXM_RETOMOU = new Set();
async function exmRetomaPendentes() {
  const limite = Date.now() - 3 * 864e5;
  for (const x of (EXM.lista || [])) {
    if (x.resumo || EXM_RETOMOU.has(x.id) || (EXM.proc && EXM.proc.has(x.id)) || new Date(x.created_at).getTime() < limite) continue;
    EXM_RETOMOU.add(x.id); const e = await exmCompleto(x.id, true); if (!e || e.resumo) continue;
    const i = EXM.lista.findIndex(y => y.id === x.id); if (i >= 0) EXM.lista[i] = Object.assign(EXM.lista[i], e);
    await exmSegundoPlano(EXM.lista[i] || e);
  }
}
async function exmCarregar() {
  const cli = exmCli(); if (!cli || EXM.carregando) return; EXM.carregando = true;
  try {
    const { data, error } = await cli.from('tempo_exames').select(EXM_LEVE).order('data_exame', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false });
    EXM.erro = error ? (/relation|does not exist|schema cache/i.test(error.message || '') ? 'A tabela de exames ainda não foi criada no banco.' : error.message) : '';
    if (error) EXM.lista = [];
    else {
      /* uma carga que começou antes da leitura da IA terminar traz o exame sem resumo: fica o que é mais novo */
      const loc = new Map((EXM.lista || []).map(x => [x.id, x])), agora = Date.now();
      const nova = (data || []).map(r => { const v = loc.get(r.id); return v && String(v.updated_at || '') > String(r.updated_at || '') ? { ...r, ...v } : r; });
      const ids = new Set(nova.map(r => r.id));
      (EXM.lista || []).forEach(v => { if (!ids.has(v.id) && agora - new Date(v.created_at || 0).getTime() < 120000) nova.unshift(v); });   // acabou de entrar e a carga ainda não viu
      EXM.lista = nova;
    }
  } finally { EXM.carregando = false; if (S.route === 'exames' || S.route === 'examestulio') render(); }
  exmEnviaIcloudPendentes(); exmRetomaFila(); exmRetomaPendentes();
}
const EXM_SEM_IMG = 'id,user_id,paciente,titulo,tipo,data_exame,laboratorio,medico,palavras,texto_ocr,resumo,atencao,blocos,icloud_em,created_at,updated_at';
/* Abre rápido: traz só os textos. As imagens das páginas (pesadas) vêm só quando alguém precisa delas. */
async function exmCompleto(id, comImg) { const { data, error } = await exmCli().from('tempo_exames').select(comImg ? '*' : EXM_SEM_IMG).eq('id', id).single(); return error ? null : data; }
async function exmGarantePaginas(e) {
  if (Array.isArray(e.paginas)) return e.paginas;
  const { data, error } = await exmCli().from('tempo_exames').select('paginas').eq('id', e.id).single();
  e.paginas = error ? [] : (data.paginas || []); return e.paginas;
}

/* iCloud (só no app do Mac): manda PDF + originais; o Mac responde por TempoBridge.exameSalvo. */
const exmMac = () => typeof isMacApp === 'function' && isMacApp();
async function exmManda(e) {
  if (!exmMac() || !e) return false;
  try {
    const pdf = exmBytesB64(exmPDF(e.paginas || []));
    window.webkit.messageHandlers.tempo.postMessage({ type: 'exame', id: e.id, pessoa: e.paciente || 'Rafael', nome: exmNomeArq(e), pdf, originais: (e.originais || []).map(d => String(d).split(',')[1] || '') });
    return true;
  } catch (er) { return false; }
}
let EXM_ENVIANDO = false;
async function exmEnviaIcloudPendentes() {
  if (!exmMac() || EXM_ENVIANDO) return; const pend = (EXM.lista || []).filter(e => !e.icloud_em); if (!pend.length) return;
  EXM_ENVIANDO = true; try { for (const p of pend.slice(0, 3)) { const e = await exmCompleto(p.id, true); if (e && e.paginas?.length) await exmManda(e); } } finally { EXM_ENVIANDO = false; }
}
if (window.TempoBridge) window.TempoBridge.exameSalvo = async (id, ok) => {
  if (!ok || !exmCli()) return;
  const t = new Date().toISOString(); await exmCli().from('tempo_exames').update({ icloud_em: t }).eq('id', id);
  const e = (EXM.lista || []).find(x => x.id === id); if (e) e.icloud_em = t;
};

/* ---------- lista ---------- */
const exmAno = (e) => (e.data_exame || e.created_at || '').slice(0, 4);
/* Título exibido: "25/11/2026 - Avaliação cardiológica…" (a data vem antes do título). */
const exmTitulo = (e) => { const t = e.titulo || 'Exame sem título'; return e.data_exame && !t.startsWith(fmtDate(e.data_exame)) ? `${fmtDate(e.data_exame)} - ${t}` : t; };
const exmData = (e) => e.data_exame ? fmtDate(e.data_exame) : 'sem data';
const exmTextoBusca = (e) => [e.titulo, e.tipo, e.laboratorio, e.medico, ...(e.palavras || []), e.texto_ocr, e.resumo, ...(e.atencao || []), ...(e.blocos || []).flatMap(b => [b.titulo, b.texto, b.descricao, ...(b.colunas || []), ...(b.linhas || []).flat()])].filter(Boolean).join(' ').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
function exmFiltrada() {
  const q = EXM.q.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const quem = exmPessoa();
  return (EXM.lista || []).filter(e => (e.paciente || 'Rafael') === quem && (!EXM.similar || exmChave(e) === EXM.similar) && (!EXM.tipo || e.tipo === EXM.tipo) && (!EXM.ano || exmAno(e) === EXM.ano) && (!q || exmTextoBusca(e).includes(q)));
}
/* Lista por ano (2026 em negrito, depois 2025…). Resumido: "25/11 - Título". Completo: cartão com resumo. Sem pontos de atenção aqui. */
EXM.modo = (() => { try { return localStorage.getItem('exm-modo') || 'completo'; } catch (er) { return 'completo'; } })();
const exmDiaMes = (e) => e.data_exame ? `${e.data_exame.slice(8, 10)}/${e.data_exame.slice(5, 7)}` : 'sem data';
const exmAcoes = (e) => `<span class="exm-acoes"><button type="button" class="btn sm ghost" data-act="exm-ed" data-id="${e.id}" aria-label="Editar" data-tip="Editar os dados deste exame (nome, tipo, data, resumo…)">${icon('edit')}<span class="exm-lbl">Editar</span></button><button type="button" class="btn sm ghost" data-act="exm-sim" data-id="${e.id}" aria-label="Ver similares" data-tip="Mostrar só os exames iguais a este, ao longo dos anos">${icon('layers')}<span class="exm-lbl">Ver similares</span></button><button type="button" class="btn sm ghost" data-act="exm-del" data-id="${e.id}" aria-label="Apagar" data-tip="Apagar este exame do app (a cópia no iCloud não é apagada)">${icon('trash')}<span class="exm-lbl">Apagar</span></button></span>`;
const exmProcTag = (e) => EXM.proc && EXM.proc.has(e.id) ? '<span class="tag" data-tip="O app está lendo as páginas e preenchendo os dados; você pode continuar usando o app">Processando em segundo plano…</span>' : '';
function exmCards() {
  const l = exmFiltrada();
  if (!l.length) return `<div class="muted small">${(EXM.lista || []).some(e => (e.paciente || 'Rafael') === exmPessoa()) ? 'Nenhum exame com esse filtro.' : 'Nenhum exame ainda. Toque em “Novo exame” e tire as fotos.'}</div>`;
  const anos = []; l.forEach(e => { const a = exmAno(e) || 'Sem data'; let g = anos.find(x => x.a === a); if (!g) anos.push(g = { a, l: [] }); g.l.push(e); });
  anos.sort((x, y) => y.a.localeCompare(x.a));
  const resumido = EXM.modo === 'resumido';
  return anos.map(g => `<section class="exm-ano"><h2 class="exm-ano-t">${esc(g.a)}</h2>${g.l.map(e => resumido
    ? `<div class="exm-r"><button type="button" class="exm-r-t" data-act="exm-abre" data-id="${e.id}" data-tip="Abrir este exame"><span class="exm-r-d">${esc(exmDiaMes(e))}</span> - <b>${esc(e.titulo || 'Exame sem título')}</b></button>${exmProcTag(e)}${exmAcoes(e)}</div>`
    : `<div class="exm-card"><button type="button" class="exm-card-main" data-act="exm-abre" data-id="${e.id}" data-tip="Abrir este exame"><span class="exm-card-t"><b>${esc(exmTitulo(e))}</b><span class="small muted">${[e.tipo, e.laboratorio].filter(Boolean).map(esc).join(' · ') || '&nbsp;'}</span></span>${exmProcTag(e)}<span class="small exm-card-r">${e.resumo ? esc(e.resumo.length > 220 ? e.resumo.slice(0, 220).trimEnd() + '…' : e.resumo) : '<span class="faint">Sem resumo ainda.</span>'}</span></button>${exmAcoes(e)}</div>`).join('')}</section>`).join('');
}
const exmView = () => {
  if (EXM.lista === null) exmCarregar();
  const quem = exmPessoa(), l = (EXM.lista || []).filter(e => (e.paciente || 'Rafael') === quem), tipos = [...new Set(l.map(e => e.tipo).filter(Boolean))].sort(), anos = [...new Set(l.map(exmAno).filter(Boolean))].sort().reverse();
  const corpo = EXM.lista === null ? '<div class="an-sk" role="status" aria-label="Carregando"><i></i><i></i><i></i><i></i></div>' : EXM.erro ? `<div class="card muted">${esc(EXM.erro)}</div>` : `
    <div class="exm-barra"><input class="input exm-q" data-exm-q type="search" placeholder="Buscar em tudo: título, resultado, laudo, resumo…" value="${esc(EXM.q)}" aria-label="Buscar exames">
      <select class="input exm-f" data-exm-tipo aria-label="Filtrar por tipo"><option value="">Todos os tipos</option>${tipos.map(t => `<option ${t === EXM.tipo ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
      <select class="input exm-f" data-exm-ano aria-label="Filtrar por ano"><option value="">Todos os anos</option>${anos.map(a => `<option ${a === EXM.ano ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select>
      <div class="seg" role="tablist" data-tip="Como a lista aparece">${[['resumido', 'Resumido'], ['completo', 'Completo']].map(([k, n]) => `<button type="button" class="${EXM.modo === k ? 'on' : ''}" data-act="exm-modo" data-v="${k}" data-tip="${k === 'resumido' ? 'Só data e título, separados por ano' : 'Cartões com tipo, laboratório e resumo, separados por ano'}">${n}</button>`).join('')}</div></div>
    ${EXM.similar ? `<div class="banner info"><span class="grow">Mostrando só os exames iguais a <b>${esc(EXM.similarNome || '')}</b>.</span><button class="btn sm" data-act="exm-sim-x" data-tip="Volta a mostrar todos os exames">Mostrar todos</button></div>` : ''}
    <div class="exm-lista" data-exm-lista>${exmCards()}</div>`;
  return { title: quem === 'Tulio' ? 'Exames do Tulio' : 'Exames e relatórios do Rafa', actions: `${exmMac() ? `<label class="btn sm" data-tip="Escolha de uma vez quantos PDFs ou fotos quiser (ex.: 30 exames antigos): cada arquivo vira um exame, lido e preenchido pela IA em segundo plano">${icon('plus')} Enviar mais de um exame<input type="file" accept="application/pdf,image/*" multiple hidden data-exm-varios-arq></label>` : ''}<button class="btn sm primary" data-act="exm-novo" data-tip="Fotografa as páginas do exame; o app endireita e junta num PDF">${icon('plus')} Novo exame</button>`, html: `<div class="stack" style="gap:14px">${corpo}</div>` };
};
VIEWS.exames = exmView; VIEWS.examestulio = exmView;
ACTIONS['exm-modo'] = (el) => { EXM.modo = el.dataset.v; try { localStorage.setItem('exm-modo', EXM.modo); } catch (er) { /* sem armazenamento */ } render(); };
function exmVerSimilares(e) { EXM.similar = exmChave(e); EXM.similarNome = e.titulo; EXM.q = ''; EXM.tipo = ''; EXM.ano = ''; while (layers.length) topLayer().close(); const rota = (e.paciente || 'Rafael') === 'Tulio' ? 'examestulio' : 'exames'; if (S.route !== rota) go(rota); else render(); }
ACTIONS['exm-sim'] = (el) => { const e = (EXM.lista || []).find(x => x.id === el.dataset.id); if (e) exmVerSimilares(e); };
ACTIONS['exm-dup-ver'] = (el) => { const n = db.get('tempo_notices', el.dataset.id); const e = n && (EXM.lista || []).find(x => x.id === n.entity_id); if (!e) return toast('Não achei esse exame (talvez já foi apagado).'); while (layers.length) topLayer().close(); exmVerSimilares(e); };
ACTIONS['exm-sim-x'] = () => { EXM.similar = ''; EXM.similarNome = ''; render(); };
ACTIONS['exm-ed'] = async (el) => { const e = await exmCompleto(el.dataset.id); if (e) exmEditaDados(e, null); };
ACTIONS['exm-del'] = async (el) => {
  const e = (EXM.lista || []).find(x => x.id === el.dataset.id); if (!e) return;
  if (!await confirmBox({ title: 'Apagar este exame?', body: `“${exmTitulo(e)}” sai do app. A cópia no iCloud não é apagada.`, ok: 'Apagar', danger: true })) return;
  const { error } = await exmCli().from('tempo_exames').delete().eq('id', e.id); if (error) return toast('Erro: ' + error.message);
  EXM.lista = EXM.lista.filter(x => x.id !== e.id); render(); toast('Exame apagado');
};
document.addEventListener('input', (ev) => { const q = ev.target.closest?.('[data-exm-q]'); if (!q) return; EXM.q = q.value; const c = document.querySelector('[data-exm-lista]'); if (c) c.innerHTML = exmCards(); });
document.addEventListener('change', (ev) => {
  const t = ev.target.closest?.('[data-exm-tipo]'), a = ev.target.closest?.('[data-exm-ano]');
  if (t) { EXM.tipo = t.value; const c = document.querySelector('[data-exm-lista]'); if (c) c.innerHTML = exmCards(); }
  if (a) { EXM.ano = a.value; const c = document.querySelector('[data-exm-lista]'); if (c) c.innerHTML = exmCards(); }
});

/* ---------- novo exame: fotos → páginas ---------- */
function exmNovoHTML() {
  const N = EXM.novo;
  const pags = N.fotos.map((f, i) => `<div class="exm-pag"><img src="${f.pagina}" alt="Página ${i + 1}"><div class="exm-pag-b"><span class="small muted">Página ${i + 1}</span>
    <button type="button" class="btn sm ghost" data-exm-cantos="${i}" data-tip="Reabre o editor: cantos, filtro e girar">${icon('edit')} Editar</button>
        <button type="button" class="btn sm ghost icon" data-exm-tira="${i}" aria-label="Tirar esta página" data-tip="Tirar esta página">${icon('x')}</button></div></div>`).join('');
  return `<div class="dh"><h2>${N.multi ? 'Enviar mais de um exame' : 'Novo exame'}</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div>
  <div class="db stack" style="gap:12px">
    <div class="exm-form"><input class="input" data-exm-f="titulo" placeholder="Nome do exame (ex.: Hemograma)" value="${esc(N.titulo)}">
      <input class="input" data-exm-f="tipo" list="exm-tipos" placeholder="Tipo (a IA propõe)" value="${esc(N.tipo)}">${exmTiposLista()}
      <input class="input" type="date" data-exm-f="data" value="${esc(N.data)}" data-tip="Data do exame"></div>
    <div class="exm-pags">${pags}${N.ocupado ? '<div class="small muted">Processando a foto…</div>' : ''}</div>
    <div class="row" style="gap:8px;flex-wrap:wrap"><button type="button" class="btn" data-exm-cam data-tip="Abre a câmera: tire quantas fotos quiser (Repetir, Continuar fotografando ou Concluir)">${icon('camera')} Tirar fotos</button><input type="file" accept="image/*" capture="environment" hidden data-exm-arq>
      <label class="btn ghost" data-tip="Fotos da galeria ou PDFs do app Arquivos (exame digital)">${icon('plus')} Fotos ou PDF<input type="file" accept="image/*,application/pdf" multiple hidden data-exm-arq></label>
      <label class="btn ghost" data-tip="Escolhe vários PDFs de uma vez: cada PDF vira um exame separado, lido em segundo plano">${icon('doc')} Vários PDFs<input type="file" accept="application/pdf" multiple hidden data-exm-pdfs></label>
      <label class="btn ghost" data-tip="No computador: escolhe uma pasta inteira com as páginas do exame">${icon('folder')} Pasta<input type="file" webkitdirectory multiple hidden data-exm-arq></label></div>
    <div class="small muted">Dica: fotografe cada página inteira, com a folha sobre uma superfície de cor diferente. Tire todas as fotos de uma vez; o app já propõe o recorte de cada página. Depois, em “Editar”, ajuste uma a uma o que precisar e toque em Salvar.</div>
  </div><div class="df"><span class="grow small muted">${N.fotos.length} ${N.fotos.length === 1 ? 'página' : 'páginas'}</span>${N.multi ? `<button class="btn ghost" data-act="close-layer" data-tip="Terminou de enviar: fecha esta janela (os exames já enviados continuam sendo lidos em segundo plano)">Terminar</button><button class="btn primary" data-exm-salva-mais ${N.fotos.length && !N.ocupado ? '' : 'disabled'} data-tip="Salva este exame e abre um novo em branco, para você enviar o próximo">Salvar e enviar o próximo</button>` : `<button class="btn primary" data-exm-salva ${N.fotos.length && !N.ocupado ? '' : 'disabled'} data-tip="Guarda as páginas no app e monta o PDF">Salvar exame</button>`}</div>`;
}
/* Bibliotecas de leitura carregadas só quando precisa (PDF e OCR). */
const exmScript = (src) => new Promise((ok, no) => { if (document.querySelector(`script[data-exm-lib="${src}"]`)) return ok(); const s = document.createElement('script'); s.src = src; s.dataset.exmLib = src; s.onload = ok; s.onerror = () => no(new Error('falha ao carregar ' + src)); document.head.appendChild(s); });
const EXM_PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js', EXM_PDFW = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js', EXM_TESS = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
/* PDF digital: cada página vira imagem; o texto do próprio PDF é aproveitado (sem OCR, exato). */
async function exmPdfPaginas(file) {
  await exmScript(EXM_PDFJS); pdfjsLib.GlobalWorkerOptions.workerSrc = EXM_PDFW;
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise, out = [];
  for (let n = 1; n <= Math.min(pdf.numPages, 30); n++) {
    const pg = await pdf.getPage(n), vp0 = pg.getViewport({ scale: 1 });
    // o texto sai primeiro: PDF digital já tem o texto exato, então a imagem da página é só para ver e pode ser bem mais leve (1/12)
    const tc = await pg.getTextContent(); let linha = '', y0 = null, txt = '';
    tc.items.forEach(it => { const y = it.transform[5]; if (y0 !== null && Math.abs(y - y0) > 3) { txt += linha.trimEnd() + '\n'; linha = ''; } linha += it.str + (it.hasEOL ? '' : ' '); y0 = y; }); txt += linha.trimEnd();
    const digital = txt.trim().length >= 40, lado = digital ? 1250 : 1700;   // sem texto no PDF (escaneado) o OCR precisa da imagem: fica como antes
    const k = Math.min(2.5, lado / Math.max(vp0.width, vp0.height)), vp = pg.getViewport({ scale: k });
    const c = exmCanvas(vp.width, vp.height), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    await pg.render({ canvasContext: g, viewport: vp }).promise;
    out.push({ src: c.toDataURL('image/jpeg', digital ? 0.6 : 0.85), texto: digital ? txt.trim() : '' });
  }
  return out;
}
/* OCR no navegador (Tesseract, português): devolve o texto de cada página. */
async function exmOcr(paginas, aoAndar) {
  await exmScript(EXM_TESS); const w = await Tesseract.createWorker('por'), out = [];
  try { for (let i = 0; i < paginas.length; i++) { aoAndar && aoAndar(i + 1, paginas.length); const r = await w.recognize(paginas[i]); out.push((r.data.text || '').trim()); } } finally { await w.terminate(); }
  return out;
}
/* Uma foto (dataURL): acha a folha, endireita e já entra como página; o ajuste fino é depois, em "Editar". */
async function exmAddImg(src, ly) {
  const N = EXM.novo; if (!N) return; const im = src && await exmCarrega(src); if (!im) return;
  await new Promise(r => setTimeout(r, 30));
  const fonte = exmReduzImg(im, 2200).toDataURL('image/jpeg', 0.88), im2 = await exmCarrega(fonte);
  const cantos = exmAchaCantos(im2), orig = exmReduzImg(im2, 1300).toDataURL('image/jpeg', 0.72);
  const pagina = exmEndireita(im2, cantos, 1700, { filtro: 'quadro', forca: 0.6 }).toDataURL('image/jpeg', 0.82);
  if (EXM.novo === N) { N.fotos.push({ cantos, filtro: 'quadro', forca: 0.6, fonte, orig, pagina }); ly.refresh(); }
}
/* Câmera própria: tira quantas fotos quiser; depois de cada uma, Repetir / Continuar fotografando / Concluir. No fim, anexa todas. */
async function exmCamera(ly) {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { const f = ly.box.querySelector('[data-exm-arq][capture]'); if (f) f.click(); return; }
  let stream; try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 2800 }, height: { ideal: 2100 } }, audio: false }); }
  catch (er) { toast('Não consegui abrir a câmera. Use “Fotos ou PDF”.'); return; }
  const tiradas = []; let atual = null;
  const el = document.createElement('div'); el.className = 'exm-cam';
  el.innerHTML = `<div class="exm-cam-top"><span class="exm-cam-n small"></span><button type="button" class="btn icon exm-cam-b" data-c="x" aria-label="Fechar a câmera" data-tip="Fecha a câmera sem anexar as fotos">${icon('x')}</button></div>
    <video playsinline autoplay muted></video><img alt="Foto tirada" hidden>
    <div class="exm-cam-bar"><div class="exm-cam-live"><button type="button" class="exm-cam-sh" data-c="shot" aria-label="Tirar foto" data-tip="Tirar foto"></button><button type="button" class="btn exm-cam-b" data-c="fim" data-tip="Anexa as fotos já tiradas ao exame" hidden>Concluir</button></div>
      <div class="exm-cam-rev" hidden><button type="button" class="btn exm-cam-b" data-c="rep" data-tip="Descarta esta foto e volta a fotografar">Repetir</button><button type="button" class="btn exm-cam-b" data-c="mais" data-tip="Guarda esta foto e tira a próxima">Continuar fotografando</button><button type="button" class="btn exm-cam-b exm-cam-ok" data-c="ok" data-tip="Guarda esta foto e anexa todas ao exame">Concluir</button></div></div>`;
  document.body.appendChild(el);
  const v = el.querySelector('video'), im = el.querySelector('img'), live = el.querySelector('.exm-cam-live'), rev = el.querySelector('.exm-cam-rev'), fim = el.querySelector('[data-c=fim]'), n = el.querySelector('.exm-cam-n');
  v.srcObject = stream;
  const conta = () => { n.textContent = tiradas.length ? `${tiradas.length} ${tiradas.length === 1 ? 'foto' : 'fotos'}` : ''; fim.hidden = !tiradas.length; };
  const mostra = (rev_) => { live.hidden = rev_; rev.hidden = !rev_; v.hidden = rev_; im.hidden = !rev_; conta(); };
  const fecha = () => { stream.getTracks().forEach(t => t.stop()); el.remove(); };
  const anexa = async () => { const fs = tiradas.slice(); fecha(); if (!fs.length) return; EXM.novo.ocupado = true; ly.refresh(); for (const src of fs) await exmAddImg(src, ly); if (EXM.novo) { EXM.novo.ocupado = false; ly.refresh(); } };
  el.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-c]'); if (!b) return; const c = b.dataset.c;
    if (c === 'x') return fecha();
    if (c === 'shot') { const k = document.createElement('canvas'); k.width = v.videoWidth; k.height = v.videoHeight; k.getContext('2d').drawImage(v, 0, 0); atual = k.toDataURL('image/jpeg', 0.9); im.src = atual; return mostra(true); }
    if (c === 'rep') { atual = null; return mostra(false); }
    if (c === 'mais') { tiradas.push(atual); atual = null; return mostra(false); }
    if (c === 'ok') { tiradas.push(atual); atual = null; return anexa(); }
    if (c === 'fim') return anexa();
  });
  conta();
}
async function exmAddFotos(files, ly) {
  const N = EXM.novo; N.ocupado = true; ly.refresh();
  files = [...files].filter(f => /^image\//.test(f.type) || /\.pdf$/i.test(f.name) || f.type === 'application/pdf').sort((a, b) => (a.webkitRelativePath || a.name).localeCompare(b.webkitRelativePath || b.name, undefined, { numeric: true }));
  for (const f of files) {
    if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) {   // exame digital: entra direto, sem recorte
      try { for (const pg of await exmPdfPaginas(f)) { const im = await exmCarrega(pg.src); N.fotos.push({ orig: exmReduzImg(im, 1300).toDataURL('image/jpeg', 0.72), fonte: pg.src, cantos: [[0, 0], [1, 0], [1, 1], [0, 1]], filtro: 'original', forca: 0.6, pagina: pg.src, texto: pg.texto }); ly.refresh(); } }
      catch (er) { toast('Não consegui abrir o PDF ' + f.name); }
      continue;
    }
    await exmAddImg(await exmLerArquivo(f), ly);
  }
  N.ocupado = false; ly.refresh();
}
/* Editor (como o do iPhone): recorte proposto com cantos e bordas arrastáveis, filtros, intensidade e Girar.
   Devolve { cantos, filtro, forca, fonte, orig, pagina } ao confirmar, ou null se cancelar. */
function exmEditor({ fonte, orig, cantos, filtro = 'quadro', forca = 0.6, titulo = 'Editar' }) {
  return new Promise((resolve) => {
    let st = { fonte, orig, cantos: cantos.map(p => p.slice()), filtro, forca }, feito = false;
    const cssFiltro = () => st.filtro === 'pb' ? `grayscale(1) contrast(${1 + st.forca * 0.7}) brightness(1.05)` : st.filtro === 'quadro' ? `contrast(${1 + st.forca * 0.25}) brightness(${1 + st.forca * 0.12})` : 'none';
    const ptsStr = () => st.cantos.map(p => (p[0] * 100) + ',' + (p[1] * 100)).join(' ');
    const meio = (k) => { const a = st.cantos[k], b = st.cantos[(k + 1) % 4]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
    const corpo = () => `<div class="dh"><button class="btn icon" data-ed-x aria-label="Cancelar" data-tip="Cancelar">${icon('x')}</button><h2 class="grow" style="text-align:center">${esc(titulo)}</h2><button class="btn icon primary" data-ed-ok aria-label="Confirmar" data-tip="Confirmar o recorte e o filtro">${icon('ok')}</button></div>
      <div class="db exm-ed"><div class="exm-cv" data-exm-cv><img src="${st.fonte}" alt="Foto" draggable="false" style="filter:${cssFiltro()}"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><polygon class="exm-poly" points="${ptsStr()}"/></svg>
        ${[0, 1, 2, 3].map(k => `<i class="exm-hm" data-e="${k}" style="left:${meio(k)[0] * 100}%;top:${meio(k)[1] * 100}%" data-tip="Arraste a borda"></i>`).join('')}${st.cantos.map((p, k) => `<i class="exm-h" data-k="${k}" style="left:${p[0] * 100}%;top:${p[1] * 100}%" data-tip="Arraste o canto"></i>`).join('')}</div>
        <div class="exm-ed-f"><div class="seg" role="tablist">${[['original', 'Original'], ['quadro', 'Quadro branco'], ['pb', 'P&B']].map(([k, n]) => `<button type="button" class="${st.filtro === k ? 'on' : ''}" data-ed-f="${k}">${n}</button>`).join('')}</div>
        <input type="range" min="0" max="100" value="${Math.round(st.forca * 100)}" data-ed-forca ${st.filtro === 'original' ? 'disabled' : ''} aria-label="Intensidade do filtro" data-tip="Intensidade do filtro">
        <button type="button" class="btn sm" data-ed-gira data-tip="Gira a foto 90° para a direita">${icon('undo')} Girar</button></div></div>`;
    const ly = openLayer({ render: corpo, wide: true, onClose: () => { if (!feito) resolve(null); } });
    const cv = () => ly.box.querySelector('[data-exm-cv]');
    const redesenha = () => { const sc = ly.box.querySelector('.db'); const t = sc ? sc.scrollTop : 0; ly.refresh(); };
    ly.box.addEventListener('pointerdown', (e) => {
      const hc = e.target.closest?.('.exm-h'), he = e.target.closest?.('.exm-hm'); if (!hc && !he) return; e.preventDefault();
      const r = cv().getBoundingClientRect(), cl = (v) => Math.min(1, Math.max(0, v)), ini = st.cantos.map(p => p.slice()), x0 = e.clientX, y0 = e.clientY;
      const mv = (ev) => {
        const dx = (ev.clientX - x0) / r.width, dy = (ev.clientY - y0) / r.height;
        if (hc) { const k = Number(hc.dataset.k); st.cantos[k] = [cl(ini[k][0] + dx), cl(ini[k][1] + dy)]; }
        else { const k = Number(he.dataset.e), k2 = (k + 1) % 4; [k, k2].forEach(j => { st.cantos[j] = [cl(ini[j][0] + dx), cl(ini[j][1] + dy)]; }); }
        ly.box.querySelector('.exm-poly').setAttribute('points', ptsStr());
        ly.box.querySelectorAll('.exm-h').forEach((h, k) => { h.style.left = st.cantos[k][0] * 100 + '%'; h.style.top = st.cantos[k][1] * 100 + '%'; });
        ly.box.querySelectorAll('.exm-hm').forEach((h, k) => { const m = meio(k); h.style.left = m[0] * 100 + '%'; h.style.top = m[1] * 100 + '%'; });
      };
      const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); };
      window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
    });
    ly.box.addEventListener('input', (e) => { if (!e.target.closest?.('[data-ed-forca]')) return; st.forca = Number(e.target.value) / 100; const im = ly.box.querySelector('.exm-cv img'); if (im) im.style.filter = cssFiltro(); });
    ly.box.addEventListener('click', async (e) => {
      const f = e.target.closest?.('[data-ed-f]'); if (f) { st.filtro = f.dataset.edF; redesenha(); return; }
      if (e.target.closest?.('[data-ed-x]')) { ly.close(); return; }
      if (e.target.closest?.('[data-ed-gira]')) { const g = await exmGiraFoto(st.fonte, st.cantos), o = await exmGiraFoto(st.orig, st.cantos); st.fonte = g.src; st.orig = o.src; st.cantos = g.cantos; redesenha(); return; }
      if (e.target.closest?.('[data-ed-ok]')) {
        const im = await exmCarrega(st.fonte); if (!im) return;
        const pagina = exmEndireita(im, st.cantos, 1700, { filtro: st.filtro, forca: st.forca }).toDataURL('image/jpeg', 0.82);
        feito = true; ly.close(); resolve({ cantos: st.cantos, filtro: st.filtro, forca: st.forca, fonte: st.fonte, orig: st.orig, pagina });
      }
    });
  });
}
async function exmEditar(i, ly) {
  const f = EXM.novo.fotos[i]; if (!f) return;
  const r = await exmEditor({ fonte: f.fonte || f.orig, orig: f.orig, cantos: f.cantos, filtro: f.filtro, forca: f.forca, titulo: 'Editar · página ' + (i + 1) });
  if (r) { Object.assign(f, r); ly.refresh(); }
}
async function exmSalvarNovo(ly, manter) {
  const N = EXM.novo; if (!N.fotos.length) return;
  const cli = exmCli(); if (!cli) return toast('Sem conexão com o banco.');
  const row = { titulo: N.titulo.trim() || 'Exame ' + (N.data ? fmtDate(N.data) : 'sem data'), paciente: exmPessoa(), tipo: N.tipo, data_exame: N.data || null, paginas: N.fotos.map(f => f.pagina), originais: N.fotos.map(f => f.orig), texto_ocr: N.fotos.every(f => f.texto) ? N.fotos.map((f, i) => `--- página ${i + 1} ---\n${f.texto}`).join('\n\n') : '' };
  if (manter) { EXM.novo = { titulo: '', tipo: '', data: ymd(new Date()), fotos: [], ocupado: false, multi: true }; ly.refresh(); toast('Exame enviado em segundo plano. Pode mandar o próximo.'); }
  else { ly.close(); toast('Salvando o exame em segundo plano. Pode continuar.'); }
  exmGravaBg(row, cli);
}
/* Vários PDFs de uma vez: cada PDF vira um exame próprio (a IA preenche título, data, tipo e paciente). */
async function exmVariosPDFs(files, ly) {
  const cli = exmCli(); if (!cli) return toast('Sem conexão com o banco.');
  const N = EXM.novo, tipo = N ? N.tipo : '';
  toast(`Lendo ${files.length} ${files.length === 1 ? 'PDF' : 'PDFs'}…`); ly.close();
  for (const f of files) {
    try {
      const pgs = await exmPdfPaginas(f), imgs = [];   // PDF: as páginas já são o original; sem segunda cópia das imagens
      const nome = f.name.replace(/\.pdf$/i, '');
      exmGravaBg({ titulo: nome, paciente: exmPessoa(), tipo, data_exame: ymd(new Date()), paginas: pgs.map(p => p.src), originais: imgs, texto_ocr: pgs.every(p => p.texto) ? pgs.map((p, i) => `--- página ${i + 1} ---\n${p.texto}`).join('\n\n') : '' }, cli);
    } catch (er) { toast('Não consegui abrir ' + f.name); }
  }
}
/* Grava o exame no banco e processa (OCR + IA) em segundo plano. */
/* Fila de segurança (IndexedDB): o exame fica guardado no aparelho até o banco confirmar; se algo falhar ou a aba fechar, ele é reenviado ao abrir o app. */
const exmFila = (() => {
  const abre = () => new Promise((ok, no) => { const r = indexedDB.open('tempo-exames-fila', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const tx = async (modo, fn) => { const d = await abre(); return new Promise((ok, no) => { const t = d.transaction('f', modo), o = fn(t.objectStore('f')); t.oncomplete = () => ok(o && o.result); t.onerror = () => no(t.error); }); };
  return { put: (k, v) => tx('readwrite', s => s.put(v, k)), del: (k) => tx('readwrite', s => s.delete(k)),
    todos: async () => { const d = await abre(); return new Promise((ok) => { const out = []; const c = d.transaction('f').objectStore('f').openCursor(); c.onsuccess = () => { const x = c.result; if (x) { out.push({ k: x.key, v: x.value }); x.continue(); } else ok(out); }; c.onerror = () => ok(out); }); } };
})();
const EXM_ENVIANDO_FILA = new Set();
async function exmEnviaFila(k, row, cli) {
  if (EXM_ENVIANDO_FILA.has(k)) return; EXM_ENVIANDO_FILA.add(k);
  try {
    // 1/12: o banco devolve só os campos leves (antes devolvia o exame inteiro, com as imagens: 3 MB de volta por exame)
    // mesmo texto lido de um exame que já está no app: é o mesmo arquivo enviado de novo; não cria outra linha (1/12)
    const norm = (t) => String(t || '').replace(/--- página \d+ ---/g, '').replace(/\s+/g, ' ').trim();
    const meu = norm(row.texto_ocr);
    // mesmo texto, ou mesmo número de ficha do laudo (o primeiro "Ficha: 0000000000" de cada um): é o mesmo exame
    const ficha = (t) => (String(t || '').match(/Ficha:\s*(\d{8,12})/) || [])[1] || '';
    const minha = ficha(row.texto_ocr);
    const igual = meu.length > 80 ? (EXM.lista || []).find(x => norm(x.texto_ocr) === meu || (minha && ficha(x.texto_ocr) === minha)) : null;
    if (igual) { try { await exmFila.del(k); } catch (er) { /* já saiu */ } toast(`EXAME REPETIDO: “${igual.titulo || 'sem título'}” já está registrado. Não salvei de novo.`, { ms: 9000 }); return; }
    // o id nasce no aparelho e fica guardado na fila: se o banco gravou mas a resposta falhou (500/502/Load failed), o reenvio acha a mesma linha em vez de criar outra igual
    if (!row.id) { row.id = crypto.randomUUID(); try { await exmFila.put(k, row); } catch (er) { /* sem fila */ } }
    const jaExiste = async () => { const x = await cli.from('tempo_exames').select(EXM_SEM_IMG).eq('id', row.id).maybeSingle(); return x.data || null; };
    const grava = async () => { const x = await cli.from('tempo_exames').insert(row).select(EXM_SEM_IMG).single(); if (!x.error) return x; const ja = await jaExiste(); return ja ? { data: ja, error: null } : x; };
    let r = await grava();
    if (r.error) { await new Promise(ok => setTimeout(ok, 4000)); r = await grava(); }   // uma segunda tentativa antes de avisar
    const { data: leve, error } = r;
    if (error) { toast('Não consegui salvar o exame (' + error.message + '). Ele ficou guardado no aparelho e será reenviado ao abrir o app.', { ms: 10000 }); return; }
    try { await exmFila.del(k); } catch (er) { /* já salvo */ }
    EXM.lista = [leve, ...(EXM.lista || [])]; render(); toast('Exame salvo. Lendo as páginas em segundo plano.');
    const data = { ...leve, paginas: row.paginas, originais: row.originais };   // as imagens já estão aqui: não precisam voltar do banco
    if (exmMac()) exmManda(data); else toast('O PDF vai para o iCloud quando o app do Mac abrir esta tela.');
    if (!leve.resumo) exmSegundoPlano(data);   // se o banco já tinha este exame lido (reenvio), não lê de novo
  } catch (er) { toast('Não consegui salvar o exame agora. Ele ficou guardado no aparelho e será reenviado.', { ms: 10000 }); }
  finally { EXM_ENVIANDO_FILA.delete(k); }
}
/* Um exame por vez: vários PDFs de uma vez não disparam todos os envios juntos (derrubava o banco com 500/502). */
let EXM_CADEIA = Promise.resolve();
const exmNaCadeia = (fn) => { EXM_CADEIA = EXM_CADEIA.then(fn).catch(() => {}); return EXM_CADEIA; };
function exmGravaBg(row, cli) {
  (async () => {
    const k = 'e' + Date.now() + Math.random().toString(36).slice(2, 7);
    row.id = row.id || crypto.randomUUID();
    try { await exmFila.put(k, row); } catch (er) { /* sem IndexedDB: segue sem a rede de segurança */ }
    exmNaCadeia(() => exmEnviaFila(k, row, cli));
  })();
}
async function exmRetomaFila() {
  const cli = exmCli(); if (!cli) return;
  try { for (const x of await exmFila.todos()) exmNaCadeia(() => exmEnviaFila(x.k, x.v, cli)); } catch (er) { /* sem fila */ }
}
const exmNovoAbre = (multi) => {
  EXM.novo = { titulo: '', tipo: '', data: ymd(new Date()), fotos: [], ocupado: false, multi: !!multi };
  const ly = openLayer({ render: exmNovoHTML, wide: true, onClose: () => { EXM.novo = null; } });
  const sync = () => { const N = EXM.novo; if (!N) return; ly.box.querySelectorAll('[data-exm-f]').forEach(el => { N[el.dataset.exmF] = el.value; }); };
  ly.box.addEventListener('input', sync); ly.box.addEventListener('change', (e) => {
    const pf = e.target.closest?.('[data-exm-pdfs]'); if (pf && pf.files.length) { const fs = [...pf.files]; pf.value = ''; exmVariosPDFs(fs, ly); return; }
    const f = e.target.closest?.('[data-exm-arq]'); sync();
    if (f && f.files.length) { const fs = [...f.files]; f.value = ''; exmAddFotos(fs, ly); }
  });
  ly.box.addEventListener('click', (e) => {
    sync(); const N = EXM.novo;
    if (e.target.closest?.('[data-exm-cam]')) { exmCamera(ly); return; }
    const t = e.target.closest?.('[data-exm-tira]'); if (t) { N.fotos.splice(Number(t.dataset.exmTira), 1); ly.refresh(); return; }
    const c = e.target.closest?.('[data-exm-cantos]'); if (c) { exmEditar(Number(c.dataset.exmCantos), ly); return; }
    const w = e.target.closest?.('[data-exm-inteira]'); if (w) { const f = N.fotos[Number(w.dataset.exmInteira)]; exmCarrega(f.fonte || f.orig).then(im => { f.cantos = [[0, 0], [1, 0], [1, 1], [0, 1]]; f.pagina = exmEndireita(im, f.cantos).toDataURL('image/jpeg', 0.82); ly.refresh(); }); return; }
    if (e.target.closest?.('[data-exm-salva-mais]')) { exmSalvarNovo(ly, true); return; }
    if (e.target.closest?.('[data-exm-salva]')) exmSalvarNovo(ly);
  });
};
ACTIONS['exm-novo'] = () => exmNovoAbre(false);

/* ---------- exame aberto ---------- */
function exmRecorte(src, r) {
  const [x, y, w, h] = (Array.isArray(r) && r.length === 4 ? r : [0, 0, 1, 1]).map(Number);
  if (!(w > 0 && h > 0)) return `<img src="${src}" alt="">`;
  return `<div class="exm-rec" style="aspect-ratio:${(w / h) * 0.707}"><div style="background-image:url('${src}');background-size:${100 / w}% ${100 / h}%;background-position:${w >= 1 ? 0 : (x / (1 - w)) * 100}% ${h >= 1 ? 0 : (y / (1 - h)) * 100}%"></div></div>`;
}
function exmBlocoHTML(b, pags) {
  const tit = b.titulo ? `<h4 class="exm-bt">${esc(b.titulo)}</h4>` : '';
  if (b.t === 'tabela') return `<div class="exm-bl">${tit}<div class="exm-tab-w"><table class="exm-tab"><thead><tr>${(b.colunas || []).map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${(b.linhas || []).map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`;
  if (b.t === 'grafico' || b.t === 'imagem') { const src = pags[(Number(b.pagina) || 1) - 1]; return `<div class="exm-bl">${tit}${src ? exmRecorte(src, b.recorte) : '<div class="muted small">Página não encontrada.</div>'}${b.descricao ? `<div class="small muted">${esc(b.descricao)}</div>` : ''}</div>`; }
  return `<div class="exm-bl">${tit}<div class="exm-txt">${esc(b.texto || '')}</div></div>`;
}
/* Seção dobrável no padrão do app: chevron dentro de círculo; fechada por padrão (aberta: resumo e atenção). */
const exmBlocosCorpo = (e) => Array.isArray(e.paginas) || !(e.blocos || []).some(b => b.t === 'grafico' || b.t === 'imagem') ? (e.blocos || []).map(b => exmBlocoHTML(b, e.paginas || [])).join('') : '<div class="small muted">Carregando as imagens…</div>';
const exmPagsCorpo = (e) => Array.isArray(e.paginas) ? `<div class="exm-thumbs">${e.paginas.map((p, i) => `<img src="${p}" alt="Página ${i + 1}" data-exm-pag="${i}">`).join('')}</div>` : '<div class="small muted">Carregando as páginas…</div>';
const exmSec = (titulo, corpo, { aberto = false, cls = '', nota = '', lazy = '' } = {}) => `<section class="exm-sec ${cls}" data-exm-sec ${lazy ? `data-exm-lazy="${lazy}"` : ''}><div class="exm-sh" data-exm-fold data-tip="${aberto ? 'Fechar' : 'Abrir'} esta seção"><button type="button" class="btn sm ghost gg-tg" aria-expanded="${aberto}" aria-label="${aberto ? 'Fechar' : 'Abrir'} ${esc(titulo)}">${icon(aberto ? 'chevD' : 'chevR')}</button><h3>${titulo}</h3>${nota ? `<span class="small muted">${nota}</span>` : ''}</div><div class="exm-sb" ${aberto ? '' : 'hidden'}>${corpo}</div></section>`;
function exmDetalheHTML(e) {
  const atn = (e.atencao || []).length ? exmSec('Pontos de atenção', `<ul>${e.atencao.map(a => `<li>${esc(a)}</li>`).join('')}</ul>`, { aberto: true, cls: 'exm-sec-atn' }) : '';
  const res = exmSec('Resumo', e.resumo ? `<p>${esc(e.resumo)}</p>` : `<p class="muted">Ainda sem resumo. Use “Colar resultado da IA”: copie as instruções, mande as páginas para o GPT e cole a resposta.</p>`, { aberto: true });
  return `<div class="dh"><div class="grow"><span class="small muted">${[e.tipo, e.laboratorio, e.medico].filter(Boolean).map(esc).join(' · ') || '&nbsp;'}</span><h2 style="margin-top:2px">${esc(exmTitulo({ ...e, titulo: e.titulo || 'Exame' }))}</h2></div>
    <button class="btn sm" data-exm-ia data-tip="A IA lê as páginas e propõe título, data, tipo, palavras-chave e resumo para você conferir">${icon('faisca')} Ler com IA</button><button class="btn sm" data-exm-pdf data-tip="Baixa o PDF com todas as páginas">Baixar PDF</button><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div>
  <div class="db stack" style="gap:14px">${res}${atn}
    ${(e.blocos || []).length ? exmSec('O que está escrito no exame', exmBlocosCorpo(e), { lazy: 'blocos' }) : ''}
    ${exmSec('Páginas', exmPagsCorpo(e), { lazy: 'pags', nota: Array.isArray(e.paginas) ? e.paginas.length : '' })}
    ${exmSec('Resultado da IA', `<div class="small muted">Copie as instruções, mande as páginas (ou o PDF) para o GPT e cole aqui a resposta.</div>
      <div class="row" style="gap:8px;margin:8px 0"><button class="btn sm" data-exm-copia data-tip="Copia as instruções e o formato para colar no GPT">Copiar instruções</button><span class="grow"></span><button class="btn sm primary" data-exm-cola data-tip="Lê o JSON colado e preenche resumo, pontos de atenção e conteúdo">Colar resultado da IA</button></div>
      <textarea class="input" rows="5" data-exm-json placeholder="Cole aqui o JSON que o GPT devolveu…"></textarea><div class="small" data-exm-msg></div>`)}
    ${exmSec('Texto lido das páginas', `${e.texto_ocr ? `<div class="exm-txt small" style="margin-top:8px">${esc(e.texto_ocr)}</div>` : ''}<div style="margin-top:8px"><button class="btn sm" data-exm-ocr data-tip="Lê de novo o texto das páginas (funciona no navegador, sem custo)">Ler o texto de novo</button></div>`, { nota: e.texto_ocr ? 'OCR / PDF' : 'ainda não lido' })}
    ${exmSec('Palavras-chave', `${(e.palavras || []).length ? `<div class="exm-kw">${e.palavras.map(k => `<button type="button" class="exm-k" data-exm-kw="${esc(k)}" data-tip="Buscar exames com esta palavra">${esc(k)}</button>`).join('')}</div>` : '<div class="small muted">Sem palavras-chave. Elas vêm da leitura da IA, ou você escreve em “Editar dados”.</div>'}`)}
    <div class="row" style="gap:8px;justify-content:space-between"><span class="row" style="gap:8px"><button class="btn sm ghost" data-exm-edita>${icon('edit')} Editar dados</button><button class="btn sm ghost" data-exm-sim data-tip="Mostrar só os exames iguais a este, ao longo dos anos">${icon('layers')} Ver similares</button></span><button class="btn sm ghost" data-exm-apaga data-tip="Apaga este exame do app (a cópia no iCloud não é apagada)">${icon('trash')} Apagar</button></div></div>`;
}
function exmLimpaJSON(t) { t = String(t || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim(); const a = t.indexOf('{'), b = t.lastIndexOf('}'); return a >= 0 && b > a ? t.slice(a, b + 1) : t; }
/* Janela "Dados do exame" (usada na lista e dentro do exame). */
function exmEditaDados(e, ly) {
      const l4 = openLayer({ html: `<div class="dh"><h2>Dados do exame</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div><div class="db stack" style="gap:10px">
        <select class="input" data-ed="paciente" data-tip="De quem é este exame"><option value="Rafael" ${(e.paciente || 'Rafael') === 'Rafael' ? 'selected' : ''}>Exame do Rafael</option><option value="Tulio" ${e.paciente === 'Tulio' ? 'selected' : ''}>Exame do Tulio</option></select><input class="input" data-ed="titulo" placeholder="Nome" value="${esc(e.titulo || '')}"><input class="input" data-ed="tipo" list="exm-tipos" placeholder="Tipo" value="${esc(e.tipo || '')}">${exmTiposLista()}
        <input class="input" type="date" data-ed="data_exame" value="${esc(e.data_exame || '')}"><input class="input" data-ed="laboratorio" placeholder="Laboratório / clínica" value="${esc(e.laboratorio || '')}"><input class="input" data-ed="medico" placeholder="Médico" value="${esc(e.medico || '')}">
        <input class="input" data-ed="palavras" placeholder="Palavras-chave, separadas por vírgula" value="${esc((e.palavras || []).join(', '))}"><textarea class="input" rows="4" data-ed="resumo" placeholder="Resumo">${esc(e.resumo || '')}</textarea><textarea class="input" rows="4" data-ed="atencao" placeholder="Pontos de atenção, um por linha">${esc((e.atencao || []).join('\n'))}</textarea></div>
        <div class="df"><button class="btn primary" data-ed-ok>Salvar</button></div>` });
      l4.box.addEventListener('click', async (e2) => {
        if (!e2.target.closest?.('[data-ed-ok]')) return; const patch = { updated_at: new Date().toISOString() };
        l4.box.querySelectorAll('[data-ed]').forEach(el => { const k = el.dataset.ed; patch[k] = k === 'data_exame' ? (el.value || null) : k === 'palavras' ? el.value.split(',').map(x => x.trim()).filter(Boolean) : k === 'atencao' ? el.value.split('\n').map(x => x.trim()).filter(Boolean) : el.value.trim(); });
        const { error } = await exmCli().from('tempo_exames').update(patch).eq('id', e.id); if (error) return toast('Erro: ' + error.message);
        Object.assign(e, patch); const i = (EXM.lista || []).findIndex(x => x.id === e.id); if (i >= 0) Object.assign(EXM.lista[i], patch); l4.close(); ly && ly.refresh(); render();
      });
}
async function exmAbre(id) {
  let e = await exmCompleto(id); if (!e) return toast('Não consegui abrir o exame.');
  const ly = openLayer({ wide: true, render: () => exmDetalheHTML(e), onClose: () => { if (EXM.aberto && EXM.aberto.ly === ly) EXM.aberto = null; } });
  EXM.aberto = { e, ly };
  ly.box.addEventListener('click', async (ev) => {
    const fold = ev.target.closest?.('[data-exm-fold]');
    if (fold) { const sec = fold.closest('[data-exm-sec]'), corpo = sec.querySelector(':scope > .exm-sb'), btn = fold.querySelector('button'), abre = corpo.hidden; corpo.hidden = !abre; btn.setAttribute('aria-expanded', abre); btn.innerHTML = icon(abre ? 'chevD' : 'chevR'); fold.title = (abre ? 'Fechar' : 'Abrir') + ' esta seção';
      if (abre && !Array.isArray(e.paginas)) { await exmGarantePaginas(e); ly.box.querySelectorAll('[data-exm-lazy]').forEach(sx => { const c = sx.querySelector(':scope > .exm-sb'); c.innerHTML = sx.dataset.exmLazy === 'pags' ? exmPagsCorpo(e) : exmBlocosCorpo(e); if (sx.dataset.exmLazy === 'pags') { const n = sx.querySelector('.exm-sh .small'); if (n) n.textContent = e.paginas.length; } }); }
      return; }
    if (ev.target.closest?.('[data-exm-pdf]')) return exmBaixaPDF(e);
    const pg = ev.target.closest?.('[data-exm-pag]'); if (pg) { const l3 = openLayer({ html: `<div class="dh"><h2>Página ${Number(pg.dataset.exmPag) + 1}</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div><div class="db"><img src="${e.paginas[Number(pg.dataset.exmPag)]}" style="width:100%;height:auto" alt=""></div>`, wide: true }); return; }
    if (ev.target.closest?.('[data-exm-ocr]')) { exmFazOcr(e, ly); return; }
    if (ev.target.closest?.('[data-exm-ia]')) { exmLerIA(e, ly); return; }
    const kw = ev.target.closest?.('[data-exm-kw]'); if (kw) { EXM.q = kw.dataset.exmKw; EXM.tipo = ''; EXM.ano = ''; while (layers.length) topLayer().close(); if (S.route !== 'exames') go('exames'); else render(); return; }
    if (ev.target.closest?.('[data-exm-copia]')) { try { await navigator.clipboard.writeText(EXM_PROMPT()); toast('Instruções copiadas. Cole no GPT junto com as páginas.'); } catch (er) { toast('Não consegui copiar.'); } return; }
    if (ev.target.closest?.('[data-exm-cola]')) {
      const msg = ly.box.querySelector('[data-exm-msg]'), raw = ly.box.querySelector('[data-exm-json]').value; let j;
      try { j = JSON.parse(exmLimpaJSON(raw)); } catch (er) { msg.textContent = 'Não consegui ler: o texto colado não é um JSON válido.'; return; }
      exmProposta(e, j, ly); return;
    }
    if (ev.target.closest?.('[data-exm-edita]')) { exmEditaDados(e, ly); return; }
    if (ev.target.closest?.('[data-exm-sim]')) { exmVerSimilares(e); return; }
    if (ev.target.closest?.('[data-exm-apaga]')) {
      const bt = ev.target.closest('[data-exm-apaga]'); if (!bt.dataset.certo) { bt.dataset.certo = '1'; bt.textContent = 'Apagar mesmo? (a cópia no iCloud fica)'; return; }
      const { error } = await exmCli().from('tempo_exames').delete().eq('id', e.id); if (error) return toast('Erro: ' + error.message);
      EXM.lista = (EXM.lista || []).filter(x => x.id !== e.id); ly.close(); render();
    }
  });
}
ACTIONS['exm-abre'] = (el) => exmAbre(el.dataset.id);

/* Proposta da IA (lida pelo app ou colada): você confere e edita tudo antes de aplicar. */
/* Segundo plano: lê o texto (OCR), manda pra IA e grava tudo sozinho; avisa ao terminar. */
let EXM_VAGAS = 2; const EXM_ESPERA = [];
const exmPegaVaga = () => EXM_VAGAS > 0 ? (EXM_VAGAS--, Promise.resolve()) : new Promise(ok => EXM_ESPERA.push(ok));
const exmSoltaVaga = () => { const p = EXM_ESPERA.shift(); if (p) p(); else EXM_VAGAS++; };
async function exmSegundoPlano(e) {
  EXM.proc = EXM.proc || new Set(); EXM.proc.add(e.id); render();
  await exmPegaVaga();   // no máximo 2 exames lendo ao mesmo tempo (30 de uma vez não estoura o limite da IA)
  try {
    if (!(e.texto_ocr || '').trim()) await exmFazOcr(e, null, true);
    const ok = await exmLerIA(e, null, true, true);
    if (ok) toast(`Exame “${e.titulo || 'sem título'}” pronto: tudo preenchido pela IA.`);
    else if (ok === false) toast('O texto foi lido, mas a IA ainda não preencheu: abra o exame para tentar de novo.');
  } finally { exmSoltaVaga(); EXM.proc.delete(e.id); render(); }
}
async function exmAutoAplica(e, j) {
  const pal = Array.isArray(j.palavras) ? j.palavras.map(String).filter(Boolean) : [], atn = Array.isArray(j.atencao) ? j.atencao.map(String).filter(Boolean) : [];
  const quem = exmQuem(j.paciente, e.paciente || 'Rafael');
  const patch = { paciente: quem, titulo: String(j.titulo || e.titulo || '').trim() || e.titulo, tipo: exmTipoDe(j.tipo, e.tipo), data_exame: /^\d{4}-\d{2}-\d{2}$/.test(j.data || '') ? j.data : (e.data_exame || null), laboratorio: String(j.laboratorio || e.laboratorio || ''), medico: String(j.medico || e.medico || ''), palavras: pal, resumo: String(j.resumo || ''), atencao: atn, blocos: Array.isArray(j.blocos) ? j.blocos.filter(b => b && typeof b === 'object') : [], updated_at: new Date().toISOString() };
  const { error } = await exmCli().from('tempo_exames').update(patch).eq('id', e.id); if (error) { toast('Erro: ' + error.message); return false; }
  const mudou = (e.paciente || 'Rafael') !== quem;
  Object.assign(e, patch); const i = (EXM.lista || []).findIndex(x => x.id === e.id); if (i >= 0) Object.assign(EXM.lista[i], patch);
  /* exame repetido: mesma pessoa, mesma data e mesmo nome de outro exame que já está no app */
  try {
    const igual = (EXM.lista || []).find(x => x.id !== e.id && (x.paciente || 'Rafael') === quem && x.data_exame && x.data_exame === e.data_exame && exmChave(x) === exmChave(e));
    if (igual && typeof addNotice === 'function') {
      addNotice({ kind: 'exame', key: 'exm-dup:' + e.id, title: 'EXAME REPETIDO: ' + exmTitulo(e), body: 'Já existe um exame com a mesma pessoa, data e nome.', entity: 'exame', entity_id: e.id, data: { outro: igual.id } }, true);
      toast('EXAME REPETIDO', { ms: 8000 });
    }
  } catch (er) { console.warn('exame repetido', er); }
  if (mudou) toast(`Este exame é do ${quem}: foi para “Exames do ${quem === 'Tulio' ? 'Tulio' : 'Rafa'}”.`, { ms: 7000 });
  return true;
}
function exmProposta(e, j, ly) {
  const tipoOk = exmTipoDe(j.tipo, e.tipo);
  const dataOk = /^\d{4}-\d{2}-\d{2}$/.test(j.data || '') ? j.data : (e.data_exame || '');
  const pal = Array.isArray(j.palavras) ? j.palavras.map(String).filter(Boolean) : [], atn = Array.isArray(j.atencao) ? j.atencao.map(String).filter(Boolean) : [];
  const blocos = Array.isArray(j.blocos) ? j.blocos.filter(b => b && typeof b === 'object') : [];
  const l = openLayer({ wide: true, html: `<div class="dh"><h2>Proposta da leitura</h2><span class="small muted">confira e edite antes de aplicar</span><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div>
    <div class="db stack" style="gap:10px"><div class="exm-form"><input class="input" data-p="titulo" placeholder="Título" value="${esc(String(j.titulo || e.titulo || ''))}"><input class="input" data-p="tipo" list="exm-tipos" placeholder="Tipo" value="${esc(tipoOk)}">${exmTiposLista()}<input class="input" type="date" data-p="data_exame" value="${esc(dataOk)}"></div>
      <div class="exm-form" style="grid-template-columns:1fr 1fr"><input class="input" data-p="laboratorio" placeholder="Laboratório / clínica" value="${esc(String(j.laboratorio || e.laboratorio || ''))}"><input class="input" data-p="medico" placeholder="Médico" value="${esc(String(j.medico || e.medico || ''))}"></div>
      <label class="small muted">Palavras-chave (separadas por vírgula)</label><input class="input" data-p="palavras" value="${esc(pal.join(', '))}">
      <label class="small muted">Resumo</label><textarea class="input" rows="5" data-p="resumo">${esc(String(j.resumo || ''))}</textarea>
      <label class="small muted">Pontos de atenção (um por linha)</label><textarea class="input" rows="4" data-p="atencao">${esc(atn.join('\n'))}</textarea>
      <div class="small muted">${blocos.length} ${blocos.length === 1 ? 'bloco' : 'blocos'} de conteúdo (texto, tabelas, gráficos e imagens) serão guardados com o exame.</div></div>
    <div class="df"><button class="btn primary" data-p-ok data-tip="Grava tudo no exame; depois você ainda pode editar">Aplicar</button></div>` });
  l.box.addEventListener('click', async (ev) => {
    if (!ev.target.closest?.('[data-p-ok]')) return;
    const patch = { blocos, paciente: exmQuem(j.paciente, e.paciente || 'Rafael'), updated_at: new Date().toISOString() };
    l.box.querySelectorAll('[data-p]').forEach(el => { const k = el.dataset.p; patch[k] = k === 'data_exame' ? (el.value || null) : k === 'palavras' ? el.value.split(',').map(x => x.trim()).filter(Boolean) : k === 'atencao' ? el.value.split('\n').map(x => x.trim()).filter(Boolean) : el.value.trim(); });
    const { error } = await exmCli().from('tempo_exames').update(patch).eq('id', e.id); if (error) return toast('Erro: ' + error.message);
    Object.assign(e, patch); const i = (EXM.lista || []).findIndex(x => x.id === e.id); if (i >= 0) Object.assign(EXM.lista[i], patch);
    l.close(); ly && ly.refresh(); render(); toast('Exame atualizado');
  });
}
/* Leitura automática (precisa da chave da IA no servidor). Sem chave, avisa e o caminho é copiar as instruções para o GPT. */
async function exmLerIA(e, ly, silencioso, auto) {
  if (!((e.texto_ocr || '').replace(/--- página \d+ ---/g, '').trim().length >= 120)) await exmGarantePaginas(e);
  const usaTexto = (e.texto_ocr || '').replace(/--- página \d+ ---/g, '').trim().length >= 120;
  const paginas = usaTexto ? [] : await Promise.all((e.paginas || []).slice(0, 8).map(async (p) => { const im = await exmCarrega(p); return im ? exmReduzImg(im, 1400).toDataURL('image/jpeg', 0.72) : null; }));
  try {
    if (!silencioso) toast('Lendo o exame…');
    const token = await bankToken(); const r = await fetch('/api/exames/ler', { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify({ ...(usaTexto ? { texto: e.texto_ocr.slice(0, 60000) } : { paginas: paginas.filter(Boolean) }), tipos: exmTipos(), nomes: [...new Set((EXM.lista || []).filter(x => x.id !== e.id && x.resumo).map(x => x.titulo).filter(Boolean))].slice(0, 150) }) });
    const j = await r.json().catch(() => ({}));
    if (r.status === 501) { toast(auto ? 'Exame salvo e texto lido. A IA ainda não está ligada (falta a chave no Vercel).' : 'A leitura automática ainda não está ligada. Use “Copiar instruções” e o GPT.'); return auto ? null : undefined; }
    if (!r.ok) { toast('Não consegui ler: ' + (j.error || r.status)); return auto ? false : undefined; }
    if (typeof iaRegistrarUso === 'function' && j.usage) iaRegistrarUso({ usage: j.usage, model: j.model, origem: 'exames', q: 'Leitura de exame' + (e.titulo ? ': ' + e.titulo : ''), img: !usaTexto, n: 0 });
    let obj; try { obj = JSON.parse(exmLimpaJSON(j.texto)); } catch (er) {
      if (!e._tentouJson) { e._tentouJson = true; return exmLerIA(e, ly, silencioso, auto); }   // resposta fora do formato: tenta de novo uma vez sozinho
      console.warn('IA fora do formato', (j.texto || '').slice(0, 300), (j.texto || '').slice(-200));
      toast('A IA respondeu fora do formato. Tente de novo.'); return auto ? false : undefined; }
    if (auto) return await exmAutoAplica(e, obj);
    exmProposta(e, obj, ly);
  } catch (er) { if (!silencioso) toast('Não consegui ler agora.'); if (auto) return false; }
}

/* Lê o texto das páginas (OCR) e guarda no exame: vira busca e alimenta a IA com texto, bem mais barato que imagem. */
async function exmFazOcr(e, ly, quieto) {
  try {
    await exmGarantePaginas(e);
    if (!quieto) toast('Lendo o texto das páginas…');
    const textos = await exmOcr(e.paginas || [], (i, n) => { if (n > 1 && !quieto) toast(`Lendo o texto: página ${i} de ${n}…`); });
    const t = textos.map((x, i) => `--- página ${i + 1} ---\n${x}`).join('\n\n');
    const { error } = await exmCli().from('tempo_exames').update({ texto_ocr: t, updated_at: new Date().toISOString() }).eq('id', e.id); if (error) return toast('Erro: ' + error.message);
    e.texto_ocr = t; const i = (EXM.lista || []).findIndex(x => x.id === e.id); if (i >= 0) EXM.lista[i].texto_ocr = t;
    ly && ly.refresh(); if (!quieto) toast('Texto lido');
  } catch (er) { toast('Não consegui ler o texto das páginas agora.'); }
}

/* Saúde (placeholder): páginas que vêm do backlog. O conteúdo entra aqui quando o Tulio passar os pontos. */
const saudeEmBreve = (titulo, icone, linhas) => () => ({ title: titulo, html: `<div class="empty">${icon(icone)}<b>${esc(titulo)}</b><span>Em breve. ${linhas.map(esc).join(' ')}</span></div>` });
VIEWS.saudeciclo = saudeEmBreve('Ciclo da Alice', 'calendar', ['Vai mostrar os dias de menstruação, o intervalo entre elas, a duração do ciclo, os dias de TPM e os dias de cistite perto da menstruação.']);
VIEWS.saudesono = saudeEmBreve('Sono', 'clock', ['Página reservada; o conteúdo entra quando você passar os pontos.']);
VIEWS.saudenutri = saudeEmBreve('Nutrição', 'layers', ['Página reservada; o conteúdo entra quando você passar os pontos.']);
VIEWS.saudeacad = saudeEmBreve('Academia', 'chart', ['Página reservada; o conteúdo entra quando você passar os pontos.']);

/* "Enviar mais de um exame": cada arquivo escolhido (PDF ou foto) vira um exame próprio, na ordem do nome. A IA preenche tudo sozinha. */
document.addEventListener('change', (ev) => {
  const f = ev.target.closest?.('[data-exm-varios-arq]'); if (!f || !f.files.length) return;
  const fs = [...f.files]; f.value = ''; exmVariosArquivos(fs);
});
async function exmVariosArquivos(files) {
  const cli = exmCli(); if (!cli) return toast('Sem conexão com o banco.');
  files = files.filter(f => /^image\//.test(f.type) || f.type === 'application/pdf' || /\.pdf$/i.test(f.name)).sort((a, b) => (a.webkitRelativePath || a.name).localeCompare(b.webkitRelativePath || b.name, undefined, { numeric: true }));
  if (!files.length) return toast('Nenhum PDF ou foto encontrado.');
  let feitos = 0, falhas = 0;
  for (const f of files) {
    toast(`Enviando exame ${feitos + falhas + 1} de ${files.length}…`, { ms: 4000 });
    try {
      const nome = f.name.replace(/\.[a-z0-9]+$/i, ''); let paginas = [], originais = [], textos = [];
      if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) {
        const pgs = await exmPdfPaginas(f);
        for (const pg of pgs) { paginas.push(pg.src); textos.push(pg.texto); }   // PDF: sem segunda cópia das imagens
      } else {
        const src = await exmLerArquivo(f), im = src && await exmCarrega(src); if (!im) throw new Error('imagem');
        const fonte = exmReduzImg(im, 2200).toDataURL('image/jpeg', 0.88), im2 = await exmCarrega(fonte), cantos = exmAchaCantos(im2);
        paginas.push(exmEndireita(im2, cantos, 1700, { filtro: 'quadro', forca: 0.6 }).toDataURL('image/jpeg', 0.82)); originais.push(exmReduzImg(im2, 1300).toDataURL('image/jpeg', 0.72)); textos.push('');
      }
      exmGravaBg({ titulo: nome, paciente: exmPessoa(), tipo: '', data_exame: ymd(new Date()), paginas, originais, texto_ocr: textos.every(Boolean) ? textos.map((t, i) => `--- página ${i + 1} ---\n${t}`).join('\n\n') : '' }, cli);
      feitos++;
    } catch (er) { falhas++; }
    await new Promise(r => setTimeout(r, 50));
  }
  toast(`${feitos} ${feitos === 1 ? 'exame enviado' : 'exames enviados'}${falhas ? `, ${falhas} com erro` : ''}. A IA preenche um por um em segundo plano.`, { ms: 9000 });
}
