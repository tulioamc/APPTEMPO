// Tempo Intelligence: consultas que a IA pode pedir e o ciclo de conversa (com a IA simulada).
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');
function setup(extra = {}) {
  const m = load(['js/store.js', 'js/domain.js', 'js/intelligence.js', ...(extra.__files || [])], ['db', 'iaExecutar', 'iaPerguntar', 'iaMd', 'IA', 'VIEWS', 'iaConvs', 'IA_TOOLS', 'iaAcao'],
    { ACTIONS: {}, CHANGES: {}, VIEWS: {}, S: {}, toast() {}, render() {}, icon: () => '', confirmBox: async () => true,
      statusCat: (id) => m.db.get('tempo_status_options', id)?.category, bankToken: async () => 'tk', ...extra });
  m.db.data = m.db.empty(); m.db.loaded = true; const vmctx = m.ctx; m.ctx = new Proxy({}, { get: (_, k) => require('vm').runInContext(String(k), vmctx) });
  const D = m.db;
  D.insert('tempo_status_options', { id: 's1', kind: 'project', name: 'Em andamento', category: 'active' }, true);
  D.insert('tempo_agencies', { id: 'ag', name: 'Agência X' }, true);
  D.insert('tempo_clients', { id: 'cl', name: 'Cliente Y', agency_id: 'ag' }, true);
  D.insert('tempo_projects', { id: 'p1', name: 'Filme', client_id: 'cl', status_id: 's1', budget: 3000 }, true);
  D.insert('tempo_payments', { id: 'pg', project_id: 'p1', amount: 1000, date: '2026-11-10' }, true);
  D.insert('tempo_time_entries', { id: 'e1', project_id: 'p1', state: 'done', segments: [{ s: new Date(2026, 10, 9, 9).toISOString(), e: new Date(2026, 10, 9, 11, 30).toISOString() }, { s: new Date(2026, 10, 10, 14).toISOString(), e: new Date(2026, 10, 10, 15).toISOString() }] }, true);
  D.insert('tempo_expenses', { id: 'x1', kind: 'out', month: '2026-11', cat: 'Alimentação', name: 'Mercado', amount: 200, status: 'Pago' }, true);
  D.insert('tempo_expenses', { id: 'x2', kind: 'out', month: '2026-11', cat: 'Casa', name: 'Luz', amount: 50, status: 'Não teve' }, true);
  D.insert('tempo_notices', { id: 't1', kind: 'todo', status: 'open', title: 'Mandar orçamento', data: { due: '2020-01-02' } }, true);
  return m;
}
test('horas por projeto, dia da semana e hora do dia, recortadas no período', () => {
  const t = setup();
  const r = t.iaExecutar('horas_trabalhadas', { de: '2026-11-01', ate: '2026-11-30', agrupar: 'projeto' });
  assert.equal(r.total, '03:30'); assert.equal(r.grupos[0].nome, 'Filme');
  assert.equal(t.iaExecutar('horas_trabalhadas', { de: '2026-11-10', ate: '2026-11-10', agrupar: 'dia' }).total, '01:00');
  const h = t.iaExecutar('horas_trabalhadas', { de: '2026-11-01', ate: '2026-11-30', agrupar: 'hora_do_dia' });
  assert.deepEqual(h.grupos.map(g => g.nome), ['09h', '10h', '11h', '14h']); assert.equal(h.grupos[2].horas, '00:30');
  assert.equal(t.iaExecutar('horas_trabalhadas', { de: '2026-11-01', ate: '2026-11-30', agrupar: 'dia_da_semana' }).grupos[0].nome, 'segunda');
});
test('projetos, recebimentos, despesas e to-dos', () => {
  const t = setup();
  const p = t.iaExecutar('projetos', {}).projetos[0];
  assert.equal(p.em_aberto, 2000); assert.equal(p.agencia, 'Agência X'); assert.equal(p.horas, '03:30');
  const r = t.iaExecutar('recebimentos_pj', { de: '2026-11-01', ate: '2026-11-30', agrupar: 'cliente' });
  assert.equal(r.total, 1000); assert.equal(r.em_aberto_hoje, 2000);
  const d = t.iaExecutar('despesas_pf', { de_mes: '2026-11', ate_mes: '2026-11', agrupar: 'categoria' });
  assert.equal(d.total, 200, '"Não teve" fica de fora');
  assert.equal(t.iaExecutar('todos', { estado: 'atrasados' }).quantidade, 1);
  assert.ok(t.iaExecutar('inventada', {}).erro);
});
test('conversa: a IA pede uma consulta, recebe o resultado e responde; tudo fica salvo', async () => {
  const pedidos = [];
  const respostas = [
    { content: [{ type: 'tool_use', id: 'u1', name: 'recebimentos_pj', input: { de: '2026-11-01', ate: '2026-11-30', agrupar: 'mes' } }], stop_reason: 'tool_use' },
    { content: [{ type: 'text', text: 'Você recebeu **R$ 1.000,00** em novembro.' }], stop_reason: 'end_turn' },
  ];
  const t = setup({ fetch: async (url, o) => { pedidos.push(JSON.parse(o.body)); return { ok: true, status: 200, json: async () => respostas.shift() }; } });
  await t.iaPerguntar('Quanto recebi em novembro?');
  assert.equal(pedidos.length, 2);
  const res = pedidos[1].messages[2].content[0];
  assert.equal(res.type, 'tool_result'); assert.equal(JSON.parse(res.content).total, 1000);
  assert.equal(t.iaConvs().length, 1);
  const html = t.VIEWS.intel().html;
  assert.match(html, /Consultou recebimentos/); assert.match(html, /<b>R\$ 1\.000,00<\/b>/);
});
test('erro da IA: a pergunta volta para a caixa e nada fica salvo', async () => {
  const t = setup({ fetch: async () => ({ ok: false, status: 501, json: async () => ({ error: 'sem-chave' }) }) });
  await t.iaPerguntar('Oi');
  assert.match(t.IA.erro, /chave/); assert.equal(t.IA.rascunho, 'Oi'); assert.equal(t.iaConvs().length, 0);
});
test('texto da IA é escapado', () => {
  const t = setup();
  assert.equal(t.iaMd('<img> **a**\n- b'), '<p>&lt;img&gt; <b>a</b></p><ul><li>b</li></ul>');
});
test('criar projeto: confere o cliente, mostra o cartão e só grava depois do "Criar projeto"', async () => {
  const respostas = [
    { content: [{ type: 'tool_use', id: 'c1', name: 'criar_projeto', input: { cliente: 'cliente y', nome: 'Vinheta', valor: 2500, etapas: [{ nome: 'Roteiro', horas: 2 }, { nome: 'Animação', horas: 10 }], deadlines: [{ nome: 'Entrega', data: '2026-12-20', hora: '18h', depois_da_etapa: 2 }] } }], stop_reason: 'tool_use' },
    { content: [{ type: 'text', text: 'Pronto.' }], stop_reason: 'end_turn' },
    { content: [{ type: 'tool_use', id: 'c2', name: 'criar_projeto', input: { cliente: 'Cliente Y', nome: 'Outro', etapas: [{ nome: 'A' }] } }], stop_reason: 'tool_use' },
    { content: [{ type: 'text', text: 'Ok, não criei.' }], stop_reason: 'end_turn' },
  ];
  const t = setup({ fetch: async () => ({ ok: true, status: 200, json: async () => respostas.shift() }) });
  t.db.insert('tempo_status_options', { id: 'w1', kind: 'work', name: 'A fazer', category: 'todo', order: 0 }, true);
  t.db.insert('tempo_status_options', { id: 'pay', kind: 'payment', name: 'Não faturado', category: 'open', order: 0 }, true);
  assert.match(t.iaExecutar('criar_projeto', {}).erro || 'x', /./);
  const espera = async () => { for (let i = 0; i < 50 && !t.IA.pendente; i++) await new Promise(r => setTimeout(r, 5)); };
  const p1 = t.iaPerguntar('Crie a Vinheta no Cliente Y'); await espera();
  assert.ok(t.IA.pendente, 'cartão de confirmação aparece');
  assert.equal(t.db.all('tempo_projects').length, 1, 'nada gravado antes de confirmar');
  assert.match(t.VIEWS.intel().html, /Criar projeto[\s\S]*Roteiro[\s\S]*Deadline · Entrega/);
  t.IA.pendente.res(true); await p1;
  const p = t.db.all('tempo_projects').find(x => x.name === 'Vinheta');
  assert.ok(p); assert.equal(p.client_id, 'cl'); assert.equal(p.budget, 2500); assert.equal(p.deadline, '2026-12-20'); assert.equal(p.deadline_time, '18:00');
  assert.deepEqual(t.db.where('tempo_tasks', x => x.project_id === p.id).sort((a, b) => a.order - b.order).map(x => [x.name, x.est_min]), [['Roteiro', 120], ['Animação', 600]]);
  assert.match(t.VIEWS.intel().html, /Projeto criado: Vinheta/);
  const p2 = t.iaPerguntar('Crie Outro'); await espera(); t.IA.pendente.res(false); await p2;
  assert.ok(!t.db.all('tempo_projects').some(x => x.name === 'Outro'), 'cancelado não grava');
  assert.match(t.VIEWS.intel().html, /Criação cancelada/);
});
test('criar projeto: cliente que não existe volta como erro para a IA', () => {
  const t = setup();
  const r = t.iaExecutar('cadastros', {}); assert.equal(r.clientes[0].cliente, 'Cliente Y');
  const { iaPlanoProjeto } = t.ctx; 
  assert.match(t.ctx.iaPlanoProjeto({ cliente: 'Nada', nome: 'X', etapas: [{ nome: 'a' }] }).erro, /não encontrado/);
});
test('consumo: custo pela tabela, explicação do dia caro e chamada simples registra o uso', async () => {
  const t = setup({ fetch: async () => ({ ok: true, status: 200, json: async () => ({ content: [{ type: 'text', text: '{"a":1}' }], usage: { input_tokens: 1000, output_tokens: 100 }, model: 'claude-sonnet-5-5' }) }), usoIntervalo: () => ['2026-12-01', '2026-12-31'] });
  const { iaCustoUSD, iaTexto, iaConsumoHTML, iaExplicaDia } = t.ctx;
  assert.equal(Math.round(iaCustoUSD('claude-sonnet-5-5', { input_tokens: 1e6, output_tokens: 1e6 })), 12);
  assert.equal(await iaTexto({ system: 's', texto: 'x', origem: 'orcamento' }), '{"a":1}');
  const uso = t.db.setting('iaUso', []); assert.equal(uso.length, 1); assert.equal(uso[0].o, 'orcamento'); assert.ok(Math.abs(uso[0].usd - 0.003) < 1e-9);
  const base = [1, 2, 3].map(() => ({ itens: [{ usd: 0.01, n: 1, q: 'a' }] }));
  const por = iaExplicaDia([{ usd: 0.5, n: 6, q: 'Relatório do ano', img: true }, { usd: 0.02, n: 1, q: 'b' }], base);
  assert.ok(por.some(x => /Relatório do ano/.test(x))); assert.ok(por.some(x => /imagem/.test(x)));
  assert.match(iaConsumoHTML('mes'), /Consumo da IA/);
});

