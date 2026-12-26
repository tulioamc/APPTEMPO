/* Corre do Monstro (Tulio, 25/12): plataforma 2D em que o monstro vem sempre atrás.
   Mecânica do protótipo feito com o Tulio; aqui ela ganha a rua do Mercadinho e o visual do app.
   Barreira = conta de soma ou subtração. Acertou, a passagem do mundo se abre. Pegou = fim de jogo.
   Medidas em unidades do mundo: a altura visível é sempre 300 ou mais, e o chão fica em GY. */
(function () {
'use strict';
const $ = id => document.getElementById(id);
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const CALMO = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
const SPR = window.SPR, MONS = window.MONS;

const T_MIN = 7, T_MAX = 22;             /* tempo que o monstro leva para chegar (s) */
const T_CONTA = 12.5;                    /* nas contas, nunca menos de 12 s, mesmo com ele perto; nas letras fica como está (Tulio, 26/12) */
const GY = 250, WALK = 170, G = 1500, JV = 480;
/* passada do monstro: quanto o corpo avança em cada um dos 20 quadros, medido no pé de apoio, para o pé não escorregar */
const PASSADA = [6, 9, 8, 7, 6, 6, 6, 4, 3, 6, 7, 7, 7, 6, 5, 6, 5, 4, 5, 3], NQ = PASSADA.length, PX = 150 / 324;
const AVANCO = PASSADA.reduce((l, v) => { l.push(l[l.length - 1] + v * PX); return l; }, [0]), PASSO = AVANCO[NQ];
const avanco = p => { const q = Math.min(NQ - 1e-6, p * NQ), i = Math.floor(q); return AVANCO[i] + (AVANCO[i + 1] - AVANCO[i]) * (q - i); };
const MREACH = 66;                       /* o monstro alcança o Rafa a esta distância do centro */
const RIO0 = 34, RIO1 = 40;              /* o vão da barreira vai de x-34 até x+40 */
const POR_MUNDO = 5;                     /* barreiras até o portal */

const WORLDS = [
  { k: 'rua', nome: 'Rua do Mercadinho', curto: 'Rua', camadas: 1, chao: 'ruaChao', tw: 72, plat: 'ruaPlat', obst: ['ruaObst'], borda: 'ruaBorda', pass: 'ponte', torre: 'ruaTorre', deck: 'ruaPonte', terra: '#5b3f47', ceu: '#50468f' },
  { k: 'med', nome: 'Reino medieval', curto: 'Reino', camadas: 4, chao: 'medChao', tw: 58, plat: 'medPlat', obst: ['medObst'], borda: 'medBorda', pass: 'ponte', torre: 'torre', deck: 'ponte', agua: true, terra: '#5a3a22', ceu: '#8fd0ff' },
  { k: 'esp', nome: 'Espaço', curto: 'Lua', camadas: 4, chao: 'espChao', tw: 49, plat: 'espPlat', obst: ['espObst'], borda: 'espBorda', pass: 'energia', terra: '#5d5a68', ceu: '#1d1740' },
  { k: 'sel', nome: 'Selva', curto: 'Selva', camadas: 4, chao: 'selChao', tw: 49, plat: 'selPlat', obst: ['selObst'], borda: 'selBorda', pass: 'corda', agua: true, terra: '#5a3420', ceu: '#8fd0d8' },
  { k: 'campo', nome: 'Campo', curto: 'Campo', camadas: 4, chao: 'chao', tw: 50, plat: 'plataforma', obst: ['obstPedra', 'obstToco'], borda: 'borda', pass: 'arvore', agua: true, terra: '#6b4022', ceu: '#8fd0ff' }
];

const PONTES = /[?&]pontes=1/.test(location.search); /* o app avisa que ele já venceu o monstro hoje */

/* ---------- preferências ---------- */
const S = { voice: true, mus: true, vib: true, fireAt: 5, mundo: 0, vistos: [], prox: '' };
try { Object.assign(S, JSON.parse(localStorage.getItem('aulinhas_corre') || '{}')); } catch (e) {}
if (!WORLDS[S.mundo]) S.mundo = 0;
if (![5, 10, 20].includes(S.fireAt)) S.fireAt = 5;
const NOMES = WORLDS.map(w => w.k);
/* mundos já vencidos: dentro do app vêm dos registros dele (iguais em todos os aparelhos); fora, ficam só aqui */
const VENC = new Set((/[?&]app=1/.test(location.search) ? (/[?&]venc=([a-z,]*)/.exec(location.search) || ['', ''])[1].split(',') : S.venc || []).filter(k => NOMES.includes(k)));
const saveS = () => { try { localStorage.setItem('aulinhas_corre', JSON.stringify(S)); } catch (e) {} };

/* ---------- números por extenso ---------- */
const UN = ['ZERO', 'UM', 'DOIS', 'TRÊS', 'QUATRO', 'CINCO', 'SEIS', 'SETE', 'OITO', 'NOVE', 'DEZ', 'ONZE', 'DOZE', 'TREZE', 'QUATORZE', 'QUINZE', 'DEZESSEIS', 'DEZESSETE', 'DEZOITO', 'DEZENOVE'];
const DZ = ['', '', 'VINTE', 'TRINTA', 'QUARENTA', 'CINQUENTA', 'SESSENTA', 'SETENTA', 'OITENTA', 'NOVENTA'];
const ext = n => n < 20 ? UN[n] : n >= 100 ? 'CEM' : (n % 10 ? DZ[Math.floor(n / 10)] + ' E ' + UN[n % 10] : DZ[n / 10]);
const colorNum = n => { const s = String(n); return s.length === 1 ? `<span class="u">${s}</span>` : `<span class="d">${s[0]}</span><span class="u">${s[1]}</span>`; };

/* ---------- contas: só soma e subtração ----------
   Correndo do monstro não dá para pensar com calma, então aqui só entra conta que sai quase de cabeça (Tulio, 26/12: "17 − 2" ficou difícil).
   Tirar só de número até 10 ou de dezena inteira; os números que ele confunde (12, 20, 21, 13, 30…) aparecem como 10 + 2, 20 + 1, 20 + 10. */
const LV = [null, { nome: 'até 5' }, { nome: 'até 10' }, { nome: 'com o 10 e o 20' }, { nome: 'de dezenas' }, { nome: 'misturadas' }];
const SPECIAL = [12, 20, 21, 13, 14, 15, 16, 17, 18, 19, 30, 40, 50, 60, 70, 80, 90]; /* os que ele confunde: se errar, a resposta aparece escrita por extenso */
function mk(a, b, op) { return { a, b, op, res: op === '+' ? a + b : a - b, txt: `${a} ${op === '+' ? '+' : '−'} ${b}`, kind: 'num' }; }
function gen(level) {
  const sum = Math.random() < .55, ate = n => { if (sum) { const a = rnd(1, n - 1); return mk(a, rnd(1, n - a), '+'); } const a = rnd(2, n); return mk(a, rnd(1, a - 1), '−'); };
  if (level === 1) return ate(5);
  if (level === 2) return ate(10);
  if (level === 3) return Math.random() < .6 ? mk(pick([10, 10, 20]), rnd(1, 9), '+') : ate(10);
  if (level === 4) { if (Math.random() < .4) return ate(10); const a = rnd(1, 4), b = rnd(1, 2); return sum ? mk(a * 10, b * 10, '+') : mk((a + b) * 10, b * 10, '−'); }
  return gen(pick([2, 3, 3, 4]));
}
const WORDS = [
  ['🦆', '_ATO', 'P', 'BP'], ['⚽', '_OLA', 'B', 'BP'], ['🐧', '_INGUIM', 'P', 'BP'], ['🍌', '_ANANA', 'B', 'BP'], ['🍕', '_IZZA', 'P', 'BP'],
  ['🎈', '_ALÃO', 'B', 'BP'], ['🐝', 'A_ELHA', 'B', 'BP'], ['🐷', '_ORCO', 'P', 'BP'], ['🍞', '_ÃO', 'P', 'BP'], ['🧁', '_OLO', 'B', 'BP'],
  ['🎲', '_ADO', 'D', 'TD'], ['🍅', '_OMATE', 'T', 'TD'], ['🦖', '_INOSSAURO', 'D', 'TD'], ['🐢', '_ARTARUGA', 'T', 'TD'], ['💰', '_INHEIRO', 'D', 'TD'],
  ['🎁', 'PRESEN_E', 'T', 'TD'], ['🦷', 'DEN_E', 'T', 'TD'], ['🍬', '_OCE', 'D', 'TD'], ['📺', '_ELEVISÃO', 'T', 'TD'], ['🥁', '_AMBOR', 'T', 'TD'],
  ['✂️', '_ESOURA', 'T', 'TD'], ['🐉', '_RAGÃO', 'D', 'TD'], ['📞', '_ELEFONE', 'T', 'TD'], ['🦈', '_UBARÃO', 'T', 'TD'], ['🐅', '_IGRE', 'T', 'TD'],
  ['🦷', 'DENT_', 'E', 'EI'], ['🍅', 'TOMAT_', 'E', 'EI'], ['🥛', 'LEIT_', 'E', 'EI'], ['🍦', 'SORVET_', 'E', 'EI'], ['🍫', 'CHOCOLAT_', 'E', 'EI'], ['🐘', 'ELEFANT_', 'E', 'EI'],
  ['🐟', 'PEIX_', 'E', 'EI'], ['🚀', 'FOGUET_', 'E', 'EI'], ['🎁', 'PRESENT_', 'E', 'EI'], ['🌉', 'PONT_', 'E', 'EI'], ['🍬', 'DOC_', 'E', 'EI'], ['🔑', 'CHAV_', 'E', 'EI'], ['🐅', 'TIGR_', 'E', 'EI'],
  ['🚂', 'TRE_', 'M', 'MN'], ['☁️', 'NUVE_', 'M', 'MN'], ['🍮', 'PUDI_', 'M', 'MN'], ['🌷', 'JARDI_', 'M', 'MN'], ['💄', 'BATO_', 'M', 'MN'], ['👍', 'BO_', 'M', 'MN'], ['👨', 'HOME_', 'M', 'MN'], ['🏁', 'FI_', 'M', 'MN']
];
/* o que ele mais troca aparece mais: T/D e o E do fim, depois o M do fim, depois B/P */
const TROCAS = ['TD', 'TD', 'TD', 'EI', 'EI', 'EI', 'MN', 'MN', 'BP'];
/* sem repetir palavra na mesma corrida, nem o mesmo par de letras duas vezes seguidas */
function palavraNova() {
  const par = pick(TROCAS.filter(o => o !== R.lastPar)), livres = WORDS.filter(w => w[3] === par && !R.palavras.includes(w[2] + w[0]) && !R.palavras.some(p => p.endsWith(w[0]))), w = pick(livres.length ? livres : WORDS.filter(w => w[3] === par));
  R.lastPar = par; R.palavras.push(w[2] + w[0]); return { kind: 'pt', emoji: w[0], word: w[1], res: w[2], opts: w[3], txt: w[1].replace('_', w[2]) };
}

/* ---------- voz e sons ---------- */
let vozes = [];
const pegaVozes = () => { try { vozes = speechSynthesis.getVoices(); } catch (e) {} };
if ('speechSynthesis' in window) { pegaVozes(); speechSynthesis.onvoiceschanged = pegaVozes; }
/* voz gravada do João (a mesma do app, falas/lista.json): cada pedaço da frase que tem gravação toca a gravação; o que não tem usa a voz do aparelho.
   Para gravar uma frase nova, basta pôr o mp3 em falas/ e a chave (minúsculas, sem pontuação) na lista. */
let FALAS = {}, vozVez = 0, vozFonte = null, falando = false; const vozBuf = {};
fetch('../falas/lista.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : {}).then(l => { FALAS = l || {}; }).catch(() => {});
const gravada = t => { const v = FALAS[t.toLowerCase().normalize('NFC').replace(/[.!?,:]/g, '').replace(/\s+/g, ' ').trim().replace('quatorze', 'catorze')]; return Array.isArray(v) ? pick(v) : v; };
const bufVoz = arq => vozBuf[arq] || (vozBuf[arq] = fetch('../falas/' + arq).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => new Promise((ok, no) => ac().decodeAudioData(b, ok, no))).catch(e => { delete vozBuf[arq]; throw e; }));
function cala() { vozVez++; falando = false; try { speechSynthesis.cancel(); } catch (e) {} if (vozFonte) { try { vozFonte.stop(); } catch (e) {} vozFonte = null; } }
function vozAparelho(t, fim) {
  if (!('speechSynthesis' in window)) return fim();
  try {
    const u = new SpeechSynthesisUtterance(t.toLowerCase()); u.lang = 'pt-BR'; u.rate = .95; u.onend = u.onerror = fim;
    const v = vozes.find(v => /pt[-_]BR/i.test(v.lang)) || vozes.find(v => /^pt/i.test(v.lang)); if (v) u.voice = v; speechSynthesis.speak(u);
  } catch (e) { fim(); }
}
function say(t) { /* t: frase, ou lista de pedaços */
  if (!S.voice) return; cala(); const vez = vozVez, partes = Array.isArray(t) ? t : gravada(t) ? [t] : t.split(/(?<=[.!?])\s+/); let i = 0; falando = true;
  const prox = () => {
    if (vez !== vozVez) return; if (i >= partes.length) { falando = false; return; }
    const p = partes[i++], arq = gravada(p), a = arq && ac(); if (!a) return vozAparelho(p, prox);
    bufVoz(arq).then(b => { if (vez !== vozVez) return; const f = a.createBufferSource(), g = a.createGain(); f.buffer = b; g.gain.value = 1.15; f.connect(g).connect(a.destination); f.onended = () => { if (vozFonte === f) vozFonte = null; setTimeout(prox, 90); }; vozFonte = f; f.start(); }).catch(() => { if (vez === vozVez) vozAparelho(p, prox); });
  }; prox();
}
const elogio = () => pick(['Isso aí!', 'Muito bem!', 'Mandou bem!', 'Show!', 'Arrasou!']);
/* vibração: só existe no Android (o iPhone não deixa página nenhuma vibrar) */
const VIB = 'vibrate' in navigator && navigator.maxTouchPoints > 0;
function vibra(p) { if (VIB && S.vib && !CALMO) try { navigator.vibrate(p); } catch (e) {} }
let AC = null;
function ac() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } if (AC && AC.state === 'suspended') AC.resume(); return AC; }
function tone(f, d, type = 'square', vol = .07, to) {
  const a = S.voice && ac(); if (!a) return;
  try {
    const o = a.createOscillator(), g = a.createGain(), t0 = a.currentTime; o.type = type; o.frequency.setValueAtTime(f, t0); if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + d);
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(.0001, t0 + d); o.connect(g).connect(a.destination); o.start(t0); o.stop(t0 + d + .02);
  } catch (e) {}
}
const seq = (fs, d, gap, type, vol) => fs.forEach((f, i) => setTimeout(() => tone(f, d, type, vol), i * gap));
const SFX = {
  jump: () => tone(320, .18, 'square', .05, 720), star: () => seq([988, 1319], .14, 80, 'square', .06), gate: () => seq([523, 659, 784], .14, 70, 'triangle', .09),
  wrong: () => tone(170, .3, 'triangle', .08, 110), hit: () => tone(420, .6, 'sawtooth', .07, 70), pum: () => { tone(85, .4, 'sawtooth', .13, 45); setTimeout(() => tone(70, .25, 'sawtooth', .1, 40), 180); },
  fire: () => tone(760, .16, 'sawtooth', .05, 180), win: () => seq([523, 659, 784, 1047, 1319], .22, 110, 'square', .07), grow: () => seq([392, 523, 659, 784, 1047], .1, 60, 'square', .06),
  slip: () => tone(520, .35, 'triangle', .07, 140), snort: () => { tone(110, .22, 'sawtooth', .09, 60); setTimeout(() => tone(100, .22, 'sawtooth', .09, 55), 420); }, mola: alto => tone(alto ? 240 : 190, alto ? .32 : .16, 'triangle', .09, alto ? 900 : 120), susto: () => seq([660, 990], .12, 90, 'square', .06), magia: () => seq([1047, 1319, 1568, 2093, 2637], .3, 70, 'sine', .05),
  passo: (p = 1) => tone(66, .22, 'sine', .08 + .14 * p, 34)
};
function falaConta(q) { if (q.kind === 'num') say([ext(q.a), q.op === '+' ? 'mais' : 'menos', ext(q.b)]); else say('Qual letra está faltando?'); }

