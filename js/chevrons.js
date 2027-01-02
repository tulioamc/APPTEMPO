/* =====================================================================
   TODO CHEVRON ANIMADO (V3.05.80, Tulio: "todo chevron deve ter uma breve animação")
   Uma tabela só diz, para cada botão de abrir e fechar, qual bloco cresce.
   O clique é segurado aqui, a animação começa e o clique de verdade segue
   para o código da tela: na hora (abrir) ou no fim da animação (fechar).
   Chevron novo: acrescentar uma linha em CHEVRONS.
   ===================================================================== */
const CHEV_DESENHO = /M9 6l6 6-6 6|M6 9l6 6 6-6|M6 15l6-6 6 6|M13\.3 1/;
const chevSvg = (el) => [...el.querySelectorAll('svg')].find(x => CHEV_DESENHO.test(x.innerHTML)) || null;
const chevAberto = (el) => { const a = el.getAttribute('aria-expanded') || el.querySelector('[aria-expanded]')?.getAttribute('aria-expanded'); return a ? a === 'true' : /M6 9l6 6 6-6/.test(chevSvg(el)?.innerHTML || ''); };
const chevDepois = (el, ate) => { const r = []; for (let x = el.nextElementSibling; x && !(ate && x.matches(ate)); x = x.nextElementSibling) r.push(x); return r; };
const chevAntes = (el, ate) => { const r = []; for (let x = el.previousElementSibling; x && !x.matches(ate); x = x.previousElementSibling) r.push(x); return r; };
const chevPai = (sel) => (el) => el.closest(sel);

/* bloco(el): elemento com o cabeçalho e o conteúdo. conteudo(el): o que abre, quando não é tudo depois do primeiro filho.
   linhas(el): em vez de bloco, as linhas soltas que aparecem. outro(el): o que se fecha sozinho quando este abre.
   margem: espaço embaixo [fechado, aberto], quando muda. giro: [fechado, aberto] em graus, sobre o desenho do estado aberto (padrão: › vira ⌄). */
const CHEVRONS = {
  '[data-act="ex-toggle"]': { bloco: chevPai('.ex-month') },
  '[data-act="todo-dia"], [data-act="todo-fold"]': { bloco: chevPai('.todo-day') },
  '[data-act="tdn-fold"], [data-act="tdn-feitos"]': { bloco: (el) => el.closest('.tdn-fe') || el.closest('.tdn-box'), giro: [180, 0], conteudo: (el) => el.closest('.tdn-fe') ? chevDepois(el) : [...el.closest('.tdn-box').querySelectorAll(':scope > .tdn-l, :scope > .tdn-dias')] },
  '[data-act="bank-mtoggle"]': { bloco: chevPai('.bank-group') },
  '[data-act="bank-extoggle"]': { bloco: chevPai('.bank-group'), conteudo: (el) => chevDepois(el.closest('.gg-head')) },
  '[data-act="bank-ggtoggle"]': { bloco: chevPai('.bank-notas'), conteudo: (el) => chevDepois(el.closest('.gg-head')), pula: () => window.matchMedia('(max-width: 760px)').matches },   // no celular abre uma janela
  '[data-act="bank-restoggle"]': { linhas: (el) => chevDepois(el.closest('.gg-head')).slice(0, 1).filter(x => x.matches('.kpis')) },
  '[data-act="tk-gav"]': { bloco: chevPai('.tk-gav'), outro: (el) => [...document.querySelectorAll('.tk-gav.aberta')].find(x => !x.contains(el)), pula: (el) => el.closest('.tk-gav').matches('.aberta') && !(db.setting('tkGavAbertas', []) || []).includes(el.dataset.id) },   // aberta pela busca ou pelo filtro
  '[data-act="tk-gav-rec"]': { bloco: chevPai('.tk-gav-rec') },
  '[data-act="rb-totais"]': { bloco: chevPai('.rb-totais') },
  '[data-act="fech-abre"]': { bloco: chevPai('.panel') },
  '[data-act="tk-fold"]': { linhas: (el) => { const r = []; for (let x = el.closest('tr')?.nextElementSibling; x && x.querySelector('td.name.sub'); x = x.nextElementSibling) r.push(x); return r; } },
  '[data-act="plg-tg"]': { linhas: () => [] },   // Gantt: as linhas têm lugar fixo, só o chevron gira
  '[data-act="rc-it-abre"]': { bloco: chevPai('.rc-rot-it'), outro: (el) => [...document.querySelectorAll('.rc-rot-it.aberto')].find(x => !x.contains(el)) },
  '[data-act="rc-rot-toggle"], [data-act="rc-pan-tg"]': { bloco: chevPai('.panel') },
  '[data-act="rm-area"], [data-act="rm-rel"]': { bloco: chevPai('.rm-area'), pula: (el) => el.dataset.act === 'rm-area' && !RM.areas.has(el.dataset.v) && chevAberto(el) },   // aberta pelo filtro
  '[data-act="rm-abre"]': { bloco: chevPai('.rm-meta'), trocaAntes: true },
  '[data-act="rm-av"]': { bloco: chevPai('.rm-av') },
  '[data-act="rm-av-q"]': { bloco: chevPai('.rm-av-b') },
  '[data-act="rd-sec"]': { bloco: chevPai('.rd-sec'), giro: [180, 0] },
  '[data-act="act-fold"]': { bloco: chevPai('.act-sec') },
  '[data-x="sb-fold"]': { bloco: chevPai('.sb-sec'), trocaAntes: true },   // fechado mostra um resumo
  '[data-x="sec-tog"]': { bloco: chevPai('.pty-sec'), giro: [0, 180], margem: [0, 14] },
  '[data-x="tk-subtg"]': { giro: [180, 0], linhas: (el) => { const r = []; for (let x = el.closest('.tk')?.nextElementSibling; x && x.matches('.tk.sub'); x = x.nextElementSibling) r.push(x); return r; } },
  '[data-x="tk-ent-dobra"]': { giro: [180, 0], linhas: (el) => chevAntes(el.closest('.tk-entrega'), '.tk-entrega') },
  '[data-exm-fold]': { bloco: chevPai('.exm-sec') },
};
const CHEV_SEL = Object.keys(CHEVRONS).join(', ');