// V3.04.40: alterar, arquivar, excluir (com senha) e criar to-do pelo chat.
function setupAcoes(senha) {
  const chamadas = [];
  const t = setup({ __files: ['js/view-registry.js', 'js/intelligence-acoes.js'], senhaBox: async (o) => { chamadas.push(o); return senha; }, logEvent() {}, fmtDate: (d) => d, fmtMoney: (v) => 'R$ ' + v });
  return { t, chamadas };
}
const resolveCartao = async (t, p, sim = true) => { for (let i = 0; i < 20 && !t.IA.pendente; i++) await new Promise(r => setTimeout(r, 0)); t.IA.pendente.res(sim); return p; };
test('IA busca agências com contagens e exclui a Cliente Direto vazia pedindo a senha', async () => {
  const { t, chamadas } = setupAcoes({});
  t.db.insert('tempo_agencies', { id: 'd1', name: 'Cliente Direto' }, true);
  t.db.insert('tempo_agencies', { id: 'd2', name: 'Cliente Direto' }, true);
  t.db.insert('tempo_clients', { id: 'c2', name: 'Padaria', agency_id: 'd1' }, true);
  const b = t.iaExecutar('buscar', { tipo: 'agencia', busca: 'cliente direto' });
  assert.equal(b.quantidade, 2); assert.deepEqual(b.itens.map(i => i.clientes), [1, 0]);
  const r = await resolveCartao(t, t.iaAcao({ name: 'excluir', input: { tipo: 'agencia', id: 'd2' } }));
  assert.equal((await r).feito, true); assert.equal(chamadas.length, 1, 'pediu a senha');
  assert.ok(!t.db.get('tempo_agencies', 'd2')); assert.ok(t.db.get('tempo_agencies', 'd1'));
});
test('excluir agência com clientes move os clientes; sem senha não faz nada', async () => {
  const { t } = setupAcoes(null);
  t.db.insert('tempo_agencies', { id: 'd1', name: 'Cliente Direto' }, true);
  const r = await resolveCartao(t, t.iaAcao({ name: 'excluir', input: { tipo: 'agencia', id: 'ag' } }));
  assert.equal((await r).cancelado, true); assert.ok(t.db.get('tempo_agencies', 'ag'));
  const ok = setupAcoes({}); const u = ok.t; u.db.insert('tempo_agencies', { id: 'd1', name: 'Cliente Direto' }, true);
  const r2 = await resolveCartao(u, u.iaAcao({ name: 'excluir', input: { tipo: 'agencia', id: 'ag' } }));
  assert.equal((await r2).feito, true); assert.equal(u.db.get('tempo_clients', 'cl').agency_id, 'd1'); assert.ok(u.db.get('tempo_projects', 'p1'));
});
test('alterar valor do projeto, arquivar cliente e criar compromisso', async () => {
  const { t, chamadas } = setupAcoes({});
  const a = await resolveCartao(t, t.iaAcao({ name: 'alterar', input: { tipo: 'projeto', id: 'p1', campos: { valor: 4500 } } }));
  assert.equal((await a).feito, true); assert.equal(t.db.get('tempo_projects', 'p1').budget, 4500);
  assert.ok((await t.iaAcao({ name: 'alterar', input: { tipo: 'projeto', id: 'p1', campos: { cor: 'azul' } } })).erro);
  const b = await resolveCartao(t, t.iaAcao({ name: 'arquivar', input: { tipo: 'cliente', id: 'cl' } }));
  assert.equal((await b).feito, true); assert.equal(t.db.get('tempo_clients', 'cl').archived, true);
  const c = await resolveCartao(t, t.iaAcao({ name: 'criar_todo', input: { titulo: 'Reunião', dia: '2026-12-10', hora: '14h', compromisso: true } }));
  const n = t.db.get('tempo_notices', (await c).id); assert.equal(n.data.due, '2026-12-10T14:00'); assert.equal(n.data.compromisso, true);
  assert.equal(chamadas.length, 0, 'sem senha fora de excluir');
});

