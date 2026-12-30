/* =====================================================================
   AVISOS E TO-DO (v2.01)
   Tudo fica em tempo_notices: sugestões de pausa, alertas automáticos,
   lembretes exibidos e tarefas manuais. Decisões (aceito, ignorado, adiado)
   são registradas para sempre e aparecem na aba Avisos, ordenadas por data.
   ===================================================================== */

const NOTICE_KINDS = { pasta: ['Pasta do job', 'folder'], linksjob: ['Links do job', 'folder'], trocalinks: ['Troca de links', 'folder'], downloads: ['Downloads', 'folder'], longo: ['Cronômetro esquecido?', 'clock'], semreg: ['Dia sem registro', 'clock'], sessao: ['Sessão aberta', 'clock'], conta: ['Conta a pagar', 'money'], mesnovo: ['Mês seguinte', 'money'], pause: ['Pausa', 'alert'], prazo: ['Prazo', 'clock'], cobranca: ['Cobrança', 'money'], orcamento: ['Orçamento', 'doc'], reminder: ['Lembrete', 'bell'], todo: ['To-do', 'check'], vacina: ['Vacina', 'bell'], reembolso: ['Reembolso', 'money'], nfse: ['Nota ou comprovante', 'money'], semana: ['Resumo da semana', 'clock'], horas: ['Horas do projeto', 'clock'], ferias: ['Férias', 'cal'], behance: ['Behance', 'target'], exame: ['Exame repetido', 'doc'], aprovacao: ['Aprovação', 'clock'], bomdia: ['Bom dia', 'calendar'] };
const noticeKind = (k) => NOTICE_KINDS[k] || [k, 'bell'];
/* V3.04.98 (Tulio): todo aviso sai sozinho quando o que o gerou deixa de valer. Cada tipo diz aqui COMO:
   'varredura' — scanAlerts gera a chave de novo a cada passada enquanto a condição vale (a mesma conta que cria o aviso);
                 se a chave não foi gerada, a condição acabou e o aviso sai ("Resolvido: a situação mudou").
   'regra'     — o aviso nasce de um evento (sessão, WhatsApp, e-mail, Mac); avisoDesatualizado/avisosResolvidosSozinhos
                 reconferem a condição dele a cada varredura.
   'info'      — só conta algo que já aconteceu (nada a resolver); sai com Ok ou sozinho depois de NOTICE_INFO_DIAS.
   Avisos com data.info = true (relatos de "já fiz") também saem sozinhos depois de NOTICE_INFO_DIAS, seja qual for o tipo.
   Tipo novo sem entrada aqui: addNotice avisa no console e tests/avisos.test.js falha. */
const NOTICE_SAIDA = {
  prazo: 'varredura', cobranca: 'varredura', orcamento: 'varredura', conta: 'varredura', wa: 'varredura', aprovacao: 'varredura', horas: 'varredura',
  pause: 'regra', start: 'regra', activity: 'regra', longo: 'regra', semreg: 'regra', sessao: 'regra', alice: 'regra', nfse: 'regra', reembolso: 'regra',
  semana: 'regra', bomdia: 'regra', ferias: 'regra', behance: 'regra', vacina: 'regra', exame: 'regra', local: 'regra', salvar: 'regra', pasta: 'regra', linksjob: 'regra', trocalinks: 'info', mesnovo: 'info', downloads: 'regra',
  reminder: 'info',
};
const NOTICE_INFO_DIAS = 2;

/* Cria um aviso pendente. A chave evita duplicar o mesmo aviso (ex.: mesmo prazo no mesmo dia). */
function addNotice(o, silent) {
  if (o.kind && !NOTICE_SAIDA[o.kind]) console.warn('Aviso sem regra de saída em NOTICE_SAIDA:', o.kind);
  if (FERIAS_HOJE && ['prazo', 'cobranca', 'orcamento', 'conta'].includes(o.kind)) return null;
  if (o.key && SCAN_SEEN) SCAN_SEEN.add(o.key);
  const old = o.key ? db.all('tempo_notices').find(n => n.key === o.key) : null;
  if (old && !['prazo', 'cobranca', 'orcamento', 'conta'].includes(o.kind)) return null;
  if (old) {
    // mesma situação: atualiza o texto no lugar; se já foi resolvida/decidida e o caso voltou ou mudou, reabre como pendente
    const changed = old.title !== o.title || old.body !== o.body;
    const back = old.status !== 'pending' && old.status !== 'snoozed' && (changed || String(old.decision || '').startsWith('Resolvido'));
    if (changed || back) {
      db.update('tempo_notices', old.id, back ? { title: o.title, body: o.body, data: o.data || {}, status: 'pending', decision: '', decided_at: null, snooze_until: null } : { title: o.title, body: o.body, data: o.data || {} }, true);
      if (SCAN_SEEN) SCAN_CHANGED = true;
    }
    return null;
  }
  if (SCAN_SEEN) SCAN_CHANGED = true;
  return db.insert('tempo_notices', { status: 'pending', decision: '', decided_at: null, snooze_until: null, data: {}, ...o }, !!silent);
}
/* Registra a decisão do aviso e mantém o histórico. */
function decideNotice(n, status, decision, extra) {
  if (!n) return;
  db.update('tempo_notices', n.id, { status, decision: decision || '', decided_at: nowISO(), snooze_until: null, ...(extra || {}) }, true);
}
/* Avisos ligados a um projeto ganham o play "Começar" (abre o Iniciar registro já no projeto). */
const noticeButtons = (n) => noticeIcones(noticeOrdem(noticeBtnsTexto(n)));
const noticeBtnsTexto = (n) => {
  let base = noticeExtras(noticeBtnsBase(n), n);
  // "Resolver": leva até onde o aviso se resolve (projeto, orçamento, despesa ou a sessão da pausa)
  const temDestino = (n.entity === 'project' && n.entity_id) || n.entity === 'quote' || n.entity === 'expense' || n.entity === 'reimb';
  if (base && temDestino && !base.includes('data-act="notice-open"')) base = base.replace('<div class="row gap-s">', `<div class="row gap-s"><button class="btn sm primary" data-act="notice-open" data-id="${n.id}" data-tip="Ir até o item para resolver">Resolver</button>`);
  // V3.04.93 (Tulio): todo aviso tem um "Ok" que só tira o aviso da lista, salvo os que já têm Ok ou Ignorar
  if (base && !NOTICE_SEM_OK.includes(n.kind) && !base.includes('data-act="notice-ack"') && !base.includes('data-act="notice-ignore"')) base = base.replace('</button>', `</button><button class="btn sm" data-act="notice-ack" data-id="${n.id}" data-tip="Só tira o aviso da lista, sem fazer nada">Ok</button>`);
  // V3.04.43: a IA explica o aviso e sugere o que fazer (faísca ao lado do texto, regra do Tulio)
  if (base && typeof iaPerguntarAviso === 'function' && n.kind !== 'activity') base = base.replace(/<\/div>$/, `<button class="btn sm ghost ia-aviso-btn bt-luz" data-act="notice-ia" data-id="${n.id}" data-tip="A IA explica este aviso e sugere o que fazer">Perguntar ${icon('faisca')}</button></div>`);
  if (!base || !n.data?.project_id) return base;
  return base.replace(/<\/div>$/, `<button class="btn sm icon ghost" data-act="notice-play" data-id="${n.id}" data-tip="Começar registro" aria-label="Começar registro">${icon('play')}</button></div>`);
};
/* V3.05.62 (Tulio): no computador os botões dos avisos são só o ícone (o nome vem na dica); no celular, onde não há dica, continua o texto.
   Dois botões do mesmo aviso nunca usam o mesmo ícone (tests/avisos-pilha.test.js confere). Ação sem ícone aqui continua com texto. */
const NOTICE_ICONE = {
  'notice-ack': 'joinha', 'notice-accept': 'ok', 'notice-ignore': 'x', 'notice-deny': 'x', 'notice-open': 'abrir', 'notice-todo': 'listaMais', 'vac-aviso-todo': 'listaMais',
  'notice-snooze': 'relogioSeta', 'aprov-adiar': 'relogioSeta', 'notice-ia': 'faisca', 'notice-cut': 'scissors', 'notice-join': 'arrowIn', 'notice-pick': 'pastaLupa',
  'jp-aviso': 'pastaLupa', 'lc-aviso': 'abrir', 'lt-ver': 'abrir', 'dl-lista': 'abrir', 'dl-uso': 'abrir', 'exm-dup-ver': 'abrir',
  'tempo-pg-usar': 'ok', 'nfse-entrada-usar': 'ok', 'nfse-usar': 'ok', 'rodx-cobrar': 'money', 'aprov-ok': 'ok', 'aprov-cobrar': 'mensagem', 'bh-sim': 'estrela', 'bh-nao': 'x',
  'ajlivre-sim': 'calOk', 'ajlivre-nao': 'sinoMais', 'alice-sim': 'calOk', 'alice-nao': 'x', 'sem-proxima': 'avancar', 'ferias-prazo': 'calendar',
  'wa-abrir': 'pessoaMais', 'ts-manual': 'relogioMais', 'local-encerrar': 'stop', 'local-iniciar': 'play'
};
/* Ordem fixa (Tulio): Ok (preto), Resolver / Ver (preto), concluir ou pagar (verde), o resto como está e o X por último. */
function noticeOrdem(html) {
  const bts = String(html || '').match(/<button[\s\S]*?<\/button>/g); if (!bts) return html || '';
  const act = (b) => (/data-act="([^"]*)"/.exec(b) || [])[1];
  const pos = (b) => act(b) === 'notice-ack' ? 0 : NOTICE_ICONE[act(b)] === 'abrir' ? 1 : /class="btn sm ok"/.test(b) ? 2 : NOTICE_ICONE[act(b)] === 'x' ? 4 : 3;
  const preto = (b) => pos(b) < 2 ? b.replace(/class="btn sm(?: ghost| primary)?"/, 'class="btn sm primary"') : b;
  return `<div class="row gap-s">${bts.map((b, i) => [pos(b), i, preto(b)]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]).join('')}</div>`;
}
function noticeIcones(html) {
  return String(html || '').replace(/<button class="([^"]*)" data-act="([^"]*)"((?:\s[\w-]+="[^"]*")*)>(.*?)<\/button>/g, (tudo, cls, act, attrs, dentro) => {
    const ic = NOTICE_ICONE[act]; const nome = dentro.replace(/<svg.*?<\/svg>/g, '').replace(/…$/, '').trim(); if (!ic || !nome) return tudo;
    const dica = (/ data-tip="([^"]*)"/.exec(attrs) || [])[1];
    return `<button class="${cls} nt-ic" data-act="${act}"${attrs.replace(/ data-tip="[^"]*"/, '')} aria-label="${nome}" data-tip="${nome}${dica ? '\n' + dica : ''}">${act === 'notice-ia' ? '<luz-ia></luz-ia>' : ''}${icon(ic, 'nt-i')}<span class="nt-l">${dentro}</span></button>`;
  });
}
ACTIONS['notice-play'] = (el) => {
  const n = db.get('tempo_notices', el.dataset.id); const p = n?.data?.project_id ? db.get('tempo_projects', n.data.project_id) : null;
  if (!p) return openStartModal({});
  const c = clientOf(p);
  openStartModal({ agency_id: c?.agency_id || '__none', client_id: p.client_id, project_id: p.id });
};
/* Avisos que precisam de uma resposta de verdade (o Ok deixaria a sessão provisória sem decisão). */
const NOTICE_SEM_OK = ['pause', 'activity', 'start'];
const noticeBtnsBase = (n) => {
  if (n.status !== 'pending') return '';
  if (n.kind === 'pause') return `<div class="row gap-s"><button class="btn sm primary" data-act="notice-accept" data-id="${n.id}">Aceitar</button><button class="btn sm" data-act="notice-ignore" data-id="${n.id}">Ignorar</button></div>`;
  if (n.kind === 'activity') return `<div class="row gap-s"><button class="btn sm primary" data-act="notice-accept" data-id="${n.id}">Adicionar à nota</button><button class="btn sm" data-act="notice-ignore" data-id="${n.id}">Ignorar</button></div>`;
  if (n.kind === 'pasta') return `<div class="row gap-s"><button class="btn sm primary" data-act="jp-aviso" data-id="${n.id}" data-tip="Abre o seletor para dizer onde a pasta está">Escolher pasta</button></div>`;
  if (n.kind === 'linksjob') return `<div class="row gap-s"><button class="btn sm primary" data-act="lc-aviso" data-id="${n.id}" data-tip="Quais são e o que fazer com cada um">Ver links</button><button class="btn sm" data-act="notice-ack" data-id="${n.id}" data-tip="Só tira o aviso; os links continuam na Visão geral do projeto">Ok</button></div>`;
  if (n.kind === 'trocalinks') return `<div class="row gap-s"><button class="btn sm primary" data-act="lt-ver" data-tip="O que trocou, pulou e deu erro">Ver arquivos</button><button class="btn sm" data-act="notice-ack" data-id="${n.id}">Ok</button></div>`;
  if (n.kind === 'downloads') return `<div class="row gap-s">${n.data?.lista ? `<button class="btn sm primary" data-act="dl-lista" data-tip="O que vai para a Lixeira e o que manter">Ver lista</button>` : n.data?.uso ? `<button class="btn sm primary" data-act="dl-uso" data-tip="Quais são e que arquivos usam cada um">Ver quais</button>` : ''}<button class="btn sm" data-act="notice-ack" data-id="${n.id}" data-tip="${n.data?.lista ? 'Só tira o aviso daqui; os arquivos saem na data' : 'Só tira o aviso da lista'}">Ok</button></div>`;
  if (n.kind === 'mesnovo') return `<div class="row gap-s"><button class="btn sm primary" data-act="notice-open" data-id="${n.id}" data-tip="Abre o mês em Despesas">Ver lançamentos</button><button class="btn sm" data-act="notice-ack" data-id="${n.id}" data-tip="Só tira o aviso; os lançamentos continuam">Ok</button></div>`;
  if (n.kind === 'exame') return `<div class="row gap-s"><button class="btn sm primary" data-act="exm-dup-ver" data-id="${n.id}" data-tip="Mostra os exames iguais a este, para você comparar e apagar o que sobrar">Ver o que já tem registrado</button><button class="btn sm" data-act="notice-ack" data-id="${n.id}">Ok</button></div>`;
  if (n.kind === 'todo') return '';
  if (n.kind === 'nfse' && n.data?.saida) return `<div class="row gap-s">${n.data.linha ? `<button class="btn sm ok" data-act="tempo-pg-usar" data-id="${n.id}" data-tip="Marca a despesa como Paga, usa o valor do comprovante e deixa o link do arquivo na Anotação">${icon('ok')} Marcar como Pago</button>` : ''}<button class="btn sm ghost" data-act="notice-ignore" data-id="${n.id}" data-tip="Não é desta despesa: descarta o aviso">Ignorar</button></div>`;
  if (n.kind === 'nfse' && n.data?.entrada) return `<div class="row gap-s">${n.data.linha ? `<button class="btn sm ok" data-act="nfse-entrada-usar" data-id="${n.id}" data-tip="Marca a linha de Entradas como Recebido, usa o valor do comprovante e deixa o link do arquivo na Anotação">${icon('ok')} Ligar à entrada</button>` : ''}<button class="btn sm ghost" data-act="notice-ignore" data-id="${n.id}" data-tip="Não é desta entrada: descarta o aviso">Ignorar</button></div>`;
  if (n.kind === 'nfse') return `<div class="row gap-s"><button class="btn sm ok" data-act="nfse-usar" data-id="${n.id}">${icon('ok')} ${n.data?.tipo === 'comprovante' ? 'Marcar como Pago' : 'Usar valor da nota'}</button><button class="btn sm ghost" data-act="notice-ignore" data-id="${n.id}">Ignorar</button></div>`;
  if (n.kind === 'aprovacao' && n.data?.pid) return `<div class="row gap-s"><button class="btn sm ok" data-act="aprov-ok" data-id="${n.id}" data-tip="Marca o projeto como Concluído">${icon('ok')} Ok, concluir</button><button class="btn sm" data-act="aprov-cobrar" data-id="${n.id}" data-tip="Abre uma mensagem pronta para copiar e mandar ao cliente">Cobrar resposta</button><button class="btn sm" data-act="aprov-adiar" data-id="${n.id}" data-tip="Continua em Aprovação e pergunta de novo daqui a 7 dias">Adiar mais uma semana</button></div>`;
  if (n.kind === 'behance' && n.data?.origem) return `<div class="row gap-s"><button class="btn sm primary" data-act="bh-sim" data-id="${n.id}" data-tip="Coloca o projeto na lista de cases a fazer (Metas → Portfólio). Não cria tarefa">Sim, vira case</button><button class="btn sm" data-act="bh-nao" data-id="${n.id}" data-tip="Não pergunta mais deste projeto">Não</button></div>`;
  if (n.kind === 'orcamento' && n.data?.rodx) return `<div class="row gap-s"><button class="btn sm primary" data-act="rodx-cobrar" data-id="${n.id}" data-tip="Cria a proposta do ajuste extra, pronta para mandar ao cliente">Cobrar a extra</button><button class="btn sm" data-act="notice-ignore" data-id="${n.id}" data-tip="Este ajuste fica sem cobrança">Não cobrar</button></div>`;
  if (n.kind === 'orcamento' && n.data?.ajLivre) return `<div class="row gap-s"><button class="btn sm primary" data-act="ajlivre-sim" data-id="${n.id}" data-tip="Continua sem aviso de ajuste a mais por 3 meses e pergunta de novo">Sim, mais 3 meses</button><button class="btn sm" data-act="ajlivre-nao" data-id="${n.id}" data-tip="Volta a avisar quando passar dos ajustes incluídos">Não, voltar a avisar</button></div>`;
  if (n.kind === 'semana') return `<div class="row gap-s"><button class="btn sm primary" data-act="sem-proxima" data-id="${n.id}" data-tip="Abre o Calendário na próxima semana: o que não rolou já está replanejado lá">Ver a próxima semana</button><button class="btn sm" data-act="notice-ack" data-id="${n.id}">Ok, visto</button></div>`;
  if (n.kind === 'ferias' && (n.data?.prazos || []).length) return `<div class="row gap-s"><button class="btn sm primary" data-act="ferias-prazo" data-id="${n.id}" data-tip="Cria um to-do por projeto que vence nas férias, para pedir mais prazo ao cliente">Pedir mais prazo</button><button class="btn sm" data-act="notice-ack" data-id="${n.id}">Ok, visto</button></div>`;
  if (n.kind === 'vacina') return `<div class="row gap-s"><button class="btn sm primary" data-act="vac-aviso-todo" data-id="${n.id}" data-tip="Cria um to-do para hoje e tira o aviso da lista">Criar to-do</button><button class="btn sm ghost" data-act="notice-snooze" data-id="${n.id}" data-tip="Escolher em quantos dias ou em que data o aviso volta">Adiar</button><button class="btn sm ghost" data-act="notice-ignore" data-id="${n.id}" data-tip="Tira o aviso da lista">Ignorar</button></div>`;
  if (n.kind === 'local' && typeof localBtns === 'function') return localBtns(n);
  if (n.kind === 'alice') return `<div class="row gap-s"><button class="btn sm primary" data-act="alice-sim" data-id="${n.id}">Sim</button><button class="btn sm" data-act="alice-nao" data-id="${n.id}">Não</button></div>`;
  if (n.kind === 'wa') return `<div class="row gap-s"><button class="btn sm primary" data-act="wa-abrir">Classificar agora</button><button class="btn sm ghost" data-act="notice-snooze" data-id="${n.id}" data-tip="Escolher em quantos dias ou em que data o aviso volta">Adiar…</button></div>`;
  if (n.kind === 'sessao') return `<div class="row gap-s"><button class="btn sm primary" data-act="notice-cut" data-id="${n.id}">Cortar às ${fmtTime(n.data?.cut)}</button><button class="btn sm ghost" data-act="notice-ignore" data-id="${n.id}">Manter aberta</button></div>`;
  if (n.kind === 'longo') return `<div class="row gap-s"><button class="btn sm primary" data-act="notice-cut" data-id="${n.id}" data-tip="Encerra a sessão no último sinal de atividade do Mac">Cortar às ${fmtTime(n.data?.cut)}</button><button class="btn sm ghost" data-act="notice-ack" data-id="${n.id}" data-tip="Trabalhou longe do Mac: mantém o tempo">Estava trabalhando</button></div>`;
  if (n.kind === 'semreg') return `<div class="row gap-s"><button class="btn sm primary" data-act="ts-manual" data-a="${n.data?.a || ''}" data-b="${n.data?.b || ''}" data-tip="Abre uma sessão manual de hoje para lançar as horas">Lançar horas</button><button class="btn sm ghost" data-act="notice-ack" data-id="${n.id}" data-tip="Hoje não teve trabalho fora do app">Não trabalhei</button></div>`;
  if (n.kind === 'start') return `<div class="row gap-s"><button class="btn sm primary" data-act="notice-accept" data-id="${n.id}">Confirmar no bruto</button>${noticeJuntarOk(n) ? `<button class="btn sm" data-act="notice-join" data-id="${n.id}" data-tip="Puxa o início da sessão atual para ${fmtTime(entryStart(db.get('tempo_time_entries', n.data.entry_id)))}, a hora em que esta atividade começou, e tira este aviso">Juntar à sessão atual</button>` : ''}<button class="btn sm" data-act="notice-pick" data-id="${n.id}">Escolher projeto, tarefa ou subtarefa</button><button class="btn sm ghost" data-act="notice-deny" data-id="${n.id}">Negar</button></div>`;
  return `<div class="row gap-s"><button class="btn sm" data-act="notice-ack" data-id="${n.id}" data-tip="Tudo certo: tira o aviso da lista">Ok</button><button class="btn sm primary" data-act="notice-open" data-id="${n.id}" data-tip="O aviso está errado ou o problema continua: abre o item para você resolver">Resolver</button></div>`;
};
/* 5/12: botões por caso. Padrão: Ok · Resolver · Criar to-do · Adiar. Cada tipo de aviso ganha só o que faz sentido nele
   (hora e sessão em andamento não viram to-do; o que depende de você fazer algo depois pode virar to-do ou ser adiado). */
