/* NOTAS FISCAIS (NFS-e) RECEBIDAS PELO WHATSAPP → TABELA DE REEMBOLSOS
   O app do Mac envia só o nome do contato e o texto do PDF (window.TempoBridge.reportNfse).
   Mês da linha = janela de datas (20 do mês anterior a 19 do mês atual).
   Cada arquivo vira um aviso (chave única), então não duplica. Valor real só entra com a sua confirmação. */

/* Contato do WhatsApp → nome da linha na tabela de reembolsos. */
const NFSE_CONTATO_LINHA = {
  'Carol AT': 'Sarah',
  'Dra Raquel Barreto Psicopedagoga': 'Raquel',
  'Aloma Consultório': 'Aloma',
  'Erika Gomes (Clau/Aconchego)': 'Claudiane',
  'Homero Futebol/ Bicicleta/ Skate': 'Homero',
  'ARGOS FINANCEIRO HUGO VIANA': 'Patrícia',
  // dentista do Rafa: só comprovante (não tem nota nem reembolso); pode vir de qualquer uma das duas conversas
  'Cristiana da Fonte (Dentista Rafa)': 'Dentista',
  'CrescerOdonto Dentista': 'Dentista'
};
/* Nome da conversa sem diferença de maiúsculas, acentos, espaços e marcas invisíveis do WhatsApp. */
const nfseChave = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const nfseLinhaDoContato = (contato) => { const k = nfseChave(contato); const e = Object.entries(NFSE_CONTATO_LINHA).find(([n]) => nfseChave(n) === k); return e ? e[1] : null; };

/* Lê os campos da nota a partir do texto do PDF. Retorna null se não for NFS-e. */
function nfseParse(texto) {
  const t = String(texto || '');
  // A chave tem 44 dígitos. No PDF vem colada; na foto, o leitor de texto quebra em grupos com espaços e pontos.
  const bruta = (t.match(/CHAVE DE ACESSO[^\n]*?NFS-?e[\s\S]{0,20}?((?:\d[\s.]{0,3}){44})/i) || [])[1];
  const chave = bruta ? bruta.replace(/\D/g, '') : null;
  const comp = t.match(/COMPET[ÊE]NCIA DA NFS-?e[\s\S]{0,120}?(\d{2})\/(\d{2})\/(\d{4})/i);
  // Foto de nota: sem a chave inteira, ainda vale se o documento se identificar como NFS-e (o mês vem da data da mensagem).
  const ehNota = /NFS-?e|NOTA FISCAL DE SERVI/i.test(t);
  if ((!chave || chave.length !== 44) && !(ehNota && comp)) {
    if (!ehNota) return null;
  }
  const antes = t.split(/INFORMAÇÕES COMPLEMENTARES/i)[0];
  const valores = [...antes.matchAll(/R\$\s?([\d.]+,\d{2})/g)].map(m => Number(m[1].replace(/\./g, '').replace(',', '.')));
  const valor = valores.length ? Math.max(...valores) : null;
  const linhas = t.split('\n'); const i = linhas.findIndex(l => /Nome \/ Nome Empresarial/i.test(l));
  const prest = i >= 0 ? ((linhas.slice(i + 1).find(l => l.trim()) || '').trim().split(/\s{2,}/)[0] || '') : '';
  if (valor === null) return null;   // sem valor não há o que lançar
  return { chave: chave && chave.length === 44 ? chave : null, prestador: prest.trim(), valor,
           ym: comp ? `${comp[3]}-${comp[2]}` : null, day: comp ? `${comp[3]}-${comp[2]}-${comp[1]}` : null };
}