// V3.04.43: caderno (contas do app) e cronômetro pela IA
test('caderno: fatos por etapa e cliente; prompt leva caderno e correções', () => {
  const t = setup({ __files: ['js/view-registry.js', 'js/intelligence-acoes.js', 'js/intelligence-caderno.js'], fmtDate: (d) => d });
  const D = t.db; const hoje = new Date(); const dia = (k, h) => new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - k, h).toISOString();
  ['p1', 'p1'].forEach((p, i) => { D.insert('tempo_tasks', { id: 'tk' + i, project_id: p, name: 'Storyboard', est_min: 240 }, true);
    D.insert('tempo_time_entries', { id: 'en' + i, project_id: p, task_id: 'tk' + i, state: 'done', segments: [{ s: dia(i + 1, 9), e: dia(i + 1, 15) }] }, true); });
  const f = t.ctx.iaFatos({});
  const sb = f.etapas.find(x => x.etapa === 'Storyboard'); assert.equal(sb.vezes, 2); assert.equal(sb.media_real, '06:00'); assert.equal(sb.estouro_pct, 50);
  assert.equal(f.clientes[0].cliente, 'Cliente Y');
  D.setSetting('iaCaderno', { semanal: { em: '2026-12-08T10:00:00Z', texto: '- Storyboard leva 06:00' }, correcoes: 'Agência X paga em 60 dias' });
  const sys = t.ctx.iaSistema(null); assert.match(sys, /Storyboard leva 06:00/); assert.match(sys, /CORREÇÕES DO USUÁRIO/);
});
test('cronômetro: plano de iniciar encerra o aberto; sem registro não pausa', () => {
  const t = setup({ __files: ['js/view-registry.js', 'js/intelligence-acoes.js'], fmtDate: (d) => d });
  assert.ok(t.ctx.iaPlanoCronometro({ acao: 'pausar' }).erro);
  const pl = t.ctx.iaPlanoCronometro({ acao: 'iniciar', projeto_id: 'p1' }); assert.equal(pl.ok, true); assert.equal(pl.p.id, 'p1');
  assert.ok(t.ctx.iaPlanoCronometro({ acao: 'iniciar' }).erro, 'sem projeto pede o id');
});
test('V3.04.92: registros com id; mover registro para outra tarefa do mesmo projeto; alterar horário; criar e excluir registro; deadlines', () => {
  const t = setup({ __files: ['js/view-registry.js', 'js/intelligence-acoes.js'], fmtDate: (d) => d, logEvent() {} });
  const D = t.db;
  D.insert('tempo_tasks', { id: 'tA', project_id: 'p1', name: 'Linkedin', order: 1 }, true);
  D.insert('tempo_tasks', { id: 'tB', project_id: 'p1', name: 'Post Vaga Linkedin', order: 2, revision_id: 'rv1' }, true);
  D.update('tempo_time_entries', 'e1', { task_id: 'tA' }, true);
  const reg = t.iaExecutar('registros', { de: '2026-11-01', ate: '2026-11-30' }).registros[0];
  assert.equal(reg.id, 'e1'); assert.equal(reg.tarefa_id, 'tA'); assert.equal(reg.projeto_id, 'p1');
  const b = t.ctx.iaBuscar({ tipo: 'registro', busca: 'Linkedin' }); assert.equal(b.itens[0].id, 'e1'); assert.equal(b.itens[0].tarefa, 'Linkedin');
  assert.ok(t.ctx.iaPlanoMover({ tipo: 'registro', id: 'e1', destino_id: 'p1' }).erro, 'mesmo projeto sem tarefa_id não move');
  const pm = t.ctx.iaPlanoMover({ tipo: 'registro', id: 'e1', destino_id: 'p1', tarefa_id: 'tB' }); assert.equal(pm.ok, true);
  t.ctx.iaFazerMover(pm);
  assert.equal(D.get('tempo_time_entries', 'e1').task_id, 'tB'); assert.equal(D.get('tempo_time_entries', 'e1').revision_id, 'rv1'); assert.equal(D.get('tempo_time_entries', 'e1').client_id, 'cl');
  const pa = t.ctx.iaPlanoAlterar({ tipo: 'registro', id: 'e1', campos: { inicio: '09:15', tarefa_id: 'tA', notas: 'ok' } }); assert.equal(pa.ok, true, JSON.stringify(pa.erro));
  t.ctx.iaFazerAlterar(pa); const e = D.get('tempo_time_entries', 'e1');
  assert.equal(new Date(e.segments[0].s).getHours(), 9); assert.equal(new Date(e.segments[0].s).getMinutes(), 15); assert.equal(e.task_id, 'tA'); assert.equal(e.revision_id, null); assert.equal(e.notes, 'ok'); assert.equal(e.edits.length, 1);
  assert.ok(t.ctx.iaPlanoAlterar({ tipo: 'registro', id: 'e1', campos: { inicio: '23:00' } }).erro, 'início depois do fim do trecho');
  const pd = t.ctx.iaPlanoAlterar({ tipo: 'registro', id: 'e1', campos: { dia: '2026-11-20' } }); t.ctx.iaFazerAlterar(pd);
  const e2 = D.get('tempo_time_entries', 'e1'); assert.equal(t.ctx.ymd(new Date(e2.segments[0].s)), '2026-11-20'); assert.equal(t.ctx.ymd(new Date(e2.segments[1].s)), '2026-11-21');
  const pc = t.ctx.iaPlanoCriarRegistro({ tarefa_id: 'tB', dia: '2026-12-14', inicio: '14:06', fim: '14:20' }); assert.equal(pc.ok, true);
  const nid = t.ctx.iaFazerCriarRegistro(pc).id; assert.equal(t.ctx.entryMs(D.get('tempo_time_entries', nid)), 14 * 60e3);
  const px = t.ctx.iaPlanoExcluir({ tipo: 'registro', id: nid }); assert.equal(px.ok, true); t.ctx.iaFazerExcluir(px); assert.equal(D.get('tempo_time_entries', nid), undefined);
  const dl = t.ctx.iaPlanoDeadline({ projeto_id: 'p1', acao: 'criar', nome: 'Entrega 1', data: '2026-12-20', depois_da_tarefa_id: 'tA' }); assert.equal(dl.ok, true, JSON.stringify(dl.erro));
  t.ctx.iaFazerDeadline(dl); const sq = t.ctx.iaDeadlines({ projeto_id: 'p1' }).sequencia; assert.equal(sq[1].deadline, 'Entrega 1');
  const da = t.ctx.iaPlanoDeadline({ projeto_id: 'p1', acao: 'alterar', id: sq[1].id, data: '2026-12-22' }); t.ctx.iaFazerDeadline(da); assert.equal(t.ctx.projEntregas('p1')[0].dia, '2026-12-22');
  t.ctx.iaFazerDeadline(t.ctx.iaPlanoDeadline({ projeto_id: 'p1', acao: 'excluir', id: sq[1].id })); assert.equal(t.ctx.projEntregas('p1').length, 0);
  const pt = t.ctx.iaPlanoAlterar({ tipo: 'tarefa', id: 'tB', campos: { subtarefa_de: 'tA' } }); t.ctx.iaFazerAlterar(pt); assert.equal(D.get('tempo_tasks', 'tB').parent_id, 'tA');
});