/* Depois da troca a tela pode ter sido montada do zero: acha o mesmo botão pelo que ele diz ser. */
function chevAchador(el) {
  const pais = []; for (let x = el.parentElement; x; x = x.parentElement) pais.push(x);
  const sel = el.nodeName.toLowerCase() + [...el.attributes].filter(a => a.name.startsWith('data-') && a.name !== 'data-tip').map(a => `[${a.name}="${CSS.escape(a.value)}"]`).join('');
  const ordem = el.matches('[data-exm-fold]') ? -1 : [...document.querySelectorAll(sel)].indexOf(el);
  return () => el.isConnected ? el : pais.find(x => x.isConnected)?.querySelectorAll(sel).length === 1 ? pais.find(x => x.isConnected).querySelector(sel) : document.querySelectorAll(sel)[ordem] || el;
}

let chevPassando = false;   // o clique que está passando agora é o de verdade
function chevClique(ev) {
  if (chevPassando || ev.defaultPrevented || ev.button || !ev.target.closest) return;
  const el = ev.target.closest(CHEV_SEL); if (!el || ev.target.closest('[data-act], [data-x], a[href], input, select, textarea, [data-exm-fold]') !== el) return;
  const c = CHEVRONS[Object.keys(CHEVRONS).find(k => el.matches(k))];
  if (afSemMovimento() || _tocando() || (c.pula && c.pula(el))) return;
  ev.stopImmediatePropagation(); ev.preventDefault();
  const agora = chevAchador(el), aberto = chevAberto(el), giro = c.giro || [-90, 0];
  const troca = () => { chevPassando = true; try { agora().dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window })); } finally { chevPassando = false; } };
  if (c.linhas) return abreFechaLinhas({ chave: chevChave(el), itens: () => c.linhas(agora()), seta: () => chevSvg(agora()), aberto, troca, giro });
  /* o que se fecha sozinho encolhe junto */
  const outro = !aberto && c.outro ? c.outro(el) : null, h0 = outro ? afAltura(outro) : 0;
  abreFecha({ bloco: c.bloco(el), refaz: () => c.bloco(agora()), conteudo: c.conteudo ? () => c.conteudo(agora()) : undefined, seta: () => chevSvg(agora()), aberto, troca, giro, trocaAntes: c.trocaAntes, margem: c.margem });
  if (outro && outro.isConnected) {
    const h1 = afAltura(outro), op = { duration: AF_MS, easing: AF_CURVA }, s = chevSvg(outro.firstElementChild);
    if (h1 < h0) outro.animate([{ height: h0 + 'px' }, { height: h1 + 'px' }], op);
    if (s) s.animate([{ transform: 'rotate(90deg)' }, { transform: 'none' }], op);
  }
}
const chevChave = (el) => [el.dataset.act || el.dataset.x, el.dataset.id || ''].join(':');

/* Blocos do próprio navegador (<details>): Reembolsos, "+ outros" dos relatórios, Análises, Taxa de aprovação. */
function chevDetails(ev) {
  if (ev.defaultPrevented || !ev.target.closest) return;
  const s = ev.target.closest('summary'), d = s && s.parentElement; if (!d || d.nodeName !== 'DETAILS' || d.firstElementChild !== s) return;
  if (ev.target.closest('button, a, input, select, label, [data-act]') || afSemMovimento()) return;
  ev.preventDefault();
  const fecha = d.open && !d.classList.contains('fechando'); d.classList.toggle('fechando', fecha);
  abreFecha({ bloco: d, aberto: d.open, giro: [0, 0], seta: () => null, troca: () => { d.open = !d.open; d.classList.remove('fechando'); } });
}
if (typeof window !== 'undefined' && window.addEventListener) { window.addEventListener('click', chevClique, true); document.addEventListener('click', chevDetails); }
