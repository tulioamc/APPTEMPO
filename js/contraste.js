/* Regra do app (1/12): botão nunca fica branco sobre branco (texto e fundo sem contraste), nem parado nem com o mouse em cima.
   Rede de segurança: confere cada botão visível e, se o texto não aparece contra o fundo, troca a cor do texto na hora
   (preto sobre fundo claro, branco sobre fundo escuro). Os estilos do app continuam valendo; isto só entra quando algum falha. */
(function () {
  const rgba = (s) => { const k = String(s || '').match(/^color\(srgb ([^)]+)\)/);   // V3.05.44: color-mix() vem neste formato; sem ler, o botão preto com o mouse em cima ganhava texto preto
    if (k) { const p = k[1].split(/[ /]+/).filter(Boolean).map(Number); return { r: p[0] * 255, g: p[1] * 255, b: p[2] * 255, a: p.length > 3 ? p[3] : 1 }; }
    const m = String(s || '').match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const lum = (c) => { const f = (v) => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c.r) + .7152 * f(c.g) + .0722 * f(c.b); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  function fundo(el) {
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) { const c = rgba(getComputedStyle(n).backgroundColor); if (c && c.a > .5) return c; }
    return { r: 255, g: 255, b: 255, a: 1 };
  }
  function confere(el) {
    if (!el.isConnected || !el.offsetParent) return;
    if (!(el.textContent || '').trim() && !el.querySelector('svg')) return;
    // V3.04.56: botão já corrigido é conferido com a cor original guardada, sem tirar e pôr a cor de novo (isso redesenhava a tela a cada 2,5 s)
    if (el.dataset.ctr) { const bg = fundo(el), fg0 = el._ctrFg; if (fg0 && fg0.a >= .1 && ratio(fg0, bg) < 2.4) return; el.style.removeProperty('color'); el.querySelectorAll('*').forEach(x => x.style.removeProperty('color')); delete el.dataset.ctr; delete el._ctrFg; return confere(el); }
    const cs = getComputedStyle(el), fg = rgba(cs.color), bg = fundo(el); if (!fg) return;
    if (fg.a < .1 || ratio(fg, bg) >= 2.4) return;
    el._ctrFg = fg;
    const cor = lum(bg) > .45 ? '#121212' : '#ffffff';
    el.style.setProperty('color', cor, 'important'); el.querySelectorAll('*').forEach(x => x.style.setProperty('color', cor, 'important'));
    el.dataset.ctr = '1';
  }
  const alvo = (e) => e.target && e.target.closest ? e.target.closest('.btn, button, [role="button"]') : null;
  const depois = (el) => { if (el) setTimeout(() => confere(el), 190); };
  document.addEventListener('mouseover', (e) => depois(alvo(e)), true);
  document.addEventListener('mouseout', (e) => { const el = alvo(e); if (el && el.dataset.ctr) { el.style.removeProperty('color'); el.querySelectorAll('*').forEach(x => x.style.removeProperty('color')); delete el.dataset.ctr; } }, true);
  document.addEventListener('focusin', (e) => depois(alvo(e)), true);
  // só confere de novo quando algo na tela mudou, e nunca no meio de um arrasto
  let sujo = true;
  if (typeof MutationObserver !== 'undefined') new MutationObserver(() => { sujo = true; }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  setInterval(() => { if (document.hidden || !sujo || document.body.classList.contains('pl-arrastando')) return; sujo = false; let n = 0; for (const el of document.querySelectorAll('.btn, button.btn')) { if (n++ > 500) break; if (!el.matches(':hover')) confere(el); } }, 2500);
})();