/* ---------- recorde ---------- */
function loadRec() { try { return JSON.parse(localStorage.getItem('aulinhas_corre_rec') || 'null'); } catch (e) { return null; } }
const plural = (n, um, muitos) => `${n} ${n === 1 ? um : muitos}`;
function showRec() { const r = loadRec(), e = $('recorde'); if (r) { e.hidden = false; e.textContent = `Recorde: ${plural(r.gates, 'barreira', 'barreiras')} e ${plural(r.stars, 'estrela', 'estrelas')}`; } }

/* ---------- a corrida ---------- */
let R = null;
const worldAt = x => { let w = 0; for (const e of R.edges) if (x >= e.x) w = e.w; return w; };
const viewW = () => W / sc || 600;
const gapMax = () => clamp(.7 * viewW() - 170, 110, 320);  /* folga que o Rafa ganha quando o monstro é empurrado para trás */
const curT = () => R.q && R.q.kind === 'pt' && R.phase === 'question' ? R.T : Math.min(26, R.T + 1.5 * (R.level - 1));
/* velocidade média do monstro: na conta, ele chega no tempo curT; andando, é sempre um arrasto lento */
const monSpeed = () => R.phase === 'question' ? (R.q.kind === 'num' ? Math.max(4, R.gapReal / Math.max(T_CONTA, curT())) : Math.max(12, R.gap0 / curT())) : clamp(.5 * viewW() / curT(), 24, 42);
const CHEFE = 3;                          /* contas seguidas do chefão no último portal */
const esc = () => 1 + .42 * R.mon.g, alcance = () => MREACH + 28 * R.mon.g; /* chefão: o monstro cresce, e a passada cresce junto */
const heroH = () => R.hero.big ? 56 : 40;

/* fila de monstros (Tulio, 26/12): só vêm os que ele ainda não venceu; se perder, aquele vai para o fim da fila. Com o álbum completo, voltam todos, sorteados.
   No app, os vencidos (mons) e os que ganharam dele (perd, do mais antigo ao mais novo) vêm dos registros, iguais em todos os aparelhos; fora do app, ficam só aqui. */
const DOAPP = /[?&]mons=/.test(location.search), ids = n => (new RegExp('[?&]' + n + '=([\\w,-]*)').exec(location.search) || ['', ''])[1].split(',').filter(Boolean);
const DELE = new Set(DOAPP ? ids('mons') : S.batidos || []);
let FILA; { const l = MONS.filter(m => m.jaVem).concat(MONS.filter(m => !m.jaVem)).map(m => m.id).filter(i => !DELE.has(i)), fim = (DOAPP ? ids('perd') : (S.fila || [])).filter(i => l.includes(i)); FILA = DOAPP ? [...l.filter(i => !fim.includes(i)), ...fim] : [...fim, ...l.filter(i => !fim.includes(i))]; if (!DOAPP && FILA.includes(S.prox)) FILA = [S.prox, ...FILA.filter(i => i !== S.prox)]; if (!DOAPP) { const n = l.filter(i => MONS.find(m => m.id === i).jaVem && !S.vistos.includes(i)); FILA = [...n, ...FILA.filter(i => !n.includes(i))]; } } /* jaVem: monstro novo que fura a fila (Tulio, 26/12) */
function escolheMonstro() {
  if (FILA.length) S.prox = FILA[0];
  else { let l = MONS.filter(m => !S.vistos.includes(m.id)); if (!l.length) { S.vistos = S.vistos.slice(-1); l = MONS.filter(m => !S.vistos.includes(m.id)); } S.prox = pick(l).id; }
  saveS(); carregaMonstro();
}
function passaVez(id, venceu) {
  S.vistos = [...S.vistos.filter(i => i !== id), id]; const estava = FILA.includes(id); FILA = FILA.filter(i => i !== id);
  if (venceu) DELE.add(id); else if (estava) FILA.push(id);
  if (!DOAPP) { S.fila = FILA; S.batidos = [...DELE]; } escolheMonstro();
}
const folha = k => R.mo.s ? R.mo.s + k : 'mon' + k;
function newRound() {
  R = {
    mo: MONS.find(m => m.id === S.prox), rastro: [],
    phase: 'walk', t: 0, paused: false, fireAt: S.fireAt, saved: 0, bag: 0, level: 1, atLevel: 0, streak: 0, T: 15,
    hero: { x: 60, y: GY, vy: 0, vx: 0, step: 0, face: 1, ground: true, big: false, fire: false, inv: 0, stun: 0, flex: 0 }, minX: 30,
    mon: { x: -999, slow: 1, hp: 5, flee: false, stuck: false, hurt: 0, burn: 0, poopT: 0, g: 0, gAlvo: 0, ruge: 0, angry: 0, stumble: 0, p: 0, espera: .6, recuo: 0, surge: 1 },
    cam: { x: 0, v: 0, st: .3 }, edges: [{ x: -1e9, w: S.mundo }], portals: [], obst: [], decos: [], bg: { w: S.mundo, prev: S.mundo, fade: 1 }, flash: 0, perdidas: 0, aneis: [], bichos: [], shake: 0, turbo: 0, fireStars: 0, shotCd: 0,
    gates: [], boxes: [], plats: [], parts: [], floats: [], items: [], poops: [], shots: [],
    bossStars: 0, gi: 0, q: null, input: '', qStart: 0, qWrong: [], missQueue: [], lastTxt: '', nq: 0, lastPar: '', palavras: [], letrasAntes: !!S.letrasAntes, log: [], wrong: 0, passed: 0, maxLevel: 1, why: '', arenaMade: false
  };
  R.mushSeg = rnd(1, Math.max(1, Math.min(6, R.fireAt - 3)));
  addSegment(80, 0); addSegment();
  R.mon.x = R.hero.x - MREACH - gapMax(); R.cam.x = R.hero.x - .5 * viewW();
  hudAnt = ''; $('msg').classList.remove('on'); $('move').classList.remove('off'); updHud(); setPanel('walk');
}
/* um trecho = plataformas + 1 caixinha (1 estrela ou o cogumelo) + obstáculo + barreira.
   A cada 5 barreiras, um portal leva para outro mundo, e o monstro entra junto. */
function addSegment(x0, type) {
  if (R.arenaMade) return;
  const n = R.gates.length; if (x0 === undefined) x0 = R.gates[n - 1].x;
  if (n > 0 && n % POR_MUNDO === 0) { const w = (S.mundo + n / POR_MUNDO) % WORLDS.length, ult = n === R.fireAt, px = x0 + (ult ? 310 : 150); R.portals.push({ x: px, w, tranca: ult ? CHEFE : 0 }); R.edges.push({ x: px, w }); x0 = px + 120; }
  if (n === R.fireAt) { /* final: o chefão tranca o portal com 3 contas; depois, 3 passagens abertas para a fuga e o cogumelo de fogo no fim */
    R.arenaPortal = R.portals[R.portals.length - 1]; R.gates.push({ x: R.arenaPortal.x - 30, open: 0, boss: true });
    for (let i = 0; i < 3; i++) { R.decos.push({ x: x0 + 420 + i * 430, open: 1 }); addObst(x0 + 620 + i * 430, i % 2 ? 'rock' : 'hole'); }
    R.items.push({ kind: 'fogo', x: x0 + 1760, y: GY, taken: false }); R.gates.push({ x: x0 + 2150, open: 0, wall: true }); R.arenaMade = true; return;
  }
  if (type === undefined) type = rnd(0, 2);
  const item = n === R.mushSeg ? 'cogumelo' : 'estrela', caixa = (x, y) => R.boxes.push({ x, y, hit: false, bump: 0, item }); let gx;
  if (type === 0) { const p = { x: x0 + 150, y: GY - 55, w: 120 }; R.plats.push(p); caixa(p.x + p.w / 2, p.y - 100); gx = p.x + p.w + 210; }
  else if (type === 1) { const a = { x: x0 + 140, y: GY - 50, w: 90 }, b = { x: x0 + 265, y: GY - 95, w: 100 }; R.plats.push(a, b); caixa(b.x + b.w / 2, b.y - 100); gx = b.x + b.w + 210; }
  else { caixa(x0 + 180, GY - 100); const p = { x: x0 + 290, y: GY - 60, w: 110 }; R.plats.push(p); gx = p.x + p.w + 200; }
  if (n % POR_MUNDO === 2) { gx += 170; addObst(gx - 160, 'hole'); const o = R.obst[R.obst.length - 1]; R.bichos.push({ o, x: o.x, y: 0, k: WORLDS[worldAt(o.x)].k + 'Bicho', st: 'toca', t: 0 }); } /* um bichinho surpresa por mundo */
  else if (n >= 1 && Math.random() < .8) { gx += 80; addObst(gx - 160, R.lastObst === 'hole' || Math.random() < .5 ? 'rock' : 'hole'); }
  R.gates.push({ x: gx, open: 0 });
}
function addObst(x, kind) {
  R.lastObst = kind; if (kind === 'hole') { R.obst.push({ kind, x0: x - 30, x1: x + 30, x }); return; }
  const key = pick(WORLDS[worldAt(x)].obst), m = SPR[key], h = key === 'medObst' ? 44 : 36, w = h * m.w / m.h; R.obst.push({ kind, x, key, h, cw: w * .72, top: GY - h * .82 });
}

/* apoio visual do app: dezena = bloco azul-claro de 10, unidade = bolinha vermelha (em fileiras de 5, para caber) */
function blocos(n) {
  const d = Math.floor(n / 10), u = n % 10, X = d * 13 + (d && u ? 5 : 0), Wd = X + Math.min(5, u) * 21 + 4; let s = '';
  for (let i = 0; i < d; i++) for (let k = 0; k < 10; k++) s += `<rect x="${2 + i * 13}" y="${2 + k * 5}" width="10" height="5"/>`;
  for (let i = 0; i < u; i++) s += `<circle cx="${X + 12 + i % 5 * 21}" cy="${u > 5 ? (i < 5 ? 13 : 41) : 41}" r="9"/>`;
  return `<svg class="blocos" viewBox="0 0 ${Wd} 54" style="aspect-ratio:${Wd}/54" aria-hidden="true">${s}</svg>`;
}
const contaHTML = q => { const n = v => `<span class="nb"><b>${v}</b>${blocos(v)}</span>`; return n(q.a) + `<span class="op">${q.op}</span>` + n(q.b) + '<span class="op">=</span>'; };

/* ---------- placar e painel ---------- */
let hudAnt = '';
function updHud() {
  const fogo = R.hero.fire ? 'Agora!' : `${R.passed}/${R.fireAt}`, k = [R.saved, R.bag, R.hero.big, fogo].join(); if (k === hudAnt) return; hudAnt = k;
  $('sSaved').querySelector('b').textContent = R.saved; $('sBag').querySelector('b').textContent = R.bag; $('sLife').hidden = !R.hero.big; $('clock').querySelector('b').textContent = fogo;
}
function pulse(id) { const e = $(id); e.classList.remove('pulse'); void e.offsetWidth; e.classList.add('pulse'); }
function setPanel(mode) {
  $('painel').classList.remove('troca'); void $('painel').offsetWidth; $('painel').classList.add('troca');
  const walk = mode === 'walk', num = !walk && R.q.kind === 'num', conta = $('conta'), ans = $('ans');
  ans.className = ''; $('ok').disabled = true; $('ok').hidden = ans.hidden = $('bOuvir').hidden = walk; $('move').hidden = !walk; $('keys').hidden = !num; $('letters').hidden = walk || num;
  conta.className = walk ? 'dica' : '';
  if (walk) {
    conta.textContent = R.hero.fire ? 'Solte fogo no monstro e pule o cocô!' : R.passed >= R.fireAt ? 'Pegue o cogumelo de fogo!' : 'Corra e bata a cabeça na caixinha da estrela!';
    $('move').classList.remove('off'); $('move').classList.toggle('fire', R.hero.fire); return;
  }
  ctrl.l = ctrl.r = kb.l = kb.r = false; $('pad').classList.remove('l', 'r');
  if (num) { conta.innerHTML = contaHTML(R.q); conta.className = 'num'; $('keys').classList.remove('off'); }
  else { conta.textContent = R.q.emoji; ans.classList.add('word'); $('letters').classList.remove('off'); $('letters').innerHTML = R.q.opts.split('').map(l => `<button data-l="${l}">${l}</button>`).join(''); }
  showInput();
}
function showInput() {
  const ans = $('ans');
  if (R.q.kind === 'num') ans.innerHTML = R.input ? colorNum(R.input) : '&nbsp;';
  else {
    const [a, b] = R.q.word.split('_'); ans.innerHTML = a + (R.input ? `<span class="pick">${R.input}</span>` : '<span class="blank"></span>') + b;
    document.querySelectorAll('#letters button').forEach(b => b.classList.toggle('sel', b.dataset.l === R.input));
  }
  $('ok').disabled = !R.input || R.phase !== 'question';
}
function msg(html, ms) { const m = $('msg'); m.innerHTML = html; m.classList.add('on'); clearTimeout(msg.t); if (ms) msg.t = setTimeout(() => m.classList.remove('on'), ms); }
const depois = (f, ms) => { const r = R; setTimeout(() => { if (R === r && r.phase !== 'end') f(); }, ms); };
const flutua = (x, y, text, life) => R.floats.push({ x, y, text, life });

/* ---------- barreira ---------- */
function nextQuestion() {
  /* 3 de Matemática, 3 de letras, e assim por diante, também no chefão (Tulio, 26/12). Cada corrida começa por uma matéria. */
  const boss = R.gates[R.gi].boss, letras = Math.floor(R.nq++ / 3) % 2 === (R.letrasAntes ? 0 : 1);
  let q; const due = R.missQueue.findIndex(m => (m.q.kind === 'pt') === letras && (boss || m.due <= R.gi) && m.q.txt !== R.lastTxt);
  if (due >= 0) q = R.missQueue.splice(due, 1)[0].q; /* a questão que ele errou volta depois */
  else if (letras) q = palavraNova();
  else for (let i = 0; i < 10; i++) { q = gen(R.level); if (q.txt !== R.lastTxt && q.res >= 0 && q.res <= 99) break; }
  if (boss) R.mon.espera = Math.max(R.mon.espera, 1.6); R.lastTxt = q.txt; R.q = q; R.input = ''; R.qStart = performance.now(); R.qWrong = []; R.phase = 'question'; R.grace = 1.2; R.gap0 = Math.max(110, R.hero.x - alcance() - R.mon.x); R.gapReal = Math.max(20, R.hero.x - alcance() - R.mon.x); setPanel('q'); depois(() => { if (R.q === q) falaConta(q); }, 350); /* a voz espera a tela assentar */
}
/* o chefão: no último portal, a câmera vai até o monstro, cai um cogumelo, ele come e cresce em 3 etapas (Tulio, 26/12); depois ele ruge, a câmera volta e
   as 3 grades trancam a passagem. Cada questão certa quebra uma grade e ele encolhe. A cena vem ANTES da questão, então nada muda enquanto ele responde. */
