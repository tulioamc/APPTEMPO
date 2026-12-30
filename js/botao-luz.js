/* =====================================================================
   BOTÃO COM LUZ (V3.05.98, aprovado pelo Tulio em 29/12)
   Só nos botões da Tempo Intelligence: o ✱ do topo, o ✱ da gaveta do projeto e o Perguntar dos avisos.
   Manchas de cor sem forma definida passeiam devagar por baixo do ícone, e uma luz
   segue o mouse (já a 90 px de distância) ou o dedo. Quando ele sai, a luz continua
   de onde estava.
   Uso: classe bt-luz no botão e <luz-ia></luz-ia> dentro dele. As manchas ficam no
   shadow root, então o morph não as vê nem as refaz a cada redesenho.
   Peso: o navegador faz o caminho (transição de translate, scale e rotate); o script
   só diz o próximo destino. Para fora da tela, com a janela sem uso e com "reduzir
   movimento". No máximo LUZ_MAX botões se mexem ao mesmo tempo; os outros ficam parados.
   ===================================================================== */
const LUZ_MAX = 8, LUZ_PERTO = 90, LUZ_SEGUE = 1.1;                  // px e segundos
const LUZ_PASSEIO = [3, 5], LUZ_PASSEIO_COR = [3.5, 6];              // segundos de cada trecho
// cor, força, lugar no botão comprido e no redondo: [x, y, quanto pode se afastar em x, em y], de 0 a 1
const LUZ_CORES = [
  { cor: [255, 206, 160], forca: 1, pilula: [1, .6, .12, .6], circulo: [.95, .95, .2, .2] },
  { cor: [246, 178, 222], forca: .6, pilula: [.72, .9, .2, .6], circulo: [.8, .3, .25, .3] },
  { cor: [172, 180, 255], forca: .75, pilula: [.66, .2, .2, .6], circulo: [.6, .8, .3, .25] },
  { cor: [120, 214, 250], forca: .7, pilula: [.36, .6, .22, .6], circulo: [.45, .45, .3, .3] },
  { cor: [58, 130, 251], forca: .95, pilula: [.04, .4, .14, .6], circulo: [.1, .1, .2, .2] }
];
const luzSorteia = (a, b) => a + Math.random() * (b - a);
const luzPrende = (v, a, b) => Math.max(a, Math.min(b, v));

