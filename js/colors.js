/* =====================================================================
   CORES DAS ETIQUETAS
   O usuário escolhe sempre o tom CLARO; o tom escuro (texto da etiqueta,
   contorno) e a versão do tema escuro são derivados no CSS (color-mix).
   Predefinidas nunca somem; personalizadas existem enquanto algum item usar.
   ===================================================================== */
const PRESET_COLORS = [
  ['#D9DCE2', 'Cinza'], ['#E6CDB9', 'Areia'], ['#F7C6A0', 'Laranja'], ['#F4DE8C', 'Amarelo'],
  ['#CFE59A', 'Lima'], ['#AEDFC0', 'Verde'], ['#A6DCD7', 'Turquesa'], ['#AFCBF3', 'Azul'],
  ['#C2C5F6', 'Índigo'], ['#D6C1F2', 'Roxo'], ['#F2BAD4', 'Rosa'], ['#F2B3AC', 'Vermelho']
];
/* O verde de concluído/positivo do app inteiro (24/11). Texto verde sobre fundo claro: var(--ok-ink). */
const COR_OK = '#77DB89';
const LEGACY_COLOR = { gray: '#D9DCE2', brown: '#E6CDB9', orange: '#F7C6A0', yellow: '#F4DE8C', green: '#AEDFC0', blue: '#AFCBF3', purple: '#D6C1F2', pink: '#F2BAD4', red: '#F2B3AC', teal: '#A6DCD7', lime: '#CFE59A', indigo: '#C2C5F6' };
const COLORS = PRESET_COLORS.map(c => c[0]);
const COLOR_NAMES = Object.fromEntries(PRESET_COLORS);
function hexOf(c) { if (!c) return '#D9DCE2'; if (c[0] === '#') return c.toUpperCase(); return LEGACY_COLOR[c] || '#D9DCE2'; }
/* texto da etiqueta: mesmo matiz e saturação da cor, luminosidade oposta.
   caixa clara (L 100%→50%): texto 50%→0%; caixa escura (L 50%→0%): texto 100%→50% */
/* Paleta única dos gráficos (registro, relatórios, análises, financeiro): tons médios e vivos, nunca escuros.
   A mesma ordem em todo lugar: a 1ª série é sempre o azul, a 2ª o verde, e assim por diante. (25/11) */
const GRAF_CORES = ['#8C9CF2', '#7FD69A', '#F5A973', '#B69CEE', '#F29BC2', '#6FCFC9', '#EDC75E', '#F2958B', '#9BC4F2', '#B9D97A', '#D9A98A', '#A9B0BE'];
const GRAF_CINZA = '#B4BAC6';
/* Cor de gráfico a partir de qualquer cor (inclusive as escolhidas à mão): mantém o matiz e só clareia as escuras,
   para nenhum bloco/barra ficar pesado. Cores já claras passam iguais. */
function corGraf(c) {
  if (!c || typeof c !== 'string' || c[0] !== '#' || !/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(c)) return c;
  let h = c.slice(1); if (h.length === 3) h = h.split('').map(x => x + x).join('');
  let [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let l = (mx + mn) / 2, s = 0, hu = 0;
  if (mx !== mn) { const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); hu = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; hu /= 6; }
  if (l >= .62) return c.toUpperCase().length === 7 ? c.toUpperCase() : '#' + h.toUpperCase();
  l = .66; s = Math.min(s, .78, (mx - mn) * 2.2);   // cinza escuro vira cinza claro, não uma cor
  const q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = (t) => { if (t < 0) t += 1; if (t > 1) t -= 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < .5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return '#' + [f(hu + 1 / 3), f(hu), f(hu - 1 / 3)].map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
}
function relLum(hex) {
  const n = parseInt(hexOf(hex).slice(1), 16);
  const [r, g, b] = [n >> 16, n >> 8 & 255, n & 255].map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); });
  return .2126 * r + .7152 * g + .0722 * b;
}
function contrastOf(a, b) { const x = relLum(a), y = relLum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); }
function textOn(hex) {
  const [h, s, l] = hexToHsl(hex);
  /* regra: mesmo matiz e saturação, luminosidade oposta */
  const rule = hslToHex(h, s, l > .5 ? l - .5 : l + .5);
  if (contrastOf(hex, rule) >= 4.5) return rule;
  /* HSL engana em azul e roxo (50% parece escuro): se a regra não contrastar, usa o lado oposto */
  const cands = [rule, hslToHex(h, s, .08), hslToHex(h, s, .97)];
  return cands.reduce((best, c) => contrastOf(hex, c) > contrastOf(hex, best) ? c : best);
}
const cssTb = (c) => { const h = hexOf(c); return `--tb:${h};--tt:${textOn(h)}`; };
const presetAt = (i) => COLORS[i % COLORS.length];

