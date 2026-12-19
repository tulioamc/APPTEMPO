/* Metas de Rafa (V3.05.02, 19/12/2026): metas por terapia e de casa, com a nota de cada uma
   (as mesmas 6 do doc de Rafa) e o histórico; relatórios de escola, terapias e médicos com busca.
   Os dados ficam só no banco (configuração "rafaMetas"), nunca no código: o repositório é público.
   Próximas etapas: treino da semana (1 fundamento de português + 1 de matemática) e tarefas no Aulinhas. */
const RM_NOTAS = [
  { id: 'otimo', nome: 'Ótimo', cor: '#77DB89', tip: 'Ótimo: já faz bem e sozinho' },
  { id: 'bom', nome: 'Bom', cor: '#CDEFD4', tip: 'Bom: faz bem quase sempre' },
  { id: 'medio', nome: 'Médio', cor: '#FBE7A6', tip: 'Médio: às vezes faz, às vezes precisa de ajuda' },
  { id: 'precisa', nome: 'Precisa melhorar', cor: '#FFE2DE', tip: 'Precisa melhorar: ainda tem dificuldade' },
  { id: 'ruim', nome: 'Bem ruim', cor: '#E5484D', tip: 'Bem ruim: pede foco' },
  { id: 'na', nome: 'Não avaliado', cor: '#E6E6E3', tip: 'Não avaliado ainda' },
];
const RM_GRUPOS = [['todas', 'Todas'], ['casa', 'Casa'], ['terapias', 'Terapias'], ['escola', 'Escola e AT'], ['autonomia', 'Autonomia 2027']];
const RM_TIPOS = { relatorio: 'Relatório', reuniao: 'Reunião', consulta: 'Consulta', conversa: 'Conversa', mensagem: 'Mensagem' };
const RM = { q: '', grupo: 'todas', nota: '', abertas: new Set(), relAbertos: new Set(), kw: '' };

const rmDados = () => db.setting('rafaMetas', null);
const rmNota = (id) => RM_NOTAS.find(n => n.id === id) || RM_NOTAS[RM_NOTAS.length - 1];
/* Nota atual = a última registrada; sem nenhuma, "Não avaliado". */
function rmNotaAtual(m) { const l = (m.notas || []); return l.length ? l[l.length - 1].nota : 'na'; }
const rmSemAcento = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const rmProf = (d, id) => (d.profissionais || []).find(p => p.id === id) || { nome: '', papel: '', cor: '#D9DCE2' };
const rmData = (r) => r.mes ? ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][Number(r.data.slice(5, 7)) - 1] + '/' + r.data.slice(2, 4) : fmtDateShort(r.data) + '/' + r.data.slice(2, 4);

function rmPill(nota, extra = '') {
  const n = rmNota(nota);
  return `<span class="tag pill tg rm-nota" style="${cssTb(n.cor)}" ${extra}>${esc(n.nome)}</span>`;
}
const rmProfPill = (p) => p.nome ? `<span class="tag pill tg" style="${cssTb(p.cor)}" data-tip="${esc(p.papel)}">${esc(p.nome)}</span>` : '';

function rmTextoMeta(m, d) { return rmSemAcento([m.titulo, m.descricao, m.area, rmProf(d, m.profissional).nome, ...(m.registros || []).map(r => r.texto)].join(' ')); }
function rmTextoRel(r, d) { return rmSemAcento([r.titulo, r.resumo, rmProf(d, r.profissional).nome, ...(r.palavras_chave || []), ...(r.pontos_positivos || []), ...(r.pontos_de_atencao || []), ...(r.metas || []), ...(r.proximos_passos || []).map(p => p.texto)].join(' ')); }

function rmMetasFiltradas(d) {
  const q = rmSemAcento(RM.q.trim()); const gDe = (a) => ((d.areas || []).find(x => x.nome === a) || {}).grupo;
  return (d.metas || []).filter(m => (RM.grupo === 'todas' || gDe(m.area) === RM.grupo) && (!RM.nota || rmNotaAtual(m) === RM.nota) && (!q || rmTextoMeta(m, d).includes(q)));
}

