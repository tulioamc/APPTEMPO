// Liga e-mails (fatura Nubank, documentos do Nibo/Fênix) às despesas do mês, sem ninguém pedir.
// Só acrescenta links na note (nunca apaga texto) e só quando o casamento é inequívoco.
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const semAcento = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const urlEmail = (threadId, conta) => `https://mail.google.com/mail/?authuser=${conta}#all/${threadId}`;
const pad = (n) => String(n).padStart(2, '0');

/* "vence no dia *10 de dezembro*" → { due:'AAAA-MM-DD', month:'AAAA-MM' }. O ano vem da data do e-mail (fecha em dez, vence em jan → ano seguinte). */
function parseFaturaNubank(texto, dataEmail) {
  const m = semAcento(texto).match(/vence no dia \*?(\d{1,2}) de ([a-z]+)/);
  if (!m) return null;
  const mes = MESES.map(semAcento).indexOf(m[2]);
  if (mes < 0) return null;
  const d = new Date(dataEmail); let ano = d.getUTCFullYear();
  if (mes + 1 < d.getUTCMonth() + 1 - 6) ano++;
  return { due: `${ano}-${pad(mes + 1)}-${pad(Number(m[1]))}`, month: `${ano}-${pad(mes + 1)}` };
}

/* Documento do Nibo: só o DAS do Simples Nacional (único que casa com despesa); devolve link, referência e vencimento. */
function parseNibo(texto) {
  const t = String(texto || '');
  if (!/SIMPLES\s+NACIONAL/i.test(t)) return null;
  const link = (t.match(/https:\/\/go\.nibo\.com\.br\/[a-z0-9]+/i) || [])[0];
  const v = t.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  if (!link || !v) return null;
  return { link, due: `${v[3]}-${v[2]}-${v[1]}`, month: `${v[3]}-${v[2]}` };
}

/* Hub Fênix (sistema novo da contabilidade, desde 12/2026; antes vinha pelo Nibo):
   "Documentos DAS 11/2026 · vence 21/12/2026 · R$ 1.283,64". Devolve link, vencimento, mês do vencimento e valor. */
function parseHubFenix(texto) {
  const t = String(texto || '').replace(/\s+/g, ' ');
  const m = t.match(/DAS\s+\d{2}\/\d{4}\s*·\s*vence\s+(\d{2})\/(\d{2})\/(\d{4})(?:\s*·\s*R\$\s*([\d.]+,\d{2}))?/i);
  if (!m) return null;
  const link = (t.match(/https:\/\/sistema-fenix\.onrender\.com\/pr\/[\w-]+/i) || [])[0] || null;
  const valor = m[4] ? Number(m[4].replace(/\./g, '').replace(',', '.')) : null;
  return { link, due: `${m[3]}-${m[2]}-${m[1]}`, month: `${m[3]}-${m[2]}`, valor };
}

/* Acrescenta 'LINK FATURA: url' (e a URL do e-mail) sem apagar nada e sem repetir o que já está na note. */
function juntarLinks(note, urls) {
  let n = String(note || '');
  for (const u of urls.filter(Boolean)) {
    if (n.includes(u)) continue;
    n = !n ? `LINK FATURA: ${u}` : (/LINK FATURA:/.test(n) && u.includes('mail.google.com') ? `${n} · ${u}` : `${n} · LINK FATURA: ${u}`);
  }
  return n;
}


/* ---------- pagamentos da fatura do cartão (e-mail "Pagamento de fatura realizado com sucesso") ---------- */
const brl = (n) => Number(n).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const emNumero = (s) => Number(String(s).replace(/\./g, '').replace(',', '.'));
const diaRecife = (ms) => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'America/Recife' });
const diasEntre = (a, b) => Math.abs(Date.parse(a + 'T12:00:00Z') - Date.parse(b + 'T12:00:00Z')) / 864e5;

/* "O pagamento de R$ 1.654,25 da sua fatura foi realizado" → { amount, paidOn }. Outro texto → null (nunca adivinha). */
function parsePagamentoNubank(texto, dataEmail) {
  const m = String(texto || '').match(/pagamento de R\$\s*([\d.]+,\d{2})\s+da sua fatura/i);
  if (!m) return null;
  return { amount: emNumero(m[1]), paidOn: diaRecife(dataEmail) };
}

