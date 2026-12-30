/* =====================================================================
   INFRA DE INTERFACE — ícones, modais, toasts, confirmação, ações
   ===================================================================== */
const ICONS = {
  /* V3.05.64: botões do cronômetro (escolhidos pelo Tulio em 24/12) */
  relogioEx: '<path d="M13 21a9 9 0 1 1 8-9"/><path d="M12 7v5l3 2M19 15.5v3.5M19 22h.01"/>',
  trocar: '<path d="M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4"/>',
  logRelogio: '<path d="M4 6h9M4 12h5M4 18h5"/><circle cx="16.5" cy="15.5" r="5"/><path d="M16.5 13v2.7l1.8 1.1"/>',
  cadeado: '<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  blocos: '<path d="M10 22V7a1 1 0 0 0-1-1H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5a1 1 0 0 0-1-1H2"/><rect class="ico-solto" x="14" y="2" width="8" height="8" rx="1"/>',   // o bloco solto encaixa ao passar o mouse (CSS)
  relogioSeta: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
  pastaLupa: '<path d="M10.7 20H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H20a2 2 0 0 1 2 2v4.1"/><path d="m21 21-1.9-1.9"/><circle cx="17" cy="17" r="3"/>',
  joinha: '<path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88"/><path d="M7 10v12"/>',
  abrir: '<path d="M21 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h6"/><path d="m21 3-9 9"/><path d="M15 3h6v6"/>',
  listaMais: '<path d="M16 5H3"/><path d="M11 12H3"/><path d="M16 19H3"/><path d="M18 9v6"/><path d="M21 12h-6"/>',
  despertador: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2"/><path d="M5 3 2 6"/><path d="m22 6-3-3"/><path d="M6.38 18.7 4 21"/><path d="M17.64 18.67 20 21"/>',
  relogioMais: '<path d="M12 6v6l3.644 1.822"/><path d="M16 19h6"/><path d="M19 16v6"/><path d="M21.92 13.267a10 10 0 1 0-8.653 8.653"/>',
  calOk: '<path d="M8 2v3"/><path d="M16 2v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="m9 15 2 2 4-4"/>',
  avancar: '<path d="m6 17 5-5-5-5"/><path d="m13 17 5-5-5-5"/>',
  estrela: '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.12 2.12 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16z"/>',
  pessoaMais: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" x2="19" y1="8" y2="14"/><line x1="22" x2="16" y1="11" y2="11"/>',
  sinoMais: '<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M15 8h6"/><path d="M18 5v6"/><path d="M20.002 14.464a9 9 0 0 0 .738.863A1 1 0 0 1 20 17H4a1 1 0 0 1-.74-1.673C4.59 13.956 6 12.499 6 8a6 6 0 0 1 8.75-5.332"/>',
  /* V3.05.55: filtros do Calendário (ícones do Lucide, escolhidos pelo Tulio em 23/12) */
  coracao: '<path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5"/>',
  foguete: '<path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/><path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09"/><path d="M9 12a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.4 22.4 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 .05 5 .05"/>',
  playCirc: '<path d="M9 9.003a1 1 0 0 1 1.517-.859l4.997 2.997a1 1 0 0 1 0 1.718l-4.997 2.997A1 1 0 0 1 9 14.996z"/><circle cx="12" cy="12" r="10"/>',
  mapa: '<path d="M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z"/><path d="M15 5.764v15"/><path d="M9 3.236v15"/>',
  okCirc: '<path d="M21.801 10A10 10 0 1 1 17 3.335"/><path d="m9 11 3 3L22 4"/>',
  cafe: '<path d="M10 2v2"/><path d="M14 2v2"/><path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/><path d="M6 2v2"/>',
  proibido: '<circle cx="12" cy="12" r="10"/><path d="M4.929 4.929 19.07 19.071"/>',
  agendas: '<path d="M12 2v2"/><path d="M15.726 21.01A2 2 0 0 1 14 22H4a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2"/><path d="M18 2v2"/><path d="M2 13h2"/><path d="M8 8h14"/><rect x="8" y="3" width="14" height="14" rx="2"/>',
  faisca: '<path d="M12 2.5v19M3.8 7.25l16.4 9.5M20.2 7.25L3.8 16.75"/>',
  pilula: '<rect x="2.5" y="8" width="19" height="8" rx="4" transform="rotate(-45 12 12)"/><path d="M9.2 9.2l5.6 5.6"/>',
  zoomin: '<circle cx="10" cy="10" r="7"/><path d="M21 21l-6-6M7 10h6M10 7v6"/>',
  zoomout: '<circle cx="10" cy="10" r="7"/><path d="M21 21l-6-6M7 10h6"/>',
  dots: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  clipe: '<path d="M20.5 11.2l-8.3 8.3a5 5 0 0 1-7.1-7.1l8.3-8.3a3.3 3.3 0 0 1 4.7 4.7l-8.3 8.3a1.6 1.6 0 0 1-2.3-2.3l7.6-7.6"/>',
  video: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10.5l5-3v9l-5-3z"/>',
  camera: '<path d="M4 8h3l1.5-2h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  pin: '<path fill="currentColor" stroke="none" d="M9.3 1.5h5.4v8l2.6 3.8v1.4H6.7v-1.4l2.6-3.8zM11.35 14.7h1.3V23h-1.3z"/>',   // pin novo (27/11): cabeça reta, base larga, agulha fina
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M3 3l18 18"/><path d="M10.6 6.1A10 10 0 0 1 12 6c6.5 0 10 6 10 6a17 17 0 0 1-3.2 3.9M6.6 6.6A17 17 0 0 0 2 12s3.5 6 10 6a9.8 9.8 0 0 0 5.4-1.6"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  menos: '<path d="M6.5 12h11"/>',
  ok: '<path d="m5 12.5 4.5 4.5L19 7"/>',   // só o check, sem caixa (to-do no calendário)
  check: '<path d="M9 11l3 3 8-8"/><path d="M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9"/>',
  doc: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  money: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M7 12h.01M17 12h.01"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor" stroke="none"/>',
  pause: '<rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none"/>',
  switchplay: '<path d="M4.5 9.5A8 8 0 0 1 18.5 7"/><path d="M18.5 7l1-3.5M18.5 7l-3.5.5"/><path d="M19.5 14.5A8 8 0 0 1 5.5 17"/><path d="M5.5 17l-1 3.5M5.5 17l3.5-.5"/><path d="M10 8.5v7l5.5-3.5z" fill="currentColor" stroke="none"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none"/>',
  plus: '<path class="ico-mais" d="M12 5v14M5 12h14"/>',
  scissors: '<circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><path d="M8 7.5L20 18M8 16.5L20 6"/>',
  wand: '<path d="M5 19L16 8M14.5 4.5v3M19.5 9.5h-3M18 3.5l.5 1.5 1.5.5-1.5.5-.5 1.5-.5-1.5L16 5.5l1.5-.5z"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  chevL: '<path d="M15 6l-6 6 6 6"/>', chevR: '<path d="M9 6l6 6-6 6"/>', chevD: '<path d="M6 9l6 6 6-6"/>', chevU: '<path d="M6 15l6-6 6 6"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  table: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 10v10"/>',
  board: '<rect x="3" y="4" width="5" height="16" rx="1"/><rect x="10" y="4" width="5" height="10" rx="1"/><rect x="17" y="4" width="4" height="13" rx="1"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
  grip: '<circle cx="9" cy="6" r="1.2"/><circle cx="15" cy="6" r="1.2"/><circle cx="9" cy="12" r="1.2"/><circle cx="15" cy="12" r="1.2"/><circle cx="9" cy="18" r="1.2"/><circle cx="15" cy="18" r="1.2"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  bell: '<path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  filter: '<path d="M4 6h16M7 12h10M10 18h4"/>',
  cols: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16M15 4v16"/>',
  sort: '<path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4"/>',
  hash: '<path d="M5 9h14M5 15h14M10 4L8 20M16 4l-2 16"/>',
  text: '<path d="M4 6h16M4 12h10M4 18h13"/>',
  tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.3"/>',
  spin: '<path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
  arrowIn: '<path d="M14 4h5a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-5M3 12h11M10 8l4 4-4 4"/>',
  calc: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01M8 18h.01M12 18h4"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  mensagem: '<path d="M21 11.500a8.500 8.500 0 0 1-12.300 7.600L3 21l1.900-5.700A8.500 8.500 0 1 1 21 11.500z"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
  alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>',
  arrowR: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
  db: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>'
};
const icon = (n, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;

/* V3.05.64 (Tulio 24/12): botão do cartão do cronômetro. No computador é um círculo com o ícone, e o nome abre ao passar o mouse;
   no celular aparece o nome. w = largura do nome em px. */
const tcBtn = (nome, ic, w, attrs, dica, cls = '') => `<button class="btn tc-ic ${cls}" ${attrs} aria-label="${esc(nome)}" data-tip="${esc(typeof focoAtual === 'function' && focoAtual() ? `${nome}\n${dica}` : dica)}" style="--w:${w}px">${icon(ic)}<span class="pl-fn">${esc(nome)}</span></button>`;
/* Os ícones do cronômetro, centralizados e SEMPRE numa linha só (Tulio 28/12). Com 6 (quando há "Concluir etapa"), a classe seis encolhe os vizinhos para o nome aberto caber. */
const tcLinhas = (bs) => { const l = bs.filter(Boolean); return `<div class="tc-linha${l.length > 5 ? ' seis' : ''}">${l.join('')}</div>`; };
/* V3.05.57 (Tulio 23/12): períodos com ícone. Folha de calendário com o número de dias (1, 7, 15, 31), Ano = 12 com uma folha atrás,
   Período = seta dos dois lados. O escolhido fica com o nome aberto; com o mouse em outro, o nome dele abre e o do escolhido recolhe
   (um aberto por vez). PER_W = largura do nome em px: a caixa tem largura fixa (--cx) e nada em volta se mexe. */
const PER_W = { dia: 23, semana: 53, q15: 45, mes: 31, ano: 30, custom: 51, tarefas: 49,
  tudo: 32, projetos: 53, tipos: 34, pausas: 43, programas: 67, arquivos: 56 };   // abas do relatório do Time Sheet (V3.05.63)
const perIcon = (k) => { const T = (t, x, y, z) => `<text x="${x}" y="${y + z * .36}" text-anchor="middle" font-size="${z}" font-weight="700" fill="currentColor" stroke="none">${t}</text>`;
  const folha = '<rect x="3" y="4" width="18" height="18" rx="3"/><path d="M8 2v3M16 2v3"/>';
  const varios = (n) => '<rect x="2" y="7" width="16" height="15" rx="3"/><path d="M6.5 3H19a3 3 0 0 1 3 3v11.5"/>' + T(n, 10, 14.5, 10);
  const d = { dia: folha + T('1', 12, 13, 11), semana: folha + T('7', 12, 13, 11), q15: folha + T('15', 12, 13, 10), mes: folha + T('31', 12, 13, 10),
    ano: varios('12'), custom: folha + '<path d="M7.5 13.5h9M10 11l-2.5 2.5L10 16M14 11l2.5 2.5L14 16"/>', tarefas: ICONS.list,
    tudo: '<circle cx="12" cy="12" r="9"/>', projetos: ICONS.folder, tipos: ICONS.tag, pausas: '<circle cx="12" cy="12" r="9"/><path d="M10 9v6M14 9v6"/>',
    programas: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9h18M6.5 6.5h.01M9.5 6.5h.01"/>', arquivos: ICONS.doc,
    // V3.05.66: Financeiro, Projetos, Receita, Análises e Uso do app
    d90: folha + T('90', 12, 13, 9.5), mesant: folha + '<path d="M16.5 13.5h-9M10.5 10.5l-3 3 3 3"/>', tabela: ICONS.table, quadro: ICONS.board, lista: ICONS.list, cal: ICONS.cal,
    cat: '<path d="M12 3l4.5 7.5h-9z"/><circle cx="7" cy="17.5" r="3.5"/><rect x="13.5" y="14" width="7" height="7" rx="1.5"/>',
    meio: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6.5 15h3"/>',
    conta: '<circle cx="7" cy="9" r="3"/><path d="M2 20a5 5 0 0 1 10 0M15 20V6a1.5 1.5 0 0 1 1.5-1.5H20A1.5 1.5 0 0 1 21.500 6v14zM18.250 9h.01M18.250 13h.01"/>',
    onde: '<path d="M12 21.500s7-6.200 7-11.500a7 7 0 1 0-14 0c0 5.300 7 11.500 7 11.500z"/><circle cx="12" cy="10" r="2.500"/>',
    normal: '<path d="M5 20V10M12 20V4M19 20v-7"/>',
    saldo: '<path d="M3 17l6-6 4 4 8-9M15.500 6H21v5.500"/>',
    saldodia: '<path d="M4.500 16.500l5-6 5 4 5-8"/><circle cx="4.500" cy="16.500" r="1.800"/><circle cx="9.500" cy="10.500" r="1.800"/><circle cx="14.500" cy="14.500" r="1.800"/><circle cx="19.500" cy="6.500" r="1.800"/>',
    agencia: '<path d="M5 21V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v16M16 9h2a2 2 0 0 1 2 2v10M3 21h18M9 7.5h3M9 11.5h3M9 15.5h3"/>',
    cliente: '<circle cx="12" cy="8" r="4"/><path d="M4.5 21a7.5 7.5 0 0 1 15 0"/>',
    tarefa: '<rect x="3.500" y="3.500" width="17" height="17" rx="3.500"/><path d="M8 12.200l2.800 2.800L16 9.500"/>',
    sempre: '<path d="M12 12c-1.8-2.6-3.3-4-5.2-4a4 4 0 0 0 0 8c1.9 0 3.4-1.4 5.2-4 1.8-2.6 3.3-4 5.2-4a4 4 0 0 1 0 8c-1.9 0-3.4-1.4-5.2-4z"/>',
    ese: '<path d="M12 20v-6M12 14C12 9 5 11 5 4M12 14c0-5 7-3 7-10M2.500 6.500L5 4l2.500 2.500M16.500 6.500L19 4l2.500 2.500"/>',
    horarios: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
    // tipos de gráfico do relatório (graficos-tempo.js)
    'rb-atual': '<rect x="3" y="8" width="18" height="8" rx="4"/><path d="M9 8v8M14 8v8"/>', 'rb-luz': '<rect x="3" y="8.500" width="8" height="7" rx="3.500" fill="currentColor"/><path d="M11 12h4"/><rect x="15" y="8.500" width="6" height="7" rx="3" fill="currentColor"/>',
    'g-rosca': '<path d="M21 12a1 1 0 0 0 1-1 10 10 0 0 0-9-9 1 1 0 0 0-1 1v8a1 1 0 0 0 1 1z"/><path d="M21.200 15.900A10 10 0 1 1 8 2.800"/>',
    'g-linhas': '<path d="M3 6h9M8 12h11M5 18h7M16.500 18H21"/>', 'g-colunas': '<path d="M5 20v-7M12 20V4M19 20V9"/>',
    'g-calendario': [4, 10, 16].flatMap(y => [4, 10, 16].map(x => `<rect x="${x}" y="${y}" width="4" height="4" rx="1.2" fill="currentColor" stroke="none"/>`)).join(''),
    espera: '<path d="M7 3h10M7 21h10M8 3v3.500l4 5.500 4-5.500V3M8 21v-3.500l4-5.500 4 5.500V21"/>',
    retro: '<path d="M11 6l-6 6 6 6M19 6l-6 6 6 6"/>',
    mac: '<rect x="4.500" y="5" width="15" height="10.500" rx="2"/><path d="M2 19h20"/>',
    celular: '<rect x="6.500" y="2.500" width="11" height="19" rx="2.500"/><path d="M11 18.500h2"/>',
    navegador: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.500 2.500 3.800 5.600 3.800 9s-1.300 6.500-3.800 9c-2.500-2.500-3.800-5.600-3.800-9S9.500 5.500 12 3z"/>',
  }[k] || (/^m\d+$/.test(k) ? varios(k.slice(1)) : '');   // m3, m6… = folha com outra atrás e o número de meses
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`; };
/* Nomes das telas da V3.05.66: a mesma chave de ícone aparece com nomes diferentes ("Ano" e "1 ano"), então a largura vai pelo nome. */
const PER_NW = { 'Atual': 36, 'Trilhas': 44, 'Luz': 24, 'Colunas': 53, 'Mês passado': 82, '3 meses': 52, '6 meses': 53, 'Últimos 3 meses': 103, 'Últimos 6 meses': 104, '1 ano': 33, '90 dias': 48, 'Meses escolhidos': 112, 'Tudo': 33, 'Sempre': 50, 
  'Categoria': 64, 'Meio': 33, 'PF / PJ': 42, 'Onde foi': 55, 'Normal': 48, 'Saldo': 38, 'Saldo detalhado': 103, 'Tabela': 43, 'Quadro': 49, 'Lista': 32, 'Calendário': 70, 
  'Agência': 53, 'Cliente': 47, 'Projeto': 48, 'Tarefa': 40, 'Tipo de trabalho': 102, 'E se…': 36, 'Seus horários': 86, 'Retrospectiva': 89, 'Espera do cliente': 113, 'Todos': 40, 'Mac': 28, 'Celular': 46, 'Navegador': 70 };
const perW = (i) => { const n = (i.nome.match(/^Últimos (\d+) meses$/) || [])[1]; return n ? PER_NW['Últimos 6 meses'] + 8 * (n.length - 1) : PER_NW[i.nome] || PER_W[i.k]; };   // "Últimos X meses" tem X livre
/* itens = [{ k, nome, on, attrs, sep }] (sep = tracinho antes do botão); cls 'per-tx' = no celular continua em texto */
const perSeg = (itens, rotulo, cls = '', dica = '') => `<div class="per-cx ${cls}" ${dica ? `data-tip="${esc(dica)}"` : ''} style="--n:${itens.length};--m:${Math.max(...itens.map(perW)) + 12 + 13 * itens.filter(i => i.sep).length}px"><div class="seg per-seg" role="group" aria-label="${esc(rotulo)}">${itens.map(i => `${i.sep ? '<span class="per-sep" aria-hidden="true"></span>' : ''}<button type="button" class="per-b${i.on ? ' on' : ''}" aria-pressed="${!!i.on}" ${i.attrs} style="--w:${perW(i)}px">${perIcon(i.k)}<span class="pl-fn">${esc(i.nome)}</span></button>`).join('')}</div></div>`;
/* Atalho: pares [valor, nome, ícone] de um grupo que troca um valor só. */
const perTx = (pares, cur, act, rotulo, dica) => perSeg(pares.map(([v, nome, k]) => ({ k, nome, on: cur === v, attrs: `data-act="${act}" data-v="${v}"` })), rotulo, 'per-ts per-tx', dica);

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

function tag(name, color, opts = {}) {
  if (!name) return '<span class="faint">—</span>';
  return `<span class="tag tg ${opts.pill ? 'pill' : ''} ${opts.upper ? 'upper' : ''}${opts.cls ? ' ' + opts.cls : ''}" style="${cssTb(color)}${opts.fg ? ';color:' + opts.fg : ''}">${esc(name)}</span>`;
}
/* cor da letra: opcional, guardada à parte (não entra na paleta). Sem escolha = padrão do tema. */
const partyFg = (kind, id) => (db.setting('textColors', {}) || {})[`${kind}:${id}`] || null;
function setPartyFg(kind, id, c) { const m = { ...(db.setting('textColors', {}) || {}) }; const k = `${kind}:${id}`; if (c) m[k] = c; else delete m[k]; db.setSetting('textColors', m); db.emit(); }
/* Sigla do cliente: nome de até 4 letras fica inteiro (EGB, APPS); com mais palavras, as iniciais (Bem Brasil = BB); senão, as 3 primeiras letras. */
function siglaAuto(nome) {
  const n = String(nome || '').trim().toUpperCase(); if (n.length <= 4) return n;
  const w = n.split(/[^\p{L}\p{N}]+/u).filter(x => x && !['DE', 'DA', 'DO', 'DAS', 'DOS', 'E'].includes(x));
  return w.length > 1 ? w.slice(0, 3).map(x => x[0]).join('') : (w[0] || n).slice(0, 3);
}
/* A sigla escrita no cadastro vale mais que a automática; vazia (ou igual à automática) volta para a automática. */
const clientSigla = (c) => c ? (db.setting('clienteSiglas', {}) || {})[c.id] || siglaAuto(c.name) : '';
function setClientSigla(c, v) {
  const s = String(v || '').toUpperCase().replace(/[^\p{L}\p{N}]/gu, '').slice(0, 4), m = { ...(db.setting('clienteSiglas', {}) || {}) };
  if ((m[c.id] || '') === (s === siglaAuto(c.name) ? '' : s)) return;
  if (s && s !== siglaAuto(c.name)) m[c.id] = s; else delete m[c.id];
  db.setSetting('clienteSiglas', m); db.emit();
}
/* V3.04.77 (Tulio): "Iniciado" = tarefa/projeto que já tem sessões mas não foi concluído (status que você escolhe).
   "Em andamento" NÃO é status: aparece no lugar dele só enquanto há sessão gravando naquela tarefa/projeto
   (pílula branca, contorno e texto vermelhos, bolinha vermelha piscando). Pausou ou encerrou: volta a mostrar o status. */
function statusLive(ent) {
  if (!ent || typeof openEntries !== 'function') return false;
  const run = openEntries().filter(e => e.state === 'running'); if (!run.length) return false;
  if (ent.task) return run.some(e => e.task_id === ent.task.id || (e.task_id && db.get('tempo_tasks', e.task_id)?.parent_id === ent.task.id));
  if (ent.project) return run.some(e => e.project_id === ent.project.id);
  return false;
}
function statusLiveTag(id, ent, pill = true) {
  const s = db.get('tempo_status_options', id); if (!s || s.kind !== 'work' || ['done', 'cancelled'].includes(s.category)) return '';
  return statusLive(ent) ? tag('Em andamento', s.color, { pill, cls: 'st-and st-pil' }) : '';
}
function statusTag(id, pill = true, ent = null) { const live = ent ? statusLiveTag(id, ent, pill) : ''; if (live) return live; const s = db.get('tempo_status_options', id); return s ? tag(s.name, s.color, { pill, cls: 'st-pil' }) : '<span class="faint">—</span>'; }   // st-pil: a troca de status anima (js/animacoes-4.js, E2d)
function wtTag(id) { const w = db.get('tempo_work_types', id); return w ? tag(w.name, w.color) : ''; }
function clientTag(c, opts = {}) {
  if (!c) return '<span class="faint">—</span>';
  const a = db.get('tempo_agencies', c.agency_id);
  return `<span class="ctag">${a && agencyAbbr(a) ? `<span class="tag tg abbr" style="${cssTb(a.color)}${partyFg('agency', a.id) ? ';color:' + partyFg('agency', a.id) : ''}" data-tip="${esc(a.name)}">${esc(agencyAbbr(a))}</span>` : ''}<span class="tag tg" style="${cssTb(c.color)}${partyFg('client', c.id) ? ';color:' + partyFg('client', c.id) : ''}">${esc(c.name)}</span></span>`;
}
function agencyTag(a) { return a ? tag(a.name, a.color, { upper: true, fg: partyFg('agency', a.id) }) : '<span class="faint small">Direto</span>'; }

function options(list, selected, { empty, emptyLabel = '—', label = (x) => x.name, value = (x) => x.id } = {}) {
  let h = empty ? `<option value="">${esc(emptyLabel)}</option>` : '';
  list.forEach(x => { const v = value(x); h += `<option value="${esc(v)}" ${String(v) === String(selected ?? '') ? 'selected' : ''}>${esc(label(x))}</option>`; });
  return h;
}
const swatchPicker = colorPicker;

/* ---------- toque que segura a rolagem ----------
   Um "touchmove" que pode cancelar a rolagem (não passivo) preso no documento inteiro faz o celular esperar o
   JavaScript a cada movimento do dedo, em qualquer tela: a rolagem engasga. Por isso esses ouvintes ficam só nos
   elementos que precisam (grade do calendário, tarefa arrastável), ligados sozinhos quando aparecem na tela. */
const TOQUES = [];
function toqueAtivo(sel, fn) { TOQUES.push({ sel, fn, k: '_tq' + TOQUES.length }); ligaToquesLogo(); }
function ligaToques() { TOQUES.forEach(t => document.querySelectorAll(t.sel).forEach(el => { if (el[t.k]) return; el[t.k] = 1; el.addEventListener('touchmove', t.fn, { passive: false }); })); }
let _tqPend = false;
function ligaToquesLogo() { if (_tqPend || typeof requestAnimationFrame === 'undefined') return; _tqPend = true; requestAnimationFrame(() => { _tqPend = false; ligaToques(); }); }
if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined' && document.documentElement) new MutationObserver(() => { if (TOQUES.length) ligaToquesLogo(); }).observe(document.documentElement, { childList: true, subtree: true });

/* ---------- modal / drawer ---------- */
const layers = [];
function openLayer({ kind = 'modal', wide = false, html, onMount, onClose, render }) {
  const ov = document.createElement('div');
  ov.className = 'overlay' + (kind === 'modal' ? ' center' : '');
  const box = document.createElement('div');
  box.className = kind === 'modal' ? 'modal' + (wide ? ' wide' : '') : 'drawer';
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
  ov.appendChild(box); document.body.appendChild(ov);
  const layer = { ov, box, onClose, render, close: () => closeLayer(layer) };
  layers.push(layer);
  layer.refresh = (suave, soSeMudou) => { if (layer.render) {
    // atualização em segundo plano (janela "ao vivo"): mexe só no que mudou, para a rolagem continuar na janela e não passar para a página de baixo
    // V3.04.56: vindo de uma mudança de dados que não altera nada nesta janela, não mexe em nada
    if (suave === true && typeof paint === 'function' && !window.TEMPO_NO_MORPH) { const h = layer.render(layer); if (soSeMudou && box._tempoHtml === h) return; paint(box, h); box._tempoHtml = h; onMount && onMount(layer); return; }
    const st = box.querySelector('.db')?.scrollTop; box.innerHTML = box._tempoHtml = layer.render(layer); const b = box.querySelector('.db'); if (b && st) b.scrollTop = st; onMount && onMount(layer); } };
  box.innerHTML = box._tempoHtml = html || (render ? render(layer) : '');
  ov.addEventListener('mousedown', (e) => { if (e.target === ov) layer.close(); });
  onMount && onMount(layer);
  // V3.05.103: toda janela central sobe e se monta (no celular, a folha sobe da borda); o microtask espera quem a abriu terminar de montá-la
  if (kind === 'modal' && typeof anJanelaSobe === 'function') queueMicrotask(() => { if (layer.ov.isConnected) anJanelaSobe(layer); });
  setTimeout(() => { const toque = window.matchMedia && window.matchMedia('(pointer: coarse)').matches; const f = box.querySelector('[autofocus]') || (toque ? null : box.querySelector('input:not([type=hidden]),select,textarea')); if (f && kind === 'modal') f.focus(); }, 30);
  return layer;
}
function closeLayer(layer) {
  const i = layers.indexOf(layer); if (i < 0) return;
  layers.splice(i, 1); if (!(typeof anSalvou === 'function' && anSalvou(layer)) && !(typeof anGavetaFecha === 'function' && anGavetaFecha(layer)) && !(typeof anJanelaDesce === 'function' && anJanelaDesce(layer))) layer.ov.remove(); layer.onClose && layer.onClose();
}
const topLayer = () => layers[layers.length - 1];
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && layers.length) { topLayer().close(); } });
/* Ctrl+Z / ⌘Z desfaz a última alteração de dados (fora de campos de texto, onde o desfazer é do próprio campo). */
document.addEventListener('keydown', (e) => {
  if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey || (e.key || '').toLowerCase() !== 'z') return;
  const t = e.target;
  if (t && (t.isContentEditable || t.closest?.('input, textarea, select, [contenteditable="true"]'))) return;
  e.preventDefault();
  if (db.undo()) toast('Alteração desfeita'); else toast('Nada para desfazer');
});

/* extra (V3.04.83): botões a mais [chave, rótulo, dica]; clicar num deles resolve com a chave (texto) em vez de true/false. */
function confirmBox({ title, body, ok = 'Confirmar', no = 'Cancelar', danger = false, padraoNao = false, verde = false, extra = [] }) {
  return new Promise(res => {
    let done = false;
    const l = openLayer({
      html: `<div class="dh"><h2>${esc(title)}</h2></div><div class="db"><div>${body}</div></div>
      <div class="df">${extra.map(([k, r, d]) => `<button class="btn" data-x="${esc(k)}"${d ? ` data-tip="${esc(d)}"` : ''}>${esc(r)}</button>`).join('')}<button class="btn ${padraoNao ? 'primary' : ''}" data-x="no" ${padraoNao ? 'autofocus' : ''}>${esc(no)}</button><button class="btn ${verde ? 'ok' : danger ? 'danger solid' : (padraoNao ? '' : 'primary')}" data-x="yes" ${padraoNao ? '' : 'autofocus'}>${verde ? icon('ok') + ' ' : ''}${esc(ok)}</button></div>`,
      onClose: () => { if (!done) res(false); }
    });
    l.box.addEventListener('click', (e) => { const b = e.target.closest('[data-x]'); if (!b) return; done = true; res(b.dataset.x === 'yes' ? true : b.dataset.x === 'no' ? false : b.dataset.x); l.close(); });
  });
}

/* Confirmação forte (V3.04.40): mostra o impacto e pede a senha da conta antes de uma ação que apaga dados.
   extra: HTML com campos [data-campo] (ex.: para onde mover os clientes). Resolve com os campos ({} se não houver) ou null se cancelar.
   Sem conexão com o Supabase (modo demonstração), pede para digitar EXCLUIR. */
function senhaBox({ title, body, ok = 'Excluir', extra = '' }) {
  const cli = db.adapter && db.adapter.client;
  return new Promise(res => {
    let done = false;
    const campo = cli ? `<div class="field"><label for="sb-senha">Senha da sua conta</label><input id="sb-senha" type="password" class="input" autocomplete="current-password" placeholder="Digite a senha para confirmar"></div>`
      : `<div class="field"><label for="sb-senha">Digite EXCLUIR para confirmar</label><input id="sb-senha" type="text" class="input" autocomplete="off"></div>`;
    const l = openLayer({
      html: `<div class="dh"><h2>${esc(title)}</h2></div><div class="db"><div class="stack">${body ? `<div>${body}</div>` : ''}${extra}${campo}<div class="small sb-erro" role="alert"></div></div></div>
      <div class="df"><button class="btn" data-x="no">Cancelar</button><button class="btn danger solid" data-x="yes">${esc(ok)}</button></div>`,
      onClose: () => { if (!done) res(null); }
    });
    const inp = l.box.querySelector('#sb-senha'), erro = l.box.querySelector('.sb-erro'), btn = l.box.querySelector('[data-x="yes"]');
    setTimeout(() => inp && inp.focus(), 30);
    const conferir = async () => {
      const v = inp.value; erro.textContent = '';
      if (!cli) { if (v.trim().toUpperCase() !== 'EXCLUIR') { erro.textContent = 'Digite EXCLUIR para confirmar.'; return; } }
      else {
        if (!v) { erro.textContent = 'Digite a senha.'; return; }
        btn.disabled = true; erro.textContent = 'Conferindo…';
        try {
          const email = (await cli.auth.getSession()).data?.session?.user?.email;
          const r = email ? await cli.auth.signInWithPassword({ email, password: v }) : { error: { message: 'sem sessão' } };
          if (r.error) { btn.disabled = false; erro.textContent = 'Senha incorreta.'; inp.select(); return; }
        } catch (e) { btn.disabled = false; erro.textContent = 'Não deu para conferir a senha agora. Tente de novo.'; return; }
      }
      const campos = {}; l.box.querySelectorAll('[data-campo]').forEach(c => { campos[c.dataset.campo] = c.value; });
      done = true; l.close(); res(campos);
    };
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); conferir(); } });
    l.box.addEventListener('click', (e) => { const b = e.target.closest('[data-x]'); if (!b) return; if (b.dataset.x === 'yes') return conferir(); done = true; res(null); l.close(); });
  });
}

/* Pergunta com várias respostas: resolve com o id da opção escolhida, ou null se fechar. */
function escolhaBox({ title, body, opcoes }) {
  return new Promise(res => {
    let done = false;
    const l = openLayer({
      html: `<div class="dh"><h2>${esc(title)}</h2></div><div class="db"><div>${body}</div></div>
      <div class="df"><button class="btn" data-x="">Cancelar</button>${opcoes.map((o, i) => `<button class="btn ${i === opcoes.length - 1 ? 'primary' : ''}" data-x="${esc(o.id)}">${esc(o.label)}</button>`).join('')}</div>`,
      onClose: () => { if (!done) res(null); }
    });
    l.box.addEventListener('click', (e) => { const b = e.target.closest('[data-x]'); if (!b) return; done = true; res(b.dataset.x || null); l.close(); });
  });
}

function toast(msg, opts = {}) {
  let host = $('.toasts'); if (!host) { host = document.createElement('div'); host.className = 'toasts'; host.setAttribute('aria-live', 'polite'); document.body.appendChild(host); }
  const t = document.createElement('div'); t.className = 'toast' + (opts.cls ? ' ' + opts.cls : '');
  t.innerHTML = msg;
  if (opts.actions) {
    const row = document.createElement('div'); row.className = 'row';
    opts.actions.forEach(a => { const b = document.createElement('button'); b.className = 'btn sm ' + (a.primary ? 'primary' : ''); b.textContent = a.label; b.onclick = () => { a.run(); t.remove(); }; row.appendChild(b); });
    t.appendChild(row);
  }
  host.appendChild(t); if (typeof anToast === 'function') anToast(t, opts);
  const plain = [...host.children].filter(x => !x.classList.contains('rem')); if (plain.length > 2) plain[0].remove();
  if (!opts.sticky) setTimeout(() => t.remove(), opts.ms || 2600);
  return t;
}

function formData(root) {
  const o = {};
  $$('input[name],select[name],textarea[name]', root).forEach(el => {
    if (el.type === 'checkbox') { if (el.dataset.multi) { (o[el.name] ||= []); if (el.checked) o[el.name].push(el.value); } else o[el.name] = el.checked; }
    else if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; }
    else if (el.dataset.money !== undefined) o[el.name] = moneyVal(el);
    else o[el.name] = el.value;
  });
  return o;
}

/* ---------- ações por delegação ---------- */
const ACTIONS = {};
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  // link de verdade dentro de uma célula/linha clicável: deixa o navegador abrir (antes o clique da célula engolia o link)
  const a = e.target.closest('a[href]'); if (a && a !== el && el.contains(a) && !a.dataset.act && !/^#?$/.test(a.getAttribute('href'))) return;
  const fn = ACTIONS[el.dataset.act]; if (!fn) return;
  e.preventDefault(); fn(el, e);
});
const CHANGES = {};
document.addEventListener('change', (e) => { const el = e.target.closest('[data-on]'); if (el && CHANGES[el.dataset.on]) CHANGES[el.dataset.on](el, e); });
document.addEventListener('input', (e) => { const el = e.target.closest('[data-input]'); if (el && CHANGES[el.dataset.input]) CHANGES[el.dataset.input](el, e); });
// Enter num campo de data confirma o que está digitado (sai do campo e dispara a mudança), sem reabrir o seletor.
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches && e.target.matches('input[type="date"], input[type="datetime-local"]')) { e.preventDefault(); e.target.blur(); } });
// Campo de data vazio: ao clicar, mostra a data de hoje como sugestão; digitar troca só a parte digitada.
// Se sair sem mexer, volta a ficar vazio.
document.addEventListener('focusin', (e) => {
  const el = e.target; if (!el.matches || !el.matches('input[type="date"]') || el.matches('.dcurta-n') || el.value) return;
  el.dataset.prefill = '1'; el.value = ymd(new Date());
}, true);
document.addEventListener('input', (e) => { if (e.target.dataset && e.target.dataset.prefill) e.target.dataset.touched = '1'; }, true);
document.addEventListener('focusout', (e) => {
  const el = e.target; if (!el.dataset || !el.dataset.prefill) return;
  if (!el.dataset.touched) el.value = '';
  delete el.dataset.prefill; delete el.dataset.touched;
}, true);

ACTIONS['pick-swatch'] = (el) => {
  const wrap = el.closest('.swatches'); $$('.swatch', wrap).forEach(s => s.classList.toggle('on', s === el));
  const inp = wrap.querySelector('input[type=hidden]'); inp.value = el.dataset.color; inp.dispatchEvent(new Event('change', { bubbles: true }));
};
ACTIONS['close-layer'] = () => topLayer()?.close();

/* "Bruto · trabalho · pausas" com dica em cada número (o que é e de onde vem). */
function btpLineHTML(bruto, trab, pausa, { cap = false, extra = '' } = {}) {
  const pct = (v) => (bruto > 0 ? Math.round(v / bruto * 100) : 0) + '%';
  const w = (t) => (cap ? t[0].toUpperCase() + t.slice(1) : t);
  return `<span data-tip="${esc(`Bruto ${fmtDur(bruto)}\nDo início ao fim das sessões, sem contar duas vezes o mesmo horário. Inclui as pausas.`)}">${w('bruto')} ${fmtDur(bruto)}</span> · <span data-tip="${esc(`Trabalho ${fmtDur(trab)} · ${pct(trab)} do bruto\nSó o tempo trabalhado: bruto menos as pausas.${extra}`)}">trabalho ${fmtDur(trab)}</span> · <span data-tip="${esc(`Pausas ${fmtDur(pausa)} · ${pct(pausa)} do bruto\nParado, tela bloqueada, Mac dormindo, WhatsApp e pausas manuais. Pausa nunca é trabalho.`)}">pausas ${fmtDur(pausa)}</span>`;
}

/* Prazo rápido: "Hoje", "Amanhã" (só no To-Do) e "em X dias" ao lado de qualquer campo de data de prazo.
   O bloco fica dentro de um elemento com data-dias-wrap, junto do input type="date" que ele preenche
   (hoje + X dias corridos). Dispara input e change para cada tela salvar do seu jeito. */
function emDiasHTML(atalhos) {
  return `<span class="em-dias">${atalhos ? `<button type="button" class="btn sm" data-dias="0">Hoje</button><button type="button" class="btn sm" data-dias="1">Amanhã</button>` : ''}<span class="em-dias-x small muted">em <input type="number" min="0" max="999" step="1" class="input sm" data-dias-n aria-label="Prazo em quantos dias a partir de hoje" data-tip="Prazo em X dias a partir de hoje (dias corridos)" placeholder="X"> dias</span></span>`;
}
function emDiasSet(from, n) {
  const w = from.closest('[data-dias-wrap]'); const inp = w && w.querySelector('input[type="date"]'); if (!inp) return;
  const d = new Date(); d.setDate(d.getDate() + n); const v = ymd(d);
  if (inp.value === v) return;
  inp.value = v; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true }));
}
function emDiasApply(el) { const n = parseInt(el.value, 10); if (Number.isFinite(n) && n >= 0) emDiasSet(el, n); }
document.addEventListener('click', (e) => { const b = e.target.closest('[data-dias]'); if (b) { e.preventDefault(); emDiasSet(b, Number(b.dataset.dias)); } });
document.addEventListener('change', (e) => { const el = e.target.closest && e.target.closest('[data-dias-n]'); if (el) emDiasApply(el); });
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches && e.target.matches('[data-dias-n]')) { e.preventDefault(); emDiasApply(e.target); } });

/* V3.04.01 — Data curta (dd/mm) para a agenda: to-do, compromisso, planejamento, Rafa e lembretes.
   Mostra um campo de texto curto e guarda o valor num input type="date" escondido logo ao lado, que leva
   id, data-on e os outros atributos: o resto do código continua lendo e ouvindo o input de data como antes.
   Digite só os números: 2412 vira 24/12 (ano atual, ou o próximo se a data já passou há mais de 6 meses);
   241227 vira 24/12/27. Outro ano aparece como dd/mm/aa. O botão de calendário abre o seletor do sistema. */
function dcurtaTxt(v) {
  const m = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); if (!m) return '';
  return Number(m[1]) === new Date().getFullYear() ? `${m[3]}/${m[2]}` : `${m[3]}/${m[2]}/${m[1].slice(2)}`;
}
function dcurtaParse(s) {
  s = String(s || '').trim(); if (!s) return '';
  let m = s.match(/^(\d{1,2})\s*[/.-]\s*(\d{1,2})(?:\s*[/.-]\s*(\d{2}|\d{4}))?$/);
  if (!m) { const g = s.replace(/\D/g, ''); if (g.length === 4 || g.length === 6 || g.length === 8) m = [s, g.slice(0, 2), g.slice(2, 4), g.slice(4) || undefined]; else return null; }
  const d = Number(m[1]), mo = Number(m[2]); let y = m[3] ? (m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : null;
  if (!y) { const hoje = new Date(); hoje.setHours(0, 0, 0, 0); y = hoje.getFullYear(); if (new Date(y, mo - 1, d) < new Date(hoje.getTime() - 183 * 864e5)) y++; }
  const dt = new Date(y, mo - 1, d); if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
  return ymd(dt);
}
/* attrs = atributos do input de data (id, data-on, aria-label…); sm = versão pequena. */
/* Data de outro ano (21/01/27) é mais comprida: o campo alarga (.ano) para o texto não ficar embaixo do ícone do calendário. */
const dcurtaLarga = (t) => { const w = t && t.closest('.dcurta'); if (w) w.classList.toggle('ano', t.value.length > 5); };
function dataCurtaHTML(value, attrs = '', { sm = false, label = 'Data' } = {}) {
  return `<span class="dcurta${sm ? ' sm' : ''}${dcurtaTxt(value).length > 5 ? ' ano' : ''}"><input type="text" class="input${sm ? ' sm' : ''} dcurta-t" inputmode="numeric" maxlength="8" placeholder="dd/mm" autocomplete="off" value="${dcurtaTxt(value)}" aria-label="${esc(label)}" data-tip="Digite só os números: 2412 vira 24/12. Outro ano: 241227"><input type="date" class="dcurta-n" tabindex="-1" aria-hidden="true" value="${esc(value || '')}" ${attrs}><button type="button" class="dcurta-cal" tabindex="-1" aria-label="Abrir calendário" data-tip="Abrir calendário">${icon('calendar')}</button></span>`;
}
function dcurtaCommit(t) {
  const w = t.closest('.dcurta'); const n = w && w.querySelector('.dcurta-n'); if (!n) return;
  const v = dcurtaParse(t.value);
  if (v === null) { t.value = dcurtaTxt(n.value); dcurtaLarga(t); toast('Data inválida: use dd/mm, por exemplo 24/12.'); return; }
  t.value = dcurtaTxt(v); dcurtaLarga(t);
  if (n.value === v) return;
  n.value = v; n.dispatchEvent(new Event('input', { bubbles: true })); n.dispatchEvent(new Event('change', { bubbles: true }));
}
if (typeof document !== 'undefined') {
  const dcSync = (n) => { const x = n.closest('.dcurta')?.querySelector('.dcurta-t'); if (x && document.activeElement !== x) { x.value = dcurtaTxt(n.value); dcurtaLarga(x); } };
  document.addEventListener('input', (e) => {
    const t = e.target; if (!t.matches) return;
    if (t.matches('.dcurta-n')) { dcSync(t); return; }
    if (!t.matches('.dcurta-t')) return;
    // digitando só números, as barras entram sozinhas; quem digita "5/1" escreve do seu jeito
    if (t.value.includes('/') && !/^\d{2}\/\d{0,2}(\/\d{0,2})?$/.test(t.value)) return;
    const g = t.value.replace(/\D/g, '').slice(0, 6);
    t.value = g.length > 4 ? `${g.slice(0, 2)}/${g.slice(2, 4)}/${g.slice(4)}` : g.length > 2 ? `${g.slice(0, 2)}/${g.slice(2)}` : g;
    dcurtaLarga(t);
  }, true);
  document.addEventListener('change', (e) => {
    const t = e.target; if (!t.matches) return;
    if (t.matches('.dcurta-t')) { e.stopPropagation(); dcurtaCommit(t); }
    else if (t.matches('.dcurta-n')) dcSync(t);
  }, true);
  // Enter confirma a data antes de quem estiver ouvindo o Enter (ex.: Salvar do to-do) ler o valor
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches && e.target.matches('.dcurta-t')) dcurtaCommit(e.target); }, true);
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('.dcurta-cal'); if (!b) return;
    e.preventDefault(); const n = b.closest('.dcurta').querySelector('.dcurta-n');
    try { n.showPicker(); } catch (err) { b.closest('.dcurta').querySelector('.dcurta-t').focus(); }
  });
  // o rótulo aponta para o input escondido: manda o foco para o campo de texto
  document.addEventListener('focusin', (e) => { const n = e.target; if (n.matches && n.matches('.dcurta-n')) { const x = n.closest('.dcurta')?.querySelector('.dcurta-t'); if (x) x.focus(); } }, true);
}

/* V3.04.01 — Campo de hora (.hora): texto curto, sempre 00:00, igual em qualquer idioma do sistema
   (o type="time" virava 08:00 AM no Mac em inglês). Digite só os números: 930 vira 09:30, 13 vira 13:00.
   Ao sair do campo a hora é normalizada antes de quem ouve o change ler o valor; inválida volta ao que era. */
function horaNorm(x) {
  const s = String(x || '').trim().toLowerCase(); if (!s) return '';
  const m = s.match(/^(\d{1,2})\s*(?:[:h]\s*(\d{1,2})?)?$/) || s.match(/^(\d{1,2})(\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]), mi = Number(m[2] || 0);
  return h <= 23 && mi <= 59 ? `${pad(h)}:${pad(mi)}` : null;
}
if (typeof document !== 'undefined') {
  document.addEventListener('focusin', (e) => { const t = e.target; if (t.matches && t.matches('input.hora')) t.dataset.antes = t.value; }, true);
  document.addEventListener('input', (e) => {
    const t = e.target; if (!t.matches || !t.matches('input.hora') || t.value.includes(':')) return;
    const g = t.value.replace(/\D/g, '').slice(0, 4);
    t.value = g.length === 4 ? `${g.slice(0, 2)}:${g.slice(2)}` : g;
  }, true);
  const horaFix = (t) => { const v = horaNorm(t.value); if (v === null) { t.value = t.dataset.antes || ''; toast('Hora inválida: use 00:00, por exemplo 09:30.'); } else t.value = v; };
  document.addEventListener('change', (e) => { const t = e.target; if (t.matches && t.matches('input.hora')) horaFix(t); }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches && e.target.matches('input.hora')) horaFix(e.target); }, true);
}

/* V3.05.53 (Tulio: "não consigo mudar o tempo previsto"): quando a máscara reescreve o campo (200 → 2:00), o Mac não dispara
   o "change" ao sair, e o valor digitado se perdia. Aqui o campo que foi digitado e não avisou ninguém avisa ao sair ou no Enter. */
if (typeof document !== 'undefined') {
  const CM = 'input.tk-prev, input.hora'; const ehCM = (t) => !!(t && t.matches && t.matches(CM));
  const avisa = (t) => { if (t._porSalvar) { t._porSalvar = false; t.dispatchEvent(new Event('change', { bubbles: true })); } };
  document.addEventListener('input', (e) => { if (ehCM(e.target)) e.target._porSalvar = true; }, true);
  document.addEventListener('change', (e) => { if (ehCM(e.target)) e.target._porSalvar = false; }, true);
  document.addEventListener('focusout', (e) => { if (ehCM(e.target)) avisa(e.target); }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches && e.target.matches('input.tk-prev') && e.target._porSalvar) { e.preventDefault(); avisa(e.target); } }, true);
}

/* V3.05.53: link da web que abre em outra aba (target=_blank) não abria no app do Mac, porque a janela do app não cria abas.
   No Mac ele vai para o navegador padrão; no navegador e no celular segue como sempre. */
if (typeof document !== 'undefined') document.addEventListener('click', (e) => {
  if (e.defaultPrevented || typeof isMacApp !== 'function' || !isMacApp()) return;
  const a = e.target.closest && e.target.closest('a[target="_blank"][href]'); if (!a || !/^https?:/i.test(a.href)) return;
  try { window.webkit.messageHandlers.tempo.postMessage({ type: 'open', url: a.href }); e.preventDefault(); } catch (err) { /* segue o caminho normal */ }
});

/* Campo de data: clicar em qualquer lugar dele abre o calendariozinho (antes só abria no ícone; na tabela de Projetos nem aparecia) */
if (typeof document !== 'undefined') {
  const abrePicker = (ev) => { const el = ev.target; if (!el || el.tagName !== 'INPUT' || !/^(date|datetime-local|month|time)$/.test(el.type) || el.disabled || el.readOnly) return; try { el.showPicker && el.showPicker(); } catch (e) { /* sem gesto do usuário: ignora */ } };
  document.addEventListener('click', abrePicker, true);
  document.addEventListener('focusin', (ev) => { if (/^(date|datetime-local)$/.test(ev.target?.type || '') && !ev.target.classList.contains('dcurta-n')) abrePicker(ev); }, true);
}

/* V3.04.50: posição de um elemento na tela, também dentro da gaveta do projeto (que usa CSS zoom). O Safari/WebKit (app do Mac)
   devolve o getBoundingClientRect dividido pelo zoom; o Chrome devolve já na tela. Mede a gaveta para saber qual dos dois. */
function rectNaTela(el) {
  const r = el.getBoundingClientRect(); const zEl = el.closest && el.closest('.project-drawer'); if (!zEl) return r;
  const z = parseFloat(getComputedStyle(zEl).zoom) || 1; if (Math.abs(z - 1) < 0.01) return r;
  const d = zEl.getBoundingClientRect(); const w = zEl.offsetWidth;
  if (Math.abs(d.width - w * z) <= Math.abs(d.width - w)) return r;   // já vem na escala da tela
  return { left: r.left * z, top: r.top * z, right: r.right * z, bottom: r.bottom * z, width: r.width * z, height: r.height * z, x: r.left * z, y: r.top * z };
}
