/* =====================================================================
   V3.05.75 (Tulio, Figma 28/12) — criar tarefa e deadline com os dados na própria linha.
   Nova tarefa: nome → Enter → Tempo previsto → Enter cria.
   Deadline: nome → Enter → Data → Enter → Hora → Enter cria. Campo vazio não trava: vale o padrão de sempre.
   No campo Data abre um calendário pequeno com Hoje, Amanhã e X dias (corridos, a partir de hoje).
   ===================================================================== */
const novaTempoHTML = (pid) => `<span class="tk-nova-c c1" data-pid="${pid}"><input class="tk-in tk-prev" name="est" placeholder="Tempo previsto" aria-label="Tempo previsto" inputmode="numeric" autocomplete="off" data-tip="Quantas horas a tarefa deve levar. Digite só os números: 200 vira 02:00, 45 vira 00:45"></span>`;
const novaDataHoraHTML = () => `<span class="tk-nova-c c1 dcurta"><input class="tk-in dcurta-t" placeholder="Data" aria-label="Data do deadline" inputmode="numeric" maxlength="8" autocomplete="off" data-mcal data-tip="Escolha no calendário ou digite só os números: 2412 vira 24/12"><input type="date" class="dcurta-n" name="dia" tabindex="-1" aria-hidden="true"></span>
  <span class="tk-nova-c c2"><input class="tk-in hora" name="hora" placeholder="Hora" aria-label="Hora do deadline" inputmode="numeric" maxlength="5" autocomplete="off" data-tip="Digite só os números: 2330 vira 23:30"></span>`;

/* Bolinhas da faixa do deadline: concluídas (verde), em aberto (branca) e atrasadas (vermelha). Canceladas não contam.
   Atrasada = em aberto com o próprio prazo ou a data e hora deste deadline já passados (parada em Aprovação etc. não atrasa). */
function entregaContagem(e, tarefas, agora = new Date()) {
  const fim = e.dia ? new Date(`${e.dia}T${e.hora || '19:00'}:00`) : null; const passou = !!fim && fim < agora;
  const r = { feitas: 0, abertas: 0, atrasadas: 0 };
  tarefas.forEach(t => {
    const c = statusCat(t.status_id); if (c === 'cancelled') return;
    if (c === 'done') { r.feitas++; return; }
    const propria = t.deadline ? new Date(`${t.deadline}T${t.deadline_time || '23:59'}:00`) < agora : false;
    if (!prazoParado(t) && (passou || propria)) r.atrasadas++; else r.abertas++;
  });
  return r;
}
function entregaBolinhasHTML(e, tarefas) {
  const c = entregaContagem(e, tarefas); const pl = (n, s) => `${n} tarefa${n === 1 ? '' : 's'} ${s}${n === 1 ? '' : 's'}`;
  return [['ok', c.feitas, pl(c.feitas, 'concluída')], ['ab', c.abertas, `${c.abertas} tarefa${c.abertas === 1 ? '' : 's'} em aberto`], ['at', c.atrasadas, pl(c.atrasadas, 'atrasada')]]
    .filter(x => x[1]).map(([k, n, tip]) => `<span class="tk-ent-qt ${k}" data-tip="${tip}" aria-label="${tip}">${n}</span>`).join('');
}

/* Calendário pequeno. Fica solto no body (fora do zoom da gaveta), colado no campo. */
const MCAL = { pop: null, campo: null, mes: null };
const mcalNat = (t) => t.closest('.dcurta').querySelector('.dcurta-n');
function mcalFecha() { MCAL.pop?.remove(); MCAL.pop = MCAL.campo = null; }
function mcalHTML() {
  const hoje = new Date(), h = ymd(hoje), am = new Date(); am.setDate(am.getDate() + 1);
  const sel = dcurtaParse(MCAL.campo.value) || ''; const m = MCAL.mes; const ini = new Date(m); ini.setDate(1 - m.getDay());
  const dias = Array.from({ length: 42 }, (_, i) => { const d = new Date(ini); d.setDate(ini.getDate() + i); const v = ymd(d);
    return `<button type="button" tabindex="-1" class="mcal-d${d.getMonth() !== m.getMonth() ? ' fora' : ''}${v === h ? ' hoje' : ''}${v === sel ? ' on' : ''}" data-mcal-v="${v}" aria-label="${d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}">${d.getDate()}</button>`; }).join('');
  const nome = m.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  return `<div class="mcal-h"><button type="button" tabindex="-1" class="btn sm icon" data-mcal-m="-1" aria-label="Mês anterior">${icon('chevL')}</button><b>${nome[0].toUpperCase() + nome.slice(1)}</b><button type="button" tabindex="-1" class="btn sm icon" data-mcal-m="1" aria-label="Próximo mês">${icon('chevR')}</button></div>
  <div class="mcal-g">${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map(x => `<span>${x}</span>`).join('')}${dias}</div>
  <div class="mcal-f"><button type="button" tabindex="-1" class="btn sm" data-mcal-v="${h}">Hoje</button><button type="button" tabindex="-1" class="btn sm" data-mcal-v="${ymd(am)}">Amanhã</button><label class="mcal-x" data-tip="Quantos dias corridos a partir de hoje. Digite e aperte Enter"><input class="input sm" data-mcal-n inputmode="numeric" maxlength="3" placeholder="X" aria-label="Quantos dias a partir de hoje" autocomplete="off"> dias</label></div>`;
}
function mcalAbre(campo) {
  if (MCAL.campo && !MCAL.campo.isConnected) mcalFecha();
  if (MCAL.campo === campo) return; mcalFecha(); MCAL.campo = campo;
  const v = dcurtaParse(campo.value); MCAL.mes = v ? new Date(v + 'T12:00:00') : new Date(); MCAL.mes.setHours(12, 0, 0, 0); MCAL.mes.setDate(1);
  const pop = MCAL.pop = document.createElement('div'); pop.className = 'colormenu mcal'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Escolher a data');
  pop.innerHTML = mcalHTML(); document.body.appendChild(pop);
  mcalLugar();
}
function mcalLugar() {
  const { pop, campo } = MCAL; if (!pop) return;
  const r = rectNaTela(campo), a = pop.offsetHeight, l = pop.offsetWidth;
  const top = r.bottom + 6 + a > window.innerHeight ? Math.max(8, r.top - a - 6) : r.bottom + 6;
  pop.style.top = top + 'px'; pop.style.left = Math.max(8, Math.min(window.innerWidth - l - 8, r.left)) + 'px';
}
function mcalPoe(v) {   // escolheu no calendário: grava e segue para a Hora
  const campo = MCAL.campo; if (!campo) return; const n = mcalNat(campo); campo.value = dcurtaTxt(v); n.value = v;
  mcalFecha(); campo.closest('form')?.querySelector('input[name="hora"]')?.focus();
}

