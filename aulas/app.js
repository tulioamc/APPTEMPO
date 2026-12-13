(function () {
  const $ = s => document.querySelector(s), app = $('#app');
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const btn = (label, fn, cls, dica) => { const b = el('button', cls, label); if (dica) b.title = dica; b.onclick = fn; return b; };
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => (Math.random() * 16 | 0).toString(16)));
  const esc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const tempo = s => { s = Math.round(s || 0); return s < 60 ? s + 's' : Math.floor(s / 60) + 'min ' + String(s % 60).padStart(2, '0') + 's'; };
  const tarefaDe = id => MATERIAS.flatMap(m => m.tarefas).find(t => t.id === id);

  /* ---------- dados: ficam no aparelho e, com login, sobem para o Supabase ---------- */
  const KEY = 'aulas.sessoes';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } };
  let sessoes = load(), sb = null, user = null, pushT = null, status = '';
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(sessoes)); } catch (e) { status = 'Memória do aparelho cheia'; } };
  function salvar(s) { s.updated = Date.now(); persist(); clearTimeout(pushT); pushT = setTimeout(sync, 2500); }
  async function sync() {
    if (!user) return;
    const { data, error } = await sb.from('aulas_sessoes').select('id,dados');
    if (error) { status = 'Não consegui sincronizar: ' + error.message; return; }
    const remoto = new Map(data.map(r => [r.id, r.dados]));
    remoto.forEach((d, id) => { const i = sessoes.findIndex(s => s.id === id); if (i < 0) sessoes.push(d); else if (d.updated > sessoes[i].updated && sessoes[i] !== S) sessoes[i] = d; });
    const sobe = sessoes.filter(s => !remoto.has(s.id) || s.updated > remoto.get(s.id).updated);
    if (sobe.length) { const r = await sb.from('aulas_sessoes').upsert(sobe.map(s => ({ id: s.id, user_id: user.id, dados: s, updated_at: new Date(s.updated).toISOString() }))); if (r.error) { status = 'Não consegui salvar na nuvem: ' + r.error.message; return; } }
    status = 'Salvo na nuvem'; persist();
  }
  try {
    sb = supabase.createClient('https://bhupkabvbblcrmdlaukb.supabase.co', 'sb_publishable_uSTceFT6P2pGQP2Rgmkpqg_2tzqTKm9');
    sb.auth.getSession().then(r => { user = r.data.session && r.data.session.user; sync(); });
  } catch (e) { sb = null; }

  /* ---------- voz ---------- */
  function falar(t) { if (!window.speechSynthesis) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(String(t)); u.lang = 'pt-BR'; u.rate = .75; speechSynthesis.speak(u); }

  /* ---------- desenho ---------- */
  function pintar(cv, strokes) {
    const g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height);
    for (const s of strokes) {
      g.globalCompositeOperation = s.e ? 'destination-out' : 'source-over';
      g.strokeStyle = '#161616'; g.lineCap = g.lineJoin = 'round'; g.lineWidth = s.e ? 36 : 6;
      const p = s.p; g.beginPath(); g.moveTo(p[0], p[1]);
      for (let i = 0; i < p.length; i += 2) g.lineTo(p[i] + .1, p[i + 1]);
      g.stroke();
    }
    g.globalCompositeOperation = 'source-over';
  }
  let canetaVista = false;
  function ligaDesenho(cv, strokes, borracha, mudou) {
    let atual = null, id = null;
    const pos = e => { const r = cv.getBoundingClientRect(); return [Math.round((e.clientX - r.left) * cv.width / r.width), Math.round((e.clientY - r.top) * cv.height / r.height)]; };
    cv.onpointerdown = e => {
      if (e.pointerType === 'pen') canetaVista = true; else if (e.pointerType === 'touch' && canetaVista) return; // palma da mão na mesa
      if (atual) return; e.preventDefault(); id = e.pointerId; try { cv.setPointerCapture(id); } catch (x) {}
      atual = { e: borracha() || e.button === 5 || !!(e.buttons & 32) ? 1 : 0, p: pos(e) }; strokes.push(atual); pintar(cv, strokes);
    };
    cv.onpointermove = e => { if (!atual || e.pointerId !== id) return; e.preventDefault(); atual.p.push(...pos(e)); pintar(cv, strokes); };
    cv.onpointerup = cv.onpointercancel = e => { if (e.pointerId !== id || !atual) return; atual = null; mudou(); };
    pintar(cv, strokes);
  }

  /* ---------- desenhos do conteúdo ---------- */
  function blocos(n, h) {
    const d = Math.floor(n / 10), u = n % 10, W = d * 52 + u * 46 + 10;
    let s = '';
    for (let i = 0; i < d; i++) for (let k = 0; k < 10; k++) s += `<rect x="${i * 52 + 5}" y="${5 + k * 19}" width="32" height="19" fill="#ccc" stroke="#161616" stroke-width="2.5"/>`;
    for (let i = 0; i < u; i++) s += `<circle cx="${d * 52 + 25 + i * 46}" cy="175" r="19" fill="#161616"/>`;
    return `<svg viewBox="0 0 ${W} 200" width="${W * h / 200}" height="${h}">${s}</svg>`;
  }
  const PATH = { '2': ['M148 190 C152 75 392 75 386 200 C383 270 285 335 142 470 L395 470'], '5': ['M172 100 L157 275 C255 220 372 260 370 355 C368 455 215 470 140 400', 'M172 100 L370 100'] };
  function traco(d, modo) {
    const paths = PATH[d], inicio = d === '2' ? [[148, 190]] : [[172, 100], [210, 58]];
    const bola = (x, y, t) => `<circle cx="${x}" cy="${y}" r="19" fill="#777"/>` + (t ? `<text x="${x}" y="${y + 8}" text-anchor="middle" font-size="24" fill="#fff">${t}</text>` : '');
    const seta = (x1, y1, x2, y2) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="#161616" stroke-width="6" marker-end="url(#pt)"/>`;
    const um = (dx, dy, k, guia) => `<g transform="translate(${dx} ${dy}) scale(${k})" fill="none" stroke-linecap="round" stroke-linejoin="round">${paths.map(p => (guia ? `<path d="${p}" stroke="#ddd" stroke-width="52"/>` : '') + `<path d="${p}" stroke="#555" stroke-width="${guia ? 3 : 9}" stroke-dasharray="${guia ? '8 10' : '1 26'}"/>`).join('')}</g>`;
    const def = '<defs><marker id="pt" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0L10 5L0 10z"/></marker></defs>';
    let c = '';
    if (modo === 'guia') c = um(0, 0, 1, true) + bola(inicio[0][0], inicio[0][1], d === '5' ? 1 : '') + (d === '2' ? seta(100, 175, 120, 110) : bola(210, 52, 2) + seta(110, 120, 104, 220) + seta(245, 52, 330, 52));
    else if (modo === 'pontos') for (let i = 0; i < 4; i++) { const dx = (i % 2) * 270 - 30, dy = Math.floor(i / 2) * 270; c += um(dx, dy, .52) + bola(dx + inicio[0][0] * .52, dy + inicio[0][1] * .52); }
    else { c = `<text x="270" y="140" text-anchor="middle" font-size="170" font-weight="700">${d}</text>`; for (let i = 0; i < 4; i++) c += `<rect x="${60 + (i % 2) * 230}" y="${180 + Math.floor(i / 2) * 180}" width="190" height="160" rx="16" fill="none" stroke="#999" stroke-width="3"/>`; }
    return `<svg viewBox="0 0 540 540" width="100%" height="100%">${def}${c}</svg>`;
  }

  /* monta o conteúdo de uma página. A = respostas; muda() grava e redesenha */
  function conteudo(pg, A, retrato, ui) {
    const box = el('div', 'page'), ro = !ui;
    const campo = k => { const b = el('button', 'ans', esc(A[k])); b.dataset.k = k; if (ui) b.onclick = () => ui.teclado(k, b); return b; };
    const ouvir = t => btn('🔊 Ouvir', () => falar(t), 'hear', 'Fala o número em voz alta');
    const DU = k => { const d = el('div', 'du'); ['D', 'U'].forEach((l, i) => { const c = el('div', '', `<span>${l}</span>`); c.appendChild(campo(k + l)); d.appendChild(c); }); return d; };
    const card = (v, k, comBlocos) => { const b = el('button', 'card' + (A[k] === v ? ' pick' : ''), (comBlocos ? blocos(v, 130) : '') + `<b>${v}</b>`); if (ui) b.onclick = () => { A[k] = v; ui.muda(); }; return b; };
    const linha = (...x) => { const l = el('div', 'line'); if (retrato) l.style.justifyContent = 'space-around'; l.append(...x); return l; };
    if (pg.tipo === 'sum') {
      const g = el('div', 'grid'); g.style.gridTemplateColumns = '1fr 1fr';
      pg.itens.forEach((ns, i) => { const s = el('div', 'sum', ns.map((n, j) => `<div>${j === ns.length - 1 ? '+ ' : ''}${n}</div>`).join('')); s.appendChild(campo('s' + i)); g.appendChild(s); });
      box.appendChild(g);
    } else if (pg.tipo === 'problem') {
      box.appendChild(el('div', 'q', esc(pg.q)));
      const r = el('div', 'row'); r.style.justifyContent = 'flex-end'; r.style.width = '100%'; r.append(el('div', 'q', 'Resposta:'), campo('r')); box.appendChild(r);
    } else if (pg.tipo === 'du') pg.itens.forEach((n, i) => box.appendChild(linha(el('div', '', blocos(n, 170)), DU('d' + i))));
    else if (pg.tipo === 'paint') {
      box.appendChild(el('div', 'num', pg.itens[0]));
      const bars = el('div', 'row'), balls = el('div', 'row'); balls.style.maxWidth = '360px'; balls.style.justifyContent = 'center';
      const forma = (k, cls) => { const b = el('button', 'shape ' + cls + (A[k] ? ' fill' : '')); if (ui) b.onclick = () => { A[k] = A[k] ? 0 : 1; ui.muda(); }; return b; };
      [0, 1].forEach(i => bars.appendChild(forma('b' + i, 'bar10')));
      for (let i = 0; i < 9; i++) balls.appendChild(forma('u' + i, 'ball'));
      box.append(bars, balls);
    } else if (pg.tipo === 'choose') {
      const it = pg.itens[0]; box.appendChild(el('div', 'q', it.q));
      const r = el('div', 'row'); r.style.justifyContent = 'space-around'; r.style.width = '100%'; if (retrato) r.style.flexDirection = 'column';
      it.op.forEach(v => { const c = card(v, 'c', pg.blocos); if (retrato) { c.style.width = '420px'; c.style.minHeight = '240px'; c.style.fontSize = '96px'; c.style.gap = '40px'; } r.appendChild(c); }); box.appendChild(r);
    } else if (pg.tipo === 'hear') {
      pg.itens.forEach((it, i) => { const r = el('div', 'row'), o = ouvir(it.ok); if (retrato) o.style.width = '60%'; r.appendChild(o); it.op.forEach(v => { const c = card(v, 'h' + i); c.style.minWidth = retrato ? '120px' : '170px'; c.style.minHeight = '130px'; r.appendChild(c); }); r.style.justifyContent = 'center'; box.appendChild(r); });
    } else if (pg.tipo === 'link') {
      const [esq, dir] = pg.itens, nomes = { 12: 'doze', 20: 'vinte', 21: 'vinte e um' };
      const w = el('div', 'link'), a = el('div'), b = el('div'), svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'lines');
      esq.forEach(v => { const x = el('button', ui && ui.sel === v ? 'sel' : '', pg.desenho ? blocos(v, 130) : v); if (ui) x.onclick = () => { ui.sel = v; ui.muda(); }; a.appendChild(x); });
      dir.forEach(v => { const x = el('button', '', pg.nomes ? nomes[v] : v); if (ui) x.onclick = () => { if (ui.sel == null) return; for (const k in A) if (A[k] === v) delete A[k]; A['l' + ui.sel] = v; ui.sel = null; ui.muda(); }; b.appendChild(x); });
      w.append(svg, a, b); box.appendChild(w);
      requestAnimationFrame(() => { svg.innerHTML = esq.map((v, i) => { const j = dir.indexOf(A['l' + v]); if (j < 0) return ''; const p = a.children[i], q = b.children[j]; return `<line x1="${p.offsetLeft + p.offsetWidth}" y1="${p.offsetTop + p.offsetHeight / 2}" x2="${q.offsetLeft + b.offsetLeft - a.offsetLeft}" y2="${q.offsetTop + q.offsetHeight / 2}" stroke="#161616" stroke-width="7" stroke-linecap="round"/>`; }).join(''); });
    } else if (pg.tipo === 'money') {
      const n = pg.itens[0], m = el('div', 'money', '<div class="note">10</div>'.repeat(Math.floor(n / 10)) + '<div style="flex-basis:100%"></div>' + '<div class="coin">1</div>'.repeat(n % 10));
      box.append(m, DU('m'));
    } else if (pg.tipo === 'dictation') pg.itens.forEach((n, i) => box.appendChild(linha(ouvir(n), DU('t' + i))));
    else if (pg.tipo === 'trace') { box.innerHTML = traco(pg.itens[0], pg.modo); }
    if (ro) box.querySelectorAll('button').forEach(b => b.tabIndex = -1);
    return box;
  }

  /* true = acertou, false = errou, null = sem resposta automática (o adulto avalia) */
  function corrige(pg, A) {
    const tem = Object.keys(A).some(k => A[k] !== '' && A[k] !== 0);
    if (!tem || pg.tipo === 'trace') return null;
    const du = (k, n) => Number(String(A[k + 'D'] || 0) + String(A[k + 'U'] || 0)) === n && A[k + 'U'] != null && A[k + 'U'] !== '';
    if (pg.tipo === 'sum') return pg.itens.every((ns, i) => Number(A['s' + i]) === ns.reduce((a, b) => a + b));
    if (pg.tipo === 'problem') return Number(A.r) === pg.itens[0].reduce((a, b) => a + b);
    if (pg.tipo === 'du') return pg.itens.every((n, i) => du('d' + i, n));
    if (pg.tipo === 'money') return du('m', pg.itens[0]);
    if (pg.tipo === 'dictation') return pg.itens.every((n, i) => du('t' + i, n));
    if (pg.tipo === 'choose') return A.c === pg.itens[0].ok;
    if (pg.tipo === 'hear') return pg.itens.every((it, i) => A['h' + i] === it.ok);
    if (pg.tipo === 'link') return pg.itens[0].every(v => A['l' + v] === v);
    if (pg.tipo === 'paint') { let v = 0; for (let i = 0; i < 2; i++) v += A['b' + i] ? 10 : 0; for (let i = 0; i < 9; i++) v += A['u' + i] ? 1 : 0; return v === pg.itens[0]; }
    return null;
  }

  /* ---------- telas ---------- */
  let S = null, limpa = () => {};
  function tela(node) { limpa(); limpa = () => {}; app.innerHTML = ''; app.appendChild(node); }
  function pagina(...x) { const s = el('div', 'scroll'), w = el('div', 'wrap'); w.append(...x.filter(Boolean)); s.appendChild(w); tela(s); return w; }
  function segura(label, fn) {
    const b = btn(label, null, '', 'Segure por 1 segundo para abrir'); let t;
    b.onpointerdown = () => t = setTimeout(fn, 1000);
    b.onpointerup = b.onpointerleave = b.onpointercancel = () => clearTimeout(t);
    b.oncontextmenu = e => e.preventDefault(); return b;
  }
  function inicio() {
    S = null;
    pagina(el('h1', '', 'Aulinhas'), ...MATERIAS.map(m => btn(m.nome, () => materia(m), 'big')), segura('Área do adulto (segure)', adulto));
  }
  function materia(m) {
    pagina(el('h1', '', m.nome), ...m.tarefas.map(t => {
      const aberta = sessoes.filter(s => s.tarefa === t.id && !s.fim && !s.apagada).sort((a, b) => b.updated - a.updated)[0];
      return btn(`${t.nome}<small>${t.sub}${aberta ? ' · continuar da página ' + (aberta.at + 1) : ''}</small>`, () => abrir(t, aberta), 'big');
    }), m.tarefas.length ? null : el('h1', '', 'Em breve'), btn('← Voltar', inicio));
  }
  function abrir(t, s) {
    if (!s) { s = { id: uid(), tarefa: t.id, inicio: Date.now(), at: 0, pg: t.paginas.map(() => ({ a: {}, d: [], s: 0 })), nota: '', notaD: [] }; sessoes.push(s); }
    S = s; aula();
  }

  let ferramenta = 'seta';
  function aula() {
    const t = tarefaDe(S.tarefa), i = S.at, pg = t.paginas[i], P = S.pg[i];
    if (!P.o) P.o = innerHeight > innerWidth ? 'r' : 'p';
    const retrato = P.o === 'r', W = retrato ? 640 : 1000, H = retrato ? 920 : 660;
    ferramenta = ['sum', 'problem', 'trace'].includes(pg.tipo) ? 'lapis' : 'seta';

    const wrap = el('div', 'aula'), top = el('div', 'top'), area = el('div', 'area'), stage = el('div', 'stage'), tools = el('div', 'tools');
    const relogio = el('b', '', tempo(P.s)); relogio.title = 'Tempo nesta página';
    top.append(btn('✕', () => { salvar(S); inicio(); }, '', 'Sair (o que foi feito fica guardado)'), el('span', '', `${i + 1} de ${t.paginas.length}`), el('div', 'bar', `<i style="width:${(i + 1) / t.paginas.length * 100}%"></i>`), relogio);
    stage.style.width = W + 'px'; stage.style.height = H + 'px';
    const cv = el('canvas'); cv.width = W; cv.height = H;

    let pad = null;
    const fechaPad = () => { if (pad) { pad.remove(); pad = null; dispatchEvent(new Event('resize')); } stage.querySelectorAll('.ans.sel').forEach(x => x.classList.remove('sel')); };
    let campoAtivo = null;
    const digita = c => {
      if (!campoAtivo) return; const du = /[DU]$/.test(campoAtivo); let v = String(P.a[campoAtivo] || '');
      v = c === '⌫' ? v.slice(0, -1) : du ? c : (v + c).slice(0, 4);
      P.a[campoAtivo] = v; const b = stage.querySelector(`[data-k="${campoAtivo}"]`); if (b) b.textContent = v; salvar(S);
    };
    const ui = {
      sel: null,
      muda() { salvar(S); const n = conteudo(pg, P.a, retrato, ui); stage.querySelector('.page').replaceWith(n); },
      teclado(k, b) {
        fechaPad(); campoAtivo = k; b.classList.add('sel'); pad = el('div', 'pad');
        '1234567890'.split('').concat('⌫').forEach(c => pad.appendChild(btn(c, () => digita(c), '', c === '⌫' ? 'Apagar' : '')));
        pad.appendChild(btn('OK', () => { campoAtivo = null; fechaPad(); }, 'pri', 'Fechar o teclado')); wrap.insertBefore(pad, tools); dispatchEvent(new Event('resize'));
      }
    };
    stage.append(conteudo(pg, P.a, retrato, ui), cv); area.appendChild(stage);
    ligaDesenho(cv, P.d, () => ferramenta === 'borracha', () => salvar(S));

    const ico = { seta: '<svg viewBox="0 0 24 24"><path d="M5 3l14 8-6 2-3 6z"/></svg>', lapis: '<svg viewBox="0 0 24 24"><path d="M4 20l1-5L16 4l4 4L9 19zM14 6l4 4"/></svg>', borracha: '<svg viewBox="0 0 24 24"><path d="M3 15l10-10 8 8-7 7H8zM8 10l8 8M14 20h7"/></svg>' };
    const fs = {};
    const usa = f => { ferramenta = f; stage.classList.toggle('seta', f === 'seta'); for (const k in fs) fs[k].classList.toggle('on', k === f); if (f !== 'seta') { campoAtivo = null; fechaPad(); } };
    [['seta', 'Seta: clicar e digitar'], ['lapis', 'Lápis: desenhar'], ['borracha', 'Borracha: apagar o desenho']].forEach(([f, d]) => { fs[f] = btn(ico[f], () => usa(f), '', d); tools.appendChild(fs[f]); });
    const ir = n => { salvar(S); if (n >= t.paginas.length) { S.fim = S.fim || Date.now(); salvar(S); return fim(); } S.at = n; aula(); };
    const volta = btn('←', () => ir(i - 1), '', 'Página anterior'); volta.disabled = !i;
    tools.append(volta, btn(i + 1 === t.paginas.length ? 'Terminar ✓' : 'Próxima →', () => ir(i + 1), 'pri'));
    wrap.append(top, el('div', 'tit', pg.t), area, tools); tela(wrap); usa(ferramenta);

    const ajusta = () => { const k = Math.min((area.clientWidth - 8) / W, (area.clientHeight - 4) / H); stage.style.transform = `scale(${k})`; stage.style.left = (area.clientWidth - W * k) / 2 + 'px'; stage.style.top = (area.clientHeight - H * k) / 2 + 'px'; };
    ajusta();
    const tecla = e => { if (/^\d$/.test(e.key)) digita(e.key); else if (e.key === 'Backspace') digita('⌫'); else if (e.key === 'Enter' && campoAtivo) { campoAtivo = null; fechaPad(); } };
    let ult = Date.now(), n = 0;
    const timer = setInterval(() => { const a = Date.now(); if (!document.hidden) P.s += (a - ult) / 1000; ult = a; relogio.textContent = tempo(P.s); if (++n % 10 === 0) { S.updated = a; persist(); } }, 1000);
    addEventListener('resize', ajusta); addEventListener('keydown', tecla);
    limpa = () => { clearInterval(timer); if (!document.hidden) P.s += (Date.now() - ult) / 1000; removeEventListener('resize', ajusta); removeEventListener('keydown', tecla); persist(); };
  }

  function fim() {
    const s = S;
    pagina(el('h1', '', '⭐'), el('div', 'q', 'Parabéns!<br>Você terminou!'), btn('Voltar ao começo', inicio, 'big'), segura('Relatório (adulto, segure)', () => relatorio(s)));
    falar('Parabéns! Você terminou!');
  }

  /* ---------- área do adulto ---------- */
  function adulto() {
    S = null;
    const login = el('div', 'box');
    if (user) login.append(el('div', '', `Conectado: ${esc(user.email)}. ${esc(status)}`), btn('Sincronizar agora', async () => { await sync(); adulto(); }));
    else if (sb) {
      const e = el('input', 'field'), p = el('input', 'field'), m = el('div'); e.type = 'email'; e.placeholder = 'E-mail do TEMPO'; p.type = 'password'; p.placeholder = 'Senha do TEMPO';
      login.append(el('div', '', 'Entre para guardar os relatórios na nuvem. Sem entrar, eles ficam só neste aparelho.'), e, p, m, btn('Entrar', async () => {
        const r = await sb.auth.signInWithPassword({ email: e.value.trim(), password: p.value });
        if (r.error) { m.textContent = 'Não entrou: ' + r.error.message; return; } user = r.data.user; await sync(); adulto();
      }, 'pri'));
    }
    const lista = sessoes.filter(s => !s.apagada).sort((a, b) => b.inicio - a.inicio).map(s => {
      const t = tarefaDe(s.tarefa); if (!t) return null;
      const total = s.pg.reduce((a, p) => a + p.s, 0);
      return btn(`${t.nome} (${t.sub}) · ${new Date(s.inicio).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })} · ${tempo(total)}${s.fim ? '' : ' · não terminou'}`, () => relatorio(s));
    });
    pagina(el('h2', '', 'Relatórios'), ...lista, lista.length ? null : el('div', '', 'Ainda não há nenhum.'), login, btn('← Voltar', inicio));
  }
  function campoNota(obj, k, kd, rotulo) {
    const b = el('div', 'box'), tx = el('textarea'), cv = el('canvas', 'draw'); tx.placeholder = rotulo; tx.value = obj[k] || ''; cv.width = 900; cv.height = 300;
    obj[kd] = obj[kd] || []; let apaga = false; const s = sessaoAberta;
    tx.oninput = () => { obj[k] = tx.value; salvar(s); };
    ligaDesenho(cv, obj[kd], () => apaga, () => salvar(s));
    const bl = btn('Lápis', () => { apaga = false; bl.classList.add('on'); bb.classList.remove('on'); }, 'on', 'Desenhar na área abaixo');
    const bb = btn('Borracha', () => { apaga = true; bb.classList.add('on'); bl.classList.remove('on'); }, '', 'Apagar o desenho');
    const r = el('div', 'row'); r.append(bl, bb); b.append(tx, r, cv); return b;
  }
  let sessaoAberta = null;
  function relatorio(s) {
    sessaoAberta = s; S = null;
    const t = tarefaDe(s.tarefa), res = s.pg.map((p, i) => p.m || ({ true: 'ok', false: 'no', null: '' })[corrige(t.paginas[i], p.a)]);
    const resumo = el('div', 'box');
    const conta = () => { const r = s.pg.map((p, i) => p.m || ({ true: 'ok', false: 'no', null: '' })[corrige(t.paginas[i], p.a)]); resumo.innerHTML = `<b>${esc(t.nome)} · ${esc(t.sub)}</b><div>${new Date(s.inicio).toLocaleString('pt-BR')} · tempo total ${tempo(s.pg.reduce((a, p) => a + p.s, 0))}</div><div>Acertou ${r.filter(x => x === 'ok').length} · Em parte ${r.filter(x => x === 'meio').length} · Errou ${r.filter(x => x === 'no').length} · Sem avaliar ${r.filter(x => !x).length}</div>`; };
    conta();
    const cards = s.pg.map((p, i) => {
      const pg = t.paginas[i], c = el('div', 'box'), ret = p.o === 'r', W = ret ? 640 : 1000, H = ret ? 920 : 660, k = Math.min(ret ? 260 : 440, innerWidth - 66) / W;
      const th = el('div', 'thumb'); th.style.width = W * k + 'px'; th.style.height = H * k + 'px';
      const st = el('div', 'stage'); st.style.width = W + 'px'; st.style.height = H + 'px'; st.style.transform = `scale(${k})`;
      const cv = el('canvas'); cv.width = W; cv.height = H; pintar(cv, p.d); st.append(conteudo(pg, p.a, ret, null), cv); th.appendChild(st);
      const marcas = el('div', 'row'), bs = {};
      [['ok', 'Acertou'], ['meio', 'Em parte'], ['no', 'Errou']].forEach(([m, l]) => { bs[m] = btn(l, () => { p.m = m; for (const x in bs) bs[x].classList.toggle('on', x === m); salvar(s); conta(); }, res[i] === m ? 'on' : ''); marcas.appendChild(bs[m]); });
      c.append(el('b', '', `${i + 1}. ${esc(pg.t)} · ${p.o ? tempo(p.s) : 'não feita'}`), th, marcas, campoNota(p, 'n', 'nd', 'Anotação desta página'));
      return c;
    });
    pagina(btn('← Relatórios', adulto), resumo, ...cards, el('h2', '', 'Observação geral'), campoNota(s, 'nota', 'notaD', 'Como foi a aula?'),
      btn('Apagar este relatório', () => { if (confirm('Apagar este relatório?')) { s.apagada = 1; salvar(s); adulto(); } }), btn('← Relatórios', adulto));
  }

  addEventListener('pagehide', persist);
  inicio();
})();
