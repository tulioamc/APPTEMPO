/* =====================================================================
   INTEGRAÇÕES ENTRE AS PARTES DO APP (V3.00.36, pedido de 28/11)
   Cada função aqui liga duas partes que já existiam; a fonte de cada número continua uma só.
   ===================================================================== */

/* ---------- 3) DAS → conta "Imposto Simples" ----------
   A conta do mês do vencimento ganha o valor estimado (ou o da declaração, quando chega). Se não existir, é criada. */
function integDas(today) {
  if (typeof nfDasProximo !== 'function') return;
  const d = nfDasProximo(today); if (!(d.valor > 0)) return;
  const ym = d.vence.slice(0, 7);
  const conta = db.all('tempo_expenses').find(x => typeof nfEhDas === 'function' && nfEhDas(x) && ((x.due_date || '').slice(0, 7) === ym || x.month === ym));
  const v = Math.round(d.valor * 100) / 100;
  const nota = d.estimado ? (d.porNotas ? 'Valor estimado pelo Tempo (notas fiscais do mês passado × imposto médio)' : 'Valor estimado pelo Tempo (entradas do mês × imposto médio)') : 'Valor da declaração do Simples';
  if (!conta) {
    db.insert('tempo_expenses', { month: ym, kind: 'out', name: 'Imposto Simples', cat: 'EMPRESA/Impostos', note: nota, amount: null, amount_sug: v, due_date: d.vence, paid_on: null, status: 'Não pago', inst_no: null, inst_total: null, order: db.all('tempo_expenses').filter(x => x.month === ym).length }, true);
    if (SCAN_SEEN) SCAN_CHANGED = true;
  } else if (conta.amount == null && !['Pago', 'Não teve'].includes(conta.status) && Math.abs(Number(conta.amount_sug || 0) - v) > 0.5) {
    db.update('tempo_expenses', conta.id, { amount_sug: v, note: conta.note && !/Tempo|declaração/.test(conta.note) ? conta.note : nota }, true);
    if (SCAN_SEEN) SCAN_CHANGED = true;
  }
}

/* ---------- 12) Fee: horas usadas × limite do mês ---------- */
function feeUsoMes(clientId, ym) {
  const c = db.get('tempo_clients', clientId); if (!c) return null;
  const map = db.setting('feeByMonth', {}) || {}; const fl = db.setting('feeParties', {}) || {};
  const k = fl[`client:${c.id}`] ? `client:${c.id}` : (c.agency_id && fl[`agency:${c.agency_id}`] ? `agency:${c.agency_id}` : null); if (!k) return null;
  const val = Number(map[`${k}|${ym}`]) || 0, lim = Number(map[`${k}|${ym}|h`]) || 0;
  const ps = k.startsWith('client') ? db.all('tempo_projects').filter(p => p.client_id === c.id) : db.all('tempo_projects').filter(p => clientOf(p)?.agency_id === c.agency_id);
  const ids = new Set(ps.filter(p => statusName(p.payment_status_id) === 'Fee').map(p => p.id));
  const usedMs = db.all('tempo_time_entries').filter(e => ids.has(e.project_id) && entryStart(e) && ymd(entryStart(e)).slice(0, 7) === ym).reduce((t, e) => t + entryMs(e), 0);
  return { k, val, lim, usedH: usedMs / 36e5, nome: k.startsWith('client') ? c.name : (db.get('tempo_agencies', c.agency_id)?.name || c.name) };
}
function integFee(today) {
  const ym = today.slice(0, 7); const vistos = new Set();
  db.all('tempo_clients').forEach(c => { const u = feeUsoMes(c.id, ym); if (!u || !u.lim || vistos.has(u.k)) return; vistos.add(u.k);
    const pc = u.usedH / u.lim; if (pc < 0.8) return; const marco = pc >= 1 ? 100 : 80;
    addNotice({ kind: 'horas', key: `fee:${u.k}:${ym}:${marco}`, title: marco === 100 ? `Fee estourado: ${u.nome}` : `Fee em 80%: ${u.nome}`, body: `${fmtH(u.usedH * 36e5).replace(':', 'h')} de ${String(u.lim).replace('.', ',')} h do fee de ${ym.split('-').reverse().join('/')}.${marco === 100 ? ' As horas além do limite podem ser cobradas à parte.' : ''}`, data: {} }, true);
  });
}

