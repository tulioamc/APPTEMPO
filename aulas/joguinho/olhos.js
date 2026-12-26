/* Olhos dos monstros (Tulio, 26/12): cada um tem um tipo de pupila e uma cor de íris, tudo desenhado em quadradinhos, no traço de pixel do jogo.
   forma(u, v, d, t): u, v = posição dentro da íris, de -1 a 1; d = quanto a pupila está dilatada; t = tempo. Responde se ali é pupila. */
(function () {
const raio = (u, v) => Math.hypot(u, v);
const FORMAS = {
  redonda: (u, v, d) => raio(u, v) < .46 * d,
  tigre: (u, v, d) => Math.abs(v) < .92 && Math.abs(u) < .3 * d * (1 - (v / .92) ** 2),
  fenda: (u, v, d) => Math.abs(v) < .88 && Math.abs(u) < .17 * d,
  bode: (u, v, d) => Math.abs(u) < .78 && Math.abs(v) < .25 * d,
  estrela: (u, v, d) => { const a = Math.atan2(u, -v), k = Math.abs(((a / (Math.PI * 2) * 5 + 5.5) % 1) - .5) * 2; return raio(u, v) < (.34 + .46 * k) * (.8 + .2 * d); },
  coracao: (u, v, d) => { const x = u * 1.45 / d, y = -v * 1.45 / d + .15, q = x * x + y * y - .55; return q * q * q - x * x * y * y * y < 0; },
  espiral: (u, v, d, t) => Math.sin(Math.atan2(v, u) + raio(u, v) * 9 - t * 4) > .15,
  sepia: (u, v, d) => Math.abs(u) < .8 && Math.abs(v - .26 * Math.cos(u * 7.8)) < .2 * d,
  losango: (u, v, d) => Math.abs(u) / (.46 * d) + Math.abs(v) / .88 < 1,
  trio: (u, v, d) => [[0, -.42], [-.4, .28], [.4, .28]].some(([x, y]) => raio(u - x, v - y) < .27 * d),
  mosaico: (u, v, d) => { const l = Math.floor((v + 2) * 3), c = Math.floor((u + 2) * 3 + (l % 2) * .5); return (l + c) % 2 === 0 && raio(u, v) < .86; },
  contas: (u, v, d) => Math.abs(v) < .86 && (Math.abs(u) < .09 || [-.6, -.2, .2, .6].some(y => raio(u, v - y) < .2 * d)),
  aneis: (u, v, d) => { const r = raio(u, v); return r < .3 * d || (r > .52 && r < .68); },
  lua: (u, v, d) => raio(u, v) < .68 && raio(u - .32, v + .06) > .52 / d,
  ampulheta: (u, v, d) => Math.abs(v) < .74 && Math.abs(u) < (.1 + .6 * Math.abs(v)) * d,
  chama: (u, v, d) => v > -.86 && v < .62 && Math.abs(u) < .48 * d * Math.sin(Math.PI * ((v + .86) / 1.48) ** 1.7),
  raio: (u, v, d) => Math.abs(v) < .86 && Math.abs(u - (v < .06 ? .3 - .55 * (v + .86) / .92 : .3 - .55 * v / .86)) < .21 * d,
  cruz: (u, v, d) => (Math.abs(u) < .2 * d && Math.abs(v) < .72) || (Math.abs(v) < .2 * d && Math.abs(u) < .72),
  mais: (u, v, d) => (Math.abs(u) < .17 && Math.abs(v) < .72 * d) || (Math.abs(v) < .17 && Math.abs(u) < .72 * d),
  cenoura: (u, v, d) => v < -.3 ? v > -.86 && [-.36, 0, .36].some(x => Math.abs(u - x * (-v - .1) * 1.5) < .1) : v < .86 && Math.abs(u) < .5 * d * (1 - (v + .3) / 1.2)
};
/* o = { forma, iris, clara, borda, pupila, tam }: íris com a metade de cima mais escura; e = { x, y, d, t }: para onde olha (de -1 a 1), dilatação e tempo */
window.desenhaOlho = function (cx, x, y, rx, ry, o, e) {
  const q = rx < 16 ? 2 : 3, R = o.raio || Math.min(rx, ry) * (o.tam || .74), ix = x + e.x * Math.max(0, rx - R * .82), iy = y + e.y * Math.max(0, ry - R * .82), f = FORMAS[o.forma];
  for (let py = -Math.ceil(R / q) * q; py <= R; py += q) for (let px = -Math.ceil(R / q) * q; px <= R; px += q) {
    const X = Math.round(ix + px), Y = Math.round(iy + py), u = px / R, v = py / R, r = Math.hypot(u, v); if (r > 1 || ((X - x) / (rx - 1)) ** 2 + ((Y - y) / (ry - 1)) ** 2 > 1) continue;
    cx.fillStyle = r > .84 ? o.borda || '#2a0f1c' : raio(u + .42, v + .46) < .2 ? '#fff' : f(u / .88, v / .88, e.d, e.t) ? o.pupila || '#1d0a18' : v < -.15 ? o.iris : o.clara; cx.fillRect(X, Y, q, q);
  }
};
})();