/* Mês da linha pela janela: nota/comprovante de 20 do mês anterior a 19 do mês atual entra no mês atual. */
function nfseJanelaMes(iso) {
  const [y, m, d] = String(iso || '').split('-').map(Number);
  if (!y) return null;
  let yy = y, mm = m;
  if (d >= 20) { mm++; if (mm > 12) { mm = 1; yy++; } }
  return `${yy}-${String(mm).padStart(2, '0')}`;
}
/* Acrescenta uma linha de link na Anotação, sem repetir. */
function nfseNota(rowId, rotulo, caminho) {
  if (!caminho) return;
  const r = db.get('tempo_reimb_rows', rowId); if (!r) return;
  const atual = Array.isArray(r.files) ? r.files : [];
  // o Mac escreve acentos de outro jeito (í em duas partes): compara pela forma normalizada
  const nfc = (x) => String(x || '').normalize('NFC');
  caminho = nfc(caminho);
  if (atual.some(f => nfc(f.path) === caminho)) return;
  const tipo = rotulo === 'LINK NF' ? 'nota' : 'comprovante';
  db.update('tempo_reimb_rows', rowId, { files: [...atual, { tipo, path: caminho }] }, true);
}
const nfseIsoBR = (txt) => {
  const t = String(txt || ''); const m = t.match(/(\d{2})\/(\d{2})\/(\d{4})/); if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  // comprovante do Nubank: "06 DEZ 2026 - 23:37:09"
  const meses = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
  const n = t.toUpperCase().match(/\b(\d{1,2})\s+(JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)\.?\s+(\d{4})\b/);
  return n ? `${n[3]}-${String(meses.indexOf(n[2]) + 1).padStart(2, '0')}-${n[1].padStart(2, '0')}` : null;
};
const nfseValorBR = (txt) => { const v = [...String(txt || '').matchAll(/R\$\s?([\d.]+,\d{2})/g)].map(m => Number(m[1].replace(/\./g, '').replace(',', '.'))); return v.length ? v[0] : null; };

/* Linha do contato no mês (cria se não existir, sem valor real). */
function nfseLinha(nome, ym, criar) {
  const achar = () => db.all('tempo_reimb_rows').find(r => r.month === ym && r.name === nome);
  const r = achar(); if (r || !criar) return r || null;
  if (typeof rbSeedMonth === 'function' && !db.all('tempo_reimb_rows').some(x => x.month === ym)) { rbSeedMonth(ym); const s = achar(); if (s) return s; }   // mês novo já nasce com as terapeutas do anterior, zeradas
  db.insert('tempo_reimb_rows', { month: ym, name: nome, note: '', date: `${ym}-10`, order: db.all('tempo_reimb_rows').filter(x => x.month === ym).length, amount: null,
    pay_id: rbStatusId('reimb_pay', 'a Pagar'), refund_id: rbStatusId('reimb_refund', 'Requisitar'), req_id: rbStatusId('reimb_req', 'a Fazer') }, true);
  return achar();
}
const nfseIgual = (a, b) => a !== null && a !== undefined && b !== null && b !== undefined && Math.abs(Number(a) - Number(b)) < 0.005;

/* Mês do comprovante (regra do Tulio, 28/12): só vai para o mês da janela se o mês anterior já estiver pago (ou não tiver linha).
   Anterior em aberto: fica no mês em que o valor bate, começando pelo anterior. Se não bater em nenhum, propõe o anterior e o aviso pergunta. */
function nfseMesComprovante(nome, janela, valor) {
  const [y, m] = janela.split('-').map(Number);
  const antes = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
  const aberta = (ym) => { const r = nfseLinha(nome, ym, false); return r && rbName('reimb_pay', r.pay_id) !== 'Pago' ? r : null; };
  const bate = (r) => !!r && nfseIgual(r.amount || r.suggested_amount, valor);
  const anterior = aberta(antes);
  if (!anterior || bate(anterior)) return anterior ? antes : janela;
  return bate(aberta(janela)) ? janela : antes;
}

/* Aplica o que o aviso propõe (botão "Usar" do aviso, ou direto quando o valor já bate). */
function nfseAplicar(d) {
  const row = nfseLinha(d.nome, d.ym, true); if (!row) return false;
  if (d.tipo === 'comprovante') {
    const pago = rbStatusId('reimb_pay', 'Pago');
    db.update('tempo_reimb_rows', row.id, { pay_id: pago || row.pay_id, paid_on: d.pagoEm || row.paid_on || null, ...(!row.amount && d.valor ? { amount: d.valor, suggested_amount: null } : {}) }, true);
    nfseNota(row.id, 'LINK PAGAMENTO', d.arquivo);
  } else {
    db.update('tempo_reimb_rows', row.id, { amount: d.valor, suggested_amount: null }, true);
    nfseNota(row.id, 'LINK NF', d.arquivo);
  }
  return true;
}
ACTIONS['nfse-usar'] = (el) => {
  const n = db.get('tempo_notices', el.dataset.id); if (!n) return;
  if (nfseAplicar(n.data || {})) { decideNotice(n, 'accepted', n.data.tipo === 'comprovante' ? 'Marcado como Pago' : 'Valor da nota usado'); toast('Lançado em Reembolsos'); }
  db.emit();
};