const NOTICE_EXTRA = {
  conta: ['todo', 'snooze'], cobranca: ['todo', 'snooze'], 'wa-alerta': ['todo', 'snooze'], prazo: ['todo', 'snooze'], reembolso: ['todo', 'snooze'],
  nfse: ['todo', 'snooze'], orcamento: ['todo', 'snooze'], exame: ['todo', 'snooze'], semreg: ['snooze'], semana: ['snooze'], ferias: ['snooze'], behance: ['snooze'],
  horas: ['todo', 'snooze'], reminder: ['todo', 'snooze']
};
const NOTICE_EXTRA_BTN = {
  todo: (n) => `<button class="btn sm" data-act="notice-todo" data-id="${n.id}" data-tip="Cria um to-do com este texto e tira o aviso da lista">Criar to-do</button>`,
  snooze: (n) => `<button class="btn sm ghost" data-act="notice-snooze" data-id="${n.id}" data-tip="Tira o aviso agora e ele volta em quantos dias (ou em que data) você escolher">Adiar…</button>`
};
function noticeExtras(base, n) {
  if (!base) return base;
  const lista = NOTICE_EXTRA[n.kind]; if (!lista) return base;
  const falta = lista.filter(k => !base.includes(`data-act="notice-${k}"`) && !base.includes(`data-act="vac-aviso-${k}"`));
  if (!falta.length) return base;
  return base.replace(/<\/div>$/, falta.map(k => NOTICE_EXTRA_BTN[k](n)).join('') + '</div>');
}
/* "Juntar à sessão atual": há uma sessão rodando que começou DEPOIS da atividade do aviso (e não é a provisória do aviso). */
function noticeJuntarOk(n) {
  const d = n.data || {}; const at = activeEntry(); const prov = d.entry_id ? db.get('tempo_time_entries', d.entry_id) : null;
  return !!(at && prov && at.id !== prov.id && at.state !== 'done' && new Date(entryStart(prov)).getTime() < new Date(entryStart(at)).getTime());
}
ACTIONS['notice-join'] = (el) => {
  const n = db.get('tempo_notices', el.dataset.id); if (!n || !noticeJuntarOk(n)) return;
  const at = activeEntry(), prov = db.get('tempo_time_entries', n.data.entry_id);
  const oldMs = new Date(entryStart(at)).getTime(), snap = JSON.parse(JSON.stringify(prov));
  db.remove('tempo_time_entries', prov.id, true);
  const ms = freeStartFrom(new Date(entryStart(prov)).getTime(), at.id);
  if (ms >= oldMs) { const { id: _o, ...rest } = snap; db.insert('tempo_time_entries', rest, true); return toast('Esse horário já está em outra sessão.'); }
  const segs = JSON.parse(JSON.stringify(at.segments)); segs[0] = { ...segs[0], s: new Date(ms).toISOString() };
  db.update('tempo_time_entries', at.id, { segments: segs });
  const np = typeof applyRetroPauses === 'function' ? applyRetroPauses(db.get('tempo_time_entries', at.id), ms, oldMs) : 0;
  decideNotice(n, 'accepted', `Juntado à sessão atual (início às ${fmtTime(new Date(ms).toISOString())})`, { data: { ...n.data, snapshot: snap } });
  db.emit(); toast(`Início da sessão atual ajustado para ${fmtTime(new Date(ms).toISOString())}${np ? ` (${np} pausa(s))` : ''}`);
};
/* Escolher na hora: abre a sessão provisória para pôr projeto, tarefa ou subtarefa antes de confirmar. */
ACTIONS['notice-pick'] = (el) => { const n = db.get('tempo_notices', el.dataset.id); if (n?.data?.entry_id) openEntryModal(n.data.entry_id); };
/* Cria um to-do só se nunca tiver existido outro com o mesmo texto (feito ou aberto): a varredura não recria o que você já resolveu. */
function todoOnce(raw) {
  if (db.all('tempo_notices').some(n => n.kind === 'todo' && String(n.title || '').trim() === raw.trim())) return;
  todoAddRaw(raw, false, true);
}
ACTIONS['notice-accept'] = (el) => {
  const n = db.get('tempo_notices', el.dataset.id); if (!n) return;
  if (n.kind === 'pause' && n.data?.source === 'app') { decideNotice(n, 'accepted', 'Marcada no bruto (cronômetro seguiu)'); }
  else if (n.kind === 'start') { decideNotice(n, 'accepted', 'Confirmada: entrou no bruto'); }
  else if (n.kind === 'pause') { const a = db.get('tempo_time_entries', n.data.entry_id); if (a && a.state === 'running') applyPause(a, n, 'insert'); else decideNotice(n, 'ignored', 'Sessão já encerrada'); }
  else if (n.kind === 'activity') {
    const a = db.get('tempo_time_entries', n.data.entry_id);
    if (a && a.state !== 'done') { const d = n.data; learnFolderRule(d.folder, a.project_id, (entryPath(a).client || {}).id); recordActivity(a, { from: d.from, to: d.to, app: d.app, doc: d.doc || null, folder: d.folder || null }); decideNotice(n, 'accepted', 'Registrada na atividade da sessão'); }
    else decideNotice(n, 'ignored', 'Sessão já encerrada');
  }
  else decideNotice(n, 'accepted', 'Aceito');
  db.emit();
};
/* Negar: tira o tempo do registro e arquiva o aviso com um retrato da sessão, para resgatar depois. */
ACTIONS['notice-deny'] = (el) => {
  const n = db.get('tempo_notices', el.dataset.id); if (!n) return;
  const e = db.get('tempo_time_entries', n.data?.entry_id);
  const snapshot = e ? clone(e) : null;
  if (e) db.remove('tempo_time_entries', e.id, true);
  decideNotice(n, 'ignored', 'Negada (arquivada, pode resgatar)', { data: { ...n.data, snapshot } });
  db.emit();
};
/* Aviso vira item do To-do (lateral do Time Sheet). O aviso sai da lista de pendentes. */
ACTIONS['notice-todo'] = async (el) => {
  const n = db.get('tempo_notices', el.dataset.id); if (!n) return;
  if (!await confirmBox({ title: 'Virar to-do?', body: `"${n.title}" vai para a lista de to-do e sai dos avisos.`, ok: 'Virar to-do' })) return;
  db.insert('tempo_notices', { kind: 'todo', key: '', status: 'open', title: n.title, body: n.body || '', data: n.data || {}, decision: '', decided_at: null, snooze_until: null }, true);
  decideNotice(n, 'accepted', 'Mandado para o to-do');
  db.emit(); toast('Mandado para o to-do');
};
ACTIONS['notice-ignore'] = (el) => { decideNotice(db.get('tempo_notices', el.dataset.id), 'ignored', 'Ignorado'); db.emit(); };
ACTIONS['notice-ack'] = (el) => { decideNotice(db.get('tempo_notices', el.dataset.id), 'accepted', 'Visto'); db.emit(); };
/* Adiar: abre uma janela para escolher quantos dias ou uma data; o aviso volta nesse dia. */
ACTIONS['notice-snooze'] = (el) => {
  const id = el.dataset.id; const amanha = (() => { const d = new Date(); d.setDate(d.getDate() + 1); return ymd(d); })();
  const l = openLayer({ html: `<div class="dh"><h2>Adiar aviso</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div>
    <div class="db stack"><div class="row" style="gap:6px;flex-wrap:wrap">${[1, 2, 3, 7, 14].map(n => `<button class="btn sm" data-d="${n}">${n === 1 ? 'Amanhã' : n + ' dias'}</button>`).join('')}</div>
      <div class="row" style="gap:8px;align-items:center"><label class="small" for="nt-dias">Ou em</label><input id="nt-dias" class="input sm" type="number" min="1" max="365" style="width:80px" placeholder="dias"><label class="small" for="nt-data">ou na data</label>${dataCurtaHTML('', `id="nt-data" min="${amanha}"`, { sm: true })}<button class="btn primary sm" data-x="ok">Adiar</button></div></div>` });
  const adia = (dias, data) => {
    let alvo = data; if (!alvo) { const d = new Date(); d.setDate(d.getDate() + dias); alvo = ymd(d); }
    if (!alvo || alvo < amanha) { toast('Escolha uma data a partir de amanhã.'); return; }
    db.update('tempo_notices', id, { status: 'snoozed', snooze_until: alvo, decision: `Adiado para ${fmtDate(alvo)}` }, true); db.emit(); l.close();
  };
  l.box.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.d) adia(Number(b.dataset.d));
    else if (b.dataset.x === 'ok') { const data = l.box.querySelector('#nt-data').value, dias = Number(l.box.querySelector('#nt-dias').value); if (!data && !(dias >= 1)) return toast('Digite os dias ou escolha a data.'); adia(dias, data); }
  });
};
/* Resolvido: o app confere se foi mesmo (as regras de resolvidos sozinhos); se não achar a prova, o aviso continua. */
ACTIONS['notice-resolvido'] = (el) => {
  const id = el.dataset.id;
  try { avisosResolvidosSozinhos(); } catch (e) { /* segue */ }
  const n = db.get('tempo_notices', id);
  if (n && ['pending', 'snoozed'].includes(n.status)) { toast('Conferi e ainda não vi isso resolvido. O aviso continua.', { ms: 6000 }); return; }
  db.emit(); toast('Conferido: já estava resolvido.');
};
ACTIONS['notice-reopen'] = (el) => {
  const n0 = db.get('tempo_notices', el.dataset.id);
  if (n0?.kind === 'start' && n0.data?.snapshot) {
    const { id: _old, ...rest } = n0.data.snapshot; const e = db.insert('tempo_time_entries', { ...rest, state: 'done' }, true);
    db.update('tempo_notices', n0.id, { status: 'pending', decision: '', data: { ...n0.data, entry_id: e?.id || null, snapshot: null } }, true);
    db.emit(); return;
  }
  db.update('tempo_notices', el.dataset.id, { status: 'pending', decision: '' }, true); db.emit();
};
ACTIONS['notice-filter'] = (el) => { S.nt = el.dataset.f; render(); };

/* Clique no aviso: leva até onde dá para resolver. Não muda o aviso; ele só muda com "Ok, visto"/Aceitar/Ignorar. */
function noticeGoto(n) {
  if (n.kind === 'pause' && n.data && n.data.entry_id) {
    if (S.route !== 'timesheet') go('timesheet');
    if (db.get('tempo_time_entries', n.data.entry_id)) openEntryModal(n.data.entry_id);
    else toast('Essa sessão não existe mais.');
    return;
  }
  if (n.entity === 'project' && n.entity_id) return openProject(n.entity_id);
  if (n.entity === 'quote') return go('quotes');
  if (/^rb-pix:/.test(n.key || '')) return go('reportspf');
  if (n.entity === 'reimb') { if (n.data?.month || n.data?.ym) S.rbMonth = n.data.month || n.data.ym; return go('reimb'); }
  if (n.entity === 'expense') {
    const r = db.get('tempo_expenses', n.entity_id);
    const ym = r?.month || n.data?.ym; if (ym) { S.exFrom = ym; S.exTo = ym; }
    return go('expenses');
  }
  const nn = db.get('tempo_notices', n.id); if (nn && ACTIONS['notice-todo']) return ACTIONS['notice-todo']({ dataset: { id: n.id } });   // sem janela própria: vira to-do para resolver depois
  toast('Este aviso não tem para onde ir.');
}
ACTIONS['notice-open'] = (el) => { const n = db.get('tempo_notices', el.dataset.id); if (n) noticeGoto(n); };
/* Aviso de conta vencida / recebimento atrasado: "Está errado, resolver" oferece ir até a despesa, gerar um to-do ou adiar o aviso (1/12) */
const noticeOpenBase = ACTIONS['notice-open'];
ACTIONS['notice-open'] = (el) => {
  const n = db.get('tempo_notices', el.dataset.id); if (!n) return;
  return noticeOpenBase(el);   // 5/12: com os botões Criar to-do e Adiar no próprio aviso, Resolver vai direto ao item
  const l = openLayer({ html: `<div class="dh"><h2>${esc(n.title)}</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div>
    <div class="db stack" style="gap:8px"><span class="small muted">O que você quer fazer com este aviso?</span>
      <button class="btn" data-nopt="abrir" data-tip="Abre a despesa para você corrigir a data, o valor ou o status">${icon('edit')} Abrir a despesa</button>
      <button class="btn" data-nopt="todo" data-tip="Cria um to-do com este texto e tira o aviso da lista">${icon('ok')} Gerar to-do</button>
      <button class="btn" data-nopt="adiar" data-tip="Tira o aviso agora e ele volta em quantos dias você escolher">${icon('clock')} Adiar aviso (avisar de novo em X dias)</button></div>` });
  l.box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-nopt]'); if (!b) return; l.close();
    const alvo = { dataset: { id: n.id } };
    if (b.dataset.nopt === 'abrir') noticeGoto(n); else if (b.dataset.nopt === 'todo') ACTIONS['notice-todo'](alvo); else ACTIONS['notice-snooze'](alvo);
  });
};

/* To-do: entende data e hora no texto. "Pegar Rafa às 16h" → hoje 16h; "até amanhã às 15h"; "sexta 10h"; "dia 25"; "25/10 14h"; "hoje" → até 20h. */
const TODO_DIAS = { domingo: 0, segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6 };
function parseTodoText(text) {
  const orig = String(text || '').trim(); let t = orig; const now = new Date();
  const hoje = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let day = null, hh = null, mi = 0;
  const sem = (x) => x.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  // 1) data explícita: 25/10, 25/10/2026, "dia 25"
  let dm = t.match(/(?<![\p{L}\p{N}\/])(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?(?![\p{L}\p{N}\/])/u);
  if (dm) {
    const y = dm[3] ? (dm[3].length === 2 ? 2000 + Number(dm[3]) : Number(dm[3])) : now.getFullYear();
    let d = new Date(y, Number(dm[2]) - 1, Number(dm[1]));
    if (!dm[3] && d < hoje) d = new Date(y + 1, Number(dm[2]) - 1, Number(dm[1]));
    if (d.getDate() === Number(dm[1])) { day = d; t = t.replace(dm[0], ' '); }
  } else {
    dm = t.match(/(?<![\p{L}\p{N}])dia\s+(\d{1,2})(?![\p{L}\p{N}])/iu);
    if (dm && Number(dm[1]) >= 1 && Number(dm[1]) <= 31) {
      let d = new Date(now.getFullYear(), now.getMonth(), Number(dm[1]));
      if (d < hoje) d = new Date(now.getFullYear(), now.getMonth() + 1, Number(dm[1]));
      if (d.getDate() === Number(dm[1])) { day = d; t = t.replace(dm[0], ' '); }
    }
  }
  // 2) dia da semana: "sexta", "terça-feira" → próxima ocorrência (hoje, se for hoje)
  if (!day) {
    const wm = t.match(/(?<![\p{L}\p{N}])(domingo|segunda|ter[çc]a|quarta|quinta|sexta|s[áa]bado)(?:[\s-]+feira)?(?![\p{L}\p{N}])/iu);
    if (wm) {
      const k = TODO_DIAS[sem(wm[1])];
      const diff = (k - hoje.getDay() + 7) % 7;
      day = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + diff); t = t.replace(wm[0], ' ');
    }
  }
  // 3) hoje / amanhã / depois de amanhã
  if (!day) {
    const rm = t.match(/(?<![\p{L}\p{N}])(depois\s+de\s+amanh[ãa]|amanh[ãa]|hoje)(?![\p{L}\p{N}])/iu);
    if (rm) { const w = sem(rm[1]); const n = w.startsWith('depois') ? 2 : w.startsWith('amanh') ? 1 : 0; day = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + n); t = t.replace(rm[0], ' '); }
  }
  // 4-) duração: "de 1 hora", "por 30 min", "1h30 de duração", "de 1 h às 14h" (h solto só com "de/por/durante" e espaço antes do h)
  let dur = null;
  const dr = t.match(/(?<![\p{L}\p{N}])(?:(?:de|por|durante|dura(?:[çc][ãa]o)?:?)\s+)?(\d{1,2})(?:[.,](\d))?\s*(horas?|hrs?|min(?:utos?)?)(?:\s*(\d{2})(?![\p{L}\p{N}]))?(?:\s+de\s+dura[çc][ãa]o)?(?![\p{L}\p{N}])/iu)
    || t.match(/(?<![\p{L}\p{N}])(?:de|por|durante)\s+(\d{1,2})()\s+(h)(\d{2})?(?=\s+(?:[àa]s?|a\s+partir)\s)/iu)
    || t.match(/(?<![\p{L}\p{N}])(\d{1,2})()\s*(h)\s*(\d{2})?\s+de\s+dura[çc][ãa]o(?![\p{L}\p{N}])/iu)
    || t.match(/(?<![\p{L}\p{N}])dura(?:[çc][ãa]o)?:?\s+(\d{1,2})()\s*(h)\s*(\d{2})?(?![\p{L}\p{N}])/iu);
  if (dr) {
    const n = Number(dr[1]) + (dr[2] ? Number(dr[2]) / 10 : 0); const u = dr[3].toLowerCase();
    const m = u.startsWith('min') ? n : Math.round(n * 60) + Number(dr[4] || 0);
    if (m > 0 && m <= 24 * 60) { dur = m; t = t.replace(dr[0], ' '); }
  }
  // 4a) intervalo: "7h30 às 8h", "7h30 até 8h", "das 7h30 a 8h", "7h30-8h"
  let end = null;
  const rg = t.match(/(?<![\p{L}\p{N}])(?:das?\s+)?(\d{1,2})\s*(?::|h)\s*(\d{2})?\s*(?:[àa]s?|at[ée]|-|–)\s*(\d{1,2})(?:\s*(?::|h)\s*(\d{2})?)?(?![\p{L}\p{N}])/iu);
  if (rg && Number(rg[1]) <= 23 && Number(rg[3]) <= 23 && Number(rg[2] || 0) <= 59 && Number(rg[4] || 0) <= 59) {
    hh = Number(rg[1]); mi = Number(rg[2] || 0); end = `${pad(Number(rg[3]))}:${pad(Number(rg[4] || 0))}`; t = t.replace(rg[0], ' ');
  }
  // 4) horário: 16h, 16h30, 16:30, às 16
  const tm = t.match(/(?<![\p{L}\p{N}])(?:[àa]s?\s+)?(\d{1,2})\s*(?::|h)\s*(\d{2})?(?![\p{L}\p{N}])/iu) || t.match(/(?<![\p{L}\p{N}])[àa]s?\s+(\d{1,2})(?![\p{L}\p{N}])/iu);
  if (hh === null && tm && Number(tm[1]) <= 23 && Number(tm[2] || 0) <= 59) { hh = Number(tm[1]); mi = Number(tm[2] || 0); t = t.replace(tm[0], ' '); }
  const deadline = /(?<![\p{L}\p{N}])at[ée](?![\p{L}\p{N}])/iu.test(orig);
  const title = t.replace(/\s+/g, ' ').replace(/(?<![\p{L}\p{N}])(at[ée]|[àa]s?|de|do|da|para)\s*$/iu, '').replace(/[\s,.;:-]+$/, '').trim() || orig;
  if (!day && hh === null) return { title: dur ? title : orig, due: null, deadline: false, end: null, dur };
  const d = day || hoje;
  const h = hh === null ? 20 : hh, m = hh === null ? 0 : mi;
  // duração com horário de início vira o fim ("de 1 h às 14h" → 14h às 15h), se couber no mesmo dia
  if (!end && dur && hh !== null) { const fim = hh * 60 + mi + dur; if (fim < 24 * 60) end = `${pad(Math.floor(fim / 60))}:${pad(fim % 60)}`; }
  return { title, due: `${ymd(d)}T${pad(h)}:${pad(m)}`, deadline: deadline && !end, end, dur, semHora: hh === null, ...(day ? {} : { semDia: true }) };
}
/* V3.05.53: o deadline da lista entende data e hora no nome, com a mesma leitura do to-do. { nome, dia, hora } (dia/hora só se foram ditos). */
function entregaLer(texto) {
  const s = String(texto || '').trim(); const r = s ? parseTodoText(s) : null; if (!r || !r.due) return { nome: s, dia: null, hora: null };
  return { nome: r.title === s ? '' : r.title, dia: r.semDia ? null : r.due.slice(0, 10), hora: r.semHora ? null : (r.end || r.due.slice(11, 16)) };
}
function todoDueLabel(data) {
  const [ds, ts] = data.due.split('T'); const [h, m] = ts.split(':').map(Number);
  const hoje = ymd(new Date()), amanha = ymd(new Date(Date.now() + 864e5));
  const quando = ds === hoje ? 'hoje' : ds === amanha ? 'amanhã' : fmtDateShort(ds);
  const fmt = (hh, mm) => `${pad(hh)}:${pad(mm)}`;
  if (data.end) { const [eh, em] = data.end.split(':').map(Number); return `${quando} ${fmt(h, m)} às ${fmt(eh, em)}`; }
  return `${data.deadline ? 'até ' : ''}${quando} ${fmt(h, m)}`;
}

