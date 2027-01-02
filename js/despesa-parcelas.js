/* Despesa que junta parcelas atrasadas numa linha só (pedido do Tulio, 02/01/2027).
   Vale só para as linhas que estão na configuração exJuntas: { [id da despesa]: { partes: [{ nome, valor, previsto?, pagoEm?, arquivo?, txn? }] } }.
   Cada comprovante ou lançamento do extrato paga uma parcela; a linha só vira Pago quando todas saírem, com a soma do que foi pago.
   As outras despesas seguem a regra normal. Os valores ficam só no banco, nunca aqui. */
const exJunta = (r) => (r && ((db.setting('exJuntas', {}) || {})[r.id] || null)) || null;
const exJuntaAberta = (r) => { const c = exJunta(r); return !!c && r.status !== 'Pago' && c.partes.some(p => !p.pagoEm); };
const exJuntaLinha = (bate) => db.all('tempo_expenses').find(r => r.kind === 'out' && exJuntaAberta(r) && bate(String(r.name || '').trim())) || null;
const exJuntaFaltam = (c) => c.partes.filter(p => !p.pagoEm).map(p => p.nome);
/* Qual parcela este pagamento quita? O comprovante e o extrato do mesmo pagamento (mesmo valor, até 4 dias) contam uma vez só.
   Parcela com valor previsto aceita diferença (multa e juros), mas só quando é a única em aberto. Devolve o índice ou -1. */
function exParcelaAcha(c, { valor, dia, arquivo, txn }) {
  const v = Number(valor), P = c.partes, igual = (p) => Math.abs(Number(p.valor) - v) < 0.005;
  if (!(v > 0)) return -1;
  const ja = P.findIndex(p => (txn && p.txn === txn) || (arquivo && p.arquivo === arquivo)); if (ja >= 0) return ja;
  const perto = (p) => Math.abs(new Date(p.pagoEm + 'T12:00') - new Date(dia + 'T12:00')) <= 4 * 864e5;
  const mesmo = P.findIndex(p => p.pagoEm && dia && igual(p) && perto(p) && (txn ? !p.txn : !p.arquivo)); if (mesmo >= 0) return mesmo;
  const certa = P.findIndex(p => !p.pagoEm && !p.previsto && igual(p)); if (certa >= 0) return certa;
  const abertas = P.filter(p => !p.pagoEm);
  const prev = P.findIndex(p => !p.pagoEm && p.previsto && (igual(p) || (abertas.length === 1 && v >= p.valor * 0.9 && v <= p.valor * 1.25)));
  return prev;
}
function exJuntaGrava(r, c) { db.setSetting('exJuntas', { ...(db.setting('exJuntas', {}) || {}), [r.id]: c }); }
/* Registra o pagamento de uma parcela. Devolve { nome, faltam } ou null quando o valor não é de nenhuma. */
function exParcelaPaga(r, d) {
  const atual = exJunta(r); if (!atual) return null;
  const i = exParcelaAcha(atual, d); if (i < 0) return null;
  const c = { ...atual, partes: atual.partes.map(p => ({ ...p })) }, p = c.partes[i], nova = !p.pagoEm;
  if (d.txn) p.txn = d.txn; if (d.arquivo) p.arquivo = d.arquivo;
  if (nova || d.txn) p.pagoEm = d.dia || p.pagoEm || ymd(new Date());   // a data do extrato vale mais que a do comprovante
  if (nova) { p.valor = Number(d.valor); delete p.previsto; }
  exJuntaGrava(r, c);
  const faltam = exJuntaFaltam(c), soma = Math.round(c.partes.reduce((t, x) => t + Number(x.valor), 0) * 100) / 100;
  const [a, m, dd] = p.pagoEm.split('-');
  const nota = [String(r.note || '').trim(), d.link && !String(r.note || '').includes(d.link) ? d.link : '', nova ? `Parcela de ${p.nome} paga em ${dd}/${m}/${a}` : ''].filter(Boolean).join(' · ');
  const upd = { note: nota, amount: soma, amount_sug: null };
  if (!faltam.length && r.status !== 'Pago') Object.assign(upd, { status: 'Pago', paid_on: c.partes.map(x => x.pagoEm).sort().pop() });
  db.update('tempo_expenses', r.id, upd, true);
  return { nome: p.nome, faltam };
}
/* Vínculo do extrato desfeito: a parcela volta a ficar em aberto, a não ser que haja comprovante. */
function exParcelaSolta(r, txn) {
  const atual = exJunta(r); if (!atual || !atual.partes.some(p => p.txn === txn)) return;
  const c = { ...atual, partes: atual.partes.map(p => { const x = { ...p }; if (x.txn === txn) { delete x.txn; if (!x.arquivo) delete x.pagoEm; } return x; }) };
  exJuntaGrava(r, c);
  if (r.status === 'Pago' && exJuntaFaltam(c).length) db.update('tempo_expenses', r.id, { status: 'Não pago', paid_on: null }, true);
}
/* Extrato: a linha de parcelas com um destes nomes que aceita este lançamento. Vale também para a linha já paga, se faltava o vínculo. */
function exJuntaDoBanco(names, t) {
  const d = { valor: Math.abs(Number(t.amount)), dia: t.posted_on, txn: t.id };
  return db.all('tempo_expenses').find(r => r.kind === 'out' && exJunta(r) && names.has(r.name) && String(t.posted_on || '') >= `${r.month}-01` && exParcelaAcha(exJunta(r), d) >= 0) || null;
}
/* Lançamento do extrato ligado a uma despesa: o valor e a data pagos vêm do banco. */
function exPagaPeloBanco(e, t) {
  const valor = Math.abs(Number(t.amount));
  if (exJunta(e)) { exParcelaPaga(db.get('tempo_expenses', e.id) || e, { valor, dia: t.posted_on, txn: t.id }); return; }
  db.update('tempo_expenses', e.id, { amount: valor, amount_sug: null, status: e.kind === 'in' ? 'Recebido' : 'Pago', paid_on: t.posted_on });
}
