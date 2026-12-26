/* Corre do Monstro: uma música para cada mundo (Tulio, 26/12), tocada na hora com Web Audio, sem arquivos.
   Cada tempo da melodia é uma colcheia: nome da nota toca, '-' segura a anterior, '.' é silêncio. Quatro compassos A, A, B, A.
   MUSICA.quadro() roda a cada quadro do jogo e agenda as notas um pouco à frente; perto = 0 a 1 acelera quando o monstro chega. */
(() => {
const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const hz = s => 440 * Math.pow(2, (N[s[0]] + (s[1] === '#' ? 1 : s[1] === 'b' ? -1 : 0) + 12 * (+s.slice(-1) + 1) - 69) / 12);
const lin = s => s.trim().split(/\s+/);
const M = {
  /* rua do Mercadinho: animada, de festa de rua */
  rua: { bpm: 112, som: 'square', vol: .02, bat: 'x.h.s.h.x.x.s.h.',
    acA: ['C3 E4 G4', 'A2 E4 A4', 'F2 F4 A4', 'G2 D4 G4'], acB: ['F2 F4 A4', 'G2 D4 G4', 'E2 E4 G4', 'G2 D4 B4'],
    A: lin('E5 . G5 . A5 G5 E5 . C5 . E5 . A5 - . . A5 . C6 . A5 G5 F5 . G5 - F5 E5 D5 - . .'),
    B: lin('A5 - F5 A5 C6 - A5 . B5 - G5 B5 D6 - B5 . G5 . E5 . B4 . E5 . D5 E5 F5 G5 B5 - . .') },
  /* reino medieval: dança de castelo, flauta e tambor */
  med: { bpm: 104, som: 'triangle', vol: .05, bat: 'x...s...x.x.s...',
    acA: ['D3 A3 D4', 'C3 G3 C4', 'D3 A3 D4', 'A2 E3 A3'], acB: ['F3 C4 F4', 'C3 G3 C4', 'D3 A3 D4', 'A2 E3 A3'],
    A: lin('D5 - E5 F5 G5 - A5 - G5 F5 E5 - C5 - . . D5 - E5 F5 G5 A5 F5 D5 E5 - C5 - A4 - . .'),
    B: lin('A5 - A5 G5 F5 - A5 - G5 - G5 F5 E5 - G5 - F5 - F5 E5 D5 - F5 - E5 D5 C5 - D5 - . .') },
  /* lua: lenta e espacial, notas que flutuam */
  esp: { bpm: 88, som: 'sine', vol: .055, eco: true, bat: 'x.......h.....h.',
    acA: ['C3 G3 B3 E4', 'D3 A3 C4 F#4', 'B2 F#3 A3 D4', 'E3 G3 B3 D4'], acB: ['A2 E3 G3 C4', 'B2 F#3 A3 D4', 'C3 G3 B3 E4', 'D3 A3 C4 F#4'],
    A: lin('B5 - - . G5 - E5 - A5 - - . F#5 - D5 - F#5 - - . D5 - B4 - E5 - G5 - B5 - - .'),
    B: lin('C6 - - . B5 - G5 - A5 - - . B5 - F#5 - G5 - - . E5 - G5 - A5 - - - F#5 - - .') },
  /* selva: marimba e tambores */
  sel: { bpm: 116, som: 'triangle', vol: .055, curta: true, bat: 'x..xs.x.x.txs.tt',
    acA: ['A2 E3 C4', 'A2 E3 C4', 'G2 D3 B3', 'A2 E3 C4'], acB: ['F2 C3 A3', 'G2 D3 B3', 'A2 E3 C4', 'E2 B2 G3'],
    A: lin('A4 C5 . D5 E5 . D5 C5 A4 . C5 A4 G4 . A4 . G4 B4 . D5 E5 . D5 B4 A4 . E5 D5 C5 . A4 .'),
    B: lin('F5 . E5 C5 A4 . C5 . G5 . E5 D5 B4 . D5 . A5 G5 E5 . D5 E5 C5 . E5 . D5 . B4 . G4 .') },
  /* campo: passeio ao ar livre */
  campo: { bpm: 108, som: 'triangle', vol: .05, bat: 'x...h.s.x...h.s.',
    acA: ['G2 D4 B3', 'E3 B3 G4', 'C3 G3 E4', 'D3 A3 F#4'], acB: ['C3 G3 E4', 'G2 D4 B3', 'A2 E4 C4', 'D3 A3 F#4'],
    A: lin('B4 D5 G5 - F#5 G5 D5 - B4 E5 G5 - F#5 E5 B4 - C5 E5 G5 - A5 G5 E5 - F#5 - E5 D5 A4 - . .'),
    B: lin('E5 - G5 - C6 - B5 A5 B5 - G5 - D5 - . . C5 - E5 - A5 - G5 E5 F#5 E5 D5 - F#5 - A5 -') }
};
let G = null, eco = null, ruido = null, passo = 0, prox = 0, atual = '', ritmo = 1, alvoVol = -1, notas = 0;
function liga(a) {
  if (G && G.context === a) return; G = a.createGain(); G.gain.value = 0; G.connect(a.destination); alvoVol = -1;
  eco = a.createDelay(1); eco.delayTime.value = .33; const r = a.createGain(); r.gain.value = .35; eco.connect(r); r.connect(eco); r.connect(G);
  ruido = a.createBuffer(1, a.sampleRate * .1, a.sampleRate); const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
function nota(a, f, t, dur, tipo, vol, ate, comEco) {
  const o = a.createOscillator(), g = a.createGain(); g.gain.value = 0; o.type = tipo; o.frequency.setValueAtTime(f, t); if (ate) o.frequency.exponentialRampToValueAtTime(ate, t + dur);
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g); g.connect(G); if (comEco) g.connect(eco); o.start(t); o.stop(t + dur + .02); notas++;
}
function chiado(a, t, dur, vol, corte) { const s = a.createBufferSource(), g = a.createGain(), f = a.createBiquadFilter(); s.buffer = ruido; f.type = 'highpass'; f.frequency.value = corte; g.gain.value = 0; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(f); f.connect(g); g.connect(G); s.start(t); s.stop(t + dur); }
function toca(a, m, p, t, d) { /* uma colcheia */
  const parte = Math.floor(p / 32) % 4, B = parte === 2, i = p % 32, comp = i >> 3, tm = i % 8, mel = B ? m.B : m.A, ac = (B ? m.acB : m.acA)[comp].split(' '), x = mel[i];
  if (x !== '-' && x !== '.') { let n = 1; while (i + n < 32 && mel[i + n] === '-') n++; nota(a, hz(x), t, m.curta ? .24 : d * n * .95, m.som, m.vol, 0, m.eco); if (m.som === 'square') nota(a, hz(x) / 2, t, d * n * .8, 'triangle', .022); }
  if (tm % 4 === 0 || tm === 3) nota(a, hz(ac[0]), t, d * 1.7, 'triangle', .06);
  if (m.eco) nota(a, hz(ac[1 + tm % (ac.length - 1)]) * 2, t, d * 1.6, 'sine', .014, 0, true);
  else if (tm % 2) ac.slice(1).forEach(c => nota(a, hz(c), t, d * .7, 'triangle', .013));
  for (let k = 0; k < 2; k++) { const b = m.bat[(tm * 2 + k) % 16], q = t + k * d / 2; if (b === 'x') nota(a, 120, q, .14, 'sine', .08, 45); else if (b === 't') nota(a, 230, q, .12, 'sine', .05, 130); else if (b === 's') chiado(a, q, .09, .022, 1800); else if (b === 'h') chiado(a, q, .035, .012, 7000); }
}
window.MUSICA = {
  M, get estado() { return { atual, passo, ritmo, vol: alvoVol, notas }; },
  quadro(a, o) { /* o: {toca, mundo, perto, fuga, baixo} */
    if (!a) return; liga(a); const v = o.toca ? (o.baixo ? 1 : 2.4) : 0, t = a.currentTime;
    if (v !== alvoVol) { alvoVol = v; G.gain.cancelScheduledValues(t); G.gain.setTargetAtTime(v, t, o.toca ? .18 : .06); }
    if (!o.toca) { prox = 0; return; }
    if (o.mundo !== atual) { atual = o.mundo; passo = 0; }
    if (prox < t) prox = t + .06; ritmo += ((o.fuga ? 1.3 : 1 + .4 * o.perto) - ritmo) * .04;
    while (prox < t + .16) { const m = M[atual], d = 30 / m.bpm / ritmo; toca(a, m, passo, prox, d); prox += d; passo++; }
  }
};
})();