/* Rótulo da lista: hoje/amanhã levam a hora; os demais dias mostram só dia/mês (24/12). */
function todoDueLabelLista(data) {
  const ds = data.due.slice(0, 10);
  const hoje = ymd(new Date()), amanha = ymd(new Date(Date.now() + 864e5));
  if (ds === hoje || ds === amanha) return todoDueLabel(data);
  return `${data.deadline && !data.end ? 'até ' : ''}${fmtDateShort(ds)}`;
}

/* To-do manual */
ACTIONS['todo-add'] = () => {
  const inp = $('#todo-new'); const raw = (inp?.value || '').trim(); if (!raw) return;
  const alarm = !!document.getElementById('todo-alarm')?.checked;
  if (todoAddRaw(raw, alarm) && inp) inp.value = '';
};
/* Mostra o checkbox "Alarme" só quando o texto tem horário. */
function todoAlarmPeek(inp, wrapId = 'todo-alarm-wrap', boxId = 'todo-alarm') {
  const w = document.getElementById(wrapId); if (!w) return;
  const p = parseTodoText(String(inp.value || '').replace(TODO_ALARM_RE, '').trim());
  w.style.display = p.due ? 'inline-flex' : 'none';
  if (!p.due) { const c = document.getElementById(boxId); if (c) c.checked = false; }
}
const TODO_ALARM_RE = /\s!alarme\s*$/i;
/* Cria um to-do a partir do texto: "!seg,qua" = fixo; "[1h]" ou "[30min]" = tempo estimado. */
function todoAddRaw(raw, alarm = false, auto = false) {
  const fm = raw.match(/\s!([a-zçã,]+)\s*$/i);
  if (fm) {
    const words = fm[1].toLowerCase().split(',').map(x => x.trim());
    const days = (words.includes('diario') || words.includes('todo')) ? [0, 1, 2, 3, 4, 5, 6] : words.map(w => TODO_DAYS[w]);
    if (days.length && days.every(d => d !== undefined)) {
      const fixed = { id: uid(), title: raw.slice(0, fm.index).trim(), days };
      todoSetSilent('todoFixed', [...(db.setting('todoFixed', []) || []), fixed]);
      if (days.includes(new Date().getDay())) db.insert('tempo_notices', { kind: 'todo', key: '', status: 'open', title: fixed.title, body: '', data: { fixed: fixed.id }, decision: '', decided_at: null, snooze_until: null }, true);
      db.emit(); return true;
    }
  }
  const em = raw.match(/\s\[(\d+)(h|min)\]\s*$/i);
  const text = em ? raw.slice(0, em.index).trim() : raw;
  const p = parseTodoText(text);
  const est = em ? Number(em[1]) * (em[2].toLowerCase() === 'h' ? 60 : 1) : (p.dur || null);
  const withAlarm = !!(alarm && p.due);
  const lig = todoFindLink(p.title);
  db.insert('tempo_notices', { kind: 'todo', key: '', status: 'open', title: p.title, body: '', data: { ...(auto ? { auto: true } : {}), ...(p.due ? { due: p.due, deadline: p.deadline, end: p.end || null, semHora: !!p.semHora } : {}), ...(est ? { est } : {}), ...lig, ...(withAlarm ? { alarm: true, alarm_criado: false } : {}) }, decision: '', decided_at: null, snooze_until: null }, true);
  db.emit(); todoAlarmSync(); return true;
}
/* To-do ligado sozinho: se o texto cita um projeto aberto (ou, sem projeto, um cliente), guarda o vínculo.
   O play já abre o Iniciar registro nele, e o item mostra o chip. Nome com 3+ letras, palavra inteira, sem acento. */
function todoFindLink(title) {
  const sem = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const txt = ' ' + sem(title).replace(/[^\p{L}\p{N}]+/gu, ' ') + ' ';
  const has = (name) => { const k = sem(name).replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); return k.length >= 3 && txt.includes(' ' + k + ' '); };
  const pj = db.all('tempo_projects').filter(p => !p.archived && !['done', 'closed'].includes(db.get('tempo_status_options', p.status_id)?.category) && has(p.name)).sort((a, b) => String(b.name).length - String(a.name).length)[0];
  if (pj) return { project_id: pj.id };
  const cl = db.all('tempo_clients').filter(c => !c.archived && has(c.name)).sort((a, b) => String(b.name).length - String(a.name).length)[0];
  return cl ? { client_id: cl.id } : {};
}
/* Ponte para o app de Mac (⇧⌘T): recebe o texto e cria o to-do. */
window.todoQuickAdd = (text) => { const t = String(text || '').trim(); if (t) todoAddRaw(t); };
ACTIONS['todo-play'] = (el) => {
  const n = db.get('tempo_notices', el.dataset.id); const t = n?.data?.taskId ? db.get('tempo_tasks', n.data.taskId) : null;
  if (!t) {
    const pj = n?.data?.project_id ? db.get('tempo_projects', n.data.project_id) : null;
    if (pj) { const c = clientOf(pj); return openStartModal({ agency_id: c?.agency_id || '__none', client_id: pj.client_id, project_id: pj.id }); }
    const cl = n?.data?.client_id ? db.get('tempo_clients', n.data.client_id) : null;
    if (cl) return openStartModal({ agency_id: cl.agency_id || '__none', client_id: cl.id });
    return openStartModal({});
  }
  const p = db.get('tempo_projects', t.project_id); const c = clientOf(p);
  openStartModal({ agency_id: c?.agency_id || '__none', client_id: p.client_id, project_id: p.id, task_id: t.parent_id || t.id, sub_id: t.parent_id ? t.id : '' });
};
ACTIONS['todo-toggle'] = (el) => {
  const n = db.get('tempo_notices', el.dataset.id); if (!n) return;
  if (typeof tdnTroca === 'function' && tdnTroca(el, n)) return;   // computador: anima e grava (js/todo-novo.js)
  const done = n.status !== 'done';
  db.update('tempo_notices', n.id, { status: done ? 'done' : 'open', decided_at: done ? nowISO() : null }, true); db.emit();
};
ACTIONS['todo-del'] = (el) => {
  const n = db.get('tempo_notices', el.dataset.id);
  // to-do criado pelo app (ex.: "Cobrar ...") não volta: fica como dispensado, para o app não recriar
  if (n && (n.data?.auto || /^Cobrar /.test(n.title || ''))) db.update('tempo_notices', n.id, { status: 'done', decision: 'Dispensado', decided_at: nowISO() }, true);
  else db.remove('tempo_notices', el.dataset.id, true);
  db.emit();
};

/* Varredura automática: prazos, cobranças e orçamentos com validade próxima. */
let SCAN_SEEN = null; // chaves geradas nesta varredura
let SCAN_CHANGED = false; // a varredura criou ou resolveu algum aviso
/* Férias (6): dias marcados em Ajustes (ou no banco, chave ferias) não geram prazo, cobrança, orçamento nem conta. */
let FERIAS_HOJE = false;
/* Feriados nacionais, de Pernambuco e de Recife. Carnaval, Sexta-feira Santa e Corpus Christi seguem a Páscoa. */
function pascoa(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(y, mes - 1, dia);
}
const _ferAno = {};   // V3.04.58: os feriados de um ano não mudam: calcula uma vez (era refeito milhares de vezes por tela)
function feriadosDoAno(y) { return _ferAno[y] || (_ferAno[y] = feriadosDoAnoCalc(y)); }
function feriadosDoAnoCalc(y) {
  const p = pascoa(y), mov = (n) => { const d = new Date(p); d.setDate(d.getDate() + n); return ymd(d); };
  const fixos = [['01-01', 'Confraternização universal', 'nacional'], ['04-21', 'Tiradentes', 'nacional'], ['05-01', 'Dia do trabalho', 'nacional'],
    ['09-07', 'Independência', 'nacional'], ['10-12', 'Nossa Senhora Aparecida', 'nacional'], ['11-02', 'Finados', 'nacional'],
    ['11-15', 'Proclamação da República', 'nacional'], ['11-20', 'Consciência Negra', 'nacional'], ['12-25', 'Natal', 'nacional'],
    ['03-06', 'Revolução Pernambucana', 'PE'], ['06-24', 'São João', 'PE'], ['07-16', 'Nossa Senhora do Carmo (Recife)', 'Recife'], ['12-08', 'Nossa Senhora da Conceição (Recife)', 'Recife']]
    .map(([md, nome, tipo]) => ({ data: `${y}-${md}`, nome, tipo }));
  fixos.push({ data: mov(-47), nome: 'Carnaval', tipo: 'nacional' }, { data: mov(-48), nome: 'Carnaval', tipo: 'nacional' },
    { data: mov(-2), nome: 'Sexta-feira Santa', tipo: 'nacional' }, { data: mov(60), nome: 'Corpus Christi', tipo: 'PE' });
  return fixos.sort((x, z) => x.data.localeCompare(z.data));
}
function emFerias(day) { return (db.setting('ferias', []) || []).some(f => f && f.inicio && f.fim && day >= f.inicio && day <= f.fim); }
/* V3.04.97 (Tulio): projeto já entregue (Enviado, Aprovação), concluído, cancelado ou Contínuo não tem aviso de prazo;
   o aviso que estava aberto sai na varredura seguinte (a chave não é gerada de novo). */
function prazoAvisoVale(p) {
  if (!p || p.archived || !p.deadline) return false;
  if (['Concluído', 'Cancelado', 'Enviado', 'Aprovação'].includes(statusName(p.status_id))) return false;
  if (['done', 'cancelled'].includes(statusCat(p.status_id))) return false;
  return !(typeof projContinuo === 'function' && projContinuo(p));
}
/* V3.05.53 (Tulio): até o fim de janeiro, projeto da Brenda não tem aviso nem marca de ajuste a mais. Na data, o app pergunta se
   prossegue; enquanto não responder, continua sem aviso. Guardado em ajustesLivres { nome, ate } (ate null = desligado). */
const ajustesLivresCfg = () => ({ nome: 'Brenda', ate: '2027-01-31', ...(db.setting('ajustesLivres', null) || {}) });
function ajustesLivres(p) {
  const l = ajustesLivresCfg(); if (!p || !l.ate) return false;
  const c = clientOf(p); const a = c && db.get('tempo_agencies', c.agency_id); const alvo = l.nome.trim().toLowerCase();
  return [a?.name, c?.name].some(n => String(n || '').trim().toLowerCase() === alvo);
}
ACTIONS['ajlivre-sim'] = (el) => {
  const n = db.get('tempo_notices', el.dataset.id); const d = new Date(); d.setMonth(d.getMonth() + 3); const ate = ymd(d);
  db.setSetting('ajustesLivres', { ...ajustesLivresCfg(), ate }); decideNotice(n, 'accepted', 'Prossegue'); db.emit(); toast(`Sem aviso de ajuste a mais até ${fmtDate(ate)}`);
};
ACTIONS['ajlivre-nao'] = (el) => {
  db.setSetting('ajustesLivres', { ...ajustesLivresCfg(), ate: null }); decideNotice(db.get('tempo_notices', el.dataset.id), 'accepted', 'Volta a avisar'); db.emit(); toast('Os avisos de ajuste a mais voltaram');
};
function scanAlerts() {
  const today = ymd(new Date());
  FERIAS_HOJE = emFerias(today);
  SCAN_SEEN = new Set(); SCAN_CHANGED = false;
  /* Horas do projeto: avisa em 80% e em 100% das horas estimadas (projeto em andamento) */
  db.all('tempo_projects').filter(p => !p.archived && Number(p.estimated_hours) > 0 && ['todo', 'active'].includes(statusCat(p.status_id))).forEach(p => {
    const feito = projectMs(p.id) / 36e5, est = Number(p.estimated_hours), pc = feito / est; if (pc < 0.8) return;
    const marco = pc >= 1 ? 100 : 80; const hh = (h) => fmtH(h * 36e5);
    addNotice({ kind: 'horas', key: `horas:${p.id}:${marco}:${est}`, title: marco === 100 ? `Horas estouradas: ${p.name}` : `80% das horas: ${p.name}`, body: `${hh(feito)} de ${hh(est)} estimadas (${Math.round(pc * 100)}%).${marco === 100 ? ' Ajuste a estimativa ou converse com o cliente sobre o escopo.' : ' Ainda dá para replanejar o que falta.'}`, entity: 'project', entity_id: p.id, project_id: p.id, data: { pct: Math.round(pc * 100) } }, true);
  });
  /* Hora real abaixo do mínimo: projeto com 5 h ou mais e R$/hora abaixo de 70% do seu valor da hora (ajustável em horaMinPct) */
  try { const hora = typeof precoBase === 'function' ? Number(precoBase().hora) || 0 : 0; const minPct = Number(db.setting('horaMinPct', 70)) || 70;
    if (hora > 0) db.all('tempo_projects').filter(p => !p.archived && ['todo', 'active'].includes(statusCat(p.status_id)) && projectMs(p.id) >= 5 * 36e5).forEach(p => {
      const r = effectiveRate(p); if (!r || r >= hora * minPct / 100) return;
      addNotice({ kind: 'horas', key: `hmin:${p.id}`, title: `Hora abaixo do mínimo: ${p.name}`, body: `Está saindo ${fmtMoney0(r)}/h (orçamento ÷ horas feitas); seu valor é ${fmtMoney0(hora)}/h e o mínimo é ${minPct}% disso (${fmtMoney0(hora * minPct / 100)}).`, entity: 'project', entity_id: p.id, project_id: p.id, data: {} }, true);
    }); } catch (e) { console.warn('hora mínima', e); }
  try { if (typeof aprovacaoAvisos === 'function') aprovacaoAvisos(today); } catch (e) { console.warn('aprovação', e); }
  try { if (typeof feriasAvisos === 'function') feriasAvisos(today); if (typeof behanceAvisos === 'function') behanceAvisos(today); if (typeof vacinaAvisos === 'function') vacinaAvisos(today); } catch (e) { console.warn('férias/behance', e); }
  /* V3.05.53: cliente com ajustes livres: ao chegar na data, pergunta se continua assim */
  { const l = ajustesLivresCfg(); if (l.ate && today >= l.ate) addNotice({ kind: 'orcamento', key: `ajlivre:${l.ate}`, title: `${l.nome}: continuar sem limite de ajustes?`, body: `Até ${fmtDate(l.ate)} os projetos da ${l.nome} ficaram sem aviso de ajuste a mais. Prosseguir assim?`, data: { ajLivre: l.ate } }, true); }
  /* Rodada de alteração além das incluídas no projeto: pergunta se cobra a extra (uma vez por rodada) */
  db.all('tempo_projects').filter(p => !p.archived && p.revisions_included != null && !ajustesLivres(p) && statusCat(p.status_id) !== 'cancelled').forEach(p => {
    const revs = db.where('tempo_revisions', r => r.project_id === p.id).sort((a, b) => (a.number || 0) - (b.number || 0)); const inc = Number(p.revisions_included) || 0;
    if (revs.length <= inc) return; const ult = revs[revs.length - 1]; if (!ult.requested_at || daysBetween(ymd(new Date(ult.requested_at)), today) > 30) return;   /* só rodada recente (até 30 dias) */
    const n = revs.length; const q = p.quote_id ? db.get('tempo_quotes', p.quote_id) : null; const preco = Number(q?.extra_revision_price) || 0;
    addNotice({ kind: 'orcamento', key: `rodx:${p.id}:${n}`, title: `${n}º ajuste, fora do escopo: ${p.name}`, body: `O projeto inclui ${inc} ajuste(s) incluído(s) e este é o ${n}º.${preco ? ` Preço do ajuste extra na proposta: ${fmtMoney(preco)}.` : ''} Cobrar a extra?`, entity: 'project', entity_id: p.id, project_id: p.id, data: { rodx: n, preco } }, true);
  });
  /* Resumo da sexta: planejado × feito da semana, uma vez por semana */
  try { const dt = new Date(); if (dt.getDay() === 5 && typeof planoResumoSemana === 'function') { const r = planoResumoSemana(today); if (r) {
    const hh = (h) => fmtH(h * 36e5);
    const linhas = r.lista.slice(0, 6).map(x => `${db.get('tempo_projects', x.pid)?.name || 'Projeto'}: ${hh(x.feito)} de ${hh(x.plan)}`).join(' · ');
    addNotice({ kind: 'semana', key: `semana:${today}`, title: `Semana: ${r.pct}% do plano (${hh(r.feito)} de ${hh(r.plan)})`, body: `${linhas}${r.lista.length > 6 ? ' · …' : ''}. Ficou para a próxima semana o que sobrou do plano; abra o Calendário no modo "Não rolou" para ver dia a dia.${r.total > Number(db.setting('semanaPesadaH', 45)) ? ` Semana pesada: ${hh(r.total)} registradas de segunda a sexta (acima de ${db.setting('semanaPesadaH', 45)}h).` : ''}`, data: { pct: r.pct } }, true); } } } catch (e) { console.warn('resumo da semana', e); }
  db.all('tempo_projects').filter(prazoAvisoVale).forEach(p => {
    const d = daysBetween(today, p.deadline); // positivo = faltam dias
    if (d === null || d > 2) return;
    const late = d < 0;
    addNotice({ kind: 'prazo', key: `prazo:${p.id}:${p.deadline}:${late ? 'late' : 'soon'}`, title: late ? `Prazo vencido: ${p.name}` : `Prazo em ${d === 0 ? 'hoje' : d + ' dia(s)'}: ${p.name}`, body: `Entrega em ${fmtDate(p.deadline)}.`, entity: 'project', entity_id: p.id, project_id: p.id, data: { deadline: p.deadline } }, true);
  });
  /* recebido 100% (pagamentos ≥ orçamento) mas o status de pagamento continua em aberto (ex.: Pago Parcial) */
  db.all('tempo_projects').filter(p => !p.archived && Number(p.budget) > 0 && statusCat(p.status_id) !== 'cancelled').forEach(p => {
    const o = db.get('tempo_status_options', p.payment_status_id); if (!o || o.category === 'closed') return;
    const pago = paidOf(p); if (pago < Number(p.budget)) return;
    addNotice({ kind: 'cobranca', key: `pago100:${p.id}:${o.id}`, title: `Recebido 100%, mas está "${o.name}": ${p.name}`, body: `Recebido ${fmtMoney(pago)} de ${fmtMoney(Number(p.budget))}. Mude o pagamento para Pago${remainingOf(p) > 0 ? ` (o "a receber" ainda mostra ${fmtMoney(remainingOf(p))})` : ''}.`, entity: 'project', entity_id: p.id, project_id: p.id, data: {} }, true);
  });
  db.all('tempo_projects').filter(p => !p.archived && remainingOf(p) > 0).forEach(p => {
    const pay = statusName(p.payment_status_id);
    if (pay === 'Atrasado' || (pay === 'Não Pago' && p.deadline && daysBetween(p.deadline, today) > 0)) addNotice({ kind: 'cobranca', key: `cob:${p.id}:${today.slice(0, 7)}`, title: `Cobrança: ${p.name}`, body: `Restam ${fmtMoney(remainingOf(p))} a receber.`, entity: 'project', entity_id: p.id, project_id: p.id, data: {} }, true);
    if (pay === 'Atrasado' || (pay === 'Não Pago' && p.deadline && daysBetween(p.deadline, today) > 0)) { const cl = clientOf(p); todoOnce('Cobrar ' + (cl?.name || p.name)); }
    /* projeto pago sem nota fiscal: vira to-do para emitir */
    if (pay === 'Pago' && !p.invoice_at) todoOnce('Emitir nota ' + p.name);
  });
  /* Orçamento enviado sem resposta: aviso aos 7 e aos 15 dias, e um único To-Do para cobrar (regra única; não recria se você já resolveu ou dispensou). */
  db.all('tempo_quotes').filter(q => q.sent_at && !['Aprovado', 'Recusado', 'Vencido', 'Rascunho'].includes(statusName(q.status_id))).forEach(q => {
    const d = daysBetween(q.sent_at, today); if (d === null || d < 7) return;
    const etapa = d >= 15 ? 15 : 7;
    addNotice({ kind: 'orcamento', key: `follow:${q.id}:${etapa}`, title: `Sem resposta há ${d} dias: ${q.name}`, body: `Enviado em ${fmtDate(q.sent_at)}. Cobre a resposta do cliente.`, entity: 'quote', entity_id: q.id, data: {} }, true);
    todoOnce(`Cobrar orçamento ${q.name}${etapa === 15 ? ' (2ª vez)' : ''}`);
  });
  db.all('tempo_quotes').filter(q => q.valid_until && !['Aprovado', 'Recusado', 'Vencido', 'Rascunho'].includes(statusName(q.status_id))).forEach(q => {
    const d = daysBetween(today, q.valid_until); if (d === null || d < 0 || d > 3) return;
    addNotice({ kind: 'orcamento', key: `orc:${q.id}:${q.valid_until}`, title: `Orçamento vence em ${d === 0 ? 'hoje' : d + ' dia(s)'}: ${q.name}`, body: 'Faça o follow-up com o cliente.', entity: 'quote', entity_id: q.id, data: {} }, true);
  });
  /* despesas com vencimento passado e ainda não pagas/recebidas */
  const limiteAtraso = ymd(new Date(Date.now() - 90 * 864e5));
  db.all('tempo_expenses').filter(r => r.due_date && r.due_date < today && r.due_date >= limiteAtraso && !['Pago', 'Recebido', 'Não teve'].includes(r.status)).forEach(r => {
    const inc = r.kind === 'in'; const v = r.amount ?? r.amount_sug;
    const titulo = `${inc ? 'Recebimento atrasado' : 'Conta vencida'}: ${r.name || 'sem nome'}`, corpo = `Venceu em ${fmtDate(r.due_date)}${v ? ` · ${fmtMoney(v)}` : ''}.`;
    addNotice({ kind: inc ? 'cobranca' : 'conta', key: `ex:${r.id}`, title: titulo, body: corpo, entity: 'expense', entity_id: r.id, data: {} }, true);
    // alarme: notificação do Mac uma vez por dia enquanto a conta estiver atrasada
    if (!inc && typeof notifyNative === 'function') {
      const k = `alarmeConta:${r.id}`;
      let ultimo = null; try { ultimo = localStorage.getItem(k); } catch (e) {}
      if (ultimo !== today) { try { localStorage.setItem(k, today); } catch (e) {} notifyNative(titulo, corpo); }
    }
  });
  /* V3.04.30: o aviso "X min no WhatsApp com amigos" foi desligado (Tulio, 07/12). Os que sobraram abertos são ignorados. */
  /* Contatos do WhatsApp sem classificar há mais de 3 dias: um aviso, que some quando você classifica todos. */
  const waVelhos = (db.all('tempo_wa_contacts') || []).filter(c => !c.tipo_id && c.created_at && daysBetween(ymd(new Date(c.created_at)), today) >= 3)
    .sort((x, y) => String(x.created_at).localeCompare(String(y.created_at)));
  if (waVelhos.length) addNotice({ kind: 'wa', key: `wa-novos:${waVelhos[0].id}`, title: `${waVelhos.length} contato(s) do WhatsApp sem classificar`, body: 'Sem tipo, o tempo com eles conta como pausa. Marque quem é cliente, agência, colega ou fornecedor.', entity: 'wa', data: { n: waVelhos.length } });
  /* avisos automáticos (prazo, cobrança, orçamento, conta) saem sozinhos quando a situação deixa de valer:
     se a varredura não gerou mais a chave do aviso, a condição acabou (paga, entregue, data trocada, apagada...). */
  const AUTO_KINDS = Object.keys(NOTICE_SAIDA).filter(k => NOTICE_SAIDA[k] === 'varredura');
  const SRC_TABLE = { expense: 'tempo_expenses', project: 'tempo_projects', quote: 'tempo_quotes', wa: 'tempo_wa_contacts' };
  db.all('tempo_notices').filter(n => !FERIAS_HOJE && AUTO_KINDS.includes(n.kind) && ['pending', 'snoozed'].includes(n.status) && n.key && !SCAN_SEEN.has(n.key)).forEach(n => {
    if (n.kind === 'horas' && !/^(horas|hmin):/.test(n.key)) return;   // fee do mês é conferido em avisoDesatualizado
    if (n.kind === 'horas' && !db.all('tempo_time_entries').length) return;   // sem sessões carregadas, as horas dariam zero
    const src = SRC_TABLE[n.entity];
    if (src && !(db.all(src) || []).length) return; // dados ainda não carregados: não resolve nada
    decideNotice(n, 'accepted', 'Resolvido: a situação mudou'); SCAN_CHANGED = true;
  });
  scanSessoesAbertas(today);
  try { scanTrechoLongo(); scanDiaSemRegistro(today); } catch (e) { /* aviso extra não pode travar a varredura */ }
  avisosResolvidosSozinhos();
  try { if (typeof integScan === 'function') integScan(today); } catch (e) { console.warn('integrações', e); }
  try { if (typeof planoFotoDaManha === 'function') planoFotoDaManha(today); } catch (e) { console.warn('foto do plano', e); }
  SCAN_SEEN = null;
  db.all('tempo_notices').filter(n => n.status === 'snoozed' && n.snooze_until && n.snooze_until <= today).forEach(n => db.update('tempo_notices', n.id, { status: 'pending', snooze_until: null }, true));
  if (SCAN_CHANGED) db.emit(); // só avisa a tela se algo mudou (evita laço)
}

