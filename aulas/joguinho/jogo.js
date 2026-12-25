/* Corrida do Rafa (Tulio, 25/12): o Rafa corre sozinho; um toque faz ele pular o monstro.
   Dez estrelas enchem a barra e ele vira o Detona Rafa: aí o toque é soco. Não existe "perdeu": trombar só atrasa um pouco.
   Medidas em "unidades do mundo" = pixels da imagem da rua (1493 x 640). */
(function () {
  const APP = '../'; /* raiz do Aulinhas, de onde vêm o robô, a estrela e a lojinha */
  const $ = id => document.getElementById(id);
  const tela = $('tela'), g = tela.getContext('2d');

  /* ---------- imagens ---------- */
  const IMG = {}, FONTES = {
    rafa: 'img/rafa.webp', detona: 'img/detona.webp', monstro: 'img/monstro.webp', rua: 'img/rua.webp',
    robo: APP + 'loja/robo-feliz.webp', robo2: APP + 'loja/robo-animado.webp', estrela: APP + 'loja/icones/estrela.webp', loja: APP + 'loja/icone-loja.webp', parado: APP + 'rafa/parado.png'
  };
  const carrega = Promise.all(Object.entries(FONTES).map(([k, src]) => new Promise(ok => { const i = IMG[k] = new Image(); i.onload = i.onerror = ok; i.src = src; })));
  const CW = 336, CH = 360; /* célula das folhas de sprites; os pés ficam na base */
  const Q = { pula: 8, cai: 9, tropeca: 10, festa: 11, arma: 9, soco: 10, ruge: 4, salta: 5, voa: 6, tonto: 7 };

  /* ---------- medidas ---------- */
  const RUA_W = 1493, CHAO = 566, PISO = 512, E_RAFA = .56, E_DETONA = .64, E_MONSTRO = .5;
  const VOLTAS = 10, FIM = RUA_W * VOLTAS; /* a loja com a vitrine de estrela fica na emenda da rua */
  const ESTRELAS_FORCA = 10, TEMPO_DETONA = 11;
  const MODOS = {
    ajuda: { v: 210, ar: 1.2, espaco: 950, espera: true, txt: 'O jogo espera você tocar na hora de pular.' },
    devagar: { v: 210, ar: 1.2, espaco: 950, txt: 'O Rafa corre devagar.' },
    rapido: { v: 310, ar: 1.05, espaco: 1050, txt: 'O Rafa corre bem rápido!' }
  };
  const ALTURA_PULO = 235;

  /* ---------- preferências ---------- */
  let pref = { modo: 'ajuda', som: true };
  try { pref = Object.assign(pref, JSON.parse(localStorage.getItem('aulinhas_corrida') || '{}')); } catch (e) {}
  if (!MODOS[pref.modo]) pref.modo = 'ajuda';
  const guarda = () => { try { localStorage.setItem('aulinhas_corrida', JSON.stringify(pref)); } catch (e) {} };

  /* ---------- som ---------- */
  let ac = null;
  function tom(nota, t, dur, tipo, vol, ate) {
    if (!pref.som) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
      const hz = n => 440 * Math.pow(2, (n - 69) / 12), t0 = ac.currentTime + .01 + t, o = ac.createOscillator(), v = ac.createGain();
      o.type = tipo; o.frequency.setValueAtTime(hz(nota), t0); if (ate) o.frequency.exponentialRampToValueAtTime(hz(ate), t0 + dur);
      v.gain.setValueAtTime(0, t0); v.gain.linearRampToValueAtTime(vol, t0 + .01); v.gain.exponentialRampToValueAtTime(.0008, t0 + dur);
      o.connect(v); v.connect(ac.destination); o.start(t0); o.stop(t0 + dur + .05);
    } catch (e) {}
  }
  const SOM = {
    pulo: () => tom(60, 0, .28, 'square', .05, 76),
    estrela: () => { tom(83, 0, .09, 'square', .05); tom(88, .08, .3, 'square', .05); },
    opa: () => tom(55, 0, .3, 'triangle', .14, 43),
    soco: () => { tom(48, 0, .16, 'square', .1, 30); tom(76, .05, .2, 'triangle', .1); },
    detona: () => [60, 64, 67, 72, 76, 79].forEach((n, k) => tom(n, k * .08, .3, 'square', .06)),
    fim: () => [67, 67, 67, 72, 76, 74, 76, 79].forEach((n, k) => tom(n, k * .14, .3, 'triangle', .13))
  };
  function fala(txt) {
    if (!pref.som || !window.speechSynthesis) return;
    try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(txt); u.lang = 'pt-BR'; u.rate = .95; speechSynthesis.speak(u); } catch (e) {}
  }

  /* ---------- estado ---------- */
  let J = null, fase = 'inicio', L = {}; /* fase: inicio, jogando, espera, detona, pausa, chegou, fim */
  function novo() {
    J = { modo: MODOS[pref.modo], x: 0, y: 0, vy: 0, t: 0, passo: 0, forca: 0, estrelas: 0, derrubados: 0, detona: 0, tropeco: 0, soco: 0, livre: 0, guardado: 0,
      batidas: 0, ensinou: false, proximo: 700, vez: 0, monstros: [], itens: [], brilhos: [], papel: [], fimT: 0 };
  }

  /* ---------- tamanho: em pé, a rua fica no meio e o botão embaixo; deitado, a rua enche a tela ---------- */
  function mede() {
    const w = innerWidth, h = innerHeight, d = Math.min(2, devicePixelRatio || 1);
    tela.width = Math.round(w * d); tela.height = Math.round(h * d);
    const emPe = h > w, s = emPe ? Math.min(w / 560, h / 900) : Math.max(h / 640, Math.min(h / 500, w / 700));
    const base = emPe ? h - 156 : h; /* onde termina o chão (y = 640) */
    L = { w, h, d, s, emPe, topo: base - 640 * s, vw: w / s, px: emPe ? 110 : Math.min(300, w / s * .22) };
  }

  /* ---------- pista: estrelas, monstro com arco de estrelas, estrelas... ---------- */
  function semeia() {
    const longe = J.x + L.vw + 200;
    while (J.proximo < longe && J.proximo < FIM - 900) {
      const x = J.proximo, k = J.vez++;
      if (J.detona > 1.5) { J.monstros.push({ x: x + 150, q: 0, t: 0, est: 'anda' }); J.proximo += 430; continue; }
      if (k % 2) {
        J.monstros.push({ x: x, q: 0, t: 0, est: 'anda' });
        [-95, 0, 95].forEach((dx, i) => J.itens.push({ x: x - 60 + dx, y: i === 1 ? 300 : 255 }));
        J.proximo += J.modo.espaco;
      } else {
        [0, 90, 180].forEach(dx => J.itens.push({ x: x + dx, y: 90 }));
        J.proximo += J.modo.espaco * .62;
      }
    }
  }

  /* ---------- toque ---------- */
  function toque() {
    if (fase === 'espera') { fase = 'jogando'; aviso(''); J.ensinou = true; J.batidas = 0; pula(); return; }
    if (fase !== 'jogando') return;
    if (J.detona > 0) { if (J.soco <= 0) { J.soco = .42; SOM.soco(); } return; }
    if (J.y > 0) { J.guardado = .25; return; } /* tocou um pouco antes de cair: pula assim que encostar no chão */
    pula();
  }
  function pula() {
    if (J.y > 0) return;
    const T = J.modo.ar; J.vy = 4 * ALTURA_PULO / T; J.y = .1; J.tropeco = 0; J.guardado = 0; SOM.pulo();
  }

  /* ---------- um passo do jogo ---------- */
  function anda(dt) {
    J.t += dt;
    const M = J.modo, chegando = FIM - J.x;
    let v = M.v * (J.detona > 0 ? 1.15 : 1);
    if (J.tropeco > 0) { J.tropeco -= dt; v *= .35; }
    if (J.livre > 0) J.livre -= dt;
    if (J.soco > 0) J.soco -= dt;
    if (J.guardado > 0) J.guardado -= dt;
    J.x += Math.min(v * dt, Math.max(0, chegando)); J.passo += v * dt / 27;
    if (J.y > 0) {
      const G = 8 * ALTURA_PULO / (M.ar * M.ar);
      J.vy -= G * dt; J.y += J.vy * dt;
      if (J.y <= 0) { J.y = 0; J.vy = 0; if (J.guardado > 0 && J.detona <= 0) pula(); }
    }
    if (J.detona > 0) { J.detona -= dt; if (J.detona <= 0) { J.detona = 0; J.forca = 0; J.livre = 1.2; J.soco = 0; J.proximo = Math.max(J.proximo, J.x + L.vw); aviso(''); botao(); } pintaForca(); }
    semeia();

    J.itens = J.itens.filter(i => {
      if (Math.abs(i.x - J.x) < 62 && Math.abs(i.y - (J.y + 95)) < 125) { ganha(i.x, i.y); return false; }
      return i.x > J.x - 500;
    });

    J.monstros.forEach(m => {
      m.t += dt; const d = m.x - J.x;
      if (m.est === 'anda') {
        m.q += dt * 5.5; if (d < L.vw) m.x -= 30 * dt;
        if (J.detona > 0 && d > -40 && d < (J.soco > 0 ? 210 : 125) && J.y < 150) { derruba(m); return; }
        /* espera o toque: no modo com ajuda sempre; nos outros, no primeiro monstro e depois de trombar 2 vezes */
        const ideal = (M.v + 30) * M.ar / 2 + 12;
        if (J.detona <= 0 && J.y === 0 && J.tropeco <= 0 && d > 60 && d < ideal && (M.espera || !J.ensinou || J.batidas >= 2)) {
          fase = 'espera'; aviso('TOQUE PARA PULAR!'); if (!J.ensinou) fala('Toque para pular!'); return;
        }
        if (J.detona <= 0 && J.livre <= 0 && Math.abs(d) < 52 && J.y < 75) {
          J.tropeco = .9; J.livre = 2.2; J.batidas++; J.y = 0; J.vy = 0; m.est = 'ruge'; m.t = 0; SOM.opa(); aviso('OPA!', 900);
        } else if (d < -60 && !m.passou) { m.passou = true; if (J.y > 0) J.batidas = 0; }
      } else if (m.est === 'ruge') { if (m.t > .6) { m.est = 'foge'; m.t = 0; } }
      else if (m.est === 'foge') m.x -= 260 * dt;
      else if (m.est === 'voa') { m.x += 420 * dt; m.y = Math.max(0, 560 * m.t - 700 * m.t * m.t); if (m.t > .8) { m.est = 'tonto'; m.y = 0; } }
    });
    J.monstros = J.monstros.filter(m => m.x > J.x - 700);
    if (chegando <= 0) chega();
    hud();
  }
  function ganha(x, y) {
    J.estrelas++; SOM.estrela(); brilha(x, y, 5);
    if (J.detona <= 0 && J.forca < ESTRELAS_FORCA) { J.forca++; pintaForca(); if (J.forca >= ESTRELAS_FORCA && FIM - J.x > 2200) viraDetona(); }
  }
  function derruba(m) {
    m.est = 'voa'; m.t = 0; J.soco = Math.max(J.soco, .3); J.derrubados++; J.estrelas += 2; SOM.soco(); brilha(m.x, 120, 9);
  }
  const calmo = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
  function brilha(x, y, n) { if (!calmo) for (let k = 0; k < n; k++) { const a = Math.PI * 2 * k / n; J.brilhos.push({ x, y, vx: Math.cos(a) * 150, vy: Math.sin(a) * 150 + 60, t: 0 }); } }
  function viraDetona() {
    fase = 'detona'; J.monstros = J.monstros.filter(m => m.x < J.x + L.vw * .6 || m.est !== 'anda');
    const h = $('heroi').getContext('2d'); h.clearRect(0, 0, CW, CH); h.drawImage(IMG.detona, Q.festa * CW, 0, CW, CH, 0, 0, CW, CH);
    $('detona').hidden = false; SOM.detona(); fala('Detona Rafa!');
    setTimeout(() => {
      $('detona').hidden = true; J.detona = TEMPO_DETONA; J.proximo = J.x + L.vw * .7; J.y = 0; J.vy = 0; botao(); pintaForca(); aviso('TOQUE PARA DAR SOCO!', 2200);
      ult = 0; if (fase === 'detona') fase = 'jogando'; else voltaPara = 'jogando';
    }, 1900);
  }
  function chega() {
    fase = 'chegou'; J.y = 0; J.fimT = 0; J.detona = 0; aviso(''); $('b-acao').hidden = true; SOM.fim(); fala('Você chegou! Parabéns, Rafa!');
    if (!calmo) for (let k = 0; k < 70; k++) J.papel.push({ x: Math.random(), y: -Math.random() * .8, v: .16 + Math.random() * .16, c: ['#ffd23f', '#ff7a1f', '#ff6fb1', '#4cc9e0', '#8b5cf6'][k % 5], g: Math.random() * 6 });
    setTimeout(() => {
      if (fase !== 'chegou') return; fase = 'fim'; $('hud').hidden = true;
      $('f-est').textContent = J.estrelas; $('f-mon').textContent = J.derrubados ? `O Detona Rafa derrubou ${J.derrubados} ${J.derrubados === 1 ? 'monstro' : 'monstros'}!` : 'Que corrida!';
      $('fim').hidden = false;
    }, 2600);
  }

  /* ---------- desenho ---------- */
  function quadro(folha, q, x, y, e, vira) { /* x = centro, y = altura dos pés acima do chão */
    const w = CW * e, h = CH * e; g.save(); g.translate(Math.round(x), CHAO - y); if (vira) g.scale(-1, 1);
    g.drawImage(folha, Math.floor(q) * CW, 0, CW, CH, -w / 2, -h, w, h); g.restore();
  }
  function sombra(x, w, y) { g.fillStyle = `rgba(60,20,50,${Math.max(.12, .34 - y / 900)})`; const l = w * (1 - y / 700); g.fillRect(x - l / 2, CHAO - 5, l, 10); g.fillRect(x - l / 2 + 10, CHAO - 9, l - 20, 18); }
  function desenha(dtReal) {
    g.setTransform(L.d, 0, 0, L.d, 0, 0); g.fillStyle = '#50468f'; g.fillRect(0, 0, L.w, L.h);
    g.fillStyle = '#e9dcff'; for (let k = 0; k < 26; k++) { const x = (k * k * 97 + k * 211) % L.w, y = (k * k * 53 + k * 137) % Math.max(1, L.topo - 20); if (L.topo > 40) g.fillRect(x, y, 3, 3); }
    g.setTransform(L.d * L.s, 0, 0, L.d * L.s, 0, L.topo * L.d); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    const cam = J.x - L.px;
    /* rua */
    const i0 = Math.floor(cam / RUA_W); for (let i = i0; i * RUA_W < cam + L.vw; i++) g.drawImage(IMG.rua, 0, 0, RUA_W, PISO + 4, Math.floor(i * RUA_W - cam), 0, RUA_W + 1, PISO + 4);
    /* calçada quadriculada: anda junto com o Rafa e desce até o fim da tela */
    const fundoY = (L.h - L.topo) / L.s, alt = 32, larg = 74;
    for (let r = 0, y = PISO; y < fundoY; r++, y += alt) { const c0 = Math.floor(cam / larg); for (let c = c0; c * larg < cam + L.vw; c++) { g.fillStyle = (c + r) & 1 ? '#e8806f' : '#fbb389'; g.fillRect(Math.floor(c * larg - cam), y, larg + 1, alt); } }
    g.fillStyle = 'rgba(80,30,70,.35)'; g.fillRect(0, PISO, L.vw, 5);
    /* placa do Mercadinho e robô na chegada */
    const lx = FIM - cam;
    if (lx < L.vw + 700) {
      g.fillStyle = '#1b1026'; g.fillRect(lx - 172, 238, 344, 82); g.fillStyle = '#ff5fa8'; g.fillRect(lx - 166, 244, 332, 70); g.fillStyle = '#2b1030'; g.fillRect(lx - 159, 251, 318, 56);
      g.font = '700 38px Silkscreen, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffe9a8'; g.fillText('MERCADINHO', lx, 281);
      const r = fase === 'chegou' || fase === 'fim' ? IMG.robo2 : IMG.robo, rh = 210; if (r.naturalWidth) { sombra(lx + 190, 120, 0); g.drawImage(r, lx + 105, CHAO - rh, rh * r.naturalWidth / r.naturalHeight, rh); }
    }
    J.itens.forEach(i => { const x = i.x - cam, b = calmo ? 0 : Math.sin(J.t * 4 + i.x) * 5; if (x > -60 && x < L.vw + 60) g.drawImage(IMG.estrela, x - 31, CHAO - i.y - 31 + b, 62, 62); });
    J.monstros.forEach(m => {
      const x = m.x - cam; if (x < -200 || x > L.vw + 200) return;
      const q = { anda: m.q % 4, ruge: Q.ruge, foge: Q.salta, voa: Q.voa, tonto: Q.tonto }[m.est], y = m.est === 'foge' ? Math.abs(Math.sin(m.t * 6)) * 40 : m.y || 0;
      sombra(x, 120, y); quadro(IMG.monstro, q, x, y, E_MONSTRO);
    });
    /* o Rafa */
    const D = J.detona > 0, x = L.px; let q = J.passo % 8;
    if (fase === 'chegou' || fase === 'fim') q = Q.festa; else if (D && J.soco > 0) q = J.soco > .32 ? Q.arma : Q.soco; else if (J.tropeco > 0) q = Q.tropeca; else if (J.y > 0) q = Q.pula;
    const pulinho = (fase === 'chegou' && !calmo) ? Math.abs(Math.sin(J.fimT * 5)) * 34 : J.y;
    sombra(x, 110, pulinho);
    if (!(D && J.detona < 2 && Math.floor(J.detona * 4) % 2)) g.globalAlpha = 1; else g.globalAlpha = .75; /* avisa de leve que está acabando */
    quadro(D ? IMG.detona : IMG.rafa, q, x, pulinho, D ? E_DETONA : E_RAFA); g.globalAlpha = 1;
    if (fase === 'espera') { /* seta apontando para o monstro */
      const m = J.monstros.find(k => k.est === 'anda' && k.x > J.x); if (m) { const mx = m.x - cam, my = CHAO - 215 - (calmo ? 0 : Math.abs(Math.sin(performance.now() / 260)) * 14); g.fillStyle = '#1b1026'; g.fillRect(mx - 14, my - 44, 28, 34); g.beginPath(); g.moveTo(mx - 34, my - 16); g.lineTo(mx + 34, my - 16); g.lineTo(mx, my + 20); g.fill(); g.fillStyle = '#ffd23f'; g.fillRect(mx - 8, my - 38, 16, 30); g.beginPath(); g.moveTo(mx - 21, my - 10); g.lineTo(mx + 21, my - 10); g.lineTo(mx, my + 12); g.fill(); }
    }
    J.brilhos = J.brilhos.filter(b => { b.t += dtReal; b.x += b.vx * dtReal; b.y += b.vy * dtReal; const t = 10 * (1 - b.t / .5); if (t > 0) { g.fillStyle = '#fff3b0'; g.fillRect(b.x - cam - t / 2, CHAO - b.y - t / 2, t, t); } return t > 0; });
    if (J.papel.length) { g.setTransform(L.d, 0, 0, L.d, 0, 0); J.papel.forEach(p => { p.y += p.v * dtReal; g.fillStyle = p.c; g.fillRect((p.x + Math.sin(p.y * 6 + p.g) * .02) * L.w, p.y * L.h, 11, 11); }); }
  }

  /* ---------- placar ---------- */
  let avT = 0;
  function aviso(t, ms) { const a = $('aviso'); clearTimeout(avT); a.textContent = t; a.classList.remove('pop'); if (t) { void a.offsetWidth; a.classList.add('pop'); if (ms) avT = setTimeout(() => { a.textContent = ''; }, ms); } }
  let hudAnt = '';
  function hud() { const p = Math.min(100, J.x / FIM * 100), k = Math.round(p * 5) + '|' + J.estrelas; if (k === hudAnt) return; hudAnt = k; $('feito').style.width = p + '%'; $('cabeca').style.left = 4 + p * .84 + '%'; $('n-est').textContent = J.estrelas; }
  let forAnt = '';
  function pintaForca() {
    const n = J.detona > 0 ? Math.ceil(J.detona / TEMPO_DETONA * ESTRELAS_FORCA) : J.forca, k = n + '|' + (J.detona > 0); if (k === forAnt) return; forAnt = k;
    $('barras').innerHTML = Array.from({ length: ESTRELAS_FORCA }, (_, i) => `<i class="${i < n ? 'cheia' : ''}"></i>`).join(''); $('forca').classList.toggle('ligada', J.detona > 0);
  }
  function botao() { const b = $('b-acao'), D = J.detona > 0; b.hidden = false; b.textContent = D ? 'SOCO' : 'PULAR'; b.classList.toggle('vermelho', D); b.classList.toggle('azul', !D); }

  /* ---------- telas ---------- */
  let voltaPara = 'jogando';
  function mostraInicio() { fase = 'inicio'; novo(); aviso(''); ['pausa', 'fim', 'hud', 'b-acao', 'detona'].forEach(i => { $(i).hidden = true; }); $('inicio').hidden = false; pintaModo(); }
  function pintaModo() { document.querySelectorAll('#modos .bt').forEach(b => { const on = b.dataset.m === pref.modo; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); $('expl').textContent = MODOS[pref.modo].txt; }
  function comeca() { novo(); hudAnt = forAnt = ''; ['inicio', 'pausa', 'fim'].forEach(i => { $(i).hidden = true; }); $('hud').hidden = false; hud(); pintaForca(); botao(); fase = 'jogando'; ult = 0; }
  function pausa() { if (fase !== 'jogando' && fase !== 'espera') return; voltaPara = fase; fase = 'pausa'; $('pausa').hidden = false; $('b-acao').hidden = true; try { speechSynthesis.cancel(); } catch (e) {} }
  function continua() { $('pausa').hidden = true; botao(); fase = voltaPara; ult = 0; }
  const pintaSom = () => { $('b-som').textContent = pref.som ? 'Som: ligado' : 'Som: desligado'; };
  $('modos').onclick = e => { const b = e.target.closest('[data-m]'); if (b) { pref.modo = b.dataset.m; guarda(); pintaModo(); } };
  $('b-jogar').onclick = $('b-denovo').onclick = comeca; $('b-pausa').onclick = pausa; $('b-continuar').onclick = continua; $('b-sair').onclick = $('b-comeco').onclick = mostraInicio;
  $('b-som').onclick = () => { pref.som = !pref.som; guarda(); pintaSom(); };
  /* qualquer lugar da tela vale (dedo, caneta ou mouse), menos os outros botões */
  $('jogo').addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (b && b.id !== 'b-acao') return; if (e.target.closest('.painel')) return; e.preventDefault(); toque(); });
  addEventListener('keydown', e => {
    if (e.repeat) return;
    if (e.key === 'Escape') { if (fase === 'pausa') continua(); else pausa(); return; }
    if ((e.key === ' ' || e.key === 'ArrowUp' || e.key === 'Enter') && (fase === 'jogando' || fase === 'espera')) { e.preventDefault(); toque(); }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pausa(); });
  addEventListener('resize', mede);

  /* ---------- relógio ---------- */
  let ult = 0;
  function volta(agora) {
    const dt = ult ? Math.min(.05, (agora - ult) / 1000) : 0; ult = agora;
    if (fase === 'jogando') anda(dt); else if (fase === 'chegou') J.fimT += dt; else if (fase === 'inicio' && !calmo) { J.x = (J.x + 60 * dt) % (RUA_W * 2); J.passo += dt * 4; }
    desenha(dt); requestAnimationFrame(volta);
  }
  document.querySelectorAll('.est').forEach(i => { i.src = FONTES.estrela; }); $('cabeca').src = FONTES.parado; $('chegada').src = FONTES.loja;
  mede(); mostraInicio(); pintaSom();
  carrega.then(() => requestAnimationFrame(volta));
  window.CORRIDA = { get fase() { return fase; }, get jogo() { return J; }, toque }; /* para os testes */
})();