/* ---------- 4) Proposta da rodada extra aprovada → entra no orçamento do projeto (e no fluxo de caixa) ---------- */
function integRodadaAprovada() {
  db.all('tempo_quotes').filter(q => q.calc && q.calc.extraDe && !q.calc.somado && statusName(q.status_id) === 'Aprovado' && Number(q.value) > 0).forEach(q => {
    const p = db.get('tempo_projects', q.calc.extraDe); if (!p) return;
    db.update('tempo_projects', p.id, { budget: (Number(p.budget) || 0) + Number(q.value) }, true);
    const prev = db.setting('previsoes', []) || [];
    if (prev.some(v => v.project_id === p.id && !v.recebido)) { const dt = new Date(); dt.setDate(dt.getDate() + 15); db.setSetting('previsoes', [...prev, { project_id: p.id, data: ymd(dt), valor: Number(q.value), recebido: false, nome: q.name }]); }
    db.update('tempo_quotes', q.id, { calc: { ...q.calc, somado: true } }, true);
    if (typeof logEvent === 'function') logEvent('project', p.id, 'milestone', `Rodada extra aprovada: +${fmtMoney(q.value)}`);
    if (SCAN_SEEN) SCAN_CHANGED = true;
  });
}

/* ---------- 6) Resumo da semana guardado (a análise de segunda lê o mesmo número) ---------- */
function integSemana(today) {
  if (typeof planoResumoSemana !== 'function') return;
  const r = planoResumoSemana(today); if (!r) return;
  const b = parseYmd(today); const seg = new Date(b); seg.setDate(b.getDate() - ((b.getDay() + 6) % 7));
  const k = 'resumoSemana:' + ymd(seg); const ant = db.setting(k, null);
  const v = { semana: ymd(seg), plan: +r.plan.toFixed(2), feito: +r.feito.toFixed(2), total: +r.total.toFixed(2), pct: r.pct, projetos: r.lista.map(x => ({ id: x.pid, nome: db.get('tempo_projects', x.pid)?.name || '', plan: +x.plan.toFixed(2), feito: +x.feito.toFixed(2) })) };
  if (!ant || ant.pct !== v.pct || ant.total !== v.total) db.setSetting(k, v);
}
ACTIONS['sem-proxima'] = (el) => {
  const n = db.get('tempo_notices', el.dataset.id); if (n) decideNotice(n, 'accepted', 'Viu a próxima semana');
  const d = new Date(); d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7)); PLANO.dia = ymd(d); PLANO.modo = 'semana'; go('plano');
};

function integScan(today) {
  [() => integDas(today), () => integFee(today), integRodadaAprovada, () => integSemana(today)].forEach(f => { try { f(); } catch (e) { console.warn('integração', e); } });
}

/* ---------- 5 e 11) Histórico do cliente na calculadora: retrabalho e hora real ---------- */
function cliRetrabalho(cid, meses = 12) {
  const desde = new Date(); desde.setMonth(desde.getMonth() - meses); const lim = desde.toISOString();
  const ps = db.all('tempo_projects').filter(p => p.client_id === cid); const byId = Object.fromEntries(ps.map(p => [p.id, p]));
  let tot = 0, ret = 0; const aj = [];
  db.all('tempo_time_entries').forEach(e => { const p = byId[e.project_id]; const s = entryStart(e); if (!p || !s || s < lim) return; const ms = entryMs(e); tot += ms;
    const t = e.task_id ? db.get('tempo_tasks', e.task_id) : null; if (t && typeof ehReuniaoTk === 'function' && ehReuniaoTk(t)) return;
    if (entryEhAjuste(e) || (p.completed_at && s > p.completed_at)) { ret += ms; aj.push(e); } });
  const rates = ps.filter(p => statusCat(p.status_id) === 'done').map(p => effectiveRate(p)).filter(Boolean);
  return { tot, ret, pct: tot ? ret / tot * 100 : 0, motivo: typeof ajMotivoPrincipal === 'function' ? ajMotivoPrincipal(aj) : null, hora: rates.length ? rates.reduce((a, b) => a + b, 0) / rates.length : null, n: rates.length };
}
function cliHistHTML(cid) {
  if (!cid) return '';
  const h = cliRetrabalho(cid); if (h.tot < 5 * 36e5) return '';
  const hora = Number(precoBase().hora) || 0; const out = [];
  if (h.pct >= 15) out.push(`<b>Retrabalho de ${Math.round(h.pct)}%</b> com este cliente no último ano. Considere 1 rodada a menos incluída ou somar uns ${Math.round(h.pct / 2)}% ao preço.${h.motivo ? ` Motivo que mais pesou: ${h.motivo.nome} (${h.motivo.pct}%).` : ''}`);
  if (h.hora && hora && h.hora < hora * 0.8) out.push(`<b>Hora real de ${fmtMoney0(h.hora)}</b> nos ${h.n} projeto(s) concluído(s) deste cliente, abaixo da sua hora (${fmtMoney0(hora)}). Estime mais horas ou suba o preço.`);
  return out.length ? `<div class="subtle-box small stack" style="gap:6px" data-tip="Calculado com os seus registros deste cliente nos últimos 12 meses">${out.map(x => `<span>${x}</span>`).join('')}</div>` : '';
}

