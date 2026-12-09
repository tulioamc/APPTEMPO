// Fatura do cartão Nubank em PDF (V3.04.46). O e-mail "A fatura do seu cartão Nubank está fechada" traz o PDF todo mês;
// aqui o texto vira lançamentos do cartão (conta d660), no mesmo formato do OFX do cartão.
// lerLinhasPdf: PDF → linhas de texto (pdf.js, sem desenho). parseFaturaLinhas: linhas → lançamentos (função pura, testada).
const MESES = { JAN: 1, FEV: 2, MAR: 3, ABR: 4, MAI: 5, JUN: 6, JUL: 7, AGO: 8, SET: 9, OUT: 10, NOV: 11, DEZ: 12 };
const VALOR_RE = /([−-])?R\$\s*([\d.]+,\d{2})$/;
const num = (s) => Number(String(s).replace(/\./g, '').replace(',', '.'));

async function lerLinhasPdf(buffer) {
  const pdfjs = require('pdfjs-dist/legacy/build/pdf.js');
  try { globalThis.pdfjsWorker = globalThis.pdfjsWorker || require('pdfjs-dist/legacy/build/pdf.worker.js'); } catch (e) { /* o pdf.js acha sozinho */ }
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buffer), isEvalSupported: false, verbosity: 0, useSystemFonts: false }).promise;
  const out = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const tc = await (await doc.getPage(i)).getTextContent();
    const its = tc.items.filter(it => it.str && it.str.trim()).map(it => ({ x: it.transform[4], y: it.transform[5], s: it.str.trim() }));
    its.sort((a, b) => b.y - a.y || a.x - b.x);
    const linhas = [];
    its.forEach(it => { const l = linhas.find(l => Math.abs(l.y - it.y) <= 2.5); if (l) l.p.push(it); else linhas.push({ y: it.y, p: [it] }); });
    linhas.forEach(l => out.push(l.p.sort((a, b) => a.x - b.x).map(x => x.s).join(' | ')));
  }
  return out;
}

/* Linhas "14 NOV | •••• 5036 | Loja | R$ 30,00" viram lançamentos. O ano vem de "FATURA 10 DEZ 2026": mês depois do
   vencimento é do ano anterior (fatura de janeiro com compras de dezembro). Pagamentos da fatura ficam de fora (já estão
   no extrato da conta). "Compras de Alice…" marca o cartão adicional (vai na memo). */
function parseFaturaLinhas(linhas) {
  const cab = linhas.map(l => /FATURA \|?\s*(\d{2}) (\w{3}) (\d{4})/.exec(l)).find(Boolean);
  if (!cab) return null;
  const venc = { mes: MESES[cab[2].toUpperCase()], ano: Number(cab[3]) };
  // conferência: compras + IOF + outros lançamentos do resumo = soma do que foi lido
  const doResumo = (re) => { const m = linhas.map(l => re.exec(l)).find(Boolean); return m ? (m[1] ? -1 : 1) * num(m[2]) : null; };   // "Outros lançamentos" pode vir negativo (estorno)
  const partes = [doResumo(/^Total de compras de todos os cart[õo]es.*\| ([−-])?R\$ ([\d.]+,\d{2})$/), doResumo(/^IOF de compras internacionais \| ([−-])?R\$ ([\d.]+,\d{2})$/), doResumo(/^Outros lan[çc]amentos \| ([−-])?R\$ ([\d.]+,\d{2})$/)];
  const out = []; let quem = '', secao = 'compras';
  linhas.forEach(l => {
    if (/^Compras de (.+?) \| R\$/.test(l)) { quem = /^Compras de (.+?) \|/.exec(l)[1]; secao = 'compras'; return; }
    if (/^Pagamentos e Financiamentos/.test(l)) { secao = 'pagamentos'; quem = ''; return; }
    const m = /^(\d{2}) (JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ) \| (.+)$/.exec(l); if (!m) return;
    const v = VALOR_RE.exec(m[3]); if (!v) return;
    let desc = m[3].slice(0, v.index).replace(/\s*\|\s*$/, '').trim();
    const cartao = (/^•+\s*\|?\s*(\d{4}) \| /.exec(desc) || [])[1] || '';
    desc = desc.replace(/^•+\s*\|?\s*\d{4} \| /, '').replace(/\s*\|\s*/g, ' ').trim();
    if (secao === 'pagamentos' && /^Pagamento em /i.test(desc)) return;
    const mes = MESES[m[2]]; const ano = mes > venc.mes ? venc.ano - 1 : venc.ano;
    const valor = num(v[2]); const credito = !!v[1];
    out.push({ posted_on: `${ano}-${String(mes).padStart(2, '0')}-${m[1]}`, amount: credito ? valor : -valor, memo: quem ? `${desc} (${quem})` : desc, cartao });
  });
  const total = partes[0] == null ? null : Math.round(partes.reduce((t, x) => t + (x || 0), 0) * 100) / 100;
  const lido = Math.round(-out.reduce((t, x) => t + x.amount, 0) * 100) / 100;
  return { vencimento: `${venc.ano}-${String(venc.mes).padStart(2, '0')}`, total, lido, confere: total != null && Math.abs(total - lido) < 0.02, lancamentos: out };
}

/* Tira da lista o que já existe no banco (mesma conta, mesmo valor com 1 centavo de folga do arredondamento do IOF, até 2 dias de diferença); cada linha do banco
   só cobre uma linha da fatura, então duas compras iguais no mesmo dia continuam duas. */
function semDuplicados(lancs, existentes) {
  const usados = new Set(); const dia = (s) => new Date(s + 'T12:00:00Z').getTime();
  return lancs.filter(l => {
    const i = existentes.findIndex((e, k) => !usados.has(k) && Math.abs(Number(e.amount) - l.amount) < 0.015 && Math.abs(dia(e.posted_on) - dia(l.posted_on)) <= 2 * 864e5);
    if (i >= 0) { usados.add(i); return false; }
    return true;
  });
}

module.exports = { lerLinhasPdf, parseFaturaLinhas, semDuplicados };