function rmMetaHTML(m, d) {
  const ab = RM.abertas.has(m.id); const reg = (m.registros || []); const ult = reg[reg.length - 1]; const p = rmProf(d, m.profissional);
  const det = ab ? `<div class="rm-det">
    ${m.descricao ? `<div class="small">${esc(m.descricao)}</div>` : ''}
    <div class="rm-hist"><span class="small muted">Notas</span>${(m.notas || []).map(n => `<span class="rm-h">${rmPill(n.nota, `data-tip="${esc(rmNota(n.nota).tip)}"`)}<span class="small muted mono" data-tip="${n.mes ? 'Nota do mês no doc de Rafa' : 'Dia em que a nota foi dada'}">${esc(rmData(n))}</span></span>`).join('') || '<span class="small faint">Sem nota ainda</span>'}</div>
    ${reg.length ? `<div class="stack rm-regs">${reg.slice().reverse().map(r => `<div class="rm-reg"><span class="small muted mono" data-tip="Data da anotação">${esc(rmData(r))}</span><span class="small">${esc(r.texto)}</span></div>`).join('')}</div>` : ''}
    <div class="row rm-acoes"><span class="small muted">Nova nota</span>${RM_NOTAS.map(n => `<button type="button" class="btn sm rm-nb ${rmNotaAtual(m) === n.id ? 'on' : ''}" style="${cssTb(n.cor)}" data-act="rm-nota" data-id="${m.id}" data-v="${n.id}" data-tip="Dar a nota ${esc(n.nome)} hoje (fica no histórico)">${esc(n.nome)}</button>`).join('')}<span class="grow"></span><button type="button" class="btn sm" data-act="rm-anotar" data-id="${m.id}" data-tip="Escrever uma observação de hoje sobre esta meta">${icon('edit')} Anotar</button></div>
  </div>` : '';
  return `<div class="rm-meta ${ab ? 'aberta' : ''}"><button type="button" class="rm-linha" data-act="rm-abre" data-id="${m.id}" data-tip="${ab ? 'Fechar' : 'Abrir'} histórico e anotações" aria-expanded="${ab}">
    <span class="btn sm icon gg-tg" aria-hidden="true">${icon(ab ? 'chevD' : 'chevR')}</span>
    <span class="rm-t"><b>${esc(m.titulo)}</b>${ult ? `<span class="small muted rm-ult">${esc(rmData(ult))} · ${esc(ult.texto)}</span>` : ''}</span>
    ${m.profissional && m.profissional !== 'familia' ? `<span class="rm-pro">${rmProfPill(p)}</span>` : '<span class="rm-pro"></span>'}
    <span class="rm-nc" data-tip="${esc(rmNota(rmNotaAtual(m)).tip)}">${rmPill(rmNotaAtual(m))}</span></button>${det}</div>`;
}

function rmMetasHTML(d) {
  const l = rmMetasFiltradas(d);
  const areas = (d.areas || []).filter(a => l.some(m => m.area === a.nome));
  const pend = RM.grupo === 'todas' || RM.grupo === 'terapias' ? (d.pendentes || []).map(x => rmProf(d, x.profissional)) : [];
  if (!areas.length) return '<div class="panel"><div class="panel-b small muted">Nenhuma meta com esse filtro.</div></div>';
  return areas.map(a => { const ms = l.filter(m => m.area === a.nome); const prazo = ms.find(m => m.prazo)?.prazo;
    return `<div class="panel rm-area"><div class="panel-h"><h3>${esc(a.nome)}</h3><span class="small muted">${ms.length} ${ms.length > 1 ? 'metas' : 'meta'}${prazo ? ` · prazo ${esc(prazo)}` : ''}</span></div><div class="panel-b rm-lista">${ms.map(m => rmMetaHTML(m, d)).join('')}</div></div>`; }).join('')
    + (pend.length && !RM.q && !RM.nota ? `<div class="panel"><div class="panel-b row rm-pend"><span class="small muted">Ainda sem metas por escrito:</span>${pend.map(rmProfPill).join('')}</div></div>` : '');
}