/* A despesa 'Cartão Nubank' cujo vencimento é o mais próximo do dia do pagamento (até 12 dias). Empate ou ninguém perto → null. */
function casarFaturaCartao(despesas, paidOn) {
  const perto = (despesas || [])
    .filter(r => /^\d{4}-\d{2}-\d{2}$/.test(r.due_date || '') && !/^00/.test(r.due_date))
    .map(r => ({ r, d: diasEntre(r.due_date, paidOn) }))
    .filter(x => x.d <= 12)
    .sort((a, b) => a.d - b.d);
  if (!perto.length || (perto[1] && perto[1].d === perto[0].d)) return null;
  return perto[0].r;
}

const MARCA_PAG = /Valor (?:soma os pagamentos da fatura lidos nos e-mails|é o pagamento da fatura lido no e-mail) do Nubank \(([^)]*)\)/;
/* Soma os pagamentos no amount e explica na note. Só mexe quando o amount está vazio ou foi escrito por esta rotina
   (e ainda não foi editado à mão); nunca diminui o valor (um pagamento antigo que saiu da janela de busca não apaga nada). */
function aplicarPagamentos(row, pagamentos) {
  if (!pagamentos || !pagamentos.length) return null;
  const valores = pagamentos.map(p => Math.round(p.amount * 100) / 100);
  const total = Math.round(valores.reduce((a, b) => a + b, 0) * 100) / 100;
  const note = String(row.note || '');
  const marca = note.match(MARCA_PAG);
  const atual = row.amount == null || row.amount === '' ? null : Number(row.amount);
  if (atual !== null) {
    if (!marca) return null; // valor escrito à mão: não mexe
    const ant = emNumero(([...marca[1].matchAll(/R\$\s*([\d.]+,\d{2})/g)].pop() || [])[1] || 'NaN');
    if (!(Math.abs(ant - atual) < 0.005)) return null; // foi editado depois
    if (total < ant - 0.005) return null; // nunca diminui
  }
  const texto = valores.length === 1
    ? `Valor é o pagamento da fatura lido no e-mail do Nubank (R$ ${brl(total)})`
    : `Valor soma os pagamentos da fatura lidos nos e-mails do Nubank (${valores.map(v => 'R$ ' + brl(v)).join(' + ')} = R$ ${brl(total)})`;
  const novaNote = marca ? note.replace(MARCA_PAG, texto) : (note ? `${note} · ${texto}` : texto);
  const patch = {};
  if (atual === null || Math.abs(atual - total) >= 0.005) patch.amount = total;
  if (novaNote !== note) patch.note = novaNote;
  return Object.keys(patch).length ? patch : null;
}

/* ---------- outras cobranças com remetente claro: Claro, SulAmérica e escola ---------- */
const COBRANCAS = [
  { id: 'claro', de: 'faturadigital@minhaclaro.com.br', assunto: 'Sua Fatura Digital Claro chegou',
    nomes: ['Claro (celular e Internet)', 'Claro (chip da viagem)'], vence: /vencimento em \*?(\d{2})\/(\d{2})\/(\d{4})/i },
  { id: 'sulamerica', de: 'grp-sousulamerica@sulamerica.com.br', assunto: 'Seu boleto SulAmérica Saúde Chegou',
    nomes: ['Plano de Saúde'], vence: /vencimento para o dia \*?(\d{2})\/(\d{2})\/(\d{4})/i },
  { id: 'escola', de: 'noreply@faturas.isaac.com.br', assunto: 'Seu vencimento está próximo',
    nomes: ['Escola Rafa + Taxa'], vence: /vencimento em \*?(\d{2})\/(\d{2})\/(\d{4})/i },
];
/* Devolve o vencimento (AAAA-MM-DD) se o assunto é o da cobrança e o texto traz a data; senão null. */
function parseCobranca(cfg, assunto, texto) {
  if (!semAcento(assunto).includes(semAcento(cfg.assunto))) return null;
  const m = String(texto || '').match(cfg.vence);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
}
/* Escolhe a despesa só se for inequívoco: mesma data de vencimento (uma só) ou, se a cobrança tem um único nome, a única do mês.
   Quem já tem 'LINK FATURA:' fica como está (primeiro e-mail ou link manual vale; evita juntar lembretes repetidos). */
function escolherDespesa(cfg, rows, due) {
  const iguais = (rows || []).filter(r => r.due_date === due);
  let r = null;
  if (iguais.length === 1) r = iguais[0];
  else if (!iguais.length && cfg.nomes.length === 1 && (rows || []).length === 1) r = rows[0];
  if (!r || /LINK FATURA:/.test(r.note || '')) return null;
  return r;
}

module.exports = { parseFaturaNubank, parseNibo, parseHubFenix, juntarLinks, urlEmail, parsePagamentoNubank, casarFaturaCartao, aplicarPagamentos, COBRANCAS, parseCobranca, escolherDespesa };
