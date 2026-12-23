/* Metas de Rafa (V3.05.02, 19/12/2026; tela nova V3.05.03 pelo Figma "Metas de Rafa (proposta)"; doc nas duas vias V3.05.05):
   metas por terapia e de casa, com a nota de cada uma (as mesmas 6 do doc de Rafa) e o histórico;
   relatórios de escola, terapias e médicos com busca e o texto completo em camada (busca, destaque, PDF).
   V3.05.09: gráfico de linha pequeno da evolução das notas em cada meta com 2 notas ou mais (V3.05.11: só com a meta aberta).
   V3.05.07: a nota troca pela lista ao clicar nela (vai para o histórico com a data de hoje; pede confirmação se não for a mais recente ou se for de outro mês).
   V3.05.06: metas e relatórios em duas páginas do menu Filho ("Metas de Rafa" e "Relatórios de Rafa"), cada uma com a sua busca.
   Os dados ficam só no banco (configurações "rafaMetas" e "rafaRelTexto"), nunca no código: o repositório é público.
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
const RM_MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const RM_FONTES = [0.9, 1, 1.1, 1.2, 1.3, 1.45, 1.6];
const RM = { q: '', rq: '', grupo: 'todas', nota: '', quem: '', focoAba: 'mes', mesSel: '', avAberta: false, avOrdem: '', avMat: '', avQ: { erra: false, acerta: false, trocas: true, padroes: true }, abertas: new Set(), relAbertos: new Set(), areas: new Set(), fonte: 1 };
try { const f = Number(localStorage.getItem('rmFonte')); if (RM_FONTES.includes(f)) RM.fonte = f; } catch (e) { /* sem localStorage */ }

const rmDados = () => db.setting('rafaMetas', null);
/* Quem pode mudar (estrutura preparada em 19/12, V3.05.08; login e tela de designar virão depois):
   - areas[].responsaveis = lista de ids de profissionais (terapeutas) designados para a área (pode ter mais de uma);
     metas[].responsaveis, se tiver alguém, vale só para a meta no lugar da lista da área. Vazio por ora.
   - Pode mudar nota e anotação: o Tulio, ou uma das terapeutas responsáveis pela meta (as da meta ou, sem elas, as da área).
   - Cada nota e anotação guarda quem criou (por, em) e, se mudada depois, quem mudou (editado_por, editado_em); as que vêm do doc levam por: 'doc'.
   Enquanto não houver login, quem mexe é sempre o Tulio. */
const RM_DONO = 'tulio';
const rmQuem = () => RM_DONO;
function rmResponsaveis(d, m) {
  const lista = (x) => (Array.isArray(x) ? x : x ? [x] : []).filter(Boolean);
  const daMeta = lista(m && m.responsaveis); if (daMeta.length) return daMeta;
  return lista((((d && d.areas) || []).find(a => a.nome === (m && m.area)) || {}).responsaveis);
}
function rmPodeMudar(d, m, quem = rmQuem()) { return quem === RM_DONO || (!!quem && rmResponsaveis(d, m).includes(quem)); }
const rmCriou = (x) => Object.assign(x, { por: rmQuem(), em: new Date().toISOString() });
const rmEditou = (x) => Object.assign(x, { editado_por: rmQuem(), editado_em: new Date().toISOString() });
/* Bem ruim é vermelho cheio: texto branco, como no Figma. */
const rmCor = (id) => cssTb(rmNota(id).cor) + (id === 'ruim' ? ';--tt:#FFFFFF' : '');
const rmNota = (id) => RM_NOTAS.find(n => n.id === id) || RM_NOTAS[RM_NOTAS.length - 1];
/* Notas em ordem de data (a ordem no banco pode não ser a do tempo); guarda o índice original para editar/apagar. */
const rmNotasOrd = (m) => (m.notas || []).map((n, i) => ({ ...n, i })).sort((a, b) => String(a.data).localeCompare(String(b.data)) || a.i - b.i);
/* Nota atual = a última registrada; sem nenhuma, "Não avaliado". */
function rmNotaAtual(m) { const l = rmNotasOrd(m); return l.length ? l[l.length - 1].nota : 'na'; }
const rmSemAcento = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const rmProf = (d, id) => (d.profissionais || []).find(p => p.id === id) || { nome: '', papel: '', cor: '#D9DCE2' };
const rmMes = (ymdS) => RM_MESES[Number(String(ymdS).slice(5, 7)) - 1] + '/' + String(ymdS).slice(0, 4);
/* Nota antiga do doc ("Nota 2 de 3."): vira uma nota na linha do tempo, só na hora de desenhar. */
const RM_ANTIGA = /^\s*nota\s+(\d)\s+de\s+3\b\.?\s*(.*)$/i;
const rmAntiga = (r) => { const x = RM_ANTIGA.exec(r.texto || ''); return x ? { n: x[1], extra: x[2].trim() } : null; };

function rmPill(nota, extra = '') {
  const n = rmNota(nota);
  return `<span class="tag pill tg rm-nota" style="${rmCor(n.id)}" ${extra}>${esc(n.nome)}</span>`;
}
/* Pílula de pessoa: mesma cor em todo o app; em fundo escuro a letra é branca (pedido do Tulio, 19/12: AT, Aloma, Clau, Dra. Adélia…).
   Só pastel bem claro (contraste com o preto de 14 ou mais) fica com letra preta; V3.05.53: turquesa, verde e laranja também usam branca. */
const rmCorPessoa = (c) => { const h = hexOf(c); return typeof contrastOf === 'function' && contrastOf(h, '#000000') < 14 ? `--tb:${h};--tt:#FFFFFF` : cssTb(h); };
const rmProfPill = (p) => p.nome ? `<span class="tag pill tg rm-pessoa" style="${rmCorPessoa(p.cor)}" data-tip="${esc(p.papel)}">${esc(p.nome)}</span>` : '';
/* Quem está envolvido em cada meta (coluna depois do texto): a lista "envolvidos" da meta, se houver (lugares ou pessoas);
   senão, o lugar que o título já diz ("Reduzir telas: casa da Amanda" → Casa da Amanda); senão, a pessoa/terapeuta da meta. */
const rmCapital = (t) => t.charAt(0).toUpperCase() + t.slice(1);
/* Chaves de quem está envolvido: id do profissional, ou "l:Lugar" para lugar/pessoa sem cadastro. */
/* V3.05.19 (Tulio): Túlio, Amanda, avó e as casas deles viram uma pílula só, "Família" (chave 'familia'); o título da meta continua dizendo a casa. */
const RM_FAMILIA = /^(familia|l:casa d[aoe]s? .+)$/i;
function rmEnvolvidos(m, d) {
  let ks;
  if (Array.isArray(m.envolvidos) && m.envolvidos.length) ks = m.envolvidos.map(x => (d.profissionais || []).some(p => p.id === x) ? x : 'l:' + x);
  else { const x = /:\s*(casa d[aoe]s? .+)$/i.exec(m.titulo || ''); ks = x ? ['l:' + rmCapital(x[1])] : m.profissional ? [m.profissional] : []; }
  return [...new Set(ks.map(k => RM_FAMILIA.test(k) ? 'familia' : k))];
}
const rmLugarPill = (t) => `<span class="tag pill tg rm-lugar" style="${cssTb('#E6E6E3')}" data-tip="Onde ou com quem esta meta acontece">${esc(t)}</span>`;
const rmFamiliaPill = (d) => `<span class="tag pill tg rm-pessoa" style="${rmCorPessoa(rmProf(d, 'familia').cor || '#77DB89')}" data-tip="Túlio, Amanda e avó (casa e família)">Família</span>`;
function rmEnvolvidosHTML(m, d) { return rmEnvolvidos(m, d).map(k => k === 'familia' ? rmFamiliaPill(d) : k.startsWith('l:') ? rmLugarPill(k.slice(2)) : rmProfPill(rmProf(d, k))).join(''); }
const rmQuemNome = (d, k) => k === 'familia' ? 'Família' : k.startsWith('l:') ? k.slice(2) : rmProf(d, k).nome || k;
const rmQuemCor = (d, k) => k === 'familia' ? rmCorPessoa(rmProf(d, 'familia').cor || '#77DB89') : k.startsWith('l:') ? cssTb('#E6E6E3') : rmCorPessoa(rmProf(d, k).cor);
/* Nota clicável: abre a lista com as 6 notas (componente de lista suspensa do app).
   A mais recente vira uma nota nova com a data de hoje: direto se for deste mês, com confirmação se for de outro mês.
   Nota antiga do histórico (não a mais recente) é trocada no lugar, sempre com confirmação (regra do Tulio, 19/12). */
const rmMesDe = (dt) => String(dt || '').slice(0, 7);
const rmUltNota = (m) => { const l = rmNotasOrd(m); return l[l.length - 1] || null; };
function rmNotaBt(m, nota, k, ultima) {
  const n = rmNota(nota); const u = rmUltNota(m); const outroMes = !!u && rmMesDe(u.data) !== rmMesDe(ymd(new Date()));
  const tip = `${n.tip}. ${!ultima ? 'Clique para trocar esta nota antiga (pede confirmação)' : outroMes ? 'Clique para dar a nota deste mês (pede confirmação; a anterior fica no histórico)' : 'Clique para trocar a nota (fica no histórico com a data de hoje)'}`;
  return `<button type="button" class="rm-nbt" data-act="rm-nsel" data-id="${esc(m.id)}"${k != null ? ` data-k="${k}"` : ''} aria-haspopup="listbox" aria-label="Trocar a nota ${esc(n.nome)}" data-tip="${esc(tip)}">${rmPill(n.id)}</button>`;
}
/* Nota nova numa data: se já há nota (não do mês) nesse dia, ela é trocada. */
function rmPoeNota(mm, dt, v) {
  mm.notas = mm.notas || [];
  const velha = mm.notas.find(n => n.data === dt && !n.mes); mm.notas = mm.notas.filter(n => n !== velha);
  const nn = rmCriou({ data: dt, nota: v, nd: true }); if (velha && (velha.doc === true || velha.docAntes)) nn.docAntes = velha.docAntes || { data: velha.data, nota: velha.nota };
  mm.notas.push(nn);
}
const rmChev = (aberto) => `<span class="btn sm icon gg-tg rm-chev" aria-hidden="true">${icon(aberto ? 'chevD' : 'chevR')}</span>`;
const rmParas = (t) => String(t || '').split(/\n+/).map(s => s.trim()).filter(Boolean).map(s => `<p>${esc(s)}</p>`).join('');

function rmTextoMeta(m, d) { return rmSemAcento([m.titulo, m.descricao, m.area, rmProf(d, m.profissional).nome, ...(m.registros || []).map(r => r.texto)].join(' ')); }
function rmTextoRel(r, d) { return rmSemAcento([r.titulo, r.resumo, rmProf(d, r.profissional).nome, ...(r.palavras_chave || []), ...(r.pontos_positivos || []), ...(r.pontos_de_atencao || []), ...(r.metas || []), ...(r.proximos_passos || []).map(p => p.texto)].join(' ')); }

function rmMetasFiltradas(d) {
  const q = rmSemAcento(RM.q.trim()); const gDe = (a) => ((d.areas || []).find(x => x.nome === a) || {}).grupo;
  return (d.metas || []).filter(m => (RM.grupo === 'todas' || gDe(m.area) === RM.grupo) && (!RM.nota || rmNotaAtual(m) === RM.nota) && (!RM.quem || rmEnvolvidos(m, d).includes(RM.quem)) && (!q || rmTextoMeta(m, d).includes(q)));
}

/* Linha do tempo da meta: cada nota abre um período; as anotações ficam no período da última nota antes delas.
   Anotações antes da primeira nota ficam em "Antes da primeira nota". */
function rmPeriodos(m) {
  const regs = (m.registros || []).map((r, i) => ({ ...r, i }));
  const pers = [];
  regs.forEach(r => { const a = rmAntiga(r); if (a) pers.push({ data: r.data, antiga: { ...a, i: r.i }, regs: [] }); });
  rmNotasOrd(m).forEach(n => pers.push({ data: n.data, nota: n, regs: [] }));
  pers.sort((a, b) => String(a.data).localeCompare(String(b.data)));
  const antes = { data: '', antes: true, regs: [] };
  regs.filter(r => !rmAntiga(r)).sort((a, b) => String(a.data).localeCompare(String(b.data)) || a.i - b.i).forEach(r => {
    let p = antes; pers.forEach(x => { if (String(x.data) <= String(r.data)) p = x; }); p.regs.push(r);
  });
  return rmJuntaPeriodos((antes.regs.length || !pers.length ? [antes] : []).concat(pers));
}
/* Junta na tela (V3.05.12, pedido do Tulio): período sem nota da escala nova (antes da primeira nota ou "nota antiga X de 3") com UMA anotação,
   seguido de uma nota sem anotação no mês dela (até 90 dias depois), vira um período só: a nota + a anotação.
   Só muda o desenho: nada é apagado nem mudado no banco; a "nota antiga" continua escrita embaixo da nota. */
function rmJuntaPeriodos(ps) {
  const dias = (a, b) => (Date.parse(String(b).slice(0, 10)) - Date.parse(String(a).slice(0, 10))) / 864e5;
  for (let k = 0; k < ps.length - 1; k++) {
    const a = ps[k], b = ps[k + 1];
    if (a.nota || !b.nota || a.regs.length !== 1) continue;
    if (b.regs.some(r => rmMesDe(r.data) <= rmMesDe(b.data))) continue;
    if (dias(a.regs[0].data, b.data) > 90) continue;
    ps.splice(k, 2, { ...b, regs: a.regs.concat(b.regs), juntou: a.antiga ? { ...a.antiga, data: a.data } : null });
  }
  return ps;
}