/* Cronômetro esquecido (25/11): sessão rodando há 3 h ou mais SEM NENHUM SINAL do Mac (mouse, teclado ou troca de
   programa). Mexendo o mouse é trabalho: o Mac registra atividade e a ociosidade já vira pausa sozinha, então trabalho
   contínuo num programa só nunca gera este aviso. Ele aparece quando o Mac ficou mudo (dormindo, desligado, ou o
   cronômetro foi ligado pelo celular e esquecido). Pergunta uma vez; corta no último sinal ou mantém. */
const LONGO_MS = 3 * 36e5;
function longoInicio(e) {
  const segs = e.segments || []; const last = segs[segs.length - 1];
  if (!last || !last.s || last.e || e.state !== 'running') return null;
  const s0 = new Date(last.s).getTime();
  let sinal = s0;
  (typeof actList === 'function' ? actList(e.id) : []).forEach(r => { const t = new Date(r.to).getTime(); if (t > sinal) sinal = t; });
  return { ini: sinal };
}
function scanTrechoLongo() {
  openEntries().forEach(e => {
    const L = longoInicio(e); if (!L || Date.now() - L.ini < LONGO_MS) return;
    const cut = new Date(L.ini).toISOString();
    addNotice({ kind: 'longo', key: `longo:${e.id}:${cut}`, title: `Cronômetro rodando há ${fmtDur(Date.now() - L.ini)} sem sinal do Mac`, body: `Nenhum movimento de mouse, teclado ou troca de programa desde ${fmtTime(cut)}. Se o cronômetro ficou esquecido, corte; se trabalhou longe do Mac, mantenha.`, entity: 'entry', entity_id: e.id, data: { entry_id: e.id, cut } }, true);
  });
}
/* Dia útil sem registro (25/11): depois das 19h, se hoje (dia útil, fora de férias e feriado) tem menos de 1 h de trabalho
   registrado, pergunta se trabalhou fora do app (na agência, por exemplo) e oferece lançar as horas. */
function trabalhoDoDiaMs(dia) {
  const a = new Date(dia + 'T00:00:00').getTime(), b = a + 864e5; const iv = [];
  // V3.04.94: o "why" do segmento é o motivo da PAUSA que vem depois dele; o trecho em si é trabalho e conta (antes ficava de fora: "Hoje tem só 31min" com 06:05 no dia)
  db.all('tempo_time_entries').forEach(e => (e.segments || []).forEach(sg => { if (!sg.s) return; const x = Math.max(a, new Date(sg.s).getTime()), y = Math.min(b, sg.e ? new Date(sg.e).getTime() : Date.now()); if (y > x) iv.push([x, y]); }));
  iv.sort((p, q) => p[0] - q[0]); let tot = 0, fim = 0;
  iv.forEach(([x, y]) => { if (y <= fim) return; tot += y - Math.max(x, fim); fim = y; });
  return tot;
}
function scanDiaSemRegistro(today) {
  const agora = new Date(); const dow = agora.getDay();
  if (dow === 0 || dow === 6 || agora.getHours() < 19 || FERIAS_HOJE) return;
  if (feriadosDoAno(agora.getFullYear()).some(f => f.data === today)) return;
  if (!db.all('tempo_time_entries').length) return;
  const ms = trabalhoDoDiaMs(today); if (ms >= 36e5) return;
  const a = new Date(today + 'T09:00:00').getTime(), b = new Date(today + 'T18:00:00').getTime();
  addNotice({ kind: 'semreg', key: `semreg:${today}`, title: `Hoje tem só ${fmtDur(ms)} registrado`, body: 'Dia útil quase sem registro. Trabalhou fora do app (na agência, por exemplo)? Lance as horas para não ficarem fora da conta.', data: { dia: today, a, b } }, true);
}

/* V3.04.94 (Tulio): cada aviso reconfere a própria condição a cada varredura (ao abrir o app, ao voltar para a janela,
   a cada mudança nos dados e a cada 5 min) e sai sozinho quando ela não vale mais. Devolve o motivo, ou '' se o aviso ainda vale.
   Como cada tipo sai está em NOTICE_SAIDA (topo do arquivo). Tipos que já se resolvem em outro lugar: prazo, cobrança, orçamento, conta, WhatsApp, aprovação e horas do projeto (a chave
   não foi gerada de novo), sessão aberta (scanSessoesAbertas), pausa, começar, cronômetro esquecido, dia sem registro, nota/reembolso e Alice (acima). */
function avisoDesatualizado(n, d, today, temSessoes) {
  const diaDaChave = (k) => { const m = /(\d{4}-\d{2}-\d{2})/.exec(k || ''); return m ? m[1] : null; };
  const k = n.key || '';
  /* V3.04.98: aviso que só informa algo já feito (data.info ou tipo 'info') sai sozinho depois de NOTICE_INFO_DIAS */
  if ((d.info || NOTICE_SAIDA[n.kind] === 'info') && n.created_at && Date.now() - new Date(n.created_at).getTime() > NOTICE_INFO_DIAS * 864e5) return 'era só um aviso do que já foi feito';
  /* plano da Alice que chegou antes da despesa existir: sai quando a despesa do mês aparece */
  if (n.kind === 'reembolso' && /^plano-alice:/.test(k) && d.ym && d.despesa && (db.all('tempo_expenses') || []).some(x => x.month === d.ym && x.name === d.despesa)) return 'a despesa do mês já existe';
  /* Pix do plano que faltava ligar às terapias (js/finance-bank.js) */
  if (/^rb-pix:/.test(k) && typeof bankLinksOf === 'function' && d.txn && bankLinksOf(d.txn).length) return 'o reembolso já foi ligado às terapias';
  /* pasta do job que tinha sumido (js/job-pasta.js) */
  if (n.kind === 'pasta' && typeof jobPastaAvisoResolvido === 'function') { const r = jobPastaAvisoResolvido(d.pasta_pid); if (r) return r; }
  if (n.kind === 'linksjob' && typeof lcAvisoResolvido === 'function') { const r = lcAvisoResolvido(d.links_pid); if (r) return r; }
  /* limpeza da Downloads (js/downloads-limpeza.js) */
  if (n.kind === 'downloads' && typeof dlAvisoResolvido === 'function') { const r = dlAvisoResolvido(d); if (r) return r; }
  /* sugestão de pausa / atividade de uma sessão que já acabou */
  if (n.kind === 'activity' && temSessoes && d.entry_id) {
    const e = db.get('tempo_time_entries', d.entry_id);
    if (!e) return 'a sessão não existe mais';
    if (e.state === 'done') return 'a sessão já foi encerrada';
  }
  /* fee do mês: só vale no próprio mês */
  if (n.kind === 'horas' && /^fee:/.test(k)) { const ym = (/:(\d{4}-\d{2}):/.exec(k) || [])[1]; if (ym && ym < today.slice(0, 7)) return 'o mês do fee acabou'; }
  /* resumo da semana: vale até a semana seguinte começar */
  if (n.kind === 'semana') { const dia = diaDaChave(k); if (dia && daysBetween(dia, today) >= 3) return 'a semana já virou'; }
  /* bom dia: o resumo da manhã acabou na V3.05.62; o que ficou pendente sai sozinho */
  if (n.kind === 'bomdia') return 'o resumo da manhã não existe mais';
  /* férias: a lista de antes some quando as férias começam; a retomada, 3 dias depois da volta */
  if (n.kind === 'ferias') {
    if (/^preferias:/.test(k) && d.inicio && today >= d.inicio) return 'as férias já começaram';
    if (/^retomada:/.test(k) && d.fim && daysBetween(d.fim, today) > 3) return 'a volta das férias já passou';
  }
  /* Behance: meta do mês some quando o mês vira ou quando um case foi publicado no mês */
  if (n.kind === 'behance' && /^bhmeta:/.test(k) && typeof bhCases === 'function') {
    const mk = k.slice(7);
    if (mk < today.slice(0, 7)) return 'o mês já acabou';
    if (bhCases().some(c => (c.publicado_em || '').slice(0, 7) === mk)) return 'um case foi publicado no mês';
  }
  if (n.kind === 'behance' && /^bhcand:/.test(k) && typeof bhCases === 'function' && bhCases().some(c => c.origem === d.origem)) return 'o projeto já está na lista de cases';
  /* vacina: a dose já está no cartão */
  if (n.kind === 'vacina' && typeof vacinaAvisoVale === 'function' && vacinaAvisoVale(k, today) === false) return 'a dose já está no cartão';
  /* exame repetido: um dos dois exames foi apagado ou corrigido */
  if (n.kind === 'exame' && /^exm-dup:/.test(k) && typeof EXM !== 'undefined' && Array.isArray(EXM.lista) && EXM.lista.length) {
    const a = EXM.lista.find(x => x.id === n.entity_id), b = EXM.lista.find(x => x.id === d.outro);
    if (!a || !b) return 'um dos exames foi apagado';
    if ((a.paciente || 'Rafael') !== (b.paciente || 'Rafael') || a.data_exame !== b.data_exame || (typeof exmChave === 'function' && exmChave(a) !== exmChave(b))) return 'os exames já não são iguais';
  }
  /* comprovante que liga a uma despesa/entrada: a linha já está paga/recebida e o link já está na Anotação */
  if (n.kind === 'nfse' && (d.saida || d.entrada) && d.linha) {
    const r = db.get('tempo_expenses', d.linha);
    if (r && ['Pago', 'Recebido'].includes(r.status) && (!d.arquivo || String(r.note || '').includes(String(d.arquivo).normalize('NFC')))) return 'a linha já está quitada com o comprovante';
  }
  /* localização: chegada vira velha em 6h ou quando já tem sessão começada desde a chegada; saída some se a reunião já foi encerrada */
  if (n.kind === 'local' && d.em) {
    const em = new Date(d.em).getTime();
    if (d.evento === 'saiu' && temSessoes) { const e = d.entry_id && db.get('tempo_time_entries', d.entry_id); if (!e || e.state === 'done') return 'a reunião já foi encerrada'; }
    if (d.evento === 'chegou') {
      if (Date.now() - em > 6 * 36e5) return 'a chegada já é antiga';
      if (temSessoes && db.all('tempo_time_entries').some(e => { const s = entryStart(e); const t = s ? new Date(s).getTime() : 0; return t >= em - 15 * 60e3 && (!d.pid || e.project_id === d.pid); })) return 'a reunião já foi iniciada';
    }
  }
  /* arquivo sem salvar: o aviso é do dia; no mesmo dia some quando o arquivo foi salvo */
  if (n.kind === 'salvar') {
    const dia = diaDaChave(k); if (dia && dia < today) return 'era de outro dia';
    const sk = k.replace(/^salvar:/, '').replace(/:\d{4}-\d{2}-\d{2}:\d+$/, '');
    if (typeof UNSAVED_STATE !== 'undefined' && !window.TempoMacSalvar && Date.now() - new Date(n.created_at || 0).getTime() > 60e3 && !UNSAVED_STATE[sk]) return 'o arquivo foi salvo';
  }
  return '';
}
/* Aviso que você já resolveu por outro caminho (antes de ver o aviso) sai sozinho (25/11):
   - pausa sugerida: a sessão foi apagada/encerrada, ou o trecho já não tem tempo trabalhado (você já cortou);
   - "Começar…?" do log: a sessão foi apagada;
   - nota/comprovante do reembolso: a linha já está paga (comprovante) ou já tem o valor da nota;
   - Alice: o dia já está marcado no calendário. */