function rmResumoHTML(d) {
  const cont = Object.fromEntries(RM_NOTAS.map(n => [n.id, 0])); (d.metas || []).forEach(m => cont[rmNotaAtual(m)]++);
  const foco = (d.metas || []).filter(m => ['ruim', 'precisa'].includes(rmNotaAtual(m)));
  return `<div class="panel"><div class="panel-h"><h3>Como Rafa está</h3><span class="small muted">${(d.metas || []).length} metas</span></div><div class="panel-b stack" style="gap:12px">
    <div class="row rm-cont">${RM_NOTAS.map(n => `<button type="button" class="btn sm rm-nb ${RM.nota === n.id ? 'on' : ''}" style="${cssTb(n.cor)}" data-act="rm-fnota" data-v="${n.id}" data-tip="${RM.nota === n.id ? 'Mostrar todas as notas' : 'Mostrar só as metas com a nota ' + esc(n.nome)}">${esc(n.nome)} <b class="mono">${cont[n.id]}</b></button>`).join('')}</div>
    ${foco.length ? `<div class="stack" style="gap:6px"><span class="small muted">Pedem foco agora</span><div class="row rm-foco">${foco.map(m => `<button type="button" class="btn sm" data-act="rm-vai" data-id="${m.id}" data-tip="${esc(m.area)} · ${esc(rmNota(rmNotaAtual(m)).nome)}: abrir a meta">${esc(m.titulo)}</button>`).join('')}</div></div>` : ''}
  </div></div>`;
}

