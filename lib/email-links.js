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

/* Acrescenta 'LINK FATURA: url' (e a URL do e-mail) sem apagar nada e sem repetir o que já está na note. */
function juntarLinks(note, urls) {
  let n = String(note || '');
  for (const u of urls.filter(Boolean)) {
    if (n.includes(u)) continue;
    n = !n ? `LINK FATURA: ${u}` : (/LINK FATURA:/.test(n) && u.includes('mail.google.com') ? `${n} · ${u}` : `${n} · LINK FATURA: ${u}`);
  }
  return n;
}

module.exports = { parseFaturaNubank, parseNibo, juntarLinks, urlEmail };