/* ---------- 8) Proposta → simulador "E se…" ---------- */
ACTIONS['qt-ese'] = (el) => {
  if (typeof axEseIni !== 'function') return;
  /* no orçamento simplificado, lê o valor e as horas que estão no formulário agora */
  const box = el.closest('.modal, .layer-box, [class*="layer"]') || document; const num = (x) => Number(String(x || '').replace(/[^\d,.-]/g, '').replace(/\.(?=\d{3})/g, '').replace(',', '.')) || 0;
  const h = Number(el.dataset.h) || num(box.querySelector('[data-q="est_hours"]')?.value), v = Number(el.dataset.v) || num(box.querySelector('[data-q="value"]')?.value);
  const n = box.querySelector('[data-q="name"]')?.value || el.dataset.n || 'Esta proposta';
  AX.ese = null; const s = axEseIni(); s.projs = [{ n, h, v }];
  try { while (layers.length) closeLayer(layers[layers.length - 1]); } catch (e) {}
  AN.tipo = 'ese'; go('analises');
};

/* ---------- 7) Sobra do caixa PJ → PF ----------
   O que sobra no mês (entradas previstas − contas − DAS) e pode ir para a PF / caixinhas; guarda 1 mês de contas da PJ como reserva. */
function finSobraMes() {
  try {
    const hoje = new Date(); const ym = ymd(hoje).slice(0, 7);
    const recebido = db.all('tempo_payments').filter(x => (x.date || '').slice(0, 7) === ym).reduce((t, x) => t + (Number(x.amount) || 0), 0);
    const { prev } = finPrevisto([ym]);
    const contas = db.all('tempo_expenses').filter(r => r.kind !== 'in' && r.month === ym && !(typeof nfEhDas === 'function' && nfEhDas(r)) && /EMPRESA/i.test(r.cat || '')).reduce((t, r) => t + (Number(r.amount ?? r.amount_sug) || 0), 0);
    const pct = (() => { const m = typeof nfMediaImposto3m === 'function' ? nfMediaImposto3m() : null; return m ? m.pct : Number(db.setting('impostoPct', 6)) || 6; })();
    const reservaImp = (recebido + prev[ym]) * pct / 100;   // DAS do mês que vem, sobre o que entra neste mês
    const sobra = recebido + prev[ym] - contas - reservaImp;
    return { recebido, previsto: prev[ym], contas, reservaImp, sobra };
  } catch (e) { return null; }
}
function finSobraHTML(curto = false) {
  const s = finSobraMes(); if (!s) return '';
  const tip = `Recebido no mês ${fmtMoney0(s.recebido)} + a receber ${fmtMoney0(s.previsto)} − contas da empresa ${fmtMoney0(s.contas)} − imposto deste mês (DAS que vence no mês que vem) ${fmtMoney0(s.reservaImp)}`;
  return `<div class="row between small" style="gap:8px;flex-wrap:wrap" data-tip="${esc(tip)}"><span>${curto ? 'Pode vir da PJ neste mês' : 'Dá para passar para a PF neste mês'}</span><b class="mono" style="color:var(${s.sobra >= 0 ? '--ok' : '--danger'})">${fmtMoney0(Math.max(0, s.sobra))}</b></div>${s.sobra < 0 ? `<div class="small muted">O mês fecha no negativo na PJ (${fmtMoney0(s.sobra)}): melhor não transferir.</div>` : ''}`;
}

/* ---------- 1) Melhor horário ---------- */
function melhorHorario() {
  const k = 'melhorHorario'; const c = db.setting(k, null); const hoje = ymd(new Date());
  if (c && c.dia === hoje) return c.ini != null ? c : null;
  let ini = null;
  try { const d = axHorariosDados(90); if (d.nDias >= 5) { let mv = -1; for (let h = 6; h <= 21; h++) { const v = d.porHora[h] + d.porHora[h + 1] + d.porHora[h + 2]; if (v > mv) { mv = v; ini = h; } } } } catch (e) {}
  const v = { dia: hoje, ini, fim: ini != null ? ini + 3 : null }; db.setSetting(k, v); return ini != null ? v : null;
}
