/* Mascotes originais das comemorações (SVG próprios).
   Para usar imagens suas: coloque os PNGs em aulas/mascotes/ e liste os nomes em aulas/mascotes/lista.json
   (formato ["nome1.png","nome2.png"]). Enquanto não houver lista, aparecem os mascotes desenhados aqui. */
(function () {

  const olho = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r || 9}" fill="#fff"/><circle cx="${x + 2}" cy="${y + 1}" r="${(r || 9) * .55}" fill="#161616"/>`;
  const sorriso = (x, y, w) => `<path d="M${x - w} ${y} Q${x} ${y + w * 1.1} ${x + w} ${y}" fill="#7a1f1f" stroke="#161616" stroke-width="4" stroke-linejoin="round"/>`;
  const L = 'stroke="#161616" stroke-width="5" stroke-linejoin="round"';

  const SVG = [
    { nome: 'Zuca, o ouriço-relâmpago', svg: () => {
      let espinhos = '';
      for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); espinhos += `<path d="M${100 + c * 60} ${112 + s * 60} L${100 + Math.cos(a + .22) * 88} ${112 + Math.sin(a + .22) * 88} L${100 + Math.cos(a + .44) * 60} ${112 + Math.sin(a + .44) * 60}Z" fill="#8a4fd1" ${L}/>`; }
      return espinhos + `<circle cx="100" cy="112" r="64" fill="#a86ee8" ${L}/><ellipse cx="100" cy="128" rx="42" ry="34" fill="#ffe0b8" ${L}/>` +
        `<path d="M104 140 L94 156 L104 156 L96 172 L116 150 L106 150 L114 140Z" fill="#ffd23f" stroke="#161616" stroke-width="3"/>` +
        olho(82, 102, 11) + olho(118, 102, 11) + sorriso(100, 122, 14);
    } },
    { nome: 'Capitão Totó', svg: () =>
      `<path d="M58 120 L30 190 L170 190 L142 120Z" fill="#e8483f" ${L}/>` +
      `<rect x="62" y="110" width="76" height="72" rx="24" fill="#d9a066" ${L}/><circle cx="100" cy="146" r="18" fill="#ffd23f" ${L}/><text x="100" y="154" font-size="22" font-weight="700" text-anchor="middle" font-family="sans-serif">T</text>` +
      `<ellipse cx="100" cy="72" rx="54" ry="48" fill="#d9a066" ${L}/><ellipse cx="50" cy="70" rx="16" ry="34" fill="#7a4b26" ${L} transform="rotate(18 50 70)"/><ellipse cx="150" cy="70" rx="16" ry="34" fill="#7a4b26" ${L} transform="rotate(-18 150 70)"/>` +
      `<rect x="60" y="54" width="80" height="22" rx="11" fill="#2a62c9" ${L}/>` + olho(82, 65, 8) + olho(118, 65, 8) +
      `<ellipse cx="100" cy="92" rx="11" ry="8" fill="#161616"/>` + sorriso(100, 100, 13) +
      `<path d="M138 140 L176 108" stroke="#161616" stroke-width="14" stroke-linecap="round" class="braco"/><path d="M138 140 L176 108" stroke="#d9a066" stroke-width="7" stroke-linecap="round" class="braco"/>` },
    { nome: 'Félicette, a gata astronauta', svg: () =>
      `<rect x="62" y="122" width="76" height="66" rx="20" fill="#f1f1f1" ${L}/><rect x="84" y="140" width="32" height="20" rx="4" fill="#2a62c9" ${L}/>` +
      `<circle cx="100" cy="82" r="64" fill="#cfe9ff" fill-opacity=".55" ${L}/>` +
      `<path d="M60 70 L66 30 L86 54Z M140 70 L134 30 L114 54Z" fill="#3a3a3a" ${L}/><circle cx="100" cy="82" r="42" fill="#3a3a3a" ${L}/><ellipse cx="100" cy="96" rx="26" ry="20" fill="#f1f1f1"/>` +
      olho(84, 76, 9) + olho(116, 76, 9) + `<path d="M95 92 L105 92 L100 98Z" fill="#ff8fa3"/>` + sorriso(100, 101, 9) +
      `<path d="M58 96 L34 92 M58 102 L36 106 M142 96 L166 92 M142 102 L164 106" stroke="#161616" stroke-width="3"/>` +
      `<path d="M40 40 l4 8 8 4 -8 4 -4 8 -4 -8 -8 -4 8 -4Z M166 140 l3 6 6 3 -6 3 -3 6 -3 -6 -6 -3 6 -3Z" fill="#ffd23f"/>` },
    { nome: 'Bip, o robô', svg: () =>
      `<line x1="100" y1="14" x2="100" y2="38" stroke="#161616" stroke-width="5"/><circle cx="100" cy="14" r="9" fill="#e8483f" ${L} class="pisca"/>` +
      `<rect x="48" y="38" width="104" height="80" rx="18" fill="#9fd8cb" ${L}/><rect x="62" y="56" width="76" height="40" rx="12" fill="#161616"/>` +
      `<circle cx="84" cy="74" r="9" fill="#7dffb0"/><circle cx="116" cy="74" r="9" fill="#7dffb0"/><path d="M86 106 Q100 114 114 106" fill="none" stroke="#161616" stroke-width="5" stroke-linecap="round"/>` +
      `<rect x="60" y="124" width="80" height="62" rx="12" fill="#6fbfae" ${L}/><circle cx="84" cy="146" r="7" fill="#ffd23f" ${L}/><circle cx="116" cy="146" r="7" fill="#2a62c9" ${L}/><rect x="80" y="162" width="40" height="10" rx="5" fill="#161616"/>` +
      `<path d="M140 140 L178 104" stroke="#161616" stroke-width="12" stroke-linecap="round" class="braco"/><path d="M60 140 L26 160" stroke="#161616" stroke-width="12" stroke-linecap="round"/>` },
    { nome: 'Rex, o dino', svg: () =>
      `<path d="M50 170 Q20 150 18 112 Q40 140 64 142Z" fill="#4fb86a" ${L}/>` +
      `<ellipse cx="100" cy="146" rx="52" ry="44" fill="#4fb86a" ${L}/><ellipse cx="104" cy="156" rx="30" ry="26" fill="#d8f2b0" ${L}/>` +
      `<path d="M70 106 L78 88 L88 104 L98 84 L108 102 L118 86 L126 106" fill="#ffd23f" ${L}/>` +
      `<ellipse cx="112" cy="74" rx="56" ry="42" fill="#4fb86a" ${L}/>` + olho(98, 62, 10) + olho(132, 62, 10) +
      `<path d="M78 88 Q120 116 160 86" fill="#fff" stroke="#161616" stroke-width="4"/><path d="M90 92 l5 8 5 -6 5 8 5 -7 5 8 5 -7 5 7 5 -8" fill="none" stroke="#161616" stroke-width="2"/>` +
      `<path d="M140 130 L170 110" stroke="#161616" stroke-width="12" stroke-linecap="round" class="braco"/><path d="M140 130 L170 110" stroke="#4fb86a" stroke-width="6" stroke-linecap="round" class="braco"/>` },
    { nome: 'Trovão, o herói', svg: () =>
      `<path d="M66 106 L36 192 L164 192 L134 106Z" fill="#2a62c9" ${L}/>` +
      `<rect x="68" y="104" width="64" height="80" rx="20" fill="#ffd23f" ${L}/><path d="M104 118 L88 146 L102 146 L94 170 L116 138 L102 138 L110 118Z" fill="#e8483f" stroke="#161616" stroke-width="3"/>` +
      `<circle cx="100" cy="66" r="44" fill="#f2c08f" ${L}/><path d="M56 60 Q60 20 100 20 Q140 20 144 60 Q120 40 100 46 Q80 40 56 60Z" fill="#5a3418" ${L}/>` +
      `<path d="M62 62 Q100 52 138 62 L134 80 Q100 70 66 80Z" fill="#e8483f" ${L}/>` + olho(84, 68, 7) + olho(116, 68, 7) + sorriso(100, 88, 14) +
      `<path d="M132 120 L170 76" stroke="#161616" stroke-width="14" stroke-linecap="round" class="braco"/><path d="M132 120 L170 76" stroke="#ffd23f" stroke-width="7" stroke-linecap="round" class="braco"/><circle cx="172" cy="72" r="10" fill="#f2c08f" ${L} class="braco"/>` }
  ];

  let lista = SVG;
  fetch('mascotes/lista.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(l => {
    /* cada item: "nome.png" ou { img: "x.webp", nome: "Sonic", caixa: true } (caixa = imagem sem transparência, vai num quadro de cantos redondos) */
    if (Array.isArray(l) && l.length) { lista = l.map(f => { const o = typeof f === 'string' ? { img: f } : f; return { nome: o.nome || String(o.img).replace(/\.[a-z]+$/i, '').replace(/[-_]/g, ' '), img: 'mascotes/' + o.img, caixa: !!o.caixa, anim: !!o.anim, fd: o.fd || 70, est: o.anim ? 'mascotes/est/' + String(o.img).replace(/\.[a-z]+$/i, '') + '.webp' : '', tema: o.tema || '', id: String(o.img).replace(/^.*\//, '').replace(/\.[a-z]+$/i, ''), livro: o.livro || (o.jogo ? 2 : 1), pos: o.pos || null, cena: !!o.cena, jogo: !!o.jogo, fundo: /^[\w-]+$/.test(o.fundo || '') ? o.fundo : '' }; }); dispatchEvent(new Event('figurinhas')); new Image().src = lista[0].img; }
  }).catch(() => {});
  window.MASCOTES = {
    get total() { return lista.length; },
    html(i, parada) { const m = lista[((i % lista.length) + lista.length) % lista.length]; return m.img ? `<img src="${parada && m.est ? m.est : m.img}" alt="${m.nome}"${m.caixa ? ' class="caixa"' : ''}>` : `<svg viewBox="0 0 200 200" role="img" aria-label="${m.nome}">${m.svg()}</svg>`; },
    nome(i) { return lista[((i % lista.length) + lista.length) % lista.length].nome; },
    img(i) { const m = lista[i] || {}; return m.est || m.img || ''; },
    anim(i) { return !!(lista[i] || {}).anim; },
    fd(i) { return (lista[i] || {}).fd || 70; },
    src(i) { return (lista[i] || {}).img || ''; },
    caixa(i) { return !!(lista[i] || {}).caixa; },
    /* id = nome do arquivo sem extensão (o álbum guarda por id, então a ordem da lista pode mudar) */
    id(i) { const m = lista[i]; return m ? m.id || m.nome : ''; },
    idx(id) { return lista.findIndex(m => (m.id || m.nome) === id); },
    tema(i) { return (lista[i] || {}).tema || ''; },
    /* figurinha nova (modelo do Figma, 16/12): personagem recortado em mascotes/recorte/<id>.webp (+ recorte/est/ parado)
       pos = [altura, centro x, topo y, largura/altura, corte em cima, corte à esquerda, corte à direita], em pixels do cartão de 180 x 250 */
    pos(i) { return (lista[i] || {}).pos || null; },
    /* jogo = só se ganha no Corre do Monstro: não sai em pacotinho nem vira rara sorteada */
    jogo(i) { return !!(lista[i] || {}).jogo; },
    /* livro = em qual álbum ela fica (Tulio, 26/12): 1 = o primeiro, 2 = Corre do Monstro (as do jogo), 3 = o novo. num = número dela dentro do livro */
    livro(i) { return (lista[i] || {}).livro || 1; },
    num(i) { const l = this.livro(i); let n = 0; for (let k = 0; k <= i && k < lista.length; k++) if ((lista[k].livro || 1) === l) n++; return n; },
    /* fundo = nome do arquivo em figurinhas/fundos/ quando a figurinha não usa o fundo do tema (Corre do Monstro: um mundo do jogo em cada uma) */
    fundo(i) { return (lista[i] || {}).fundo || ''; },
    /* cena = o recorte não ficou bom: a imagem original entra inteira no lugar do fundo do tema */
    cena(i) { return !!(lista[i] || {}).cena; },
    rec(i, parada) { const m = lista[i] || {}; return m.id ? 'mascotes/recorte/' + (parada && m.anim ? 'est/' : '') + m.id + '.webp' : ''; },
    recHTML(i, parada) { const m = lista[((i % lista.length) + lista.length) % lista.length]; return m.img ? `<img src="${this.rec(lista.indexOf(m), parada)}" alt="${m.nome}">` : `<svg viewBox="0 0 200 200" role="img" aria-label="${m.nome}">${m.svg()}</svg>`; },
    get pronto() { return lista !== SVG; }
  };
})();