/* ---- COMPROVANTES DE ENTRADA (quem paga você: Pedro, Amanda) → linha de Entradas em Finanças (25/11) ----
   Pedro: o comprovante liga sozinho à linha dele que tem o mesmo valor (marca Recebido e deixa o link na Anotação).
   Amanda: manda outros comprovantes além da mensalidade do Rafa, então sempre pergunta antes de ligar. */
const NFSE_ENTRADAS = [
  { contato: 'pedro melo', nome: 'Pedro', linha: /pedro|leko|nuvem/i, pergunta: false },
  { contato: 'amanda godoy', nome: 'Amanda', linha: /amanda/i, pergunta: true }
];
const nfseEntradaDoContato = (contato) => { const k = nfseChave(contato); return NFSE_ENTRADAS.find(e => k.includes(e.contato)) || null; };
/* Linha de entrada em aberto do contato mais perto da data do comprovante. igual = só as que têm o mesmo valor. */
function nfseEntradaLinha(ent, valor, dia, igual) {
  const t0 = new Date((dia || ymd(new Date())) + 'T12:00').getTime();
  const lista = db.all('tempo_expenses').filter(r => r.kind === 'in' && ent.linha.test(r.name || '') && r.status !== 'Recebido' && r.status !== 'Não teve'
    && (!igual || nfseIgual(r.amount ?? r.amount_sug, valor)));
  const dist = (r) => Math.abs(new Date((r.due_date || `${r.month}-10`) + 'T12:00').getTime() - t0);
  return lista.sort((a, b) => dist(a) - dist(b))[0] || null;
}
function nfseEntradaAplicar(d) {
  const r = db.get('tempo_expenses', d.linha); if (!r) return false;
  const link = d.arquivo ? `LINK COMPROVANTE: ${String(d.arquivo).normalize('NFC')}` : '';
  const nota = link && !String(r.note || '').includes(link) ? [String(r.note || '').trim(), link].filter(Boolean).join(' · ') : r.note;
  const valor = d.valor ?? r.amount ?? r.amount_sug;
  const antes = { ...r };
  db.update('tempo_expenses', r.id, { status: 'Recebido', paid_on: d.pagoEm || ymd(new Date()), amount: valor, amount_sug: null, note: nota }, true);
  if (typeof exSyncPayment === 'function') exSyncPayment(antes, db.get('tempo_expenses', r.id));   // linha ligada a projeto: vira pagamento do projeto
  return true;
}
function nfseEntradaReport(it, ent) {
  if (it.tipo !== 'comprovante') return;
  const chave = 'comp-ent:' + it.id;
  if (db.all('tempo_notices').some(x => x.key === chave)) return;
  const valor = nfseValorBR(it.texto), pagoEm = nfseIsoBR(it.texto) || it.data;
  const d = { entrada: true, tipo: 'comprovante', nome: ent.nome, valor, pagoEm, arquivo: it.arquivo || null, linha: null };
  const exata = valor ? nfseEntradaLinha(ent, valor, pagoEm, true) : null;
  if (exata && !ent.pergunta) {
    d.linha = exata.id; nfseEntradaAplicar(d);
    addNotice({ kind: 'reembolso', key: chave, title: `Comprovante de ${ent.nome}: ${fmtMoney(valor)} · ligado à entrada`, body: `Linha "${exata.name}" marcada como Recebido em ${fmtDate(pagoEm)}. O link do arquivo está na Anotação.`, entity: 'expense', data: { ...d, info: true } });
    return;
  }
  const alvo = exata || nfseEntradaLinha(ent, valor, pagoEm, false);
  d.linha = alvo ? alvo.id : null;
  const onde = alvo ? `Ligar à linha "${alvo.name}" (${typeof rbLabel === "function" ? rbLabel(alvo.month) : alvo.month})?` : 'Não achei linha de entrada em aberto para ligar.';
  addNotice({ kind: 'nfse', key: chave, title: `Comprovante de ${ent.nome}: ${fmtMoney(valor) || 'valor não lido'}`, body: `${ent.pergunta ? 'Ela também manda outros comprovantes. ' : ''}${onde}${valor && alvo && !nfseIgual(alvo.amount ?? alvo.amount_sug, valor) ? ` A linha está com ${fmtMoney(alvo.amount ?? alvo.amount_sug) || 'valor vazio'}; ao ligar, vale o valor do comprovante.` : ''}`, entity: 'expense', data: d });
}
ACTIONS['nfse-entrada-usar'] = (el) => {
  const n = db.get('tempo_notices', el.dataset.id); if (!n) return;
  if (nfseEntradaAplicar(n.data || {})) { decideNotice(n, 'accepted', 'Ligado à entrada'); toast('Comprovante ligado: linha marcada como Recebido.'); }
  else toast('Não achei a linha para ligar.');
  db.emit();
};

