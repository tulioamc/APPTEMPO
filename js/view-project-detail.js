/* Hora digitada (18, 18h, 18:30, 1830, 18h30): arredonda para 15 em 15 min. '' = sem hora; null = não entendi. */
function horaLer(v) {
  const t = String(v || '').trim().toLowerCase().replace(/\s+/g, ''); if (!t) return '';
  let m, h, mi;
  if ((m = /^(\d{1,2})(?::|h)(\d{1,2})?$/.exec(t))) { h = +m[1]; mi = +(m[2] || 0); }
  else if ((m = /^(\d{1,2})$/.exec(t))) { h = +m[1]; mi = 0; }
  else if ((m = /^(\d{1,2})(\d{2})$/.exec(t))) { h = +m[1]; mi = +m[2]; }
  else return null;
  if (h > 24 || mi > 59) return null;
  let tot = Math.round((h * 60 + mi) / 15) * 15; tot = Math.min(tot, 23 * 60 + 45);
  return String(Math.floor(tot / 60)).padStart(2, '0') + ':' + String(tot % 60).padStart(2, '0');
}
const horaTxt = (v) => v ? v : '';
/* (antes) Hora em passos de 15 min num <select> (o campo de hora escondido não abre no app do Mac). */
const horaOpcoesHTML = (v) => `<option value="">—</option>` + Array.from({ length: 96 }, (_, i) => { const h = String(Math.floor(i / 4)).padStart(2, '0') + ':' + String(i % 4 * 15).padStart(2, '0'); return `<option value="${h}"${h === v ? ' selected' : ''}>${h}</option>`; }).join('') + (v && !/:(00|15|30|45)$/.test(v) ? `<option value="${v}" selected>${v}</option>` : '');
/* Ícones da gaveta do projeto, iguais aos do Figma (cor via currentColor). */
const PD_ICO = {
  playH: '<svg class="pd-play-h" viewBox="-1 -1 22.9539 27.7895" aria-hidden="true"><path d="M4.57229 22.9758L16.8021 15.4497C18.7057 14.2783 18.7057 11.5112 16.8021 10.3398L4.57229 2.81372C2.57348 1.58368 0 3.02173 0 5.36869V20.4208C0 22.7677 2.57348 24.2058 4.57229 22.9758Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
  play: '<svg viewBox="0 0 38 38" aria-hidden="true"><path d="M15.7 13.7 24.2 18.7 15.7 23.7Z" fill="currentColor" stroke="currentColor" stroke-width="1" stroke-linejoin="round"/></svg>',
  cd: '<svg viewBox="0 0 38 38" aria-hidden="true"><path d="M13.3 17.3 19 23 24.7 17.3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  cu: '<svg viewBox="0 0 38 38" aria-hidden="true"><path d="M13.3 22.7 19 17 24.7 22.7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  dots: '<svg viewBox="0 0 38 38" aria-hidden="true"><circle cx="10.67" cy="19" r="2.67" fill="currentColor"/><circle cx="19" cy="19" r="2.67" fill="currentColor"/><circle cx="27.33" cy="19" r="2.67" fill="currentColor"/></svg>',
  tick: '<svg viewBox="0 0 38 38" aria-hidden="true"><path d="M11 19.1333L16.6 24.7333L27 13.2667" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
  x: '<svg viewBox="0 0 38 38" aria-hidden="true"><path d="M13 13L25 25M25 13L13 25" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
  rec: '<svg viewBox="0 0 38 38" aria-hidden="true"><circle cx="19" cy="19" r="5.5" fill="currentColor"/></svg>',
  stop: '<svg viewBox="0 0 38 38" aria-hidden="true"><rect x="14.5" y="14.5" width="9" height="9" rx="1.5" fill="currentColor"/></svg>',
  recCk: '<svg viewBox="0 0 38 38" aria-hidden="true"><circle cx="19" cy="19" r="8.5" fill="currentColor"/></svg>',
  plus: '<svg viewBox="0 0 38 38" aria-hidden="true"><path class="ico-mais" d="M19 10V28M10 19H28" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/></svg>',
  trash: '<svg viewBox="0 0 25 27" aria-hidden="true"><path d="M1 4.125H24M6.01282 4.125V1H18.9872V4.125M4.39103 4.125L6.01282 26H18.9872L20.609 4.125M9.25641 10.375V19.75M15.7436 10.375V19.75" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  cal: '<svg viewBox="0 0 30.5 30.5" aria-hidden="true"><path d="M4.16667 4.16666H26.3333C28.0822 4.16666 29.5 5.58442 29.5 7.33332V26.3333C29.5 28.0822 28.0822 29.5 26.3333 29.5H4.16667C2.41776 29.5 1 28.0822 1 26.3333V7.33332C1 5.58442 2.41776 4.16666 4.16667 4.16666ZM21.5833 1V7.33333M8.91667 1V7.33333M1 12.0833H29.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  edit: '<svg viewBox="0 0 70 70" aria-hidden="true"><path d="M35 47.3333H50" stroke="currentColor" stroke-width="2" fill="none"/><path d="M42.5 19.8333C43.163 19.1703 44.0623 18.7978 45 18.7978C45.9377 18.7978 46.837 19.1703 47.5 19.8333C48.163 20.4964 48.5355 21.3957 48.5355 22.3333C48.5355 23.271 48.163 24.1703 47.5 24.8333L28.3333 44L21.6667 45.6667L23.3333 39L42.5 19.8333Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  close: '<svg viewBox="0 0 44 44" aria-hidden="true"><path d="M33 11L11 33M11 11L33 33" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
};
/* 14/12/26 às 14h30 (ano com 2 dígitos, como no Figma) */
const pdDataHora = (dia, hora) => dia ? `${String(dia).slice(8, 10)}/${String(dia).slice(5, 7)}/${String(dia).slice(2, 4)}${hora ? ' às ' + horaTxt(hora) : ''}` : '';
/* =====================================================================
   DETALHE DO PROJETO (gaveta lateral)
   ===================================================================== */
function openProject(id, tab = 'time') {
  const st = { tab };
  const l = openLayer({
    kind: 'drawer',
    render: () => projectDrawer(id, st),
    onMount: (ly) => { bindProjectDrawer(ly, id, st); pdAbaVisivel(ly.box); }
  });
  l.box.classList.add('project-drawer');
  // V3.04.87 (Tulio): a gaveta vem até perto do meio da tela (48% da largura; 55% foi demais), nunca mais estreita que o desenho de 1440
  const syncProjectDrawerScale = () => { const z = Math.min(1, window.innerHeight / 2192); const r = document.documentElement.style; r.setProperty('--project-drawer-scale', String(z)); r.setProperty('--project-drawer-w', Math.max(1440, Math.round(window.innerWidth * .48 / z)) + 'px'); };
  syncProjectDrawerScale();
  if (!window.__projectDrawerScaleListener) {
    window.addEventListener('resize', syncProjectDrawerScale, { passive: true });
    window.__projectDrawerScaleListener = true;
  }
  l.ov.classList.add('project-overlay');
  if (typeof anGaveta === 'function') anGaveta(l);   // nasce da pílula do cliente (js/animacoes-telas.js, 7)
  l.live = true;
  return l;
}
/* Celular (V3.04.55): as abas rolam de lado; a aba ativa fica à vista. No Mac as abas cabem e nada muda. */
function pdAbaVisivel(box) {
  const tb = box.querySelector('.tabs'), on = tb && tb.querySelector('.on');
  if (!on || tb.scrollWidth <= tb.clientWidth + 1) return;
  tb.scrollLeft = Math.max(0, on.offsetLeft - (tb.clientWidth - on.offsetWidth) / 2);
}
function projectDrawer(id, st) {
  const p = db.get('tempo_projects', id);
  if (!p) return `<div class="dh"><h2>Projeto removido</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" data-tip="Fechar">${icon('x')}</button></div>`;
  const a = agencyOf(p), c = clientOf(p);
  const agencyChip = a ? tag(String(a.name || '').trim().slice(0, 2).toUpperCase(), a.color, { fg: partyFg('agency', a.id) }) : '<span class="faint small">Direto</span>';
  const tabs = [['time', 'Tempo'], ['overview', 'Visão geral'], ['tasks', `Tarefas (${db.where('tempo_tasks', t => t.project_id === id).length})`], ['content', 'Conteúdo'], ['revisions', `Ajustes (${db.where('tempo_revisions', r => r.project_id === id).length})`], ['finance', 'Financeiro'], ['history', 'Histórico']];
  const areaSection = (loc) => st.areaEdit === loc ? pdContent(p, loc, st.areaDraft) : pdContentPreview(p, loc);
  const body = {
    overview: (project) => pdOverview(project, areaSection('overview')),
    tasks: (project) => pdTasks(project) + pdContent(project, 'tasks', st.areaDraft),
    content: (project) => pdContent(project, 'content', st.areaDraft),
    time: pdTime, revisions: (project) => `<div class="pd-ajustes">${pdRevisions(project)}</div>`, finance: pdFinance, history: pdHistory
  }[st.tab](p);
  const chipCli = c ? `<button type="button" class="btn-plain project-client-chip" data-x="open-party" data-kind="client" data-id="${c.id}" data-tip="Abrir cliente">${tag(c.name, c.color, { fg: partyFg('client', c.id) })}</button>` : '<span class="faint small">Sem cliente</span>';
  const chipAg = a ? `<button type="button" class="btn-plain" data-x="open-party" data-kind="agency" data-id="${a.id}" data-tip="Abrir agência">${agencyChip}</button>` : agencyChip;
  /* V3.04.41: cabeçalho na cor do cliente; sem cor, amarelo padrão */
  const headBg = c && c.color ? hexOf(c.color) : '';
  const headStyle = headBg ? ` style="--pd-head:${headBg};--pd-head-fg:${contrastOf(headBg, "#121212") >= 4.5 ? "#121212" : "#FFFFFF"}"` : '';
  return `<div class="dh project-drawer-head"${headStyle}><h2${p.name.length > 15 ? ' class="pd-2l"' : ''}>${esc(p.name)}</h2><div class="pd-h-dir"><div class="pd-h-chips project-drawer-tags">${chipAg}${chipCli}</div>
    <button class="btn icon" data-x="track" aria-label="Registrar tempo" data-tip="Começar a registrar tempo neste projeto">${PD_ICO.playH}</button><button class="btn icon" data-x="edit-project" aria-label="Editar dados" data-tip="Editar os dados do projeto">${PD_ICO.edit}</button>${typeof iaTopHTML === 'function' ? '<button class="btn icon pd-ia bt-luz" data-act="ia-modal" aria-label="Perguntar ao Intelligence" data-tip="Perguntar ao Intelligence sobre este projeto (criar tarefas, prazos, mudar o que precisar, sempre com confirmação)"><luz-ia></luz-ia>' + icon('faisca') + '</button>' : ''}<button class="btn icon" data-act="close-layer" aria-label="Fechar" data-tip="Fechar o projeto">${PD_ICO.close}</button></div></div>
  <div class="tabs" role="tablist">${tabs.map(([k, lab]) => `<button class="${st.tab === k ? 'on' : ''}" data-tab="${k}" role="tab">${lab}</button>`).join('')}</div>
  <div class="db" data-aba="${st.tab}">${body}</div>
  <div class="df"><button class="btn danger solid left" data-x="del-project" data-tip="Excluir o projeto e seus dados">${PD_ICO.trash} Excluir</button><button class="btn pd-f-cal" data-act="pd-cal" data-id="${p.id}" data-tip="Abrir o Calendário na semana deste projeto">${PD_ICO.cal} Ver no Calendário</button>${st.tab === 'tasks' ? `<button class="btn pd-f-flow" data-x="open-flow" data-id="${p.id}" data-tip="Ver as tarefas deste projeto como fluxo em nós">Ver fluxo em nós</button>` : ''}<span class="grow"></span><button class="btn" data-x="archive" data-tip="Arquivar este projeto">${p.archived ? 'Desarquivar' : 'Arquivar'}</button><button class="btn" data-x="edit-project" data-tip="Editar os dados do projeto">Editar dados</button></div>`;
}

