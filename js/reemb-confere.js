/* CONFERÊNCIA DOS REEMBOLSOS (28/12)
   Regras tiradas dos erros que já aconteceram. Aparecem no topo de Reembolsos e somem sozinhas quando a linha é acertada:
   1. contradições: pedido ou reembolso sem pagamento antes, número de solicitação em duas linhas, "a Fazer" com número já anotado;
   2. antes de pedir: falta nota, comprovante ou ata, ou o último pedido da mesma terapia foi negado ou pago a menos;
   3. guarda: terapia dos últimos 3 meses sem a nota ligada (de janeiro de 2027 em diante).
   Os vínculos automáticos têm a sua própria conferência: tempoAcharLinha (js/wa-tempo.js) e bankPodeSerDoPix/bankCombina (js/finance-bank.js). */

const rbTemArq = (r, tipo) => (Array.isArray(r.files) ? r.files : []).some(f => f.tipo === tipo);
const rbNA = (r) => rbName('reimb_req', r.req_id) === 'Não se aplica' || rbName('reimb_refund', r.refund_id) === 'Não se aplica';
const rbPaga = (r) => rbName('reimb_pay', r.pay_id) === 'Pago';
const rbSRs = (r) => [...new Set(String(r.note || '').match(/\b\d{10}\b/g) || [])];
const rbDia = (d) => String(d || '').slice(0, 10);

