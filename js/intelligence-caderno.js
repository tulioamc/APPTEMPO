/* =====================================================================
   TEMPO INTELLIGENCE — caderno (V3.04.43)
   O app faz as contas (tempo real por etapa, R$/hora por cliente, ajustes, atraso de pagamento, programas por etapa,
   ritmo) e o Sonnet escreve o caderno: um resumo SEMANAL (a cada 7 dias) e um GERAL DO MÊS (no começo de cada mês,
   sobre o mês que fechou). Decisão do Tulio (08/12): Sonnet só nessas duas, nada diário.
   Guardado em tempo_settings 'iaCaderno' = { semanal:{em,texto}, mensal:{em,mes,texto}, correcoes }.
   O caderno e as correções entram no prompt de toda conversa (ficam no cache da API).
   ===================================================================== */
const IA_CAD_KEY = 'iaCaderno';
const iaCad = () => db.setting(IA_CAD_KEY, {}) || {};
const iaCadSalva = (patch) => db.setSetting(IA_CAD_KEY, { ...iaCad(), ...patch });
const iaDec = (ms) => Math.round(ms / 36e5 * 10) / 10;
/* nome-base de uma etapa: tira "(Ajuste 01)", números de versão e datas para juntar tarefas iguais de projetos diferentes */
const iaEtapaBase = (n) => iaNorm(n).replace(/\(ajuste[^)]*\)/g, '').replace(/\b(v?\d+|\d{1,2}\/\d{1,2}(\/\d{2,4})?)\b/g, '').replace(/[·\-–—:]+/g, ' ').replace(/\s+/g, ' ').trim();