/* Chamado pelo app do Mac: [{ id, contato, tipo: 'nota' | 'comprovante', texto, data, arquivo }].
   Devolve os ids recebidos, para o Mac não reenviar. Nada entra como valor real sem confirmação,
   exceto quando só confirma o que já está na linha (mesmo valor). */
function nfseReport(itens) {
  if (!Array.isArray(itens) || !db.loaded) return [];
  const recebidos = [];
  itens.forEach(it => {
    try {
      /* grupo "tempo": tudo o que você joga lá (protocolos de reembolso etc.) */
      if (nfseChave(it.contato) === 'tempo' || it.tipo === 'tempo') { if (typeof tempoReport === 'function') tempoReport(it); recebidos.push(it.id); return; }
      /* conversa com a Alyne (Fênix): são as notas EMITIDAS por você; vão para Notas fiscais (mesma leitura da pasta do iCloud) */
      if (/alyne|fenix/.test(nfseChave(it.contato))) { if (typeof nfReport === 'function') nfReport([{ id: it.id, arquivo: it.arquivo || '', texto: it.texto || '' }], []); recebidos.push(it.id); return; }
      if (it.tipo === 'energia') { energiaReport(it); recebidos.push(it.id); return; }
      if (it.tipo === 'plano') { if (typeof planoAliceReport === 'function') planoAliceReport(it); recebidos.push(it.id); return; }
      const ent = nfseEntradaDoContato(it.contato);
      if (ent) { nfseEntradaReport(it, ent); recebidos.push(it.id); return; }
      const nome = nfseLinhaDoContato(it.contato);
      const janela = nfseJanelaMes(it.data), ym = janela;
      if (!nome || !ym) { recebidos.push(it.id); return; }
      const visto = (chave) => db.all('tempo_notices').some(x => x.key === chave);
      // já lançado antes (ex.: "Reler notas" no Mac): não avisa de novo, só põe o link do arquivo na linha que existir
      const soLink = (rotulo) => { const r = nfseLinha(nome, ym, false); if (r) nfseNota(r.id, rotulo, it.arquivo); };
      const base = { tipo: it.tipo, nome, ym, arquivo: it.arquivo || null };

      if (it.tipo === 'comprovante') {
        const chave = 'comp:' + it.id;
        const ja = db.all('tempo_notices').find(x => x.key === chave);
        if (ja) { const r = nfseLinha(nome, ja.data?.ym || janela, false); if (r) nfseNota(r.id, 'LINK PAGAMENTO', it.arquivo); }   // já lançado: o link vai para o mês em que ele entrou
        else {
          const valor = nfseValorBR(it.texto);
          const ym = nfseMesComprovante(nome, janela, valor);
          const d = { ...base, ym, valor, pagoEm: nfseIsoBR(it.texto) || it.data };
          const row = nfseLinha(nome, ym, false);
          const jaPago = row && rbName('reimb_pay', row.pay_id) === 'Pago';
          // bate com o valor da linha OU com o valor que a nota já deixou como sugestão (nota e comprovante iguais = confirmado)
          const bateNota = row && !row.amount && nfseIgual(row.suggested_amount, valor);
          if (row && !jaPago && (nfseIgual(row.amount, valor) || bateNota)) {
            // mesmo valor da linha: é o pagamento dela
            nfseAplicar(d);
            addNotice({ kind: 'reembolso', key: chave, title: `Comprovante de ${nome}: ${fmtMoney(valor)} · marcado como Pago`, body: `Pago em ${fmtDate(d.pagoEm)} · ${rbLabel(ym)}. O valor bateu com a linha.`, entity: 'reimb', data: { ...d, info: true } });
          } else {
            const motivo = !row ? 'não há linha desse contato no mês' : jaPago ? 'a linha já está como Pago' : row.amount ? `a linha tem ${fmtMoney(row.amount)}` : row.suggested_amount ? `a nota diz ${fmtMoney(row.suggested_amount)}, diferente do comprovante` : 'a linha está sem valor';
            addNotice({ kind: 'nfse', key: chave, title: `Comprovante de ${nome}: ${fmtMoney(valor) || 'valor não lido'}`, body: `${rbLabel(ym)} · ${motivo}. Confirme para marcar como Pago em ${fmtDate(d.pagoEm)}.`, entity: 'reimb', data: d });
          }
        }
        recebidos.push(it.id); return;
      }

      const n = nfseParse(it.texto);
      if (!n) {
        // nota que não deu para ler: avisa em vez de sumir calada
        const erro = 'nfse-erro:' + it.id;
        if (!visto(erro)) addNotice({ kind: 'reembolso', key: erro, title: `Nota de ${nome}: não consegui ler`, body: `${rbLabel(ym)} · chegou pelo WhatsApp, mas o valor não foi lido. Lance na mão em Reembolsos.`, entity: 'reimb', data: { ...base } });
        recebidos.push(it.id); return;
      }
      // nota lida de foto não tem a chave: a identidade do arquivo (sha) faz as vezes dela, então também não duplica
      const chave = n.chave ? 'nfse:' + n.chave : 'nfse-foto:' + it.id;
      if (visto(chave)) soLink('LINK NF');
      else {
        const d = { ...base, valor: n.valor, chave: n.chave };
        const row = nfseLinha(nome, ym, true);
        nfseNota(row.id, 'LINK NF', it.arquivo);
        if (!n.chave) {
          // veio de foto: o valor pode ter sido lido errado, então nunca entra sozinho
          if (!row.amount) db.update('tempo_reimb_rows', row.id, { suggested_amount: n.valor }, true);
          addNotice({ kind: 'nfse', key: chave, title: `Nota de ${nome} (foto): ${fmtMoney(n.valor)}`, body: `${rbLabel(ym)} · lida de uma foto, confira o valor antes de usar${row.amount ? ` · a linha tem ${fmtMoney(row.amount)}` : ''}.`, entity: 'reimb', data: d });
        } else if (nfseIgual(row.amount, n.valor)) {
          addNotice({ kind: 'reembolso', key: chave, title: `Nota de ${nome} lida: ${fmtMoney(n.valor)}`, body: `${n.prestador || 'Prestador'} · ${rbLabel(ym)}. O valor já estava na linha.`, entity: 'reimb', data: { ...d, info: true } });
        } else {
          // sem valor real na linha: mostra o da nota em cinza até você confirmar
          if (!row.amount) db.update('tempo_reimb_rows', row.id, { suggested_amount: n.valor }, true);
          addNotice({ kind: 'nfse', key: chave, title: `Nota de ${nome}: ${fmtMoney(n.valor)}`, body: `${n.prestador || 'Prestador'} · ${rbLabel(ym)}${row.amount ? ` · a linha tem ${fmtMoney(row.amount)}` : ''}. Confirme para usar o valor da nota.`, entity: 'reimb', data: d });
        }
      }
      recebidos.push(it.id);
    } catch (e) { console.warn('nfseReport', e); }
  });
  db.emit();
  return recebidos;
}