function avisosResolvidosSozinhos() {
  if (!db.loaded && db.loaded !== undefined) return;
  const today = ymd(new Date());
  const pend = db.all('tempo_notices').filter(n => ['pending', 'snoozed'].includes(n.status));
  const fecha = (n, txt) => { decideNotice(n, 'accepted', 'Resolvido: ' + txt); SCAN_CHANGED = true; };
  pend.filter(n => n.kind === 'wa-alerta').forEach(n => { decideNotice(n, 'ignored', 'Aviso desligado'); SCAN_CHANGED = true; });
  const temSessoes = db.all('tempo_time_entries').length > 0;
  pend.forEach(n => {
    try {
      const d = n.data || {};
      if (n.kind === 'pause' && temSessoes && d.entry_id) {
        const e = db.get('tempo_time_entries', d.entry_id);
        if (!e) return fecha(n, 'a sessão não existe mais');
        if (e.state !== 'running') return fecha(n, 'a sessão já foi encerrada');
        const a = new Date(d.from).getTime(), b = new Date(d.to).getTime();
        const trabalhado = (e.segments || []).some(sg => sg.s && Math.min(b, sg.e ? new Date(sg.e).getTime() : Infinity) - Math.max(a, new Date(sg.s).getTime()) > 30e3);
        if (!trabalhado) return fecha(n, 'a pausa já está na sessão');
      }
      if (n.kind === 'start' && temSessoes && d.entry_id && !db.get('tempo_time_entries', d.entry_id)) return fecha(n, 'a sessão não existe mais');
      if (n.kind === 'start' && d.entry_id) {
        const prov = db.get('tempo_time_entries', d.entry_id); const at = activeEntry();
        if (prov && (prov.task_id || prov.state === 'done' || (prov.project_id || null) !== (d.project_id || null))) return fecha(n, 'a atividade já foi atribuída ou encerrada');
        if (prov && prov.state !== 'done' && Date.now() - new Date(entryStart(prov)).getTime() > 36e5) return fecha(n, 'a sessão já roda há mais de 1h');
        if (prov && at && at.id !== prov.id && new Date(entryStart(at)).getTime() <= new Date(entryStart(prov)).getTime()) return fecha(n, 'a sessão atual já cobre essa atividade');
      }
      if ((n.kind === 'nfse' || n.kind === 'reembolso') && n.entity === 'reimb' && d.nome && d.ym && typeof nfseLinha === 'function' && db.all('tempo_reimb_rows').length) {
        const row = nfseLinha(d.nome, d.ym, false); if (!row) return;
        if (d.tipo === 'comprovante' && typeof rbName === 'function' && rbName('reimb_pay', row.pay_id) === 'Pago') return fecha(n, 'a linha já está como Pago');
        if (d.tipo !== 'comprovante' && n.kind === 'nfse' && typeof nfseIgual === 'function' && nfseIgual(row.amount, d.valor)) return fecha(n, 'a linha já tem o valor da nota');
        if (d.tipo !== 'comprovante' && n.kind === 'reembolso' && /^nfse-erro:/.test(n.key || '') && Number(row.amount) > 0) return fecha(n, 'a linha já tem valor');
      }
      if (n.kind === 'longo' && temSessoes && d.entry_id) {
        const e = db.get('tempo_time_entries', d.entry_id);
        if (!e || e.state !== 'running') return fecha(n, 'a sessão foi pausada ou encerrada');
        const L = longoInicio(e); if (!L || new Date(L.ini).toISOString() !== d.cut) return fecha(n, 'o Mac voltou a registrar atividade');
      }
      if (n.kind === 'semreg' && temSessoes && d.dia) {
        const ms = trabalhoDoDiaMs(d.dia);
        if (ms >= 36e5) return fecha(n, 'o dia já tem 1h ou mais registrada');
        // ainda abaixo de 1h: o título acompanha o número de agora (nunca fica um valor velho na tela)
        const tit = d.dia === today ? `Hoje tem só ${fmtDur(ms)} registrado` : `${fmtDate(d.dia)} teve só ${fmtDur(ms)} registrado`;
        if (tit !== n.title) { db.update('tempo_notices', n.id, { title: tit }, true); SCAN_CHANGED = true; }
      }
      if (n.kind === 'alice' && d.dia && typeof alTem === 'function' && alTem(d.dia, d.tipo)) return fecha(n, 'já está marcado no calendário');
      const r = avisoDesatualizado(n, d, today, temSessoes);
      if (r) return fecha(n, r);
    } catch (e) { /* um aviso com dado estranho não pode travar a varredura */ }
  });
}

/* Sessão esquecida aberta (1.4): cronômetro rodando desde um dia anterior e sem nenhum sinal de atividade há 2h ou mais.
   Propõe cortar a sessão no último sinal de atividade (registro de atividade ou fim do último segmento). */
const SESSAO_QUIETO_MS = 2 * 36e5;
function sessaoCutAt(e) {
  const segs = e.segments || []; const last = segs[segs.length - 1] || {};
  let t = last.s ? new Date(last.s).getTime() : 0;
  if (last.e && new Date(last.e).getTime() > t) t = new Date(last.e).getTime();
  actList(e.id).forEach(r => { const x = new Date(r.to).getTime(); if (x > t) t = x; });
  return new Date(t).toISOString();
}
function scanSessoesAbertas(today) {
  const open = openEntries();
  db.all('tempo_notices').filter(n => n.kind === 'sessao' && n.status === 'pending' && !open.some(e => e.id === n.data?.entry_id)).forEach(n => decideNotice(n, 'accepted', 'Resolvido: a sessão foi encerrada'));
  open.forEach(e => {
    const st = entryStart(e); if (!st) return;
    const startDay = ymd(new Date(st)); if (startDay >= today) return;
    const cut = sessaoCutAt(e); if (Date.now() - new Date(cut).getTime() < SESSAO_QUIETO_MS) return;
    addNotice({ kind: 'sessao', key: `sessao:${e.id}`, title: `Sessão de ${fmtDate(startDay)} ficou aberta`, body: `Cortar às ${fmtTime(cut)}, último sinal de atividade?`, entity: 'entry', entity_id: e.id, data: { entry_id: e.id, cut } }, true);
  });
}
ACTIONS['notice-cut'] = (el) => {
  const n = db.get('tempo_notices', el.dataset.id); if (!n) return;
  const e = db.get('tempo_time_entries', n.data?.entry_id);
  if (!e || !openEntries().some(x => x.id === e.id)) { decideNotice(n, 'ignored', 'Sessão já encerrada'); db.emit(); return; }
  const segs = clone(e.segments); const last = segs[segs.length - 1];
  const cut = n.data.cut;
  if (!last.e) last.e = (cut && new Date(cut) > new Date(last.s)) ? cut : last.s;
  db.update('tempo_time_entries', e.id, { state: 'done', segments: segs });
  decideNotice(n, 'accepted', `Cortada às ${fmtTime(last.e)}`);
  db.emit();
};

