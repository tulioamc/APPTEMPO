(function () {
  const $ = s => document.querySelector(s), app = $('#app');
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  /* chevron do APP TEMPO: sempre dentro de um círculo, traço de 2px */
  const CHEV = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  const btn = (label, fn, cls, dica) => { const b = el('button', 'btn ' + (cls || ''), label); b.type = 'button'; if (dica) { b.dataset.tip = dica; b.setAttribute('aria-label', dica); } b.onclick = fn; return b; };
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => (Math.random() * 16 | 0).toString(16)));
  const esc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const tempo = s => { s = Math.round(s || 0); return s < 60 ? s + 's' : Math.floor(s / 60) + 'min ' + String(s % 60).padStart(2, '0') + 's'; };
  const largo = n => n >= 30 || n % 10 >= 3; // números com muitos blocos/notas precisam de mais espaço
  const tarefaDe = id => MATERIAS.flatMap(m => m.tarefas).find(t => t.id === id);
  /* cada sessão guarda as questões que fez (a lista muda com o lápis e com as partes); as antigas usam legado.js */
  const tarefaS = s => s.paginas ? { id: s.tarefa, nome: s.nome, grupo: s.grupo || '', sub: s.sub || '', paginas: s.paginas } : s.rev ? { id: s.tarefa, nome: 'Revisão', grupo: '', sub: '', paginas: s.rev } : tarefaDe(s.tarefa) || (window.LEGADO || {})[s.tarefa];
  const CFG = 'aulas.cfg';
  const cfg = (() => { try { return JSON.parse(localStorage.getItem(CFG)) || {}; } catch (e) { return {}; } })();
  const salvaCfg = () => { try { localStorage.setItem(CFG, JSON.stringify(cfg)); } catch (e) {} document.body.classList.toggle('calmo', !!cfg.calmo); };
  document.body.classList.toggle('calmo', !!cfg.calmo);
  const NOMES = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'catorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
  const DEZ = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
  const extenso = n => n < 20 ? NOMES[n] : n < 100 ? DEZ[Math.floor(n / 10)] + (n % 10 ? ' e ' + NOMES[n % 10] : '') : String(n);
  /* número que a página treina (para relatório e evolução) */
  const alvo = pg => ['du', 'paint', 'money', 'dictation', 'extenso'].includes(pg.tipo) ? pg.itens[0] : ['choose', 'hear'].includes(pg.tipo) ? (pg.glifos ? Number(pg.itens[0].ok) : temLetra(pg.itens[0].ok) ? null : pg.itens[0].ok) : pg.tipo === 'seq' ? pg.itens[0][lacunas(pg)[0]] : null;
  /* completar a letra: pg.falta pode ser um número (uma lacuna, resposta em A.c) ou uma lista (várias, respostas em A.c0, A.c1...) */
  const faltas = pg => [].concat(pg.falta);
  const letraEm = (pg, A, j) => Array.isArray(pg.falta) ? A['c' + j] : A.c;
  const vagaSel = (pg, A) => { const fl = faltas(pg); if (A.vg != null && A.vg < fl.length) return A.vg; const v = fl.findIndex((_, j) => !A['c' + j]); return v < 0 ? 0 : v; };
  /* de quanto em quanto a sequência anda (Tarefinhas de dezembro têm de 1 em 1) */
  const seqFala = pg => { const l = pg.itens[0], p = Math.abs(l[1] - l[0]) || 10; return (pg.dir < 0 ? 'Conte para trás, de ' : 'Conte de ') + p + ' em ' + p; };
  /* sequência (tipo 'seq'): itens[0] = a sequência completa; pg.vazias = posições das lacunas que ele completa; pg.dir = -1 conta para trás */
  const lacunas = pg => (pg.vazias || []);
  const seqResp = pg => lacunas(pg).map(j => pg.itens[0][j]);
  /* enunciado do problema com personagens no cantinho (pg.fig = ids de aulas/mascotes): metade à esquerda, metade à direita; 1 só fica à direita. Só na tela, não na impressão. */
  const enun = (pg, cls, ui) => {
    const q = el('div', cls, esc(pg.q));
    if (!ui || !pg.fig || !pg.fig.length) return q;
    const img = id => { const i = el('img', 'pfig'); i.src = 'mascotes/' + id + '.webp'; i.alt = ''; i.draggable = false; return i; };
    const meio = Math.floor(pg.fig.length / 2), esq = el('div', 'pfigs'), dir = el('div', 'pfigs');
    pg.fig.slice(0, meio).forEach(id => esq.appendChild(img(id))); pg.fig.slice(meio).forEach(id => dir.appendChild(img(id)));
    const w = el('div', 'penun'); w.append(esq, q, dir); return w;
  };
  /* conta da página: soma ou subtração (pg.op = '−') */
  const calc = (ns, op) => op === '−' ? ns.slice(1).reduce((a, b) => a - b, ns[0]) : ns.reduce((a, b) => a + b);
  /* Português (15/12): letra, escreve e separa respondem com a palavra ou a frase */
  const PT = ['letra', 'escreve', 'separa', 'cruzada', 'achaErro', 'pedaco'];
  const resposta = pg => pg.tipo === 'sum' || pg.tipo === 'problem' ? calc(pg.itens[0], pg.op) : pg.tipo === 'cruzada' ? pg.pl.map(p => p.w) : pg.tipo === 'achaErro' ? pg.certa : PT.includes(pg.tipo) ? (pg.palavra || pg.frase) : alvo(pg);
  /* palavras cruzadas: casas (c + x _ y) com a letra certa, as palavras de cada casa e o número da pista */
  const CZ = new WeakMap();
  const celsCruz = pg => { if (CZ.has(pg)) return CZ.get(pg); const c = {}, num = [], ini = {}; let n = 0;
    pg.pl.map((p, i) => ({ i, x: p.x, y: p.y })).sort((a, b) => a.y - b.y || a.x - b.x).forEach(s => { const k = s.x + '_' + s.y; if (!ini[k]) ini[k] = ++n; num[s.i] = ini[k]; });
    pg.pl.forEach((p, i) => { for (let k = 0; k < p.w.length; k++) { const key = 'c' + (p.x + (p.d ? 0 : k)) + '_' + (p.y + (p.d ? k : 0)); (c[key] = c[key] || { l: p.w[k], ws: [] }).ws.push({ i, k }); if (!k) c[key].num = num[i]; } });
    const r = { c, num }; CZ.set(pg, r); return r; };
  const casaCruz = (p, j) => 'c' + (p.x + (p.d ? 0 : j)) + '_' + (p.y + (p.d ? j : 0));
  const escritaCruz = (p, A) => [...p.w].map((_, j) => A[casaCruz(p, j)] || '_').join('');
  /* casa do cruzamento que já tem letra da outra palavra (Tulio, 21/12): o cursor pula, para ele não escrever por cima (GOTA + TOURO virava GUTA e TURO).
     Casa vermelha (letra errada) não pula: ele precisa corrigir. */
  const travadaCruz = (pg, i, j, A, ruins) => { const key = casaCruz(pg.pl[i], j), cc = celsCruz(pg).c[key];
    if (!A[key] || !cc || (ruins && ruins[key])) return false;
    /* só trava se a outra palavra já foi escrita (tem outra letra além desta); se a letra é só desta palavra, apagar volta nela normalmente */
    return cc.ws.some(o => o.i !== i && [...pg.pl[o.i].w].some((_, k) => k !== o.k && A[casaCruz(pg.pl[o.i], k)])); };
  const livreCruz = (pg, i, A, de, passo, ruins) => { const n = pg.pl[i].w.length; for (let j = de; j >= 0 && j < n; j += passo) if (!travadaCruz(pg, i, j, A, ruins)) return j; return -1; };
  const inicioCruz = (pg, i, A, ruins) => Math.max(0, livreCruz(pg, i, A, 0, 1, ruins));
  /* achar o erro: a palavra como ficou depois da troca */
  const trocada = (pg, A) => A.w == null ? '' : [...pg.palavras[A.w].w].map((ch, k) => k === A.p ? (A.c || ch) : ch).join('');
  /* G ou GU, C ou QU (Tulio, 21/12): a palavra como ficou com o pedaço que ele escolheu (GU, G, QU, C) */
  const comPedaco = (pg, A) => pg.palavra.slice(0, pg.ini) + (A.c || '_') + pg.palavra.slice(pg.ini + pg.ok.length);
  /* M ou N · guiada (Tulio, 25/12): antes da letra, "A sua boca fechou?" (Sim/Não). A resposta não conta erro; vem a dica e ele escolhe M ou N.
     fim = M no fim; pb = M antes de P e B (no P e no B a boca fecha); n = N antes das outras letras (a boca fica aberta). */
  const guiaPerg = pg => pg.guiada === 'fim' ? 'A sua boca fechou no final?' : 'A boca fechou no quadradinho?';
  const guiaDica = (pg, boca) => {
    const k = [].concat(pg.falta)[0], fecha = pg.palavra[k] === 'M', certo = (boca === 'sim') === fecha, dep = pg.palavra[k + 1];
    const l = pg.guiada === 'fim' ? (certo ? ['Isso! No final a boca fecha.'] : ['Fale de novo, bem devagar.', 'No final a boca fecha.'])
      : pg.guiada === 'pb' ? [(certo ? 'Isso! Depois vem o ' : 'Olhe: depois vem o ') + dep + '.', 'No ' + dep + ' a boca fecha.']
      : (certo ? ['Isso! A boca ficou aberta.'] : ['Fale de novo, bem devagar.', 'Aqui a boca fica aberta.']);
    const regra = fecha ? 'Boca fechou, é M.' : 'Boca aberta, é N.';
    const fala = l.concat(regra).join(' ').replace(/é M\./, 'é eme.').replace(/é N\./, 'é ene.').replace(/\b(o|No) P\b/g, '$1 pê').replace(/\b(o|No) B\b/g, '$1 bê');
    return { l, regra, fala, certo };
  };
  const REGRA_GU = { g: 'GE e GI soam JE e JI. Para soar GUE e GUI, vai o U.', q: 'Para soar QUE e QUI, é QU. O Q sempre vem com o U.' };
  /* GU e QU (Tulio, 22/12): se ele tocar na vogal depois do G ou do Q (o E de QEIJO, o I de GITARRA), as opções viram UE e UI, para corrigir por ali também */
  const opsAcha = (pg, A) => { if (!pg.pedacos || A.w == null || A.p == null) return pg.op;
    const w = pg.palavras[A.w].w, L = w[A.p], antes = w[A.p - 1];
    if ('EI'.includes(L) && 'GQ'.includes(antes || '-')) { const o = L === 'E' ? 'I' : 'E', ops = [L, 'U' + L, o, 'U' + o]; return A.p % 2 ? ops : ops.slice(2).concat(ops.slice(0, 2)); }
    return pg.op; };
  const temLetra = x => typeof x === 'string' && /[A-Za-zÀ-ú]/.test(x);
  const fala = t => String(t).toLowerCase();
  /* quem faz as tarefas é sempre o Rafa: estrelas somam os registros de todas as contas (o teste do adulto nunca entra na lista) */
  /* estrelas ganhas: cada registro conta uma vez só (19/12: o mesmo registro no aparelho e nas outras contas não pode somar duas vezes) */
  const estrelas = () => { const vistos = new Set(); return sessoes.concat(outros).filter(s => { if (!s || !s.id || vistos.has(s.id)) return false; vistos.add(s.id); return !s.apagada && !s.teste && s.pg; }).reduce((a, s) => a + s.pg.filter(p => p.ok).length + (s.extras || 0), 0); };

  /* ---------- dados: ficam no aparelho e, com login, sobem para o Supabase ---------- */
  /* cada conta tem sua própria lista no aparelho; 'aulas.sessoes' (sem conta) é adotada por quem entrar primeiro */
  const KEY0 = 'aulas.sessoes';
  let KEY = KEY0;
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } };
  let sessoes = [], sb = null, user = null, pushT = null, status = '';
  let meuNome = '', membro = false, negado = false, soTeste = false, ident = Promise.resolve(), quemFaz = null, pausado = false, sugAberta = false; // quemFaz: 'rafael' | 'adulto' (pergunta a cada login)
  let outros = [], outrosOk = false, admin = false, verTodos = true; // área do adulto abre no "Geral"; "Meus registros" é opcional // outros = registros das outras contas (só leitura; o administrador pode mudar e apagar)
  /* álbum de figurinhas: um registro só para o Rafa em aulas_sessoes (id = ALB_ID, dados.tipo = 'album'), igual em qualquer login, fora da lista de sessões */
  let sand = null; /* modo de teste do Tulio (área administrativa): guarda o estado real enquanto ele testa */
  let albPronto = false; /* com login: só mexe no álbum (pacotinhos, colar) depois de baixar o da nuvem */
  let alb = null, albOutros = []; // albOutros: não é mais usado (álbum único desde 25/12)
  /* itens do Mercadinho cadastrados pelos adultos (Tulio, 19/12): um registro por conta em aulas_sessoes (dados.tipo = 'loja'), fora da lista de sessões.
     Cada item: id, nome, ic (emoji) ou img, preco, val ('uma' | 'hoje' | 'sempre'), quem ('todos' | 'eu'), dono, donoNome, criado, upd, dia (só hoje), fora (tirado). */
  let lojaMeu = null, lojaOutros = [];
  const KEYL = () => 'aulas.loja' + (user ? '.' + user.id : '');
  const lojaIdDe = id => String(id).slice(0, 24) + '10a7a0a0a0a1';
  const loadLoja = () => { try { return JSON.parse(localStorage.getItem(KEYL())) || { tipo: 'loja', itens: [], updated: 0 }; } catch (e) { return { tipo: 'loja', itens: [], updated: 0 }; } };
  const juntaLoja = (a, b) => { const m = new Map(); [...((a || {}).itens || []), ...((b || {}).itens || [])].forEach(it => { if (!it || !it.id) return; const x = m.get(it.id); if (!x || (it.upd || 0) > (x.upd || 0)) m.set(it.id, it); }); const ms = [(a || {}).missao, (b || {}).missao].filter(Boolean).sort((x, y) => (y.upd || 0) - (x.upd || 0)); return { tipo: 'loja', itens: [...m.values()], ...(ms.length ? { missao: ms[0] } : {}), updated: Math.max((a || {}).updated || 0, (b || {}).updated || 0) }; };
  /* álbum único (Tulio, 25/12): um álbum e uma carteira de estrelinhas só para o Rafa, o mesmo registro em qualquer login (id fixo, RLS deixa todo membro gravar).
     Os álbuns antigos de cada conta não são mais lidos. */
  const ALB_ID = '00000000-0000-4000-8000-00000a0a0002';
  const KEYA = () => 'aulas.album' + (user ? '.unico' : '');
  const loadAlb = () => { try { return JSON.parse(localStorage.getItem(KEYA())) || (user ? JSON.parse(localStorage.getItem('aulas.album.' + user.id)) : null); } catch (e) { return null; } };
  const salvaAlb = () => { alb.updated = Date.now(); if (sand) return; try { localStorage.setItem(KEYA(), JSON.stringify(alb)); } catch (e) {} clearTimeout(pushT); pushT = setTimeout(sync, 1500); };
  /* quem já tinha amigos antes do álbum: esses entram abertos e colados */
  /* álbum v2: guarda as figurinhas por id (tem = ganhas, col = coladas), porque o pacotinho sorteia e o álbum é por tema.
     Registros antigos (abertas/coladas por posição) são lidos com a ordem que a lista tinha até 13/12. */
  const ANTIGA = 'sonic-1,bingo-danca-1,sonic-2,sonic-3,bob-02,sonic-danca-1,gumball-01,mario-danca-1,patrick-01,tails-1,darwin-03,bingo-danca-2,lula-02,mario-1,darwin-01,dogman-danca-1,gato-espaco-1,shadow-1,bob-03,gumball-02,perola,estrela-1,knuckles-1,darwin-04,bob-04,bluey-e-bingo-danca,darwin-02,patrick-02,amy,luigi,dogman-1,gumball-03,lula-03,sonic-danca-2,bob-05,darwin-05,bingo-1,mario-elefante,patrick-03,tails-2,darwin-06,lula-molusco,gumball-04,mario-gato,shadow-2,petey-danca,bob-06,gumball-e-darwin-01,bingo-e-bluey,patrick-05,knuckles-2,mario-danca-2,gumball-05,gato-espaco-2,lula,gumball-07,sonic-danca-3,bob-07,mario-2,dogman-danca-2,gumball-08,patrick-06,bluey-danca,tails-3,gumball-09,bob-08,estrela-2,sonic-danca-4,gumball-10,patrick-07,gumball-11,bob-09,sonic-danca-5,bingo-danca-3,mario-danca-3,dogman-danca-3,bob,gumball-14'.split(',');
  const normAlb = a => { if (!a) return null; if (a.v === 2) return a; const tem = [], col = []; for (let i = 0; i < (a.abertas || 0); i++) if (ANTIGA[i]) tem.push(ANTIGA[i]); (a.coladas || []).forEach(i => { if (ANTIGA[i]) { col.push(ANTIGA[i]); if (!tem.includes(ANTIGA[i])) tem.push(ANTIGA[i]); } }); return { tipo: 'album', v: 2, tem, col, updated: a.updated || 0, mig: a.mig }; };
  const migraAlb = a => { a = normAlb(a); const g = Math.floor(estrelas() / 10); for (let i = 0; i < g && i < ANTIGA.length; i++) { if (!a.tem.includes(ANTIGA[i])) a.tem.push(ANTIGA[i]); if (!a.col.includes(ANTIGA[i])) a.col.push(ANTIGA[i]); } return a; };
  /* junta o álbum do aparelho com o da nuvem sem nunca perder figurinha */
  const juntaAlb = (a, b) => { a = normAlb(a); b = normAlb(b); const col = [...new Set([...a.col, ...b.col])].sort(); const raras = [], vistas = new Set(); [...(a.raras || []), ...(b.raras || [])].forEach(r => { const k = r.id + ':' + r.t; if (!vistas.has(k)) { vistas.add(k); raras.push(r); } }); const ab = [a.abertos, b.abertos].filter(x => x != null); return { tipo: 'album', v: 2, tem: [...new Set([...a.tem, ...b.tem, ...col])].sort(), col, raras, ...(ab.length ? { abertos: Math.max(...ab) } : {}), ...(a.ab2 || b.ab2 ? { ab2: Math.max(a.ab2 || 0, b.ab2 || 0) } : {}), ...(() => { const pr = [], vp = new Set(); [...(a.premios || []), ...(b.premios || [])].forEach(x => { if (x && !vp.has(x.id)) { vp.add(x.id); pr.push(x); } }); return pr.length ? { premios: pr } : {}; })(), ...(() => { const ds = [a.desejo, b.desejo].filter(Boolean).sort((x, y) => (y.em || 0) - (x.em || 0)); return ds.length ? { desejo: ds[0] } : {}; })(), ...(() => { const cp = [], vc = new Set(); [...(a.compras || []), ...(b.compras || [])].forEach(x => { if (x && !vc.has(x.id)) { vc.add(x.id); cp.push(x); } }); return cp.length ? { compras: cp } : {}; })(), ...(() => { const us = [], vu = new Set(); [...(a.usados || []), ...(b.usados || [])].forEach(x => { if (x && !vu.has(x.id)) { vu.add(x.id); us.push(x); } }); return us.length ? { usados: us } : {}; })(), ...(a.festas || b.festas ? { festas: [...new Set([...(a.festas || []), ...(b.festas || [])])] } : {}), ...['leg', 'base', 'gasto', 'comprados'].reduce((o, k) => { const v = [a[k], b[k]].filter(x => x != null); if (v.length) o[k] = Math.max(...v); return o; }, {}), updated: Math.max(a.updated || 0, b.updated || 0) }; };
  const persist = () => { if (sand) return; try { localStorage.setItem(KEY, JSON.stringify(sessoes)); } catch (e) { status = 'Memória do aparelho cheia'; } };
  /* teste do adulto: não entra nos registros do Rafa, mas vai para aulas_testes (só o admin lê; RLS no banco) */
  function enviaTeste(s) {
    if (sand) return;
    if (!s || !s.teste || s.enviado || !sb || !user) return;
    const t = tarefaS(s); if (!t) return; const c = conta(s, t); if (!(c.ok + c.no + c.meio)) return;
    s.enviado = 1; const d = Object.assign({}, s, { fimTeste: Date.now(), autor: nomeUser() });
    sb.from('aulas_testes').insert({ id: s.id, user_id: user.id, autor: nomeUser(), dados: d }).then(r => { if (r.error) { s.enviado = 0; console.warn('teste não enviado', r.error.message); } });
  }
  function salvar(s) {
    s.updated = Date.now();
    if (sand) return; // modo de teste do Tulio: nada é gravado
    if (s.teste) return; // teste do adulto: não grava nada
    if (s._dono) { // registro de outra pessoa: só o administrador grava
      if (admin) { const d = Object.assign({}, s); delete d._dono; sb.from('aulas_sessoes').update({ dados: d, updated_at: new Date(s.updated).toISOString() }).eq('id', s.id).then(r => { if (r.error) status = 'Não consegui salvar: ' + r.error.message; }); }
      return;
    }
    persist(); nuvem = 'pend'; atualizaNuvem(); clearTimeout(pushT); pushT = setTimeout(sync, 1200);
  }
  /* nomes das tarefas trocados pelo Tulio (lápis ✏️): um registro só em aulas_sessoes (dados.tipo = 'nomes'), todos leem */
  const NOMES_ID = '00000000-0000-4000-8000-00000a0a0001';
  let nomes = (() => { try { return JSON.parse(localStorage.getItem('aulas.nomes')) || { tipo: 'nomes', n: {}, updated: 0 }; } catch (e) { return { tipo: 'nomes', n: {}, updated: 0 }; } })();
  const pegaNomes = rows => { const r = rows.find(x => x.dados && x.dados.tipo === 'nomes'); if (r && (r.dados.updated || 0) > (nomes.updated || 0)) { nomes = r.dados; try { localStorage.setItem('aulas.nomes', JSON.stringify(nomes)); } catch (e) {} } };
  const nomeOrig = t => t.nome === 'Atividade completa' ? t.grupo : `${t.grupo} · ${t.nome}`;
  const nomeT = t => (nomes.n || {})[t.id] || nomeOrig(t);
  async function renomeia(t, depois) {
    const v = prompt('Novo nome da tarefa (deixe vazio para voltar ao original):', nomeT(t)); if (v == null) return;
    const n = Object.assign({}, nomes.n || {}); if (v.trim() && v.trim() !== nomeOrig(t)) n[t.id] = v.trim(); else delete n[t.id];
    nomes = { tipo: 'nomes', n, updated: Date.now() }; try { localStorage.setItem('aulas.nomes', JSON.stringify(nomes)); } catch (e) {}
    depois();
    if (sb && user) { const r = await sb.from('aulas_sessoes').upsert({ id: NOMES_ID, user_id: user.id, dados: nomes, updated_at: new Date().toISOString() }); if (r.error) alert('Não consegui salvar o nome na nuvem: ' + r.error.message); }
  }
  async function carregaOutros() {
    if (!user) return;
    const { data, error } = await sb.from('aulas_sessoes').select('user_id,dados').neq('user_id', user.id);
    if (error) { status = 'Não consegui ver os registros gerais: ' + error.message; return; }
    if (sand) return; // modo de teste: os registros reais não entram nas estrelas de mentira
    pegaNomes(data);
    lojaOutros = data.filter(r => r.dados && r.dados.tipo === 'loja').map(r => Object.assign({}, r.dados, { _dono: r.user_id }));
    outros = data.filter(r => r.dados && r.dados.tipo !== 'album' && r.dados.tipo !== 'nomes' && r.dados.tipo !== 'loja').map(r => Object.assign(r.dados, { _dono: r.user_id })); outrosOk = true;
  }
  /* sincronização automática: ao abrir, ao gravar, ao voltar a internet/aba, a cada minuto; tenta de novo se falhar */
  let nuvem = 'ok', rodando = false, denovo = false, tentativas = 0, retryT = null;
  async function sync() {
    if (sand) return true;
    if (!user) return;
    if (rodando) { denovo = true; return; }
    rodando = true; let ok = false;
    try { ok = !!(await syncUma()); } catch (e) { status = 'Sem conexão: ' + (e.message || e); }
    rodando = false; clearTimeout(retryT);
    if (ok) { tentativas = 0; nuvem = 'ok'; } else { nuvem = 'erro'; retryT = setTimeout(sync, Math.min(120000, 8000 * Math.pow(2, tentativas++))); }
    atualizaNuvem();
    if (denovo) { denovo = false; setTimeout(sync, 300); }
    return ok;
  }
  async function syncUma() {
    if (!user) return;
    await ident; if (negado) return;
    await carregaOutros();
    let { data, error } = await sb.from('aulas_sessoes').select('id,dados').eq('user_id', user.id);
    if (sand) return true; // entrou no modo de teste no meio da sincronização: não mistura o progresso real com as estrelas de mentira
    if (error) { status = 'Não consegui sincronizar: ' + error.message; return; }
    const albQ = await sb.from('aulas_sessoes').select('dados').eq('id', ALB_ID).maybeSingle();
    if (albQ.error) { status = 'Não consegui baixar o álbum: ' + albQ.error.message; return; }
    const albR = albQ.data && albQ.data.dados && albQ.data.dados.tipo === 'album' ? albQ.data.dados : null;
    const lojaR = (data.find(r => r.dados && r.dados.tipo === 'loja') || {}).dados;
    pegaNomes(data); data = data.filter(r => !(r.dados && (r.dados.tipo === 'album' || r.dados.tipo === 'nomes' || r.dados.tipo === 'loja')));
    const remoto = new Map(data.filter(r => r.dados).map(r => [r.id, r.dados]));
    sessoes = sessoes.filter(s => s && s.id); // nada vazio na lista (um item vazio travava a sincronização inteira)
    remoto.forEach((d, id) => { const i = sessoes.findIndex(s => s.id === id); if (i < 0) sessoes.push(d); else if (d.updated > sessoes[i].updated && sessoes[i] !== S) sessoes[i] = d; });
    const sobe = sessoes.filter(s => !remoto.has(s.id) || s.updated > remoto.get(s.id).updated || !s.autor);
    sobe.forEach(s => { if (!s.autor) s.autor = nomeUser(); });
    /* conta só de teste (ex.: Roger, 15/12): não grava registro nem mexe no álbum do Rafa; o banco também bloqueia */
    if (soTeste) { status = 'Conta de teste: nada é gravado'; persist(); if (!albPronto) { albPronto = true; if (window.__albEspera) { const f = window.__albEspera; window.__albEspera = null; f(); } } return true; }
    /* sobe um registro por vez (19/12): um registro com problema não segura os outros nem o álbum (antes travava tudo em "Buscando na nuvem") */
    const falhas = [];
    for (const s of sobe) {
      if (!(Number(s.updated) > 0)) s.updated = Number(s.inicio) || Date.now();
      try { const r = await sb.from('aulas_sessoes').upsert({ id: s.id, user_id: user.id, dados: s, updated_at: new Date(Number(s.updated)).toISOString() }); if (r.error) falhas.push(r.error.message); }
      catch (e) { falhas.push(e.message || String(e)); }
    }
    if (falhas.length) status = `Não consegui salvar ${falhas.length} ${falhas.length === 1 ? 'registro' : 'registros'} na nuvem: ${falhas[0]}`;
    if (alb || albR) try {
      let local = alb || loadAlb();
      let novo = [local, albR].filter(Boolean).reduce((a, b) => juntaAlb(a, b), { tipo: 'album', v: 2, tem: [], col: [] });
      if (local && local.mig && !albR) novo.mig = 1;
      if (!albR && novo.mig) novo = migraAlb(novo); // primeira vez desta conta: o que ele já tinha entra colado
      delete novo.mig;
      const mudou = !albR || albR.v !== 2 || JSON.stringify([albR.tem, albR.col, albR.raras || [], albR.abertos, albR.ab2, albR.leg, albR.base, albR.gasto, albR.comprados, albR.premios || [], (albR.compras || []).length, albR.desejo || null, (albR.usados || []).length]) !== JSON.stringify([novo.tem, novo.col, novo.raras || [], novo.abertos, novo.ab2, novo.leg, novo.base, novo.gasto, novo.comprados, novo.premios || [], (novo.compras || []).length, novo.desejo || null, (novo.usados || []).length]);
      alb = novo; try { localStorage.setItem(KEYA(), JSON.stringify(alb)); } catch (e) {}
      if (mudou) { const quando = new Date(Number(alb.updated) || Date.now()).toISOString(); const r = albR ? await sb.from('aulas_sessoes').update({ dados: alb, updated_at: quando }).eq('id', ALB_ID) : await sb.from('aulas_sessoes').insert({ id: ALB_ID, user_id: user.id, dados: alb, updated_at: quando }); if (r.error) { status = 'Não consegui salvar o álbum: ' + r.error.message; return; } }
    } catch (e) { status = 'Não consegui juntar o álbum: ' + (e.message || e); if (albR) { alb = normAlb(albR); try { localStorage.setItem(KEYA(), JSON.stringify(alb)); } catch (e2) {} } } // fica com o álbum da nuvem, que tem o saldo certo
    /* itens do Mercadinho desta conta: junta o do aparelho com o da nuvem (o mais novo de cada item vale) */
    try {
      const lj = juntaLoja(lojaMeu || loadLoja(), lojaR); lojaMeu = lj; try { localStorage.setItem(KEYL(), JSON.stringify(lj)); } catch (e) {}
      if ((lj.itens.length || lj.missao) && (!lojaR || JSON.stringify([lojaR.itens, lojaR.missao || null]) !== JSON.stringify([lj.itens, lj.missao || null]))) { const r = await sb.from('aulas_sessoes').upsert({ id: lojaIdDe(user.id), user_id: user.id, dados: lj, updated_at: new Date().toISOString() }); if (r.error) falhas.push(r.error.message); }
    } catch (e) { falhas.push('itens do Mercadinho: ' + (e.message || e)); }
    if (!albPronto) { albPronto = true; if (window.__albEspera) { const f = window.__albEspera; window.__albEspera = null; f(); } }
    if (!falhas.length) status = 'Salvo na nuvem'; persist(); return !falhas.length;
  }
  /* troca de conta: carrega a lista dessa pessoa (e adota o que foi feito sem conta neste aparelho) */
  function usar(u) {
    user = u || null; KEY = user ? KEY0 + '.' + user.id : KEY0; sessoes = load(); alb = null; albPronto = !u; albOutros = []; lojaMeu = loadLoja(); lojaOutros = []; outros = []; outrosOk = false; admin = false; verTodos = true;
    quemFaz = null; meuNome = ''; membro = false; negado = false; soTeste = false;
    ident = user ? sb.from('aulas_pessoas').select('nome,admin,so_teste').eq('user_id', user.id).maybeSingle().then(r => { if (r.data) { membro = true; admin = !!r.data.admin; soTeste = !!r.data.so_teste && !admin; meuNome = r.data.nome; } else if (!r.error) negado = true; }, () => {}) : Promise.resolve();
    if (user) {
      const soltas = (() => { try { return JSON.parse(localStorage.getItem(KEY0)) || []; } catch (e) { return []; } })();
      if (soltas.length) { soltas.forEach(s => { if (!sessoes.some(x => x.id === s.id)) sessoes.push(s); }); persist(); localStorage.removeItem(KEY0); }
    }
  }
  const nomeUser = () => user ? (meuNome || (user.user_metadata || {}).nome || user.email.split('@')[0]) : '';
  const primeiroNome = () => (nomeUser() || 'Adulto').split(' ')[0];
  try {
    sb = supabase.createClient('https://bhupkabvbblcrmdlaukb.supabase.co', 'sb_publishable_uSTceFT6P2pGQP2Rgmkpqg_2tzqTKm9');
  } catch (e) { sb = null; }

  /* ---------- voz ---------- */
  /* falas gravadas (Tulio, 16/12): voz do João (Magnific), em falas/*.mp3, listadas em falas/lista.json (chave -> arquivo).
     O texto é cortado na pontuação (e "doze mais quinze" vira doze / mais / quinze); cada pedaço gravado toca a gravação,
     o que não tiver gravação usa a voz do sistema. A chave é o pedaço em minúsculas, sem pontuação (igual ao script que gravou). */
  let FALAS = {}; const vozBuf = {}; let vozCtx = null, vozVez = 0, vozFonte = null;
  fetch('falas/lista.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : {}).then(l => { FALAS = l || {}; }).catch(() => {});
  const ctxVoz = () => { try { if (!vozCtx) vozCtx = new (window.AudioContext || window.webkitAudioContext)(); if (vozCtx.state === 'suspended') vozCtx.resume(); } catch (e) { vozCtx = null; } return vozCtx; };
  ['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, ctxVoz, { passive: true }));
  const chaveFala = t => String(t).toLowerCase().normalize('NFC').replace(/[.!?,:;"“”]/g, '').replace(/\s+/g, ' ').trim();
  const NUMS_FALA = new Set(Array.from({ length: 100 }, (_, n) => extenso(n)));
  const ehNumFala = x => NUMS_FALA.has(x.toLowerCase()) || /^\d+$/.test(x);
  const pedacosFala = t => String(t).split(/(?<=[.!?,:])(?<!\bSr\.)\s+/).map(x => x.trim()).filter(Boolean).flatMap(p => { const q = p.replace(/[.!?,:]$/, '').split(/ (mais|menos) /); return q.length > 1 && q.every((x, j) => j % 2 ? true : ehNumFala(x)) ? q : [p]; });
  const bufFala = arq => vozBuf[arq] || (vozBuf[arq] = fetch('falas/' + arq).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => new Promise((ok, no) => ctxVoz().decodeAudioData(b, ok, no))).catch(e => { delete vozBuf[arq]; throw e; }));
  const falaSistema = (t, depois) => { if (!window.speechSynthesis) return depois && depois(); const u = new SpeechSynthesisUtterance(String(t)); u.lang = 'pt-BR'; u.rate = .75; let foi = false; const fim = () => { if (!foi) { foi = true; if (depois) depois(); } }; u.onend = fim; u.onerror = fim; speechSynthesis.speak(u); };
  function falar(t, depois) {
    const vez = ++vozVez; try { speechSynthesis.cancel(); } catch (e) {} if (vozFonte) { try { vozFonte.stop(); } catch (e) {} vozFonte = null; }
    const umaFala = v => Array.isArray(v) ? v[Math.floor(Math.random() * v.length)] : v;
    const todo = umaFala(FALAS[chaveFala(t)]), partes = todo ? [{ arq: todo }] : pedacosFala(t).map(p => ({ txt: p, arq: umaFala(FALAS[chaveFala(p)]) }));
    if (!partes.some(p => p.arq)) return falaSistema(t, depois);
    let i = 0;
    const proxima = () => {
      if (vez !== vozVez) return; if (i >= partes.length) return depois && depois();
      const p = partes[i++], c = ctxVoz();
      if (!p.arq || !c) return falaSistema(p.txt || t, () => setTimeout(proxima, 120));
      bufFala(p.arq).then(b => { if (vez !== vozVez) return; const f = c.createBufferSource(); f.buffer = b; f.connect(c.destination); f.onended = () => { if (vozFonte === f) vozFonte = null; setTimeout(proxima, 180); }; vozFonte = f; f.start(); })
        .catch(() => falaSistema(p.txt || t, () => setTimeout(proxima, 120)));
    };
    proxima();
  }

  /* ---------- desenho ---------- */
  function pintar(cv, strokes) {
    const g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height);
    for (const s of strokes) {
      g.globalCompositeOperation = s.e ? 'destination-out' : 'source-over';
      g.strokeStyle = '#222'; g.lineCap = g.lineJoin = 'round'; g.lineWidth = s.e ? 56 : 9;
      const p = s.p; g.beginPath(); g.moveTo(p[0], p[1]);
      for (let i = 0; i < p.length; i += 2) g.lineTo(p[i] + .1, p[i + 1]);
      g.stroke();
    }
    g.globalCompositeOperation = 'source-over';
  }
  let canetaVista = false;
  function ligaDesenho(cv, strokes, borracha, mudou, vigia) {
    let atual = null, id = null, ini = null;
    const pos = e => { const r = cv.getBoundingClientRect(); return [Math.round((e.clientX - r.left) * cv.width / r.width), Math.round((e.clientY - r.top) * cv.height / r.height)]; };
    const botaoEm = (x, y) => { cv.style.pointerEvents = 'none'; const a = document.elementFromPoint(x, y); cv.style.pointerEvents = ''; return a && a.closest('button'); };
    cv.onpointerdown = e => {
      if (e.pointerType === 'pen') canetaVista = true; else if (e.pointerType === 'touch' && canetaVista) return; // palma da mão na mesa
      if (atual) return; e.preventDefault(); id = e.pointerId; try { cv.setPointerCapture(id); } catch (x) {}
      atual = { e: borracha() || e.button === 5 || !!(e.buttons & 32) ? 1 : 0, p: pos(e) }; ini = [e.clientX, e.clientY, false];
    };
    cv.onpointermove = e => {
      if (!atual || e.pointerId !== id) return; e.preventDefault();
      if (!ini[2]) { if (Math.hypot(e.clientX - ini[0], e.clientY - ini[1]) < 9) return; ini[2] = true; strokes.push(atual); }
      atual.p.push(...pos(e));
      if (vigia && !atual.e && vigia(atual) === false) { const k = strokes.indexOf(atual); if (k >= 0) strokes.splice(k, 1); atual = null; try { cv.releasePointerCapture(id); } catch (x) {} }
      pintar(cv, strokes);
    };
    cv.onpointerup = cv.onpointercancel = e => {
      if (e.pointerId !== id || !atual) return; const t = atual; atual = null;
      if (!ini[2]) { // foi só um toque: aciona o botão que está embaixo; se não houver, marca um ponto
        if (e.type !== 'pointerup') return; const b = !t.e && botaoEm(e.clientX, e.clientY); if (b) return b.click(); strokes.push(t); pintar(cv, strokes);
      }
      mudou(t);
    };
    pintar(cv, strokes);
  }

  /* ---------- desenhos do conteúdo ---------- */
  const cor = n => String(n).split('').reverse().map((d, i) => `<i class="p${i}">${d}</i>`).reverse().join('');
  function blocos(n, h, maxW) {
    const d = Math.floor(n / 10), u = n % 10, W = d * 52 + u * 46 + 10;
    if (maxW) h = Math.min(h, maxW * 200 / W);
    let s = '';
    for (let i = 0; i < d; i++) for (let k = 0; k < 10; k++) s += `<rect x="${i * 52 + 5}" y="${5 + k * 19}" width="32" height="19" fill="#BFDCFF" stroke="#121212" stroke-width="2.5"/>`;
    for (let i = 0; i < u; i++) s += `<circle cx="${d * 52 + 25 + i * 46}" cy="175" r="18" fill="#E5484D" stroke="#121212" stroke-width="2.5"/>`;
    return `<svg viewBox="0 0 ${W} 200" width="${W * h / 200}" height="${h}">${s}</svg>`;
  }
  const PATH = {
    '2': ['M148 190 C152 75 392 75 386 200 C383 270 285 335 142 470 L395 470'],
    '5': ['M172 100 L157 275 C255 220 372 260 370 355 C368 455 215 470 140 400', 'M172 100 L370 100'],
    '6': ['M360 96 C250 104 160 210 160 340 C160 440 222 478 278 478 C346 478 388 432 388 370 C388 302 334 262 276 262 C214 262 168 298 162 350'],
    '1': ['M214 150 L300 80 L300 474', 'M200 474 L400 474'],
    '7': ['M150 100 L390 100 L255 474', 'M205 295 L345 295'],
    '3': ['M160 120 C220 60 360 66 360 160 C360 228 300 258 240 264 C320 266 386 302 386 382 C386 472 232 492 150 420'],
    '9': ['M380 178 C380 116 330 76 270 76 C204 76 160 122 160 182 C160 244 206 284 266 284 C328 284 380 242 380 178 L380 474']
  };
  /* número desenhado com o traçado; 'e' depois do algarismo = espelhado (invertido) */
  const glifo = (v, h) => { const gs = [...String(v).matchAll(/(\d)(e?)/g)], W = 420 * gs.length;
    return `<svg viewBox="40 40 ${W} 480" height="${h || 150}" width="${(h || 150) * W / 480}">${gs.map((g, k) => `<g transform="translate(${k * 420 + (g[2] ? 540 : 0)} 0)${g[2] ? ' scale(-1 1)' : ''}" fill="none" stroke="#121212" stroke-width="40" stroke-linecap="round" stroke-linejoin="round">${(PATH[g[1]] || []).map(q => `<path d="${q}"/>`).join('')}</g>`).join('')}</svg>`; };
  /* escrita sem modelo: compara o desenho com o formato do número (e com o espelhado) */
  const amostra = (strokes, N) => { let tot = 0; strokes.forEach(st => { for (let j = 1; j < st.length; j++) tot += Math.hypot(st[j][0] - st[j - 1][0], st[j][1] - st[j - 1][1]); }); const passo = (tot / N) || 1, out = [];
    strokes.forEach(st => { out.push(st[0]); let falta = passo; for (let j = 1; j < st.length; j++) { let [x0, y0] = st[j - 1]; const [x1, y1] = st[j]; let seg = Math.hypot(x1 - x0, y1 - y0); while (seg >= falta && seg > 0) { const f = falta / seg; x0 += (x1 - x0) * f; y0 += (y1 - y0) * f; out.push([x0, y0]); seg -= falta; falta = passo; } falta -= seg; } }); return out; };
  const normaliza = pts => { const xs = pts.map(a => a[0]), ys = pts.map(a => a[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), k = Math.max(x1 - x0, y1 - y0) || 1; return pts.map(a => [(a[0] - (x0 + x1) / 2) / k, (a[1] - (y0 + y1) / 2) / k]); };
  const chanfro = (A, B) => { const m = (X, Y) => X.reduce((s, a) => s + Math.min(...Y.map(b => Math.hypot(a[0] - b[0], a[1] - b[1]))), 0) / X.length; return (m(A, B) + m(B, A)) / 2; };
  const modeloPts = d => { const sv = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); sv.setAttribute('style', 'position:absolute;width:0;height:0;visibility:hidden'); document.body.appendChild(sv);
    const st = (PATH[d] || []).map(q => { const pa = document.createElementNS('http://www.w3.org/2000/svg', 'path'); pa.setAttribute('d', q); sv.appendChild(pa); const L = pa.getTotalLength(), r = []; for (let k = 0; k <= 60; k++) { const o = pa.getPointAtLength(L * k / 60); r.push([o.x, o.y]); } return r; }); sv.remove(); return st; };
  /* 'ok' = parecido; 'esp' = parece o número invertido; 'dif' = muito diferente */
  function parecido(strokes, d, caixa) {
    const todos = strokes.flat(), xs = todos.map(a => a[0]), ys = todos.map(a => a[1]);
    if (Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) < Math.min(caixa.width, caixa.height) * .28) return { r: 'dif', d: 9 };
    const mod = modeloPts(d), M = normaliza(amostra(mod, 120)), E = M.map(a => [-a[0], a[1]]), D = normaliza(amostra(strokes, 120));
    const dok = chanfro(D, M), des = chanfro(D, E), lim = .08;
    if (dok <= lim && dok < des * .85) return { r: 'ok', d: dok };
    if (des <= lim && des < dok * .85) return { r: 'esp', d: des };
    return { r: 'dif', d: dok };
  }
  const inicioDe = p => p.match(/M(\S+) (\S+)/).slice(1).map(Number);
  /* faixa = largura da área permitida (em unidades do desenho do número) */
  function traco(itens, modo) {
    const lista = (Array.isArray(itens) ? itens : [itens]).map(String), d = lista[0];
    const bola = (x, y, t, r) => `<circle cx="${x}" cy="${y}" r="${r || 19}" fill="#777"/>` + (t ? `<text x="${x}" y="${y + 8}" text-anchor="middle" font-size="24" fill="#fff">${t}</text>` : '');
    const um = (dig, dx, dy, k, o) => { const paths = PATH[dig] || PATH['2']; return `<g transform="translate(${dx} ${dy}) scale(${k})" fill="none" stroke-linecap="round" stroke-linejoin="round">${paths.map(p => `<path d="${p}" stroke="#e2e2e2" stroke-width="${o.faixa}"/><path class="alvo" data-faixa="${o.faixa}" d="${p}" stroke="#555" stroke-width="${o.linha}" stroke-dasharray="${o.tracos}"/>`).join('')}${paths.map((p, j) => { const [x, y] = inicioDe(p); return bola(x, y, paths.length > 1 && o.num ? j + 1 : '', o.bola); }).join('')}</g>`; };
    /* bolinha amarela que mostra o caminho, do começo ao fim */
    const guiaAnim = (dig, dx, dy, k) => { const paths = PATH[dig] || PATH['2']; return paths.map((p, j) => `<g transform="translate(${dx} ${dy}) scale(${k})"><circle r="${22 / k}" fill="#ffd23f" stroke="#161616" stroke-width="${4 / k}" opacity="0"><animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.05;.9;1" dur="${paths.length * 2.6}s" begin="${j * 2.6}s" repeatCount="indefinite"/><animateMotion dur="${paths.length * 2.6}s" begin="${j * 2.6}s" repeatCount="indefinite" keyPoints="0;1;1" keyTimes="0;${(1 / paths.length).toFixed(3)};1" calcMode="linear" path="${p}"/></circle></g>`).join(''); };
    let c = '';
    if (modo === 'guia') c = um(d, 0, 0, 1, { faixa: 60, linha: 3, tracos: '8 10', num: 1 }) + guiaAnim(d, 0, 0, 1);
    else if (modo === 'pontos') for (let i = 0; i < 4; i++) { const dx = (i % 2) * 270 - 30, dy = Math.floor(i / 2) * 270; c += um(d, dx, dy, .52, { faixa: 70, linha: 9, tracos: '1 26' }) + (i === 0 ? guiaAnim(d, dx, dy, .52) : ''); }
    else if (modo === 'pequeno') {
      /* tamanho de letra de caderno: 4 números numa linha */
      const k = .2, base = 330, alto = 400 * k;
      c = `<line x1="20" x2="520" y1="${base}" y2="${base}" stroke="#9db5e0" stroke-width="3"/><line x1="20" x2="520" y1="${base - alto - 8}" y2="${base - alto - 8}" stroke="#d6e1f5" stroke-width="2"/>`;
      const qs = lista.length === 1 ? [d, d, d, d] : lista;
      qs.forEach((dig, j) => { const x = 40 + j * (480 / qs.length); c += um(dig, x - 140 * k, base - 478 * k, k, { faixa: 120, linha: 12, tracos: '1 40', bola: 42 }); });
    }
    else if (modo === 'sem') {
      /* modelo pequeno em cima e caixas vazias embaixo: ele escreve sozinho, sem faixa */
      c = `<g transform="translate(135 -14) scale(.5)" fill="none" stroke-linecap="round" stroke-linejoin="round">${(PATH[d] || []).map(q => `<path d="${q}" stroke="#bdbdb8" stroke-width="22"/>`).join('')}</g>`;
      [30, 280].forEach(x => { c += `<rect class="cxs" x="${x}" y="240" width="230" height="280" rx="20" fill="#fff" stroke="#999" stroke-width="3" stroke-dasharray="10 8"/><line x1="${x + 14}" x2="${x + 216}" y1="470" y2="470" stroke="#9db5e0" stroke-width="3"/>`; });
    }
    else { c = `<text x="270" y="150" text-anchor="middle" font-size="150" font-weight="700">${lista.join(' ')}</text>`; for (let i = 0; i < 4; i++) c += `<rect x="${60 + (i % 2) * 230}" y="${180 + Math.floor(i / 2) * 180}" width="190" height="160" rx="16" fill="none" stroke="#999" stroke-width="3"/>`; }
    return `<svg viewBox="0 0 540 540" width="100%" height="100%">${c}</svg>`;
  }

  /* monta o conteúdo de uma página. A = respostas; muda() grava e redesenha */
  /* tocar no quadrinho abre ele grande (no celular a conta e o teclado deixam o quadrinho pequeno); tocar de novo fecha */
  function hqZoom(im, ui) {
    if (!ui) return; im.classList.add('zoomavel'); im.dataset.tip = 'Toque para ver grande';
    im.onclick = ev => { ev.stopPropagation(); const z = el('div', 'hq-zoom'), g = el('img'); g.src = im.src; g.alt = im.alt; g.draggable = false;
      z.append(g, el('div', 'hq-zoom-dica', 'Toque para fechar')); z.onclick = () => z.remove(); document.body.appendChild(z); };
  }
  function conteudo(pg, A, retrato, ui) {
    const box = el('div', 'page'), ro = !ui, box0 = box;
    const hqProb = (pg, retrato) => { if (!pg.img) return null; const w = el('div', 'hq hq-prob' + (retrato ? ' retrato' : '') + (A.montou ? ' passo2' : '')), im = el('img', 'hq-img'), lado = el('div', 'hq-lado');
      im.src = pg.img; im.alt = 'História em quadrinhos'; im.draggable = false; hqZoom(im, ui); w.append(im, lado); box.appendChild(w); return lado; };
    const campo = k => { const b = el('button', 'ans', esc(A[k])); b.dataset.k = k; if (ui) b.onclick = () => ui.teclado(k, b); return b; };
    const ouvir = t => btn('🔊 Ouvir', () => falar(t), 'hear', 'Fala o número em voz alta');
    const ouvirP = t => btn('🔊 Ouvir', () => falar(fala(t)), 'hear', 'Fala a palavra em voz alta');
    const DU = k => { const d = el('div', 'du'); ['D', 'U'].forEach((l, i) => { const c = el('div', '', `<span>${l}</span>`); c.appendChild(campo(k + l)); d.appendChild(c); }); return d; };
    const card = (v, k, comBlocos) => { const b = el('button', 'card' + (A[k] === v ? ' pick' : ''), pg.glifos ? glifo(v, retrato ? 200 : 150) : pg.porNome ? `<b class="nome">${esc(extenso(v))}</b>` : temLetra(v) ? `<b>${esc(v)}</b>` : (comBlocos ? blocos(v, 130, 300) : '') + `<b>${cor(v)}</b>`); if (ui) b.onclick = () => { A[k] = v; ui.muda(); }; return b; };
    const linha = (...x) => { const l = el('div', 'line'); if (retrato) { l.style.justifyContent = 'space-around'; if (largo(pg.itens[0])) l.style.flexDirection = 'column'; } l.append(...x); return l; };
    if (pg.tipo === 'sum') {
      /* conta armada: cada casa na sua coluna; um campo por casa, da unidade para a esquerda */
      const ns = pg.itens[0], L = Math.max(...ns.map(n => String(n).length)) + 1, CASA = ['U', 'D', 'C', 'M', 'DM'];
      const g = el('div', 'armada'); g.style.gridTemplateColumns = `auto repeat(${L}, var(--col))`;
      const cel = (cls, html) => g.appendChild(el('div', cls, html));
      cel('', ''); for (let c = L - 1; c >= 0; c--) cel('casa p' + c, CASA[c]);
      if (ui && !ui.prova && diverte()) { cel('', ''); for (let c = L - 1; c >= 0; c--) { const v = el('div', 'vaium p' + c, A['v' + c] ? '+' + esc(A['v' + c]) : ''); v.dataset.v = c; g.appendChild(v);
        /* tocar na reserva: fica vermelha com um X; tocar no X apaga */
        if (ui) v.onclick = ev => { if (!A['v' + c] || v.classList.contains('apagando')) return; ev.stopPropagation(); v.classList.add('apagando'); const x = btn('✕', e2 => { e2.stopPropagation(); delete A['v' + c]; ui.muda(); }, 'icon sm xvai', 'Apagar a reserva'); v.appendChild(x); const fora = e3 => { if (e3.target.closest && e3.target.closest('.xvai')) return; document.removeEventListener('pointerdown', fora, true); v.classList.remove('apagando'); x.remove(); }; setTimeout(() => document.addEventListener('pointerdown', fora, true), 0); };
      } }
      const temCel = Object.keys(A).some(k => /^s0c/.test(k)), antigo = !temCel && A.s0 ? String(A.s0).split('').reverse() : [];
      ns.forEach((n, j) => { cel('sinal', j === ns.length - 1 ? (pg.op || '+') : ''); const d = String(n).split('').reverse(); for (let c = L - 1; c >= 0; c--) cel('dig p' + c, d[c] || ''); });
      g.appendChild(el('div', 'traco'));
      cel('', '');
      /* só as caixas que o resultado usa (Tulio, 19/12: 8−3 mostrava 2 caixas e 12+6 mostrava 3; ele achava que tinha que preencher todas) */
      const op = pg.op || '+', res = op === '−' ? ns[0] - ns.slice(1).reduce((a, b) => a + b, 0) : op === '×' ? ns.reduce((a, b) => a * b, 1) : op === '÷' ? Math.floor(ns[0] / (ns[1] || 1)) : ns.reduce((a, b) => a + b, 0);
      const R = ns.every(n => Number.isFinite(n)) ? Math.min(L, String(Math.abs(res)).length) : L;
      for (let c = L - 1; c >= 0; c--) { if (c >= R) { cel('', ''); continue; } const k = 's0c' + c; if (!temCel && antigo[c] != null) A[k] = antigo[c]; const b = campo(k); b.classList.add('cel'); if (c === 0) b.classList.add('inicio'); if (!temCel && antigo.length) delete A[k]; g.appendChild(b); }
      box.appendChild(g);
    } else if (pg.tipo === 'extenso') {
      /* nome comprido ("Sessenta e nove") diminui a letra em vez de quebrar em duas linhas no iPhone (Tulio, 19/12) */
      const pe = el('div', 'palavra pal-ext', esc(pg.palavra)); if (pg.palavra.length > 9) pe.style.setProperty('--k', (9 / pg.palavra.length).toFixed(3));
      box.append(pe, campo('r'));
    } else if (pg.tipo === 'problem' && A.r != null && A.r !== '' && !A.montou && !Object.keys(A).some(k => /^o\d/.test(k))) {
      /* registro antigo: resposta direta */
      box.append(el('div', 'q', esc(pg.q)), el('div', 'q', 'Resposta:'), campo('r'));
    } else if (pg.tipo === 'problem' && !A.montou) {
      /* 1º passo: montar a conta (um número em cima do outro), conferida só no Concluir */
      /* pg.img: problema contado em história em quadrinhos (aulas/hq, Tulio 20/12): quadrinho à esquerda (em cima no celular) e a conta ao lado */
      const box = hqProb(pg, retrato) || box0;
      box.append(enun(pg, 'q', ui), el('div', 'q menor', 'Primeiro, monte a conta:'));
      const g = el('div', 'monta');
      pg.itens[0].forEach((n, j) => { const l = el('div', 'mlin'), ult = j === pg.itens[0].length - 1;
        if (ult) { /* caixinha do sinal: ao tocar, abre os sinais para escolher.
             Só + e − por enquanto (Tulio, 25/12): o Rafa ainda não aprendeu multiplicação e divisão.
             Para voltar a mostrar × e ÷, trocar SINAIS_CONTA por SINAIS_TODOS. */
          const SINAIS_TODOS = ['+', '−', '×', '÷'], SINAIS_CONTA = SINAIS_TODOS.slice(0, 2);
          const sb = el('button', 'sinal-btn' + (A.op ? ' tem' : ''), A.op || '?'); sb.type = 'button'; sb.dataset.tip = 'Escolha a operação'; const menu = el('div', 'sinais'); menu.hidden = true;
          SINAIS_CONTA.forEach(x => { const o = el('button', 'sinal-op' + (A.op === x ? ' on' : ''), x); o.type = 'button'; if (ui) o.onclick = ev => { ev.stopPropagation(); A.op = x; ui.muda(); }; menu.appendChild(o); });
          if (ui) sb.onclick = ev => { ev.stopPropagation(); menu.hidden = !menu.hidden; };
          const w = el('div', 'sinal-w'); w.append(sb, menu); l.appendChild(w);
        } else l.append(el('div', 'sinal', '')); const b = campo('o' + j); if (A['o' + j]) b.innerHTML = cor(A['o' + j]); if (j === 0) b.classList.add('inicio'); l.appendChild(b); g.appendChild(l); });
      g.appendChild(el('div', 'traco')); box.appendChild(g);
    } else if (pg.tipo === 'problem') {
      /* 2º passo: resolver na conta armada, com o vai um */
      const box = hqProb(pg, retrato) || box0;
      box.appendChild(enun(pg, 'q menor', ui));
      const ns = pg.itens[0].map((_, j) => Number(A['o' + j])), arm = conteudo({ tipo: 'sum', op: pg.op, itens: [ns.length ? ns : pg.itens[0]] }, A, retrato, ui);
      [...arm.childNodes].forEach(x => box.appendChild(x));
    } else if (pg.tipo === 'du') box.appendChild(linha(el('div', '', blocos(pg.itens[0], 250, 540)), DU('d0')));
    else if (pg.tipo === 'paint') {
      /* dezenas (colunas de 10 quadrados) à esquerda, unidades (bolinhas do tamanho de um quadrado) à direita */
      const nb = pg.barras || 4, q = retrato ? (nb > 4 ? 30 : 40) : (nb > 6 ? 36 : 42);
      /* ao pintar: a forma treme e o algarismo certo do número pula (dezena -> algarismo da dezena; unidade -> algarismo da unidade) */
      const ul = ui && ui.ultimo, dica = !!ui && !ui.prova && diverte(); if (ui) ui.ultimo = null;
      const numEl = el('div', 'num', cor(pg.itens[0])); box.appendChild(numEl);
      if (dica && ul && ul.enche) { const dg = numEl.querySelector(ul.k[0] === 'b' ? '.p1' : '.p0'); if (dg) dg.classList.add('pula'); }
      /* dica: o algarismo da dezena (ou da unidade) fica tremendo até a quantidade pintada ficar certa */
      if (dica) {
        const alvoN = pg.itens[0], nbP = Array.from({ length: pg.barras || 4 }, (_, i) => A['b' + i]).filter(Boolean).length, nuP = Array.from({ length: 9 }, (_, i) => A['u' + i]).filter(Boolean).length;
        const d1 = numEl.querySelector('.p1'), d0 = numEl.querySelector('.p0');
        if (d1 && nbP !== Math.floor(alvoN / 10)) d1.classList.add('treme-dica');
        if (d0 && nuP !== alvoN % 10) d0.classList.add('treme-dica');
      }
      const w = el('div', 'pinta'), dz = el('div', 'dezenas'), un = el('div', 'unidades');
      dz.style.gap = q * .45 + 'px'; un.style.gap = q * .6 + 'px'; un.style.gridTemplateColumns = `repeat(3,${q}px)`; w.style.gap = q * 1.6 + 'px';
      const forma = (k, cls) => {
        const b = el('button', 'shape ' + cls + (A[k] ? ' fill' : '') + (dica && ul && ul.k === k ? ' tremeu' : ''));
        if (ui) b.onclick = () => {
          A[k] = A[k] ? 0 : 1;
          if (A[k] && dica) { const nn = Object.keys(A).filter(x => A[x] && x[0] === k[0]).length; somPinta(k[0] === 'b', nn); if (!cfg.calmo) falar(extenso(k[0] === 'b' ? nn * 10 : nn)); }
          ui.ultimo = { k, enche: !!A[k] }; ui.muda();
        };
        return b;
      };
      for (let i = 0; i < nb; i++) { const b = forma('b' + i, 'bar10'); b.style.width = q + 'px'; b.style.height = q * 10 + 'px'; b.style.backgroundSize = `100% ${q}px`; dz.appendChild(b); }
      for (let i = 0; i < 9; i++) { const b = forma('u' + i, 'ball'); b.style.width = b.style.height = q + 'px'; un.appendChild(b); }
      w.append(dz, un); box.appendChild(w);
    } else if (pg.tipo === 'choose') {
      const it = pg.itens[0]; box.appendChild(el('div', 'q', it.q)); if (pg.porNome) box.appendChild(el('div', 'num', cor(it.ok)));
      const r = el('div', 'row'); r.style.justifyContent = 'space-around'; r.style.width = '100%'; const grade2 = retrato && it.op.length > 3 && !pg.blocos; /* 4 opções no celular (Tulio, 22/12: 17, 71, 77, 107): duas por linha, para não sair da tela */
      if (grade2) { r.style.flexWrap = 'wrap'; r.style.gap = '24px'; r.style.justifyContent = 'center'; } else if (retrato) r.style.flexDirection = 'column';
      it.op.forEach(v => { const c = card(v, 'c', pg.blocos); if (grade2) { c.style.width = '255px'; c.style.minHeight = '190px'; c.style.fontSize = '84px'; } else if (retrato) { c.style.width = '420px'; c.style.flexWrap = 'wrap'; c.style.minHeight = pg.porNome ? '150px' : '240px'; c.style.fontSize = pg.porNome ? '80px' : '96px'; c.style.gap = '40px'; } r.appendChild(c); }); box.appendChild(r);
    } else if (pg.tipo === 'hear') {
      const it = pg.itens[0], r = el('div', 'row'); r.style.justifyContent = 'center'; it.op.forEach(v => r.appendChild(card(v, 'h0'))); box.append(ouvir(it.ok), r);
    } else if (pg.tipo === 'link') {
      const [esq, dir] = pg.itens;
      const w = el('div', 'link'), a = el('div'), b = el('div'), svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'lines');
      esq.forEach(v => { const x = el('button', ui && ui.sel === v ? 'sel' : '', pg.desenho ? blocos(v, 130, 260) : cor(v)); if (ui) x.onclick = () => { ui.sel = v; ui.muda(); }; a.appendChild(x); });
      dir.forEach(v => { const x = el('button', '', pg.nomes ? extenso(v) : cor(v)); if (ui) x.onclick = () => { if (ui.sel == null) return; for (const k in A) if (A[k] === v) delete A[k]; A['l' + ui.sel] = v; ui.sel = null; ui.muda(); }; b.appendChild(x); });
      w.append(svg, a, b); box.appendChild(w);
      requestAnimationFrame(() => { svg.innerHTML = esq.map((v, i) => { const j = dir.indexOf(A['l' + v]); if (j < 0) return ''; const p = a.children[i], q = b.children[j]; return `<line x1="${p.offsetLeft + p.offsetWidth}" y1="${p.offsetTop + p.offsetHeight / 2}" x2="${q.offsetLeft + b.offsetLeft - a.offsetLeft}" y2="${q.offsetTop + q.offsetHeight / 2}" stroke="#161616" stroke-width="7" stroke-linecap="round"/>`; }).join(''); });
    } else if (pg.tipo === 'money') {
      const n = pg.itens[0], m = el('div', 'money' + (largo(n) ? ' larga' : ''), '<div class="note">10</div>'.repeat(Math.floor(n / 10)) + '<div style="flex-basis:100%"></div>' + '<div class="coin">1</div>'.repeat(n % 10));
      box.appendChild(linha(m, DU('m')));
    } else if (pg.tipo === 'dictation') box.append(ouvir(pg.itens[0]), DU('t0'));
    else if (pg.tipo === 'trace') { box.innerHTML = traco(pg.itens, pg.modo); }
    else if (pg.tipo === 'seq') {
      /* completar a sequência: números prontos em quadros; cada lacuna tem D (azul) e U (vermelha) */
      /* pg.escrito: os números prontos vêm por extenso (um embaixo do outro), sem a pista visual 5+0, 6+0... ele escreve as lacunas em número */
      const w = el('div', 'seq' + (retrato ? ' retrato' : '') + (pg.escrito ? ' escrito' : '')), vz = lacunas(pg);
      pg.itens[0].forEach((v, j) => { if (vz.includes(j)) { const d = DU('q' + j); d.classList.add('mini'); if (vz[0] === j) d.querySelector('.ans').classList.add('inicio'); w.appendChild(d); } else w.appendChild(pg.escrito ? el('div', 'sqw', extenso(v)) : el('div', 'sqn', cor(v))); });
      box.append(el('div', 'q menor', seqFala(pg)), w);
    }
    else if (pg.tipo === 'letra') {
      /* completar: figura (ou só o ouvir) e a palavra com a letra vazia; 5 letras para escolher */
      /* pg.img: história em quadrinhos (aulas/hq): imagem à esquerda, pergunta e letras à direita */
      const alvoBox = pg.img ? el('div', 'hq-lado') : box;
      if (pg.img) { const w = el('div', 'hq' + (retrato ? ' retrato' : '')), im = el('img', 'hq-img'); im.src = pg.img; im.alt = 'História em quadrinhos'; im.draggable = false; hqZoom(im, ui); w.append(im, alvoBox); box.appendChild(w); alvoBox.appendChild(el('div', 'q', 'Qual letra vai no quadradinho ' + pg.quadro + '?')); }
      const topo = el('div', 'esc-topo'); if (pg.fig) topo.appendChild(el('div', 'figura', pg.fig)); topo.appendChild(ouvirP(pg.palavra)); alvoBox.appendChild(topo);
      /* palavra comprida (7+ letras) diminui a letra para não quebrar em duas linhas no iPhone (Tulio, 19/12) */
      /* várias lacunas na mesma palavra (Tulio, 19/12: TENDA com T e D): toca na lacuna para escolher qual preencher; a letra vai para a lacuna marcada e passa para a próxima vazia */
      const fl = faltas(pg), multi = fl.length > 1, sel = multi ? vagaSel(pg, A) : -1;
      const plL = el('div', 'palavra pal-letra', [...pg.palavra].map((ch, k) => { const j = fl.indexOf(k); if (j < 0) return esc(ch); const v = letraEm(pg, A, j); return `<span class="vaga${v ? ' tem' : ''}${multi && j === sel ? ' sel' : ''}" data-j="${j}">${esc(v || '')}</span>`; }).join(''));
      if (pg.palavra.length >= 7) plL.style.setProperty('--k', (6.4 / pg.palavra.length).toFixed(3));
      if (multi && ui) plL.querySelectorAll('.vaga').forEach(vg => { vg.onclick = () => { const j = +vg.dataset.j; A.vg = j; delete A['c' + j]; ui.muda(); }; });
      alvoBox.appendChild(plL);
      /* guiada: primeiro "A sua boca fechou?"; as letras só aparecem depois da resposta, junto com a dica */
      const esperaBoca = pg.guiada && ui && !A.boca;
      if (pg.guiada) {
        const gb = el('div', 'guia');
        if (!A.boca) {
          gb.appendChild(el('div', 'q guia-q', esc(guiaPerg(pg))));
          const ops = el('div', 'row guia-ops');
          [['sim', '👄', 'Sim', 'Sim, a boca fechou'], ['nao', '😮', 'Não', 'Não, a boca ficou aberta']].forEach(([v, ic, txt, tip]) => { const b = el('button', 'card guia-op', `<span class="guia-ic">${ic}</span><b>${txt}</b>`); b.type = 'button'; b.dataset.tip = tip;
            if (ui) b.onclick = () => { A.boca = v; falar(guiaDica(pg, v).fala); ui.muda(); }; ops.appendChild(b); });
          gb.appendChild(ops);
        } else { const d = guiaDica(pg, A.boca); gb.appendChild(el('div', 'guia-dica', d.l.map(x => `<div>${esc(x)}</div>`).join('') + `<div class="guia-regra">${esc(d.regra)}</div>`)); }
        alvoBox.appendChild(gb);
      }
      const r = el('div', 'row letras-op');
      pg.op.forEach(v => { if (!multi) return r.appendChild(card(v, 'c')); const b = el('button', 'card', `<b>${esc(v)}</b>`); if (ui) b.onclick = () => { const j = vagaSel(pg, A); A['c' + j] = v; const prox = fl.findIndex((_, q) => q > j && !A['c' + q]); A.vg = prox >= 0 ? prox : fl.findIndex((_, q) => !A['c' + q]); if (A.vg < 0) A.vg = j; ui.muda(); }; r.appendChild(b); });
      /* apagar (Tulio, 19/12): limpa a lacuna marcada; tocar na lacuna e trocar a letra continua igual */
      if (ui) { const ap = el('button', 'card apaga-letra', '<svg class="ic-apaga" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5h11v14H9l-6-7z"/><path d="M12 9l5 6M17 9l-5 6"/></svg>'); ap.type = 'button'; ap.dataset.tip = 'Apaga a letra'; ap.setAttribute('aria-label', 'Apaga a letra'); ap.onclick = () => {
          if (!multi) { delete A.c; return ui.muda(); }
          let j = vagaSel(pg, A); if (!A['c' + j]) { for (let q = fl.length - 1; q >= 0; q--) if (A['c' + q]) { j = q; break; } }
          delete A['c' + j]; A.vg = j; ui.muda();
        }; r.appendChild(ap); }
      if (!esperaBoca) alvoBox.appendChild(r);
    } else if (pg.tipo === 'pedaco') {
      /* G ou GU, C ou QU (Tulio, 21/12: ele esquece o U). A lacuna vale um pedaço da palavra e tem sempre o mesmo tamanho, para não entregar se é G ou GU.
         Ouvir a palavra é o que decide: GELO soa JE, GUITARRA soa GUI. A regra fica escrita embaixo. */
      const topo = el('div', 'esc-topo'); if (pg.fig) topo.appendChild(el('div', 'figura', pg.fig)); topo.appendChild(ouvirP(pg.palavra)); box.appendChild(topo);
      const plL = el('div', 'palavra pal-letra', esc(pg.palavra.slice(0, pg.ini)) + `<span class="vaga pedaco${A.c ? ' tem' : ''}">${esc(A.c || '')}</span>` + esc(pg.palavra.slice(pg.ini + pg.ok.length)));
      const tam = pg.palavra.length - pg.ok.length + 2; if (tam >= 7) plL.style.setProperty('--k', (6.4 / tam).toFixed(3));
      box.appendChild(plL);
      const r = el('div', 'row letras-op'); pg.op.forEach(v => r.appendChild(card(v, 'c'))); box.appendChild(r);
      box.appendChild(el('div', 'q menor regra-gu', REGRA_GU[pg.regra] || ''));
    } else if (pg.tipo === 'escreve') {
      /* vê a figura, pode ouvir, e escreve no teclado de letras (embaixo) */
      const topo = el('div', 'esc-topo'); topo.append(el('div', 'figura', pg.fig), ouvirP(pg.palavra)); box.appendChild(topo);
      const b = campo('r'); b.classList.add('inicio', 'pal-ans'); box.appendChild(b);
      /* errou no Concluir: a palavra fica e as letras erradas ficam vermelhas, para ele corrigir */
      if (ui && ui.erro && A.r) { const v = String(A.r).toUpperCase(), falta = Math.max(0, pg.palavra.length - v.length); b.innerHTML = [...v].map((ch, k) => `<span${ch !== pg.palavra[k] ? ' class="ruim"' : ''}>${esc(ch)}</span>`).join('') + '<span class="ruim vazio">_</span>'.repeat(falta); }
    } else if (pg.tipo === 'cruzada') {
      /* palavras cruzadas: toca numa palavra (ou na pista), o cursor vai para a primeira letra e cada letra digitada passa para a próxima caixinha */
      const { c: cels, num } = celsCruz(pg), sel = ui ? ui.sel : null, pos = ui ? ui.pos : null, ruins = (ui && ui.ruins) || {};
      const tam = Math.floor(Math.min((560 - (pg.w - 1) * 4) / pg.w, ((retrato ? 690 : 540) - (pg.h - 1) * 4) / pg.h, retrato ? 110 : 100));
      const w = el('div', 'cruz' + (retrato ? ' retrato' : '')), g = el('div', 'cz-grade');
      g.style.gridTemplateColumns = `repeat(${pg.w}, ${tam}px)`; g.style.gridTemplateRows = `repeat(${pg.h}, ${tam}px)`; g.style.fontSize = Math.round(tam * .6) + 'px';
      for (let y = 0; y < pg.h; y++) for (let x = 0; x < pg.w; x++) {
        const key = 'c' + x + '_' + y, cc = cels[key];
        if (!cc) { g.appendChild(el('div', 'cz-vazio')); continue; }
        const v = A[key] || '', minha = sel != null && cc.ws.find(o => o.i === sel);
        const b = el('button', 'cz' + (minha ? ' na-sel' : '') + (minha && minha.k === pos ? ' cursor' : '') + (ruins[key] ? ' ruim' : ''), (cc.num ? `<i>${cc.num}</i>` : '') + esc(v));
        b.type = 'button'; b.dataset.tip = 'Escrever nesta palavra';
        const vermelha = !!ruins[key];
        /* tocar numa palavra: o cursor vai para a primeira letra; numa caixinha vermelha, vai direto nela para corrigir */
        if (ui) b.onclick = () => { const m = cc.ws.find(o => o.i === ui.sel); if (m) ui.pos = m.k; else { const o = cc.ws.find(o2 => o2.k === 0) || cc.ws[0]; ui.sel = o.i; ui.pos = vermelha ? o.k : inicioCruz(pg, o.i, A, ruins); if (!vermelha) falar(fala(pg.pl[o.i].w)); } ui.muda(); };
        g.appendChild(b);
      }
      const pistas = el('div', 'cz-pistas');
      pg.pl.forEach((p, i) => { const ok = [...p.w].some((_, j) => ruins[casaCruz(p, j)]); const b = el('button', 'cz-pista' + (sel === i ? ' sel' : '') + (ok ? ' ruim' : ''), `<b>${num[i]}</b><span class="seta">${p.d ? '↓' : '→'}</span><span class="cz-fig">${p.fig}</span>`); b.type = 'button'; b.dataset.tip = 'Escolher esta palavra (' + p.w.length + ' letras) e ouvir'; if (ui) b.onclick = () => { ui.sel = i; ui.pos = inicioCruz(pg, i, A, ruins); falar(fala(p.w)); ui.muda(); }; pistas.appendChild(b); });
      w.append(g, pistas); box.appendChild(w);
    } else if (pg.tipo === 'achaErro') {
      /* 3 palavras, uma está errada: ele toca na letra errada e escolhe a certa */
      const maior = Math.max(...pg.palavras.map(p => p.w.length)), tam = Math.min(84, Math.floor(((retrato ? 600 : 1000) - (retrato ? 170 : 240)) / maior) - 8);
      const w = el('div', 'acha' + (retrato ? ' retrato' : ''));
      pg.palavras.forEach((p, i) => { const c = el('div', 'acha-pal' + (A.w === i ? ' sel' : '')); c.appendChild(el('div', 'figura', p.fig));
        const L = el('div', 'acha-letras'); L.style.fontSize = Math.round(tam * .78) + 'px';
        [...p.w].forEach((ch, k) => { const m = A.w === i && A.p === k; const b = el('button', 'al' + (m ? ' marcada' : '') + (m && A.c ? ' trocada' : ''), esc(m && A.c ? A.c : ch)); b.type = 'button'; b.style.width = (m && A.c && A.c.length > 1 ? tam * 1.6 : tam) + 'px'; /* GU e QU (21/12): a letra vira um pedaço de 2 */ b.style.height = Math.round(tam * 1.15) + 'px'; b.dataset.tip = 'Esta letra está errada'; if (ui) b.onclick = () => { A.w = i; A.p = k; delete A.c; ui.muda(); }; L.appendChild(b); });
        c.appendChild(L); w.appendChild(c); });
      box.appendChild(w);
      if (A.w != null) { box.appendChild(el('div', 'q menor', pg.pedacos ? 'O que vai no lugar?' : 'Qual é a letra certa?')); const r = el('div', 'row letras-op'); opsAcha(pg, A).forEach(v => r.appendChild(card(v, 'c'))); box.appendChild(r); }
      else box.appendChild(el('div', 'q menor', pg.pedacos ? 'Toque onde está o erro' : 'Toque na letra que está errada'));
    } else if (pg.tipo === 'separa') {
      /* frase toda junta: toca entre as letras (cursor) e aperta ESPAÇO; tocar num espaço e apertar de novo tira */
      const letras = pg.frase.replace(/ /g, '').split(''), w = el('div', 'separa'), sel = ui ? ui.sel : null;
      const nL = letras.length; const nE = Object.keys(A).filter(k => /^g\d/.test(k) && A[k]).length; w.style.fontSize = Math.max(28, Math.min(110, Math.floor((retrato ? 540 : 920) / (nL * .8 + (nL - 1) * .3 + nE * .45)))) + 'px';
      letras.forEach((ch, k) => { w.appendChild(el('span', 'sl', esc(ch))); if (k < letras.length - 1) { const g = el('button', 'gap' + (A['g' + k] ? ' esp' : '') + (sel === k ? ' cursor' : '')); g.type = 'button'; g.dataset.tip = 'Escolher este lugar'; g.setAttribute('aria-label', 'Entre ' + ch + ' e ' + letras[k + 1]); if (ui) g.onclick = () => { ui.sel = k; ui.muda(); }; w.appendChild(g); } });
      box.appendChild(w);
      /* a frase fica sempre numa linha só: se não couber (celular, espaços já postos), a letra diminui até caber */
      requestAnimationFrame(() => { let f = parseFloat(w.style.fontSize) || 80; while (w.scrollWidth > w.clientWidth + 1 && f > 24) { f -= 2; w.style.fontSize = f + 'px'; } });
      const tira = sel != null && A['g' + sel];
      const sp = btn(tira ? 'Tirar espaço' : 'ESPAÇO', () => { if (!ui || ui.sel == null) { const s1 = box.querySelector('.separa'); if (s1) { s1.classList.remove('pisca-gap'); void s1.offsetWidth; s1.classList.add('pisca-gap'); } return; } if (A['g' + ui.sel]) delete A['g' + ui.sel]; else A['g' + ui.sel] = 1; ui.sel = null; ui.muda(); }, 'espaco', tira ? 'Tira o espaço deste lugar' : 'Põe um espaço onde está o cursor');
      box.append(sp, el('div', 'q menor', 'Toque entre as letras e aperte ESPAÇO'));
    }
    if (ro) box.querySelectorAll('button').forEach(b => b.tabIndex = -1);
    return box;
  }

  /* frase como ele separou (g + índice = espaço depois da letra) */
  const separada = (pg, A) => pg.frase.replace(/ /g, '').split('').map((ch, k) => ch + (A['g' + k] ? ' ' : '')).join('').trim();
  /* true = acertou, false = errou, null = sem resposta automática (o adulto avalia) */
  function corrige(pg, A) {
    const tem = Object.keys(A).some(k => A[k] !== '' && A[k] !== 0);
    if (!tem || pg.tipo === 'trace') return null;
    const du = (k, n) => Number(String(A[k + 'D'] || 0) + String(A[k + 'U'] || 0)) === n && A[k + 'U'] != null && A[k + 'U'] !== '';
    if (pg.tipo === 'sum') return pg.itens.every((ns, i) => Number(A['s' + i]) === calc(ns, pg.op));
    if (pg.tipo === 'problem') return Number(A.montou ? A.s0 : A.r) === calc(pg.itens[0], pg.op);
    if (pg.tipo === 'letra') return faltas(pg).every((k, j) => letraEm(pg, A, j) === pg.palavra[k]);
    if (pg.tipo === 'pedaco') return A.c === pg.ok;
    if (pg.tipo === 'escreve') return String(A.r || '').trim().toUpperCase() === pg.palavra;
    if (pg.tipo === 'separa') return separada(pg, A) === pg.frase;
    if (pg.tipo === 'cruzada') return pg.pl.every(p => escritaCruz(p, A) === p.w);
    if (pg.tipo === 'achaErro') return A.w === pg.erro && trocada(pg, A) === pg.certa;
    if (pg.tipo === 'extenso') return Number(A.r) === pg.itens[0];
    if (pg.tipo === 'du') return pg.itens.every((n, i) => du('d' + i, n));
    if (pg.tipo === 'money') return du('m', pg.itens[0]);
    if (pg.tipo === 'dictation') return pg.itens.every((n, i) => du('t' + i, n));
    if (pg.tipo === 'seq') return lacunas(pg).every(j => du('q' + j, pg.itens[0][j]));
    if (pg.tipo === 'choose') return A.c === pg.itens[0].ok;
    if (pg.tipo === 'hear') return pg.itens.every((it, i) => A['h' + i] === it.ok);
    if (pg.tipo === 'link') return pg.itens[0].every(v => A['l' + v] === v);
    if (pg.tipo === 'paint') { let v = 0; for (let i = 0; i < (pg.barras || 4); i++) v += A['b' + i] ? 10 : 0; for (let i = 0; i < 9; i++) v += A['u' + i] ? 1 : 0; return v === pg.itens[0]; }
    return null;
  }

  /* ---------- classificação das questões e dos erros ---------- */
  const TIPOS = { sum: 'Somas', problem: 'Problemas', du: 'Contar e escrever (D/U)', paint: 'Montar o número (pintar)', choose: 'Escolher o certo', hear: 'Ouvir e tocar', link: 'Ligar', money: 'Dinheiro', dictation: 'Ditado (ouvir e escrever)', seq: 'Completar a sequência', extenso: 'Ler por extenso e escrever', trace: 'Traçado', letra: 'Completar a letra', escreve: 'Escrever pela figura', separa: 'Separar as palavras', cruzada: 'Palavras cruzadas', achaErro: 'Achar e corrigir o erro', pedaco: 'G ou GU, C ou QU' };
  const tipoDe = pg => pg.tipo === 'sum' && pg.op === '−' ? 'Subtração' : pg.porNome ? 'Como se fala o número' : pg.tipo === 'sum' ? 'Somas · ' + pg.t.replace(/^Somar ?/, '').replace(/^./, c => c.toUpperCase()).replace(/^$/, 'Simples') : TIPOS[pg.tipo] || pg.tipo;
  const precisaLapis = pg => pg.tipo === 'trace';
  const precisaAdulto = pg => pg.tipo === 'trace';
  const inverte = n => Number(String(n).split('').reverse().join(''));
  /* resposta com desenho invertido: o código interno é algarismo + 'e' ('2e'); para o adulto aparece "2 (desenho invertido)" (pedido do Tulio, 19/12) */
  const nomeV = v => { const t = String(v == null ? '' : v); if (!/^(\de?)+$/.test(t) || !/e/.test(t)) return t;
    const gs = [...t.matchAll(/(\d)(e?)/g)], inv = gs.filter(g => g[2]).map(g => g[1]), num = gs.map(g => g[1]).join('');
    return num.length === 1 ? num + ' (desenho invertido)' : `${num} (${inv.join(' e ')} com desenho invertido)`; };
  /* o que a troca revela: os nomes vêm dos próprios dados */
  /* Montar a conta (Tulio, 19/12): diz o que ele errou, comparando a conta montada com a certa (sinal, número, ordem). */
  const contaCerta = pg => pg && pg.itens && pg.itens[0] ? pg.itens[0].join(' ' + (pg.op || '+') + ' ') : '';
  function erroConta(pg, v) {
    if (!pg || !pg.itens || !pg.itens[0]) return { k: 'Montou a conta errada (problema)', d: '' };
    const certo = pg.itens[0].map(Number), opC = pg.op || '+';
    const tk = String(v || '').trim().split(/\s+/), op = tk[1] || '?', feito = tk.filter((_, j) => j % 2 === 0).map(x => x === '?' ? NaN : Number(x));
    const resto = certo.slice(), sobra = []; feito.forEach(n => { const j = resto.indexOf(n); if (j >= 0) resto.splice(j, 1); else sobra.push(n); });
    const mesmosNums = !resto.length && !sobra.length, opErr = op !== opC;
    const nums = resto.length === 1 && sobra.length === 1 ? `${isNaN(sobra[0]) ? 'deixou em branco' : sobra[0]} no lugar de ${resto[0]}` : `${feito.map(n => isNaN(n) ? '?' : n).join(' e ')} no lugar de ${certo.join(' e ')}`;
    if (op === '?' && mesmosNums) return { k: 'Montar a conta: não escolheu a operação', d: `os números estavam certos; a conta era ${opC}` };
    if (opErr && mesmosNums) return { k: 'Montar a conta: errou o sinal da operação', d: `usou ${op} no lugar de ${opC}` };
    if (!opErr && mesmosNums) return { k: 'Montar a conta: inverteu a ordem dos números', d: opC === '−' ? 'na subtração o maior vai em cima' : 'trocou a ordem' };
    const kNum = resto.length > 1 ? 'errou os números' : 'errou um número';
    if (!opErr) return { k: 'Montar a conta: ' + kNum, d: nums };
    return { k: 'Montar a conta: errou o sinal e o número', d: `${op === '?' ? 'não escolheu a operação (era ' + opC + ')' : `usou ${op} no lugar de ${opC}`}; ${nums}` };
  }
  function padrao(e, v, pg) {
    if (typeof v === 'string' && /\de/.test(v)) return 'Escolheu o número com desenho invertido';
    if (e === 'montar a conta') return erroConta(pg, v).k;
    if (v === 'outra palavra') return 'Não achou a palavra errada';
    if (v === 'invertido') return 'Traçado: fez o número invertido (espelhado)';
    if (v === 'muito diferente') return 'Traçado: ficou muito diferente';
    if (typeof e === 'string' && /^[A-ZÀ-Ú ]+$/.test(e)) { /* Português: diz qual letra ele trocou */
      if (/ /.test(e)) return 'Separou as palavras errado';
      const w = String(v || '').toUpperCase(); if (!w) return 'Deixou em branco';
      if (w.length === e.length) { const k = [...e].findIndex((c, j) => c !== w[j]); if (k >= 0) return 'Trocou ' + e[k] + ' por ' + w[k]; }
      return 'Escreveu a palavra diferente';
    }
    if (typeof e !== 'number') return String(e).startsWith('traço') ? (v === 'saiu da linha' ? 'Traçado: saiu da faixa' : 'Traçado: fez ao contrário') : 'Outro';
    const n = Number(v); if (v === '' || v == null || isNaN(n)) return 'Deixou em branco';
    if (e >= 10 && e < 100 && e % 11 && n === inverte(e)) return 'Inverteu a ordem (ex.: 12 → 21)';
    if ([12, 20, 21].includes(e) && [12, 20, 21].includes(n)) return 'Confundiu 12, 20 e 21';
    if (e > 10 && e < 100 && e % 10 && String(n) === String(e - e % 10) + (e % 10)) return 'Escreveu como se fala (ex.: 19 → 109)';
    if (e > 12 && e < 20 && n === (e % 10) * 10) return 'Trocou -ze por -enta (ex.: 13 → 30)';
    if (e >= 30 && e < 100 && e % 10 === 0 && n === 10 + e / 10) return 'Trocou -enta por -ze (ex.: 30 → 13)';
    if (e >= 10 && n >= 10 && n < 100 && e < 100) { if (e % 10 === n % 10) return 'Errou a dezena'; if (Math.floor(e / 10) === Math.floor(n / 10)) return 'Errou a unidade'; }
    if (e < 10 && n < 10) { const par = [e, n].sort().join(''); return par === '69' ? 'Trocou 6 e 9 (espelhado)' : par === '25' ? 'Trocou 2 e 5 (espelhado)' : 'Trocou o número'; }
    if (Math.abs(e - n) === 10) return 'Errou 10 (vai um / dezena)';
    if (Math.abs(e - n) === 1) return 'Errou por 1';
    if (e > 10 && e < 100 && n % 10 === 0 && n > e && n - e < 10) return 'Pulou para a dezena seguinte (ex.: 21 → 30)';
    if (e > 12 && e < 20 && n >= 30 && n < 100 && n % 10 === 0) return 'Trocou -ze por -enta com outro número (ex.: 17 → 30)';
    return 'Outro';
  }
  /* resultado de uma questão numa sessão: ok | no | meio | pend | '' (não feita) */
  /* Pedido do Tulio (13/12): nas somas feitas antes dos campos por casa, a resposta escrita ao contrário conta como acerto */
  const CORTE_INV = Date.parse('2026-12-13T18:34:00Z');
  const invertidaOk = (pg, s, v) => pg.tipo === 'sum' && s && s.inicio < CORTE_INV && String(v || '').length > 1 && inverte(String(v).trim()) === resposta(pg);
  function resultado(pg, p, s) {
    if (!pg || !p) return '';
    if (p.m) return p.m;
    if (precisaAdulto(pg)) return (p.d && p.d.length) || p.ok ? 'pend' : '';
    if (s && pg.tipo === 'sum' && s.inicio < CORTE_INV) { const er = (p.erros || []).filter(e => !invertidaOk(pg, s, e.v)); if (er.length) return 'no'; if (p.ok || invertidaOk(pg, s, p.a.s0)) return 'ok'; }
    if (p.erros && p.erros.length) return 'no';
    if (p.ok) return 'ok';
    const r = corrige(pg, p.a); return r === true ? 'ok' : r === false ? 'no' : '';
  }
  const ROT = { ok: 'Acertou', no: 'Errou', meio: 'Em parte', pend: 'Aguardando sua avaliação', '': 'Não feita' };
  const conta = (s, t, f) => { const c = { ok: 0, no: 0, meio: 0, pend: 0, '': 0 }; s.pg.forEach((p, i) => { if (!f || f(t.paginas[i], s)) c[resultado(t.paginas[i], p, s)]++; }); return c; };

  /* ---------- telas ---------- */
  let S = null, limpa = () => {};
  let emInicio = false;
  function tela(node) { emInicio = false; try { dica.classList.remove('on'); } catch (e) {} document.body.classList.remove('adt', 'fundo-inicio'); document.querySelectorAll('.bola-espacial,.fag,.saldo.fixo,.moeda-voa,.termo-box,.termo-fundo,.lj-ganhou,.lj-escolhe').forEach(x => x.remove()); document.body.classList.remove('com-saldo'); mostraSug(); limpa(); limpa = () => {}; app.innerHTML = ''; app.appendChild(node);
    if (!node.querySelector('.topo-volta')) { const v = [...node.querySelectorAll('button')].find(b => /^←\s+\S/.test(b.textContent.trim())); if (v) node.prepend(topoVolta(() => v.click())); } }
  /* botão voltar fixo no topo (álbum e área do adulto): não precisa rolar até o fim */
  /* voltar no topo (Tulio, 20/12): bolinha igual à do chevron, apontando para a esquerda; toda página com "← Voltar" ganha uma */
  const topoVolta = fn => { const b = btn(`<span class="chev-esq" aria-hidden="true">${CHEV}</span>`, fn, 'icon topo-volta', 'Voltar'); b.setAttribute('aria-label', 'Voltar'); return b; };
  const paginaAdt = (...x) => { const w = pagina(...x); document.body.classList.add('adt'); return w; };
  function pagina(...x) { const s = el('div', 'scroll'), w = el('div', 'wrap'); w.append(...x.filter(Boolean)); s.appendChild(w); tela(s); return w; }
  function segura(label, fn) {
    const b = btn(label, null, '', 'Segure por 1 segundo para abrir'); let t;
    b.onpointerdown = () => t = setTimeout(fn, 1000);
    b.onpointerup = b.onpointerleave = b.onpointercancel = () => clearTimeout(t);
    b.oncontextmenu = e => e.preventDefault(); return b;
  }
  /* ---------- Corre do Monstro (Tulio, 26/12): sempre no fim da Tarefa do mês, ou separado na tela inicial uma vez por dia ----------
     O jogo (joguinho/) abre por cima do app e avisa cada corrida terminada. Uma vez = até vencer, no máximo 3 corridas; valem as estrelas da melhor.
     Estrelas (Tulio, 26/12): até a primeira vitória do dia vale tudo; depois dela, só 1 por acerto nas pontes (o jogo abre com pontes=1).
     Cada corrida vira um registro comum em aulas_sessoes (s.jogo = 'dia' | 'mes'): as contas e as letras entram nos relatórios, no plano da semana
     e na nota das tarefas (pg.vai = tarefa do assunto), como o Tulio pediu. Não conta como dia de tarefinha. */
  const JOGO_LIVRE = ['2026-12-26']; // dias em que o Tulio liberou o jogo na tela inicial sem o limite de uma vez (as estrelas seguem a regra normal)
  const jogoLivre = () => JOGO_LIVRE.includes(diaDe(Date.now()));
  const jogouHoje = () => { const h = diaDe(Date.now()); return !jogoLivre() && sessoes.concat(outros).some(s => s && s.jogo === 'dia' && !s.apagada && diaDe(s.inicio) === h); };
  const venceuHoje = () => { const h = diaDe(Date.now()); return sessoes.concat(outros).some(s => s && s.jogo && s.venceu && !s.apagada && diaDe(s.inicio) === h); };
  /* questão do jogo no formato das questões do app (os mesmos nomes do banco, para cair no mesmo tipo do relatório) */
  function pgJogo(q) {
    if (q.kind === 'pt') { const td = q.opts.includes('T'); return { t: 'Complete com a letra que falta', tipo: 'letra', palavra: q.word.replace('_', q.res), falta: q.word.indexOf('_'), op: [...q.opts], fig: q.emoji, vai: td ? 'ptd' : q.opts === 'EI' ? 'pei' : q.opts === 'MN' ? 'pmn' : 'pbp', ...(td ? {} : { hab: q.opts === 'EI' ? 'E ou I no fim' : q.opts === 'MN' ? 'M no fim' : 'B e P' }) }; }
    const g = q.a > 9 || q.b > 9; if (q.op !== '+') return { t: g ? 'Subtrair 2 algarismos' : 'Subtrair', tipo: 'sum', op: '−', itens: [[q.a, q.b]], vai: 's1' };
    const reserva = q.a % 10 + q.b % 10 > 9; return { t: reserva ? (g ? '2 algarismos com reserva' : 'Somar com reserva') : g ? 'Somar 2 algarismos' : 'Somar', tipo: 'sum', itens: [[q.a, q.b]], vai: reserva ? 'm1r' : 'm1s' };
  }
  /* prêmios do jogo (Tulio, 26/12): a figurinha de cada monstro que ele vence, uma rara na primeira vez que vence cada mundo,
     e o Rafa campeão quando tiver as de todos os monstros. Saem dos registros, então nada se perde se o app fechar no meio. */
  const MUNDOS_JOGO = ['rua', 'med', 'esp', 'sel', 'campo'], CAMPEAO = 'corre-campeao';
  const jogosReais = () => sessoes.concat(outros).filter(s => s && s.jogo && s.venceu && !s.apagada && !s.teste);
  const mundosVencidos = () => { const v = new Set(jogosReais().flatMap(s => s.mundos || [])); return MUNDOS_JOGO.filter(m => v.has(m)); };
  const monstrosDoAlbum = () => { const l = []; for (let i = 0; i < MASCOTES.total; i++) if (/^monstro-/.test(MASCOTES.id(i))) l.push(MASCOTES.id(i)); return l; };
  const monstrosVencidos = () => { const v = new Set(jogosReais().map(s => 'monstro-' + (s.monstro || 'folhao'))); return monstrosDoAlbum().filter(id => v.has(id) || figs().tem.includes(id)); };
  /* cada monstro tem 3 figurinhas (Tulio, 26/12): andando na 1ª vitória, fugindo na 2ª e derrotado na 3ª. As duas últimas não contam para o Rafa campeão. */
  const vitoriasDe = m => Math.max(jogosReais().filter(s => (s.monstro || 'folhao') === m).length, ['monstro-', 'fugindo-', 'derrotado-'].reduce((n, p, i) => figs().tem.includes(p + m) ? i + 1 : n, 0));
  /* fila do jogo (Tulio, 26/12): os já vencidos não voltam até completar; quem ganhou dele vai para o fim da fila, na ordem da última derrota.
     Vencidos todos uma vez, começa a volta das figurinhas fugindo, e depois a das derrotado. */
  const filaJogo = () => {
    const todos = monstrosDoAlbum().map(id => id.slice(8)), n = {}, ult = {}, perd = {}; todos.forEach(m => n[m] = vitoriasDe(m));
    const volta = [1, 2, 3].find(k => todos.some(m => n[m] < k)) || 1, v = todos.filter(m => n[m] >= volta);
    jogosReais().forEach(s => { const m = s.monstro || 'folhao'; ult[m] = Math.max(ult[m] || 0, s.fim || s.inicio || 0); });
    sessoes.concat(outros).forEach(s => { const q = s && (s.fim || s.inicio || 0); if (s && s.jogo && !s.venceu && !s.apagada && !s.teste && s.monstro && !v.includes(s.monstro) && q > (ult[s.monstro] || 0)) perd[s.monstro] = Math.max(perd[s.monstro] || 0, q); });
    return '&mons=' + v.join(',') + '&perd=' + Object.keys(perd).sort((a, b) => perd[a] - perd[b]).join(',');
  };
  const artigoMon = id => /martelao$/.test(id) ? 'a' : 'o'; // a Amy Monstro é a única monstra
  function proximoPremioJogo() {
    if (!MASCOTES.pronto || !lojaPronta() || sand || soTeste) return null; const a = figs(), tem = a.tem, rr = a.raras || [];
    const m = monstrosVencidos().find(id => !tem.includes(id)); if (m) return { k: MASCOTES.idx(m), tit: 'Você venceu ' + artigoMon(m) + ' ' + MASCOTES.nome(MASCOTES.idx(m)) + '!' };
    const todos = monstrosDoAlbum(); if (todos.length && todos.every(id => tem.includes(id)) && MASCOTES.idx(CAMPEAO) >= 0 && !tem.includes(CAMPEAO)) return { k: MASCOTES.idx(CAMPEAO), tit: 'Você venceu todos os monstros!' };
    for (const [p, k] of [['fugindo-', 2], ['derrotado-', 3]]) { const x = todos.map(id => id.slice(8)).find(m => vitoriasDe(m) >= k && MASCOTES.idx(p + m) >= 0 && !tem.includes(p + m)); if (x) return { k: MASCOTES.idx(p + x), tit: `Você venceu ${artigoMon(x)} ${MASCOTES.nome(MASCOTES.idx('monstro-' + x))} de novo!` }; }
    const w = mundosVencidos().find(x => !rr.some(r => r.mundo === x)); if (!w) return null;
    /* a rara de cada mundo novo é de um monstro que ele já tem, e fica no álbum do Corre do Monstro (escolha nossa, 26/12) */
    const n = MUNDOS_JOGO.indexOf(w), t = ['holo', 'ouro', 'prata', 'holo', 'ouro'][n] || 'holo', l = posicoes(tem).filter(i => /^monstro-/.test(MASCOTES.id(i)) && !rr.some(r => r.id === MASCOTES.id(i) && r.t === t));
    if (!l.length) return null; return { k: l[hashN(n + 7) % l.length], rara: t, mundo: w, tit: 'Você venceu um mundo novo!' };
  }
  /* internet lenta: a lista de figurinhas chegou depois da tela inicial; desenha de novo para o álbum e o prêmio do jogo aparecerem */
  addEventListener('figurinhas', () => { if (emInicio && !document.querySelector('.pacote,.jogo-tela')) inicio(); });
  function premiosJogo(depois) { const p = proximoPremioJogo(); if (!p) return depois(); pacote(p.k, () => premiosJogo(depois), p); }
  function guardaJogo(modo, inicio, d, melhor) { /* d.n = estrelas da corrida; d.log = questões respondidas */
    const log = (Array.isArray(d.log) ? d.log : []).filter(l => l && l.q && (l.ok || l.wrong.length)); if (!log.length) return melhor;
    const n = Math.max(0, Math.min(99, Number(d.n) || 0)), paginas = log.map(l => pgJogo(l.q));
    const pg = log.map((l, i) => { const p = paginas[i], num = p.tipo === 'sum', x = { a: !l.ok ? {} : num ? { s0: String(l.q.res) } : { c: l.q.res }, d: [], s: Math.round(l.time || 0) }; if (l.ok) x.ok = 1; x.feito = 1;
      if (l.wrong.length) x.erros = l.wrong.map(v => ({ e: num ? l.q.res : p.palavra, v: num ? String(v) : l.q.word.replace('_', v), t: Date.now() })); return x; });
    /* a estrela de cada acerto já conta sozinha no registro: extras acerta a diferença para o total que ele viu no jogo (só o que passou da melhor corrida anterior) */
    const s = { id: uid(), tarefa: 'corre', nome: 'Corre do Monstro', grupo: '', sub: '', jogo: modo, venceu: d.venceu ? 1 : undefined, monstro: /^\w{1,20}$/.test(d.monstro) ? d.monstro : undefined, mundos: d.venceu && Array.isArray(d.mundos) && d.mundos.length ? d.mundos.filter(m => MUNDOS_JOGO.includes(m)) : undefined, paginas, pg, modo: 'aula', quem: 'rafael', inicio, at: log.length, fim: Date.now(), extras: Math.max(0, n - melhor) - pg.filter(p => p.ok).length, nota: '', notaD: [] };
    sessoes.push(s); salvar(s); return Math.max(melhor, n);
  }
  function abreJogo(modo, depois) { /* modo: 'dia' | 'mes' | 'teste' (teste do adulto: não conta nada) */
    if (soTeste) modo = 'teste'; try { speechSynthesis.cancel(); } catch (e) {}
    const w = el('div', 'jogo-tela'), f = el('iframe'); let jogou = false, melhor = 0, t0 = Date.now();
    f.src = 'joguinho/index.html?app=1' + (venceuHoje() ? '&pontes=1' : '') + (modo === 'teste' ? '' : '&venc=' + mundosVencidos().join(',') + filaJogo()); f.title = 'Corre do Monstro'; f.allow = 'autoplay'; f.onload = () => { try { f.contentWindow.focus(); } catch (e) {} };
    const ouve = e => {
      if (e.source !== f.contentWindow || e.origin !== location.origin || !e.data) return;
if (e.data.corre === 'corrida') { jogou = true; if (modo !== 'teste') melhor = guardaJogo(modo, t0, e.data, melhor); t0 = Date.now(); }
      if (e.data.corre === 'sair') { removeEventListener('message', ouve); w.remove(); document.documentElement.classList.remove('com-jogo'); if (modo === 'teste') depois(jogou); else premiosJogo(() => depois(jogou)); }
    };
    addEventListener('message', ouve); w.appendChild(f); document.body.appendChild(w); document.documentElement.classList.add('com-jogo');
  }
  const IC_JOGO = '<img class="ic-loja" src="loja/icones/monstro.webp" alt="" draggable="false">';
  function botaoJogo() {
    const ja = jogouHoje(), b = btn(`${IC_JOGO}Corre do Monstro<small>${ja ? 'Você já jogou hoje. Amanhã tem mais!' : jogoLivre() ? 'Liberado hoje!' : 'Uma vez por dia'}</small>`, () => {
      if (jogouHoje()) { inicio(); return falar('Você já jogou hoje. Amanhã tem mais! No fim da Tarefa do mês você também joga.'); }
      abreJogo('dia', inicio);
    }, 'big jogo-btn com-ic px' + (ja ? ' ja' : ''), ja ? 'Abre de novo amanhã, ou no fim da Tarefa do mês' : 'Jogar Corre do Monstro');
    return junta(el('div', 'menu-jogo'), b);
  }
  function inicio() {
    S = null;
    garanteLoja(); const n = saldo();
    /* botões do menu em pixel retrô (Tulio, 17/12): grade (lista no celular, 2x2 no computador) */
    /* missão da semana e sequência de dias (Tulio, 19/12) */
    const mi = missaoSemana(), sq = seqInfo();
    let destaque = null;
    if (!mi) destaque = el('button', 'missao-sem px desligada', `<span class="ms-etq">⭐ Missão da semana${tiraMedalhas('ms-medalhas')}</span>${medidorMissao(null)}<span class="ms-l"><img src="loja/icones/ingresso.webp" alt="" draggable="false"><span class="ms-t"><b>Ainda não tem missão</b><small>Quando tiver, aparece aqui.</small></span></span>`);
    else destaque = el('button', 'missao-sem px' + (mi.falta ? '' : ' cumprida'), `<span class="ms-etq">⭐ Missão da semana${tiraMedalhas('ms-medalhas')}</span>${medidorMissao(mi)}<span class="ms-l"><img src="${mi.ic}" alt="" draggable="false"><span class="ms-t"><b>Filme do fim de semana: ${esc(mi.nome)}</b><small>${mi.falta ? 'Estrelas ganhas nesta semana, sem gastar nenhuma.' : 'Missão cumprida! O filme está liberado para o fim de semana!'}</small></span></span>`);
    destaque.type = 'button'; destaque.onclick = () => telaMissao(inicio); destaque.dataset.tip = 'Abrir a missão da semana'; destaque.setAttribute('aria-label', mi ? `Missão da semana: filme ${mi.nome}` : 'Missão da semana: ainda não tem missão');
    const seqEl = sq.seguidos ? el('div', 'seq-dias px', `🔥 ${sq.seguidos} ${sq.seguidos === 1 ? 'dia' : 'dias seguidos'} com tarefinha${sq.seguidos % 3 ? ` · ${3 - sq.seguidos % 3 === 1 ? 'amanhã' : 'em ' + (3 - sq.seguidos % 3) + ' dias'} ganha +${BONUS_SEQ} estrelas!` : sq.feitoHoje ? ` · ganhou +${BONUS_SEQ} estrelas!` : ''}`) : null;
    try { const KB = 'aulas.bonusVisto', ult = sq.ganhos[sq.ganhos.length - 1]; if (ult && ult === diaDe(Date.now()) && localStorage.getItem(KB) !== ult) { localStorage.setItem(KB, ult); setTimeout(() => avisoDiscreto(`🔥 3 dias seguidos! Você ganhou +${BONUS_SEQ} estrelas de bônus!`), 800); } } catch (e) {}
    /* mochila de itens (Tulio, 19/12): o que ele comprou ou ganhou e ainda não usou */
    const moch = naMochila(), mochEl = el('button', 'mochila-btn px' + (moch.length ? '' : ' vazia'), `<img class="mo-ic" src="loja/icones/mochila.webp" alt="" draggable="false"><span class="mo-t"><b>Meus itens${moch.length ? ` <span class="selo">${moch.length}</span>` : ''}</b><small>${moch.length ? 'Toque para ver e usar' : 'O que você comprar fica guardado aqui'}</small></span><span class="mo-mini">${moch.slice(-4).map(x => icPremio(x) ? `<img src="${esc(icPremio(x))}" alt="" draggable="false">` : '').join('')}</span>`);
    mochEl.type = 'button'; mochEl.onclick = () => mochila(inicio); mochEl.dataset.tip = 'Ver os itens que você ganhou e ainda não usou'; mochEl.setAttribute('aria-label', moch.length ? `Meus itens: ${moch.length}` : 'Meus itens: vazia');
    /* Tarefa do mês na página principal (Tulio, 20/12), com as notas da semana, do mês e de sempre */
    let mesEl = null; const TM = window.TAREFA_MES;
    if (TM) { const ab = abertaDe(TM.id), N = notasDe(TM), det = detalheNota(N, 'Conta as questões do banco do mês, feitas aqui e nas tarefas de cada matéria.');
      const b = btn(`<img class="ic-loja" src="loja/icones/estrela.webp" alt="" draggable="false">Tarefa do mês<small>${ab ? 'Continuar da questão ' + (ab.at + 1) : 'Matemática, Português ou tudo · 10, 20 ou 30 questões'}</small>`, () => ab ? (S = ab, aula()) : preparar(TM), 'big mes-btn com-ic px', 'Questões do mês, em cima do que ele mais erra');
      const nb = btn(`<span class="n3">${[['Semana', N.semana], ['Mês', N.mes], ['Sempre', N.sempre]].map(([r, x]) => `<span class="${corNota(x.nota)}"><small>${r}</small><b>${fmtNota(x.nota)}</b></span>`).join('')}</span><span class="chev" aria-hidden="true">${CHEV}</span>`, null, 'notas3', 'Ver o gráfico da evolução da nota');
      cfg.notasAb = cfg.notasAb || {}; const abre = on => { det.hidden = !on; nb.classList.toggle('aberta', on); nb.setAttribute('aria-expanded', on); };
      abre(!!cfg.notasAb.mes); nb.onclick = () => { const on = det.hidden; abre(on); cfg.notasAb.mes = on; salvaCfg(); };
      mesEl = junta(el('div', 'menu-mes'), b, nb, det); }
    pagina(window.rafaRig && cfg.verRafa ? junta(el('div', 'topo-rafa'), el('h1', '', 'Aulinhas'), (() => { const r = rafaRig(200); r.dataset.ok = 1; r.title = 'Toque no Rafa'; return junta(el('div', 'rafa-busto'), r); })()) : el('h1', '', 'Aulinhas'), user ? el('div', 'conta-quem', '👤 ' + esc(nomeUser())) : null, seqEl, mesEl, junta(el('div', 'menu-grade'), ...MATERIAS.map((m, i) => { const ic = icMateria(m); return btn((ic ? icMenu(ic) : '') + m.nome.charAt(0) + m.nome.slice(1).toLowerCase(), () => materia(m), 'big c' + i + (ic ? ' com-ic px' : '')); }),
      btn(`${icMenu('album')}${livrosAbertos() ? 'Meus álbuns' : 'Meu álbum'}${paraColar().length + paraAbrir() ? ' <span class="selo">' + (paraColar().length + paraAbrir()) + ' nova' + (paraColar().length + paraAbrir() > 1 ? 's' : '') + '</span>' : ''}<small>${livrosAbertos() ? `${coladas().length} figurinhas coladas` : `${coladas().length} de ${totalLivro(0)} figurinhas`}</small>`, () => livrosAbertos() ? estante() : album(), 'big estrelas com-ic px'),
      btn(`${IC_LOJA}Mercadinho<small>${n >= PRECO1 ? 'Dá para comprar um pacotinho!' : `${faltamE(PRECO1 - n)} para um pacotinho`}</small>`, () => loja(), 'big loja-btn com-ic px', 'Comprar pacotinhos de figurinha com as estrelas')),
      botaoJogo(),
      /* missão e mochila depois das aulas (Tulio, 20/12): não podem chamar mais atenção que as aulas */
      junta(el('div', 'menu-extras'), destaque, mochEl),
      /* Área do adulto e Modo calmo ficam embaixo, separados do resto (Tulio, 17/12) */
      junta(el('div', 'menu-baixo px'), segura(icMenu('adulto', 'ic-pq') + 'Área do adulto (segure)', adulto),
        /* o botão do Modo calmo saiu da tela inicial (Tulio, 20/12); só aparece se o modo estiver ligado, para dar para desligar */
        ...(cfg.calmo ? [btn(icMenu('calmo', 'ic-pq') + 'Modo calmo: ligado', () => { cfg.calmo = false; salvaCfg(); inicio(); }, 'on', 'Desligar o modo calmo')] : [])));
    poeSaldo(); emInicio = true; document.body.classList.add('fundo-inicio'); /* degradê roxo magenta em cima, laranja embaixo (Tulio, 20/12) */
    /* missão cumprida (Tulio, 19/12): uma vez por semana, festa do comandante e o ingresso vai para a mochila */
    const idM = 'missao-' + iniSemana();
    if (mi && !mi.falta && lojaPronta() && !sand && !(figs().premios || []).some(p => p.id === idM)) {
      const a = figs(); a.premios = (a.premios || []).concat({ id: idM, item: 'missao', nome: 'Filme do fim de semana: ' + mi.nome, ic: 'loja/icones/ingresso.webp', preco: 0, missao: 1, em: Date.now(), conta: nomeUser() }); salvaAlb();
      setTimeout(() => festaMissao(mi, () => inicio()), 500);
    } else if (proximoPremioJogo()) setTimeout(() => { if (emInicio && !document.querySelector('.pacote,.jogo-tela') && proximoPremioJogo()) premiosJogo(() => inicio()); }, 700); /* prêmio do jogo que ficou para trás */
  }
  function festaMissao(mi, depois) {
    const km = missoesFeitas() - 1; /* a medalha desta missão (o ingresso já foi registrado antes da festa) */
    const calmo = cfg.calmo || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    const w = el('div', 'festa-missao' + (calmo ? ' calmo' : ''), `<div class="fm-luz"></div>${calmo ? '' : '<div class="fm-fogos">' + Array.from({ length: 6 }, (_, k) => `<i style="--x:${10 + k * 15}%;--y:${12 + (k % 3) * 14}%;--d:${(k * .45).toFixed(2)}s;--c:${['#FFD23F', '#8FDC8F', '#F59BD6', '#8FC7FF', '#FFB86B', '#C9A7FF'][k]}"></i>`).join('') + '</div>'}<img class="fm-robo" src="loja/comandante/comemorando.webp" alt="Comandante comemorando" draggable="false"><div class="fm-ganhos"><div class="fm-premio"><img src="loja/icones/ingresso.webp" alt="" draggable="false"><b>${esc(mi.nome)}</b></div>${km >= 0 ? `<div class="fm-medalha"><img src="${medalhaSrc(km)}" alt="" draggable="false"><b>Nova medalha!</b><small>${esc(MEDALHAS[Math.min(km, MEDALHAS.length - 1)])}</small></div>` : ''}</div><div class="fm-txt">Missão cumprida!</div>`);
    document.body.appendChild(w);
    const robo = w.querySelector('.fm-robo'); let pose2 = false;
    const anima = calmo ? null : setInterval(() => { if (!robo.isConnected) return clearInterval(anima); pose2 = !pose2; robo.src = 'loja/comandante/' + (pose2 ? 'pulando' : 'comemorando') + '.webp'; }, 420);
    if (!calmo) { confetes(4500, 140); setTimeout(() => explosaoDe(w.querySelector('.fm-premio img')), 700); setTimeout(() => explosaoDe(w.querySelector('.fm-premio img')), 1600); }
    somEspecial('holo');
    let foi = false;
    const vaiMochila = () => {
      if (foi) return; foi = true; clearInterval(anima);
      const pr = w.querySelector('.fm-premio'), alvo = document.querySelector('.mochila-btn .mo-ic');
      if (alvo && !calmo) { const a = pr.getBoundingClientRect(), b = alvo.getBoundingClientRect(); pr.style.transition = 'transform .9s cubic-bezier(.5,0,.6,1), opacity .9s'; pr.style.transform = `translate(${b.left + b.width / 2 - (a.left + a.width / 2)}px, ${b.top + b.height / 2 - (a.top + a.height / 2)}px) scale(.18)`; pr.style.opacity = '.4'; }
      w.classList.add('sai');
      setTimeout(() => { w.remove(); const mb = document.querySelector('.mochila-btn'); if (mb) { mb.classList.add('recebe'); setTimeout(() => mb.classList.remove('recebe'), 900); } depois && depois(); }, calmo ? 300 : 1000);
    };
    w.onclick = vaiMochila;
    const t0 = Date.now(); /* a festa dura pelo menos uns 5 s, mesmo se a voz acabar antes */
    falar(`Missão cumprida, Rafa! O filme ${mi.nome} é seu! Guardei o ingresso na sua mochila!${km >= 0 ? ` E você ganhou uma nova medalha: ${MEDALHAS[Math.min(km, MEDALHAS.length - 1)]}!` : ''}`, () => setTimeout(vaiMochila, Math.max(700, 5200 - (Date.now() - t0))));
    setTimeout(vaiMochila, 9000); /* segurança */
  }
  /* mochila: lista do que ainda não usou */
  function mochila(voltar) {
    const lst = naMochila().slice().reverse(), quando = t => t ? new Date(t).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' }) : '';
    const corpo = el('div', 'mochila-lista');
    if (!lst.length) corpo.appendChild(el('div', 'q menor', 'Sua mochila está vazia. O que você comprar no Mercadinho fica guardado aqui até você usar.'));
    lst.forEach(p => { const ic = icPremio(p), c = el('div', 'mo-item', `${ic ? `<img src="${esc(ic)}" alt="" draggable="false">` : '<span class="lj-emoji">🎁</span>'}<div class="mo-item-t"><b>${esc(p.nome)}</b><small>${p.missao ? 'Prêmio da missão da semana' : 'Comprado'}${p.em ? ' em ' + quando(p.em) : ''}</small></div>`); c.appendChild(btn('Usar', () => telaUsar(p, () => mochila(voltar)), 'pri', 'Mostrar para um adulto e usar agora')); corpo.appendChild(c); });
    pagina(topoVolta(voltar), el('h1', '', '<img class="h1-ic" src="loja/icones/mochila.webp" alt=""> Meus itens'), corpo, btn('← Voltar', voltar, 'big'));
    poeSaldo();
  }
  /* Escutar música (Tulio, 26/12): ele escolhe uma das músicas de musicas.js e o link abre o Spotify (aplicativo no celular, site no computador).
     Só conta como usado quando ele toca numa música. Sem links em musicas.js, continua a tela do adulto. */
  const musicas = () => (window.MUSICAS || []).filter(m => m && m.nome && /^https:\/\/(open\.spotify\.com|spotify\.link)\/./.test(m.link || ''));
  const ehMusica = p => (p.item || p.id) === 'musica' && musicas().length > 0;
  function telaMusica(p, voltar, semFala) {
    const link = (m, cls, html) => { const a = el('a', cls, html); a.href = m.link; a.target = '_blank'; a.rel = 'noopener'; a.draggable = false; return a; };
    const figura = (m, cls) => `<span class="mus-emoji${cls || ''}" aria-hidden="true">${esc(m.emoji || '🎵')}</span>`;
    /* a capa do disco vem do Spotify e só troca o emoji depois de carregar; se falhar, fica o emoji */
    const poeCapa = (m, onde) => { if (!/^https:\/\//.test(m.capa || '')) return; const im = new Image(); im.alt = ''; im.draggable = false; im.referrerPolicy = 'no-referrer'; im.onload = () => { const s = onde.querySelector('.mus-emoji'); if (s) { s.classList.add('capa'); s.replaceChildren(im); } }; im.src = m.capa; };
    const cara = m => `${figura(m)}<b>${esc(m.nome)}</b>`;
    const lista = el('div', 'mus-lista');
    musicas().forEach(m => {
      const a = link(m, 'mus-item', cara(m)); a.dataset.tip = 'Abrir esta música no Spotify'; poeCapa(m, a);
      a.addEventListener('click', e => {
        if (usadoEm(p)) return e.preventDefault(); /* toque repetido: vale só a primeira música */
        const f = figs(); f.usados = (f.usados || []).concat({ id: p.id, em: Date.now(), por: nomeUser(), musica: m.nome }); salvaAlb();
        a.classList.add('foi'); setTimeout(() => escolhida(m), 400); /* espera o link abrir antes de trocar a tela */
      });
      lista.appendChild(a);
    });
    function escolhida(m) {
      const c = el('div', 'usar-item', `${figura(m, ' grande')}<b class="ui-nome">${esc(m.nome)}</b><div class="ui-txt">Aproveite sua música!</div>`); poeCapa(m, c);
      const abre = link(m, 'btn big pri mus-abre', 'Abrir de novo'); abre.dataset.tip = 'Se a música não abriu, toque aqui. Não gasta estrelas';
      pagina(topoVolta(voltar), c, abre, btn('← Voltar', voltar, 'big'));
      poeSaldo();
    }
    pagina(topoVolta(voltar), el('h1', '', 'Escolha sua música'), lista, btn('Guardar na mochila', voltar, 'big', 'Usar depois: fica guardado em Meus itens'));
    poeSaldo();
    if (!semFala) falar('Escolha sua música!');
  }
  /* usar um item: "Mostre para um adulto"; o adulto segura o botão e o item vira usado */
  function telaUsar(p, voltar, semFala) {
    if (ehMusica(p) && !usadoEm(p)) return telaMusica(p, voltar, semFala);
    const ic = icPremio(p), feito = () => !!usadoEm(p);
    const cartao = el('div', 'usar-item', `${ic ? `<img class="ui-ic" src="${esc(ic)}" alt="" draggable="false">` : '<div class="ui-ic lj-emoji">🎁</div>'}<b class="ui-nome">${esc(p.nome)}</b><div class="ui-txt">Mostre para um adulto!</div>`);
    const seg = el('button', 'segura-adulto', '<span class="sa-fill"></span><span class="sa-t">Adulto: segure aqui para usar</span>'); seg.type = 'button'; seg.dataset.tip = 'Só o adulto: segure por 2 segundos para marcar como usado';
    let t = null; const T = 2000;
    const solta = () => { clearTimeout(t); seg.classList.remove('segurando'); };
    seg.onpointerdown = e => { if (feito()) return; e.preventDefault(); seg.classList.add('segurando'); t = setTimeout(usa, T); };
    seg.onpointerup = seg.onpointerleave = seg.onpointercancel = solta; seg.oncontextmenu = e => e.preventDefault();
    function usa() {
      if (feito()) return; const a = figs(); a.usados = (a.usados || []).concat({ id: p.id, em: Date.now(), por: nomeUser() }); salvaAlb();
      seg.classList.remove('segurando'); seg.classList.add('ok'); guarda.hidden = true; seg.querySelector('.sa-t').textContent = 'Usado!'; cartao.classList.add('usado');
      setTimeout(voltar, 2200); somCola(); falar(`Pronto! Aproveite, Rafa!`);
      if (diverte()) explosaoDe(cartao.querySelector('.ui-ic'));
    }
    const guarda = btn('Guardar na mochila', voltar, 'big', 'Usar depois: fica guardado em Meus itens');
    pagina(topoVolta(voltar), cartao, seg, guarda);
    poeSaldo();
    if (!semFala) falar(`${p.nome}! Mostre para um adulto!`);
  }
  /* ---------- figurinhas: 1 pacotinho a cada 10 estrelas; corta o saquinho, comemora e cola no álbum no fim ---------- */
  const ganhas = () => Math.floor(estrelas() / 10);
  /* quem já tinha amigos antes do álbum: esses já entram abertos e colados */
  const figs = () => { if (user && !albPronto && !alb) return normAlb(loadAlb()) || { tipo: 'album', v: 2, tem: [], col: [] }; if (!alb || alb.v !== 2) { alb = normAlb(alb || loadAlb()) || migraAlb({ tipo: 'album', v: 2, mig: 1, tem: [], col: [] }); salvaAlb(); } return alb; };
  const posicoes = ids => ids.map(id => MASCOTES.idx(id)).filter(i => i >= 0).sort((a, b) => a - b);
  const temN = () => posicoes(figs().tem).length;
  const coladas = () => posicoes(figs().col);
  const doadas = () => (figs().raras || []).filter(r => r.nova).length; /* figurinhas que vieram de brinde junto com uma rara */
  /* as do Corre do Monstro só saem no jogo: ficam fora dos pacotinhos e da conta das raras */
  const doJogo = i => MASCOTES.jogo(i);
  const contaRara = a => posicoes(a.tem).filter(i => !doJogo(i)).length - doadas();
  /* livros separados (Tulio, 26/12): 1 = o primeiro álbum, 2 = Corre do Monstro, 3 = o novo, 4 = surpresa (só a capa, trancada).
     Os livros 2 e 3 abrem na animação, depois que o álbum 1 fica completo; até lá tudo continua como um álbum só. A marca fica em alb.festas, que junta todos os aparelhos. */
  const LIVROS = { 1: { nome: 'Álbum 1' }, 2: { nome: 'Corre do Monstro' }, 3: { nome: 'Álbum 3' } }, ABERTOS = 'livros-abertos';
  const livrosAbertos = () => (figs().festas || []).includes(ABERTOS);
  const doLivro = L => { const l = []; for (let i = 0; i < MASCOTES.total; i++) if (L ? MASCOTES.livro(i) === L : MASCOTES.livro(i) < 3 || livrosAbertos()) l.push(i); return l; }; /* 0 = o álbum único de antes */
  const totalLivro = L => doLivro(L).length;
  const doPac = i => !doJogo(i) && (MASCOTES.livro(i) < 3 || livrosAbertos());
  const faltamPac = () => { const t = posicoes(figs().tem); let n = 0; for (let i = 0; i < MASCOTES.total; i++) if (doPac(i) && !t.includes(i)) n++; return n; };
  /* álbum completo (Tulio, 26/12): sem figurinha nova para sair, os pacotinhos trazem a versão holográfica das figurinhas que ele já tem, sem repetir.
     Quando entrarem figurinhas novas em mascotes/lista.json, faltamPac() deixa de ser 0 e tudo volta ao normal sozinho. */
  const temHolo = i => raras().some(r => r.t === 'holo' && MASCOTES.idx(r.id) === i);
  const semHolo = () => posicoes(figs().tem).filter(i => !doJogo(i) && !temHolo(i));
  /* quantos pacotinhos ainda têm o que trazer: as que faltam e, com o álbum completo, as holográficas */
  const faltamAbrir = () => { let n = faltamPac(); for (let i = 0; i < MASCOTES.total; i++) if (!doJogo(i) && !temHolo(i)) n++; return n; };
  /* pacotinhos: conta quantos já foram abertos (fica no álbum e, juntando aparelhos, vale o maior). Antes contava pelas figurinhas que ele tem, e os brindes das raras bagunçavam a conta. */
  const pacAbertos = () => { const a = figs(); return a.abertos != null ? a.abertos : temN(); };
  /* regra nova (Tulio, 14/12): com 145 estrelas a conta antiga não batia. A partir de 150 estrelas, 1 pacotinho a cada 10, não importa quantas ele já tem.
     ab2 = pacotinhos abertos desde a regra nova (junta aparelhos pelo maior). O primeiro (150 estrelas) vem holográfico. */
  const BASE_PAC = 14;
  /* mercadinho (Tulio, 16/12): a figurinha não vem mais sozinha a cada 10 estrelas; as estrelas viram saldo e ele compra o pacotinho.
     Na virada (leg = pacotinhos abertos até ali), as estrelas que já tinham virado pacotinho saem da conta (base) e o resto vira saldo.
     gasto = estrelas gastas no mercadinho; comprados = pacotinhos comprados. Juntando aparelhos, vale o maior de cada. */
  const lojaPronta = () => !(user && !albPronto) && !soTeste;
  function garanteLoja() { if (!lojaPronta()) return; const a = figs(); if (a.leg == null) { a.leg = a.ab2 || 0; a.base = Math.min(estrelas(), 10 * (BASE_PAC + a.leg)); salvaAlb(); } }
  /* bônus de sequência (Tulio, 19/12): a cada 3 dias seguidos com tarefinha feita, +5 estrelas. Conta a partir de 19/12 e sai das próprias sessões, igual em todos os aparelhos */
  const BONUS_SEQ = 5, SEQ_DESDE = '2026-12-19';
  const diaDe = t => { const d = new Date(Number(t) || 0); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const seqInfo = () => { const vistos = new Set(), dias = new Set(); sessoes.concat(outros).forEach(s => { if (!s || !s.id || vistos.has(s.id) || s.apagada || s.teste || s.jogo || !s.pg || !s.pg.some(p => p.ok)) return; vistos.add(s.id); const d = diaDe(s.inicio || s.updated); if (d >= SEQ_DESDE) dias.add(d); });
    const ds = [...dias].sort(); let bonus = 0, run = 0, prev = null, ganhos = [];
    ds.forEach(d => { const ontem = prev && diaDe(Date.parse(d + 'T12:00:00') - 864e5) === prev; run = ontem ? run + 1 : 1; prev = d; if (run % 3 === 0) { bonus += BONUS_SEQ; ganhos.push(d); } });
    const hoje = diaDe(Date.now()), ativa = prev === hoje || prev === diaDe(Date.now() - 864e5) ? run : 0; return { bonus, ganhos, seguidos: ativa, feitoHoje: prev === hoje }; };
  const saldo = () => { const a = figs(); return Math.max(0, estrelas() + seqInfo().bonus - (a.leg == null ? 10 * (BASE_PAC + (a.ab2 || 0)) : (a.base || 0) + (a.gasto || 0))); };
  const estrelasDe = s => s.pg.filter(p => p.ok).length + (s.extras || 0);
  /* no teste do adulto as estrelas aparecem, mas não contam */
  /* na prova, as estrelas da prova só entram no fim (o número subindo contaria se ele acertou) */
  const saldoVer = () => !S || !S.pg ? saldo() : S.teste ? saldo() + (S.modo === 'prova' ? 0 : estrelasDe(S)) : S.modo === 'prova' && !S.fim ? Math.max(0, saldo() - estrelasDe(S)) : saldo();
  const paraAbrir = () => { if ((user && !albPronto) || soTeste) return 0; const a = figs(); return a.leg == null ? 0 : Math.max(0, (a.comprados || 0) - ((a.ab2 || 0) - a.leg)); };
  const PRECO1 = 10, PRECO3 = 20, PRECO_ESP = 35;
  /* prêmios do Mercadinho (Tulio, 19/12): os dois primeiros vêm de fábrica, para todos; os adultos cadastram os outros na Área do adulto.
     O Tulio (administrador) escolhe "Para todos" ou "Só para mim"; os outros adultos cadastram só para eles (aparece quando o Rafa está na conta deles). */
  const ITENS_BASE = [
    { id: 'filme-shadow', nome: 'Assistir filme do Shadow', img: 'loja/bilhete-shadow.webp', preco: 150, val: 'uma', quem: 'todos', dono: 'base', donoNome: 'Tulio', upd: 0, frase: 'Uhuu! O bilhete do filme do Shadow é seu! Chame um adulto para assistir!' },
    { id: 'musica', nome: 'Escutar música', img: 'loja/escutar-musica.webp', preco: 30, val: 'sempre', quem: 'todos', dono: 'base', donoNome: 'Tulio', upd: 0, frase: 'Oba! Hora da música! Chame um adulto para colocar sua música!' },
];
  /* ícones para os adultos escolherem (Magnific, 19/12, no estilo do bilhete do Shadow): ficam em loja/icones/ */
  const ICONES_LOJA = { ingresso: 'Cinema', tv: 'TV', 'musica-carro': 'Música no carro', descanso: 'Descanso', ipad: 'iPad', switch: 'Videogame', controle: 'Controle', parque: 'Parque', feliz: 'Carinha feliz', estrela: 'Estrela', sorvete: 'Sorvete', salgadinho: 'Salgadinho', biscoito: 'Biscoito', pipoca: 'Pipoca', doces: 'Bombom e confeitos', presente: 'Presente', livro: 'Livro' };
  /* "lanche" (ícone antigo do lanchinho) continua valendo para itens já cadastrados: agora mostra o salgadinho */
  const icItem = it => it.img || (ICONES_LOJA[it.ic] || it.ic === 'lanche' ? 'loja/icones/' + it.ic + '.webp' : '');
  /* registro de compras (Tulio, 19/12): tudo o que o Rafa compra no Mercadinho, com data, para a Área administrativa */
  /* item do desejo (Tulio, 19/12): ele escolhe um item no Mercadinho e o robô aparece nas questões dizendo quanto falta */
  const desejoAtual = () => { const d = figs().desejo; if (!d || !d.id) return null; const it = itensVisiveis().find(x => x.id === d.id); return it || null; };
  const anotaCompra = (a, x) => { a.compras = (a.compras || []).concat(Object.assign({ id: uid(), em: Date.now(), conta: nomeUser() }, x)); };
  const VALIDADE = { uma: 'Só uma vez', hoje: 'Só hoje', sempre: 'Sempre' };
  /* dica ao passar o mouse (Tulio, 19/12) */
  const VALIDADE_DICA = { uma: 'Só uma vez: ele compra uma vez e o item sai do Mercadinho.', hoje: 'Só hoje: o item fica no Mercadinho só hoje e amanhã some sozinho.', sempre: 'Sempre: o item fica no Mercadinho e ele pode comprar quantas vezes quiser.' };
  /* promoção feita pelo adulto (Tulio, 19/12): preço menor só hoje ou até domingo; vale mais que a promoção sorteada do dia */
  const fimDoDia = () => { const d = new Date(); d.setHours(23, 59, 59, 999); return d.getTime(); };
  const fimDaSemana = () => iniSemana() + 7 * 864e5 - 1;
  const promoAdulto = it => it && it.promo && it.promo.ate > Date.now() && it.promo.preco >= 1 && it.promo.preco < it.preco ? it.promo : null;
  /* missão da semana (Tulio, 19/12): o filme do fim de semana. O Tulio escreve o filme e a meta (padrão 200);
     contam as estrelas que o Rafa ganha de segunda até domingo (com o bônus de sequência). Não gasta estrelas: bateu a meta, o filme fica liberado.
     Fica no registro de itens do Tulio (dados.missao), todos os aparelhos leem. */
  const missaoCfg = () => [lojaMeu || loadLoja(), ...lojaOutros].map(r => (r || {}).missao).filter(m => m && m.nome).sort((a, b) => (b.upd || 0) - (a.upd || 0))[0] || null;
  const estrelasSemana = () => { const t0 = iniSemana(), vistos = new Set(); let n = 0; sessoes.concat(outros).forEach(s => { if (!s || !s.id || vistos.has(s.id) || s.apagada || s.teste || !s.pg) return; vistos.add(s.id); if ((Number(s.inicio) || Number(s.updated) || 0) >= t0) n += s.pg.filter(p => p.ok).length + (s.extras || 0); }); const seg = diaDe(t0); return n + seqInfo().ganhos.filter(d => d >= seg).length * BONUS_SEQ; };
  const missaoSemana = () => { const m = missaoCfg(); if (!m || m.fora) return null; const meta = Math.max(1, Number(m.meta) || 200), tem = estrelasSemana(); return { nome: m.nome, meta, tem: Math.min(tem, meta), falta: Math.max(0, meta - tem), ic: 'loja/icones/ingresso.webp' }; };
  const iniSemana = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime() - ((d.getDay() + 6) % 7) * 864e5; }; // segunda-feira
  /* promoção do dia (Tulio, 19/12): em alguns dias (sorteio pela data, igual em todos os aparelhos) um prêmio fica 20% mais barato só naquele dia */
  const hashTxt = t => { let h = 2166136261; for (const c of String(t)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const promoHoje = () => { const d = hojeISO(), h = hashTxt('promo' + d); if (h % 3) return null; const vs = itensVisiveis().filter(it => it.preco >= 10 && !promoAdulto(it)).sort((a, b) => String(a.id) < String(b.id) ? -1 : 1); if (!vs.length) return null; const it = vs[(h >>> 3) % vs.length]; return { id: it.id, preco: Math.max(1, it.preco - Math.max(2, Math.round(it.preco * 0.2))) }; };
  const precoDe = it => { const pa = promoAdulto(it); if (pa) return pa.preco; const p = promoHoje(); return p && p.id === it.id ? p.preco : it.preco; };
  const catalogoLoja = () => { const m = new Map(); ITENS_BASE.forEach(it => m.set(it.id, it)); [lojaMeu || loadLoja(), ...lojaOutros].forEach(r => ((r || {}).itens || []).forEach(it => { const x = m.get(it.id); if (!x || (it.upd || 0) >= (x.upd || 0)) m.set(it.id, Object.assign({}, x && x.dono === 'base' ? { frase: x.frase } : {}, it, { _reg: r._dono || (user ? user.id : '') })); })); return [...m.values()].filter(it => !it.fora); };
  /* mochila de itens (Tulio, 19/12): tudo o que ele comprou ou ganhou e ainda não usou. Para usar, mostra para um adulto, que segura o botão */
  const icPremio = p => p.ic || (() => { const it = ITENS_BASE.concat(...[lojaMeu || loadLoja(), ...lojaOutros].map(r => (r || {}).itens || [])).find(x => x.id === (p.item || p.id) || x.nome === p.nome); return it ? icItem(it) : ''; })();
  const usadoEm = p => (figs().usados || []).find(u => u.id === p.id);
  const naMochila = () => (figs().premios || []).filter(p => p && !usadoEm(p)).sort((a, b) => (a.em || 0) - (b.em || 0));
  /* medalhas (Tulio, 20/12): uma por missão da semana cumprida, subindo de patente da mais simples até a mais condecorada; depois da 6ª, continua ganhando a 6ª */
  const MEDALHAS = ['Medalha de bronze', 'Medalha de prata', 'Medalha de ouro', 'Escudo de ouro', 'Medalha de honra', 'Grande estrela'];
  const medalhaSrc = k => `loja/medalhas/m${Math.min(k, MEDALHAS.length - 1) + 1}.webp`;
  const missoesFeitas = () => (figs().premios || []).filter(p => p && p.missao && String(p.id || '').startsWith('missao-')).length;
  const tiraMedalhas = (cls, todas) => { const n = missoesFeitas(); if (!n && !todas) return ''; const tot = todas ? Math.max(MEDALHAS.length, n) : n;
    return `<span class="${cls}">${Array.from({ length: tot }, (_, k) => { const tem = k < n, nm = MEDALHAS[Math.min(k, MEDALHAS.length - 1)]; return `<img class="${tem ? 'tem' : 'falta'}" src="${medalhaSrc(k)}" alt="${tem ? esc(nm) : ''}" title="${tem ? esc(nm) + ' (missão ' + (k + 1) + ')' : 'Ganha na ' + (k + 1) + 'ª missão cumprida'}" draggable="false">`; }).join('')}</span>`; };
  const premioComprado = id => (figs().premios || []).some(p => p.id === id || p.item === id);
  const compradoSemana = id => { const t0 = iniSemana(); return (figs().premios || []).some(p => (p.id === id || p.item === id) && (p.em || 0) >= t0); };
  const itensVisiveis = () => catalogoLoja().filter(it => (it.quem === 'todos' || !user || it.dono === user.id) && (it.val !== 'hoje' || it.dia === hojeISO()) && !(it.val === 'uma' && premioComprado(it.id)) && !(it.val === 'semana' && compradoSemana(it.id)));
  /* figurinha especial comprada (Tulio, 17/12): ele escolhe uma figurinha colada (com fundo transparente) e ela ganha o efeito que ainda não tem */
  const ORDEM_ESP = ['holo', 'ouro', 'prata'];
  const tipoEsp = i => ORDEM_ESP.find(t => !raras().some(r => MASCOTES.idx(r.id) === i && r.t === t));
  const elegiveisEsp = () => coladas().filter(i => !MASCOTES.caixa(i) && tipoEsp(i));
  const faltamE = n => n === 1 ? 'Falta 1 estrela' : `Faltam ${n} estrelas`;
  const IC_LOJA = '<img class="ic-loja" src="loja/icone-loja.webp" alt="" draggable="false">';
  /* ícones em pixel art do menu (Tulio, 17/12), no mesmo estilo do ícone da loja */
  const icMenu = (n, cls) => `<img class="${cls || 'ic-loja'}" src="loja/icone-${n}.webp" alt="" draggable="false">`;
  const junta = (pai, ...filhos) => { pai.append(...filhos); return pai; };
  const icMateria = m => /MATEM/i.test(m.nome) ? 'matematica' : /PORTUG/i.test(m.nome) ? 'portugues' : '';
  const paraColar = () => { if (soTeste) return []; const c = coladas(); return posicoes(figs().tem).filter(i => !c.includes(i)); };
  /* figurinhas RARAS: a cada 3 figurinhas ganhas vem uma rara (ouro, prata, holográfica) de uma que ele já colou e que tem fundo transparente; cola por cima da normal */
  const RARAS = ['ouro', 'prata', 'holo'], RNOME = { ouro: 'Rara – Ouro', prata: 'Especial – Prata', holo: 'Ultra rara – Holográfica' };
  /* só as especiais/raras falam o nome (Tulio, 16/12), com pausas: "Sonic dançando. Ultra rara. Holográfica." */
  const falaRara = (nome, t) => nome + '. ' + RNOME[t].split('–').map(x => x.trim()).join('. ') + '.';
  const raras = () => (figs().raras || []).filter(r => MASCOTES.idx(r.id) >= 0);
  const hashN = n => { let h = (n + 1) * 2654435761 >>> 0; h ^= h >>> 15; return h >>> 0; };
  function garanteRaras() {
    const a = figs(); a.raras = a.raras || []; const alvo = Math.floor(contaRara(a) / 3), alpha = i => !MASCOTES.caixa(i) && doPac(i); let novas = 0;
    while (a.raras.filter(r => !r.h150 && !r.comprada && !r.mundo && !r.cheio).length < alvo) {
      const j = a.raras.filter(r => !r.h150 && !r.comprada && !r.mundo && !r.cheio).length, t = RARAS[j % 3], tem = posicoes(a.tem), col = posicoes(a.col);
      const novos = []; for (let i = 0; i < MASCOTES.total; i++) if (alpha(i) && !tem.includes(i)) novos.push(i);
      const donos = col.filter(alpha);
      let i, nova = false;
      /* a rara pode ser de uma figurinha que ele ainda NÃO tem (vem de brinde, para colar) ou de uma que já colou */
      if (novos.length && (hashN(j + 99) % 10 < 6 || !donos.length)) { i = novos[hashN(j) % novos.length]; nova = true; } else if (donos.length) { i = donos[hashN(j) % donos.length]; let k = 0; while (a.raras.some(r => r.id === MASCOTES.id(i) && r.t === t) && k++ < donos.length) i = donos[(hashN(j) + k) % donos.length]; } else break;
      const id = MASCOTES.id(i); a.raras.push(nova ? { id, t, n: j, nova: 1 } : { id, t, n: j }); if (nova && !a.tem.includes(id)) a.tem.push(id); novas++;
    }
    if (novas) salvaAlb(); return novas;
  }
  /* a figurinha com o efeito: a camada .fx usa a própria imagem como máscara, então só brilha no desenho */
  const BRI = [[12, 18, 0], [78, 12, .6], [22, 62, 1.2], [84, 58, .3], [50, 8, 1.7], [60, 80, .9], [8, 85, 1.4], [92, 30, 2]];
  /* ecos: cópias da MESMA animação, atrasadas alguns quadros e tingidas (holo: ciano 2 quadros, magenta 4) */
  const ECO2 = [['ciano', 2], ['magenta', 4]], ECOS = { holo: ECO2, ouro: ECO2, prata: ECO2 };
  /* rec = usa o personagem recortado (figurinha nova) */
  const comFx = (i, t, rec) => { const html = rec ? MASCOTES.recHTML(i) : MASCOTES.html(i); if (!t) return html;
    const anim = MASCOTES.anim(i), fd = MASCOTES.fd(i), src = rec ? MASCOTES.rec(i) : MASCOTES.src(i), msk = rec ? MASCOTES.rec(i, true) : MASCOTES.img(i);
    const ecos = anim ? ECOS[t].slice().reverse().map(([c, q]) => `<img class="eco ${c}" alt="" data-src="${src}" data-atraso="${q * fd}">`).join('') : '';
    /* na figurinha nova o brilho usa o próprio recorte como máscara (o animado também), então fica só dentro do personagem */
    const mk = rec ? MASCOTES.rec(i) : msk, brilho = anim && !rec ? '' : `<div class="fx2 ${t}" style="-webkit-mask-image:url('${mk}');mask-image:url('${mk}')"></div>`;
    return `<div class="rwrap"><div class="fx ${t}"></div>${ecos}${html}${brilho}${BRI.map(([x, y, d], k) => `<i class="bri b${k % 3}" style="left:${x}%;top:${y}%;animation-delay:${d}s"></i>`).join('')}</div>`; };
  /* os ecos começam a tocar depois: o atraso fica constante e a animação sai "arrastando" */
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType !== 1) return; (n.matches && n.matches('img.eco[data-src]') ? [n] : [...n.querySelectorAll('img.eco[data-src]')]).forEach(im => { const src = im.dataset.src; delete im.dataset.src; setTimeout(() => { im.src = src; }, Number(im.dataset.atraso) || 150); }); }))).observe(document.documentElement, { childList: true, subtree: true });
  const rot = id => { const h = hashN(String(id).split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7)); return { r: ((h % 70) - 35) / 10, x: ((h >> 7) % 7) - 3, y: ((h >> 11) % 7) - 3 }; };
  /* sorteia uma figurinha que ele ainda não tem */
  const sorteia = () => { const t = posicoes(figs().tem), livres = [], holo150 = !(figs().ab2 || 0); for (let i = 0; i < MASCOTES.total; i++) if (doPac(i) && !t.includes(i) && !(holo150 && MASCOTES.caixa(i))) livres.push(i); if (holo150 && !livres.length) for (let i = 0; i < MASCOTES.total; i++) if (doPac(i) && !t.includes(i)) livres.push(i); return livres.length ? livres[Math.floor(Math.random() * livres.length)] : -1; };

  /* sons próprios (Web Audio), nunca no modo calmo */
  let actx = null, master = null;
  const audio = () => {
    if (cfg.calmo) return null;
    try {
      if (!actx) { actx = new (window.AudioContext || window.webkitAudioContext)(); const comp = actx.createDynamicsCompressor(); master = actx.createGain(); master.gain.value = .9; master.connect(comp); comp.connect(actx.destination); }
      if (actx.state === 'suspended') actx.resume();
      return actx;
    } catch (e) { return null; }
  };
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  let saida = null; /* para onde vão as notas; a música do acerto usa uma saída só dela, para poder parar */
  function tom(m, t, d, tipo, vol) {
    const a = audio(); if (!a) return; const t0 = a.currentTime + .03 + t, o = a.createOscillator(), g = a.createGain();
    o.type = tipo || 'triangle'; o.frequency.value = hz(m);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol || .16, t0 + .012); g.gain.exponentialRampToValueAtTime(.0008, t0 + d);
    o.connect(g); g.connect(saida || master); o.start(t0); o.stop(t0 + d + .05);
  }
  /* erro: um "pêeeem" suave e curtinho (onda senoidal, desce um pouco), para não assustar */
  function somErro() {
    const a = audio(); if (!a) return; const t0 = a.currentTime + .02, o = a.createOscillator(), g = a.createGain(), f = a.createBiquadFilter();
    o.type = 'sine'; o.frequency.setValueAtTime(330, t0); o.frequency.exponentialRampToValueAtTime(247, t0 + .5);
    f.type = 'lowpass'; f.frequency.value = 900;
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(.12, t0 + .06); g.gain.setValueAtTime(.12, t0 + .2); g.gain.exponentialRampToValueAtTime(.0008, t0 + .6);
    o.connect(f); f.connect(g); g.connect(master); o.start(t0); o.stop(t0 + .65);
  }
  /* "tchic" da tesoura: um sopro de ruído curto */
  function somCorte() {
    const a = audio(); if (!a) return; const n = Math.floor(a.sampleRate * .16), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
    const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = buf; f.type = 'highpass'; f.frequency.value = 2500; g.gain.value = .5;
    s.connect(f); f.connect(g); g.connect(master); s.start();
  }
  /* musiquinha de vitória (composição própria, ~2,5 s): sobe, faz uma curva e termina num acorde brilhante */
  function somVitoria() {
    if (!audio()) return;
    const b = .13;
    [[67, 0, 1], [72, 1, 1], [76, 2, 1], [79, 3, 2], [76, 5, 1], [77, 6, 1], [81, 7, 2], [79, 9, 1], [84, 10, 7]].forEach(([m, t, d]) => { tom(m, t * b, d * b + .12, 'square', .045); tom(m, t * b, d * b + .15, 'triangle', .15); });
    [[48, 0, 3], [53, 5, 2], [55, 7, 3], [48, 10, 7]].forEach(([m, t, d]) => tom(m, t * b, d * b + .2, 'triangle', .2));
    [76, 79].forEach(m => tom(m, 10 * b, 1.1, 'sine', .07));
    [96, 100, 103, 108].forEach((m, k) => tom(m, 10 * b + .05 + k * .06, .35, 'sine', .035));
  }
  function somPinta(dezena, n) { if (dezena) { tom(52 + 3 * n, 0, .22, 'sine', .14); tom(64 + 3 * n, .04, .16, 'sine', .08); } else tom(71 + Math.min(n, 9), 0, .14, 'triangle', .12); }
  /* modo divertido (botão ✨ no canto): dicas e brincadeiras; também some no modo calmo */
  const diverte = () => cfg.divertido !== false && !cfg.calmo;
  const ESTR = '<svg viewBox="0 0 100 100"><path d="M50 5 L61 38 L96 38 L68 59 L79 93 L50 72 L21 93 L32 59 L4 38 L39 38Z"/></svg>';
  const CORES_E = ['#FFD84D', '#FBE7A6', '#5B8DEF', '#E5484D', '#77DB89', '#FFFFFF'];
  function estrelinhas(x, y, n, raio, grande) {
    for (let i = 0; i < n; i++) {
      const t = (grande ? 16 : 9) + Math.random() * (grande ? 16 : 8), e = el('div', 'fag', ESTR), ang = Math.random() * Math.PI * 2, d = raio * (.45 + Math.random() * .55), dx = Math.cos(ang) * d, dy = Math.sin(ang) * d, rot = (Math.random() - .5) * 360;
      e.style.cssText = `left:${x}px;top:${y}px;width:${t}px;height:${t}px;color:${CORES_E[Math.floor(Math.random() * CORES_E.length)]}`;
      document.body.appendChild(e);
      const a = e.animate([{ transform: 'translate(-50%,-50%) scale(.2) rotate(0deg)', opacity: 1 }, { transform: `translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(1) rotate(${rot}deg)`, opacity: 1, offset: .55 }, { transform: `translate(calc(-50% + ${dx * 1.15}px),calc(-50% + ${dy * 1.15 + 28}px)) scale(.3) rotate(${rot * 1.5}deg)`, opacity: 0 }], { duration: 650 + Math.random() * 450, easing: 'cubic-bezier(.2,.7,.3,1)' });
      a.onfinish = () => e.remove();
    }
  }
  const explosaoDe = alvoEl => { if (!alvoEl) return; const r = alvoEl.getBoundingClientRect(); estrelinhas(r.left + r.width / 2, r.top + r.height / 2, 22, 130, true); };
  let ultBrilho = 0;
  const brilhoEm = (x, y) => { const a = Date.now(); if (a - ultBrilho < 70) return; ultBrilho = a; estrelinhas(x, y, 1, 30, false); };
  /* aviso grande (X2 do combo, começo das palavras cruzadas): na tela e na voz; toca ou espera para seguir */
  function anuncio(wrap, grande, texto, voz, depois) {
    wrap.querySelectorAll('.festa').forEach(f => f.remove()); /* a comemoração anterior sai, para o aviso ficar sozinho */
    const o = el('div', 'festa anuncio', `<div class="cena"><div class="x2">${grande}</div><div class="balao"><span>${texto}</span></div></div>`);
    o.dataset.tip = 'Toque para continuar';
    let foi = false, tm; const segue = () => { if (foi) return; foi = true; clearTimeout(tm); o.remove(); if (depois) depois(); };
    o.onclick = segue; o.appendChild(btn('Continuar →', e => { if (e && e.stopPropagation) e.stopPropagation(); segue(); }, 'pri proximo-festa', 'Fechar o aviso e continuar')); wrap.appendChild(o);
    if (diverte()) setTimeout(() => explosaoDe(o.querySelector('.x2')), 350);
    if (cfg.calmo || !window.speechSynthesis) { tm = setTimeout(segue, 6000); return; }
    falar(voz, () => { clearTimeout(tm); tm = setTimeout(segue, 2500); }); tm = setTimeout(segue, 14000);
  }
  /* festa das 5 seguidas (Tulio, 16/12): vídeos dele, "Detona Rafa" e "Rafa Super Sonic", um de cada vez (alterna).
     Vertical quando a tela está em pé (celular), horizontal quando está deitada (computador).
     Barras pretas descem de cima e sobem de baixo; o vídeo aparece em meio segundo e some em meio segundo no fim.
     Som feliz e voz durante o vídeo. Aparece também no teste do adulto (lá não conta estrela).
     Modo calmo: o vídeo passa sem som. Se o vídeo não carregar, fica o aviso X2 de antes. */
  const VIDEOS_X2 = [
    { id: 'detona', voz: 'Você detonou, Rafa! Acertou 5 seguidas! Vai ganhar duas vezes mais estrelas!', alt: 'Detona Rafa: acertou 5 seguidas e vai ganhar 2 vezes mais estrelas' },
    { id: 'super', voz: 'Você acertou 5 questões seguidas e virou o Rafa Super Sonic! Vai ganhar duas vezes mais estrelas!', alt: 'Rafa Super Sonic: acertou 5 seguidas e vai ganhar 2 vezes mais estrelas' }
  ];
  const videoX2 = () => VIDEOS_X2[(cfg.x2vid || 0) % VIDEOS_X2.length];
  const arqX2 = v => `rafa/${v.id}-${innerHeight > innerWidth ? 'v' : 'h'}.mp4`;
  const blobsX2 = {};
  /* baixa antes o vídeo da próxima festa, no formato da tela de agora, para tocar sem esperar */
  function preparaFestaX2() { const a = arqX2(videoX2()); if (blobsX2[a]) return; blobsX2[a] = 'baixando'; fetch(a).then(r => r.ok ? r.blob() : null).then(b => { blobsX2[a] = b || null; }).catch(() => { blobsX2[a] = null; }); }
  function festaX2(wrap, depois) {
    const v = videoX2(), a = arqX2(v), avisoVelho = () => anuncio(wrap, 'X2', '5 seguidas!<br>Agora você ganha o dobro de estrelas', v.voz, depois);
    cfg.x2vid = (cfg.x2vid || 0) + 1; salvaCfg();
    if (S) { S.x2v = v.id; salvar(S); } /* qual Rafa ligou o dobro (super ou detona): a tela de acerto usa as imagens dele */
    wrap.querySelectorAll('.festa').forEach(f => f.remove());
    const b = blobsX2[a], url = b instanceof Blob ? URL.createObjectURL(b) : a;
    const o = el('div', 'festa festa-x2' + (innerHeight > innerWidth ? ' em-pe' : ''), `<i class="faixa cima"></i><i class="faixa baixo"></i><video class="video-x2" src="${url}" muted playsinline preload="auto" aria-label="${v.alt}"></video>`);
    o.dataset.tip = 'Toque para continuar';
    const vid = o.querySelector('video'), tms = []; let foi = false, saindo = false;
    const segue = () => { if (foi) return; foi = true; tms.forEach(clearTimeout); if (url !== a) URL.revokeObjectURL(url); o.remove(); if (depois) depois(); };
    const sai = () => { if (saindo) return; saindo = true; o.classList.add('sai'); tms.push(setTimeout(segue, 900)); };
    const pula = () => { try { speechSynthesis.cancel(); } catch (e) {} sai(); };
    o.onclick = pula; o.appendChild(btn('Continuar →', e => { if (e && e.stopPropagation) e.stopPropagation(); pula(); }, 'pri proximo-festa', 'Fechar a festa e continuar')); wrap.appendChild(o);
    vid.onerror = () => { if (!foi && !vid.currentTime) { foi = true; o.remove(); avisoVelho(); } };
    /* no fim: meio segundo antes de acabar, o vídeo some; depois as barras saem */
    vid.ontimeupdate = () => { if (vid.duration && vid.currentTime >= vid.duration - .55) sai(); };
    vid.onended = sai;
    requestAnimationFrame(() => requestAnimationFrame(() => o.classList.add('entra')));
    const toca = vid.play(); if (toca && toca.catch) toca.catch(() => { if (!foi) { foi = true; o.remove(); avisoVelho(); } });
    if (!cfg.calmo) {
      tms.push(setTimeout(somVitoria, 200), setTimeout(() => somEspecial('holo'), 5600));
      if (window.speechSynthesis) tms.push(setTimeout(() => falar(v.voz), 600));
    }
    tms.push(setTimeout(sai, 16000)); /* segurança: se o vídeo travar, a festa fecha sozinha */
  }

  function avisoDiscreto(txt) { const t = el('div', 'toast-extra', txt); document.body.appendChild(t); setTimeout(() => t.classList.add('sai'), 2300); setTimeout(() => t.remove(), 2800); }

  /* ---------- estrelas-moeda (Tulio, 16/12): continua se chamando "estrela", com cara de moeda; o saldo fica sempre no topo ---------- */
  const MOEDA = '<svg class="moeda" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29" fill="#FFD23F" stroke="#121212" stroke-width="4"/><circle cx="32" cy="32" r="21.5" fill="none" stroke="#E0A400" stroke-width="3"/><path d="M32 15.5 L36.6 26.8 L48.6 27.4 L39.3 35 L42.4 46.8 L32 40.2 L21.6 46.8 L24.7 35 L15.4 27.4 L27.4 26.8Z" fill="#FFF3B8" stroke="#121212" stroke-width="2.6" stroke-linejoin="round"/></svg>';
  const dicaSaldo = () => S && S.teste ? 'Teste: as estrelas desta tarefa aparecem, mas não contam' : S && S.modo === 'prova' && !S.fim ? 'Suas estrelas. As da prova entram no fim' : 'Suas estrelas para gastar no mercadinho';
  const saldoEl = cls => { const s = el('div', 'saldo' + (cls ? ' ' + cls : ''), `${MOEDA}<b>${saldoVer()}</b>`); s.dataset.tip = dicaSaldo(); s.setAttribute('aria-label', saldoVer() + ' estrelas'); return s; };
  /* saldo fixo no topo (começo, álbum, mercadinho) */
  function poeSaldo() { document.querySelectorAll('.saldo.fixo').forEach(x => x.remove()); document.body.appendChild(saldoEl('fixo')); document.body.classList.add('com-saldo'); }
  function atualizaSaldo(alvoS, pula) {
    (alvoS ? [alvoS] : [...document.querySelectorAll('.saldo')]).forEach(x => {
      x.querySelector('b').textContent = saldoVer(); x.setAttribute('aria-label', saldoVer() + ' estrelas');
      if (pula !== false) { x.classList.remove('pula'); void x.offsetWidth; x.classList.add('pula'); }
    });
  }
  /* som de moeda de videogame antigo (composição própria): dois bipes quadrados subindo */
  function somMoeda(t) { tom(83, t || 0, .09, 'square', .07); tom(88, (t || 0) + .08, .42, 'square', .07); }
  /* a estrela-moeda sai de um ponto e voa até outro (girando); cada uma que chega faz "plim" */
  function voaMoedas(de, para, n, chegou) {
    if (!de || !para || cfg.calmo || !document.body.animate) { if (chegou) chegou(); return; }
    const r0 = de.getBoundingClientRect(), r1 = para.getBoundingClientRect(), x0 = r0.left + r0.width / 2, y0 = r0.top + r0.height / 2;
    const mo = para.querySelector('.moeda'), r2 = mo ? mo.getBoundingClientRect() : r1, x1 = r2.left + r2.width / 2, y1 = r2.top + r2.height / 2;
    let vieram = 0;
    for (let k = 0; k < n; k++) {
      const m = el('div', 'moeda-voa', MOEDA); document.body.appendChild(m);
      const mx = (x0 + x1) / 2 + (k % 2 ? 50 : -50), my = Math.min(y0, y1) + Math.abs(y1 - y0) * .25 - 40 * (k % 3);
      const an = m.animate([
        { transform: `translate(${x0}px,${y0}px) translate(-50%,-50%) scale(.5) rotateY(0deg)`, opacity: 0 },
        { transform: `translate(${x0}px,${y0 - 30}px) translate(-50%,-50%) scale(1.3) rotateY(180deg)`, opacity: 1, offset: .15 },
        { transform: `translate(${mx}px,${my}px) translate(-50%,-50%) scale(1.4) rotateY(540deg)`, opacity: 1, offset: .55 },
        { transform: `translate(${x1}px,${y1}px) translate(-50%,-50%) scale(.7) rotateY(900deg)`, opacity: 1 }
      ], { duration: 1000, delay: k * 200, easing: 'cubic-bezier(.45,0,.3,1)', fill: 'both' });
      an.onfinish = () => { m.remove(); somMoeda(); estrelinhas(x1, y1, 6, 34, false); if (++vieram === n && chegou) chegou(); };
    }
  }

  /* acerto no dobro (Tulio, 19/12): as duas estrelas aparecem no meio, crescem e voam até o contador diminuindo,
     uma atrás da outra, com trajetória e rotação um pouco diferentes */
  function voaDuas(para, chegou) {
    if (!para || cfg.calmo || !document.body.animate) { if (chegou) chegou(); return; }
    const mo = para.querySelector('.moeda'), r = (mo || para).getBoundingClientRect(), x1 = r.left + r.width / 2, y1 = r.top + r.height / 2;
    const cx = innerWidth / 2, cy = innerHeight * .42; let vieram = 0;
    [{ dx: -70, curva: -140, giro: -25, atraso: 0 }, { dx: 70, curva: 90, giro: 30, atraso: 380 }].forEach((p, k) => {
      const m = el('div', 'moeda-voa dupla', MOEDA); document.body.appendChild(m);
      const x0 = cx + p.dx, y0 = cy, mx = (x0 + x1) / 2 + p.curva, my = Math.min(y0, y1) + (y0 - y1) * .35;
      const an = m.animate([
        { transform: `translate(${x0}px,${y0 + 30}px) translate(-50%,-50%) scale(.2) rotate(${p.giro}deg)`, opacity: 0 },
        { transform: `translate(${x0}px,${y0}px) translate(-50%,-50%) scale(3.2) rotate(0deg)`, opacity: 1, offset: .22 },
        { transform: `translate(${x0}px,${y0 - 8}px) translate(-50%,-50%) scale(3) rotate(${-p.giro / 3}deg)`, opacity: 1, offset: .42 },
        { transform: `translate(${mx}px,${my}px) translate(-50%,-50%) scale(1.6) rotate(${p.giro * 4}deg)`, opacity: 1, offset: .72 },
        { transform: `translate(${x1}px,${y1}px) translate(-50%,-50%) scale(.6) rotate(${p.giro * 8}deg)`, opacity: 1 }
      ], { duration: 1500, delay: p.atraso, easing: 'cubic-bezier(.45,0,.35,1)', fill: 'both' });
      an.onfinish = () => { m.remove(); somMoeda(); estrelinhas(x1, y1, 8, 40, false); if (++vieram === 2 && chegou) chegou(); };
    });
  }
  /* ---------- termômetro de acertos (Tulio, 16/12) ----------
     Sobe a cada acerto de primeira seguido e enche no 5º. Parado no começo; treme cada vez mais perto do 5º.
     No 5º: cheio e tremendo, vai para o centro da tela, e entra o vídeo do Rafa (Detona ou Super Sonic, revezando).
     Depois fica pegando fogo, com "2x" e a estrela em cima: cada acerto vale 2 estrelas.
     Se errar: perde o 2x, o termômetro quebra (som de vidro) e entra um novo, vazio. Errar antes de encher só esvazia. */
  const termoHTML = () => `<div class="tubo"><i class="enche"></i>${[1, 2, 3, 4].map(k => `<s style="bottom:${k * 20}%"></s>`).join('')}</div><div class="bulbo"></div><div class="chamas"><i></i><i></i><i></i></div><div class="t2x"><b>2x</b>${MOEDA}</div>`;
  function termoEl(seq, quente) { const t = el('div', 'termo', termoHTML()); poeTermo(t, seq, quente); return t; }
  function poeTermo(t, seq, quente) {
    if (!t) return; const n = quente ? 5 : Math.max(0, Math.min(5, seq || 0));
    t.className = 'termo n' + n + (quente ? ' quente' : '');
    t.style.setProperty('--nivel', n / 5);
    t.dataset.tip = quente ? 'Pegando fogo! Cada acerto vale 2 estrelas, até errar uma' : `Acertos seguidos: ${n} de 5. No 5º, as estrelas valem o dobro`;
    t.setAttribute('role', 'img'); t.setAttribute('aria-label', t.dataset.tip);
  }
  /* som de vidro quebrando ("tring"), composição própria: notas agudas soltas e um chiado curto */
  function somVidro() {
    const a = audio(); if (!a) return;
    [96, 101, 99, 104, 98, 103].forEach((m, k) => tom(m, k * .035 + Math.random() * .02, .5 - k * .05, 'sine', .07));
    const n = Math.floor(a.sampleRate * .3), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
    const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = buf; f.type = 'highpass'; f.frequency.value = 4000; g.gain.value = .35;
    s.connect(f); f.connect(g); g.connect(master); s.start();
  }
  /* cópia do termômetro presa na tela, para animar por cima de tudo */
  function termoSolto(t, cls) {
    const r = t.getBoundingClientRect(), box = el('div', 'termo-box'), c = t.cloneNode(true);
    c.removeAttribute('data-tip'); c.className = cls; box.appendChild(c);
    box.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
    document.body.appendChild(box); return { box, c, r };
  }
  /* quebra: rachaduras, os cacos caem e entra um termômetro novo, vazio */
  function quebraTermo(t) {
    if (!t) return; somVidro();
    if (cfg.calmo || !t.animate) return poeTermo(t, 0, false);
    const { box, c, r } = termoSolto(t, 'termo n5 quebrado');
    c.insertAdjacentHTML('beforeend', '<svg class="racha" viewBox="0 0 40 100" aria-hidden="true"><path d="M20 6 L14 24 L25 36 L12 52 L22 64 L15 80 M25 36 L33 44 M12 52 L5 57" fill="none" stroke="#121212" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>');
    poeTermo(t, 0, false); t.style.opacity = '0';
    box.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateX(-3px) rotate(-5deg)', opacity: 1, offset: .15 }, { transform: 'translateX(3px) rotate(5deg)', opacity: 1, offset: .3 }, { transform: 'translate(14px,70px) rotate(35deg)', opacity: 0 }], { duration: 950, easing: 'ease-in', fill: 'forwards' }).onfinish = () => box.remove();
    estrelinhas(r.left + r.width / 2, r.top + r.height / 3, 10, 44, false);
    setTimeout(() => { t.style.opacity = ''; t.animate([{ transform: 'translateY(26px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 500, easing: 'cubic-bezier(.2,1.4,.4,1)' }); }, 800);
  }
  /* 5º acerto: o termômetro, cheio e tremendo, sai do lugar e vai para o centro da tela */
  function termoCentro(t, depois) {
    if (!t || cfg.calmo || !t.animate || !t.offsetWidth) return depois();
    const fundo = el('div', 'termo-fundo'); document.body.appendChild(fundo);
    const { box, c, r } = termoSolto(t, 'termo n5 treme-forte'); t.style.visibility = 'hidden';
    const dx = innerWidth / 2 - (r.left + r.width / 2), dy = innerHeight / 2 - (r.top + r.height / 2), zoom = Math.max(2, Math.min(5, innerHeight * .42 / r.height));
    somSuspense(1.7); let foi = false;
    const fim = () => { if (foi) return; foi = true; const rr = c.getBoundingClientRect(); estrelinhas(rr.left + rr.width / 2, rr.top + rr.height / 2, 34, 220, true); box.remove(); fundo.remove(); t.style.visibility = ''; depois(); };
    box.animate([{ transform: 'none' }, { transform: `translate(${dx}px,${dy}px) scale(${zoom})` }], { duration: 750, easing: 'cubic-bezier(.3,.7,.3,1.15)', fill: 'forwards' }).onfinish = () => { c.classList.add('brilha'); setTimeout(fim, 1100); };
    setTimeout(fim, 3500); /* segurança */
  }

  /* ---------- mercadinho de figurinhas (Tulio, 16/12) ----------
     Lojinha de fliperama com luzinhas piscando e o robô vendedor. Por ora só o pacotinho: 1 por 10 estrelas ou a promoção de 3 por 20.
     Embaixo de cada pacote, uma barrinha com quanto falta. Som de moeda de jogo antigo na compra.
     O robô tem poses (ROBO) e pode ter voz gravada (loja/voz/lista.json, frase -> arquivo); sem gravação, usa a voz do app. */
  const ROBO = { feliz: 'loja/robo-feliz.webp', animado: 'loja/robo-animado.webp', falando: 'loja/robo-falando.webp', calado: 'loja/robo-calado.webp' };
  Object.values(ROBO).forEach(src => { const im = new Image(); im.src = src; }); /* já baixa as poses, para trocar sem piscar */
  /* falas gravadas do robô (Magnific, 17/12): ficam em loja/voz/; enquanto o arquivo não existir, usa a voz do app */
  const FALA_ROBO = { ola: 'Olá! O que você vai querer hoje?', preco: 'Um pacotinho custa dez estrelas. Mas, juntando mais um pouquinho, você leva três pacotinhos por vinte estrelas!', compra: 'Oba! Aqui está! Boa sorte com as figurinhas!', faltam: 'Ainda faltam algumas estrelas. Faz mais umas tarefas e volta aqui!', tchau: 'Volte sempre, Rafa!' };
  const VOZ_ROBO = Object.fromEntries(Object.entries(FALA_ROBO).map(([k, t]) => [chaveFala(t), 'voz-' + k + '.mp3']));
  let vozRoboEl = null;
  function falaRobo(txt, depois) {
    if (vozRoboEl) { try { vozRoboEl.pause(); } catch (e) {} vozRoboEl = null; }
    const arq = VOZ_ROBO[chaveFala(txt)];
    if (!arq) return falar(txt, depois);
    try { speechSynthesis.cancel(); } catch (e) {}
    const a = new Audio('loja/voz/' + arq + '?v=2'); vozRoboEl = a; let foi = false;
    const fim = () => { if (foi) return; foi = true; if (vozRoboEl === a) vozRoboEl = null; if (depois) depois(); };
    const semGravacao = () => { if (foi) return; foi = true; if (vozRoboEl === a) vozRoboEl = null; falar(txt, depois); };
    a.onended = fim; a.onerror = semGravacao;
    const p = a.play(); if (p && p.catch) p.catch(semGravacao);
  }
  /* lojinha em pé (celular) e deitada (computador, tablet deitado): posições em % da imagem de cada uma */
  const CENA_LOJA = {
    v: { img: 'loja/cenario-v.webp', ar: '904/1250', balcao: 88.3, robo: [26, 52, 48],
      luzes: [[8, 6.4, 7.5], [21, 9.6, 7.5], [35, 10.9, 7.5], [50, 10.9, 7.5], [65, 10.9, 7.5], [79, 9.6, 7.5], [92, 6.4, 7.5], ...[21, 28, 35.5, 42.5, 50, 57, 64, 71, 78].map(x => [x, 38.4, 5])],
      neon: [30, 21.1, 40, 10.9] },
    h: { img: 'loja/cenario-h.webp', ar: '1024/579', balcao: 71, robo: [37, 27, 26],
      luzes: [[12, 4, 3.6], [21, 6, 3.6], [30, 6.5, 3.6], [39.5, 5.5, 3.6], [50, 4, 3.6], [60, 4, 3.6], [70, 6, 3.6], [79, 6.5, 3.6], [88, 4, 3.6], ...[32, 36.5, 41, 45.5, 50, 54.5, 59, 63.5, 68].map(x => [x, 31, 2.6])],
      neon: [37, 12, 26, 10] }
  };
  /* escolher qual figurinha vira especial: só as coladas, com fundo transparente, que ainda não têm todos os efeitos */
  function escolheEsp(escolheu) {
    const o = el('div', 'lj-escolhe'), w = el('div', 'wrap'), grade = el('div', 'lj-esc-grade');
    elegiveisEsp().forEach(i => { const b = btn(figHTML(i), () => { o.remove(); escolheu(i); }, 'lj-esc-fig', 'Escolher ' + MASCOTES.nome(i)); grade.appendChild(b); });
    w.append(el('h1', '', 'Qual vai virar especial?'), el('div', 'q menor', 'Toque na figurinha que você quer transformar'), grade, btn('← Voltar', () => o.remove(), 'big', 'Voltar sem comprar'));
    o.appendChild(w); document.body.appendChild(o);
  }
  /* transformação: a figurinha normal treme e vira especial, com luz, raios, música e confete */
  function transforma(i, t, depois) {
    const o = el('div', 'pacote revela lj-transforma'), raios = el('div', 'raios'), card = el('div', 'grande');
    card.innerHTML = figHTML(i, 'nova');
    const tit = el('h1', '', 'Transformando…'), sub = el('div', 'q menor', MASCOTES.nome(i));
    const bts = el('div', 'lj-bts escondido'); bts.append(btn('📒 Ver no álbum', () => { fecha(); depois(true); }, 'big estrelas', 'Abrir o álbum'), btn('Voltar ao mercadinho', () => { fecha(); depois(false); }, 'big pri', 'Voltar ao mercadinho'));
    const fecha = () => { o.remove(); document.querySelectorAll('canvas.confete').forEach(c => c.remove()); };
    o.append(tit, el('div', 'palco'), sub, bts); o.querySelector('.palco').append(raios, card); document.body.appendChild(o);
    const calmo = !!cfg.calmo;
    falar('Transformando!');
    setTimeout(() => { if (!calmo) { somSuspense(1.6); card.classList.add('treme'); } }, 500);
    setTimeout(() => {
      card.classList.remove('treme'); card.innerHTML = figHTML(i, 'nova', t); card.classList.add('revelada'); o.classList.add('luz', 'esp', t);
      tit.textContent = '✨ ' + RNOME[t] + '! ✨'; bts.classList.remove('escondido');
      somVitoria(); confetes(4500, 170); if (!calmo) setTimeout(() => somEspecial(t), 900);
      setTimeout(() => falar('Uau! ' + falaRara(MASCOTES.nome(i), t)), 1200);
    }, calmo ? 900 : 2300);
  }
  /* o pacotinho comprado sai da mão do robô, vai para o meio da tela, cresce e brilha (3 em leque na promoção) */
  function pacoteSurge(robo, qtd, depois) {
    if (cfg.calmo || !document.body.animate || !robo) return setTimeout(depois, 600);
    const r = robo.getBoundingClientRect(), x0 = r.left + r.width * .78, y0 = r.top + r.height * .55;
    const o = el('div', 'lj-ganhou', '<div class="lj-raios"></div>'); document.body.appendChild(o);
    const tam = Math.min(innerWidth * .34, innerHeight * .3, 220), cx = innerWidth / 2, cy = innerHeight / 2;
    for (let k = 0; k < qtd; k++) {
      const off = qtd > 1 ? (k - 1) : 0, im = el('img', 'lj-pac-voa'); im.src = 'loja/pacote-reto.webp'; im.alt = ''; im.style.width = tam + 'px'; o.appendChild(im);
      const xf = cx + off * tam * .62, yf = cy + Math.abs(off) * tam * .12, rf = off * 14;
      im.animate([
        { transform: `translate(${x0}px,${y0}px) translate(-50%,-50%) scale(.15) rotate(-20deg)`, opacity: 0 },
        { transform: `translate(${(x0 + xf) / 2}px,${Math.min(y0, yf) - 80}px) translate(-50%,-50%) scale(.7) rotate(${rf - 25}deg)`, opacity: 1, offset: .45 },
        { transform: `translate(${xf}px,${yf}px) translate(-50%,-50%) scale(1.12) rotate(${rf + 6}deg)`, opacity: 1, offset: .8 },
        { transform: `translate(${xf}px,${yf}px) translate(-50%,-50%) scale(1) rotate(${rf}deg)`, opacity: 1 }
      ], { duration: 1000, delay: k * 180, easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'both' });
    }
    setTimeout(() => { o.classList.add('brilha'); somEspecial('holo'); estrelinhas(cx, cy, 30, Math.min(innerWidth, innerHeight) * .4, true); }, 1000 + (qtd - 1) * 180);
    setTimeout(depois, 2200 + (qtd - 1) * 180);
  }
  /* estrelinhas flutuando devagar no fundo da lojinha (Tulio, 17/12): leves, atrás do robô */
  const CEU_LOJA = '<div class="lj-ceu" aria-hidden="true">' + [[8, 52, 0], [18, 30, 2.1], [30, 64, 4.3], [44, 40, 1.2], [58, 70, 3.4], [70, 34, .6], [82, 58, 2.8], [92, 44, 5.1], [24, 48, 6], [64, 54, 7.2]].map(([x, y, d], k) => `<i style="left:${x}%;top:${y}%;animation-delay:${d}s;animation-duration:${7 + (k % 3) * 1.5}s">${ESTR}</i>`).join('') + '</div>';
  /* na compra, as luzes piscam mais forte junto com a comemoração */
  const festaLuzes = cena => { if (!cena) return; cena.classList.add('lj-festa'); setTimeout(() => cena.classList.remove('lj-festa'), 4500); };
  const lojaDeitada = () => innerWidth > innerHeight && innerWidth >= 760;
  let lojaAberta = null; /* para redesenhar se a tela girar */
  addEventListener('resize', () => { if (!lojaAberta || !document.body.contains(lojaAberta.el)) return; if (lojaAberta.deitada !== lojaDeitada()) { clearTimeout(lojaAberta.t); lojaAberta.t = setTimeout(() => { if (lojaAberta && document.body.contains(lojaAberta.el) && !document.querySelector('.pacote')) loja(lojaAberta.voltar, true); }, 250); } });
  function loja(voltar, girou) {
    voltar = voltar || inicio;
    if (user && !albPronto) { window.__albEspera = () => loja(voltar); pagina(topoVolta(voltar), el('h1', '', '🛒 Mercadinho'), el('div', 'q menor', '☁️ Buscando as estrelas do Rafa na nuvem…'), el('div', 'sobre', 'Precisa de internet. Assim que chegarem, o mercadinho abre sozinho.'), btn('← Voltar', () => { window.__albEspera = null; voltar(); }, 'big')); sync(); return; }
    garanteLoja();
    const deitada = lojaDeitada(), C = CENA_LOJA[deitada ? 'h' : 'v'], [rx, ry, rw] = C.robo, [nx, ny, nw, nh] = C.neon;
    const cena = el('div', 'lj-cena ' + (deitada ? 'deitada' : 'em-pe'), `${C.luzes.map(([x, y, d], k) => `<i class="lj-luz" style="left:${x}%;top:${y}%;width:${d}%;animation-delay:${(k % 2) * .55}s"></i>`).join('')}<div class="lj-neon" style="left:${nx}%;top:${ny}%;width:${nw}%;height:${nh}%"><span>MERCADINHO</span></div>${CEU_LOJA}<img class="lj-robo" src="${ROBO.feliz}" alt="Robô vendedor da lojinha" draggable="false" style="left:${rx}%;top:${ry}%;width:${rw}%"><div class="lj-balcao" style="clip-path:inset(${C.balcao}% 0 0 0)"></div>`);
    cena.style.backgroundImage = `url(${C.img})`; cena.style.aspectRatio = C.ar;
    cena.setAttribute('role', 'img'); cena.setAttribute('aria-label', 'Mercadinho de figurinhas');
    /* fala do robô numa caixa de texto de videogame, embaixo da lojinha */
    const balaoB = el('div', 'lj-balao', `<span>${FALA_ROBO.ola}</span>`), balao = balaoB.querySelector('span'), robo = cena.querySelector('.lj-robo');
    const palco = el('div', 'lj-palco'); palco.append(cena, balaoB);
    let vez = 0, boca = null;
    const pose = p => { robo.src = ROBO[p] || ROBO.feliz; robo.dataset.pose = p; };
    /* falando: a boca abre e fecha (falando / calado) enquanto a voz toca */
    const fecha = (v, p) => { clearInterval(boca); boca = null; if (v === vez) pose(p || 'feliz'); };
    const diz = (txt, depois, depoisPose) => {
      const v = ++vez; balao.textContent = txt; balaoB.classList.remove('novo'); void balaoB.offsetWidth; balaoB.classList.add('novo');
      clearInterval(boca); let aberta = true; pose('falando'); boca = setInterval(() => { if (!robo.isConnected) return clearInterval(boca); aberta = !aberta; pose(aberta ? 'falando' : 'calado'); }, 190);
      robo.classList.remove('mexe'); void robo.offsetWidth; robo.classList.add('mexe');
      falaRobo(txt, () => { fecha(v, depoisPose); if (depois) depois(); });
      setTimeout(() => { if (v === vez && boca) fecha(v, depoisPose); }, 12000); /* segurança */
    };
    let comprando = false;
    const itens = el('div', 'lj-itens');
    const item = (qtd, preco, cheio) => {
      const s = saldo(), falta = Math.max(0, preco - s), livres = faltamAbrir(), pode = !falta && livres >= qtd && lojaPronta();
      const c = el('div', 'lj-item' + (qtd > 1 ? ' promo' : '') + (pode ? ' pode' : ''));
      const txt = livres < qtd ? (livres ? 'Faltam poucas figurinhas' : 'Álbum completo!') : falta ? faltamE(falta) : (faltamPac() ? 'Dá para comprar!' : 'Vem holográfica!');
      c.innerHTML = `${qtd > 1 ? '<span class="lj-etq">PROMOÇÃO</span>' : ''}<div class="lj-pacs"><img src="loja/pacote-${qtd}.webp" alt="" draggable="false"></div><b class="lj-nome">${qtd === 1 ? '1 pacotinho' : '3 pacotinhos'}</b><div class="lj-preco">${cheio ? `<s>${cheio}</s>` : ''}${MOEDA}<b>${preco}</b></div><div class="lj-falta" data-tip="${esc(txt)}"><i style="width:${Math.min(100, s / preco * 100)}%"></i></div><span class="lj-ftxt">${txt}</span>`;
      c.appendChild(btn('Comprar', () => compra(qtd, preco, c), pode ? 'pri lj-compra' : 'lj-compra nao', qtd === 1 ? 'Comprar 1 pacotinho por 10 estrelas' : 'Comprar 3 pacotinhos por 20 estrelas (promoção)'));
      return c;
    };
    itens.append(item(1, PRECO1), item(3, PRECO3, PRECO1 * 3));
    /* figurinha especial: 35 estrelas, ele escolhe qual das dele vira especial */
    const itemEsp = () => {
      const s = saldo(), falta = Math.max(0, PRECO_ESP - s), el1 = elegiveisEsp(), pode = !falta && el1.length && lojaPronta();
      const c = el('div', 'lj-item lj-item-esp' + (pode ? ' pode' : ''));
      const txt = !el1.length ? 'Cole figurinhas no álbum primeiro' : falta ? faltamE(falta) : 'Dá para comprar!';
      const amostra = '<img class="lj-bilhete" src="loja/icones/figurinha-especial.webp" alt="Figurinha especial" draggable="false">'; /* ícone novo (Tulio, 19/12) */
      c.innerHTML = `<span class="lj-etq esp">ESPECIAL</span><div class="lj-esp-l">${amostra}</div><div class="lj-esp-r"><b class="lj-nome">Figurinha especial</b><span class="lj-sub">Você escolhe qual</span><div class="lj-preco">${MOEDA}<b>${PRECO_ESP}</b></div><div class="lj-falta" data-tip="${esc(txt)}"><i style="width:${Math.min(100, s / PRECO_ESP * 100)}%"></i></div><span class="lj-ftxt">${txt}</span></div>`;
      c.querySelector('.lj-esp-r').appendChild(btn('Comprar', () => compraEsp(c), pode ? 'pri lj-compra' : 'lj-compra nao', 'Comprar: escolha uma figurinha sua para virar especial, por 35 estrelas'));
      return c;
    };
    itens.append(itemEsp());
    /* prêmios (filme, música e os que os adultos cadastram): "Só uma vez" some depois de comprado, "Só hoje" vale no dia, "Sempre" pode comprar de novo */
    const itemPremio = it => {
      const pr = precoDe(it), promo = pr < it.preco, s = saldo(), falta = Math.max(0, pr - s), pode = !falta && lojaPronta();
      const c = el('div', 'lj-item lj-item-esp lj-item-filme' + (pode ? ' pode' : ''));
      const txt = falta ? faltamE(falta) : 'Dá para comprar!', pa = promoAdulto(it), etq = promo ? (pa ? (pa.tipo === 'semana' ? 'PROMOÇÃO ATÉ DOMINGO' : 'PROMOÇÃO DE HOJE') : 'PROMOÇÃO DE HOJE') : it.val === 'uma' ? 'SÓ UMA VEZ' : it.val === 'hoje' ? 'SÓ HOJE' : it.val === 'semana' ? 'MISSÃO DA SEMANA' : '';
      if (promo) c.classList.add('promo');
      const fig = icItem(it) ? `<img class="lj-bilhete" src="${esc(icItem(it))}" alt="${esc(it.nome)}" draggable="false">` : `<div class="lj-emoji" aria-hidden="true">${esc(it.ic || '🎁')}</div>`;
      c.innerHTML = `${etq ? `<span class="lj-etq esp" data-tip="${esc(promo ? 'Está mais barato agora' : VALIDADE_DICA[it.val] || '')}">${etq}</span>` : ''}<div class="lj-esp-l">${fig}</div><div class="lj-esp-r"><b class="lj-nome">${esc(it.nome)}</b><span class="lj-sub" data-tip="${esc(VALIDADE_DICA[it.val] || '')}">${it.val === 'uma' ? 'Vale uma vez' : it.val === 'hoje' ? 'Só hoje' : it.val === 'semana' ? 'Uma vez por semana, volta na segunda' : 'Pode comprar mais de uma vez'}</span><div class="lj-preco">${promo ? `<s>${it.preco}</s>` : ''}${MOEDA}<b>${pr}</b></div><div class="lj-falta" data-tip="${esc(txt)}"><i style="width:${Math.min(100, s / pr * 100)}%"></i></div><span class="lj-ftxt">${txt}</span></div>`;
      c.querySelector('.lj-esp-r').appendChild(btn('Comprar', () => compraPremio(it, c), pode ? 'pri lj-compra' : 'lj-compra nao', `Comprar ${it.nome} por ${pr} estrelas${it.val === 'uma' ? '. Vale uma vez' : it.val === 'hoje' ? '. Só hoje' : ''}`));
      const ehDesejo = (figs().desejo || {}).id === it.id; if (ehDesejo) c.classList.add('desejo');
      c.querySelector('.lj-esp-r').appendChild(btn(ehDesejo ? '⭐ Meu desejo' : '☆ Quero este', () => {
        const a = figs(); if (ehDesejo) { a.desejo = { id: null, em: Date.now() }; salvaAlb(); loja(voltar, true); return; }
        a.desejo = { id: it.id, em: Date.now() }; salvaAlb(); loja(voltar, true);
        setTimeout(() => diz(saldo() >= pr ? `Você já pode comprar ${it.nome}!` : `Boa escolha! Faltam ${pr - saldo()} estrelas para ${it.nome}. Eu te aviso nas tarefas!`, null, 'animado'), 200);
      }, 'sm lj-desejo' + (ehDesejo ? ' on' : ''), ehDesejo ? 'Este é o item que você quer. Toque para tirar' : 'Escolher este item como o seu desejo: o robô avisa nas tarefas quanto falta'));
      return c;
    };
    const vis = itensVisiveis().sort((a, b) => (a.dono === 'base') - (b.dono === 'base') ? ((b.dono === 'base') - (a.dono === 'base')) : (a.criado || 0) - (b.criado || 0));
    vis.forEach(it => { const c = itemPremio(it); c.dataset.item = it.id; itens.append(c); });
    function compraPremio(it, card) {
      if (comprando) return;
      if (!lojaPronta()) return diz(soTeste ? 'Esta conta é só de teste. Aqui não dá para comprar.' : 'Espere um pouquinho, estou contando suas estrelas.');
      if (it.val === 'uma' && premioComprado(it.id)) return;
      if (it.val === 'semana' && compradoSemana(it.id)) return;
      const pr = precoDe(it), eraDesejo = (figs().desejo || {}).id === it.id;
      if (saldo() < pr) { card.classList.remove('balanca'); void card.offsetWidth; card.classList.add('balanca'); return diz(FALA_ROBO.faltam); }
      comprando = true;
      const a = figs(); a.gasto = (a.gasto || 0) + pr; const novoP = { id: it.val === 'uma' ? it.id : it.id + '-' + Date.now(), item: it.id, nome: it.nome, ic: icItem(it), preco: pr, ...(pr < it.preco ? { promo: 1 } : {}), em: Date.now(), conta: nomeUser(), ...(it.dono !== 'base' && it.donoNome ? { de: it.donoNome } : {}) }; a.premios = (a.premios || []).concat(novoP); anotaCompra(a, { o: 'premio', item: it.id, nome: it.nome, ic: icItem(it), preco: pr, ...(pr < it.preco ? { promo: 1 } : {}), ...(it.dono !== 'base' && it.donoNome ? { de: it.donoNome } : {}) }); salvaAlb();
      const sF = document.querySelector('.saldo.fixo');
      voaMoedas(sF, card.querySelector('.lj-preco'), pr >= 100 ? 8 : 6); somMoeda(); atualizaSaldo(sF);
      card.classList.add('comprou'); pose('animado'); festaLuzes(cena); if (diverte()) explosaoDe(card.querySelector('.lj-esp-l'));
      if ((a.desejo || {}).id === it.id) { a.desejo = { id: null, em: Date.now() }; salvaAlb(); }
      /* depois da compra (Tulio, 19/12): vai para a mochila e aparece "Mostre para um adulto" */
      let foi = false; const volta = () => { if (foi) return; foi = true; comprando = false; telaUsar(novoP, () => loja(voltar, true), true); };
      const fraseC = ehMusica(novoP) ? 'Oba! Hora da música! Escolha sua música!' : `Oba! ${it.nome} é seu! Guardei na sua mochila. Mostre para um adulto!`;
      /* comemoração do desejo (Tulio, 19/12): quando compra o item que ele escolheu, festa maior com o robô */
      if (eraDesejo) { setTimeout(() => festaDesejo(it, () => diz(fraseC, () => setTimeout(volta, 900), 'animado')), 600); setTimeout(volta, 16000); return; }
      setTimeout(() => diz(fraseC, () => setTimeout(volta, 900), 'animado'), 700);
      setTimeout(volta, 12000); /* segurança, se a voz não terminar */
    }
    function compraEsp(card) {
      if (comprando) return;
      if (!lojaPronta()) return diz(soTeste ? 'Esta conta é só de teste. Aqui não dá para comprar.' : 'Espere um pouquinho, estou contando suas estrelas.');
      if (!elegiveisEsp().length) return diz('Primeiro cole figurinhas no seu álbum. Depois volte aqui para deixar uma especial!');
      if (saldo() < PRECO_ESP) { card.classList.remove('balanca'); void card.offsetWidth; card.classList.add('balanca'); return diz(FALA_ROBO.faltam); }
      diz('Escolha a figurinha que vai virar especial!', null, 'animado');
      escolheEsp(i => {
        if (saldo() < PRECO_ESP) return diz(FALA_ROBO.faltam);
        comprando = true;
        const a = figs(), t = tipoEsp(i); a.gasto = (a.gasto || 0) + PRECO_ESP; a.raras = a.raras || []; a.raras.push({ id: MASCOTES.id(i), t, n: a.raras.length, comprada: 1 }); anotaCompra(a, { o: 'especial', nome: 'Figurinha especial (' + MASCOTES.id(i) + ', ' + t + ')', ic: 'loja/icones/figurinha-especial.webp', preco: PRECO_ESP }); salvaAlb();
        somMoeda(); atualizaSaldo(document.querySelector('.saldo.fixo')); pose('animado'); festaLuzes(cena);
        transforma(i, t, irAlbum => { lojaAberta = null; if (irAlbum) album(() => loja(voltar, true), MASCOTES.livro(i)); else loja(voltar, true); });
      });
    }
    function compra(qtd, preco, card) {
      if (comprando) return;
      const livres = faltamAbrir();
      if (!lojaPronta()) return diz(soTeste ? 'Esta conta é só de teste. Aqui não dá para comprar.' : 'Espere um pouquinho, estou contando suas estrelas.');
      if (livres < qtd) return diz(livres ? 'Faltam poucas figurinhas no seu álbum. Leve o pacotinho de um!' : 'Você já tem todas as figurinhas e todas as holográficas! Parabéns!', null, 'animado');
      if (saldo() < preco) { card.classList.remove('balanca'); void card.offsetWidth; card.classList.add('balanca'); return diz(FALA_ROBO.faltam); }
      comprando = true;
      const a = figs(); a.gasto = (a.gasto || 0) + preco; a.comprados = (a.comprados || 0) + qtd; anotaCompra(a, { o: 'pacote', nome: qtd > 1 ? qtd + ' pacotinhos (promoção)' : '1 pacotinho', ic: 'loja/pacote-' + qtd + '.webp', preco, qtd }); salvaAlb();
      const sF = document.querySelector('.saldo.fixo');
      /* compra (Tulio, 17/12): as estrelas-moeda saem do saldo e vão para o preço, o robô comemora
         e o pacotinho sai da mão dele, cresce e brilha no meio da tela; depois ele abre o pacotinho */
      voaMoedas(sF, card.querySelector('.lj-preco'), qtd > 1 ? 6 : 4); somMoeda(); atualizaSaldo(sF);
      card.classList.add('comprou'); pose('animado'); festaLuzes(cena); if (diverte()) explosaoDe(card.querySelector('.lj-pacs'));
      let foi = false, falou = false, mostrou = false; const abre = () => { if (foi) return; foi = true; document.querySelectorAll('.lj-ganhou').forEach(x => x.remove()); abrePacotes(() => loja(voltar, true)); };
      const talvez = () => { if (falou && mostrou) setTimeout(abre, 400); };
      setTimeout(() => { diz(qtd > 1 ? 'Boa! Você economizou!' : FALA_ROBO.compra, () => { falou = true; talvez(); }, 'animado'); pacoteSurge(robo, qtd, () => { mostrou = true; talvez(); }); }, 700);
      setTimeout(abre, 9000); /* segurança, se a voz não terminar */
    }
    const sai = () => { lojaAberta = null; clearInterval(boca); falaRobo(FALA_ROBO.tchau); voltar(); };
    const pend = paraAbrir();
    const lado = el('div', 'lj-lado'); lado.append(...[pend ? btn(`🎁 Abrir pacotinho${pend > 1 ? 's (' + pend + ')' : ''}`, () => abrePacotes(() => loja(voltar)), 'big pri') : null, itens, btn('← Voltar', sai, 'big')].filter(Boolean));
    const l = el('div', 'loja'); l.append(palco, lado);
    const w = pagina(topoVolta(sai), l);
    w.classList.add('wrap-loja'); poeSaldo();
    lojaAberta = { el: l, deitada, voltar };
    if (girou) return; /* só girou a tela: não cumprimenta de novo */
    const s0 = saldo(), livres = faltamAbrir();
    /* itens novos (Tulio, 19/12): quando um adulto cadastra um item, o robô avisa na próxima visita */
    const novos = novidadesLoja(vis);
    const ph = promoHoje(), itPh = ph && vis.find(x => x.id === ph.id);
    const fPromo = itPh ? `Hoje tem promoção: ${itPh.nome} por ${ph.preco} estrelas, só hoje!` : '';
    if (novos.length) { pose('animado'); mostraNovidade(novos, () => { if (fPromo && robo.isConnected) diz(fPromo, null, 'animado'); else if (robo.isConnected) pose('feliz'); }); return; }
    if (fPromo) { setTimeout(() => { if (robo.isConnected) diz('Olá! ' + fPromo, null, 'animado'); }, 450); return; }
    setTimeout(() => { if (!robo.isConnected) return; diz(FALA_ROBO.ola, () => { if (robo.isConnected && lojaPronta() && livres >= 3 && s0 < PRECO3) setTimeout(() => { if (robo.isConnected && vez === 1) diz(FALA_ROBO.preco); }, 400); }); }, 450);
  }
  /* novidade no Mercadinho (Tulio, 25/12): ao abrir a loja, o item novo aparece grande com "Tem novidade!" e depois voa para o lugar dele na lista.
     Guarda os itens já mostrados neste aparelho, por conta (a chave antiga, lojaVista, só tinha a data da última visita). */
  function novidadesLoja(vis) {
    const suf = user ? '.' + user.id : '', K = 'aulas.lojaVistos' + suf, meus = vis.filter(it => it.dono !== 'base');
    let vistos = null; try { vistos = JSON.parse(localStorage.getItem(K)); } catch (e) {}
    if (!Array.isArray(vistos)) { /* primeira vez: vale a data da última visita ou, em aparelho novo, só o que é da última semana */
      const desde = Number(localStorage.getItem('aulas.lojaVista' + suf) || 0) || Date.now() - 7 * 864e5;
      vistos = meus.filter(it => (it.criado || 0) <= desde).map(it => it.id);
    }
    const novos = meus.filter(it => !vistos.includes(it.id));
    if (!sand) try { localStorage.setItem(K, JSON.stringify(vistos.concat(novos.map(it => it.id)))); } catch (e) {}
    return novos;
  }
  function mostraNovidade(novos, depois) {
    const calmo = cfg.calmo || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches), mostra = novos.slice(-3), um = novos.length === 1; /* no máximo 3 na tela, os mais novos */
    const w = el('div', 'novidade' + (calmo ? ' calmo' : ''), `<div class="nv-luz"></div><div class="nv-tit">Tem novidade!</div><div class="nv-itens n${mostra.length}">${mostra.map(it => `<div class="nv-item" data-item="${esc(it.id)}">${icItem(it) ? `<img src="${esc(icItem(it))}" alt="" draggable="false">` : `<span class="lj-emoji">${esc(it.ic || '🎁')}</span>`}<b>${esc(it.nome)}</b></div>`).join('')}</div><img class="nv-robo" src="${ROBO.animado}" alt="Robô do Mercadinho" draggable="false">`);
    w.setAttribute('role', 'button'); w.setAttribute('aria-label', 'Tem novidade no Mercadinho: ' + mostra.map(it => it.nome).join(', ') + '. Toque para continuar'); w.tabIndex = 0;
    document.body.appendChild(w); w.focus({ preventScroll: true });
    somEspecial('holo'); if (diverte() && !calmo) setTimeout(() => explosaoDe(w.querySelector('.nv-item')), 500);
    const cartao = id => [...document.querySelectorAll('.lj-item[data-item]')].find(c => c.dataset.item === id);
    let foi = false;
    const vai = () => {
      if (foi) return; foi = true;
      const c0 = cartao(mostra[0].id); if (c0) c0.scrollIntoView({ block: 'center' }); /* a lista pode estar mais embaixo na tela */
      w.classList.add('sai');
      if (!calmo) w.querySelectorAll('.nv-item').forEach(n => {
        const c = cartao(n.dataset.item), alvo = c && c.querySelector('.lj-esp-l'); if (!alvo) return;
        const a = n.getBoundingClientRect(), b = alvo.getBoundingClientRect(), k = Math.min(1, b.width / a.width);
        n.animate([{ transform: 'none', opacity: 1 }, { opacity: 1, offset: .85 }, { transform: `translate(${b.left + b.width / 2 - a.left - a.width / 2}px,${b.top + b.height / 2 - a.top - a.height / 2}px) scale(${k})`, opacity: 0 }], { duration: 900, easing: 'cubic-bezier(.5,0,.4,1)', fill: 'forwards' });
      });
      setTimeout(() => { w.remove(); mostra.forEach(it => { const c = cartao(it.id); if (c) { c.classList.add('chegou'); setTimeout(() => c.classList.remove('chegou'), 3000); } }); depois(); }, calmo ? 300 : 900);
    };
    w.onclick = vai; w.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') { e.preventDefault(); vai(); } };
    const t0 = Date.now(); /* fica pelo menos uns 4 s, mesmo se a voz acabar antes */
    falar(`Tem novidade no Mercadinho! ${um ? novos[0].nome + '!' : 'Chegaram itens novos!'}`, () => setTimeout(vai, Math.max(600, 4000 - (Date.now() - t0))));
    setTimeout(vai, 9000); /* segurança, se a voz não terminar */
  }
  /* tela da missão da semana (Tulio, 19/12): o robô capitão diante do telão; as listras da tela somem e aparece a missão.
     Sem missão (desligada), o telão fica só com as listras e "Ainda não tem missão". */
  /* o texto do telão segue a mesma inclinação da tela desenhada no fundo (Tulio, 19/12: "perspectiva é inclinada"):
     o telão é desenhado em 400x250 e uma transformação projetiva (matrix3d) leva os 4 cantos para os 4 cantos da tela do fundo */
  const CANTOS_TELA = [[55.3, 25.0], [80.6, 22.2], [80.4, 54.9], [55.4, 53.8]]; /* % do fundo (1344x756): sup. esq., sup. dir., inf. dir., inf. esq. */
  function matrizQuad(w, h, q) {
    const adj = m => [m[4] * m[8] - m[5] * m[7], m[2] * m[7] - m[1] * m[8], m[1] * m[5] - m[2] * m[4], m[5] * m[6] - m[3] * m[8], m[0] * m[8] - m[2] * m[6], m[2] * m[3] - m[0] * m[5], m[3] * m[7] - m[4] * m[6], m[1] * m[6] - m[0] * m[7], m[0] * m[4] - m[1] * m[3]];
    const mul = (a, b) => { const c = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { let t = 0; for (let k = 0; k < 3; k++) t += a[3 * i + k] * b[3 * k + j]; c[3 * i + j] = t; } return c; };
    const mv = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
    const base = p => { const m = [p[0][0], p[1][0], p[2][0], p[0][1], p[1][1], p[2][1], 1, 1, 1], v = mv(adj(m), [p[3][0], p[3][1], 1]); return mul(m, [v[0], 0, 0, 0, v[1], 0, 0, 0, v[2]]); };
    const t = mul(base(q), adj(base([[0, 0], [w, 0], [w, h], [0, h]]))), n = t.map(x => x / t[8]);
    return `matrix3d(${[n[0], n[3], 0, n[6], n[1], n[4], 0, n[7], 0, 0, 1, 0, n[2], n[5], 0, n[8]].join(',')})`;
  }
  function encaixaTela(cena) {
    const tela = cena.querySelector('.tm-tela'); if (!tela) return;
    const faz = () => { const W = cena.clientWidth, H = cena.clientHeight; if (!W || !H) return; tela.style.transform = matrizQuad(400, 250, CANTOS_TELA.map(([x, y]) => [x / 100 * W, y / 100 * H])); };
    faz(); if (window.ResizeObserver) { const ro = new ResizeObserver(() => { if (!cena.isConnected) return ro.disconnect(); faz(); }); ro.observe(cena); }
  }
  /* medidor em cima da missão (Tulio, 19/12): estrelas ganhas na semana x meta e quanto falta; desligada fica cinza e vazia */
  function medidorMissao(mi, cls) {
    if (!mi) return `<span class="medidor-missao off${cls ? ' ' + cls : ''}"><span class="mm-ic" aria-hidden="true">⭐</span><span class="mm-barra"><i style="width:0%"></i></span><b>0 / ?</b><span class="mm-f">Sem missão</span></span>`;
    const pct = Math.min(100, Math.round(mi.tem / mi.meta * 100));
    return `<span class="medidor-missao${mi.falta ? '' : ' ok'}${cls ? ' ' + cls : ''}" data-tip="Estrelas ganhas nesta semana para a missão"><span class="mm-ic" aria-hidden="true">⭐</span><span class="mm-barra"><i style="width:${pct}%"></i></span><b>${mi.tem} / ${mi.meta}</b><span class="mm-f">${mi.falta ? faltamE(mi.falta) : 'Cumprida!'}</span></span>`;
  }
  function telaMissao(voltar) {
    const mi = missaoSemana(), calmo = cfg.calmo || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    const conteudoTela = mi ? `<div class="tm-etq">MISSÃO DA SEMANA</div><img class="tm-ic" src="${mi.ic}" alt="" draggable="false"><div class="tm-filme">Filme do fim de semana:<b>${esc(mi.nome)}</b></div><div class="tm-falta">${mi.falta ? faltamE(mi.falta) + ' para o filme!' : 'Missão cumprida! O filme está liberado!'}</div>` : `<div class="tm-etq">MISSÃO DA SEMANA</div><div class="tm-vazio">Ainda não tem missão</div>`;
    /* camadas separadas (Tulio, 19/12): fundo da sala de comando, telão com listras por cima da tela do fundo, e o comandante com fundo transparente na frente */
    const cena = el('div', 'tm-cena' + (mi ? ' tem' : ' vazia') + (calmo ? ' calmo' : ''), `<img class="tm-fundo" src="loja/missao-fundo.webp" alt="" draggable="false"><div class="tm-tela"><div class="tm-conteudo">${conteudoTela}</div><div class="tm-listras" aria-hidden="true"></div></div><img class="tm-robo" src="loja/comandante/${!mi ? 'pensando' : mi.falta ? 'apontando' : 'comemorando'}.webp" alt="Robô comandante" draggable="false">`);
    cena.setAttribute('role', 'img'); cena.setAttribute('aria-label', mi ? `Missão da semana: filme ${mi.nome}. ${mi.tem} de ${mi.meta} estrelas.` : 'Missão da semana: ainda não tem missão');
    const info = mi ? el('div', 'tm-info', `<b>Filme do fim de semana: ${esc(mi.nome)}</b><span class="tm-info-f">${mi.falta ? faltamE(mi.falta) + ' para o filme!' : 'Missão cumprida! O filme está liberado!'}</span>`) : null;
    const med = el('div', 'tm-medidor'); med.innerHTML = medidorMissao(mi, 'grande');
    const meds = el('div', 'tm-medalhas', `<b>Minhas medalhas</b>${tiraMedalhas('tm-med-lista', true)}<small>${missoesFeitas() ? 'Cada missão cumprida vale uma medalha nova.' : 'Cumpra a missão da semana para ganhar a primeira medalha!'}</small>`);
    pagina(topoVolta(voltar), med, cena, info, meds, btn('← Voltar', voltar, 'big'));
    encaixaTela(cena);
    if (!mi) return falaRobo('Ainda não tem missão. Quando tiver, eu mostro aqui!');
    setTimeout(() => { cena.classList.add('abre'); setTimeout(() => falaRobo(mi.falta ? `Comandante chamando! A missão da semana é o filme ${mi.nome}. Faltam ${mi.falta} estrelas!` : `Missão cumprida! O filme ${mi.nome} está liberado para o fim de semana!`), calmo ? 0 : 900); }, calmo ? 0 : 1100);
  }
  function festaDesejo(it, depois) {
    const ic = icItem(it), w = el('div', 'festa-desejo', `<div class="fd-luz"></div>${ic ? `<img class="fd-item" src="${esc(ic)}" alt="">` : `<div class="fd-item lj-emoji">${esc(it.ic || '🎁')}</div>`}<img class="fd-robo" src="${ROBO.animado}" alt="Robô comemorando" draggable="false"><div class="fd-txt">Você conseguiu o seu desejo!</div>`);
    document.body.appendChild(w); if (diverte()) explosaoDe(w.querySelector('.fd-item')); somEspecial('holo');
    let foi = false; const fim = () => { if (foi) return; foi = true; w.classList.add('sai'); setTimeout(() => { w.remove(); depois(); }, 350); };
    w.onclick = fim; falaRobo(`Uhuu! Você conseguiu o seu desejo: ${it.nome}!`, () => setTimeout(fim, 600)); setTimeout(fim, 7000);
  }
  /* robô do desejo nas questões (Tulio, 19/12): aparece de vez em quando (a cada 10 estrelas a menos, ou quando já dá para comprar),
     diz quanto falta e lembra de tentar não errar; a barrinha mostra quanto ele já juntou */
  function roboDesejo(depois) {
    if (!S || S.teste || sand) return depois();
    const it = desejoAtual(), mi = it ? null : missaoSemana(); if (!it && !mi) return depois();
    const a = figs(); a.desejo = a.desejo || { id: null, em: 0 };
    let k, falta, tem, meta, nome, ic, txtOk;
    if (it) { meta = precoDe(it); tem = Math.min(saldo(), meta); falta = Math.max(0, meta - saldo()); nome = it.nome; ic = icItem(it); k = 'avisou'; txtOk = `Uhuu! Você já tem estrelas para ${nome}! Quando terminar, passe no Mercadinho!`; }
    else { meta = mi.meta; tem = Math.min(mi.tem, meta); falta = mi.falta; nome = 'o filme ' + mi.nome; ic = mi.ic; k = 'missao_' + iniSemana(); txtOk = `Missão cumprida! O filme ${mi.nome} está liberado para o fim de semana!`; }
    const marco = falta === 0 ? 0 : Math.ceil(falta / 10) * 10, ult = a.desejo[k];
    if (ult != null && (falta === 0 ? ult === 0 : marco >= ult)) return depois();
    a.desejo[k] = marco; salvaAlb();
    const txt = falta === 0 ? txtOk : `Eita! Agora faltam só ${falta} ${falta === 1 ? 'estrela' : 'estrelas'} para ${nome}! Tente não errar para ganhar mais estrelas!`;
    const pct = Math.min(100, Math.round(tem / meta * 100));
    const w = el('div', 'robo-desejo', `<img class="rd-robo" src="${ROBO.falando}" alt="Robô do Mercadinho" draggable="false"><div class="rd-balao"><div class="rd-txt">${esc(txt)}</div><div class="rd-meta">${ic ? `<img src="${esc(ic)}" alt="">` : ''}<div class="rd-barra"><i style="width:${pct}%"></i></div><b>${tem}/${meta}</b></div></div>`);
    document.body.appendChild(w);
    let foi = false; const fim = () => { if (foi) return; foi = true; w.classList.add('sai'); setTimeout(() => { w.remove(); depois(); }, 300); };
    w.onclick = fim;
    const img = w.querySelector('.rd-robo'); let ab = true; const boca = setInterval(() => { if (!img.isConnected) return clearInterval(boca); ab = !ab; img.src = ab ? ROBO.falando : ROBO.calado; }, 190);
    if (cfg.calmo) { clearInterval(boca); img.src = ROBO.feliz; setTimeout(fim, 3500); }
    else falaRobo(txt, () => { clearInterval(boca); img.src = ROBO.feliz; setTimeout(fim, 900); });
    setTimeout(() => { clearInterval(boca); fim(); }, 11000); /* segurança */
  }
  /* tilintar das especiais: arpejo subindo (holo tem mais notas) */
  function somEspecial(t) { const ns = t === 'holo' ? [72, 76, 79, 84, 88, 91] : t === 'ouro' ? [72, 76, 79, 84] : [74, 79, 83]; ns.forEach((n, k) => tom(n, k * .07, .35, 'triangle', .09)); }
  function somCola() { tom(72, 0, .12, 'sine', .18); tom(79, .07, .22, 'sine', .14); }

  /* confetes caindo (canvas por cima de tudo, não bloqueia o toque) */
  function confetes(dur, qtd, origem) {
    const cv = el('canvas', 'confete'), g = cv.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1);
    const W = innerWidth, H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; g.scale(dpr, dpr); document.body.appendChild(cv);
    const cores = ['#E9D4FA', '#D6EEF9', '#CDEFD4', '#FBE7A6', '#FFE2DE', '#77DB89', '#E5484D', '#2a62c9', '#121212'];
    const calmo = !!cfg.calmo, n = calmo ? Math.round(qtd / 4) : qtd, ps = [];
    for (let i = 0; i < n; i++) {
      const o = origem ? { x: origem.x, y: origem.y, vx: (Math.random() - .5) * 9, vy: -Math.random() * 9 - 3 } : { x: Math.random() * W, y: -20 - Math.random() * H * .6, vx: (Math.random() - .5) * 2, vy: Math.random() * 2 + 1.5 };
      ps.push(Object.assign(o, { r: Math.random() * 6.3, vr: (Math.random() - .5) * .3, w: 7 + Math.random() * 7, h: 10 + Math.random() * 8, c: cores[i % cores.length], bola: Math.random() < .3, os: Math.random() * 6.3 }));
    }
    const t0 = performance.now(), lento = calmo ? .5 : 1;
    const passo = agora => {
      const t = agora - t0; g.clearRect(0, 0, W, H); g.globalAlpha = Math.max(0, Math.min(1, (dur - t) / 600));
      for (const p of ps) {
        p.vy += (origem ? .32 : .05) * lento; p.vy = Math.min(p.vy, 6 * lento); p.x += (p.vx + Math.sin(t / 300 + p.os) * .8) * lento; p.y += p.vy * lento; p.r += p.vr * lento;
        g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.strokeStyle = '#121212'; g.lineWidth = 1;
        if (p.bola) { g.beginPath(); g.arc(0, 0, p.w / 2, 0, 7); g.fill(); g.stroke(); } else { const sx = Math.abs(Math.cos(t / 200 + p.os)); g.fillRect(-p.w / 2 * sx, -p.h / 2, p.w * sx, p.h); g.strokeRect(-p.w / 2 * sx, -p.h / 2, p.w * sx, p.h); }
        g.restore();
      }
      if (t < dur) requestAnimationFrame(passo); else cv.remove();
    };
    requestAnimationFrame(passo);
  }

  /* figurinha nova (modelo do Figma, 16/12): cartão branco, moldura e fundo do tema, personagem recortado saindo pelo topo, logo do tema, número e nome.
     Medidas em pixels do cartão de 180 x 250 (estilos .fg em styles.css). Tema sem cadastro cai no visual de Toy Story. */
  const TEMAS_FIG = { 'Sonic': ['sonic', 'sonic'], 'Mario': ['mario', 'mario'], 'Bluey': ['bluey', 'bluey'], 'Bob Esponja': ['bob', 'bob-esponja'], 'Gumball': ['gumball', 'gumball'], 'Homem-Cão': ['dogman', 'homem-cao'], 'O primeiro gato no espaço': ['gato', 'gato-no-espaco'], 'Toy Story': ['toy', 'toy-story'], 'Corre do Monstro': ['corre', 'corre-do-monstro'], 'Monstros fugindo': ['corre', 'corre-do-monstro', 'Fugindo'], 'Monstros derrotados': ['corre', 'corre-do-monstro', 'Derrotados'],
    /* álbum 3 (Tulio, 26/12) */
    'Mussoumano': ['mussoumano', 'mussoumano'], 'Mundo do Sonic 2': ['sonic-2', 'sonic-2'], 'Donkey Kong': ['donkey-kong', 'donkey-kong'], 'Shrek': ['shrek', 'shrek'], 'Carros': ['carros', 'carros'], 'Os Incríveis': ['os-incriveis', 'os-incriveis'], 'Up': ['up', 'up'], 'Kung Fu Panda': ['kung-fu-panda', 'kung-fu-panda'],
    'Pokémon 1': ['pokemon-1', 'pokemon', '1'], 'Pokémon 2': ['pokemon-2', 'pokemon', '2'], 'Pokémon 3': ['pokemon-3', 'pokemon', '3'] }; /* o 3º é o nome escrito ao lado do logo */
  const figHTML = (i, extra, rara) => {
    const [h, x, y, ar, pt, pl, pr] = MASCOTES.pos(i) || [220, 90, 0, .8], tm = TEMAS_FIG[MASCOTES.tema(i)] || TEMAS_FIG['Toy Story'];
    const st = `--h:${h};--x:${x};--y:${y};--ar:${ar}` + (pt != null ? `;--pt:${pt}` : '') + (pl != null ? `;--pl:${pl}` : '') + (pr != null ? `;--pr:${pr}` : '');
    return `<div class="fig fn${extra ? ' ' + extra : ''}${rara ? ' rara ' + rara : ''}" data-i="${i}"><div class="fg t-${tm[0]}" style="${st}"><div class="fg-card"></div><div class="fg-painel"></div>${MASCOTES.cena(i) ? `<div class="fg-fundo cena" role="img" aria-label="${esc(MASCOTES.nome(i))}" style="background-image:url('${MASCOTES.src(i)}')"></div>${rara ? `<div class="fg-foil cena ${rara}"></div>` : ''}` : `<div class="fg-fundo"${MASCOTES.fundo(i) ? ` style="background-image:url('figurinhas/fundos/${MASCOTES.fundo(i)}.webp')"` : ''}></div>${rara ? `<div class="fg-foil ${rara}"></div>` : ''}<div class="fg-pers"><div class="fg-p">${comFx(i, rara, true)}</div></div>`}<img class="fg-logo" src="figurinhas/logos/${tm[1]}.webp" alt=""><span class="fg-num${MASCOTES.num(i) > 99 ? ' tres' : ''}"><span class="fg-n">${MASCOTES.num(i)}</span></span><span class="fg-nome" style="--nf:${Math.max(6.5, Math.min(10, 140 / MASCOTES.nome(i).length))}">${esc(MASCOTES.nome(i))}</span></div></div>`;
  };

  /* costas da figurinha: ninguém sabe quem é até virar */
  const VERSO = `<div class="verso-c"><span>?</span><b>AULINHAS</b></div>`;
  /* rufar de tambor (suspense): batidas cada vez mais rápidas e fortes, com um tom que sobe */
  function somSuspense(dur) {
    const a = audio(); if (!a) return;
    let t = 0, k = 0;
    while (t < dur) { const p = t / dur; tom(43 + Math.round(p * 5), t, .09, 'triangle', .08 + p * .2); if (k % 2) tom(31, t, .07, 'square', .03 + p * .05); t += .13 - p * .08; k++; }
    const t0 = a.currentTime + .03, o = a.createOscillator(), g = a.createGain(); o.type = 'sine';
    o.frequency.setValueAtTime(220, t0); o.frequency.exponentialRampToValueAtTime(880, t0 + dur);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(.05, t0 + dur * .9); g.gain.linearRampToValueAtTime(0, t0 + dur + .05);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + .1);
  }
  function somVira() { tom(79, 0, .08, 'sine', .12); tom(86, .05, .12, 'sine', .1); }

  /* saquinho fechado: passa o dedo (ou a caneta) na linha pontilhada para cortar */
  function pacote(k, depois, premio, cheio) { /* premio = figurinha ganha no Corre do Monstro: não gasta pacotinho; cheio = álbum completo: vem a holográfica de uma que ele já tem */
    const o = el('div', 'pacote');
    const saco = el('div', 'saco');
    saco.innerHTML = `<div class="sai">${VERSO}</div>` +
      /* pacotinho novo (arte do Tulio, 16/12): a mesma imagem, cortada na faixa de cima (aba) e no resto (corpo) */
      `<div class="aba"><div class="pimg"></div></div>` +
      `<div class="corpo"><div class="pimg"></div></div>` +
      `<div class="linha"><i></i><span class="tesoura">✂️</span></div>`;
    const ajuda = btn('✂️ Abrir para mim', () => corta(), 'ghost escondido', 'Abre o pacotinho sem precisar cortar');
    o.append(el('h1', '', premio ? premio.tit : 'Hora de abrir o pacotinho!'), saco, el('div', 'q menor dica', 'Passe o dedo na linha para cortar ✂️'), ajuda);
    document.body.appendChild(o);
    falar((premio ? premio.tit + ' ' : '') + 'Hora de abrir o pacotinho! Passe o dedo na linha para cortar.');
    const linha = saco.querySelector('.linha'), corte = linha.querySelector('i'), tes = linha.querySelector('.tesoura');
    let ini = null, mn = 0, mx = 0, cortado = false, toques = 0, tRara = null, jaColada = false;
    const ajudaT = setTimeout(() => ajuda.classList.remove('escondido'), 9000);
    const xRel = e => { const r = saco.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); };
    saco.onpointerdown = e => { if (cortado) return; saco.setPointerCapture(e.pointerId); ini = xRel(e); mn = mx = ini; tes.style.left = ini * 100 + '%'; linha.classList.add('ativa'); };
    saco.onpointermove = e => {
      if (ini == null || cortado) return; const x = xRel(e); mn = Math.min(mn, x); mx = Math.max(mx, x);
      corte.style.left = mn * 100 + '%'; corte.style.width = (mx - mn) * 100 + '%'; tes.style.left = x * 100 + '%';
      if (mx - mn >= .55) corta();
    };
    saco.onpointerup = saco.onpointercancel = () => {
      if (cortado || ini == null) return; ini = null; linha.classList.remove('ativa');
      if (mx - mn < .05 && ++toques >= 2) ajuda.classList.remove('escondido');
      if (mx - mn < .55) { saco.classList.remove('mexe'); void saco.offsetWidth; saco.classList.add('mexe'); }
    };
    function corta() {
      if (cortado) return; cortado = true; clearTimeout(ajudaT); speechSynthesis && speechSynthesis.cancel();
      const fa = figs(); jaColada = fa.col.includes(MASCOTES.id(k)); if (!premio) { fa.abertos = pacAbertos() + 1; fa.ab2 = (fa.ab2 || 0) + 1; } if (!fa.tem.includes(MASCOTES.id(k))) fa.tem.push(MASCOTES.id(k));
      /* a cada 3 figurinhas, a do PRÓPRIO pacotinho já vem especial (antes a rara era criada só ao abrir o álbum e aparecia do nada) */
      fa.raras = fa.raras || []; if (premio) { if (premio.rara) { tRara = premio.rara; fa.raras.push({ id: MASCOTES.id(k), t: tRara, n: fa.raras.length, mundo: premio.mundo, ...(premio.nova ? { nova: 1 } : {}) }); } }
      else if (cheio) { tRara = 'holo'; fa.raras.push({ id: MASCOTES.id(k), t: tRara, n: fa.raras.length, cheio: 1 }); }
      else if (fa.ab2 === 1 && !fa.raras.some(r => r.h150)) { tRara = 'holo'; fa.raras.push({ id: MASCOTES.id(k), t: tRara, n: fa.raras.length, h150: 1 }); }
      else if (fa.raras.filter(r => !r.h150 && !r.comprada && !r.mundo && !r.cheio).length < Math.floor(contaRara(fa) / 3)) { const j = fa.raras.filter(r => !r.h150 && !r.comprada && !r.mundo && !r.cheio).length; tRara = RARAS[j % 3]; fa.raras.push({ id: MASCOTES.id(k), t: tRara, n: j }); }
      salvaAlb();
      corte.style.left = '0'; corte.style.width = '100%'; ajuda.remove(); o.querySelector('.dica').textContent = ' ';
      somCorte(); if (navigator.vibrate) navigator.vibrate(30);
      saco.classList.add('aberto');
      setTimeout(revela, cfg.calmo ? 500 : 1100);
    }
    /* revelação em 3 tempos: carta de costas (ele toca para virar) → sombra com rufar de tambor → cor, música e confetes */
    function revela() {
      o.innerHTML = ''; o.classList.add('revela');
      const calmo = !!cfg.calmo, raios = el('div', 'raios'), card = el('div', 'grande misterio sombra'); /* já nasce escura: a cor só aparece na revelação */
      card.innerHTML = `<div class="virar"><div class="frente">${figHTML(k, 'nova', tRara)}</div><div class="verso">${VERSO}</div></div>`;
      card.dataset.tip = 'Toque para virar';
      const tit = el('h1', '', 'Quem será? 🤔'), sub = el('div', 'q menor', 'Toque na figurinha para virar');
      const cont = btn(jaColada ? 'Guardar no álbum →' : 'Guardar para colar no álbum →', () => { o.remove(); document.querySelectorAll('canvas.confete').forEach(c => c.remove()); depois(); }, 'big pri escondido', 'Guardar a figurinha e continuar');
      o.append(tit, el('div', 'palco'), sub, cont);
      o.querySelector('.palco').append(raios, card);
      falar('Quem será? Toque na figurinha para virar.');
      let fase = 0;
      const vira = () => {
        if (fase) return; fase = 1; clearTimeout(auto); delete card.dataset.tip; speechSynthesis && speechSynthesis.cancel();
        somVira(); card.classList.add('virado', 'sombra'); tit.textContent = 'Quem é?'; sub.textContent = ' ';
        const sus = calmo ? 900 : 2200;
        setTimeout(() => { if (!calmo) { somSuspense(sus / 1000 - .2); card.classList.add('treme'); } }, 700);
        setTimeout(mostra, 700 + sus);
      };
      const mostra = () => {
        fase = 2; card.classList.remove('treme', 'sombra', 'misterio'); card.classList.add('revelada'); o.classList.add('luz');
        tit.textContent = tRara ? '✨ ' + RNOME[tRara] + '! ✨' : 'Figurinha nova!'; if (tRara) { o.classList.add('esp', tRara); if (!calmo) setTimeout(() => somEspecial(tRara), 900); } sub.textContent = (MASCOTES.tema(k) ? 'Do tema ' + MASCOTES.tema(k) + ' · ' : '') + (jaColada ? 'já está no seu álbum 📒' : 'você cola no fim da tarefa 📒');
        cont.classList.remove('escondido');
        somVitoria(); confetes(4500, 170);
        if (!calmo) setTimeout(() => falar(tRara ? falaRara(MASCOTES.nome(k), tRara) : 'Figurinha nova!'), 1500);
      };
      card.onclick = () => fase === 2 ? (tRara && falar(falaRara(MASCOTES.nome(k), tRara))) : vira();
      const auto = setTimeout(vira, 7000);
    }
  }
  /* abre todos os pacotinhos que ainda estão fechados, um por vez */
  function abrePacotes(depois) {
    if (!paraAbrir()) return depois(); let k = sorteia(), cheio = false;
    if (k < 0 && !faltamPac()) { const l = semHolo(); if (l.length) { k = l[Math.floor(Math.random() * l.length)]; cheio = true; } }
    if (k < 0) return podeAbrirLivros() ? abreLivros(() => abrePacotes(depois)) : depois();
    /* a primeira figurinha depois do álbum 1 completo mostra que os álbuns novos abriram */
    const abre = podeAbrirLivros(); pacote(k, () => abre ? abreLivros(irVer => irVer ? estante() : abrePacotes(depois)) : abrePacotes(depois), null, cheio);
  }

  /* álbum: espaços numerados; arrasta (ou toca) a figurinha até o número dela */
  /* figurinha colada: um pouco torta, com sombrinha; as raras ficam coladas por cima da normal */
  const colaHTML = (i, rr) => figHTML(i) + rr.filter(r => MASCOTES.idx(r.id) === i).map((r, k) => `<div class="empilha" style="--rr:${((k % 2 ? -1 : 1) * (2 + k)) }deg;--ox:${k * 3}px">${figHTML(i, '', r.t)}</div>`).join('');
  const estiloCola = (v, i) => { const t = rot(MASCOTES.id(i)); v.style.setProperty('--rot', t.r + 'deg'); v.style.setProperty('--dx', t.x + 'px'); v.style.setProperty('--dy', t.y + 'px'); };
  /* visor: a figurinha grande com o nome; as setas passam pelas que ele já tem (normais e raras) */
  function visor(i0, t0, fonte) {
    const L0 = livrosAbertos() ? MASCOTES.livro(i0) : 0, col = coladas().filter(i => !L0 || MASCOTES.livro(i) === L0), rr = raras(), itens = [];
    /* de cada figurinha: primeiro as especiais, e atrás delas a normal */
    col.forEach(i => { rr.filter(r => MASCOTES.idx(r.id) === i).forEach(r => itens.push({ i, t: r.t })); itens.push({ i, t: null }); });
    if (!itens.length) return;
    let p = Math.max(0, itens.findIndex(x => x.i === i0 && x.t === t0)); const fundo = el('div', 'visor');
    const N = itens.length, at = k => itens[((p + k) % N + N) % N];
    const desenha = dir => {
      const x = itens[p], velho = fundo.querySelector('.v-fig.frente');
      const ghost = velho && dir ? velho.cloneNode(true) : null; if (ghost) { ghost.classList.add('sai', dir > 0 ? 'p' : 'v'); }
      const atras = [2, 1].filter(k => k < N).map(k => { const y = at(k * (dir < 0 ? 1 : 1)); return `<div class="v-atras a${k}">${figHTML(y.i, 'vis', y.t)}</div>`; }).join('');
      fundo.className = 'visor' + (x.t ? ' esp ' + x.t : '');
      const ceu = x.t ? `<div class="v-raios"></div><div class="v-luz"></div>${Array.from({ length: 34 }, (_, k) => `<i class="v-est e${k % 4}" style="left:${(k * 37 + 11) % 100}%;top:${(k * 53 + 7) % 100}%;animation-delay:${((k * 7) % 23) / 10}s"></i>`).join('')}` : '';
      fundo.innerHTML = ceu + `<div class="v-cena"><div class="v-fig frente${dir ? (dir > 0 ? ' entra-p' : ' entra-v') : ' abre'}">${atras}<div class="v-topo">${figHTML(x.i, 'vis', x.t)}</div></div>${x.t ? `<div class="v-nome so-selo ${x.t}"><span class="tag rtag ${x.t}">✨ ${RNOME[x.t]} ✨</span></div>` : ''}<div class="v-cont num">${p + 1} de ${N}</div></div>`;
      if (ghost) { const cena = fundo.querySelector('.v-cena'); cena.insertBefore(ghost, cena.firstChild); setTimeout(() => ghost.remove(), 520); }
      const ant = btn('‹', () => vai(-1), 'icon v-seta ant', 'Figurinha anterior'), prox = btn('›', () => vai(1), 'icon v-seta prox', 'Próxima figurinha'), fe = btn('✕', fecha, 'icon v-fecha', 'Fechar');
      fundo.append(ant, prox, fe);
      if (x.t && !cfg.calmo) { somEspecial(x.t); setTimeout(() => { const f = fundo.querySelector('.v-topo'); if (!f) return; const r = f.getBoundingClientRect(); estrelinhas(r.left + r.width / 2, r.top + r.height / 2, x.t === 'holo' ? 34 : 24, r.width * .75, true); }, dir ? 380 : 450); }
      if (!cfg.calmo && x.t) falar(falaRara(MASCOTES.nome(x.i), x.t)); };
    const vai = d => { p = ((p + d) % N + N) % N; desenha(d); };
    const fecha = () => { fundo.remove(); removeEventListener('keydown', tecla, true); };
    const tecla = e => { if (e.key === 'ArrowLeft') vai(-1); else if (e.key === 'ArrowRight') vai(1); else if (e.key === 'Escape') fecha(); };
    addEventListener('keydown', tecla, true);
    fundo.onclick = e => { if (e.target === fundo || e.target.classList.contains('v-cena')) fecha(); };
    let x0 = null; fundo.onpointerdown = e => { x0 = e.clientX; }; fundo.onpointerup = e => { if (x0 != null && Math.abs(e.clientX - x0) > 60) vai(e.clientX < x0 ? 1 : -1); x0 = null; };
    document.body.appendChild(fundo); desenha(0);
  }
  /* inclinação 3D e brilho nas raras, e paralaxe nas figurinhas novas (logo > personagem > fundo): mouse por cima ou giro do celular */
  (() => {
    const inclina = (el1, nx, ny) => { el1.style.setProperty('--gx', nx.toFixed(3)); el1.style.setProperty('--gy', ny.toFixed(3)); };
    document.addEventListener('pointermove', e => { if (cfg.calmo || e.pointerType === 'touch') return; const f = e.target.closest && e.target.closest('.fig.rara, .fig.fn'); document.querySelectorAll('.fig.mexendo').forEach(x => { if (x !== f) { x.classList.remove('mexendo'); x.style.removeProperty('--gx'); x.style.removeProperty('--gy'); } }); if (!f) return; const r = f.getBoundingClientRect(); f.classList.add('mexendo'); inclina(f, ((e.clientX - r.left) / r.width - .5) * 2, ((e.clientY - r.top) / r.height - .5) * 2); });
    let pediu = false;
    document.addEventListener('pointerdown', () => { if (pediu) return; pediu = true; if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === 'function') DeviceOrientationEvent.requestPermission().catch(() => {}); });
    addEventListener('deviceorientation', e => { if (cfg.calmo || e.gamma == null) return; const nx = Math.max(-1, Math.min(1, e.gamma / 30)), ny = Math.max(-1, Math.min(1, ((e.beta || 0) - 40) / 30)); document.documentElement.style.setProperty('--gx', nx.toFixed(3)); document.documentElement.style.setProperty('--gy', ny.toFixed(3)); });
  })();
  const SELO_COMPLETO = '<span class="selo-completo">✓ Completo</span>';
  /* temas completos: festa uma vez só por tema (alb.festas, junta todos os aparelhos e logins) */
  function festejaTemas(grade) {
    if (!grade.isConnected) return false;
    /* atualiza o "x de y" de cada tema (muda ao colar) */
    grade.querySelectorAll('section.tema').forEach(b => { const v = b.querySelectorAll('.vaga').length, c = b.querySelectorAll('.vaga.cheia').length, tg = b.querySelector('h2 .tag'); if (tg) tg.textContent = `${c} de ${v}`; });
    const col = coladas(), fa = figs(), feitas = fa.festas || [], temas = {};
    for (let i = 0; i < MASCOTES.total; i++) { const tm = MASCOTES.tema(i) || ''; const x = temas[tm] = temas[tm] || { q: 0, c: 0 }; x.q++; if (col.includes(i)) x.c++; }
    const novo = Object.keys(temas).find(tm => temas[tm].c === temas[tm].q && !feitas.includes(tm)); if (novo == null) return festejaLivro(grade);
    fa.festas = feitas.concat(novo); salvaAlb();
    const bloco = [...grade.querySelectorAll('section.tema')].find(b => b.dataset.tema === novo);
    if (bloco) { bloco.classList.add('completo', 'ficou'); const h = bloco.querySelector('h2'); if (h && !h.querySelector('.selo-completo')) h.insertAdjacentHTML('beforeend', SELO_COMPLETO); bloco.scrollIntoView({ behavior: cfg.calmo ? 'auto' : 'smooth', block: 'center' }); }
    setTimeout(() => festaTema(novo, () => festejaTemas(grade)), bloco ? 700 : 0);
    return true;
  }
  /* livro completo (2 e 3): festa própria, uma vez só */
  function festejaLivro(grade) {
    const L = Number(grade.dataset.livro) || 0, fa = figs(), k = 'livro-' + L; if (L < 2 || (fa.festas || []).includes(k)) return false;
    const col = coladas(), l = doLivro(L); if (!l.length || !l.every(i => col.includes(i))) return false;
    fa.festas = (fa.festas || []).concat(k); salvaAlb(); setTimeout(() => festaTema(LIVROS[L].nome, null, true), 700); return true;
  }
  /* festa do tema completo: logo do tema, troféu, confete e uma música própria */
  function festaTema(tema, depois, livro) {
    const tmL = livro ? null : TEMAS_FIG[tema], f = el('div', 'festa-tema', `<div class="ft-card"><div class="ft-trofeu">🏆</div>${tmL ? `<img class="ft-logo" src="figurinhas/logos/${tmL[1]}.webp" alt="${esc(tema)}">${tmL[2] ? `<b class="ft-nome">${tmL[2]}</b>` : ''}` : `<b class="ft-nome">${esc(tema || 'Figurinhas')}</b>`}<div class="ft-tit">${livro ? 'Álbum completo!' : 'Tema completo!'}</div><div class="ft-sub">Você colou todas as figurinhas${livro ? ' deste álbum' : tema ? ' de <b>' + esc(tema) + '</b>' : ''}!</div>${SELO_COMPLETO}</div>`);
    let fechou = false; const fecha = () => { if (fechou) return; fechou = true; f.classList.add('sai'); setTimeout(() => { f.remove(); if (depois) depois(); }, 350); };
    const b = btn('Oba! →', fecha, 'big pri'); f.querySelector('.ft-card').appendChild(b); f.onclick = e => { if (e.target === f) fecha(); };
    document.body.appendChild(f);
    if (!cfg.calmo) { somTema(); confetes(4500, 180); setTimeout(() => confetes(3000, 120), 1600); setTimeout(() => falar(`Parabéns! Você completou ${livro ? 'o álbum inteiro' : tema ? 'o tema ' + tema : 'o tema'}!`), 2600); } else confetes(2000, 60);
  }
  /* música do tema completo: fanfarra própria, mais longa que a do acerto */
  function somTema() {
    if (!audio()) return; const b = .15;
    [[72, 0, 1], [72, 1, 1], [72, 2, 1], [76, 3, 3], [74, 6, 1], [76, 7, 1], [79, 8, 4], [77, 12, 1], [76, 13, 1], [74, 14, 1], [72, 15, 1], [76, 16, 1], [79, 17, 1], [84, 18, 8]].forEach(([m, t, d]) => { tom(m, t * b, d * b + .1, 'square', .04); tom(m, t * b, d * b + .14, 'triangle', .14); });
    [[48, 0, 3], [52, 3, 3], [55, 6, 2], [53, 8, 4], [55, 12, 4], [48, 16, 2], [43, 18, 8]].forEach(([m, t, d]) => tom(m, t * b, d * b + .2, 'triangle', .2));
    [84, 88, 91, 96].forEach((m, k) => tom(m, 18 * b + .1 + k * .08, .5, 'sine', .05));
  }
  /* ---------- estante com os livros (Tulio, 26/12) ---------- */
  const CAPA = { 1: ['sonic-1', 'bluey-e-bingo-danca', 'mario-1'], 2: ['monstro-coelhudo', 'monstro-folhao', 'monstro-azulao'], 3: ['a3-shrek', 'a3-pikachu', 'a3-mcqueen'] };
  const capaHTML = L => {
    if (L === 4) return `<span class="cp cp4"><span class="cp-mist" aria-hidden="true">?</span><span class="cp-cad" aria-hidden="true">🔒</span><span class="cp-tit">Surpresa</span></span>`;
    const l = doLivro(L), col = coladas(), c = l.filter(i => col.includes(i)).length, novas = paraColar().filter(i => MASCOTES.livro(i) === L).length;
    const figsCapa = CAPA[L].map(id => MASCOTES.idx(id)).filter(i => i >= 0).map((i, k) => `<img class="p${k}" src="${MASCOTES.rec(i, true)}" alt="" draggable="false">`).join('');
    return `<span class="cp cp${L}">${L === 2 ? '<img class="cp-logo" src="figurinhas/logos/corre-do-monstro.webp" alt="Corre do Monstro" draggable="false">' : `<span class="cp-tit"><small>Álbum</small>${L}</span>`}<span class="cp-figs" aria-hidden="true">${figsCapa}</span><span class="cp-pe"><b>${c} de ${l.length}</b><i><u style="width:${l.length ? c / l.length * 100 : 0}%"></u></i></span>${c === l.length && l.length ? SELO_COMPLETO : ''}${novas ? `<span class="cp-nova">${novas} nova${novas > 1 ? 's' : ''}</span>` : ''}</span>`;
  };
  const capaNome = L => { if (L === 4) return 'Álbum surpresa, trancado'; const l = doLivro(L), col = coladas(); return `${LIVROS[L].nome}: ${l.filter(i => col.includes(i)).length} de ${l.length} figurinhas`; };
  function estante(voltar) {
    voltar = voltar || inicio; if (!livrosAbertos() || (user && !albPronto)) return album(voltar);
    garanteLoja();
    const g = el('div', 'estante'); [1, 2, 3, 4].forEach(L => {
      const b = btn(capaHTML(L), () => { if (L < 4) return album(() => estante(voltar), L); b.classList.remove('mexe'); void b.offsetWidth; b.classList.add('mexe'); avisoDiscreto('🔒 Surpresa! Ainda está trancado.'); falar('Surpresa! Ainda está trancado.'); }, 'livro');
      b.setAttribute('aria-label', capaNome(L)); g.appendChild(b); });
    pagina(topoVolta(voltar), el('h1', '', '📒 Meus álbuns'), el('div', 'sobre', 'Toque num álbum para abrir.'),
      paraAbrir() ? btn(`🎁 Abrir pacotinho${paraAbrir() > 1 ? 's (' + paraAbrir() + ')' : ''}`, () => abrePacotes(() => estante(voltar)), 'big pri') : null, g, btn('← Voltar', voltar, 'big')); poeSaldo();
  }
  /* animação que abre os álbuns 2 e 3 (Tulio, 26/12): toca uma vez só, no primeiro pacotinho depois do álbum 1 completo */
  const podeAbrirLivros = () => { if (livrosAbertos() || !MASCOTES.pronto || !lojaPronta() || sand || !totalLivro(3)) return false; const t = figs().tem; return doLivro(1).every(i => t.includes(MASCOTES.id(i))); };
  function abreLivros(depois) { /* depois(true) = quer ver os álbuns */
    const fa = figs(); if (!livrosAbertos()) { fa.festas = (fa.festas || []).concat(ABERTOS); salvaAlb(); }
    const calmo = !!cfg.calmo, o = el('div', 'abre-livros' + (calmo ? ' calmo' : '')), tit = el('h1', '', 'Você completou o álbum 1!'), g = el('div', 'estante');
    const L = [1, 2, 3, 4].map(n => { const d = el('div', 'livro', capaHTML(n) + (n === 2 || n === 3 ? '<span class="embrulho"><i class="e1"></i><i class="e2"></i><b>🎀</b></span>' : '')); g.appendChild(d); return d; });
    const cont = btn('Ver meus álbuns →', () => fecha(true), 'big pri escondido'); o.append(tit, g, cont); o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Álbuns novos'); document.body.appendChild(o);
    const ts = [], em = (t, f) => ts.push(setTimeout(f, t));
    const fecha = v => { ts.forEach(clearTimeout); o.remove(); document.querySelectorAll('canvas.confete').forEach(c => c.remove()); if (depois) depois(v); };
    const meio = d => { const r = d.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
    if (calmo) { L.forEach(d => d.classList.add('aberto')); tit.textContent = 'Abriram 2 álbuns novos!'; cont.classList.remove('escondido'); falar('Você completou o álbum! Abriram dois álbuns novos! E tem um álbum surpresa.'); return; }
    /* o álbum 1 nasce grande no meio da tela e depois vai para o lugar dele */
    const r = L[0].getBoundingClientRect(), topo = tit.getBoundingClientRect().bottom + 20, esc1 = Math.min(1.7, (innerHeight - topo - 24) / r.height, innerWidth * .8 / r.width), c = o.getBoundingClientRect();
    L[0].style.setProperty('--ix', c.left + c.width / 2 - (r.left + r.width / 2) + 'px'); L[0].style.setProperty('--iy', Math.max(c.top + c.height * .54, topo + r.height * esc1 / 2) - (r.top + r.height / 2) + 'px'); L[0].style.setProperty('--ie', esc1);
    L[0].classList.add('grande1'); em(250, () => { somVitoria(); confetes(2200, 110); falar('Você completou o álbum!'); });
    em(2600, () => { L[0].classList.add('guarda'); somVira(); });
    const presente = (d, t, txt) => { em(t, () => { d.classList.add('cai'); }); em(t + 550, () => { d.classList.add('bate'); tom(38, 0, .16, 'triangle', .3); }); em(t + 1100, () => { d.classList.add('treme'); somSuspense(.8); });
      em(t + 2100, () => { d.classList.remove('treme'); d.classList.add('aberto'); tit.textContent = txt; somVitoria(); confetes(2200, 90, meio(d)); }); };
    em(3500, () => { tit.textContent = 'O que será? 🎁'; });
    presente(L[1], 3600, 'Abriu o Corre do Monstro!'); presente(L[2], 6700, 'Abriu o álbum 3!');
    em(6000, () => falar('Abriram dois álbuns novos!'));
    em(9900, () => { L[3].classList.add('chega'); somVira(); tit.textContent = 'E tem um álbum surpresa… 🔒'; });
    em(10300, () => falar('E tem um álbum surpresa!'));
    em(11800, () => { tit.textContent = 'Abriram 2 álbuns novos!'; cont.classList.remove('escondido'); });
  }
  /* L = livro; sem L: vai para o livro da primeira figurinha para colar, ou para a estante. Antes de os livros abrirem é o álbum único de sempre (L = 0) */
  function album(voltar, L) {
    voltar = voltar || inicio;
    if (user && !albPronto) { window.__albEspera = () => album(voltar, L); pagina(topoVolta(voltar), el('h1', '', '📒 Meu álbum'), el('div', 'q menor', '☁️ Buscando as figurinhas do Rafa na nuvem…'), el('div', 'sobre', 'Precisa de internet. Assim que chegarem, o álbum abre sozinho.'), btn('← Voltar', () => { window.__albEspera = null; voltar(); }, 'big')); sync(); return; }
    if (!livrosAbertos()) L = 0; else if (!L) { const p = paraColar()[0]; if (p == null) return estante(voltar); L = MASCOTES.livro(p); const v0 = voltar; voltar = () => estante(v0); }
    garanteLoja(); const novasRaras = garanteRaras(), lista = doLivro(L), total = lista.length, noLivro = i => !L || MASCOTES.livro(i) === L, pend = paraColar().filter(noLivro), col = coladas().filter(noLivro), rr = raras();
    /* uma seção por tema; os números seguem a lista, então ficam em sequência dentro de cada tema */
    const grade = el('div', 'album-temas'); grade.dataset.livro = L;
    let sec = null, tema = null;
    for (const i of lista) {
      if (!sec || MASCOTES.tema(i) !== tema) {
        tema = MASCOTES.tema(i); let q = 0, c = 0; for (let j = i; j < MASCOTES.total && MASCOTES.tema(j) === tema; j++) { q++; if (col.includes(j)) c++; }
        const bloco = el('section', 'tema' + (c === q ? ' completo' : '')); bloco.dataset.tema = tema || ''; /* topo do tema: o logo do tema no lugar do nome (Tulio, 16/12); as miniaturas do álbum ficam sem logo */
        /* tema completo (Tulio, 20/12): a caixa fica azul e ganha o selo "Completo" */
        const tmL = TEMAS_FIG[tema]; bloco.append(el('h2', tmL ? 'com-logo' : '', `${tmL ? `<img class="logo-tema" src="figurinhas/logos/${tmL[1]}.webp" alt="${esc(tema)}">${tmL[2] ? `<span class="sub-tema">${tmL[2]}</span>` : ''}` : esc(tema || 'Figurinhas')} <span class="tag">${c} de ${q}</span>${c === q ? SELO_COMPLETO : ''}`)); sec = el('div', 'album'); bloco.appendChild(sec); grade.appendChild(bloco);
      }
      const tem = col.includes(i), v = el('div', 'vaga' + (tem ? ' cheia' : ''), tem ? colaHTML(i, rr) : `<span class="num">${MASCOTES.num(i)}</span>`);
      v.dataset.i = i; if (tem) { v.onclick = () => { const r0 = rr.find(r => MASCOTES.idx(r.id) === i); visor(i, r0 ? r0.t : null); }; estiloCola(v, i); }
      sec.appendChild(v);
    }
    const tenho = posicoes(figs().tem).filter(noLivro).length, soJogo = lista.every(i => doJogo(i) || figs().tem.includes(MASCOTES.id(i)));
    const falta = tenho >= total ? 'Você completou o álbum! 🏆' : L === 2 ? 'Vença os monstros no Corre do Monstro para ganhar as que faltam.' : L ? 'Junte estrelas e compre pacotinhos no mercadinho.' : !faltamPac() && semHolo().length ? 'Agora os pacotinhos vêm com figurinhas holográficas!' : soJogo ? 'Vença os monstros no Corre do Monstro para ganhar as que faltam.' : 'Junte estrelas e compre pacotinhos no mercadinho.';
    const topo = [el('h1', '', '📒 ' + (L ? LIVROS[L].nome : 'Meu álbum')), el('div', 'q menor', `${col.length} de ${total} figurinhas`), el('div', 'sobre', falta)];
    if (L !== 2 && faltamAbrir() && !paraAbrir()) topo.push(btn(`${IC_LOJA}Mercadinho`, () => loja(() => album(voltar, L)), 'big loja-btn', 'Comprar pacotinhos de figurinha com as estrelas'));
    if (paraAbrir()) topo.push(btn(`🎁 Abrir pacotinho${paraAbrir() > 1 ? 's (' + paraAbrir() + ')' : ''}`, () => abrePacotes(() => album(voltar, L)), 'big pri'));
    let bandeja = null;
    if (pend.length) {
      bandeja = el('div', 'bandeja');
      bandeja.append(el('div', 'leg-b', 'Arraste a figurinha até o número dela, ou toque nela e depois no espaço que pisca'), el('div', 'pilha', pend.map(i => { const r = rr.find(x => MASCOTES.idx(x.id) === i); return figHTML(i, 'solta', r && r.t); }).join('')));
    }
    const w = pagina(topoVolta(voltar), ...topo, grade, btn('← Voltar', voltar, 'big')); poeSaldo();
    if (bandeja) { w.parentNode.classList.add('com-bandeja'); w.parentNode.appendChild(bandeja); }
    const sc = w.parentNode;
    /* de vez em quando passa um brilho (barras na diagonal) por uma figurinha qualquer */
    const brilho = setInterval(() => { if (cfg.calmo || document.hidden) return; const fs = grade.querySelectorAll('.vaga.cheia > .fig'); if (!fs.length) return; const f = fs[Math.floor(Math.random() * fs.length)]; f.classList.remove('passa'); void f.offsetWidth; f.classList.add('passa'); setTimeout(() => f.classList.remove('passa'), 1400); }, 2600);
    limpa = () => clearInterval(brilho);
    /* tema que ficou completo e ainda não teve festa (vale para todos os logins) */
    if (!novasRaras) setTimeout(() => festejaTemas(grade), 600);
    if (novasRaras) setTimeout(() => { somVitoria(); confetes(2500, 90); avisoDiscreto(`✨ ${novasRaras === 1 ? 'Figurinha rara nova!' : novasRaras + ' figurinhas raras novas!'} Toque numa figurinha para ver.`); }, 500);
    let escolhida = null;
    const vagaDe = i => grade.querySelector(`.vaga[data-i="${i}"]`);
    const marca = i => { grade.querySelectorAll('.vaga.alvo').forEach(v => v.classList.remove('alvo')); bandeja.querySelectorAll('.fig.pega').forEach(x => x.classList.remove('pega')); escolhida = i; if (i == null) return; const v = vagaDe(i); v.classList.add('alvo'); bandeja.querySelector(`.fig[data-i="${i}"]`).classList.add('pega'); v.scrollIntoView({ behavior: cfg.calmo ? 'auto' : 'smooth', block: 'center' }); };
    const cola = i => {
      const v = vagaDe(i), fa = figs(), id = MASCOTES.id(i); if (!fa.col.includes(id)) fa.col.push(id); salvaAlb();
      v.className = 'vaga cheia colou'; v.innerHTML = colaHTML(i, raras()); estiloCola(v, i); v.onclick = () => visor(i, null);
      const r = v.getBoundingClientRect(); somCola(); confetes(1600, 40, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
      const fs = bandeja.querySelector(`.fig[data-i="${i}"]`); if (fs) fs.remove(); escolhida = null;
      grade.querySelectorAll('.vaga.alvo').forEach(x => x.classList.remove('alvo'));
      const acabou = !bandeja.querySelector('.fig'); if (acabou) { bandeja.remove(); sc.classList.remove('com-bandeja'); }
      if (festejaTemas(grade)) return;
      if (acabou) setTimeout(() => { const o = paraColar().filter(x => !noLivro(x)).length; if (o) avisoDiscreto('📒 Tem figurinha para colar em outro álbum!'); if (!cfg.calmo) falar('Tudo colado! Muito bem!' + (o ? ' Tem figurinha para colar em outro álbum!' : '')); }, 900);
    };
    const erra = v => { v.classList.remove('mexe'); void v.offsetWidth; v.classList.add('mexe'); };
    grade.onclick = e => { const v = e.target.closest('.vaga'); if (!v || v.classList.contains('cheia') || escolhida == null) return; if (Number(v.dataset.i) === escolhida) cola(escolhida); else { erra(v); falar(`Esse é o ${extenso(MASCOTES.num(Number(v.dataset.i)))}. Procure o ${extenso(MASCOTES.num(escolhida))}.`); } };
    if (!bandeja) return;
    /* arrastar: um "fantasma" da figurinha segue o dedo; a tela rola sozinha perto das bordas */
    bandeja.onpointerdown = e => {
      const fig = e.target.closest('.fig'); if (!fig) return; e.preventDefault();
      const i = Number(fig.dataset.i), x0 = e.clientX, y0 = e.clientY; let fant = null, rola = 0, ry = y0;
      marca(i); fig.setPointerCapture(e.pointerId);
      const loop = () => { if (!fant) return; if (ry < 90) sc.scrollTop -= 12; else if (ry > innerHeight - bandeja.offsetHeight - 40 && ry < innerHeight - bandeja.offsetHeight + 30) sc.scrollTop += 12; rola = requestAnimationFrame(loop); };
      fig.onpointermove = ev => {
        ry = ev.clientY;
        if (!fant && Math.hypot(ev.clientX - x0, ev.clientY - y0) > 12) { fant = el('div', 'fantasma', figHTML(i)); document.body.appendChild(fant); fig.classList.add('vazia'); loop(); }
        if (fant) fant.style.transform = `translate(${ev.clientX - 55}px,${ev.clientY - 70}px) rotate(-4deg)`;
      };
      fig.onpointerup = fig.onpointercancel = ev => {
        fig.onpointermove = fig.onpointerup = fig.onpointercancel = null; cancelAnimationFrame(rola);
        if (!fant) return; fant.remove(); fant = null; fig.classList.remove('vazia');
        const v = document.elementFromPoint(ev.clientX, ev.clientY); const vaga = v && v.closest('.vaga');
        if (vaga && !vaga.classList.contains('cheia') && Number(vaga.dataset.i) === i) return cola(i);
        if (vaga && !vaga.classList.contains('cheia')) { erra(vaga); falar(`Esse é o ${extenso(MASCOTES.num(Number(vaga.dataset.i)))}. Procure o ${extenso(MASCOTES.num(i))}.`); }
      };
    };
  }
  /* páginas que ele errou nas últimas sessões desta matéria */
  function paraRevisar(m) {
    const ids = m.tarefas.map(t => t.id).concat(window.TAREFA_MES ? [TAREFA_MES.id] : []), vistos = new Set(), out = [];
    sessoes.filter(s => !s.apagada && ids.includes(s.tarefa)).sort((a, b) => b.inicio - a.inicio).slice(0, 3).forEach(s => {
      const t = tarefaS(s); if (!t) return;
      s.pg.forEach((p, i) => { const pg = t.paginas[i]; if (!pg || precisaAdulto(pg) || !pgDaMat(m, pg)) return; const k = JSON.stringify(pg); if (resultado(pg, p, s) === 'no' && !vistos.has(k)) { vistos.add(k); out.push(pg); } });
    });
    return out.slice(0, 12);
  }
  const abertaDe = id => sessoes.filter(s => s.tarefa === id && !s.fim && !s.apagada).sort((a, b) => b.updated - a.updated)[0];
  function materia(m) {
    const rev = paraRevisar(m), revAberta = abertaDe('rev-' + m.id);
    const bRev = revAberta ? btn(`🔁 Revisão<small>continuar da questão ${revAberta.at + 1}</small>`, () => { S = revAberta; aula(); }, 'big rev')
      : rev.length ? btn(`🔁 Revisão<small>${rev.length} questões para treinar de novo</small>`, () => preparar({ id: 'rev-' + m.id, grupo: 'Revisão', nome: 'Revisão', sub: 'o que precisa treinar', paginas: rev }), 'big rev') : null;
    const tarefaBtn = t => { const ab = abertaDe(t.id), feitas = sessoes.filter(s => s.tarefa === t.id && s.fim && !s.apagada).length, nm = nomeT(t);
      /* questões novas de 15 em 15 dias: a tarefinha que ainda não abriu fica trancada, com a data */
      if (!liberada(t)) { const bl = btn(`<b>🔒 ${esc(nm)}</b><small>Questões novas em ${dataLib(t)}</small>`, null, 'parte', 'Esta tarefinha abre em ' + dataLib(t)); bl.disabled = true; return bl; }
      if (t.banco) { const novas = t.paginas.filter(pg => !liberada(pg)), prox = novas.length ? novas.map(pg => pg.libera).sort()[0] : '';
        return btn(`<b>▶ Começar</b><small>Curto, Médio ou Completo · ${t.paginas.filter(liberada).length} questões no banco${prox ? ' · questões novas em ' + dataLib({ libera: prox }) : ''}${ab ? ' · continuar da questão ' + (ab.at + 1) : ''}</small>`, () => ab ? (S = ab, aula()) : preparar(t), 'parte', 'Sorteia as questões do mês, sem repetir até sair tudo do mesmo ponto'); }
      const qs = new Set(t.paginas.filter(liberada).map(chavePg)).size + ' questões no banco';
      const b0 = btn(`<b>${esc(nm)}</b><small>${esc(t.sub)} · ${qs}${ab ? ' · continuar da questão ' + (ab.at + 1) : feitas ? ' · feita ' + feitas + 'x' : ''}</small>`, () => ab ? (S = ab, aula()) : preparar(t), 'parte');
      /* nota ao lado da tarefa (Tulio, 20/12); o chevron abre semana, mês, sempre e o gráfico */
      const w = el('div', 'parte-w'), N = notasDe(t), det = detalheNota(N);
      /* renomear (só admin) fica dentro dos detalhes da nota, como um botão pequeno (Tulio, 20/12: o lápis grande na lista incomodava) */
      if (admin) det.appendChild(btn('✏️ Renomear tarefa', () => renomeia(t, () => materia(m)), 'sm renomear-sm', 'Só você vê este botão'));
      w.append(b0, botaoNota(N, det, t.id), det); return w; };
    const abre = (chave, def) => { cfg.temas = cfg.temas || {}; return cfg.temas[chave] != null ? cfg.temas[chave] : !!def; };
    /* cabeçalho com chevron: toque abre e fecha, e o aparelho lembra */
    const cabeca = (chave, txt, leg, corpo, cls) => {
      const o = abre(chave), cab = btn(`<span class="nm"><b>${txt}</b><small>${leg}</small></span><span class="chev" aria-hidden="true">${CHEV}</span>`, null, cls + (o ? ' aberta' : ''), 'Abrir ou fechar');
      corpo.hidden = !o;
      cab.onclick = () => { const v = corpo.hidden; corpo.hidden = !v; cfg.temas[chave] = v; salvaCfg(); cab.classList.toggle('aberta', v); };
      return cab;
    };
    const TEMAS = (window.TEMAS || {})[m.id];
    const porId = id => m.tarefas.find(t => t.id === id);
    let blocos;
    if (TEMAS) blocos = TEMAS.map((tm, ti) => {
      const box = el('div', 'grupo tema c' + (ti % 4)), cx = el('div', 'tema-corpo'), todas = tm.subs.flatMap(sb2 => sb2.ids.map(porId).filter(Boolean));
      /* banco do mês: um "Começar" só, sempre à mostra (sem abrir e fechar) */
      if (todas.length === 1 && todas[0].banco) { box.classList.add('tema-banco'); box.append(el('div', 'tema-banco-tit', `<b>${tm.icone || ''} ${esc(tm.nome)}</b><small>${esc(tm.sub || '')}</small>`), tarefaBtn(todas[0])); return box; }
      box.append(cabeca('t-' + tm.nome, `${tm.icone || ''} ${esc(tm.nome)}`, `${todas.length} ${todas.length === 1 ? 'tarefa' : 'tarefas'}${tm.sub ? ' · ' + esc(tm.sub) : ''}`, cx, 'tema-cab'), cx);
      tm.subs.forEach(sb2 => {
        const ts = sb2.ids.map(porId).filter(Boolean);
        if (!sb2.nome) { ts.forEach(t => cx.appendChild(tarefaBtn(t))); return; }
        const sc = el('div', 'sub-corpo'), sw = el('div', 'subtema');
        if (ts.length) ts.forEach(t => sc.appendChild(tarefaBtn(t))); else sc.appendChild(el('div', 'leg', 'Em breve'));
        sw.append(cabeca('s-' + tm.nome + '-' + sb2.nome, esc(sb2.nome), ts.length ? `${ts.length} ${ts.length === 1 ? 'tarefa' : 'tarefas'}` : 'em breve', sc, 'sub-cab'), sc); cx.appendChild(sw);
      });
      return box;
    });
    else { const grupos = [];
    m.tarefas.forEach(t => { let g = grupos.find(x => x.nome === t.grupo); if (!g) grupos.push(g = { nome: t.grupo, ts: [] }); g.ts.push(t); });
    blocos = grupos.map((g, gi) => { const box = el('div', 'grupo c' + (gi % 4)); box.appendChild(el('h2', '', esc(g.nome))); g.ts.forEach(t => box.appendChild(tarefaBtn(t))); return box; }); }
    pagina(el('h1', '', m.nome), bRev, ...blocos, m.tarefas.length ? null : el('h1', '', 'Em breve'), btn('🧩 Montar tarefa', () => montar(m), 'big montar', 'Juntar questões de vários temas ou do que ele mais erra'), user && membro ? btn('💡 Sugerir atividade', () => abreSugAtividade(m), 'big sugat', 'Mandar uma ideia de atividade, com PDF, imagem ou vídeo') : null, btn('← Voltar', inicio, 'big'));
  }
  /* antes de começar: tamanho, aula ou prova, com ou sem lápis, registro ou teste.
     Desde 14/12 não pergunta mais modo dica (fica no botão ✨ do topo), assistido/sozinho nem ritalina:
     sessões novas não gravam assist/rit; desde 14/12 o relatório também não mostra (dados antigos ficam no banco). */
  function preparar(t, opIn) {
    /* banco de questões (Tulio, 20/12): as tarefas das matérias e a Tarefa do mês sorteiam 10, 20 ou 30 questões do banco.
       Revisão e tarefa montada continuam com Completa, Média e Curta. */
    const doBanco = !!t.banco || tarefaDe(t.id) === t;
    const op = { ...(opIn || { modo: 'aula', lapis: 'nao', tam: doBanco ? 'curta' : 'normal', quem: 'rafael', traco: 'facil', mat: 'tudo' }) };
    if (soTeste) op.quem = 'adulto'; // conta só de teste: a opção RAFA não aparece
    const corpo = el('div', 'wrap');
    const redesenha = [];
    const grupo = (k, titulo, ops0, dinamico) => {
      const g = el('div', 'opcao'), seg = el('div', 'seg'), exp = el('div', 'expl');
      g.append(el('h3', '', titulo), seg, exp);
      const desenha = () => { const ops = dinamico ? dinamico() : ops0; seg.classList.toggle('seg-tres', ops.length === 3); if (!ops.some(o => o[0] === op[k])) op[k] = ops[ops.length - 1][0]; seg.innerHTML = ''; exp.innerHTML = ''; ops.forEach(([v, l, x]) => { const b = btn(l, () => { op[k] = v; redesenha.forEach(f => f()); resumo(); if (k === 'quem') comeca.textContent = op.quem === 'adulto' ? 'Começar teste →' : 'Começar →'; }, op[k] === v ? 'on' : ''); seg.appendChild(b); exp.appendChild(el('div', op[k] === v ? 'sel' : '', typeof x === 'function' ? x() : x)); }); };
      desenha(); redesenha.push(desenha); return g;
    };
    const FR = { normal: 1, media: .5, curta: .3 }, qtd = (m, tam) => Math.max(1, Math.round(m * (FR[tam] || 1)));
    const espalha = (l, tam) => { const k = qtd(l.length, tam); if (k >= l.length) return l; const out = []; for (let j = 0; j < k; j++) out.push(l[Math.floor((j + .5) * l.length / k)]); return out; };
    /* banco do mês: só as questões que já abriram (as de 15 em 15 dias); o sorteio fica guardado enquanto a tela está aberta */
    /* Tarefa do mês: Matemática, Português ou Tudo (Tulio, 20/12) */
    const daMat = pg => !t.mes || op.mat === 'tudo' || (op.mat === 'por') === PT.includes(pg.tipo);
    const base = () => (doBanco ? t.paginas.filter(liberada) : t.paginas).filter(pg => (op.lapis === 'sim' || !precisaLapis(pg)) && daMat(pg));
    const unicas = () => { const v = new Set(); return base().filter(pg => { const k = chavePg(pg); if (v.has(k)) return false; v.add(k); return true; }); };
    const sorteios = {};
    /* sorteio: sai primeiro o que saiu menos vezes (em qualquer tarefa); nas tarefas comuns as questões ficam na ordem do banco (do fácil ao difícil) */
    const pagsDe = () => { if (!doBanco) return espalha(base(), op.tam); const k = op.tam + op.lapis + op.mat; if (sorteios[k]) return sorteios[k];
      const pool = unicas(), sel = sorteiaMes(pool, Math.min(pool.length, TAM_TESTE[op.tam] || 30), vistasDe('*'));
      return sorteios[k] = t.mes ? sel : sel.sort((a, b) => pool.indexOf(a) - pool.indexOf(b)); };
    /* tamanhos do banco: 10, 20 e 30; o que passar do total vira "Todas (N)" */
    const tamanhos = () => { const N = unicas().length, ops = [['curta', 10, '⚡'], ['media', 20, '⏱'], ['normal', 30, '📚']].filter(([, n], j, l) => n < N || j === 0 || l[j - 1][1] < N);
      return ops.map(([k, n, ic]) => n >= N ? [k, `${ic} Todas (${N})`, `Todas as ${N} questões do banco.`] : [k, `${ic} ${n}`, `${n} questões sorteadas do banco de ${N}. Sai primeiro o que ele fez menos vezes.`]); };
    const info = el('div', 'box info');
    const resumo = () => {
      /* média = 50%, curta = 30%: questões espalhadas pela tarefa inteira, para manter todos os tipos */
      const pags = pagsDe(), n = pags.length, mapa = el('div', 'mapa');
      for (let i = 0; i < n; i += 10) { if (i) mapa.appendChild(el('span', 'pz', '☕')); mapa.appendChild(el('span', 'grupo-p', '<i></i>'.repeat(Math.min(10, n - i)))); }
      info.innerHTML = ''; info.append(...[el('div', 'q menor', n ? `Hoje: ${n} questões` + (n > 10 ? ' · pausa ☕ a cada 10' : '') : 'Esta atividade precisa do lápis digital.'), mapa].filter(Boolean));
      comeca.disabled = !n; return pags;
    };
    const inicia = () => {
      const pags = resumo(); if (!pags.length) return;
      quemFaz = user ? op.quem : null; const teste = quemFaz === 'adulto';
      const s = { id: uid(), tarefa: t.id, nome: t.banco ? t.grupo + (t.mes && op.mat !== 'tudo' ? (op.mat === 'por' ? ' · Português' : ' · Matemática') : '') : t.nome, grupo: t.banco ? '' : t.grupo, sub: t.sub, paginas: pags, modo: op.modo, lapis: op.lapis, traco: t.paginas.some(precisaLapis) ? op.traco : undefined, tam: op.tam, quem: quemFaz || 'rafael', inicio: Date.now(), at: 0, pg: pags.map(() => ({ a: {}, d: [], s: 0 })), nota: '', notaD: [] };
      if (teste) s.teste = 1; else sessoes.push(s);
      S = s; salvar(s);
      /* atividade com as duas matérias: abre dizendo por qual começa */
      if (new Set(pags.map(materiaDe)).size > 1) return trocaMateria(materiaDe(pags[0]), aula, true);
      falar(`Vamos lá! São ${pags.length} questões.`); aula();
    };
    const comeca = btn(op.quem === 'adulto' ? 'Começar teste →' : 'Começar →', () => { if (!resumo().length) return; inicia(); }, 'big pri');
    corpo.append(...[
      el('h1', '', esc((nomes.n || {})[t.id] || t.grupo || t.nome)), (nomes.n || {})[t.id] || t.banco ? el('div', 'sobre', esc(t.sub || '')) : t.grupo && t.nome !== 'Atividade completa' ? el('div', 'q menor', esc(t.nome) + ' · ' + esc(t.sub)) : el('div', 'sobre', esc(t.sub || '')),
      t.mes ? grupo('mat', 'Qual matéria?', [['tudo', '⭐ Tudo', 'Tudo: metade Português e metade Matemática.'], ['mat', '🔢 Matemática', 'Matemática: só as questões de Matemática do mês.'], ['por', '🔤 Português', 'Português: só as questões de Português do mês.']]) : null,
      doBanco ? grupo('tam', 'Quantas questões?', [['curta', '⚡ 10', '10 questões.'], ['media', '⏱ 20', '20 questões.'], ['normal', '📚 30', '30 questões.']], tamanhos)
        : grupo('tam', 'Qual tamanho?', [['normal', '📚 Completa', () => `Completa: todas as ${base().length} questões.`], ['media', '⏱ Média', () => `Média: metade das questões, total de ${qtd(base().length, 'media')}.`], ['curta', '⚡ Curta', () => `Curta: 30% das questões, total de ${qtd(base().length, 'curta')}. Ideal para dias mais cansados.`]]),
      grupo('modo', 'Como vai ser?', [['aula', '📘 Aula', 'Aula: só passa para a próxima quando acertar. Os erros continuam contando no relatório.'], ['prova', '📝 Prova', 'Prova: responde e segue. Se errar, conta como erro e passa para a próxima, sem mostrar a resposta.']]),
      t.paginas.some(precisaLapis) ? grupo('lapis', 'Tem lápis digital?', [['nao', '👆 Sem lápis', 'Sem lápis: saem todas as atividades que precisam de lápis. Fica só tocar e digitar.'], ['sim', '✏️ Com lápis', 'Com lápis: entram as atividades de traçar e escrever com a caneta.']]) : null,
      t.paginas.some(precisaLapis) ? grupo('traco', 'Como vai ser o traçado?', [['facil', '🙂 Fácil', 'Fácil: se a linha sair da faixa, some só o último traço.'], ['desafio', '🔥 Desafio', 'Desafio: a faixa fica mais fina e, se sair dela, apaga tudo e recomeça.']]) : null,
      user ? grupo('quem', 'Quem vai fazer?', [soTeste ? null : ['rafael', '👦 RAFA', 'RAFA: vale como registro. Guarda acertos, erros e estrelas.'], ['adulto', '🧪 TESTE', soTeste ? 'TESTE: esta conta só faz teste. Não grava registro nem conta estrelas.' : 'TESTE: para o adulto experimentar. Não grava registro nem conta estrelas.']].filter(Boolean)) : null,
      info, comeca, btn('← Voltar', () => { const m = MATERIAS.find(m => m.tarefas.includes(t)); m ? materia(m) : inicio(); }, 'big')].filter(Boolean));
    resumo();
    const sc = el('div', 'scroll'); sc.appendChild(corpo); tela(sc);
  }
  /* primeira atividade de cada login: quem vai fazer? RAFAEL conta como registro; o adulto conta como teste */
  function perguntaQuem(depois, voltar) {
    if (soTeste) { quemFaz = 'adulto'; return depois(); }
    const NOME = primeiroNome().toUpperCase();
    const opc = (rotulo, expl, q, cls) => { const w = el('div', 'quem-op'); w.append(btn(rotulo, () => { quemFaz = q; depois(); }, 'big ' + (cls || '')), el('div', 'quem-expl', expl)); return w; };
    pagina(el('h1', '', 'Quem vai fazer a atividade?'), el('div', 'q menor', `Quem vai fazer a atividade é <b>${esc(NOME)}</b> ou <b>RAFAEL</b>?`),
      opc('RAFAEL', 'Com a opção <b>RAFAEL</b> conta como registro: guarda os acertos, os erros e as estrelas.', 'rafael', 'pri'),
      opc(esc(NOME), `<b>${esc(NOME)}</b> &gt; Conta como teste, não registra os acertos/erros.`, 'adulto'),
      voltar ? btn('← Voltar', voltar, 'ghost') : null);
  }
  const materiaDe = pg => PT.includes(pg.tipo) ? 'PORTUGUÊS' : 'MATEMÁTICA';
  /* questões novas de 15 em 15 dias: t.libera = 'aaaa-mm-dd' (dia em que a tarefinha abre) */
  const hojeISO = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const liberada = t => !t.libera || t.libera <= hojeISO();
  const dataLib = t => t.libera ? t.libera.slice(8, 10) + '/' + t.libera.slice(5, 7) : '';
  /* banco do mês: Curto 10, Médio 20, Completo 30 */
  const TAM_TESTE = { curta: 10, media: 20, normal: 30 };
  /* chave da questão: chaves em ordem alfabética, porque o banco na nuvem (jsonb) guarda as chaves em outra ordem.
     Sem isso, as sessões que voltavam da nuvem não contavam como vistas e o sorteio repetia (Tulio, 19/12: o Sonic saiu de novo antes do Bob).
     Sem libera/peso/hab: as sessões antigas das Tarefinhas 1 a 6 também contam, e a mesma questão em dois grupos é uma só. */
  const canon = v => Array.isArray(v) ? '[' + v.map(canon).join(',') + ']' : v && typeof v === 'object' ? '{' + Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}' : JSON.stringify(v);
  const chavePg = pg => canon(Object.assign({}, pg, { libera: undefined, peso: undefined, hab: undefined, mes: undefined, vai: undefined }));
  /* quantas vezes cada questão do banco já saiu para o Rafa (sessões de verdade, não as de teste do adulto) */
  /* por questão: quantas vezes saiu (n) e quando saiu pela última vez (ult); cada sessão conta uma vez só, mesmo vindo do aparelho e da nuvem */
  const vistasDe = fam => { const v = {}, ja = new Set(); if (!fam) return v; sessoes.concat(outros || []).forEach(s => { if (!s || s.apagada || s.teste || (fam !== '*' && !String(s.tarefa || '').startsWith(fam)) || !s.paginas || ja.has(s.id)) return; ja.add(s.id); const t = Number(s.updated) || Date.parse(s.updated || s.inicio || s.data || 0) || 0;
    new Set(s.paginas.map(chavePg)).forEach(k => { const x = v[k] = v[k] || { n: 0, ult: 0 }; x.n++; if (t > x.ult) x.ult = t; }); }); return v; };
  /* ---------- notas (Tulio, 20/12) ----------
     Nota de 0 a 10 de cada tarefa = questões dela que o Rafa fez em qualquer lugar: na própria tarefa (partes antigas incluídas),
     na Tarefa do mês, na Revisão e na tarefa montada. A questão é reconhecida pelo conteúdo (chavePg). Acerto vale 1, "em parte" 0,5, erro 0;
     traçado aguardando avaliação e questão não feita não contam. Semana = últimos 7 dias; mês = últimos 30 dias, contando hoje (Tulio, 21/12: médias móveis). */
  const VAL_NOTA = { ok: 1, meio: .5, no: 0 };
  const fmtNota = v => v == null ? '–' : v >= 9.95 ? '10' : (Math.round(v * 10) / 10).toFixed(1).replace('.', ',');
  let cacheKs = new WeakMap(), cacheTs = new Map();
  const chavesSes = s => { let k = cacheKs.get(s); if (!k) { const t = tarefaS(s); k = s.pg.map((p, i) => t.paginas[i] ? chavePg(t.paginas[i]) : ''); cacheKs.set(s, k); } return k; };
  const chavesT = t => { let k = cacheTs.get(t); if (!k) { k = new Set(t.paginas.map(chavePg)); cacheTs.set(t, k); } return k; };
  const sessoesRafa = () => { const ja = new Set(); return sessoes.concat(outros || []).filter(s => { if (!s || s.apagada || s.teste || !s.pg || ja.has(s.id) || !tarefaS(s)) return false; ja.add(s.id); return true; }); };
  function notasDe(t, filtro) {
    const ks = chavesT(t), pts = [];
    sessoesRafa().forEach(s => { const tt = tarefaS(s), kk = chavesSes(s); let ok = 0, q = 0;
      s.pg.forEach((p, i) => { const pg = tt.paginas[i]; if (!pg || (!ks.has(kk[i]) && pg.vai !== t.id) || (filtro && !filtro(pg))) return; const r = resultado(pg, p, s); if (!(r in VAL_NOTA)) return; ok += VAL_NOTA[r]; q++; });
      if (q) pts.push({ d: Number(s.inicio) || Date.parse(s.inicio) || 0, ok, q, s }); });
    const f = new Date(); f.setHours(0, 0, 0, 0); f.setDate(f.getDate() + 1); const iniS = +f - 7 * 864e5, iniM = +f - 30 * 864e5;
    const junta = l => { const ok = l.reduce((a, x) => a + x.ok, 0), q = l.reduce((a, x) => a + x.q, 0); return { nota: q ? 10 * ok / q : null, q, vezes: l.length }; };
    return { pts, semana: junta(pts.filter(x => x.d >= iniS)), mes: junta(pts.filter(x => x.d >= iniM)), sempre: junta(pts) };
  }
  const corNota = v => v == null ? 'sem' : v >= 8 ? 'alta' : v >= 5 ? 'media' : 'baixa';
  /* detalhes da nota (abre no chevron): semana, mês e sempre + gráfico da evolução */
  function detalheNota(N, extra) {
    const d = el('div', 'nota-det'), card = (rot, x) => `<div class="nota-card ${corNota(x.nota)}"><small>${rot}</small><b>${fmtNota(x.nota)}</b><span>${x.q ? `${x.q} ${x.q === 1 ? 'questão' : 'questões'}` : 'ainda não fez'}</span></div>`;
    d.innerHTML = `<div class="nota-cards">${card('Semana', N.semana)}${card('Mês', N.mes)}${card('Sempre', N.sempre)}</div><div class="leg">Semana = últimos 7 dias; Mês = últimos 30 dias, contando hoje.</div>`;
    /* gráfico por DIA (Tulio, 20/12): junta todas as questões do dia numa nota só, para uma questão errada sozinha não virar nota 0 */
    const dias = {}; N.pts.forEach(x => { const k = new Date(x.d).toDateString(), y = dias[k] = dias[k] || { d: x.d, ok: 0, q: 0 }; y.ok += x.ok; y.q += x.q; if (x.d > y.d) y.d = x.d; });
    const porDia = Object.values(dias);
    if (porDia.length > 1) { d.appendChild(el('div', 'nota-tit', 'Evolução da nota (por dia)')); d.insertAdjacentHTML('beforeend', (innerWidth < 600 ? grafico(porDia, 340, 170, true, true) : grafico(porDia, 640, 200, true, true))); }
    else d.appendChild(el('div', 'leg', porDia.length ? 'O gráfico da evolução aparece depois do segundo dia.' : 'Ainda não tem nota: faça a tarefa para ver aqui.'));
    d.appendChild(el('div', 'leg', extra || 'Conta as questões desta tarefa feitas aqui, na Tarefa do mês e no Corre do Monstro.'));
    return d;
  }
  /* botão da nota ao lado da tarefa: mostra a nota de sempre; o chevron abre os detalhes */
  function botaoNota(N, det, chave) {
    cfg.notasAb = cfg.notasAb || {};
    const v = N.sempre.nota, b = btn(`<span class="nb-t"><small>nota</small><b>${fmtNota(v)}</b></span><span class="chev" aria-hidden="true">${CHEV}</span>`, null, 'nota-btn ' + corNota(v), 'Ver a nota da semana, do mês e de sempre, e o gráfico');
    b.setAttribute('aria-label', `Nota ${fmtNota(v)}. Ver detalhes`);
    const abre = on => { det.hidden = !on; b.classList.toggle('aberta', on); b.setAttribute('aria-expanded', on); };
    abre(!!cfg.notasAb[chave]); b.onclick = () => { const on = det.hidden; abre(on); cfg.notasAb[chave] = on; salvaCfg(); };
    return b;
  }
  /* sorteio do mês (Tulio, 19/12): metade de cada matéria, Português primeiro.
     Grupo = ponto (hab) + estilo (tipo). Os grupos de foco (peso 2) entram duas vezes em cada rodada, a manutenção uma vez.
     Dentro do grupo sai primeiro a questão que saiu menos vezes: não repete até todas do grupo terem saído.
     Os grupos menos vistos começam a rodada; no fim as questões do mesmo ponto ficam juntas (o teclado é o mesmo). */
  /* Plano da semana (Tulio, 22/12): a mistura da tarefinha é montada uma vez por semana (na segunda, ou quando o adulto pede "Remontar"),
     pelas respostas da semana que passou, e não muda a cada questão nova. Cada ponto ganha um peso:
     pede atenção (abaixo de 75% ou não melhorou) 3, ficou para trás (sem respostas na semana) 2, novo (menos de 5 respostas na vida) 2,
     indo bem (75% a 84%) 2, já domina (85% ou mais) 0,5, com no máximo 2 questões por vez, só para conferir se voltou a errar. */
  const PLANO_PESO = { atencao: 3, atras: 2, novo: 2, bom: 2, domina: .5 };
  const PLANO_ROT = { atencao: 'Pede atenção', atras: 'Ficou para trás', novo: 'Novo, ainda medindo', bom: 'Indo bem', domina: 'Já domina' };
  const PLANO_DICA = { atencao: 'Abaixo de 75% na semana que passou, ou não melhorou em relação à semana anterior: entra mais vezes',
    atras: 'Ele já fez antes, mas quase nada na semana que passou: volta a entrar para ver como está', novo: 'Ponto novo, com menos de 5 respostas: entra para medir',
    bom: 'De 75% a 84% na semana que passou e melhorando: entra normalmente', domina: '85% ou mais na semana que passou: entram poucas (até 2 por vez), só para conferir se voltou a errar' };
  function planoSemana() {
    const seg = iniSemana(), fim = cfg.planoBase && cfg.planoBase >= seg ? cfg.planoBase : seg, ini = fim - 7 * 864e5, ini2 = ini - 7 * 864e5;
    const pts = {};
    sessoesRafa().forEach(s => { const t0 = Number(s.inicio) || 0; if (t0 >= fim) return; const tt = tarefaS(s);
      s.pg.forEach((p, i) => { const pg = tt.paginas[i]; if (!pg || matDe(pg, s) === 'cal' || pg.guiada) return; /* M ou N guiada é aula especial: fica fora do plano da semana (Tulio, 25/12) */ const r = resultado(pg, p, s); if (!['ok', 'no', 'meio'].includes(r)) return;
        porPonto0(Object.assign({}, pg, { hab: pontoDe(pg, s) }), p, r).forEach(([h, c]) => { h = HAB_NOVO[h] || h; if (!h) return;
          const x = pts[h] = pts[h] || { w: { ok: 0, q: 0 }, w2: { ok: 0, q: 0 }, tot: { ok: 0, q: 0 } }, add = o => { o.q++; if (c) o.ok++; };
          add(x.tot); if (t0 >= ini) add(x.w); else if (t0 >= ini2) add(x.w2); }); }); });
    const cat = h => { const x = pts[h]; if (!x || x.tot.q < 5) return 'novo'; if (x.w.q < 3) return 'atras';
      const pw = x.w.ok / x.w.q; if (pw >= .85 && x.w.q >= 6) return 'domina';
      const naoMelhorou = x.w2.q >= 3 && pw - x.w2.ok / x.w2.q <= .05;
      return pw < .75 || naoMelhorou ? 'atencao' : 'bom'; };
    return { fim, ini, ini2, pts, cat, peso: h => PLANO_PESO[cat(h)], remontado: fim !== seg };
  }
  /* sorteio da tarefinha (Tulio, 19/12; por ponto desde 22/12): metade de cada matéria, Português primeiro.
     Cada ponto (hab) entra pelo peso do plano da semana; todo ponto entra pelo menos uma vez quando cabe.
     Dentro do ponto os estilos (tipo) se alternam, e sai primeiro a questão que saiu menos vezes (não repete até todas terem saído).
     No fim as questões do mesmo ponto ficam juntas (o teclado é o mesmo). */
  function sorteiaMes(pool, n, vistas) {
    const mistura = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
    const vv = pg => ((vistas || {})[chavePg(pg)] || {}).n || 0, ul = pg => ((vistas || {})[chavePg(pg)] || {}).ult || 0;
    const vistos = new Set(), unicos = pool.filter(pg => { const k = chavePg(pg); if (vistos.has(k)) return false; vistos.add(k); return true; });
    const P = planoSemana();
    const escolhe = (lista, k) => {
      const porHab = {}; lista.forEach(pg => (porHab[pg.hab || ''] = porHab[pg.hab || ''] || []).push(pg));
      const fila = h => { const tp = {}; porHab[h].forEach(pg => (tp[pg.tipo] = tp[pg.tipo] || []).push(pg));
        const qs = mistura(Object.values(tp).map(l => mistura(l).sort((a, b) => vv(a) - vv(b) || ul(a) - ul(b)))).sort((a, b) => vv(a[0]) - vv(b[0]));
        const out = []; while (qs.some(q => q.length)) qs.forEach(q => { if (q.length) out.push(q.shift()); }); return out; };
      const habs = mistura(Object.keys(porHab)), w = h => P.peso(h), filas = {}, cont = {}, cred = {}; habs.forEach(h => { filas[h] = fila(h); cont[h] = 0; cred[h] = 0; });
      const out = [], poe = h => { out.push(filas[h].shift()); cont[h]++; };
      if (k >= habs.length) habs.slice().sort((a, b) => w(b) - w(a)).forEach(poe);
      while (out.length < k) { /* rodízio por peso: cada ponto ganha crédito pelo peso e sai o de maior crédito */
        let viv = habs.filter(h => filas[h].length && !(P.cat(h) === 'domina' && cont[h] >= 2)); if (!viv.length) viv = habs.filter(h => filas[h].length); if (!viv.length) break;
        const T = viv.reduce((a, h) => a + w(h), 0); viv.forEach(h => { cred[h] += w(h); }); const h = viv.reduce((a, b) => cred[b] > cred[a] ? b : a); cred[h] -= T; poe(h); }
      const ordem = [...new Set(lista.map(pg => pg.hab))];
      return out.sort((a, b) => ordem.indexOf(a.hab) - ordem.indexOf(b.hab) || (a.tipo < b.tipo ? -1 : a.tipo > b.tipo ? 1 : 0)); };
    const por = unicos.filter(pg => PT.includes(pg.tipo)), mat = unicos.filter(pg => !PT.includes(pg.tipo));
    const kp = Math.min(por.length, Math.ceil(n / 2)), km = Math.min(mat.length, n - kp);
    return escolhe(por, kp + Math.max(0, n - kp - km)).concat(escolhe(mat, km));
  }
  /* pgDaMat: a questão é desta matéria? (as Tarefinhas do mês misturam as duas) */
  const pgDaMat = (m, pg) => !!pg && (m.id === 'por') === PT.includes(pg.tipo);
  function trocaMateria(nome, depois, comeco) {
    const fala = nome === 'PORTUGUÊS' ? 'Português' : 'Matemática', txt = comeco ? 'Começando com' : 'Agora vamos para';
    const im = el('img', 'troca-img'); im.src = nome === 'PORTUGUÊS' ? 'rafa/detona-portugues.webp' : 'rafa/detona-matematica.webp'; im.alt = 'Detona Rafa de ' + fala; im.draggable = false;
    pagina(im, el('h1', 'troca-tit', txt + ' <b>' + nome + '</b>'), btn('Vamos lá →', depois, 'big pri'));
    falar(txt + ' ' + fala + '!');
  }
  function pausa(depois) {
    const ideias = ['Estique os braços para cima', 'Gire os ombros devagar', 'Levante e dê 5 pulinhos', 'Aperte as mãos e solte', 'Beba um pouco de água'];
    const ideia = ideias[Math.floor(Math.random() * ideias.length)];
    pagina(el('h1', '', '☕ Pausa'), el('div', 'q', 'Respire com a bolinha'), el('div', 'respira', '<span></span>'), el('div', 'q menor', 'Cresce: puxe o ar · Diminui: solte o ar'), el('div', 'q menor', ideia), btn('Continuar a tarefa →', depois, 'big pri'));
    falar('Hora da pausa. Respire com a bolinha. ' + ideia);
  }
  /* elogio (Tulio, 19/12): acerto rápido = fala a resposta + música de vitória (sem voz falando "tadã", 24/12);
     o "Muito bem" (variado) fica para quando ele demorou mais de ELOGIO_SEG segundos na questão */
  const ELOGIO_SEG = 30; /* Tulio, 19/12: mediana do Rafa ~14 s; acima de 30 s ~1 em cada 6 acertos */
  /* Tulio, 19/12: o elogio só vem quando ele demora o dobro da média (mediana ~14 s nos acertos de primeira), sempre com o nome dele */
  const FRASES = ['Parabéns, Rafa! Muito bem!', 'Muito bem, Rafa! Mandou bem!', 'Isso aí, Rafa! Caprichou!', 'Arrasou, Rafa! Muito bem!', 'Parabéns, Rafa! Você conseguiu!', 'Muito bem, Rafa! Pensou direitinho!', 'Show de bola, Rafa! Parabéns!', 'Que capricho, Rafa! Muito bem!'];
  const RAFA_POSES = ['punhos', 'pulando', 'comemorando', 'doisinho', 'joinha'], SUPER_POSES = ['super-pouso', 'super-punho'], DETONA_POSES = ['detona-murro', 'detona-estrelas', 'detona-heroi'];
  /* "eita, errei" (Tulio, 19/12): só no primeiro erro de cada questão, pequeno no canto, sobe do círculo, balança e some. Sem som, sem festa */
  function eitaRafa() {
    document.querySelectorAll('.eita-rafa').forEach(x => x.remove());
    const w = el('div', 'eita-rafa' + (cfg.calmo ? ' calmo' : ''), '<span class="er-circ"></span><img src="rafa/eita.webp" alt="" draggable="false">');
    w.setAttribute('aria-hidden', 'true'); document.body.appendChild(w); setTimeout(() => w.remove(), 2400);
  }
  /* acerto no modo Super Rafa (Tulio, 19/12): mais rápida, mais aguda e com fanfarra subindo no final. Só música, sem voz */
  const NOTAS_SUPER = [[72, 0, 1], [76, 1, 1], [79, 2, 1], [84, 3, 1], [79, 4, 1], [84, 5, 1], [88, 6, 2], [84, 8, .7], [88, 8.7, .7], [91, 9.4, .7], [96, 10.1, 6]];
  function somSuper() {
    if (cfg.calmo || !audio()) return; const b = .075;
    NOTAS_SUPER.forEach(([m, t, d]) => { tom(m, t * b, d * b + .1, 'square', .045); tom(m + 12, t * b, d * b + .08, 'triangle', .03); });
    [[48, 0, 4], [55, 4, 4], [60, 8, 8]].forEach(([m, t, d]) => tom(m, t * b, d * b + .15, 'triangle', .18));
    [88, 91].forEach(m => tom(m, 10.1 * b, .8, 'square', .03));
  }
  /* música do acerto (Tulio, 24/12): no lugar do "tadã" falado. Três fanfarras próprias de ~2 s que se revezam; devolve a função que para a música */
  const MUSICAS_ACERTO = [
    { b: .12, mel: [[67, 0, 1], [67, 1, 1], [67, 2, 1], [72, 3, 2], [76, 5, 1], [74, 6, 1], [76, 7, 1], [79, 8, 6]], baixo: [[48, 0, 3], [52, 3, 3], [55, 6, 2], [48, 8, 6]], fim: [84, 88, 91] },
    { b: .12, mel: [[72, 0, 1], [76, 1, 1], [79, 2, 2], [77, 4, 1], [81, 5, 1], [79, 6, 2], [83, 8, 1], [84, 9, 6]], baixo: [[48, 0, 4], [53, 4, 2], [55, 6, 3], [48, 9, 6]], fim: [88, 91, 96] },
    { b: .13, mel: [[79, 0, 1], [76, 1, 1], [79, 2, 1], [84, 3, 2], [81, 5, 1], [83, 6, 1], [84, 7, 6]], baixo: [[48, 0, 3], [53, 3, 2], [55, 5, 2], [48, 7, 6]], fim: [91, 96, 100] }
  ];
  function somAcerto() {
    const a = audio(); if (!a) return () => {};
    const k = (cfg.musAcerto || 0) % MUSICAS_ACERTO.length, { b, mel, baixo, fim } = MUSICAS_ACERTO[k], g = a.createGain(); cfg.musAcerto = k + 1; salvaCfg();
    g.connect(master); saida = g;
    mel.forEach(([m, t, d]) => { tom(m, t * b, d * b + .12, 'square', .045); tom(m, t * b, d * b + .15, 'triangle', .15); });
    baixo.forEach(([m, t, d]) => tom(m, t * b, d * b + .18, 'triangle', .19));
    const u = mel[mel.length - 1][1] * b; fim.forEach((m, j) => tom(m, u + .05 + j * .07, .4, 'sine', .04));
    saida = null;
    return () => { g.gain.setValueAtTime(1, a.currentTime); g.gain.linearRampToValueAtTime(0, a.currentTime + .15); };
  }
  /* acerto: primeiro fala a resposta, depois a música ou o parabéns; só então segue */
  const FRASES_SUPER = ['Parabéns!', 'Mandou bem!', 'Isso aí!', 'Muito bem!', 'Show!', 'Arrasou!']; /* modo Super Rafa: fica como era (Tulio, 19/12) */
  function festa(wrap, numero, depois, demorou, superRafa) {
    const k0 = cfg.festa || 0; cfg.festa = k0 + 1;
    let frase = '';
    if (superRafa) { frase = FRASES_SUPER[k0 % FRASES_SUPER.length]; demorou = true; }
    else if (demorou) { let j = Math.floor(Math.random() * FRASES.length); if (FRASES[j] === cfg.ultFrase) j = (j + 1) % FRASES.length; frase = FRASES[j]; cfg.ultFrase = frase; }
    salvaCfg(); if (superRafa) somSuper();
    /* só aparecem figurinhas que ele já ganhou, sempre no modo normal (sem efeito de rara: saía quebrado, pedido do Tulio 14/12); sem nenhuma ainda, sorteia qualquer uma */
    const minhas = posicoes(figs().tem).map(i => ({ i, t: null }));
    const esc2 = minhas.length ? minhas[Math.floor(Math.random() * minhas.length)] : { i: Math.floor(Math.random() * Math.max(1, MASCOTES.total)), t: null };
    const k = esc2.i;
    /* tela de acerto com o Rafa (Tulio, 19/12): fundo preto 50%, "resposta, você acertou!" em cima e o Rafa subindo da borda de baixo com um pulinho.
       As poses se revezam; quando ele demorou (mais de ELOGIO_SEG), aparece o Rafa surpreso. No modo Super Rafa fica como era (figurinha). */
    const numHtml = numero != null ? `<b${[].concat(numero).length > 1 ? ' class="varios"' : ''}>${[].concat(numero).map(x => temLetra(x) ? esc(x) : cor(x)).join(' · ')}</b>` : '';
    let o;
    /* dobro ligado (Tulio, 19/12): imagens do Super Rafa (cabelo amarelo) ou do Detona Rafa, conforme o vídeo que ligou o dobro */
    const comSuper = !!superRafa, poses2 = S && S.x2v === 'detona' ? DETONA_POSES : SUPER_POSES;
    if (!superRafa || comSuper) {
      const pose = comSuper ? poses2[(cfg.superPose = ((cfg.superPose || 0) + 1) % poses2.length)] : demorou ? 'surpreso' : RAFA_POSES[(cfg.rafaPose = ((cfg.rafaPose || 0) + 1) % RAFA_POSES.length)];
      o = el('div', 'festa rafa-acertou' + (comSuper && poses2 === SUPER_POSES ? ' super' : '') + (cfg.calmo ? ' calmo' : ''), `<div class="ra-txt">${numHtml ? numHtml + '<span>, você acertou!</span>' : '<span>Você acertou!</span>'}${demorou ? `<em>${esc(frase)}</em>` : ''}</div><img class="ra-rafa" src="rafa/acertou/${pose}.webp" alt="${comSuper ? (poses2 === DETONA_POSES ? 'Detona Rafa' : 'Super Rafa') : 'Rafa comemorando'}" draggable="false">`);
      salvaCfg();
    } else o = el('div', 'festa', `<div class="cena">${MOEDA.replace('class="moeda"', 'class="estrela moeda-festa"')}<div class="mascote${esc2.t ? ' rara ' + esc2.t : ''}">${comFx(k, esc2.t)}</div><div class="balao">${numero != null ? `<b${[].concat(numero).length > 1 ? ' class="varios"' : ''}>${[].concat(numero).map(x => temLetra(x) ? esc(x) : cor(x)).join(' · ')}</b>` : ''}<span>${frase}</span></div></div>`);
    o.dataset.tip = 'Toque para continuar';
    let foi = false, t0 = Date.now(), tm, paraMusica = null;
    const segue = () => { if (foi) return; foi = true; clearTimeout(tm); if (paraMusica) paraMusica(); depois(); };
    const musica = () => { if (!foi && !demorou && !paraMusica) paraMusica = somAcerto(); }; /* só no acerto rápido; o demorado e o Super Rafa têm voz */
    const MIN = 6800; /* a comemoração dura uns 5 s a mais; o botão Próximo fecha antes */
    o.onclick = segue; o.appendChild(btn('Próximo →', e => { if (e && e.stopPropagation) e.stopPropagation(); segue(); }, 'pri proximo-festa', 'Fechar e ir para a próxima')); wrap.appendChild(o);
    if (diverte()) setTimeout(() => { const b = o.querySelector('.balao b, .ra-txt b'); if (b) b.classList.add('brilha'); explosaoDe(b || o.querySelector('.estrela, .ra-rafa')); }, 420);
    if (cfg.calmo || !window.speechSynthesis) { musica(); tm = setTimeout(segue, MIN); return; }
    const fim = () => { if (foi) return; musica(); const resto = Math.max(400, MIN - (Date.now() - t0)); clearTimeout(tm); tm = setTimeout(segue, resto); };
    tm = setTimeout(segue, 12000);
    const voz = [numero != null ? [].concat(numero).map(x => temLetra(x) ? fala(x) : extenso(x)).join(', ') + (demorou ? '!' : '.') : '', frase].filter(Boolean).join(' ');
    if (voz) falar(voz, fim); else fim();
  }

  /* termômetro contínuo (Tulio, 17/12): os acertos seguidos e o 2x passam de uma tarefa para a outra.
     Cada sessão guarda quando a sequência mudou (seqT); ao entrar numa tarefa, vale a sequência mais recente do Rafa
     (de qualquer conta). Prova e teste do adulto ficam de fora. */
  function herdaSeq() {
    if (!S || S.teste || S.modo === 'prova') return;
    const ult = sessoes.concat(outros).filter(x => x !== S && x.id !== S.id && !x.apagada && !x.teste && x.modo !== 'prova' && x.seqT).sort((a, b) => b.seqT - a.seqT)[0];
    if (ult && ult.seqT > (S.seqT || 0)) { S.seq = ult.seq || 0; S.dobro = ult.dobro ? 1 : 0; S.seqT = ult.seqT; if (ult.x2v) S.x2v = ult.x2v; }
  }
  let ferramenta = 'seta', rafaPos = null; /* rafaPos: onde o Rafa da barra estava (sessão e questão) */
  function aula() {
    const t = tarefaS(S), i = S.at, pg = t.paginas[i], P = S.pg[i] || (S.pg[i] = { a: {}, d: [], s: 0 });
    const prova = S.modo === 'prova';
    herdaSeq();
    if (!P.o) P.o = innerHeight > innerWidth ? 'r' : 'p';
    const retrato = P.o === 'r', W = retrato ? 600 : 1000; let H;
    const escreve = ['sum', 'problem', 'du', 'money', 'dictation', 'extenso', 'seq', 'escreve'].includes(pg.tipo);
    const desenha = precisaLapis(pg); ferramenta = desenha ? 'lapis' : 'seta';

    const wrap = el('div', 'aula'), top = el('div', 'top'), area = el('div', 'area'), stage = el('div', 'stage'), tools = el('div', 'tools');
    const relogio = el('b', 'num', tempo(P.s)); relogio.dataset.tip = 'Tempo nesta questão';
    const N = t.paginas.length, marcas = Array.from({ length: Math.floor((N - 1) / 10) }, (_, j) => `<s style="left:${(j + 1) * 10 / N * 100}%"></s>`).join('');
    /* barra de progresso com o Rafa em pixel art (Tulio, 16/12): ele fica parado no fim da parte preta
       e, ao passar de questão, anda até a posição nova (de costas para a esquerda quando volta). */
    const pctDe = n => (n + 1) / N * 100;
    const trilho = el('div', 'trilho'), barra = el('div', 'bar', `<i style="width:${pctDe(i)}%"></i>${marcas}`), boneco = el('img', 'rafa-anda');
    boneco.alt = ''; boneco.draggable = false; boneco.src = 'rafa/parado.png'; boneco.style.left = pctDe(i) + '%';
    trilho.dataset.tip = `Questão ${i + 1} de ${N}`; trilho.append(barra, boneco);
    const de = rafaPos && rafaPos.id === S.id && rafaPos.i !== i ? rafaPos.i : null; rafaPos = { id: S.id, i };
    if (de != null && !cfg.calmo && boneco.animate) {
      const dur = Math.min(1800, 750 + Math.abs(i - de) * 120), op = { duration: dur, easing: 'linear' }, fill = barra.querySelector('i');
      boneco.src = 'rafa/andando.gif'; boneco.classList.toggle('volta', i < de);
      boneco.animate([{ left: pctDe(de) + '%' }, { left: pctDe(i) + '%' }], op);
      fill.animate([{ width: pctDe(de) + '%' }, { width: pctDe(i) + '%' }], op);
      setTimeout(() => { boneco.src = 'rafa/parado.png'; }, dur); /* depois de voltar, fica parado virado para a esquerda */
    }
    if (!prova) preparaFestaX2();
    top.append(btn('✕', () => { salvar(S); enviaTeste(S); inicio(); }, 'icon', S.teste ? 'Sair do teste' : 'Sair (o que foi feito fica guardado)'), btn('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13"/></svg>', () => {
        /* cancelar a tarefa e apagar o registro: pergunta 2 vezes */
        if (!confirm('Cancelar esta tarefa e APAGAR o registro dela?')) return;
        if (!confirm('Tem certeza? O que ele fez nesta tarefa será apagado e não dá para desfazer.')) return;
        if (!S.teste) { S.apagada = 1; salvar(S); } const antes = S; S = null; inicio(); void antes;
      }, 'icon lixo', 'Cancelar a tarefa e apagar o registro'), el('span', 'conta', `${i + 1} de ${N}<small>${N - i - 1 ? 'faltam ' + (N - i - 1) : 'última!'}</small>`), el('span', 'modo', (S.teste ? '🧪 Teste · ' : '') + (prova ? '📝 Prova' : '📘 Aula')), relogio);
    if (!prova && pg.dobro) { const x2 = el('span', 'x2-selo', 'X2'); x2.dataset.tip = 'Palavras cruzadas: cada uma vale o dobro de estrelas'; top.insertBefore(x2, relogio); }
    /* segunda linha: o Rafa andando na barra, o termômetro de acertos (só na Aula) e o saldo de estrelas */
    const termo = prova ? null : termoEl(S.seq || 0, !!S.dobro), saldoA = saldoEl('na-aula'), top2 = el('div', 'top2');
    top2.append(...[trilho, termo, saldoA].filter(Boolean));
    const cv = el('canvas');

    let campoAtivo = null, ocupado = false;
    let pendC = -1; const dv = !prova && diverte() && pg.op !== '−' && (pg.tipo === 'sum' || (pg.tipo === 'problem' && P.a.montou));
    const limpaPend = () => { pendC = -1; stage.querySelectorAll('.cel.dois').forEach(x => x.classList.remove('dois')); };
    const somaCol = c => { let carry = 0, sm = 0; for (let j = 0; j <= c; j++) { sm = (pg.tipo === 'problem' && P.a.montou ? pg.itens[0].map((_, q) => Number(P.a['o' + q])) : pg.itens[0]).reduce((a, n) => a + (Number(String(n).split('').reverse()[j]) || 0), 0) + carry; carry = Math.floor(sm / 10); } return sm; };
    /* o 1 do "vai um" vira uma bolinha espacial que viaja até cima da dezena */
    function voaVaiUm(de, col, dig) {
      const alvoC = stage.querySelector(`[data-v="${col}"]`); if (!de || !alvoC) return;
      const r0 = de.getBoundingClientRect(), r1 = alvoC.getBoundingClientRect(), x0 = r0.left + r0.width / 2, y0 = r0.top + r0.height / 2, x1 = r1.left + r1.width / 2, y1 = r1.top + r1.height / 2;
      const bola = el('div', 'bola-espacial', '+' + esc(dig)); document.body.appendChild(bola); alvoC.textContent = ''; alvoC.classList.add('espera');
      const an = bola.animate([{ transform: `translate(${x0}px,${y0}px) scale(1.5)`, offset: 0 }, { transform: `translate(${(x0 + x1) / 2}px,${Math.min(y0, y1) - 110}px) scale(1.1)`, offset: .5 }, { transform: `translate(${x1}px,${y1}px) scale(.75)`, offset: 1 }], { duration: 1200, easing: 'cubic-bezier(.45,0,.25,1)', fill: 'forwards' });
      const rastro = setInterval(() => { const r = bola.getBoundingClientRect(); estrelinhas(r.left + r.width / 2, r.top + r.height / 2, 1, 24, false); }, 90);
      an.onfinish = () => { clearInterval(rastro); bola.remove(); alvoC.textContent = '+' + dig; alvoC.classList.remove('espera'); alvoC.classList.add('chegou'); somCola(); estrelinhas(x1, y1, 6, 40, false); };
    }
    const expande = k => { stage.querySelectorAll('.cel.largo').forEach(x => x.classList.remove('largo')); const m = /^s0c(\d)$/.exec(k || ''); if (!dv || !m) return; const c0 = Number(m[1]); if (c0 + 1 < stage.querySelectorAll('.ans.cel').length && somaCol(c0) >= 10) { const e = stage.querySelector(`[data-k="${k}"]`); if (e) e.classList.add('largo'); } };
    const marca = k => { if (pendC >= 0 && k !== 's0c' + pendC) limpaPend(); expande(k); campoAtivo = k; stage.querySelectorAll('.ans').forEach(x => x.classList.toggle('sel', x.dataset.k === k)); stage.querySelectorAll('.du>div').forEach(c => c.classList.toggle('ativa', !!c.querySelector('.ans.sel'))); };
    const ir = n => { salvar(S); if (n >= N) { S.fim = S.fim || Date.now(); salvar(S); return fim(); } S.pausas = S.pausas || {}; if (n > i && n % 10 === 0 && !S.pausas[n]) { S.pausas[n] = 1; S.at = n; salvar(S); limpa(); limpa = () => {}; return pausa(aula); }
      /* trocou de matéria no meio da atividade (Teste do mês mistura as duas): tela avisando antes (Tulio, 19/12) */
      if (n > i && t.paginas[n] && materiaDe(t.paginas[n]) !== materiaDe(pg) && !S.pausas['m' + n]) { S.pausas['m' + n] = 1; S.at = n; salvar(S); limpa(); limpa = () => {}; return trocaMateria(materiaDe(t.paginas[n]), aula); }
      S.at = n; aula(); };
    const balanca = () => { const pgEl = stage.querySelector('.page'); pgEl.classList.remove('balanca'); void pgEl.offsetWidth; pgEl.classList.add('balanca'); };
    const temResposta = () => {
      const A = P.a, cheio = k => A[k] != null && A[k] !== '';
      if (pg.tipo === 'sum') return cheio('s0');
      if (pg.tipo === 'problem' && A.montou) return cheio('s0');
      if (pg.tipo === 'problem' && !cheio('r')) return cheio('op') && pg.itens[0].every((_, j) => cheio('o' + j));
      if (pg.tipo === 'problem' || pg.tipo === 'extenso') return cheio('r');
      if (pg.tipo === 'du') return cheio('d0U') || cheio('d0D');
      if (pg.tipo === 'money') return cheio('mU') || cheio('mD');
      if (pg.tipo === 'dictation') return cheio('t0U') || cheio('t0D');
      if (pg.tipo === 'seq') return lacunas(pg).every(j => cheio('q' + j + 'U') || cheio('q' + j + 'D'));
      if (pg.tipo === 'choose') return A.c != null;
      if (pg.tipo === 'hear') return A.h0 != null;
      if (pg.tipo === 'link') return Object.keys(A).length > 0;
      if (pg.tipo === 'paint') return Object.keys(A).some(k => A[k]);
      if (pg.tipo === 'trace') return P.d.length > 0;
      if (pg.tipo === 'letra') return (!pg.guiada || !!P.a.boca) && faltas(pg).every((_, j) => letraEm(pg, P.a, j) != null);
      if (pg.tipo === 'pedaco') return P.a.c != null;
      if (pg.tipo === 'escreve') return cheio('r');
      if (pg.tipo === 'separa') return Object.keys(A).some(k => /^g\d/.test(k) && A[k]);
      if (pg.tipo === 'cruzada') return Object.keys(celsCruz(pg).c).every(k => cheio(k));
      if (pg.tipo === 'achaErro') return A.w != null && A.c != null;
      return true;
    };
    const escrito = () => { const A = P.a; if (pg.tipo === 'letra') return [...pg.palavra].map((c, k) => { const j = faltas(pg).indexOf(k); return j < 0 ? c : (letraEm(pg, A, j) || '_'); }).join(''); if (pg.tipo === 'escreve') return String(A.r || '').toUpperCase(); if (pg.tipo === 'pedaco') return comPedaco(pg, A); if (pg.tipo === 'separa') return separada(pg, A); if (pg.tipo === 'cruzada') return pg.pl.map(p => escritaCruz(p, A)).join(' '); if (pg.tipo === 'achaErro') return trocada(pg, A); if (pg.tipo === 'sum') return A.s0; if (pg.tipo === 'problem' && A.montou) return A.s0; if (pg.tipo === 'problem' && !A.r) return pg.itens[0].map((_, j) => A['o' + j] || '?').join(' ' + (A.op || '?') + ' '); if (pg.tipo === 'problem' || pg.tipo === 'extenso') return A.r; if (pg.tipo === 'seq') return lacunas(pg).map(j => (A['q' + j + 'D'] || '') + (A['q' + j + 'U'] || '') || '?').join(' '); const p = { du: 'd0', money: 'm', dictation: 't0' }[pg.tipo]; if (p) return (A[p + 'D'] || '') + (A[p + 'U'] || ''); if (pg.tipo === 'choose') return A.c; if (pg.tipo === 'hear') return A.h0; if (pg.tipo === 'link') return pg.itens[0].map(v => v + '→' + (A['l' + v] || '?')).join(' '); if (pg.tipo === 'paint') { let v = 0; for (let j = 0; j < (pg.barras || 4); j++) v += A['b' + j] ? 10 : 0; for (let j = 0; j < 9; j++) v += A['u' + j] ? 1 : 0; return v; } return ''; };
    const acertou = () => {
      P.ok = 1; P.feito = 1; ocupado = true; stage.querySelectorAll('.card.pick').forEach(c => c.classList.add('certa'));
      /* combo (Tulio, 15/12): 5 acertos de primeira seguidos liga o X2; daí cada acerto vale 2 estrelas até ele errar.
         Palavras cruzadas (pg.dobro) valem sempre o dobro. Só na Aula; no teste do adulto aparece, mas não conta estrela. */
      let combo = false, vale = 1;
      if (!prova) {
        if (pg.dobro || S.dobro) { S.extras = (S.extras || 0) + 1; P.x2 = 1; vale = 2; }
        if (!(P.erros || []).length) { S.seq = (S.seq || 0) + 1; if (S.seq >= 5 && !S.dobro) { S.dobro = 1; combo = true; } } else S.seq = 0;
        S.seqT = Date.now();
      }
      salvar(S); if (prova) return ir(i + 1);
      /* acerto (Tulio, 16/12): o Concluir fica amarelo e a estrela-moeda voa até o saldo no topo; o termômetro sobe */
      const okB = nav.querySelector('.btn.ok'); if (okB) okB.classList.add('amarelo');
      saldoA.classList.add('recebe'); (vale === 2 ? (a, b, c, f) => voaDuas(b, f) : voaMoedas)(okB, saldoA, vale, () => { atualizaSaldo(saldoA); setTimeout(() => saldoA.classList.remove('recebe'), 500); });
      poeTermo(termo, S.seq, !!S.dobro && !combo);
      const segue = () => roboDesejo(() => abrePacotes(() => ir(i + 1)));
      festa(wrap, ['link', 'trace'].includes(pg.tipo) ? null : pg.tipo === 'seq' ? seqResp(pg) : resposta(pg), () => { if (!combo) return segue(); wrap.querySelectorAll('.festa').forEach(f => f.remove()); termoCentro(termo, () => festaX2(wrap, segue)); }, (P.s || 0) > ELOGIO_SEG, !!S.dobro && !combo); }; /* no acerto que liga o dobro, o Rafa normal aparece primeiro e só depois vem o vídeo da transformação */
    const errou = (e, v) => {
      const tinha = S.seq || 0, quente = !!S.dobro && !prova;
      P.erros = P.erros || []; P.erros.push({ e, v, t: Date.now() }); S.seq = 0; if (!prova) S.seqT = Date.now();
      if (!prova && P.erros.length === 1) eitaRafa();
      if (termo) { if (quente) quebraTermo(termo); else if (tinha) poeTermo(termo, 0, false); }
      if (S.dobro && !prova) { S.dobro = 0; const xs = wrap.querySelector('.x2-selo'); if (xs && !pg.dobro) xs.remove(); setTimeout(() => avisoDiscreto('O dobro acabou. Acerte 5 seguidas para ganhar de novo!'), 700); }
      salvar(S);
      if (prova) { P.feito = 1; salvar(S); return ir(i + 1); }
      if (pg.tipo === 'cruzada') { ui.ruins = {}; Object.entries(celsCruz(pg).c).forEach(([k, c]) => { if ((P.a[k] || '') !== c.l) ui.ruins[k] = 1; }); ui.muda(); }
      if (pg.tipo === 'escreve') { ui.erro = true; ui.muda(); }
      balanca(); somErro(); ocupado = true; const marcadas = [...stage.querySelectorAll('.card.pick')]; marcadas.forEach(c => c.classList.add('errada')); setTimeout(() => marcadas.forEach(c => c.classList.remove('errada')), 900);
      setTimeout(() => { ocupado = false; if (escreve && pg.tipo !== 'escreve') { Object.keys(P.a).forEach(k => { if (P.a.montou && (k === 'montou' || /^o\d/.test(k))) return; delete P.a[k]; }); ui.muda(); const pr = stage.querySelector('.ans.inicio') || stage.querySelector('.ans'); if (pr) marca(pr.dataset.k); } desenhaNav(); }, 650);
    };
    /* Concluir: só aqui a resposta é conferida (evita chutar até acertar) */
    const concluir = () => {
      if (ocupado) return;
      if (pg.tipo === 'trace') {
        if (pg.modo === 'sem') {
          const caixas = [...stage.querySelectorAll('.cxs')], r = cv.getBoundingClientRect(), por = caixas.map(() => []);
          P.d.forEach(st => { if (st.e || st.p.length < 4) return; const pts = []; for (let j = 0; j < st.p.length; j += 2) pts.push([r.left + st.p[j] * r.width / cv.width, r.top + st.p[j + 1] * r.height / cv.height]);
            const cx = pts.reduce((a, q) => a + q[0], 0) / pts.length, cy = pts.reduce((a, q) => a + q[1], 0) / pts.length, k = caixas.findIndex(c => { const b = c.getBoundingClientRect(); return cx >= b.left && cx <= b.right && cy >= b.top && cy <= b.bottom; }); if (k >= 0) por[k].push(pts); });
          if (por.some(x => !x.length)) return balanca();
          const res = por.map((sts, k) => parecido(sts, pg.itens[0], caixas[k].getBoundingClientRect()));
          if (res.every(x => x.r === 'ok')) return acertou();
          const inv = res.some(x => x.r === 'esp'); P.d.length = 0; P.tr = []; pintar(cv, P.d);
          return errou('traço do ' + pg.itens[0], inv ? 'invertido' : 'muito diferente');
        }
        if (pg.modo === 'livre') { if (!P.d.length) return balanca(); P.feito = 1; salvar(S); return ir(i + 1); }
        const total = stage.querySelectorAll('.alvo').length;
        if ((P.tr || []).length >= total) return acertou();
        if (!P.d.length) return balanca();
        return errou('traço do ' + pg.itens.join(' '), 'não terminou');
      }
      if (pg.tipo === 'problem' && !P.a.montou && !(P.a.r != null && P.a.r !== '') && !P.a.op) { /* esqueceu a operação: só treme e avisa, não conta erro */
        balanca(); const sbt = stage.querySelector('.sinal-btn'); if (sbt) { sbt.classList.add('pisca-op'); setTimeout(() => sbt.classList.remove('pisca-op'), 1600); avisa(sbt, 'Escolha a operação', 2600, true); } return;
      }
      if (!temResposta()) return balanca();
      if (pg.tipo === 'problem' && !P.a.montou && !(P.a.r != null && P.a.r !== '')) {
        const ord = pg.op === '−' ? x => x : x => x.sort((a, b) => a - b); /* na subtração a ordem importa: o maior em cima */
        const certo = ord(pg.itens[0].map(Number)).join(','), feito = ord(pg.itens[0].map((_, j) => Number(P.a['o' + j]))).join(',');
        if (certo !== feito || P.a.op !== (pg.op || '+')) return errou('montar a conta', escrito());
        P.a.montou = 1; P.montou = (P.erros || []).filter(e => e.e === 'montar a conta').length ? 'depois' : 'de primeira'; delete P.h; salvar(S); somCola(); avisoDiscreto('✅ Conta montada! Agora resolva.'); return ir(i);
      }
      const r = corrige(pg, P.a);
      if (r === true) acertou();
      else if (pg.tipo === 'seq') { /* guarda a primeira lacuna errada: o relatório mostra, por ex., 80 → 90 */
        const A = P.a, j = lacunas(pg).find(x => Number(String(A['q' + x + 'D'] || 0) + String(A['q' + x + 'U'] || 0)) !== pg.itens[0][x] || !A['q' + x + 'U']);
        errou(pg.itens[0][j], (A['q' + j + 'D'] || '') + (A['q' + j + 'U'] || ''));
      } else if (pg.tipo === 'cruzada') { const p = pg.pl.find(q => escritaCruz(q, P.a) !== q.w); errou(p.w, escritaCruz(p, P.a)); }
      else if (pg.tipo === 'achaErro') errou(pg.certa, P.a.w !== pg.erro ? 'outra palavra' : trocada(pg, P.a));
      else if (pg.tipo === 'escreve' && window.PadroesErro && PadroesErro.outraPalavra(pg.palavra, escrito())) { /* outro nome certo para a figura (Tulio, 21/12): não conta erro, a voz diz a palavra */
        (P.outras = P.outras || []).push({ e: pg.palavra, v: escrito(), t: Date.now() }); P.a.r = ''; ui.muda(); salvar(S);
        avisoDiscreto('Esse nome também combina com o desenho! Aqui a palavra é ' + pg.palavra + '.'); falar('Esse nome também combina com o desenho! Aqui a palavra é ' + fala(pg.palavra) + '.');
      } else errou(resposta(pg) != null ? resposta(pg) : pg.t, escrito());
    };
    const digita = c => {
      ui.erro = false;
      if (pg.tipo === 'cruzada') { /* escreve na palavra escolhida e passa para a próxima caixinha */
        if (ocupado || ui.sel == null) return; const p = pg.pl[ui.sel]; ui.ruins = ui.ruins || {}; delete ui.ruins[casaCruz(p, ui.pos)];
        /* avançar e voltar pulam as casas do cruzamento que já têm a letra da outra palavra */
        if (c === '⌫') { if (P.a[casaCruz(p, ui.pos)]) delete P.a[casaCruz(p, ui.pos)]; else { const j = livreCruz(pg, ui.sel, P.a, ui.pos - 1, -1, ui.ruins); if (j >= 0) { ui.pos = j; delete P.a[casaCruz(p, j)]; delete ui.ruins[casaCruz(p, j)]; } } }
        else { P.a[casaCruz(p, ui.pos)] = c; const j = livreCruz(pg, ui.sel, P.a, ui.pos + 1, 1, ui.ruins); if (j >= 0) ui.pos = j; }
        return ui.muda();
      }
      if (!campoAtivo || ocupado) return; const du = /[DU]$/.test(campoAtivo); let v = String(P.a[campoAtivo] || '');
      const cm = /^s0c(\d)$/.exec(campoAtivo);
      if (cm) {
        const i0 = Number(cm[1]), L = stage.querySelectorAll('.ans.cel').length, put = (k, x) => { P.a[k] = x; const b = stage.querySelector(`[data-k="${k}"]`); if (b) b.textContent = x; };
        if (c === '⌫') { if (v) put(campoAtivo, ''); else if (i0 > 0) { marca('s0c' + (i0 - 1)); put(campoAtivo, ''); } }
        else if (dv && pendC === i0 && c !== '⌫') { // segundo algarismo: o primeiro vira "vai um" e sobe
          const primeiro = P.a[campoAtivo], celEl = stage.querySelector(`[data-k="${campoAtivo}"]`); put(campoAtivo, c); limpaPend(); const kk = campoAtivo;
          if (!pg.itens[0].some(n => String(n).length > i0 + 1)) { /* nenhum número tem algarismo na próxima casa: não precisa "subir um", vai direto no resultado */
            put('s0c' + (i0 + 1), primeiro); if (i0 + 2 < L) marca('s0c' + (i0 + 2)); else marca('s0c' + i0);
            let t2 = ''; for (let j = L - 1; j >= 0; j--) { const x = P.a['s0c' + j] || ''; if (x || t2) t2 += x || ' '; }
            P.a.s0 = t2; salvar(S); return;
          }
          P.a['v' + (i0 + 1)] = primeiro; if (celEl) { celEl.classList.add('largo'); celEl.textContent = primeiro + c; }
          setTimeout(() => { if (celEl) { celEl.textContent = c; celEl.classList.remove('largo'); } voaVaiUm(celEl, i0 + 1, primeiro); }, 550); if (i0 + 1 < L) marca('s0c' + (i0 + 1));
        } else {
          put(campoAtivo, c); const sz = somaCol(i0);
          if (dv && sz >= 10 && c === String(Math.floor(sz / 10)) && i0 + 1 < L) { pendC = i0; const ce = stage.querySelector(`[data-k="${campoAtivo}"]`); if (ce) ce.classList.add('dois'); }
          else if (i0 + 1 < L) marca('s0c' + (i0 + 1));
        }
        /* junta as casas no número (casas vazias à esquerda não contam) */
        let txt = ''; for (let j = L - 1; j >= 0; j--) { const x = P.a['s0c' + j] || ''; if (x || txt) txt += x || ' '; }
        P.a.s0 = txt; salvar(S); return;
      }
      if (c === '⌫' && du && campoAtivo.endsWith('U') && !v) { const d = campoAtivo.slice(0, -1) + 'D'; marca(d); P.a[d] = ''; const b = stage.querySelector(`[data-k="${d}"]`); if (b) b.textContent = ''; salvar(S); return; }
      v = c === '⌫' ? v.slice(0, -1) : du ? c : (v + c).slice(0, pg.tipo === 'escreve' ? 14 : 4);
      P.a[campoAtivo] = v; const b = stage.querySelector(`[data-k="${campoAtivo}"]`); if (b) b.textContent = v; salvar(S);
      if (du && c !== '⌫' && campoAtivo.endsWith('D')) marca(campoAtivo.slice(0, -1) + 'U');
      else if (pg.tipo === 'seq' && c !== '⌫' && campoAtivo.endsWith('U')) { const vz = lacunas(pg), j = vz.indexOf(Number(campoAtivo.slice(1, -1))); if (j >= 0 && j + 1 < vz.length) marca('q' + vz[j + 1] + 'D'); }
    };
    const ui = {
      sel: pg.tipo === 'cruzada' ? 0 : null, pos: pg.tipo === 'cruzada' ? inicioCruz(pg, 0, P.a) : 0, erro: false, prova,
      muda() { salvar(S); stage.querySelector('.page').replaceWith(conteudo(pg, P.a, retrato, ui)); marca(campoAtivo); if (ui.cabe) ui.cabe(); },
      teclado(k) { marca(k); }
    };
    /* traçado: confere direção de cada traço */
    const avaliaTraco = st => {
      if (pg.tipo !== 'trace' || ['livre', 'sem'].includes(pg.modo) || ocupado || st.e) return;
      const alvos = [...stage.querySelectorAll('.alvo')]; if (!alvos.length) return;
      const r = cv.getBoundingClientRect(), pts = [];
      for (let j = 0; j < st.p.length; j += 2) pts.push([r.left + st.p[j] * r.width / cv.width, r.top + st.p[j + 1] * r.height / cv.height]);
      if (pts.length < 4) return;
      let melhor = null;
      alvos.forEach((path, idx) => {
        const m = path.getScreenCTM(), L = path.getTotalLength(), am = [];
        for (let k = 0; k <= 80; k++) { const q = path.getPointAtLength(L * k / 80), sp = new DOMPoint(q.x, q.y).matrixTransform(m); am.push([sp.x, sp.y, k / 80]); }
        const xs = am.map(a => a[0]), ys = am.map(a => a[1]), diag = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) || 1;
        let soma = 0; const ts = pts.map(p => { let b = 1e9, tt = 0; for (const a of am) { const d = Math.hypot(a[0] - p[0], a[1] - p[1]); if (d < b) { b = d; tt = a[2]; } } soma += b; return tt; });
        const media = soma / pts.length / diag;
        if (!melhor || media < melhor.media) melhor = { idx, media, ts };
      });
      if (melhor.media > .2) return;
      const ts = melhor.ts, cob = Math.max(...ts) - Math.min(...ts); if (cob < .3) return;
      let sobe = 0, desce = 0; for (let j = 1; j < ts.length; j++) { const d = ts[j] - ts[j - 1]; if (Math.abs(d) > .5) continue; if (d > 0) sobe += d; else desce -= d; }
      if (desce > sobe * 1.3) { P.erros = P.erros || []; P.erros.push({ e: 'traço do ' + pg.itens.join(' '), v: 'ao contrário', t: Date.now() }); balanca(); setTimeout(() => { P.d.length = 0; P.tr = []; pintar(cv, P.d); salvar(S); }, 650); return; }
      if (cob < .55) return;
      P.tr = P.tr || []; const nova = !P.tr.includes(melhor.idx); if (nova) P.tr.push(melhor.idx); salvar(S);
      if (nova && diverte()) { const fim = pts[pts.length - 1]; estrelinhas(fim[0], fim[1], P.tr.length >= alvos.length ? 26 : 10, P.tr.length >= alvos.length ? 140 : 70, true); }
    };
    /* área obrigatória: se a linha sair da faixa cinza, treme e volta ao começo */
    let cache = null;
    const vigia = st => {
      if (pg.tipo !== 'trace' || ['livre', 'sem'].includes(pg.modo) || ocupado) return true;
      if (!cache || cache.st !== st) {
        cache = { st, alvos: [...stage.querySelectorAll('.alvo')].map(path => { const m = path.getScreenCTM(), L = path.getTotalLength(), sc = Math.hypot(m.a, m.b), pts = []; for (let k = 0; k <= 160; k++) { const q = path.getPointAtLength(L * k / 160), sp = new DOMPoint(q.x, q.y).matrixTransform(m); pts.push([sp.x, sp.y]); } return { pts, tol: Number(path.dataset.faixa) / 2 * sc * (S.traco === 'desafio' ? .55 : .85) + 2 }; }) };
        if (!cache.alvos.length) return true;
      }
      const r = cv.getBoundingClientRect(), n = st.p.length, x = r.left + st.p[n - 2] * r.width / cv.width, y = r.top + st.p[n - 1] * r.height / cv.height;
      if (cache.alvos.some(a => a.pts.some(p => Math.hypot(p[0] - x, p[1] - y) <= a.tol))) { if (diverte()) brilhoEm(x, y); return true; }
      P.erros = P.erros || []; P.erros.push({ e: 'traço do ' + pg.itens.join(' '), v: 'saiu da linha', t: Date.now() }); balanca();
      /* Fácil: some só o último traço (ligaDesenho já tira). Desafio: apaga tudo e recomeça. */
      if (S.traco === 'desafio') setTimeout(() => { P.d.length = 0; P.tr = []; pintar(cv, P.d); salvar(S); }, 0); else setTimeout(() => { salvar(S); }, 0);
      return false;
    };
    let pad = null, padBlocos = null;
    if (pg.tipo === 'escreve' || pg.tipo === 'cruzada') { /* teclado reduzido: só as letras da tarefa, na ordem do teclado normal */
      /* teclado novo (Figma do Aulinhas, 19/12): letras em grade, na ordem do teclado normal; o apagar ocupa duas casas no fim */
      pad = el('div', 'pad letras'); ['QWERTYUIOP', 'ASDFGHJKLÇ', 'ZXCVBNMÉ'].join('').split('').filter(c => pg.teclas.includes(c)).forEach(c => pad.appendChild(btn(c, () => digita(c))));
      const ap = btn('<svg class="ic-apaga" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5h11v14H9l-6-7z"/><path d="M12 9l5 6M17 9l-5 6"/></svg>', () => digita('⌫'), 'apaga', 'Apaga a última letra'); const nL = pad.children.length, sp = c => (c - nL % c) || c; ap.style.setProperty('--sp4', sp(4)); ap.style.setProperty('--sp5', sp(5)); pad.appendChild(ap);
    } else if (escreve) { /* números: 1 a 9, depois BLOCOS, 0 e apagar (Figma, 19/12) */
      pad = el('div', 'pad nums'); '123456789'.split('').forEach(c => pad.appendChild(btn(c, () => digita(c))));
      padBlocos = el('span', 'vazio'); pad.append(padBlocos, btn('0', () => digita('0')), btn('<svg class="ic-apaga" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5h11v14H9l-6-7z"/><path d="M12 9l5 6M17 9l-5 6"/></svg>', () => digita('⌫'), 'apaga', 'Apaga o último número')); }
    area.appendChild(stage);
    const ico = { seta: '<svg viewBox="0 0 24 24"><path d="M5 3l14 8-6 2-3 6z"/></svg>', lapis: '<svg viewBox="0 0 24 24"><path d="M4 20l1-5L16 4l4 4L9 19zM14 6l4 4"/></svg>', borracha: '<svg viewBox="0 0 24 24"><path d="M3 15l10-10 8 8-7 7H8zM8 10l8 8M14 20h7"/></svg>' };
    const fs = {};
    const usa = f => { ferramenta = f; stage.classList.toggle('seta', f === 'seta'); for (const k in fs) fs[k].classList.toggle('on', k === f); };
    if (desenha) {
    [['seta', 'Seta', 'Seta: tocar e escolher'], ['lapis', 'Lápis', 'Lápis: escrever e desenhar'], ['borracha', 'Borracha', 'Borracha: apagar um pedaço']].forEach(([f, l, d]) => { fs[f] = btn(ico[f] + `<small>${l}</small>`, () => usa(f), '', d); tools.appendChild(fs[f]); });
    tools.appendChild(btn('<svg viewBox="0 0 24 24"><path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13"/></svg><small>Limpar</small>', () => { P.d.length = 0; P.tr = []; pintar(cv, P.d); salvar(S); }, '', 'Apagar todo o desenho desta questão'));
    }
    /* material dourado: mostra os números da conta em barras e bolinhas */
    const nums = pg.tipo === 'sum' || pg.tipo === 'problem' ? pg.itens[0] : null;
    if (nums && nums.every(x => x < 100)) {
      let painel = null;
      (padBlocos ? { appendChild: b => { b.classList.add('blocos-tec'); padBlocos.replaceWith(b); } } : tools).appendChild(btn('<svg viewBox="0 0 24 24"><rect x="4" y="3" width="5" height="18"/><circle cx="16.5" cy="16.5" r="3.5"/></svg><small>Blocos</small>', () => {
        if (painel) { painel.remove(); painel = null; return; }
        painel = el('div', 'blocos', nums.map(x => `<div><b>${cor(x)}</b>${blocos(x, retrato ? 100 : 150)}</div>`).join('') + '<small>Barra azul = 10 · bolinha vermelha = 1 · toque para fechar</small>');
        painel.onclick = () => { painel.remove(); painel = null; }; area.appendChild(painel);
      }, '', 'Mostrar a conta com barras (dezenas) e bolinhas (unidades)'));
    }
    const nav = el('div', 'tools nav');
    const desenhaNav = () => {
      nav.innerHTML = '';
      const volta = btn('←', () => ir(i - 1), 'icon', 'Questão anterior'); volta.disabled = !i;
      const segue = btn('→', () => ir(i + 1), 'icon', 'Próxima (só depois de concluir esta)'); segue.disabled = !P.feito;
      const etapa1 = pg.tipo === 'problem' && !P.a.montou && !(P.a.r != null && P.a.r !== '');
      nav.append(volta, btn(etapa1 ? 'Continuar →' : i + 1 === N ? '✓ Concluir e terminar' : '✓ Concluir', concluir, 'ok', etapa1 ? 'Conferir a conta montada e ir para a próxima parte' : 'Conferir a resposta'), segue);
      /* na aula, depois de 3 tentativas, o adulto pode deixar pular (conta como erro) */
      if (!prova && !P.feito && (P.erros || []).length >= 3) nav.appendChild(btn('Pular', () => { P.feito = 1; P.pulou = 1; S.seq = 0; S.dobro = 0; S.seqT = Date.now(); salvar(S); ir(i + 1); }, 'ghost', 'Pular esta questão (conta como erro)'));
    };
    desenhaNav();
    const tit = el('div', 'tit'), ouve = btn('🔊', () => falar(leitura(pg)), 'ouve icon', 'Ouvir a pergunta'); tit.append(el('span', '', esc(pg.t)), ouve);
    /* teclado ao lado da questão no computador e embaixo no celular, longe do Concluir (Figma, 19/12) */
    const corpoQ = el('div', 'corpo-q' + (pad ? ' com-pad ' + (pad.classList.contains('letras') ? 'pad-l' : 'pad-n') : '')); corpoQ.append(...[area, pad].filter(Boolean));
    wrap.append(...[top, top2, tit, corpoQ, tools, nav].filter(Boolean)); tela(wrap);
    if (!P.h) P.h = Math.round(pg.img && pg.tipo === 'problem' ? (retrato ? 580 + (P.a.montou ? 150 * pg.itens[0].length + 240 : 120 * pg.itens[0].length + 330) : Math.max(620, P.a.montou ? 150 * pg.itens[0].length + 420 : 120 * pg.itens[0].length + 520)) : pg.img ? (retrato ? 1000 : 580) : pg.tipo === 'cruzada' ? (retrato ? 940 : 620) : pg.tipo === 'achaErro' ? (retrato ? 1000 : 640) : Math.max(pg.tipo === 'sum' ? 150 * pg.itens[0].length + 260 : pg.tipo === 'problem' ? (P.a.montou ? 150 * pg.itens[0].length + 420 : 120 * pg.itens[0].length + 520) : pg.tipo === 'extenso' ? 600 : pg.escrito ? 120 * pg.itens[0].length + 140 : escreve ? 540 : retrato ? 700 : 560, Math.min(retrato ? 1000 : 900, W * (area.clientHeight - 4) / (area.clientWidth - 8))));
    H = P.h; P.w = W; stage.style.width = W + 'px'; stage.style.height = H + 'px'; cv.width = W; cv.height = H;
    stage.append(conteudo(pg, P.a, retrato, ui), cv); ligaDesenho(cv, P.d, () => ferramenta === 'borracha', st => { salvar(S); if (st) avaliaTraco(st); }, vigia); usa(ferramenta);
    const primeiro = stage.querySelector('.ans.inicio') || stage.querySelector('.ans'); if (primeiro) marca(primeiro.dataset.k);
    /* palavras cruzadas: no começo, avisa na tela e na voz que cada uma vale o dobro de estrelas */
    if (pg.dobro && !prova && !S.avisoDobro) { S.avisoDobro = 1; salvar(S); anuncio(wrap, 'X2', 'Palavras cruzadas!<br>Cada uma vale o dobro de estrelas', 'Nas palavras cruzadas, você vai ganhar o dobro de estrelas por cada questão!'); }

    const ajusta = () => { const k = Math.min((area.clientWidth - 8) / W, (area.clientHeight - 4) / H); stage.style.transform = `scale(${k})`; stage.style.left = (area.clientWidth - W * k) / 2 + 'px'; stage.style.top = (area.clientHeight - H * k) / 2 + 'px'; };
    ajusta();
    /* nada pode ficar cortado (pedido do Tulio, 15/12): mede o conteúdo e, se passar da altura, aumenta o quadro; o ajusta() reduz tudo para caber na tela */
    const cabe = () => { const pe = stage.querySelector('.page'); if (!pe) return; const jc = pe.style.justifyContent; pe.style.justifyContent = 'flex-start'; const nh = pe.scrollHeight; pe.style.justifyContent = jc;
      if (nh > H + 1) { H = P.h = Math.ceil(nh) + 16; stage.style.height = H + 'px'; cv.height = H; pintar(cv, P.d); ajusta(); } };
    cabe(); requestAnimationFrame(cabe); ui.cabe = cabe;
    const tecla = e => { if (sugAberta) return; if (['escreve', 'cruzada'].includes(pg.tipo) && e.key.length === 1 && pg.teclas.includes(e.key.toUpperCase())) digita(e.key.toUpperCase()); else if (!['escreve', 'cruzada', 'achaErro', 'letra', 'separa', 'pedaco'].includes(pg.tipo) && /^\d$/.test(e.key)) digita(e.key); else if (e.key === 'Backspace') digita('⌫'); else if (e.key === 'Enter') concluir(); };
    let ult = Date.now(), n = 0;
    const timer = setInterval(() => { const a = Date.now(); if (!document.hidden && !pausado) P.s += (a - ult) / 1000; ult = a; relogio.textContent = tempo(P.s); if (++n % 10 === 0) { S.updated = a; persist(); } }, 1000);
    addEventListener('resize', ajusta); addEventListener('keydown', tecla);
    limpa = () => { clearInterval(timer); if (!document.hidden && !pausado) P.s += (Date.now() - ult) / 1000; removeEventListener('resize', ajusta); removeEventListener('keydown', tecla); persist(); };
  }
  /* o que o botão 🔊 lê: a pergunta, nunca a resposta */
  function leitura(pg) {
    if (pg.tipo === 'sum') return pg.itens[0].map(extenso).join(pg.op === '−' ? ' menos ' : ' mais ');
    if (pg.tipo === 'problem') return pg.q;
    if (pg.tipo === 'extenso') return pg.palavra;
    if (pg.tipo === 'choose') return pg.itens[0].q;
    if (pg.tipo === 'hear' || pg.tipo === 'dictation') return extenso(pg.tipo === 'hear' ? pg.itens[0].ok : pg.itens[0]);
    if (pg.tipo === 'paint') return pg.t + '. O número é ' + extenso(pg.itens[0]);
    if (pg.tipo === 'trace') return pg.t + '. ' + pg.itens.map(x => extenso(Number(x))).join(', ');
    if (pg.tipo === 'letra' || pg.tipo === 'escreve' || pg.tipo === 'pedaco') return fala(pg.palavra);
    if (pg.tipo === 'separa') return 'Separe as palavras: ' + fala(pg.frase);
    if (pg.tipo === 'cruzada') return 'Palavras cruzadas. Toque numa figura ou numa palavra e escreva.';
    if (pg.tipo === 'achaErro') return pg.pedacos ? 'Uma palavra está errada. Leia cada uma em voz alta. Toque onde está o erro e escolha o certo.' : 'Uma palavra está errada. Toque na letra errada e escolha a letra certa.';
    if (pg.tipo === 'seq') return seqFala(pg) + '. ' + pg.itens[0].map((v, j) => lacunas(pg).includes(j) ? 'qual?' : extenso(v)).join(', ');
    return pg.t;
  }

  function fim() {
    const s = S, ganhou = s.pg.filter(p => p.ok).length + (s.extras || 0);
    if (s.teste) { s.terminou = 1; enviaTeste(s); return pagina(el('h1', '', '🧪 Teste terminado'), el('div', 'q menor', `${s.pg.filter(p => p.ok).length} acertos. Não entrou nos registros do Rafa e nenhuma estrela foi contada.`), s.tarefa === (window.TAREFA_MES || {}).id ? btn(`${IC_JOGO}Corre do Monstro<small>Teste: não conta estrelas</small>`, () => abreJogo('teste', () => {}), 'big jogo-btn com-ic px') : null, btn('Voltar ao começo', inicio, 'big pri')); }
    /* na prova os pacotinhos ficam para o fim; depois vem o convite para colar */
    abrePacotes(() => {
      const pend = paraColar().length, doMes = s.tarefa === (window.TAREFA_MES || {}).id;
      const jogo = doMes ? btn(`${IC_JOGO}Corre do Monstro<small>Você terminou a tarefa. Hora de jogar!</small>`, () => abreJogo('mes', jogou => { if (jogou) jogo.remove(); atualizaSaldo(); }), 'big jogo-btn com-ic px', 'Jogar Corre do Monstro') : null;
      pagina(el('div', 'fim-moeda', MOEDA), el('div', 'q', `Parabéns!<br>Você terminou!<br>Ganhou ${ganhou} estrelas`), jogo,
        pend ? btn(`📒 Colar no álbum<small>${pend === 1 ? 'Você tem 1 figurinha nova' : `Você tem ${pend} figurinhas novas`}</small>`, () => album(), 'big pri') : btn(`${icMenu('album')}Ver meu álbum`, () => album(), 'big estrelas com-ic'),
        btn(`${IC_LOJA}Mercadinho<small>${saldo() >= PRECO1 ? 'Dá para comprar um pacotinho!' : `${faltamE(PRECO1 - saldo())} para um pacotinho`}</small>`, () => loja(), 'big loja-btn', 'Comprar pacotinhos de figurinha com as estrelas'),
        btn('Voltar ao começo', inicio, 'big'), segura('Relatório (adulto, segure)', () => relatorio(s)));
      poeSaldo();
      if (!cfg.calmo) falar(`Parabéns! Você terminou! Ganhou ${ganhou} estrelas.` + (doMes ? ' Agora você pode jogar Corre do Monstro!' : pend ? ' Agora cole sua figurinha nova no álbum!' : saldo() >= PRECO1 ? ` Agora você tem ${saldo()} estrelas. Que tal passar no mercadinho?` : ''));
    });
  }

  /* ---------- área do adulto ---------- */
  const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '–';
  const dataC = d => new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  const barra = (ok, no, outro) => { const t = ok + no + (outro || 0) || 1; return `<div class="mbar" data-tip="${ok} acertos · ${no} erros"><i class="ok" style="width:${ok / t * 100}%"></i><i class="no" style="width:${no / t * 100}%"></i></div>`; };
  const kpi = (v, l) => `<div class="kpi"><b>${v}</b><span>${l}</span></div>`;
  const rotModo = s => [s.modo ? (s.modo === 'prova' ? '📝 Prova' : '📘 Aula') : '', s.lapis ? (s.lapis === 'sim' ? '✏️ Com lápis' : '👆 Sem lápis') : '', s.tam === 'curta' ? '⚡ Curta' : s.tam === 'media' ? '⏱ Média' : '', s.traco === 'desafio' ? '🔥 Desafio' : ''].filter(Boolean).map(x => `<span class="tag">${x}</span>`).join('');
  /* junta tudo: por tipo de questão, por número, padrões de erro */
  function analisa(lista, filtro) {
    const tipos = {}, nums = {}, pads = {}, trocas = {};
    lista.forEach((s, si) => {
      const t = tarefaS(s); if (!t) return;
      s.pg.forEach((p, i) => {
        const pg = t.paginas[i], r = resultado(pg, p, s); if (!pg || !r || r === 'pend' || (filtro && !filtro(pg, s))) return;
        const ty = tipoDe(pg), x = tipos[ty] = tipos[ty] || { ok: 0, no: 0, ses: {} }, xs = x.ses[si] = x.ses[si] || { ok: 0, q: 0, d: s.inicio, s };
        x[r === 'ok' ? 'ok' : 'no']++; xs.q++; if (r === 'ok') xs.ok++;
        const n = alvo(pg); if (n != null) { const y = nums[n] = nums[n] || { ok: 0, no: 0, tempo: 0, ses: {}, qs: [] }, ys = y.ses[si] = y.ses[si] || { ok: 0, q: 0, d: s.inicio, tempo: 0, s }; y[r === 'ok' ? 'ok' : 'no']++; y.tempo += p.s; ys.tempo += p.s; ys.q++; if (r === 'ok') ys.ok++; y.qs.push({ s, i, r, pg, p }); }
        (p.erros || []).forEach(e => {
          const k = invertidaOk(pg, s, e.v) ? 'Soma escrita ao contrário (contada como certa)' : padrao(e.e, e.v, pg), z = pads[k] = pads[k] || { n: 0, ex: {} }; z.n++; const ek = e.e === 'montar a conta' ? `${nomeV(e.v)} (certo: ${contaCerta(pg)}; ${erroConta(pg, e.v).d})` : `${e.e} → ${nomeV(e.v)}`, ex = z.ex[ek] = z.ex[ek] || { n: 0, ult: 0, onde: {} }; ex.n++; ex.ult = Math.max(ex.ult, e.t || s.inicio); ex.onde[t.nome] = 1; z.ult = Math.max(z.ult || 0, ex.ult);
          if (typeof e.e === 'number') { const tk = e.e + '→' + e.v; trocas[tk] = trocas[tk] || { e: e.e, v: e.v, n: 0, ult: 0 }; trocas[tk].n++; trocas[tk].ult = Math.max(trocas[tk].ult, e.t || 0); }
        });
      });
    });
    return { tipos, nums, pads, trocas };
  }
  /* tendência: compara a última sessão com a média das anteriores */
  /* tendência: acerto da última vez menos a média do acerto das vezes anteriores (cada vez = um registro), em %; até 4% = estável */
  const tendencia = ses => {
    const ss = Object.values(ses).sort((a, b) => a.d - b.d); if (ss.length < 2) return '<span class="leg" data-tip="Só aparece quando há 2 ou mais registros deste tipo">–</span>';
    const v = ss.map(x => x.ok / x.q), ult = v[v.length - 1], ant = v.slice(0, -1).reduce((a, b) => a + b, 0) / (v.length - 1), d = Math.round((ult - ant) * 100);
    const tip = `Última vez (${dataC(ss[ss.length - 1].d)}): ${Math.round(ult * 100)}% de acerto. Média das ${v.length - 1} ${v.length - 1 > 1 ? 'vezes anteriores' : 'vez anterior'}: ${Math.round(ant * 100)}%. Diferença: ${d > 0 ? '+' : ''}${d}%. Estável = diferença de até 4%.`;
    return d > 4 ? `<span class="sobe" data-tip="${tip}">▲ +${d}%</span>` : d < -4 ? `<span class="desce" data-tip="${tip}">▼ ${d}%</span>` : `<span class="igual" data-tip="${tip}">= estável</span>`;
  };
  const dataH = d => new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
  const dicaSes = x => `${dataH(x.d)} · ${x.ok}/${x.q} certas (${Math.round(x.ok / x.q * 100)}%)` + (x.s ? ` · ${(tarefaS(x.s) || {}).nome || ''}` : '');
  const linhaEvolVelha = ses => { const ss = Object.values(ses).sort((a, b) => a.d - b.d), pc = ss.map(x => x.ok / x.q), w = 160, h = 36, dx = ss.length > 1 ? (w - 12) / (ss.length - 1) : 0, pts = pc.map((v, j) => [6 + j * dx, h - 5 - v * (h - 10)]); return `<svg class="spark" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><line x1="0" x2="${w}" y1="${h - 5}" y2="${h - 5}" stroke="#E9E9E5"/>${pts.length > 1 ? `<polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="#121212" stroke-width="2"/>` : ''}${pts.map((p, j) => `<circle cx="${p[0]}" cy="${p[1]}" r="3" fill="#121212"><title>${dataC(ss[j].d)}: ${Math.round(pc[j] * 100)}%</title></circle>`).join('')}</svg>`; };
  /* gráfico de evolução: cada ponto é um registro; passar o mouse (ou tocar) mostra data, hora e acertos */
  function grafico(ses, w, h, grande, nota) {
    const ss = Object.values(ses).sort((a, b) => a.d - b.d), pad = grande ? 36 : 6, top = grande ? 14 : 5, base = h - (grande ? 28 : 5);
    const dx = ss.length > 1 ? (w - pad - (grande ? 16 : 6)) / (ss.length - 1) : 0, pts = ss.map((x, j) => [pad + j * dx, base - x.ok / x.q * (base - top)]);
    let g = `<svg class="spark${grande ? ' grande' : ''}" viewBox="0 0 ${w} ${h}"${grande ? ` style="aspect-ratio:${w}/${h}"` : ` width="${w}" height="${h}"`}>`;
    if (grande) [0, .5, 1].forEach(v => { const y = base - v * (base - top); g += `<line x1="${pad}" x2="${w - 6}" y1="${y}" y2="${y}" stroke="#E9E9E5"/><text x="${pad - 6}" y="${y + 4}" text-anchor="end" font-size="11" fill="#8A8A86">${nota ? v * 10 : v * 100 + '%'}</text>`; });
    else g += `<line x1="0" x2="${w}" y1="${base}" y2="${base}" stroke="#E9E9E5"/>`;
    if (pts.length > 1) g += `<polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="#121212" stroke-width="2"/>`;
    pts.forEach((p, j) => {
      const x = ss[j], cls = nota ? (x.ok / x.q >= .8 ? 'ok' : x.ok / x.q >= .5 ? 'meio' : 'no') : x.ok === x.q ? 'ok' : x.ok ? 'meio' : 'no';
      g += `<g class="pt ${cls}" data-dica="${esc(nota ? `${dataC(x.d)} · nota ${fmtNota(10 * x.ok / x.q)} (${String(x.ok).replace('.', ',')} de ${x.q})` + (x.s ? ` · ${(tarefaS(x.s) || {}).nome || ''}` : '') : dicaSes(x))}"><circle cx="${p[0]}" cy="${p[1]}" r="${grande ? 14 : 9}" fill="transparent"/><circle class="v" cx="${p[0]}" cy="${p[1]}" r="${grande ? 5 : 3}"/></g>`;
      if (grande && (ss.length <= 8 || j % Math.ceil(ss.length / 8) === 0 || j === ss.length - 1)) g += `<text x="${p[0]}" y="${h - 8}" text-anchor="middle" font-size="11" fill="#8A8A86">${dataC(x.d)}</text>`;
    });
    return g + '</svg>';
  }
  const linhaEvol = ses => grafico(ses, 160, 36);
  /* seção que abre e fecha (lembra o estado) */
  function secao(chave, titulo, leg, ...corpo) {
    cfg.fechadas = cfg.fechadas || {};
    /* dentro de Matemática e Português (chaves mat-… e por-…) cada bloco começa fechado, para não amontoar */
    const fechada = () => chave in cfg.fechadas ? !!cfg.fechadas[chave] : /^(mat|por|cal)-/.test(chave);
    const p = el('div', 'panel secao' + (fechada() ? ' fechada' : ''));
    const cab = btn(`<span><b>${titulo}</b></span><span class="chev" aria-hidden="true">${CHEV}</span>`, () => { cfg.fechadas[chave] = !fechada(); salvaCfg(); p.classList.toggle('fechada', !!cfg.fechadas[chave]); }, 'cab-sec', 'Abrir ou fechar esta parte');
    const c = el('div', 'corpo-sec'); if (leg) c.appendChild(el('div', 'leg', leg)); c.append(...corpo.filter(Boolean));
    p.append(cab, c); return p;
  }
  /* em que horas ele vai melhor: acertos e velocidade, por hora de início da atividade */
  function painelHorario(lista, pref, filtro) {
    const h = {};
    lista.forEach(s => {
      const t = tarefaS(s), c = conta(s, t, filtro), q = c.ok + c.no + c.meio; if (!q) return;
      const seg = s.pg.reduce((a, p, i) => a + (resultado(t.paginas[i], p, s) && (!filtro || filtro(t.paginas[i], s)) ? p.s || 0 : 0), 0), H = new Date(s.inicio).getHours();
      const x = h[H] = h[H] || { ok: 0, q: 0, t: 0, n: 0 }; x.ok += c.ok; x.q += q; x.t += seg; x.n++;
    });
    const horas = Object.keys(h).map(Number).sort((a, b) => a - b);
    const corpo = [];
    if (!horas.length) corpo.push(el('div', 'leg', 'Ainda não há registros para comparar.'));
    else {
      const ok = H => h[H].ok / h[H].q, vel = H => h[H].t / h[H].q, valido = horas.filter(H => h[H].q >= 5), base = valido.length ? valido : horas;
      const melhor = base.reduce((a, b) => ok(b) > ok(a) ? b : a), rapido = base.reduce((a, b) => vel(b) < vel(a) ? b : a), maxT = Math.max(...horas.map(vel)) || 1;
      const hh = H => String(H).padStart(2, '0') + 'h';
      corpo.push(el('div', 'q menor', `🏆 Mais acertos: <b>${hh(melhor)}</b> (${pct(h[melhor].ok, h[melhor].q)}) · ⚡ Mais rápido: <b>${hh(rapido)}</b> (${Math.round(vel(rapido))} s por questão)` + (valido.length ? '' : '<br><small>Ainda poucos registros: o resultado pode mudar.</small>')));
      corpo.push(el('div', 'tabela', `<table><tr><th>Hora</th><th>Acertos de primeira</th><th>Velocidade</th><th class="r">Questões</th></tr>${horas.map(H => `<tr><td class="n"><b>${hh(H)}</b></td><td>${barra(h[H].ok, h[H].q - h[H].ok)}<small>${pct(h[H].ok, h[H].q)}</small></td><td><div class="mbar" data-tip="${Math.round(vel(H))} s por questão"><i style="width:${Math.max(4, vel(H) / maxT * 100)}%;background:var(--v3-ceu)"></i></div><small>${Math.round(vel(H))} s/questão</small></td><td class="r">${h[H].q}</td></tr>`).join('')}</table>`));
    }
    return secao((pref || 'g-') + 'hora', 'Melhor hora do dia', 'Mostra em que horário ele acerta mais e responde mais rápido (hora em que a atividade começou). Barra azul menor = mais rápido. Só entram as respostas feitas pelo Rafa.', ...corpo);
  }
  /* Aviso de ponto que não melhora (Tulio, 19/12): cada questão do banco do mês tem `hab` (o ponto que ela treina).
     Junta as respostas do Rafa por ponto e por dia; com 2 dias ou mais e 6 respostas ou mais, compara o último dia com os anteriores.
     Não melhora = último dia abaixo de 80% e sem subir mais de 5 pontos sobre a média dos dias anteriores. */
  const PONTO_LETRA = { T: 'T e D', D: 'T e D', B: 'B e P', P: 'B e P', C: 'C e G', G: 'C e G', F: 'F e V', V: 'F e V', J: 'J e X', X: 'J e X' };
  /* conta por lacuna (Tulio, 20/12): cada lacuna conta em cada tentativa até ficar certa; depois de certa, não conta de novo.
     -OMA-E: TOMADE = acerto no 1º T e erro no 2º; depois TOMATE = só o acerto do 2º. A mesma regra das Metas de Rafa no Tempo. */
  /* nomes antigos de ponto que ficaram gravados nas sessões (Tulio, 20/12) */
  const HAB_NOVO = { 'Escolher a conta': 'Tipo de operação', 'Mais ou menos?': 'Tipo de operação', 'Por extenso': 'Palavra para número' };
  function porPonto(pg, p, r) { return porPonto0(pg, p, r).map(([h, c]) => [HAB_NOVO[h] || h, c]); }
  function porPonto0(pg, p, r) {
    const fs = pg.tipo === 'letra' && pg.palavra ? (Array.isArray(pg.falta) ? pg.falta : [pg.falta]).filter(x => x != null).map(Number) : [];
    if (!fs.length) return [[pg.hab, r === 'ok']];
    const palavra = String(pg.palavra).toUpperCase();
    const tent = (p.erros || []).slice().sort((a, b) => (a.t || 0) - (b.t || 0)).map(e => String(e.v || '').toUpperCase()).concat([palavra]);
    const out = [];
    fs.forEach(pos => { const L = palavra[pos], fim = pos === palavra.length - 1;
      const hp = pg.guiada ? pg.hab : fim && (L === 'E' || L === 'I') ? 'E ou I no fim' : fim && L === 'M' ? 'M no fim' : (L === 'T' || L === 'D') && palavra[pos - 1] === 'N' ? 'D e T depois do N' : PONTO_LETRA[L] || pg.hab; /* T/D logo depois do N tem ponto próprio (21/12) */
      for (const w of tent) { const x = w[pos]; if (!x || x === '_' || x === '?') continue; out.push([hp, x === L]); if (x === L) break; } });
    return out.length ? out : [[pg.hab, r === 'ok']];
  }
  /* "Pontos que não melhoram" virou a marca ⚠️ não melhora dentro de "Pedem atenção" no relatório do mês (Tulio, 20/12) */
  const hojeDe = ms => { const d = new Date(ms); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  let filtroNum = 'todos';
  function painelAnalise(an, titulo, pref) {
    const box = el('div', 'analise'), k = pref || (titulo ? 'r-' : 'g-');
    const tipos = Object.entries(an.tipos).sort((a, b) => (a[1].ok / (a[1].ok + a[1].no)) - (b[1].ok / (b[1].ok + b[1].no)));
    box.appendChild(secao(k + 'tipos', titulo || 'Por tipo de questão', 'Do que ele mais erra para o que mais acerta. Verde = acerto de primeira, vermelho = erro. Tendência = acerto da última vez menos a média das vezes anteriores, em %; até 4% é estável. Toque ou passe o mouse nos números para ver os detalhes.', el('div', 'tabela', tipos.length ? `<table><tr><th>Tipo</th><th>Acertos</th><th></th><th class="r">%</th><th>Tendência</th></tr>${tipos.map(([t, x]) => { const ss = Object.values(x.ses).sort((a, b) => b.d - a.d)[0]; return `<tr><td>${esc(t)}</td><td class="r num" data-tip="${x.ok} certas de primeira em ${x.ok + x.no} questões">${x.ok}/${x.ok + x.no}</td><td>${barra(x.ok, x.no)}</td><td class="r num">${pct(x.ok, x.ok + x.no)}</td><td>${tendencia(x.ses)}${ss ? `<span class="leg" data-tip="Última vez: ${esc(dicaSes(ss))}"> · última ${dataC(ss.d)}</span>` : ''}</td></tr>`; }).join('')}</table>` : '<div class="leg">Sem questões avaliadas ainda.</div>')));
    const pads = Object.entries(an.pads).sort((a, b) => b[1].n - a[1].n);
    box.appendChild(secao(k + 'pads', 'Onde está errando', 'Cada erro foi classificado pelo tipo de troca. Os exemplos mostram o que era → o que ele respondeu.', el('div', 'tabela', pads.length ? `<table><tr><th>Padrão</th><th class="r">Vezes</th><th>Exemplos</th></tr>${pads.map(([t, z]) => `<tr><td><b>${esc(t)}</b></td><td class="r num" data-tip="${z.n} ${z.n > 1 ? 'erros' : 'erro'} deste tipo · último ${dataH(z.ult)}">${z.n}</td><td><div class="pilulas">${Object.entries(z.ex).sort((a, b) => b[1].n - a[1].n).slice(0, 6).map(([e, c]) => `<span class="tag" data-tip="Era ${esc(e.split(' → ')[0])}, respondeu ${esc(e.split(' → ')[1] || 'em branco')} · ${c.n} ${c.n > 1 ? 'vezes' : 'vez'} · última ${dataH(c.ult)} · ${esc(Object.keys(c.onde).join(', '))}">${esc(e)}${c.n > 1 ? ` <b class="vezes">(x${c.n})</b>` : ''}</span>`).join('')}${Object.keys(z.ex).length > 6 ? `<span class="leg" data-tip="${esc(Object.keys(z.ex).slice(6).join(' · '))}">+${Object.keys(z.ex).length - 6}</span>` : ''}</div></td></tr>`).join('')}</table>` : '<div class="leg">Nenhum erro registrado.</div>')));
    const todos = Object.keys(an.nums).map(Number).sort((a, b) => a - b);
    if (todos.length) {
      const trocasDe = n => Object.values(an.trocas).filter(x => x.e === n).sort((a, b) => b.n - a.n);
      const nums = todos.filter(n => filtroNum === 'todos' || (filtroNum === 'erros' ? an.nums[n].no > 0 : an.nums[n].no === 0));
      const filtro = el('div', 'seg filtro');
      [['todos', 'Todos'], ['erros', 'Só com erros'], ['acertos', 'Só acertos']].forEach(([v, l]) => filtro.appendChild(btn(l, () => { filtroNum = v; const novo = painelAnalise(an, titulo, pref); box.replaceWith(novo); }, filtroNum === v ? 'on' : '', v === 'erros' ? 'Números em que ele errou alguma vez' : v === 'acertos' ? 'Números em que ele nunca errou' : 'Todos os números')));
      const tab = el('div', 'tabela', nums.length ? `<table><tr><th>Número</th><th class="r">Acertos</th><th>Evolução</th><th>Confunde com</th><th class="r">Tempo</th><th></th></tr>${nums.map(n => { const x = an.nums[n], tr = trocasDe(n); return `<tr class="lin-num" data-n="${n}"><td class="n"><button type="button" class="btn-num" data-n="${n}" data-tip="Ver o ${n} em detalhe">${cor(n)}</button></td><td class="r num" data-tip="${x.ok} certas de primeira em ${x.ok + x.no} questões">${x.ok}/${x.ok + x.no} · ${pct(x.ok, x.ok + x.no)}</td><td>${linhaEvol(x.ses)}</td><td>${tr.length ? '<div class="pilulas">' + tr.slice(0, 3).map(z => `<span class="tag" data-tip="Era ${n}, escreveu ${esc(nomeV(z.v) || 'em branco')} · ${z.n} ${z.n > 1 ? 'vezes' : 'vez'}${z.ult ? ' · última ' + dataH(z.ult) : ''}">${/^\d+$/.test(String(z.v)) ? cor(z.v) : esc(nomeV(z.v) || 'em branco')}${z.n > 1 ? ` <b class="vezes">(x${z.n})</b>` : ''}</span>`).join('') + '</div>' : '<span class="leg">—</span>'}</td><td class="r num" data-tip="Tempo médio por questão com o ${n}">${tempo(x.tempo / (x.ok + x.no))}</td><td class="r"><button type="button" class="btn sm btn-det" data-tip="Ver o ${n} em detalhe: gráfico maior e questões">Detalhes ›</button></td></tr>`; }).join('')}</table>` : '<div class="leg">Nenhum número neste filtro.</div>');
      tab.querySelectorAll('tr.lin-num').forEach(tr => tr.onclick = () => detalheNumero(Number(tr.dataset.n), an, titulo ? null : voltaAdt));
      box.appendChild(secao(k + 'nums', 'Por número', 'Quanto acerta cada número, a evolução registro a registro e com o que ele confunde. Toque na linha ou em "Detalhes" para ver o número em detalhe.', filtro, tab));
    }
    return box;
  }
  /* um número em detalhe: gráfico grande, cada registro e as questões (todas ou só as erradas) */
  function detalheNumero(n, an, voltar, filtro) {
    filtro = filtro || 'erros';
    const GW = Math.max(300, Math.min(640, innerWidth - 90));
    const x = an.nums[n], volta = voltar || (sessaoAberta ? () => relatorio(sessaoAberta) : voltaAdt);
    const regs = Object.values(x.ses).sort((a, b) => b.d - a.d);
    const tab = el('div', 'tabela', `<table><tr><th>Data e hora</th><th>Tarefa</th><th class="r">Acertos</th><th class="r">Erros</th><th class="r">Tempo</th></tr>${regs.map(r => `<tr><td class="num">${dataH(r.d)}</td><td>${esc((tarefaS(r.s) || {}).nome || '')}</td><td class="r ok num">✓ ${r.ok}</td><td class="r no num">✗ ${r.q - r.ok}</td><td class="r num">${tempo(r.tempo / r.q)}</td></tr>`).join('')}</table>`);
    const qs = x.qs.filter(q => filtro === 'todas' || q.r !== 'ok').sort((a, b) => b.s.inicio - a.s.inicio);
    const seg = el('div', 'seg filtro');
    [['erros', `Só onde errou (${x.qs.filter(q => q.r !== 'ok').length})`], ['todas', `Todas (${x.qs.length})`]].forEach(([v, l]) => seg.appendChild(btn(l, () => detalheNumero(n, an, voltar, v), filtro === v ? 'on' : '')));
    const lista = el('div', 'qlista');
    qs.forEach(q => {
      const er = (q.p.erros || []).map(e => e.v), rot = q.r === 'ok' ? '✓ Acertou de primeira' : q.p.pulou ? '⤼ Pulou' : q.r === 'meio' ? '◐ Em parte' : q.p.ok ? '✓ Acertou depois de errar' : '✗ Errou';
      const b = el('button', 'qitem r-' + q.r);
      b.type = 'button'; b.dataset.tip = 'Abrir esta questão no registro completo';
      b.innerHTML = `<span class="num">${dataH(q.s.inicio)}</span><span>${esc((tarefaS(q.s) || {}).nome || '')} · questão ${q.i + 1}<small>${esc(q.pg.t || tipoDe(q.pg))}</small></span><span class="res">${rot}</span><span class="tags">${er.length ? er.map(v => `<span class="tag" data-tip="Resposta errada">${/^\d+$/.test(String(v)) ? cor(v) : esc(nomeV(v) || 'em branco')}</span>`).join(' ') : ''}</span>`;
      b.onclick = () => registro(q.s, Math.floor(q.i / 4), 'todas');
      lista.appendChild(b);
    });
    if (!qs.length) lista.appendChild(el('div', 'leg', 'Nenhuma questão errada com este número. 🎉'));
    const tr = Object.values(an.trocas).filter(z => z.e === n).sort((a, b) => b.n - a.n);
    paginaAdt(btn('← Voltar', volta), el('div', 'panel', `<div class="sobre">Por número</div><h2 class="n-grande">${cor(n)}</h2><div class="kpis">${kpi(x.ok + '/' + (x.ok + x.no), 'certas de primeira')}${kpi(pct(x.ok, x.ok + x.no), 'aproveitamento')}${kpi(regs.length, regs.length > 1 ? 'registros' : 'registro')}${kpi(tempo(x.tempo / (x.ok + x.no)), 'tempo por questão')}</div>${tr.length ? '<div class="leg pilulas">Confunde com: ' + tr.map(z => `<span class="tag" data-tip="${z.n} ${z.n > 1 ? 'vezes' : 'vez'}${z.ult ? ' · última ' + dataH(z.ult) : ''}">${/^\d+$/.test(String(z.v)) ? cor(z.v) : esc(nomeV(z.v) || 'em branco')}${z.n > 1 ? ` <b class="vezes">(x${z.n})</b>` : ''}</span>`).join('') + '</div>' : ''}`),
      el('div', 'panel', '<h3>Evolução</h3><div class="leg">Cada ponto é um registro. Verde = acertou tudo, amarelo = parte, vermelho = errou tudo. Passe o mouse ou toque no ponto para ver data, hora e acertos.</div>' + grafico(x.ses, GW, Math.round(GW * (GW < 500 ? .75 : .36)), true)),
      secao('det-regs', 'Cada registro', '', tab),
      el('div', 'panel', '<h3>Questões</h3>'), seg, lista, btn('← Voltar', volta));
    const p = document.querySelectorAll('.panel'); p[p.length - 1].append(seg, lista);
  }
  function painelAtividades() {
    const corpo = el('div', 'sug-lista', '<div class="leg">Carregando...</div>');
    const sec = secao('g-atv', admin ? '📚 Sugestões de atividade' : '📚 Minhas ideias de atividade', admin ? 'Ideias que as pessoas mandaram, com os arquivos. Marque "Já virou atividade" quando transformar em tarefa.' : 'O que você sugeriu. O Tulio vê e transforma em atividade.', corpo);
    const abre = async a => { const u = await sb.storage.from('aulas-anexos').createSignedUrl(a.path, 3600); if (u.error) return alert('Não consegui abrir: ' + u.error.message); window.open(u.data.signedUrl, '_blank'); };
    const item = x => {
      const c = el('div', 'sug-item' + (x.status === 'feita' ? ' feita' : ''));
      c.innerHTML = `<div class="cab"><b>${esc(x.autor)}</b><span class="num">${dataH(x.criada_em)}</span><span class="tag">${x.status === 'feita' ? '✓ Já virou atividade' : 'Nova ideia'}</span></div><div class="txt">${esc(x.texto)}</div>${(x.contexto || {}).tarefa ? `<div class="leg">Matéria: ${esc(x.contexto.tarefa)}</div>` : ''}`;
      const an = el('div', 'anexos'); (x.anexos || []).forEach(a => { const l = el('div', 'anexo', `<span>${/^video/.test(a.tipo) ? '🎬' : /^image/.test(a.tipo) ? '🖼' : '📄'}</span><b>${esc(a.nome)}</b><small>${tamTxt(a.tam || 0)}</small>`); l.appendChild(btn('Abrir', () => abre(a), 'sm', 'Abrir em outra aba')); an.appendChild(l); });
      const ac = el('div', 'linha'), meu = x.user_id === user.id;
      if (meu) ac.append(btn('✏️ Editar texto', async () => { const n = prompt('Editar a sugestão:', x.texto); if (n == null || !n.trim()) return; await sb.from('aulas_sugestoes').update({ texto: n.trim() }).eq('id', x.id); carrega(); }, 'sm'));
      if (meu && !admin) ac.append(btn('Excluir', async () => { if (!confirm('Excluir esta sugestão e os arquivos?')) return; if ((x.anexos || []).length) await sb.storage.from('aulas-anexos').remove(x.anexos.map(a => a.path)); await sb.from('aulas_sugestoes').delete().eq('id', x.id); carrega(); }, 'sm danger'));
      if (admin) {
        if (x.status !== 'feita') ac.append(btn('✓ Já virou atividade', async () => { await sb.from('aulas_sugestoes').update({ status: 'feita', decidida_em: new Date().toISOString() }).eq('id', x.id); carrega(); }, 'sm pri'));
        ac.append(btn('Apagar', async () => { if (!confirm('Apagar esta ideia e os arquivos?')) return; if ((x.anexos || []).length) await sb.storage.from('aulas-anexos').remove(x.anexos.map(a => a.path)); await sb.from('aulas_sugestoes').delete().eq('id', x.id); carrega(); }, 'sm danger'));
      }
      c.append(an, ac); return c;
    };
    const carrega = async () => {
      const r = await sb.from('aulas_sugestoes').select('id,user_id,autor,texto,contexto,status,criada_em,anexos').eq('tipo', 'atividade').order('criada_em', { ascending: false }).limit(300);
      corpo.innerHTML = '';
      if (r.error) { corpo.appendChild(el('div', 'leg', 'Não consegui carregar: ' + r.error.message)); return; }
      const novas = r.data.filter(x => x.status !== 'feita').length, t = sec.querySelector('.cab-sec b'); if (t) t.textContent = (admin ? '📚 Sugestões de atividade' : '📚 Minhas ideias de atividade') + (admin && novas ? ` (${novas} novas)` : '');
      if (!r.data.length) corpo.appendChild(el('div', 'leg', 'Ainda não há ideias. Use "Sugerir atividade" dentro de cada matéria.'));
      r.data.forEach(x => corpo.appendChild(item(x)));
    };
    carrega(); return sec;
  }
  /* testes dos adultos: só o administrador (Tulio) vê; o banco também só deixa o admin ler */
  function painelTestes() {
    const corpo = el('div', 'regs testes', '<div class="leg">Carregando...</div>');
    const sec = secao('g-testes', '🧪 Testes dos adultos', 'Quem testou as tarefas no modo TESTE. Não entra nos relatórios do Rafa nem conta estrelas. Só você vê esta parte.', corpo);
    const carrega = async () => {
      const r = await sb.from('aulas_testes').select('id,autor,dados,criado_em').order('criado_em', { ascending: false }).limit(300);
      corpo.innerHTML = '';
      if (r.error) { corpo.appendChild(el('div', 'leg', 'Não consegui carregar os testes: ' + esc(r.error.message))); return; }
      if (!r.data.length) { corpo.appendChild(el('div', 'leg', 'Nenhum teste ainda.')); return; }
      corpo.innerHTML = '<div class="reg cab"><span>Data e hora</span><span class="r">Acertos</span><span class="r">Erros</span><span>Quem · tarefa</span><span></span></div>';
      r.data.forEach(x => {
        const s = x.dados || {}, t = tarefaS(s), c = t && s.pg ? conta(s, t) : { ok: 0, no: 0, meio: 0 }, resp = c.ok + c.no + c.meio, nm = t ? (t.grupo ? t.grupo + ' · ' : '') + t.nome : (s.nome || 'Tarefa');
        const linha = el('div', 'reg');
        linha.innerHTML = `<span class="num">${new Date(s.inicio || x.criado_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</span><span class="r ok num">✓ ${c.ok}</span><span class="r no num">✗ ${c.no + c.meio}</span><span class="tags"><span class="tag quem">${esc(x.autor || s.autor || '?')}</span> ${esc(nm)} <small>${resp} de ${(s.pg || []).length} respondidas${s.terminou ? '' : ' · parou no meio'}</small></span>`;
        const ap = btn('Apagar', async () => { if (!confirm('Apagar este teste?')) return; await sb.from('aulas_testes').delete().eq('id', x.id); carrega(); }, 'sm danger');
        linha.appendChild(ap); corpo.appendChild(linha);
      });
    };
    carrega(); return sec;
  }
  /* visitas dos adultos: quem abriu o app, quando e por quanto tempo (só tempo com a tela aberta) */
  const minutos = s => { const m = Math.round((s || 0) / 60); return (s || 0) < 60 ? 'menos de 1 min' : m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') + ' min'; };
  function painelVisitas() {
    const corpo = el('div', 'regs visitas', '<div class="leg">Carregando...</div>');
    const sec = secao('g-visitas', '👥 Visitas dos adultos', 'Quem abriu o Aulinhas, quando e por quanto tempo ficou com o app na tela (tempo em outra aba ou com a tela apagada não conta). Mais de 10 min fora conta como outra visita. Começou a contar em 15/12. Só você vê esta parte.', corpo);
    const carrega = async () => {
      const r = await sb.from('aulas_visitas').select('id,autor,inicio,fim,segundos,aparelho').order('inicio', { ascending: false }).limit(500);
      corpo.innerHTML = '';
      if (r.error) { corpo.appendChild(el('div', 'leg', 'Não consegui carregar as visitas: ' + esc(r.error.message))); return; }
      if (!r.data.length) { corpo.appendChild(el('div', 'leg', 'Nenhuma visita ainda.')); return; }
      const por = {}; r.data.forEach(x => { const k = x.autor || '?'; const p = por[k] || (por[k] = { n: 0, seg: 0, ult: x.inicio }); p.n++; p.seg += x.segundos || 0; });
      const res = el('div', 'vis-res');
      Object.entries(por).sort((a, b) => b[1].seg - a[1].seg).forEach(([k, p]) => res.appendChild(el('div', 'vis-p', `<b>${esc(k)}</b><span class="num">${minutos(p.seg)}</span><small>${p.n} ${p.n === 1 ? 'visita' : 'visitas'} · última ${dataH(p.ult)}</small>`)));
      corpo.appendChild(res);
      corpo.appendChild(el('div', 'reg cab', '<span>Data</span><span>Hora</span><span class="r">Tempo</span><span>Quem · aparelho</span>'));
      r.data.forEach(x => {
        const d = new Date(x.inicio), fim = new Date(x.fim);
        corpo.appendChild(el('div', 'reg', `<span class="num">${d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })}</span><span class="num">${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}–${fim.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span><span class="r num"><b>${minutos(x.segundos)}</b></span><span class="tags"><span class="tag quem">${esc(x.autor || '?')}</span> <small>${esc(x.aparelho || '')}</small></span>`));
      });
    };
    carrega(); return sec;
  }
  /* só o admin: quem tem acesso ao Aulinhas, "Criar nova conta", "Definir senha" e teste x liberado para o Rafa
     (tudo vai direto para o Supabase pelas funções aulas_criar_conta, aulas_definir_senha e aulas_definir_teste, que só aceitam o admin) */
  function painelPessoas() {
    const corpo = el('div', 'pessoas', '<div class="leg">Carregando...</div>');
    const sec = secao('g-pessoas', '🔑 Pessoas com acesso', 'Cada pessoa entra com o nome e a senha. Teste: só experimenta, nada é gravado nem conta estrelas. Liberado para o Rafa: faz as tarefas com o Rafa e grava os registros. A mudança vale quando a pessoa abrir o app de novo.', corpo);
    /* escolha teste x liberado (duas pílulas, a marcada fica preta) */
    const escolheTipo = (teste, muda) => {
      const g = el('div', 'seg tipo-conta');
      const bT = btn('🧪 Teste', () => muda(true), teste ? 'sm on' : 'sm', 'Conta de teste: só experimenta as tarefas, não grava registro nem conta estrelas');
      const bL = btn('👦 Liberado para o Rafa', () => muda(false), teste ? 'sm' : 'sm on', 'Liberada para o Rafa: faz as tarefas com ele e grava acertos, erros e estrelas');
      g.marca = t => { bT.classList.toggle('on', t); bL.classList.toggle('on', !t); };
      g.append(bT, bL); return g;
    };
    /* criar nova conta: nome (vira o login), senha e o tipo */
    const nova = el('form', 'nova-conta'); nova.hidden = true;
    const nNome = el('input', 'input'); nNome.placeholder = 'Nome (é com ele que a pessoa entra)'; nNome.autocomplete = 'off'; nNome.setAttribute('aria-label', 'Nome da pessoa');
    const nSenha = el('input', 'input'); nSenha.type = 'password'; nSenha.placeholder = 'Senha'; nSenha.autocomplete = 'new-password'; nSenha.setAttribute('aria-label', 'Senha da conta nova');
    let nTeste = true;
    const nTipo = escolheTipo(true, t => { nTeste = t; nTipo.marca(t); });
    const nOk = btn('Criar conta', null, 'sm pri', 'Criar a conta com este nome, senha e tipo'); nOk.type = 'submit';
    const nCancela = btn('Cancelar', () => { nova.hidden = true; nNome.value = nSenha.value = ''; nMsg.textContent = ''; }, 'sm', 'Fechar sem criar a conta');
    const nMsg = el('div', 'leg msg', '');
    const nLogin = el('div', 'leg', '');
    nNome.oninput = () => { const l = slug(nNome.value); nLogin.innerHTML = l ? `Vai entrar com o nome <b>${esc(nNome.value.trim())}</b>.` : ''; };
    nova.onsubmit = async ev => {
      ev.preventDefault();
      const nome = nNome.value.trim(), login = slug(nome);
      if (login.length < 2) { nMsg.textContent = 'Escreva o nome da pessoa.'; return; }
      if (nSenha.value.length < 4) { nMsg.textContent = 'Use pelo menos 4 letras ou números na senha.'; return; }
      nOk.disabled = true; nMsg.textContent = 'Criando...';
      const rr = await sb.rpc('aulas_criar_conta', { p_nome: nome, p_login: login, p_senha: nSenha.value, p_so_teste: nTeste });
      nOk.disabled = false; nSenha.value = '';
      if (rr.error) { nMsg.textContent = 'Não deu certo: ' + rr.error.message; return; }
      nNome.value = ''; nLogin.textContent = ''; nova.hidden = true;
      await carrega();
      corpo.prepend(el('div', 'leg msg', `✓ Conta criada. ${esc(nome)} já pode entrar com o nome e a senha.`));
    };
    nova.append(el('div', 'linha', ''), nLogin, el('div', 'linha', ''), nMsg);
    nova.children[0].append(nNome, nSenha); nova.children[2].append(nTipo, nOk, nCancela);
    const abreNova = btn('＋ Criar nova conta', () => { nova.hidden = !nova.hidden; nMsg.textContent = ''; if (!nova.hidden) nNome.focus(); }, 'sm', 'Criar uma conta nova para outra pessoa entrar no Aulinhas');
    const carrega = async () => {
      const r = await sb.from('aulas_pessoas').select('user_id,nome,admin,so_teste').order('nome');
      corpo.innerHTML = '';
      if (r.error) { corpo.appendChild(el('div', 'leg', 'Não consegui carregar: ' + esc(r.error.message))); return; }
      r.data.forEach(x => {
        const lin = el('div', 'pessoa', `<span class="tag quem">${esc(x.nome)}</span><small>entra com o nome <b>${esc(x.nome)}</b>${x.admin ? ' · administrador' : ''}</small>`);
        const form = el('form', 'linha senha-form'); form.hidden = true;
        const se = el('input', 'input'); se.type = 'password'; se.placeholder = 'Nova senha'; se.autocomplete = 'new-password'; se.setAttribute('aria-label', 'Nova senha de ' + x.nome);
        const ok = btn('Salvar senha', null, 'sm pri', 'Gravar a nova senha desta pessoa'); ok.type = 'submit';
        const m = el('div', 'leg msg', '');
        form.onsubmit = async ev => {
          ev.preventDefault();
          if (se.value.length < 4) { m.textContent = 'Use pelo menos 4 letras ou números.'; return; }
          ok.disabled = true; m.textContent = 'Salvando...';
          const rr = await sb.rpc('aulas_definir_senha', { p_user: x.user_id, p_senha: se.value });
          ok.disabled = false; se.value = '';
          m.textContent = rr.error ? 'Não deu certo: ' + rr.error.message : 'Senha salva. ' + x.nome + ' já pode entrar com ela.';
        };
        form.append(se, ok);
        if (!x.admin) {
          const tipo = escolheTipo(!!x.so_teste, async t => {
            if (t === !!x.so_teste) return;
            tipo.marca(t); m.textContent = 'Salvando...';
            const rr = await sb.rpc('aulas_definir_teste', { p_user: x.user_id, p_so_teste: t });
            if (rr.error) { tipo.marca(!!x.so_teste); m.textContent = 'Não deu certo: ' + rr.error.message; return; }
            x.so_teste = t; m.textContent = t ? x.nome + ' agora só faz teste.' : x.nome + ' agora está liberado para fazer as tarefas com o Rafa.';
          });
          lin.appendChild(tipo);
        }
        const abre = btn('Definir senha', () => { form.hidden = !form.hidden; m.textContent = ''; if (!form.hidden) se.focus(); }, 'sm', 'Escolher uma senha nova para ' + x.nome);
        lin.appendChild(abre);
        corpo.append(lin, form, m);
      });
    };
    sec.querySelector('.corpo-sec').insertBefore(el('div', 'linha', ''), corpo).append(abreNova);
    sec.querySelector('.corpo-sec').insertBefore(nova, corpo);
    carrega(); return sec;
  }
  /* Área administrativa: só aparece para o Tulio (admin); ninguém mais vê nem o botão de entrada */
  /* modo de teste (Tulio, 17/12): o app como o Rafa vê, com 100 estrelas de mentira a cada entrada e o álbum do Rafa copiado.
     Nada é gravado (nem no aparelho, nem na nuvem) e nada entra nos relatórios. Sair devolve tudo como estava. */
  const sessaoSand = n => { const t = MATERIAS[0].tarefas[0]; return { id: 'teste-' + Date.now() + '-' + n, tarefa: t.id, nome: 'Estrelas de teste', paginas: Array.from({ length: n }, () => t.paginas[0]), pg: Array.from({ length: n }, () => ({ ok: 1, feito: 1, a: {}, d: [] })), modo: 'prova', updated: Date.now(), fim: Date.now(), sandEst: 1 }; };
  function entraSand() {
    if (sand) return;
    const copia = JSON.parse(JSON.stringify(figs()));
    sand = { sessoes, outros, alb, x2vid: cfg.x2vid };
    Object.assign(copia, { leg: copia.ab2 || 0, base: 0, gasto: 0, comprados: 0 });
    alb = copia; outros = []; sessoes = [sessaoSand(100)]; S = null;
    document.body.classList.add('sand'); barraSand(); inicio();
  }
  function saiSand() {
    if (!sand) return;
    ({ sessoes, outros, alb } = sand); sand = null; S = null;
    document.body.classList.remove('sand'); document.querySelectorAll('.sand-barra').forEach(x => x.remove()); inicio();
  }
  const refazTela = () => { if (emInicio) inicio(); else if (lojaAberta && document.body.contains(lojaAberta.el) && !document.querySelector('.pacote,.lj-escolhe')) loja(lojaAberta.voltar, true); };
  function barraSand() {
    document.querySelectorAll('.sand-barra').forEach(x => x.remove());
    const b = el('div', 'sand-barra', '<b>🧪 Modo de teste</b><span>não conta para o Rafa</span>');
    b.append(btn('+10 ⭐', () => { sessoes.push(sessaoSand(10)); atualizaSaldo(); refazTela(); }, 'sm', 'Dar 10 estrelas de teste'),
      btn('Zerar', () => { const a = figs(); a.gasto = Math.max(0, estrelas() - (a.base || 0)); atualizaSaldo(); refazTela(); }, 'sm', 'Zerar as estrelas de teste'),
      btn('Sair', saiSand, 'sm pri', 'Sair do modo de teste e voltar ao app do Rafa'));
    document.body.appendChild(b);
  }
  function areaAdmin() {
    if (!(sb && user && admin)) return adulto();
    paginaAdt(topoVolta(adulto), el('h1', 'adt', 'Área administrativa'), el('div', 'leg', 'Só você vê esta área.'), sand ? btn('🧪 Sair do modo de teste', saiSand, 'big pri') : btn('🧪 Modo de teste<small>Usa o app como o Rafa, com 100 estrelas de mentira. Nada conta para ele.</small>', entraSand, 'big sand-btn', 'Testar o app sem mexer no progresso do Rafa'), painelComprasLoja(), painelPessoas(), painelTestes(), painelVisitas(), btn('← Área do adulto', adulto));
  }
  function painelSugestoes() {
    const corpo = el('div', 'sug-lista', '<div class="leg">Carregando...</div>');
    const sec = secao('g-sug', admin ? '💡 Sugestões de melhoria' : '💡 Minhas sugestões', admin ? 'As de outras pessoas ficam em "Para aprovar" até você publicar no banco. As suas já entram direto no banco.' : 'O que você sugeriu. Quando o Tulio aprovar, entra no banco de sugestões.', corpo);
    const rot = { pendente: 'Esperando aprovação', publicada: 'No banco de sugestões', recusada: 'Recusada' };
    const decide = async (id, st) => { await sb.from('aulas_sugestoes').update({ status: st, decidida_em: new Date().toISOString() }).eq('id', id); carrega(); };
    const item = x => {
      const c = el('div', 'sug-item'), cx = x.contexto || {};
      const onde = cx.tarefa ? esc(cx.tarefa) + (cx.questao ? ' · questão ' + cx.questao : '') : esc(cx.tela || '');
      c.innerHTML = `<div class="cab"><b>${esc(x.autor)}</b><span class="num">${dataH(x.criada_em)}</span><span class="tag">${rot[x.status]}</span></div><div class="txt">${esc(x.texto)}</div>${onde ? `<div class="leg">${onde}${cx.quem ? ' · feito por ' + (cx.quem === 'rafael' ? 'Rafael' : 'adulto (teste)') : ''}</div>` : ''}`;
      const acoes = el('div', 'linha'), img = el('div', 'sug-img');
      acoes.append(btn('🖼 Ver o print', async () => {
        if (img.firstChild) { img.innerHTML = ''; return; }
        img.textContent = 'Carregando o print...';
        const p = await sb.from('aulas_sugestoes').select('print').eq('id', x.id).single();
        img.innerHTML = '';
        if (p.data && typeof p.data.print === 'string' && p.data.print.startsWith('data:image/jpeg;base64,')) { const im = new Image(); im.src = p.data.print; im.alt = 'Print da tela'; img.appendChild(im); } else img.appendChild(el('span', 'leg', 'Sem print.'));
      }, 'sm'));
      if (admin) {
        if (x.status !== 'publicada') acoes.append(btn('✓ Publicar no banco', () => decide(x.id, 'publicada'), 'sm pri'));
        if (x.status === 'pendente') acoes.append(btn('✗ Recusar', () => decide(x.id, 'recusada'), 'sm'));
        acoes.append(btn('Apagar', async () => { if (confirm('Apagar esta sugestão?')) { await sb.from('aulas_sugestoes').delete().eq('id', x.id); carrega(); } }, 'sm danger'));
      }
      c.append(acoes, img); return c;
    };
    const carrega = async () => {
      const r = await sb.from('aulas_sugestoes').select('id,autor,texto,contexto,status,criada_em').eq('tipo', 'melhoria').order('criada_em', { ascending: false }).limit(300);
      if (r.error) { corpo.innerHTML = '<div class="leg">Não consegui carregar as sugestões: ' + esc(r.error.message) + '</div>'; return; }
      corpo.innerHTML = '';
      const pend = r.data.filter(x => x.status === 'pendente').length, t = sec.querySelector('.cab-sec b');
      if (t) t.textContent = (admin ? '💡 Sugestões de melhoria' : '💡 Minhas sugestões') + (admin && pend ? ` (${pend} para aprovar)` : '');
      if (!r.data.length) corpo.appendChild(el('div', 'leg', 'Ainda não há sugestões. Toque no 💡 no canto da tela ou use Ctrl + Option + G.'));
      [['pendente', admin ? 'Para aprovar' : 'Esperando aprovação'], ['publicada', 'Banco de sugestões'], ['recusada', 'Recusadas']].forEach(([st, titulo]) => {
        const lista = r.data.filter(x => x.status === st); if (!lista.length) return;
        corpo.appendChild(el('h4', '', `${titulo} (${lista.length})`)); lista.forEach(x => corpo.appendChild(item(x)));
      });
    };
    carrega(); return sec;
  }
  /* ---------- Relatório inteligente (Tulio, 20/12) ----------
     Resumo que se entende em um minuto: nota pelas faixas das Metas de Rafa no Tempo (90/75/60/40), comparação com o período
     anterior, evolução, pontos fortes e pontos que pedem atenção, erros que se repetem (e se ainda acontecem) e sugestões.
     Períodos: semana, mês, 3 meses e ano, com ‹ › para ver os anteriores. */
  const NOTAS_F = [[90, 'Ótimo', '#77DB89', '#121212'], [75, 'Bom', '#CDEFD4', '#121212'], [60, 'Médio', '#FBE7A6', '#121212'], [40, 'Precisa melhorar', '#FFE2DE', '#121212'], [0, 'Bem ruim', '#E5484D', '#fff']];
  const NOTA_MIN = 10, PONTO_MIN = 5; // menos que isso = Não avaliado
  const faixa = (ok, q, min) => q >= (min || NOTA_MIN) ? NOTAS_F.find(f => ok / q * 100 >= f[0]) : null;
  const pilNota = (ok, q, min) => { const f = faixa(ok, q, min); return f ? `<span class="nota-f" style="background:${f[2]};color:${f[3]}" data-tip="${f[1]}: ${f[0] ? f[0] + '% de acerto ou mais' : 'abaixo de 40%'}">${f[1]}</span>` : `<span class="nota-f na" data-tip="Precisa de pelo menos ${min || NOTA_MIN} respostas no período">Não avaliado</span>`; };
  /* ponto (fundamento) de cada questão: o da questão (hab), o da tarefa ou, nas tarefas antigas, o número que ela treina ou o tipo */
  const TAREFA_HAB = { ptd: 'T e D', phq1: 'T e D', pbp: 'B e P', phq2: 'B e P', pcg: 'C e G', phq3: 'C e G', pfv: 'F e V', phq4: 'F e V', pjx: 'J e X', phq5: 'J e X', pei: 'E ou I no fim', pgu: 'GU e QU', perr: 'Achar o erro', m2: '12, 20 e 21', m3p1: '13 a 19 × 30 a 90', m3p2: '13 a 19 × 30 a 90', m3: '13 a 19 × 30 a 90', m10: 'De 10 em 10', m1em1: 'Contar de 1 em 1', pmn: 'M no fim' };
  const FUND_DICA = {
    'T e D': 'palavras com T e D sem trocar uma pela outra (ex.: TOMADA, PEDRA)', 'D e T depois do N': 'T ou D logo depois do N, onde ele mais troca (ex.: PANDA, DENTE, VENTO)',
    'DEZ + unidade (13 a 19)': 'números de 13 a 19 com a palavra partida: DEZ + SETE = 17 (o dez do começo é o 1 da frente)', 'E ou I no fim': 'saber se a palavra termina com E ou com I (ex.: CHAVE, PENTE: o E com som de I)',
    'C e G': 'palavras com C e G sem trocar uma pela outra', 'M no fim': 'lembrar do M no fim da palavra', 'M no fim (guiada)': 'com a ajuda do espelho: a boca fecha no final, então é M (TREM, PUDIM)', 'M antes de P e B (guiada)': 'com a ajuda do espelho: antes de P e B a boca fecha, então é M (BOMBA, LÂMPADA)', 'N antes das outras letras (guiada)': 'com a ajuda do espelho: a boca fica aberta, então é N (DENTE, MUNDO)', 'GU e QU': 'lembrar do U em GUE, GUI, QUE e QUI (ex.: GUITARRA, QUEIJO) e não pôr U em GE e GI (GELO)', 'Achar o erro': 'ver várias palavras e tocar na que está escrita errada',
    'B e P': 'palavras com B e P sem trocar uma pela outra', 'F e V': 'palavras com F e V sem trocar uma pela outra', 'J e X': 'palavras com J e X sem trocar uma pela outra',
    '12, 20 e 21': 'não confundir 12, 20 e 21 (nome e ordem dos algarismos)', '13 a 19 × 30 a 90': 'não confundir 13 com 30, 14 com 40 ... 19 com 90',
    'Tipo de operação': 'ler o problema e escolher se a conta é de mais ou de menos', 'Palavra para número': 'ler o número escrito em palavras e escrever em algarismos (ex.: Dezenove = 19)',
    'Soma na ordem certa': 'resolver a conta casa por casa e escrever o resultado na ordem certa (46, e não 64)', 'De 10 em 10': 'completar sequências de 10 em 10 (ex.: 40, 50, __, 70)',
    'Contar de 1 em 1': 'completar sequências de 1 em 1, inclusive na virada da dezena (ex.: 59, 60, __)',
    'Problemas (montar a conta)': 'ler o problema, montar a conta com os números e o sinal certos e depois resolver' };
  function pontoDe(pg, s) {
    if (pg.hab) return HAB_NOVO[pg.hab] || pg.hab;
    if (TAREFA_HAB[s.tarefa]) return TAREFA_HAB[s.tarefa];
    let n = null; try { n = alvo(pg); } catch (e) {}
    n = Number(n); if ([12, 20, 21].includes(n)) return '12, 20 e 21';
    if ((n > 12 && n < 20) || (n >= 30 && n < 100 && n % 10 === 0)) return '13 a 19 × 30 a 90';
    const ty = tipoDe(pg); return /^Somas/.test(ty) ? 'Somas' : ty === 'Problemas' ? 'Problemas (montar a conta)' : ty;
  }
  const MATN = { mat: 'Matemática', por: 'Português', cal: 'Caligrafia' }, MATC = { mat: '#2A62C9', por: '#D9822B' };
  /* matéria de cada questão: Caligrafia (tema Caligrafia, traçados antigos e qualquer traçado), Português ou Matemática */
  let CALI_IDS = null;
  const caliIds = () => CALI_IDS || (CALI_IDS = (() => { const tc = ((window.TEMAS || {}).mat || []).find(x => x.nome === 'Caligrafia'); return new Set([...(tc ? tc.subs.flatMap(x => x.ids) : []), 'mattr', 'mattr2']); })());
  const matDe = (pg, s) => !pg ? '' : caliIds().has(s.tarefa) || pg.tipo === 'trace' ? 'cal' : PT.includes(pg.tipo) ? 'por' : 'mat';
  /* períodos */
  const PERIODOS = [['semana', 'Semana'], ['mes', 'Mês'], ['tri', '3 meses'], ['ano', 'Ano']];
  const mesN = (d, ano) => d.toLocaleDateString('pt-BR', { month: 'long' }) + (ano ? ' de ' + d.getFullYear() : '');
  function periodo(tipo, ref) {
    const d = new Date(ref); d.setHours(12, 0, 0, 0); let ini, fim, nome, ant, antEm, em;
    if (tipo === 'semana') { ini = new Date(d); ini.setDate(d.getDate() - (d.getDay() + 6) % 7); ini.setHours(0, 0, 0, 0); fim = new Date(ini); fim.setDate(ini.getDate() + 7); const ult = new Date(fim - 864e5); nome = `semana de ${dataC(ini)} a ${dataC(ult)}`; ant = 'a semana anterior'; antEm = 'na semana anterior'; em = 'na'; }
    else if (tipo === 'mes') { ini = new Date(d.getFullYear(), d.getMonth(), 1); fim = new Date(d.getFullYear(), d.getMonth() + 1, 1); nome = mesN(ini, 1); ant = mesN(new Date(d.getFullYear(), d.getMonth() - 1, 1)); antEm = 'em ' + ant; em = 'em'; }
    else if (tipo === 'tri') { ini = new Date(d.getFullYear(), d.getMonth() - 2, 1); fim = new Date(d.getFullYear(), d.getMonth() + 1, 1); nome = `${mesN(ini, ini.getFullYear() !== d.getFullYear())} a ${mesN(d, 1)}`; ant = 'os 3 meses anteriores'; antEm = 'nos 3 meses anteriores'; em = 'de'; }
    else { ini = new Date(d.getFullYear(), 0, 1); fim = new Date(d.getFullYear() + 1, 0, 1); nome = String(d.getFullYear()); ant = 'o ano anterior'; antEm = 'no ano anterior'; em = 'em'; }
    /* Médias móveis (Tulio, 21/12): a semana e o mês atuais são os últimos 7 e 30 dias, contando hoje; os anteriores são a semana e o mês fechados */
    if ((tipo === 'semana' || tipo === 'mes') && Date.now() >= +ini && Date.now() < +fim) {
      const nd = tipo === 'semana' ? 7 : 30, f = new Date(); f.setHours(0, 0, 0, 0); f.setDate(f.getDate() + 1); const i0 = new Date(f); i0.setDate(f.getDate() - nd);
      return { tipo, movel: nd, ini: +i0, fim: +f, nome: `últimos ${nd} dias`, antNome: `os ${nd} dias anteriores`, antEm: `nos ${nd} dias anteriores`, em: 'nos', ref: +d };
    }
    return { tipo, ini: +ini, fim: +fim, nome, antNome: ant, antEm, em, ref: +d };
  }
  const perAnt = P => periodo(P.tipo, P.ini - 864e5), perProx = P => periodo(P.tipo, P.fim + 864e5 / 2);
  const perCmp = P => P.movel ? Object.assign({}, P, { ini: P.ini - P.movel * 864e5, fim: P.ini }) : perAnt(P);   /* móvel: compara com os 7 ou 30 dias antes */
  /* chave do gráfico: dia (semana e mês), semana (3 meses) ou mês (ano) */
  const chaveG = (tipo, ms) => { if (tipo === 'ano') return hojeDe(ms).slice(0, 7); if (tipo === 'tri') { const d = new Date(ms); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return hojeDe(+d); } return hojeDe(ms); };
  const rotG = (tipo, k) => tipo === 'ano' ? new Date(k + '-15T12:00').toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '') : dataC(k + 'T12:00');
  /* junta as respostas do período: matérias, gráfico, dias, pontos, erros, horas e posição na atividade (cansaço) */
  function coleta(lista, P, mats) {
    const M = { P, mats: {}, g: {}, dd: {}, pontos: {}, erros: [], pad: [], horas: {}, pos: {}, tam: {}, ses: 0, pend: 0, seg: 0, segS: {} };
    lista.forEach(s => { if (s.teste || s.inicio < P.ini || s.inicio >= P.fim) return; const t = tarefaS(s); if (!t) return;
      const dia = hojeDe(s.inicio), H = new Date(s.inicio).getHours(), kg = chaveG(P.tipo, s.inicio); let conta1 = false, k = 0;
      s.pg.forEach((p, i) => { const pg = t.paginas[i], m = matDe(pg, s); if (!mats.includes(m)) return; const r = resultado(pg, p, s); if (r === 'pend') M.pend++; if (!['ok', 'no', 'meio'].includes(r)) return;
        conta1 = true; const ok = r === 'ok', soma = (o, c) => { o.q++; if (c) o.ok++; return o; };
        M.seg += p.s || 0; M.segS[dia] = (M.segS[dia] || 0) + (p.s || 0);
        soma(M.mats[m] = M.mats[m] || { ok: 0, q: 0 }, ok);
        const g = M.g[kg] = M.g[kg] || {}; soma(g[m] = g[m] || { ok: 0, q: 0 }, ok);
        const d = M.dd[dia] = M.dd[dia] || {}; soma(d[m] = d[m] || { ok: 0, q: 0 }, ok);
        soma(M.horas[H] = M.horas[H] || { ok: 0, q: 0 }, ok);
        const b = Math.min(3, Math.floor(k / 10)); k++; const pb = soma(M.pos[b] = M.pos[b] || { ok: 0, q: 0, seg: 0 }, ok); pb.seg += p.s || 0;
        if (s.tam) soma(M.tam[s.tam] = M.tam[s.tam] || { ok: 0, q: 0 }, ok);
        if (m !== 'cal') porPonto0(Object.assign({}, pg, { hab: pontoDe(pg, s) }), p, r).forEach(([h, c]) => { h = HAB_NOVO[h] || h; const x = soma(M.pontos[h] = M.pontos[h] || { nome: h, m, ok: 0, q: 0, dias: {} }, c); soma(x.dias[dia] = x.dias[dia] || { ok: 0, q: 0 }, c); });
        if (m !== 'cal' && ((p.erros || []).length || (p.outras || []).length)) M.pad.push({ pg, dia, erros: (p.erros || []).filter(e => !invertidaOk(pg, s, e.v)).concat(p.outras || []) });
        (p.erros || []).forEach(e => { if (m === 'cal' || invertidaOk(pg, s, e.v)) return; const kk = padrao(e.e, e.v, pg); if (kk === 'Outro') return;
          M.erros.push({ k: kk, m, dia, ex: e.e === 'montar a conta' ? nomeV(e.v) : `${e.e} → ${nomeV(e.v) || 'em branco'}` }); });
      });
      if (conta1) M.ses++;
    });
    /* cada ponto: tendência (último dia contra os anteriores) e "não melhora" (≥ 6 respostas, último dia abaixo de 80% e sem subir 5 pontos) */
    Object.values(M.pontos).forEach(x => { const ds = Object.keys(x.dias).sort(); x.nd = ds.length; x.ult = ds[ds.length - 1]; if (ds.length < 2) return;
      const u = x.dias[x.ult], a = ds.slice(0, -1).reduce((o, d) => ({ ok: o.ok + x.dias[d].ok, q: o.q + x.dias[d].q }), { ok: 0, q: 0 });
      x.pu = u.ok / u.q; x.pa = a.ok / a.q; x.dif = Math.round((x.pu - x.pa) * 100); x.parado = x.q >= 6 && x.pu < .8 && x.pu <= x.pa + .05; });
    M.tot = Object.values(M.mats).reduce((o, x) => ({ ok: o.ok + x.ok, q: o.q + x.q }), { ok: 0, q: 0 });
    return M;
  }
  const tendPonto = x => x.nd < 2 ? '<span class="igual" data-tip="Só apareceu em um dia: ainda não dá para ver se melhora">1 dia</span>'
    : `<span class="${x.dif > 4 ? 'sobe' : x.dif < -4 ? 'desce' : 'igual'}" data-tip="Último dia (${dataC(x.ult + 'T12:00')}): ${Math.round(x.pu * 100)}%. Dias anteriores: ${Math.round(x.pa * 100)}%.">${x.dif > 4 ? '▲ ' + x.dif : x.dif < -4 ? '▼ ' + (-x.dif) : '= estável'}</span>`;
  /* gráfico: % de acerto por dia (ou semana, ou mês), uma linha por matéria, com as faixas das notas ao fundo */
  function graficoPer(M) {
    const ks = Object.keys(M.g).sort(), tem = ['mat', 'por', 'cal'].filter(m => ks.some(d => M.g[d][m])), mats = tem.length === 1 ? tem : tem.filter(m => MATC[m]), corM = m => MATC[m] || '#121212'; if (!ks.length || !mats.length) return '';
    const vals = ks.flatMap(d => mats.filter(m => M.g[d][m]).map(m => M.g[d][m].ok / M.g[d][m].q)), y0 = Math.max(0, Math.min(.4, Math.floor((Math.min(...vals) - .05) * 10) / 10));
    const cel = innerWidth < 600, w = cel ? 380 : 720, h = cel ? 220 : 240, esq = 40, dir = mats.length > 1 ? (cel ? 86 : 110) : 30, top = 12, base = h - 30, X = j => ks.length > 1 ? esq + j * (w - esq - dir) / (ks.length - 1) : esq + (w - esq - dir) / 2, Y = v => base - (v - y0) / (1 - y0) * (base - top);
    let g = `<svg class="graf-mes" viewBox="0 0 ${w} ${h}" role="img" aria-label="Acerto ao longo do período">`;
    NOTAS_F.slice(0, 4).forEach(f => { const y = Y(f[0] / 100); g += `<line x1="${esq}" x2="${w - dir + 14}" y1="${y}" y2="${y}" stroke="#E9E9E5" stroke-dasharray="${f[0] === 75 ? '' : '3 4'}"/><text x="${esq - 6}" y="${y + 4}" text-anchor="end" font-size="11" fill="#8A8A86">${f[0]}%</text>`; });
    g += `<line x1="${esq}" x2="${w - dir + 14}" y1="${base}" y2="${base}" stroke="#D5D5D0"/>` + (y0 < .4 ? `<text x="${esq - 6}" y="${base + 4}" text-anchor="end" font-size="11" fill="#8A8A86">${Math.round(y0 * 100)}%</text>` : '');
    const passo = Math.ceil(ks.length / (cel ? 6 : 10)); ks.forEach((d, j) => { if (j % passo === 0 || j === ks.length - 1) g += `<text x="${X(j)}" y="${h - 10}" text-anchor="middle" font-size="11" fill="#8A8A86">${rotG(M.P.tipo, d)}</text>`; });
    const quando = d => M.P.tipo === 'ano' ? rotG('ano', d) : M.P.tipo === 'tri' ? 'semana de ' + dataC(d + 'T12:00') : dataC(d + 'T12:00'), fim = [];
    mats.forEach(m => { const pts = ks.map((d, j) => M.g[d][m] ? [X(j), Y(M.g[d][m].ok / M.g[d][m].q), d, M.g[d][m]] : null).filter(Boolean);
      if (pts.length > 1) g += `<polyline points="${pts.map(p => p[0] + ',' + p[1]).join(' ')}" fill="none" stroke="${corM(m)}" stroke-width="2" stroke-linejoin="round"/>`;
      pts.forEach(p => { g += `<g class="pt" data-dica="${esc(`${MATN[m]} · ${quando(p[2])}: ${p[3].ok} de ${p[3].q} certas de primeira (${Math.round(p[3].ok / p[3].q * 100)}%)`)}"><circle cx="${p[0]}" cy="${p[1]}" r="12" fill="transparent"/><circle cx="${p[0]}" cy="${p[1]}" r="4.5" fill="${corM(m)}" stroke="#fff" stroke-width="2"/></g>`; });
      const u = pts[pts.length - 1]; fim.push({ m, y: u[1] }); });
    if (mats.length > 1) { fim.sort((a, b) => a.y - b.y); for (let i = 1; i < fim.length; i++) if (fim[i].y - fim[i - 1].y < 16) fim[i].y = fim[i - 1].y + 16;
      fim.forEach(f => { g += `<text x="${w - dir + 20}" y="${f.y + 4}" font-size="12" font-weight="600" fill="#121212">${MATN[f.m]}</text>`; }); }
    return g + '</svg>';
  }
  /* seletor de período: Semana / Mês / 3 meses / Ano e ‹ › para andar */
  let perTipo = 'mes', perRef = null;
  function seletorPer(P, redesenha) {
    const box = el('div', 'per-sel'), seg = el('div', 'seg filtro');
    PERIODOS.forEach(([v, l]) => seg.appendChild(btn(l, () => { perTipo = v; redesenha(); }, P.tipo === v ? 'on' : '', 'Ver por ' + l.toLowerCase())));
    const nav = el('div', 'per-nav');
    const futuro = P.fim > Date.now();
    nav.append(btn('‹', () => { perRef = perAnt(P).ref; redesenha(); }, 'icon', 'Período anterior'), el('b', '', P.nome.replace(/^./, c => c.toUpperCase())), btn('›', () => { if (futuro) return; perRef = perProx(P).ref; redesenha(); }, 'icon' + (futuro ? ' desl' : ''), futuro ? 'Este é o período atual' : 'Próximo período'));
    box.append(seg, nav); return box;
  }
  /* período atual: o escolhido, ou o que tem a atividade mais recente */
  const perAtual = (lista, mats) => { if (perRef == null) { const ult = lista.find(s => !s.teste && tarefaS(s) && s.pg.some((p, i) => mats.includes(matDe(tarefaS(s).paginas[i], s)))); perRef = ult ? ult.inicio : Date.now(); } return periodo(perTipo, perRef); };
  /* o painel: resumo, cartões, gráfico, pontos, erros e sugestões */
  function painelInteligente(lista, P, mats) {
    const M = coleta(lista, P, mats), A = coleta(lista, perCmp(P), mats), Pc = x => Math.round(x * 100) + '%', pc = x => x.ok / x.q, so1 = mats.length === 1, mat1 = mats[0];
    const box = el('div', 'panel rel-int');
    if (!M.tot.q) { box.append(el('h2', '', '📊 Como o Rafa está'), el('div', 'rel-resumo', `Nenhuma resposta ${so1 ? 'de ' + MATN[mat1] + ' ' : ''}${P.em} ${esc(P.nome)}. Use ‹ para ver o período anterior.`)); return box; }
    const delta = (x, a) => { if (!a || a.q < NOTA_MIN) return A.tot.q ? `<small class="leg">${esc(P.antNome.replace(/^./, c => c.toUpperCase()))}: poucas respostas</small>` : ''; const d = Math.round((pc(x) - pc(a)) * 100); return `<small class="${d > 4 ? 'sobe' : d < -4 ? 'desce' : 'igual'}" data-tip="${esc(P.antNome)}: ${Pc(pc(a))}">${d > 4 ? '▲ +' + d : d < -4 ? '▼ ' + d : '= estável'} vs ${esc(P.antNome)}</small>`; };
    const cartao = (tit, x, a, cor) => `<div class="rel-card"><span class="rel-tit">${cor ? `<i class="rel-cor" style="background:${cor}"></i>` : ''}${tit}</span><b>${x.q ? Pc(pc(x)) : '–'}</b>${pilNota(x.ok, x.q)}<small class="leg">${x.q} ${x.q === 1 ? 'resposta' : 'respostas'}</small>${delta(x, a)}</div>`;
    const dias = Object.keys(M.dd).length, kpiP = (v, l, tip) => `<div class="rel-card"><span class="rel-tit">${l}</span><b>${v}</b>${tip ? `<small class="leg">${tip}</small>` : ''}</div>`;
    const cards = el('div', 'rel-cards', so1 ? cartao('Acerto de primeira', M.tot, A.tot) + kpiP(M.ses, M.ses === 1 ? 'atividade' : 'atividades', `${dias} ${dias === 1 ? 'dia' : 'dias'} com atividade`) + kpiP(tempo(M.seg / M.tot.q), 'por questão', `${Math.round(M.seg / 60)} min no total`)
      : cartao('Geral', M.tot, A.tot) + ['mat', 'por', 'cal'].filter(m => M.mats[m]).map(m => cartao(MATN[m], M.mats[m], A.mats[m], MATC[m])).join(''));
    /* pontos fortes e que pedem atenção (5 respostas ou mais) */
    const pts = Object.values(M.pontos).filter(x => x.q >= PONTO_MIN);
    const fortes = pts.filter(x => pc(x) >= .75).sort((a, b) => pc(b) - pc(a) || b.q - a.q), fracos = pts.filter(x => pc(x) < .75).sort((a, b) => pc(a) - pc(b) || b.q - a.q);
    const poucos = Object.values(M.pontos).filter(x => x.q < PONTO_MIN);
    const linhaP = x => `<li><span class="rel-pn">${so1 ? '' : `<i class="rel-cor" style="background:${MATC[x.m]}" data-tip="${MATN[x.m]}"></i>`}<b${FUND_DICA[x.nome] ? ` data-tip="${esc(FUND_DICA[x.nome].replace(/^./, c => c.toUpperCase()))}"` : ''}>${esc(x.nome)}</b>${x.parado ? '<span class="tag aviso" data-tip="Último dia abaixo de 80% e sem subir em relação aos dias anteriores">⚠️ não melhora</span>' : ''}</span><span class="rel-pv">${barra(x.ok, x.q - x.ok)}<b class="num">${Pc(pc(x))}</b><small class="leg num" data-tip="${x.ok} certas em ${x.q} respostas">${x.ok}/${x.q}</small>${pilNota(x.ok, x.q, PONTO_MIN)}${tendPonto(x)}</span></li>`;
    const lado = (tit, leg, xs, vazio) => `<div class="rel-col"><h3>${tit}</h3><div class="leg">${leg}</div>${xs.length ? `<ul class="rel-pts">${xs.map(linhaP).join('')}</ul>` : `<div class="leg">${vazio}</div>`}</div>`;
    /* erros que se repetem e se ainda acontecem (último dia daquela matéria no período) */
    const ultDia = {}; Object.keys(M.dd).forEach(d => Object.keys(M.dd[d]).forEach(m => { if (!ultDia[m] || d > ultDia[m]) ultDia[m] = d; }));
    const er = {}; M.erros.forEach(e => { const x = er[e.k] = er[e.k] || { k: e.k, m: e.m, n: 0, ult: '', ex: {} }; x.n++; if (e.dia > x.ult) x.ult = e.dia; x.ex[e.ex] = (x.ex[e.ex] || 0) + 1; });
    const ers = Object.values(er).filter(x => x.n >= 2).sort((a, b) => b.n - a.n).slice(0, 6);
    const diasDepois = x => Object.keys(M.dd).filter(d => d > x.ult && M.dd[d][x.m]).length;
    const erros = ers.length ? `<ul class="rel-erros">${ers.map(x => { const dd = diasDepois(x), ainda = x.ult === ultDia[x.m]; return `<li><span class="rel-en"><b class="num">${x.n}×</b><span><b>${esc(x.k)}</b><small class="leg">${so1 ? '' : MATN[x.m] + ' · '}ex.: ${Object.entries(x.ex).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([e, n]) => esc(e) + (n > 1 ? ` (${n}×)` : '')).join(' · ')}</small></span></span>${ainda ? `<span class="tag aviso" data-tip="Apareceu no último dia de ${MATN[x.m]} do período (${dataC(x.ult + 'T12:00')})">Ainda acontece</span>` : `<span class="tag on" data-tip="Último erro deste tipo em ${dataC(x.ult + 'T12:00')}; depois disso ${dd} ${dd === 1 ? 'dia' : 'dias'} de ${MATN[x.m]} sem ele">Não aparece desde ${dataC(x.ult + 'T12:00')}</span>`}</li>`; }).join('')}</ul>` : '<div class="leg">Nenhum erro se repetiu neste período.</div>';
    /* resumo em palavras */
    const ft = faixa(M.tot.ok, M.tot.q), ds = Object.keys(M.dd).sort(), meio = Math.ceil(ds.length / 2), somaD = l => l.reduce((o, d) => { Object.values(M.dd[d]).forEach(x => { o.ok += x.ok; o.q += x.q; }); return o; }, { ok: 0, q: 0 });
    const ini = somaD(ds.slice(0, meio)), fimP = somaD(ds.slice(meio));
    const frases = [`${so1 ? 'Em ' + MATN[mat1] + ', o' : 'O'} Rafa fez <b>${M.ses} ${M.ses === 1 ? 'atividade' : 'atividades'}</b> ${P.em} ${esc(P.nome)}, em ${dias} ${dias === 1 ? 'dia' : 'dias'} (${M.tot.q} respostas) e acertou <b>${Pc(pc(M.tot))}</b> de primeira${ft ? `: nota <b>${ft[1]}</b>` : ''}.`];
    const ms = ['mat', 'por'].filter(m => !so1 && M.mats[m] && M.mats[m].q >= NOTA_MIN);
    if (ms.length) frases.push(ms.map(m => `${MATN[m]} ${Pc(pc(M.mats[m]))} (${faixa(M.mats[m].ok, M.mats[m].q)[1]})`).join(' e ') + '.');
    if (ds.length >= 4 && ini.q && fimP.q) { const d = Math.round((pc(fimP) - pc(ini)) * 100); frases.push(d > 4 ? `Melhorou ao longo do período: ${Pc(pc(ini))} nos primeiros dias e ${Pc(pc(fimP))} nos últimos.` : d < -4 ? `Caiu ao longo do período: ${Pc(pc(ini))} nos primeiros dias e ${Pc(pc(fimP))} nos últimos (as tarefas novas podem ser mais difíceis).` : `Ficou estável ao longo do período (${Pc(pc(ini))} nos primeiros dias, ${Pc(pc(fimP))} nos últimos).`); }
    if (A.tot.q >= NOTA_MIN) { const d = Math.round((pc(M.tot) - pc(A.tot)) * 100); frases.push(`Comparado com ${esc(P.antNome)}: ${d > 4 ? 'subiu ' + d + ' pontos' : d < -4 ? 'caiu ' + (-d) + ' pontos' : 'ficou estável'} (${Pc(pc(A.tot))} → ${Pc(pc(M.tot))}).`); }
    else frases.push(A.tot.q ? `${esc(P.antEm.replace(/^./, c => c.toUpperCase()))} houve poucas respostas para comparar.` : `Não há respostas ${esc(P.antEm)} para comparar.`);
    if (fortes.length) frases.push(`Vai melhor em ${fortes.slice(0, 3).map(x => '<b>' + esc(x.nome) + '</b>').join(', ')}.`);
    if (fracos.length) frases.push(`Pede atenção em ${fracos.slice(0, 3).map(x => '<b>' + esc(x.nome) + '</b>').join(', ')}.`);
    /* sugestões */
    const treina = nome => [...new Set(MATERIAS.flatMap(m => m.tarefas))].filter(t => !t.banco && (TAREFA_HAB[t.id] === nome || (t.paginas || []).some(pg => (HAB_NOVO[pg.hab] || pg.hab) === nome))).map(t => ((t.grupo ? t.grupo + ' · ' : '') + t.nome).replace(/[.?!:]+$/, '')).slice(0, 2);
    const sug = [];
    fracos.slice(0, 3).forEach(x => { const tt = treina(x.nome); sug.push(`<b>Treinar ${esc(x.nome)}</b> (${Pc(pc(x))})${FUND_DICA[x.nome] ? ': ' + esc(FUND_DICA[x.nome]) : ''}.${x.parado ? ' Não melhorou do penúltimo para o último dia: vale fazer junto, em modo Aula, antes de passar para o próximo ponto.' : ''}${tt.length ? ` Tarefa: ${tt.map(n => '<i>' + esc(n) + '</i>').join(' ou ')}.` : ''}`); });
    ['mat', 'por'].map(m => ers.find(x => x.m === m && x.n >= 5 && x.ult === ultDia[x.m])).filter(Boolean).forEach(x => sug.push(`O erro <b>${esc(x.k)}</b> apareceu ${x.n} vezes e ainda acontece: ${x.m === 'por' ? 'antes de escrever, peça para ele falar a palavra devagar, sílaba por sílaba, prestando atenção no som da letra' : 'antes de responder, peça para ele falar o número em voz alta e mostrar qual é a dezena e qual é a unidade'}.`));
    fortes.filter(x => pc(x) >= .9 && x.q >= 10 && !x.parado).slice(0, 2).forEach(x => sug.push(`<b>${esc(x.nome)}</b> já está Ótimo (${Pc(pc(x))} em ${x.q} respostas): pode aparecer menos e dar lugar a um ponto novo.`));
    const hs = Object.entries(M.horas).filter(([, x]) => x.q >= 15).map(([H, x]) => [Number(H), x.ok / x.q]).sort((a, b) => b[1] - a[1]);
    if (hs.length >= 2 && hs[0][1] - hs[hs.length - 1][1] >= .1) sug.push(`Ele acerta mais quando começa por volta das <b>${String(hs[0][0]).padStart(2, '0')}h</b> (${Pc(hs[0][1])}) do que perto das ${String(hs[hs.length - 1][0]).padStart(2, '0')}h (${Pc(hs[hs.length - 1][1])}).`);
    const cs = cansaco(M); if (cs && cs.cai >= 10) sug.push(`Ele cansa: o acerto cai ${cs.cai} pontos ${cs.onde}. ${cs.sug}`);
    if (M.pend) sug.push(`Há <b>${M.pend} ${M.pend === 1 ? 'questão' : 'questões'}</b> de traçado esperando sua avaliação (em Caligrafia).`);
    box.append(el('h2', '', `📊 Como o Rafa está${so1 ? ' em ' + MATN[mat1] : ''}`), el('div', 'rel-resumo', frases.join(' ')), cards);
    box.appendChild(el('div', 'rel-bloco', `<h3>Evolução</h3><div class="leg">Acerto de primeira por ${P.tipo === 'ano' ? 'mês' : P.tipo === 'tri' ? 'semana' : 'dia'}. As linhas pontilhadas são as faixas das notas (90% Ótimo, 75% Bom, 60% Médio, 40% Precisa melhorar). Passe o mouse ou toque no ponto para ver os números.</div>${so1 ? '' : `<div class="rel-leg">${['mat', 'por'].filter(m => M.mats[m]).map(m => `<span><i class="rel-cor" style="background:${MATC[m]}"></i>${MATN[m]}</span>`).join('')}</div>`}${graficoPer(M)}`));
    if (!mats.every(m => m === 'cal')) {
      box.appendChild(el('div', 'rel-cols', lado('💪 Pontos fortes', '75% de acerto ou mais', fortes, 'Nenhum ponto chegou a 75% ainda.') + lado('🎯 Pedem atenção', 'Abaixo de 75%, do mais difícil para o mais fácil', fracos, 'Nenhum ponto abaixo de 75%. 🎉')));
      if (poucos.length) box.appendChild(el('div', 'leg', `Com poucas respostas ainda (menos de ${PONTO_MIN}): ${poucos.map(x => esc(x.nome) + ` (${x.ok}/${x.q})`).join(', ')}.`));
      box.appendChild(blocoPadroes(M, so1));
      box.appendChild(el('div', 'rel-bloco', `<h3>🔁 Erros que se repetem</h3><div class="leg">Os tipos de erro que apareceram 2 vezes ou mais no período. "Ainda acontece" = apareceu no último dia em que ele fez ${so1 ? 'esta matéria' : 'aquela matéria'}.</div>${erros}`));
    }
    if (sug.length) box.appendChild(el('div', 'rel-bloco rel-sug', `<h3>💡 Sugestões para os próximos dias</h3><ul>${sug.map(x => `<li>${x}</li>`).join('')}</ul>`));
    return box;
  }
  /* Padrões de erro (Tulio, 21/12): o mesmo cálculo da Avaliação do Tempo (aulas/padroes.js), com o nome que a pedagogia usa */
  function blocoPadroes(M, so1) {
    const ps = window.PadroesErro ? PadroesErro.analisa(M.pad) : [];
    const li = x => `<li><span class="rel-en"><b class="num">${x.n}×</b><span><b>${esc(x.nome)}</b><small class="leg">Na pedagogia: ${esc(x.termo)}</small><small>${esc(x.explica)}${x.direcao ? ' Trocou ' + esc(x.direcao) + '.' : ''}</small><small class="leg">${so1 || !x.mat ? '' : (MATN[x.mat] || '') + ' · '}ex.: ${x.exemplos.map(esc).join(' · ')}</small><small><b>O que fazer:</b> ${esc(x.sug)}</small></span></span>${x.ult ? `<span class="tag" data-tip="Último dia em que apareceu">${dataC(x.ult + 'T12:00')}</span>` : ''}</li>`;
    return el('div', 'rel-bloco', `<h3>🧩 Padrões de erro</h3><div class="leg">O que se repete nos erros dele, com o nome que fono e psicopedagogia usam (classificação de Zorzi para a escrita; erros léxicos e sintáticos para os números). Aparece com 2 vezes ou mais no período.</div>${ps.length ? `<ul class="rel-erros">${ps.map(li).join('')}</ul>` : '<div class="leg">Nenhum padrão se repetiu neste período.</div>'}`);
  }
  /* Cansaço (ideia 1, Tulio 20/12): acerto das questões 1–10, 11–20, 21–30 e 31+ de cada atividade, somando o período */
  function cansaco(M) {
    const bs = [0, 1, 2, 3].filter(b => M.pos[b] && M.pos[b].q >= 10); if (bs.length < 2) return null;
    const p0 = M.pos[bs[0]], pu = M.pos[bs[bs.length - 1]], cai = Math.round((p0.ok / p0.q - pu.ok / pu.q) * 100);
    const rot = ['1 a 10', '11 a 20', '21 a 30', '31 em diante'];
    return { bs, cai, onde: `da questão ${rot[bs[0]]} para a ${rot[bs[bs.length - 1]]}`, rot, sug: bs[bs.length - 1] >= 2 ? 'Atividades Média ou Curta (até 15 ou 20 questões) podem render mais, ou uma pausa no meio.' : 'Vale uma pausa curta depois da 10ª questão.' };
  }
  function painelCansaco(M) {
    const c = cansaco(M), corpo = [];
    if (!c) corpo.push(el('div', 'leg', 'Ainda poucos dados: precisa de pelo menos 10 respostas em dois trechos das atividades (ex.: questões 1 a 10 e 11 a 20).'));
    else {
      const maxS = Math.max(...c.bs.map(b => M.pos[b].seg / M.pos[b].q)) || 1;
      corpo.push(el('div', 'rel-resumo', c.cai >= 10 ? `<b>Ele cansa.</b> O acerto cai ${c.cai} pontos ${c.onde}. ${c.sug}` : c.cai <= -5 ? `<b>Não cansa.</b> Ele acerta até mais no fim (${-c.cai} pontos a mais), como se esquentasse no começo.` : `<b>Não cansa.</b> O acerto no fim das atividades é parecido com o do começo (diferença de ${Math.abs(c.cai)} pontos).`));
      corpo.push(el('div', 'tabela', `<table><tr><th>Questões</th><th>Acerto de primeira</th><th class="r">%</th><th>Tempo por questão</th></tr>${c.bs.map(b => { const x = M.pos[b], v = x.seg / x.q; return `<tr><td><b>${c.rot[b]}</b></td><td>${barra(x.ok, x.q - x.ok)}<small class="leg">${x.ok} de ${x.q}</small></td><td class="r num"><b>${Math.round(x.ok / x.q * 100)}%</b></td><td><div class="mbar" data-tip="${tempo(v)} por questão"><i style="width:${Math.max(4, v / maxS * 100)}%;background:var(--v3-ceu)"></i></div><small class="leg">${tempo(v)}</small></td></tr>`; }).join('')}</table>`));
    }
    const tams = [['curta', '⚡ Curta'], ['media', '⏱ Média'], ['completa', 'Completa']].filter(([k]) => M.tam[k] && M.tam[k].q >= 5);
    if (tams.length > 1) corpo.push(el('div', 'leg pilulas', 'Por tamanho da atividade: ' + tams.map(([k, l]) => `<span class="tag" data-tip="${M.tam[k].ok} certas de ${M.tam[k].q}">${l}: <b>${Math.round(M.tam[k].ok / M.tam[k].q * 100)}%</b></span>`).join(' ')));
    return secao('p-cansaco', '🔋 Cansaço dentro da atividade', 'Compara o acerto do começo com o do fim de cada atividade, juntando todas as atividades do período. Se cai muito no fim, é sinal de cansaço.', ...corpo);
  }
  /* Mapa dos números 0 a 99 (ideia 3, Tulio 20/12): cada casa pintada pela nota do número no período */
  function painelMapa(an) {
    const g = el('div', 'mapa-n');
    for (let n = 0; n < 100; n++) {
      const x = an.nums[n], q = x ? x.ok + x.no : 0, f = q >= 3 ? NOTAS_F.find(f => x.ok / q * 100 >= f[0]) : null;
      const tr = q ? Object.values(an.trocas).filter(z => z.e === n).sort((a, b) => b.n - a.n).slice(0, 3) : [];
      const c = el('button', 'mapa-c' + (q ? f ? '' : ' pouco' : ' vazio'), String(n)); c.type = 'button';
      if (f) { c.style.background = f[2]; c.style.color = f[3]; }
      c.dataset.dica = q ? `${n}: ${x.ok} de ${q} certas de primeira (${Math.round(x.ok / q * 100)}%)${f ? ' · ' + f[1] : ' · poucas respostas'}${tr.length ? ' · confunde com ' + tr.map(z => (nomeV(z.v) || 'em branco') + (z.n > 1 ? ` (${z.n}×)` : '')).join(', ') : ''}` : `${n}: ainda não apareceu`;
      if (q) c.onclick = () => detalheNumero(n, an, voltaAdt); g.appendChild(c);
    }
    const leg = el('div', 'rel-leg', NOTAS_F.map(f => `<span><i class="mapa-l" style="background:${f[2]}"></i>${f[1]}</span>`).join('') + '<span><i class="mapa-l pouco"></i>1 ou 2 respostas</span><span><i class="mapa-l vazio"></i>Não apareceu</span>');
    return secao('p-mapa', '🔢 Mapa dos números', 'Cada casa é um número, pintado pela nota no período (3 respostas ou mais). Passe o mouse ou toque para ver os acertos e com o que ele confunde; toque de novo para abrir o número.', g, leg);
  }
  /* Constância (ideia 5, Tulio 20/12): calendário do mês com os minutos de cada dia */
  let constRef = null;
  /* Plano da semana na Área do adulto (Tulio, 22/12): como cada ponto entra na tarefinha desta semana e por quê, com botão para remontar */
  function paginaPlano() {
    adtPag = paginaPlano;
    const P = planoSemana(), B = window.BANCO_MES || { por: [], mat: [] }, ORD = ['atencao', 'atras', 'novo', 'bom', 'domina'];
    const pct = o => o.q ? Math.round(o.ok / o.q * 100) + '%' : '–', d = ms => dataC(ms);
    const linhas = m => [...new Set((m === 'por' ? B.por : B.mat).map(pg => HAB_NOVO[pg.hab] || pg.hab))].filter(Boolean).map(h => ({ h, c: P.cat(h), x: P.pts[h] || { w: { ok: 0, q: 0 }, w2: { ok: 0, q: 0 }, tot: { ok: 0, q: 0 } } }))
      .sort((a, b) => ORD.indexOf(a.c) - ORD.indexOf(b.c) || a.h.localeCompare(b.h));
    const vez = c => c === 'atencao' ? 'Mais vezes' : c === 'domina' ? 'Poucas, para conferir' : 'Normal';
    const tab = m => `<table><tr><th>Ponto</th><th>Como está</th><th class="r" data-tip="Acerto na semana que passou (${d(P.ini)} a ${d(P.fim - 864e5)})">Semana passada</th><th class="r" data-tip="Acerto na semana anterior (${d(P.ini2)} a ${d(P.ini - 864e5)})">Semana anterior</th><th>Na tarefinha</th></tr>${linhas(m).map(l => `<tr><td><b>${esc(l.h)}</b></td><td><span class="tag" data-tip="${esc(PLANO_DICA[l.c])}">${PLANO_ROT[l.c]}</span></td><td class="r num" data-tip="${l.x.w.ok} certas em ${l.x.w.q} respostas">${pct(l.x.w)}</td><td class="r num" data-tip="${l.x.w2.ok} certas em ${l.x.w2.q} respostas">${pct(l.x.w2)}</td><td>${vez(l.c)}</td></tr>`).join('')}</table>`;
    const remonta = btn('🔄 Remontar agora', () => { cfg.planoBase = Date.now(); salvaCfg(); paginaPlano(); }, 'pri', 'Monta o plano de novo com os 7 dias até agora. Vale neste aparelho até a próxima segunda, quando ele se monta sozinho');
    paginaAdt(topoVolta(adulto), ...tituloAdt('🗓️ Plano da semana', `Montado ${P.remontado ? 'agora há pouco, a seu pedido,' : 'na segunda'} com as respostas de ${d(P.ini)} a ${d(P.fim - 864e5)}. Ele não muda a cada questão nova: fica igual até a próxima segunda ou até você remontar.`),
      el('div', 'panel', `<h3>Português</h3><div class="tabela">${tab('por')}</div>`), el('div', 'panel', `<h3>Matemática</h3><div class="tabela">${tab('mat')}</div>`),
      el('div', 'leg', 'Pede atenção: abaixo de 75% ou não melhorou. Ficou para trás: quase nada na semana. Novo: menos de 5 respostas. Indo bem: 75% a 84% e melhorando. Já domina: 85% ou mais (entram até 2 por vez).'), remonta, btn('← Área do adulto', adulto));
  }
  function paginaConstancia() {
    adtPag = paginaConstancia;
    const lista = listaAdt().filter(s => !s.teste), ref = new Date(constRef || (lista[0] ? lista[0].inicio : Date.now())), ini = new Date(ref.getFullYear(), ref.getMonth(), 1), fim = new Date(ref.getFullYear(), ref.getMonth() + 1, 1);
    const dia = {}; lista.forEach(s => { const k = hojeDe(s.inicio), t = tarefaS(s); const x = dia[k] = dia[k] || { seg: 0, n: 0, q: 0 }; x.n++; s.pg.forEach((p, i) => { const r = resultado(t.paginas[i], p, s); if (r) { x.seg += p.s || 0; x.q++; } }); });
    const noMes = Object.keys(dia).filter(k => k >= hojeDe(+ini) && k < hojeDe(+fim)).sort(), min = k => Math.round(dia[k].seg / 60);
    const totMin = noMes.reduce((a, k) => a + min(k), 0), maxMin = Math.max(1, ...noMes.map(min));
    /* maior sequência de dias seguidos no mês */
    let seq = 0, melhor = 0, ant = null; noMes.forEach(k => { const d = new Date(k + 'T12:00'); seq = ant && (d - ant) / 864e5 < 1.5 ? seq + 1 : 1; melhor = Math.max(melhor, seq); ant = d; });
    const cal = el('div', 'cal-c'); ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'].forEach(d => cal.appendChild(el('span', 'cal-dw', d)));
    for (let i = 0; i < (ini.getDay() + 6) % 7; i++) cal.appendChild(el('span', 'cal-v', ''));
    const hoje = hojeDe(Date.now());
    for (let d = new Date(ini); d < fim; d.setDate(d.getDate() + 1)) {
      const k = hojeDe(+d), x = dia[k], c = el('span', 'cal-d' + (x ? ' tem' : '') + (k === hoje ? ' hoje' : '') + (k > hoje ? ' futuro' : ''));
      if (x) { const a = .25 + .75 * min(k) / maxMin; c.style.background = `rgba(42,98,201,${a.toFixed(2)})`; if (a > .55) c.style.color = '#fff'; c.dataset.dica = `${dataC(+d)}: ${x.n} ${x.n === 1 ? 'atividade' : 'atividades'}, ${min(k)} min, ${x.q} questões`; }
      c.innerHTML = `<b>${d.getDate()}</b>${x ? `<small>${min(k)} min</small>` : ''}`; cal.appendChild(c);
    }
    const futuro = +fim > Date.now(), nav = el('div', 'per-nav');
    nav.append(btn('‹', () => { constRef = +ini - 864e5; paginaConstancia(); }, 'icon', 'Mês anterior'), el('b', '', mesN(ini, 1).replace(/^./, c => c.toUpperCase())), btn('›', () => { if (futuro) return; constRef = +fim + 864e5; paginaConstancia(); }, 'icon' + (futuro ? ' desl' : ''), futuro ? 'Este é o mês atual' : 'Próximo mês'));
    const sem = periodo('semana', Date.now()), naSemana = Object.keys(dia).filter(k => k >= hojeDe(sem.ini) && k < hojeDe(sem.fim)).length;
    paginaAdt(topoVolta(adulto), el('h1', 'adt', '📅 Constância'), el('div', 'leg', 'Em que dias o Rafa fez atividade e por quanto tempo (só o tempo nas questões, sem as pausas).'), nav,
      el('div', 'kpis', kpi(noMes.length, noMes.length === 1 ? 'dia com atividade' : 'dias com atividade') + kpi(totMin + ' min', 'no mês') + kpi((noMes.length ? Math.round(totMin / noMes.length) : 0) + ' min', 'por dia com atividade') + kpi(melhor, melhor === 1 ? 'dia seguido (recorde)' : 'dias seguidos (recorde)')),
      el('div', 'panel', `<div class="leg">Últimos 7 dias: <b>${naSemana} de 7</b> com atividade. Quanto mais escuro o dia, mais minutos.</div>`), (() => { const p = el('div', 'panel'); p.appendChild(cal); return p; })(), btn('← Área do adulto', adulto));
  }
  /* ---------- Área do adulto em páginas (Tulio, 20/12) ----------
     A Área do adulto virou um menu de botões; cada parte abre a sua página (Resumo geral, Matemática, Português, Caligrafia,
     Constância, Mercadinho, Ideias). adtPag guarda a página aberta, para voltar a ela depois de um registro ou de salvar algo. */
  let adtPag = null; const voltaAdt = () => (adtPag || adulto)();
  const listaAdt = () => (verTodos ? sessoes.concat(outros) : sessoes).filter(s => !s.apagada && tarefaS(s)).sort((a, b) => b.inicio - a.inicio);
  const resumoDe = (ls, f) => { const tot = { ok: 0, no: 0, pend: 0, q: 0 };
    ls.forEach(s => { const c = conta(s, tarefaS(s), f); tot.ok += c.ok; tot.no += c.no + c.meio; tot.pend += c.pend; tot.q += c.ok + c.no + c.meio; });
    return el('div', 'kpis', kpi(ls.length, 'atividades feitas') + kpi(tot.q, 'questões respondidas') + kpi(pct(tot.ok, tot.q), 'acerto de primeira') + kpi(tot.pend, 'aguardando sua avaliação')); };
  const abertos = {};
  /* relatórios agrupados por tarefa: só as que já foram feitas; tocar abre os registros */
  function tarefasDe(lista, pref, f) {
    const porAtiv = el('div', 'lista-tarefas'), grupos = [];
    lista.forEach(s => { const t = tarefaS(s), nome = (nomes.n || {})[t.id] || (t.grupo ? t.grupo + ' · ' : '') + t.nome; let g = grupos.find(x => x.nome === nome); if (!g) grupos.push(g = { nome, ss: [] }); g.ss.push(s); });
    const nota = c => { const q = c.ok + c.no + c.meio; return q ? (Math.round((c.ok + c.meio / 2) / q * 100) / 10).toLocaleString('pt-BR') : '–'; };
    grupos.forEach(g => {
      const cs = g.ss.map(s => conta(s, tarefaS(s), f)), sok = cs.reduce((a, c) => a + c.ok, 0), sno = cs.reduce((a, c) => a + c.no + c.meio, 0);
      const cab = btn(`<span class="nm"><b>${esc(g.nome)}</b><small>${g.ss.length} ${g.ss.length > 1 ? 'registros' : 'registro'} · última ${dataC(g.ss[0].inicio)}</small></span><span class="ok num">✓ ${sok}</span><span class="no num">✗ ${sno}</span>${barra(sok, sno)}<span class="chev">${CHEV}</span>`, null, 'tarefa' + (abertos[g.nome] ? ' aberta' : ''), 'Ver os registros desta tarefa');
      const regs = el('div', 'regs'); regs.hidden = !abertos[g.nome];
      cab.onclick = () => { abertos[g.nome] = !abertos[g.nome]; regs.hidden = !abertos[g.nome]; cab.classList.toggle('aberta', !!abertos[g.nome]); };
      regs.innerHTML = '<div class="reg cab"><span>Data e hora</span><span class="r">Acertos</span><span class="r">Erros</span><span class="r">Nota</span><span>Como foi</span></div>';
      g.ss.forEach((s, j) => {
        const c = cs[j], r = el('button', 'reg');
        r.innerHTML = `<span class="num">${new Date(s.inicio).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</span><span class="r ok num">✓ ${c.ok}</span><span class="r no num">✗ ${c.no + c.meio}</span><span class="r nota num">${nota(c)}</span><span class="tags">${verTodos ? `<span class="tag quem">${esc(s._dono ? s.autor || 'Outra pessoa' : 'Eu')}</span>` : ''}${rotModo(s)}${s.fim ? '' : '<span class="tag aviso">não terminou</span>'}${c.pend ? `<span class="tag">✏️ ${c.pend} para avaliar</span>` : ''}</span>`;
        r.onclick = () => relatorio(s); regs.appendChild(r);
      });
      porAtiv.append(cab, regs);
    });
    if (!grupos.length) porAtiv.appendChild(el('div', 'leg', 'Nenhuma tarefa feita neste período.'));
    return secao(pref + 'tarefas', 'Relatórios por tarefa', 'Toque numa tarefa para ver cada vez que ela foi feita. Nota de 0 a 10 = acertos de primeira sobre as questões respondidas.', porAtiv);
  }
  const tituloAdt = (txt, leg) => { const h = el('h1', 'adt', txt); h.dataset.adtpg = '1'; return leg ? [h, el('div', 'leg', leg)] : [h]; };
  /* Resumo geral: as matérias juntas */
  function paginaGeral() {
    adtPag = paginaGeral;
    const todas = listaAdt(), mats = ['mat', 'por', 'cal'], P = perAtual(todas, mats);
    paginaAdt(topoVolta(adulto), ...tituloAdt('📊 Resumo geral', verTodos ? 'Todos os logins' : 'Só o meu login'), seletorPer(P, paginaGeral), painelInteligente(todas, P, mats), painelCansaco(coleta(todas, P, ['mat', 'por'])), btn('← Área do adulto', adulto));
  }
  /* uma matéria: relatório inteligente do período + as tabelas de antes, também do período */
  function paginaMateria(m) {
    adtPag = () => paginaMateria(m);
    const todas = listaAdt(), P = perAtual(todas, [m]), f = (pg, s) => matDe(pg, s) === m;
    const ls = todas.filter(s => s.inicio >= P.ini && s.inicio < P.fim && s.pg.some((p, i) => f(tarefaS(s).paginas[i], s)));
    const tarefas = m === 'cal' ? ls.filter(s => caliIds().has(s.tarefa)) : ls.filter(s => !caliIds().has(s.tarefa)), an = analisa(ls, f);
    const leg = { mat: 'Sem as questões de traçado, que ficam em Caligrafia.', por: '', cal: 'Traçado e escrita dos algarismos, incluindo os traçados que aparecem dentro de outras tarefas. Esses erros não entram na Matemática.' }[m];
    paginaAdt(topoVolta(adulto), ...tituloAdt({ mat: '🔢 Matemática', por: '🔤 Português', cal: '✏️ Caligrafia' }[m], leg), seletorPer(P, adtPag), painelInteligente(todas, P, [m]),
      m !== 'cal' ? painelCansaco(coleta(todas, P, [m])) : null, m === 'mat' && Object.keys(an.nums).length ? painelMapa(an) : null,
      el('h2', '', 'Detalhes do período'), resumoDe(ls, f), tarefas.length ? tarefasDe(tarefas, m + '-', f) : null, ls.length ? painelAnalise(an, null, m + '-') : null, ls.length ? painelHorario(ls, m + '-', f) : null, btn('← Área do adulto', adulto));
  }
  function paginaMercadinho() {
    adtPag = paginaMercadinho;
    const pr = (figs().premios || []).slice().reverse(), q = t => new Date(t).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
    paginaAdt(topoVolta(adulto), ...tituloAdt('🛒 Mercadinho'), painelItensLoja(), pr.length ? secao('g-premios', '🎒 Itens do Rafa', 'O que ele comprou ou ganhou. Para usar, ele mostra para um adulto, que segura o botão.', el('ul', 'parados', pr.map(p => { const u = usadoEm(p); return `<li><b>${esc(p.nome)}</b>${p.de ? ` (item de ${esc(p.de)})` : ''}: ${p.missao ? 'prêmio da missão da semana' : p.preco + ' estrelas'}, ${p.missao ? 'ganho' : 'comprado'} em ${q(p.em)}. ${u ? `<span class="tag">Usado em ${q(u.em)}${u.por ? ' (' + esc(u.por) + ')' : ''}</span>` : '<span class="tag on">Na mochila</span>'}</li>`; }).join(''))) : null, btn('← Área do adulto', adulto));
  }
  function paginaIdeias() {
    adtPag = paginaIdeias;
    paginaAdt(topoVolta(adulto), ...tituloAdt(admin ? '💡 Ideias e sugestões' : '💡 Minhas ideias e sugestões'), painelAtividades(), painelSugestoes(), btn('← Área do adulto', adulto));
  }
  /* o menu */
  function adulto() {
    S = null; adtPag = null;
    if (user && verTodos && !outrosOk) carregaOutros().then(() => { if (outrosOk && document.querySelector('[data-adtpg]')) voltaAdt(); });
    const todas = listaAdt(), P = periodo('mes', todas[0] ? todas[0].inicio : Date.now()), M = coleta(todas, P, ['mat', 'por', 'cal']), mesT = P.movel ? 'nos últimos 30 dias' : 'em ' + mesN(new Date(P.ini));
    const quem = el('div', 'seg quem');
    if (user) quem.append(btn('Geral', async () => { await carregaOutros(); verTodos = true; adulto(); }, verTodos ? 'on' : '', 'Registros de todas as pessoas que usam o Aulinhas'), btn('Meus registros', () => { verTodos = false; adulto(); }, verTodos ? '' : 'on', 'Só o que foi feito com o meu login'));
    const nota = x => x && x.q ? `${Math.round(x.ok / x.q * 100)}% ${mesT}${faixa(x.ok, x.q) ? ' · ' + faixa(x.ok, x.q)[1] : ''}` : `Nada ${mesT}`;
    const diasMes = Object.keys(M.dd).length, mi = missaoSemana(), naMochila = (figs().premios || []).filter(p => !usadoEm(p)).length, nItens = catalogoLoja().filter(it => !it.fora).length;
    const card = (ic, tit, sub, fn, tip) => btn(`<span class="mn-ic">${ic}</span><span class="mn-t"><b>${tit}</b><small>${sub}</small></span><span class="chev">${CHEV}</span>`, fn, 'mn-card', tip);
    const grade = el('div', 'mn-grade');
    grade.append(...[card('📊', 'Resumo geral', nota(M.tot), paginaGeral, 'As matérias juntas, por semana, mês, 3 meses ou ano'),
      card('🔢', 'Matemática', nota(M.mats.mat), () => paginaMateria('mat'), 'Relatórios de Matemática'),
      card('🔤', 'Português', nota(M.mats.por), () => paginaMateria('por'), 'Relatórios de Português'),
      card('✏️', 'Caligrafia', M.pend ? `${M.pend} ${M.pend === 1 ? 'questão' : 'questões'} para avaliar` : nota(M.mats.cal), () => paginaMateria('cal'), 'Traçado e escrita dos algarismos'),
      card('🗓️', 'Plano da semana', 'O que entra mais e menos na tarefinha', paginaPlano, 'Como cada ponto entra na tarefinha desta semana, pelas respostas da semana que passou'),
      card('📅', 'Constância', `${diasMes} ${diasMes === 1 ? 'dia' : 'dias'} com atividade ${mesT}`, () => { constRef = null; paginaConstancia(); }, 'Calendário dos dias e minutos'),
      card('🛒', 'Mercadinho', `${nItens} ${nItens === 1 ? 'item' : 'itens'} · missão ${mi ? 'ligada' : 'desligada'}${naMochila ? ` · ${naMochila} na mochila` : ''}`, paginaMercadinho, 'Itens, promoções, missão da semana e itens do Rafa'),
      sb && user ? card('💡', admin ? 'Ideias e sugestões' : 'Minhas ideias e sugestões', 'Ideias de atividade e melhorias', paginaIdeias, 'Ideias de atividade e sugestões de melhoria') : null,
      card('🖨', 'Imprimir tarefa', 'Em preto e branco', escolheImpressao, 'Escolher uma tarefa para imprimir')].filter(Boolean));
    const login = el('div', 'panel');
    if (user) login.append(el('div', '', `Conta: <b>${esc(nomeUser())}</b> (${esc(user.email)}). ${esc(status)}`), el('div', 'linha', ''));
    if (user) login.lastChild.append(btn('Sair da conta', async () => { persist(); await visTermina(); await sb.auth.signOut(); usar(null); entrar(); }, '', 'Sair e entrar com outra conta'));
    paginaAdt(topoVolta(inicio), ...tituloAdt('Área do adulto'), sb && user && admin ? btn('🛡 Área administrativa', areaAdmin, 'btn-admin', 'Contas, senhas, testes e visitas: só você vê') : null, quem.childNodes.length ? quem : null, grade, login.childNodes.length ? login : null, btn('← Voltar', inicio));
  }
  /* itens do Mercadinho (Tulio, 19/12): cada adulto cadastra os seus; o Tulio vê todos, com o nome de quem cadastrou */
  function gravaItemLoja(it) {
    it.upd = Date.now();
    const meu = !user || it.dono === 'base' || it.dono === user.id || !it._reg || it._reg === user.id;
    const limpo = Object.assign({}, it); delete limpo._reg;
    if (meu) {
      lojaMeu = juntaLoja(lojaMeu || loadLoja(), { itens: [limpo] }); lojaMeu.updated = Date.now();
      try { localStorage.setItem(KEYL(), JSON.stringify(lojaMeu)); } catch (e) {}
      if (user) { nuvem = 'pend'; atualizaNuvem(); clearTimeout(pushT); pushT = setTimeout(sync, 600); }
      return;
    }
    /* item de outro adulto: só o administrador muda, gravando no registro dessa pessoa */
    const r = lojaOutros.find(x => x._dono === it._reg); if (!r || !admin || !sb) return alert('Só quem cadastrou pode mudar este item.');
    const novo = juntaLoja(r, { itens: [limpo] }); novo.updated = Date.now(); Object.assign(r, novo);
    const d = Object.assign({}, novo); delete d._dono;
    sb.from('aulas_sessoes').update({ dados: d, updated_at: new Date().toISOString() }).eq('id', lojaIdDe(it._reg)).then(x => { if (x.error) alert('Não consegui salvar na nuvem: ' + x.error.message); });
  }
  function painelItensLoja() {
    const todos = catalogoLoja(), lista = admin || !user ? todos : todos.filter(it => it.dono === user.id);
    const corpo = el('div', 'itens-cad');
    if (!lista.length) corpo.appendChild(el('div', 'leg', 'Você ainda não cadastrou nenhum item.'));
    lista.sort((a, b) => (b.criado || 0) - (a.criado || 0)).forEach(it => {
      const quem = it.quem === 'todos' ? 'Para todos' : 'Só com ' + (it.dono === (user && user.id) ? 'você' : esc(it.donoNome || 'quem cadastrou'));
      const venceu = it.val === 'hoje' && it.dia !== hojeISO(), usado = it.val === 'uma' && premioComprado(it.id);
      const c = el('div', 'item-cad' + (venceu || usado ? ' apagado' : ''), `<div class="item-cad-ic">${icItem(it) ? `<img src="${esc(icItem(it))}" alt="" draggable="false">` : esc(it.ic || '🎁')}</div><div class="item-cad-txt"><b>${esc(it.nome)}</b><span>${it.preco} estrelas${promoAdulto(it) ? ` · <b class="promo-tag">promoção: ${promoAdulto(it).preco} ${promoAdulto(it).tipo === 'semana' ? 'até domingo' : 'hoje'}</b>` : ''} · <span class="dica-val" data-tip="${esc(VALIDADE_DICA[it.val] || VALIDADE_DICA.sempre)}">${VALIDADE[it.val] || 'Sempre'}</span>${venceu ? ' (já passou)' : usado ? ' (já comprado)' : ''} · ${quem}${admin && it.dono !== 'base' && user && it.dono !== user.id ? ` · cadastrado por ${esc(it.donoNome || '?')}` : ''}</span></div>`);
      const ac = el('div', 'linha');
      ac.append(btn('✏️ Editar', () => cadastroItem(it), 'sm', 'Mudar nome, ícone, preço ou validade'), btn('🏷️ Promoção', () => cadastroItem(it, null, 'promo'), 'sm', 'Deixar este item mais barato só hoje ou até domingo'), btn('Apagar', () => { if (!confirm(`Apagar "${it.nome}" do Mercadinho? O que o Rafa já comprou continua guardado na mochila e no histórico.`)) return; it.fora = 1; gravaItemLoja(it); voltaAdt(); }, 'sm danger', 'Apagar este item do Mercadinho'));
      c.appendChild(ac); corpo.appendChild(c);
    });
    /* missão da semana: só o Tulio escreve o filme e a meta */
    let missaoBox = null;
    if (admin || !user) {
      const m = missaoCfg() || {}, mi = missaoSemana();
      const fn = el('input', 'input'); fn.placeholder = 'Nome do filme deste fim de semana'; fn.value = m.nome || ''; fn.maxLength = 50; fn.setAttribute('aria-label', 'Filme do fim de semana');
      const mt = el('input', 'input'); mt.type = 'number'; mt.min = 10; mt.max = 2000; mt.inputMode = 'numeric'; mt.value = m.meta || 200; mt.setAttribute('aria-label', 'Meta de estrelas na semana');
      const grava = mis => { lojaMeu = juntaLoja(lojaMeu || loadLoja(), { itens: [], missao: Object.assign(mis, { upd: Date.now() }) }); try { localStorage.setItem(KEYL(), JSON.stringify(lojaMeu)); } catch (e) {} if (user) { nuvem = 'pend'; atualizaNuvem(); clearTimeout(pushT); pushT = setTimeout(sync, 600); } voltaAdt(); };
      missaoBox = el('div', 'panel missao-cad', `<b>⭐ Missão da semana: filme do fim de semana</b> <span class="tag">${mi ? 'Ligada' : 'Desligada'}</span><div class="leg">Contam as estrelas que ele ganha de segunda a domingo. Não gasta estrelas: bateu a meta, o filme fica liberado.${mi ? ` Esta semana: ${mi.tem} de ${mi.meta}.` : ''}</div>`);
      const linha = el('div', 'linha'); [fn, mt, btn(m.nome && !m.fora ? 'Salvar missão' : 'Ligar missão', () => { const nm = fn.value.trim(), me = Math.round(Number(mt.value)); if (!nm) { fn.focus(); return alert('Escreva o nome do filme.'); } if (!(me >= 10)) { mt.focus(); return alert('A meta precisa ser de 10 estrelas ou mais.'); } grava({ nome: nm, meta: me }); }, 'pri sm', 'Salvar o filme e a meta desta semana'), m.nome && !m.fora ? btn('Desligar missão', () => grava({ nome: m.nome, meta: m.meta, fora: 1 }), 'sm danger', 'Desligar: na tela do Rafa fica "Ainda não tem missão"') : null].filter(Boolean).forEach(x => linha.appendChild(x));
      missaoBox.appendChild(linha);
    }
    return secao('g-itens', '🛒 Mercadinho', admin || !user ? 'Itens de todos os adultos: adicione, edite, apague ou faça promoção. A missão da semana é só sua.' : 'Seus itens aparecem no Mercadinho quando o Rafa está na sua conta.', btn('＋ Novo item', () => cadastroItem(null), 'pri'), corpo, missaoBox);
  }
  /* relatório e histórico do Mercadinho (Tulio, 19/12): só na Área administrativa. Compras antigas: os prêmios já tinham data;
     pacotinhos e figurinhas especiais de antes do registro entram só no total, sem data. */
  function comprasLoja() {
    const a = figs(), log = (a.compras || []).slice(), perto = (p, c) => c.o === 'premio' && (c.item === p.item || c.nome === p.nome) && Math.abs((c.em || 0) - (p.em || 0)) < 60000;
    (a.premios || []).forEach(p => { if (!p.missao && !log.some(c => perto(p, c))) log.push({ id: p.id, o: 'premio', item: p.item || p.id, nome: p.nome, preco: p.preco, em: p.em, conta: p.conta, de: p.de, ic: (catalogoLoja().find(x => x.id === (p.item || p.id) || x.nome === p.nome) || {}).img || '' }); });
    const pacLog = log.filter(c => c.o === 'pacote').reduce((n, c) => n + (c.qtd || 1), 0), espLog = log.filter(c => c.o === 'especial').length;
    return { log: log.sort((x, y) => (y.em || 0) - (x.em || 0)), pacAntes: Math.max(0, (a.comprados || 0) - pacLog), espAntes: Math.max(0, (a.raras || []).filter(r => r.comprada).length - espLog), gasto: a.gasto || 0 };
  }
  function painelComprasLoja() {
    const { log, pacAntes, espAntes, gasto } = comprasLoja(), dia = 864e5, quando = t => new Date(t).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
    const tipoN = { pacote: 'Pacotinhos de figurinha', especial: 'Figurinha especial', premio: 'Prêmios (filme, música e os cadastrados)' };
    /* itens preferidos: o que mais comprou */
    const pref = {}; log.forEach(c => { const k = c.o === 'pacote' ? 'Pacotinhos de figurinha' : c.o === 'especial' ? 'Figurinha especial' : c.nome; const x = pref[k] = pref[k] || { n: 0, est: 0, ic: c.ic, ult: 0, datas: [] }; x.n += c.o === 'pacote' ? (c.qtd || 1) : 1; x.est += c.preco || 0; if (c.em) { x.ult = Math.max(x.ult, c.em); x.datas.push(c.em); } });
    if (pacAntes) { const x = pref['Pacotinhos de figurinha'] = pref['Pacotinhos de figurinha'] || { n: 0, est: 0, ic: 'loja/pacote-1.webp', ult: 0, datas: [] }; x.n += pacAntes; x.antes = pacAntes; }
    if (espAntes) { const x = pref['Figurinha especial'] = pref['Figurinha especial'] || { n: 0, est: 0, ic: 'loja/icones/figurinha-especial.webp', ult: 0, datas: [] }; x.n += espAntes; x.est += espAntes * PRECO_ESP; x.antes = espAntes; }
    const intervalo = ds => { const d = ds.slice().sort((a, b) => a - b); if (d.length < 2) return ''; let t = 0; for (let i = 1; i < d.length; i++) t += d[i] - d[i - 1]; const m = t / (d.length - 1) / dia; return m < 1 ? 'mais de uma vez por dia' : `a cada ${Math.round(m)} ${Math.round(m) === 1 ? 'dia' : 'dias'}`; };
    const prefL = Object.entries(pref).sort((x, y) => y[1].n - x[1].n);
    /* por tipo */
    const tipo = {}; log.forEach(c => { tipo[c.o] = (tipo[c.o] || 0) + (c.preco || 0); });
    /* por semana: últimas 6 semanas */
    const hoje0 = new Date(); hoje0.setHours(0, 0, 0, 0); const ini = hoje0.getTime() - ((hoje0.getDay() + 6) % 7) * dia;
    const sem = Array.from({ length: 6 }, (_, k) => { const de = ini - k * 7 * dia, ate = de + 7 * dia; return { de, est: log.filter(c => c.em >= de && c.em < ate).reduce((n, c) => n + (c.preco || 0), 0), n: log.filter(c => c.em >= de && c.em < ate).length }; }).reverse();
    const maxS = Math.max(1, ...sem.map(x => x.est));
    const rel = el('div', 'rel-loja', `<div class="kpis">${[[gasto, 'estrelas gastas no total'], [saldo(), 'estrelas guardadas agora'], [log.length + pacAntes + espAntes, 'compras'], [log.filter(c => c.em > Date.now() - 30 * dia).reduce((n, c) => n + (c.preco || 0), 0), 'estrelas gastas nos últimos 30 dias']].map(([v, r]) => `<div class="kpi"><b>${v}</b><span>${r}</span></div>`).join('')}</div>
      <h3>Itens preferidos</h3><div class="tabela"><table><tr><th>Item</th><th class="r">Vezes</th><th class="r">Estrelas</th><th>Ritmo</th><th>Última</th></tr>${prefL.map(([k, x]) => `<tr><td>${x.ic ? `<img class="mini-ic" src="${esc(x.ic)}" alt="">` : ''}<b>${esc(k)}</b></td><td class="r num">${x.n}</td><td class="r num"${x.antes ? ` data-tip="${x.antes} de antes do registro, sem data"` : ''}>${x.est}${x.antes && k.startsWith('Pacot') ? '+' : ''}</td><td>${esc(intervalo(x.datas)) || '<span class="leg">—</span>'}</td><td>${x.ult ? quando(x.ult) : '<span class="leg">sem data</span>'}</td></tr>`).join('') || '<tr><td colspan="5" class="leg">Ainda não há compras.</td></tr>'}</table></div>
      <h3>Onde as estrelas vão</h3><ul class="parados">${Object.entries(tipo).sort((x, y) => y[1] - x[1]).map(([t, v]) => `<li><b>${esc(tipoN[t] || t)}</b>: ${v} estrelas${gasto ? ` (${Math.round(v / gasto * 100)}% do que já gastou)` : ''}</li>`).join('') || '<li>Ainda sem compras registradas com data.</li>'}${pacAntes || espAntes ? `<li class="leg">Antes do registro (19/12): ${pacAntes ? pacAntes + ' pacotinhos' : ''}${pacAntes && espAntes ? ' e ' : ''}${espAntes ? espAntes + ' figurinhas especiais' : ''}, sem data.</li>` : ''}</ul>
      <h3>Estrelas gastas por semana</h3><div class="barras-sem">${sem.map(x => `<div class="bs" data-tip="Semana de ${new Date(x.de).toLocaleDateString('pt-BR')}: ${x.est} estrelas em ${x.n} ${x.n === 1 ? 'compra' : 'compras'}"><i style="height:${Math.round(x.est / maxS * 100)}%"></i><b>${x.est}</b><span>${new Date(x.de).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}</span></div>`).join('')}</div>`);
    const hist = el('div', 'tabela', `<table><tr><th>Quando</th><th>Item</th><th class="r">Estrelas</th><th>Conta</th></tr>${log.map(c => `<tr><td class="num">${c.em ? quando(c.em) : '—'}</td><td>${c.ic ? `<img class="mini-ic" src="${esc(c.ic)}" alt="">` : ''}${esc(c.nome || '')}${c.de ? ` <span class="leg">(item de ${esc(c.de)})</span>` : ''}</td><td class="r num">${c.preco || 0}</td><td>${esc(c.conta || '')}</td></tr>`).join('') || '<tr><td colspan="4" class="leg">Ainda não há compras com data.</td></tr>'}</table>`);
    return secao('g-loja-rel', '🛒 Mercadinho: o que o Rafa compra', 'O que ele mais compra e como gasta as estrelas, para saber o que motiva mais e ajustar os preços.', rel, el('h3', '', 'Histórico de compras (mais nova primeiro)'), hist);
  }
  function cadastroItem(orig, modelo, foco) {
    const it = orig ? Object.assign({}, orig) : modelo ? { id: uid(), nome: modelo.nome, ic: modelo.ic, img: modelo.img, preco: modelo.preco, val: modelo.val, quem: admin || !user ? (modelo.quem || 'todos') : 'eu' } : { id: uid(), nome: '', ic: 'feliz', preco: 20, val: 'sempre', quem: admin || !user ? 'todos' : 'eu' };
    if (!it.img) delete it.img;
    const nome = el('input', 'input'); nome.placeholder = 'Ex.: 10 minutos de TV'; nome.value = it.nome || ''; nome.maxLength = 40; nome.setAttribute('aria-label', 'Nome do item');
    const preco = el('input', 'input'); preco.type = 'number'; preco.min = 1; preco.max = 999; preco.inputMode = 'numeric'; preco.value = it.preco || ''; preco.setAttribute('aria-label', 'Preço em estrelas');
    const grade = el('div', 'ic-grade'), marca = () => grade.querySelectorAll('button').forEach(b => b.classList.toggle('on', it.img ? b.dataset.img === '1' : b.dataset.ic === it.ic));
    const imgOrig = it.img; if (imgOrig) { const b = btn(`<img src="${esc(imgOrig)}" alt="">`, () => { it.img = imgOrig; marca(); }, 'ic-op', 'Imagem atual'); b.dataset.img = '1'; grade.appendChild(b); }
    Object.entries(ICONES_LOJA).forEach(([ic, nm]) => { const b = btn(`<img src="loja/icones/${ic}.webp" alt="" draggable="false">`, () => { it.ic = ic; delete it.img; marca(); }, 'ic-op', nm); b.dataset.ic = ic; grade.appendChild(b); });
    const pilulas = (op, k, dicas, depois) => { const w = el('div', 'pilulas-esc'); const m = () => w.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === it[k])); Object.entries(op).forEach(([v, r]) => { const b = btn(r, () => { it[k] = v; m(); depois && depois(); }, 'pil-op', dicas && dicas[v]); b.dataset.v = v; w.appendChild(b); }); setTimeout(m); return w; };
    /* promoção (Tulio, 19/12): preço menor só hoje ou até domingo */
    const pa0 = promoAdulto(orig || {}); it._pt = pa0 ? (pa0.tipo || 'hoje') : 'nao';
    const prPromo = el('input', 'input'); prPromo.type = 'number'; prPromo.min = 1; prPromo.inputMode = 'numeric'; prPromo.placeholder = 'Preço na promoção'; prPromo.value = pa0 ? pa0.preco : ''; prPromo.setAttribute('aria-label', 'Preço na promoção');
    const mostraPromo = () => { prPromo.hidden = it._pt === 'nao'; };
    const promoPil = pilulas({ nao: 'Sem promoção', hoje: 'Só hoje', semana: 'Até domingo' }, '_pt', { nao: 'Preço normal', hoje: 'Fica mais barato só hoje', semana: 'Fica mais barato até domingo' }, mostraPromo); mostraPromo();
    const campo = (rot, x) => { const w = el('label', 'campo-cad'); w.append(el('span', '', rot), x); return w; };
    const salvar = () => {
      const n = nome.value.trim(), pr = Math.round(Number(preco.value));
      if (!n) { nome.focus(); return alert('Escreva o nome do item.'); }
      if (!(pr >= 1)) { preco.focus(); return alert('Escreva o preço em estrelas (1 ou mais).'); }
      Object.assign(it, { nome: n, preco: pr });
      if (!orig || orig.dono === 'base' && !it.criado) { it.criado = it.criado || Date.now(); }
      if (!orig) { it.dono = user ? user.id : 'local'; it.donoNome = nomeUser() || 'Adulto'; }
      if (!admin && user) it.quem = 'eu';
      if (it.val === 'hoje' && (!orig || orig.val !== 'hoje' || orig.dia !== hojeISO())) it.dia = hojeISO();
      if (it.val !== 'hoje') delete it.dia;
      if (it._pt !== 'nao') { const pp = Math.round(Number(prPromo.value)); if (!(pp >= 1 && pp < pr)) { prPromo.focus(); return alert('O preço da promoção precisa ser menor que o preço normal.'); } it.promo = { preco: pp, tipo: it._pt, ate: it._pt === 'semana' ? fimDaSemana() : fimDoDia() }; } else delete it.promo;
      delete it._pt;
      gravaItemLoja(it); voltaAdt();
    };
    /* modelos (Tulio, 19/12): os últimos itens que esta pessoa já cadastrou, para não começar do zero */
    const meus = [lojaMeu || loadLoja()].flatMap(r => r.itens || []).concat(admin || !user ? ITENS_BASE : []).filter(x => !user || x.dono === 'base' || x.dono === user.id).sort((a, b) => (b.criado || 0) - (a.criado || 0));
    const vistosM = new Set(), mods = meus.filter(x => { const k = (x.nome || '').toLowerCase(); if (!k || vistosM.has(k)) return false; vistosM.add(k); return true; }).slice(0, 8);
    const modelos = !orig && mods.length ? el('div', 'panel modelos-cad', '<div class="leg">Começar de um item que você já cadastrou:</div>') : null;
    if (modelos) { const w = el('div', 'pilulas-esc'); mods.forEach(m => w.appendChild(btn(`${icItem(m) ? `<img class="mini-ic" src="${esc(icItem(m))}" alt="">` : ''}${esc(m.nome)} · ${m.preco}`, () => cadastroItem(null, m), 'pil-op', `Preenche com ${m.nome}: ${m.preco} estrelas, ${VALIDADE[m.val] || 'Sempre'}. Depois é só ajustar`))); modelos.appendChild(w); }
    paginaAdt(topoVolta(voltaAdt), el('h1', 'adt', foco === 'promo' ? 'Promoção: ' + esc(orig.nome) : orig ? 'Editar item do Mercadinho' : 'Novo item do Mercadinho'), modelos,
      el('div', 'panel cad-item', ''), btn('Salvar', salvar, 'big pri'), btn('Cancelar', voltaAdt, 'big'));
    const pn = document.querySelector('.cad-item');
    const prW = el('div', 'promo-cad'); prW.append(promoPil, prPromo);
    pn.append(campo('Nome', nome), campo('Ícone', grade), campo('Preço (estrelas)', preco), campo('Vale', pilulas(VALIDADE, 'val', VALIDADE_DICA)), campo('Promoção', prW),
      admin || !user ? campo('Para quem', pilulas({ todos: 'Para todos', eu: 'Só para mim' }, 'quem')) : el('div', 'leg', 'Este item aparece no Mercadinho quando o Rafa está na sua conta.'));
    marca();
    if (foco === 'promo') setTimeout(() => { prW.scrollIntoView({ block: 'center' }); }, 50);
  }
  /* impressão em preto e branco de uma tarefa inteira */
  function imprimir(t) {
    let pr = document.getElementById('print'); if (pr) pr.remove();
    pr = el('div'); pr.id = 'print';
    t.paginas.forEach((pg, i) => {
      const escreve = ['sum', 'problem', 'du', 'money', 'dictation', 'extenso', 'seq'].includes(pg.tipo), W = 1000, H = Math.round(Math.max(pg.tipo === 'sum' ? 150 * pg.itens[0].length + 260 : pg.tipo === 'problem' ? 660 : escreve ? 540 : 560, 660));
      const folha = el('div', 'folha', `<div class="ftit">${esc(t.grupo || '')} ${esc(t.nome)} · ${i + 1}/${t.paginas.length} · ${esc(pg.t)}</div>`);
      const st = el('div', 'stage'); st.style.width = W + 'px'; st.style.height = H + 'px'; st.style.transform = `scale(${680 / W})`;
      st.appendChild(conteudo(pg, {}, false, null)); const box = el('div', 'fbox'); box.style.height = H * 680 / W + 'px'; box.appendChild(st); folha.appendChild(box); pr.appendChild(folha);
    });
    document.body.appendChild(pr);
    setTimeout(() => { print(); }, 300);
    addEventListener('afterprint', () => pr.remove(), { once: true });
  }
  function escolheImpressao() {
    pagina(el('h2', '', 'Imprimir tarefa (preto e branco)'), ...[...new Set(MATERIAS.flatMap(m => m.tarefas))].filter(t => !t.banco).map(t => btn(`${esc(t.grupo)} · ${esc(t.nome)} (${t.paginas.length} questões)`, () => imprimir(t))), btn('← Área do adulto', adulto));
  }
  function campoNota(obj, k, kd, rotulo, compacto) {
    const b = el('div', 'notas'), tx = el('textarea'), cv = el('canvas', 'draw'); tx.placeholder = rotulo; tx.value = obj[k] || ''; cv.width = 900; cv.height = 450;
    obj[kd] = obj[kd] || []; let apaga = false; const s = sessaoAberta;
    tx.oninput = () => { obj[k] = tx.value; salvar(s); };
    ligaDesenho(cv, obj[kd], () => apaga, () => salvar(s));
    if (compacto && !obj[kd].length) cv.hidden = true;
    const bl = btn('✏️ Lápis', () => { cv.hidden = false; apaga = false; bl.classList.add('on'); bb.classList.remove('on'); }, 'sm' + (cv.hidden ? '' : ' on'), 'Desenhar uma anotação');
    const bb = btn('Borracha', () => { apaga = true; bb.classList.add('on'); bl.classList.remove('on'); }, 'sm', 'Apagar o desenho');
    const r = el('div', 'row'); r.append(bl, bb); b.append(tx, r, cv); return b;
  }
  let sessaoAberta = null;
  /* resumo de um registro: números, tempo por questão e tipos; o registro completo fica num botão */
  function relatorio(s) {
    sessaoAberta = s; S = null;
    const t = tarefaS(s), c = conta(s, t), total = s.pg.reduce((a, p) => a + p.s, 0), feitas = c.ok + c.no + c.meio;
    const cab = el('div', 'panel', `<div class="sobre">${esc(t.grupo || '')}</div><h2>${esc(t.nome)}</h2><div class="leg">${new Date(s.inicio).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })} · tempo total ${tempo(total)}${s.fim ? '' : ' · não terminou'}</div><div class="tags">${s._dono ? `<span class="tag quem">${esc(s.autor || 'Outra pessoa')}</span>` : ''}${rotModo(s)}</div>`);
    const kp = el('div', 'kpis', kpi(c.ok, 'acertos de primeira') + kpi(c.no + c.meio, 'erros') + kpi(pct(c.ok, feitas), 'aproveitamento') + kpi(c.pend, 'aguardando sua avaliação') + kpi(tempo(feitas ? total / feitas : 0), 'tempo por questão'));
    const W = Math.max(...s.pg.map(p => p.s), 1);
    const tempos = el('div', 'tempos');
    const g = el('div', 'tbar');
    s.pg.forEach((p, i) => { const r = resultado(t.paginas[i], p, s), b = el('button', 'tb r-' + (r || 'vazio'), `<i style="height:${Math.max(3, p.s / W * 100)}%"></i><span class="num">${i + 1}</span>`); b.dataset.tip = `${i + 1}. ${tipoDe(t.paginas[i])} · ${tempo(p.s)} · ${ROT[r]}`; b.onclick = () => registro(s, Math.floor(i / 4), 'todas'); g.appendChild(b); });
    const lentas = s.pg.map((p, i) => [i, p.s]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 3);
    tempos.append(g, el('div', 'leg', lentas.length ? 'Mais demoradas: ' + lentas.map(([i, x]) => `<span class="tag">${i + 1}. ${esc(tipoDe(t.paginas[i]))} · ${tempo(x)}</span>`).join(' ') : ''));
    const secTempo = secao('r-tempo', 'Tempo por questão', 'Cada barra é uma questão. Altura = tempo; cor = resultado (verde acertou, vermelho errou, lilás aguardando você, cinza não feita). Passe o mouse para ver detalhes.', tempos);
    paginaAdt(btn('← Voltar', voltaAdt), cab, kp, secTempo, painelAnalise(analisa([s]), 'Resumo por tipo de questão'),
      btn('📋 Registro completo: cada questão e como ele respondeu', () => registro(s, 0, 'todas'), 'big pri'),
      el('h2', '', 'Observação geral'), campoNota(s, 'nota', 'notaD', 'Como foi a atividade?'),
      !s._dono || admin ? btn('Apagar este registro', () => { if (confirm('Apagar este registro?')) { s.apagada = 1; salvar(s); voltaAdt(); } }, 'danger') : null, btn('← Voltar', voltaAdt));
  }
  /* registro completo: questão a questão, 4 por vez */
  function registro(s, pag, filtro) {
    sessaoAberta = s; S = null; pag = pag || 0; filtro = filtro || 'todas';
    const t = tarefaS(s), c = conta(s, t);
    /* questão a questão, 4 por vez */
    const idx = s.pg.map((p, i) => i).filter(i => { const r = resultado(t.paginas[i], s.pg[i], s); return filtro === 'todas' || (filtro === 'erros' && (r === 'no' || r === 'meio')) || (filtro === 'pend' && r === 'pend'); });
    const POR = 4, paginas = Math.max(1, Math.ceil(idx.length / POR)); if (pag >= paginas) pag = paginas - 1;
    const filtros = el('div', 'seg');
    [['todas', `Todas (${s.pg.length})`], ['erros', `Erros (${c.no + c.meio})`], ['pend', `Para avaliar (${c.pend})`]].forEach(([k, l]) => filtros.appendChild(btn(l, () => registro(s, 0, k), filtro === k ? 'on' : '')));
    const grade = el('div', 'grade');
    idx.slice(pag * POR, pag * POR + POR).forEach(i => {
      const p = s.pg[i], pg = t.paginas[i], r = resultado(pg, p, s), cd = el('div', 'qcard r-' + (r || 'vazio')), ret = p.o === 'r', W = p.w || (ret ? 600 : 1000), H = p.h || (ret ? 850 : 660);
      const th = el('div', 'thumb'), larg = 300, k = Math.min(larg / W, 220 / H); th.style.width = W * k + 'px'; th.style.height = H * k + 'px';
      const st = el('div', 'stage'); st.style.width = W + 'px'; st.style.height = H + 'px'; st.style.transform = `scale(${k})`;
      const cv = el('canvas'); cv.width = W; cv.height = H; pintar(cv, p.d); st.append(conteudo(pg, p.a, ret, null), cv); th.appendChild(st);
      const tent = (p.erros || []).length ? `<div class="leg">Respostas erradas antes: ${p.erros.map(e => `<span class="tag">${esc(nomeV(e.v))}</span>`).join(' ')}${p.ok ? ' · depois acertou' : ''}${p.pulou ? ' · pulou' : ''}</div>` : '';
      cd.innerHTML = `<div class="qh"><b class="num">${i + 1}</b><span>${esc(tipoDe(pg))}</span><span class="tag st">${ROT[r]}</span><span class="leg num">${p.o ? tempo(p.s) : ''}</span></div>`;
      cd.appendChild(th); if (tent) cd.insertAdjacentHTML('beforeend', tent);
      const marcas = el('div', 'seg sm'), bs = {};
      [['ok', 'Acertou'], ['meio', 'Em parte'], ['no', 'Errou']].forEach(([m, l]) => { bs[m] = btn(l, () => { p.m = p.m === m ? undefined : m; salvar(s); registro(s, pag, filtro); }, p.m === m ? 'on' : '', precisaAdulto(pg) ? 'Sua avaliação deste desenho' : 'Corrigir a avaliação automática'); marcas.appendChild(bs[m]); });
      cd.append(el('div', 'leg', precisaAdulto(pg) ? 'Desenho: precisa da sua aprovação' : 'Avaliação automática (pode corrigir):'), marcas, campoNota(p, 'n', 'nd', 'Anotação desta questão', true));
      grade.appendChild(cd);
    });
    const pager = el('div', 'pager');
    const ant = btn('‹', () => registro(s, pag - 1, filtro), 'icon', 'Anteriores'), prox = btn('›', () => registro(s, pag + 1, filtro), 'icon', 'Próximas'); ant.disabled = !pag; prox.disabled = pag >= paginas - 1;
    pager.append(ant, el('span', 'num', idx.length ? `${pag * POR + 1}–${Math.min(idx.length, pag * POR + POR)} de ${idx.length}` : 'Nenhuma'), prox);
    paginaAdt(btn('← Resumo do registro', () => relatorio(s)), el('div', 'panel', `<div class="sobre">${esc(t.grupo || '')}</div><h2>${esc(t.nome)} · registro completo</h2><div class="leg">${new Date(s.inicio).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</div>`), filtros, pager, grade, pager.cloneNode(false), btn('← Resumo do registro', () => relatorio(s)));
    const p2 = document.querySelectorAll('.pager')[1]; if (p2) { const a2 = btn('‹', () => registro(s, pag - 1, filtro), 'icon', 'Anteriores'), b2 = btn('›', () => registro(s, pag + 1, filtro), 'icon', 'Próximas'); a2.disabled = ant.disabled; b2.disabled = prox.disabled; p2.append(a2, el('span', 'num', pager.children[1].textContent), b2); }
  }

  /* ---------- entrar / criar conta (antes de tudo) ---------- */
  const slug = t => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  /* o nome vira o e-mail interno (nome@aulinhas.app); nome e senha não diferenciam maiúsculas de minúsculas */
  const credencial = (nome, senha) => { const n = nome.trim(); return n.includes('@') ? { email: n.toLowerCase(), password: senha } : { email: slug(n) + '@aulinhas.app', password: senha.toLowerCase() }; };
  const traduz = t => /Invalid login/i.test(t) ? 'Nome ou senha errados.' : /rate limit/i.test(t) ? 'Muitas tentativas. Espere um pouco e tente de novo.' : /fetch|network/i.test(t) ? 'Sem internet. Tente de novo.' : 'Não deu certo: ' + t;
  function entrar(aviso) {
    const m = el('div', 'leg msg', esc(aviso || ''));
    const campo = (ph, tipo, auto) => { const i = el('input', 'input'); i.type = tipo; i.placeholder = ph; i.autocomplete = auto; i.setAttribute('autocapitalize', 'none'); i.setAttribute('autocorrect', 'off'); i.spellcheck = false; return i; };
    const nome = campo('Nome', 'text', 'username'), se = campo('Senha', 'password', 'current-password');
    const vai = btn('Entrar', null, 'big pri'); vai.type = 'submit';
    const f = el('form', 'panel entrar');
    f.onsubmit = async ev => {
      ev.preventDefault();
      if (!nome.value.trim() || !se.value) { m.textContent = 'Preencha o nome e a senha.'; return; }
      vai.disabled = true; m.textContent = 'Entrando...';
      const cr = credencial(nome.value, se.value);
      let r; try { r = await sb.auth.signInWithPassword(cr); } catch (e) { r = { error: { message: 'fetch' } }; }
      /* com e-mail completo a senha vai como digitada; se errar, tenta em minúsculas (como no login só com o nome) */
      if (r.error && /Invalid login/i.test(r.error.message) && cr.password !== cr.password.toLowerCase()) { try { r = await sb.auth.signInWithPassword({ email: cr.email, password: cr.password.toLowerCase() }); } catch (e) {} }
      vai.disabled = false;
      if (r.error) { m.textContent = traduz(r.error.message); se.value = ''; return; }
      abre(r.data.session.user);
    };
    f.append(nome, se, m, vai);
    pagina(el('h1', '', 'Aulinhas'), el('div', 'q menor', 'Quem está entrando?'), f);
  }
  /* depois de entrar: só segue quem está na lista de pessoas do Aulinhas */
  async function abre(u) {
    usar(u); await ident;
    if (negado) { try { await sb.auth.signOut(); } catch (e) {} usar(null); return entrar('Esta conta não tem acesso ao Aulinhas. Fale com o Tulio.'); }
    visComeca(); inicio(); sync().then(() => { if (emInicio) inicio(); });
  }

  /* ---------- visitas: cada adulto logado grava início e tempo com a tela aberta (aulas_visitas; só o admin vê todas) ---------- */
  const PAUSA_VIS = 10 * 60000; // fora do app por mais de 10 min = a próxima vez é outra visita
  const KEYV = 'aulinhas.visita';
  let vis = null, visGravando = false;
  const aparelho = () => { const u = navigator.userAgent; if (/iPhone|iPod|Android.*Mobile/.test(u)) return 'Celular'; if (/iPad|Android/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1)) return 'Tablet'; return 'Computador'; };
  function visConta() { if (vis && vis.desde) { const t = Date.now(); vis.seg += (t - vis.desde) / 1000; vis.desde = t; vis.fim = t; } }
  function visGuarda() { try { localStorage.setItem(KEYV, JSON.stringify(vis ? Object.assign({}, vis, { desde: 0 }) : null)); } catch (e) {} }
  async function visGrava() {
    if (!vis || !sb || !user || visGravando) return; visConta(); visGuarda(); visGravando = true;
    const v = vis, linha = { fim: new Date(v.fim).toISOString(), segundos: Math.round(v.seg) };
    try {
      const r = v.novo ? await sb.from('aulas_visitas').insert(Object.assign({ id: v.id, user_id: v.user, autor: nomeUser(), inicio: new Date(v.inicio).toISOString(), aparelho: aparelho() }, linha))
        : await sb.from('aulas_visitas').update(linha).eq('id', v.id);
      if (!r.error && v.novo) { v.novo = false; visGuarda(); }
    } catch (e) {}
    visGravando = false;
  }
  function visComeca() {
    if (!sb || !user || !membro) { vis = null; return; }
    let a = null; try { a = JSON.parse(localStorage.getItem(KEYV)); } catch (e) {}
    const t = Date.now();
    if (a && a.user === user.id && t - a.fim < PAUSA_VIS) { vis = a; vis.desde = document.hidden ? 0 : t; } // recarregou a página: continua a mesma visita
    else vis = { id: uid(), user: user.id, inicio: t, fim: t, seg: 0, novo: true, desde: document.hidden ? 0 : t };
    visGrava();
  }
  function visTermina() { visGrava(); vis = null; try { localStorage.removeItem(KEYV); } catch (e) {} }
  document.addEventListener('visibilitychange', () => {
    if (!vis) return;
    if (document.hidden) { visConta(); vis.desde = 0; visGrava(); }
    else if (Date.now() - vis.fim > PAUSA_VIS) { vis = null; try { localStorage.removeItem(KEYV); } catch (e) {} visComeca(); }
    else { vis.desde = Date.now(); }
  });
  setInterval(() => { if (vis && !document.hidden) visGrava(); }, 30000);
  addEventListener('pagehide', () => { if (vis) { visConta(); vis.desde = 0; visGuarda(); visGrava(); } });

  /* ---------- sugestões de melhoria: botão no canto direito ou Ctrl+Option+G; vai com print da tela ---------- */
  const flut = el('div', 'flut'); document.body.appendChild(flut); /* pílulas roxas no canto superior direito */
  const sugBtn = btn('<span class="ic">💡</span><span class="rot">Fazer Sugestões</span>', () => abreSugestao(), 'sug-btn', 'Fazer uma sugestão de melhoria (Ctrl + Option + G)');
  flut.appendChild(sugBtn); sugBtn.hidden = true;
  let divToque = '';
  const divBtn = btn('<span class="ic">✨</span><span class="rot">Modo Dicas/Divertido</span><span class="sw"><i></i></span>', () => {
    cfg.divertido = cfg.divertido === false; salvaCfg(); atualizaDiv(); if (S && !S.fim && document.querySelector('.stage .page')) aula();
    /* no celular não tem passar o mouse: ao tocar, um aviso curto diz o que o modo faz e se ficou ligado ou desligado */
    if (divToque !== 'mouse') setTimeout(() => avisa(divBtn, cfg.divertido !== false ? '✨ Modo divertido LIGADO: dicas, contagem em voz alta e estrelinhas.' : '🔕 Modo divertido DESLIGADO: sem dicas nem brincadeiras, só a questão.', 3500, true), 30);
  }, 'div-btn', '');
  divBtn.addEventListener('pointerdown', e => { divToque = e.pointerType; });
  function atualizaDiv() { const on = cfg.divertido !== false; divBtn.classList.toggle('off', !on); divBtn.setAttribute('aria-pressed', on); divBtn.dataset.tip = on ? 'Modo divertido ligado: dicas e brincadeiras. Toque para desligar' : 'Modo divertido desligado. Toque para ligar'; divBtn.setAttribute('aria-label', divBtn.dataset.tip); }
  flut.insertBefore(divBtn, sugBtn); atualizaDiv();
  const nuvemEl = el('div', 'nuvem'); nuvemEl.setAttribute('role', 'status'); document.body.appendChild(nuvemEl);
  function atualizaNuvem() {
    const n = !navigator.onLine && user ? 'off' : nuvem;
    nuvemEl.hidden = !user; nuvemEl.dataset.e = n;
    nuvemEl.textContent = n === 'ok' ? '☁️ Sincronizado' : n === 'pend' ? '⏳ Salvando…' : n === 'off' ? '📴 Sem internet: guardado no aparelho' : '⚠️ Pendente: tentando de novo';
    nuvemEl.dataset.tip = status || '';
  }
  addEventListener('online', () => { atualizaNuvem(); sync(); });
  addEventListener('offline', atualizaNuvem);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
  setInterval(() => { if (user && !document.hidden) sync(); }, 60000);
  function mostraSug() { try { atualizaNuvem(); } catch (e) {} sugBtn.hidden = !(user && membro) || sugAberta; divBtn.hidden = !!(sb && !user) || sugAberta; }
  let h2cP = null;
  const carregaH2C = () => h2cP || (h2cP = new Promise((ok, no) => { if (window.html2canvas) return ok(); const sc = document.createElement('script'); sc.src = 'vendor/html2canvas.min.js'; sc.onload = ok; sc.onerror = () => { h2cP = null; no(); }; document.head.appendChild(sc); }));
  async function tiraPrint() {
    try {
      await carregaH2C();
      const c = await html2canvas(document.body, { x: 0, y: 0, width: innerWidth, height: innerHeight, windowWidth: innerWidth, windowHeight: innerHeight, scale: Math.min(1, 900 / innerWidth), backgroundColor: '#EFEFEC', logging: false, ignoreElements: n => n.classList && (n.classList.contains('sug-fundo') || n.classList.contains('sug-btn') || n.classList.contains('dica')) });
      let d = c.toDataURL('image/jpeg', .6); if (d.length > 450000) d = c.toDataURL('image/jpeg', .4);
      return d;
    } catch (e) { return null; }
  }
  const contextoSug = () => ({ tela: (document.querySelector('h1') || {}).textContent || '', tarefa: S ? ((S.grupo ? S.grupo + ' · ' : '') + S.nome) : null, questao: S ? (S.at || 0) + 1 : null, modo: S ? S.modo : null, quem: quemFaz, tamanho: innerWidth + 'x' + innerHeight, quando: new Date().toISOString() });
  async function abreSugestao() {
    if (!user || !membro || sugAberta) return;
    sugAberta = true; pausado = true; sugBtn.hidden = true; document.body.classList.add('sug-aberta');
    const ctx = contextoSug(); let print = null;
    const pp = tiraPrint().then(d => { print = d; const pv = fundo.querySelector('.sug-print'); if (pv) { pv.innerHTML = ''; if (d) { const im = new Image(); im.src = d; im.alt = 'Print da tela'; pv.appendChild(im); } else pv.innerHTML = '<span class="leg">Não consegui tirar o print. A sugestão vai só com o texto.</span>'; } });
    const fundo = el('div', 'sug-fundo'), f = el('form', 'panel sug');
    const tx = el('textarea', 'input'); tx.rows = 5; tx.maxLength = 2000; tx.placeholder = 'O que pode melhorar? Escreva do seu jeito.';
    const m = el('div', 'leg msg'), enviar = btn('Enviar sugestão', null, 'pri'); enviar.type = 'submit';
    const fecha = () => { fundo.remove(); removeEventListener('keydown', tEsc, true); sugAberta = false; pausado = false; document.body.classList.remove('sug-aberta'); mostraSug(); };
    const tEsc = e => { if (e.key === 'Escape') { e.stopPropagation(); fecha(); } };
    addEventListener('keydown', tEsc, true);
    f.append(el('h2', '', '💡 Sugestão de melhoria'), el('div', 'leg', 'Escreva o que pode melhorar. O print desta tela vai junto.'), el('div', 'sug-print', '<span class="leg">Tirando o print da tela...</span>'), tx,
      el('div', 'leg', admin ? 'Vai direto para o banco de sugestões.' : 'Vai para o Tulio aprovar e publicar no banco de sugestões.'), m,
      (() => { const l = el('div', 'linha'); l.append(btn('Cancelar', fecha, ''), enviar); return l; })());
    f.onsubmit = async ev => {
      ev.preventDefault(); const texto = tx.value.trim();
      if (!texto) { m.textContent = 'Escreva a sugestão.'; return tx.focus(); }
      enviar.disabled = true; m.textContent = 'Enviando...'; await pp;
      const r = await sb.from('aulas_sugestoes').insert({ user_id: user.id, autor: nomeUser(), texto, print, contexto: ctx, status: admin ? 'publicada' : 'pendente' });
      if (r.error) { m.textContent = 'Não consegui enviar: ' + r.error.message; enviar.disabled = false; return; }
      m.textContent = admin ? '✓ Guardada no banco de sugestões.' : '✓ Enviada! O Tulio vai ver e aprovar.'; setTimeout(fecha, 1600);
    };
    fundo.appendChild(f); document.body.appendChild(fundo); tx.focus();
  }
  /* ---------- montar tarefa: junta X questões de temas escolhidos, do que ele mais erra, dos tipos ou números que mais erra ---------- */
  function montar(m) {
    const op = JSON.parse(JSON.stringify(cfg.montar || { n: 15, fonte: 'temas', ids: null })); if (!op.ids) op.ids = m.tarefas.map(t => t.id);
    const lista = sessoes.concat(outros).filter(s => !s.apagada && !s.teste && s.pg && tarefaS(s)), an = analisa(lista);
    /* erros por questão (mesma questão = mesmo conteúdo) */
    const errosDe = {}; lista.forEach(s => { const t = tarefaS(s); s.pg.forEach((p, i) => { const pg = t.paginas[i]; if (pg && resultado(pg, p, s) === 'no') { const k = JSON.stringify(pg); errosDe[k] = (errosDe[k] || 0) + 1; } }); });
    const taxa = x => (x.ok + x.no) >= 3 ? x.no / (x.ok + x.no) : 0;
    const tiposPior = Object.entries(an.tipos).filter(([, x]) => x.no > 0).sort((a, b) => taxa(b[1]) - taxa(a[1])).slice(0, 3).map(x => x[0]);
    const numsPior = Object.entries(an.nums).filter(([, x]) => x.no > 0).sort((a, b) => taxa(b[1]) - taxa(a[1])).slice(0, 4).map(x => Number(x[0]));
    const embaralha = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
    const monta = () => {
      const base = m.tarefas.filter(t => op.ids.includes(t.id)).flatMap(t => t.paginas).filter(pg => pgDaMat(m, pg)), vistos = new Set(), pool = base.filter(pg => { const k = JSON.stringify(pg); if (vistos.has(k)) return false; vistos.add(k); return true; });
      let esc2 = pool;
      if (op.fonte === 'erros') { const com = pool.filter(pg => errosDe[JSON.stringify(pg)]).sort((a, b) => errosDe[JSON.stringify(b)] - errosDe[JSON.stringify(a)]); const resto = embaralha(pool.filter(pg => !errosDe[JSON.stringify(pg)] && tiposPior.includes(tipoDe(pg)))); esc2 = com.concat(resto); }
      else if (op.fonte === 'tipos') esc2 = embaralha(pool.filter(pg => tiposPior.includes(tipoDe(pg))));
      else if (op.fonte === 'numeros') esc2 = embaralha(pool.filter(pg => numsPior.includes(alvo(pg))));
      else esc2 = embaralha(pool);
      const n = Math.min(op.n, 30); let sel = esc2.slice(0, n);
      if (op.fonte === 'erros' || op.fonte === 'tipos' || op.fonte === 'numeros') sel = embaralha(sel);
      return sel;
    };
    const corpo = el('div', 'wrap'), info = el('div', 'box info'), comeca = btn('Montar e começar →', () => { const pags = monta(); if (!pags.length) return; cfg.montar = op; salvaCfg(); const nome = { temas: 'Temas escolhidos', erros: 'O que mais erra', tipos: 'Tipos que mais erra', numeros: 'Números que mais erra' }[op.fonte]; preparar({ id: 'mont-' + m.id, grupo: 'Tarefa montada', nome: nome, sub: nome + ' · ' + pags.length + ' questões', paginas: pags }); }, 'big pri');
    const atualiza = () => { const pags = monta(), falta = { erros: 'Ainda não há erros registrados para montar a partir deles.', tipos: 'Ainda não há tipo de questão com erros.', numeros: 'Ainda não há números com erros.' }[op.fonte];
      info.innerHTML = ''; info.append(...[el('div', 'q menor', pags.length ? `Vão ser ${pags.length} questões` : (falta && op.fonte !== 'temas' ? falta : 'Escolha pelo menos um tema.')), op.fonte === 'tipos' && tiposPior.length ? el('div', 'leg', 'Tipos que mais erra: ' + tiposPior.map(esc).join(' · ')) : null, op.fonte === 'numeros' && numsPior.length ? el('div', 'leg', 'Números que mais erra: ' + numsPior.join(', ')) : null].filter(Boolean));
      comeca.disabled = !pags.length; };
    const grupo = (titulo, ops, k, ext) => { const g = el('div', 'opcao'), seg = el('div', 'seg' + (ops.some(o => String(o[1]).length > 14) ? ' seg-grade' : '')); g.append(el('h3', '', titulo), seg); const d = () => { seg.innerHTML = ''; ops.forEach(([v, l]) => seg.appendChild(btn(l, () => { op[k] = v; d(); atualiza(); }, op[k] === v ? 'on' : ''))); }; d(); return g; };
    const temas = el('div', 'opcao'); temas.appendChild(el('h3', '', 'De quais tarefas?'));
    const lt = el('div', 'checks'); const dtem = () => { lt.innerHTML = ''; m.tarefas.forEach(t => { const on = op.ids.includes(t.id), b = btn(`<span class="ck${on ? ' on' : ''}" aria-hidden="true"></span><span>${esc(t.grupo)}${t.nome === 'Atividade completa' ? '' : ' · ' + esc(t.nome)}</span>`, () => { op.ids = on ? op.ids.filter(x => x !== t.id) : op.ids.concat(t.id); dtem(); atualiza(); }, 'chk' + (on ? ' on' : '')); lt.appendChild(b); }); };
    dtem(); temas.append(lt, el('div', 'sel-todos', ''));
    temas.lastChild.append(btn('Marcar todas', () => { op.ids = m.tarefas.map(t => t.id); dtem(); atualiza(); }, 'sm'), btn('Limpar', () => { op.ids = []; dtem(); atualiza(); }, 'sm'));
    corpo.append(el('h1', '', '🧩 Montar tarefa'), el('div', 'sobre', 'Junta questões das tarefas que você escolher, ou só do que ele mais erra.'),
      grupo('Quantas questões?', [[10, '10'], [15, '15'], [20, '20'], [30, '30']], 'n'),
      grupo('Como escolher?', [['temas', '🎲 Das tarefas'], ['erros', '❌ O que mais erra'], ['tipos', '📊 Tipos que mais erra'], ['numeros', '🔢 Números que mais erra']], 'fonte'),
      temas, info, comeca, btn('← Voltar', () => materia(m), 'big'));
    const sc = el('div', 'scroll'); sc.appendChild(corpo); tela(sc); atualiza();
  }
  /* sugerir atividade: texto + PDF, imagens e vídeos (guardados no armazenamento privado aulas-anexos) */
  const tamTxt = n => n > 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
  const ehOk = f => /^(application\/pdf|image\/|video\/)/.test(f.type) || /\.(pdf|jpe?g|png|webp|gif|heic|mp4|mov|webm)$/i.test(f.name);
  const MAX_ANEXO = 50 * 1048576;
  function abreSugAtividade(m) {
    if (!user || !membro || sugAberta) return;
    sugAberta = true; pausado = true; sugBtn.hidden = true;
    const fundo = el('div', 'sug-fundo'), f = el('form', 'panel sug'), arqs = [];
    const tx = el('textarea', 'input'); tx.rows = 5; tx.maxLength = 3000; tx.placeholder = 'Que atividade você imagina? Conte do seu jeito (assunto, número de questões, o que ele precisa treinar...).';
    const inp = el('input'); inp.type = 'file'; inp.multiple = true; inp.accept = 'application/pdf,image/*,video/*'; inp.hidden = true;
    const lista = el('div', 'anexos'), m1 = el('div', 'leg msg'), enviar = btn('Enviar sugestão', null, 'pri'); enviar.type = 'submit';
    const desenha = () => { lista.innerHTML = ''; arqs.forEach((a, i) => { const l = el('div', 'anexo', `<span>${/^video/.test(a.type) ? '🎬' : /^image/.test(a.type) ? '🖼' : '📄'}</span><b>${esc(a.name)}</b><small>${tamTxt(a.size)}</small>`); l.appendChild(btn('✕', () => { arqs.splice(i, 1); desenha(); }, 'icon sm', 'Tirar este arquivo')); lista.appendChild(l); }); };
    inp.onchange = () => { const ruins = []; [...inp.files].forEach(a => { if (!ehOk(a)) ruins.push(a.name + ' (só PDF, imagem ou vídeo)'); else if (a.size > MAX_ANEXO) ruins.push(a.name + ' (passa de 50 MB)'); else arqs.push(a); }); inp.value = ''; m1.textContent = ruins.length ? 'Não entraram: ' + ruins.join('; ') : ''; desenha(); };
    const fecha = () => { fundo.remove(); removeEventListener('keydown', tEsc, true); sugAberta = false; pausado = false; mostraSug(); };
    const tEsc = e => { if (e.key === 'Escape') { e.stopPropagation(); fecha(); } };
    addEventListener('keydown', tEsc, true);
    f.append(el('h2', '', '💡 Sugerir atividade'), el('div', 'leg', `Matéria: ${esc(m.nome)}. A ideia fica guardada para o Tulio ver e transformar em atividade.`), tx,
      btn('📎 Anexar PDF, imagem ou vídeo', () => inp.click(), '', 'Escolher arquivos (até 50 MB cada)'), inp, lista, m1,
      (() => { const l = el('div', 'linha'); l.append(btn('Cancelar', fecha, ''), enviar); return l; })());
    f.onsubmit = async ev => {
      ev.preventDefault(); const texto = tx.value.trim();
      if (!texto && !arqs.length) { m1.textContent = 'Escreva a ideia ou anexe um arquivo.'; return tx.focus(); }
      enviar.disabled = true; const anexos = [];
      for (let i = 0; i < arqs.length; i++) {
        const a = arqs[i]; m1.textContent = `Enviando arquivo ${i + 1} de ${arqs.length}...`;
        const path = `${user.id}/${Date.now()}-${i}-${a.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w.\-]+/g, '_')}`;
        const up = await sb.storage.from('aulas-anexos').upload(path, a, { contentType: a.type || undefined });
        if (up.error) { m1.textContent = `Não consegui enviar "${a.name}": ${up.error.message}`; enviar.disabled = false; return; }
        anexos.push({ path, nome: a.name, tipo: a.type, tam: a.size });
      }
      m1.textContent = 'Guardando...';
      const r = await sb.from('aulas_sugestoes').insert({ user_id: user.id, autor: nomeUser(), texto: texto || '(só anexos)', contexto: { tela: 'Sugerir atividade', tarefa: m.nome }, status: 'publicada', tipo: 'atividade', anexos });
      if (r.error) { m1.textContent = 'Não consegui enviar: ' + r.error.message; enviar.disabled = false; return; }
      m1.textContent = '✓ Enviada! O Tulio vai ver.'; setTimeout(fecha, 1500);
    };
    fundo.appendChild(f); document.body.appendChild(fundo); tx.focus();
  }
  addEventListener('keydown', e => { if (e.ctrlKey && e.altKey && !e.metaKey && e.code === 'KeyG') { e.preventDefault(); abreSugestao(); } });

  /* dica flutuante: mouse em [data-dica] (gráficos) e toque em qualquer dica no celular */
  const dica = el('div', 'dica'); document.body.appendChild(dica); let dicaT = null;
  const mostraDica = (alvoD, txt) => { dica.textContent = txt; dica.style.left = '0px'; dica.style.top = '0px'; dica.classList.add('on'); const r = alvoD.getBoundingClientRect(), w = dica.offsetWidth; dica.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px'; const baixo = alvoD.closest && alvoD.closest('.sinal-w'); dica.style.top = (baixo || r.top - dica.offsetHeight - 8 < 8 ? r.bottom + 8 : r.top - dica.offsetHeight - 8) + 'px'; };
  document.addEventListener('pointerover', e => { if (e.pointerType === 'touch') return; const a = e.target.closest && e.target.closest('[data-dica]'); if (a) mostraDica(a, a.dataset.dica); else dica.classList.remove('on'); });
  /* aviso curto (celular): mostra a dica perto do botão por alguns segundos */
  function avisa(alvoD, txt, ms, forte) { clearTimeout(dicaT); dica.classList.toggle('forte', !!forte); mostraDica(alvoD, txt); dicaT = setTimeout(() => dica.classList.remove('on'), ms || 2500); }
  /* toque: gráficos, dicas da área do adulto e todo botão só com ícone (sem palavra escrita) mostram o que fazem */
  const soIcone = b => b.matches('button,[role=button],.btn') && !/[A-Za-zÀ-ÿ]{2}/.test(b.textContent);
  document.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') return; const a = e.target.closest && (e.target.closest('[data-dica],body.adt [data-tip]') || [e.target.closest('[data-tip]')].find(b => b && b.dataset.tip && soIcone(b))); if (!a) { if (!dica.classList.contains('forte')) { clearTimeout(dicaT); dica.classList.remove('on'); } return; } avisa(a, a.dataset.dica || a.dataset.tip, 2500); });
  addEventListener('scroll', () => dica.classList.remove('on'), true);
  addEventListener('pagehide', persist);
  if (!sb) { usar(null); inicio(); } // sem internet: funciona só no aparelho
  else {
    sb.auth.getSession().then(r => { const u = r.data.session && r.data.session.user; if (u) abre(u); else entrar(); }, () => { usar(null); inicio(); });
    app.innerHTML = '<div class="q menor" style="text-align:center;margin-top:40vh">Carregando...</div>';
  }
})();