const CENA = { cai: .9, come: 1.9, cresce: [2.5, 3.35, 4.2], ruge: 5.05, volta: 5.9, fim: 6.7 };
function chegaChefe() {
  const m = R.mon; ctrl.l = ctrl.r = kb.l = kb.r = false; $('pad').classList.remove('l', 'r'); R.phase = 'cena'; R.t = 0; R.cenaN = 0; R.ze = 0; m.espera = 0; m.angry = m.stumble = 0;
  const longe = R.hero.x - MREACH - 28 - 150; if (m.x > longe) m.recuo = Math.max(m.recuo, m.x - longe); /* gigante, ele precisa de espaço para não encostar no Rafa */
  $('move').classList.add('off'); $('conta').textContent = 'Olha o monstro!';
}
const liso = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
function cena(dt) {
  const m = R.mon, t = R.t, passa = (n, em, f) => { if (R.cenaN === n && t >= em) { R.cenaN++; f(); } };
  if (m.recuo > .5) { const d = m.recuo * Math.min(1, dt * 5); m.x -= d; m.recuo -= d; }
  if (m.p > 0) { const a = m.p; m.p = Math.min(1, m.p + dt / .9); m.x += (avanco(m.p) - avanco(a)) * esc(); if (m.p >= 1) m.p = 0; } /* termina a passada */
  R.ze = liso(t / .9) * (1 - liso((t - CENA.volta) / .8));
  passa(0, CENA.cai, () => SFX.mola(1)); passa(1, CENA.cai + .42, () => SFX.susto());
  passa(2, CENA.come, () => { flutua(m.x, GY - 178, 'NHAC!', .7); tone(150, .12, 'square', .08, 90); setTimeout(() => tone(130, .12, 'square', .08, 80), 130); });
  CENA.cresce.forEach((em, i) => passa(3 + i, em + .2, () => {
    m.gAlvo = m.g = (i + 1) / 3; seq([196, 262, 330, 392].map(f => f * (1 + i * .19)), .12, 55, 'square', .07); tone(80 - i * 12, .5, 'sawtooth', .12, 40); vibra(60 + i * 50); if (CALMO) return;
    R.shake = Math.max(R.shake, .14 + i * .08); R.aneis.push({ x: m.x, t: .05, atras: true }); if (i > 1) R.aneis.push({ x: m.x, t: -.15, atras: true });
    for (let k = 0; k < 10; k++) R.parts.push({ x: m.x + rnd(-70, 70), y: GY + 2, vx: rnd(-150, 150), vy: -rnd(20, 90), life: .7, po: true });
    for (let k = 0; k < 9; k++) { const a = Math.random() * 7; R.parts.push({ x: m.x + Math.cos(a) * 60, y: GY - 80 + Math.sin(a) * 60, vx: Math.cos(a) * 110, vy: Math.sin(a) * 110 - 40, life: .9, mag: 9 + Math.random() * 12, cor: 0 }); }
  }));
  passa(6, CENA.ruge, () => { m.ruge = 1.1; R.shake = CALMO ? 0 : .5; SFX.hit(); tone(60, .8, 'sawtooth', .13, 38); vibra([160, 60, 160, 60, 220]); msg('O CHEFÃO!', 1500); });
  passa(7, CENA.volta + .2, () => msg(`Acerte ${CHEFE} para abrir o portal`, 2200));
  if (t >= CENA.fim) { R.ze = 0; R.chefeX = m.x; nextQuestion(); }
}
/* achata para pegar impulso, estica ao crescer e assenta balançando */
function estica(t) {
  if (R.phase !== 'cena' || CALMO) return [1, 1]; let sy = 1; const c = CENA.come;
  if (t > c && t < c + .45) sy = 1 - .07 * Math.abs(Math.sin((t - c) / .15 * Math.PI)); /* mastiga */
  for (const [i, em] of CENA.cresce.entries()) { const d = t - em; if (d < 0 || d > .85) continue; const f = .8 + i * .2; sy = d < .2 ? 1 - .17 * f * Math.sin(d / .2 * Math.PI / 2) : 1 + .24 * f * Math.exp(-(d - .2) * 6.5) * Math.cos((d - .2) * 21); }
  return [1 / Math.sqrt(sy), sy];
}
function cogumeloDoChefe(t) {
  const m = R.mon, a = CENA.cai, b = CENA.come; if (R.phase !== 'cena' || t < a || t > b + .05) return; const x0 = m.x + 96, chao = GY - 34; let x = x0, y, h = 46, rot = 0;
  if (t < b - .3) { const q = (t - a) / .42; y = q < 1 ? chao - 260 * (1 - q * q) : chao - (CALMO ? 0 : Math.abs(Math.sin((q - 1) * 4.2)) * 26 * Math.exp(-(q - 1) * 1.6)); }
  else { const q = (t - b + .3) / .35; x = x0 + (m.x + 34 - x0) * q; y = chao - 46 * q - Math.sin(q * Math.PI) * 50; h = 46 * (1 - .55 * q * q); rot = -q * 1.6; }
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; halo(x, y - h * .5, 58, '200,90,255', .65); halo(x, y - h * .5, 34, '255,160,255', .45); ctx.restore(); spr('cogumelo', 0, x, y, h, { tint: '#7a1fd6', amt: .5, rot });
}
function quebraGrade() {
  const m = R.mon, p = R.arenaPortal; p.tranca--; R.bossStars++; m.gAlvo = p.tranca / CHEFE; m.hurt = .6; m.recuo = Math.max(0, m.x - R.chefeX + (m.p > 0 ? (PASSO - avanco(m.p)) * esc() : 0)); /* acertou: ele volta para onde começou (Tulio, 26/12); o que falta da passada entra na conta */ R.shake = .3; vibra(70); flutua(m.x, GY - 150 * esc() - 20, 'AI!', 1);
  for (let i = 0; i < 12; i++) R.parts.push({ x: p.x - 20 + (CHEFE - 1 - p.tranca) * 20, y: GY - rnd(8, 90), vx: rnd(-140, 60), vy: -rnd(60, 260), life: .9, caco: true });
  depois(() => p.tranca ? msg(p.tranca === 1 ? 'Só falta 1 grade!' : `Faltam ${p.tranca} grades!`, 1300) : (msg('Portal aberto! Pegue o cogumelo de fogo!', 2000), SFX.magia()), 1500);
}
function confirma() {
  if (R.phase !== 'question' || !R.input || R.travado) return;
  const val = R.q.kind === 'num' ? Number(R.input) : R.input; if (val === R.q.res) return right();
  R.wrong++; R.qWrong.push(R.input); R.streak = 0; SFX.wrong();
  if (R.q.kind === 'num' && SPECIAL.includes(R.q.res)) { msg(`<span class="num">${colorNum(R.q.res)}</span><span class="nome">${ext(R.q.res)}</span><span>Agora digite!</span>`, 3200); say(ext(R.q.res)); }
  else msg('Quase! Tente de novo.', 1500);
  R.T = Math.min(T_MAX, R.T + 1.5); R.mon.slow = Math.max(.45, R.mon.slow * .7); R.mon.angry = 1.4; R.mon.espera = Math.max(R.mon.espera, 1.4); flutua(R.mon.x, GY - 165, '😡', 1);
  const alvo = R.q.kind === 'num' ? $('ans') : document.querySelector(`#letters button[data-l="${R.input}"]`); alvo.classList.remove('bad'); void alvo.offsetWidth; alvo.classList.add('bad');
  const r = R; R.travado = true; setTimeout(() => { r.travado = false; if (R === r && R.phase === 'question') { R.input = ''; alvo.classList.remove('bad'); showInput(); } }, 550);
}
function right() {
  const dt = (performance.now() - R.qStart) / 1000, chefe = R.gates[R.gi].boss, bag = PONTES || chefe ? 1 : R.bag;
  R.log.push({ q: R.q, txt: R.q.txt, res: R.q.res, kind: R.q.kind, ok: true, time: dt, wrong: R.qWrong.slice() });
  if (R.qWrong.length) R.missQueue.push({ q: R.q, due: R.gi + 2 });
  R.streak++; if (!chefe) { R.atLevel++; R.passed++; } if (R.streak >= 2) R.T = Math.max(T_MIN, R.T - 1.2);
  R.phase = 'result'; R.t = 0; R.mon.slow = 1; R.gates[R.gi].opening = true; SFX.gate(); if (chefe) quebraGrade();
  else if (dt < 5 && !R.qWrong.length) { R.mon.stumble = 1; R.mon.recuo += 34; if (R.mon.x > R.cam.x + 20) flutua(R.mon.x, GY - 170, 'Tropeçou!', 1.2); SFX.slip(); }
  $('ans').classList.add('good'); $('ok').disabled = true; $('keys').classList.add('off'); $('letters').classList.add('off'); R.saved += bag; R.bag = 0;
  if (R.q.kind === 'num') { msg(`<span class="num">${colorNum(R.q.res)}</span><span class="nome">${ext(R.q.res)}</span>`, 1500); say([ext(R.q.res), elogio()]); }
  else { const [a, b] = R.q.word.split('_'); msg(`<span class="nome">${R.q.emoji} ${a}<span class="u">${R.q.res}</span>${b}</span>`, 1500); say([R.q.txt, elogio()]); }
  for (let i = 0; i < bag; i++) setTimeout(() => fly(R.hero.x, R.hero.y - 40, 'sSaved'), i * 120);
  updHud(); if (chefe) return;
  const turbo = R.streak % 3 === 0; if (turbo) { R.turbo = 5; depois(() => { msg('Super Rafa! 3 acertos seguidos', 1600); SFX.grow(); }, 1550); }
  if (R.passed === R.fireAt) depois(() => msg('Cuidado: o chefão está no portal!', 1800), turbo ? 3000 : 1550);
  else if (R.q.kind === 'num' && R.atLevel >= 4 && R.level < 5) { R.level++; R.atLevel = 0; R.maxLevel = Math.max(R.maxLevel, R.level); depois(() => msg(`Nível ${R.level}: contas ${LV[R.level].nome}`, 1500), turbo ? 3000 : 1550); }
}
function espalha(n, x, y) { for (let i = 0; i < n; i++) R.parts.push({ x, y, vx: rnd(-140, 140), vy: -rnd(260, 380), life: 1.4 }); }
function caught() {
  const h = R.hero, inQ = R.phase === 'question'; R.shake = .4; SFX.hit(); vibra([90, 40, 160]);
  if (h.big) { /* tinha a vida do cogumelo: volta ao normal e perde 2 estrelas */
    h.big = false; h.inv = 2.2; h.vy = -260; const lost = Math.min(2, R.saved); R.saved -= lost; R.perdidas += lost; espalha(lost, h.x, h.y - 40); R.mon.recuo = gapMax(); R.mon.espera = 1.6; if (inQ) { R.grace = 1.6; R.gap0 = R.gapReal = gapMax(); }
    msg(`Ele pegou! ${lost ? `Perdeu ${plural(lost, 'estrela', 'estrelas')}. ` : ''}Agora sem vida extra.`, 2400); say('Ai! Você voltou ao normal!'); updHud(); pulse('sSaved'); return;
  }
  R.phase = 'caught'; R.t = 0; R.why = 'pegou'; if (inQ) R.log.push({ q: R.q, txt: R.q.txt, res: R.q.res, kind: R.q.kind, ok: false, time: null, wrong: R.qWrong.slice() });
  espalha(R.bag, h.x, h.y - 30); R.bag = 0; h.vy = -320; ['keys', 'letters', 'move'].forEach(i => $(i).classList.add('off')); $('ok').disabled = true;
  msg(inQ ? (R.q.kind === 'num' ? `<span>O monstro pegou! Era</span><span class="num">${colorNum(R.q.res)}</span><span class="nome">${ext(R.q.res)}</span>` : `<span>O monstro pegou! Era</span><span class="nome">${R.q.emoji} ${R.q.txt}</span>`) : 'O monstro pegou!', 0);
  say('O monstro pegou!'); updHud();
}
function eatItem(it) {
  const h = R.hero; it.taken = true; SFX.grow();
  if (it.kind === 'cogumelo') { h.big = true; h.inv = .6; h.flex = 1.2; updHud(); pulse('sLife'); msg('Detona Rafa! Ganhou 1 vida', 2000); say('Detona Rafa! Ganhou uma vida!'); return; }
  h.fire = true; Object.assign(R.mon, { flee: true, slow: 1, fear: .9, poopT: 1.2 }); flutua(R.mon.x, GY - 165, '😱', 1.2);
  const p = R.arenaPortal; p.closed = true; R.minX = p.x + 30; /* o portal fecha: ele foge pelas passagens e fica preso ali */
  updHud(); setPanel('walk'); msg('Cogumelo de fogo! Corra atrás dele!', 2200); say('Cogumelo de fogo! Agora corra atrás do monstro!');
}
function shoot() {
  const h = R.hero; if (!h.fire || R.phase !== 'walk' || h.stun > 0 || R.shotCd > 0) return;
  R.shotCd = .28; h.face = R.mon.x < h.x ? -1 : 1; SFX.fire(); /* mira sozinho */
  R.shots.push({ x: h.x + h.face * 16, y: h.y - heroH() * .8, vx: h.face * 420, life: 1.1 });
}

/* ---------- física ---------- */
/* buraco e cocô custam 1 estrela: primeiro a da mochila, depois uma das guardadas */
function perdeEstrela(x, y, texto) {
  const tem = R.bag > 0 || R.saved > 0; if (R.bag > 0) R.bag--; else if (R.saved > 0) { R.saved--; R.perdidas++; }
  if (tem) { espalha(1, x, y); updHud(); pulse('sSaved'); } flutua(x, y - 30, tem ? texto + ' −1' : texto, 1.5);
}
/* a tenda da rua é elástica: afunda com o peso e joga o Rafa mais alto */
const elastica = p => WORLDS[worldAt(p.x)].k === 'rua';
const dobra = (p, x) => (p.d || 0) * Math.sin(Math.PI * clamp((x - p.x) / p.w, 0, 1));
function heroPhysics(dt) {
  for (const p of R.plats) if (p.d || p.dv) { p.dv += (-p.d * 520 - p.dv * 9) * dt; p.d += p.dv * dt; if (Math.abs(p.d) < .15 && Math.abs(p.dv) < 3) p.d = p.dv = 0; }
  const h = R.hero, prev = h.y, hh = heroH(); h.vy += G * dt; h.y += h.vy * dt;
  if (h.vy < 0) for (const b of R.boxes) if (Math.abs(h.x - b.x) < 30 && prev - hh >= b.y && h.y - hh <= b.y) {
    h.y = b.y + hh; h.vy = 150; if (b.hit) continue; b.hit = true; b.bump = 1; R.shake = .25;
    if (b.item === 'cogumelo') R.items.push({ kind: 'cogumelo', x: b.x + 36, y: b.y - 34, vy: -200, taken: false, fall: true });
    else { R.bag++; SFX.star(); updHud(); fly(b.x, b.y - 50, 'sBag'); flutua(b.x, b.y - 62, '+1', 1); }
  }
  let floor = GY;
  for (const o of R.obst) if (o.kind === 'hole' && h.x > o.x0 + 7 && h.x < o.x1 - 7) floor = 1e9;
  if (h.vy >= 0) {
    for (const p of R.plats) if (h.x > p.x - 10 && h.x < p.x + p.w + 10 && prev <= p.y + .5 && h.y >= p.y) floor = Math.min(floor, p.y);
    for (const o of R.obst) if (o.kind === 'rock' && Math.abs(h.x - o.x) < o.cw / 2 + 8 && prev <= o.top + .5 && h.y >= o.top) floor = Math.min(floor, o.top);
  }
  h.tenda = null; for (const p of R.plats) if (floor === p.y && h.y >= floor && h.x > p.x - 10 && h.x < p.x + p.w + 10 && elastica(p)) h.tenda = p;
  if (h.tenda && h.vy > 60) { h.tenda.d = h.tenda.d || 0; h.tenda.dv = Math.min(300, h.vy * .7); SFX.mola(); }
  if (h.y >= floor) { h.y = floor; h.vy = 0; h.ground = true; } else h.ground = false;
  if (h.y > GY + 70) { /* caiu no buraco: volta para a beirada e perde 1 estrela */
    const o = R.obst.find(o => o.kind === 'hole' && h.x > o.x0 - 10 && h.x < o.x1 + 10) || { x0: h.x, x1: h.x };
    h.x = h.face > 0 ? o.x0 - 22 : o.x1 + 22; h.y = GY; h.vy = 0; h.vx = 0; h.stun = .6; SFX.slip(); perdeEstrela(h.x, GY - 40, 'Caiu!');
  }
}
function obstPush() { const h = R.hero; for (const o of R.obst) { if (o.kind !== 'rock') continue; const half = o.cw / 2 + 10; if (h.y > o.top + 3 && Math.abs(h.x - o.x) < half) h.x = h.x < o.x ? o.x - half : o.x + half; } }