if (typeof customElements !== 'undefined' && typeof HTMLElement !== 'undefined') (() => {
  const LENTO = 'cubic-bezier(.4,0,.6,1)', RAPIDO = 'cubic-bezier(.2,.7,.3,1)', N = 64;
  const calmo = matchMedia('(prefers-reduced-motion: reduce)');
  const quieto = () => calmo.matches || document.hidden || !document.hasFocus();

  /* cada mancha é desenhada uma vez (contorno irregular, borda difusa) e copiada para os outros botões */
  const moldes = new Map();
  const molde = (cor, forca) => {
    const k = cor.join() + forca; if (moldes.has(k)) return moldes.get(k);
    const c = document.createElement('canvas'); c.width = c.height = N;
    const g = c.getContext('2d'), im = g.createImageData(N, N), f = [1, 2, 3, 4].map(() => Math.random() * 6.283), a = [.10, .24, .15, .07];
    for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i += 4) {
      const dx = (x + .5) / (N / 2) - 1, dy = (y + .5) / (N / 2) - 1, t = Math.atan2(dy, dx);
      let raio = .62; a.forEach((p, j) => { raio += .62 * p * Math.sin((j + 1) * t + f[j]); });
      const d = Math.hypot(dx, dy);
      im.data.set([...cor, Math.exp(-2.2 * (d / raio) ** 2) * Math.min(1, Math.max(0, 1 - d * d) * 1.6) * forca * 255], i);
    }
    g.putImageData(im, 0, 0); moldes.set(k, c); return c;
  };
  const copia = (cor, forca) => { const c = document.createElement('canvas'); c.width = c.height = N; c.getContext('2d').drawImage(molde(cor, forca), 0, 0); return c; };

  /* atrás de uma janela aberta (fundo desfocado) a luz espera parada: mexer ali obrigaria a refazer o desfoque a cada quadro */
  const coberto = (l) => { const o = [...document.querySelectorAll('.overlay:not(.ia-flutua)')].pop(); return !!o && !o.contains(l); };

  const naTela = new Set();   // na ordem em que apareceram
  const vivos = () => [...naTela].slice(0, LUZ_MAX);
  const olho = new IntersectionObserver((es) => {
    es.forEach(e => { if (e.isIntersecting) naTela.add(e.target); else naTela.delete(e.target); });
    acerta();
  });
  const regua = new ResizeObserver((es) => es.forEach(e => e.target.arruma()));
  const acerta = () => { const v = quieto() ? [] : vivos(); document.querySelectorAll('luz-ia').forEach(l => l.liga(v.includes(l))); };

  customElements.define('luz-ia', class extends HTMLElement {
    connectedCallback() {
      if (!this.shadowRoot) {
        this.setAttribute('aria-hidden', 'true');
        const r = this.attachShadow({ mode: 'open' });
        r.innerHTML = '<style>canvas{position:absolute;left:0;top:0;transition-property:translate,scale,rotate}i{position:absolute;inset:0;border-radius:inherit;box-shadow:inset 0 0 1px rgba(255,255,255,.8),inset 0 1px 6px rgba(255,255,255,.55)}</style><i></i>';
        this.relogios = new Map(); this.giro = new Map(); this.w = 0;
        const poe = (c) => { r.lastChild.before(c); return c; };
        this.cores = LUZ_CORES.map(c => Object.assign(poe(copia(c.cor, c.forca)), { lugar: c }));
        this.luz = poe(copia([255, 255, 255], .55));
      }
      olho.observe(this); regua.observe(this);
    }
    disconnectedCallback() { olho.unobserve(this); regua.unobserve(this); naTela.delete(this); this.liga(false); }
    /* tamanho mudou: põe tudo no lugar, sem animar */
    arruma() {
      const w = this.offsetWidth, h = this.offsetHeight; if (!w || (w === this.w && h === this.h)) return;
      this.w = w; this.h = h; this.forma = w < h * 1.4 ? 'circulo' : 'pilula';
      const c = this.forma === 'circulo';
      this.cores.forEach(m => { m.style.width = w * (c ? 1.9 : 1.3) + 'px'; m.style.height = h * (c ? 1.9 : 4.2) + 'px'; this.cor(m, 0); });
      this.luz.style.width = (c ? w * 2.1 : w * 1.3) + 'px'; this.luz.style.height = h * (c ? 2.1 : 3.1) + 'px';
      this.vai(this.luz, w / 2, h, 0, 'linear');
      if (this.ligada) { this.ligada = false; void this.luz.offsetWidth; this.liga(true); }
    }
    vai(m, x, y, seg, curva, escala = 1) {
      const g = (this.giro.get(m) || 0) + luzSorteia(-70, 70); this.giro.set(m, g);
      const s = m.style; s.transitionDuration = seg + 's'; s.transitionTimingFunction = curva;
      s.translate = (x - m.offsetWidth / 2).toFixed(1) + 'px ' + (y - m.offsetHeight / 2).toFixed(1) + 'px';
      s.scale = escala.toFixed(2) + ' ' + (escala * luzSorteia(.85, 1.2)).toFixed(2); s.rotate = g.toFixed(0) + 'deg';
    }
    depois(m, seg, f) { clearTimeout(this.relogios.get(m)); this.relogios.set(m, setTimeout(f, seg * 1000)); }
    cor(m, seg = luzSorteia(...LUZ_PASSEIO_COR)) {
      if (seg && coberto(this)) return this.depois(m, 2, () => this.cor(m));
      const [x, y, dx, dy] = m.lugar[this.forma];
      this.vai(m, this.w * (x + luzSorteia(-dx, dx)), this.h * (y + luzSorteia(-dy, dy)), seg, LENTO, luzSorteia(.88, 1.18));
      if (this.ligada && seg) this.depois(m, seg, () => this.cor(m));
    }
    /* a luz parte de onde está agora, em passos curtos: nunca pula nem volta ao começo */
    passeia() {
      if (!this.ligada || this.dentro) return;
      if (coberto(this)) return this.depois(this.luz, 2, () => this.passeia());
      const [tx] = getComputedStyle(this.luz).translate.split(' ').map(parseFloat), w = this.w, x = (tx || 0) + this.luz.offsetWidth / 2, seg = luzSorteia(...LUZ_PASSEIO);
      let nx = x + luzSorteia(.2, .45) * w * (Math.random() < .5 ? -1 : 1); if (nx < w * .06 || nx > w * .94) nx = 2 * x - nx;
      this.vai(this.luz, luzPrende(nx, w * .06, w * .94), this.h * luzSorteia(.05, 1), seg, LENTO, luzSorteia(.9, 1.15));
      this.depois(this.luz, seg, () => this.passeia());
    }
    liga(sim) {
      if (sim === !!this.ligada || (sim && !this.w)) return;
      this.ligada = sim; this.dentro = false;
      if (!sim) { this.relogios.forEach(t => clearTimeout(t)); return; }   // o trecho em curso termina e para
      this.cores.forEach(m => this.cor(m)); this.passeia();
    }
    segue(px, py, mouse) {
      const r = this.getBoundingClientRect(), x = px - r.left, y = py - r.top;
      const longe = Math.hypot(Math.max(-x, 0, x - r.width), Math.max(-y, 0, y - r.height));
      if (longe > (mouse ? LUZ_PERTO : 0)) return this.solta();
      this.dentro = true; clearTimeout(this.relogios.get(this.luz));
      // r vem na escala da tela (gaveta com zoom); as manchas usam a escala do botão
      this.vai(this.luz, luzPrende(x / r.width, 0, 1) * this.w, luzPrende(y / r.height, 0, 1) * this.h, LUZ_SEGUE, RAPIDO);
    }
    solta() { if (this.dentro) { this.dentro = false; this.depois(this.luz, LUZ_SEGUE * .6, () => this.passeia()); } }
  });

  /* um só ouvinte para todos os botões, um passo por quadro, e nada durante um arrasto */
  let ult = null, quadro = 0;
  const passo = () => { quadro = 0; if (ult && !document.body.classList.contains('pl-arrastando')) naTela.forEach(l => l.ligada && l.segue(ult.clientX, ult.clientY, ult.pointerType === 'mouse')); };
  ['pointermove', 'pointerdown'].forEach(ev => document.addEventListener(ev, (e) => { if (!naTela.size) return; ult = e; if (!quadro) quadro = requestAnimationFrame(passo); }, { passive: true, capture: true }));
  const solta = () => { ult = null; naTela.forEach(l => l.solta()); };
  ['pointerup', 'pointercancel'].forEach(ev => document.addEventListener(ev, (e) => { if (e.pointerType !== 'mouse') solta(); }, true));
  document.documentElement.addEventListener('pointerleave', solta);
  ['focus', 'blur'].forEach(ev => window.addEventListener(ev, acerta)); document.addEventListener('visibilitychange', acerta);
  if (calmo.addEventListener) calmo.addEventListener('change', acerta);
})();
