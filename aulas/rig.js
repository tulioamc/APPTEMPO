/* Rafa com rig (Tulio, 20/12): partes desenhadas no Magnific (rafa/rig/*.webp), montadas aqui.
   A cabeça segue o mouse (ou o dedo) com parallax: o nariz mexe mais, olhos, boca e sobrancelhas um pouco menos,
   cabelo menos ainda e as orelhas vão um pouco para o lado contrário. As pupilas olham para o ponteiro. Pisca sozinho.
   Tocar nele = sorriso com aparelho e tchau. Modo calmo: parado. Medidas em pixels da folha (800 px). */
(function () {
  const P = 'rafa/rig/';
  /* [arquivo, x, y, camada de parallax, extra] — x/y relativos ao corpo (tronco em 0,0) */
  const PARTES = [
    ['braco-e', -14, 70, 'corpo'], ['braco-d', 244, 70, 'corpo', 'braco-d'],
    ['mao-tchau', 250, -60, 'corpo', 'tchau'],
    ['orelha-e', 61, -100, 'orelha'], ['orelha-d', 192, -100, 'orelha'],
    ['rosto', 81, -165, 'rosto'],
    ['tronco', 0, 0, 'corpo'],
    ['olho-e', 92, -96, 'olho', 'olho-e'], ['olho-d', 149, -96, 'olho', 'olho-d'],
    ['fechado-e', 95, -92, 'olho', 'fechado'], ['fechado-d', 152, -92, 'olho', 'fechado'],
    ['sobrancelha-e', 93, -113, 'sobr'], ['sobrancelha-d', 149, -113, 'sobr'],
    ['nariz', 125, -72, 'nariz'],
    ['sorriso', 102, -24, 'boca', 'boca'], ['sorriso-aparelho', 91, -34, 'boca', 'grande'],
    ['cabelo', 60, -188, 'cabelo']
  ];
  const K = { corpo: 0, orelha: -.25, rosto: .35, olho: .75, sobr: .7, nariz: 1, boca: .7, cabelo: .45 };
  window.rafaRig = function (altura) {
    const W = 360, H = 520, X0 = 34, Y0 = 200, esc = (altura || 160) / H;
    const box = document.createElement('div'); box.className = 'rig'; box.style.width = W * esc + 'px'; box.style.height = altura + 'px';
    const pal = document.createElement('div'); pal.className = 'rig-palco'; pal.style.cssText = `width:${W}px;height:${H}px;transform:scale(${esc})`; box.appendChild(pal);
    const camadas = {};
    PARTES.forEach(([n, x, y, c, ex]) => {
      let e;
      if (ex === 'olho-e' || ex === 'olho-d') { /* olho com a pupila por cima, recortada no formato do olho */
        e = document.createElement('div'); e.className = 'rig-olho'; e.style.cssText = `left:${X0 + x}px;top:${Y0 + y}px;width:51px;height:31px;-webkit-mask-image:url(${P}${n}.webp);mask-image:url(${P}${n}.webp)`;
        const b = document.createElement('img'); b.src = P + n + '.webp'; b.alt = ''; const pu = document.createElement('img'); pu.src = P + 'pupila-' + n.slice(-1) + '.webp'; pu.alt = ''; pu.className = 'rig-pupila';
        e.append(b, pu);
      } else { e = document.createElement('img'); e.src = P + n + '.webp'; e.alt = ''; e.draggable = false; e.style.left = X0 + x + 'px'; e.style.top = Y0 + y + 'px'; }
      e.classList.add('rig-p'); if (ex) e.classList.add('rig-' + ex); e.dataset.c = c; pal.appendChild(e); (camadas[c] = camadas[c] || []).push(e);
    });
    let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0, vivo = true;
    const passo = () => { cx += (tx - cx) * .12; cy += (ty - cy) * .12;
      Object.entries(camadas).forEach(([c, l]) => { const k = K[c]; if (!k) return; l.forEach(e => { e.style.transform = `translate(${cx * k * 14}px,${cy * k * 10}px)` + (c === 'cabelo' || c === 'rosto' ? ` rotate(${cx * 2}deg)` : ''); }); });
      pal.querySelectorAll('.rig-pupila').forEach(p => { p.style.transform = `translate(${cx * 7}px,${cy * 4}px)`; });
      if (vivo && (Math.abs(tx - cx) > .002 || Math.abs(ty - cy) > .002)) raf = requestAnimationFrame(passo); else raf = 0; };
    const mira = (x, y) => { if (!box.isConnected) { if (box.dataset.ok) box.desliga(); return; } box.dataset.ok = 1; if (document.body.classList.contains('calmo')) return; const r = box.getBoundingClientRect(), mx = r.left + r.width / 2, my = r.top + r.height * .3;
      tx = Math.max(-1, Math.min(1, (x - mx) / (innerWidth * .45))); ty = Math.max(-1, Math.min(1, (y - my) / (innerHeight * .45))); if (!raf) raf = requestAnimationFrame(passo); };
    const mv = e => mira(e.clientX, e.clientY); addEventListener('pointermove', mv); addEventListener('pointerdown', mv);
    /* celular parado: olha para onde o aparelho inclina */
    const gi = e => { if (e.gamma == null) return; mira(innerWidth / 2 + e.gamma / 30 * innerWidth * .45, innerHeight / 2 + (e.beta - 45) / 30 * innerHeight * .45); }; addEventListener('deviceorientation', gi);
    /* pisca a cada 2,5 a 5 s */
    let pt = 0; const pisca = () => { if (!vivo) return; if (!box.isConnected && box.dataset.ok) return box.desliga(); if (!document.body.classList.contains('calmo')) { box.classList.add('pisca'); setTimeout(() => box.classList.remove('pisca'), 140); if (Math.random() < .2) setTimeout(() => { box.classList.add('pisca'); setTimeout(() => box.classList.remove('pisca'), 120); }, 260); } pt = setTimeout(pisca, 2500 + Math.random() * 2500); }; pt = setTimeout(pisca, 1800);
    /* toque: sorriso com aparelho e tchau */
    let ft = 0; box.onclick = () => { box.classList.add('feliz'); clearTimeout(ft); ft = setTimeout(() => box.classList.remove('feliz'), 1800); };
    box.desliga = () => { vivo = false; cancelAnimationFrame(raf); clearTimeout(pt); removeEventListener('pointermove', mv); removeEventListener('pointerdown', mv); removeEventListener('deviceorientation', gi); };
    return box;
  };
})();