function rmPeriodoHTML(m, p, k, ultima) {
  let esq;
  if (p.antes) esq = `${rmPill('na')}<span class="small muted">${(m.notas || []).length || (m.registros || []).some(rmAntiga) ? 'Antes da primeira nota' : 'Sem nota ainda'}</span>`;
  else if (p.antiga) esq = `<span class="tag pill tg rm-nota" style="${cssTb('#E6E6E3')}" data-tip="Nota da escala antiga do doc, de 0 a 3">Nota antiga ${esc(p.antiga.n)} de 3</span><span class="small muted">Nota de ${esc(rmMes(p.data))}</span>${p.antiga.extra ? `<span class="small faint">${esc(p.antiga.extra)}</span>` : ''}`;
  else esq = `${rmNotaBt(m, p.nota.nota, k, ultima)}<span class="small muted" data-tip="${p.nota.mes ? 'Nota do mês no doc de Rafa' : 'Dia em que a nota foi dada'}">Nota de ${esc(p.nota.mes ? rmMes(p.data) : fmtDate(p.data))}</span>${p.juntou ? `<span class="small faint" data-tip="Nota da escala antiga do doc, de 0 a 3; a anotação dela está junto desta nota">Antes: nota antiga ${esc(p.juntou.n)} de 3 (${esc(rmMes(p.juntou.data))})${p.juntou.extra ? ' · ' + esc(p.juntou.extra) : ''}</span>` : ''}`;
  const anots = p.regs.length ? p.regs.map(r => `<div class="rm-anot"><b class="mono rm-anot-d" data-tip="Data da anotação">${esc(fmtDate(r.data))}</b>${rmParas(r.texto)}</div>`).join('')
    : `<div class="muted">Nenhuma anotação ainda neste período.</div>`;
  const acoes = `<div class="rm-per-ac"><button type="button" class="btn sm icon" data-act="rm-nota-ed" data-id="${esc(m.id)}" data-k="${k}" data-tip="${p.antes ? 'Editar as anotações deste período' : 'Mudar a nota, a data ou as anotações deste período'}" aria-label="Editar">${icon('edit')}</button>${p.antes ? '' : `<button type="button" class="btn sm icon" data-act="rm-nota-del" data-id="${esc(m.id)}" data-k="${k}" data-tip="Apagar esta nota (pede confirmação; as anotações ficam)" aria-label="Apagar nota">${icon('x')}</button>`}</div>`;
  return `<div class="rm-per"><div class="rm-per-n">${esq}</div><div class="rm-per-a">${anots}</div>${acoes}</div>`;
}

/* Gráfico de linha da evolução (V3.05.09): eixo X = datas das notas (proporcional ao tempo), eixo Y = Bem ruim (baixo) → Ótimo (cima).
   "Não avaliado" e a nota antiga de 0 a 3 ficam fora. Aparece com 2 notas ou mais. Linha neutra; cada ponto tem a cor da sua nota. */
const RM_NIVEL = { ruim: 1, precisa: 2, medio: 3, bom: 4, otimo: 5 };
function rmGraficoHTML(m) {
  const pts = rmNotasOrd(m).filter(n => RM_NIVEL[n.nota]); if (pts.length < 2) return '';
  const W = 300, H = 46, PX = 7, PY = 7; const t = (n) => Date.parse(String(n.data).slice(0, 10) + 'T12:00:00');
  const t0 = t(pts[0]), t1 = t(pts[pts.length - 1]); const quando = (n) => n.mes ? rmMes(n.data) : fmtDate(n.data);
  const xy = pts.map((n, i) => [PX + (t1 > t0 ? (t(n) - t0) / (t1 - t0) : i / (pts.length - 1)) * (W - 2 * PX), PY + (5 - RM_NIVEL[n.nota]) / 4 * (H - 2 * PY)].map(v => Math.round(v * 10) / 10));
  const grade = [1, 2, 3, 4, 5].map(k => { const y = PY + (5 - k) / 4 * (H - 2 * PY); return `<line x1="${PX}" x2="${W - PX}" y1="${y}" y2="${y}" class="rm-gl"/>`; }).join('');
  const resumo = `Evolução das notas: ${pts.map(n => `${rmNota(n.nota).nome} (${quando(n)})`).join(', ')}`;
  return `<svg class="rm-graf" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(resumo)}">${grade}
    <polyline class="rm-gline" points="${xy.map(p => p.join(',')).join(' ')}"/>
    ${pts.map((n, i) => `<circle cx="${xy[i][0]}" cy="${xy[i][1]}" r="4.5" class="rm-gp" style="fill:${rmNota(n.nota).cor}"/><circle cx="${xy[i][0]}" cy="${xy[i][1]}" r="11" class="rm-ghit" data-tip="${esc(`${quando(n)} · ${rmNota(n.nota).nome}`)}"/>`).join('')}</svg>`;
}

function rmMetaHTML(m, d) {
  const ab = RM.abertas.has(m.id); const reg = (m.registros || []).filter(r => !rmAntiga(r)).slice().sort((a, b) => String(a.data).localeCompare(String(b.data)));
  const ult = reg[reg.length - 1]; const p = rmProf(d, m.profissional);
  const det = ab ? `<div class="rm-det">
    ${m.descricao ? `<div class="rm-desc">${esc(m.descricao)}</div>` : ''}
    ${rmGraficoHTML(m) ? `<div class="rm-evol"><span class="small muted">Evolução das notas</span>${rmGraficoHTML(m)}</div>` : ''}
    <div class="rm-per rm-per-h small"><span>Nota</span><span>Anotações desse período (texto completo do doc)</span><span></span></div>
    ${rmPeriodos(m).map((x, k, ps) => rmPeriodoHTML(m, x, k, !!x.nota && !ps.slice(k + 1).some(y => y.nota))).join('')}
    <div class="row rm-acoes"><button type="button" class="btn primary" data-act="rm-nota-add" data-id="${esc(m.id)}" data-tip="Dar uma nota nova a esta meta, com anotação (fica no histórico)">Adicionar Nota</button><button type="button" class="btn primary" data-act="rm-nota-ed" data-id="${esc(m.id)}" data-tip="Mudar a nota mais recente e as anotações dela">Editar Nota</button><button type="button" class="btn" data-act="rm-anotar" data-id="${esc(m.id)}" data-tip="Escrever uma observação de hoje, sem mudar a nota">${icon('edit')} Anotar</button></div>
  </div>` : '';
  return `<div class="rm-meta ${ab ? 'aberta' : ''}"><div class="rm-linha-w"><button type="button" class="rm-linha" data-act="rm-abre" data-id="${esc(m.id)}" data-tip="${ab ? 'Fechar' : 'Abrir'} notas e anotações" aria-expanded="${ab}">
    ${rmChev(ab)}
    <span class="rm-t"><b>${esc(m.titulo)}</b>${ult && !ab ? `<span class="small muted rm-ult">${esc(fmtDate(ult.data))} · ${esc(String(ult.texto).replace(/\s+/g, ' '))}</span>` : ''}</span>
    <span class="rm-pro">${rmEnvolvidosHTML(m, d)}</span>
    </button><span class="rm-nc">${rmNotaBt(m, rmNotaAtual(m), null, true)}</span></div>${det}</div>`;
}

/* Contagem por nota (bolinhas) e barra proporcional, no cabeçalho da área e no resumo. */
function rmContagem(ms) { const c = Object.fromEntries(RM_NOTAS.map(n => [n.id, 0])); ms.forEach(m => c[rmNotaAtual(m)]++); return c; }
function rmBarra(c, total, cls = '') {
  return `<span class="rm-barra-n ${cls}" role="img" aria-label="Notas: ${RM_NOTAS.filter(n => c[n.id]).map(n => `${c[n.id]} ${n.nome}`).join(', ')}">${RM_NOTAS.filter(n => c[n.id]).map(n => `<i style="flex:${c[n.id]};background:${n.cor}" data-tip="${esc(n.nome)}: ${c[n.id]} de ${total}"></i>`).join('')}</span>`;
}
const rmAreaAberta = (nome) => RM.areas.has(nome) || !!(RM.q.trim() || RM.nota || RM.quem);

function rmMetasHTML(d) {
  const l = rmMetasFiltradas(d);
  const areas = (d.areas || []).filter(a => l.some(m => m.area === a.nome));
  const pend = RM.grupo === 'todas' || RM.grupo === 'terapias' ? (d.pendentes || []).map(x => rmProf(d, x.profissional)) : [];
  if (!areas.length) return '<div class="panel"><div class="panel-b muted">Nenhuma meta com esse filtro.</div></div>';
  return areas.map(a => { const ms = l.filter(m => m.area === a.nome); const prazo = ms.find(m => m.prazo)?.prazo; const ab = rmAreaAberta(a.nome); const c = rmContagem(ms);
    return `<div class="panel rm-area ${ab ? 'aberta' : ''}"><button type="button" class="rm-area-h" data-act="rm-area" data-v="${esc(a.nome)}" aria-expanded="${ab}" data-tip="${ab ? 'Fechar' : 'Abrir'} as metas de ${esc(a.nome)}">
      ${rmChev(ab)}<h3>${esc(a.nome)}</h3><span class="muted rm-area-q">${ms.length} ${ms.length > 1 ? 'metas' : 'meta'}${prazo ? ` · prazo ${esc(prazo)}` : ''}</span><span class="grow"></span>
      <span class="rm-qtds">${RM_NOTAS.filter(n => c[n.id]).map(n => `<span class="rm-qt mono" style="${rmCor(n.id)}" data-tip="${esc(n.nome)}">${c[n.id]}</span>`).join('')}</span>${rmBarra(c, ms.length, 'rm-barra-p')}</button>
      ${ab ? `<div class="rm-lista">${ms.map(m => rmMetaHTML(m, d)).join('')}</div>` : ''}</div>`; }).join('')
    + (pend.length && !RM.q && !RM.nota ? `<div class="panel"><div class="panel-b row rm-pend"><span class="muted">Ainda sem metas por escrito:</span>${pend.map(rmProfPill).join('')}</div></div>` : '');
}

/* Filtro por quem está envolvido (terapeuta, pessoa ou lugar), no painel "Como Rafa está" (V3.05.10). */
function rmQuemFiltroHTML(d) {
  const cont = new Map(); (d.metas || []).forEach(m => rmEnvolvidos(m, d).forEach(k => cont.set(k, (cont.get(k) || 0) + 1)));
  const ordem = (d.profissionais || []).map(p => p.id).filter(k => cont.has(k)).concat([...cont.keys()].filter(k => k.startsWith('l:')).sort());
  if (!ordem.length) return '';
  return `<div class="rm-quem"><div class="rm-meio-h"><h3>Quem está envolvido</h3><span class="muted">filtrar por terapeuta, pessoa ou lugar</span></div>
    <div class="row rm-cont">${ordem.map(k => `<button type="button" class="btn sm rm-nb ${RM.quem === k ? 'on' : ''}" style="${rmQuemCor(d, k)}" data-act="rm-fquem" data-v="${esc(k)}" data-tip="${RM.quem === k ? 'Mostrar as metas de todos' : 'Mostrar só as metas de ' + esc(rmQuemNome(d, k))}">${esc(rmQuemNome(d, k))} <b class="mono">${cont.get(k)}</b></button>`).join('')}</div></div>`;
}
/* Metas do mês (V3.05.13): o plano de treino do mês fica no banco (configuração "rafaPlanoMes", por mês "aaaa-mm"), nunca no código.
   Aparece como aba em cima do box "Pedem foco agora"; abre primeiro (V3.05.14) e "Pedem foco agora" só com o clique. */