/* To-do editável: clique no texto, reescreva (data e hora em linguagem natural) e confirme com Enter ou ao sair do campo. */
function todoEditRaw(n) { const d = n.data || {}; return d.due ? `${n.title} ${todoDueLabel(d)}` : n.title; }
ACTIONS['todo-edit'] = (el) => { S.todoEdit = el.dataset.id; render(); setTimeout(() => { const i = $('#todo-edit'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 0); };
ACTIONS['todo-key'] = (e) => { if (e.key === 'Enter') { e.preventDefault(); ACTIONS['todo-save'](e.target); } else if (e.key === 'Escape') { e.preventDefault(); S.todoEdit = null; render(); } };
ACTIONS['todo-cancel'] = () => { if (!S.todoEdit) return; S.todoEdit = null; render(); };
ACTIONS['todo-save'] = (el) => {
  const id = el.dataset.id; if (S.todoEdit !== id) return; S.todoEdit = null;
  const raw0 = el.value.trim(); if (!raw0 || !db.get('tempo_notices', id)) { render(); return; }
  const cur = db.get('tempo_notices', id);
  const alarm = !!document.getElementById('todo-edit-alarm')?.checked || TODO_ALARM_RE.test(raw0); const raw = raw0.replace(TODO_ALARM_RE, '').trim();
  const p = parseTodoText(raw);
  const old = cur.data || {};
  const keep = p.due ? { due: p.due, deadline: p.deadline, end: p.end || null, semHora: !!p.semHora } : {};
  const mudou = p.due !== old.due || (alarm && !old.alarm);
  const data = { ...old, ...keep, ...(p.due ? {} : { due: undefined, deadline: undefined, end: undefined }) };
  // adiado: a data foi trocada para um dia depois do que estava
  if (todoAdiou(old.due, p.due)) data.adiou = (old.adiou || 0) + 1;
  if (!p.due) { delete data.due; delete data.deadline; delete data.end; }
  if (!data.taskId && !data.link_manual) { delete data.project_id; delete data.client_id; Object.assign(data, todoFindLink(p.title)); }
  if (alarm && p.due) { data.alarm = true; if (mudou) data.alarm_criado = false; } else { delete data.alarm; delete data.alarm_criado; }
  db.update('tempo_notices', id, { title: p.title, data }, true);
  db.emit(); todoAlarmSync();
};

/* V3.05.82 (Tulio): ao pôr o Começo, o Fim vai sozinho para 1h depois (ou para a Duração, se ela já foi escrita).
   Fim que ele já tinha colocado fica; só muda para 1h depois se não for depois do começo. Devolve o Fim em 00:00. */
function todoFimPeloComeco(ini, fim, { fimMeu = false, dur = 0 } = {}) {
  const h0 = todoHoraMin(ini), f0 = todoHoraMin(fim); if (h0 === null) return fim || '';
  if (fimMeu && f0 !== null && f0 > h0) return fim;
  const f = h0 + (!fimMeu && dur > 0 ? dur : 60);
  return f < 24 * 60 ? `${pad(Math.floor(f / 60))}:${pad(f % 60)}` : '';   // passaria da meia-noite: fica sem fim
}

/* Janela de edição do to-do: tarefa, dia, hora, fim, prazo, projeto ou cliente, estimativa, alarme e anotação.
   A ligação escolhida aqui vale e não é refeita pelo texto (link_manual). */
function openTodoModal(id, opts = {}) {
  const n = db.get('tempo_notices', id); if (!n) return;
  let salvou = false;
  const d = n.data || {};
  const [dia, hora0] = d.due ? d.due.split('T') : ['', '']; const hora = todoSemHora(d) ? '' : hora0;
  const ativo = (p) => !p.archived && !['done', 'closed', 'cancelled'].includes(db.get('tempo_status_options', p.status_id)?.category);
  const projs = db.all('tempo_projects').filter(ativo).sort((a, b) => String(a.name).localeCompare(String(b.name), 'pt-BR'));
  const cls = db.all('tempo_clients').filter(c => !c.archived).sort((a, b) => String(a.name).localeCompare(String(b.name), 'pt-BR'));
  const lig = d.project_id ? 'p:' + d.project_id : d.client_id ? 'c:' + d.client_id : '';
  const opt = (v, l) => `<option value="${v}" ${lig === v ? 'selected' : ''}>${esc(l)}</option>`;
  const salvar = (box) => { todoSalvarModal(n.id, box); };
  openLayer({
    render: () => `<div class="dh"><h2>${d.compromisso ? 'Editar compromisso' : 'Editar to-do'}</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div>
      <div class="db stack td-modal" style="gap:16px">
        <div class="field"><label for="td-t">Tarefa</label><input id="td-t" class="input" value="${esc(n.title)}" autocomplete="off"></div>
        <div class="field"><label for="td-d">Data</label>
          <div class="td-linha" data-dias-wrap>${dataCurtaHTML(dia, 'id="td-d"')}<span class="em-dias-x small muted">em <input type="number" min="0" max="999" step="1" class="input" data-dias-n aria-label="Prazo em quantos dias a partir de hoje" data-tip="Data daqui a X dias (dias corridos)" placeholder="X"> dias</span><span class="grow"></span><button type="button" class="btn" data-dias="0" data-tip="Data de hoje">Hoje</button><button type="button" class="btn" data-dias="1" data-tip="Data de amanhã">Amanhã</button></div></div>
        <div class="td-linha td-horarios">
          <div class="field"><label for="td-h">Começo</label><input id="td-h" type="text" inputmode="numeric" maxlength="5" placeholder="00:00" class="input td-hora" value="${hora || ''}" data-tip="Digite só os números: 1300 vira 13:00, 930 vira 09:30"></div>
          <div class="field"><label for="td-f">Fim</label><input id="td-f" type="text" inputmode="numeric" maxlength="5" placeholder="00:00" class="input td-hora" value="${d.end || ''}" data-tip="Digite só os números: 1730 vira 17:30"></div>
          <label class="check small td-ck" data-tip="Aparece como &quot;até hoje 18h&quot;: é um limite, não um horário marcado"><input type="checkbox" id="td-prazo" ${d.deadline ? 'checked' : ''}> É prazo</label>
          <label class="check small td-ck" data-tip="Cria um lembrete com alarme no app Lembretes (Mac e iPhone). Precisa de dia e hora."><input type="checkbox" id="td-a" ${d.alarm ? 'checked' : ''}> Alarme</label>
          <span class="grow"></span>
          <div class="field"><label for="td-e">Duração</label><input id="td-e" type="text" inputmode="numeric" maxlength="5" placeholder="00:00" class="input td-dur" value="${d.est ? todoDurFmt(d.est) : ''}" data-tip="Tempo estimado, em 00:00: 0030 vira 00:30, 130 vira 01:30. Muda o Fim quando há Começo"></div>
        </div>
        <div class="td-linha td-compromisso">
          <label class="check small td-ck" data-tip="Compromisso é um to-do com hora marcada: aparece na lista de To-Do e, no calendário, como bloco próprio (não agrupa com os outros to-dos). Precisa de dia e hora."><input type="checkbox" id="td-c" ${d.compromisso ? 'checked' : ''}> Compromisso</label>
          <span class="grow"></span>
          <div class="field"><label for="td-da">Deslocamento antes</label><input id="td-da" type="text" inputmode="numeric" maxlength="5" placeholder="00:00" class="input td-dur" value="${d.travelBefore ? todoDurFmt(d.travelBefore) : ''}" data-tip="Tempo de deslocamento até chegar. No calendário aparece como uma faixa listrada antes do compromisso e ocupa o horário"></div>
          <div class="field"><label for="td-dd">Deslocamento depois</label><input id="td-dd" type="text" inputmode="numeric" maxlength="5" placeholder="00:00" class="input td-dur" value="${d.travelAfter ? todoDurFmt(d.travelAfter) : ''}" data-tip="Tempo de deslocamento na volta. No calendário aparece como uma faixa listrada depois do compromisso e ocupa o horário"></div>
        </div>
        <div class="field"><label for="td-l">Projeto ou cliente</label><select id="td-l" class="input">${opt('', 'Nenhum')}
          ${projs.length ? `<optgroup label="Projetos">${projs.map(p => { const c = db.get('tempo_clients', p.client_id); return opt('p:' + p.id, p.name + (c ? ' · ' + c.name : '')); }).join('')}</optgroup>` : ''}
          ${cls.length ? `<optgroup label="Clientes">${cls.map(c => opt('c:' + c.id, c.name)).join('')}</optgroup>` : ''}</select></div>
        <div class="field"><label for="td-n">Anotação</label><textarea id="td-n" class="input" rows="3">${esc(n.body || '')}</textarea></div>
        ${d.adiou ? `<span class="small muted">Adiado ${d.adiou}x.</span>` : ''}
      </div>
      <div class="df"><button class="btn danger" data-x="del">Excluir</button><span class="grow"></span><button class="btn" data-act="close-layer">Cancelar</button><button class="btn primary" data-x="ok">Salvar</button></div>`,
    onMount: (ly) => {
      const t = ly.box.querySelector('#td-t'); t.focus(); t.setSelectionRange(t.value.length, t.value.length);
      ly.box.addEventListener('input', (ev) => {
        const i = ev.target; if (!i.matches?.('.td-hora, .td-dur')) return;
        const dg = i.value.replace(/\D/g, '').slice(0, 4);
        if (dg.length >= 3) i.value = dg.length === 3 ? `${dg[0]}:${dg.slice(1)}` : `${dg.slice(0, 2)}:${dg.slice(2)}`; else i.value = dg;
        if (i.id === 'td-f') fimMeu = !!i.value; else if (i.id === 'td-e') durMinha = !!i.value;
      });
      const q = (s) => ly.box.querySelector(s);
      // compromisso novo já vem com fim e duração de sugestão (sem começo): não contam como colocados por ele
      let iniAntes = q('#td-h').value, fimMeu = !!d.end && !(opts.novo && todoSemHora(d)), durMinha = false;
      const comecoMudou = () => {
        const h = todoHoraNorm(q('#td-h').value); if (h === iniAntes) return; iniAntes = h;
        if (!h || q('#td-prazo').checked) return;   // prazo é um limite, não tem fim
        const f = todoFimPeloComeco(h, todoHoraNorm(q('#td-f').value), { fimMeu, dur: durMinha ? todoDurParse(q('#td-e').value) : 0 });
        q('#td-f').value = f; if (f) q('#td-e').value = todoDurFmt(todoHoraMin(f) - todoHoraMin(h));
      };
      ly.box.addEventListener('change', (ev) => { if (ev.target.id === 'td-prazo' && ev.target.checked && !fimMeu) q('#td-f').value = ''; });
      ly.box.addEventListener('focusout', (ev) => {
        const i = ev.target;
        if (i.matches?.('.td-hora') && i.value) { const h = todoHoraNorm(i.value); i.value = h; }
        if (i.matches?.('.td-dur')) i.value = i.value ? todoDurFmt(todoDurParse(i.value)) : '';
        // duração e fim andam juntos quando há começo
        const h0 = todoHoraMin(todoHoraNorm(q('#td-h').value));
        if (i.id === 'td-h') comecoMudou();
        else if (h0 !== null && i.id === 'td-e') { const d0 = todoDurParse(q('#td-e').value); if (d0 > 0) { const f = h0 + d0; q('#td-f').value = f < 24 * 60 ? `${pad(Math.floor(f / 60))}:${pad(f % 60)}` : ''; } }
        else if (h0 !== null && i.id === 'td-f') { const f0 = todoHoraMin(todoHoraNorm(i.value)); if (f0 !== null && f0 > h0) q('#td-e').value = todoDurFmt(f0 - h0); }
      });
      ly.box.addEventListener('click', (ev) => {
        if (ev.target.closest('[data-x="ok"]')) { salvou = true; salvar(ly.box); ly.close(); }
        else if (ev.target.closest('[data-x="del"]')) { ly.close(); ACTIONS['todo-del']({ dataset: { id: n.id } }); }
      });
      ly.box.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && ev.target.tagName === 'INPUT') { ev.preventDefault(); if (ev.target.matches('[data-dias-n]')) emDiasApply(ev.target); comecoMudou(); salvou = true; salvar(ly.box); ly.close(); } });
    },
    onClose: () => { if (opts.novo && !salvou && db.get('tempo_notices', id)) { db.remove('tempo_notices', id, true); db.emit(); } },
  });
}
/* Duração em 00:00: "30" → 00:30 · "130" → 01:30 · "1:30" → 01:30 · "0030" → 00:30; devolve minutos (0 se vazio/inválido). */
const todoHoraMin = (h) => { const m = String(h || '').match(/^(\d{1,2}):(\d{2})$/); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
function todoDurParse(x) {
  const s = String(x || '').trim().toLowerCase(); if (!s) return 0;
  let m = s.match(/^(\d{1,3})\s*[:h]\s*(\d{0,2})$/);
  if (m) { const mi = Number(m[2] || 0); return mi > 59 ? 0 : Number(m[1]) * 60 + mi; }
  m = s.match(/^\d+$/); if (!m) return 0;
  if (s.length <= 2) return Number(s);
  const mi = Number(s.slice(-2)); return mi > 59 ? 0 : Number(s.slice(0, -2)) * 60 + mi;
}
const todoDurFmt = (min) => { const m = Math.max(0, Math.round(Number(min) || 0)); return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; };
/* "1300" → 13:00, "930" → 09:30, "13" → 13:00, "13h30" → 13:30; inválido → '' */
function todoHoraNorm(x) {
  const m = String(x || '').trim().toLowerCase().match(/^(\d{1,2})\s*(?:[:h]\s*(\d{1,2})?)?$/) || String(x || '').trim().match(/^(\d{1,2})(\d{2})$/);
  if (!m) return '';
  const h = Number(m[1]), mi = Number(m[2] || 0);
  return h <= 23 && mi <= 59 ? `${pad(h)}:${pad(mi)}` : '';
}
function todoSalvarModal(id, box) {
  const n = db.get('tempo_notices', id); if (!n) return;
  const v = (s) => box.querySelector(s);
  const old = n.data || {}; const data = { ...old };
  let dia = v('#td-d').value, hora = todoHoraNorm(v('#td-h').value), fim = todoHoraNorm(v('#td-f').value);
  let prazo = v('#td-prazo').checked, titulo = v('#td-t').value.trim() || n.title || 'Compromisso', estTxt = todoDurParse(v('#td-e').value);
  // o que está escrito na tarefa vale como no "adicionar": "reunião sexta 15h" define dia e hora e sai do título
  const p = parseTodoText(titulo);
  if (p.due) {
    const [pd, ph] = p.due.split('T'); dia = pd; hora = p.semHora ? hora : ph; if (p.end) fim = p.end; prazo = p.deadline; titulo = p.title;
    if (!(estTxt > 0) && p.dur) estTxt = p.dur;
  }
  const due = dia ? `${dia}T${hora || '20:00'}` : null;
  if (due) { data.due = due; data.end = fim || null; data.deadline = prazo && !fim; data.semHora = !hora; }
  else { delete data.due; delete data.end; delete data.deadline; delete data.semHora; }
  // adiado: a data foi trocada para um dia depois do que estava
  if (todoAdiou(old.due, due)) data.adiou = (old.adiou || 0) + 1;
  const lig = v('#td-l').value;
  delete data.project_id; delete data.client_id;
  if (lig.startsWith('p:')) data.project_id = lig.slice(2); else if (lig.startsWith('c:')) data.client_id = lig.slice(2);
  data.link_manual = true;
  if (v('#td-c')?.checked && due && hora) data.compromisso = true; else delete data.compromisso;
  const est = estTxt; if (est > 0) data.est = est; else delete data.est;
  const dA = todoDurParse(v('#td-da')?.value), dD = todoDurParse(v('#td-dd')?.value);
  if (dA > 0) data.travelBefore = dA; else delete data.travelBefore;
  if (dD > 0) data.travelAfter = dD; else delete data.travelAfter;
  if (data.due && !data.end && data.compromisso && est > 0 && hora) { const fm = (todoHoraMin(hora) || 0) + est; if (fm < 24 * 60) data.end = `${pad(Math.floor(fm / 60))}:${pad(fm % 60)}`; }
  if (v('#td-a').checked && due) { if (!old.alarm || old.due !== due) data.alarm_criado = false; data.alarm = true; }
  else { delete data.alarm; delete data.alarm_criado; }
  db.update('tempo_notices', id, { title: titulo, body: v('#td-n').value.trim(), data }, true);
  db.emit(); todoAlarmSync(); toast('To-do salvo');
}
ACTIONS['todo-modal'] = (el) => openTodoModal(el.dataset.id);

/* To-do: item (um só modelo para o painel e para a aba). */
function todoItemHTML(t) {
  if (typeof todoNovo === 'function' && todoNovo()) return tdnItemHTML(t);
  const est = t.data?.est;
  const real = t.data?.taskId ? db.where('tempo_time_entries', e => e.task_id === t.data.taskId).reduce((s, e) => s + entryMs(e), 0) : 0;
  const estTxt = est ? `<span class="todo-due">${real ? todoDurFmt(real / 60000) + ' / ' : 'est. '}${todoDurFmt(est)}</span>` : '';
  const lig = t.data?.project_id ? db.get('tempo_projects', t.data.project_id) : (t.data?.client_id ? db.get('tempo_clients', t.data.client_id) : null);
  const ligTxt = lig && !t.data?.taskId ? `<span class="todo-due todo-lig" data-act="todo-modal" data-id="${t.id}" data-tip="${t.data.project_id ? 'Projeto' : 'Cliente'} ligado${t.data.link_manual ? '' : ' pelo texto'}. Clique para trocar.">${esc(lig.name)}</span>` : '';
  const tipTodo = [t.title, lig && !t.data?.taskId ? `${t.data.project_id ? 'Projeto' : 'Cliente'}: ${lig.name}` : '', est ? `${real ? 'Feito ' + todoDurFmt(real / 60000) + ' de ' : 'Duração: '}${todoDurFmt(est)}` : '', t.data?.adiou ? `Adiado ${t.data.adiou}x` : '', t.data?.due ? todoDueLabel(t.data) : '', t.status !== 'done' ? 'Shift+clique seleciona vários' : ''].filter(Boolean).join('\n');
  const sel = t.status !== 'done' && (S.todoSel || []).includes(t.id);
  return `<div class="todo ${t.status === 'done' ? 'done' : ''}${sel ? ' sel' : ''}" data-tid="${t.id}" data-tip="${esc(tipTodo)}" ${t.status === 'done' || todoSortMode() === 'alpha' || S.todoEdit === t.id ? '' : 'draggable="true"'}><input type="checkbox" data-act="todo-toggle" data-id="${t.id}" ${t.status === 'done' ? 'checked' : ''}>${S.todoEdit === t.id ? `<input id="todo-edit" class="input grow" data-id="${t.id}" value="${esc(todoEditRaw(t))}" oninput="todoAlarmPeek(this,'todo-edit-alarm-wrap','todo-edit-alarm')" onkeydown="ACTIONS['todo-key'](event)" onblur="ACTIONS['todo-cancel']()"><label id="todo-edit-alarm-wrap" class="row gap-s small" onmousedown="event.preventDefault()" style="display:${parseTodoText(todoEditRaw(t)).due ? 'inline-flex' : 'none'};align-items:center;white-space:nowrap"><input type="checkbox" id="todo-edit-alarm" ${t.data?.alarm ? 'checked' : ''}> Alarme</label>` : `<span class="grow todo-title" data-act="todo-modal" data-id="${t.id}" data-tip="Clique para editar">${esc(t.title)}</span>`}<span class="todo-meta">${ligTxt}${estTxt}${t.data?.adiou ? `<span class="todo-due" data-tip="Vezes que a data foi trocada para depois">adiado ${t.data.adiou}x</span>` : ''}${t.data?.compromisso ? `<span class="todo-due" data-tip="Compromisso: aparece no calendário como bloco próprio">compromisso</span>` : ''}${t.data?.due ? `<span class="todo-due todo-quando ${t.status !== 'done' && new Date(t.data.end ? t.data.due.slice(0, 10) + 'T' + t.data.end : t.data.due) < new Date() ? 'late' : ''}">${esc(todoDueLabelLista(t.data))}</span>` : ''}</span><button class="btn sm icon ghost" data-act="todo-play" data-id="${t.id}" aria-label="Começar registro" data-tip="Começar registro">${icon('play')}</button><button class="icon-btn ghost" data-act="todo-del" data-id="${t.id}" data-tip="Remover">×</button></div>`;
}
/* Abertos primeiro; concluídos agrupados por dia da resolução, mais recentes primeiro.
   recentDays: mostra só os concluídos dos últimos N dias (o painel usa 7). */
function todoGroupsHTML(todos, recentDays) {
  const cutoff = recentDays ? Date.now() - recentDays * 864e5 : -Infinity;
  const today = todoToday();
  const open = todos.filter(t => t.status !== 'done');
  const pastOpen = open.filter(t => { const d = todoDueDay(t); return d && d < today; });
  const current = todoManualSort(open.filter(t => !pastOpen.includes(t)));
  const done = todos.filter(t => t.status === 'done' && new Date(t.decided_at || t.created_at || 0).getTime() >= cutoff);
  const group = (list, keyOf, set) => {
    const by = {};
    list.forEach(t => { const k = keyOf(t); (by[k] = by[k] || []).push(t); });
    const folded = db.setting(set, []) || [];
    return Object.keys(by).sort().reverse().map(k => {
      const [y, m, d] = k.split('-');
      const closed = folded.includes(k);
      return `<div class="todo-day"><button class="todo-dayh" data-act="todo-fold" data-set="${set}" data-day="${k}">${d}.${m}.${y} ${icon(closed ? 'chevR' : 'chevD')}</button>${closed ? '' : by[k].map(todoItemHTML).join('')}</div>`;
    }).join('');
  };
  const openPast = group(pastOpen, t => todoDueDay(t), 'todoFoldOpen');
  const doneGroups = group(done, t => ymd(new Date(t.decided_at || t.created_at || Date.now())), 'todoFold');
  // abertos separados em Hoje · Atrasados · Próximos (nessa ordem); concluídos seguem por dia
  const hoje = current.filter(t => todoDueDay(t) === today);
  // Próximos: do mais perto para o mais longe; os sem prazo vão por último (empate fica na ordem escolhida)
  let prox = current.filter(t => todoDueDay(t) !== today);
  if (todoSortMode() !== 'alpha') prox = prox.map((t, i) => [t, i]).sort((x, y) => { const a = x[0].data?.due, b = y[0].data?.due; return !a && !b ? x[1] - y[1] : !a ? 1 : !b ? -1 : a.localeCompare(b) || x[1] - y[1]; }).map(x => x[0]);
  const sec = (nome, tip, corpo, n) => n ? `<div class="lbl todo-sec" data-tip="${tip}">${nome} · ${n}</div>${corpo}` : '';
  return (sec('Hoje', 'To-dos com data de hoje', hoje.map(todoItemHTML).join(''), hoje.length)
    + sec('Atrasados', 'To-dos de dias anteriores que ainda estão abertos', openPast, pastOpen.length)
    // V3.04.50: Hoje · Atrasados · Amanhã · Próximos · Sem data
    + (() => { const am = ymd(new Date(Date.now() + 864e5)); const amanha = prox.filter(t => todoDueDay(t) === am), semData = prox.filter(t => !t.data?.due), depois = prox.filter(t => t.data?.due && todoDueDay(t) !== am);
      return sec('Amanhã', 'To-dos com data de amanhã', amanha.map(todoItemHTML).join(''), amanha.length)
        + sec('Próximos', 'To-dos dos próximos dias', depois.map(todoItemHTML).join(''), depois.length)
        + sec('Sem data', 'To-dos sem data', semData.map(todoItemHTML).join(''), semData.length); })()
    + doneGroups) || '<span class="faint small">Nada por enquanto.</span>';
}
/* Ordem manual das tarefas abertas (setting todoOrder); quem não tem posição vai para o fim, na ordem original. */
const todoSortMode = () => db.setting('todoSort', 'manual') === 'alpha' ? 'alpha' : 'manual';
function todoManualSort(list) {
  if (todoSortMode() === 'alpha') return list.slice().sort((a, b) => (a.title || '').localeCompare(b.title || '', 'pt-BR', { sensitivity: 'base' }));
  const ord = db.setting('todoOrder', []) || [];
  const pos = (t) => { const i = ord.indexOf(t.id); return i < 0 ? Infinity : i; };
  return list.slice().sort((a, b) => pos(a) - pos(b));
}
ACTIONS['todo-fold'] = (el) => {
  const k = el.dataset.day, set = el.dataset.set || 'todoFold'; const cur = db.setting(set, []) || [];
  db.setSetting(set, cur.includes(k) ? cur.filter(x => x !== k) : [...cur, k]);
  render();
};

/* ---- To-do: regras automáticas (uma vez por dia, sem disparar re-render) ---- */
const TODO_DAYS = { dom: 0, seg: 1, ter: 2, qua: 3, qui: 4, sex: 5, sab: 6 };
const TODO_DAY_NAMES = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'];
const todoToday = () => ymd(new Date());
const todoSetSilent = (key, value) => { const st = db.data.tempo_settings.find(r => r.key === key); if (st) db.update('tempo_settings', st.id, { value }, true); else db.insert('tempo_settings', { key, value }, true); };
const todoAdiou = (antes, depois) => !!(antes && depois && depois.slice(0, 10) > antes.slice(0, 10));
/* To-do só com data (sem hora): guardado às 20h com semHora; os antigos (sem a marca) às 20h e sem fim contam igual. */
const todoSemHora = (d) => !!d && !!d.due && (d.semHora === true || (d.semHora === undefined && d.due.slice(11, 16) === '20:00' && !d.end));
const todoDueDay = (n) => n.data?.due ? n.data.due.slice(0, 10) : null;
/* fim do compromisso como Date; se o fim é menor que o começo (21:30 → 02:00), termina no dia seguinte */
function todoFimDate(n) {
  if (!n.data.end) return new Date(n.data.due);
  const d = new Date(n.data.due.slice(0, 10) + 'T' + n.data.end);
  if (n.data.due.length >= 16 && n.data.end <= n.data.due.slice(11, 16)) d.setDate(d.getDate() + 1);
  return d;
}
const todoIsLate = (n) => n.status !== 'done' && !!n.data?.due && todoFimDate(n) < new Date();

/* "adiou" conta quantas vezes o to-do foi adiado: a data foi trocada para um dia depois do que estava
   (vencida ou não). Trazer para antes não conta. Não sobe sozinho com o tempo. Uma vez, zera os contadores antigos (que subiam a cada dia). */
function todoCarry() {
  if (db.setting('todoAdiouV2', false)) return;
  db.all('tempo_notices').filter(n => n.kind === 'todo' && n.data?.adiou).forEach(n => db.update('tempo_notices', n.id, { data: { ...(n.data || {}), adiou: 0 } }, true));
  todoSetSilent('todoAdiouV2', true);
}
/* Fixos: criam o to-do do dia nos dias da semana escolhidos. */
function todoFixedApply() {
  const today = todoToday(); if (db.setting('todoFixedDay', '') === today) return;
  const wd = new Date().getDay();
  (db.setting('todoFixed', []) || []).forEach(f => {
    if (!f.days.includes(wd)) return;
    const exists = db.all('tempo_notices').some(n => n.kind === 'todo' && n.data?.fixed === f.id && ymd(new Date(n.created_at || 0)) === today);
    if (!exists) db.insert('tempo_notices', { kind: 'todo', key: '', status: 'open', title: f.title, body: '', data: { fixed: f.id }, decision: '', decided_at: null, snooze_until: null }, true);
  });
  todoSetSilent('todoFixedDay', today);
}
/* Sugestões: tarefas com prazo nos próximos 3 dias e avisos de conta/cobrança/prazo pendentes. */
function todoSuggestions() {
  const lim = ymd(new Date(Date.now() + 3 * 864e5));
  const open = new Set(db.all('tempo_notices').filter(n => n.kind === 'todo' && n.status !== 'done').map(n => n.title));
  const out = [];
  db.all('tempo_tasks').forEach(t => {
    if (!t.deadline || t.deadline > lim || ['done', 'cancelled'].includes(statusCat(t.status_id))) return;
    const p = db.get('tempo_projects', t.project_id); if (!p || p.archived) return;
    const title = `${t.name} · ${p.name}`; if (!open.has(title)) out.push({ title, deadline: t.deadline, taskId: t.id });
  });
  db.all('tempo_notices').filter(n => n.status === 'pending' && ['conta', 'cobranca', 'prazo'].includes(n.kind)).forEach(n => {
    if (!open.has(n.title)) out.push({ title: n.title, deadline: todoDueDay(n) });
  });
  return out.sort((a, b) => (a.deadline || '9999').localeCompare(b.deadline || '9999')).slice(0, 6);
}
ACTIONS['todo-suggest'] = (el) => {
  const dl = el.dataset.deadline;
  db.insert('tempo_notices', { kind: 'todo', key: '', status: 'open', title: el.dataset.title, body: '', data: { ...(dl ? { due: `${dl}T18:00`, deadline: true } : {}), ...(el.dataset.task ? { taskId: el.dataset.task } : {}) }, decision: '', decided_at: null, snooze_until: null }, true);
  db.emit();
};
/* To-do criado a partir de uma tarefa: quando a tarefa é concluída (ou cancelada), o to-do é marcado sozinho. */
function todoSyncLinked() {
  db.all('tempo_notices').filter(n => n.kind === 'todo' && n.status !== 'done' && n.data?.taskId).forEach(n => {
    const t = db.get('tempo_tasks', n.data.taskId);
    if (t && ['done', 'cancelled'].includes(statusCat(t.status_id))) db.update('tempo_notices', n.id, { status: 'done', decided_at: nowISO() }, true);
  });
}
ACTIONS['todo-fixed-del'] = (el) => { todoSetSilent('todoFixed', (db.setting('todoFixed', []) || []).filter(f => f.id !== el.dataset.id)); db.emit(); };
ACTIONS['todo-tab'] = (el) => { S.todoTab = el.dataset.v; render(); };

/* Aba To-do: resumo do dia, filtros, sugestões, fixos e a lista por dia. */
VIEWS.todo = () => {
  todoCarry(); todoFixedApply(); todoSyncLinked();
  if (typeof todoNovo === 'function' && todoNovo()) return { title: 'To-do', actions: tdnTopoHTML(), html: tdnPaginaHTML() };
  const all = db.all('tempo_notices').filter(n => n.kind === 'todo');
  const today = todoToday();
  const dayOf = (iso) => ymd(new Date(iso || 0));
  const todayTotal = all.filter(n => (n.status === 'done' && dayOf(n.decided_at) === today) || (n.status !== 'done' && (todoDueDay(n) === today || todoIsLate(n))));
  const todayDone = todayTotal.filter(n => n.status === 'done').length;
  const tab = S.todoTab || 'open';
  const pick = { open: n => n.status !== 'done', hoje: n => n.status !== 'done' && (todoDueDay(n) === today || todoIsLate(n)), atrasadas: n => todoIsLate(n), feitas: n => n.status === 'done' };
  const TABS = [['open', 'Abertas'], ['hoje', 'Hoje'], ['atrasadas', 'Atrasadas'], ['feitas', 'Concluídas'], ['todas', 'Todas']];
  const lista = tab === 'todas' ? todoTodasHTML(all) : todoGroupsHTML(all.filter(pick[tab] || pick.open)) + (tab === 'hoje' ? todoFeitasHoje(all).map(todoItemHTML).join('') : '');
  const fixed = db.setting('todoFixed', []) || [];
  const sug = tab === 'open' ? todoSuggestions() : [];
  const html = `<div class="todo-grid"><div class="panel"><div class="panel-b" style="padding:16px">
    <div class="row between"><b>To-do</b><span class="faint small">Hoje: ${todayDone} de ${todayTotal.length} feitas</span></div>
    <form class="row gap-s" style="margin-top:10px" onsubmit="event.preventDefault();ACTIONS['todo-add']()"><input id="todo-new" class="input grow" placeholder="Ex.: Pegar Rafa às 16h · fixo: Pagar Rafa !seg,qua" autocomplete="off" oninput="todoAlarmPeek(this)"><label id="todo-alarm-wrap" class="row gap-s small" style="display:none;align-items:center;white-space:nowrap"><input type="checkbox" id="todo-alarm"> Alarme</label><button class="btn sm" data-act="todo-add">Adicionar</button></form>
    <div class="seg" style="margin-top:12px">${TABS.map(([v, l]) => `<button class="${tab === v ? 'on' : ''}" data-act="todo-tab" data-v="${v}">${l}</button>`).join('')}</div>
    <div class="row between" style="margin-top:8px"><span class="faint small">Ordem: ${todoSortMode() === 'manual' ? '<b>minha ordem</b>' : '<button class="btn sm ghost" data-act="todo-sort" data-v="manual">minha ordem</button>'} · ${todoSortMode() === 'alpha' ? '<b>A–Z</b>' : '<button class="btn sm ghost" data-act="todo-sort" data-v="alpha">A–Z</button>'}</span></div>
    <div class="todo-list" style="margin-top:12px">${todoSelBarHTML()}${lista}</div>
    ${sug.length ? `<div class="lbl" style="margin-top:16px">Sugestões</div>${sug.map(x => `<div class="row between small res-row"><span>${esc(x.title)}${x.deadline ? ` <span class="${x.deadline === todoToday() ? 'late' : 'faint'}">· ${x.deadline === todoToday() ? 'entrega hoje' : 'prazo ' + fmtDate(x.deadline)}</span>` : ''}</span><button class="btn sm" data-act="todo-suggest" data-title="${esc(x.title)}" data-deadline="${x.deadline || ''}" data-task="${x.taskId || ''}">Criar to-do</button></div>`).join('')}` : ''}
    ${tab === 'open' && fixed.length ? `<div class="lbl" style="margin-top:16px">Fixos</div>${fixed.map(f => `<div class="row between small res-row"><span>${esc(f.title)} <span class="faint">· ${f.days.length === 7 ? 'todo dia' : f.days.map(d => TODO_DAY_NAMES[d]).join(', ')}</span></span><button class="icon-btn ghost" data-act="todo-fixed-del" data-id="${f.id}" data-tip="Remover fixo">×</button></div>`).join('')}` : ''}
  </div></div>${todoRelatorioHTML(all)}</div>`;
  return { title: 'To-do', html };
};

/* Concluídas hoje (pela hora em que foram marcadas), na ordem em que foram feitas: ficam no fim da lista, riscadas. */
const todoFeitasHoje = (todos) => todos.filter(t => t.status === 'done' && t.decided_at && ymd(new Date(t.decided_at)) === todoToday() && t.decision !== 'Dispensado')
  .sort((a, b) => String(a.decided_at).localeCompare(String(b.decided_at)));
/* Avisos pendentes (V3.05.62, Tulio): empilhados, com o mais novo na frente e as bordas dos outros atrás; "Expandir" mostra todos.
   No Time Sheet ficam no cartão da lateral, alinhado com o To-do; nas outras telas do computador, num toast no canto de baixo (avisosToast). */
const avisosPendentes = () => db.all('tempo_notices').filter(n => n.status === 'pending' && n.kind !== 'reminder').sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
function avisosLateralHTML(pend, toast) {
  const varios = pend.length > 1, aberto = varios && !!S.avisosAbertos;
  const caixa = (n) => `<div class="side-notice" data-act="notice-open" data-id="${n.id}" style="cursor:pointer" data-tip="Ir até o item para resolver"><div class="small"><b>${esc(n.title)}</b>${n.kind === 'pause' ? '' : `<div class="faint nt-corpo">${esc(n.body || '')}</div>`}</div>${noticeButtons(n)}</div>`;
  const outros = pend.length - 1;
  const lista = !pend.length ? '<span class="faint small">Sem avisos pendentes.</span>'
    : !varios || aberto ? pend.map(caixa).join('')
    : `<div class="nt-pilha">${caixa(pend[0])}<button type="button" class="nt-atras" data-act="avisos-expandir" aria-label="Mostrar mais ${outros} aviso${outros === 1 ? '' : 's'}" data-tip="Mais ${outros} aviso${outros === 1 ? '' : 's'}: clique para ver todos"><i></i>${outros > 1 ? '<i></i>' : ''}</button></div>`;
  return `<div class="card nt-card"><div class="row between"><span class="row gap-s"><b>Avisos</b>${pend.length ? `<span class="nt-qtd">${pend.length}</span>` : ''}</span><span class="row gap-s">${varios ? `<button class="btn sm ghost" data-act="avisos-expandir" aria-expanded="${aberto}" data-tip="${aberto ? 'Volta a empilhar os avisos' : 'Mostra todos os avisos pendentes aqui'}">${aberto ? 'Recolher' : 'Expandir'}</button>` : ''}<button class="btn sm ghost" data-act="go" data-route="notices" data-tip="Abre a tela Avisos, com o histórico">Ver todos</button>${toast ? `<button class="btn sm icon ghost" data-act="avisos-guardar" aria-label="Guardar avisos" data-tip="Recolhe para o sino; abre de novo quando chegar outro aviso">${icon('chevD')}</button>` : ''}</span></div>
      ${lista}
    </div>`;
}
ACTIONS['avisos-expandir'] = () => { S.avisosAbertos = !S.avisosAbertos; render(); avisosToast(); };
/* Toast dos avisos (computador). Guardado = só o sino com a quantidade, até chegar um aviso que ainda não estava lá. No Time Sheet e na tela Avisos ele não aparece: os avisos já estão lá. */
const AV_GUARDADOS = 'tempo.avisosGuardados';
const avisosGuardados = () => { try { return JSON.parse(localStorage.getItem(AV_GUARDADOS) || '[]'); } catch (e) { return []; } };
function avisosGuardar(ids) { try { localStorage.setItem(AV_GUARDADOS, JSON.stringify(ids)); } catch (e) { /* sem espaço: só não lembra */ } avisosToast(); }
function avisosToastHTML(pend, guardados) {
  if (!pend.length) return '';
  if (pend.every(n => guardados.includes(n.id))) return `<button class="nt-sino" data-act="avisos-abrir" aria-label="Mostrar ${pend.length} aviso${pend.length === 1 ? '' : 's'}" data-tip="Mostrar os avisos">${icon('bell')}<span class="nt-qtd">${pend.length}</span></button>`;
  return avisosLateralHTML(pend, true);
}
function avisosToast() {
  if (!document.body) return;
  let host = document.getElementById('avisos-toast');
  const html = ['notices', 'timesheet'].includes(S.route) ? '' : avisosToastHTML(avisosPendentes(), avisosGuardados());
  if (!host) { if (!html) return; host = document.createElement('aside'); host.id = 'avisos-toast'; host.className = 'side-panel nt-toast'; host.setAttribute('aria-label', 'Avisos'); document.body.appendChild(host); }
  if (host._html !== html) { host._html = html; host.innerHTML = html; }   // igual: não mexe (não perde rolagem nem foco)
  document.body.style.setProperty('--nt-alt', html ? host.offsetHeight + 12 + 'px' : '0px');   // os outros toasts sobem para não cobrir
}
ACTIONS['avisos-guardar'] = () => { S.avisosAbertos = false; avisosGuardar(avisosPendentes().map(n => n.id)); };
ACTIONS['avisos-abrir'] = () => avisosGuardar([]);
/* Painel lateral da tela inicial (Time Sheet): to-do + avisos pendentes. */
function sidePanelHTML() {
  todoCarry(); todoFixedApply(); todoSyncLinked();
  const todos = db.all('tempo_notices').filter(n => n.kind === 'todo').sort((a, b) => (a.status === 'done') - (b.status === 'done') || (a.data?.due || '\uffff').localeCompare(b.data?.due || '\uffff') || (a.created_at || '').localeCompare(b.created_at || ''));
  const pend = avisosPendentes();
  if (typeof todoNovo === 'function' && todoNovo()) return `<aside class="side-panel">${pixSideHTML()}${avisosLateralHTML(pend)}${tdnCasaHTML()}</aside>`;
  return `<aside class="side-panel">
    ${pixSideHTML()}
    ${avisosLateralHTML(pend)}
    <div class="card"><div class="row between"><b>To-do</b><span class="row gap-s"><span class="faint small">${todos.filter(t => t.status !== 'done').length} abertas</span><button class="btn sm ghost" data-act="go" data-route="todo">Ver todos</button></span></div>
      <form class="row gap-s" onsubmit="event.preventDefault();ACTIONS['todo-add']()"><input id="todo-new" class="input grow" placeholder="Ex.: Pegar Rafa às 16h" autocomplete="off" oninput="todoAlarmPeek(this)"><label id="todo-alarm-wrap" class="row gap-s small" style="display:none;align-items:center;white-space:nowrap"><input type="checkbox" id="todo-alarm"> Alarme</label><button class="btn sm" data-act="todo-add">Adicionar</button></form>
      <div class="todo-list">${todoSelBarHTML()}${todoGroupsHTML(todos.filter(t => t.status !== 'done'))}${todoFeitasHoje(todos).map(todoItemHTML).join('')}</div>
    </div>
  </aside>`;
}

/* Tela Avisos: abas por situação, agrupadas por dia (mais recentes primeiro). */
/* Aba Histórico: tabela com tudo que já foi avisado e a situação de cada item. */
function noticeHistoryView() {
  const all = db.all('tempo_notices').filter(n => n.kind !== 'todo').sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
  const tabs = [['pending', 'Pendentes'], ['snoozed', 'Adiados'], ['accepted', 'Aceitos'], ['ignored', 'Ignorados'], ['all', 'Todos'], ['historico', 'Histórico']];
  const ST = { pending: 'Pendente', accepted: 'Aceito', ignored: 'Ignorado', snoozed: 'Adiado', done: 'Feito' };
  const rows = all.map(n => `<tr><td class="mono small">${n.created_at ? fmtDate(ymd(new Date(n.created_at))) : ''}</td><td class="small">${esc(noticeKind(n.kind)[0])}</td><td>${esc(n.title)}</td><td class="small">${esc(ST[n.status] || n.status)}</td><td class="mono small">${n.decided_at ? fmtDate(ymd(new Date(n.decided_at))) : ''}</td></tr>`).join('');
  return { title: 'Avisos', actions: '', html: `<div class="seg">${tabs.map(([k, l]) => `<button class="${k === 'historico' ? 'on' : ''}" data-act="notice-filter" data-f="${k}">${l}</button>`).join('')}</div>
    <div class="panel" style="margin-top:12px"><div class="panel-b tight"><table class="grid"><thead><tr><th>Criado</th><th>Tipo</th><th>Aviso</th><th>Situação</th><th>Decidido em</th></tr></thead><tbody>${rows || '<tr><td colspan="5" class="faint">Nenhum aviso ainda.</td></tr>'}</tbody></table></div></div>` };
}
VIEWS.notices = () => {
  const f = S.nt || 'pending';
  if (f === 'historico') return noticeHistoryView();
  const all = db.all('tempo_notices').filter(n => n.kind !== 'todo');
  const count = (k) => all.filter(n => k === 'all' || n.status === k).length;
  const list = all.filter(n => f === 'all' || n.status === f).sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
  const groups = {}; list.forEach(n => { const k = (n.created_at || '').slice(0, 10); (groups[k] = groups[k] || []).push(n); });
  const tabs = [['pending', 'Pendentes'], ['snoozed', 'Adiados'], ['accepted', 'Aceitos'], ['ignored', 'Ignorados'], ['all', 'Todos'], ['historico', 'Histórico']];
  const badge = (n) => { const [label] = noticeKind(n.kind); const st = { pending: 'Pendente', accepted: 'Aceito', ignored: 'Ignorado', snoozed: 'Adiado', done: 'Feito' }[n.status] || n.status; return `<span class="tag">${label}</span> <span class="faint small">${st}${n.decided_at ? ' em ' + fmtDateTime(n.decided_at) : ''}${n.decision && n.kind !== 'pause' ? ' · ' + esc(n.decision) : ''}</span>`; };
  const html = `<div class="seg">${tabs.map(([k, l]) => `<button class="${f === k ? 'on' : ''}" data-act="notice-filter" data-f="${k}">${l} <span class="faint">${count(k)}</span></button>`).join('')}</div>
    ${Object.keys(groups).sort().reverse().map(day => `<div class="card"><b class="small">${fmtDate(day)}</b>
      ${groups[day].map(n => `<div class="notice-row"><div class="grow">${n.kind === 'pause' ? pauseText(n) : `<b>${esc(n.title)}</b>${n.body ? `<div class="faint small">${esc(n.body)}</div>` : ''}`}<div class="small">${badge(n)}</div></div>
        <div>${n.status === 'pending' || n.status === 'snoozed' ? noticeButtons(n) : (n.status === 'ignored' || n.status === 'accepted' ? `<button class="btn sm ghost" data-act="notice-reopen" data-id="${n.id}">Reabrir</button>` : '')}</div></div>`).join('')}</div>`).join('') || `<div class="empty">${icon('bell')}<b>Nenhum aviso aqui</b><span>Os avisos de pausa, prazo e cobrança aparecem aqui e ficam registrados.</span></div>`}`;
  return { title: 'Avisos', actions: '', html };
};

/* ---- To-do: arrastar uma tarefa aberta para cima de outra (ela entra no lugar e as outras descem) ---- */
let todoDragId = null;
const todoRowOf = (e) => e.target && e.target.closest ? e.target.closest('.todo[data-tid]') : null;
document.addEventListener('dragstart', (e) => {
  const el = todoRowOf(e); if (!el || el.getAttribute('draggable') !== 'true') return;
  todoDragId = el.dataset.tid; el.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', todoDragId);
});
document.addEventListener('dragover', (e) => {
  const el = todoRowOf(e); if (!todoDragId || !el || el.dataset.tid === todoDragId) return;
  e.preventDefault(); e.dataTransfer.dropEffect = 'move';
  document.querySelectorAll('.todo.drop-before').forEach(x => x.classList.remove('drop-before'));
  el.classList.add('drop-before');
});
document.addEventListener('drop', (e) => {
  const el = todoRowOf(e); if (!todoDragId || !el) return;
  e.preventDefault();
  const from = todoDragId, to = el.dataset.tid; todoDragId = null;
  if (from !== to) todoMoveBefore(el.parentElement, from, to);
});
document.addEventListener('dragend', () => {
  todoDragId = null;
  document.querySelectorAll('.todo.dragging, .todo.drop-before').forEach(x => x.classList.remove('dragging', 'drop-before'));
});

function todoMoveBefore(box, from, to) {
  const ids = [...box.querySelectorAll(':scope > .todo[data-tid][draggable="true"]')].map(x => x.dataset.tid).filter(x => x !== from);
  const at = ids.indexOf(to); if (at < 0) return;
  ids.splice(at, 0, from);
  const rest = (db.setting('todoOrder', []) || []).filter(x => !ids.includes(x));
  db.setSetting('todoOrder', [...ids, ...rest]);
  render();
}
ACTIONS['todo-sort'] = (el) => { db.setSetting('todoSort', el.dataset.v); render(); };

/* ---- To-do no celular: segurar a tarefa uns instantes, arrastar e soltar sobre outra ---- */
let tTimer = null, tId = null, tActive = false, tStart = null;
const clearTouchDrag = () => { clearTimeout(tTimer); tTimer = null; tStart = null; };
document.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'touch') return;
  const el = todoRowOf(e); if (!el || el.getAttribute('draggable') !== 'true' || el.closest('.tdn')) return;   // no to-do novo quem cuida é js/todo-novo.js
  tStart = { x: e.clientX, y: e.clientY }; tId = el.dataset.tid;
  tTimer = setTimeout(() => { tActive = true; el.classList.add('dragging'); if (navigator.vibrate) navigator.vibrate(12); }, 350);
});
document.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'touch') return;
  if (!tActive) { if (tStart && Math.hypot(e.clientX - tStart.x, e.clientY - tStart.y) > 8) clearTouchDrag(); return; }
  const under = document.elementFromPoint(e.clientX, e.clientY);
  const row = under && under.closest ? under.closest('.todo[data-tid]') : null;
  document.querySelectorAll('.todo.drop-before').forEach(x => x.classList.remove('drop-before'));
  if (row && row.dataset.tid !== tId) row.classList.add('drop-before');
});
const endTouchDrag = (e) => {
  if (e.pointerType !== 'touch') return;
  clearTouchDrag();
  if (!tActive) return;
  tActive = false;
  const under = document.elementFromPoint(e.clientX, e.clientY);
  const row = under && under.closest ? under.closest('.todo[data-tid]') : null;
  const from = tId, src = document.querySelector(`.todo[data-tid="${from}"]`);
  document.querySelectorAll('.todo.dragging, .todo.drop-before').forEach(x => x.classList.remove('dragging', 'drop-before'));
  if (src && row && row.dataset.tid !== from && row.parentElement === src.parentElement) todoMoveBefore(src.parentElement, from, row.dataset.tid);
};
document.addEventListener('pointerup', endTouchDrag);
document.addEventListener('pointercancel', (e) => { if (e.pointerType === 'touch') { clearTouchDrag(); tActive = false; document.querySelectorAll('.todo.dragging, .todo.drop-before').forEach(x => x.classList.remove('dragging', 'drop-before')); } });
if (typeof toqueAtivo === 'function') toqueAtivo('.todo[data-tid]', (e) => { if (tActive) e.preventDefault(); });

