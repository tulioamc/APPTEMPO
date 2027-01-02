/* GRUPO "tempo" DO WHATSAPP (1/12)
   Tudo o que você joga no grupo "tempo" o app lê (OCR no Mac) e liga ao lugar certo, junto da leitura habitual do zap.
   Hoje: PROTOCOLO DE REEMBOLSO (print "Solicitação recebida" ou "Histórico") → acha a linha do mês pelo valor, põe o número
   da solicitação (SR) e o protocolo na Anotação, marca o Requerimento como Feito (ou Refeito) e deixa o link do print.
   O Mac guarda o print em _RAFAEL/_Terapias/<Ano_Mes>/protocolo. Se o leitor não entende o que chegou, pergunta à API (chave dos Ajustes). */

const tempoBR = (s) => { s = String(s || '').trim(); if (!s) return null; const n = Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s); return Number.isFinite(n) ? n : null; };

/* Protocolos que o texto do print traz: [{ sr, valor, protocolo }] (o Histórico traz vários). */
function tempoProtocolos(texto) {
  const t = String(texto || '');
  const out = [];
  t.split(/(?=\bSR\s*\d{10})/i).forEach(bloco => {
    const sr = (bloco.match(/^SR\s*(\d{10})/i) || [])[1]; if (!sr) return;
    const v = (bloco.match(/Valor apresentado:?\s*R\$\s*([\d.]+,\d{2}|\d+[.,]\d{2})/i) || [])[1];
    // a data do pedido é a do print, não a do dia em que ele chegou no grupo
    const d = bloco.match(/Data da solicita[çc][aã]o:?\s*(\d{2})\/(\d{2})\/(\d{4})/i);
    if (v) out.push({ sr, valor: tempoBR(v), protocolo: null, ...(d ? { dia: `${d[3]}-${d[2]}-${d[1]}` } : {}) });
  });
  if (out.length) return out;
  const sr = (t.match(/Solicita[çc][aã]o\D{0,15}(\d{10})/i) || [])[1];
  if (!sr) return [];
  const protocolo = (t.match(/Protocolo\D{0,6}(\d{16,24})/i) || [])[1] || null;
  const v = (t.match(/Valor\s*\(R\$\)\D{0,6}([\d.]+,\d{2})/i) || [])[1];
  return [{ sr, valor: tempoBR(v), protocolo }];
}

/* A API entende o que o leitor de texto não entendeu. Devolve { protocolos: [...] } ou { outro: 'resumo' }. */
async function tempoPelaAPI(texto) {
  const sistema = 'Você lê o texto (OCR) de um print que um pai mandou no grupo "tempo" do WhatsApp para o app Tempo. Se for protocolo/solicitação de reembolso de plano de saúde, responda SÓ JSON: {"protocolos":[{"sr":"número da solicitação (10 dígitos)","protocolo":"número do protocolo ou null","valor":número,"data":"data da solicitação AAAA-MM-DD ou null","beneficiario":"nome ou null"}]}. Se for outra coisa, responda SÓ {"outro":"o que é, em uma frase"}.';
  const txt = await iaTexto({ system: sistema, texto: String(texto || '').slice(0, 6000), max: 600, origem: 'whatsapp', q: 'Print do grupo tempo (WhatsApp)' });
  const m = txt.match(/\{[\s\S]*\}/); if (!m) throw new Error('resposta sem JSON');
  return JSON.parse(m[0]);
}

/* Terapia a que o protocolo pertence (28/12). O valor bater não basta: ela precisa estar paga até o dia do pedido, porque não se pede o que ainda não foi pago.
   Procura no mês da janela e nos 3 anteriores: primeiro as que esperam pedido, depois as pedidas sem número anotado e as negadas ou parciais (pedido refeito).
   Duas possíveis = não escolhe, avisa. */