function step(dt) {
  const h = R.hero, m = R.mon, cai = (o, k, v = dt) => { o[k] = Math.max(0, o[k] - v); };
  R.t += dt; cai(R, 'turbo'); cai(R, 'shake'); cai(R, 'flash', dt * 1.6); cai(R, 'shotCd'); cai(m, 'angry'); cai(m, 'ruge'); m.g += (m.gAlvo - m.g) * Math.min(1, dt * 2.6); cai(m, 'stumble'); cai(m, 'hurt'); cai(h, 'inv'); cai(h, 'flex'); cai(h, 'stun');
  heroPhysics(dt);
  if (R.phase === 'walk') {
    const dir = h.stun > 0 ? 0 : (ctrl.r || kb.r ? 1 : 0) - (ctrl.l || kb.l ? 1 : 0);
    if (dir) h.face = dir;
    const g = R.gates[R.gi], fim = g.x - 46, falta = fim - h.x; let vmax = WALK * (R.turbo > 0 ? 1.9 : 1); if (dir > 0) vmax = Math.min(vmax, 26 + Math.sqrt(Math.max(0, falta) * 900)); /* freia antes da barreira */
    const alvoV = dir * vmax, ac = 1500 * dt; h.vx += clamp(alvoV - h.vx, -ac, ac); if (dir > 0) h.vx = Math.min(h.vx, vmax);
    if (Math.abs(h.vx) > 4) { h.x = Math.max(R.minX, h.x + h.vx * dt); h.step += dt; obstPush(); } else h.step = 0;
    if (ctrl.jump > 0) { ctrl.jump -= dt; if (h.ground && h.stun <= 0) { ctrl.jump = 0; const alto = h.tenda; h.vy = -JV * (alto ? 1.3 : 1); h.ground = false; if (alto) { alto.dv = -260; alto.d = alto.d || 0; h.tenda = null; SFX.mola(1); } else SFX.jump(); } }
    if (ctrl.fire) { ctrl.fire = false; shoot(); }
    if (h.x > fim) h.x = fim;
    if (!g.wall && h.x >= fim - .5 && h.ground && h.y >= GY) { h.step = 0; h.vx = 0; if (g.boss && !m.gAlvo) chegaChefe(); else nextQuestion(); }
  } else if (R.phase === 'result') {
    if (R.gates[R.gi].boss && R.arenaPortal.tranca) { if (R.t > 2.4) nextQuestion(); }
    else if (R.t > .7) { R.gi++; if (R.gates.length <= R.gi + 1) addSegment(); R.phase = 'walk'; R.minX = h.x; setPanel('walk'); }
  } else if (R.phase === 'cena') cena(dt);
  else if (R.phase === 'caught') { if (R.t > 2.8) return endRound(); }
  else if (R.phase === 'win') {
    m.burn += dt;
    if (R.t > 1.4 && !R.won5 && !PONTES) { R.won5 = true; R.saved += 5; updHud(); for (let i = 0; i < 5; i++) setTimeout(() => fly(m.x, GY - 90, 'sSaved'), i * 110); flutua(m.x, GY - 110, '+5', 2); }
    if (R.t > 2.8) { R.why = 'venceu'; return endRound(); }
  }
  for (const it of R.items) {
    if (it.taken) continue;
    if (it.fall) { it.vy += G * dt; it.y += it.vy * dt; let fl = GY; for (const p of R.plats) if (it.x > p.x && it.x < p.x + p.w && it.y - it.vy * dt <= p.y + 1) fl = Math.min(fl, p.y); if (it.y >= fl) { it.y = fl; it.vy = 0; it.fall = false; } }
    if (R.phase === 'walk' && Math.abs(h.x - it.x) < 26 && Math.abs(h.y - it.y) < 46) eatItem(it);
  }
  if (m.flee) fuga(dt);
  else if (!['caught', 'cena'].includes(R.phase)) andaMonstro(dt);
  andaBichos(dt);
  const faisca = x => { for (let i = 0; i < 14; i++) R.parts.push({ x, y: GY - 65, vx: rnd(-160, 160), vy: -rnd(120, 360), life: 1, spark: true }); };
  for (const p of R.portals) {
    if (!p.heroIn && h.x > p.x) { p.heroIn = true; R.flash = 1; SFX.gate(); SFX.magia(); magia(p.x); msg(WORLDS[p.w].nome, 1800); say(WORLDS[p.w].nome); faisca(p.x); }
    if (!p.monIn && !m.flee && (m.x > p.x || h.x > p.x + 175)) { p.monIn = true; R.aneis.push({ x: p.x, t: 0 }); if (m.x < p.x) { m.x = p.x + 6; m.surge = 0; m.espera = 1; m.recuo = 0; } faisca(p.x); flutua(p.x + 20, GY - 165, 'Ele veio junto!', 1.6); }
  }
  const bw = worldAt(R.cam.x + viewW() * .5); if (bw !== R.bg.w) { R.bg.prev = R.bg.w; R.bg.w = bw; R.bg.fade = 0; } R.bg.fade = Math.min(1, R.bg.fade + dt * 1.4);
  for (const g of R.gates) if (g.opening) g.open = Math.min(1, g.open + dt * 1.9);
  for (const a of R.aneis) a.t += dt; R.aneis = R.aneis.filter(a => a.t < 1.3);
  for (const b of R.boxes) cai(b, 'bump', dt * 5);
  for (const p of R.parts) { p.vy += (p.mag ? 60 : p.smoke ? -200 : p.spark ? 300 : 900) * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; } R.parts = R.parts.filter(p => p.life > 0);
  for (const f of R.floats) { f.y -= 30 * dt; f.life -= dt; } R.floats = R.floats.filter(f => f.life > 0);
  const vw = viewW(), alvo = m.flee || R.phase === 'win' ? Math.max(h.x - .9 * vw, Math.min(h.x - .62 * vw, m.x - .15 * vw)) : R.phase === 'walk' ? h.x - .5 * vw : R.phase === 'cena' && R.t < CENA.volta ? m.x + 20 - .5 * vw : h.x - .7 * vw;
camera(alvo + (R.phase === 'walk' ? h.vx * .25 : 0), dt);
  const pk = m.flee || R.phase === 'caught' ? 0 : clamp((1 - (h.x - alcance() - m.x) / gapMax() - .5) / .5, 0, 1), pe = $('perigo');
  if (Math.abs(pk - (R.pk || 0)) > .03 || (!pk && R.pk)) { R.pk = pk; pe.style.opacity = pk.toFixed(2); pe.classList.toggle('forte', pk > .6); }
  updHud();
}
function magia(x) {
  for (let i = 0; i < 3; i++) R.aneis.push({ x, t: -i * .16 });
  for (let i = 0; i < (CALMO ? 12 : 46); i++) { const a = Math.random() * 7, v = rnd(40, 240); R.parts.push({ x: x + Math.cos(a) * 16, y: GY - 60 + Math.sin(a) * 30, vx: Math.cos(a) * v + 50, vy: Math.sin(a) * v - 40, life: .8 + Math.random() * 1.1, mag: 8 + Math.random() * 16, cor: i % 3 }); }
}
/* câmera com inércia: nunca salta, mesmo quando o enquadramento muda (na conta, ela abre para mostrar o monstro) */
function camera(alvo, dt) {
  const c = R.cam, lento = R.phase === 'walk' && !R.mon.flee ? .32 : .75; c.st += (lento - c.st) * Math.min(1, dt * (lento > c.st ? 8 : .9));
  const w = 2 / c.st, k = w * dt, e = 1 / (1 + k + .48 * k * k + .235 * k * k * k), d = c.x - alvo, t = (c.v + w * d) * dt; c.v = (c.v - w * t) * e; c.x = alvo + (d + t) * e;
}
/* o monstro anda sozinho: uma passada lenta, o pé bate no chão, ele respira e dá a próxima.
   Quem corre é o Rafa; o monstro fica para trás e sai da tela. Só fora da vista ele encurta a distância. */
function andaMonstro(dt) {
  const h = R.hero, m = R.mon, fora = R.cam.x - 88; m.surge = Math.min(1, m.surge + dt * 2);
  if (m.recuo > .5) { const d = m.recuo * Math.min(1, dt * 3.2); m.x -= d; m.recuo -= d; }
  else if (m.espera > 0) m.espera -= dt * (R.phase === 'question' ? Math.max(.6, m.slow) : 1);
  else if (R.phase !== 'result' || m.p > 0) {
    const v = monSpeed() * m.slow, ciclo = PASSO * esc() / v, dur = clamp(ciclo * .8, 1.1, 2.3), a = m.p; m.p = Math.min(1, m.p + dt / dur);
    m.x += (avanco(m.p) - avanco(a)) * esc(); if ((a < .5 && m.p >= .5) || (a < .85 && m.p >= .85)) pisada(); /* cada pé que bate no chão */
    if (m.p >= 1) { m.p = 0; m.espera = Math.max(.05, ciclo - dur); }
  }
  if (R.phase === 'walk' && m.x < fora) m.x = fora;
  const lim = h.x - alcance(); if (m.x >= lim && m.recuo <= .5 && h.inv <= 0 && R.phase !== 'result') { m.x = lim; return caught(); } if (m.x > lim) m.x = lim;
  for (const o of R.obst) if (o.kind === 'rock' && !o.fim && m.x + 40 > o.x && Math.abs(h.x - o.x) > 45) { o.fim = true; R.shake = Math.max(R.shake, .16); SFX.passo(); for (let i = 0; i < 7; i++) R.parts.push({ x: o.x + rnd(-14, 14), y: GY - rnd(4, 24), vx: rnd(-90, 130), vy: -rnd(90, 240), life: .8, caco: true }); }
  R.obst = R.obst.filter(o => !o.fim); /* pedra e caixa no caminho ele esmaga */
}
function pisada() {
  const m = R.mon, perto = clamp(1 - (R.hero.x - alcance() - m.x) / 420, 0, 1); if (m.x < R.cam.x - 70) return; SFX.passo(perto); if (perto > .1) vibra(Math.round(12 + 45 * perto)); R.shake = Math.max(R.shake, .07 + .1 * perto);
  for (let i = 0; i < 6; i++) R.parts.push({ x: m.x + 34 + rnd(-16, 16), y: GY + 2, vx: rnd(-60, 60), vy: -rnd(10, 45), life: .5, po: true });
}
/* bichinho surpresa: espia do buraco, o Rafa leva um susto e para, ele salta para fora e vem andando devagar.
   Dá para pular por cima ou cair em cima dele (fica tonto). Encostar custa 1 estrela. */
function andaBichos(dt) {
  const h = R.hero;
  for (const b of R.bichos) {
    const x0 = b.o.x0, muda = st => { b.st = st; b.t = 0; }; b.t += dt;
    if (b.st === 'toca') { if (R.phase === 'walk' && !h.fire && h.ground && h.y >= GY && x0 - h.x < 180 && x0 - h.x > 110) { muda('espia'); h.stun = Math.max(h.stun, .95); h.vx *= .3; SFX.susto(); flutua(h.x, GY - 72, '!', .9); } else if (h.x > b.o.x1) b.fim = true; }
    else if (b.st === 'espia') { if (b.t > .5) { muda('salta'); SFX.jump(); } }
    else if (b.st === 'salta') { const q = Math.min(1, b.t / .5); b.x = b.o.x - 92 * q; b.y = 70 * 4 * q * (1 - q) * .8; if (q >= 1) { b.y = 0; muda('anda'); } }
    else if (b.st === 'anda') { if (R.phase === 'walk') b.x -= 34 * dt; if (b.t > 7 || h.x > b.x + 70 || b.x < R.minX - 20) muda('volta'); }
    else if (b.st === 'volta') { b.x -= 95 * dt; b.y = Math.abs(Math.sin(b.t * 9)) * 10; if (b.t > 2.5 || b.x < R.cam.x - 60) b.fim = true; } /* desiste e sai correndo */
    else if (b.st === 'tonto' && b.t > 2) b.fim = true;
    if ((b.st === 'anda' || b.st === 'salta') && R.phase === 'walk' && Math.abs(h.x - b.x) < 20 && h.y > GY - b.y - 34) {
      if (h.vy > 40 && h.y < GY - 6) { muda('tonto'); b.y = 0; h.vy = -330; SFX.mola(); flutua(b.x, GY - 60, 'Boa!', 1); }
      else if (b.st === 'anda' && h.inv <= 0) { muda('volta'); h.stun = .5; h.vx = 0; SFX.slip(); perdeEstrela(h.x, h.y - 40, 'Ai!'); }
    }
    if (R.mon.x + 55 > b.x && b.st !== 'toca' && !R.mon.flee) { b.fim = true; for (let i = 0; i < 6; i++) R.parts.push({ x: b.x + rnd(-14, 14), y: GY - rnd(6, 34), vx: rnd(-40, 80), vy: -rnd(20, 80), life: .6, po: true }); }
  }
  R.bichos = R.bichos.filter(b => !b.fim);
}
function desenhaBichos(t) {
  for (const b of R.bichos) {
    if (b.st === 'toca') continue; const passo = Math.floor(t * (b.st === 'volta' ? 12 : 5)) % 2;
    if (b.st === 'espia') { const q = Math.sin(Math.min(1, b.t / .22) * Math.PI / 2); ctx.save(); ctx.beginPath(); ctx.rect(b.o.x0, GY - 100, 60, 102); ctx.clip(); spr(b.k, 0, b.o.x + (CALMO ? 0 : Math.sin(t * 45) * 1.2), GY + 44 - 24 * q, 44); ctx.restore(); continue; }
    if (b.st !== 'salta') sombra(b.x, 30);
    spr(b.k, b.st === 'tonto' ? 3 : b.st === 'salta' ? 0 : 1 + passo, b.x, GY + 3 - b.y - (b.st === 'anda' && passo ? 1.5 : 0), 44, { alpha: b.st === 'tonto' ? (2 - b.t) * 2 : 1 });
    if (b.st === 'tonto') for (let i = 0; i < 3; i++) { const a = t * 6 + i * 2.1; spr('estrela', 0, b.x + Math.cos(a) * 16, GY - 24 + Math.sin(a) * 4, 10); }
  }
}
/* o final: o monstro foge devagar, com medo, até ficar preso no portal fechado */
function fuga(dt) {
  const h = R.hero, m = R.mon, parede = R.arenaPortal.x + 78;
  if (R.phase === 'walk') {
    if (m.fear > 0) m.fear -= dt;
    else if (!m.stuck) {
      m.x -= (m.hurt > 0 ? 145 : 112) * dt; m.poopT -= dt;
      if (m.poopT <= 0 && !R.obst.some(o => Math.abs(o.x - (m.x + 58)) < 50) && !R.decos.some(o => Math.abs(o.x - (m.x + 58)) < 70)) { m.poopT = 3 + Math.random() * 1.5; R.poops.push({ x: m.x + 58, alive: true }); SFX.pum(); flutua(m.x + 50, GY - 50, pick(['PRRRT!', 'PUM!', 'FRRR!']), 1.1); }
      if (m.x <= parede) { m.x = parede; m.stuck = true; msg('O portal fechou! Ele está preso!', 2000); }
    }
  }
  for (const p of R.poops) if (p.alive && h.ground && h.y >= GY && h.stun <= 0 && Math.abs(h.x - p.x) < 16) { p.alive = false; h.stun = .8; SFX.slip(); perdeEstrela(h.x, h.y - 40, 'Eca!'); }
  for (const s of R.shots) {
    s.x += s.vx * dt; s.life -= dt;
    for (const p of R.poops) if (p.alive && Math.abs(s.x - p.x) < 18 && s.y > GY - 30) { p.alive = false; s.life = 0; R.parts.push({ x: p.x, y: GY - 10, vx: 0, vy: -120, life: .5, smoke: true }); }
    if (R.phase !== 'walk' || s.life <= 0 || Math.abs(s.x - m.x) >= 62) continue;
    s.life = 0; if (m.hurt > 0) continue;
    m.hurt = 1; R.shake = .2; if (!PONTES) { R.saved++; R.fireStars++; updHud(); fly(m.x, GY - 90, 'sSaved'); } SFX.star(); flutua(m.x, GY - 165, PONTES ? 'AI!' : 'AI! +1', .9); /* cada tiro que acerta vira estrela; com 5, ele está vencido */
    if (--m.hp <= 0) { R.phase = 'win'; R.t = 0; setPanel('walk'); $('move').classList.add('off'); }
  }
  R.shots = R.shots.filter(s => s.life > 0);
}

