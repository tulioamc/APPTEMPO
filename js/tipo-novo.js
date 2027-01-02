/* =====================================================================
   CRIAR TIPO DE TRABALHO ONDE ELE É ESCOLHIDO (V3.05.119, pedido do Tulio em 01/01)
   A última opção de cada lista de tipos é "+ Novo tipo de trabalho…". Escolheu: o campo vira uma caixa de texto
   no mesmo lugar. Enter, ✓ ou sair da caixa cria e já deixa marcado; Esc ou × volta ao que estava.
   Uso: <select …>${wtOptions(selecionado, 'Sem tipo')}</select>.
   ===================================================================== */
const WT_NOVO = '__wt_novo';
const wtOptions = (sel, vazio) => options(workTypes(), sel, { empty: true, emptyLabel: vazio }) + `<option value="${WT_NOVO}">+ Novo tipo de trabalho…</option>`;
/* Cria o tipo, ou devolve o que já existe com esse nome (arquivado volta a valer). */
function wtCriar(nome) {
  nome = String(nome || '').trim(); if (!nome) return null;
  const tem = workTypes(true).find(w => norm(w.name) === norm(nome));
  if (tem) { if (tem.archived) db.update('tempo_work_types', tem.id, { archived: false }, true); return tem; }
  const n = workTypes(true).length; return db.insert('tempo_work_types', { name: nome, color: presetAt(n), order: n, archived: false }, true);
}
function wtCampoNovo(sel, antes) {
  const cx = document.createElement('div'); cx.className = 'wt-novo';
  cx.innerHTML = `<input class="input" placeholder="Nome do novo tipo" aria-label="Nome do novo tipo de trabalho" autocomplete="off"><button type="button" class="btn icon" data-wt="ok" aria-label="Criar tipo" data-tip="Criar este tipo">${icon('ok')}</button><button type="button" class="btn icon" data-wt="x" aria-label="Cancelar" data-tip="Cancelar">${icon('x')}</button>`;
  sel.value = antes; sel.style.display = 'none'; sel.after(cx);
  const inp = cx.firstElementChild; let foi = false; inp.focus();
  const fim = (cria) => {
    if (foi) return; foi = true;
    const w = cria ? wtCriar(inp.value) : null; cx.remove(); sel.style.display = '';
    if (!w) return;
    if (![...sel.options].some(o => o.value === w.id)) sel.insertBefore(new Option(w.name, w.id), sel.querySelector(`option[value="${WT_NOVO}"]`));
    sel.value = w.id; sel.dispatchEvent(new Event('change', { bubbles: true })); toast(`Tipo “${w.name}” marcado`);
  };
  inp.addEventListener('keydown', (e) => { if (e.key !== 'Enter' && e.key !== 'Escape') return; e.preventDefault(); e.stopPropagation(); fim(e.key === 'Enter'); });
  ['input', 'change'].forEach(t => inp.addEventListener(t, e => e.stopPropagation()));
  cx.addEventListener('pointerdown', (e) => { if (e.target.closest('[data-wt]')) e.preventDefault(); });   // o campo não perde o foco antes do clique
  cx.addEventListener('click', (e) => { const b = e.target.closest('[data-wt]'); if (b) { e.stopPropagation(); fim(b.dataset.wt === 'ok'); } });
  inp.addEventListener('blur', () => { if (document.hasFocus()) fim(true); });
}
if (typeof document !== 'undefined' && document.addEventListener) {
  const meu = (e) => e.target && e.target.nodeName === 'SELECT' && e.target.querySelector(`option[value="${WT_NOVO}"]`) ? e.target : null;
  const guarda = (e) => { const s = meu(e); if (s && s.value !== WT_NOVO) s._wtAntes = s.value; };
  ['pointerdown', 'mousedown', 'focusin', 'keydown'].forEach(t => document.addEventListener(t, guarda, true));
  ['input', 'change'].forEach(t => document.addEventListener(t, (e) => {
    const s = meu(e); if (!s) return; if (s.value !== WT_NOVO) { s._wtAntes = s.value; return; }
    e.stopImmediatePropagation(); if (t === 'change') wtCampoNovo(s, s._wtAntes || '');
  }, true));
}