/* Plano de saúde da Alice (PDF que ela manda no WhatsApp): o Mac guarda no iCloud e manda { arquivo, codigo, data }.
   Liga à despesa "Plano Saúde Alice" do mês do recebimento: pílula "Plano" (abre o arquivo) e o código para abrir o PDF na anotação. */
const PLANO_ALICE = 'Plano Saúde Alice';
function planoAliceReport(it) {
  const ym = String(it.data || '').slice(0, 7);
  const nfc = (x) => String(x || '').normalize('NFC');
  const r = (db.all('tempo_expenses') || []).find(x => x.month === ym && x.name === PLANO_ALICE);
  if (!r) {
    if (typeof addNotice === 'function') addNotice({ kind: 'reembolso', key: 'plano-alice:' + it.id, title: 'Plano da Alice chegou, mas não achei a despesa', body: `Não há "${PLANO_ALICE}" em ${ym}. O arquivo está no iCloud${it.codigo ? ` · código ${it.codigo}` : ''}.`, data: { arquivo: it.arquivo || null, ym, despesa: PLANO_ALICE } });
    return false;
  }
  const partes = String(r.note || '').split(/\s*·\s*/).filter(Boolean);
  const caminho = nfc(it.arquivo);
  if (caminho && !partes.some(p => nfc(p).includes(caminho))) partes.push(`LINK PLANO: ${caminho}`);
  const cod = it.codigo ? `CÓDIGO: ${it.codigo}` : '';
  if (cod && !partes.some(p => p.trim() === cod)) partes.push(cod);
  const nota = partes.join(' · ');
  if (nota !== String(r.note || '')) db.update('tempo_expenses', r.id, { note: nota });
  return true;
}

