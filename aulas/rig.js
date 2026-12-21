/* Rafa com rig (Tulio, 20/12): peças já recortadas pelo Magnific (cabeça lisa, cabelo, orelhas, olhos sem íris,
   íris, piscada, sobrancelhas, nariz, duas bocas, busto), encaixadas por cima do desenho inteiro do Rafa.
   A cabeça segue o mouse (ou o dedo) com parallax: o nariz mexe mais, olhos, boca e sobrancelhas um pouco menos,
   cabelo menos ainda e as orelhas vão um pouco para o lado contrário. As íris olham para o ponteiro, dentro do olho.
   Pisca sozinho. Tocar nele = sorriso com aparelho. Modo calmo: parado. Medidas em pixels do desenho de 800 px. */
(function () {
  const P = 'rafa/rig/';
  /* [arquivo, x, y, largura, altura, camada, extra] */
  const PARTES = [
    ['orelha-e', 246, 302, 44, 85, 'orelha'], ['orelha-d', 510, 302, 43, 85, 'orelha'],
    ['tronco', 111, 464, 578, 349, 'corpo'],
    ['cabeca', 290, 176, 225, 392, 'rosto'],
    ['olho-e', 304, 289, 82, 48, 'olho', 'olho'], ['olho-d', 414, 289, 82, 48, 'olho', 'olho'],
    ['fechado-e', 314, 297, 61, 32, 'olho', 'fechado'], ['fechado-d', 424, 297, 61, 32, 'olho', 'fechado'],
    ['sobrancelha-e', 303, 256, 74, 28, 'sobr'], ['sobrancelha-d', 423, 256, 74, 28, 'sobr'],
    ['nariz', 372, 337, 56, 50, 'nariz'],
    ['sorriso', 347, 385, 106, 38, 'boca', 'boca'], ['sorriso-aparelho', 347, 380, 106, 63, 'boca', 'grande'],
    ['cabelo', 232, 66, 348, 272, 'cabelo']
  ];
  const IRIS = { e: [330, 298], d: [440, 298] }, TI = 31;
  /* profundidade de cada peça (px do desenho): nariz mais perto, orelhas mais longe */
  const Z = { orelha: -45, rosto: 0, olho: 18, sobr: 22, nariz: 55, boca: 24, cabelo: 40 };
  const CX = 110, CY = 40, W = 580, H = 760; /* recorte visível do desenho */
  window.rafaRig = function (altura) {
    altura = altura || 160; const esc = altura / H;
    const box = document.createElement('div'); box.className = 'rig'; box.style.width = W * esc + 'px'; box.style.height = altura + 'px';
    const pal = document.createElement('div'); pal.className = 'rig-palco'; pal.style.cssText = `width:800px;height:800px;transform:scale(${esc}) translate(${-CX}px,${-CY}px)`; box.appendChild(pal);
    const corpo = document.createElement('div'), cab = document.createElement('div'); corpo.className = 'rig-corpo'; cab.className = 'rig-cabeca'; pal.append(corpo, cab);
    const iris = [];
    const img = (n, x, y, w, h) => { const e = document.createElement('img'); e.src = P + n + '.webp'; e.alt = ''; e.draggable = false; e.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`; return e; };
    PARTES.forEach(([n, x, y, w, h, c, ex]) => {
      let e;
      if (ex === 'olho') { /* olho branco + íris recortada no formato do olho */
        e = document.createElement('div'); e.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
        const lado = n.slice(-1), b = img(n, 0, 0, w, h), m = document.createElement('div');
        m.className = 'rig-masc'; m.style.cssText = `-webkit-mask-image:url(${P}${n}-mascara.webp);mask-image:url(${P}${n}-mascara.webp)`;
        const ir = img('iris-' + lado, IRIS[lado][0] - x, IRIS[lado][1] - y, TI, TI); ir.className = 'rig-iris'; iris.push(ir);
        m.appendChild(ir); e.append(b, m);
      } else e = img(n, x, y, w, h);
      e.classList.add('rig-p'); if (ex) e.classList.add('rig-' + ex);
      if (c === 'corpo') corpo.appendChild(e); else { e.style.transform = `translateZ(${Z[c] || 0}px)`; cab.appendChild(e); }
    });
    let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0, vivo = true;
    const passo = () => { cx += (tx - cx) * .12; cy += (ty - cy) * .12;
      cab.style.transform = `rotateY(${cx * 16}deg) rotateX(${-cy * 10}deg) rotateZ(${cx * 1.5}deg)`;
      iris.forEach(p => { p.style.transform = `translate(${cx * 9}px,${cy * 4}px)`; });
      if (vivo && (Math.abs(tx - cx) > .002 || Math.abs(ty - cy) > .002)) raf = requestAnimationFrame(passo); else raf = 0; };
    const mira = (x, y) => { if (!box.isConnected) { if (box.dataset.ok) box.desliga(); return; } box.dataset.ok = 1; if (document.body.classList.contains('calmo')) return;
      const r = box.getBoundingClientRect(), mx = r.left + r.width / 2, my = r.top + r.height * .35;
      tx = Math.max(-1, Math.min(1, (x - mx) / (innerWidth * .45))); ty = Math.max(-1, Math.min(1, (y - my) / (innerHeight * .45))); if (!raf) raf = requestAnimationFrame(passo); };
    const mv = e => mira(e.clientX, e.clientY); addEventListener('pointermove', mv); addEventListener('pointerdown', mv);
    /* celular parado: olha para onde o aparelho inclina (Android; no iPhone precisa de permissão) */
    const gi = e => { if (e.gamma == null) return; mira(innerWidth / 2 + e.gamma / 30 * innerWidth * .45, innerHeight / 2 + (e.beta - 45) / 30 * innerHeight * .45); }; addEventListener('deviceorientation', gi);
    /* pisca a cada 2,5 a 5 s */
    let pt = 0; const pisca = () => { if (!vivo) return; if (!box.isConnected && box.dataset.ok) return box.desliga();
      if (!document.body.classList.contains('calmo')) { box.classList.add('pisca'); setTimeout(() => box.classList.remove('pisca'), 140); if (Math.random() < .2) setTimeout(() => { box.classList.add('pisca'); setTimeout(() => box.classList.remove('pisca'), 120); }, 260); }
      pt = setTimeout(pisca, 2500 + Math.random() * 2500); }; pt = setTimeout(pisca, 1800);
    /* toque: sorriso com aparelho */
    let ft = 0; box.onclick = () => { box.classList.add('feliz'); clearTimeout(ft); ft = setTimeout(() => box.classList.remove('feliz'), 1800); };
    box.desliga = () => { vivo = false; cancelAnimationFrame(raf); clearTimeout(pt); removeEventListener('pointermove', mv); removeEventListener('pointerdown', mv); removeEventListener('deviceorientation', gi); };
    return box;
  };
})();