/* conversões para gerar variações (cor do cliente a partir da agência) */
function hexToHsl(hex) {
  const n = parseInt(hexOf(hex).slice(1), 16); let r = (n >> 16) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s = 0; const l = (mx + mn) / 2;
  if (mx !== mn) { const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; }
  return [h, s, l];
}
function hslToHex(h, s, l) {
  h = ((h % 360) + 360) % 360; const k = (n) => (n + h / 30) % 12; const a = s * Math.min(l, 1 - l);
  const f = (n) => Math.round((l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))) * 255).toString(16).padStart(2, '0');
  return ('#' + f(0) + f(8) + f(4)).toUpperCase();
}
/* variação: gira o matiz e ajusta levemente a luminosidade, evitando repetir cores dos irmãos */
function colorVariant(base, taken = []) {
  const [h, s, l] = hexToHsl(base);
  const steps = [22, -22, 44, -44, 66, -66, 11, -11];
  for (const d of steps) { const c = hslToHex(h + d, Math.max(.35, s), Math.min(.86, Math.max(.76, l))); if (!taken.map(hexOf).includes(c)) return c; }
  return hslToHex(h + 30, s, l);
}
/* cores personalizadas = todas as cores em uso que não são predefinidas */
function customColorsInUse() {
  const used = new Set();
  ['tempo_agencies', 'tempo_clients', 'tempo_work_types', 'tempo_status_options'].forEach(t => db.all(t).forEach(r => { if (r.color) used.add(hexOf(r.color)); }));
  return [...used].filter(c => !COLORS.includes(c));
}

function colorPicker(name, current) {
  const cur = hexOf(current); const customs = customColorsInUse(); if (!COLORS.includes(cur) && !customs.includes(cur)) customs.push(cur);
  const sw = (c, title) => `<button type="button" class="swatch fill ${c === cur ? 'on' : ''}" style="${cssTb(c)}" data-act="pick-swatch" data-color="${c}" data-tip="${title}" aria-label="${title}"></button>`;
  return `<div class="swatches" role="radiogroup">${COLORS.map(c => sw(c, COLOR_NAMES[c])).join('')}
    ${customs.length ? `<span class="sw-sep" aria-hidden="true"></span>${customs.map(c => sw(c, 'Personalizada ' + c)).join('')}` : ''}
    <label class="swatch swatch-add" data-tip="Escolher outra cor">+<input type="color" value="${cur.toLowerCase()}" data-color-free aria-label="Escolher outra cor"></label>
    <input type="hidden" name="${name}" value="${cur}"></div>`;
}
/* arrastar no seletor nativo dispara 'input' a cada tom: mostra só uma bolinha de prévia (.live),
   sem gravar nem criar uma bolinha por tom intermediário */
document.addEventListener('input', (e) => {
  const inp = e.target.closest?.('[data-color-free]'); if (!inp) return;
  const wrap = inp.closest('.swatches'); const hex = inp.value.toUpperCase();
  let live = $('.swatch.live', wrap);
  if (!live) { live = document.createElement('button'); live.type = 'button'; live.className = 'swatch fill live'; live.dataset.act = 'pick-swatch'; inp.closest('label').before(live); }
  live.dataset.color = hex; live.style.cssText = cssTb(hex); live.dataset.tip = 'Personalizada ' + hex;
  $$('.swatch.on', wrap).forEach(s => s.classList.remove('on')); live.classList.add('on');
});
/* 'change' só ao fechar o seletor: confirma a cor escolhida (uma vez) */
document.addEventListener('change', (e) => {
  const inp = e.target.closest?.('[data-color-free]'); if (!inp) return;
  const wrap = inp.closest('.swatches'); const hex = inp.value.toUpperCase();
  const live = $('.swatch.live', wrap); if (live) live.remove();
  let sw = $$('.swatch[data-color]', wrap).find(s => s.dataset.color === hex);
  if (!sw) { sw = document.createElement('button'); sw.type = 'button'; sw.className = 'swatch fill'; sw.dataset.act = 'pick-swatch'; sw.dataset.color = hex; sw.style.cssText = cssTb(hex); sw.title = 'Personalizada ' + hex; inp.closest('label').before(sw); }
  $$('.swatch.on', wrap).forEach(s => s.classList.remove('on')); sw.classList.add('on');
  const h = wrap.querySelector('input[type=hidden]'); h.value = hex; h.dispatchEvent(new Event('change', { bubbles: true }));
});