/* ---------- desenho ---------- */
const cv = $('cv'), ctx = cv.getContext('2d'); let W = 0, H = 0, sc = 1, offY = 0, dpr = 1;
function resize() { dpr = Math.min(2, window.devicePixelRatio || 1); W = cv.clientWidth * dpr; H = cv.clientHeight * dpr; cv.width = W; cv.height = H; sc = Math.min(H / 300, W / 400); offY = H / sc - 300; }
new ResizeObserver(() => { resize(); if (R) draw(performance.now() / 1000); }).observe(cv);
const IMG = {}; const url = k => `img/${k}.webp`;
const deMonstro = new Set(MONS.filter(m => m.s).flatMap(m => ['Passo', 'Acao', 'Foge'].map(k => m.s + k)));
for (const k in SPR) if (!deMonstro.has(k)) { const i = new Image(); i.src = url(k); IMG[k] = i; }
const decodifica = k => window.createImageBitmap && IMG[k].decode().then(() => createImageBitmap(IMG[k])).then(b => { IMG[k] = b; }).catch(() => {});
/* as folhas de cada monstro novo só são baixadas quando ele é o próximo */
function carregaMonstro() { const m = MONS.find(x => x.id === S.prox); if (m && m.s) for (const f of ['Passo', 'Acao', 'Foge']) { const k = m.s + f; if (!IMG[k]) { IMG[k] = new Image(); IMG[k].src = url(k); decodifica(k); } } }
/* personagens já decodificados: sem isso, a tela trava na primeira vez que uma pose aparece */
for (const k of ['monPasso', 'monAcao', 'monFoge', 'rafaRun', 'superRun', 'rafaPose', 'detRun', 'detPose', 'fogoRun', 'fogoSopro']) decodifica(k);
IMG.bloco.addEventListener('load', () => { /* bloco rosa = o que guarda o cogumelo */
  const b = IMG.bloco, c = document.createElement('canvas'); c.width = b.naturalWidth; c.height = b.naturalHeight; const x = c.getContext('2d'); x.drawImage(b, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(255,110,190,.55)'; x.fillRect(0, 0, c.width, c.height); IMG.blocoRosa = c;
});
SPR.blocoRosa = SPR.bloco;
const pronta = i => i && (i.getContext || i.close || (i.complete && i.naturalWidth));
const F12 = t => Math.floor(t * 12);  /* animação a 12 quadros por segundo */
const TC = document.createElement('canvas'), tcx = TC.getContext('2d');
function spr(k, f, x, yb, h, o = {}) { /* x = centro, yb = pés; o: flip, alpha, rot, tint, amt, sx, sy */
  const im = IMG[k], m = SPR[k]; if (!pronta(im)) return;
  const w = m.w * h / m.h; f = ((f % m.n) + m.n) % m.n; let src = im, sx = f * m.w;
  if (o.amt > 0) {
    if (TC.width !== m.w || TC.height !== m.h) { TC.width = m.w; TC.height = m.h; } tcx.globalCompositeOperation = 'source-over'; tcx.clearRect(0, 0, m.w, m.h); tcx.drawImage(im, sx, 0, m.w, m.h, 0, 0, m.w, m.h);
    tcx.globalCompositeOperation = 'source-atop'; tcx.globalAlpha = o.amt; tcx.fillStyle = o.tint; tcx.fillRect(0, 0, m.w, m.h); tcx.globalAlpha = 1; src = TC; sx = 0;
  }
  ctx.save(); if (o.alpha != null) ctx.globalAlpha *= clamp(o.alpha, 0, 1); ctx.translate(x, yb); if (o.rot) ctx.rotate(o.rot); if (o.flip) ctx.scale(-1, 1); if (o.sy) ctx.scale(o.sx, o.sy); ctx.drawImage(src, sx, 0, m.w, m.h, -w / 2, -h, w, h); ctx.restore();
}
const sombra = (x, w, y = GY) => { ctx.fillStyle = 'rgba(27,16,38,.28)'; ctx.fillRect(x - w / 2, y - 1, w, 5); ctx.fillRect(x - w / 2 + 5, y - 3, w - 10, 9); };
/* pesado demais para pular: no buraco, o pé afunda e ele atravessa por dentro */
function afunda(x) { let y = 0; for (const o of R.obst) if (o.kind === 'hole') { const d = Math.abs(x - o.x) / 80; if (d < 1) y = Math.max(y, (1 - d * d) ** 2 * 26); } return y; }
function drawMonster(t) {
  const m = R.mon, MH = 150 * esc(); let k = 'monPasso', f = Math.floor(m.p * NQ), x = m.x, a = m.surge, rot = 0, y = GY + 4 + (m.flee ? 0 : afunda(x)), h = MH;
  if (R.phase === 'win') { k = 'monAcao'; f = 6 + (F12(t) >> 2) % 2; a = 1 - Math.max(0, m.burn - 1.6); }
  else if (m.flee) { k = 'monFoge'; f = m.fear > 0 || m.stuck ? (F12(t) >> 1) % 2 * 4 + 1 : F12(t); if (m.stuck || m.fear > 0) x += Math.sin(t * 40) * 2; }
  else if (R.phase === 'caught') { k = 'monAcao'; f = 4 + (F12(t) >> 2) % 2; }
  else if (m.ruge > 0 && m.p === 0) { k = 'monAcao'; f = 4 + (F12(t) >> 1) % 2; x += CALMO ? 0 : Math.sin(t * 50) * 1.5; }
  else if (m.angry > 0 && m.p === 0) { k = 'monAcao'; f = Math.floor(t * 3) % 2; } /* bufa, parado no lugar */
  else if (m.p === 0 && !CALMO) h *= 1 + Math.sin(t * 2.6) * .008; /* respira entre as passadas */
  if (m.stumble > 0) rot = -Math.sin((1 - m.stumble) * Math.PI) * .13;
  if (R.mo.s) { /* monstros novos: folhas próprias, com 1 desenho bravo, 1 rugindo, 1 queimado e 4 de fuga */
    if (k === 'monAcao') { f = f < 2 ? 0 : f < 6 ? 1 : 2; h *= SPR[folha('Acao')].h / 324; if (!CALMO && f < 2) h *= 1 + Math.sin(t * 22) * .012; } else if (k === 'monFoge') { f = m.fear > 0 || m.stuck ? 1 : Math.floor(t * 9); h *= SPR[folha('Foge')].h / 324; if (R.mo.voa) { /* foge voando, de jetpack ou de asa */ y -= 24 + (CALMO ? 0 : Math.sin(t * 7) * 5); if (!CALMO && R.mo.voa === 'jato') for (let i = 0; i < 6; i++) { const q = (t * 2.2 + i / 6) % 1, l = 9 * (1 - q); ctx.fillStyle = q < .35 ? '#ffe45c' : q < .7 ? '#ff8a1f' : '#b8a8b8'; ctx.fillRect(x + h * .46 + q * 34 - l / 2, y - h * .3 + q * 30 + Math.sin(i * 5) * 4 - l / 2, l, l); } } }
    k = k.replace('mon', R.mo.s);
  }
  const [ex, ey] = estica(R.t); let brilho = 0; if (R.phase === 'cena' && !CALMO) for (const em of CENA.cresce) { const d = R.t - em - .16; if (d > 0 && d < .4) brilho = (1 - d / .4) * .85; }
  if (R.phase === 'cena' && R.t > CENA.come - .3 && R.t < CENA.come + .05 && R.mo.s) { k = folha('Acao'); f = 1; h = MH * SPR[k].h / 324; } /* abre a boca */
  if (a <= 0) return; if (k === folha('Passo')) { pintaVivo(f, t); k = 'monVivo'; f = 0; } sombra(x, 104 * esc() * ex);
  if (m.g > .05) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; halo(x, GY - MH * .5, MH * .95, '255,70,90', .5 * m.g * (CALMO ? 1 : .8 + .2 * Math.sin(t * 6))); halo(x, GY - MH * .5, MH * .7, '170,60,255', .5 * m.g); ctx.restore(); }
  ctx.save(); ctx.beginPath(); ctx.rect(x - 260, -900, 520, 900 + GY + 5); ctx.clip();
  spr(k, f, x, y, h, { sx: ex, sy: ey, tint: brilho ? '#f3d9ff' : m.hurt > 0 ? '#ff6a1f' : '#e5282d', amt: brilho ? brilho : m.angry > 0 ? Math.min(.5, m.angry * .6) : m.hurt > 0 ? .5 : 0, alpha: a, rot }); ctx.restore();
  if (m.stumble > 0) for (let i = 0; i < 3; i++) { const an = t * 6 + i * 2.1; spr('estrela', 0, x + Math.cos(an) * 30, GY - MH + 6 + Math.sin(an) * 7, 16); }
  if (m.hurt > 0) for (let i = 0; i < 4; i++) spr('bolaFogo', 0, x - 34 + (i * 23), GY - 26 - ((t * 60 + i * 31) % 80), 18, { alpha: m.hurt, rot: -Math.PI / 4 });
  if (R.arenaPortal && R.arenaPortal.tranca && m.gAlvo > 0 && R.phase !== 'cena') for (let i = 0, by = Math.max(GY - MH - 16, 38 * dpr / sc - offY); i < CHEFE; i++) { ctx.fillStyle = '#1b1026'; ctx.fillRect(x - 40 + i * 27, by, 25, 12); ctx.fillStyle = i < R.arenaPortal.tranca ? '#c77dff' : '#6d6478'; ctx.fillRect(x - 38 + i * 27, by + 2, 21, 8); }
  if (m.flee && R.phase === 'walk') for (let i = 0, by = GY - MH - (R.mo.voa ? 36 : 18); i < 5; i++) { ctx.fillStyle = '#1b1026'; ctx.fillRect(x - 52 + i * 21, by, 19, 12); ctx.fillStyle = i < m.hp ? '#e5282d' : '#6d6478'; ctx.fillRect(x - 50 + i * 21, by + 2, 15, 8); }
}
/* rosto vivo: cada olho olha para um lado, pisca sozinho, e a boca tem o próprio ritmo.
   OLHO = centro do olho de perto em cada quadro da passada; a cabeça é rígida, então o resto acompanha. */
