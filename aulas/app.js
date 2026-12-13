(function () {
  const $ = s => document.querySelector(s), app = $('#app');
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const btn = (label, fn, cls, dica) => { const b = el('button', cls, label); if (dica) b.title = dica; b.onclick = fn; return b; };
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => (Math.random() * 16 | 0).toString(16)));
  const esc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const tempo = s => { s = Math.round(s || 0); return s < 60 ? s + 's' : Math.floor(s / 60) + 'min ' + String(s % 60).padStart(2, '0') + 's'; };
  const largo = n => n >= 30 || n % 10 >= 3; // números com muitos blocos/notas precisam de mais espaço
  const tarefaDe = id => MATERIAS.flatMap(m => m.tarefas).find(t => t.id === id);
  const tarefaS = s => s.rev ? { id: s.tarefa, nome: 'Revisão', sub: 'o que precisa treinar', paginas: s.rev } : tarefaDe(s.tarefa);
  const CFG = 'aulas.cfg';
  const cfg = (() => { try { return JSON.parse(localStorage.getItem(CFG)) || {}; } catch (e) { return {}; } })();
  const salvaCfg = () => { try { localStorage.setItem(CFG, JSON.stringify(cfg)); } catch (e) {} document.body.classList.toggle('calmo', !!cfg.calmo); };
  document.body.classList.toggle('calmo', !!cfg.calmo);
  const NOMES = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'catorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
  const DEZ = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
  const extenso = n => n < 20 ? NOMES[n] : n < 100 ? DEZ[Math.floor(n / 10)] + (n % 10 ? ' e ' + NOMES[n % 10] : '') : String(n);
  /* número que a página treina (para relatório e evolução) */
  const alvo = pg => ['du', 'paint', 'money', 'dictation', 'extenso'].includes(pg.tipo) ? pg.itens[0] : ['choose', 'hear'].includes(pg.tipo) ? pg.itens[0].ok : null;
  const resposta = pg => pg.tipo === 'sum' || pg.tipo === 'problem' ? pg.itens[0].reduce((a, b) => a + b) : alvo(pg);
  const estrelas = () => sessoes.filter(s => !s.apagada).reduce((a, s) => a + s.pg.filter(p => p.ok).length, 0);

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
      g.strokeStyle = '#222'; g.lineCap = g.lineJoin = 'round'; g.lineWidth = s.e ? 56 : 9;
      const p = s.p; g.beginPath(); g.moveTo(p[0], p[1]);
      for (let i = 0; i < p.length; i += 2) g.lineTo(p[i] + .1, p[i + 1]);
      g.stroke();
    }
    g.globalCompositeOperation = 'source-over';
  }
  let canetaVista = false;
  function ligaDesenho(cv, strokes, borracha, mudou, vigia) {
    let atual = null, id = null, ini = null;
    const pos = e => { const r = cv.getBoundingClientRect(); return [Math.round((e.clientX - r.left) * cv.width / r.width), Math.round((e.clientY - r.top) * cv.height / r.height)]; };
    const botaoEm = (x, y) => { cv.style.pointerEvents = 'none'; const a = document.elementFromPoint(x, y); cv.style.pointerEvents = ''; return a && a.closest('button'); };
    cv.onpointerdown = e => {
      if (e.pointerType === 'pen') canetaVista = true; else if (e.pointerType === 'touch' && canetaVista) return; // palma da mão na mesa
      if (atual) return; e.preventDefault(); id = e.pointerId; try { cv.setPointerCapture(id); } catch (x) {}
      atual = { e: borracha() || e.button === 5 || !!(e.buttons & 32) ? 1 : 0, p: pos(e) }; ini = [e.clientX, e.clientY, false];
    };
    cv.onpointermove = e => {
      if (!atual || e.pointerId !== id) return; e.preventDefault();
      if (!ini[2]) { if (Math.hypot(e.clientX - ini[0], e.clientY - ini[1]) < 9) return; ini[2] = true; strokes.push(atual); }
      atual.p.push(...pos(e));
      if (vigia && !atual.e && vigia(atual) === false) { const k = strokes.indexOf(atual); if (k >= 0) strokes.splice(k, 1); atual = null; try { cv.releasePointerCapture(id); } catch (x) {} }
      pintar(cv, strokes);
    };
    cv.onpointerup = cv.onpointercancel = e => {
      if (e.pointerId !== id || !atual) return; const t = atual; atual = null;
      if (!ini[2]) { // foi só um toque: aciona o botão que está embaixo; se não houver, marca um ponto
        if (e.type !== 'pointerup') return; const b = !t.e && botaoEm(e.clientX, e.clientY); if (b) return b.click(); strokes.push(t); pintar(cv, strokes);
      }
      mudou(t);
    };
    pintar(cv, strokes);
  }

  /* ---------- desenhos do conteúdo ---------- */
  const cor = n => String(n).split('').reverse().map((d, i) => `<i class="p${i}">${d}</i>`).reverse().join('');
  function blocos(n, h, maxW) {
    const d = Math.floor(n / 10), u = n % 10, W = d * 52 + u * 46 + 10;
    if (maxW) h = Math.min(h, maxW * 200 / W);
    let s = '';
    for (let i = 0; i < d; i++) for (let k = 0; k < 10; k++) s += `<rect x="${i * 52 + 5}" y="${5 + k * 19}" width="32" height="19" fill="#5b8def" stroke="#1c3f8f" stroke-width="2.5"/>`;
    for (let i = 0; i < u; i++) s += `<rect x="${d * 52 + 8 + i * 46}" y="158" width="34" height="34" rx="3" fill="#ef5b5b" stroke="#a11f1f" stroke-width="2.5"/>`;
    return `<svg viewBox="0 0 ${W} 200" width="${W * h / 200}" height="${h}">${s}</svg>`;
  }
  const PATH = {
    '2': ['M148 190 C152 75 392 75 386 200 C383 270 285 335 142 470 L395 470'],
    '5': ['M172 100 L157 275 C255 220 372 260 370 355 C368 455 215 470 140 400', 'M172 100 L370 100'],
    '6': ['M360 96 C250 104 160 210 160 340 C160 440 222 478 278 478 C346 478 388 432 388 370 C388 302 334 262 276 262 C214 262 168 298 162 350'],
    '1': ['M214 150 L300 80 L300 474'],
    '3': ['M160 120 C220 60 360 66 360 160 C360 228 300 258 240 264 C320 266 386 302 386 382 C386 472 232 492 150 420'],
    '9': ['M380 178 C380 116 330 76 270 76 C204 76 160 122 160 182 C160 244 206 284 266 284 C328 284 380 242 380 178 L380 474']
  };
  const inicioDe = p => p.match(/M(\S+) (\S+)/).slice(1).map(Number);
  /* faixa = largura da área permitida (em unidades do desenho do número) */
  function traco(itens, modo) {
    const lista = (Array.isArray(itens) ? itens : [itens]).map(String), d = lista[0];
    const bola = (x, y, t, r) => `<circle cx="${x}" cy="${y}" r="${r || 19}" fill="#777"/>` + (t ? `<text x="${x}" y="${y + 8}" text-anchor="middle" font-size="24" fill="#fff">${t}</text>` : '');
    const um = (dig, dx, dy, k, o) => { const paths = PATH[dig] || PATH['2']; return `<g transform="translate(${dx} ${dy}) scale(${k})" fill="none" stroke-linecap="round" stroke-linejoin="round">${paths.map(p => `<path d="${p}" stroke="#e2e2e2" stroke-width="${o.faixa}"/><path class="alvo" data-faixa="${o.faixa}" d="${p}" stroke="#555" stroke-width="${o.linha}" stroke-dasharray="${o.tracos}"/>`).join('')}${paths.map((p, j) => { const [x, y] = inicioDe(p); return bola(x, y, paths.length > 1 && o.num ? j + 1 : '', o.bola); }).join('')}</g>`; };
    /* bolinha amarela que mostra o caminho, do começo ao fim */
    const guiaAnim = (dig, dx, dy, k) => { const paths = PATH[dig] || PATH['2']; return paths.map((p, j) => `<g transform="translate(${dx} ${dy}) scale(${k})"><circle r="${22 / k}" fill="#ffd23f" stroke="#161616" stroke-width="${4 / k}" opacity="0"><animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.05;.9;1" dur="${paths.length * 2.6}s" begin="${j * 2.6}s" repeatCount="indefinite"/><animateMotion dur="${paths.length * 2.6}s" begin="${j * 2.6}s" repeatCount="indefinite" keyPoints="0;1;1" keyTimes="0;${(1 / paths.length).toFixed(3)};1" calcMode="linear" path="${p}"/></circle></g>`).join(''); };
    let c = '';
    if (modo === 'guia') c = um(d, 0, 0, 1, { faixa: 60, linha: 3, tracos: '8 10', num: 1 }) + guiaAnim(d, 0, 0, 1);
    else if (modo === 'pontos') for (let i = 0; i < 4; i++) { const dx = (i % 2) * 270 - 30, dy = Math.floor(i / 2) * 270; c += um(d, dx, dy, .52, { faixa: 70, linha: 9, tracos: '1 26' }) + (i === 0 ? guiaAnim(d, dx, dy, .52) : ''); }
    else if (modo === 'pequeno') {
      /* tamanho de letra de caderno: 4 números numa linha */
      const k = .2, base = 330, alto = 400 * k;
      c = `<line x1="20" x2="520" y1="${base}" y2="${base}" stroke="#9db5e0" stroke-width="3"/><line x1="20" x2="520" y1="${base - alto - 8}" y2="${base - alto - 8}" stroke="#d6e1f5" stroke-width="2"/>`;
      const qs = lista.length === 1 ? [d, d, d, d] : lista;
      qs.forEach((dig, j) => { const x = 40 + j * (480 / qs.length); c += um(dig, x - 140 * k, base - 478 * k, k, { faixa: 120, linha: 12, tracos: '1 40', bola: 42 }); });
    }
    else { c = `<text x="270" y="150" text-anchor="middle" font-size="150" font-weight="700">${lista.join(' ')}</text>`; for (let i = 0; i < 4; i++) c += `<rect x="${60 + (i % 2) * 230}" y="${180 + Math.floor(i / 2) * 180}" width="190" height="160" rx="16" fill="none" stroke="#999" stroke-width="3"/>`; }
    return `<svg viewBox="0 0 540 540" width="100%" height="100%">${c}</svg>`;
  }

  /* monta o conteúdo de uma página. A = respostas; muda() grava e redesenha */
  function conteudo(pg, A, retrato, ui) {
    const box = el('div', 'page'), ro = !ui;
    const campo = k => { const b = el('button', 'ans', esc(A[k])); b.dataset.k = k; if (ui) b.onclick = () => ui.teclado(k, b); return b; };
    const ouvir = t => btn('🔊 Ouvir', () => falar(t), 'hear', 'Fala o número em voz alta');
    const DU = k => { const d = el('div', 'du'); ['D', 'U'].forEach((l, i) => { const c = el('div', '', `<span>${l}</span>`); c.appendChild(campo(k + l)); d.appendChild(c); }); return d; };
    const card = (v, k, comBlocos) => { const b = el('button', 'card' + (A[k] === v ? ' pick' : ''), (comBlocos ? blocos(v, 130, 300) : '') + `<b>${cor(v)}</b>`); if (ui) b.onclick = () => { A[k] = v; ui.muda(); }; return b; };
    const linha = (...x) => { const l = el('div', 'line'); if (retrato) { l.style.justifyContent = 'space-around'; if (largo(pg.itens[0])) l.style.flexDirection = 'column'; } l.append(...x); return l; };
    if (pg.tipo === 'sum') {
      const ns = pg.itens[0], s = el('div', 'sum', ns.map((n, j) => `<div>${j === ns.length - 1 ? '<em>+</em> ' : ''}${cor(n)}</div>`).join('')); s.appendChild(campo('s0')); box.appendChild(s);
    } else if (pg.tipo === 'extenso') {
      box.append(el('div', 'palavra', esc(pg.palavra)), campo('r'));
    } else if (pg.tipo === 'problem') {
      box.appendChild(el('div', 'q', esc(pg.q)));
      box.append(el('div', 'q', 'Resposta:'), campo('r'));
    } else if (pg.tipo === 'du') box.appendChild(linha(el('div', '', blocos(pg.itens[0], 250, 540)), DU('d0')));
    else if (pg.tipo === 'paint') {
      box.appendChild(el('div', 'num', cor(pg.itens[0])));
      const nb = pg.barras || 2, bars = el('div', 'row'), balls = el('div', 'row'); balls.style.maxWidth = nb > 2 ? '520px' : '360px'; balls.style.justifyContent = 'center';
      const forma = (k, cls) => { const b = el('button', 'shape ' + cls + (A[k] ? ' fill' : '')); if (ui) b.onclick = () => { A[k] = A[k] ? 0 : 1; ui.muda(); }; return b; };
      for (let i = 0; i < nb; i++) bars.appendChild(forma('b' + i, 'bar10'));
      for (let i = 0; i < 9; i++) balls.appendChild(forma('u' + i, 'ball'));
      box.append(bars, balls);
    } else if (pg.tipo === 'choose') {
      const it = pg.itens[0]; box.appendChild(el('div', 'q', it.q));
      const r = el('div', 'row'); r.style.justifyContent = 'space-around'; r.style.width = '100%'; if (retrato) r.style.flexDirection = 'column';
      it.op.forEach(v => { const c = card(v, 'c', pg.blocos); if (retrato) { c.style.width = '420px'; c.style.flexWrap = 'wrap'; c.style.minHeight = '240px'; c.style.fontSize = '96px'; c.style.gap = '40px'; } r.appendChild(c); }); box.appendChild(r);
    } else if (pg.tipo === 'hear') {
      const it = pg.itens[0], r = el('div', 'row'); r.style.justifyContent = 'center'; it.op.forEach(v => r.appendChild(card(v, 'h0'))); box.append(ouvir(it.ok), r);
    } else if (pg.tipo === 'link') {
      const [esq, dir] = pg.itens;
      const w = el('div', 'link'), a = el('div'), b = el('div'), svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'lines');
      esq.forEach(v => { const x = el('button', ui && ui.sel === v ? 'sel' : '', pg.desenho ? blocos(v, 130, 260) : cor(v)); if (ui) x.onclick = () => { ui.sel = v; ui.muda(); }; a.appendChild(x); });
      dir.forEach(v => { const x = el('button', '', pg.nomes ? extenso(v) : cor(v)); if (ui) x.onclick = () => { if (ui.sel == null) return; for (const k in A) if (A[k] === v) delete A[k]; A['l' + ui.sel] = v; ui.sel = null; ui.muda(); }; b.appendChild(x); });
      w.append(svg, a, b); box.appendChild(w);
      requestAnimationFrame(() => { svg.innerHTML = esq.map((v, i) => { const j = dir.indexOf(A['l' + v]); if (j < 0) return ''; const p = a.children[i], q = b.children[j]; return `<line x1="${p.offsetLeft + p.offsetWidth}" y1="${p.offsetTop + p.offsetHeight / 2}" x2="${q.offsetLeft + b.offsetLeft - a.offsetLeft}" y2="${q.offsetTop + q.offsetHeight / 2}" stroke="#161616" stroke-width="7" stroke-linecap="round"/>`; }).join(''); });
    } else if (pg.tipo === 'money') {
      const n = pg.itens[0], m = el('div', 'money' + (largo(n) ? ' larga' : ''), '<div class="note">10</div>'.repeat(Math.floor(n / 10)) + '<div style="flex-basis:100%"></div>' + '<div class="coin">1</div>'.repeat(n % 10));
      box.appendChild(linha(m, DU('m')));
    } else if (pg.tipo === 'dictation') box.append(ouvir(pg.itens[0]), DU('t0'));
    else if (pg.tipo === 'trace') { box.innerHTML = traco(pg.itens, pg.modo); }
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
    if (pg.tipo === 'extenso') return Number(A.r) === pg.itens[0];
    if (pg.tipo === 'du') return pg.itens.every((n, i) => du('d' + i, n));
    if (pg.tipo === 'money') return du('m', pg.itens[0]);
    if (pg.tipo === 'dictation') return pg.itens.every((n, i) => du('t' + i, n));
    if (pg.tipo === 'choose') return A.c === pg.itens[0].ok;
    if (pg.tipo === 'hear') return pg.itens.every((it, i) => A['h' + i] === it.ok);
    if (pg.tipo === 'link') return pg.itens[0].every(v => A['l' + v] === v);
    if (pg.tipo === 'paint') { let v = 0; for (let i = 0; i < (pg.barras || 2); i++) v += A['b' + i] ? 10 : 0; for (let i = 0; i < 9; i++) v += A['u' + i] ? 1 : 0; return v === pg.itens[0]; }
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
    const n = estrelas();
    pagina(el('h1', '', 'Aulinhas'), ...MATERIAS.map(m => btn(m.nome, () => materia(m), 'big')),
      btn(`⭐ Minhas estrelas: ${n}<small>Ver minha coleção de amigos</small>`, colecao, 'big estrelas'),
      btn(cfg.calmo ? '🌙 Modo calmo: ligado' : '🌙 Modo calmo: desligado', () => { cfg.calmo = !cfg.calmo; salvaCfg(); inicio(); }, cfg.calmo ? 'on' : '', 'Menos animação e sem som nas comemorações'),
      segura('Área do adulto (segure)', adulto));
  }
  function colecao() {
    const n = estrelas(), total = MASCOTES.total, ganhos = Math.min(total, Math.floor(n / 10));
    const g = el('div', 'colecao');
    for (let i = 0; i < total; i++) { const c = el('div', 'amigo' + (i < ganhos ? '' : ' preso'), MASCOTES.html(i) + `<b>${i < ganhos ? esc(MASCOTES.nome(i)) || 'Amigo ' + (i + 1) : '?'}</b>`); if (i < ganhos) { c.onclick = () => falar(MASCOTES.nome(i)); c.title = 'Toque para ouvir o nome'; } g.appendChild(c); }
    const falta = ganhos < total ? `Faltam ${10 - n % 10} estrelas para o próximo amigo.` : 'Você ganhou todos os amigos!';
    pagina(el('h1', '', `⭐ ${n} estrelas`), el('div', 'q menor', falta), g, btn('← Voltar', inicio, 'big'));
  }
  /* páginas que ele errou nas últimas sessões desta matéria */
  function paraRevisar(m) {
    const ids = m.tarefas.map(t => t.id), vistos = new Set(), out = [];
    sessoes.filter(s => !s.apagada && !s.rev && ids.includes(s.tarefa)).sort((a, b) => b.inicio - a.inicio).slice(0, 3).forEach(s => {
      const t = tarefaDe(s.tarefa); if (!t) return;
      s.pg.forEach((p, i) => { const pg = t.paginas[i]; if (!pg || pg.tipo === 'trace') return; const errou = (p.erros && p.erros.length) || corrige(pg, p.a) === false; const k = JSON.stringify(pg); if (errou && !vistos.has(k)) { vistos.add(k); out.push(pg); } });
    });
    return out.slice(0, 12);
  }
  function materia(m) {
    const rev = paraRevisar(m), revAberta = sessoes.filter(s => s.tarefa === 'rev-' + m.id && !s.fim && !s.apagada).sort((a, b) => b.updated - a.updated)[0];
    const bRev = revAberta ? btn(`Revisão<small>continuar da página ${revAberta.at + 1}</small>`, () => { S = revAberta; aula(); }, 'big rev')
      : rev.length ? btn(`Revisão<small>${rev.length} páginas para treinar de novo</small>`, () => abrir({ id: 'rev-' + m.id, paginas: rev }, null, rev), 'big rev') : null;
    pagina(el('h1', '', m.nome), bRev, ...m.tarefas.map(t => {
      const aberta = sessoes.filter(s => s.tarefa === t.id && !s.fim && !s.apagada).sort((a, b) => b.updated - a.updated)[0];
      return btn(`${t.nome}<small>${t.sub} · ${t.paginas.length} páginas${aberta ? ' · continuar da página ' + (aberta.at + 1) : ''}</small>`, () => abrir(t, aberta), 'big');
    }), m.tarefas.length ? null : el('h1', '', 'Em breve'), btn('← Voltar', inicio));
  }
  function abrir(t, s, rev) {
    if (s) { S = s; return aula(); }
    s = { id: uid(), tarefa: t.id, inicio: Date.now(), at: 0, pg: t.paginas.map(() => ({ a: {}, d: [], s: 0 })), nota: '', notaD: [] };
    if (rev) s.rev = rev;
    sessoes.push(s); S = s; rotina();
  }
  /* rotina visual: quantas páginas tem e onde estão as pausas */
  function rotina() {
    const t = tarefaS(S), n = t.paginas.length, mapa = el('div', 'mapa');
    for (let i = 0; i < n; i += 10) { if (i) mapa.appendChild(el('span', 'pz', '☕')); mapa.appendChild(el('span', 'grupo', '<i></i>'.repeat(Math.min(10, n - i)))); }
    pagina(el('h1', '', t.nome), el('div', 'q', `Hoje: ${n} páginas`), mapa, el('div', 'q menor', n > 10 ? 'A cada 10 páginas tem uma pausa ☕' : 'Vamos lá!'), btn('Começar →', aula, 'big pri'));
    falar(`Hoje são ${n} páginas.`);
  }
  function pausa(depois) {
    const ideias = ['Estique os braços para cima', 'Gire os ombros devagar', 'Levante e dê 5 pulinhos', 'Aperte as mãos e solte', 'Beba um pouco de água'];
    const ideia = ideias[Math.floor(Math.random() * ideias.length)];
    const bola = el('div', 'respira', '<span></span>');
    pagina(el('h1', '', '☕ Pausa'), el('div', 'q', 'Respire com a bolinha'), bola, el('div', 'q menor', 'Cresce: puxe o ar · Diminui: solte o ar'), el('div', 'q menor', ideia), btn('Continuar a tarefa →', depois, 'big pri'));
    falar('Hora da pausa. Respire com a bolinha. ' + ideia);
  }
  const FRASES = ['Acertou!', 'Mandou bem!', 'Isso aí!', 'Muito bem!', 'Show!', 'Arrasou!'];
  function festa(wrap, numero, depois) {
    let k = (cfg.festa || 0); cfg.festa = k + 1; salvaCfg();
    const frase = FRASES[k % FRASES.length];
    const o = el('div', 'festa', `<div class="cena"><svg class="estrela" viewBox="0 0 100 100"><path d="M50 5 L61 38 L96 38 L68 59 L79 93 L50 72 L21 93 L32 59 L4 38 L39 38Z" fill="#ffd23f" stroke="#161616" stroke-width="4" stroke-linejoin="round"/></svg><div class="mascote">${MASCOTES.html(k)}</div><div class="balao">${frase}${numero != null ? `<b>${cor(numero)}</b>` : ''}</div></div>`);
    o.title = 'Toque para continuar';
    let foi = false; const segue = () => { if (foi) return; foi = true; clearTimeout(tm); depois(); };
    o.onclick = segue; wrap.appendChild(o);
    if (!cfg.calmo) falar(frase + (numero != null ? ' ' + extenso(numero) : ''));
    const tm = setTimeout(segue, cfg.calmo ? 1500 : 2300);
  }

  let ferramenta = 'seta';
  function aula() {
    const t = tarefaS(S), i = S.at, pg = t.paginas[i], P = S.pg[i];
    if (!P.o) P.o = innerHeight > innerWidth ? 'r' : 'p';
    const retrato = P.o === 'r', W = retrato ? 600 : 1000; let H;
    const escreve = ['sum', 'problem', 'du', 'money', 'dictation', 'extenso'].includes(pg.tipo);
    ferramenta = 'lapis';

    const wrap = el('div', 'aula'), top = el('div', 'top'), area = el('div', 'area'), stage = el('div', 'stage'), tools = el('div', 'tools');
    const relogio = el('b', '', tempo(P.s)); relogio.title = 'Tempo nesta página';
    const N = t.paginas.length, marcas = Array.from({ length: Math.floor((N - 1) / 10) }, (_, j) => `<s style="left:${(j + 1) * 10 / N * 100}%"></s>`).join('');
    top.append(btn('✕', () => { salvar(S); inicio(); }, '', 'Sair (o que foi feito fica guardado)'), el('span', 'conta', `${i + 1} de ${N}<small>${N - i - 1 ? 'faltam ' + (N - i - 1) : 'última!'}</small>`), el('div', 'bar', `<i style="width:${(i + 1) / N * 100}%"></i>${marcas}`), relogio);
    const cv = el('canvas');

    let campoAtivo = null, ocupado = false;
    const marca = k => { campoAtivo = k; stage.querySelectorAll('.ans').forEach(x => x.classList.toggle('sel', x.dataset.k === k)); };
    const ir = n => { salvar(S); if (n >= N) { S.fim = S.fim || Date.now(); salvar(S); return fim(); } S.pausas = S.pausas || {}; if (n > i && n % 10 === 0 && !S.pausas[n]) { S.pausas[n] = 1; S.at = n; salvar(S); limpa(); limpa = () => {}; return pausa(aula); } S.at = n; aula(); };
    const balanca = () => { const pgEl = stage.querySelector('.page'); pgEl.classList.remove('balanca'); void pgEl.offsetWidth; pgEl.classList.add('balanca'); };
    /* a resposta está completa? (só então conferimos) */
    const completo = () => {
      const A = P.a, cheio = k => A[k] != null && A[k] !== '';
      if (pg.tipo === 'sum') return String(A.s0 || '').length >= String(resposta(pg)).length;
      if (pg.tipo === 'problem' || pg.tipo === 'extenso') return String(A.r || '').length >= String(resposta(pg)).length;
      if (pg.tipo === 'du') return cheio('d0D') && cheio('d0U');
      if (pg.tipo === 'money') return cheio('mD') && cheio('mU');
      if (pg.tipo === 'dictation') return cheio('t0D') && cheio('t0U');
      if (pg.tipo === 'choose') return A.c != null;
      if (pg.tipo === 'hear') return A.h0 != null;
      if (pg.tipo === 'link') return pg.itens[0].every(v => A['l' + v] != null);
      if (pg.tipo === 'paint') { let v = 0; for (let j = 0; j < (pg.barras || 2); j++) v += A['b' + j] ? 10 : 0; for (let j = 0; j < 9; j++) v += A['u' + j] ? 1 : 0; return v >= pg.itens[0]; }
      return false;
    };
    const escrito = () => { const A = P.a; if (pg.tipo === 'sum') return A.s0; if (pg.tipo === 'problem' || pg.tipo === 'extenso') return A.r; const p = { du: 'd0', money: 'm', dictation: 't0' }[pg.tipo]; if (p) return (A[p + 'D'] || '') + (A[p + 'U'] || ''); if (pg.tipo === 'choose') return A.c; if (pg.tipo === 'hear') return A.h0; if (pg.tipo === 'link') return pg.itens[0].map(v => v + '→' + A['l' + v]).join(' '); return ''; };
    const acertou = () => { P.ok = 1; ocupado = true; salvar(S); festa(wrap, pg.tipo === 'link' || pg.tipo === 'trace' ? null : resposta(pg), () => ir(i + 1)); };
    const errou = (e, v) => {
      P.erros = P.erros || []; P.erros.push({ e, v, t: Date.now() }); salvar(S); balanca(); ocupado = true;
      setTimeout(() => {
        ocupado = false; const A = P.a;
        if (escreve) { Object.keys(A).forEach(k => delete A[k]); ui.muda(); const pr = stage.querySelector('.ans'); if (pr) marca(pr.dataset.k); }
        else if (pg.tipo === 'choose') { delete A.c; ui.muda(); } else if (pg.tipo === 'hear') { delete A.h0; ui.muda(); } else if (pg.tipo === 'link') { Object.keys(A).forEach(k => delete A[k]); ui.muda(); }
      }, 650);
    };
    const confere = () => { if (ocupado || !completo()) return; const r = corrige(pg, P.a); if (r === true) acertou(); else if (r === false) errou(resposta(pg), escrito()); };
    const digita = c => {
      if (!campoAtivo || ocupado) return; const du = /[DU]$/.test(campoAtivo); let v = String(P.a[campoAtivo] || '');
      v = c === '⌫' ? v.slice(0, -1) : du ? c : (v + c).slice(0, 4);
      P.a[campoAtivo] = v; const b = stage.querySelector(`[data-k="${campoAtivo}"]`); if (b) b.textContent = v; salvar(S);
      if (du && c !== '⌫' && campoAtivo.endsWith('D') && !P.a[campoAtivo.slice(0, -1) + 'U']) marca(campoAtivo.slice(0, -1) + 'U');
      if (c !== '⌫') confere();
    };
    const ui = {
      sel: null,
      muda() { salvar(S); stage.querySelector('.page').replaceWith(conteudo(pg, P.a, retrato, ui)); marca(campoAtivo); if (!ocupado) confere(); },
      teclado(k) { marca(k); }
    };
    /* traçado: confere direção de cada traço */
    const avaliaTraco = st => {
      if (pg.tipo !== 'trace' || pg.modo === 'livre' || ocupado || st.e) return;
      const alvos = [...stage.querySelectorAll('.alvo')]; if (!alvos.length) return;
      const r = cv.getBoundingClientRect(), pts = [];
      for (let j = 0; j < st.p.length; j += 2) pts.push([r.left + st.p[j] * r.width / cv.width, r.top + st.p[j + 1] * r.height / cv.height]);
      if (pts.length < 4) return;
      let melhor = null;
      alvos.forEach((path, idx) => {
        const m = path.getScreenCTM(), L = path.getTotalLength(), am = [];
        for (let k = 0; k <= 80; k++) { const q = path.getPointAtLength(L * k / 80), sp = new DOMPoint(q.x, q.y).matrixTransform(m); am.push([sp.x, sp.y, k / 80]); }
        const xs = am.map(a => a[0]), ys = am.map(a => a[1]), diag = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) || 1;
        let soma = 0; const ts = pts.map(p => { let b = 1e9, tt = 0; for (const a of am) { const d = Math.hypot(a[0] - p[0], a[1] - p[1]); if (d < b) { b = d; tt = a[2]; } } soma += b; return tt; });
        const media = soma / pts.length / diag;
        if (!melhor || media < melhor.media) melhor = { idx, media, ts };
      });
      if (melhor.media > .2) return;
      const ts = melhor.ts, cob = Math.max(...ts) - Math.min(...ts); if (cob < .3) return;
      let sobe = 0, desce = 0; for (let j = 1; j < ts.length; j++) { const d = ts[j] - ts[j - 1]; if (Math.abs(d) > .5) continue; if (d > 0) sobe += d; else desce -= d; }
      if (desce > sobe * 1.3) { errou('traço do ' + pg.itens.join(' '), 'ao contrário'); setTimeout(() => { P.d.length = 0; P.tr = []; pintar(cv, P.d); salvar(S); }, 650); return; }
      if (cob < .55) return;
      P.tr = P.tr || []; if (!P.tr.includes(melhor.idx)) P.tr.push(melhor.idx); salvar(S);
      if (P.tr.length >= alvos.length) acertou();
    };
    /* área obrigatória: se a linha sair da faixa cinza, treme e volta ao começo */
    let cache = null;
    const vigia = st => {
      if (pg.tipo !== 'trace' || pg.modo === 'livre' || ocupado) return true;
      if (!cache || cache.st !== st) {
        cache = { st, alvos: [...stage.querySelectorAll('.alvo')].map(path => { const m = path.getScreenCTM(), L = path.getTotalLength(), sc = Math.hypot(m.a, m.b), pts = []; for (let k = 0; k <= 160; k++) { const q = path.getPointAtLength(L * k / 160), sp = new DOMPoint(q.x, q.y).matrixTransform(m); pts.push([sp.x, sp.y]); } return { pts, tol: Number(path.dataset.faixa) / 2 * sc + 5 }; }) };
        if (!cache.alvos.length) return true;
      }
      const r = cv.getBoundingClientRect(), n = st.p.length, x = r.left + st.p[n - 2] * r.width / cv.width, y = r.top + st.p[n - 1] * r.height / cv.height;
      const dentro = cache.alvos.some(a => a.pts.some(p => Math.hypot(p[0] - x, p[1] - y) <= a.tol));
      if (dentro) return true;
      errou('traço do ' + pg.itens.join(' '), 'saiu da linha');
      setTimeout(() => { P.d.length = 0; P.tr = []; pintar(cv, P.d); salvar(S); }, 0);
      return false;
    };
    let pad = null;
    if (escreve) { pad = el('div', 'pad'); '1234567890'.split('').forEach(c => pad.appendChild(btn(c, () => digita(c)))); pad.appendChild(btn('⌫ Apagar número', () => digita('⌫'), 'apaga')); }
    area.appendChild(stage);
    const ico = { seta: '<svg viewBox="0 0 24 24"><path d="M5 3l14 8-6 2-3 6z"/></svg>', lapis: '<svg viewBox="0 0 24 24"><path d="M4 20l1-5L16 4l4 4L9 19zM14 6l4 4"/></svg>', borracha: '<svg viewBox="0 0 24 24"><path d="M3 15l10-10 8 8-7 7H8zM8 10l8 8M14 20h7"/></svg>' };
    const fs = {};
    const usa = f => { ferramenta = f; stage.classList.toggle('seta', f === 'seta'); for (const k in fs) fs[k].classList.toggle('on', k === f); };
    [['seta', 'Seta', 'Seta: clicar'], ['lapis', 'Lápis', 'Lápis: escrever e desenhar'], ['borracha', 'Borracha', 'Borracha: apagar um pedaço']].forEach(([f, l, d]) => { fs[f] = btn(ico[f] + `<small>${l}</small>`, () => usa(f), '', d); tools.appendChild(fs[f]); });
    tools.appendChild(btn('<svg viewBox="0 0 24 24"><path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13"/></svg><small>Limpar</small>', () => { P.d.length = 0; pintar(cv, P.d); salvar(S); }, '', 'Apagar todo o desenho desta página'));
    /* material dourado: mostra os números da conta em barras e cubinhos */
    const nums = pg.tipo === 'sum' || pg.tipo === 'problem' ? pg.itens[0] : null;
    if (nums && nums.every(x => x < 100)) {
      let painel = null;
      tools.appendChild(btn('<svg viewBox="0 0 24 24"><rect x="4" y="3" width="5" height="18"/><rect x="13" y="13" width="7" height="7"/></svg><small>Blocos</small>', () => {
        if (painel) { painel.remove(); painel = null; return; }
        painel = el('div', 'blocos', nums.map(x => `<div><b>${cor(x)}</b>${blocos(x, retrato ? 100 : 150)}</div>`).join('') + '<small>Barra azul = 10 · cubinho vermelho = 1 · toque para fechar</small>');
        painel.onclick = () => { painel.remove(); painel = null; }; area.appendChild(painel);
      }, '', 'Mostrar a conta com barras (dezenas) e cubinhos (unidades)'));
    }
    const nav = el('div', 'tools nav');
    const volta = btn('←', () => ir(i - 1), '', 'Página anterior'); volta.disabled = !i;
    nav.append(volta, btn(i + 1 === N ? 'Terminar ✓' : 'Próxima →', () => ir(i + 1), 'pri'));
    const tit = el('div', 'tit'), ouve = btn('🔊', () => falar(leitura(pg)), 'ouve', 'Ouvir a pergunta'); tit.append(el('span', '', esc(pg.t)), ouve);
    wrap.append(...[top, tit, area, pad, tools, nav].filter(Boolean)); tela(wrap);
    if (!P.h) P.h = Math.round(Math.max(pg.tipo === 'sum' ? 150 * pg.itens[0].length + 260 : pg.tipo === 'problem' ? 660 : pg.tipo === 'paint' ? (retrato ? 760 : 640) : escreve ? 540 : retrato ? 700 : 560, Math.min(retrato ? 1000 : 900, W * (area.clientHeight - 4) / (area.clientWidth - 8))));
    H = P.h; P.w = W; stage.style.width = W + 'px'; stage.style.height = H + 'px'; cv.width = W; cv.height = H;
    stage.append(conteudo(pg, P.a, retrato, ui), cv); ligaDesenho(cv, P.d, () => ferramenta === 'borracha', st => { salvar(S); if (st) avaliaTraco(st); }, vigia); usa(ferramenta);
    const primeiro = stage.querySelector('.ans'); if (primeiro) marca(primeiro.dataset.k);

    const ajusta = () => { const k = Math.min((area.clientWidth - 8) / W, (area.clientHeight - 4) / H); stage.style.transform = `scale(${k})`; stage.style.left = (area.clientWidth - W * k) / 2 + 'px'; stage.style.top = (area.clientHeight - H * k) / 2 + 'px'; };
    ajusta();
    const tecla = e => { if (/^\d$/.test(e.key)) digita(e.key); else if (e.key === 'Backspace') digita('⌫'); };
    let ult = Date.now(), n = 0;
    const timer = setInterval(() => { const a = Date.now(); if (!document.hidden) P.s += (a - ult) / 1000; ult = a; relogio.textContent = tempo(P.s); if (++n % 10 === 0) { S.updated = a; persist(); } }, 1000);
    addEventListener('resize', ajusta); addEventListener('keydown', tecla);
    limpa = () => { clearInterval(timer); if (!document.hidden) P.s += (Date.now() - ult) / 1000; removeEventListener('resize', ajusta); removeEventListener('keydown', tecla); persist(); };
  }
  /* o que o botão 🔊 lê: a pergunta, nunca a resposta */
  function leitura(pg) {
    if (pg.tipo === 'sum') return pg.itens[0].map(extenso).join(' mais ');
    if (pg.tipo === 'problem') return pg.q;
    if (pg.tipo === 'extenso') return pg.palavra;
    if (pg.tipo === 'choose') return pg.itens[0].q;
    if (pg.tipo === 'hear' || pg.tipo === 'dictation') return extenso(pg.tipo === 'hear' ? pg.itens[0].ok : pg.itens[0]);
    if (pg.tipo === 'paint') return pg.t + '. O número é ' + extenso(pg.itens[0]);
    if (pg.tipo === 'trace') return pg.t + '. ' + pg.itens.map(x => extenso(Number(x))).join(', ');
    return pg.t;
  }

  function fim() {
    const s = S, t = tarefaS(s), ganhou = s.pg.filter(p => p.ok).length;
    pagina(el('h1', '', '⭐'), el('div', 'q', `Parabéns!<br>Você terminou!<br>Ganhou ${ganhou} estrelas`), btn('Ver minha coleção', colecao, 'big estrelas'), btn('Voltar ao começo', inicio, 'big'), segura('Relatório (adulto, segure)', () => relatorio(s)));
    if (!cfg.calmo) falar(`Parabéns! Você terminou! Ganhou ${ganhou} estrelas.`);
  }

  /* ---------- área do adulto ---------- */
  /* evolução por número e mapa de erros */
  function evolucao() {
    const lista = sessoes.filter(s => !s.apagada).sort((a, b) => a.inicio - b.inicio), por = {}, erros = {};
    lista.forEach((s, si) => {
      const t = tarefaS(s); if (!t) return;
      s.pg.forEach((p, i) => {
        const pg = t.paginas[i]; if (!pg) return;
        (p.erros || []).forEach(e => { const k = `${e.e} → ${e.v}`; erros[k] = erros[k] || { e: e.e, v: e.v, n: 0, ult: 0 }; erros[k].n++; erros[k].ult = Math.max(erros[k].ult, e.t || 0); });
        const n = alvo(pg); if (n == null || !p.o) return;
        const r = por[n] = por[n] || { sess: {}, tempo: 0, q: 0 }; const x = r.sess[si] = r.sess[si] || { ok: 0, q: 0, d: s.inicio };
        x.q++; if (p.ok && !(p.erros && p.erros.length)) x.ok++; r.tempo += p.s; r.q++;
      });
    });
    const tab = el('div', 'box evol');
    const nums = Object.keys(por).map(Number).sort((a, b) => a - b);
    tab.innerHTML = '<b>Acerto de primeira por número, sessão a sessão</b><div class="leg">Cada ponto é uma sessão (da mais antiga à mais recente). Tempo = média por página.</div>' + (nums.length ? `<table><tr><th>Número</th><th>Evolução</th><th>Última</th><th>Tempo</th></tr>${nums.map(n => {
      const ss = Object.values(por[n].sess), pc = ss.map(x => x.ok / x.q), w = 220, h = 44, dx = ss.length > 1 ? (w - 16) / (ss.length - 1) : 0;
      const pts = pc.map((v, j) => [8 + j * dx, h - 6 - v * (h - 12)]);
      const linha = `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><line x1="0" x2="${w}" y1="${h - 6}" y2="${h - 6}" stroke="#ddd"/><line x1="0" x2="${w}" y1="6" y2="6" stroke="#eee" stroke-dasharray="3 3"/>${pts.length > 1 ? `<polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="#2a62c9" stroke-width="2.5"/>` : ''}${pts.map((p, j) => `<circle cx="${p[0]}" cy="${p[1]}" r="${j === pts.length - 1 ? 4.5 : 3}" fill="#2a62c9"><title>${new Date(ss[j].d).toLocaleDateString('pt-BR')}: ${Math.round(pc[j] * 100)}%</title></circle>`).join('')}</svg>`;
      return `<tr><td class="n">${cor(n)}</td><td>${linha}</td><td>${Math.round(pc[pc.length - 1] * 100)}%</td><td>${tempo(por[n].tempo / por[n].q)}</td></tr>`;
    }).join('')}</table>` : '<div>Ainda não há páginas de números feitas.</div>');
    const mapa = el('div', 'box'), es = Object.values(erros).sort((a, b) => b.n - a.n || b.ult - a.ult).slice(0, 30);
    mapa.innerHTML = '<b>Mapa de erros: o que era e o que ele respondeu</b>' + (es.length ? `<table><tr><th>Era</th><th>Respondeu</th><th>Vezes</th><th>Última vez</th></tr>${es.map(x => `<tr><td${typeof x.e === 'number' ? ' class="n">' + cor(x.e) : '>' + esc(x.e)}</td><td${/^\d+$/.test(String(x.v)) ? ' class="n">' + cor(x.v) : '>' + esc(x.v)}</td><td>${x.n}</td><td>${x.ult ? new Date(x.ult).toLocaleDateString('pt-BR') : ''}</td></tr>`).join('')}</table>` : '<div>Nenhum erro registrado ainda (os erros passam a ser guardados a partir desta versão).</div>');
    pagina(btn('← Área do adulto', adulto), el('h2', '', 'Evolução'), tab, mapa, btn('← Área do adulto', adulto));
  }
  /* impressão em preto e branco de uma tarefa inteira */
  function imprimir(t) {
    let pr = document.getElementById('print'); if (pr) pr.remove();
    pr = el('div'); pr.id = 'print';
    t.paginas.forEach((pg, i) => {
      const escreve = ['sum', 'problem', 'du', 'money', 'dictation', 'extenso'].includes(pg.tipo), W = 1000, H = Math.round(Math.max(pg.tipo === 'sum' ? 150 * pg.itens[0].length + 260 : pg.tipo === 'problem' ? 660 : pg.tipo === 'extenso' ? 600 : escreve ? 540 : 560, 660));
      const folha = el('div', 'folha', `<div class="ftit">${esc(t.nome)} · ${i + 1}/${t.paginas.length} · ${esc(pg.t)}</div>`);
      const st = el('div', 'stage'); st.style.width = W + 'px'; st.style.height = H + 'px'; st.style.transform = `scale(${680 / W})`;
      st.appendChild(conteudo(pg, {}, false, null)); const box = el('div', 'fbox'); box.style.height = H * 680 / W + 'px'; box.appendChild(st); folha.appendChild(box); pr.appendChild(folha);
    });
    document.body.appendChild(pr);
    setTimeout(() => { print(); }, 300);
    addEventListener('afterprint', () => pr.remove(), { once: true });
  }
  function escolheImpressao() {
    pagina(el('h2', '', 'Imprimir tarefa (preto e branco)'), ...MATERIAS.flatMap(m => m.tarefas).map(t => btn(`${t.nome} · ${t.sub} (${t.paginas.length} páginas)`, () => imprimir(t))), btn('← Área do adulto', adulto));
  }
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
      const t = tarefaS(s); if (!t) return null;
      const total = s.pg.reduce((a, p) => a + p.s, 0);
      return btn(`${t.nome} (${t.sub}) · ${new Date(s.inicio).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })} · ${tempo(total)}${s.fim ? '' : ' · não terminou'}`, () => relatorio(s));
    });
    pagina(el('h2', '', 'Área do adulto'), btn('📈 Evolução e mapa de erros', evolucao, 'pri'), btn('🖨 Imprimir tarefa', escolheImpressao), el('h2', '', 'Relatórios'), ...lista, lista.length ? null : el('div', '', 'Ainda não há nenhum.'), login, btn('← Voltar', inicio));
  }
  function campoNota(obj, k, kd, rotulo) {
    const b = el('div', 'box'), tx = el('textarea'), cv = el('canvas', 'draw'); tx.placeholder = rotulo; tx.value = obj[k] || ''; cv.width = 900; cv.height = 450;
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
    const t = tarefaS(s), res = s.pg.map((p, i) => p.m || ({ true: 'ok', false: 'no', null: '' })[corrige(t.paginas[i], p.a)]);
    const resumo = el('div', 'box');
    const conta = () => { const r = s.pg.map((p, i) => p.m || ({ true: 'ok', false: 'no', null: '' })[corrige(t.paginas[i], p.a)]); resumo.innerHTML = `<b>${esc(t.nome)} · ${esc(t.sub)}</b><div>${new Date(s.inicio).toLocaleString('pt-BR')} · tempo total ${tempo(s.pg.reduce((a, p) => a + p.s, 0))}</div><div>Acertou ${r.filter(x => x === 'ok').length} · Em parte ${r.filter(x => x === 'meio').length} · Errou ${r.filter(x => x === 'no').length} · Sem avaliar ${r.filter(x => !x).length}</div><div>Acertou de primeira: ${s.pg.filter(p => p.ok && !(p.erros && p.erros.length)).length} · Estrelas: ${s.pg.filter(p => p.ok).length}</div>`; };
    conta();
    const cards = s.pg.map((p, i) => {
      const pg = t.paginas[i], c = el('div', 'box'), ret = p.o === 'r', W = p.w || (ret ? 600 : 1000), H = p.h || (ret ? 850 : 660), k = Math.min(ret ? 260 : 440, innerWidth - 66) / W;
      const th = el('div', 'thumb'); th.style.width = W * k + 'px'; th.style.height = H * k + 'px';
      const st = el('div', 'stage'); st.style.width = W + 'px'; st.style.height = H + 'px'; st.style.transform = `scale(${k})`;
      const cv = el('canvas'); cv.width = W; cv.height = H; pintar(cv, p.d); st.append(conteudo(pg, p.a, ret, null), cv); th.appendChild(st);
      const marcas = el('div', 'row'), bs = {};
      [['ok', 'Acertou'], ['meio', 'Em parte'], ['no', 'Errou']].forEach(([m, l]) => { bs[m] = btn(l, () => { p.m = m; for (const x in bs) bs[x].classList.toggle('on', x === m); salvar(s); conta(); }, res[i] === m ? 'on' : ''); marcas.appendChild(bs[m]); });
      const tent = (p.erros || []).length ? el('div', 'tent', 'Tentativas erradas antes: ' + p.erros.map(e => esc(e.v)).join(', ')) : null;
      c.append(...[el('b', '', `${i + 1}. ${esc(pg.t)} · ${p.o ? tempo(p.s) : 'não feita'}`), th, tent].filter(Boolean), marcas, campoNota(p, 'n', 'nd', 'Anotação desta página'));
      return c;
    });
    pagina(btn('← Relatórios', adulto), resumo, ...cards, el('h2', '', 'Observação geral'), campoNota(s, 'nota', 'notaD', 'Como foi a aula?'),
      btn('Apagar este relatório', () => { if (confirm('Apagar este relatório?')) { s.apagada = 1; salvar(s); adulto(); } }), btn('← Relatórios', adulto));
  }

  addEventListener('pagehide', persist);
  inicio();
})();