function pdAreaLinkHref(raw) {
  try {
    const url = new URL(String(raw || '').trim(), location.href);
    return ['http:', 'https:', 'mailto:'].includes(url.protocol) ? url.href : null;
  } catch (_) { return null; }
}
function pdAreaSafeHtml(raw) {
  const doc = new DOMParser().parseFromString(String(raw || ''), 'text/html');
  const allowed = new Set(['P', 'BR', 'B', 'STRONG', 'I', 'EM', 'U', 'UL', 'OL', 'LI', 'H2', 'H3']);
  const renderNode = (node) => {
    if (node.nodeType === 3) return esc(node.nodeValue || '');
    if (node.nodeType !== 1) return '';
    const tag = node.tagName;
    const children = [...node.childNodes].map(renderNode).join('');
    if (tag === 'A') {
      const href = pdAreaLinkHref(node.getAttribute('href'));
      return href ? `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${children}</a>` : children;
    }
    if (tag === 'DIV') return `<p>${children}</p>`;
    if (tag === 'SPAN') return node.hasAttribute('data-pd-light') ? `<span data-pd-light="true">${children}</span>` : children;
    if (!allowed.has(tag)) return children;
    return tag === 'BR' ? '<br>' : `<${tag.toLowerCase()}>${children}</${tag.toLowerCase()}>`;
  };
  return [...doc.body.childNodes].map(renderNode).join('');
}
function pdAreaStored(p) { return (db.setting('projAreas', {}) || {})[p.id] || {}; }
function pdContentPreview(p, loc) {
  const area = pdAreaStored(p);
  const plain = new DOMParser().parseFromString(String(area.html || ''), 'text/html').body.textContent.trim();
  const preenchido = !!(String(area.title || '').trim() || plain);
  return `<section class="panel pd-area-preview">
    <div class="panel-h"><h3>${esc(area.title || 'Observações do projeto')}</h3><span class="grow"></span><button type="button" class="btn sm" data-x="proj-area-edit" data-loc="${loc}" data-tip="Editar as observações neste projeto">Editar</button></div>
    <div class="panel-b">
      ${preenchido ? `<div class="pd-area-view">${pdAreaSafeHtml(area.html || '')}</div>` : '<div class="small muted">Ainda não há observações neste projeto.</div>'}
    </div>
  </section>`;
}
function pdContent(p, loc = 'content', draft = null) {
  const guard = pdAreaStored(p), area = draft ? { ...guard, ...draft } : { ...guard, html: (String(guard.title || '').trim() ? `<h2>${esc(String(guard.title).trim())}</h2>` : '') + (guard.html || '') }; /* rascunho: a tela é redesenhada em segundo plano e não pode apagar o que está sendo digitado */
  const cancelar = loc === 'overview' ? `<button type="button" class="btn pd-area-action" data-x="proj-area-cancel" data-tip="Descarta a edição e volta à leitura">Cancelar</button>` : '';
  return `<div class="pd-area">
    <section class="panel">
      <div class="panel-h"><h3>Observações do projeto</h3><span class="grow"></span><span class="small muted">Salvas neste projeto</span></div>
      <div class="panel-b stack">
        <div class="field">
          <div class="pd-area-toolbar">
            <button type="button" class="btn pd-area-action" data-x="proj-area-link" aria-label="Inserir link" data-tip="Vincula um endereço ao texto selecionado">${pdAreaLinkIcon()}</button>
            <button type="button" class="btn pd-area-action pd-area-format-bold" data-x="proj-area-format" data-format="bold" aria-label="Negrito" data-tip="Aplicar ou remover negrito">${PD_AREA_ICO.bold}</button>
            <button type="button" class="btn pd-area-action pd-area-format-italic" data-x="proj-area-format" data-format="italic" aria-label="Itálico" data-tip="Aplicar ou remover itálico">${PD_AREA_ICO.italic}</button>
            <div class="pd-area-menu" data-pd-area-menu>
              <button type="button" class="btn pd-area-action pd-area-style" data-x="proj-area-style-toggle" aria-haspopup="menu" aria-expanded="false" aria-label="Estilo do texto" data-tip="Escolher texto, título, subtítulo ou estilo leve"><span class="pd-st-ic" data-pd-area-style-ic>${PD_AREA_ICO.p}</span><span class="pd-st-l" data-pd-area-style-label>Texto</span><span class="pd-st-chev">${PD_ICO.cd}</span></button>
              <div class="pd-area-menu-list" role="menu" data-pd-area-menu-list hidden>
                ${[['p', 'Texto', 'Parágrafo normal'], ['h2', 'Título', 'Título grande, em negrito'], ['h3', 'Subtítulo', 'Título menor'], ['light', 'Leve', 'Trecho selecionado em peso leve']].map(([k, l, tip]) => `<button type="button" role="menuitem" class="pd-area-menu-i" data-x="proj-area-style" data-style="${k}" data-tip="${tip}"><span class="pd-st-ic">${PD_AREA_ICO[k]}</span><span class="pd-st-l">${l}</span><span class="pd-mi-ck">${PD_ICO.tick}</span></button>`).join('')}
              </div>
            </div>
            <span class="small muted pd-area-hint">Selecione um trecho e escolha como formatar ou inserir um link.</span>
            <div class="pd-area-link-pop" data-pd-area-link-pop hidden>
              <input class="input" type="url" data-pd-area-link-input placeholder="Cole ou digite o endereço do link" aria-label="Endereço do link" autocomplete="off">
              <button type="button" class="btn pd-area-link-apply" data-x="proj-area-link-apply" aria-label="Aplicar link" data-tip="Aplica o link ao trecho selecionado (Enter)"><span class="pd-lk-ck">${PD_ICO.tick}</span>Aplicar</button>
              <button type="button" class="btn pd-area-link-close" data-x="proj-area-link-close" aria-label="Fechar sem aplicar" data-tip="Fechar sem aplicar (Esc)">${PD_ICO.x}</button>
            </div>
          </div>
          <div class="pd-area-frame" data-morph-keep>
          <div class="input pd-area-editor" contenteditable="true" role="textbox" aria-label="Texto das observações" aria-multiline="true" data-pd-area-editor data-placeholder="Ex.: briefing, referências, entregas">${pdAreaSafeHtml(area.html || '')}</div>
          </div>
        </div>
        <div class="row end pd-area-actions"><span class="small muted pd-area-auto" data-pd-area-auto>Salva sozinha enquanto você escreve</span>${cancelar.replace('>Cancelar<', '>Concluir<').replace('Descarta a edição e volta à leitura', 'Fecha a edição (o texto já está salvo)')}</div>
      </div>
    </section>
  </div>`;
}
const PD_AREA_ICO = (() => {
  const w = (d, sw = 1.8) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  return {
    bold: w('<path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7.5a3.5 3.5 0 0 1 0 7H7z"/>'),
    italic: w('<path d="M11 5h6M7 19h6M14 5l-4 14"/>'),
    p: w('<path d="M4 7h16M4 12h16M4 17h10"/>'),
    h2: w('<path d="M4 6v12M12 6v12M4 12h8M16 10l3-2v10"/>'),
    h3: w('<path d="M4 6v12M12 6v12M4 12h8M16 9.5a2 2 0 1 1 3.5 1.3L16 15h4"/>'),
    light: w('<path d="M5 6h14M12 6v13"/>', 1),
  };
})();
function pdAreaLinkIcon() {
  return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.72-1.71"/></svg>';
}
/* Cada linha do texto é um bloco (p, h2, h3 ou li). Trocar de estilo só troca a etiqueta do bloco, sem misturar formatações. */
const PD_AREA_BLOCOS = new Set(['P', 'H2', 'H3', 'LI', 'UL', 'OL']);
function pdAreaNormaliza(editor) {
  editor.querySelectorAll('div').forEach(d => { const p = document.createElement('p'); while (d.firstChild) p.appendChild(d.firstChild); d.replaceWith(p); });
  let atual = null;
  [...editor.childNodes].forEach(n => {
    const bloco = n.nodeType === 1 && PD_AREA_BLOCOS.has(n.tagName);
    if (bloco) { atual = null; return; }
    if (n.nodeType === 1 && n.tagName === 'BR') { if (atual) { atual = null; n.remove(); } else { const p = document.createElement('p'); n.replaceWith(p); p.appendChild(n); } return; }
    if (n.nodeType === 3 && !n.nodeValue.trim() && !atual) { n.remove(); return; }
    if (!atual) { atual = document.createElement('p'); editor.insertBefore(atual, n); }
    atual.appendChild(n);
  });
}
function pdAreaBlocosDoTrecho(editor, r) {
  return [...editor.querySelectorAll('p, h2, h3, li')].filter(b => r.intersectsNode(b) || b.contains(r.startContainer));
}
function pdAreaFormat(editor, range, format) {
  editor.focus();
  const sel = window.getSelection();
  if (!sel) return;
  sel.removeAllRanges();
  let r = range;
  if (!r || !editor.contains(r.commonAncestorContainer)) {
    r = document.createRange(); r.selectNodeContents(editor); r.collapse(false);
  }
  sel.addRange(r);
  if (format === 'bold') { document.execCommand('bold'); return; }
  if (format === 'italic') { document.execCommand('italic'); return; }
  pdAreaNormaliza(editor);
  r = sel.rangeCount ? sel.getRangeAt(0) : r;
  const tira = (bloco) => { bloco.querySelectorAll('[data-pd-light]').forEach(sp => { while (sp.firstChild) sp.parentNode.insertBefore(sp.firstChild, sp); sp.remove(); }); };
  const blocos = pdAreaBlocosDoTrecho(editor, r);
  if (!blocos.length) return;
  const vazia = sel.isCollapsed;
  const seleciona = (bs) => { /* mantém o trecho selecionado depois de mudar o estilo (ou o cursor, se não havia seleção) */
    const nr = document.createRange(); const a = bs[0], z = bs[bs.length - 1];
    if (vazia) { nr.selectNodeContents(z); nr.collapse(false); } else { nr.setStartBefore(a.firstChild || a); nr.setEndAfter(z.lastChild || z); if (bs.length === 1) { nr.selectNodeContents(a); } }
    sel.removeAllRanges(); sel.addRange(nr);
  };
  if (format === 'light') {
    const ligado = blocos.some(b => b.querySelector('[data-pd-light]') && [...b.querySelectorAll('[data-pd-light]')].some(sp => r.intersectsNode(sp)));
    if (ligado) { blocos.forEach(tira); seleciona(blocos); return; } /* clicar de novo desliga */
    if (sel.isCollapsed) { toast('Selecione o trecho para aplicar o estilo leve.'); return; }
    blocos.forEach(b => {
      const parte = document.createRange(); parte.selectNodeContents(b);
      if (b.contains(r.startContainer)) parte.setStart(r.startContainer, r.startOffset);
      if (b.contains(r.endContainer)) parte.setEnd(r.endContainer, r.endOffset);
      if (parte.collapsed) return;
      const span = document.createElement('span'); span.setAttribute('data-pd-light', 'true');
      span.appendChild(parte.extractContents()); parte.insertNode(span);
    });
    seleciona(blocos);
    return;
  }
  /* texto, título ou subtítulo: troca a etiqueta de cada linha tocada; clicar no estilo que já está volta para texto */
  const todosJa = blocos.every(b => b.tagName === format.toUpperCase());
  const alvo = todosJa ? 'p' : format;
  const troca = new Map();
  blocos.forEach(b => {
    if (b.tagName === 'LI') { return; }
    const novo = document.createElement(alvo);
    while (b.firstChild) novo.appendChild(b.firstChild);
    if (alvo !== 'p') novo.querySelectorAll('b, strong').forEach(x => { while (x.firstChild) x.parentNode.insertBefore(x.firstChild, x); x.remove(); });
    if (alvo === 'p') tira(novo);
    b.replaceWith(novo); troca.set(b, novo);
  });
  seleciona([...troca.values()].length ? [...troca.values()] : blocos);
}

/* Colar sem formatação: entra só o texto, com cada linha num bloco, listas com "•"/"-" viram lista e endereços viram link */
function pdAreaTextoParaHtml(txt) {
  const linkar = (t) => esc(t).replace(/https?:\/\/[^\s<]+/g, (u) => { const m = u.match(/[.,;:!?)\]]+$/); const fim = m ? m[0] : ''; const limpa = fim ? u.slice(0, -fim.length) : u; const href = pdAreaLinkHref(limpa.replace(/&amp;/g, '&')); return href ? `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${limpa}</a>${fim}` : u; });
  const linhas = String(txt || '').replace(/\r/g, '').split('\n').map(l => l.replace(/\s+$/, ''));
  let out = '', lista = false, vazio = false;
  const fecha = () => { if (lista) { out += '</ul>'; lista = false; } };
  linhas.forEach(l => {
    const t = l.trim();
    if (!t) { fecha(); if (!vazio && out) { out += '<p><br></p>'; vazio = true; } return; }
    vazio = false;
    const m = t.match(/^[•·▪◦\-–*]\s+(.*)$/);
    if (m) { if (!lista) { out += '<ul>'; lista = true; } out += `<li>${linkar(m[1])}</li>`; return; }
    fecha(); out += `<p>${linkar(t)}</p>`;
  });
  fecha();
  return out.replace(/(<p><br><\/p>)+$/, '');
}

function pdOverview(p, areaHtml = '') {
  const ms = projectMs(p.id), est = (Number(p.estimated_hours) || 0) * 3600000, rate = effectiveRate(p);
  const waMs = waMsDoProjeto(p.id), rateWa = effectiveRateComWa(p);
  const changes = deadlineChanges(p.id); const del = deliveryInfo(p);
  const revs = db.where('tempo_revisions', r => r.project_id === p.id).length;
  return `<div class="kpis">
    <div class="kpi"><span class="k">Horas reais</span><span class="v">${fmtH(ms)}</span><span class="s">${est ? `de ${fmtH(est)} estimadas · ${Math.round(ms / est * 100)}%` : 'sem estimativa'}</span></div>
    <div class="kpi" data-tip="Conversas com contatos de trabalho deste projeto fora do cronômetro (dentro dele já estão nas horas)"><span class="k">WhatsApp</span><span class="v">${waMs ? fmtH(waMs) : '—'}</span><span class="s">${waMs ? `total com horas: ${fmtH(ms + waMs)}` : 'nada fora do cronômetro'}</span></div>
    <div class="kpi"><span class="k">R$/hora efetivo</span><span class="v">${rate ? fmtMoney(rate) : '—'}</span><span class="s">${margemAoVivoHTML(p, rate) || (waMs && rateWa ? `com WhatsApp: ${fmtMoney(rateWa)}` : 'orçamento ÷ horas reais')}</span></div>
    <div class="kpi"><span class="k">Recebido</span><span class="v">${fmtMoney0(paidOf(p))}</span><span class="s">${p.budget ? 'de ' + fmtMoney(p.budget) : 'sem orçamento'}</span></div>
    <div class="kpi"><span class="k">Ajustes</span><span class="v">${revs}</span><span class="s">${p.revisions_included ?? 0} incluídas${revs > (p.revisions_included ?? 0) && !ajustesLivres(p) ? ` · <b style="color:var(--warn)">${revs - (p.revisions_included ?? 0)} extra</b>` : ''}</span></div>
  </div>
  <div class="panel pd-ov-dados"><div class="panel-b">
    <div class="pd-ov-l"><span class="k" data-tip="Muda também as tarefas que herdam o status">Status</span><div>${comboBtn('work', p.status_id, 'proj-status', p.id, { ent: { project: p } })}</div></div>
    ${esperaLinhaHTML(p)}
    <div class="pd-ov-l"><span class="k">Pagamento</span><div>${comboBtn('payment', p.payment_status_id, 'proj-pay', p.id)}</div></div>
    <div class="pd-ov-l"><span class="k" data-tip="As tarefas herdam; mudar uma tarefa não muda o projeto">Tipo de trabalho</span><div>${comboBtn('wt', p.work_type_id, 'proj-wt', p.id)}</div></div>
    ${typeof jobPastaLinhaHTML === 'function' ? jobPastaLinhaHTML(p) : ''}${typeof lcLinhasHTML === 'function' ? lcLinhasHTML(p) : ''}
    <div class="pd-ov-l"><span class="k">Prazo</span><div class="row" data-dias-wrap><input type="date" class="input sm" value="${p.deadline || ''}" data-pd="deadline" aria-label="Prazo">${p.deadline ? emDiasHTML(false) : ''}${pdPrazoTag(p)}</div></div>
    ${p.deadline_original && p.deadline_original !== p.deadline ? `<div class="pd-ov-l"><span class="k">Prazo original</span><div class="row"><input type="date" class="input sm" value="${p.deadline_original}" data-pd="orig" aria-label="Prazo original">${changes.length ? `<span class="tag pill">${changes.length} ${changes.length > 1 ? 'adiamentos' : 'adiamento'}</span>` : ''}</div></div>` : ''}
    ${p.sent_at ? `<div class="pd-ov-l"><span class="k">Entrega</span><div class="row"><span>${fmtDateTime(p.sent_at)}</span>${del ? (del.late ? `<span class="tag c-red">${del.days} dia(s) de atraso</span>` : `<span class="tag c-green">no prazo</span>`) : ''}</div></div>` : ''}
    ${p.notes ? `<div class="pd-ov-l"><span class="k">Observação</span><div>${esc(p.notes)}</div></div>` : ''}
    ${p.description ? `<div class="pd-ov-l"><span class="k">Descrição</span><div>${esc(p.description)}</div></div>` : ''}
  </div></div>
  ${areaHtml}
  ${changes.length ? `<div class="panel pd-ov-prazos"><div class="panel-h"><h3>Alterações de prazo</h3></div><div class="panel-b">${changes.map(d => `<div class="pd-ov-l"><span class="k">${fmtDate(d.at)}</span><div class="row"><span>${fmtDate(d.from)} → <b>${d.to ? fmtDate(d.to) : 'sem prazo'}</b>${d.reason ? ` <span class="muted">· ${esc(d.reason)}</span>` : ''}</span><button class="btn sm icon" data-x="del-change" data-id="${d.id}" aria-label="Apagar alteração" data-tip="Apagar esta alteração do histórico">${icon('trash')}</button></div></div>`).join('')}</div></div>` : ''}
  ${orcadoRealizadoHTML(p)}
  ${pdMarcosHTML(p)}`;
}
/* V3.04.89 — prazo: só a etiqueta de atraso ou de "hoje" (a data já está no campo) */
function pdPrazoTag(p) {
  if (!p.deadline || ['done', 'cancelled'].includes(statusCat(p.status_id))) return '';
  const d = daysBetween(ymd(new Date()), p.deadline);
  if (d < 0) return `<span class="tag c-red">${-d} ${-d > 1 ? 'dias' : 'dia'} de atraso</span>`;
  if (d === 0) return '<span class="tag c-red">hoje</span>';
  return '';
}
/* V3.04.89 — campo de data e hora: data dd/mm/aaaa + hora 00:00 curta (nada de datetime-local) */
function dataHoraHTML(iso, attrs = '', lab = '') {
  const d = iso ? new Date(iso) : null;
  return `<span class="dh-par row" ${attrs}><input type="date" class="input sm dh-d" value="${d ? ymd(d) : ''}" aria-label="${esc(lab || 'Data')}"><input type="text" inputmode="numeric" maxlength="5" placeholder="00:00" autocomplete="off" class="input sm hora dh-h" value="${d ? pad(d.getHours()) + ':' + pad(d.getMinutes()) : ''}" aria-label="Hora"></span>`;
}
function dataHoraLer(par) {
  const d = par && par.querySelector('.dh-d')?.value; if (!d) return null;
  const h = (par.querySelector('.dh-h')?.value || '').match(/^(\d{1,2}):(\d{2})$/);
  return new Date(`${d}T${h ? pad(+h[1]) + ':' + h[2] : '00:00'}`).toISOString();
}
/* V3.04.89 — Marcos: só os que têm data; os outros viram botões "+ Nome". Intervalos só quando as duas datas existem. */
function pdMarcosHTML(p) {
  const tem = MILESTONES.filter(([k]) => p[k]), falta = MILESTONES.filter(([k]) => !p[k]);
  const ints = INTERVALS.map(([x, y, lab]) => [lab, daysBetween(p[x], p[y])]).filter(([, d]) => d !== null);
  const linha = ([k, lab], vazio) => `<div class="pd-ov-l pd-ms" data-ms="${k}" ${vazio ? 'hidden' : ''}><span class="k">${lab}</span><div class="row">${dataHoraHTML(p[k], `data-pd="ms" data-k="${k}"`, lab)}<button class="btn sm icon" data-x="ms-limpar" data-k="${k}" aria-label="Apagar marco" data-tip="Apagar este marco">${icon('x')}</button></div></div>`;
  return `<div class="panel pd-ov-marcos"><div class="panel-h"><h3>Marcos do projeto</h3></div><div class="panel-b">
    ${tem.map(m => linha(m, false)).join('')}${falta.map(m => linha(m, true)).join('')}
    ${falta.length ? `<div class="row pd-ms-add">${falta.map(([k, lab]) => `<button class="btn sm" data-x="ms-add" data-k="${k}">${icon('plus')} ${lab}</button>`).join('')}</div>` : ''}
    ${ints.length ? `<div class="pd-ms-int"><span class="lbl">Intervalos entre etapas</span>${ints.map(([lab, d]) => `<div class="pd-ov-l"><span class="k">${lab}</span><div class="num">${d} ${d === 1 ? 'dia' : 'dias'}</div></div>`).join('')}</div>` : ''}
  </div></div>`;
}