function tempoAcharLinha(p, ym, dia) {
  const sr = String(p.sr), todas = db.all('tempo_reimb_rows');
  const jaTem = todas.filter(r => String(r.note || '').includes(sr));
  if (jaTem.length) return { row: jaTem.find(r => r.month === ym) || jaTem[0], jaTem: true };
  const meses = [0, -1, -2, -3].map(n => rbAddMonth(ym, n));
  const valor = (r) => r.amount ?? r.suggested_amount;
  const paga = (r) => rbName('reimb_pay', r.pay_id) !== 'a Pagar' && !(r.paid_on && dia && String(r.paid_on).slice(0, 10) > dia);
  const doPeriodo = todas.filter(r => meses.includes(r.month) && rbName('reimb_req', r.req_id) !== 'Não se aplica');
  const iguais = doPeriodo.filter(r => nfseIgual(valor(r), p.valor));
  const temNumero = (r) => /\b\d{10}\b/.test(String(r.note || '')), ref = (r) => rbName('reimb_refund', r.refund_id);
  const pagas = iguais.filter(paga);
  const grupos = [pagas.filter(r => rbReqPendente(r.req_id) && !temNumero(r)), pagas.filter(r => ref(r) !== 'Feito!' && !temNumero(r)), pagas.filter(r => ['Negado', 'Parcial (Errado)'].includes(ref(r)))];
  const g = grupos.find(x => x.length) || [];
  if (g.length === 1) return { row: g[0] };
  const nome = (r) => `${r.name} de ${rbLabel(r.month)}`, v = p.valor ? fmtMoney(p.valor) : 'esse valor';
  if (g.length) return { motivo: `há mais de uma terapia de ${v} que pode ser: ${g.map(nome).join(', ')}` };
  // um pedido só com dois meses da mesma terapia
  const pares = p.valor ? doPeriodo.flatMap((a, i) => doPeriodo.slice(i + 1).filter(b => b.name === a.name && paga(a) && paga(b) && a.amount && b.amount && nfseIgual(Number(a.amount) + Number(b.amount), p.valor)).map(b => `${nome(a)} + ${nome(b)}`)) : [];
  if (pares.length) return { motivo: `nenhuma terapia tem ${v} sozinha, mas a soma bate com ${pares.join(' ou ')}` };
  const naoPagas = iguais.filter(r => !paga(r));
  if (naoPagas.length) return { motivo: `${naoPagas.map(nome).join(', ')} tem ${v}, mas não estava paga no dia do pedido${dia ? ` (${fmtDate(dia)})` : ''}. O pedido deve ser de outro mês` };
  return { motivo: `não achei terapia paga com ${v} de ${rbLabel(meses[3])} a ${rbLabel(ym)}` };
}
const tempoGuardaPrint = (row, arquivo) => {
  if (!arquivo) return;
  const fs = Array.isArray(row.files) ? row.files : [], nfc = (x) => String(x || '').normalize('NFC');
  if (!fs.some(f => nfc(f.path) === nfc(arquivo))) db.update('tempo_reimb_rows', row.id, { files: [...fs, { tipo: 'protocolo', path: nfc(arquivo) }] }, true);
};
/* Liga um protocolo à linha. Devolve { ok, nome, ym } ou { ok: false, motivo }. */
function tempoLigar(p, ym, arquivo, dia) {
  const sr = String(p.sr); dia = p.dia || dia;
  const { row, jaTem, motivo } = tempoAcharLinha(p, ym, dia);
  if (!row) return { ok: false, motivo };
  ym = row.month;
  // número já anotado numa linha já pedida: só guarda o print, sem reescrever a anotação
  if (jaTem && (!rbReqPendente(row.req_id) || rbRefazer(row.req_id))) { tempoGuardaPrint(row, arquivo); return { ok: true, nome: row.name, ym, status: rbName('reimb_req', row.req_id) }; }
  // Refeito: o mês anterior do mesmo nome foi negado/pago a menos, sem reembolso, e é o mesmo valor
  const prev = db.all('tempo_reimb_rows').find(r => r.month === rbAddMonth(ym, -1) && r.name === row.name);
  let status = 'Feito';
  if (prev && !prev.refunded_on && nfseIgual(prev.amount, row.amount ?? p.valor)) {
    if (/negad/i.test(prev.note || '')) status = 'Refeito (Negado)';
    else if (/parcial|pagaram menos|autorizou só/i.test(prev.note || '')) status = 'Refeito (Pagaram menos)';
  }
  // a própria linha foi negada ou paga a menos: este é o pedido refeito dela
  const linha = rbName('reimb_refund', row.refund_id) === 'Negado' ? { ...row, req_id: rbReqNegado(row.req_id) } : row;
  if (rbName('reimb_refund', row.refund_id) === 'Parcial (Errado)') status = 'Refeito (Pagaram menos)';
  const atual = rbName('reimb_req', linha.req_id);
  const upd = {};
  const nota = String(row.note || '').trim();
  const novaNota = rbNotaPedido(nota, { sr, dia, protocolo: p.protocolo });
  if (novaNota !== nota) upd.note = novaNota;
  if (/^Refazer/.test(atual)) { if (!nota.includes(sr)) { Object.assign(upd, rbMudaReq(linha, rbStatusId('reimb_req', 'Feito')), dia ? { req_on: dia } : {}); status = rbName('reimb_req', upd.req_id); } }   // protocolo novo = pedido refeito; o antigo, relido, não muda nada
  else if (!/^Refeito/.test(atual)) { const id = rbStatusId('reimb_req', status); if (id) { upd.req_id = id; upd.refund_id = rbMudaReq(row, id).refund_id; } }
  if (!row.req_on) upd.req_on = dia;
  if (!row.amount && p.valor) { upd.amount = p.valor; upd.suggested_amount = null; }
  if (Object.keys(upd).length) db.update('tempo_reimb_rows', row.id, upd, true);
  tempoGuardaPrint(db.get('tempo_reimb_rows', row.id), arquivo);
  return { ok: true, nome: row.name, ym, status };
}