/* popover de cor (usado nas listas de preferências) */
const TEXT_COLORS = ['#FFFFFF', '#111111', '#1F2937', '#7C2D12', '#14532D', '#1E3A8A', '#6B21A8'];
function openColorPop(anchor, current, onPick, opts = {}) {
  $('.colorpop')?.remove();
  const pop = document.createElement('div'); pop.className = 'colormenu colorpop';
  pop.innerHTML = colorPicker('c', current);
  pop.onText = opts.onText || null;
  if (opts.onText) {
    const fg = (opts.currentText || '').toUpperCase();
    pop.insertAdjacentHTML('beforeend', `<div class="tc-sec"><div class="tc-h small muted">Cor da letra</div><div class="swatches">
      <button type="button" class="swatch tx ${!fg ? 'on' : ''}" data-act="pick-text" data-color="" data-tip="Padrão do tema" aria-label="Padrão">A</button>
      ${TEXT_COLORS.map(c => `<button type="button" class="swatch tx ${fg === c ? 'on' : ''}" style="color:${c}${c === '#FFFFFF' ? ';background:#374151' : ''}" data-act="pick-text" data-color="${c}" data-tip="${c}" aria-label="Letra ${c}">A</button>`).join('')}
      <label class="swatch swatch-add" data-tip="Outra cor">+<input type="color" value="${fg || '#111111'}" data-text-free aria-label="Outra cor da letra"></label></div></div>`);
  }
  document.body.appendChild(pop);
  const r = anchor.getBoundingClientRect(); pop.style.top = (r.bottom + window.scrollY + 6) + 'px'; pop.style.left = Math.max(8, Math.min(window.innerWidth - 300, r.left + window.scrollX)) + 'px';
  pop.addEventListener('change', (e) => { if (e.target.name === 'c') { onPick(e.target.value); } });
  pop.addEventListener('input', (e) => { if (e.target.dataset.textFree && pop.onText) pop.onText(e.target.value.toUpperCase()); });
  pop.addEventListener('click', (e) => {
    const tx = e.target.closest('[data-act="pick-text"]');
    if (tx) { e.preventDefault(); e.stopPropagation(); pop.onText?.(tx.dataset.color || null); setTimeout(() => pop.remove(), 60); return; }
    const sw = e.target.closest('[data-act="pick-swatch"]'); e.stopPropagation(); if (sw) { e.preventDefault(); ACTIONS['pick-swatch'](sw); setTimeout(() => pop.remove(), 60); } });
  setTimeout(() => document.addEventListener('mousedown', function off(e) { if (!pop.contains(e.target)) { pop.remove(); document.removeEventListener('mousedown', off); } }), 0);
}

/* ---------- siglas das agências ---------- */
function abbrFor(name, excludeId) {
  const L = (name || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '') || 'AG';
  const used = new Set(db.all('tempo_agencies').filter(a => a.id !== excludeId).map(a => (a.abbr || '').toUpperCase()));
  for (let i = 1; i < L.length; i++) { const c = L[0] + L[i]; if (!used.has(c)) return c; }
  for (let i = 2; i < 10; i++) { const c = L[0] + i; if (!used.has(c)) return c; }
  return L.slice(0, 2);
}
/* agência interna: clientes sem agência contratante ficam nela (cinza, sem sigla, não pode ser editada nem excluída) */
const DIRECT_AGENCY = 'Cliente Direto';
const isDirectAgency = (a) => !!a && a.name === DIRECT_AGENCY;
const agencyAbbr = (a) => a ? (isDirectAgency(a) ? '' : (a.abbr || a.name.slice(0, 2).toUpperCase())) : '';

/* aparência (fica aqui para carregar antes de app.js) */
const ACCENTS = {
  cobalto: ['#2E43D6', '#7487FF'], verde: ['#1D7A4A', '#5CCB8E'], laranja: ['#C2560F', '#F59A5B'],
  rosa: ['#C42E78', '#F07DB5'], roxo: ['#6B3FD0', '#A98BFF'], grafite: ['#2F3542', '#C9CED9']
};
const FONTS = {
  sonoma: ['BR Sonoma (se instalada no aparelho)', '"BR Sonoma", "Manrope", -apple-system, BlinkMacSystemFont, sans-serif'],
  manrope: ['Manrope', '"Manrope", -apple-system, BlinkMacSystemFont, sans-serif'],
  sora: ['Sora', '"Sora", -apple-system, BlinkMacSystemFont, sans-serif'],
  system: ['Fonte do sistema (SF Pro no Mac/iPhone)', '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif']
};
const DEFAULT_RADIUS = 10;