/* Conta de luz (PDF que o Hudson repassa no WhatsApp): o Mac guarda no iCloud e manda { arquivo, texto, data }.
   Vale o que está na conta: valor e vencimento vão para a despesa "Energia" do mês do vencimento (linha já Paga só ganha o link).
   Sem ler valor e vencimento, não mexe em nada: só avisa. */
function energiaParse(texto) {
  const t = String(texto || '').replace(/\s+/g, ' ');
  const v = t.match(/vencimento.{0,80}?(?<!\d)(\d{2})\/(\d{2})\/(\d{4})/i);
  const q = t.match(/(?:total a pagar|valor a pagar|valor do documento)[^,]{0,80}?(?<![\d.\/])(\d{1,3}(?:\.\d{3})*,\d{2})(?!\d)/i);
  return { vence: v ? `${v[3]}-${v[2]}-${v[1]}` : null, valor: q ? Number(q[1].replace(/\./g, '').replace(',', '.')) : null };
}
function energiaReport(it) {
  const chave = 'energia:' + it.id;
  const visto = db.all('tempo_notices').some(x => x.key === chave);
  const avisar = (title, body) => { if (!visto && typeof addNotice === 'function') addNotice({ kind: 'reembolso', key: chave, title, body, data: { arquivo: it.arquivo || null } }); };
  const { vence, valor } = energiaParse(it.texto);
  if (!vence || !valor) { avisar('Conta de luz do Hudson: não consegui ler', 'O PDF chegou pelo WhatsApp, mas não li valor e vencimento. Confira o arquivo no iCloud e lance em Energia.'); return false; }
  const ym = vence.slice(0, 7);
  const r = (db.all('tempo_expenses') || []).find(x => x.month === ym && x.name === 'Energia');
  if (!r) { avisar(`Conta de luz: ${fmtMoney(valor)}, mas não achei a despesa`, `Não há "Energia" em ${ym}. O arquivo está no iCloud.`); return false; }
  const nfc = (x) => String(x || '').normalize('NFC');
  const patch = {};
  const caminho = nfc(it.arquivo);
  if (caminho && !nfc(r.note).includes(caminho)) patch.note = [r.note, `LINK FATURA: ${caminho}`].filter(Boolean).join(' · ');
  // arquivo já tratado antes (ex.: "Reler" no Mac): não desfaz o que você tenha corrigido na mão
  if (!visto && r.status !== 'Pago') {
    if (Number(r.amount) !== valor) patch.amount = valor;
    if (r.due_date !== vence) patch.due_date = vence;
    const antes = r.amount != null && Number(r.amount) !== valor ? ` Antes estava ${fmtMoney(Number(r.amount))}.` : '';
    avisar(`Conta de luz do Hudson: ${fmtMoney(valor)}`, `Vence ${fmtDate(vence)} · lançada em Energia.${antes} Confira com o PDF.`);
  }
  if (Object.keys(patch).length) db.update('tempo_expenses', r.id, patch);
  return true;
}