/* COMPROVANTE DE PIX DE QUEM VOCÊ PAGA (grupo "tempo")
   Quem recebe o Pix (nome que aparece no comprovante) → despesa do mês. "Genier" é a diarista (linha "Diarista").
   Confere o valor com a linha: igual = marca como Pago e deixa o link do arquivo na Anotação; diferente = pergunta antes.
   Se a linha já está Pago, só guarda o link do arquivo. */
const TEMPO_PAGAMENTOS = [
  { quem: /genier/i, linha: /^diarista/i, rotulo: 'Genier (diarista)' },
  { quem: /f[êe]nix|nibo|pjbank/i, linha: /^f[êe]nix/i, rotulo: 'Fênix' },
  { quem: /isaac|escola|col[ée]gio/i, linha: /^escola/i, rotulo: 'Escola do Rafa' },
  { quem: /cassi|caixa de assist[êe]ncia dos funcion/i, linha: /^plano sa[úu]de alice/i, rotulo: 'Plano Saúde Alice' },   // 07/12: CASSI = plano de saúde da Alice
  { quem: /hudson|alugu[eé]l/i, linha: /^alugu[eé]l/i, rotulo: 'Aluguel (Hudson)' },   // 11/12: Pix do aluguel (recebedor Hudson) → linha "Aluguel" do mês
  { quem: /km\s*psicolog/i, linha: /^psic[óo]loga/i, rotulo: 'Psicóloga (Alice)' },   // 07/12: destino do Pix = "KM Psicologia"
];
const tempoEhComprovante = (t) => /pix|comprovante|transfer[êe]ncia/i.test(String(t || ''));
function tempoPagamentoDe(texto) {
  const conhecido = TEMPO_PAGAMENTOS.find(x => x.quem.test(String(texto || '')));
  if (conhecido) return conhecido;
  // o leitor quebra o nome em duas linhas ("ASSISTENCIA DOS / FUNCIONARIOS"): só vale enquanto houver parcelas somadas em aberto
  const cassi = TEMPO_PAGAMENTOS.find(x => x.rotulo === 'Plano Saúde Alice');
  if (/caixa\s+de\s+assist/i.test(String(texto || '')) && exJuntaLinha(n => cassi.linha.test(n))) return cassi;
  // destinatário sem rotina própria (ex.: Claro tem duas faturas): liga pelo valor, se só uma despesa do mês bate
  const v = nfseValorBR(texto); if (!v) return null;
  const ym = String(nfseIsoBR(texto) || '').slice(0, 7);
  const bate = (r) => r.kind === 'out' && nfseIgual(r.amount, v);
  const abertas = db.all('tempo_expenses').filter(r => bate(r) && r.status !== 'Pago');
  const c = abertas.length ? abertas : db.all('tempo_expenses').filter(r => bate(r) && (!ym || r.month === ym));
  const nomes = [...new Set(c.map(r => String(r.name || '').trim()))];
  if (nomes.length !== 1) return null;
  return { linha: new RegExp('^' + nomes[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i'), rotulo: nomes[0] };
}
function tempoLinhaDespesa(cfg, ym) {
  const junta = exJuntaLinha(n => cfg.linha.test(n)); if (junta && (!ym || ym >= junta.month)) return junta;   // parcelas atrasadas vêm antes
  const rows = db.all('tempo_expenses').filter(r => r.kind === 'out' && cfg.linha.test(String(r.name || '').trim()));
  const abertas = rows.filter(r => r.status !== 'Pago').sort((a, b) => String(a.month).localeCompare(String(b.month)));
  return abertas.find(r => r.month === ym) || abertas[0] || rows.find(r => r.month === ym) || null;
}
function tempoPagamentoAplicar(d) {
  const r = db.get('tempo_expenses', d.linha); if (!r) return false;
  const link = d.arquivo ? `LINK COMPROVANTE: ${String(d.arquivo).normalize('NFC')}` : '';
  const nota = link && !String(r.note || '').includes(link) ? [String(r.note || '').trim(), link].filter(Boolean).join(' · ') : r.note;
  if (exJuntaAberta(r)) return !!exParcelaPaga(r, { valor: d.valor, dia: d.pagoEm, arquivo: d.arquivo, link });
  const antes = { ...r };
  const upd = { note: nota };
  if (r.status !== 'Pago') Object.assign(upd, { status: 'Pago', paid_on: d.pagoEm || ymd(new Date()), amount: d.valor ?? r.amount });
  db.update('tempo_expenses', r.id, upd, true);
  if (typeof exSyncPayment === 'function') exSyncPayment(antes, db.get('tempo_expenses', r.id));
  return true;
}
function tempoComprovanteReport(it, cfg) {
  const chave = 'tempo-pg:' + it.id;
  if (db.all('tempo_notices').some(x => x.key === chave)) return;
  const valor = nfseValorBR(it.texto), pagoEm = nfseIsoBR(it.texto) || it.data;
  const ym = String(pagoEm || it.data || '').slice(0, 7);
  const row = tempoLinhaDespesa(cfg, ym);
  const d = { saida: true, tipo: 'comprovante', nome: cfg.rotulo, valor, pagoEm, arquivo: it.arquivo || null, linha: row ? row.id : null };
  const aviso = (kind, title, body) => addNotice({ kind, key: chave, title, body, entity: 'expense', data: kind === 'reembolso' ? { ...d, info: true } : d });   // reembolso aqui = já foi feito, só informa
  if (!row) return aviso('nfse', `Comprovante de ${cfg.rotulo}: ${fmtMoney(valor) || 'valor não lido'}`, 'Não achei a despesa para ligar. Lance na mão em Despesas.');
  if (exJuntaAberta(row)) {
    if (/agendamento|agendado/i.test(it.texto)) return aviso('reembolso', `Agendamento de ${cfg.rotulo}: ${fmtMoney(valor) || 'valor não lido'}`, `A despesa "${row.name}" de ${row.month} continua em aberto até o pagamento sair.`);
    const p = exParcelaPaga(row, { valor, dia: pagoEm, arquivo: d.arquivo, link: d.arquivo ? `LINK COMPROVANTE: ${String(d.arquivo).normalize('NFC')}` : '' });
    return aviso('reembolso', `Comprovante de ${cfg.rotulo}: ${fmtMoney(valor) || 'valor não lido'}`, !p ? `O valor não é de nenhuma parcela em aberto de "${row.name}". Não mudei a despesa.` : p.faltam.length ? `Parcela de ${p.nome} paga. A despesa continua em aberto: falta ${p.faltam.join(' e ')}.` : `Parcela de ${p.nome} paga. Era a última: "${row.name}" de ${row.month} está como Pago.`);
  }
  const igual = valor && nfseIgual(row.amount, valor);
  if (row.status === 'Pago') { tempoPagamentoAplicar(d); return aviso('reembolso', `Comprovante de ${cfg.rotulo}: link guardado`, `A despesa "${row.name}" de ${row.month} já estava como Pago; só guardei o link do comprovante na Anotação.`); }
  if (igual || (!row.amount && valor)) {
    tempoPagamentoAplicar(d);
    return aviso('reembolso', `Comprovante de ${cfg.rotulo}: ${fmtMoney(valor)} · marcado como Pago`, `Despesa "${row.name}" de ${row.month}, paga em ${fmtDate(pagoEm)}. ${igual ? 'O valor bateu com a linha.' : 'A linha estava sem valor: usei o do comprovante.'} O link está na Anotação.`);
  }
  aviso('nfse', `Comprovante de ${cfg.rotulo}: ${fmtMoney(valor) || 'valor não lido'}`, `A despesa "${row.name}" de ${row.month} tem ${fmtMoney(row.amount)}. Confirme para marcar como Pago em ${fmtDate(pagoEm)} com o valor do comprovante.`);
}
ACTIONS['tempo-pg-usar'] = (el) => {
  const n = db.get('tempo_notices', el.dataset.id); if (!n) return;
  if (tempoPagamentoAplicar(n.data || {})) { decideNotice(n, 'accepted', 'Marcado como Pago'); toast('Despesa marcada como Paga.'); }
  else toast('Não achei a despesa para ligar.');
  db.emit();
};

/* Item do Mac: { id, contato: 'tempo', tipo: 'tempo', texto, data, arquivo }. */
function tempoReport(it) {
  const ym = nfseJanelaMes(it.data); if (!ym) return;
  const aviso = (key, title, body, info) => addNotice({ kind: 'reembolso', key, title, body, entity: 'reimb', data: info ? { info: true } : {} });
  const lista = tempoProtocolos(it.texto);
  const pg = !lista.length && tempoEhComprovante(it.texto) ? tempoPagamentoDe(it.texto) : null;
  if (pg) { tempoComprovanteReport(it, pg); return; }
  const aplicar = (ps) => ps.forEach(p => {
    const key = 'proto:' + p.sr;
    const r = tempoLigar(p, ym, it.arquivo, it.data);
    if (r.ok) aviso(key, `Protocolo SR ${p.sr} ligado a ${r.nome} de ${rbLabel(r.ym)} (${p.valor ? fmtMoney(p.valor) : 'valor?'})`, `Requerimento: ${r.status}.${p.protocolo ? ` Protocolo ${p.protocolo}.` : ''} Os números estão na Anotação e o print foi guardado na pasta "protocolo".`, true);
    else aviso(key, `Protocolo SR ${p.sr}: não consegui ligar`, `${r.motivo[0].toUpperCase() + r.motivo.slice(1)}. Confira em Reembolsos.`);
  });
  if (lista.length) { aplicar(lista); return; }
  // o leitor não entendeu: pergunta à API
  tempoPelaAPI(it.texto).then(res => {
    if (Array.isArray(res.protocolos) && res.protocolos.length) { aplicar(res.protocolos.map(p => ({ sr: String(p.sr).replace(/\D/g, ''), valor: Number(p.valor) || null, protocolo: p.protocolo ? String(p.protocolo).replace(/\D/g, '') : null, ...(/^\d{4}-\d{2}-\d{2}$/.test(p.data || '') ? { dia: p.data } : {}) })).filter(p => p.sr.length === 10)); db.emit(); }
    else aviso('tempo:' + it.id, 'Grupo "tempo": não sei o que fazer com isto', `${res.outro || 'Conteúdo não reconhecido'}. Ainda não tenho rotina para esse tipo de coisa.`);
  }).catch(e => { aviso('tempo:' + it.id, 'Grupo "tempo": não consegui ler o que chegou', e.message === 'sem chave' ? 'Não é um protocolo que eu conheça e não há chave da API nos Ajustes para eu tentar entender.' : `A API não respondeu (${e.message}).`); db.emit(); });
}


/* COBRANÇA DA PSICÓLOGA DA ALICE (link do Nubank no WhatsApp da Alice) — V3.04.19
   O Mac manda { id, ts, tipo: 'K', texto } com o texto da mensagem. Lança o valor e o link (LINK FATURA) na despesa
   "Psicóloga (Alice)" aberta do mês. O valor é sempre múltiplo de R$ 137,50 (uma sessão): se não for, só avisa e não lança. */
const PSIC_SESSAO = 137.5;
const psicMultiplo = (v) => Number.isFinite(v) && v > 0 && Math.abs(v / PSIC_SESSAO - Math.round(v / PSIC_SESSAO)) < 1e-6;
function psicCobrancaReport(it) {
  const texto = String(it.texto || '');
  const link = (texto.match(/https:\/\/nubank\.com\.br\/cobranca\/[\w-]+/i) || [])[0];
  const m = texto.match(/R\$\s?([\d.]+,\d{2})/); const valor = m ? Number(m[1].replace(/\./g, '').replace(',', '.')) : null;
  if (!link || !valor || typeof addNotice !== 'function') return false;
  const chave = 'psic:' + it.id;
  if (db.all('tempo_notices').some(x => x.key === chave)) return false;
  const dia = new Date((Number(it.ts) || Date.now() / 1000) * 1000);
  const row = tempoLinhaDespesa({ linha: /^psic[óo]loga/i }, ymd(dia).slice(0, 7));
  const aviso = (title, body, info) => addNotice({ kind: 'reembolso', key: chave, title, body, entity: 'expense', data: info ? { info: true } : {} });
  if (!row) { aviso(`Cobrança da psicóloga: ${fmtMoney(valor)}`, 'Não achei a despesa "Psicóloga (Alice)" em aberto. Lance na mão em Despesas.'); return true; }
  const nota = String(row.note || '').includes(link) ? row.note : [String(row.note || '').trim(), `LINK FATURA: ${link}`].filter(Boolean).join(' · ');
  const sessoes = Math.round(valor / PSIC_SESSAO);
  if (!psicMultiplo(valor)) { db.update('tempo_expenses', row.id, { note: nota }, true); aviso(`Cobrança da psicóloga: ${fmtMoney(valor)} não bate com as sessões`, `Cada sessão é R$ 137,50 e esse valor não é múltiplo disso. Guardei só o link em "${row.name}" de ${row.month}; confira o valor com ela.`); return true; }
  if (row.amount && !nfseIgual(row.amount, valor)) { db.update('tempo_expenses', row.id, { note: nota }, true); aviso(`Cobrança da psicóloga: ${fmtMoney(valor)} (${sessoes} sessões)`, `A despesa "${row.name}" de ${row.month} tem ${fmtMoney(row.amount)}. Guardei o link e deixei o valor como estava; ajuste em Despesas se o novo estiver certo.`); return true; }
  db.update('tempo_expenses', row.id, { note: nota, amount: valor }, true);
  aviso(`Cobrança da psicóloga: ${fmtMoney(valor)} (${sessoes} sessões) lançada`, `Despesa "${row.name}" de ${row.month}: valor e link do Nubank na Anotação.`, true);
  return true;
}
