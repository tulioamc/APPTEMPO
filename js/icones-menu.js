/* V3.05.117 — Um ícone para cada item do menu lateral, escolhidos pelo Tulio em 30/12 (desenhos do Lucide), cada um com um gesto curto.
   O gesto acontece uma vez, ao passar o mouse e ao escolher o item (depois que a pílula chega). Nunca em repetição.
   Celular (V3.05.118): sem mouse, os ícones à vista fazem o gesto em cascata quando o menu ou um grupo abre; ao tocar num item, o gesto
   acontece na hora e o menu espera meio segundo para sair. A tela escolhida já está pronta por baixo.
   Ícone novo: desenho em MENU_ICONES, gesto em MENU_GESTOS e `icon: 'menu-<rota>'` no NAV (app.js). */
const MENU_ICONES = {
  timesheet: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  todo: '<path d="M18 6 7 17l-5-5"/><path d="m22 10-7.5 7.5L13 16"/>',
  plano: '<path d="M8 2v3"/><path d="M16 2v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M8 13h.01"/><path d="M12 13h.01"/><path d="M16 13h.01"/><path d="M8 17h.01"/><path d="M12 17h.01"/><path d="M16 17h.01"/>',
  agencias: '<path d="M10 12h4"/><path d="M10 8h4"/><path d="M14 21v-3a2 2 0 0 0-4 0v3"/><path d="M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2"/><path d="M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16"/>',
  clientes: '<path d="M12 12h.01"/><path d="M16 6V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/><path d="M22 13a18.15 18.15 0 0 1-20 0"/><rect width="20" height="14" x="2" y="6" rx="2"/>',
  projects: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
  tasks: '<path d="M13 5h8"/><path d="M13 12h8"/><path d="M13 19h8"/><path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/>',
  contacts: '<path d="M15 13a3 3 0 1 0-6 0"/><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20"/><circle cx="12" cy="8" r="2"/>',
  quotes: '<rect width="16" height="20" x="4" y="2" rx="2"/><line x1="8" x2="16" y1="6" y2="6"/><line x1="16" x2="16" y1="14" y2="18"/><path d="M16 10h.01"/><path d="M12 10h.01"/><path d="M8 10h.01"/><path d="M12 14h.01"/><path d="M8 14h.01"/><path d="M12 18h.01"/><path d="M8 18h.01"/>',
  finance: '<path d="M10 18v-7"/><path d="M11.119 2.205a2 2 0 0 1 1.762 0l7.84 3.846A.5.5 0 0 1 20.5 7h-17a.5.5 0 0 1-.22-.949z"/><path d="M14 18v-7"/><path d="M18 18v-7"/><path d="M3 22h18"/><path d="M6 18v-7"/>',
  notas: '<path d="M13 16H8"/><path d="M14 8H8"/><path d="M16 12H8"/><path d="M4 3a1 1 0 0 1 1-1 1.3 1.3 0 0 1 .7.2l.933.6a1.3 1.3 0 0 0 1.4 0l.934-.6a1.3 1.3 0 0 1 1.4 0l.933.6a1.3 1.3 0 0 0 1.4 0l.933-.6a1.3 1.3 0 0 1 1.4 0l.934.6a1.3 1.3 0 0 0 1.4 0l.933-.6A1.3 1.3 0 0 1 19 2a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1 1.3 1.3 0 0 1-.7-.2l-.933-.6a1.3 1.3 0 0 0-1.4 0l-.934.6a1.3 1.3 0 0 1-1.4 0l-.933-.6a1.3 1.3 0 0 0-1.4 0l-.933.6a1.3 1.3 0 0 1-1.4 0l-.934-.6a1.3 1.3 0 0 0-1.4 0l-.933.6a1.3 1.3 0 0 1-.7.2 1 1 0 0 1-1-1z"/>',
  financepf: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
  expenses: '<path d="M12 17V7"/><path d="M16 8h-6a2 2 0 0 0 0 4h4a2 2 0 0 1 0 4H8"/><path d="M4 3a1 1 0 0 1 1-1 1.3 1.3 0 0 1 .7.2l.933.6a1.3 1.3 0 0 0 1.4 0l.934-.6a1.3 1.3 0 0 1 1.4 0l.933.6a1.3 1.3 0 0 0 1.4 0l.933-.6a1.3 1.3 0 0 1 1.4 0l.934.6a1.3 1.3 0 0 0 1.4 0l.933-.6A1.3 1.3 0 0 1 19 2a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1 1.3 1.3 0 0 1-.7-.2l-.933-.6a1.3 1.3 0 0 0-1.4 0l-.934.6a1.3 1.3 0 0 1-1.4 0l-.933-.6a1.3 1.3 0 0 0-1.4 0l-.933.6a1.3 1.3 0 0 1-1.4 0l-.934-.6a1.3 1.3 0 0 0-1.4 0l-.933.6a1.3 1.3 0 0 1-.7.2 1 1 0 0 1-1-1z"/>',
  reimb: '<path d="M12 18H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5"/><path d="M18 12h.01"/><path d="M19 22v-6"/><path d="m22 19-3-3-3 3"/><path d="M6 12h.01"/><circle cx="12" cy="12" r="2"/>',
  rendimentos: '<path d="M16 7h6v6"/><path d="m22 7-8.5 8.5-5-5L2 17"/>',
  shared: '<path d="M13.744 17.736a6 6 0 1 1-7.48-7.48"/><path d="M15 6h1v4"/><path d="m6.134 14.768.866-.5 2 3.464"/><circle cx="16" cy="8" r="6"/>',
  rafa: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  rafacal: '<path d="M12.127 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5.125"/><path d="M14.62 17.8A2.25 2.25 0 1 1 18 14.836a2.25 2.25 0 1 1 3.38 2.966l-2.626 2.856a.998.998 0 0 1-1.507 0z"/><path d="M16 2v3"/><path d="M3 9h18"/><path d="M8 2v3"/>',
  rafaficha: '<path d="M13 19a4 4 0 0 0-8 0"/><path d="M16 10h2"/><path d="M16 14h2"/><circle cx="9" cy="12" r="3"/><rect x="2" y="5" width="20" height="14" rx="2"/>',
  rafametas: '<path d="M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528"/>',
  rafarels: '<path d="M2 6h4"/><path d="M2 10h4"/><path d="M2 14h4"/><path d="M2 18h4"/><rect width="16" height="20" x="4" y="2" rx="2"/><path d="M9.5 8h5"/><path d="M9.5 12H16"/><path d="M9.5 16H14"/>',
  rafavac: '<path d="m18 2 4 4"/><path d="m17 7 3-3"/><path d="M19 9 8.7 19.3c-1 1-2.5 1-3.4 0l-.6-.6c-1-1-1-2.5 0-3.4L15 5"/><path d="m9 11 4 4"/><path d="m5 19-3 3"/><path d="m14 4 6 6"/>',
  exames: '<path d="M6 18h8"/><path d="M3 22h18"/><path d="M14 22a7 7 0 1 0 0-14h-1"/><path d="M9 14h2"/><path d="M9 12a2 2 0 0 1-2-2V6h6v4a2 2 0 0 1-2 2Z"/><path d="M12 6V3a1 1 0 0 0-1-1H9a1 1 0 0 0-1 1v3"/>',
  examestulio: '<path d="M21 7 6.82 21.18a2.83 2.83 0 0 1-3.99-.01 2.83 2.83 0 0 1 0-4L17 3"/><path d="m16 2 6 6"/><path d="M12 16H4"/>',
  saudeciclo: '<path d="M12 5a3 3 0 1 1 3 3m-3-3a3 3 0 1 0-3 3m3-3v1M9 8a3 3 0 1 0 3 3M9 8h1m5 0a3 3 0 1 1-3 3m3-3h-1m-2 3v-1"/><circle cx="12" cy="8" r="2"/><path d="M12 10v12"/><path d="M12 22c4.2 0 7-1.667 7-5-4.2 0-7 1.667-7 5"/><path d="M12 22c-4.2 0-7-1.667-7-5 4.2 0 7 1.667 7 5"/>',
  saudesono: '<path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"/>',
  saudenutri: '<path d="M12 6.528V3a1 1 0 0 1 1-1"/><path d="M18.237 21A15 15 0 0 0 22 11a6 6 0 0 0-10-4.472A6 6 0 0 0 2 11a15.1 15.1 0 0 0 3.763 10 3 3 0 0 0 3.648.648 5.5 5.5 0 0 1 5.178 0A3 3 0 0 0 18.237 21"/>',
  saudeacad: '<path d="M17.596 12.768a2 2 0 1 0 2.829-2.829l-1.768-1.767a2 2 0 0 0 2.828-2.829l-2.828-2.828a2 2 0 0 0-2.829 2.828l-1.767-1.768a2 2 0 1 0-2.829 2.829z"/><path d="m2.5 21.5 1.4-1.4"/><path d="m20.1 3.9 1.4-1.4"/><path d="M5.343 21.485a2 2 0 1 0 2.829-2.828l1.767 1.768a2 2 0 1 0 2.829-2.829l-6.364-6.364a2 2 0 1 0-2.829 2.829l1.768 1.767a2 2 0 0 0-2.828 2.829z"/><path d="m9.6 14.4 4.8-4.8"/>',
  reports: '<path d="M13 17V9"/><path d="M18 17V5"/><path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M8 17v-3"/>',
  productivity: '<path d="M15.914 4a1.5 1.5 0 0 0-2.474-1.561l-9 9A1.5 1.5 0 0 0 5.5 14h4.002a.5.5 0 0 1 .471.666L8.086 20a1.5 1.5 0 0 0 2.475 1.56l9-9A1.5 1.5 0 0 0 18.5 10h-3.997a.5.5 0 0 1-.472-.667z"/>',
  usage: '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
  reportspf: '<path d="M21 12c.552 0 1.005-.449.95-.998a10 10 0 0 0-8.953-8.951c-.55-.055-.998.398-.998.95v8a1 1 0 0 0 1 1z"/><path d="M21.21 15.89A10 10 0 1 1 8 2.83"/>',
  relfilho: '<path d="M12 3v18"/><path d="m19 8 3 8a5 5 0 0 1-6 0zV7"/><path d="M3 7h1a17 17 0 0 0 8-2 17 17 0 0 0 8 2h1"/><path d="m5 8 3 8a5 5 0 0 1-6 0zV7"/><path d="M7 21h10"/>',
  analises: '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M8 18v-1"/><path d="M12 18v-6"/><path d="M16 18v-3"/>',
  metas: '<path d="M10 14.66V17a1 1 0 0 1-1 1 2 2 0 0 0-2 2v2"/><path d="M14 14.66V17a1 1 0 0 0 1 1 2 2 0 0 1 2 2v2"/><path d="M17.916 10H19.5A2.5 2.5 0 0 0 22 7.5V5a1 1 0 0 0-1-1h-3"/><path d="M4 22h16"/><path d="M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z"/><path d="M6.084 10H4.5A2.5 2.5 0 0 1 2 7.5V5a1 1 0 0 1 1-1h3"/>',
  trajetos: '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
  usoapp: '<path d="M14 4.1 12 6"/><path d="m5.1 8-2.9-.8"/><path d="m6 12-1.9 2"/><path d="M7.2 2.2 8 5.1"/><path d="M9.037 9.69a.498.498 0 0 1 .653-.653l11 4.5a.5.5 0 0 1-.074.949l-4.349 1.041a1 1 0 0 0-.74.739l-1.04 4.35a.5.5 0 0 1-.95.074z"/>',
  notices: '<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/>',
  ajustes: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.106-3.105c.32-.322.863-.22.983.218a6 6 0 0 1-8.259 7.057l-7.91 7.91a1 1 0 0 1-2.999-3l7.91-7.91a6 6 0 0 1 7.057-8.259c.438.12.54.662.219.984z"/>',
  lixeira: '<rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="m9.5 17 5-5"/><path d="m9.5 12 5 5"/>',
  prefs: '<path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"/><circle cx="12" cy="12" r="3"/>',
};
Object.keys(MENU_ICONES).forEach(k => { ICONS['menu-' + k] = MENU_ICONES[k]; });
ICONS['menu-intel'] = ICONS.faisca;   // o ✱ é a marca da Tempo Intelligence em todo o app