function iaFatos({ de, ate } = {}) {
  const b = ate ? new Date(ate + 'T23:59:59').getTime() : Date.now();
  const a = de ? new Date(de + 'T00:00:00').getTime() : b - 120 * 864e5;
  const dentro = (e) => (e.segments || []).some(s => { const t = new Date(s.s).getTime(); return t >= a && t <= b; });
  const entradas = db.all('tempo_time_entries').filter(e => e.state === 'done' && dentro(e));
  const msDe = (e) => (typeof entryMs === 'function' ? entryMs(e) : iaTrechos(e, 0, Infinity).reduce((s, [x, y]) => s + y - x, 0));

  // 1) tempo real × estimado por etapa (tarefas principais com tempo registrado no período)
  const porTarefa = {}; entradas.forEach(e => { if (!e.task_id) return; const t = db.get('tempo_tasks', e.task_id); const id = t && t.parent_id ? t.parent_id : e.task_id; porTarefa[id] = (porTarefa[id] || 0) + msDe(e); });
  const etapas = {};
  Object.entries(porTarefa).forEach(([id, ms]) => {
    const t = db.get('tempo_tasks', id); if (!t || ms < 10 * 60000) return;
    const k = iaEtapaBase(t.name); if (!k) return;
    const wt = db.get('tempo_work_types', t.work_type_id || db.get('tempo_projects', t.project_id)?.work_type_id)?.name || '';
    const g = etapas[k] || (etapas[k] = { etapa: t.name.replace(/\s*\(Ajuste[^)]*\)/i, ''), tipos: new Set(), n: 0, real: [], est: [], ajustes: 0 });
    g.n++; g.real.push(ms); if (t.est_min) g.est.push(t.est_min * 60000); if (/\(ajuste/i.test(t.name)) g.ajustes++; if (wt) g.tipos.add(wt);
  });
  const med = (l) => l.length ? l.reduce((s, x) => s + x, 0) / l.length : 0;
  const etapasL = Object.values(etapas).filter(g => g.n >= 2).sort((x, y) => y.n - x.n).slice(0, 25)
    .map(g => ({ etapa: g.etapa, vezes: g.n, tipos: [...g.tipos].slice(0, 3), media_real: fmtH(med(g.real)), mediana_real: fmtH(iaMediana(g.real)), media_estimada: g.est.length ? fmtH(med(g.est)) : null, estouro_pct: g.est.length ? Math.round((med(g.real) / med(g.est) - 1) * 100) : null, ajustes: g.ajustes }));

  // 2) clientes: horas, R$/hora dos projetos com horas, ajustes
  const cli = {};
  entradas.forEach(e => { const p = db.get('tempo_projects', e.project_id); const c = p && db.get('tempo_clients', p.client_id); if (!c) return; const g = cli[c.id] || (cli[c.id] = { cliente: c.name, agencia: iaAgNome(c.agency_id), ms: 0, projetos: new Set() }); g.ms += msDe(e); g.projetos.add(p.id); });
  const clientes = Object.values(cli).map(g => {
    const ps = [...g.projetos].map(id => db.get('tempo_projects', id)).filter(Boolean);
    const valor = ps.reduce((s, p) => s + (Number(p.budget) || paidOf(p) || 0), 0); const msTot = ps.reduce((s, p) => s + projectMs(p.id), 0);
    const ajustes = db.all('tempo_tasks').filter(t => g.projetos.has(t.project_id) && /\(ajuste/i.test(t.name)).length;
    return { cliente: g.cliente, agencia: g.agencia, horas_no_periodo: fmtH(g.ms), projetos: ps.length, rs_hora: msTot > 36e5 && valor ? Math.round(valor / (msTot / 36e5)) : null, ajustes, ajustes_por_projeto: ps.length ? Math.round(ajustes / ps.length * 10) / 10 : 0 };
  }).sort((x, y) => (y.projetos - x.projetos)).slice(0, 25);

  // 3) pagamento: dias entre a conclusão (ou prazo) e cada pagamento, por cliente; em aberto vencido
  const pag = {};
  db.all('tempo_payments').filter(x => { const t = new Date(x.date + 'T12:00').getTime(); return t >= a - 120 * 864e5 && t <= b; }).forEach(x => {
    const p = db.get('tempo_projects', x.project_id); const c = p && db.get('tempo_clients', p.client_id); if (!c) return;
    const ref = p.completed_at ? p.completed_at.slice(0, 10) : p.deadline; if (!ref) return;
    const dias = Math.round((new Date(x.date + 'T12:00') - new Date(ref.slice(0, 10) + 'T12:00')) / 864e5);
    (pag[c.name] || (pag[c.name] = [])).push(dias);
  });
  const pagamentos = Object.entries(pag).map(([cliente, l]) => ({ cliente, pagamentos: l.length, dias_media_apos_entrega: Math.round(med(l)), pior: Math.max(...l) })).sort((x, y) => y.dias_media_apos_entrega - x.dias_media_apos_entrega).slice(0, 20);
  const vencidos = db.all('tempo_projects').filter(p => !p.archived && statusCat(p.status_id) === 'done' && remainingOf(p) > 0 && p.completed_at && Date.now() - new Date(p.completed_at).getTime() > 30 * 864e5)
    .map(p => ({ projeto: p.name, cliente: iaClNome(p.client_id), em_aberto: Math.round(remainingOf(p)), dias_desde_entrega: Math.round((Date.now() - new Date(p.completed_at).getTime()) / 864e5) })).slice(0, 15);

  // 4) programas por tipo de trabalho (só as sessões mais recentes, para não pesar)
  const prog = {};
  if (typeof actList === 'function') entradas.slice(-250).forEach(e => {
    let l = []; try { l = actList(e.id) || []; } catch (x) { return; }
    const p = db.get('tempo_projects', e.project_id); const t = db.get('tempo_tasks', e.task_id);
    const wt = db.get('tempo_work_types', t?.work_type_id || p?.work_type_id)?.name || 'sem tipo';
    const g = prog[wt] || (prog[wt] = {});
    l.forEach(r => { const n = typeof toolName === 'function' ? toolName(r) : r.app; if (!n || /tela bloqueada/i.test(n)) return; g[n] = (g[n] || 0) + Math.max(0, new Date(r.to) - new Date(r.from)); });
  });
  const programas = Object.entries(prog).map(([tipo, m]) => { const tot = Object.values(m).reduce((s, x) => s + x, 0); return { tipo, programas: Object.entries(m).sort((x, y) => y[1] - x[1]).slice(0, 5).map(([n, ms]) => `${n} ${Math.round(ms / tot * 100)}%`) }; }).filter(x => x.programas.length);

  // 5) ritmo
  const de2 = ymd(new Date(a)), ate2 = ymd(new Date(b));
  const hora = iaExecutar('horas_trabalhadas', { de: de2, ate: ate2, agrupar: 'hora_do_dia' });
  const sem = iaExecutar('horas_trabalhadas', { de: de2, ate: ate2, agrupar: 'dia_da_semana' });
  const dias = iaExecutar('horas_trabalhadas', { de: de2, ate: ate2, agrupar: 'dia' });
  const diasL = (dias.grupos || []).map(g => g.horas_dec || 0);
  return { periodo: { de: de2, ate: ate2 }, total_horas: hora.total, etapas: etapasL, clientes, pagamentos, pagamentos_vencidos: vencidos, programas, ritmo: { por_hora: hora.grupos, por_dia_da_semana: sem.grupos, dias_com_registro: (dias.grupos || []).length, dias_acima_de_10h: (dias.grupos || []).filter(g => (g.horas_dec || 0) >= 10).map(g => g.nome).slice(0, 15), media_por_dia_trabalhado: diasL.length ? fmtH(diasL.reduce((x, y) => x + y, 0) / diasL.length * 36e5) : null } };
}

const IA_CAD_SYS = `Você é o Tempo Intelligence e está escrevendo o seu CADERNO: o que aprendeu sobre o trabalho de um designer/animador freelancer, para usar nas próximas conversas (orçar, estimar horas, planejar, cobrar).
Recebe números já calculados pelo app (JSON). Escreva em português do Brasil, só com fatos desses números, sem inventar.
Formato: tópicos curtos com "- ", agrupados nestes títulos em negrito: **Tempo por etapa**, **Clientes e R$/hora**, **Ajustes**, **Pagamentos**, **Programas por etapa**, **Ritmo**, **Atenção**.
Horas em 00:00, dinheiro em R$ 1.234,56. Diga quando a amostra é pequena (menos de 3 vezes). No máximo 350 palavras.
Se houver caderno anterior, mantenha o que continua valendo e diga o que mudou. As CORREÇÕES do usuário valem mais que os números.`;

async function iaCadernoGerar(tipo = 'semanal') {
  if (IA.cadGerando) return null; IA.cadGerando = tipo;
  try {
    const c = iaCad(); const h = new Date();
    let fatos, pedido;
    if (tipo === 'mensal') {
      const ini = new Date(h.getFullYear(), h.getMonth() - 1, 1), fim = new Date(h.getFullYear(), h.getMonth(), 0);
      const mes = ymd(ini).slice(0, 7);
      fatos = { mes_fechado: iaFatos({ de: ymd(ini), ate: ymd(fim) }), tres_meses_antes: iaFatos({ de: ymd(new Date(h.getFullYear(), h.getMonth() - 4, 1)), ate: ymd(new Date(h.getFullYear(), h.getMonth() - 1, 0)) }) };
      pedido = `GERAL DO MÊS ${mes}: compare o mês fechado com os três meses antes. Comece com 3 linhas de resumo do mês (horas, clientes que mais renderam, o que piorou ou melhorou).`;
      const txt = await iaTexto({ system: IA_CAD_SYS, texto: `${pedido}\n\nCaderno semanal atual:\n${c.semanal?.texto || '(vazio)'}\n\nCorreções do usuário:\n${c.correcoes || '(nenhuma)'}\n\nNúmeros:\n${JSON.stringify(fatos)}`, max: 1800, origem: 'caderno', q: `Geral do mês ${mes}` });
      iaCadSalva({ mensal: { em: nowISO(), mes, texto: txt.trim() } });
    } else {
      fatos = iaFatos({});
      const txt = await iaTexto({ system: IA_CAD_SYS, texto: `Caderno SEMANAL (últimos 120 dias).\n\nCaderno anterior:\n${c.semanal?.texto || '(vazio, é o primeiro)'}\n\nCorreções do usuário:\n${c.correcoes || '(nenhuma)'}\n\nNúmeros:\n${JSON.stringify(fatos)}`, max: 1500, origem: 'caderno', q: 'Caderno da semana' });
      iaCadSalva({ semanal: { em: nowISO(), texto: txt.trim() } });
    }
    return true;
  } finally { IA.cadGerando = null; if (S.route === 'intel') render(); }
}
/* Roda sozinho: semanal a cada 7 dias, geral do mês no começo de cada mês. Só com login (não no modo demonstração). */
async function iaCadernoAgenda() {
  try {
    if (!(db.adapter && db.adapter.client) || !db.loaded) return;
    const c = iaCad(); const h = new Date();
    const mesPassado = ymd(new Date(h.getFullYear(), h.getMonth() - 1, 1)).slice(0, 7);
    if (!c.semanal || Date.now() - new Date(c.semanal.em).getTime() > 7 * 864e5) await iaCadernoGerar('semanal');
    else if (!c.mensal || c.mensal.mes < mesPassado) await iaCadernoGerar('mensal');
  } catch (e) { console.warn('caderno da IA', e); }
}
if (typeof document !== 'undefined' && document.readyState) { setTimeout(iaCadernoAgenda, 90 * 1000); setInterval(iaCadernoAgenda, 6 * 3600 * 1000); }

/* entra no prompt de toda conversa */
function iaCadernoPrompt() {
  const c = iaCad(); if (!c.semanal && !c.mensal && !c.correcoes) return '';
  return `\n\nSEU CADERNO (o que você já aprendeu com os dados; use para estimar, orçar e planejar, e confira com as consultas quando o número importar):${c.semanal ? `\n[Semanal, ${fmtDate(c.semanal.em.slice(0, 10))}]\n${c.semanal.texto}` : ''}${c.mensal ? `\n[Geral de ${c.mensal.mes}]\n${c.mensal.texto}` : ''}${c.correcoes ? `\nCORREÇÕES DO USUÁRIO (valem mais que o caderno):\n${c.correcoes}` : ''}`;
}

/* tela: painel do caderno na Intelligence */
function iaCadernoHTML() {
  const c = iaCad(); const g = IA.cadGerando;
  const bloco = (t, x, sub) => `<div class="ia-cad-b"><div class="ia-cad-h"><b>${t}</b><span class="small muted">${sub}</span></div>${x ? `<div class="ia-cad-t">${iaMd(x)}</div>` : '<p class="small muted">Ainda não escrito.</p>'}</div>`;
  return `<section class="panel ia-cad"><div class="panel-h"><h3 class="ia-uso-t">${icon('faisca')} Caderno da IA</h3><span class="grow"></span>
    <button class="btn sm" data-act="ia-cad-gerar" data-tipo="semanal" ${g ? 'disabled' : ''} data-tip="Refaz o resumo semanal agora (usa o Sonnet, uns centavos)">${icon('faisca')} ${g === 'semanal' ? 'Escrevendo…' : 'Atualizar semanal'}</button>
    <button class="btn sm" data-act="ia-cad-gerar" data-tipo="mensal" ${g ? 'disabled' : ''} data-tip="Refaz o geral do mês que fechou">${icon('faisca')} ${g === 'mensal' ? 'Escrevendo…' : 'Geral do mês'}</button></div>
    <div class="panel-b"><p class="small muted">O app faz as contas e a IA escreve o que aprendeu: o semanal a cada 7 dias e o geral no começo de cada mês. Ela consulta isto em toda conversa.</p>
    ${bloco('Semanal', c.semanal?.texto, c.semanal ? 'atualizado em ' + fmtDate(c.semanal.em.slice(0, 10)) : '')}
    ${bloco('Geral do mês', c.mensal?.texto, c.mensal ? c.mensal.mes.split('-').reverse().join('/') : '')}
    <div class="field"><label for="ia-cad-cor">Suas correções</label><textarea id="ia-cad-cor" class="input" rows="3" placeholder="Ex.: storyboard da Conta Jovem foi exceção, não conte. A agência X sempre paga em 60 dias, é combinado.">${esc(c.correcoes || '')}</textarea></div>
    <div class="row"><span class="grow small muted">As correções valem mais que o caderno.</span><button class="btn sm" data-act="ia-cad-cor" data-tip="Guarda as correções">Salvar correções</button></div></div></section>`;
}
ACTIONS['ia-cad-gerar'] = async (el) => {
  const t = el.dataset.tipo; const p = iaCadernoGerar(t); render();
  try { await p; toast(t === 'mensal' ? 'Geral do mês atualizado' : 'Caderno atualizado'); } catch (e) { toast('Não deu para escrever o caderno: ' + (e.message || e)); }
};
ACTIONS['ia-cad-cor'] = () => { const v = document.getElementById('ia-cad-cor')?.value || ''; iaCadSalva({ correcoes: v.trim() }); toast('Correções salvas'); };
