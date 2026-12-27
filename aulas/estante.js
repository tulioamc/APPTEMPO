/* Estante dos álbuns (Tulio, 27/12): móvel de 3 prateleiras; os 4 álbuns ficam na de cima,
   cada um com o nome na etiqueta da capa e a contagem (ex.: 23/80) na plaquinha da prateleira.
   Nas outras prateleiras: o porta-retrato do Rafa e a plantinha (já vêm no desenho do fundo).
   Usado pelo app.js (estante e animação da primeira vez) e pela previa-estante.html. */
(function () {
  const B = 'estante/';
  /* etiqueta de cada capa, em % do livro (medido nos desenhos) */
  const ETQ = { 1: [31, 66, 46, 10], 2: [33, 73, 46, 14], 3: [40.2, 71.8, 40, 9, 'skewY(-7deg)'], 4: [20, 64, 49, 13] }; /* o 3 está em perspectiva (Tulio, 27/12) */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  /* d = { n, nome, c, total, novas, tranc } */
  const livroHTML = d => {
    const [x, y, w, h, tr] = ETQ[d.n], completo = !d.tranc && d.total && d.c >= d.total;
    return `<img class="lv-img" src="${B}livro${d.n}.webp" alt="" draggable="false">` +
      `<span class="lv-etq" style="left:${x}%;top:${y}%;width:${w}%;height:${h}%${tr ? ';transform:' + tr : ''}"><b>${esc(d.nome)}</b></span>` +
      (d.tranc ? '<span class="lv-cad" aria-hidden="true">🔒</span>' : '') +
      (completo ? `<img class="lv-medalha" src="${B}medalha.webp" alt="" draggable="false">` : '') + (d.novas ? `<span class="lv-nova">${d.novas} nova${d.novas > 1 ? 's' : ''}</span>` : '') +
      `<span class="lv-placa${completo ? ' completa' : ''}">${d.tranc ? '???' : `<b class="lv-c">${d.c}</b>/${d.total}`}</span>`;
  };
  const rotulo = d => d.tranc ? 'Álbum surpresa, trancado' : `${d.nome}: ${d.c} de ${d.total} figurinhas`;
  /* monta o móvel; aoTocar(n, botão) quando toca num livro */
  function montar(livros, aoTocar) {
    const m = document.createElement('div'); m.className = 'movel';
    const p = document.createElement('div'); p.className = 'prat1'; m.appendChild(p);
    livros.forEach(d => {
      const b = document.createElement(aoTocar ? 'button' : 'div'); b.className = 'lv lv' + d.n + (d.tranc ? ' tranc' : '');
      if (aoTocar) { b.type = 'button'; b.onclick = () => aoTocar(d.n, b); }
      b.setAttribute('aria-label', rotulo(d)); b.innerHTML = livroHTML(d); b.dataset.n = d.n; p.appendChild(b);
    });
    return m;
  }
  /* conta a plaquinha de 0 até o valor */
  function conta(b, ate, ms) {
    const el = b.querySelector('.lv-c'); if (!el) return; const t0 = performance.now();
    const f = t => { const k = Math.min(1, (t - t0) / ms); el.textContent = Math.round(ate * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(f); };
    requestAnimationFrame(f);
  }
  /* animação da primeira vez que ele vê os álbuns.
     o = { livros, calmo, titulo1, confetes(ms,qtd,origem), falar(txt), som: { vitoria, vira, bate, suspense }, depois(querVer) } */
  function abrir(o) {
    const S = o.som || {}, nada = () => {}, som = k => (S[k] || nada)(), confetes = o.confetes || nada, falar = o.falar || nada;
    const ov = document.createElement('div'); ov.className = 'abre-livros' + (o.calmo ? ' calmo' : ''); ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Álbuns novos');
    const tit = document.createElement('h1'); tit.textContent = o.titulo1 || 'Você completou o álbum 1!';
    const m = montar(o.livros); m.classList.add('animando');
    const bts = document.createElement('button'); bts.type = 'button'; bts.className = 'btn big pri escondido'; bts.textContent = 'Ver meus álbuns →';
    ov.append(tit, m, bts); document.body.appendChild(ov);
    const L = [...m.querySelectorAll('.lv')], ts = [], em = (t, f) => ts.push(setTimeout(f, t));
    [1, 2].forEach(k => { if (L[k]) L[k].insertAdjacentHTML('beforeend', `<span class="embrulho e-${k + 1}"><i class="e1"></i><i class="e2"></i><b>🎀</b></span>`); });
    const fecha = v => { ts.forEach(clearTimeout); ov.remove(); document.querySelectorAll('canvas.confete').forEach(c => c.remove()); if (o.depois) o.depois(v); };
    bts.onclick = () => fecha(true);
    const meio = d => { const r = d.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
    const placa = (d, n) => { d.classList.add('placa-on'); const x = o.livros[n]; if (x && !x.tranc) conta(d, x.c, 900); };
    if (o.calmo) { L.forEach(d => d.classList.add('aberto', 'placa-on', 'trava')); tit.textContent = 'Abriram 2 álbuns novos!'; bts.classList.remove('escondido'); falar('Você completou o álbum! Abriram dois álbuns novos! E tem um álbum surpresa.'); return fecha; }
    /* o álbum 1 nasce grande no meio da tela e depois vai para o lugar dele */
    const r = L[0].getBoundingClientRect(), c = ov.getBoundingClientRect(), topo = tit.getBoundingClientRect().bottom + 20;
    const e1 = Math.min(2.6, (innerHeight - topo - 40) / r.height, innerWidth * .6 / r.width);
    L[0].style.setProperty('--ix', c.left + c.width / 2 - (r.left + r.width / 2) + 'px');
    L[0].style.setProperty('--iy', Math.max(c.top + c.height * .5, topo + r.height * e1 / 2) - (r.top + r.height / 2) + 'px');
    L[0].style.setProperty('--ie', e1);
    em(80, () => m.classList.add('entrou'));
    em(300, () => { L[0].classList.add('grande1'); som('vitoria'); confetes(2200, 110); falar(o.titulo1 || 'Você completou o álbum!'); });
    em(700, () => placa(L[0], 0)); /* o 1 aparece completo logo na primeira parte (Tulio, 27/12) */
    em(2700, () => { L[0].classList.add('guarda'); som('vira'); });
    const presente = (d, n, t, txt) => {
      em(t, () => d.classList.add('cai'));
      em(t + 550, () => { d.classList.add('bate'); som('bate'); });
      em(t + 1100, () => { d.classList.add('treme'); som('suspense'); });
      em(t + 2100, () => { d.classList.remove('treme'); d.classList.add('aberto'); tit.textContent = txt; som('vitoria'); confetes(2200, 90, meio(d)); });
      em(t + 2500, () => placa(d, n));
    };
    em(3700, () => { tit.textContent = 'O que será? 🎁'; });
    presente(L[1], 1, 3800, `Abriu o álbum ${o.livros[1].nome}!`);
    presente(L[2], 2, 6900, `Abriu o ${o.livros[2].nome}!`);
    em(6200, () => falar('Abriram dois álbuns novos!'));
    em(10100, () => { L[3].classList.add('chega'); som('vira'); tit.textContent = 'E tem um álbum surpresa… 🔒'; });
    em(10500, () => falar('E tem um álbum surpresa!'));
    em(11000, () => { L[3].classList.add('trava'); som('bate'); });
    em(11300, () => placa(L[3], 3));
    em(12000, () => { tit.textContent = 'Abriram 2 álbuns novos!'; bts.classList.remove('escondido'); });
    return fecha;
  }
  window.ESTANTE = { montar, abrir, rotulo };
})();
