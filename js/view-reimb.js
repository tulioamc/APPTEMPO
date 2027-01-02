/* =====================================================================
   REEMBOLSOS (v2.01)
   Tabela separada dos custos fixos. Uma tabela por mês: no dia 1 o mês
   seguinte é criado sozinho, repetindo as linhas do mês anterior com
   Pagamento "a Pagar", Reembolso "Requisitar", Requerimento "a Fazer" e
   data no dia 10. Datas automáticas: Pago em, Req em e Reembolsado em. "Não se aplica" se repete. O valor vira sugestão cinza, sem contar.
   ===================================================================== */

const RB_MONTHS = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const rbLabel = (ym) => { const [y, m] = ym.split('-').map(Number); return `${RB_MONTHS[m - 1]} de ${y}`; };
const rbAddMonth = (ym, n) => { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return ymd(d).slice(0, 7); };
const rbStatusId = (kind, name) => statuses(kind).find(s => s.name === name)?.id || null;
const rbRows = (ym) => db.all('tempo_reimb_rows').filter(r => r.month === ym).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
const rbMonths = () => [...new Set(db.all('tempo_reimb_rows').map(r => r.month))].sort().reverse();
const rbName = (kind, id) => db.get('tempo_status_options', id)?.name || '';

/* Reembolso em aberto tem dois passos: "Requisitar" (ainda depende de você pedir) e "a Pagar" (já pedido, depende do plano).
   Quem manda é o Requerimento: "a Fazer" ou "Falta Nota" = Requisitar; qualquer outro = a Pagar. Feito!, Negado, Parcial e Não se aplica ficam como estão.
   V3.05.90: "a Pagar (refeito)" = o plano pagou só uma parte e o pedido já foi refeito; falta o resto. Conta como Parcial no vínculo do Pix, mas sai de "Negado / refazer". */
const RB_REFEITO = 'a Pagar (refeito)';
const rbRefazer = (reqId) => /^Refazer/.test(rbName('reimb_req', reqId));
const rbReqPendente = (reqId) => ['', 'a Fazer', 'Falta Nota'].includes(rbName('reimb_req', reqId)) || rbRefazer(reqId);
/* V3.05.86: pedido negado vira "Refazer"; negado de novo, "Refazer (pela 2ª vez)", e assim por diante. Os nomes com número nascem quando precisam. */
const rbVez = (nome) => Number((String(nome).match(/(\d+)ª vez/) || [])[1]) || 1;
function rbReqOpcao(nome, cor) {
  return rbStatusId('reimb_req', nome) || db.insert('tempo_status_options', { kind: 'reimb_req', name: nome, color: cor, category: 'open', order: statuses('reimb_req').length }, true).id;
}
/* Requerimento depois de um "Negado": Feito -> Refazer; Refeito -> Refazer (pela 2ª vez). O resto fica como está. */
function rbReqNegado(reqId) {
  const nome = rbName('reimb_req', reqId);
  if (nome === 'Feito') return rbReqOpcao('Refazer', 'red');
  if (/^Refeito/.test(nome)) return rbReqOpcao(`Refazer (pela ${rbVez(nome) + 1}ª vez)`, 'red');
  return reqId;
}
/* Refazer que já foi pedido de novo: guarda em qual vez está. */
function rbReqRefeito(reqId) {
  const n = rbVez(rbName('reimb_req', reqId));
  return rbReqOpcao(n > 1 ? `Refeito (${n}ª vez)` : 'Refeito (Negado)', 'purple');
}
const rbRefundAberto = (refundId) => ['Requisitar', 'a Pagar'].includes(rbName('reimb_refund', refundId));
const rbRefundPara = (refundId, reqId) => (rbRefundAberto(refundId) ? rbStatusId('reimb_refund', rbReqPendente(reqId) ? 'Requisitar' : 'a Pagar') || refundId : refundId);
/* A linha já recebeu só uma parte do plano? */
const rbRecebeuParte = (r) => ['Parcial (Errado)', RB_REFEITO].includes(rbName('reimb_refund', r.refund_id)) || Number((db.setting('rbParcial', {}) || {})[r.id]) > 0;
/* Mudou o Requerimento: o Reembolso acompanha, e "Feito" ganha a data de hoje. */
function rbMudaReq(r, v) {
  const nome = rbName('reimb_req', v), feito = nome === 'Feito';
  // estava em "Refazer" e foi pedido de novo: conta a vez, a data passa a ser a de hoje e o Reembolso volta a esperar o plano
  if (rbRefazer(r.req_id) && (feito || /^Refeito/.test(nome))) {
    const id = rbVez(rbName('reimb_req', r.req_id)) === 1 && !feito ? v : rbReqRefeito(r.req_id);
    return { req_id: id, req_on: ymd(new Date()), refund_id: ['Negado', 'Parcial (Errado)'].includes(rbName('reimb_refund', r.refund_id)) ? rbStatusId('reimb_refund', rbRecebeuParte(r) ? RB_REFEITO : 'a Pagar') : rbRefundPara(r.refund_id, id) };
  }
  // pagaram só uma parte e você pediu de novo
  if (/^Refeito/.test(nome) && rbName('reimb_refund', r.refund_id) === 'Parcial (Errado)') return { req_id: v, req_on: ymd(new Date()), refund_id: rbStatusId('reimb_refund', RB_REFEITO) || r.refund_id };
  return { req_id: v, refund_id: rbRefundPara(r.refund_id, v), ...(feito && !r.req_on ? { req_on: ymd(new Date()) } : {}) };
}
/* Mudou o Reembolso na mão: "a Pagar" quer dizer que o pedido já foi feito; "Requisitar", que ainda falta pedir. */
function rbMudaRefund(r, v) {
  const nome = rbName('reimb_refund', v), pend = rbReqPendente(r.req_id);
  if (nome === 'Negado') return { refund_id: v, req_id: rbReqNegado(r.req_id), ...rbNotaUpd(r, 'Negado') };
  if (nome === 'a Pagar' && pend) return { ...rbMudaReq(r, rbStatusId('reimb_req', 'Feito')), refund_id: v };
  if (nome === RB_REFEITO && !/^Refeito/.test(rbName('reimb_req', r.req_id))) return { refund_id: v, req_id: rbRefazer(r.req_id) ? rbReqRefeito(r.req_id) : rbStatusId('reimb_req', 'Refeito (Pagaram menos)'), req_on: ymd(new Date()) };
  if (nome === 'Requisitar' && !pend) return { refund_id: v, req_id: rbStatusId('reimb_req', 'a Fazer') };
  if (nome === 'Parcial (Errado)') return { refund_id: v, ...rbNotaUpd(r, 'Feito parcial') };
  const pago = r.refunded_on || ymd(new Date());
  return { refund_id: v, ...(nome === 'Feito!' ? { ...(r.refunded_on ? {} : { refunded_on: pago }), ...rbNotaUpd(r, 'Feito', pago, 'Reembolsado') } : {}) };
}
ACTIONS['rb-totais'] = () => { db.setSetting('rbTotais', !db.setting('rbTotais', false)); render(); };
/* Na abertura e de hora em hora: acerta as linhas em aberto que não acompanharam o Requerimento. */
function rbAcertaRefund() {
  let n = 0;
  db.all('tempo_reimb_rows').forEach(r => {
    const st = rbName('reimb_refund', r.refund_id), id = rbRefundPara(r.refund_id, r.req_id);
    const req = st === 'Negado' ? rbReqNegado(r.req_id) : st === 'Feito!' && rbRefazer(r.req_id) ? rbReqRefeito(r.req_id) : r.req_id;
    if (id !== r.refund_id || req !== r.req_id) { db.update('tempo_reimb_rows', r.id, { refund_id: id, req_id: req }, true); n++; }
  });
  if (n) db.emit();
  return n;
}

