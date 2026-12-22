/* Troca de links por script do próprio programa (V3.05.46, pasta do job etapa 4). Quem troca é o Mac (LinksTroca.swift e
   LinksTrocaMac.swift): Photoshop, Illustrator e After, sempre numa cópia, e o arquivo só é substituído depois de conferido.
   Por enquanto só existe o teste: o arquivo escolhido é copiado com os links para uma pasta de teste e a troca acontece lá. */
const LT = { rodando: false, teste: null };   // teste: resposta do Mac { nome, pasta, linhas, copiados, sem } ou { erro }
const ltMac = () => isMacApp() && !!window.TempoMacLinks;
const ltPost = (msg) => { try { window.webkit.messageHandlers.tempo.postMessage({ type: 'links', ...msg }); return true; } catch (e) { return false; } };
const LT_FIM = { trocado: ['c-green', 'trocado'], esperar: ['c-gray', 'espera'], pulou: ['c-yellow', 'pulou'], erro: ['c-red', 'não trocou'] };
const LT_SEM = { grande: 'acima de 500 MB', nuvem: 'só na nuvem', sumiu: 'link quebrado', fora: 'HD desligado', pasta: 'pasta sem lista de quadros', erro: 'não copiou', conflito: 'mudou dos dois lados' };
function ltLinhaHTML(x) {
  const [cor, nome] = LT_FIM[x.fim] || LT_FIM.erro;
  return `<div class="row between" style="gap:12px;align-items:flex-start"><span style="min-width:0;overflow-wrap:anywhere">${esc(x.nome)}<br><span class="muted">${x.fim === 'trocado' ? `${x.n} link${x.n === 1 ? '' : 's'}` : esc(x.motivo || '')}</span></span><span class="tag ${cor}">${nome}</span></div>`;
}
function ltTesteHTML(t) {
  if (LT.rodando) return '<div class="muted">Testando. O programa abre escondido; um arquivo pesado pode levar alguns minutos.</div>';
  if (!t) return '';
  if (t.erro) return `<div class="row"><span class="tag c-red">não testei</span><span class="muted">${esc(t.erro)}</span></div>`;
  const l = t.linhas || [], sem = t.sem || [];
  return `<div><b>Teste: ${esc(t.nome)}</b> <span class="muted">· ${t.copiados} link${t.copiados === 1 ? '' : 's'} copiado${t.copiados === 1 ? '' : 's'}</span></div>
    ${l.map(ltLinhaHTML).join('') || '<div class="muted">Esse arquivo não tem link de fora para trocar.</div>'}
    ${sem.length ? `<div class="muted">Sem cópia: ${sem.slice(0, 8).map(x => `${esc(x.nome)} (${LT_SEM[x.estado] || esc(x.estado)})`).join(', ')}${sem.length > 8 ? ` e mais ${sem.length - 8}` : ''}.</div>` : ''}`;
}
function ltPainelHTML() {
  return `<div class="panel" id="lt-painel"><div class="panel-h"><h3>Troca de links</h3><span class="small muted">app do Mac</span></div><div class="panel-b stack small">
    <div class="muted">Troca, dentro do Photoshop, Illustrator e After, o link do original pela cópia que está na _links. A troca automática ainda está desligada. O teste copia o arquivo e os links para uma pasta à parte e troca lá; o arquivo escolhido não muda.</div>
    ${ltTesteHTML(LT.teste)}
    <div class="row" style="gap:8px;flex-wrap:wrap">${ltMac() ? `<button class="btn sm" data-act="lt-testar" ${LT.rodando ? 'disabled' : ''} data-tip="Escolha um arquivo; o programa dele precisa estar fechado">Testar numa cópia</button>` : '<span class="faint">Precisa do app do Mac atualizado.</span>'}${LT.teste?.pasta && !LT.rodando ? '<button class="btn sm" data-act="lt-mostrar" data-tip="Mostrar a pasta de teste no Finder">Ver no Finder</button>' : ''}</div>
  </div></div>`;
}
function ltPinta() { const p = document.getElementById('lt-painel'); if (p) p.outerHTML = ltPainelHTML(); }
ACTIONS['lt-testar'] = () => { if (!LT.rodando) ltPost({ acao: 'testar' }); };
ACTIONS['lt-mostrar'] = () => { if (LT.teste?.pasta) ltPost({ acao: 'mostrar', path: LT.teste.pasta }); };
if (window.TempoBridge) {
  window.TempoBridge.linksTestando = () => { LT.rodando = true; ltPinta(); };
  window.TempoBridge.linksTestado = (r) => { LT.rodando = false; LT.teste = r || { erro: 'O Mac não respondeu.' }; ltPinta(); };
}