/* Alarme no Mac: o app de Mac cria um lembrete no app Lembretes (sincroniza com o iPhone).
   Só roda dentro do app de Mac; marca cada item como criado para não repetir.
   App atual (Swift): pede por mensagem e recebe a resposta em TempoBridge.reminderDone. App em Python: window.pywebview. */
const todoAlarmSent = new Set();   // pedidos já enviados ao app do Mac nesta abertura
function todoAlarmDone(id, ok) {
  if (!ok) { todoAlarmSent.delete(id); return; }   // tenta de novo na próxima vez
  const r = db.get('tempo_notices', id); if (!r) return;
  db.update('tempo_notices', id, { data: { ...r.data, alarm_criado: true } }, true);
}
function todoAlarmSync() {
  const mac = window.webkit?.messageHandlers?.tempo;
  const api = window.pywebview && window.pywebview.api;
  if (!mac && !(api && api.criar_lembrete)) return;
  db.where('tempo_notices', n => n.kind === 'todo' && n.status !== 'done' && n.data && n.data.alarm && n.data.due && !n.data.alarm_criado).forEach(n => {
    if (mac) {
      if (todoAlarmSent.has(n.id)) return;
      todoAlarmSent.add(n.id);
      try { mac.postMessage({ type: 'reminder', id: n.id, title: n.title, when: n.data.due }); } catch (e) { todoAlarmSent.delete(n.id); }
      return;
    }
    Promise.resolve(api.criar_lembrete(n.title, n.data.due)).then(ok => todoAlarmDone(n.id, !!ok)).catch(() => { /* tenta de novo na próxima vez */ });
  });
}
window.addEventListener('pywebviewready', todoAlarmSync);

/* ---- To-do: aba Todas (por dia) ----
   Dia do item = dia marcado (due); sem dia, o dia em que foi criado. Cada dia mostra quantas abertas, concluídas e atrasadas
   e abre com um clique. Hoje começa aberto. */
const todoDiaDe = (n) => todoDueDay(n) || ymd(new Date(n.created_at || Date.now()));
function todoTodasHTML(all) {
  const lista = all.filter(n => n.decision !== 'Dispensado');
  if (!lista.length) return '<span class="faint small">Nada por enquanto.</span>';
  const by = {}; lista.forEach(n => { const k = todoDiaDe(n); (by[k] = by[k] || []).push(n); });
  const abertos = db.setting('todoTodasAbertos', null) || [todoToday()];
  const n2 = (x) => String(x).padStart(2, '0');
  return Object.keys(by).sort().reverse().map(k => {
    const it = by[k]; const [y, m, d] = k.split('-');
    const late = it.filter(todoIsLate).length, feitas = it.filter(n => n.status === 'done').length, abertas = it.length - feitas - late;
    const open = abertos.includes(k);
    const conta = [abertas ? `${n2(abertas)} ${abertas === 1 ? 'aberta' : 'abertas'}` : '', feitas ? `${n2(feitas)} ${feitas === 1 ? 'concluída' : 'concluídas'}` : '', late ? `<span class="late">${n2(late)} ${late === 1 ? 'atrasada' : 'atrasadas'}</span>` : ''].filter(Boolean).join(' · ');
    const ord = [...todoManualSort(it.filter(n => n.status !== 'done')), ...it.filter(n => n.status === 'done').sort((a, b) => String(a.decided_at).localeCompare(String(b.decided_at)))];
    return `<div class="todo-day"><button class="todo-dayh" data-act="todo-dia" data-day="${k}" aria-expanded="${open}" data-tip="${open ? 'Fechar' : 'Abrir'} este dia"><span class="todo-dayh-chev">${icon(open ? 'chevD' : 'chevR')}</span>${k === todoToday() ? 'Hoje · ' : ''}${d}/${m}${Number(y) === new Date().getFullYear() ? '' : '/' + y} <span class="small muted" style="margin-left:8px">${conta}</span></button>${open ? ord.map(todoItemHTML).join('') : ''}</div>`;
  }).join('');
}
ACTIONS['todo-dia'] = (el) => {
  const k = el.dataset.day; const cur = db.setting('todoTodasAbertos', null) || [todoToday()];
  db.setSetting('todoTodasAbertos', cur.includes(k) ? cur.filter(x => x !== k) : [...cur, k]); render();
};

/* ---- To-do: relatório à direita ----
   Período: semana, mês ou ano (até hoje). Concluídas = marcadas como feitas no período. Atrasadas = com dia no período
   que passaram da hora (feitas depois ou ainda abertas). Adiadas = quantas vezes o dia de uma tarefa vencida foi trocado.
   "Não contar fim de semana" tira sábado e domingo das contas e da média. */
