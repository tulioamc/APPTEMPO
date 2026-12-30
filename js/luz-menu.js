/* =====================================================================
   MANCHAS DO MENU (V3.05.100, aprovadas pelo Tulio em 29/12)
   O menu da esquerda continua preto; por baixo passam manchas grandes e sem forma
   definida, só em variações de roxo e bem fracas. Quando o mouse anda no menu, uma
   delas, sorteada, muda de rumo de leve.
   <luz-menu> fica no index.html, atrás do menu (no celular, é o fundo do menu que abre).
   O navegador faz o caminho por transição; o script só diz o próximo destino. Para com a
   janela sem uso, com uma janela aberta por cima, com o menu fechado e com "reduzir movimento".
   ===================================================================== */
const LUZM_PASSEIO = [5, 9];         // segundos de cada trecho
const LUZM_MOUSE = 90;               // px que o mouse anda até sortear outra reação
const LUZM_EMPURRAO = 90;            // px que a mancha se desloca ao reagir
const LUZM_MANCHAS = [               // tamanho em px, cor, força (0 a 1)
  [980, [120, 36, 255], .11],        // roxo do app
  [860, [158, 92, 255], .07],        // lilás
  [920, [84, 22, 214], .12],         // roxo fundo
  [820, [150, 58, 245], .06],        // roxo claro
  [940, [98, 52, 240], .085]         // roxo azulado
];

if (typeof customElements !== 'undefined' && typeof HTMLElement !== 'undefined') (() => {
  const LENTO = 'cubic-bezier(.4,0,.6,1)', REAGE = 'cubic-bezier(.3,.4,.3,1)', N = 128, LARG = 244;
  const calmo = matchMedia('(prefers-reduced-motion: reduce)'), S = luzSorteia, P = luzPrende;
  const desenha = (cor, forca) => {
    const c = document.createElement('canvas'); c.width = c.height = N;
    const g = c.getContext('2d'), im = g.createImageData(N, N), f = [1, 2, 3, 4].map(() => S(0, 6.283)), a = [.10, .24, .15, .07];
    for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i += 4) {
      const dx = (x + .5) / (N / 2) - 1, dy = (y + .5) / (N / 2) - 1, t = Math.atan2(dy, dx), d = Math.hypot(dx, dy);
      let raio = .62; a.forEach((p, j) => { raio += .62 * p * Math.sin((j + 1) * t + f[j]); });
      im.data.set([...cor, Math.exp(-2.2 * (d / raio) ** 2) * Math.min(1, Math.max(0, 1 - d * d) * 1.6) * forca * 255 + S(-.5, .5)], i);   // o ruído evita faixas no degradê
    }
    g.putImageData(im, 0, 0); return c;
  };

  customElements.define('luz-menu', class extends HTMLElement {
    connectedCallback() {
      if (this.shadowRoot) return;
      const r = this.attachShadow({ mode: 'open' });
      r.innerHTML = '<style>canvas{position:absolute;left:0;top:0;transition-property:translate,scale,rotate}</style>';
      this.ms = LUZM_MANCHAS.map(([t, cor, forca], i) => {
        const el = desenha(cor, forca); el.style.cssText = `width:${t}px;height:${t}px;margin:${-t / 2}px 0 0 ${-t / 2}px`; r.append(el);
        return { el, i, relogio: 0, giro: S(0, 360) };
      });
      this.ms.forEach(m => this.vai(m, this.destino(m), 0, 'linear'));
      const olha = () => this.liga(!this.quieto());
      ['focus', 'blur', 'resize'].forEach(ev => window.addEventListener(ev, olha)); document.addEventListener('visibilitychange', olha);
      let antes = null;
      const mexe = (e) => {
        const lado = e.target.closest && e.target.closest('.sidebar'); if (!lado) { antes = null; return; }
        if (antes && e.type === 'pointermove' && Math.hypot(e.clientX - antes.x, e.clientY - antes.y) < LUZM_MOUSE) return;
        antes = { x: e.clientX, y: e.clientY }; olha(); if (this.ligada) this.reage(antes);
      };
      ['pointermove', 'pointerdown'].forEach(ev => document.addEventListener(ev, mexe, { passive: true, capture: true }));
      new MutationObserver(olha).observe(this.parentNode, { attributes: true, attributeFilter: ['class'] });   // menu do celular abriu ou fechou
      requestAnimationFrame(olha);
    }
    quieto() {
      const r = this.getBoundingClientRect(), app = this.parentNode;
      const fechado = r.right <= 0 && !(app && app.classList.contains('nav-open'));
      return calmo.matches || document.hidden || !document.hasFocus() || fechado;
    }
    /* cada mancha passeia na sua faixa do menu, para não se juntarem todas */
    destino(m) { const f = (innerHeight || 800) / LUZM_MANCHAS.length; return { x: S(-140, LARG + 140), y: f * (m.i + S(-.5, 1.5)), escala: S(.8, 1.2) }; }
    vai(m, { x, y, escala = 1, gira = 50 }, seg, curva) {
      const s = m.el.style; s.transitionDuration = seg + 's'; s.transitionTimingFunction = curva;
      s.translate = P(x, -160, LARG + 160).toFixed(0) + 'px ' + P(y, -120, innerHeight + 120).toFixed(0) + 'px';
      s.scale = escala.toFixed(2) + ' ' + (escala * S(.8, 1.2)).toFixed(2); s.rotate = (m.giro += S(-gira, gira)).toFixed(0) + 'deg';
    }
    passeia(m) {
      clearTimeout(m.relogio); if (!this.ligada) return;
      if (document.querySelector('.overlay:not(.ia-flutua)')) { m.relogio = setTimeout(() => this.passeia(m), 2000); return; }   // atrás do desfoque de uma janela, espera
      const s = S(...LUZM_PASSEIO); this.vai(m, this.destino(m), s, LENTO); m.relogio = setTimeout(() => this.passeia(m), s * 1000);
    }
    liga(sim) {
      if (sim === !!this.ligada) return; this.ligada = sim;
      this.ms.forEach(m => sim ? this.passeia(m) : clearTimeout(m.relogio));   // o trecho em curso termina e para
    }
    /* reação discreta: foge, chega, desvia para um lado ou só respira */
    reage(p) {
      const m = this.ms[Math.floor(S(0, this.ms.length))], [x, y] = getComputedStyle(m.el).translate.split(' ').map(v => parseFloat(v) || 0);
      const ang = Math.atan2((y || 0) - p.y, x - p.x) + S(-.6, .6) + [0, Math.PI, Math.PI / 2, -Math.PI / 2][Math.floor(S(0, 4))], respira = Math.random() < .25, d = respira ? 0 : LUZM_EMPURRAO, s = S(2.4, 3.6);
      clearTimeout(m.relogio);
      this.vai(m, { x: x + Math.cos(ang) * d, y: (y || 0) + Math.sin(ang) * d, escala: respira ? 1.18 : 1, gira: 20 }, s, REAGE);
      m.relogio = setTimeout(() => this.passeia(m), s * 1000);
    }
  });
})();