function rmPlanoMes() {
  const t = db.setting('rafaPlanoMes', null); if (!t || typeof t !== 'object') return null;
  const hoje = ymd(new Date()).slice(0, 7); const ks = Object.keys(t).filter(k => /^\d{4}-\d{2}$/.test(k) && k <= hoje).sort();
  if (RM.mesSel) return t[RM.mesSel] ? { mes: RM.mesSel, ...t[RM.mesSel] } : { mes: RM.mesSel, titulo: 'Metas de ' + rmMesNome(RM.mesSel), blocos: [], semPlano: true, avaliacao: true };
  const k = t[hoje] ? hoje : ks[ks.length - 1]; return k ? { mes: k, ...t[k] } : null;
}
const RM_MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const rmMesNome = (k) => RM_MESES_LONGOS[Number(k.slice(5, 7)) - 1] + (k.slice(0, 4) !== ymd(new Date()).slice(0, 4) ? ' de ' + k.slice(0, 4) : '');
/* Meses que dá para ver (V3.05.26): os que têm plano e os que têm respostas no Aulinhas, do mais novo para o mais antigo. */
function rmMesesDisponiveis() {
  const t = db.setting('rafaPlanoMes', null) || {}; const set = new Set(Object.keys(t).filter(k => /^\d{4}-\d{2}$/.test(k)));
  (RMA.sessoes || []).forEach(x => { const s = x && x.dados ? x.dados : x; if (s && s.inicio && s.quem === 'rafael' && !s.apagada) set.add(new Date(Number(s.inicio) - 3 * 3600e3).toISOString().slice(0, 7)); });
  const hoje = ymd(new Date()).slice(0, 7); return [...set].filter(k => k <= hoje).sort().reverse();
}
function rmMesesHTML(pl) {
  const ms = rmMesesDisponiveis(); if (!ms.length) return '';
  return `<div class="seg rm-meses" role="tablist">${ms.map(k => `<button type="button" role="tab" class="${pl.mes === k ? 'on' : ''}" aria-selected="${pl.mes === k}" data-act="rm-mes" data-v="${k}" data-tip="Metas e avaliação de ${rmMesNome(k)}">${rmMesNome(k).replace(/^./, c => c.toUpperCase())}</button>`).join('')}</div>`;
}
function rmFocoAbasHTML(pl) {
  if (!pl) return '';
  const nome = pl.titulo || 'Metas do mês';
  return `<div class="seg rm-abas" role="tablist"><button type="button" role="tab" class="${RM.focoAba === 'mes' ? 'on' : ''}" aria-selected="${RM.focoAba === 'mes'}" data-act="rm-faba" data-v="mes" data-tip="O que foi definido para o treino deste mês">${esc(nome)}</button><button type="button" role="tab" class="${RM.focoAba !== 'mes' ? 'on' : ''}" aria-selected="${RM.focoAba !== 'mes'}" data-act="rm-faba" data-v="foco" data-tip="Metas com nota Precisa melhorar ou Bem ruim">Pedem foco agora</button></div>`;
}
function rmPlanoHTML(pl) {
  const ul = (xs) => `<ul class="rm-pl-ul">${xs.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
  return `<div class="rm-plano">${rmMesesHTML(pl)}${pl.semPlano ? `<div class="muted">Não teve metas escritas para ${esc(rmMesNome(pl.mes))}. A avaliação abaixo usa as respostas do Aulinhas nesse mês.</div>` : ''}${pl.resumo ? `<div>${esc(pl.resumo)}</div>` : ''}
    ${(pl.blocos || []).map(b => `<div class="rm-pl-b"><b>${esc(b.titulo)}</b>${ul(b.itens || [])}</div>`).join('')}
    ${pl.avaliacao ? rmAvaliacaoHTML(pl) : ''}
    ${(pl.no_app || []).length ? `<div class="rm-pl-b small"><span class="muted">Já está no Aulinhas</span>${ul(pl.no_app)}</div>` : ''}
    ${(pl.falta || []).length ? `<div class="rm-pl-b small"><span class="muted">Ainda falta programar</span>${ul(pl.falta)}</div>` : ''}</div>`;
}

/* ───────── Avaliação do mês (V3.05.15): respostas reais do Rafa no Aulinhas (aulas_sessoes) ─────────
   Uma resposta = uma página feita; acerto = feita sem nenhum erro antes. Fundamento = a habilidade da questão (hab, nas Tarefinhas do mês)
   ou, nas tarefas antigas, a que o nome da tarefa diz (ex.: "Letras que ele troca · T e D"). */
const RM_TAREFA_HAB = { ptd: 'T e D', phq1: 'T e D', pbp: 'B e P', phq2: 'B e P', pcg: 'C e G', phq3: 'C e G', pfv: 'F e V', phq4: 'F e V', pjx: 'J e X', phq5: 'J e X',
  pei: 'E ou I no fim', pgu: 'GU e QU', perr: 'Achar o erro', m2: '12, 20 e 21', m3p1: '13 a 19 × 30 a 90', m3p2: '13 a 19 × 30 a 90', m10: 'De 10 em 10' };
const RM_AV_MIN = 5;
/* Nomes novos dos fundamentos (Tulio, 20/12); as sessões antigas guardaram o nome antigo. */
const RM_HAB_NOVO = { 'Escolher a conta': 'Tipo de operação', 'Mais ou menos?': 'Tipo de operação', 'Por extenso': 'Palavra para número' };
const rmHabNome = (h) => RM_HAB_NOVO[h] || h;
/* O que cada fundamento treina (dica ao passar o mouse no nome; V3.05.24). */
const RM_FUND_DICA = {
  'T e D': 'Completar ou escrever palavras com T e D sem trocar uma pela outra (ex.: TOMADA, PEDRA)',
  'D e T depois do N': 'T ou D logo depois do N, onde ele mais troca (ex.: PANDA, DENTE, VENTO); troca surda/sonora num lugar só',
  'DEZ + unidade (13 a 19)': 'Números de 13 a 19 com a palavra partida: DEZ + SETE = 17 (o dez do começo é o 1 da frente)',
  'E ou I no fim': 'Saber se a palavra termina com E ou com I (ex.: CHAVE, KIWI)',
  'C e G': 'Completar ou escrever palavras com C e G sem trocar uma pela outra',
  'M no fim': 'Lembrar do M no fim da palavra',
  'GU e QU': 'Lembrar do U em GUE, GUI, QUE e QUI (ex.: GUITARRA, QUEIJO) e não pôr U em GE e GI (GELO, GIRAFA)',
  'Achar o erro': 'Ver várias palavras e tocar na que está escrita errada',
  'B e P': 'Palavras com B e P sem trocar (manutenção)', 'F e V': 'Palavras com F e V sem trocar (manutenção)', 'J e X': 'Palavras com J e X sem trocar (manutenção)',
  '13 a 19 × 30 a 90': 'Não confundir os números de 13 a 19 com as dezenas de 30 a 90 (ex.: 14 e 40, 17 e 70)',
  '12, 20 e 21': 'Reconhecer, escrever e contar 12, 20 e 21 sem trocar um pelo outro',
  'Tipo de operação': 'Ler um probleminha e decidir se a conta é de mais ou de menos (ex.: Sonic tinha 8 anéis e perdeu 3)',
  'Soma na ordem certa': 'Conta de mais já armada (ex.: 31 + 15): resolver casa por casa e escrever o resultado com os algarismos na ordem certa (46, e não 64)',
  'Palavra para número': 'Ler o número escrito em palavras e escrever em algarismos (ex.: Dezenove = 19), ou escolher o certo entre parecidos',
  'De 10 em 10': 'Completar sequências que andam de 10 em 10 (ex.: 40, 50, __, 70)',
  'Contar de 1 em 1': 'Completar sequências de 1 em 1, inclusive na virada da dezena (ex.: 59, 60, __)'
};
/* Matéria da questão: a que ela disser (materia) ou, como no Aulinhas, pelo tipo (letra, escrever, separar, cruzada e achar o erro são Português). */
const RM_TIPOS_PT = ['letra', 'escreve', 'separa', 'cruzada', 'achaErro', 'pedaco'];
const rmMateriaQ = (pg) => pg.materia || (RM_TIPOS_PT.includes(pg.tipo) ? 'Português' : 'Matemática');
const rmPctNota = (p) => p >= 90 ? 'otimo' : p >= 75 ? 'bom' : p >= 60 ? 'medio' : p >= 40 ? 'precisa' : 'ruim';
function rmQuestaoNome(pg) {
  const it = (pg.itens || [])[0]; const det = pg.palavra || pg.q || (it && typeof it === 'object' ? it.q || '' : it != null ? (Array.isArray(it) ? it.join(', ') : String(it)) : '');
  return `${pg.t || 'Questão'}${det ? ': ' + det : ''}`;
}
/* Letra que falta → ponto que ela treina: T/D, B/P, C/G, F/V, J/X; E ou I e M na última letra. Senão, o ponto da questão. */
function rmPontoDaLetra(palavra, pos, letra, h) {
  const L = String(letra || '').toUpperCase(), fim = pos === String(palavra).length - 1;
  if (fim && (L === 'E' || L === 'I')) return 'E ou I no fim';
  if (fim && L === 'M') return 'M no fim';
  if ((L === 'T' || L === 'D') && String(palavra)[pos - 1] === 'N') return 'D e T depois do N';   /* T/D logo depois do N tem ponto próprio (21/12) */
  const par = { T: 'T e D', D: 'T e D', B: 'B e P', P: 'B e P', C: 'C e G', G: 'C e G', F: 'F e V', V: 'F e V', J: 'J e X', X: 'J e X' }[L];
  return par || h;
}
/* Lacunas de uma questão de completar letra, tentativa por tentativa (V3.05.23, regra do Tulio, 20/12):
   cada lacuna conta em cada tentativa até ficar certa; depois de certa, não conta de novo.
   Ex.: -OMA-E, ele escreve TOMADE (1 acerto no 1º T, 1 erro "T virou D" no 2º) e depois TOMATE (só o acerto do 2º T).
   As tentativas erradas vêm de erros[].v (a palavra como ele escreveu); a última, que fechou a questão, é a certa. */
function rmLacunasTentativas(pg, r) {
  if (pg.tipo !== 'letra' || !pg.palavra) return null;
  const palavra = String(pg.palavra).toUpperCase();
  const fs = (Array.isArray(pg.falta) ? pg.falta : [pg.falta]).filter(x => x != null).map(Number);
  if (!fs.length) return null;
  const tent = (r.erros || []).slice().sort((a, b) => (a.t || 0) - (b.t || 0)).map(e => String(e.v || '').toUpperCase()).concat([palavra]);
  const ev = [];
  fs.forEach(pos => {
    const L = palavra[pos];
    for (const w of tent) {
      const x = w[pos]; if (!x || x === '_' || x === '?') continue;   // lacuna em branco nesta tentativa: não conta
      if (x === L) { ev.push({ pos, esperado: L, escrito: x, certo: true }); break; }
      ev.push({ pos, esperado: L, escrito: x, certo: false });
    }
  });
  return { palavra, ev };
}
/* [[ponto, acertou], ...] de uma questão feita. Completar letra: um item por lacuna e tentativa (rmLacunasTentativas);
   as outras questões: um item, certo se acertou de primeira. */
function rmPontosDaQuestao(pg, h, r) {
  const certo = !(r.erros || []).length;
  const lt = rmLacunasTentativas(pg, r); if (!lt) return [[h, certo]];
  return lt.ev.map(e => [rmPontoDaLetra(lt.palavra, e.pos, e.esperado, h), e.certo]);
}
/* Médias móveis (Tulio, 21/12): o mês atual é os últimos 30 dias, contando hoje; os meses anteriores contam fechados. */
function rmJanela(mes) {
  if (!mes || mes !== ymd(new Date()).slice(0, 7)) return null;
  const f = new Date(); f.setHours(0, 0, 0, 0); f.setDate(f.getDate() + 1); return { ini: +f - 30 * 864e5, fim: +f };
}
const rmPeriodoNome = (mes) => rmJanela(mes) ? 'os últimos 30 dias' : rmMesNome(mes);
function rmAvalia(sessoes, mes) {
  const jan = rmJanela(mes);
  const hab = {}, q = {}, dias = {}, trocas = {}, hdias = {}, porDia = {}, porTipo = {}, nums = {}, pad = []; let tot = 0, ok = 0, tempo = 0, nses = 0;
  (sessoes || []).forEach(x => {
    const s = x && x.dados ? x.dados : x; if (!s || s.apagada || s.teste || s.quem !== 'rafael' || !Array.isArray(s.paginas) || !Array.isArray(s.pg)) return;
    const dia = s.inicio ? new Date(Number(s.inicio) - 3 * 3600e3).toISOString().slice(0, 10) : String(x.updated_at || '').slice(0, 10);
    const quando = s.inicio ? new Date(Number(s.inicio) - 3 * 3600e3).toISOString().slice(0, 7) : String(x.updated_at || '').slice(0, 7);
    if (jan ? !(Number(s.inicio) >= jan.ini && Number(s.inicio) < jan.fim) : mes && quando !== mes) return;
    nses++; const pd = porDia[dia] = porDia[dia] || { n: 0, ok: 0, ses: 0, tempo: 0 }; pd.ses++;
    s.paginas.forEach((pg, i) => {
      const r = s.pg[i]; if (!pg || !r || !r.feito) return;
      const seg = Number(r.s) || 0; tempo += seg; pd.tempo += seg;
      if ((r.erros || []).length || (r.outras || []).length) pad.push({ pg, dia, erros: (r.erros || []).concat(r.outras || []) });   /* padrões de erro (aulas/padroes.js) */
      { const ty = pg.t || pg.tipo || 'Questão'; const t = porTipo[ty] = porTipo[ty] || { n: 0, ok: 0, tempo: 0 }; t.n++; t.tempo += seg; if (!(r.erros || []).length) t.ok++; }
      /* por número (Matemática): o número que a questão pede e com o que ele confunde */
      { const it = (pg.itens || [])[0]; const alvo = typeof it === 'number' ? it : it && typeof it === 'object' && typeof it.ok === 'number' ? it.ok : null;
        if (alvo != null && !RM_TIPOS_PT.includes(pg.tipo)) { const nn = nums[alvo] = nums[alvo] || { n: 0, ok: 0, troca: {} }; nn.n++; if (!(r.erros || []).length) nn.ok++;
          (r.erros || []).forEach(e => { const v = Number(e.v); if (e.v !== '' && e.v != null && !isNaN(v) && v !== alvo) nn.troca[v] = (nn.troca[v] || 0) + 1; }); } }
      const h = rmHabNome(pg.hab || RM_TAREFA_HAB[s.tarefa] || ''); const certo = !(r.erros || []).length; const mat = rmMateriaQ(pg);
      /* Conta por ponto (V3.05.23, Tulio): palavra com várias letras faltando conta cada letra no seu ponto, pela primeira tentativa;
         errou o T e acertou o D = 1 erro em T e D... por letra; acertar depois não soma acerto de novo. */
      const pontos = rmPontosDaQuestao(pg, h, r);
      const lt = rmLacunasTentativas(pg, r);   /* trocas com direção: "T virou D" é uma, "D virou T" é outra */
      if (lt) lt.ev.filter(e => !e.certo).forEach(e => { const k = e.esperado + '>' + e.escrito; const t = trocas[k] = trocas[k] || { esperado: e.esperado, escrito: e.escrito, ponto: rmPontoDaLetra(lt.palavra, e.pos, e.esperado, h), mat, n: 0, ex: {} }; t.n++; t.ex[lt.palavra] = 1; });
      pontos.forEach(([hp, c]) => {
        tot++; if (c) ok++;
        if (hp) { const a = hab[hp] = hab[hp] || { n: 0, ok: 0 }; a.n++; if (c) a.ok++; a.mat = a.mat || mat; }
        if (pg.hab && hp) { const dh = dias[hp] = dias[hp] || {}; const dd = dh[dia] = dh[dia] || { n: 0, ok: 0 }; dd.n++; if (c) dd.ok++; }
        if (hp) { const dh = hdias[hp] = hdias[hp] || {}; const dd = dh[dia] = dh[dia] || { n: 0, ok: 0 }; dd.n++; if (c) dd.ok++; }
        pd.n++; if (c) pd.ok++;
      });
      const k = JSON.stringify([pg.t, pg.tipo, pg.palavra, pg.q, pg.itens]); const b = q[k] = q[k] || { nome: rmQuestaoNome(pg), hab: h, mat, n: 0, ok: 0 }; b.n++; if (certo) b.ok++;
    });
  });
  const qs = Object.values(q);
  /* Pontos que não melhoram: a mesma regra do Aulinhas (Área do adulto). Só questões com ponto (hab); 2 dias ou mais e 6 respostas ou mais;
     parado = último dia abaixo de 80% e sem subir mais de 5 pontos sobre a média dos dias anteriores. */
  const parados = Object.entries(dias).map(([nome, ds]) => {
    const ks = Object.keys(ds).sort(); const n = ks.reduce((a, k) => a + ds[k].n, 0); if (ks.length < 2 || n < 6) return null;
    const u = ds[ks[ks.length - 1]], ant = ks.slice(0, -1).reduce((a, k) => ({ n: a.n + ds[k].n, ok: a.ok + ds[k].ok }), { n: 0, ok: 0 });
    const pu = u.ok / u.n, pa = ant.ok / ant.n; return pu < .8 && pu <= pa + .05 ? { nome, mat: (hab[nome] || {}).mat || '', pu, pa, dia: ks[ks.length - 1] } : null;
  }).filter(Boolean);
  const acompanhados = Object.values(dias).filter(ds => Object.keys(ds).length >= 2 && Object.values(ds).reduce((a, d) => a + d.n, 0) >= 6).length;
  const padroes = typeof PadroesErro !== 'undefined' ? PadroesErro.analisa(pad) : [];
  return { tot, ok, hab, hdias, porDia, porTipo, nums, tempo, nses, parados, acompanhados, padroes, trocas: Object.values(trocas).sort((a, b) => b.n - a.n || a.esperado.localeCompare(b.esperado)), erra: qs.filter(x => x.ok < x.n).sort((a, b) => (b.n - b.ok) - (a.n - a.ok) || a.ok / a.n - b.ok / b.n).slice(0, 8),
    acerta: qs.filter(x => x.n >= RM_AV_MIN && x.ok / x.n >= .9).sort((a, b) => b.ok / b.n - a.ok / a.n || b.n - a.n) };
}
const RMA = { mes: '', sessoes: null, rodando: false, erro: '' };
/* lê todas as sessões do Aulinhas (são poucas) e filtra por mês na conta: assim dá para ver os meses anteriores (V3.05.26) */
async function rmAvCarrega() {
  const c = db.adapter?.client; if (!c || RMA.rodando) return; RMA.rodando = true; RMA.mes = 'tudo';
  try { const r = await c.from('aulas_sessoes').select('dados,updated_at'); if (r.error) throw r.error; RMA.sessoes = r.data || []; RMA.erro = ''; }
  catch (e) { RMA.erro = e.message || String(e); RMA.sessoes = []; } finally { RMA.rodando = false; render(); }
}
/* Listas de questões da Avaliação: abrem e fecham no chevron (V3.05.22), começam fechadas. */
function rmAvQHTML(k, titulo, lista, linha, vazio) {
  const ab = !!RM.avQ[k];
  return `<div class="rm-av-b"><button type="button" class="rm-av-qh" data-act="rm-av-q" data-v="${k}" aria-expanded="${ab}" data-tip="${ab ? 'Fechar' : 'Abrir'} a lista">${rmChev(ab)}<span class="small muted">${esc(titulo)}</span><span class="small muted mono" data-tip="Questões na lista">${lista.length}</span></button>
    ${ab ? (lista.length ? lista.map(linha).join('') : `<span class="small muted">${esc(vazio)}</span>`) : ''}</div>`;
}
function rmAvaliacaoHTML(pl) {
  if (!RMA.mes && !RMA.rodando) setTimeout(() => rmAvCarrega(), 0);
  const pronto = !!RMA.mes && !!RMA.sessoes && !RMA.rodando;
  const av = pronto ? rmAvalia(RMA.sessoes, pl.mes) : null; const media = av && av.tot ? Math.round(av.ok / av.tot * 100) : null;
  const pct = (a) => Math.round(a.ok / a.n * 100);
  const ab = RM.avAberta;
  let cab = `<button type="button" class="rm-av-h" data-act="rm-av" aria-expanded="${ab}" data-tip="${ab ? 'Fechar' : 'Abrir'} a avaliação do mês">${rmChev(ab)}<b>Avaliação</b><span class="muted">Média geral</span>
    ${rmJanela(pl.mes) ? '<span class="small muted" data-tip="O mês atual conta os últimos 30 dias, até hoje; os meses anteriores contam fechados">últimos 30 dias</span>' : ''}${media == null ? `<span class="muted">${pronto ? (RMA.erro ? 'não consegui ler o Aulinhas' : 'sem respostas ainda') : 'lendo o Aulinhas…'}</span>` : `<span class="mono" data-tip="${av.ok} de ${av.tot} respostas certas (lacunas contam por tentativa)">${media}%</span>${rmPill(rmPctNota(media))}`}</button>`;
  const mais = `<button type="button" class="btn sm rm-av-mais" data-act="rm-av-rel" data-v="${pl.mes}" data-tip="Abre o relatório completo de ${rmMesNome(pl.mes)}: por fundamento, por dia, por tipo de questão, por número e as trocas">+ informações</button>`;
  cab = `<div class="rm-av-top">${cab}${mais}</div>`;
  if (!ab) return `<div class="rm-av">${cab}</div>`;
  if (!pronto) return `<div class="rm-av">${cab}<div class="muted small">Lendo as respostas do Aulinhas…</div></div>`;
  if (RMA.erro) return `<div class="rm-av">${cab}<div class="muted small">Não consegui ler o Aulinhas: ${esc(RMA.erro)}</div></div>`;
  const pctF = (f) => av.hab[f] ? av.hab[f].ok / av.hab[f].n : null;
  /* filtro por matéria (V3.05.21): as matérias saem dos dados (plano e respostas); uma matéria nova aparece sozinha */
  const matF = (f) => (pl.fundamentos_materia || {})[f] || (av.hab[f] || {}).mat || '';
  const mats = [...new Set([...(pl.fundamentos || []).map(matF), ...Object.keys(av.hab).map(matF), ...av.erra.map(x => x.mat), ...av.acerta.map(x => x.mat)].filter(Boolean))];
  if (RM.avMat && !mats.includes(RM.avMat)) RM.avMat = '';
  const daMat = (m) => !RM.avMat || m === RM.avMat;
  const filtroMat = mats.length > 1 ? `<div class="seg rm-av-mat" role="tablist">${['', ...mats].map(m => `<button type="button" role="tab" class="${RM.avMat === m ? 'on' : ''}" aria-selected="${RM.avMat === m}" data-act="rm-av-mat" data-v="${esc(m)}" data-tip="${m ? 'Só os fundamentos e as questões de ' + esc(m) : 'Todas as matérias'}">${m ? esc(m) : 'Todas'}</button>`).join('')}</div>` : '';
  /* ordenar (V3.05.21): plano → pior primeiro → melhor primeiro; "sem respostas ainda" sempre no fim */
  let funds = (pl.fundamentos || Object.keys(av.hab)).filter(f => daMat(matF(f)));
  if (RM.avOrdem) funds = funds.map((f, i) => ({ f, i, p: pctF(f) })).sort((a, b) => (a.p == null) - (b.p == null) || (a.p == null ? a.i - b.i : (a.p - b.p) * (RM.avOrdem === 'pior' ? 1 : -1) || a.i - b.i)).map(x => x.f);
  const seta = RM.avOrdem === 'pior' ? ' ↑' : RM.avOrdem === 'melhor' ? ' ↓' : '';
  const tipOrd = RM.avOrdem === 'pior' ? 'Ordenado da pior para a melhor nota. Clique para ver da melhor para a pior' : RM.avOrdem === 'melhor' ? 'Ordenado da melhor para a pior nota. Clique para voltar à ordem do plano' : 'Clique para ordenar da pior para a melhor nota';
  const cabF = `<div class="rm-av-l rm-av-f rm-av-cab small muted"><span>Fundamento</span><span>Respostas</span><button type="button" class="rm-av-ord" data-act="rm-av-ord" data-tip="${tipOrd}">Acerto${seta}</button><button type="button" class="rm-av-ord" data-act="rm-av-ord" data-tip="${tipOrd}">Nota${seta}</button></div>`;
  const linhaF = (f) => { const a = av.hab[f]; return `<div class="rm-av-l rm-av-f"><span${RM_FUND_DICA[f] ? ` data-tip="${esc(RM_FUND_DICA[f])}"` : ''}>${esc(f)}</span>${a ? `<span class="small muted mono" data-tip="Respostas neste mês">${a.n} resp.</span><span class="mono">${pct(a)}%</span>${rmPill(rmPctNota(pct(a)))}` : '<span></span><span></span><span class="small muted rm-av-sem">sem respostas ainda</span>'}</div>`; };
  const linhaQ = (x) => `<div class="rm-av-l rm-av-q"><span>${esc(x.nome)}${x.hab ? ` <span class="small muted">· ${esc(x.hab)}</span>` : ''}</span><span class="small muted mono" data-tip="Certas de primeira / respostas">${x.ok} de ${x.n}</span><span class="mono">${pct(x)}%</span></div>`;
  return `<div class="rm-av">${cab}
    ${filtroMat}
    <div class="rm-av-b"><span class="small muted">Nota atual em cada fundamento</span>
      <div class="seg rm-av-ordseg" role="tablist">${[['', 'Ordem do plano', 'Na ordem do plano do mês'], ['pior', 'Mais errada primeiro', 'Da pior para a melhor nota'], ['melhor', 'Mais acertada primeiro', 'Da melhor para a pior nota']].map(([v, n, t]) => `<button type="button" role="tab" class="${RM.avOrdem === v ? 'on' : ''}" aria-selected="${RM.avOrdem === v}" data-act="rm-av-ord" data-v="${v}" data-tip="${t}; quem ainda não tem respostas fica no fim">${n}</button>`).join('')}</div>${cabF}${funds.map(linhaF).join('')}</div>
    <div class="rm-av-b"><span class="small muted">Pontos que não melhoram</span>${av.parados.filter(x => daMat(x.mat || matF(x.nome))).length ? av.parados.filter(x => daMat(x.mat || matF(x.nome))).map(x => `<div class="rm-av-l rm-av-p"><span><b>${esc(x.nome)}</b> <span class="small muted">· vale repetir antes de passar para o próximo</span></span><span class="small muted mono" data-tip="Acerto nos dias anteriores">antes ${Math.round(x.pa * 100)}%</span><span class="mono" data-tip="Acerto no último dia">${Math.round(x.pu * 100)}%</span><span class="small muted mono">${esc(fmtDate(x.dia))}</span></div>`).join('') : `<span class="small muted">${av.acompanhados ? `Nenhum ponto parado. ${av.acompanhados} ${av.acompanhados === 1 ? 'ponto acompanhado' : 'pontos acompanhados'}.` : 'Ainda não dá para comparar: cada ponto precisa aparecer em 2 dias diferentes.'}</span>`}</div>
    ${rmAvQHTML('padroes', 'Padrões de erro · o que se repete, com o nome da pedagogia', av.padroes.filter(x => !RM.avMat || !x.mat || (x.mat === 'por' ? 'Português' : 'Matemática') === RM.avMat), rmPadraoLinha, 'Nenhum padrão se repetiu neste mês.')}
    ${rmAvQHTML('trocas', 'Trocas de letras · o que ele escreveu no lugar da letra certa', av.trocas.filter(x => daMat(x.mat)), (x) => `<div class="rm-av-l rm-av-q"><span><b>${esc(x.esperado)} virou ${esc(x.escrito)}</b> <span class="small muted">· ${esc(x.ponto)} · ${esc(Object.keys(x.ex).slice(0, 4).join(', '))}${Object.keys(x.ex).length > 4 ? '…' : ''}</span></span><span class="small muted mono" data-tip="Vezes neste mês (cada lacuna em cada tentativa)">${x.n}×</span><span></span></div>`, 'Nenhuma troca de letra neste mês.')}
    ${rmAvQHTML('erra', 'Questões que ele mais erra · onde precisa de reforço', av.erra.filter(x => daMat(x.mat)), linhaQ, 'Nenhum erro registrado neste mês.')}
    ${rmAvQHTML('acerta', `Questões que mais acerta (90% a 100%, com ${RM_AV_MIN} respostas ou mais) · o que pode ir saindo do treino`, av.acerta.filter(x => daMat(x.mat)), linhaQ, `Ainda não tem questão com ${RM_AV_MIN} respostas ou mais neste mês.`)}
    <span class="small faint">Faixas: Ótimo 90% ou mais · Bom 75% · Médio 60% · Precisa melhorar 40% · Bem ruim abaixo de 40%. Conta só as respostas do Rafa ${rmJanela(pl.mes) ? 'nos últimos 30 dias' : 'neste mês'}. Completar letra: cada lacuna conta em cada tentativa até ficar certa (depois de certa, não conta de novo); as outras questões contam certas de primeira.</span></div>`;
}
/* Uma linha de padrão de erro (Avaliação e relatório completo): nome, termo da pedagogia, explicação, exemplos e o que fazer */
function rmPadraoLinha(x) {
  return `<div class="rm-av-l rm-av-pad"><span><b>${esc(x.nome)}</b> <span class="small muted">· Na pedagogia: ${esc(x.termo)}</span>
    <span class="rm-pad-t small">${esc(x.explica)}${x.direcao ? ' Trocou ' + esc(x.direcao) + '.' : ''}</span>
    <span class="rm-pad-t small muted">Ex.: ${esc(x.exemplos.join(' · '))}</span>
    <span class="rm-pad-t small"><b>O que fazer:</b> ${esc(x.sug)}</span></span><span class="small muted mono" data-tip="Vezes neste mês">${x.n}×</span><span></span></div>`;
}
function rmResumoHTML(d) {
  const ms = d.metas || []; const pl = rmPlanoMes(); const cont = rmContagem(ms);
  const foco = ms.filter(m => ['ruim', 'precisa'].includes(rmNotaAtual(m))).sort((a, b) => (rmNotaAtual(a) === 'ruim' ? 0 : 1) - (rmNotaAtual(b) === 'ruim' ? 0 : 1));
  return `<div class="rm-resumo">
    <div class="panel rm-meio"><div class="rm-meio-h"><h3>Como Rafa está</h3><span class="muted">${ms.length} metas</span></div>
      <div class="row rm-cont">${RM_NOTAS.map(n => `<button type="button" class="btn sm rm-nb ${RM.nota === n.id ? 'on' : ''}" style="${rmCor(n.id)}" data-act="rm-fnota" data-v="${n.id}" data-tip="${RM.nota === n.id ? 'Mostrar todas as notas' : 'Mostrar só as metas com a nota ' + esc(n.nome)}">${esc(n.nome)} <b class="mono">${cont[n.id]}</b></button>`).join('')}</div>
      ${rmBarra(cont, ms.length)}
      <span class="small muted">Toque numa nota para ver só as metas com ela.</span>
      ${rmQuemFiltroHTML(d)}</div>
    <div class="panel rm-meio">${rmFocoAbasHTML(pl)}${RM.focoAba === 'mes' && pl ? rmPlanoHTML(pl) : `<div class="rm-meio-h"><h3>Pedem foco agora</h3><span class="muted">${foco.length} ${foco.length === 1 ? 'meta' : 'metas'} · Precisa melhorar e Bem ruim</span></div>
      ${foco.length ? `<div class="row rm-foco">${foco.map(m => `<button type="button" class="btn sm rm-nb" style="${rmCor(rmNotaAtual(m))}" data-act="rm-vai" data-id="${esc(m.id)}" data-tip="${esc(m.area)} · ${esc(rmNota(rmNotaAtual(m)).nome)}: abrir a meta">${esc(m.titulo)}</button>`).join('')}</div>` : '<span class="muted">Nenhuma meta pedindo foco agora.</span>'}`}</div>
  </div>`;
}

/* Relatórios: texto completo (se houver) em rafaRelTexto.abas[id]. */
const rmTextos = () => db.setting('rafaRelTexto', null);
const rmAba = (id) => ((rmTextos() || {}).abas || {})[id] || null;
function rmLinkDoc(r) { const t = rmTextos(); const a = rmAba(r.id); const doc = (t && t.doc_id) || (rmDados() || {}).doc_id; return doc && a && a.aba_id ? `https://docs.google.com/document/d/${encodeURIComponent(doc)}/edit?tab=${encodeURIComponent(a.aba_id)}` : ''; }

function rmRelHTML(r, d) {
  const ab = RM.relAbertos.has(r.id); const p = rmProf(d, r.profissional); const link = rmLinkDoc(r);
  const lista = (t, xs) => xs && xs.length ? `<div class="rm-bl"><span class="small muted">${t}</span><ul>${xs.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : '';
  const temListas = ['pontos_positivos', 'pontos_de_atencao', 'metas', 'proximos_passos'].some(k => (r[k] || []).length);
  /* V3.05.17: cada relatório no seu box, no mesmo formato das áreas das Metas (chevron, título, dado curto ao lado) */
  return `<div class="panel rm-area rm-relbox ${ab ? 'aberta' : ''}"><button type="button" class="rm-area-h" data-act="rm-rel" data-id="${esc(r.id)}" aria-expanded="${ab}" data-tip="${ab ? 'Fechar' : 'Abrir'} o resumo">
    ${rmChev(ab)}<h3>${esc(r.titulo)}</h3><span class="muted rm-area-q" data-tip="Data e tipo do registro">${esc(fmtDate(r.data))} · ${esc(RM_TIPOS[r.tipo] || r.tipo)}</span><span class="grow"></span>
    <span class="rm-pro">${rmProfPill(p)}</span></button>
    ${ab ? `<div class="rm-lista"><div class="rm-det"><div class="rm-desc">${esc(r.resumo)}</div>
      ${temListas ? `<div class="grid2 rm-cols">${lista('Pontos positivos', r.pontos_positivos)}${lista('Pontos de atenção', r.pontos_de_atencao)}${lista('Metas', r.metas)}${r.proximos_passos && r.proximos_passos.length ? `<div class="rm-bl"><span class="small muted">Próximos passos</span><ul>${r.proximos_passos.map(x => `<li><b>${esc(x.responsavel)}:</b> ${esc(x.texto)}</li>`).join('')}</ul></div>` : ''}</div>` : ''}
      ${(r.palavras_chave || []).length ? `<div class="row rm-kws">${r.palavras_chave.map(k => `<button type="button" class="btn sm ${rmSemAcento(RM.rq) === rmSemAcento(k) ? 'on' : ''}" data-act="rm-kw" data-v="${esc(k)}" data-tip="${rmSemAcento(RM.rq) === rmSemAcento(k) ? 'Tirar a busca' : `Buscar “${esc(k)}” nos relatórios`}">${esc(k)}</button>`).join('')}</div>` : ''}
      <div class="row rm-acoes">${rmAba(r.id) ? `<button type="button" class="btn sm primary" data-act="rm-doc" data-id="${esc(r.id)}" data-tip="Abre o texto inteiro, com busca e destaque de pontos positivos e negativos">Ver relatório completo</button>` : ''}${link ? `<a class="btn sm" href="${esc(link)}" target="_blank" rel="noopener" data-tip="Abre a aba deste relatório no doc de Rafa">Abrir no doc de Rafa</a>` : ''}</div>
    </div></div>` : ''}
  </div>`;
}
function rmRelsHTML(d) {
  const q = rmSemAcento(RM.rq.trim());
  const l = (d.relatorios || []).filter(r => !q || rmTextoRel(r, d).includes(q)).sort((a, b) => b.data.localeCompare(a.data));
  return `<div class="small muted rm-rels-n" data-tip="Relatórios que aparecem com a busca, do total">${l.length} de ${(d.relatorios || []).length} relatórios, reuniões e consultas</div>
    <div class="stack" style="gap:14px">${l.map(r => rmRelHTML(r, d)).join('') || '<div class="panel"><div class="panel-b muted">Nenhum relatório com essa busca.</div></div>'}</div>`;
}
/* A− / A+: o mesmo tamanho de letra nas duas páginas e no relatório completo. */
function rmFonteHTML() {
  const fi = RM_FONTES.indexOf(RM.fonte);
  return `<span class="rm-fonte"><button type="button" class="btn icon rm-a" data-act="rm-fonte" data-v="-1" ${fi <= 0 ? 'disabled' : ''} data-tip="Letra menor" aria-label="Letra menor">A−</button><button type="button" class="btn icon rm-a" data-act="rm-fonte" data-v="1" ${fi >= RM_FONTES.length - 1 ? 'disabled' : ''} data-tip="Letra maior" aria-label="Letra maior">A+</button></span>`;
}
const RM_VAZIO = (t, msg) => ({ title: t, html: `<div class="panel"><div class="panel-b small muted">${msg} neste aparelho.</div></div>` });

VIEWS.rafametas = () => {
  const d = rmDados();
  if (!d) return RM_VAZIO('Metas de Rafa', 'As metas de Rafa ainda não foram carregadas');
  const algumaAberta = (d.areas || []).some(a => RM.areas.has(a.nome));
  // ao abrir a tela: traz do doc o que mudou (no máximo a cada 10 min; o botão Doc força)
  if (db.adapter?.client && !RMD.rodando && Date.now() - RMD.ultimo > 10 * 60e3) rmDocAgenda(300);
  return { title: 'Metas de Rafa', html: `<div class="stack rm" style="gap:14px;--rm-f:${RM.fonte}">
    ${rmResumoHTML(d)}
    <div class="rm-barra"><input id="rm-q" class="input rm-q" type="search" data-rm-q placeholder="Buscar nas metas: palavra, terapia, profissional…" value="${esc(RM.q)}" aria-label="Buscar nas metas">
      <div class="seg" role="tablist">${RM_GRUPOS.map(([k, n]) => `<button type="button" class="${RM.grupo === k ? 'on' : ''}" data-act="rm-grupo" data-v="${k}" data-tip="${k === 'todas' ? 'Todas as metas' : 'Só as metas de ' + n}">${n}</button>`).join('')}</div>
      ${RM.q || RM.nota || RM.quem || RM.grupo !== 'todas' ? `<button type="button" class="btn" data-act="rm-limpa" data-tip="Tira a busca e os filtros">${icon('x')} Limpar</button>` : ''}
      <button type="button" class="btn" data-act="rm-todas" data-tip="${algumaAberta ? 'Fecha todas as áreas' : 'Abre todas as áreas'}">${algumaAberta ? 'Fechar todas' : 'Abrir todas'}</button>
      ${rmDocBotaoHTML(d)}
      ${rmFonteHTML()}</div>
    <div class="stack" style="gap:14px" data-rm-metas>${rmMetasHTML(d)}</div>
  </div>` };
};
/* Relatórios de Rafa (V3.05.06): página própria, com a busca só nos relatórios. */
VIEWS.rafarels = () => {
  const d = rmDados();
  if (!d) return RM_VAZIO('Relatórios de Rafa', 'Os relatórios de Rafa ainda não foram carregados');
  return { title: 'Relatórios de Rafa', html: `<div class="stack rm" style="gap:14px;--rm-f:${RM.fonte}">
    <div class="rm-barra"><input id="rm-rq" class="input rm-q" type="search" data-rm-rq placeholder="Buscar nos relatórios: palavra, terapia, profissional…" value="${esc(RM.rq)}" aria-label="Buscar nos relatórios">
      ${RM.rq ? `<button type="button" class="btn" data-act="rm-rlimpa" data-tip="Tira a busca">${icon('x')} Limpar</button>` : ''}
      ${rmFonteHTML()}</div>
    <div data-rm-rels>${rmRelsHTML(d)}</div>
  </div>` };
};

/* Busca: redesenha só as listas, sem tirar o cursor do campo. */
document.addEventListener('input', (ev) => {
  const q = ev.target.closest?.('[data-rm-q]'), rq = ev.target.closest?.('[data-rm-rq]'); if (!q && !rq) return;
  const d = rmDados(); if (q) RM.q = q.value; else RM.rq = rq.value; if (!d) return;
  const a = document.querySelector(q ? '[data-rm-metas]' : '[data-rm-rels]'); if (a) a.innerHTML = q ? rmMetasHTML(d) : rmRelsHTML(d);
});
const rmTroca = (set, id) => { set.has(id) ? set.delete(id) : set.add(id); };
ACTIONS['rm-grupo'] = (el) => { RM.grupo = el.dataset.v; render(); };
ACTIONS['rm-fnota'] = (el) => { RM.nota = RM.nota === el.dataset.v ? '' : el.dataset.v; render(); };
ACTIONS['rm-limpa'] = () => { RM.q = ''; RM.nota = ''; RM.quem = ''; RM.grupo = 'todas'; render(); };
ACTIONS['rm-av-mat'] = (el) => { RM.avMat = el.dataset.v || ''; render(); };
ACTIONS['rm-av-ord'] = (el) => { RM.avOrdem = el.dataset.v != null ? el.dataset.v : RM.avOrdem === '' ? 'pior' : RM.avOrdem === 'pior' ? 'melhor' : ''; render(); };
ACTIONS['rm-av-q'] = (el) => { const k = el.dataset.v; RM.avQ[k] = !RM.avQ[k]; render(); };
ACTIONS['rm-mes'] = (el) => { const hoje = ymd(new Date()).slice(0, 7); RM.mesSel = el.dataset.v === hoje ? '' : el.dataset.v; render(); };
ACTIONS['rm-av'] = () => { RM.avAberta = !RM.avAberta; if (RM.avAberta) RMA.mes = ''; render(); };
ACTIONS['rm-faba'] = (el) => { RM.focoAba = el.dataset.v === 'mes' ? 'mes' : 'foco'; render(); };
ACTIONS['rm-fquem'] = (el) => { RM.quem = RM.quem === el.dataset.v ? '' : el.dataset.v; render(); };
ACTIONS['rm-kw'] = (el) => { RM.rq = rmSemAcento(RM.rq) === rmSemAcento(el.dataset.v) ? '' : el.dataset.v; render(); };
ACTIONS['rm-rlimpa'] = () => { RM.rq = ''; render(); };
ACTIONS['rm-abre'] = (el) => { rmTroca(RM.abertas, el.dataset.id); render(); };
ACTIONS['rm-rel'] = (el) => { rmTroca(RM.relAbertos, el.dataset.id); render(); };
ACTIONS['rm-area'] = (el) => { rmTroca(RM.areas, el.dataset.v); render(); };
ACTIONS['rm-todas'] = () => { const d = rmDados() || {}; const alguma = (d.areas || []).some(a => RM.areas.has(a.nome)); RM.areas = new Set(alguma ? [] : (d.areas || []).map(a => a.nome)); if (alguma) RM.abertas.clear(); render(); };
ACTIONS['rm-fonte'] = (el) => { const i = Math.max(0, Math.min(RM_FONTES.length - 1, RM_FONTES.indexOf(RM.fonte) + Number(el.dataset.v))); RM.fonte = RM_FONTES[i]; try { localStorage.setItem('rmFonte', String(RM.fonte)); } catch (e) { /* ok */ } render(); };
ACTIONS['rm-vai'] = (el) => {
  const m = ((rmDados() || {}).metas || []).find(x => x.id === el.dataset.id); if (!m) return;
  RM.q = ''; RM.nota = ''; RM.quem = ''; RM.grupo = 'todas'; RM.areas.add(m.area); RM.abertas.add(m.id); render();
  setTimeout(() => document.querySelector(`[data-act="rm-abre"][data-id="${CSS.escape(m.id)}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 30);
};

/* Gravar: relê o banco antes, para não apagar o que mudou em outro aparelho. */
async function rmMuda(id, fn) {
  try { if (typeof db.refresh === 'function') await db.refresh(); } catch (e) { /* segue com o que tem */ }
  const d = rmDados(); if (!d) return; const novo = JSON.parse(JSON.stringify(d)); const m = (novo.metas || []).find(x => x.id === id); if (!m) return;
  if (!rmPodeMudar(novo, m)) { toast('Só o Tulio ou a terapeuta responsável por esta meta pode mudar.'); return; }
  fn(m); db.setSetting('rafaMetas', novo); db.emit(); rmDocAgenda();
}
/* ───────── Doc de Rafa nas duas vias (V3.05.05) ─────────
   O que muda aqui fica marcado para ir ao doc (nd = falta ir; docAntes = como estava no doc; doc_apagar = sair do doc);
   o servidor escreve sob a meta na aba "METAS 2026", acerta o chip de nota e traz o que mudou no doc. */
function rmDocEdita(item, antes) { if (item.doc === true && !item.docAntes) item.docAntes = antes; item.nd = true; }
function rmDocApaga(mm, item, antes) { if (item.doc === true || item.docAntes) (mm.doc_apagar = mm.doc_apagar || []).push(item.docAntes || antes); }
const RMD = { status: null, rodando: false, ultimo: 0, erro: '', curto: '', timer: 0 };
/* Erro do doc em poucas palavras para o botão (V3.05.10); o texto inteiro fica na dica e no aviso. */
function rmDocErroCurto(c) {
  const det = String((c && (c.detalhe || c.erro)) || '');
  if (c && c.erro === 'sem-permissao') return /not been used|disabled|desativad/i.test(det) ? 'API do Docs desligada' : 'sem permissão';
  if (/google token|invalid_grant/i.test(det)) return 'conectar de novo';
  if (/aba METAS 2026/i.test(det)) return 'aba não achada';
  if (c && c.erro === 'doc-mudou') return 'tentar de novo';
  if (/sem login|entre na sua conta/i.test(det)) return 'entrar de novo';
  if (/HTTP 5|failed to fetch|network/i.test(det)) return 'servidor fora';
  return 'erro';
}
async function rmDocApi(opts = {}, q = '') {
  const token = typeof bankToken === 'function' ? await bankToken() : null; if (!token) throw new Error('sem login');
  const r = await fetch('/api/rafa/doc' + q, { ...opts, headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' } });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status); return j;
}
function rmDocAgenda(ms = 2500) { clearTimeout(RMD.timer); RMD.timer = setTimeout(() => rmDocSync(), ms); }
async function rmDocSync(manual = false) {
  if (RMD.rodando || !db.adapter?.client) return;
  RMD.rodando = true; if (manual) render();
  try {
    if (RMD.status === null || manual) { const s = await rmDocApi(); RMD.status = !!s.conectado; RMD.conta = s.conta; }
    if (!RMD.status) return;
    const r = await rmDocApi({ method: 'POST' }); const c = (r.contas || [])[0] || {};
    RMD.erro = c.erro === 'sem-permissao' ? 'O Google não deixou abrir o doc (permissão ou API do Google Docs desligada).' : c.erro === 'doc-mudou' ? 'O Google recusou a escrita no doc (o doc pode ter mudado durante a escrita); tento de novo na próxima.' : (c.erro || '');
    if (RMD.erro && c.detalhe && c.detalhe !== c.erro) RMD.erro += '\nDetalhe do Google: ' + c.detalhe;
    RMD.curto = RMD.erro ? rmDocErroCurto(c) : '';
    if (RMD.curto === 'conectar de novo') RMD.status = false;
    if (c.mudou && typeof db.refresh === 'function') await db.refresh();
    if (manual && RMD.erro) toast('Doc: ' + RMD.erro.split('\n')[0]);
    if (manual && !RMD.erro) toast(c.importados ? `Doc: ${c.importados} novidade${c.importados > 1 ? 's' : ''} trazida${c.importados > 1 ? 's' : ''}` : 'Doc sincronizado');
  } catch (e) { RMD.erro = e.message; RMD.curto = rmDocErroCurto({ erro: e.message }); if (manual) toast('Doc: ' + e.message); } finally { RMD.rodando = false; RMD.ultimo = Date.now(); render(); }
}
function rmDocBotaoHTML(d) {
  if (RMD.status === false) return `<button type="button" class="btn" data-act="rm-doc-conectar" data-tip="${RMD.curto === 'conectar de novo' ? 'A autorização do Google expirou ou foi tirada: clique para autorizar de novo' : 'Autorizar o Tempo a ler e escrever no doc de Rafa (uma vez)'}">${icon('doc')} Conectar o doc</button>`;
  const quando = RMD.ultimo ? new Date(RMD.ultimo).toTimeString().slice(0, 5) : '';
  const pend = (d.metas || []).reduce((n, m) => n + (m.registros || []).filter(r => r.nd).length + (m.notas || []).filter(x => x.nd).length + (m.doc_apagar || []).length, 0);
  const sem = ((d.doc_sync || {}).sem_trecho || []);
  const tip = RMD.erro ? 'Erro: ' + RMD.erro : `Doc de Rafa (aba METAS 2026)${quando ? ' · sincronizado às ' + quando : ''}${pend ? `\n${pend} mudança${pend > 1 ? 's' : ''} esperando ir para o doc` : ''}${sem.length ? '\nSem lugar no doc: ' + sem.join(', ') : ''}\nClique para sincronizar agora`;
  return `<button type="button" class="btn${RMD.erro ? ' danger' : ''}" data-act="rm-doc-sync" data-tip="${esc(tip)}">${icon('doc')} ${RMD.rodando ? 'Sincronizando…' : RMD.erro ? 'Doc: ' + (RMD.curto || 'erro') : 'Doc' + (quando ? ' · ' + quando : '')}</button>`;
}
ACTIONS['rm-doc-sync'] = () => rmDocSync(true);
ACTIONS['rm-doc-conectar'] = async () => {
  const w = window.open('about:blank', 'tempo-gdocs', 'width=480,height=680');
  try { const r = await rmDocApi({}, '?start=1'); if (w && !w.closed) w.location.href = r.url; else location.href = r.url; }
  catch (e) { if (w) w.close(); toast('Não consegui conectar: ' + e.message); }
};
if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('message', (e) => { if (e.origin !== location.origin || e.data !== 'gdocs-ok') return; toast('Doc de Rafa conectado'); RMD.status = null; rmDocSync(true); });
/* Janela de nota (lista suspensa com as 6 notas). Modos:
   - nova: nota + data + anotação opcional;
   - editar um período: muda a nota/data e as anotações daquele período (anotação apagada = campo vazio).
   O período "nota antiga X de 3" pode virar uma nota nova ou ficar como está. */
const rmSelNota = (v, antiga) => `<select id="rm-sel" class="input rm-sel">${antiga ? `<option value="">Nota antiga ${esc(antiga.n)} de 3 (manter)</option>` : ''}${RM_NOTAS.map(n => `<option value="${n.id}" ${v === n.id ? 'selected' : ''}>${esc(n.nome)}</option>`).join('')}</select>`;
function rmNotaBox(m, p) {
  const nova = !p; const regs = p ? p.regs : [];
  const titulo = nova ? 'Adicionar nota' : p.antes ? 'Editar anotações' : 'Editar nota';
  const data0 = nova ? ymd(new Date()) : p.nota ? p.nota.data : p.data;
  const l = openLayer({ html: `<div class="dh"><h2>${titulo}: ${esc(m.titulo)}</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar" data-tip="Fechar sem salvar">${icon('x')}</button></div>
    <div class="db stack" style="gap:14px">
      ${p && p.antes ? '' : `<div class="row" style="gap:12px;align-items:flex-end;flex-wrap:wrap"><div class="field"><label for="rm-sel">Nota</label>${rmSelNota(nova ? rmNotaAtual(m) : p.nota ? p.nota.nota : '', p && p.antiga)}</div>
        <div class="field"><label for="rm-dt">Data da nota</label><input id="rm-dt" class="input rm-dt" type="date" value="${esc(data0)}" ${p && p.antiga ? 'disabled' : ''}></div></div>`}
      ${regs.map((r, k) => `<div class="field"><label for="rm-r${k}">Anotação de ${esc(fmtDate(r.data))}</label><textarea id="rm-r${k}" class="input" rows="${Math.min(10, Math.max(3, Math.ceil(String(r.texto).length / 90)))}" data-rm-reg="${r.i}">${esc(r.texto)}</textarea></div>`).join('')}
      ${regs.length ? '<span class="small muted">Para apagar uma anotação, deixe o campo vazio.</span>' : ''}
      ${nova ? `<div class="field"><label for="rm-txt">Anotação (opcional)</label><textarea id="rm-txt" class="input" rows="4" placeholder="O que você viu, com detalhes"></textarea></div>` : ''}
    </div>
    <div class="df"><button class="btn" data-act="close-layer">Cancelar</button><button class="btn primary" data-rm-ok data-tip="Salva no histórico da meta">Salvar</button></div>` });
  l.box.addEventListener('click', (e) => {
    if (!e.target.closest('[data-rm-ok]')) return;
    const q = (s) => l.box.querySelector(s); const v = q('#rm-sel') ? q('#rm-sel').value : ''; const dt = (q('#rm-dt') && q('#rm-dt').value) || data0;
    const txt = q('#rm-txt') ? q('#rm-txt').value.trim() : '';
    const edits = [...l.box.querySelectorAll('[data-rm-reg]')].map(t => { const r = regs.find(x => String(x.i) === t.dataset.rmReg); return { i: r.i, orig: r.texto, novo: t.value.trim() }; });
    rmMuda(m.id, (mm) => {
      mm.notas = mm.notas || []; mm.registros = mm.registros || [];
      edits.forEach(x => { const r = mm.registros[x.i]; if (r && r.texto === x.orig && x.novo !== x.orig) { if (x.novo) { rmDocEdita(r, { data: r.data, texto: r.texto }); r.texto = x.novo; rmEditou(r); } else { rmDocApaga(mm, r, { data: r.data, texto: r.texto }); r._apagar = true; } } });
      if (nova) { rmPoeNota(mm, dt, v); if (txt) mm.registros.push(rmCriou({ data: dt, texto: txt, nd: true })); }
      else if (p.nota) { const n = mm.notas[p.nota.i]; if (n && n.data === p.nota.data && (n.nota !== v || dt !== n.data)) { rmDocEdita(n, { data: n.data, nota: n.nota }); n.nota = v; if (dt !== n.data) { n.data = dt; delete n.mes; } rmEditou(n); } }
      else if (p.antiga && v) { const r = mm.registros[p.antiga.i]; if (r && rmAntiga(r)) { if (p.antiga.extra) r.texto = p.antiga.extra; else r._apagar = true; mm.notas.push(rmCriou({ data: p.data, nota: v, nd: true })); } }
      mm.registros = mm.registros.filter(r => !r._apagar);
    });
    l.close(); toast(nova ? `Nota ${rmNota(v).nome} salva` : 'Alterações salvas');
  });
}
const rmMeta = (id) => ((rmDados() || {}).metas || []).find(x => x.id === id);
const rmPer = (m, k) => rmPeriodos(m)[Number(k)];
ACTIONS['rm-nsel'] = (el) => {
  const m = rmMeta(el.dataset.id); if (!m || typeof openCombo !== 'function') return;
  const ps = rmPeriodos(m); const k = el.dataset.k != null ? Number(el.dataset.k) : null; const p = k == null ? null : ps[k];
  if (p && !p.nota) return;
  const ultima = !p || !ps.slice(k + 1).some(y => y.nota);
  openCombo(el, { kind: 'rm_nota', value: p ? p.nota.nota : rmNotaAtual(m), onPick: async (v) => {
    if (ultima) {
      const u = rmUltNota(m); const hoje = ymd(new Date());
      if (u && rmMesDe(u.data) !== rmMesDe(hoje)) {
        const ok = await confirmBox({ title: 'Dar a nota deste mês?', body: `A última nota de “${esc(m.titulo)}” é de ${esc(u.mes ? rmMes(u.data) : fmtDate(u.data))} (<b>${esc(rmNota(u.nota).nome)}</b>). A nota <b>${esc(rmNota(v).nome)}</b> entra no histórico com a data de hoje, e a anterior fica como está.` });
        if (!ok) return;
      }
      rmMuda(m.id, (mm) => rmPoeNota(mm, hoje, v)); toast(`Nota ${rmNota(v).nome} salva com a data de hoje`); return;
    }
    const quando = p.nota.mes ? rmMes(p.data) : fmtDate(p.data);
    const ok = await confirmBox({ title: 'Trocar uma nota antiga?', body: `A nota de ${esc(quando)} de “${esc(m.titulo)}” passa de <b>${esc(rmNota(p.nota.nota).nome)}</b> para <b>${esc(rmNota(v).nome)}</b>. A data e as anotações desse período ficam como estão.` });
    if (!ok) return;
    rmMuda(m.id, (mm) => { const n = (mm.notas || [])[p.nota.i]; if (n && n.data === p.nota.data && n.nota === p.nota.nota) { rmDocEdita(n, { data: n.data, nota: n.nota }); n.nota = v; rmEditou(n); } });
    toast(`Nota de ${quando} trocada para ${rmNota(v).nome}`);
  } });
};
ACTIONS['rm-nota-add'] = (el) => { const m = rmMeta(el.dataset.id); if (m) rmNotaBox(m, null); };
/* Editar Nota (botão de baixo) = o último período; o lápis de cada período edita aquele período. */
ACTIONS['rm-nota-ed'] = (el) => { const m = rmMeta(el.dataset.id); if (!m) return; const ps = rmPeriodos(m); const p = el.dataset.k != null ? ps[Number(el.dataset.k)] : ps[ps.length - 1]; if (p) rmNotaBox(m, p); };
ACTIONS['rm-nota-del'] = async (el) => {
  const m = rmMeta(el.dataset.id); const p = m && rmPer(m, el.dataset.k); if (!p || p.antes) return;
  const nome = p.nota ? `${rmNota(p.nota.nota).nome} de ${p.nota.mes ? rmMes(p.data) : fmtDate(p.data)}` : `Nota antiga ${p.antiga.n} de 3 (${rmMes(p.data)})`;
  const ok = await confirmBox({ title: 'Apagar esta nota?', body: `${esc(nome)} sai do histórico de “${esc(m.titulo)}”. As anotações continuam, no período anterior.`, ok: 'Apagar', danger: true });
  if (!ok) return;
  rmMuda(m.id, (mm) => {
    if (p.nota) { const x = (mm.notas || [])[p.nota.i]; if (x && x.data === p.nota.data && x.nota === p.nota.nota) { rmDocApaga(mm, x, { data: x.data, nota: x.nota }); mm.notas.splice(p.nota.i, 1); } }
    else { const r = (mm.registros || [])[p.antiga.i]; if (r && rmAntiga(r)) { if (p.antiga.extra) r.texto = p.antiga.extra; else mm.registros.splice(p.antiga.i, 1); } }
  });
  toast('Nota apagada');
};
ACTIONS['rm-anotar'] = (el) => {
  const id = el.dataset.id; const m = rmMeta(id); if (!m) return;
  const l = openLayer({ html: `<div class="dh"><h2>Anotar: ${esc(m.titulo)}</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar" data-tip="Fechar sem salvar">${icon('x')}</button></div>
    <div class="db stack" style="gap:10px"><div class="field"><label for="rm-txt">O que você viu hoje</label><textarea id="rm-txt" class="input" rows="4" placeholder="ex.: cortou a carne sozinho, indo e voltando com a faca"></textarea></div></div>
    <div class="df"><button class="btn" data-act="close-layer">Cancelar</button><button class="btn primary" data-rm-ok data-tip="Salva a anotação com a data de hoje">Salvar</button></div>` });
  setTimeout(() => l.box.querySelector('#rm-txt')?.focus(), 30);
  l.box.addEventListener('click', (e) => { if (!e.target.closest('[data-rm-ok]')) return; const t = l.box.querySelector('#rm-txt').value.trim();
    if (!t) { l.box.querySelector('#rm-txt').focus(); return toast('Escreva a anotação.'); }
    rmMuda(id, (mm) => { (mm.registros = mm.registros || []).push(rmCriou({ data: ymd(new Date()), texto: t, nd: true })); }); l.close(); toast('Anotação salva'); });
};

/* ───────── Relatório completo (camada): texto do doc com seções que abrem/fecham, busca e destaque ───────── */
const RD = { id: '', q: '', i: 0, dest: false, fechadas: new Set(), layer: null };
/* Blocos → seções. Pula o "ÍNDICE" (sumário do doc): o título ÍNDICE e a sequência de títulos/itens colados
   a ele; o último título da sequência, que já vem seguido de texto, é a primeira seção de verdade. */
const rmBlTxt = (t) => typeof t === 'string' ? t : (t || []).map(x => x[0]).join('');
function rmSecoes(blocos) {
  const bl = (blocos || []).slice(); const out = []; let cur = { titulo: '', itens: [] };
  for (let i = 0; i < bl.length; i++) {
    const k = bl[i][0]; const txt = rmBlTxt(bl[i][1]);
    if (k === 'h' && /^\s*[ÍI]NDICE\b/i.test(txt)) { while (i + 2 < bl.length && ['h', 'li'].includes(bl[i + 1][0]) && ['h', 'li'].includes(bl[i + 2][0])) i++; continue; }
    if (k === 'h') { if (cur.titulo || cur.itens.length) out.push(cur); cur = { titulo: txt.replace(/^[•\s]+/, '').trim(), itens: [] }; continue; }
    cur.itens.push(bl[i]);
  }
  if (cur.titulo || cur.itens.length) out.push(cur);
  // a linha solta antes do primeiro título (nome e data) já está no cabeçalho
  if (out.length > 1 && !out[0].titulo && out[0].itens.every(x => rmBlTxt(x[1]).length < 60)) out.shift();
  return out;
}
const rmRuns = (t) => (typeof t === 'string' ? esc(t) : (t || []).map(([s, g]) => ['p', 'n', 'm'].includes(g) ? `<span class="rd-${g}">${esc(s)}</span>` : esc(s)).join('')).replace(/\n/g, '<br>');
function rmItensHTML(itens) {
  let h = '', ul = false;
  itens.forEach(([k, t]) => {
    if (k === 'li') { if (!ul) { h += '<ul>'; ul = true; } h += `<li>${rmRuns(t)}</li>`; return; }
    if (ul) { h += '</ul>'; ul = false; }
    h += `<p${k === 'leg' ? ' class="rd-leg"' : ''}>${rmRuns(t)}</p>`;
  });
  return h + (ul ? '</ul>' : '');
}
function rmDocCorpo(secs, todasAbertas) {
  return secs.map((s, i) => { const ab = todasAbertas || !RD.fechadas.has(i); const h1 = i === 0 || /^resumo$/i.test(s.titulo);
    const tit = !s.titulo ? '' : todasAbertas ? `<div class="rd-sh ${h1 ? 'rd-h1' : ''}">${esc(s.titulo)}</div>`
      : `<button type="button" class="rd-sh ${h1 ? 'rd-h1' : ''}" data-act="rd-sec" data-i="${i}" aria-expanded="${ab}" data-tip="${ab ? 'Fechar' : 'Abrir'} esta parte"><span>${esc(s.titulo)}</span><span class="btn sm icon gg-tg" aria-hidden="true">${icon(ab ? 'chevU' : 'chevD')}</span></button>`;
    return `<section class="rd-sec ${ab ? '' : 'fechada'}">${tit}${ab ? `<div class="rd-sb">${rmItensHTML(s.itens)}</div>` : ''}</section>`; }).join('');
}
function rmDocInfo(r, d) { const p = rmProf(d, r.profissional); return [fmtDate(r.data), RM_TIPOS[r.tipo] || r.tipo, p.nome ? `${p.nome}${p.papel ? ` (${p.papel})` : ''}` : ''].filter(Boolean).join(' · '); }

/* Marca as ocorrências da busca (sem acento, sem diferença de maiúscula) nos textos do corpo. */
function rdMarca(raiz, q) {
  const alvo = rmSemAcento(q.trim()); if (!alvo) return 0;
  const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT); const nos = []; let n; while ((n = w.nextNode())) { if (!n.parentNode.closest('.gg-tg')) nos.push(n); }
  let total = 0;
  nos.forEach(no => {
    const s = no.nodeValue; let norm = ''; const mapa = [];
    for (let i = 0; i < s.length; i++) { const c = rmSemAcento(s[i]); for (let j = 0; j < c.length; j++) { norm += c[j]; mapa.push(i); } }
    const hits = []; let k = norm.indexOf(alvo); while (k >= 0) { hits.push([mapa[k], mapa[k + alvo.length - 1] + 1]); k = norm.indexOf(alvo, k + alvo.length); }
    if (!hits.length) return;
    const frag = document.createDocumentFragment(); let pos = 0;
    hits.forEach(([a, b]) => { if (a > pos) frag.appendChild(document.createTextNode(s.slice(pos, a))); const mk = document.createElement('mark'); mk.className = 'rd-hit'; mk.textContent = s.slice(a, b); frag.appendChild(mk); pos = b; total++; });
    if (pos < s.length) frag.appendChild(document.createTextNode(s.slice(pos)));
    no.parentNode.replaceChild(frag, no);
  });
  return total;
}
function rdPinta(l, rolar) {
  const a = rmAba(RD.id); const corpo = l.box.querySelector('[data-rd-corpo]'); if (!a || !corpo) return;
  const secs = rmSecoes(a.blocos); const q = RD.q.trim();
  if (q) secs.forEach((s, i) => { if (rmSemAcento(s.titulo + ' ' + s.itens.map(x => rmBlTxt(x[1])).join(' ')).includes(rmSemAcento(q))) RD.fechadas.delete(i); }); // seções com ocorrência abrem sozinhas
  corpo.innerHTML = rmDocCorpo(secs, false);
  corpo.classList.toggle('rd-dest', RD.dest);
  const total = rdMarca(corpo, q); const hits = corpo.querySelectorAll('mark.rd-hit');
  if (RD.i >= total) RD.i = 0; if (RD.i < 0) RD.i = Math.max(0, total - 1);
  hits.forEach((h, i) => h.classList.toggle('atual', i === RD.i));
  const cont = l.box.querySelector('[data-rd-cont]'); if (cont) cont.textContent = q ? (total ? `${String(RD.i + 1).padStart(2, '0')} de ${String(total).padStart(2, '0')}` : 'nada') : '';
  l.box.querySelectorAll('[data-rd-nav]').forEach(b => { b.disabled = total < 2; });
  if (rolar && hits[RD.i]) hits[RD.i].scrollIntoView({ block: 'center', behavior: 'smooth' });
}
ACTIONS['rm-doc'] = (el) => {
  const d = rmDados(); const r = ((d || {}).relatorios || []).find(x => x.id === el.dataset.id); const a = rmAba(el.dataset.id); if (!r || !a) return;
  RD.id = r.id; RD.q = ''; RD.i = 0; RD.fechadas = new Set(); const link = rmLinkDoc(r);
  const l = openLayer({ wide: true, onClose: () => { RD.layer = null; }, html: `<div class="rd" style="--rm-f:${RM.fonte}">
    <div class="rd-top"><h1 class="rd-tit">${esc(r.titulo)}</h1><div class="rd-bts"><button type="button" class="btn" data-act="rd-pdf" data-tip="Salva o relatório inteiro em PDF">Salvar PDF</button>${link ? `<a class="btn" href="${esc(link)}" target="_blank" rel="noopener" data-tip="Abre esta aba no doc de Rafa">Abrir no doc</a>` : ''}<button type="button" class="btn icon" data-act="close-layer" aria-label="Fechar" data-tip="Fechar">${icon('x')}</button></div></div>
    <div class="rd-info small">${esc(rmDocInfo(r, d))} · texto completo do doc</div>
    <div class="rd-ferr"><label class="rd-busca">${icon('search')}<input type="search" data-rd-q placeholder="Buscar neste relatório" aria-label="Buscar neste relatório"><span class="muted mono" data-rd-cont></span><button type="button" class="btn sm icon" data-act="rd-nav" data-rd-nav data-v="-1" data-tip="Ocorrência anterior" aria-label="Anterior" disabled>${icon('chevU')}</button><button type="button" class="btn sm icon" data-act="rd-nav" data-rd-nav data-v="1" data-tip="Próxima ocorrência (Enter)" aria-label="Próxima" disabled>${icon('chevD')}</button></label>
      <label class="rd-dest-bt" data-tip="Pinta de verde os pontos positivos e de vermelho os negativos, como no doc">Destacar Positivo/Negativo<span class="switch rd-sw"><input type="checkbox" data-rd-dest ${RD.dest ? 'checked' : ''}><span></span></span></label></div>
    <div class="rd-corpo" data-rd-corpo></div></div>` });
  l.box.classList.add('rd-box'); RD.layer = l;
  rdPinta(l, false);
  l.box.addEventListener('input', (e) => { if (e.target.matches('[data-rd-q]')) { RD.q = e.target.value; RD.i = 0; rdPinta(l, true); } });
  l.box.addEventListener('change', (e) => { if (e.target.matches('[data-rd-dest]')) { RD.dest = e.target.checked; l.box.querySelector('[data-rd-corpo]').classList.toggle('rd-dest', RD.dest); } });
  l.box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('[data-rd-q]')) { e.preventDefault(); RD.i += e.shiftKey ? -1 : 1; rdPinta(l, true); } });
};
ACTIONS['rd-nav'] = (el) => { if (!RD.layer) return; RD.i += Number(el.dataset.v); rdPinta(RD.layer, true); };
ACTIONS['rd-sec'] = (el) => { if (!RD.layer) return; rmTroca(RD.fechadas, Number(el.dataset.i)); rdPinta(RD.layer, false); };