const OLHO = [[148,91],[150.5,90.5],[155.5,88],[158.5,86],[162,83],[162,79],[160.5,75.5],[159,72],[157.5,72],[155.5,77.5],[153,75],[149,78],[147.5,78],[145.5,79],[143,79.5],[141.5,80.5],[140.5,82],[142,85],[144,88],[145,90]];
const ABERTA = 4, MEIA = 1, FECHADA = 0, LINGUA = 2, LAMBE = 3;
const cara = { t: 0, boca: ABERTA, fila: [], ate: 1, olhos: [0, 1].map(i => ({ x: 0, y: 0, ax: 0, ay: 0, ate: .5 + i, pisca: 2 + i * 1.7, gira: 0 })) };
function animaCara(t) {
  const dt = clamp(t - cara.t, 0, .1); cara.t = t;
  if (t > cara.ate) {
    if (!cara.fila.length) cara.fila = pick([[[MEIA, .09], [FECHADA, .7], [MEIA, .09], [ABERTA, 1.3]], [[MEIA, .1], [FECHADA, .16], [MEIA, .1], [ABERTA, .2], [MEIA, .1], [FECHADA, .16], [MEIA, .1], [ABERTA, 1.1]], [[LINGUA, 1.5], [ABERTA, .8]], [[MEIA, .09], [FECHADA, .25], [LAMBE, .9], [FECHADA, .3], [MEIA, .09], [ABERTA, .9]]]);
    const [b, d] = cara.fila.shift(); cara.boca = b; cara.ate = t + d;
  }
  /* olho maluco só em alguns (Tulio, 26/12): nos outros, os dois olhos vão juntos, quase sempre no Rafa, e piscam na mesma hora */
  if (!R.mo.maluco) {
    const [o, p] = cara.olhos; o.gira = p.gira = 0;
    if (t > o.ate) { const olha = Math.random() < .7; o.ax = olha ? .75 : Math.random() * 1.2 - .6; o.ay = olha ? .15 : Math.random() * .8 - .4; o.ate = t + (olha ? 1.8 : .7) + Math.random(); }
    p.ax = o.ax; p.ay = o.ay; p.ate = o.ate; p.pisca = o.pisca;
  }
  cara.olhos.forEach((o, i) => {
    if (R.mo.maluco && t > o.ate) { o.gira = Math.random() < .22 ? pick([-1, 1]) : 0; const a = Math.random() * 7, f = .35 + Math.random() * .65; o.ax = Math.cos(a) * f; o.ay = Math.sin(a) * f; o.ate = t + (o.gira ? 1.3 : .35 + Math.random() * 1.3); }
    if (o.gira) { const a = t * 7 * o.gira + i; o.ax = Math.cos(a); o.ay = Math.sin(a); }
    const k = Math.min(1, dt * 11); o.x += (o.ax - o.x) * k; o.y += (o.ay - o.y) * k; if (t > o.pisca + .16) o.pisca = t + 1.6 + Math.random() * 3.6;
  });
}
const VC = document.createElement('canvas'), vcx = VC.getContext('2d'); VC.width = SPR.monPasso.w; VC.height = SPR.monPasso.h; SPR.monVivo = { n: 1, w: VC.width, h: VC.height }; IMG.monVivo = VC;
/* pupila que passeia dentro do olho e pálpebra que pisca */
function pintaOlho(i, x, y, rx, ry, palp, t) {
  const o = cara.olhos[i], io = R.mo.iris, dil = CALMO ? 1 : 1 + .28 * Math.sin(t * 1.3 + (R.mo.maluco ? i * 1.9 : 0)) + .3 * (R.pk || 0); /* a pupila abre e fecha devagar, e cresce quando ele chega perto */
  desenhaOlho(vcx, x, y, rx, ry, io[i % io.length], { x: o.x, y: o.y, d: dil, t: CALMO ? 0 : t + i });
  const fecha = Math.max(R.mo.sono || 0, t > o.pisca && !CALMO ? Math.sin(clamp((t - o.pisca) / .16, 0, 1) * Math.PI) : 0); /* sono: pálpebra sempre um pouco baixa, para o olho grande ficar tranquilo */
  if (fecha > .1) { vcx.save(); vcx.beginPath(); vcx.ellipse(x, y, rx, ry, 0, 0, 7); vcx.clip(); const b = y - ry + ry * 2 * fecha; vcx.fillStyle = palp; vcx.fillRect(x - rx, y - ry, rx * 2, b - y + ry); vcx.fillStyle = '#4a2430'; vcx.fillRect(x - rx, b - 3, rx * 2, 3); vcx.restore(); }
}
function pintaVivo(f, t) {
  const fs = SPR[folha('Passo')]; if (VC.width !== fs.w) { VC.width = SPR.monVivo.w = fs.w; }
  if (R.mo.s) {
    const im = IMG[folha('Passo')], [ox, oy] = R.mo.olho[f]; if (!CALMO) animaCara(t); vcx.clearRect(0, 0, fs.w, fs.h); if (!pronta(im)) return; vcx.drawImage(im, f * fs.w, 0, fs.w, fs.h, 0, 0, fs.w, fs.h);
    R.mo.olhos.forEach(([dx, dy, rx, ry], i) => { const [x, y] = i && R.mo.olho2 ? R.mo.olho2[f] : [ox + dx, oy + dy]; pintaOlho(i, x, y, rx, ry, R.mo.palp, t); }); return;
  }
  const m = SPR.monPasso, c = SPR.monCara, [ox, oy] = OLHO[f]; if (!CALMO) animaCara(t); vcx.clearRect(0, 0, m.w, m.h); if (!pronta(IMG.monPasso)) return; vcx.drawImage(IMG.monPasso, f * m.w, 0, m.w, m.h, 0, 0, m.w, m.h);
  if (!pronta(IMG.monCara)) return; vcx.drawImage(IMG.monCara, cara.boca * c.w, 0, c.w, c.h, Math.round(ox) - 60, Math.round(oy) - 50, c.w, c.h);
  [[ox, oy, 20.5, 20], [ox + 76, oy - .7, 13, 18]].forEach(([x, y, rx, ry], i) => pintaOlho(i, x, y, rx, ry, '#93a65c', t));
}
/* luz do portal: halo que pulsa, raios girando e pó de estrela sendo sugado */
const CORES = ['190,120,255', '110,230,255', '255,215,120'];
function halo(x, y, r, cor, a) { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${cor},${a})`); g.addColorStop(1, `rgba(${cor},0)`); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
function luzPortal(p, t) {
  const y = GY - 62, pu = CALMO ? .5 : .5 + .5 * Math.sin(t * 2.4), perto = clamp(1 - Math.abs(R.hero.x - p.x) / 260, 0, 1); ctx.save(); ctx.globalCompositeOperation = 'lighter';
  halo(p.x, y, 120 + pu * 14 + perto * 30, CORES[0], .4 + .3 * perto); halo(p.x, y, 74, CORES[1], .25 + .2 * pu);
  ctx.translate(p.x, y); ctx.rotate(CALMO ? 0 : t * .25); for (let i = 0; i < 10; i++) { ctx.rotate(Math.PI / 5); const L = 105 + (i % 3) * 22 + perto * 26, g = ctx.createLinearGradient(0, 0, L, 0); g.addColorStop(.3, `rgba(${CORES[i % 3]},${.16 + .16 * perto})`); g.addColorStop(1, `rgba(${CORES[i % 3]},0)`); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(L, -9); ctx.lineTo(L, 9); ctx.fill(); } ctx.restore();
}
function poPortal(p, t) {
  const y = GY - 58; ctx.save(); ctx.globalCompositeOperation = 'lighter'; halo(p.x, y, 34, CORES[1], .3 + (CALMO ? 0 : .15 * Math.sin(t * 5))); ctx.restore(); if (CALMO) return;
  for (let i = 0; i < 16; i++) { const q = (t * .38 + i * .618) % 1, a = i * 2.4 + q * 5, r = (1 - q) * (62 + i % 4 * 14); spr('brilho', 0, p.x + Math.cos(a) * r, y + Math.sin(a) * r * .95 + 7, 7 + (1 - q) * 9, { alpha: Math.sin(q * Math.PI) * (.6 + .4 * Math.sin(t * 9 + i)) }); }
}
function desenhaAneis(atras) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (const a of R.aneis) { if (a.t < 0 || !a.atras === atras) continue; const q = a.t / 1.3, r = 20 + 250 * (1 - (1 - q) ** 3); for (let i = 0; i < 3; i++) { ctx.strokeStyle = `rgba(${CORES[i]},${(1 - q) * .34})`; ctx.lineWidth = (1 - q) * 11 + 1; ctx.beginPath(); ctx.arc(a.x, GY - 60, Math.max(1, r - i * 9), 0, 7); ctx.stroke(); } } ctx.restore(); }
/* turbo no estilo Super Rafa: rastro dourado, luz e chamas em volta */
function aura(t, k, f, Hh, flip) {
  const h = R.hero, forca = Math.min(1, R.turbo * 1.5), l = R.rastro;
  if (!CALMO) {
    if (Math.abs(h.vx) > 60 || !h.ground) { if (!l.length || Math.abs(l[l.length - 1].x - h.x) > 11) l.push({ x: h.x, y: h.y, k, f, Hh, flip }); } else if (l.length) l.shift(); if (l.length > 6) l.shift();
    l.forEach((r, i) => { if (Math.abs(r.x - h.x) > 5) spr(r.k, r.f, r.x, r.y + 2, r.Hh, { flip: r.flip, tint: i % 2 ? '#fff3a8' : '#ffb01f', amt: .85, alpha: (i + 1) / l.length * .6 * forca }); });
  }
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = forca; const cy = h.y - Hh * .5, pu = CALMO ? 1 : .85 + .15 * Math.sin(t * 16);
  halo(h.x, cy, Hh * .95 * pu, '255,190,40', .55); halo(h.x, cy, Hh * .55, '255,245,170', .5);
  ctx.globalCompositeOperation = 'source-over';
  for (const [cor, g] of [['rgba(255,176,31,.75)', 1], ['rgba(255,240,150,.85)', .66]]) { ctx.fillStyle = cor; /* línguas de fogo atrás dele */
    for (let i = 0; i < 9; i++) { const u = i / 4 - 1, q = CALMO ? .5 : .5 + .5 * Math.sin(Math.floor(t * 14) * 2.3 + i * 2.1), bx = h.x + u * Hh * .3, by = h.y - Hh * (.12 + .28 * (1 - Math.abs(u))), L = Hh * g * (.42 + .3 * q) * (1.25 - .5 * Math.abs(u)), px = bx + u * L * .5 - h.vx * .06 * g, w = Hh * .1 * (.7 + .3 * g);
      ctx.beginPath(); ctx.moveTo(bx - w, by + 3); ctx.lineTo(px, by - L); ctx.lineTo(bx + w, by + 3); ctx.lineTo(bx, by + w * 1.4); ctx.fill(); } }
  ctx.restore();
}
function drawHero(t) {
  const h = R.hero; if (h.inv > 0 && Math.floor(t * 10) % 2 && !CALMO) return;
  const anda = h.step > 0 && h.ground, ar = !h.ground, flip = h.face < 0 && R.phase !== 'question'; let k, f = 0, Hh = h.big ? 74 : 54;
  if (h.fire) { Hh = 76; if (R.phase === 'win') { k = 'detPose'; f = 3; } else if (R.shotCd > .04) { k = 'fogoSopro'; f = Math.min(3, Math.floor((.28 - R.shotCd) * 14)); Hh = 70; } else { k = 'fogoRun'; f = anda ? F12(t) : 0; } }
  else if (h.big) { [k, f] = R.phase === 'caught' ? ['detPose', 1] : h.flex > 0 ? ['detPose', 2] : ar ? ['detPose', 1] : anda || R.phase === 'result' ? ['detRun', F12(t)] : ['detPose', 0]; }
  else if (R.turbo > 0 && R.phase !== 'caught' && h.stun <= 0) { k = 'superRun'; f = ar ? 3 : anda ? Math.floor(t * 18) % 8 : 8; Hh = 62; } /* Super Rafa dourado */
  else { [k, f] = R.phase === 'caught' || h.stun > 0 ? ['rafaPose', 3] : ar ? ['rafaPose', 1] : anda ? ['rafaRun', F12(t)] : ['rafaPose', 0]; }
  if (h.y <= GY && !R.obst.some(o => o.kind === 'hole' && h.x > o.x0 && h.x < o.x1)) { let ch = GY; for (const p of R.plats) if (h.x > p.x && h.x < p.x + p.w && h.y <= p.y) ch = Math.min(ch, p.y); sombra(h.x, 30, ch); }
  if (R.turbo > 0 && !['caught', 'win'].includes(R.phase)) aura(t, k, f, Hh, flip); else R.rastro.length = 0;
  spr(k, f, h.x + (h.stun > 0 ? Math.sin(t * 50) * 2 : 0), h.y + 2 + (h.ground && h.tenda ? dobra(h.tenda, h.x) : 0), Hh, { flip });
}
/* fundo em camadas (parallax): as mais próximas andam mais */
const CAMADAS = [{ n: 1, f: .04 }, { n: 2, f: .14, ww: 620, b: -10 }, { n: 3, f: .32, ww: 560, b: 10 }, { n: 4, f: .6, ww: 480, b: 14 }];
function drawLayers(wi, cx, vw, alpha) {
  const Wd = WORLDS[wi]; ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = Wd.ceu; ctx.fillRect(cx - 10, -offY - 10, vw + 20, GY + offY + 40);
  for (const C of CAMADAS) {
    if (C.n > Wd.camadas) break; const k = Wd.k + C.n, im = IMG[k], m = SPR[k]; if (!pronta(im)) continue;
    const hh = C.ww ? C.ww * m.h / m.w : GY + offY + 4, ww = C.ww || hh * m.w / m.h, yb = GY + (C.b || (Wd.camadas === 1 ? -5 : 0)), espelha = Wd.camadas > 1, px = cx * (Wd.camadas === 1 ? .35 : C.f), i0 = Math.floor(px / ww) - 1;
    for (let i = i0; i < i0 + Math.ceil(vw / ww) + 3; i++) {
      const x = cx + i * ww - px; if (x > cx + vw + 10 || x + ww < cx - 10) continue;
      if (espelha && i % 2) { ctx.save(); ctx.translate(x + ww, yb - hh); ctx.scale(-1, 1); ctx.drawImage(im, 0, 0, ww + .6, hh); ctx.restore(); } else ctx.drawImage(im, x, yb - hh, ww + .6, hh);
    }
  }
  ctx.restore();
}
function vao(x0, x1, Wd, t) { /* buraco ou rio, com as duas beiradas do mundo */
  ctx.save(); ctx.beginPath(); ctx.rect(x0, GY - 9, x1 - x0, 400); ctx.clip();
  if (Wd.agua && x1 - x0 > 65) { ctx.fillStyle = '#1f4f80'; ctx.fillRect(x0, GY, x1 - x0, 400); const o = CALMO ? 0 : Math.sin(t * 2) * 5; for (let x = x0 - 20; x < x1 + 20; x += 66) spr('agua', 0, x + 33 + o, GY + 58, 50); }
  else {
    const k = Wd.k === 'rua' && x1 - x0 > 65 ? 'ruaCanal' : Wd.k + 'Buraco', im = IMG[k], m = SPR[k], w = x1 - x0 + 8, topo = GY - 9, alt = 57; ctx.fillStyle = '#1a1020'; ctx.fillRect(x0, GY - 9, x1 - x0, 400);
    if (pronta(im)) ctx.drawImage(im, 0, 0, m.w, m.h, x0 - 4, topo, w, alt);
    const c = { rua: '#b6ff5a', med: '#ffb347', esp: '#7ff0ff', sel: '#9be7b0', campo: '#c98f55' }[Wd.k]; ctx.fillStyle = k === 'ruaCanal' ? '#ffb36b' : c;
    if (!CALMO) for (let i = 0; i < 3; i++) { const q = (t * .45 + i / 3 + x0 * .013) % 1, r = 1.5 + i % 2; ctx.globalAlpha = Math.sin(q * Math.PI) * .9; ctx.fillRect(x0 + (x1 - x0) * (.28 + .22 * i) + Math.sin(t * 2 + i) * 2, GY + 40 - q * 26, r * 2, r * 2); } ctx.globalAlpha = 1; /* bolhas, faíscas e brilhos subindo */
  }
  ctx.restore();
  const m = SPR[Wd.borda], bh = 50.5, bw = bh * m.w / m.h; spr(Wd.borda, 0, x0 - bw / 2 + 5, GY + 42, bh); spr(Wd.borda, 0, x1 + bw / 2 - 5, GY + 42, bh, { flip: true });
}
function drawPass(g, t, asking, deco) { /* cada mundo abre a passagem do seu jeito */
  const Wd = WORLDS[worldAt(g.x)], L = g.x - RIO0, D = g.x + RIO1, o = g.open, PL = D - L + 14; vao(L, D, Wd, t);
  if (Wd.pass === 'ponte') { /* ponte levadiça */
    const alt = 112, ang = (1 - (1 - (1 - o) ** 2)) * Math.PI / 2, m = SPR[Wd.deck], im = IMG[Wd.deck], esp = Math.min(22, PL * m.h / m.w);
    ctx.strokeStyle = '#2b2438'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(D + 14, GY - alt + 16); ctx.lineTo(D + 2 - PL * Math.cos(ang), GY - PL * Math.sin(ang)); ctx.stroke();
    ctx.save(); ctx.translate(D + 2, GY + 1); ctx.rotate(ang); if (pronta(im)) ctx.drawImage(im, 0, 0, m.w, m.h, -PL, -esp * .5, PL, esp); ctx.restore();
    spr(Wd.torre, 0, D + 18, GY + 4, alt, { flip: Wd.k === 'rua' });
  } else if (Wd.pass === 'arvore') { /* a árvore cai e vira ponte */
    const im = IMG.arvore, m = SPR.arvore, th = 124, tw = th * m.w / m.h; ctx.save(); ctx.translate(D + 12, GY + 6); ctx.rotate(-o * o * Math.PI / 2); if (pronta(im)) ctx.drawImage(im, -tw / 2, -th, tw, th); ctx.restore();
  } else if (Wd.pass === 'energia') { /* ponte de luz */
    if (o > 0) { const c = (D - L + 20) * o; ctx.save(); ctx.globalAlpha = CALMO ? .85 : .75 + .2 * Math.sin(t * 9); ctx.fillStyle = '#0e6f9c'; ctx.fillRect(L - 10, GY - 7, c, 12); ctx.fillStyle = '#39d3ff'; ctx.fillRect(L - 10, GY - 5, c, 8); ctx.fillStyle = '#e3fdff'; ctx.fillRect(L - 10, GY - 3, c, 3); ctx.restore(); }
    spr('pilone', 0, L - 12, GY + 4, 66); spr('pilone', 0, D + 12, GY + 4, 66, { flip: true });
  } else { /* ponte de corda que desenrola */
    const im = IMG.ponteCorda, m = SPR.ponteCorda, w = PL + 16, h = w * m.h / m.w;
    if (o > 0 && pronta(im)) { ctx.save(); ctx.beginPath(); ctx.rect(D + 8 - w * o, GY - 40, w * o + 4, 80); ctx.clip(); ctx.drawImage(im, 0, 0, m.w, m.h, D + 8 - w, GY - h * .42, w, h); ctx.restore(); }
    spr('posteCorda', 0, L - 8, GY + 6, 58); spr('posteCorda', 0, D + 8, GY + 6, 58);
  }
  if (deco) return; const sx = D + 58, sy = GY + 4;
  if (asking && !CALMO) { ctx.save(); ctx.globalAlpha = .3 + .25 * Math.sin(t * 6); ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(sx, sy - 36, 34, 0, 7); ctx.fill(); ctx.restore(); }
  spr(o >= 1 ? 'placaOk' : 'placa', 0, sx, sy, 56);
}
function draw(t) {
  const vw = viewW(), cx = R.cam.x, dentro = (x, f = 80) => x > cx - f && x < cx + vw + f, sk = CALMO ? 0 : R.shake * 14, h = R.hero, m = R.mon;
  ctx.setTransform(sc, 0, 0, sc, 0, offY * sc); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.save();
  if (R.ze > 0) { const z = 1 + (clamp((GY + offY + 30) / 222, 1.15, 1.5) - 1) * R.ze, fx = clamp(m.x + 20 - cx, 0, vw); ctx.translate(fx, GY + 32 * R.ze); ctx.scale(z, z); ctx.translate(-fx, -GY); } /* câmera chega perto do chefão */
  ctx.translate(-cx + (Math.random() - .5) * sk, (Math.random() - .5) * sk);
  if (R.bg.fade < 1) drawLayers(R.bg.prev, cx, vw, 1); drawLayers(R.bg.w, cx, vw, R.bg.fade);
  if (h.fire) { ctx.fillStyle = 'rgba(255,110,40,.2)'; ctx.fillRect(cx - 10, -offY - 10, vw + 20, GY + offY + 40); }
  /* chão: cada mundo tem o seu */
  for (let x = cx - 90; x < cx + vw + 90;) { const Wd = WORLDS[worldAt(x)], tw = Wd.tw, x0 = Math.floor(x / tw) * tw, k = Wd.chao, im = IMG[k], mm = SPR[k]; ctx.fillStyle = Wd.terra; ctx.fillRect(x0, GY + 30, tw + 1, 300); if (pronta(im)) ctx.drawImage(im, 0, 0, mm.w, mm.h, x0, GY - 8.5, tw + .6, 50.5); x = x0 + tw + .01; }
  for (const o of R.obst) if (o.kind === 'hole' && dentro(o.x, 120)) vao(o.x0, o.x1, WORLDS[worldAt(o.x)], t);
  for (const p of R.plats) { if (!dentro(p.x + p.w / 2, 160)) continue; const k = WORLDS[worldAt(p.x)].plat, im = IMG[k], mm = SPR[k], w = p.w + 14; if (!pronta(im)) continue; const ph = Math.min(56, w * mm.h / mm.w), py = p.y - (k === 'plataforma' ? 12 : k === 'ruaPlat' ? 3 : 8);
    if (!p.d) { ctx.drawImage(im, 0, 0, mm.w, mm.h, p.x - 7, py, w, ph); continue; }
    const nf = 24, fw = w / nf; for (let i = 0; i < nf; i++) { const d = dobra(p, p.x - 7 + (i + .5) * fw); ctx.drawImage(im, i * mm.w / nf, 0, mm.w / nf, mm.h, p.x - 7 + i * fw, py + d, fw + .5, ph - d * .35); } }
  for (const o of R.obst) if (o.kind === 'rock' && dentro(o.x)) { sombra(o.x, o.cw + 14); spr(o.key, 0, o.x, GY + 4, o.h); }
  for (const p of R.portals) {
    if (!dentro(p.x, 170)) continue; if (!p.closed) luzPortal(p, t); spr('portal', p.closed || CALMO ? 0 : F12(t), p.x, GY + 6, 138);
    if (p.closed || p.tranca) { ctx.fillStyle = p.closed ? 'rgba(60,50,76,.86)' : 'rgba(60,20,90,.55)'; ctx.fillRect(p.x - 34, GY - 82, 68, 84); ctx.fillRect(p.x - 28, GY - 96, 56, 14); for (let k = p.closed ? -1 : 2 - p.tranca; k < 2; k++) { ctx.fillStyle = '#1b1026'; ctx.fillRect(p.x - 4 + k * 20, GY - 96, 8, 98); ctx.fillStyle = '#9a92a8'; ctx.fillRect(p.x - 2 + k * 20, GY - 96, 4, 98); } } else poPortal(p, t);
  }
  for (const b of R.boxes) if (dentro(b.x)) spr(b.hit ? 'blocoUsado' : b.item === 'cogumelo' ? 'blocoRosa' : 'bloco', 0, b.x, b.y - b.bump * 8, 38);
  R.gates.forEach((g, i) => { if (!dentro(g.x, 170)) return; if (g.boss) return; if (g.wall) { for (let k = 0; k < 4; k++) spr('pedra', 0, g.x + 10, GY + 2 - k * 57, 58); return; } drawPass(g, t, i === R.gi && R.phase === 'question'); });
  for (const g of R.decos) if (dentro(g.x, 170)) drawPass(g, t, false, true);
  for (const it of R.items) { if (it.taken || !dentro(it.x)) continue; if (it.kind === 'fogo') { ctx.save(); ctx.globalAlpha = CALMO ? .4 : .35 + .25 * Math.sin(t * 5); ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(it.x, GY - 40, 38, 0, 7); ctx.fill(); ctx.restore(); spr('pedra', 0, it.x, GY + 2, 22); spr('cogFogo', 0, it.x, GY - 18 + (CALMO ? 0 : Math.sin(t * 3) * 2), 46); } else spr('cogumelo', 0, it.x, it.y + 2, 34); }
  for (const p of R.poops) if (p.alive && dentro(p.x)) spr('coco', 0, p.x, GY + 3, 28);
  if (R.aneis.length && !CALMO) desenhaAneis(true); if (m.x > cx - 95) drawMonster(t); cogumeloDoChefe(R.t);
  for (const s of R.shots) { /* no desenho, a bola fica embaixo, à esquerda, e o rabo em cima, à direita: gira para a bola ir na frente e o fogo ficar para trás (Tulio, 26/12) */
    const h = 34 * (1 + (CALMO ? 0 : .06 * Math.sin(t * 40))), d = s.vx > 0 ? 1 : -1, rot = -d * Math.PI / 4; spr('bolaFogo', 0, s.x - Math.sin(rot) * h / 2, s.y + Math.cos(rot) * h / 2, h, { rot, flip: d > 0 }); }
  desenhaBichos(t); drawHero(t); if (R.aneis.length && !CALMO) desenhaAneis(false);
  for (const p of R.parts) { if (p.mag) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, p.life * 1.4) * (.6 + .4 * Math.sin(t * 18 + p.x)); halo(p.x, p.y, p.mag * .9, CORES[p.cor], .5); ctx.restore(); spr('brilho', 0, p.x, p.y + p.mag / 2, p.mag, { alpha: p.life * 1.4, rot: 0 }); } else if (p.po) { ctx.globalAlpha = Math.max(0, p.life * 1.4); ctx.fillStyle = '#e9d9c0'; ctx.fillRect(p.x - 4, p.y - 4, 8, 7); ctx.globalAlpha = 1; } else if (p.caco) { ctx.globalAlpha = Math.min(1, p.life * 2); ctx.fillStyle = '#1b1026'; ctx.fillRect(p.x - 5, p.y - 5, 10, 10); ctx.fillStyle = '#b9a58c'; ctx.fillRect(p.x - 3, p.y - 3, 6, 6); ctx.globalAlpha = 1; } else if (p.smoke) { ctx.globalAlpha = Math.max(0, p.life * 2); ctx.fillStyle = '#8a8296'; ctx.fillRect(p.x - 9, p.y - 9, 18, 18); ctx.globalAlpha = 1; } else spr(p.spark ? 'brilho' : 'estrela', 0, p.x, p.y + 10, 22, { alpha: p.life * 1.4 }); }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '800 16px Sora, sans-serif'; ctx.lineJoin = 'round';
  for (const f of R.floats) { ctx.globalAlpha = Math.min(1, f.life * 1.5); ctx.lineWidth = 6; ctx.strokeStyle = '#1b1026'; ctx.strokeText(f.text, f.x, f.y); ctx.fillStyle = '#ffd23f'; ctx.fillText(f.text, f.x, f.y); ctx.globalAlpha = 1; }
  ctx.restore();
  if (R.flash > 0 && !CALMO) { /* clarão que nasce no Rafa e se abre em cores, em vez de uma tela branca */
    const fx = h.x - cx, fy = GY - 50, a = R.flash * R.flash, rr = 60 + (1 - R.flash) * Math.max(vw, 300) * 1.3; ctx.setTransform(sc, 0, 0, sc, 0, offY * sc); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, rr); g.addColorStop(0, `rgba(255,235,255,${a * .5})`); g.addColorStop(.45, `rgba(190,120,255,${a * .45})`); g.addColorStop(.8, `rgba(90,210,255,${a * .4})`); g.addColorStop(1, 'rgba(90,210,255,0)'); ctx.fillStyle = g; ctx.fillRect(0, -offY, vw, 300 + offY); ctx.globalCompositeOperation = 'source-over';
  }
  drawBar(t);
}
/* barra de corrida no alto: o Rafa, o monstro, os portais e o cogumelo de fogo no fim */
function progX(x) {
  const f = R.fireAt, mush = R.items.find(i => i.kind === 'fogo'), pts = [60]; for (const g of R.gates) if (!g.wall && pts.length <= f) pts.push(g.x); if (mush) pts.push(mush.x);
  if (x < pts[0]) return 0; for (let i = 1; i < pts.length; i++) if (x < pts[i]) return (i - 1 + (x - pts[i - 1]) / (pts[i] - pts[i - 1])) / (f + 1); return Math.min(1, (pts.length - 1) / (f + 1));
}
function drawBar(t) {
  if (R.hero.fire || ['win', 'end', 'cena'].includes(R.phase)) return; const cw = W / dpr, bw = Math.min(cw - 84, 460), bx = (cw - bw) / 2 - 8, by = 18, bh = 14; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#1b1026'; ctx.fillRect(bx - 4, by - 4, bw + 8, bh + 8); ctx.fillStyle = '#6b4fa8'; ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2); ctx.fillStyle = '#160c28'; ctx.fillRect(bx + 1, by + 1, bw - 2, bh - 2);
  const ph = progX(R.hero.x), pm = progX(R.mon.x), larg = (bw - 2); ctx.fillStyle = '#ff7a1f'; ctx.fillRect(bx + 1, by + 1, larg * ph, bh - 2);
  for (const p of R.portals) { const q = bx + bw * progX(p.x); ctx.fillStyle = '#c77dff'; ctx.fillRect(q - 3, by - 1, 6, bh + 2); }
  spr('cogFogo', 0, bx + bw + 14, by + bh + 8, 32);
  const px = bx + larg * ph; spr('capa-' + R.mo.id, 0, Math.min(px - 26, bx + larg * pm), by + bh + 6, 32); spr(R.hero.big ? 'detPose' : 'rafaPose', 0, px, by + bh + 6, 32);
}

/* ---------- dentro do Aulinhas (?app=1) ---------- */
const NOAPP = /[?&]app=1/.test(location.search) && window.parent !== window, MAXCOR = 3; let corridas = 0;
/* depois de vencer o monstro uma vez no dia, só valem as estrelas dos acertos nas pontes: 1 por acerto, nada pelo fogo nem pela vitória (Tulio, 26/12) */
const avisaApp = m => { if (m.corre === 'sair') cala(); window.parent.postMessage(m, location.origin); };
if (NOAPP) { $('bSair').hidden = false; $('bSair').onclick = () => avisaApp({ corre: 'sair' }); }

/* ---------- fim ---------- */
const el = (k, f, h, flip) => { const m = SPR[k], w = h * m.w / m.h; return `<span class="spr" style="width:${w}px;height:${h}px;background-image:url(${url(k)});background-size:${w * m.n}px ${h}px;background-position:${-w * f}px 0${flip ? ';transform:scaleX(-1)' : ''}"></span>`; };
function endRound() {
  const vencidos = R.why === 'venceu' ? Array.from({ length: Math.min(WORLDS.length, R.fireAt / POR_MUNDO) }, (_, i) => WORLDS[(S.mundo + i) % WORLDS.length].k) : [];
  R.novos = vencidos.filter(k => !VENC.has(k)); vencidos.forEach(k => VENC.add(k));
  R.figMon = R.why === 'venceu' && !DELE.has(R.mo.id); if (R.log.length) { S.letrasAntes = !R.letrasAntes; passaVez(R.mo.id, R.why === 'venceu'); }
  R.phase = 'end'; $('msg').classList.remove('on'); $('perigo').style.opacity = 0; R.pk = 0;
  const num = R.log.filter(l => l.ok && l.kind === 'num'), avg = num.length ? num.reduce((s, l) => s + l.time, 0) / num.length : 0, visto = {}, lista = [];
  for (const l of R.log) {
    if ((l.ok && !l.wrong.length) || visto[l.txt]) continue; visto[l.txt] = 1;
    lista.push(`<li><b>${l.kind === 'num' ? `${l.txt} = ${colorNum(l.res)}` : l.txt}</b> ${l.kind === 'num' ? `<em>${ext(l.res)}</em>` : ''}<small>${[l.wrong.length ? 'Respondeu ' + l.wrong.join(', ') : '', l.ok ? '' : 'O monstro pegou'].filter(Boolean).join('. ')}</small></li>`);
  }
  const rec = loadRec(), novo = R.passed > 0 && (!rec || R.passed > rec.gates || (R.passed === rec.gates && R.saved > rec.stars));
  if (novo) try { localStorage.setItem('aulinhas_corre_rec', JSON.stringify({ gates: R.passed, stars: R.saved })); } catch (e) {} showRec();
  $('fimCard').innerHTML = `<h1>${R.why === 'pegou' ? 'O monstro pegou!' : R.why === 'venceu' ? 'Você queimou o monstro!' : 'Fim da corrida'}</h1>${novo ? '<p class="recorde">Novo recorde!</p>' : ''}
    <div class="caixas"><div><b>${R.saved}</b>${R.saved === 1 ? 'estrela' : 'estrelas'}</div><div><b>${R.passed}</b>${R.passed === 1 ? 'barreira' : 'barreiras'}</div><div><b>${R.wrong}</b>${R.wrong === 1 ? 'erro' : 'erros'}</div><div><b>${avg ? avg.toFixed(1).replace('.', ',') + ' s' : '–'}</b>por conta</div></div>
    ${lista.length ? `<h2>Questões que deram trabalho</h2><ul class="lista">${lista.join('')}</ul>` : R.log.length ? '<p class="fala">Nenhum erro!</p>' : ''}
    <button class="bt laranja grande" id="bAgain">Jogar de novo</button><button class="bt" id="bInicio">Voltar ao Aulinhas</button>`;
  if (NOAPP) { /* dentro do Aulinhas: até vencer, no máximo MAXCOR corridas; o app guarda as estrelas da melhor */
    if (R.log.length) { corridas++; avisaApp({ corre: 'corrida', n: R.saved, venceu: R.why === 'venceu', mundos: vencidos, monstro: R.mo.id, log: R.log }); }
    const acabou = R.why === 'venceu' || corridas >= MAXCOR; 
    if (acabou) { $('bAgain').hidden = true; $('bInicio').classList.add('laranja', 'grande'); }
    if (corridas > 1) $('bInicio').insertAdjacentHTML('beforebegin', '<p class="fala">Valem as estrelas da sua melhor corrida.</p>');
  }
  $('bAgain').onclick = () => { $('fim').hidden = true; newRound(); apresenta(); }; $('bInicio').hidden = !NOAPP; $('bInicio').onclick = () => avisaApp({ corre: 'sair' });
  if (R.why === 'venceu') { S.mundo = (S.mundo + vencidos.length) % WORLDS.length; if (!NOAPP) S.venc = [...VENC]; saveS(); pintaOpcoes(); showVictory(); } else { $('fim').hidden = false; if (R.why === 'pegou') say(`Você passou ${R.passed} barreiras!`); }
}
function showVictory() {
  const total = R.saved, caixas = Math.max(0, total - (PONTES ? 0 : 5 + R.fireStars) - R.bossStars + R.perdidas), r = R, v = $('vitoria'), st = $('vStar'); $('vCapa').innerHTML = el('detPose', 3, 130) + (R.mo.s ? el(folha('Acao'), 2, 120) : el('monAcao', 6, 120)); $('vTit').textContent = `Você venceu ${R.mo.fem ? 'a' : 'o'} ${R.mo.nome}!`; $('vFig').hidden = !(NOAPP && R.figMon); $('vFig').textContent = `Você ganhou a figurinha ${R.mo.fem ? 'da' : 'do'} ${R.mo.nome}!`;
  $('vMapa').innerHTML = mapaHTML(R.novos, false); $('vMapaT').textContent = R.novos.length ? (R.novos.length > 1 ? 'Mundos vencidos!' : 'Mundo vencido!') + (NOAPP ? ' Você ganhou uma figurinha rara!' : '') : contaMapa(); $('vNum').textContent = '0'; $('vLines').innerHTML = ''; $('bVer').hidden = true; v.hidden = false;
  $('confete').innerHTML = CALMO ? '' : Array.from({ length: 70 }, () => `<i style="left:${Math.random() * 100}%;background:${pick(['#ffd23f', '#e5484d', '#2a62c9', '#77db89', '#ff6fb1', '#ff7a1f'])};animation-duration:${2.4 + Math.random() * 2.4}s;animation-delay:${Math.random() * 1.6}s"></i>`).join('');
  SFX.win(); vibra([70, 60, 70, 60, 70, 60, 260]); say(`Vitória! Você ganhou ${plural(total, 'estrela', 'estrelas')}!`); let n = 0; const passo = Math.max(70, Math.min(260, 2400 / Math.max(1, total)));
  const tick = () => {
    if (v.hidden || R !== r) return;
    if (n < total) { $('vNum').textContent = ++n; st.classList.remove('pop'); void st.offsetWidth; st.classList.add('pop'); tone(700 + n * 25, .08, 'square', .05); setTimeout(tick, passo); }
    else { $('vLines').innerHTML = `${PONTES ? `<p>${caixas} das pontes</p>` : `<p>${caixas} das caixinhas</p><p style="animation-delay:.3s">${R.fireStars} dos tiros de fogo</p><p style="animation-delay:.6s">5 por queimar o monstro</p>`}<p style="animation-delay:.45s">${R.bossStars} do chefão</p>${R.perdidas ? `<p style="animation-delay:.9s">menos ${R.perdidas} ${R.perdidas === 1 ? 'perdida' : 'perdidas'} no caminho</p>` : ''}`; setTimeout(() => { $('bVer').hidden = false; }, 1000); }
  }; setTimeout(tick, 700);
}
function fly(wx, wy, alvo) { /* a estrela voa até o contador */
  if (CALMO) { pulse(alvo); return; } const r = cv.getBoundingClientRect(), x = r.left + (wx - R.cam.x) * sc / dpr, y = r.top + (wy + offY) * sc / dpr, tg = $(alvo).getBoundingClientRect(), e = document.createElement('div');
  e.className = 'voa'; e.innerHTML = el('estrela', 0, 34); e.style.left = x - 17 + 'px'; e.style.top = y - 17 + 'px'; document.body.appendChild(e);
  requestAnimationFrame(() => requestAnimationFrame(() => { e.style.transform = `translate(${tg.left + 24 - x}px,${tg.top + tg.height / 2 - y}px) scale(.7)`; })); setTimeout(() => { e.remove(); pulse(alvo); }, 700);
}

/* ---------- controles ---------- */
const ctrl = { l: false, r: false, jump: 0, fire: false }, kb = { l: false, r: false };
/* direcional: vale o lado em que o dedo está; deslizar troca de lado */
{ const pad = $('pad'); let dedo = null;
  const olha = e => { const r = pad.getBoundingClientRect(), d = e.clientX - r.left - r.width / 2, z = r.width * .07; if (Math.abs(d) > z) { ctrl.l = d < 0; ctrl.r = d > 0; } pad.classList.toggle('l', ctrl.l); pad.classList.toggle('r', ctrl.r); };
  const solta = e => { if (e.pointerId !== dedo) return; dedo = null; ctrl.l = ctrl.r = false; pad.classList.remove('l', 'r'); };
  pad.addEventListener('pointerdown', e => { e.preventDefault(); dedo = e.pointerId; try { pad.setPointerCapture(dedo); } catch (_) {} olha(e); });
  pad.addEventListener('pointermove', e => { if (e.pointerId === dedo) olha(e); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(ev, solta); pad.addEventListener('contextmenu', e => e.preventDefault()); }
const pular = () => { ctrl.jump = .14; }; /* tocou um pouco antes de cair: ainda vale */
$('mJump').addEventListener('pointerdown', e => { e.preventDefault(); pular(); }); $('mFire').addEventListener('pointerdown', e => { e.preventDefault(); if (R.hero.fire) ctrl.fire = true; });
for (const b of ['mJump', 'mFire']) $(b).addEventListener('contextmenu', e => e.preventDefault());
addEventListener('blur', () => { ctrl.l = ctrl.r = kb.l = kb.r = false; });
function type(k) { if (R.phase !== 'question' || R.travado) return; if (R.q.kind === 'num') { if (R.input.length < 2) R.input += k; } else R.input = k; showInput(); }
const apaga = () => { if (R.phase !== 'question' || R.travado) return; R.input = R.input.slice(0, -1); showInput(); };
$('keys').addEventListener('click', e => { const b = e.target.closest('button'); if (b) b.id === 'del' ? apaga() : type(b.dataset.k); });
$('letters').addEventListener('click', e => { const b = e.target.closest('button'); if (b) type(b.dataset.l); });
$('ok').onclick = confirma; $('bOuvir').onclick = () => R.q && falaConta(R.q);
const fechado = () => R.phase === 'end' || !$('start').hidden;
addEventListener('keyup', e => { if (e.key === 'ArrowLeft') kb.l = false; if (e.key === 'ArrowRight') kb.r = false; });
addEventListener('keydown', e => {
  if (fechado()) return; if (e.key === 'Escape') { togglePause(!R.paused); return; } if (R.paused) return;
  if (R.phase === 'walk' || R.phase === 'result') {
    if (e.key === 'ArrowLeft') kb.l = true; else if (e.key === 'ArrowRight') kb.r = true; else if (e.key === 'ArrowUp' || e.key === ' ' || /^a$/i.test(e.key)) { if (!e.repeat) pular(); } else if (/^(b|f|x|enter)$/i.test(e.key)) { if (!e.repeat) ctrl.fire = true; } else return; e.preventDefault(); return;
  }
  if (R.phase !== 'question') return;
  if (/^[0-9]$/.test(e.key) && R.q.kind === 'num') type(e.key); else if (R.q.kind === 'pt' && e.key.length === 1 && R.q.opts.includes(e.key.toUpperCase())) type(e.key.toUpperCase());
  else if (e.key === 'Backspace') { e.preventDefault(); apaga(); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (e.key === 'Enter' && !e.repeat) confirma(); }
});

/* ---------- telas ---------- */
function togglePause(on) { if (fechado()) return; R.paused = on; $('pausa').hidden = !on; if (on) { ctrl.l = ctrl.r = kb.l = kb.r = false; cala(); } }
$('bPause').onclick = () => togglePause(true); $('bResume').onclick = () => togglePause(false); $('bQuit').onclick = () => { $('pausa').hidden = true; R.paused = false; if (R.phase === 'question' && R.qWrong.length) R.log.push({ q: R.q, txt: R.q.txt, res: R.q.res, kind: R.q.kind, ok: false, time: null, wrong: R.qWrong.slice() }); R.why = 'sair'; endRound(); };
$('bVer').onclick = () => { $('vitoria').hidden = true; $('fim').hidden = false; };
document.addEventListener('visibilitychange', () => { if (document.hidden && R) togglePause(true); });
/* mapa dos 5 mundos: uma trilha só; mundo vencido ganha a estrela, e o Rafa fica em cima do próximo */
function mapaHTML(novos, toca) {
  const tag = toca ? 'button' : 'div';
  return '<svg class="trilha" viewBox="0 0 500 100" preserveAspectRatio="none" aria-hidden="true"><path d="M50 62C90 62 110 38 150 38S210 62 250 62S310 38 350 38S410 62 450 62"/><path class="t2" d="M50 62C90 62 110 38 150 38S210 62 250 62S310 38 350 38S410 62 450 62"/></svg>' + WORLDS.map((w, i) => {
    const v = VENC.has(w.k); return `<${tag} data-w="${i}" class="${v ? 'venc' : ''}${novos.includes(w.k) ? ' novo' : ''}" aria-label="${w.nome}${v ? ': vencido' : ''}"><i style="background-image:url(${url(w.k + (w.camadas > 1 ? 3 : 1))});background-color:${w.ceu}"></i><span>${w.curto}</span>${v ? '<em class="ic" style="background-image:url(' + url('estrela') + ')"></em>' : ''}</${tag}>`; }).join('');
}
const contaMapa = () => VENC.size === WORLDS.length ? 'Você venceu os 5 mundos!' : VENC.size ? `Você venceu ${VENC.size} de 5 mundos` : 'Escolha um mundo e vença o monstro';
/* antes de cada corrida: o monstro da vez, grande e andando, com o nome. O botão Jogar só entra depois, para ele ter tempo de ver e ler (Tulio, 26/12). */
const nomeMonstro = () => say(`${R.mo.fem ? 'Esta é a' : 'Este é o'} ${R.mo.nome}!`), IC = $('iMon'), icx = IC.getContext('2d'); let introT = 0;
function apresenta() {
  $('iNome').textContent = R.mo.nome; $('iCena').style.backgroundImage = `url(../figurinhas/fundos/corre-${WORLDS[S.mundo].k}.webp)`;
  $('start').hidden = false; $('start').scrollTop = 0; $('bStart').classList.add('espera'); introT = performance.now(); setTimeout(() => $('bStart').classList.remove('espera'), 1800); nomeMonstro();
}
function pintaIntro(t) {
  const m = SPR[folha('Passo')], q = CALMO ? 0 : t / 2 % 1, anda = Math.min(1, q / .82), f = Math.floor(anda * NQ) % NQ; if (!pronta(IMG[folha('Passo')])) return; pintaVivo(f, t);
  const cw = IC.clientWidth * dpr | 0, ch = IC.clientHeight * dpr | 0; if (!cw) return; if (IC.width !== cw || IC.height !== ch) { IC.width = cw; IC.height = ch; }
  const e = Math.min(1, (performance.now() - introT) / 450), k = (CALMO ? 1 : 1 - (1 - e) ** 3 * (1 - e * .6)) * Math.min(ch * .9 / m.h, cw * .94 / m.w), h = m.h * k, w = m.w * k, y = ch * .955; /* entra crescendo */
  icx.clearRect(0, 0, cw, ch); icx.fillStyle = 'rgba(27,16,38,.35)'; icx.beginPath(); icx.ellipse(cw / 2, y - 3 * dpr, w * .36, 9 * dpr, 0, 0, 7); icx.fill(); icx.drawImage(VC, 0, 0, m.w, m.h, (cw - w) / 2, y - h, w, h);
}
$('iCena').onclick = () => { ac(); nomeMonstro(); }; $('bOpcs').onclick = () => { $('opcs').hidden = false; }; $('bPronto').onclick = () => { $('opcs').hidden = true; apresenta(); };
function pintaOpcoes() {
  $('mundos').innerHTML = mapaHTML([], true); $('mapaT').textContent = contaMapa(); $('mundos').children[S.mundo + 1].insertAdjacentHTML('beforeend', el('rafaPose', 0, 40));
  document.querySelectorAll('#mundos button').forEach(b => { const on = +b.dataset.w === S.mundo; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  document.querySelectorAll('#barreiras button').forEach(b => { const on = +b.dataset.n === S.fireAt; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  $('tVoice').textContent = $('bVoice').textContent = S.voice ? 'Som: ligado' : 'Som: desligado'; $('tMus').textContent = $('bMus').textContent = S.mus ? 'Música: ligada' : 'Música: desligada'; for (const b of ['tVib', 'bVib']) { $(b).hidden = !VIB; $(b).textContent = S.vib ? 'Vibração: ligada' : 'Vibração: desligada'; } 
}
$('mundos').onclick = e => { const b = e.target.closest('button'); if (b) { S.mundo = +b.dataset.w; saveS(); pintaOpcoes(); newRound(); $('mundos').children[S.mundo + 1].focus({ preventScroll: true }); } };
$('barreiras').onclick = e => { const b = e.target.closest('button'); if (b) { S.fireAt = +b.dataset.n; saveS(); pintaOpcoes(); newRound(); } };
$('tVoice').onclick = $('bVoice').onclick = () => { S.voice = !S.voice; saveS(); pintaOpcoes(); if (S.voice) say('Som ligado'); else cala(); }; $('tMus').onclick = $('bMus').onclick = () => { S.mus = !S.mus; saveS(); pintaOpcoes(); }; $('tVib').onclick = $('bVib').onclick = () => { S.vib = !S.vib; saveS(); pintaOpcoes(); vibra(60); };
$('bStart').onclick = () => { if ($('bStart').classList.contains('espera')) return; ac(); $('start').hidden = true; newRound(); say('Vai!'); msg(`Corre! ${R.mo.fem ? 'A' : 'O'} ${R.mo.nome} vem aí!`, 2000); };

/* música do mundo: acelera quando o monstro chega perto; fica baixinha na conta e enquanto a voz fala */
function musica() {
  MUSICA.quadro(AC, { toca: S.voice && S.mus && !R.paused && !fechado() && !document.hidden && !['caught', 'win'].includes(R.phase), mundo: WORLDS[R.bg.w].k, perto: Math.max(R.pk || 0, R.mon.gAlvo > 0 ? .6 : 0), fuga: R.mon.flee,
    baixo: R.phase === 'question' || falando });
}
let last = performance.now();
function frame(now) { const dt = Math.min(.05, (now - last) / 1000); last = now; if (!R.paused && !fechado()) step(dt); musica(); if ($('fim').hidden) draw(now / 1000); if (!$('start').hidden) pintaIntro(now / 1000); requestAnimationFrame(frame); }
document.querySelectorAll('[data-spr]').forEach(e => { e.style.backgroundImage = `url(${url(e.dataset.spr)})`; });
escolheMonstro(); resize(); newRound(); apresenta(); pintaOpcoes(); showRec(); requestAnimationFrame(frame);
window.CORRE = { step, gen, draw, addSegment, chegaChefe, gapMax, viewW, get FILA() { return FILA; }, MONS, cara, pinta: (id, f, t) => { R.mo = MONS.find(m => m.id === id); pintaVivo(f, t); return VC.toDataURL(); }, carrega: id => { S.prox = id; carregaMonstro(); }, get R() { return R; }, S, WORLDS, VENC, newRound, setPanel, contaHTML }; /* para os testes */
})();