function rmRelHTML(r, d) {
  const ab = RM.relAbertos.has(r.id); const p = rmProf(d, r.profissional);
  const lista = (t, xs) => xs && xs.length ? `<div class="rm-bl"><span class="small muted">${t}</span><ul>${xs.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : '';
  return `<div class="rm-rel ${ab ? 'aberta' : ''}"><button type="button" class="rm-linha" data-act="rm-rel" data-id="${r.id}" aria-expanded="${ab}" data-tip="${ab ? 'Fechar' : 'Abrir'} o resumo">
    <span class="btn sm icon gg-tg" aria-hidden="true">${icon(ab ? 'chevD' : 'chevR')}</span>
    <span class="small muted mono rm-rd" data-tip="Data do registro">${esc(fmtDate(r.data))}</span>
    <span class="rm-t"><b>${esc(r.titulo)}</b><span class="small muted">${esc(RM_TIPOS[r.tipo] || r.tipo)}</span></span>
    <span class="rm-pro">${rmProfPill(p)}</span></button>
    <div class="row rm-kws">${(r.palavras_chave || []).map(k => `<button type="button" class="btn sm ${rmSemAcento(RM.q) === rmSemAcento(k) ? 'on' : ''}" data-act="rm-kw" data-v="${esc(k)}" data-tip="Buscar “${esc(k)}” nas metas e relatórios">${esc(k)}</button>`).join('')}</div>
    ${ab ? `<div class="rm-det"><div class="small">${esc(r.resumo)}</div><div class="grid2 rm-cols">${lista('Pontos positivos', r.pontos_positivos)}${lista('Pontos de atenção', r.pontos_de_atencao)}${lista('Metas', r.metas)}${r.proximos_passos && r.proximos_passos.length ? `<div class="rm-bl"><span class="small muted">Próximos passos</span><ul>${r.proximos_passos.map(x => `<li><b>${esc(x.responsavel)}:</b> ${esc(x.texto)}</li>`).join('')}</ul></div>` : ''}</div><div class="small faint">Aba no doc de Rafa: ${esc(r.aba_origem || '')}</div></div>` : ''}
  </div>`;
}
function rmRelsHTML(d) {
  const q = rmSemAcento(RM.q.trim());
  const l = (d.relatorios || []).filter(r => !q || rmTextoRel(r, d).includes(q)).sort((a, b) => b.data.localeCompare(a.data));
  return `<div class="panel"><div class="panel-h"><h3>Relatórios, reuniões e consultas</h3><span class="small muted">${l.length} de ${(d.relatorios || []).length}</span></div><div class="panel-b rm-lista">${l.map(r => rmRelHTML(r, d)).join('') || '<div class="small muted">Nenhum relatório com essa busca.</div>'}</div></div>`;
}

VIEWS.rafametas = () => {
  const d = rmDados();
  if (!d) return { title: 'Metas de Rafa', html: '<div class="panel"><div class="panel-b small muted">As metas de Rafa ainda não foram carregadas neste aparelho.</div></div>' };
  return { title: 'Metas de Rafa', html: `<div class="stack rm" style="gap:14px">
    ${rmResumoHTML(d)}
    <div class="rm-barra"><input id="rm-q" class="input rm-q" type="search" data-rm-q placeholder="Buscar em metas e relatórios: palavra, terapia, profissional…" value="${esc(RM.q)}" aria-label="Buscar em metas e relatórios">
      <div class="seg" role="tablist">${RM_GRUPOS.map(([k, n]) => `<button type="button" class="${RM.grupo === k ? 'on' : ''}" data-act="rm-grupo" data-v="${k}" data-tip="${k === 'todas' ? 'Todas as metas' : 'Só as metas de ' + n}">${n}</button>`).join('')}</div>
      ${RM.q || RM.nota || RM.grupo !== 'todas' ? `<button type="button" class="btn sm" data-act="rm-limpa" data-tip="Tira a busca e os filtros">${icon('x')} Limpar</button>` : ''}</div>
    <div class="stack" style="gap:14px" data-rm-metas>${rmMetasHTML(d)}</div>
    <div data-rm-rels>${rmRelsHTML(d)}</div>
  </div>` };
};

/* Busca: redesenha só as listas, sem tirar o cursor do campo. */
document.addEventListener('input', (ev) => {
  const q = ev.target.closest?.('[data-rm-q]'); if (!q) return; RM.q = q.value; const d = rmDados(); if (!d) return;
  const a = document.querySelector('[data-rm-metas]'), b = document.querySelector('[data-rm-rels]');
  if (a) a.innerHTML = rmMetasHTML(d); if (b) b.innerHTML = rmRelsHTML(d);
});
ACTIONS['rm-grupo'] = (el) => { RM.grupo = el.dataset.v; render(); };
ACTIONS['rm-fnota'] = (el) => { RM.nota = RM.nota === el.dataset.v ? '' : el.dataset.v; render(); };
ACTIONS['rm-limpa'] = () => { RM.q = ''; RM.nota = ''; RM.grupo = 'todas'; render(); };
ACTIONS['rm-kw'] = (el) => { RM.q = rmSemAcento(RM.q) === rmSemAcento(el.dataset.v) ? '' : el.dataset.v; render(); };
ACTIONS['rm-abre'] = (el) => { const id = el.dataset.id; RM.abertas.has(id) ? RM.abertas.delete(id) : RM.abertas.add(id); render(); };
ACTIONS['rm-rel'] = (el) => { const id = el.dataset.id; RM.relAbertos.has(id) ? RM.relAbertos.delete(id) : RM.relAbertos.add(id); render(); };
ACTIONS['rm-vai'] = (el) => { RM.q = ''; RM.nota = ''; RM.grupo = 'todas'; RM.abertas.add(el.dataset.id); render(); setTimeout(() => document.querySelector(`[data-act="rm-abre"][data-id="${el.dataset.id}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 30); };

/* Gravar: relê o banco antes, para não apagar o que mudou em outro aparelho. */
async function rmMuda(id, fn) {
  try { if (typeof db.refresh === 'function') await db.refresh(); } catch (e) { /* segue com o que tem */ }
  const d = rmDados(); if (!d) return; const novo = JSON.parse(JSON.stringify(d)); const m = (novo.metas || []).find(x => x.id === id); if (!m) return;
  fn(m); db.setSetting('rafaMetas', novo); db.emit();
}
ACTIONS['rm-nota'] = (el) => {
  const v = el.dataset.v, hoje = ymd(new Date());
  rmMuda(el.dataset.id, (m) => { m.notas = (m.notas || []).filter(n => !(n.data === hoje && !n.mes)); m.notas.push({ data: hoje, nota: v }); });
  toast(`Nota ${rmNota(v).nome} salva`);
};
ACTIONS['rm-anotar'] = (el) => {
  const id = el.dataset.id; const m = ((rmDados() || {}).metas || []).find(x => x.id === id); if (!m) return;
  const l = openLayer({ html: `<div class="dh"><h2>Anotar: ${esc(m.titulo)}</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar" data-tip="Fechar sem salvar">${icon('x')}</button></div>
    <div class="db stack" style="gap:10px"><div class="field"><label for="rm-txt">O que você viu hoje</label><textarea id="rm-txt" class="input" rows="4" placeholder="ex.: cortou a carne sozinho, indo e voltando com a faca"></textarea></div></div>
    <div class="df"><button class="btn" data-act="close-layer">Cancelar</button><button class="btn primary" data-rm-ok data-tip="Salva a anotação com a data de hoje">Salvar</button></div>` });
  setTimeout(() => l.box.querySelector('#rm-txt')?.focus(), 30);
  l.box.addEventListener('click', (e) => { if (!e.target.closest('[data-rm-ok]')) return; const t = l.box.querySelector('#rm-txt').value.trim();
    if (!t) { l.box.querySelector('#rm-txt').focus(); return toast('Escreva a anotação.'); }
    rmMuda(id, (mm) => { (mm.registros = mm.registros || []).push({ data: ymd(new Date()), texto: t }); }); l.close(); toast('Anotação salva'); });
};