/* O que falta para a linha poder ser pedida ao plano. */
function rbFaltaParaPedir(r) {
  const out = [], todas = db.all('tempo_reimb_rows');
  if (!rbPaga(r)) out.push('ainda não está paga');
  if (!rbTemArq(r, 'nota')) out.push('falta a nota');
  if (!rbTemArq(r, 'comprovante')) out.push('falta o comprovante');
  if (!rbTemArq(r, 'ata') && todas.some(x => x.name === r.name && rbTemArq(x, 'ata'))) out.push('falta a ata de presença');
  return out;
}
/* Pedido anterior da mesma terapia (até 3 meses) que foi negado ou pago a menos. */
function rbRecusaAnterior(r) {
  const x = db.all('tempo_reimb_rows').filter(y => y.name === r.name && y.month < r.month && y.month >= rbAddMonth(r.month, -3) && ['Negado', 'Parcial (Errado)', RB_REFEITO].includes(rbName('reimb_refund', y.refund_id)))
    .sort((a, b) => b.month.localeCompare(a.month))[0];
  return x ? `o pedido de ${rbLabel(x.month)} foi ${rbName('reimb_refund', x.refund_id) === 'Negado' ? 'negado' : 'pago a menos'}: veja o motivo na anotação antes de pedir` : '';
}
/* Datas e status que não podem ser verdade ao mesmo tempo. */
function rbContradicoes(r) {
  const out = [], ref = rbName('reimb_refund', r.refund_id), pend = rbReqPendente(r.req_id);
  if (rbNA(r)) return out;
  if (!rbPaga(r) && (!pend || ['Feito!', 'Negado', 'Parcial (Errado)', RB_REFEITO].includes(ref))) out.push(`está como "${!pend ? rbName('reimb_req', r.req_id) : ref}", mas o pagamento ainda está em aberto`);
  if (r.paid_on && r.req_on && rbDia(r.req_on) < rbDia(r.paid_on)) out.push(`pedido em ${fmtDate(rbDia(r.req_on))}, antes do pagamento em ${fmtDate(rbDia(r.paid_on))}`);
  if (r.refunded_on && (r.req_on || r.paid_on) && rbDia(r.refunded_on) < rbDia(r.req_on || r.paid_on)) out.push(`reembolsado em ${fmtDate(rbDia(r.refunded_on))}, antes ${r.req_on ? 'do pedido' : 'do pagamento'}`);
  if (pend && !rbRefazer(r.req_id) && /\bSR \d{10}\b/.test(String(r.note || ''))) out.push('tem número de solicitação na anotação, mas o requerimento está a fazer');
  return out;
}
/* Tulio 28/12: "Falta arquivo" só de janeiro de 2027 em diante; antes disso está tudo resolvido. */
const RB_GUARDA_DESDE = '2027-01';
/* [{ tipo: 'erro' | 'pedir' | 'pronta' | 'guarda', onde, txt, ym }] */
function rbConferir(hoje = ymd(new Date())) {
  const out = [], tres = rbAddMonth(hoje.slice(0, 7), -2), desde = tres > RB_GUARDA_DESDE ? tres : RB_GUARDA_DESDE;
  const todas = db.all('tempo_reimb_rows').filter(r => r.month).sort((a, b) => b.month.localeCompare(a.month) || (a.order ?? 0) - (b.order ?? 0));
  const onde = (r) => `${r.name || 'sem nome'} · ${rbLabel(r.month)}`;
  todas.forEach(r => rbContradicoes(r).forEach(txt => out.push({ tipo: 'erro', onde: onde(r), txt, ym: r.month })));
  // mesmo número em duas linhas só é normal quando um pedido juntou meses e já foi todo pago, ou quando é um pedido só refeito para dois meses da mesma terapia
  const pedidoJunto = (rs) => rs.every(r => r.name === rs[0].name && rbName('reimb_refund', r.refund_id) === RB_REFEITO && rbDia(r.req_on) === rbDia(rs[0].req_on));
  const porSR = new Map(); todas.forEach(r => rbSRs(r).forEach(sr => porSR.set(sr, [...(porSR.get(sr) || []), r])));
  porSR.forEach((rs, sr) => { if (rs.length > 1 && rs.some(r => rbName('reimb_refund', r.refund_id) !== 'Feito!') && !pedidoJunto(rs)) out.push({ tipo: 'erro', onde: rs.map(onde).join(' e '), txt: `o mesmo número de solicitação (${sr}) está nas duas: confira a data do pedido`, ym: rs[0].month }); });
  todas.filter(r => Number(r.amount) > 0 && rbPaga(r) && !rbNA(r) && rbReqPendente(r.req_id)).forEach(r => {
    const falta = rbFaltaParaPedir(r), antes = rbRecusaAnterior(r);
    const refazer = rbRefazer(r.req_id) ? 'o plano negou: refazer o pedido, vendo o motivo na anotação' : '';
    out.push({ tipo: falta.length || antes || refazer ? 'pedir' : 'pronta', onde: onde(r), txt: [refazer, ...falta, antes].filter(Boolean).join(' · ') || 'nota e comprovante no lugar', ym: r.month });
  });
  const semNota = new Map();
  todas.filter(r => r.month >= desde && Number(r.amount) > 0 && rbPaga(r) && !rbNA(r) && !rbReqPendente(r.req_id) && !rbTemArq(r, 'nota')).forEach(r => semNota.set(r.month, [...(semNota.get(r.month) || []), r.name]));
  semNota.forEach((nomes, ym) => out.push({ tipo: 'guarda', onde: rbLabel(ym), txt: `sem a nota ligada: ${nomes.join(', ')}`, ym }));
  const ordem = ['erro', 'pedir', 'pronta', 'guarda'];
  return out.sort((a, b) => ordem.indexOf(a.tipo) - ordem.indexOf(b.tipo));
}
const RB_CONF_TIPO = { erro: ['Não bate', 'red'], pedir: ['Ver antes de pedir', 'yellow'], pronta: ['Pode pedir', 'green'], guarda: ['Falta arquivo', 'gray'] };
function rbConfereHTML() {
  const l = rbConferir(); if (!l.length) return '';
  const pedir = l.some(x => x.tipo === 'pedir' || x.tipo === 'pronta');
  return `<section class="card rb-conf" aria-label="Conferência">
    <h3>Conferência</h3>
    <ul>${l.map(x => `<li>${tag(RB_CONF_TIPO[x.tipo][0], RB_CONF_TIPO[x.tipo][1], { pill: true })}<div><b>${esc(x.onde)}</b><span>${esc(x.txt[0].toUpperCase() + x.txt.slice(1))}</span></div></li>`).join('')}</ul>
    ${pedir ? '<p class="small muted">O app não lê isto, então abra os arquivos antes de pedir: nota assinada, dias da nota iguais aos da ata e o paciente certo no pedido.</p>' : ''}
  </section>`;
}
/* Marcar como pedido na mão com algo faltando: pergunta antes. O resto grava direto. */
async function rbConfirmaPedido(r, upd) {
  const vira = rbReqPendente(r.req_id) && upd.req_id && !rbReqPendente(upd.req_id) && rbName('reimb_req', upd.req_id) !== 'Não se aplica';
  const falta = vira ? rbFaltaParaPedir(r) : [];
  if (falta.length && !await confirmBox({ title: 'Marcar como pedido mesmo assim?', body: `${esc(r.name || 'Esta linha')}, ${rbLabel(r.month)}: ${esc(falta.join(', '))}.`, ok: 'Já pedi', no: 'Voltar', padraoNao: true })) { render(); return; }
  db.update('tempo_reimb_rows', r.id, upd);
}