/* Enter anda pelos campos; no último, o formulário é enviado como sempre. */
function novaLinhaEnter(el) {
  const f = el.closest('form.tk-nova'); if (!f) return false;
  if (el.name === 'name') {
    if (f.dataset.form === 'add-task') { if (!el.value.trim()) return false;
      // sem tempo digitado vale a sugestão (tarefas parecidas → mesmo tipo de trabalho, de 15 em 15): aparece em cinza no campo
      const est = f.elements.est; est.placeholder = tkHHMM(tkSugestao({ id: '', name: el.value, project_id: est.parentElement.dataset.pid }).min);
      est.focus(); return true; }
    const lido = entregaLer(el.value), txt = f.querySelector('.dcurta-t');   // "Envio V02 amanhã 18h" já preenche Data e Hora
    if (lido.dia) { txt.value = dcurtaTxt(lido.dia); f.elements.dia.value = lido.dia; }
    if (lido.hora) f.elements.hora.value = lido.hora;
    if (lido.dia || lido.hora) el.value = lido.nome;
    (f.elements.dia.value ? f.elements.hora : txt).focus(); return true;
  }
  if (el.name === 'est') { f.querySelector('button[type="submit"]').click(); return true; }
  if (el.matches('.dcurta-t')) {
    if (el.value && !dcurtaParse(el.value)) return true;   // data inválida: o aviso já apareceu, fica no campo
    mcalFecha(); f.elements.hora.focus(); return true;
  }
  return false;
}
if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('focusin', (e) => {   // passou para Data ou Hora sem nome: já aparece "Entrega 01"
    const f = e.target.matches?.('.dcurta-t, input[name="hora"]') && e.target.closest('form.tk-nova[data-form="add-ent"]');
    if (f && !f.elements.name.value.trim()) f.elements.name.value = entregaNomePadrao(f.dataset.pid);
  });
  document.addEventListener('focusin', (e) => {
    const t = e.target; if (t.matches?.('[data-mcal]')) mcalAbre(t); else if (MCAL.pop && !MCAL.pop.contains(t)) mcalFecha();
  });
  document.addEventListener('mousedown', (e) => {
    if (!MCAL.pop) return;
    if (MCAL.pop.contains(e.target)) { if (!e.target.closest('.mcal-x')) e.preventDefault(); }   // o foco continua no campo Data
    else if (e.target !== MCAL.campo) mcalFecha();
  }, true);
  document.addEventListener('click', (e) => {
    const t = e.target; if (!t.closest) return;
    if (t.matches('[data-mcal]')) { mcalAbre(t); return; }
    if (!MCAL.pop || !MCAL.pop.contains(t)) return;
    const m = t.closest('[data-mcal-m]'), v = t.closest('[data-mcal-v]');
    if (m) { MCAL.mes.setMonth(MCAL.mes.getMonth() + Number(m.dataset.mcalM)); MCAL.pop.innerHTML = mcalHTML(); } else if (v) mcalPoe(v.dataset.mcalV);
  });
  document.addEventListener('input', (e) => {
    if (e.target !== MCAL.campo || !MCAL.pop) return; const v = dcurtaParse(MCAL.campo.value); if (!v) return;
    MCAL.mes = new Date(v + 'T12:00:00'); MCAL.mes.setDate(1); MCAL.pop.innerHTML = mcalHTML();
  });
  document.addEventListener('keydown', (e) => {
    const t = e.target;
    if (e.key === 'Escape' && MCAL.pop) { const c = MCAL.campo; const dentro = MCAL.pop.contains(t); e.preventDefault(); e.stopImmediatePropagation(); if (dentro) c.focus(); mcalFecha(); return; }
    if (e.key !== 'Enter' || e.isComposing || !t.matches) return;
    if (t.matches('[data-mcal-n]')) { e.preventDefault(); const n = parseInt(t.value, 10); if (n >= 0) { const d = new Date(); d.setDate(d.getDate() + n); mcalPoe(ymd(d)); } return; }
    if (t.matches('form.tk-nova input') && novaLinhaEnter(t)) e.preventDefault();
  }, true);
  window.addEventListener('resize', mcalLugar); document.addEventListener('scroll', mcalLugar, true);
}