function todoPeriodo(per) {
  const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  const ini = new Date(hoje);
  if (per === 'mes') ini.setDate(1);
  else if (per === 'ano') { ini.setMonth(0, 1); }
  else { const wd = (hoje.getDay() + 6) % 7; ini.setDate(hoje.getDate() - wd); }   // semana começa na segunda
  return { ini: ymd(ini), fim: ymd(hoje) };
}
function todoRelatorio(all, per, semFds) {
  const { ini, fim } = todoPeriodo(per);
  const fds = (dia) => { const w = new Date(dia + 'T12:00:00').getDay(); return w === 0 || w === 6; };
  const conta = (dia) => dia && dia >= ini && dia <= fim && !(semFds && fds(dia));
  const lista = all.filter(n => n.decision !== 'Dispensado');
  const feitas = lista.filter(n => n.status === 'done' && n.decided_at && conta(ymd(new Date(n.decided_at))));
  const comDia = lista.filter(n => conta(todoDueDay(n)));
  const limite = (n) => todoFimDate(n).getTime();
  const atrasadas = comDia.filter(n => n.status === 'done' ? (n.decided_at && new Date(n.decided_at).getTime() > limite(n)) : todoIsLate(n));
  const noPrazo = comDia.filter(n => n.status === 'done' && n.decided_at && new Date(n.decided_at).getTime() <= limite(n));
  const adiamentos = comDia.reduce((t, n) => t + (n.data?.adiou || 0), 0), adiadas = comDia.filter(n => n.data?.adiou).length;
  const criadas = lista.filter(n => conta(ymd(new Date(n.created_at || 0))));
  let dias = 0; for (let d = new Date(ini + 'T12:00:00'); ymd(d) <= fim; d.setDate(d.getDate() + 1)) if (!(semFds && fds(ymd(d)))) dias++;
  // concluídas por dia (semana e mês) ou por mês (ano)
  const barras = [];
  if (per === 'ano') { for (let m = 0; m <= new Date().getMonth(); m++) { const k = `${fim.slice(0, 4)}-${String(m + 1).padStart(2, '0')}`; barras.push({ k: ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][m], v: feitas.filter(n => ymd(new Date(n.decided_at)).startsWith(k)).length }); } }
  else for (let d = new Date(ini + 'T12:00:00'); ymd(d) <= fim; d.setDate(d.getDate() + 1)) { const k = ymd(d); if (semFds && fds(k)) continue; barras.push({ k: per === 'semana' ? ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][d.getDay()] : String(d.getDate()), v: feitas.filter(n => ymd(new Date(n.decided_at)) === k).length }); }
  return { ini, fim, dias, feitas: feitas.length, criadas: criadas.length, atrasadas: atrasadas.length, noPrazo: noPrazo.length, comPrazoFeitas: noPrazo.length + atrasadas.filter(n => n.status === 'done').length, adiadas, adiamentos, media: dias ? feitas.length / dias : 0, barras };
}
function todoRelatorioHTML(all) {
  const per = db.setting('todoRelPer', 'semana'), semFds = !!db.setting('todoRelSemFds', false);
  const r = todoRelatorio(all, per, semFds);
  const max = Math.max(1, ...r.barras.map(b => b.v));
  const pct = r.comPrazoFeitas ? Math.round(r.noPrazo / r.comPrazoFeitas * 100) : null;
  const card = (rot, val, dica, tom = 'neu') => `<div class="todo-kpi tom-${tom}" data-tip="${esc(dica)}"><span class="small muted">${rot}</span><b>${val}</b></div>`;
  const media = r.media.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  return `<div class="panel todo-rel"><div class="panel-b" style="padding:16px">
    <div class="row between"><b>Relatório</b><span class="small muted">${fmtDate(r.ini)} a ${fmtDate(r.fim)}</span></div>
    <div class="seg" style="margin-top:10px">${[['semana', 'Semana'], ['mes', 'Mês'], ['ano', 'Ano']].map(([v, l]) => `<button class="${per === v ? 'on' : ''}" data-act="todo-rel-per" data-v="${v}">${l}</button>`).join('')}</div>
    <label class="check small" style="margin-top:8px"><input type="checkbox" data-act="todo-rel-fds" ${semFds ? 'checked' : ''}> Não contar fim de semana</label>
    <div class="todo-kpis">
      ${card('Concluídas', r.feitas, 'Tarefas marcadas como feitas no período', 'pos')}
      ${card('Média por dia', media, `Concluídas ÷ ${r.dias} dia(s)${semFds ? ' úteis' : ''} do período`, 'neu')}
      ${card('Atrasadas', r.atrasadas, 'Tarefas com dia no período que passaram da hora: feitas depois ou ainda abertas', r.atrasadas ? 'neg' : 'pos')}
      ${card('Adiadas', r.adiadas ? `${r.adiadas} <span class="small muted">(${r.adiamentos}x)</span>` : '0', 'Tarefas com dia no período que você empurrou depois de vencidas, e quantas vezes no total', r.adiadas ? 'warn' : 'pos')}
      ${card('Criadas', r.criadas, 'Tarefas novas no período', 'cinza')}
      ${card('No prazo', pct === null ? '—' : pct + '%', 'Das tarefas com dia que você concluiu, quantas foram feitas até a hora marcada', pct === null ? 'cinza' : pct >= 70 ? 'pos' : pct >= 40 ? 'warn' : 'neg')}
    </div>
    <div class="small muted" style="margin:14px 0 6px">Concluídas por ${per === 'ano' ? 'mês' : 'dia'}</div>
    <div class="todo-bars">${r.barras.map(b => `<div class="todo-bar" data-tip="${esc(`${b.k}: ${b.v} concluída(s)`)}"><span style="height:${Math.round(b.v / max * 100)}%"></span><i>${esc(b.k)}</i></div>`).join('')}</div>
  </div></div>`;
}
ACTIONS['todo-rel-per'] = (el) => { db.setSetting('todoRelPer', el.dataset.v); render(); };
ACTIONS['todo-rel-fds'] = (el) => { db.setSetting('todoRelSemFds', !!el.checked); render(); };

ACTIONS['rodx-cobrar'] = (el) => { const n = db.get('tempo_notices', el.dataset.id); const p = n && db.get('tempo_projects', n.project_id || n.entity_id); if (!n || !p) return;
  /* gera uma proposta adicional pronta, ligada ao projeto; aprovada, o valor entra no orçamento do projeto (e no fluxo de caixa) */
  const c = clientOf(p); const st = statuses('quote').find(x => x.name === 'Rascunho') || statuses('quote')[0];
  const q = db.insert('tempo_quotes', { name: `Ajuste extra (${n.data.rodx}º) · ${p.name}`, agency_id: c?.agency_id || null, client_id: c?.id || p.client_id, status_id: st?.id || null, value: n.data.preco || null, est_hours: null, sent_at: null, valid_until: null, work_type_id: p.work_type_id || null, notes: `Rodada de alteração além das ${p.revisions_included} incluídas no projeto ${p.name}.`, followups: [], project_id: null, revisions_included: 0, extra_revision_price: null, calc: { extraDe: p.id, rodada: n.data.rodx } });
  decideNotice(n, 'accepted', 'Proposta do ajuste extra criada'); toast('Proposta do ajuste extra criada'); render(); if (typeof openQuote === 'function') openQuote(q.id); };

/* ---- To-do: selecionar vários (2/12) ----
   Shift+clique (ou ⌘/Ctrl+clique) marca ou desmarca um to-do aberto. Com algum marcado, aparece uma barra no topo da lista:
   Para hoje · Amanhã · Concluir · Editar (a janela de edição em grupo só aplica os campos mexidos). Esc limpa a seleção. */
const todoSelIds = () => (S.todoSel || []).filter(id => { const n = db.get('tempo_notices', id); return n && n.kind === 'todo' && n.status !== 'done'; });
function todoSelToggle(id) {
  const cur = todoSelIds();
  S.todoSel = cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id];
  render();
}
function todoSelBarHTML() {
  const ids = todoSelIds(); if (!ids.length) return '';
  return `<div class="todo-selbar"><div class="todo-selbar-t"><span class="small"><b>${ids.length}</b> ${ids.length === 1 ? 'selecionado' : 'selecionados'}</span><button class="btn icon sm ghost" data-act="todo-sel-limpar" aria-label="Limpar seleção" data-tip="Limpar a seleção (Esc)">${icon('x')}</button></div><div class="todo-selbar-b">
    <button class="btn sm" data-act="todo-sel-dia" data-d="0" data-tip="Passa os selecionados para hoje, cada um com a hora que já tinha">Para hoje</button>
    <button class="btn sm" data-act="todo-sel-dia" data-d="1" data-tip="Passa os selecionados para amanhã, cada um com a hora que já tinha">Amanhã</button>
    <button class="btn sm" data-act="todo-sel-feito" data-tip="Marca os selecionados como feitos">Concluir</button>
    <button class="btn sm primary" data-act="todo-sel-editar" data-tip="Edita os selecionados de uma vez: só o que você mexer vale para todos (o título de cada um fica)">Editar</button>
    </div></div>`;
}
/* Muda o dia de um to-do mantendo a hora dele (sem data → dia sem hora). Conta "adiado" como na edição. */
function todoMoverDia(id, dia) {
  const n = db.get('tempo_notices', id); if (!n || n.status === 'done') return;
  const d = { ...(n.data || {}) };
  const hora = d.due ? d.due.slice(11, 16) : '20:00';
  if (!d.due) d.semHora = true;
  const due = `${dia}T${hora}`;
  if (todoAdiou(d.due, due)) d.adiou = (d.adiou || 0) + 1;
  if (d.alarm && d.due !== due) d.alarm_criado = false;
  d.due = due;
  db.update('tempo_notices', id, { data: d }, true);
}
ACTIONS['todo-sel-dia'] = (el) => {
  const ids = todoSelIds(); const dt = new Date(); dt.setDate(dt.getDate() + Number(el.dataset.d || 0)); const dia = ymd(dt);
  ids.forEach(id => todoMoverDia(id, dia));
  S.todoSel = []; db.emit(); todoAlarmSync(); toast(`${ids.length} ${ids.length === 1 ? 'to-do' : 'to-dos'} para ${el.dataset.d === '0' ? 'hoje' : 'amanhã'}`);
};
ACTIONS['todo-sel-feito'] = () => {
  const ids = todoSelIds();
  ids.forEach(id => db.update('tempo_notices', id, { status: 'done', decided_at: nowISO() }, true));
  S.todoSel = []; db.emit(); toast(`${ids.length} ${ids.length === 1 ? 'to-do concluído' : 'to-dos concluídos'}`);
};
ACTIONS['todo-sel-limpar'] = () => { S.todoSel = []; render(); };
ACTIONS['todo-sel-editar'] = () => { const ids = todoSelIds(); if (ids.length === 1) openTodoModal(ids[0]); else if (ids.length) openTodoModalVarios(ids); };

/* Aplica a edição em grupo: campos = só os mexidos ({ dia, hora, fim, prazo, lig, est, alarme, nota }; undefined = não mexeu). */
function todoAplicarVarios(ids, c) {
  ids.forEach(id => {
    const n = db.get('tempo_notices', id); if (!n) return;
    const old = n.data || {}; const d = { ...old }; const patch = {};
    let dia = d.due ? d.due.slice(0, 10) : '';
    let hora = d.due && !todoSemHora(d) ? d.due.slice(11, 16) : '';
    if (c.dia !== undefined) dia = c.dia;
    if (c.hora !== undefined) hora = c.hora;
    if (!dia) { delete d.due; delete d.end; delete d.deadline; delete d.semHora; }
    else {
      d.due = `${dia}T${hora || '20:00'}`; d.semHora = !hora;
      if (c.fim !== undefined) d.end = c.fim || null;
      if (c.prazo !== undefined) d.deadline = !!c.prazo;
      if (d.end) d.deadline = false;
    }
    if (todoAdiou(old.due, d.due)) d.adiou = (old.adiou || 0) + 1;
    if (c.lig !== undefined) { delete d.project_id; delete d.client_id; if (c.lig.startsWith('p:')) d.project_id = c.lig.slice(2); else if (c.lig.startsWith('c:')) d.client_id = c.lig.slice(2); d.link_manual = true; }
    if (c.est !== undefined) { if (c.est > 0) d.est = c.est; else delete d.est; }
    if (c.alarme !== undefined) { if (c.alarme && d.due) { if (!old.alarm || old.due !== d.due) d.alarm_criado = false; d.alarm = true; } else { delete d.alarm; delete d.alarm_criado; } }
    else if (d.alarm && old.due !== d.due) d.alarm_criado = false;
    if (c.nota !== undefined) patch.body = c.nota;
    db.update('tempo_notices', id, { ...patch, data: d }, true);
  });
}
function openTodoModalVarios(ids) {
  const ns = ids.map(id => db.get('tempo_notices', id)).filter(Boolean); if (!ns.length) return;
  const igual = (f) => { const v = ns.map(f); return v.every(x => x === v[0]) ? { ok: true, v: v[0] } : { ok: false }; };
  const fDia = igual(n => n.data?.due ? n.data.due.slice(0, 10) : '');
  const fHora = igual(n => n.data?.due && !todoSemHora(n.data) ? n.data.due.slice(11, 16) : '');
  const fFim = igual(n => n.data?.end || '');
  const fPrazo = igual(n => !!n.data?.deadline);
  const fLig = igual(n => n.data?.project_id ? 'p:' + n.data.project_id : n.data?.client_id ? 'c:' + n.data.client_id : '');
  const fEst = igual(n => n.data?.est || '');
  const fAl = igual(n => !!n.data?.alarm);
  const fNota = igual(n => n.body || '');
  const VAR = 'vários';
  const ativo = (p) => !p.archived && !['done', 'closed', 'cancelled'].includes(db.get('tempo_status_options', p.status_id)?.category);
  const projs = db.all('tempo_projects').filter(ativo).sort((a, b) => String(a.name).localeCompare(String(b.name), 'pt-BR'));
  const cls = db.all('tempo_clients').filter(c => !c.archived).sort((a, b) => String(a.name).localeCompare(String(b.name), 'pt-BR'));
  const opt = (v, l) => `<option value="${v}" ${fLig.ok && fLig.v === v ? 'selected' : ''}>${esc(l)}</option>`;
  const lblV = (l, f) => `${l}${f.ok ? '' : ` <span class="muted">· ${VAR}</span>`}`;
  openLayer({
    render: () => `<div class="dh"><h2>Editar ${ns.length} to-dos</h2><span class="grow"></span><button class="btn icon ghost" data-act="close-layer" aria-label="Fechar">${icon('x')}</button></div>
      <div class="db stack td-modal" style="gap:16px">
        <div class="small muted">Só o que você mexer vale para todos. O título de cada um fica como está.</div>
        <div class="todo-var-lista small">${ns.map(n => `<span class="tag">${esc(n.title)}</span>`).join('')}</div>
        <div class="field"><label for="tv-d">${lblV('Data', fDia)}</label>
          <div class="td-linha" data-dias-wrap>${dataCurtaHTML(fDia.ok ? fDia.v : '', 'id="tv-d" data-c="dia"')}<span class="em-dias-x small muted">em <input type="number" min="0" max="999" step="1" class="input" data-dias-n aria-label="Data em quantos dias a partir de hoje" data-tip="Data daqui a X dias (dias corridos)" placeholder="X"> dias</span><span class="grow"></span><button type="button" class="btn" data-dias="0" data-tip="Data de hoje">Hoje</button><button type="button" class="btn" data-dias="1" data-tip="Data de amanhã">Amanhã</button></div></div>
        <div class="td-linha td-horarios">
          <div class="field"><label for="tv-h">${lblV('Começo', fHora)}</label><input id="tv-h" data-c="hora" type="text" inputmode="numeric" maxlength="5" placeholder="${fHora.ok ? '00:00' : VAR}" class="input td-hora" value="${fHora.ok ? fHora.v : ''}" data-tip="Digite só os números: 1300 vira 13:00. Vale para todos"></div>
          <div class="field"><label for="tv-f">${lblV('Fim', fFim)}</label><input id="tv-f" data-c="fim" type="text" inputmode="numeric" maxlength="5" placeholder="${fFim.ok ? '00:00' : VAR}" class="input td-hora" value="${fFim.ok ? fFim.v : ''}" data-tip="Digite só os números: 1730 vira 17:30. Vale para todos"></div>
          <label class="check small td-ck" data-tip="Aparece como &quot;até hoje 18h&quot;: é um limite, não um horário marcado${fPrazo.ok ? '' : '. Hoje está diferente entre os selecionados'}"><input type="checkbox" id="tv-prazo" data-c="prazo" ${fPrazo.ok && fPrazo.v ? 'checked' : ''}> ${lblV('É prazo', fPrazo)}</label>
          <label class="check small td-ck" data-tip="Cria um lembrete com alarme no app Lembretes (Mac e iPhone). Só vale para os que têm dia e hora."><input type="checkbox" id="tv-a" data-c="alarme" ${fAl.ok && fAl.v ? 'checked' : ''}> ${lblV('Alarme', fAl)}</label>
          <span class="grow"></span>
          <div class="field"><label for="tv-e">${lblV('Duração', fEst)}</label><input id="tv-e" data-c="est" type="text" inputmode="numeric" maxlength="5" class="input td-dur" placeholder="${fEst.ok ? '00:00' : VAR}" value="${fEst.ok && fEst.v ? todoDurFmt(fEst.v) : ''}" data-tip="Em 00:00: 0030 vira 00:30, 130 vira 01:30"></div>
        </div>
        <div class="field"><label for="tv-l">${lblV('Projeto ou cliente', fLig)}</label><select id="tv-l" data-c="lig" class="input">${fLig.ok ? '' : `<option value="__manter" selected>Manter o de cada um (${VAR})</option>`}${opt('', 'Nenhum')}
          ${projs.length ? `<optgroup label="Projetos">${projs.map(p => { const c = db.get('tempo_clients', p.client_id); return opt('p:' + p.id, p.name + (c ? ' · ' + c.name : '')); }).join('')}</optgroup>` : ''}
          ${cls.length ? `<optgroup label="Clientes">${cls.map(c => opt('c:' + c.id, c.name)).join('')}</optgroup>` : ''}</select></div>
        <div class="field"><label for="tv-n">${lblV('Anotação', fNota)}</label><textarea id="tv-n" data-c="nota" class="input" rows="3" placeholder="${fNota.ok ? '' : VAR + ' (escreva para trocar a de todos)'}">${fNota.ok ? esc(fNota.v) : ''}</textarea></div>
      </div>
      <div class="df"><button class="btn danger" data-x="del" data-tip="Exclui os ${ns.length} to-dos selecionados">Excluir ${ns.length}</button><span class="grow"></span><button class="btn" data-act="close-layer">Cancelar</button><button class="btn primary" data-x="ok">Salvar</button></div>`,
    onMount: (ly) => {
      const mexeu = (ev) => { const i = ev.target.closest?.('[data-c]'); if (i) i.dataset.mexido = '1'; };
      ly.box.addEventListener('input', mexeu); ly.box.addEventListener('change', mexeu);
      ly.box.addEventListener('input', (ev) => {
        const i = ev.target; if (!i.matches?.('.td-hora')) return;
        const dg = i.value.replace(/\D/g, '').slice(0, 4);
        if (dg.length >= 3) i.value = dg.length === 3 ? `${dg[0]}:${dg.slice(1)}` : `${dg.slice(0, 2)}:${dg.slice(2)}`; else i.value = dg;
      });
      ly.box.addEventListener('focusout', (ev) => { const i = ev.target; if (i.matches?.('.td-hora') && i.value) i.value = todoHoraNorm(i.value); if (i.matches?.('.td-dur') && i.value) i.value = todoDurFmt(todoDurParse(i.value)); });
      const salvar = () => {
        const c = {}; const v = (k) => ly.box.querySelector(`[data-c="${k}"]`); const m = (k) => v(k)?.dataset.mexido === '1';
        if (m('dia')) c.dia = v('dia').value;
        if (m('hora')) c.hora = todoHoraNorm(v('hora').value);
        if (m('fim')) c.fim = todoHoraNorm(v('fim').value);
        if (m('prazo')) c.prazo = v('prazo').checked;
        if (m('lig') && v('lig').value !== '__manter') c.lig = v('lig').value;
        if (m('est')) c.est = todoDurParse(v('est').value);
        if (m('alarme')) c.alarme = v('alarme').checked;
        if (m('nota')) c.nota = v('nota').value.trim();
        const ids2 = ns.map(n => n.id);
        todoAplicarVarios(ids2, c);
        S.todoSel = []; db.emit(); todoAlarmSync(); toast(Object.keys(c).length ? `${ids2.length} to-dos salvos` : 'Nada mudou');
        ly.close();
      };
      ly.box.addEventListener('click', async (ev) => {
        if (ev.target.closest('[data-x="ok"]')) salvar();
        else if (ev.target.closest('[data-x="del"]')) {
          const ok = await confirmBox({ title: `Excluir ${ns.length} to-dos?`, body: ns.map(n => esc(n.title)).join('<br>'), ok: 'Excluir', danger: true });
          if (!ok) return;
          ly.close(); ns.forEach(n => ACTIONS['todo-del']({ dataset: { id: n.id } })); S.todoSel = []; db.emit();
        }
      });
      ly.box.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && ev.target.tagName === 'INPUT') { ev.preventDefault(); if (ev.target.matches('[data-dias-n]')) emDiasApply(ev.target); salvar(); } });
    },
  });
}
if (typeof document !== 'undefined') {
  // captura antes das ações normais: com Shift/⌘/Ctrl, o clique na linha seleciona em vez de abrir, marcar ou arrastar
  document.addEventListener('mousedown', (e) => { if ((e.shiftKey || e.metaKey || e.ctrlKey) && e.target.closest?.('.todo[data-tid]:not(.done)') && !e.target.closest('input,textarea')) e.preventDefault(); }, true);
  document.addEventListener('click', (e) => {
    if (!(e.shiftKey || e.metaKey || e.ctrlKey)) return;
    const row = e.target.closest?.('.todo[data-tid]'); if (!row || row.classList.contains('done') || row.querySelector('#todo-edit')) return;
    e.preventDefault(); e.stopPropagation(); try { window.getSelection().removeAllRanges(); } catch (er) { /* ok */ } todoSelToggle(row.dataset.tid);
  }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && todoSelIds().length && !document.querySelector('.layer, .modal-bg, [role="dialog"]')) { S.todoSel = []; render(); } });
}

/* Projeto parado em Aprovação (aviso, cobrança e contagem de dias): js/espera-cliente.js */