/* PDF: página própria com as fontes do relatório, todas as seções abertas e o destaque como está na tela. */
function rmDocPdfHTML(r, d) {
  const a = rmAba(r.id); const base = location.origin;
  const css = `@font-face{font-family:"Instrument Serif";src:url("${base}/fonts/InstrumentSerif-Regular.woff2") format("woff2")}
@font-face{font-family:"Source Serif 4";src:url("${base}/fonts/SourceSerif4-Variable.woff2") format("woff2");font-weight:200 900}
@font-face{font-family:"Source Serif 4";src:url("${base}/fonts/SourceSerif4-Italic-Variable.woff2") format("woff2");font-style:italic;font-weight:200 900}
@font-face{font-family:"Sora";src:url("${base}/fonts/Sora-Variable.ttf") format("truetype");font-weight:100 800}
@page{size:A4;margin:18mm 16mm}body{margin:0;font:12pt/1.5 "Source Serif 4",Georgia,serif;color:#121212}
h1{font:400 40pt/.95 "Instrument Serif",Georgia,serif;text-transform:uppercase;margin:0 0 10px;border-top:1px solid #121212;padding-top:12px}
.info{font:9pt "Sora",Arial,sans-serif;border-top:1px solid #121212;border-bottom:1px solid #121212;padding:6px 0;margin-bottom:8px}
.rd-sec{border-bottom:1px solid #121212;padding:10px 0}.rd-sh{font-style:italic;text-transform:uppercase;font-size:13pt;margin-bottom:6px}
.rd-sh.rd-h1{font-style:normal;font-weight:700}p{margin:0 0 8px}ul{margin:0 0 8px;padding-left:20px}.rd-leg{font-size:9pt;color:#5D5D5D}
.rd-dest .rd-p{background:#CDEFD4}.rd-dest .rd-n{background:#FFE7E8}`;
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(r.titulo)}</title><style>${css}</style></head><body>
<h1>${esc(r.titulo)}</h1><div class="info">${esc(rmDocInfo(r, d))} · texto completo do doc de Rafa</div>
<div class="${RD.dest ? 'rd-dest' : ''}">${rmDocCorpo(rmSecoes(a.blocos), true)}</div></body></html>`;
}
ACTIONS['rd-pdf'] = () => {
  const d = rmDados(); const r = ((d || {}).relatorios || []).find(x => x.id === RD.id); if (!r || !rmAba(r.id)) return;
  const html = rmDocPdfHTML(r, d); const nome = `Rafa_${r.data}_${String(r.titulo).replace(/[^\p{L}\p{N}]+/gu, '_').slice(0, 60)}`;
  if (typeof isMacApp === 'function' && isMacApp()) {
    try { window.webkit.messageHandlers.tempo.postMessage({ type: 'pdf', html, nome, pasta: 'Rafa' }); toast('Gerando o PDF…'); } catch (e) { toast('Não consegui gerar o PDF.'); }
    return;
  }
  const w = window.open('', '_blank'); if (!w) { toast('Permita janelas pop-up para gerar o PDF.'); return; }
  w.document.write(html); w.document.close(); setTimeout(() => { try { w.focus(); w.print(); } catch (e) { /* ok */ } }, 600);
};


/* ───────── Relatório completo da avaliação (V3.05.26), no modelo do relatório do Aulinhas ─────────
   Abre pelo "+ informações" da Avaliação. Tudo vem das respostas do Rafa no Aulinhas no mês escolhido. */
ACTIONS['rm-av-rel'] = (el) => { RM.relMes = el.dataset.v || ''; go('rafaaval'); };
const rmPct = (a) => a && a.n ? Math.round(a.ok / a.n * 100) : null;
const rmMin = (seg) => { const m = Math.round(seg / 60); return m >= 60 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}` : `${m} min`; };
function rmTendencia(ds) {
  const ks = Object.keys(ds || {}).sort(); if (ks.length < 2) return null;
  const u = ds[ks[ks.length - 1]], ant = ks.slice(0, -1).reduce((a, k) => ({ n: a.n + ds[k].n, ok: a.ok + ds[k].ok }), { n: 0, ok: 0 });
  return Math.round((u.ok / u.n - ant.ok / ant.n) * 100);
}
function rmEvolucaoSVG(ds) {
  const ks = Object.keys(ds || {}).sort(); if (ks.length < 2) return '';
  const W = 120, H = 28, P = 4; const xy = ks.map((k, i) => [P + i / (ks.length - 1) * (W - 2 * P), P + (1 - ds[k].ok / ds[k].n) * (H - 2 * P)].map(v => Math.round(v * 10) / 10));
  return `<svg class="rm-rel-ev" viewBox="0 0 ${W} ${H}" role="img" aria-label="Acerto por dia: ${ks.map(k => `${fmtDate(k)} ${Math.round(ds[k].ok / ds[k].n * 100)}%`).join(', ')}"><polyline points="${xy.map(p => p.join(',')).join(' ')}"/>${ks.map((k, i) => `<circle cx="${xy[i][0]}" cy="${xy[i][1]}" r="3.5" data-tip="${esc(fmtDate(k))}: ${Math.round(ds[k].ok / ds[k].n * 100)}% (${ds[k].ok} de ${ds[k].n})"/>`).join('')}</svg>`;
}
VIEWS.rafaaval = () => {
  const hoje = ymd(new Date()).slice(0, 7); const mes = RM.relMes || RM.mesSel || hoje;
  if (!RMA.mes && !RMA.rodando) setTimeout(() => rmAvCarrega(), 0);
  const titulo = rmJanela(mes) ? 'Relatório dos últimos 30 dias' : 'Relatório de ' + rmMesNome(mes);
  const voltar = `<button type="button" class="btn" data-act="go" data-route="rafametas" data-tip="Voltar para as Metas de Rafa">${icon('chevL')} Metas de Rafa</button>`;
  if (!RMA.sessoes || RMA.rodando) return { title: titulo, actions: voltar, html: '<div class="panel"><div class="panel-b muted">Lendo as respostas do Aulinhas…</div></div>' };
  if (RMA.erro) return { title: titulo, actions: voltar, html: `<div class="panel"><div class="panel-b muted">Não consegui ler o Aulinhas: ${esc(RMA.erro)}</div></div>` };
  const av = rmAvalia(RMA.sessoes, mes); const pl = (db.setting('rafaPlanoMes', null) || {})[mes] || {};
  const meses = rmMesesDisponiveis();
  const seletor = meses.length ? `<div class="seg rm-meses" role="tablist">${meses.map(k => `<button type="button" role="tab" class="${k === mes ? 'on' : ''}" aria-selected="${k === mes}" data-act="rm-rel-mes" data-v="${k}" data-tip="Relatório de ${rmMesNome(k)}">${rmMesNome(k).replace(/^./, c => c.toUpperCase())}</button>`).join('')}</div>` : '';
  if (!av.tot) return { title: titulo, actions: voltar, html: `<div class="stack" style="gap:14px">${seletor}<div class="panel"><div class="panel-b muted">Sem respostas do Rafa no Aulinhas ${rmJanela(mes) ? 'nos últimos 30 dias' : 'em ' + esc(rmMesNome(mes))}.</div></div></div>` };
  const media = rmPct({ n: av.tot, ok: av.ok }); const dias = Object.keys(av.porDia).sort();
  const kpi = (v, l, tip, extra = '') => `<div class="kpi" data-tip="${esc(tip)}"><div class="k">${l}</div><div class="v">${v}</div>${extra ? `<div class="s">${extra}</div>` : ''}</div>`;
  const resumo = `<div class="rm-rel-kpis">${kpi(`${media}%`, 'Média geral', `${av.ok} de ${av.tot} respostas certas`, rmPill(rmPctNota(media)))}${kpi(av.tot, 'Respostas', 'Cada lacuna de completar letra conta em cada tentativa até ficar certa')}${kpi(av.nses, 'Atividades', 'Vezes que ele fez uma atividade no mês')}${kpi(dias.length, 'Dias de treino', 'Dias com pelo menos uma atividade')}${kpi(rmMin(av.tempo), 'Tempo respondendo', 'Soma do tempo em cada questão')}</div>`;
  const matF = (f) => ((pl.fundamentos_materia || {})[f] || (av.hab[f] || {}).mat || '');
  const funds = [...new Set([...(pl.fundamentos || []), ...Object.keys(av.hab)])].filter(f => av.hab[f]).sort((a, b) => rmPct(av.hab[a]) - rmPct(av.hab[b]));
  const tend = (t) => t == null ? '<span class="small muted" data-tip="Precisa de 2 dias com respostas">—</span>' : `<span class="mono ${t > 4 ? 'rm-up' : t < -4 ? 'rm-down' : 'muted'}" data-tip="Acerto do último dia menos a média dos dias anteriores; até 4 pontos é estável">${t > 0 ? '+' : ''}${t}</span>`;
  const linhaF = (f) => { const a = av.hab[f]; return `<div class="rm-rel-l rm-rel-f"><span${RM_FUND_DICA[f] ? ` data-tip="${esc(RM_FUND_DICA[f])}"` : ''}>${esc(f)} <span class="small muted">· ${esc(matF(f))}</span></span><span class="small muted mono">${a.n} resp.</span><span class="mono">${rmPct(a)}%</span>${rmPill(rmPctNota(rmPct(a)))}${tend(rmTendencia(av.hdias[f]))}${rmEvolucaoSVG(av.hdias[f])}</div>`; };
  const cabF = `<div class="rm-rel-l rm-rel-f rm-rel-cab small muted"><span>Fundamento</span><span>Respostas</span><span>Acerto</span><span>Nota</span><span>Tendência</span><span>Por dia</span></div>`;
  const tipos = Object.entries(av.porTipo).sort((a, b) => rmPct(a[1]) - rmPct(b[1]));
  const linhaT = ([t, a]) => `<div class="rm-rel-l rm-rel-t"><span>${esc(t)}</span><span class="small muted mono">${a.n} resp.</span><span class="mono">${rmPct(a)}%</span><span class="small muted mono" data-tip="Tempo médio por questão">${Math.round(a.tempo / a.n)} s</span></div>`;
  const numsK = Object.keys(av.nums).map(Number).sort((a, b) => a - b);
  const linhaN = (n) => { const x = av.nums[n]; const tr = Object.entries(x.troca).sort((a, b) => b[1] - a[1]).slice(0, 4); return `<div class="rm-rel-l rm-rel-n"><span class="mono"><b>${n}</b></span><span class="small muted mono">${x.n} resp.</span><span class="mono">${rmPct(x)}%</span><span class="small">${tr.length ? tr.map(([v, c]) => `<span class="mono">${esc(v)}</span>${c > 1 ? ` <span class="muted">(${c}×)</span>` : ''}`).join(', ') : '<span class="muted">—</span>'}</span></div>`; };
  const linhaD = (d) => { const x = av.porDia[d]; return `<div class="rm-rel-l rm-rel-d"><span>${esc(fmtDate(d))}</span><span class="small muted mono">${x.ses} ativ.</span><span class="small muted mono">${x.n} resp.</span><span class="mono">${rmPct(x)}%</span><span class="small muted mono">${rmMin(x.tempo)}</span></div>`; };
  const linhaTr = (x) => `<div class="rm-rel-l rm-rel-n"><span><b>${esc(x.esperado)} virou ${esc(x.escrito)}</b></span><span class="small muted">${esc(x.ponto)}</span><span class="small muted mono">${x.n}×</span><span class="small">${esc(Object.keys(x.ex).join(', '))}</span></div>`;
  const linhaQ = (x) => `<div class="rm-rel-l rm-rel-t"><span>${esc(x.nome)}${x.hab ? ` <span class="small muted">· ${esc(x.hab)}</span>` : ''}</span><span class="small muted mono">${x.ok} de ${x.n}</span><span class="mono">${rmPct(x)}%</span><span></span></div>`;
  const sec = (t, sub, corpo) => `<div class="panel"><div class="panel-b stack" style="gap:8px"><h3>${t}</h3>${sub ? `<span class="small muted">${sub}</span>` : ''}${corpo}</div></div>`;
  return { title: titulo, actions: voltar, html: `<div class="stack rm rm-rel" style="gap:14px;--rm-f:${RM.fonte}">
    ${seletor}
    <div class="panel"><div class="panel-b">${resumo}</div></div>
    ${sec('Por fundamento', 'Do que ele mais erra para o que mais acerta. Tendência = acerto do último dia menos a média dos dias anteriores.', cabF + funds.map(linhaF).join(''))}
    ${av.parados.length ? sec('Pontos que não melhoram', 'Abaixo de 80% no último dia e sem subir em relação aos dias anteriores.', av.parados.map(x => `<div class="rm-rel-l rm-rel-t"><span><b>${esc(x.nome)}</b></span><span class="small muted mono">antes ${Math.round(x.pa * 100)}%</span><span class="mono">${Math.round(x.pu * 100)}%</span><span class="small muted mono">${esc(fmtDate(x.dia))}</span></div>`).join('')) : ''}
    ${av.padroes.length ? sec('Padrões de erro', 'O que se repete nos erros dele, com o nome que fono e psicopedagogia usam: classificação de Zorzi para a escrita, erros léxicos e sintáticos para os números. Aparece com 2 vezes ou mais no mês.', av.padroes.map(rmPadraoLinha).join('')) : ''}
    ${av.trocas.length ? sec('Trocas de letras', 'O que ele escreveu no lugar da letra certa, cada direção separada.', av.trocas.map(linhaTr).join('')) : ''}
    ${numsK.length ? sec('Por número', 'Quanto acerta cada número e com o que confunde.', numsK.map(linhaN).join('')) : ''}
    ${sec('Por tipo de questão', 'Do que ele mais erra para o que mais acerta, com o tempo médio por questão.', tipos.map(linhaT).join(''))}
    ${av.erra.length ? sec('Questões que ele mais erra', 'Onde precisa de reforço.', av.erra.map(linhaQ).join('')) : ''}
    ${av.acerta.length ? sec('Questões que mais acerta', `90% a 100%, com ${RM_AV_MIN} respostas ou mais: o que pode ir saindo do treino.`, av.acerta.map(linhaQ).join('')) : ''}
    ${sec('Por dia', 'Atividades, respostas, acerto e tempo de cada dia de treino.', dias.slice().reverse().map(linhaD).join(''))}
  </div>` };
};
ACTIONS['rm-rel-mes'] = (el) => { RM.relMes = el.dataset.v; render(); };