/* rota: [[parte do desenho (-1 = o ícone inteiro), gesto, atraso em ms, ...ajustes]] */
const MENU_GESTOS = {
  timesheet: [[1, 'gira', 0, 1]],
  todo: [[0, 'risca', 0], [1, 'risca', 160]],
  plano: [4, 5, 6, 7, 8, 9].map((n, i) => [n, 'ponto', i * 55]),
  intel: [[-1, 'gira', 0, .5]],
  agencias: [[2, 'cresce', 0, 21], [0, 'risca', 140], [1, 'risca', 240]],
  clientes: [[1, 'pula', 0], [2, 'risca', 120]],
  projects: [[-1, 'balanca', 0, 7, 3, 20]],
  tasks: [[4, 'risca', 0], [0, 'risca', 60], [1, 'risca', 140], [3, 'risca', 200], [2, 'risca', 260]],
  contacts: [[2, 'pula', 0], [0, 'risca', 120]],
  quotes: [5, 4, 3, 7, 6, 9, 8].map((n, i) => [n, 'ponto', i * 45]).concat([[1, 'risca', 0]]),
  finance: [[1, 'pula', 0], [5, 'cresce', 60, 18], [0, 'cresce', 120, 18], [2, 'cresce', 180, 18], [3, 'cresce', 240, 18]],
  notas: [[1, 'risca', 0], [2, 'risca', 110], [0, 'risca', 220]],
  financepf: [[0, 'pula', 0]],
  expenses: [[1, 'risca', 0], [0, 'risca', 180]],
  reimb: [[2, 'pula', 0, 0, -2.5], [3, 'pula', 0, 0, -2.5], [5, 'estoura', 120, 12, 12]],
  rendimentos: [[1, 'risca', 0], [0, 'risca', 220]],
  shared: [[3, 'pula', 0], [1, 'pula', 0], [0, 'pula', 120, 0, -1.5], [2, 'pula', 120, 0, -1.5]],
  rafa: [[0, 'cresce', 0, 21]],
  rafacal: [[1, 'estoura', 0, 18, 17]],
  rafaficha: [[3, 'estoura', 0, 9, 12], [0, 'risca', 80], [1, 'risca', 180], [2, 'risca', 260]],
  rafametas: [[-1, 'balanca', 0, 9, 4, 22]],
  rafarels: [[5, 'risca', 0], [6, 'risca', 100], [7, 'risca', 200]],
  rafavac: [[-1, 'pula', 0, -2, 2]],
  exames: [[4, 'pula', 0, 0, 1.4], [5, 'pula', 0, 0, 1.4], [3, 'risca', 200]],
  examestulio: [[-1, 'balanca', 0, 9], [2, 'risca', 120]],
  saudeciclo: [[0, 'gira', 0, .25, 12, 8]],
  saudesono: [[-1, 'balanca', 0, 14]],
  saudenutri: [[-1, 'balanca', 0, 9, 12, 3]],
  saudeacad: [[-1, 'pula', 0, 0, -2.5]],
  reports: [[3, 'cresce', 0, 17], [0, 'cresce', 80, 17], [1, 'cresce', 160, 17]],
  productivity: [[-1, 'estoura', 0, 12, 12]],
  usage: [[0, 'estoura', 0, 6.5, 6.5], [1, 'estoura', 60, 17.5, 6.5], [2, 'estoura', 120, 17.5, 17.5], [3, 'estoura', 180, 6.5, 17.5]],
  reportspf: [[0, 'pula', 0, 1.6, -1.6]],
  relfilho: [[1, 'pula', 0, 0, 1.6], [3, 'pula', 0, 0, -1.6]],
  analises: [[2, 'cresce', 0, 18], [3, 'cresce', 80, 18], [4, 'cresce', 160, 18]],
  metas: [[-1, 'pula', 0, 0, -2.5]],
  trajetos: [[-1, 'pula', 0, 0, -3], [1, 'estoura', 160, 12, 10]],
  usoapp: [[4, 'pula', 0, -1.5, -1.5], [0, 'risca', 160], [1, 'risca', 160], [2, 'risca', 160], [3, 'risca', 160]],
  notices: [[1, 'balanca', 0, 12, 12, 3], [0, 'pula', 60, 1.6, 0]],
  ajustes: [[-1, 'balanca', 0, 14, 5, 19]],
  lixeira: [[0, 'pula', 0, 0, -1.8], [2, 'risca', 120], [3, 'risca', 220]],
  prefs: [[0, 'gira', 0, .25]]
};
/* x, y e deslocamentos nas medidas do desenho (24 × 24); z = tamanho real ÷ 24, só para o ícone inteiro */
const MENU_MOVE = {
  gira: (z, volta, x = 12, y = 12) => ({ em: [x * z, y * z], ms: 600, q: [{ transform: 'rotate(0deg)' }, { transform: `rotate(${volta * 360}deg)` }] }),
  balanca: (z, g, x = 12, y = 12) => ({ em: [x * z, y * z], ms: 600, q: [0, -g, g * .8, -g * .45, g * .2, 0].map(r => ({ transform: `rotate(${r}deg)` })) }),
  estoura: (z, x, y) => ({ em: [x * z, y * z], ms: 460, q: [1, .55, 1.18, .96, 1].map(s => ({ transform: `scale(${s})` })) }),
  cresce: (z, y) => ({ em: [12 * z, y * z], ms: 420, e: AN_ENTRA, q: [{ transform: 'scaleY(.1)' }, { transform: 'scaleY(1.12)', offset: .7 }, { transform: 'none' }] }),
  pula: (z, dx = 0, dy = -1.6) => ({ ms: 440, q: [[0, 0], [dx, dy], [-dx * .25, -dy * .25], [0, 0]].map(([a, b], i) => ({ transform: `translate(${a * z}px, ${b * z}px)`, offset: [0, .4, .75, 1][i] })) }),
  ponto: () => ({ ms: 340, q: [1.8, 4.2, 1.8].map(w => ({ strokeWidth: w + 'px' })) }),
  risca: (z, t) => ({ ms: 380, q: [{ strokeDasharray: `${t}px ${t + 4}px`, strokeDashoffset: t + 1 + 'px', opacity: 0 }, { opacity: 1, offset: .12 }, { strokeDasharray: `${t}px ${t + 4}px`, strokeDashoffset: '0px', opacity: 1 }] })
};
function menuGesto(b) {
  const svg = b && b.querySelector('svg'), g = b && MENU_GESTOS[b.dataset.route]; if (!svg || !g || !anPode()) return;
  const agora = performance.now(); if (svg._mg > agora) return; svg._mg = agora + 660;   // um gesto de cada vez
  const z = (svg.clientWidth || 17) / 24;
  g.map(([n, m, atraso, ...r]) => {
    const el = n < 0 ? svg : svg.children[n]; if (!el) return null;
    return [el, m === 'risca' ? MENU_MOVE.risca(1, el.getTotalLength()) : MENU_MOVE[m](n < 0 ? z : 1, ...r), atraso];
  }).forEach(x => {
    if (!x) return; const [el, m, delay] = x, origem = m.em ? { transformOrigin: `${m.em[0]}px ${m.em[1]}px` } : {};   // o eixo vai nos quadros: nada fica escrito no ícone, e um redesenho no meio não atrapalha
    anima(el, m.q.map(q => ({ ...q, ...origem })), m.ms, { delay, easing: m.e || AN_DOIS, fill: 'none' });
  });
}
/* no celular o menu é uma gaveta por cima da tela */
const menuGaveta = () => { const s = document.querySelector('.sidebar'); return !!s && getComputedStyle(s).position === 'fixed'; };
function menuCascata(quais) {
  if (!anPode() || !document.querySelector('.app.nav-open')) return;
  [...document.querySelectorAll(quais)].filter(b => !b.closest('.an-cp') && anNaTela(b.getBoundingClientRect())).slice(0, 16).forEach((b, i) => setTimeout(() => menuGesto(b), i * 45));
}
function menuToque(rota) {
  const app = document.querySelector('.app'); if (!app || !app.classList.contains('nav-open') && !app.classList.contains('nav-espera') || !anPode()) return;
  clearTimeout(menuToque.c); clearTimeout(menuToque.t); app.classList.add('nav-espera'); menuToque.t = setTimeout(() => app.classList.remove('nav-espera'), 560);
  /* a pílula anda numa cópia do menu por cima: o gesto toca no item e na cópia, juntos */
  const ja = new Set(); let vez = 0;
  const toca = () => {
    document.querySelectorAll(`.sidebar .nav-btn[data-route="${rota}"]`).forEach(b => { const v = b.querySelector('svg'); if (!v || ja.has(v)) return; ja.add(v); v._mg = 0; menuGesto(b); });
    if (++vez < 4) menuToque.c = setTimeout(toca, 40);   // a cópia aparece um ou dois quadros depois
  };
  menuToque.c = setTimeout(toca, 20);
}
if (typeof window !== 'undefined' && window.addEventListener && typeof document !== 'undefined' && document.addEventListener) {
  let em = null, t = 0;
  const item = (e) => { const b = e.target.closest && e.target.closest('.sidebar .nav-btn'); return b && !b.closest('.an-cp') ? b : null; };
  document.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return; const b = item(e); if (b === em) return;
    em = b; clearTimeout(t); if (b) t = setTimeout(() => menuGesto(b), 50);   // quem só cruza o menu com o mouse não acende tudo
  });
  document.documentElement.addEventListener('pointerleave', () => { em = null; clearTimeout(t); });
  document.addEventListener('click', (e) => {
    const b = item(e); if (!b || (e.target.closest('[data-act]') !== b)) return; const rota = b.dataset.route; clearTimeout(t);
    if (menuGaveta()) return menuToque(rota);
    setTimeout(() => { const n = document.querySelector(`.sidebar .nav-btn.active[data-route="${rota}"]`); if (n) menuGesto(n); }, b.classList.contains('active') ? 0 : 460);   // depois que a pílula chega (anCorre, 440 ms)
  }, true);
  /* celular: menu ou grupo que acabou de abrir */
  window.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('[data-act="toggle-nav"], .sidebar [data-act="nav-fold"]'); if (!a || !menuGaveta()) return;
    clearTimeout(menuToque.c);
    if (a.dataset.act === 'toggle-nav') { if (document.querySelector('.app.nav-open')) menuToque.c = setTimeout(() => menuCascata('.sidebar > .nav-btn, .sidebar .nav-sub.aberto .nav-btn'), 170); }
    else {   // o grupo abre logo depois do clique, quando o menu é redesenhado: confere até ele abrir
      const g = a.dataset.g; let vez = 0;
      const ve = () => { const n = [...document.querySelectorAll('.sidebar > .nav-fold')].find(x => x.dataset.g === g), s = n && n.nextElementSibling;
        if (s && s.classList.contains('aberto')) menuToque.c = setTimeout(() => menuCascata(`#${s.id} .nav-btn`), 160); else if (++vez < 8) menuToque.c = setTimeout(ve, 60); };
      ve();
    }
  });
}