/* ANOTAÇÃO NO PADRÃO DO TULIO (28/12, V3.05.94). Em cima, uma linha por pedido ao plano; embaixo, o histórico por data:
     SR 0000000001 (Pedido 01) - Req em 16/11 (Feito parcial)
     SR 0000000002 (Pedido 02) - Req em 28/12

     16/11 - Pedido 01
     xx/12 - Pedido 01 - Negado (PDF)
     28/12 - Pedido 02 (1º pedido em 16/11)
   Um pedido só que deu certo fica só "SR 0000000001". "(PDF)" abre o arquivo da linha que tem a SR daquele pedido no nome. "xx" = dia que não se sabe.
   Anotação sem esse formato (antiga ou escrita à mão) continua como está; o que o app acrescenta entra depois dela. */
const RB_PED = /^SR (\d{10})(?: \(Pedido (\d+)\)(?: - Req em (\S+))?(?: \((.+)\))?)?$/;
const rbNN = (n) => String(n).padStart(2, '0');
const rbDM = (iso) => { const m = String(iso || '').match(/^\d{4}-(\d{2})-(\d{2})/); return m ? `${m[2]}/${m[1]}` : ''; };
const rbNotaPeds = (linhas) => linhas.map(l => l.trim().match(RB_PED)).filter(Boolean).map((m, i) => ({ linha: m[0], sr: m[1], n: Number(m[2]) || i + 1, dia: m[3] || '', sit: m[4] || '' }));
const rbNotaMonta = (peds, hist) => [peds.join('\n'), hist.join('\n').trim()].filter(Boolean).join('\n\n');
/* Texto para ler e editar. Se uma versão antiga do app juntou tudo com " · ", volta para os dois blocos. */
function rbNotaTexto(nota) {
  const t = String(nota || '').trim(), partes = t.split(/\s+·\s+|\s*\n+\s*/).filter(Boolean);
  if (!/\s·\s/.test(t)) return t;
  if (!partes.some(l => RB_PED.test(l))) return partes.join('\n\n');
  return rbNotaMonta(partes.filter(l => RB_PED.test(l)), partes.filter(l => !RB_PED.test(l)));
}
/* Entrou um pedido (protocolo do WhatsApp). O mesmo número não entra duas vezes. */
function rbNotaPedido(nota, { sr, dia, protocolo }) {
  const linhas = rbNotaTexto(nota).split('\n').map(l => l.trim()).filter(l => l !== `SR ${sr}`), peds = rbNotaPeds(linhas), prot = protocolo ? ` - Protocolo ${protocolo}` : '', dm = rbDM(dia);
  const ja = peds.find(p => p.sr === String(sr));
  if (ja) return prot && !linhas.some(l => l.includes(protocolo)) ? linhas.map(l => (new RegExp(`^\\S+ - Pedido ${rbNN(ja.n)}( \\(1º pedido em \\S+\\))?$`).test(l) ? l + prot : l)).join('\n') : rbNotaTexto(nota);
  // versão antiga deste mesmo número, escrita solta: sai, e entra a linha no padrão
  const hist = linhas.filter(l => !RB_PED.test(l)).filter(l => peds.length || (l && !l.includes(String(sr)) && !/^Protocolo \d|^Pedido \d|em análise|solicitada em/i.test(l)));
  const n = peds.reduce((m, p) => Math.max(m, p.n), 0) + 1, so = peds.length === 1 && !/\(Pedido/.test(peds[0].linha);
  const cab = so ? [`SR ${peds[0].sr} (Pedido 01)`] : peds.map(p => p.linha), um = peds.find(p => p.n === 1);
  return rbNotaMonta([...cab, `SR ${sr} (Pedido ${rbNN(n)})${dm ? ` - Req em ${dm}` : ''}`],
    [...hist, `${dm || 'xx/xx'} - Pedido ${rbNN(n)}${n > 1 && um?.dia ? ` (1º pedido em ${um.dia})` : ''}${prot}`]);
}
/* O último pedido ganhou resposta: "Feito", "Feito parcial" ou "Negado". Com dia, entra também no histórico. */
function rbNotaResposta(nota, sit, dia, texto) {
  const linhas = rbNotaTexto(nota).split('\n').map(l => l.trim()), peds = rbNotaPeds(linhas), dm = rbDM(dia);
  if (!peds.length) return texto && String(nota || '').trim() ? `${rbNotaTexto(nota)}\n\n${dm} - ${texto}` : (nota || '');
  const hist = linhas.filter(l => !RB_PED.test(l)), p = peds[peds.length - 1];
  if (sit === 'Feito' && peds.length === 1 && !p.sit) return rbNotaMonta([`SR ${p.sr}`], hist.filter(l => l && !/^\S+ - Pedido 01( - (Protocolo \d+|Pgto previsto para \d\d\/\d\d))?$/.test(l)));
  const cab = peds.map(x => (x === p ? `SR ${x.sr} (Pedido ${rbNN(x.n)})${x.dia ? ` - Req em ${x.dia}` : ''} (${sit})` : x.linha));
  const novo = dm && texto ? `${dm} - Pedido ${rbNN(p.n)} - ${texto}` : '';
  return rbNotaMonta(cab, [...hist, ...(novo && !hist.includes(novo) ? [novo] : [])]);
}
/* Para mudanças de status: só mexe na anotação quando ela já está no padrão. */
const rbNotaUpd = (r, sit, dia, texto) => { const t = rbNotaTexto(r.note); if (!rbNotaPeds(t.split('\n')).length) return {}; const n = rbNotaResposta(r.note, sit, dia, texto); return n === r.note ? {} : { note: n }; };
/* Anotação em HTML, com cada "(PDF)" abrindo a negativa daquele pedido. */
function rbNotaHTML(r) {
  const linhas = rbNotaTexto(r.note).split('\n'), peds = rbNotaPeds(linhas), fs = Array.isArray(r.files) ? r.files : [];
  return linhas.map(l => {
    const n = Number((l.match(/Pedido (\d+)/) || [])[1]), sr = (peds.find(p => p.n === n) || {}).sr, f = sr && fs.find(x => x.tipo === 'negativa' && String(x.path).split('/').pop().includes(sr));
    return f ? esc(l).replace(/\((?:link pr[oa] )?PDF\)/i, () => `<button type="button" class="tag c-blue rb-file rb-nota-pdf" data-act="file-open" data-path="${esc(f.path)}">${icon('doc', 'ico')}PDF</button>`) : esc(l);
  }).join('\n');
}

/* Garante que os status de reembolso existam (dados antigos). */
const RB_REQ_NOMES = { 'Refeito - Pagaram Menos na primeira': 'Refeito (Pagaram menos)', 'Refeito (Negado da primeira vez)': 'Refeito (Negado)' };
/* V3.05.91: nomes mais curtos. Troca o nome no lugar; se um app ainda aberto na versão antiga recriar o velho, junta as linhas no novo e apaga o repetido. */
function rbRenomeiaReq() {
  db.all('tempo_status_options').filter(s => s.kind === 'reimb_req' && RB_REQ_NOMES[s.name]).forEach(s => {
    const novo = rbStatusId('reimb_req', RB_REQ_NOMES[s.name]);
    if (!novo) return db.update('tempo_status_options', s.id, { name: RB_REQ_NOMES[s.name] }, true);
    db.all('tempo_reimb_rows').filter(r => r.req_id === s.id).forEach(r => db.update('tempo_reimb_rows', r.id, { req_id: novo }, true));
    db.remove('tempo_status_options', s.id, true);
  });
}
function ensureStatusKinds() {
  rbRenomeiaReq();
  Object.entries(DEFAULT_STATUS).forEach(([kind, list]) => list.forEach(([name, color, category], i) => {
    if (!db.all('tempo_status_options').some(s => s.kind === kind && s.name === name)) db.insert('tempo_status_options', { kind, name, color, category, order: i }, true);
  }));
}

/* Mês aberto por qualquer caminho (virada do mês, nota que chegou, botão) já nasce com as terapeutas do mês anterior, sempre,
   mas zeradas: sem links, sem notas e com os status de volta ao início. Só acrescenta quem ainda não está no mês. */
const rbNomeKey = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
function rbSeedMonth(target) {
  const src = rbMonths().find(m => m < target); if (!src) return 0;
  const tem = new Set(rbRows(target).map(r => rbNomeKey(r.name)));
  let ordem = rbRows(target).reduce((t, r) => Math.max(t, (r.order ?? 0) + 1), 0), n = 0;
  rbRows(src).forEach(r => {
    if (tem.has(rbNomeKey(r.name))) return;
    // "Não se aplica" se repete no mês novo; o resto volta ao status inicial.
    const na = (kind, id) => rbName(kind, id) === 'Não se aplica';
    db.insert('tempo_reimb_rows', {
      month: target, name: r.name, note: '', order: ordem++,
      // valor do mês anterior vira só sugestão (cinza), não entra nos totais
      amount: null, suggested_amount: r.amount ?? r.suggested_amount ?? null,
      date: `${target}-10`, pay_id: rbStatusId('reimb_pay', 'a Pagar'),
      refund_id: na('reimb_refund', r.refund_id) ? r.refund_id : rbStatusId('reimb_refund', 'Requisitar'),
      req_id: na('reimb_req', r.req_id) ? r.req_id : rbStatusId('reimb_req', 'a Fazer')
    }, true);
    n++;
  });
  if (n) db.emit();
  return n;
}
/* Cria a tabela do próximo mês a partir do último existente. */
function rbCreateNextMonth() {
  const months = rbMonths(); if (!months.length) return null;
  const target = rbAddMonth(months[0], 1);
  if (db.all('tempo_reimb_rows').some(r => r.month === target)) return null;
  rbSeedMonth(target);
  return target;
}
/* Chamado ao abrir o app e de tempos em tempos: cria os meses que faltam até o atual. */
function ensureMonthSheets() {
  try { if (typeof rendLembrete === 'function') rendLembrete(); } catch (e) { /* lembrete extra */ }
  // uma vez: linha com "Reembolsado em" preenchido mas Reembolso ainda em aberto passa para "Feito!"
  if (!db.setting('rbRefundSync1', false)) {
    const feito = rbStatusId('reimb_refund', 'Feito!');
    if (feito) { db.all('tempo_reimb_rows').filter(r => r.refunded_on && rbRefundAberto(r.refund_id)).forEach(r => db.update('tempo_reimb_rows', r.id, { refund_id: feito }, true)); db.setSetting('rbRefundSync1', true); }
  }
  rbAcertaRefund();
  const months = rbMonths(); if (!months.length) return;
  const now = ymd(new Date()).slice(0, 7); let guard = 0;
  // uma vez por mês: o mês atual ganha as terapeutas do mês anterior que ainda faltarem (ex.: mês aberto por uma nota)
  if (!db.setting('rbSeed_' + now, false) && months.includes(now)) { rbSeedMonth(now); db.setSetting('rbSeed_' + now, true); }
  while (months[0] < now && guard++ < 24) { const t = rbCreateNextMonth(); if (!t) break; months.unshift(t); }
}

ACTIONS['rb-new-month'] = () => { const t = rbCreateNextMonth(); if (!t) return toast('Não há mês anterior para copiar ou o mês já existe.'); S.rbMonth = t; toast(`Tabela de ${rbLabel(t)} criada`); render(); };
ACTIONS['rb-filter'] = (el) => { S.rbFilter = el.dataset.f; render(); };
ACTIONS['rb-month'] = (el) => { const m = rbMonths(); const cur = S.rbMonth || m[0]; S.rbMonth = rbAddMonth(cur, Number(el.dataset.d)); render(); };
ACTIONS['rb-add'] = (el) => {
  const ym = el.dataset.m || rbMonths()[0]; const order = rbRows(ym).length;
  db.insert('tempo_reimb_rows', { month: ym, name: '', note: '', amount: null, order, date: `${ym}-10`, pay_id: rbStatusId('reimb_pay', 'a Pagar'), refund_id: rbStatusId('reimb_refund', 'Requisitar'), req_id: rbStatusId('reimb_req', 'a Fazer') });
};
ACTIONS['rb-reler'] = () => { try { window.webkit.messageHandlers.tempo.postMessage({ type: 'notasReler' }); toast('Relendo notas e comprovantes dos últimos 3 meses…'); } catch (e) { toast('Só no app do Mac.'); } };
/* Versão resumida da tabela (sem as datas). Sem escolha salva, começa ligada no celular. */
const rbResumoOn = () => { const v = db.setting('rbResumo', null); return v === null ? window.innerWidth <= 860 : !!v; };
ACTIONS['rb-resumo'] = () => { db.setSetting('rbResumo', !rbResumoOn()); render(); };
ACTIONS['rb-del'] = (el) => { db.remove('tempo_reimb_rows', el.dataset.id); };
CHANGES['rb-field'] = (el) => {
  const k = el.dataset.k; let v = el.dataset.money !== undefined ? moneyVal(el) : el.value;
  if (k === 'name' || k === 'note') v = (v || '').trim();
  if (k === 'date') { const iso = parseDataBR(v); if (!iso && String(v).trim()) { toast('Use a data dd/mm/aaaa.'); return render(); } v = iso || null; }
  db.update('tempo_reimb_rows', el.dataset.id, { [k]: v });
};

/* auxiliares de data/valor (também usados na importação de Despesas) */
const rbISO = (br) => { const m = (br || '').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : null; };
const rbMoney = (s) => { const t = (s || '').replace(/[R$\s ]/g, ''); if (!t) return null; const n = Number(t.replace(/\./g, '').replace(',', '.')); return isNaN(n) ? null : n; };

const rbSum = (rows) => rows.reduce((t, r) => t + (Number(r.amount) || 0), 0);
const rbN = (rows) => `${rows.length} linha${rows.length === 1 ? '' : 's'}`;

/* Quanto tempo o plano está levando: dias desde o pagamento (ou a data da linha) de cada reembolso que você espera. */
function rbEsperaDias(r) { const d = String(r.paid_on || r.date || '').slice(0, 10); if (!d) return null; const t = new Date(d + 'T12:00:00').getTime(); return isNaN(t) ? null : Math.max(0, Math.floor((Date.now() - t) / 864e5)); }
function rbEsperaTxt(rs) {
  const ds = rs.map(r => ({ r, d: rbEsperaDias(r) })).filter(x => x.d !== null).sort((a, b) => b.d - a.d);
  if (!ds.length) return '';
  const tip = 'Esperando o reembolso do plano\n' + ds.slice(0, 12).map(x => `${x.r.name || 'sem nome'} (${x.r.month}): há ${x.d} dias`).join('\n') + (ds.length > 12 ? `\n+ ${ds.length - 12}` : '');
  return ` · <span class="rb-espera" data-tip="${esc(tip)}">o mais antigo espera há ${ds[0].d} dias</span>`;
}
/* Mês que já passou e está resolvido: tudo pago por você e tudo reembolsado (ou "Não se aplica"). Linha sem valor não conta. */
function rbMesOk(ym) {
  if (ym >= ymd(new Date()).slice(0, 7)) return false;
  const rs = rbRows(ym).filter(r => Number(r.amount) > 0);
  return !!rs.length && rs.every(r => rbName('reimb_pay', r.pay_id) === 'Pago' && ('Feito!' === rbName('reimb_refund', r.refund_id) || rbName('reimb_refund', r.refund_id) === 'Não se aplica' || rbName('reimb_req', r.req_id) === 'Não se aplica'));
}
/* Mês que ainda não começou nasce fechado e abre sozinho quando chega; mês antigo resolvido também nasce fechado, com "Tudo ok". O que você abrir ou fechar vale até recarregar; com filtro, tudo aberto. */
const RB_MES_ABERTO = {};
const rbMesAberto = (ym, filtro) => (filtro !== 'all' || (RB_MES_ABERTO[ym] ?? (S.rbMonth === ym || (ym <= ymd(new Date()).slice(0, 7) && !rbMesOk(ym)))));
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('toggle', (e) => {
  const d = e.target; if (d.matches?.('details.rb-month[data-ym]') && (S.rbFilter || 'all') === 'all') RB_MES_ABERTO[d.dataset.ym] = d.open;
}, true);
VIEWS.reimb = () => {
  if (typeof exReembSync === 'function') exReembSync();
  const all = db.all('tempo_reimb_rows');
  const months = rbMonths();
  const nm = (kind, r) => rbName(kind, r[kind === 'reimb_pay' ? 'pay_id' : kind === 'reimb_refund' ? 'refund_id' : 'req_id']);
  const payOf = (r) => nm('reimb_pay', r), refOf = (r) => nm('reimb_refund', r), reqOf = (r) => nm('reimb_req', r);
  const amt = (r) => Number(r.amount) || 0;

  /* Resumo geral */
  const isNA = (r) => reqOf(r) === 'Não se aplica' || refOf(r) === 'Não se aplica';
  const paid = all.filter(r => payOf(r) === 'Pago' && !isNA(r));
  const refunded = all.filter(r => refOf(r) === 'Feito!');
  const net = rbSum(paid) - rbSum(refunded);
    const notRequested = all.filter(r => ['a Fazer', 'Falta Nota'].includes(reqOf(r)) && amt(r) > 0);
  const refused = all.filter(r => ['Negado', 'Parcial (Errado)'].includes(refOf(r)));
  const toPayThird = all.filter(r => payOf(r) === 'a Pagar' && amt(r) > 0);
  const li = (txt) => `<li>${txt}</li>`;
  const money = (v) => fmtMoney0(v);

  /* Filtros de pendência (clicáveis): filtram as linhas das tabelas */
  const now = ymd(new Date()).slice(0, 7);
  /* Três etapas, cada linha em uma só: pagar -> requerer -> receber (depois do Feito!/Negado, sai da lista) */
  /* "Refeito…" conta como requerido; "Não se aplica" (requerimento ou reembolso) só passa pela etapa de pagar */
  const etapa = (r) => {
    if (amt(r) <= 0) return null;
    if (payOf(r) !== 'Pago') return 'pagar';
    if (isNA(r)) return null;
    if (['a Fazer', 'Falta Nota'].includes(reqOf(r))) return 'requerer';
    if (!['Feito!', 'Negado'].includes(refOf(r))) return 'receber';
    return null;
  };
  const FILTERS = {
    all: { label: 'Tudo', test: () => true },
    pagar: { label: 'Falta você pagar', test: r => etapa(r) === 'pagar' },
    requer: { label: 'Falta você requerer', test: r => etapa(r) === 'requerer' },
    receber: { label: 'Falta você receber', test: r => etapa(r) === 'receber' },
    refazer: { label: 'Negado / refazer', test: r => ['Negado', 'Parcial (Errado)'].includes(refOf(r)) }
  };
  const f = FILTERS[S.rbFilter] ? S.rbFilter : 'all'; S.rbFilter = f;
  const countOf = (k) => { const rs = all.filter(FILTERS[k].test); return `${rbN(rs)} · ${money(rbSum(rs))}`; };

  /* Média mensal dos últimos 6 meses fechados (o mês atual ainda não conta) */
  const closed = months.filter(m => m < now).slice(0, 6);
  const monthPaid = (m) => rbSum(rbRows(m).filter(r => payOf(r) === 'Pago'));
  const monthRef = (m) => rbSum(rbRows(m).filter(r => refOf(r) === 'Feito!'));
  const avgPaid = closed.length ? closed.reduce((t, m) => t + monthPaid(m), 0) / closed.length : 0;
  const avgNet = closed.length ? closed.reduce((t, m) => t + monthPaid(m) - monthRef(m), 0) / closed.length : 0;

  const totAb = !!db.setting('rbTotais', false);   // V3.05.119 (Tulio): totais escondidos num chevron
  const summary = all.length ? `
    <div class="rb-top">
      <div class="rb-etapas">
        ${[['pagar', 'Falta você pagar'], ['requer', 'Falta você requerer'], ['receber', 'Falta você receber']].map(([k, lab]) => { const rs = all.filter(FILTERS[k].test); return `<button class="card rb-etapa ${f === k ? 'on' : ''}" data-act="rb-filter" data-f="${k}"><span class="k">${lab}</span><b class="v">${money(rbSum(rs))}</b><span class="small muted">${rbN(rs)}${k === 'receber' ? rbEsperaTxt(rs) : ''}</span></button>`; }).join('')}
      </div>
      <div class="card rb-avg">
        <span class="k">Média mensal · últimos ${closed.length} ${closed.length === 1 ? 'mês fechado' : 'meses fechados'}</span>
        <b class="v">${money(avgPaid)}</b>
        <span class="small muted">pago por você · custo líquido ${money(avgNet)}/mês</span>
      </div>
    </div>
    <div class="rb-totais"><button type="button" class="tk-gav-rec-h" data-act="rb-totais" aria-expanded="${totAb}" data-tip="${totAb ? 'Esconder' : 'Mostrar'} o total pago, o reembolsado e o saldo"><span class="tk-gav-tg">${icon(totAb ? 'chevD' : 'chevR')}</span><b>Dados totais</b></button>
      ${totAb ? `<div class="card rb-totais-l">${[['Pago por você (total)', rbSum(paid)], ['Já reembolsado', rbSum(refunded)], ['Saldo líquido', net]].map(([n, v]) => `<div class="rb-mini"><span>${n}</span><b>${money(v)}</b></div>`).join('')}</div>` : ''}
    </div>
    <div class="seg rb-filters" role="group" aria-label="Filtrar pendências">
      ${Object.keys(FILTERS).map(k => `<button class="${f === k ? 'on' : ''}" data-act="rb-filter" data-f="${k}">${FILTERS[k].label}${k === 'all' ? '' : ` <span class="faint">${countOf(k)}</span>`}</button>`).join('')}
    </div>` : '';

  const resumo = rbResumoOn();
  const monthBlock = (ym) => {
    const all_rows = rbRows(ym); const rows = all_rows.filter(FILTERS[f].test);
    if (f !== 'all' && !rows.length) return '';
    const total = rbSum(all_rows), p = rbSum(all_rows.filter(r => payOf(r) === 'Pago')), rf = rbSum(all_rows.filter(r => refOf(r) === 'Feito!'));
    const pend = rbSum(all_rows.filter(r => payOf(r) === 'Pago' && !isNA(r) && !['Feito!', 'Negado'].includes(refOf(r))));
    return `<details class="rb-month" data-ym="${ym}"${rbMesAberto(ym, f) ? ' open' : ''}>
      <summary><span class="btn sm icon gg-tg rb-chev" aria-hidden="true">${icon('chevD')}</span><span class="rb-mt">${rbLabel(ym)}</span><span class="rb-mtot">${money(total)}</span>${rbMesOk(ym) ? tag('Tudo ok', 'green', { pill: true }) : ''}<span class="small muted">pago ${money(p)} · reembolsado ${money(rf)} · pendente ${money(pend)}</span></summary>
      <div class="panel-b tight">${rows.length ? gridTable({ id: resumo ? 'reimbR' : 'reimb', group: resumo ? 'reimbR' : 'reimb', widthRows: all, cols: resumo ? rbColsResumo() : RB_COLS, rowAfter: resumo ? rbDetalhe : null, fixedW: resumo && window.innerWidth <= 860, rows, rowById: (rid) => db.get('tempo_reimb_rows', rid) }) : '<div class="faint small" style="padding:10px">Sem linhas neste mês.</div>'}</div>
      <div class="row" style="padding:8px 2px"><button class="btn sm ghost" data-act="rb-add" data-m="${ym}">${icon('plus')} Linha</button></div>
    </details>`;
  };

  const html = `${summary}${rbConfereHTML()}
    ${f !== 'all' && months.every(m => !rbRows(m).some(FILTERS[f].test)) ? '<div class="empty">' + icon('check') + '<b>Nada nesse filtro</b><span>Tudo resolvido por aqui.</span></div>' : ''}${months.map(monthBlock).join('') || '<div class="empty">' + icon('layers') + '<b>Nenhum reembolso cadastrado</b><span>Importe o CSV do Notion ou comece pelo botão Linha.</span></div>'}
    <p class="small faint">Reembolso "Requisitar" = falta você pedir ao plano. "a Pagar" = pedido feito, falta o plano pagar. "a Pagar (refeito)" = o plano pagou só uma parte e você já pediu o resto. Pago por você = Pagamento "Pago". Já reembolsado = Reembolso "Feito!". Saldo líquido = pago − reembolsado. Negados não entram em "ainda a reembolsar".</p>`;
  return {
    title: 'Reembolsos',
    actions: `<button class="btn sm ${resumo ? 'primary' : ''}" data-act="rb-resumo" data-tip="${resumo ? 'Mostrando a versão resumida (sem as datas). Clique para ver todas as colunas' : 'Mostrar só nome, valor, pagamento, requerimento, reembolso, links e notas (sem as datas)'}">${icon('list')} Versão resumida</button><button class="btn sm" data-act="rb-reler" data-tip="Lê de novo o WhatsApp dos últimos 3 meses e salva no iCloud as notas e comprovantes que faltarem (JPG e PDF)">${icon('undo')} Reler notas (3 meses)</button><button class="btn sm primary" data-act="rb-new-month">${icon('plus')} Novo mês</button>`,
    html
  };
};

/* colunas da tabela de reembolsos (mesmo componente da lista de Freelas) */
/* Coluna Arquivos: nota fiscal e comprovante salvos no iCloud. No app do Mac, o botão mostra o arquivo no Finder. */
const RB_ARQ_NOME = { nota: 'Nota fiscal', protocolo: 'Protocolo', contestacao: 'Contestação', ata: 'Ata', negativa: 'Negativa' };
function rbFilesCell(r, inteiro) {
  const fs = Array.isArray(r.files) ? r.files : [];
  if (!fs.length) return '<span class="faint">—</span>';
  // V3.05.85: com 3 ou mais, a coluna mostra o primeiro e "+N"; o mouse em cima abre a lista completa, clicável
  const lista = fs.length > 2 && !inteiro;
  const html = (lista ? fs.slice(0, 1) : fs).map(f => `<span class="tag c-blue rb-file" role="button" tabindex="0" data-act="file-open" data-path="${esc(f.path)}"${lista ? '' : ` data-tip="${esc(`Mostrar no Finder\n${String(f.path).split('/').pop()}`)}"`}>${icon('doc', 'ico')}${RB_ARQ_NOME[f.tipo] || 'Comprovante'}</span>`).join('');
  return lista ? `<span class="rb-arqs" data-rb-arqs="${esc(r.id)}">${html}<span class="tag c-blue rb-file rb-arq-mais" role="button" tabindex="0" data-act="rb-arqs" data-id="${esc(r.id)}" aria-haspopup="menu" aria-label="Ver os ${fs.length} arquivos">+${fs.length - 1}</span></span>` : html;
}
/* Lista flutuante dos arquivos da linha: abre com o mouse em cima (ou clique no "+N") e fica aberta enquanto o mouse estiver nela. */
let RB_ARQ_POP = null, RB_ARQ_T = null;
function rbArqsFecha() { clearTimeout(RB_ARQ_T); if (RB_ARQ_POP) { RB_ARQ_POP.remove(); RB_ARQ_POP = null; } }
function rbArqsAbre(id) {
  clearTimeout(RB_ARQ_T);
  if (RB_ARQ_POP && RB_ARQ_POP.isConnected && RB_ARQ_POP.dataset.id === id && !RB_ARQ_POP.dataset.de) return;
  rbArqsFecha();
  const r = db.get('tempo_reimb_rows', id); const el = document.querySelector(`[data-rb-arqs="${CSS.escape(id)}"]`); if (!r || !el) return;
  const m = document.createElement('div'); m.className = 'pl-mais-m rb-arq-pop';   // sem .ctxmenu: aquele menu fecha sozinho ao rolar
  m.dataset.id = id; m.setAttribute('role', 'menu');
  m.innerHTML = (r.files || []).map(f => `<button type="button" class="ctxi" role="menuitem" data-act="file-open" data-path="${esc(f.path)}">${icon('doc')}<span>${RB_ARQ_NOME[f.tipo] || 'Comprovante'}<small>${esc(String(f.path).split('/').pop())}</small></span></button>`).join('');
  document.body.appendChild(m); RB_ARQ_POP = m;
  rbArqsPosiciona();
}
/* Ao rolar, a lista acompanha a linha; some se a linha saiu da tela. */
function rbArqsPosiciona() {
  const m = RB_ARQ_POP; if (!m) return;
  const el = document.querySelector(`[data-${m.dataset.de || 'rb-arqs'}="${CSS.escape(m.dataset.id)}"]`); if (!el) return rbArqsFecha();
  const a = el.getBoundingClientRect(), h = m.offsetHeight, w = m.offsetWidth;
  if (a.bottom < 0 || a.top > innerHeight) return rbArqsFecha();
  m.style.left = `${Math.max(8, Math.min(a.left, innerWidth - w - 8))}px`;
  m.style.top = `${a.bottom + 4 + h > innerHeight - 8 ? Math.max(8, a.top - h - 4) : a.bottom + 4}px`;
}
/* A anotação inteira, com os PDFs clicáveis: mesma lista flutuante, depois de um instante com o mouse parado. */
function rbNotaAbre(id) {
  const r = db.get('tempo_reimb_rows', id); if (!r || !r.note || document.querySelector('.longpop')) return;
  rbArqsFecha();
  const m = document.createElement('div'); m.className = 'rb-arq-pop rb-nota-pop'; m.dataset.id = id; m.dataset.de = 'rb-nota';
  m.innerHTML = rbNotaHTML(r); document.body.appendChild(m); RB_ARQ_POP = m;
  rbArqsPosiciona();
}
ACTIONS['rb-arqs'] = (el) => rbArqsAbre(el.dataset.id);
if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('mouseover', (e) => {
    const alvo = e.target.closest?.('[data-rb-arqs]');
    if (alvo) return rbArqsAbre(alvo.dataset.rbArqs);
    const nota = e.target.closest?.('td')?.querySelector('[data-rb-nota]');
    if (nota) {
      clearTimeout(RB_ARQ_T); const id = nota.dataset.rbNota;
      if (!(RB_ARQ_POP?.dataset.de && RB_ARQ_POP.dataset.id === id)) RB_ARQ_T = setTimeout(() => rbNotaAbre(id), 300);
      return;
    }
    clearTimeout(RB_ARQ_T);
    if (!RB_ARQ_POP) return;
    if (!e.target.closest?.('.rb-arq-pop')) RB_ARQ_T = setTimeout(rbArqsFecha, 250);   // folga para o mouse chegar na lista
  });
  document.addEventListener('mousedown', (e) => { if (RB_ARQ_POP && !e.target.closest?.('.rb-arq-pop, [data-rb-arqs]')) rbArqsFecha(); else if (!RB_ARQ_POP) clearTimeout(RB_ARQ_T); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') rbArqsFecha(); });
  document.addEventListener('scroll', (e) => { if (RB_ARQ_POP && !RB_ARQ_POP.contains(e.target)) rbArqsPosiciona(); }, true);
}
const rbTagOf = (kind, id) => { const st = statuses(kind).find(x => x.id === id); return st ? tag(st.name, st.color, { pill: true }) : '<span class="faint">—</span>'; };
/* Previsão do reembolso: média da terapia (rbTempoMedio); sem medida ainda, 10 dias úteis (15 se for Sarah ou acima de R$ 8 mil). Cinza claro; passou do prazo, vermelho claro.
   Some quando o reembolso é pago (automático ou à mão) ou negado. Conta só fim de semana e feriados nacionais/PE. */
function rbDiasUteisDepois(iso, n) {
  const d = new Date(iso + 'T12:00:00'); let falta = n;
  while (falta > 0) {
    d.setDate(d.getDate() + 1); const dia = ymd(d);
    const fer = typeof feriadosDoAno === 'function' && feriadosDoAno(d.getFullYear()).some(f => f.data === dia);
    if (d.getDay() !== 0 && d.getDay() !== 6 && !fer) falta--;
  }
  return ymd(d);
}
/* V3.05.92 (Tulio 28/12): a previsão usa o tempo que o plano tem levado com cada terapia, do pedido ao reembolso, em dias corridos.
   Só pedidos registrados no app (de novembro de 2026 em diante) e aceitos de primeira: negado, refeito e pago a menos não contam. */
const RB_MEDE_DESDE = '2026-11-01';
const rbTerapia = (nome) => { const k = rbNomeKey(nome); return k === 'at' ? 'sarah' : k; };
const rbSomaDias = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return ymd(d); };
function rbTempoMedio(nome) {
  const k = rbTerapia(nome); if (!k) return null;
  const ds = db.all('tempo_reimb_rows').filter(r => rbTerapia(r.name) === k && r.refunded_on && String(r.req_on || '') >= RB_MEDE_DESDE && rbName('reimb_refund', r.refund_id) === 'Feito!' && rbName('reimb_req', r.req_id) === 'Feito')
    .map(r => Math.round((new Date(String(r.refunded_on).slice(0, 10) + 'T12:00:00') - new Date(String(r.req_on).slice(0, 10) + 'T12:00:00')) / 864e5)).filter(d => d > 0);
  return ds.length ? { dias: Math.round(ds.reduce((t, d) => t + d, 0) / ds.length), n: ds.length } : null;
}
function rbPrevisao(r) {
  if (!r.req_on || r.refunded_on) return null;
  const st = rbName('reimb_refund', r.refund_id);
  if (st === 'Requisitar' || st === 'Feito!' || st === 'Negado' || st === 'Não se aplica') return null;
  if (rbName('reimb_req', r.req_id) === 'Não se aplica') return null;
  const req = String(r.req_on).slice(0, 10);
  // o plano já disse o dia ("previsto para dd/mm" na anotação): vale mais que a média. Data anterior ao pedido é de um pedido antigo.
  const dito = [...String(r.note || '').matchAll(/previsto para (\d{2})\/(\d{2})/gi)].pop();
  if (dito) {
    const md = `${dito[2]}-${dito[1]}`, ano = Number(req.slice(0, 4)) + (md < '03' && req.slice(5) > '10' ? 1 : 0);
    if (`${ano}-${md}` >= req) return { data: `${ano}-${md}`, como: 'data informada pelo plano' };
  }
  const t = rbTempoMedio(r.name);
  if (t) return { data: rbDiasUteisDepois(rbSomaDias(req, t.dias - 1), 1), como: `${t.dias} dias, a média ${t.n === 1 ? 'do último pedido' : `dos ${t.n} pedidos já pagos`} desta terapia` };
  const dias = (rbTerapia(r.name) === 'sarah' || Number(r.amount) >= 8000) ? 15 : 10;
  return { data: rbDiasUteisDepois(req, dias), como: `${dias} dias úteis (ainda sem pedido pago desta terapia para medir)` };
}
/* V3.05.86 (Tulio): nas colunas de Reembolsos o ano sai com 2 dígitos (10/12/26). */
const rbDt = (s) => fmtDate(s).replace(/\/\d\d(\d\d)$/, '/$1');
function rbPrevisaoHTML(r) {
  const p = rbPrevisao(r); if (!p) return '';
  const atraso = p.data < ymd(new Date());
  return `<span class="rb-prev${atraso ? ' late' : ''}" data-tip="${esc(`Previsão: ${p.como}. Pedido em ${fmtDate(String(r.req_on).slice(0, 10))}.${atraso ? ' O prazo passou.' : ''}\nSome quando o reembolso for pago.`)}">Previsão ${rbDt(p.data)}</span>`;
}
/* Ainda não paguei: "a Fazer"/"Falta Nota" e "Requisitar" ficam apagados, porque o pedido ao plano só vem depois do pagamento. */
function rbEspera(r, id, kind) {
  if (rbName('reimb_pay', r.pay_id) === 'Pago' || !['a Fazer', 'Falta Nota', 'Requisitar'].includes(rbName(kind, id))) return '';
  return `<span class="rb-apagado" data-tip="Primeiro falta você pagar. Depois é que vem o pedido ao plano.">${rbTagOf(kind, id)}</span>`;
}
const RB_COLS = {
  name: { label: 'Despesa', ico: 'text', cls: 'name', sort: r => r.name || '', w: 230, cell: r => esc(r.name || '') || '<span class="faint">—</span>', edit: { type: 'text', get: r => r.name, set: (r, v) => db.update('tempo_reimb_rows', r.id, { name: (v || '').trim() }) } },
  date: { label: 'Pagar até', ico: 'cal', w: 120, cell: r => { if (!r.date) return '<span class="faint">—</span>'; const late = r.date < ymd(new Date()) && rbName('reimb_pay', r.pay_id) !== 'Pago'; return `<span class="${late ? 'rb-late' : ''}" data-tip="${late ? 'Atrasado' : ''}">${rbDt(r.date)}</span>`; }, sort: r => r.date || '', edit: { type: 'date', get: r => r.date, set: (r, v) => db.update('tempo_reimb_rows', r.id, { date: v || null }) } },
  pay: { label: 'Pagamento', ico: 'spin', w: 130, cell: r => rbTagOf('reimb_pay', r.pay_id), edit: { type: 'combo', kind: 'reimb_pay', get: r => r.pay_id, set: (r, v) => { const pago = rbName('reimb_pay', v) === 'Pago'; db.update('tempo_reimb_rows', r.id, { pay_id: v, ...(pago && !r.paid_on ? { paid_on: ymd(new Date()) } : {}) }); } } },
  paid: { label: 'Pago em', ico: 'cal', w: 110, cell: r => r.paid_on ? rbDt(r.paid_on) : '<span class="faint">—</span>', sort: r => r.paid_on || '', edit: { type: 'date', get: r => r.paid_on, set: (r, v) => db.update('tempo_reimb_rows', r.id, { paid_on: v || null }) } },
  req: { label: 'Requerimento', ico: 'spin', w: 170, cell: r => rbEspera(r, r.req_id, 'reimb_req') || `<span data-tip="${esc(rbName('reimb_req', r.req_id))}">${rbTagOf('reimb_req', r.req_id)}</span>`, edit: { type: 'combo', kind: 'reimb_req', get: r => r.req_id, set: (r, v) => rbConfirmaPedido(r, rbMudaReq(r, v)) } },
  req_on: { label: 'Req em', ico: 'cal', w: 110, cell: r => r.req_on ? rbDt(r.req_on) : '<span class="faint">—</span>', sort: r => r.req_on || '', edit: { type: 'date', get: r => r.req_on, set: (r, v) => db.update('tempo_reimb_rows', r.id, { req_on: v || null }) } },
  amount: { label: 'Valor', ico: 'money', money: true, w: 120, cell: r => r.amount ? fmtMoney(r.amount) : r.suggested_amount ? `<span class="faint" data-tip="Sugestão do mês anterior (não conta até você digitar)">${fmtMoney(r.suggested_amount)}</span>` : '<span class="faint">—</span>', val: r => r.amount || 0, edit: { type: 'money', get: r => r.amount, set: (r, v) => db.update('tempo_reimb_rows', r.id, { amount: v ?? null, suggested_amount: null }) } },
  refund: { label: 'Reembolso', ico: 'spin', w: 170, cell: r => rbEspera(r, r.refund_id, 'reimb_refund') || rbTagOf('reimb_refund', r.refund_id), edit: { type: 'combo', kind: 'reimb_refund', get: r => r.refund_id, set: (r, v) => rbConfirmaPedido(r, rbMudaRefund(r, v)) } },
  refunded: { label: 'Reembolsado em', ico: 'cal', w: 130, cell: r => r.refunded_on ? rbDt(r.refunded_on) : (rbPrevisaoHTML(r) || '<span class="faint">—</span>'), sort: r => r.refunded_on || '', edit: { type: 'date', get: r => r.refunded_on, set: (r, v) => { const feito = rbStatusId('reimb_refund', 'Feito!'); db.update('tempo_reimb_rows', r.id, { refunded_on: v || null, ...(v && feito && rbRefundAberto(r.refund_id) ? { refund_id: feito, ...rbNotaUpd(r, 'Feito', v, 'Reembolsado') } : {}) }); } } },
  files: { label: 'Arquivos', ico: 'doc', w: 240, cell: r => rbFilesCell(r) },
  note: { label: 'Anotação', ico: 'text', w: 240, cell: r => r.note ? `<span data-rb-nota="${esc(r.id)}">${esc(rbNotaTexto(r.note).replace(/\s*\n+\s*/g, ' · '))}</span>` : '<span class="faint">—</span>', edit: { type: 'text', largo: true, get: r => rbNotaTexto(r.note), set: (r, v) => db.update('tempo_reimb_rows', r.id, { note: (v || '').trim() }) } },
  del: { label: '', w: 44, cell: r => `<button class="icon-btn ghost" data-act="rb-del" data-id="${r.id}" data-tip="Remover linha">×</button>` }
};

/* Versão resumida: nome · valor · pagamento · requerimento · reembolso · links · notas (sem as datas).
   No celular: nome, valor e os três status pequenos e fixos; o "+" abre datas, links e anotação completos. */
const rbMoneyC = (v) => Number(v).toLocaleString('pt-BR', { minimumFractionDigits: Number(v) % 1 ? 2 : 0, maximumFractionDigits: 2 });
const RB_OPEN = new Set();
const RB_COLS_RESUMO_CEL = {
  name: { ...RB_COLS.name, label: 'Nome', ico: null, w: 64 },
  amount: { ...RB_COLS.amount, label: 'Valor', ico: null, w: 44, cell: r => r.amount ? `<span data-tip="${esc(fmtMoney(r.amount))}">${rbMoneyC(r.amount)}</span>` : r.suggested_amount ? `<span class="faint" data-tip="Sugestão de valor: ${esc(fmtMoney(r.suggested_amount))}">${rbMoneyC(r.suggested_amount)}</span>` : '<span class="faint">—</span>' },
  pay: { ...RB_COLS.pay, label: 'Pgto', ico: null, w: 54 },
  req: { ...RB_COLS.req, label: 'Req.', ico: null, w: 58 },
  refund: { ...RB_COLS.refund, label: 'Reemb.', ico: null, w: 64, cell: r => RB_COLS.refund.cell(r).replace('Requisitar', '<span data-tip="Requisitar: falta você pedir ao plano">Requis.</span>').replace(RB_REFEITO, `<span data-tip="${RB_REFEITO}: o plano pagou uma parte e você já pediu o resto">Refeito</span>`) },
  more: { label: '', w: 30, cell: r => `<button class="icon-btn rb-more ${RB_OPEN.has(r.id) ? 'on' : ''}" data-act="rb-more" data-id="${r.id}" data-tip="${RB_OPEN.has(r.id) ? 'Recolher' : 'Ver tudo: datas, links e notas'}" aria-expanded="${RB_OPEN.has(r.id)}">${RB_OPEN.has(r.id) ? '−' : '+'}</button>` }
};
/* Linha de detalhes (celular): datas, links e anotação completos. */
const rbDetalhe = (r, n) => {
  if (window.innerWidth > 860 || !RB_OPEN.has(r.id)) return '';
  const dt = ['date', 'req_on', 'refunded'].filter(k => RB_COLS[k]).map(k => `<div><span class="faint">${RB_COLS[k].label}</span> ${RB_COLS[k].cell(r)}</div>`).join('');
  return `<tr class="rb-det"><td colspan="${n + 1}"><div class="rb-det-in"><div class="rb-det-dt">${dt}</div><div class="rb-det-fs">${rbFilesCell(r, true)}</div><div class="rb-det-nt">${r.note ? rbNotaHTML(r) : '<span class="faint">Sem anotação</span>'}</div></div></td></tr>`;
};
ACTIONS['rb-more'] = (el) => { const id = el.dataset.id; RB_OPEN.has(id) ? RB_OPEN.delete(id) : RB_OPEN.add(id); render(); };
/* No celular: colunas compactas. No computador: as mesmas colunas da tabela completa, só sem as datas. */
const RB_COLS_RESUMO_PC = Object.fromEntries(['name', 'amount', 'pay', 'req', 'refund', 'files', 'note', 'del'].map(k => [k, RB_COLS[k]]));
const rbColsResumo = () => (window.innerWidth <= 860 ? RB_COLS_RESUMO_CEL : RB_COLS_RESUMO_PC);