function pdTasks(p) {
  const tks = tasksOf(p.id);
  // Uma linha por tarefa: nome (largo, com "Depende de" embaixo), status, responsável, data e hora do prazo (com quanto falta).
  // ▶ e a seta das opções aparecem ao passar o mouse; a seta abre tipo, herdar, dependências, subtarefa, ajuste, excluir.
  const fila = typeof tkFila === 'function' ? tkFila(p.id) : {};
  const row = (t, isSub) => {
    if (!isSub && t.tipo === 'reuniao') {   // tarefa fixa de reuniões: sem prazo, sem status, fora do planejamento; só soma o tempo
      const ms = taskMs(t.id);
      return `<div class="tk tk-reuniao"><div class="tk-l">
        <div class="tk-nome"><span class="tk-nome-l"><span class="tk-grip tk-grip-fantasma" aria-hidden="true"><svg viewBox="0 0 8 12"><circle cx="2" cy="2" r="1.1"/></svg></span><span class="tk-subtg vazio" aria-hidden="true"></span><input class="tk-in n tk-reu-n" value="${esc(t.name)}" data-pd="tname" data-id="${t.id}" aria-label="Nome" style="--w:${Math.max(4, String(t.name).length + 1)}ch"><span class="tk-reu-ico" data-tip="Tarefa fixa de reuniões: todo registro de reunião deste projeto sem tarefa entra aqui sozinho. Sem prazo e fora do planejamento.">${icon('users')}</span></span></div>
        <span class="tk-resp"></span>
        <div class="tk-st"><span class="tk-reu-tag" data-tip="Não tem prazo nem entra no planejamento; só vai somando o tempo das reuniões">Fixa</span></div>
        <div class="tk-tempo"><span class="tk-t1"><b>${tkHHMM(ms / 60e3)}</b><i>Em Reunião</i></span></div>
        <div class="tk-prazo"><span class="tk-data"><span class="tk-dv faint" data-tip="Reuniões não têm prazo">sem prazo</span></span></div>
        <span class="tk-acoes"><button class="btn sm icon ghost" data-x="track-task" data-id="${t.id}" aria-label="Registrar reunião" data-tip="Começar a registrar uma reunião deste projeto">${PD_ICO.play}</button></span></div></div>`;
    }
    const liq = isSub ? db.where('tempo_time_entries', e => e.task_id === t.id).reduce((s, e) => s + entryMs(e), 0) + (typeof sbSubMs === 'function' ? sbSubMs(t.id) : 0) : taskMs(t.id);
    const bruto = db.where('tempo_time_entries', e => (isSub ? e.task_id === t.id : (e.task_id === t.id || subtasksOf(t.id).some(x => x.id === e.task_id)))).reduce((s, e) => s + entryBrutoMs(e), 0);
    const est = estimadoDaTarefa(t); const aberto = TK_ABERTAS.has(t.id); const concluida = statusCat(t.status_id) === 'done';
    const cancelada = statusCat(t.status_id) === 'cancelled';   // V3.04.83: esmaecida, com um x pequeno no check
    const deps = (Array.isArray(t.depends_on) ? t.depends_on : []).map(d => db.get('tempo_tasks', d)?.name).filter(Boolean);
    const rel = tkPrazoRel(t);
    const fimPlan = fila[t.id]?.fim;
    const estimativa = !t.deadline && fimPlan ? pdDataHora(ymd(fimPlan), planoHora(fimPlan.getHours() + fimPlan.getMinutes() / 60)) : '';
    const rec = !concluida && souEu(t.owner) && openEntries().some(e => e.state === 'running' && e.task_id === t.id);   // V3.04.74: tarefa sendo registrada agora
    const sugMs = !isSub && typeof subSugTotal === 'function' && subtasksOf(t.id).length ? subSugTotal(t) : 0;
    return `<div class="tk ${isSub ? 'sub' : ''}${aberto ? ' aberta' : ''}${concluida ? ' done' : ''}${cancelada ? ' canc' : ''}${rec ? ' rec' : ''}${souEu(t.owner) ? '' : ' outro'}"${souEu(t.owner) ? '' : ` data-tip="${esc('Tarefa de outra pessoa\nResponsável: ' + (t.owner || '—'))}"`}>
    <div class="tk-l">
      <button type="button" class="tk-row-check" data-x="tk-toggle-done" data-id="${t.id}" aria-label="${concluida ? 'Reabrir tarefa' : 'Marcar tarefa como concluída'}" data-tip="${concluida ? 'Reabrir tarefa' : cancelada ? 'Tarefa cancelada\nClique para marcar como concluída' : rec ? 'Registrando agora\nClique para marcar como concluída' : 'Marcar como concluída'}">${concluida ? PD_ICO.tick : cancelada ? '<svg class="tk-canc-x" viewBox="0 0 10 10" aria-hidden="true"><path d="M2.5 2.5l5 5M7.5 2.5l-5 5"/></svg>' : rec ? PD_ICO.recCk : ''}</button>
      <div class="tk-nome"><span class="tk-nome-l">${!isSub ? `<span class="tk-grip tk-grip-fantasma" aria-hidden="true"><svg viewBox="0 0 8 12"><circle cx="2" cy="2" r="1.1"/></svg></span>` : ''}<input class="tk-in n" value="${esc(t.name)}" data-pd="tname" data-id="${t.id}" aria-label="Nome"${liq || est ? ` data-tip="${esc(`Líquido ${fmtDur(liq)} · bruto ${fmtDur(bruto)}${est ? ' · estimado ' + fmtH(est * 36e5) : ''}`)}"` : ''}>${!isSub && subtasksOf(t.id).length ? (() => { const f = tkSubFechada(t.id), n = subtasksOf(t.id).length; return `<button type="button" class="tk-subtg${f ? ' fechada' : ''}" data-x="tk-subtg" data-id="${t.id}" aria-expanded="${!f}" aria-label="${f ? 'Mostrar' : 'Esconder'} as subtarefas" data-tip="${f ? `Mostrar as ${n} subtarefas` : `Esconder as ${n} subtarefas`}">${icon(f ? 'chevD' : 'chevU')}${f ? `<span class="tk-subn">${n}</span>` : ''}</button>`; })() : ''}${!isSub ? `<button type="button" class="tk-aj-linha" data-x="add-adjust" data-id="${t.id}" data-tip="${esc(`Criar o próximo ajuste deste trabalho: “${ajusteProximoNome(t)}”`)}">+ Ajuste</button>` : ''}</span>${deps.length ? `<span class="tk-dep">(Depende de ${deps.length > 1 ? deps.length + ' tarefas' : esc(deps[0])})</span>` : ''}</div>
      <input class="tk-in tk-resp" value="${esc(t.owner || '')}" placeholder="—" data-pd="owner" data-id="${t.id}" aria-label="Responsável">
      <div class="tk-st">${isSub ? '' : comboBtn('work', t.status_id, 'task-status', t.id, { curto: true, ent: { task: t } })}</div>
      ${isSub ? `<div class="tk-tempo sub-t">${liq >= 6e4 ? `<b data-tip="Tempo trabalhado na subtarefa">${fmtDur(liq)}</b>` : ''}</div>` : tkTempoHTML(t, liq, fila)}
      ${isSub && !concluida ? '<div class="tk-prazo"></div>' : tkPrazoHTML(t, concluida, estimativa, fila[t.id], rel)}
      <span class="tk-acoes"><button class="btn sm icon ghost${!isSub && sugMs ? ' tem-sug' : ''}" data-x="tk-abrir" data-id="${t.id}"${!(!isSub && sugMs) ? ` data-tip="${aberto ? 'Fechar os detalhes' : 'Abrir os detalhes: nome, prazo, subtarefas, histórico e apagar'}"` : ''} aria-label="${aberto ? 'Fechar os detalhes' : 'Abrir os detalhes'}" aria-expanded="${aberto}"${!isSub && sugMs ? ` data-tip="${esc(`Sugestão por programa
${fmtDur(sugMs)} para as subtarefas. Abra para aceitar.`)}"` : ''}>${aberto ? PD_ICO.cu : PD_ICO.cd}</button>${souEu(t.owner) ? (rec ? `<button type="button" class="btn sm icon ghost tk-stop" data-x="tk-stop" data-id="${t.id}" aria-label="Encerrar o registro" data-tip="Encerrar o registro desta tarefa">${PD_ICO.stop}</button>` : `<button class="btn sm icon ghost" data-x="track-task" data-id="${t.id}" aria-label="Registrar tempo" data-tip="Começar a registrar o tempo desta tarefa">${PD_ICO.play}</button>`) : ''}${isSub ? `<button type="button" class="btn sm icon ghost tk-sub-del" data-x="del-task" data-id="${t.id}" aria-label="Excluir subtarefa" data-tip="Excluir esta subtarefa">${icon('trash')}</button>` : ''}</span>
    </div>
    ${aberto ? (isSub ? `<div class="tk-mais-p"><div class="tk-op-grupos">
      <div class="tk-op"><span class="tk-op-l">Status</span><label class="check small tk-op-c" data-tip="Ligado: mudar o status do projeto muda o desta tarefa também. Desligado: a tarefa tem o status dela e não acompanha o projeto"><input type="checkbox" data-x-chk="tk-herda" data-id="${t.id}" ${t.status_inherited !== false ? 'checked' : ''}> Segue o projeto</label>
        <span class="tk-op-l tk-op-l2">Responsável</span><input class="tk-in tk-op-resp" value="${esc(t.owner || '')}" placeholder="Você" data-pd="owner" data-id="${t.id}" aria-label="Responsável (vazio = você; outra pessoa deixa a linha cinza)"></div>
      ${!isSub ? `<div class="tk-op"><span class="tk-op-l">Tipo de trabalho</span><span class="tk-op-c">${comboBtn('wt', t.work_type_id, 'task-wt', t.id)}</span></div>` : ''}
      ${!isSub ? `<div class="tk-op tk-op-dep"><span class="tk-op-l">Depende de</span><span class="tk-op-c">${depsHTML(t)}</span></div>` : ''}
      ${isSub && typeof subProgsHTML === 'function' ? subProgsHTML(t) : ''}
      </div>${!isSub && typeof subSugestoesHTML === 'function' ? subSugestoesHTML(t) : ''}<hr class="tk-op-div">
      <div class="tk-op-acoes">
        ${!isSub ? `<button class="btn sm ${t.sem_pressa ? 'on' : ''}" data-x="tk-sempressa" data-id="${t.id}" data-tip="${t.sem_pressa ? 'Sem pressa (ligado): vai depois de todas as outras tarefas no planejamento e anda conforme entram novas. Se tiver entrega, volta ao normal 2 dias úteis antes. Clique para desligar' : 'Sem pressa: a tarefa vai depois de todas as outras no planejamento e anda conforme entram novas; com entrega, volta ao normal 2 dias úteis antes para não passar do prazo'}">${t.sem_pressa ? '✓ ' : ''}Sem pressa</button>` : ''}
        <span class="tk-op-meio">${!isSub ? `<button class="btn sm" data-x="add-sub" data-id="${t.id}" data-tip="Criar uma subtarefa dentro desta">${icon('plus')} Subtarefa</button>` : ''}
        ${!isSub ? `<button class="btn sm" data-x="add-adjust" data-id="${t.id}" data-tip="${esc(`Criar o próximo ajuste deste trabalho: “${ajusteProximoNome(t)}”`)}">${icon('plus')} Ajuste</button>` : ''}
        </span><button class="btn sm icon ghost tk-op-del" data-x="del-task" data-id="${t.id}" aria-label="Excluir" data-tip="Excluir esta tarefa">${icon('trash')}</button>
      </div>
    </div>` : tkDetHTML(t, fila)) : ''}
  </div>`;
  };
  /* Entrega (deadline): fechada (preta) quando todas as tarefas dela estão concluídas; aberta (roxa) enquanto falta. */
  const entDas = projEntregaDasTarefas(p.id);
  // V3.04.83: tudo o que está acima de cada entrega, até a anterior (inclusive "fora do deadline"), é o que o chevron dela fecha
  const acimaDe = {}; { let pend = []; projSequencia(p.id).forEach(x => { if (x.tipo === 'tarefa') { if (!ehReuniaoTk(x.t)) pend.push(x.t.id); } else { pend.forEach(id => { acimaDe[id] = x.e.id; }); pend = []; } }); }
  const entHTML = (e) => {
    const todas = tks.filter(t => entDas[t.id] && entDas[t.id].id === e.id);
    const grupo = todas.filter(t => statusCat(t.status_id) !== 'cancelled');
    // V3.04.83 (Tulio): entrega com todas as tarefas canceladas também conta como entregue
    const fechada = todas.length > 0 && grupo.every(t => statusCat(t.status_id) === 'done');
    const dobrada = tkEntDobrada(e.id); const nDobra = Object.values(acimaDe).filter(x => x === e.id).length;
    let linha1, quando = ['', '']; const aberta = TK_ABERTAS.has(e.id);
    if (fechada) {
      const fins = grupo.flatMap(t => db.where('tempo_time_entries', x => x.task_id === t.id || subtasksOf(t.id).some(sb => sb.id === x.task_id))).map(x => entryEnd(x)).filter(Boolean).sort();
      const fim = fins.length ? new Date(fins[fins.length - 1]) : null;
      const fimC = (grupo.length ? grupo : todas).map(t => tkConcluidaEm(t)).filter(Boolean).sort((x, y) => x - y).pop() || fim;
      quando = fimC ? [tkDataCurta(ymd(fimC)), horaTxt(planoHora(fimC.getHours() + fimC.getMinutes() / 60))] : ['', ''];
      linha1 = `<b>Entregue em</b><span>${fimC ? tkDHora(fimC) : '—'}</span>`;
    } else {
      const fins = grupo.map(t => fila[t.id]?.fim).filter(Boolean).sort((x, y) => x - y);
      const fim = fins.length ? fins[fins.length - 1] : null;
      quando = fim ? [tkDataCurta(ymd(fim)), horaTxt(planoHora(fim.getHours() + fim.getMinutes() / 60))] : ['', ''];
      linha1 = `<b>Prevista para</b><span>${fim ? pdDataHora(ymd(fim), planoHora(fim.getHours() + fim.getMinutes() / 60)) : '—'}</span>`;
    }
    return `<div class="tk-entrega${fechada ? ' fechada' : ''}${dobrada ? ' dobrada' : ''}" data-ent="${e.id}"><span class="tk-ent-chk"${fechada ? ` data-tip="${grupo.length ? 'Todas as tarefas desta entrega estão concluídas' : 'Todas as tarefas desta entrega foram canceladas'}"` : ''}>${fechada ? PD_ICO.tick : ''}</span>
    <input class="tk-ent-nome" value="${esc(e.nome || '')}" placeholder="ENTREGA" data-ent-f="nome" aria-label="Nome da entrega">
    <span class="tk-ent-i1" data-tip="${fechada ? 'Quando a última tarefa desta entrega terminou' : 'Quando a entrega fica pronta pelo planejamento'}">${linha1}</span>
    <span class="tk-ent-i2"><b>Deadline</b><span class="tk-ent-dv"><label class="tk-ent-v" data-tip="Data do deadline. Clique para mudar"><span>${e.dia ? pdDataHora(e.dia, '') : 'data'}</span><input type="date" value="${e.dia || ''}" data-ent-f="dia" aria-label="Data da entrega"></label><span class="tk-ent-as"> às </span><label class="tk-ent-v" data-tip="Hora do deadline. Digite 18h, 18:30…"><input class="tk-hin ent" data-ent-f="hora" value="${horaTxt(e.hora || '19:00')}" placeholder="19h" aria-label="Hora da entrega (digite 18h, 18:30…)" autocomplete="off"></label></span></span>
    <span class="tk-ent-cs">${nDobra ? `<button type="button" class="btn icon tk-ent-dobra${dobrada ? ' on' : ''}" data-x="tk-ent-dobra" data-id="${e.id}" aria-expanded="${!dobrada}" aria-label="${dobrada ? 'Mostrar' : 'Esconder'} as tarefas desta entrega" data-tip="${dobrada ? `Mostrar as ${nDobra} tarefas desta entrega` : `Fechar as ${nDobra} tarefas desta entrega (as que estão acima dela, até a entrega anterior)`}"><svg viewBox="0 0 38 38" aria-hidden="true"><path d="${dobrada ? 'M13.3 13.3 19 19 24.7 13.3M13.3 19.3 19 25 24.7 19.3' : 'M13.3 18.7 19 13 24.7 18.7M13.3 24.7 19 19 24.7 24.7'}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>` : ''}${entregaBolinhasHTML(e, todas)}</span>
    <span class="tk-ent-bt"><button type="button" class="btn icon tk-ent-b1" data-x="tk-abrir" data-id="${e.id}" aria-label="${aberta ? 'Fechar os detalhes' : 'Abrir os detalhes'}" aria-expanded="${aberta}" data-tip="${aberta ? 'Fechar os detalhes do deadline' : 'Abrir os detalhes do deadline: nome, data, hora e entrega'}">${aberta ? PD_ICO.cu : PD_ICO.cd}</button><button type="button" class="btn icon tk-ent-b2" data-x="ent-del" data-id="${e.id}" aria-label="Apagar entrega" data-tip="Apagar esta entrega (as tarefas continuam)">${PD_ICO.x}</button></span></div>${aberta ? tkEntDetHTML(e, fechada, fechada ? 'Entregue em' : 'Prevista para', quando, grupo) : ''}`;
  };
  // esconder cancelados (24/11): caixinha ao lado de "Ver no Calendário"; vale para todos os projetos
  const semCanc = !!db.setting('tkEsconderCancelados', false);
  const nCanc = tks.filter(t => statusCat(t.status_id) === 'cancelled').length;
  const seq = projSequencia(p.id).filter(x => !(semCanc && x.tipo === 'tarefa' && statusCat(x.t.status_id) === 'cancelled'))
    .filter(x => !(x.tipo === 'tarefa' && acimaDe[x.t.id] && tkEntDobrada(acimaDe[x.t.id])));   // V3.04.83: entrega dobrada esconde as tarefas dela
  const barraAcoes = `<button type="button" class="btn pd-esc-canc${semCanc ? ' on' : ''}" data-x="esc-canc-tg" aria-pressed="${semCanc}" data-tip="${semCanc ? 'Mostrar de novo as tarefas canceladas' : 'Esconde as tarefas canceladas desta lista (vale para todos os projetos)'}">Esconder canceladas${nCanc ? ` (${nCanc})` : ''}</button>${!tks.some(t => t.tipo === 'reuniao') ? `<button class="btn sm ghost" data-x="tk-reuniao" data-id="${p.id}" data-tip="Cria a tarefa fixa “Reuniões”: sem prazo, fora do planejamento, só soma o tempo das reuniões. Reuniões sem tarefa deste projeto entram nela sozinhas">${icon('plus')} Tarefa de reuniões</button>` : ''}${typeof tkResolverBarraHTML === 'function' ? tkResolverBarraHTML(p.id) : ''}`;
  return `${barraAcoes.trim() ? `<div class="row pd-task-actions">${barraAcoes}</div>` : ''}
  <div class="panel tk-lista"><div class="panel-b tight">${tks.length ? seq.map(x => x.tipo === 'entrega' ? entHTML(x.e) : row(x.t) + (tkSubFechada(x.t.id) ? '' : subtasksOf(x.t.id).map(s => row(s, true)).join(''))).join('') : `<div class="empty small">Nenhuma tarefa. <button class="btn sm" data-x="video-flow" data-id="${p.id}">Criar fluxo de vídeo pré-montado</button></div>`}</div></div>
  <div class="panel tk-novas"><div class="panel-b tight"><form class="tk-nova" data-form="add-task"><button type="submit" class="tk-nova-i" aria-label="Adicionar tarefa" data-tip="Adicionar a tarefa">${PD_ICO.plus}</button><input class="tk-in grow" name="name" placeholder=" " aria-label="Nova tarefa" autocomplete="off"><span class="tk-nova-ph" aria-hidden="true"><span>Nova tarefa</span><span>(Enter para adicionar)</span></span>${novaTempoHTML(p.id)}</form>
  <form class="tk-nova" data-form="add-ent" data-pid="${p.id}"><button type="submit" class="tk-nova-i" aria-label="Adicionar deadline" data-tip="Adicionar o deadline">${PD_ICO.plus}</button><input class="tk-in grow" name="name" placeholder=" " aria-label="Nova entrega (deadline)" autocomplete="off"><span class="tk-nova-ph" aria-hidden="true"><span>Deadline</span><span>(Enter para adicionar)</span></span>${novaDataHoraHTML()}</form></div></div>`;
}
const TK_ABERTAS = new Set();
/* V3.04.83 (Tulio): entrega dobrada (chevron na barra do deadline) esconde as tarefas dela; fica salvo. */
const tkEntDobrada = (id) => ((db.setting('tkEntDobradas', []) || []).includes(id));
/* Subtarefas recolhidas por tarefa (setinha antes do nome); fica salvo. */
const tkSubFechada = (id) => ((db.setting('tkSubFechadas', []) || []).includes(id));
/* Quanto falta para o prazo da tarefa: "Hoje, em 03h21" / "Amanhã" / "2 dias" / "Atrasada 1 dia". */
function tkPrazoRel(t) {
  if (!t.deadline || ['done', 'cancelled'].includes(statusCat(t.status_id))) return null;
  if (prazoParado(t)) return { txt: db.get('tempo_status_options', statusParado(t.status_id) ? t.status_id : db.get('tempo_projects', t.project_id)?.status_id)?.name || 'Parado', c: '' };
  const hoje = ymd(new Date()); const n = Math.round((new Date(t.deadline + 'T12:00:00') - new Date(hoje + 'T12:00:00')) / 864e5);
  if (n < 0) return { txt: `Atrasada ${-n} dia${n < -1 ? 's' : ''}`, c: 'late' };
  if (n === 0) {
    if (!t.deadline_time) return { txt: 'Hoje', c: 'hoje' };
    const ms = new Date(t.deadline + 'T' + t.deadline_time + ':00') - Date.now(); const m = Math.round(Math.abs(ms) / 60e3);
    const hm = fmtH(m * 6e4);
    return ms >= 0 ? { txt: `Hoje, em ${hm}`, c: 'hoje' } : { txt: `Atrasada ${hm}`, c: 'late' };
  }
  if (n === 1) return { txt: 'Amanhã', c: 'amanha' };
  return { txt: `${n} dias`, c: '' };
}

function pdTime(p) {
  const es = db.where('tempo_time_entries', e => e.project_id === p.id).sort((a, b) => new Date(entryStart(b)) - new Date(entryStart(a)));
  const tot = es.reduce((s, e) => s + entryMs(e), 0);
  const actHtml = resumoEmbedHTML(es) + projectTaskChartHTML(p, es);
  const by = {}; es.forEach(e => { by[e.work_type_id || '_'] = (by[e.work_type_id || '_'] || 0) + entryMs(e); });
  return `${actHtml}<div class="kpis"><div class="kpi"><span class="k">Total líquido</span><span class="v">${fmtH(tot)}</span><span class="s">${es.length} sessão(ões)</span></div><div class="kpi"><span class="k">Bruto</span><span class="v">${fmtH(es.reduce((s, e) => s + entryBrutoMs(e), 0))}</span><span class="s">pausas ${fmtH(Math.max(0, es.reduce((s, e) => s + entryBrutoMs(e), 0) - tot))}</span></div><div class="kpi"><span class="k">Em revisões</span><span class="v">${fmtH(revisionMs(p.id))}</span><span class="s">${tot ? Math.round(revisionMs(p.id) / tot * 100) : 0}% do tempo</span></div></div>
  ${tot ? stdBarsHTML(Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, ms]) => { const w = db.get('tempo_work_types', k); return { key: w?.name || 'Sem tipo', label: w?.name || 'Sem tipo', v: ms, color: hexOf(w?.color || 'gray') }; }), fmtDur, tot) : ''}
  <div class="panel"><div class="panel-b tight">${es.length ? es.map(e => `<div class="entry" data-x="open-entry" data-id="${e.id}"><span class="when">${fmtDateShort(entryStart(e))} ${fmtTime(entryStart(e))}</span><div class="what"><div class="t">${esc(entryTitle(e))}${e.revision_id ? ' <span class="inh">revisão</span>' : ''}</div><div class="p">${esc(e.notes || '')}</div></div><span class="dur">${fmtDur(entryMs(e))}</span></div>`).join('') : '<div class="empty small">Nenhum tempo registrado.</div>'}</div></div>`;
}

function pdRevisions(p) {
  const rs = db.where('tempo_revisions', r => r.project_id === p.id).sort((a, b) => a.number - b.number);
  const inc = p.revisions_included ?? 0;
  return `<div class="row small muted">${inc} ajuste(s) incluído(s) no orçamento · ${rs.length} registrada(s) · ${fmtH(revisionMs(p.id))} gastas em ajustes</div>
  ${rs.map(r => { const ms = db.where('tempo_time_entries', e => entryRevisionId(e) === r.id).reduce((s, e) => s + entryMs(e), 0); return `<div class="panel"><div class="panel-h"><h3>Ajuste ${r.number}</h3>${r.number > inc && !ajustesLivres(p) ? '<span class="tag c-orange">extra</span>' : ''}${r.resent_at ? `<span class="tag c-green">reenviada ${fmtDate(r.resent_at)}</span>` : '<span class="tag c-yellow">em ajuste</span>'}<span class="grow"></span><span class="mono small">${fmtDur(ms)}</span></div>
    <div class="panel-b stack" style="gap:8px"><div>${esc(r.description)}</div><div class="small muted">Pedido em ${fmtDateTime(r.requested_at)}${r.requested_by ? ' por ' + esc(r.requested_by) : ''}</div>
    ${ajMotivoHTML(r)}
    ${(() => { const tks = db.where('tempo_tasks', x => x.revision_id === r.id); return tks.length ? `<div class="small muted">${tks.length > 1 ? 'Tarefas' : 'Tarefa'} na gaveta:</div>` + tks.map(tk => `<div class="small muted">• <b>${esc(tk.name)}</b> · ${esc(statusName(tk.status_id))}${tk.deadline ? ' · prazo ' + fmtDate(tk.deadline) : ''}</div>`).join('') : ''; })()}
    <div class="row">${r.resent_at ? '' : `<button class="btn sm" data-x="rev-resent" data-id="${r.id}">Marcar reenvio agora</button>`}<button class="btn sm" data-x="rev-track" data-id="${r.id}">${icon('play')} Registrar tempo neste ajuste</button><button class="btn sm ghost danger" data-x="rev-del" data-tip="Excluir revisão" data-id="${r.id}">${icon('trash')}</button></div></div></div>`; }).join('')}
  <form class="panel" data-form="add-rev"><div class="panel-h"><h3>Novo pedido de ajuste</h3></div><div class="panel-b stack">
    <div class="field"><label for="rv-desc">O que foi pedido *</label><textarea id="rv-desc" class="input" name="description" required></textarea></div>
    <div class="field"><label for="rv-tk">Tarefa que será ajustada</label><select id="rv-tk" class="input" name="task_id"><option value="">Nenhuma (ajuste geral)</option>${tasksOf(p.id).filter(x => !x.parent_id && !ADJUST_RE.test(x.name)).map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select></div>
    <div class="grid2"><div class="field"><label for="rv-by">Quem pediu</label><input id="rv-by" class="input" name="requested_by"></div><div class="field"><span class="lbl">Data do pedido</span>${dataHoraHTML(nowISO(), 'data-rv-at', 'Data do pedido')}</div></div>
    <div><button class="btn primary">${icon('plus')} Registrar ajuste ${rs.length + 1}</button></div></div></form>`;
}

/* Projeto não cobrado (pessoal, por conta própria): quanto teria custado pela hora de trabalho.
   Guardado em projNaoCobrado { pid: { on, rate } }; a hora padrão é a do orçamento (precoBase), e mudar aqui vale só para o projeto. */
const pdNcDe = (p) => { const m = (db.setting('projNaoCobrado', {}) || {})[p.id]; const pessoal = /pessoal/i.test(agencyOf(p)?.name || '') || /pessoal/i.test(clientOf(p)?.name || ''); return { on: m ? !!m.on : pessoal, rate: m && Number(m.rate) > 0 ? Number(m.rate) : null }; };
const pdNcPadrao = () => (typeof precoBase === 'function' ? Number(precoBase().hora) || 0 : 0);
function pdNaoCobradoHTML(p) {
  // conta pelo bruto sem o ócio: trabalho + distração (WhatsApp etc. durante o trabalho); parado, tela bloqueada e Mac dormindo ficam fora
  const nc = pdNcDe(p); const ents = db.where('tempo_time_entries', e => e.project_id === p.id && e.state === 'done');
  const pr = typeof prodOfEntries === 'function' ? prodOfEntries(ents) : null;
  const m0 = (db.setting('projNaoCobrado', {}) || {})[p.id] || {}; const comPausa = m0.pausa !== false, comOcio = m0.ocio === true;
  const ms = pr && pr.base ? pr.prod + (comPausa ? pr.dist : 0) + (comOcio ? pr.ocio : 0) : projectMs(p.id); const rate = nc.rate ?? pdNcPadrao(); const h = ms / 36e5;
  const box = nc.on ? `<div class="panel"><div class="panel-h"><h3>Quanto teria custado</h3><span class="small muted">${pr && pr.base ? [`${fmtH(pr.prod)} de trabalho`, comPausa ? `${fmtH(pr.dist)} de pausa/distração` : '', comOcio ? `${fmtH(pr.ocio)} de ócio` : ''].filter(Boolean).join(' + ') : `${fmtH(ms)} trabalhadas`}</span></div><div class="panel-b">
      <div class="row" style="gap:16px;align-items:flex-end;flex-wrap:wrap">
        <div class="field" style="max-width:230px;margin:0"><label for="pd-ncrate">Valor da hora</label><div class="row" style="gap:4px;flex-wrap:nowrap"><input id="pd-ncrate" class="input mono" type="number" step="1" min="0" value="${rate || ''}" data-x-nc="rate">${typeof vhBotaoHTML === 'function' ? vhBotaoHTML('pd-ncrate') : ''}</div><span class="hint">${nc.rate ? `só neste projeto · padrão ${fmtMoney(pdNcPadrao())}` : 'o padrão dos orçamentos (mude aqui só para este projeto)'}</span></div>
        <div class="kpi" style="flex:1;min-width:220px"><span class="k">Se fosse cobrado</span><span class="v">${fmtMoney0(h * rate)}</span><span class="s">${fmtH(ms)} × ${fmtMoney(rate)}/h</span></div>
      </div>
      ${pr && pr.base ? `<div class="row" style="gap:16px;margin-top:10px;flex-wrap:wrap"><label class="check small" data-tip="Pausas de WhatsApp, Telegram e Instagram no meio do trabalho"><input type="checkbox" data-x="pd-ncpausa" ${comPausa ? 'checked' : ''}> Considerar pausa (distração)</label><label class="check small" data-tip="Parado, tela bloqueada, Mac dormindo ou pausa manual"><input type="checkbox" data-x="pd-ncocio" ${comOcio ? 'checked' : ''}> Considerar ócio</label></div>` : ''}
      ${nc.rate ? `<button type="button" class="btn sm ghost" data-x="pd-ncpadrao" style="margin-top:8px">Voltar à hora padrão</button>` : ''}</div></div>` : '';
  return `<label class="check small" style="margin-bottom:10px"><input type="checkbox" data-x="pd-naocob" ${nc.on ? 'checked' : ''}> Não cobrado <span class="faint">(projeto pessoal ou por conta própria)</span></label>${box}`;
}
function pdFinance(p) {
  const pays = paymentsOf(p.id); const rem = remainingOf(p);
  return `${pdNaoCobradoHTML(p)}<div class="kpis"><div class="kpi"><span class="k">Orçamento</span><span class="v">${fmtMoney(p.budget) || '—'}</span></div><div class="kpi"><span class="k">Valor pago</span><span class="v">${fmtMoney0(paidOf(p))}</span><span class="s">${pays.length} pagamento(s)</span></div><div class="kpi"><span class="k">Valor restante</span><span class="v">${rem === null ? '—' : fmtMoney0(rem)}</span><span class="s">${p.remaining_override !== null && p.remaining_override !== undefined && p.remaining_override !== '' ? 'definido manualmente' : 'orçamento − pago'}</span></div></div>
  <div class="grid2">
    <div class="field"><label for="pd-bud">Orçamento</label><input id="pd-bud" class="input mono" ${moneyAttrs(p.budget)} data-pd="budget"></div>
    <div class="field"><label for="pd-rem">Valor restante manual</label><input id="pd-rem" class="input mono" ${moneyAttrs(p.remaining_override)} placeholder="Automático" data-pd="remaining"><span class="hint">Use quando houver acordo diferente (ex.: valor líquido). Vazio = automático.</span></div>
    <div class="field"><span class="lbl">Status do pagamento</span><div>${comboBtn('payment', p.payment_status_id, 'proj-pay', p.id)}</div><span class="hint">Independente do status do trabalho.</span></div>
    <div class="field"><span class="lbl">Nota fiscal emitida em</span>${dataHoraHTML(p.invoice_at, 'data-pd="ms" data-k="invoice_at"', 'Nota fiscal emitida em')}</div>
  </div>
  ${previsoesProjetoHTML(p)}
  <div class="panel"><div class="panel-h"><h3>Pagamentos recebidos</h3></div><div class="panel-b tight">
    ${pays.length ? `<table class="grid static compact"><thead><tr><th>Data</th><th class="money">Valor</th><th>Nota</th><th>Observação</th><th></th></tr></thead><tbody>${pays.map(x => `<tr><td>${fmtDate(x.date)}</td><td class="money">${fmtMoney(x.amount)}</td><td>${typeof nfsDoPagamento === 'function' ? nfChips(nfsDoPagamento(x.id), { label: true }) : ''}</td><td class="muted">${esc(x.note)}</td><td class="right"><button class="btn sm icon ghost" data-x="pay-del" data-id="${x.id}" aria-label="Excluir pagamento">${icon('trash')}</button></td></tr>`).join('')}</tbody></table>` : '<div class="empty small">Nenhum pagamento registrado.</div>'}
  </div></div>
  <form class="row" data-form="add-pay"><input class="input mono" style="max-width:170px" name="amount" ${moneyAttrs(null)} placeholder="R$ 0,00" aria-label="Valor"><input type="date" class="input" name="date" value="${ymd(new Date())}" aria-label="Data"><input class="input grow" name="note" placeholder="Observação (parcela, PIX…)" aria-label="Observação"><button class="btn primary">${icon('plus')} Registrar pagamento</button></form>
  <label class="check small"><input type="checkbox" id="pd-autopay" checked> Ao registrar, atualizar o status para Pago / Pago Parcial conforme o saldo</label>`;
}

function pdHistory(p) {
  const h = historyOf(p.id);
  return h.length ? `<div class="timeline">${h.map(x => `<div class="tl"><span class="w">${fmtDateTime(x.at)}</span><span class="b"></span><span>${esc(x.description)}</span></div>`).join('')}</div>` : '<div class="empty small">Sem eventos.</div>';
}

function bindProjectDrawer(ly, id, st) {
  if (ly.bound) return; ly.bound = true;
  const p = () => db.get('tempo_projects', id);
  const quiet = (patch) => { db.update('tempo_projects', id, patch, true); render(); };
  const ids = () => db.where('tempo_time_entries', e => e.project_id === id && e.state === 'done').map(e => e.id);
  bindResumoClicks(ly.box, ids, { refresh: () => ly.refresh(), reabrir: () => ly.refresh(), selfProject: id });
  let pdAreaRange = null;
  const pdAreaEd = () => ly.box.querySelector('[data-pd-area-editor]');
  const pdAreaEstilo = (r) => { let n = r && r.startContainer; if (n && n.nodeType === 3) n = n.parentElement; const ed = pdAreaEd(); if (!n || !ed || !ed.contains(n)) return 'p'; if (n.closest('h2')) return 'h2'; if (n.closest('h3')) return 'h3'; if (n.closest('[data-pd-light]')) return 'light'; return 'p'; };
  const pdAreaSync = () => { /* guarda a seleção atual e mostra o estilo do trecho no menu */
    const ed = pdAreaEd(), sel = window.getSelection();
    if (ed && sel?.rangeCount && ed.contains(sel.anchorNode) && ed.contains(sel.focusNode)) pdAreaRange = sel.getRangeAt(0).cloneRange();
    const k = pdAreaEstilo(pdAreaRange), lab = ly.box.querySelector('[data-pd-area-style-label]'), ic = ly.box.querySelector('[data-pd-area-style-ic]');
    if (lab) lab.textContent = { p: 'Texto', h2: 'Título', h3: 'Subtítulo', light: 'Leve' }[k];
    if (ic) ic.innerHTML = PD_AREA_ICO[k];
    ly.box.querySelectorAll('[data-x="proj-area-style"]').forEach(i => i.classList.toggle('on', i.dataset.style === k));
  };
  const pdAreaFechaMenu = () => { const l = ly.box.querySelector('[data-pd-area-menu-list]'); if (l) l.hidden = true; ly.box.querySelector('[data-x="proj-area-style-toggle"]')?.setAttribute('aria-expanded', 'false'); };
  /* o texto de exemplo some assim que algo é digitado (no título ou no texto) */
  ly.box.addEventListener('input', (e) => {
    const ed = e.target.closest?.('[data-pd-area-editor]'); if (!ed) return;
    if (!ed.textContent.trim() && !ed.querySelector('li, a')) ed.innerHTML = ''; /* vazio de verdade: o exemplo volta a aparecer */
    st.areaDraft = { title: '', html: pdAreaSafeHtml(ed.innerHTML) };
    // V3.04.83 (Tulio): salva sozinha enquanto escreve (sem botão "Salvar conteúdo")
    clearTimeout(st.areaT); const av = ly.box.querySelector('[data-pd-area-auto]'); if (av) av.textContent = 'Salvando…';
    st.areaT = setTimeout(() => pdAreaAutoSalva(), 700);
  });
  const pdAreaAutoSalva = () => {
    clearTimeout(st.areaT); if (!st.areaDraft) return;
    const areas = { ...(db.setting('projAreas', {}) || {}) }; const atual = areas[id] || {};
    if ((atual.html || '') !== st.areaDraft.html || atual.title) { areas[id] = { title: '', html: st.areaDraft.html, updated_at: nowISO() }; db.setSetting('projAreas', areas); }
    const av = ly.box.querySelector('[data-pd-area-auto]'); if (av) av.textContent = 'Salvo';
  };
  ly.box.addEventListener('focusout', (e) => { if (e.target.closest?.('[data-pd-area-editor]') && st.areaDraft) pdAreaAutoSalva(); });
  /* colar: sempre sem formatação (sem fundo cinza nem fontes de onde veio), já organizado em linhas, listas e links */
  ly.box.addEventListener('paste', (e) => {
    const ed = e.target.closest?.('[data-pd-area-editor]'); if (!ed) return;
    e.preventDefault();
    const txt = e.clipboardData?.getData('text/plain') || '';
    document.execCommand('defaultParagraphSeparator', false, 'p');
    document.execCommand('insertHTML', false, pdAreaTextoParaHtml(txt));
    pdAreaNormaliza(ed);
    ed.dispatchEvent(new Event('input', { bubbles: true }));
  });
  ly.box.addEventListener('focusin', (e) => { if (e.target.closest?.('[data-pd-area-editor]')) document.execCommand('defaultParagraphSeparator', false, 'p'); });
  ly.box.addEventListener('keyup', (e) => { if (e.target.closest?.('[data-pd-area-editor]')) pdAreaSync(); });
  ly.box.addEventListener('mouseup', (e) => { if (e.target.closest?.('[data-pd-area-editor]')) setTimeout(pdAreaSync, 0); });
  ly.box.addEventListener('click', (e) => {
    /* link dentro do editor: clique abre; Shift+clique deixa editar o texto do link */
    const a = e.target.closest?.('[data-pd-area-editor] a, .pd-area-view a');
    if (a && !e.shiftKey) {
      e.preventDefault(); e.stopPropagation();
      const h = pdAreaLinkHref(a.getAttribute('href'));
      if (h && typeof isMacApp === 'function' && isMacApp()) { try { window.webkit.messageHandlers.tempo.postMessage({ type: 'open', url: h }); return; } catch (err) { /* cai no navegador */ } }
      if (h) { const t = document.createElement('a'); t.href = h; t.target = '_blank'; t.rel = 'noopener noreferrer'; t.style.display = 'none'; document.body.appendChild(t); t.click(); t.remove(); }
      return;
    }
    if (!e.target.closest?.('[data-pd-area-menu]')) pdAreaFechaMenu();
  });
  ly.box.addEventListener('mousedown', (e) => {
    const control = e.target.closest('[data-x="proj-area-link"],[data-x="proj-area-format"],[data-x="proj-area-style-toggle"],[data-x="proj-area-style"],[data-x="proj-area-link-apply"],[data-x="proj-area-link-close"]');
    if (!control) return;
    const editor = ly.box.querySelector('[data-pd-area-editor]');
    const sel = window.getSelection();
    if (editor && sel?.rangeCount && editor.contains(sel.anchorNode) && editor.contains(sel.focusNode)) pdAreaRange = sel.getRangeAt(0).cloneRange();
    e.preventDefault();
  });
  ly.box.addEventListener('click', async (e) => {
    const tb = e.target.closest('[data-tab]'); if (tb) { if (tb.dataset.tab === st.tab) return; const abas = [...tb.parentNode.querySelectorAll('[data-tab]')].map(x => x.dataset.tab), frente = abas.indexOf(tb.dataset.tab) > abas.indexOf(st.tab), troca = () => { st.tab = tb.dataset.tab; ly.refresh(); }; if (typeof anTrocaAba === 'function') anTrocaAba(ly.box, frente, troca); else troca(); return; }
    const b = e.target.closest('[data-x]'); if (!b) return;
    const x = b.dataset.x, bid = b.dataset.id;
    if (x === 'tk-toggle-done') {
      const t = db.get('tempo_tasks', bid); if (!t) return;
      const next = statusByCat('work', statusCat(t.status_id) === 'done' ? 'todo' : 'done');
      if (!next) return;
      setTaskStatus(t, next.id); toast(statusCat(next.id) === 'done' ? 'Tarefa concluída' : 'Tarefa reaberta'); return;
    }
    if (x === 'proj-area-edit') { st.areaEdit = b.dataset.loc || st.tab; st.areaDraft = null; ly.refresh(); return; }
    if (x === 'proj-area-cancel') { if (st.areaDraft) pdAreaAutoSalva(); st.areaEdit = null; st.areaDraft = null; ly.refresh(); return; }
    if (x === 'proj-area-save') {
      const title = '';
      const editor = ly.box.querySelector('[data-pd-area-editor]');
      const html = pdAreaSafeHtml(editor?.innerHTML || '');
      const areas = { ...(db.setting('projAreas', {}) || {}) };
      areas[id] = { title, html, updated_at: nowISO() };
      db.setSetting('projAreas', areas); st.areaEdit = null; st.areaDraft = null; ly.refresh(); toast('Observações salvas no projeto'); return;
    }
    if (x === 'proj-area-link') {
      const pop = ly.box.querySelector('[data-pd-area-link-pop]');
      const input = pop?.querySelector('[data-pd-area-link-input]');
      const editor = ly.box.querySelector('[data-pd-area-editor]');
      if (!pop || !input || !editor) return;
      /* V3.03.53: o campo ficava longe porque a gaveta tem transform (position:fixed se perde). Agora ele é posicionado dentro da barra de formatação, logo abaixo dela. */
      const tb = pop.parentElement.getBoundingClientRect(); const rect = pdAreaRange && !pdAreaRange.collapsed ? pdAreaRange.getBoundingClientRect() : b.getBoundingClientRect();
      const width = Math.min(820, tb.width);
      pop.style.left = `${Math.max(0, Math.min(rect.left - tb.left, tb.width - width))}px`;
      pop.style.top = `${tb.height + 6}px`;
      pop.hidden = false; input.value = ''; requestAnimationFrame(() => input.focus()); return;
    }
    if (x === 'proj-area-link-close') { const pop = b.closest('[data-pd-area-link-pop]'); if (pop) pop.hidden = true; return; }
    if (x === 'proj-area-link-apply') {
      const pop = b.closest('[data-pd-area-link-pop]');
      const input = pop?.querySelector('[data-pd-area-link-input]');
      const editor = ly.box.querySelector('[data-pd-area-editor]');
      const raw = input?.value.trim() || '', href = pdAreaLinkHref(raw);
      if (!href) { toast('Digite um endereço começando com http://, https:// ou mailto:'); input?.focus(); return; }
      const sel = window.getSelection(); if (!editor || !sel) return;
      editor.focus(); sel.removeAllRanges();
      let range = pdAreaRange;
      if (!range || !editor.contains(range.commonAncestorContainer)) { range = document.createRange(); range.selectNodeContents(editor); range.collapse(false); }
      sel.addRange(range);
      const a = document.createElement('a'); a.setAttribute('href', href); a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noopener noreferrer');
      if (range.collapsed) a.textContent = raw; else a.appendChild(range.extractContents());
      range.insertNode(a);
      const after = document.createRange(); after.setStartAfter(a); after.collapse(true); sel.removeAllRanges(); sel.addRange(after); pdAreaRange = after.cloneRange();
      pop.hidden = true; editor.dispatchEvent(new Event('input', { bubbles: true })); return; /* V3.04.29: guarda o link no rascunho (antes, qualquer atualização da gaveta apagava o link) */
    }
    if (x === 'proj-area-style-toggle') { const l = ly.box.querySelector('[data-pd-area-menu-list]'); if (!l) return; const abrir = l.hidden; pdAreaFechaMenu(); if (abrir) { pdAreaSync(); l.hidden = false; b.setAttribute('aria-expanded', 'true'); } return; }
    if (x === 'proj-area-style') { const editor = pdAreaEd(); if (!editor) return; pdAreaFechaMenu(); pdAreaFormat(editor, pdAreaRange, b.dataset.style); pdAreaSync(); editor.dispatchEvent(new Event('input', { bubbles: true })); return; }
    if (x === 'proj-area-format') {
      const editor = pdAreaEd(); if (!editor) return;
      pdAreaFormat(editor, pdAreaRange, b.dataset.format); pdAreaSync(); editor.dispatchEvent(new Event('input', { bubbles: true })); return;
    }
    if (typeof jobPastaClique === 'function' && jobPastaClique(x, id)) return;
    if (typeof lcClique === 'function' && lcClique(x, id)) return;
    if (x === 'track') { const pr = p(); const c = clientOf(pr); openStartModal({ agency_id: c?.agency_id || '__none', client_id: pr.client_id, project_id: pr.id }); }
    if (x === 'tk-stop') { ACTIONS['ts-stop'](); return; }
    if (x === 'track-task') { const t = db.get('tempo_tasks', bid); const pr = p(); const c = clientOf(pr); openStartModal({ agency_id: c?.agency_id || '__none', client_id: pr.client_id, project_id: pr.id, task_id: t.parent_id || t.id, sub_id: t.parent_id ? t.id : '' }); }
    if (x === 'open-party') return openParty(b.dataset.kind, bid);
    if (x === 'edit-project') openProjectForm(id);
    if (x === 'archive') { const pr = p(); db.update('tempo_projects', id, { archived: !pr.archived }); logEvent('project', id, 'archive', pr.archived ? 'Arquivado' : 'Desarquivado'); toast(pr.archived ? 'Projeto arquivado' : 'Projeto desarquivado'); }
    if (x === 'del-project') {
      const n = db.where('tempo_time_entries', e => e.project_id === id).length;
      if (!await confirmBox({ title: 'Excluir projeto?', body: `Remove o projeto, suas tarefas, ajustes, pagamentos e <b>${n} sessão(ões) de tempo</b>. Para só tirar da lista, use Arquivar.`, ok: 'Excluir tudo', danger: true })) return;
      ['tempo_tasks', 'tempo_time_entries', 'tempo_revisions', 'tempo_payments', 'tempo_deadline_changes', 'tempo_status_history'].forEach(t => db.where(t, r => r.project_id === id).forEach(r => db.remove(t, r.id, true)));
      ly.close(); db.remove('tempo_projects', id); toast('Projeto excluído');
    }
    if (x === 'add-adjust') { const t = db.get('tempo_tasks', bid); let revId = null; const ab = pedidosAbertos(t.project_id);
      if (ab.length) { const r0 = ab[0]; if (await confirmBox({ title: 'Faz parte de qual pedido?', body: `O projeto já tem o <b>Ajuste ${r0.number}</b> em aberto: ${esc(r0.description)}. Este ajuste é do mesmo pedido do cliente?`, ok: `Sim, no Ajuste ${r0.number}`, no: 'Não, é outro pedido' })) revId = r0.id; }
      const nt = createAdjustTask(t, null, 'Registrado manualmente', revId);
      ly.refresh(true); toast(`“${nt.name}” criado`);   // V3.05.53 (Tulio): entra fechado; nenhum detalhe abre sozinho
      setTimeout(() => { const ins = $$('[data-pd="tname"]', ly.box).find(i => i.dataset.id === nt.id); ins?.closest('.tk')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, 30);
      await ajMotivoPerguntar(nt.revision_id); }
    if (x === 'ms-add') { const r = ly.box.querySelector(`.pd-ms[data-ms="${b.dataset.k}"]`); if (r) { r.hidden = false; b.remove(); r.querySelector('.dh-d')?.focus(); } return; }
    if (x === 'ms-limpar') { db.update('tempo_projects', id, { [b.dataset.k]: null }); return ly.refresh(); }
    if (x === 'del-change') { if (!await confirmBox({ title: 'Apagar esta alteração?', body: 'Remove só a linha do histórico de prazo. O prazo atual não muda.', ok: 'Apagar', danger: true })) return; db.remove('tempo_deadline_changes', bid, true); ly.refresh(); toast('Alteração apagada'); }
    if (x === 'inherit') resetTaskInheritance(db.get('tempo_tasks', bid));
    if (x === 'tk-resolver') return tkResolver(bid);
    if (x === 'tk-alerta') { e.preventDefault(); return tkAlerta(db.get('tempo_tasks', bid), b.dataset.k); }
    if (x === 'ent-entregar') {
      const grupoE = tasksOf(id).filter(t => { const e0 = projEntregaDasTarefas(id)[t.id]; return e0 && e0.id === bid && !['done', 'cancelled'].includes(statusCat(t.status_id)); });
      const feito = statusByCat('work', 'done'); if (!feito) return;
      grupoE.forEach(t => setTaskStatus(t, feito.id)); toast(grupoE.length ? 'Deadline entregue' : 'Nada para entregar neste deadline'); return;
    }
    if (x === 'tk-ent-dobra') { const l = db.setting('tkEntDobradas', []) || []; db.setSetting('tkEntDobradas', l.includes(bid) ? l.filter(i => i !== bid) : [...l, bid].slice(-300)); ly.refresh(true); return; }
    if (x === 'ent-edit') { const inp = ly.box.querySelector(`[data-ent="${bid}"] .tk-ent-nome`); if (inp) { inp.focus(); inp.select(); } return; }
    if (x === 'ent-del') { if (!await confirmBox({ title: 'Apagar esta entrega?', body: 'As tarefas continuam; só o deadline some.', ok: 'Apagar', danger: true })) return; projEntregasSalvar(id, projEntregas(id).filter(z => z.id !== bid)); db.emit(); return; }
    if (x === 'tk-subtg') { const l = [...(db.setting('tkSubFechadas', []) || [])]; const i = l.indexOf(bid); if (i >= 0) l.splice(i, 1); else l.push(bid); db.setSetting('tkSubFechadas', l); ly.refresh(); return; }
    if (x === 'esc-canc-tg') { db.setSetting('tkEsconderCancelados', !db.setting('tkEsconderCancelados', false)); db.emit(); ly.refresh(); return; }
    if (x === 'tk-abrir') {   // V3.04.56: mexe só nas linhas que abrem/fecham (antes reconstruía a gaveta toda) e a gavetinha desliza ao abrir
      const ja = TK_ABERTAS.has(bid); TK_ABERTAS.clear(); if (!ja) TK_ABERTAS.add(bid); ly.refresh(true);
      const det = !ja && ly.box.querySelector(`.tk-det[data-det="${bid}"]`) || (!ja && ly.box.querySelector(`[data-x="tk-abrir"][data-id="${bid}"]`)?.closest('.tk')?.querySelector('.tk-mais-p'));
      if (det && det.animate && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) det.animate([{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 160, easing: 'cubic-bezier(.22,.8,.25,1)' });
      return;
    }   // V3.04.05: abrir uma tarefa fecha as outras
    if (x === 'dep-mais') { const sl = e.target.closest('.tk-deps')?.querySelector('.tk-dep-sel'); if (sl) { sl.hidden = false; sl.focus(); } return; }
    if (x === 'tk-reuniao') { reuniaoTarefa(id, true); reunioesVincular(); db.emit(); toast('Tarefa “Reuniões” criada'); return; }
    if (x === 'tk-forado') { const l = [...(db.setting('tkSemPrazo', []) || [])]; const i = l.indexOf(bid); if (i >= 0) l.splice(i, 1); else l.push(bid); db.setSetting('tkSemPrazo', l); db.emit(); toast(i >= 0 ? 'Tarefa volta a seguir o deadline' : 'Tarefa fora do deadline: sem prazo'); return; }
    if (x === 'tk-sempressa') { const t = db.get('tempo_tasks', bid); if (t) { db.update('tempo_tasks', t.id, { sem_pressa: !t.sem_pressa }, true); db.emit(); toast(t.sem_pressa ? 'Sem pressa desligado' : 'Sem pressa: vai depois de todas as outras'); } return; }
    if (x === 'add-sub') { const t = db.get('tempo_tasks', bid); db.insert('tempo_tasks', { project_id: id, parent_id: t.id, name: 'Nova subtarefa', status_id: t.status_id, status_inherited: true, deadline: null, notes: '', order: subtasksOf(t.id).length }); setTimeout(() => { const ins = $$('[data-pd="tname"]', ly.box); const last = ins.find(i => db.get('tempo_tasks', i.dataset.id)?.name === 'Nova subtarefa'); last?.select(); }, 30); }
    if (x === 'del-task') {
      const t = db.get('tempo_tasks', bid); const subs = subtasksOf(t.id);
      if (!await confirmBox({ title: t.parent_id ? 'Excluir subtarefa?' : 'Excluir tarefa?', body: `“${esc(t.name)}”${subs.length ? ` e ${subs.length} subtarefa(s)` : ''} serão removidas. As sessões de tempo continuam no projeto, sem a tarefa.`, ok: 'Excluir', danger: true })) return;
      [t, ...subs].forEach(k => { db.where('tempo_time_entries', e => e.task_id === k.id).forEach(e => db.update('tempo_time_entries', e.id, { task_id: null }, true)); db.remove('tempo_tasks', k.id, true); });
      logEvent('task', t.id, 'deleted', `Tarefa “${t.name}” excluída`, null, null, { project_id: id }); db.emit();
    }
    if (x === 'open-entry') openEntryModal(bid);
    if (x === 'pd-ncpausa' || x === 'pd-ncocio') { const m = { ...(db.setting('projNaoCobrado', {}) || {}) }; const cur = m[id] || {}; const k = x === 'pd-ncpausa' ? 'pausa' : 'ocio'; const atual = k === 'pausa' ? cur.pausa !== false : cur.ocio === true; m[id] = { on: true, rate: pdNcDe(p()).rate, ...cur, [k]: !atual }; db.setSetting('projNaoCobrado', m); ly.refresh(); return; }
    if (x === 'pd-naocob' || x === 'pd-ncpadrao') { const m = { ...(db.setting('projNaoCobrado', {}) || {}) }; const cur = pdNcDe(p()); m[id] = x === 'pd-naocob' ? { ...(m[id] || {}), on: !cur.on, rate: cur.rate } : { ...(m[id] || {}), on: true, rate: null }; db.setSetting('projNaoCobrado', m); ly.refresh(); return; }
    if (x === 'rev-resent') { const r = db.get('tempo_revisions', bid); db.update('tempo_revisions', bid, { resent_at: nowISO() }, true); logEvent('revision', bid, 'resent', `Reenvio da rodada ${r.number}`, null, null, { project_id: id }); db.emit(); }
    if (x === 'rev-track') { const pr = p(); const c = clientOf(pr); const tk = db.where('tempo_tasks', y => y.revision_id === bid)[0]; ly.close(); openStartModal({ agency_id: c?.agency_id || '__none', client_id: pr.client_id, project_id: pr.id, task_id: tk ? (tk.parent_id || tk.id) : '', sub_id: tk && tk.parent_id ? tk.id : '' }); if (!tk) toast('Ao encerrar, abra a sessão e vincule ao ajuste.'); }
    if (x === 'rev-del') { if (!await confirmBox({ title: 'Excluir ajuste?', body: 'As sessões vinculadas continuam, sem o vínculo.', ok: 'Excluir', danger: true })) return; db.where('tempo_time_entries', e => e.revision_id === bid).forEach(e => db.update('tempo_time_entries', e.id, { revision_id: null }, true)); db.where('tempo_tasks', y => y.revision_id === bid).forEach(y => db.update('tempo_tasks', y.id, { revision_id: null }, true)); db.remove('tempo_revisions', bid); }
    if (x === 'pay-del') { const pay = db.get('tempo_payments', bid); if (!await confirmBox({ title: 'Excluir pagamento?', body: `${fmtMoney(pay.amount)} de ${fmtDate(pay.date)}.`, ok: 'Excluir', danger: true })) return; db.remove('tempo_payments', bid, true); logEvent('payment', bid, 'payment_deleted', `Pagamento de ${fmtMoney(pay.amount)} excluído`, null, null, { project_id: id }); db.emit(); }
  });
  ly.box.addEventListener('keydown', (e) => {
    if (!e.target.matches('[data-pd-area-link-input]')) return;
    if (e.key === 'Enter') { e.preventDefault(); ly.box.querySelector('[data-x="proj-area-link-apply"]')?.click(); }
    if (e.key === 'Escape') { const pop = e.target.closest('[data-pd-area-link-pop]'); if (pop) pop.hidden = true; }
  });
  ly.box.addEventListener('change', (e) => {
    const style = e.target.closest('[data-pd-area-style]');
    if (style) {
      const editor = ly.box.querySelector('[data-pd-area-editor]');
      if (!editor) return;
      pdAreaFormat(editor, pdAreaRange, style.value);
      style.value = 'p';
      return;
    }
    if (e.target.id !== 'pd-ncrate') return;
    const v = Number(e.target.value) || 0; const m = { ...(db.setting('projNaoCobrado', {}) || {}) };
    m[id] = { ...(m[id] || {}), on: true, rate: v > 0 && v !== pdNcPadrao() ? v : null }; db.setSetting('projNaoCobrado', m); ly.refresh();
  });
  ly.box.addEventListener('submit', (e) => {
    e.preventDefault(); const form = e.target; const f = formData(form); const kind = form.dataset.form;
    // V3.04.71: Enter cria e já limpa o campo (o redesenho mantém o que estava digitado), para ir adicionando em sequência
    const est = kind === 'add-task' ? tkLerMin(f.est || '') : null;
    if (kind === 'add-task' && (f.est || '').trim() && est === null) { toast('Não entendi o tempo. Digite os números: 200 vira 02:00, 45 vira 00:45.'); return; }
    if (kind === 'add-ent' || (kind === 'add-task' && (f.name || '').trim())) { form.querySelectorAll('input').forEach(i => { i.value = ''; }); if (form.elements.est) form.elements.est.placeholder = 'Tempo previsto'; }
    if (['add-task', 'add-ent', 'add-sub'].includes(kind) && (f.name || '').trim()) { const ni = form.querySelector('input[name="name"]'); if (ni) ni.value = ''; }
    if (kind === 'add-sub') {
      const pai = db.get('tempo_tasks', f.parent); const nm = (f.name || '').trim(); if (!pai || !nm) { form.querySelector('.tkd-nova-in')?.focus(); return; }
      db.insert('tempo_tasks', { project_id: id, parent_id: pai.id, name: nm, status_id: pai.status_id, status_inherited: true, deadline: null, notes: '', order: subtasksOf(pai.id).length });
      db.emit(); setTimeout(() => ly.box.querySelector(`[data-det="${pai.id}"] .tkd-nova-in`)?.focus(), 30); return;
    }
    if (kind === 'add-ent') {
      const lista = projEntregas(id); const tk = tasksOf(id); const ult = tk[tk.length - 1];
      const ref = ult?.deadline || db.get('tempo_projects', id)?.deadline || null;
      const lido = entregaLer(f.name);   // V3.05.53: "Post fim do ano hoje 19h" → nome "Post fim do ano", hoje, 19:00
      const nome = lido.nome || entregaNomePadrao(id);
      projEntregasSalvar(id, [...lista, { id: uid(), nome, dia: f.dia || lido.dia || ref, hora: horaNorm(f.hora) || lido.hora || ult?.deadline_time || '19:00', depois: ult?.id || null }]);
      db.emit(); setTimeout(() => ly.box.querySelector('[data-form="add-ent"] input')?.focus(), 30); return;
    }
    if (kind === 'add-task') { if (!f.name.trim()) { form.querySelector('input')?.focus(); return; } const pr = p(); db.insert('tempo_tasks', { project_id: id, parent_id: null, name: f.name.trim(), status_id: newTaskStatusId(id), status_inherited: true, ...ultimoPrazoDoProjeto(id), notes: '', order: tasksOf(id).length, work_type_id: null, ...(est ? { est_min: Math.max(15, Math.round(est / 15) * 15) } : {}) }); reopenProjectIfDone(id); logEvent('task', id, 'created', `Tarefa “${f.name.trim()}” criada`, null, null, { project_id: id }); setTimeout(() => ly.box.querySelector('[data-form="add-task"] input')?.focus(), 30); }
    if (kind === 'add-rev') {
      if (!f.description.trim()) return toast('Descreva o pedido de ajuste.');
      const orig = f.task_id ? db.get('tempo_tasks', f.task_id) : null;
      const { rv, nt } = criarAjuste({ t: orig, project_id: id, descricao: f.description.trim(), quem: f.requested_by, quando: dataHoraLer(form.querySelector('[data-rv-at]')) || nowISO() });
      toast(`Ajuste ${rv.number} registrado e criado na gaveta: “${nt.name}”`); ajMotivoPerguntar(rv.id);
    }
    if (kind === 'add-pay') {
      const amount = numIn(f.amount); if (!amount) return toast('Informe o valor recebido.');
      const x = db.insert('tempo_payments', { project_id: id, amount, date: f.date || ymd(new Date()), note: f.note, invoice: '' }, true);
      logEvent('payment', x.id, 'payment', `Recebido ${fmtMoney(amount)}${f.note ? ' — ' + f.note : ''}`, null, null, { project_id: id });
      const pr = p();
      if ($('#pd-autopay', ly.box)?.checked && pr.budget) {
        const full = paidOf(pr) >= Number(pr.budget); const target = statuses('payment').find(s => s.name === (full ? 'Pago' : 'Pago Parcial'));
        if (target) setPaymentStatus(pr, target.id);
        if (full && !pr.paid_at) db.update('tempo_projects', id, { paid_at: nowISO() }, true);
      }
      if (typeof anPagamento === 'function') anPagamento();
      db.emit(); if (typeof anAvisoPago === 'function') anAvisoPago('Pagamento registrado'); else toast('Pagamento registrado');
    }
  });
  ly.box.addEventListener('click', (e) => {
    const v = e.target.closest('[data-x="video-flow"]'); if (v) { openVideoFlowDialog(v.dataset.id, () => { render(); }); return; }
    const of = e.target.closest('[data-x="open-flow"]'); if (of) { openFlowEditor(of.dataset.id); return; }
    const b = e.target.closest('[data-x="dep-del"]'); if (!b) return;
    const tt = db.get('tempo_tasks', b.dataset.id); if (!tt) return;
    db.update('tempo_tasks', tt.id, { depends_on: (Array.isArray(tt?.depends_on) ? tt.depends_on : []).filter(d => d !== b.dataset.dep) }, true); render();
  });
  // data e hora do prazo da tarefa: o campo fica escondido atrás do texto; o clique abre o seletor do sistema
  ly.box.addEventListener('click', (e) => { const inp = e.target.closest('.tk-data input, .tk-ent-v input[type="date"], .tkd-date input'); if (inp) { try { inp.showPicker(); } catch (err) {} } });
  // entregas (deadlines): editar nome/data/hora, apagar, arrastar pelo ⠿ entre as tarefas
  ly.box.addEventListener('change', (e) => {
    const el = e.target.closest('[data-ent-f]'); if (!el) return; const eid = el.closest('[data-ent]')?.dataset.ent || el.closest('[data-ent-det]')?.dataset.entDet;
    let v = el.dataset.entF === 'nome' ? el.value.trim() : el.value || null;
    if (el.dataset.entF === 'hora') { const h = horaLer(el.value); if (h === null) { toast('Não entendi a hora. Use 18, 18h30 ou 18:30.'); render(); return; } v = h || null; }
    let novo = { [el.dataset.entF]: v };
    if (el.dataset.entF === 'nome' && v) { const lido = entregaLer(v); novo = { nome: lido.nome || v, ...(lido.dia ? { dia: lido.dia } : {}), ...(lido.hora ? { hora: lido.hora } : {}) }; el.value = novo.nome; }
    projEntregasSalvar(id, projEntregas(id).map(x => x.id === eid ? { ...x, ...novo } : x)); db.emit();
  });
  // seguir (ou não) o status do projeto
  ly.box.addEventListener('change', (e) => { const c = e.target.closest?.('[data-x-chk="tk-herda"]'); if (!c) return; const t = db.get('tempo_tasks', c.dataset.id); if (!t) return;
    if (c.checked) resetTaskInheritance(t); else db.update('tempo_tasks', t.id, { status_inherited: false }, true);
    db.emit(); toast(c.checked ? 'A tarefa volta a seguir o status do projeto' : 'A tarefa tem status próprio agora'); });
  // esconder canceladas
  ly.box.addEventListener('change', (e) => { const c = e.target.closest?.('[data-x-chk="esc-canc"]'); if (!c) return; db.setSetting('tkEsconderCancelados', c.checked); db.emit(); ly.refresh(); });
  // reordenar tarefas e deadlines arrastando a LINHA INTEIRA (V3.03.68): vale qualquer espaço que não seja botão, campo ou texto clicável.
  // As outras linhas deslizam para abrir espaço (como no Calendário); ao soltar, a ordem das tarefas e o lugar dos deadlines são salvos.
  const TK_NAO_PEGA = 'button, input, select, textarea, a, label, [data-x], [data-pd], [data-ent-f], [contenteditable="true"], .tk-det, .tk-ent-det, .tk-mais-p, .tk-subtg';
  const tkUnidades = (lista) => { const out = []; for (const el of lista.children) { if ((el.classList.contains('tk') && !el.classList.contains('sub')) || el.classList.contains('tk-entrega')) out.push([el]); else if (out.length) out[out.length - 1].push(el); } return out; };
  ly.box.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.pointerType === 'touch' || e.target.closest(TK_NAO_PEGA)) return;
    const un = e.target.closest('.tk:not(.sub):not(.tk-reuniao), .tk-entrega'); const lista = un?.parentElement; if (!un || !lista?.closest('.tk-lista')) return;
    ly.box.classList.add('tk-pegando');
    const z = parseFloat(getComputedStyle(ly.box.querySelector('.project-drawer') || ly.box).getPropertyValue('--project-drawer-scale')) || 1;
    let vivo = false, bloco = null, outros = [], hs = [], hOut = [], hDrag = 0, base = 0, off0 = 0, grab = 0, k0 = -1, lastY = e.clientY, timer = null, scroller = null, quadro = 0;
    const sc = (() => { let n = lista; while (n && n !== document.body) { const o = getComputedStyle(n).overflowY; if ((o === 'auto' || o === 'scroll') && n.scrollHeight > n.clientHeight) return n; n = n.parentElement; } return null; })();
    const baseAgora = () => lista.getBoundingClientRect().top + off0;
    const posicao = () => {   // coloca o bloco arrastado na posição do ponteiro e decide em que lugar da lista ele cai
      base = baseAgora(); const top = lastY - grab; const centro = top + hDrag / 2;
      let acc = base, k = 0; for (let i = 0; i < outros.length; i++) { if (acc + hOut[i] / 2 < centro) k = i + 1; acc += hOut[i]; }
      if (k !== k0) {
        const antes = outros.map(u => u[0].getBoundingClientRect().top);
        outros.forEach(u => u.forEach(x => { x.style.transition = 'none'; x.style.transform = ''; }));
        const ref = outros[k] ? outros[k][0] : null; bloco.forEach(x => lista.insertBefore(x, ref));
        outros.forEach((u, i) => { const dy = (antes[i] - u[0].getBoundingClientRect().top) / z; if (Math.abs(dy) > .5) u.forEach(x => { x.style.transform = `translateY(${dy}px)`; }); });
        void lista.offsetHeight;
        outros.forEach(u => u.forEach(x => { x.style.transition = 'transform .26s cubic-bezier(.3, .7, .2, 1)'; x.style.transform = ''; }));
        k0 = k;
      }
      let nat = base; for (let i = 0; i < k; i++) nat += hOut[i];
      bloco.forEach(x => { x.style.transform = `translateY(${(top - nat) / z}px)`; });
    };
    const mover = (ev) => {
      lastY = ev.clientY;
      if (!vivo) {
        if (Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 5) return;
        vivo = true; document.body.classList.add('pl-arrastando'); getSelection()?.removeAllRanges?.(); document.activeElement?.blur?.();
        const todas = tkUnidades(lista); bloco = todas.find(u => u[0] === un); outros = todas.filter(u => u !== bloco);
        const r = (u) => { const a = u[0].getBoundingClientRect(), b = u[u.length - 1].getBoundingClientRect(); return { top: a.top, h: b.bottom - a.top }; };
        const rb = r(bloco); hDrag = rb.h; hOut = outros.map(u => r(u).h); grab = e.clientY - rb.top;
        off0 = r(todas[0]).top - lista.getBoundingClientRect().top; k0 = todas.indexOf(bloco);
        bloco.forEach(x => x.classList.add('tk-voa'));
        timer = setInterval(() => {   // rola a lista quando o ponteiro chega perto da borda (V3.04.56: parado longe da borda, não recalcula nada)
          if (sc) { const rc = sc.getBoundingClientRect(); const dEdge = lastY < rc.top + 50 ? -(rc.top + 50 - lastY) : lastY > rc.bottom - 50 ? lastY - (rc.bottom - 50) : 0; if (dEdge) { sc.scrollTop += Math.max(-18, Math.min(18, dEdge / 3)); posicao(); } }
        }, 16);
      }
      if (!quadro) quadro = requestAnimationFrame(() => { quadro = 0; if (vivo && bloco) posicao(); });   // um passo por quadro
    };
    const soltar = () => {
      window.removeEventListener('pointermove', mover); window.removeEventListener('pointerup', soltar); window.removeEventListener('pointercancel', soltar);
      ly.box.classList.remove('tk-pegando'); if (quadro) { cancelAnimationFrame(quadro); quadro = 0; if (vivo && bloco) posicao(); }
      if (!vivo) return;
      clearInterval(timer); document.body.classList.remove('pl-arrastando');
      window.addEventListener('click', (c) => { c.stopPropagation(); c.preventDefault(); }, { capture: true, once: true }); setTimeout(() => {}, 0);
      const mola = typeof anPode === 'function' && anPode();   // pousa com mola (V. animacoes-telas.js, 15)
      bloco.forEach(x => { x.style.transition = mola ? 'transform .36s cubic-bezier(.25, 1.45, .45, 1)' : 'transform .16s ease'; x.style.transform = ''; });
      setTimeout(() => {
        [...bloco, ...outros.flat()].forEach(x => { x.style.transition = ''; x.style.transform = ''; x.classList.remove('tk-voa'); });
        // ordem das tarefas (as escondidas, como canceladas, vão para o fim) e lugar de cada deadline (depois de qual tarefa de topo)
        const ids = [...lista.querySelectorAll('.tk:not(.sub) [data-pd="tname"]')].map(x => x.dataset.id);
        const visto = new Set(ids); const resto = tasksOf(id).filter(t => !visto.has(t.id)).map(t => t.id);
        [...ids, ...resto].forEach((tid, i) => { const t = db.get('tempo_tasks', tid); if (t && (t.order ?? 0) !== i) db.update('tempo_tasks', tid, { order: i }, true); });
        const depoisDe = {}; for (const en of lista.querySelectorAll('.tk-entrega')) { let ant = en.previousElementSibling; while (ant && !(ant.classList.contains('tk') && !ant.classList.contains('sub'))) ant = ant.previousElementSibling; depoisDe[en.dataset.ent] = ant ? ant.querySelector('[data-pd="tname"]')?.dataset.id || null : null; }
        const ents = projEntregas(id); if (ents.some(x => (x.depois ?? null) !== (depoisDe[x.id] ?? null))) projEntregasSalvar(id, ents.map(x => x.id in depoisDe ? { ...x, depois: depoisDe[x.id] } : x));
        db.emit(); ly.refresh();
      }, mola ? 370 : 180);
    };
    window.addEventListener('pointermove', mover); window.addEventListener('pointerup', soltar); window.addEventListener('pointercancel', soltar);
  });
  ly.box.addEventListener('change', async (e) => {
    const el = e.target.closest('[data-pd]'); if (!el) return;
    const k = el.dataset.pd; const pr = p();
    if (k === 'status') { setProjectStatus(pr, el.value); toast('Status atualizado'); }
    if (k === 'pay') { setPaymentStatus(pr, el.value); }
    if (k === 'deadline') {
      if (!pr.deadline) { changeDeadline(pr, el.value, ''); return; }
      const reason = await askReason(pr.deadline, el.value);
      if (reason === null) { el.value = pr.deadline || ''; return; }
      changeDeadline(pr, el.value, reason); toast('Prazo alterado e guardado no histórico');
    }
    if (k === 'ms') { const v = dataHoraLer(el); const label = MILESTONES.find(m => m[0] === el.dataset.k)?.[1]; quiet({ [el.dataset.k]: v }); if (v) logEvent('project', id, 'milestone', `${label}: ${fmtDateTime(v)}`); ly.refresh(); }
    if (k === 'budget') { quiet({ budget: moneyVal(el) }); logEvent('project', id, 'budget', `Orçamento: ${fmtMoney(moneyVal(el)) || 'removido'}`); ly.refresh(); }
    if (k === 'remaining') { quiet({ remaining_override: moneyVal(el) }); ly.refresh(); }
    if (k === 'orig') { quiet({ deadline_original: el.value || null }); logEvent('project', id, 'deadline_original', `Prazo original: ${el.value ? fmtDate(el.value) : 'removido'}`); ly.refresh(); toast('Prazo original corrigido'); }
    if (k === 'tname') { if (el.value.trim()) { db.update('tempo_tasks', el.dataset.id, { name: el.value.trim() }, true); render(); } }
    if (k === 'tstatus') setTaskStatus(db.get('tempo_tasks', el.dataset.id), el.value);
    if (k === 'twt') { db.update('tempo_tasks', el.dataset.id, { work_type_id: el.value || null }, true); render(); }
    if (k === 'tprev') { const m = tkLerMin(el.value); if (el.value.trim() && m === null) { toast('Não entendi o tempo. Digite os números: 200 vira 02:00, 45 vira 00:45.'); return; } const v = m ? Math.max(15, Math.round(m / 15) * 15) : null; db.update('tempo_tasks', el.dataset.id, { est_min: v }, true); if (v) el.value = tkHHMM(v); const enc = tkPinsAcompanharPrevisto(el.dataset.id); toast((v ? `Previsto: ${tkHHMM(v)}` : 'Previsto apagado: volta a sugestão') + (enc ? ' · bloco do Calendário acompanhou' : '')); db.emit(); ly.refresh(); render(); return; }
    if (k === 'thora') { const h = horaLer(el.value); if (h === null) { toast('Não entendi a hora. Use 18, 18h30 ou 18:30.'); render(); return; } db.update('tempo_tasks', el.dataset.id, { deadline_time: h || null }, true); render(); return; }
    if (k === 'owner') { db.update('tempo_tasks', el.dataset.id, { owner: el.value.trim() || null }, true); render(); return; }
    if (k === 'dep-add') { if (!el.value) return; const tt = db.get('tempo_tasks', el.dataset.id); if (tt) { db.update('tempo_tasks', tt.id, { depends_on: [...(Array.isArray(tt?.depends_on) ? tt.depends_on : []), el.value] }, true); render(); } return; }
    if (k === 'tdl') {
      const t = db.get('tempo_tasks', el.dataset.id); if (!t) return;
      if (!await taskDeadlineFlow(t, el.value || null)) { el.value = t.deadline || ''; return; }
      render();
    }
  });
}
/* Janelinha do fluxo de vídeo: pergunta quem faz as etapas de terceiros (opcional). */
function openVideoFlowDialog(pid, onDone) {
  const ext = VIDEO_FLOW.filter(s => !souEu(s.owner));
  const l = openLayer({
    html: `<div class="dh"><h2>Fluxo de vídeo</h2></div><div class="db"><div class="stack" style="gap:10px"><span class="small muted">Quem vai fazer as etapas de terceiros? É opcional, dá para preencher depois.</span>${ext.map(s => `<div class="field"><label for="vf-${s.key}">${s.name}</label><input id="vf-${s.key}" class="input" name="${s.key}" placeholder="${esc(s.owner)}"></div>`).join('')}</div></div>
    <div class="df"><button class="btn" data-x="no">Cancelar</button><button class="btn primary" data-x="yes" autofocus>Criar fluxo</button></div>`
  });
  l.box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-x]'); if (!b) return;
    if (b.dataset.x === 'yes') {
      const names = {}; ext.forEach(s => { const v = l.box.querySelector(`[name="${s.key}"]`)?.value.trim(); if (v) names[s.key] = v; });
      createVideoFlow(pid, names); render(); toast('Fluxo de vídeo criado');
      l.close(); if (onDone) onDone(); return;
    }
    l.close();
  });
}
/* Ligação entre tarefas: "depende de" com chips para remover e um seletor para adicionar. */
function depsHTML(t) {
  // Depende de (25/11, desenho do Tulio): uma caixa por tarefa, uma embaixo da outra (largura limitada, sem quebrar);
  // o + fica ao lado da primeira; ao clicar, surge a caixa nova embaixo para escolher a próxima.
  const deps = (Array.isArray(t.depends_on) ? t.depends_on : []).filter(d => db.get('tempo_tasks', d));
  const opts = tasksOf(t.project_id).filter(x => !x.parent_id && x.id !== t.id && !deps.includes(x.id) && x.tipo !== 'reuniao').map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('');
  const sel = (vis) => opts ? `<select class="input sm tk-dep-sel" data-pd="dep-add" data-id="${t.id}" aria-label="Adicionar dependência" data-tip="Esta tarefa só começa depois da escolhida terminar"${vis ? '' : ' hidden'}><option value="">Escolher tarefa…</option>${opts}</select>` : '';
  if (!deps.length) return `<span class="tk-deps"><span class="tk-dep-l">${sel(true) || '<span class="faint small">—</span>'}</span></span>`;
  const caixa = (d, i) => { const x = db.get('tempo_tasks', d);
    return `<span class="tk-dep-l"><span class="tk-dep-cx" data-tip="${esc(x.name)}"><span class="tk-dep-nm">${esc(x.name)}</span><button type="button" class="tk-dep-x" data-x="dep-del" data-id="${t.id}" data-dep="${d}" aria-label="Remover dependência" data-tip="Remover: deixa de esperar esta tarefa">×</button></span>${i === 0 && opts ? `<button type="button" class="tk-dep-mais" data-x="dep-mais" data-id="${t.id}" aria-label="Adicionar outra" data-tip="Esperar mais uma tarefa">+</button>` : ''}</span>`; };
  return `<span class="tk-deps">${deps.map(caixa).join('')}${opts ? `<span class="tk-dep-l tk-dep-novo">${sel(false)}</span>` : ''}</span>`;
}
/* Mudança de prazo de tarefa: pede o motivo e, se já havia prazo, pergunta se é ajuste. Retorna false se cancelou. */
async function taskDeadlineFlow(t, v) {
  if (!t.deadline || !v) { changeTaskDeadline(t, v || null, ''); return true; }
  const reason = await askReason(t.deadline, v); if (reason === null) return false;
  const isAdjust = await confirmBox({ title: 'O motivo é ajuste?', body: 'Se for ajuste, a tarefa original fica como foi entregue e o novo prazo vai para uma tarefa “Ajuste NN: nome”. Se não for, é um adiamento comum da tarefa.', ok: 'Sim, é ajuste', no: 'Não é ajuste' });
  const nt = changeTaskDeadline(t, v, reason, isAdjust); if (isAdjust && nt) await ajMotivoPerguntar(nt.revision_id); return true;
}
let askingReason = false;
function askReason(from, to) {
  if (askingReason) return Promise.resolve(null);
  askingReason = true;
  return new Promise(res0 => {
    const res = (v) => { askingReason = false; res0(v); };
    let done = false;
    const l = openLayer({
      html: `<div class="dh"><h2>Alterar prazo</h2></div><div class="db"><p style="margin:0">De <b>${fmtDate(from)}</b> para <b>${to ? fmtDate(to) : 'sem prazo'}</b>. O prazo original fica guardado.</p><div class="field"><label for="rs-in">Motivo (opcional)</label><input id="rs-in" class="input" placeholder="Ex.: cliente atrasou o envio do conteúdo" autofocus></div>
        <div class="row" style="gap:6px;flex-wrap:wrap"><span class="small muted">Atalhos:</span><button class="btn sm" data-x="reason" data-r="Atraso">Atraso</button><button class="btn sm" data-x="reason" data-r="Data estava errada">Data estava errada</button></div></div>
      <div class="df"><button class="btn" data-x="no">Cancelar</button><button class="btn primary" data-x="yes">Salvar prazo</button></div>`,
      onClose: () => { if (!done) res(null); }
    });
    const ok = () => { done = true; res($('#rs-in', l.box).value); l.close(); };
    l.box.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
    l.box.addEventListener('click', (e) => { const b = e.target.closest('[data-x]'); if (!b) return; if (b.dataset.x === 'yes') ok(); else if (b.dataset.x === 'reason') { const inp = $('#rs-in', l.box); if (inp) inp.value = b.dataset.r; ok(); } else { done = true; res(null); l.close(); } });
  });
}

/* Orçado × realizado por etapa: tarefas criadas pela calculadora levam "Estimado: X h" nas notas;
   compara com as horas líquidas reais de cada uma (com subtarefas). */
const estimadoDaTarefa = (t) => { const m = /Estimado:\s*([\d.,]+)\s*h/i.exec(t?.notes || ''); return m ? Number(m[1].replace(/\./g, '').replace(',', '.')) : null; };
function orcadoRealizadoHTML(p) {
  const ts = db.where('tempo_tasks', t => t.project_id === p.id && !t.parent_id).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const linhas = ts.map(t => ({ t, est: estimadoDaTarefa(t), real: taskMs(t.id) / 36e5 })).filter(x => x.est !== null);
  if (!linhas.length) return '';
  const totE = linhas.reduce((s, x) => s + x.est, 0), totR = linhas.reduce((s, x) => s + x.real, 0);
  const pct = (r, e) => e ? Math.round(r / e * 100) : null;
  const cor = (pc) => pc === null ? '' : pc > 100 ? 'color:var(--danger)' : pc >= 80 ? 'color:var(--warn)' : '';
  const fh = (h) => fmtH(h * 36e5);
  return `<div class="panel"><div class="panel-h"><h3>Orçado × realizado</h3><span class="small muted">horas por etapa da proposta</span></div><div class="panel-b">
    <div class="calc-sum4"><span class="lbl">Etapa</span><span class="lbl v">Orçado</span><span class="lbl v">Real</span><span class="lbl v">%</span>
    ${linhas.map(x => { const pc = pct(x.real, x.est); return `<span>${esc(x.t.name)}</span><span class="v">${fh(x.est)}</span><span class="v">${fh(x.real)}</span><span class="v small" style="${cor(pc)}">${pc === null ? '—' : pc + '%'}</span>`; }).join('')}
    <span class="tot">Total</span><span class="v tot">${fh(totE)}</span><span class="v tot">${fh(totR)}</span><span class="v tot" style="${cor(pct(totR, totE))}">${pct(totR, totE) ?? '—'}${totE ? '%' : ''}</span></div>
  </div></div>`;
}

/* Margem ao vivo: a hora orçada na proposta × a hora real até agora (cai quando as horas estouram). */
function margemAoVivoHTML(p, rate) {
  const qt = p.quote_id ? db.get('tempo_quotes', p.quote_id) : null;
  const orc = Number(qt?.calc?.horaEf) || Number(qt?.calc?.rate) || 0;
  if (!orc || !rate) return '';
  const dif = Math.round((rate / orc - 1) * 100);
  const pct = Math.max(4, Math.min(100, rate / orc * 100));
  return `<span data-tip="${esc(`Hora orçada na proposta: ${fmtMoney(orc)}\nHora real até agora: ${fmtMoney(rate)} (orçamento ÷ horas trabalhadas)`)}">orçada ${fmtMoney0(orc)} · <b style="${dif < 0 ? 'color:var(--warn)' : ''}">${dif > 0 ? '+' : ''}${dif}%</b></span><span class="pm-bar" style="display:block;margin-top:4px"><span style="width:${pct.toFixed(0)}%;${dif < -20 ? 'background:var(--danger)' : ''}"></span></span>`;
}

/* Tarefas do projeto → Calendário na semana da próxima tarefa planejada (ou de hoje). */
ACTIONS['pd-cal'] = (el) => {
  const pid = el.dataset.id; let dia = null;
  try { const pd = planejar(planoProjetos(), new Date(), 60).porDia || {}; dia = Object.keys(pd).sort().find(d => (pd[d].blocos || []).some(b => b.pid === pid)) || null; } catch (e) {}
  while (layers.length) topLayer().close();
  PLANO.modo = 'semana'; PLANO.semIni = planoSegunda(dia || new Date()); go('plano');
};
