# Tempo — ajustes pedidos

## DIRETRIZ PERMANENTE — mesma linguagem visual no app todo (pedido do Tulio, 30/11/2026)
- **Sempre reaproveitar os componentes e padrões que já existem no app; nunca criar um jeito novo de fazer a mesma coisa.** Botões = pílula (`.btn`, `.seg`); setas/chevron de abrir e fechar = dentro de círculo (`.btn.icon`); itens com cor (projeto, cliente, tipo, pausa) = pílula colorida com o nome dentro (`.act-chip`, com `.act-sig` para o cliente), nunca "bolinha + nome"; cada categoria mantém sempre a mesma cor; tudo alinhado com os blocos de cima e de baixo; dica (hover) em botões e números soltos.
- **Alinhamento visual (30/11/2026):** elementos lado a lado têm a mesma altura (ex.: botão redondo ao lado de um grupo de pílulas = mesma altura do grupo), a mesma linha de base e as bordas alinhadas com os blocos de cima e de baixo. Conferir isso em toda tela nova ou alterada, antes de publicar.
- **Quando a regra deixar algo estranho:** avisar o Tulio e mostrar as opções (imagem ou desenho) antes de publicar; não decidir sozinho.
- Antes de desenhar uma tela ou peça nova, procurar no app onde isso já existe e copiar o padrão. Sem gambiarras: se faltar um componente, criar um só e usar nos outros lugares também.
- **Passagem de chat (obrigatório):** ao abrir um chat novo, a primeira resposta avisa o Tulio desta diretriz; ao encerrar/gerar o texto para colar no próximo chat, incluí-la e pedir ao Tulio que repita o aviso nos chats seguintes.

## Preferência de linguagem regional (pedido de Tulio, 03/12/2026)
- Ao se referir ao Rafa, usar “de Rafa”; não usar “do Rafa”. O nome da seção no app é **Calendário Rafa**.

## Regras permanentes (pedido do Tulio, 24/11/2026)
- **Dica ao passar o mouse em todo botão:** botão novo ou alterado precisa de dica (hover) dizendo o que faz, principalmente os só com ícone; só dispensa se for muito óbvio (ex.: "Salvar" com texto).
- **Também vale para informação solta** (um número, uma data, uma hora sem rótulo — ex.: hora/data de entrega da tarefa): ao passar o mouse, a dica diz do que se trata.
- **Varredura geral:** parte automática feita na V2.06.133 (todo `title` e o aria-label de botões só com ícone, datas e horas viram dica). PENDENTE: escrever à mão a dica das informações soltas (números de horas, %, datas) tela por tela — feitas até agora: data e hora de entrega das tarefas.


## Situação na versão 2 (16/10/2026)
- Feitos: 1, 2, 3, 4, 6, 7, 8.
- Item 5: feito no que o navegador permite (computador suspenso + Chrome/Edge com detecção de ociosidade, sugestões Aceitar/Encerrar/Ignorar, ponte `window.TempoBridge.reportIdle`). App em uso (WhatsApp) e ociosidade em qualquer navegador → app de Mac.
- Item 3: decidido por padrão (pode mudar): BV sobre A+B; imposto sobre A+B+C, por fora, com opção "calcular por dentro".

## Rodada 1 (16/10/2026, após a versão 1)

1. **Campos de seleção com busca** — ao clicar em Status, Pagamento etc., abrir um dropdown que permite buscar, selecionar na lista e criar uma opção nova ali mesmo.
2. **Reordenar colunas arrastando** — segurar o cabeçalho de uma coluna e soltar entre outras duas (com indicador de onde vai cair). Hoje só pelo menu "Colunas" com setas, e só em Projetos. Vale para todas as tabelas; ordem fica salva por tabela.
3. **Calculadora de orçamento: encargos e custos extras** — ✅ feito (nota fiscal 9% ligada, BV desligado 10%, custos extras desligados; resumo A/B/C/D/Total).
   - **Nota fiscal** (marcado por padrão) + campo **Imposto %** (padrão 9%). Desmarcado: campo bloqueado e não entra no cálculo.
   - **BV** (desmarcado por padrão) + campo **Comissão %** (padrão 10%). Desmarcado: campo bloqueado e não entra no cálculo. BV = comissão de agência (uso em Recife).
   - **Terceirizado / custo extra** (desmarcado por padrão). Marcado: lista de itens com nome + valor, botões + / −, e total.
     Ex.: Locutor R$ 5.000 · Animador R$ 2.000 · Programa 3D R$ 2.000 → Total R$ 9.000
   - Resumo final, com % e valor de cada linha:
     - A) Subtotal do trabalho (o que já foi calculado: horas × valor-hora + contingência + margem)
     - B) Custos extras
     - C) BV
     - D) Imposto
     - Total

4. **Cores das etiquetas (status, tipos, agências, clientes)**
   - Hoje cada cor tem par claro (fundo) + escuro (texto), mas o seletor mostra o tom escuro. Inverter: o seletor mostra o tom **claro** e o escuro é derivado dele.
   - Nos gráficos (barras dos relatórios, linha do tempo do dia, etc.) usar o tom **claro**, não o escuro.
   - Seletor de cor livre (escolher qualquer cor), além das predefinidas.
   - Paleta = predefinidas (fixas, nunca saem) + personalizadas (criadas ao escolher uma cor nova).
   - Cor personalizada continua na paleta enquanto algum item usar; quando nenhum item usar mais, ela some sozinha. Predefinidas nunca somem.

5. **Detecção de inatividade com sugestões de pausa**
   - Com a sessão rodando, detectar quando mouse/teclado ficam parados por X min (padrão 5 min, configurável) e, opcionalmente, quando outro app (ex.: WhatsApp) está em primeiro plano.
   - Não pausar sozinho: ir acumulando sugestões, ex.: "Você ficou parado 30 min e voltou às 10h30".
   - Lista de sugestões com **Aceitar** / **Ignorar** (e aceitar todas). Aceitar insere a pausa na sessão ativa (divide o intervalo), com registro no histórico de correções.
   - Hoje existe só uma parte: detecta app suspenso/aba fechada (limite 15 min) e mostra um aviso único por vez.
   - Limite técnico: navegador não vê o mouse/teclado fora da própria aba. Caminhos:
     a) Idle Detection API do Chrome/Edge no Mac (com permissão) — só ociosidade geral, não funciona no Safari nem no iPhone;
     b) pequeno app auxiliar no Mac (ex.: dentro do Utilitário do Tulão, pywebview) que lê o tempo ocioso do sistema e o app em primeiro plano e envia para o Tempo — cobre tudo, inclusive WhatsApp;
     c) Tempo como app de Mac (empacotado) com essa leitura embutida.

6. **Largura das colunas arrastando** — segurar a linha vertical entre colunas e arrastar para esquerda/direita (todas as tabelas; largura fica salva por tabela).
7. **Edição direto na tabela** (estilo Notion)
   - Texto: clicar e reescrever na própria célula.
   - Data: clicar abre um calendário para escolher a nova data (prazo continua pedindo motivo e guardando histórico).
   - Valor: digitar só números e formatar sempre como R$ x.xxx,xx (ponto no milhar/milhão/bilhão, vírgula nos centavos).
   - Status/pagamento: usar o dropdown com busca do item 1.
8. **Etiqueta do cliente com sigla da agência** — ✅ feito (sigla editável no cadastro da agência; etiqueta `[BR][ABA]` nas tabelas)
   - Coluna/campo **Agência**: continua `[BRENDA]` (nome completo, cor da agência).
   - Coluna/campo **Cliente**: `[BR][ABA]`.
   - Primeiro bloco do cliente: sigla da agência com a cor da agência. Sigla editável no cadastro; padrão = 2 primeiras letras. Se chocar com outra agência, troca a 2ª letra pela próxima letra do nome (ex.: BRENDA = BR, BRASILB = BA) até ficar única.
   - Segundo bloco: nome do cliente com a cor do cliente.
   - Cor do cliente escolhível no cadastro (já existe o campo; passa a aparecer na etiqueta). Padrão: variação da cor da agência quando o cliente for criado dentro da agência.
   - Cliente direto (sem agência): só o bloco do cliente.

## Ideias para o futuro (lembrar o Tulio ao planejar próximas etapas)
- **Desempenho (adiado em 30/11/2026, pedido do Tulio):** continuar deixando o app mais leve, sem mudar nada que atrapalhe o uso. Próximas telas mais pesadas (teste com processador 4x mais lento): Planejamento/Calendário (~100 ms para montar, a maior parte no cálculo da fila de tarefas), Projetos e Produtividade. Medir uma a uma e só mexer no que der ganho sem alterar o resultado.
- F1. **Fee mensal** — valor fixo recebido por mês de um cliente, cobrindo vários projetos ao mesmo tempo. Conta diferente no balanço do mês (como distribuir entre projetos / R$ por hora ainda a definir pelo Tulio).
- F2. **Gastos fixos** — programas, Dropbox, hospedagem etc. (entram no balanço mensal e no cálculo de rentabilidade).
- F3. **To-do list** do dia / da semana / geral, gerada a partir de tarefas, prazos e pendências.
- F4. **Painel lateral na tela inicial + aba "Avisos"**
  - Na lateral da tela inicial (Time Sheet): avisos pendentes (pausas sugeridas, lembretes, alertas, sugestões do Gmail/app de Mac) e a to-do list (F3).
  - Nova aba **Avisos**: histórico permanente de todos os avisos, com o que foi **aceito**, **ignorado/declinado** ou **encerrado**, data/hora da decisão e a que sessão/projeto se refere. Nunca apaga.
  - Implicação técnica: guardar cada aviso como registro próprio (tabela `tempo_notices`), em vez de só dentro da sessão como hoje.

## Sugestões — Avisos (a validar)
- A1. Ordenados por data (pedido do Tulio) + agrupados por dia ("Hoje", "Ontem", "Esta semana").
- A2. Filtros por tipo (pausa, lembrete, prazo, cobrança, Gmail), por decisão (aceito/ignorado/pendente) e por projeto; busca.
- A3. Adiar ("me lembre em 1 h / amanhã") além de aceitar/ignorar.
- A4. Desfazer uma decisão a partir do histórico (ex.: remover uma pausa aceita por engano).
- A5. Contador de pendentes no menu lateral e no ícone do app.

## Sugestões — Orçamentos (a validar)
- O1. Proposta em PDF com a identidade do Tulio, gerada da calculadora (escopo, etapas, prazo, rodadas, condições de pagamento, validade).
- O2. Versões do orçamento (v1, v2, v3 da negociação) com histórico de valores.
- O3. Modelos/pacotes reutilizáveis (ex.: "Vinheta 30s", "KV + desdobramentos") com horas e preço base.
- O4. Preço sugerido pelo histórico: projetos parecidos (mesmo tipo/cliente) levaram X h e saíram por R$ Y.
- O5. Alerta de preço abaixo do R$/hora mínimo; taxa de urgência para prazo curto (+%).
- O6. Valor líquido sempre visível: quanto sobra depois de BV, imposto e terceirizados.
- O7. Condições de pagamento (50/50, 3x, entrada + entrega) → ao converter, já cria as parcelas previstas no financeiro.
- O8. Funil: taxa de aprovação por agência/cliente/tipo, tempo médio de resposta, lembrete automático de follow-up.

## Sugestões — Financeiro e relatórios (a validar)
- R1. Contas a receber por parcela, com vencimento → calendário + status "Atrasado" automático.
- R2. Contas a pagar: terceirizados (ex.: "Pagar André R$ 1.500", que hoje está na observação do Notion) + gastos fixos (F2).
- R3. Fluxo de caixa mensal: recebido, previsto, saídas → saldo do mês e dos próximos 3 meses.
- R4. Bruto × líquido: descontando imposto, BV e terceiros → lucro real e R$/hora líquido.
- R5. Impostos: provisão mensal (% configurável sobre o faturado) e faturamento acumulado de 12 meses com alerta de limite (MEI/Simples, limite configurável).
- R6. Concentração de receita: % do faturamento por agência/cliente (risco de depender de um só).
- R7. Prazo médio de recebimento por agência (quem paga rápido / quem atrasa).
- R8. Meta mensal de faturamento com barra de progresso; comparativo mês a mês e ano a ano.
- R9. Fechamento do mês em PDF (horas, faturado, recebido, a receber, despesas, lucro).

## Futuro — vida financeira pessoal (pedido do Tulio, 17/10/2026)
- Contexto: a empresa é basicamente ele; gastos da empresa são poucos (Dropbox, imposto, Adobe, Cinema 4D, etc.). F2 fica simples: lista de assinaturas/gastos fixos.
- Evoluir depois para organizar a vida financeira dele, incluindo gastos do cartão de crédito.
- Caminho proposto:
  1. Importar fatura do cartão e extrato da conta (OFX/CSV do banco; PDF da fatura como alternativa) com categorização automática e regras ("ADOBE → Programas").
     - Incluir **Pix enviados e recebidos** (vêm no extrato da conta). Pix recebido de cliente/agência → sugerir vincular ao pagamento do projeto (dá baixa no "a receber"). Pix enviado a terceirizado → vincular à conta a pagar. Regras por nome/CPF/CNPJ de quem enviou ou recebeu.
  2. Separar Empresa × Pessoal (PJ/PF), com "retirada" da empresa para o pessoal.
  3. Visão do mês: entrou, saiu por categoria, parcelas futuras do cartão, assinaturas.
  4. Mais adiante, se quiser: sincronização automática via Open Finance (serviço agregador terceirizado; avaliar custo e segurança).

## Futuro — controle de reembolsos do plano de saúde (pedido do Tulio, 17/10/2026)
- Contexto: terapias do filho pagas pelo Tulio e reembolsadas (total ou parcialmente) pelo plano. Hoje registrado no Notion. Volume grande (~R$ 20 mil/mês entre saída e entrada) distorce o balanço: parece que ganha e gasta mais do que de fato.
- Tabela própria **Reembolsos**, fora do balanço de receitas e despesas. No balanço entra só o **custo líquido** (pago − reembolsado) e o valor **"a receber do plano"**.
- Cada atendimento/pagamento: data, profissional/clínica, terapia, valor pago, recibo/NF (anexo), data da solicitação, protocolo, status, valor reembolsado, data do crédito, motivo da negativa, observações.
- Status: A solicitar → Solicitado → Em análise → Reembolsado / Parcial / Negado → Em recurso → (nova tentativa) …; cada tentativa fica no histórico, nunca apaga.
- Painel: pago no mês, já reembolsado, aguardando o plano, negados para recorrer, custo líquido do mês/ano; alerta de prazo para solicitar e de solicitações paradas há X dias.
- Ligação com o extrato: Pix/cartão para a clínica → sugerir lançar o atendimento; crédito do plano → sugerir vincular às solicitações (dá baixa).
- Importar a base atual do Notion (pedir CSV de exemplo).
- O Tulio já organiza bem reembolsos e **custos fixos pessoais** no Notion; vai explicar o modelo dele quando formos implementar. Custos fixos pessoais também entram como funcionalidade (junto da vida financeira pessoal). Não desenhar sem ouvir ele antes.

## Proposta de relatórios a partir do CSV real do Notion (17/10/2026)
Achados no CSV (67 projetos, 12 subitens): R$ 335.100 recebidos em 53 projetos pagos; ticket médio ~R$ 6,3 mil (mediana R$ 6 mil); BRENDA = 63% do recebido e 41 dos 67 projetos; R$ 42.900 em aberto (LEAN 19,7 mil, TRAMPOLIM 8 mil, BAQUESOLTO 6,5 mil, Satyros 5,7 mil, TALL PIET 3 mil); 7 cancelados; descontos e custos de terceiros só aparecem em "Observação"; 39 sem prazo; sem datas de pagamento estruturadas, sem horas, sem cliente final separado, sem tipo de trabalho.
- RP1. Concentração de receita por agência e por cliente final (EDS, HB, ABA… dentro da BRENDA).
- RP2. A receber com "idade" (há quantos dias está em aberto) e quem costuma atrasar.
- RP3. Dinheiro que ficou na mesa: cancelados + descontos (valor original × final, com motivo: atraso, viagem, renegociação).
- RP4. Lucro real por projeto: recebido − terceiros (André, locução, design) − imposto − BV.
- RP5. Ticket médio e R$/hora por tipo de trabalho (KV, Marca, Vídeo, 3D, Desdobramentos).
- RP6. Faturamento por mês/ano pela data real do pagamento (sazonalidade e comparação 2024 × 2025).
- RP7. Previsão: a receber + propostas em aberto × taxa de aprovação.
- Importação inteligente (cards Aceitar/Editar/Ignorar): cliente pelo prefixo do nome ("EDS - …", "HB // …"); datas de pagamento na observação ("pago em Junho", "Pago 24/10/2024"); "Era 9.000" → valor original; "Pagar André R$ 1.500" → custo de terceiro; "Pgt em 2x" → parcelas; "LIQUIDO 15.000" → valor líquido; tipo de trabalho por palavra-chave do nome.

## Decisão de plataforma (16/10/2026)
- Tempo como **app de Mac** que usa o **site como base** (mesmo código, mesmo banco). No iPhone, o mesmo site instalado na Tela de Início (PWA).
- Arquitetura proposta: site na Vercel + banco → app de Mac = "casca" nativa que abre o site e adiciona recursos do sistema (ociosidade, app em primeiro plano, barra de menus, atalhos, notificações). Atualizou o site, atualizou o Mac e o iPhone juntos.
- Casca a decidir: Tauri (leve, recomendado) ou pywebview (já usado no Utilitário do Tulão).

## Sugestões — aprovadas para entrar junto com o app de Mac
### Só no app de Mac
- S1. Cronômetro na barra de menus (projeto atual + iniciar/pausar/trocar).
- S2. Atalho global de teclado para iniciar/pausar/trocar de tarefa.
- S3. Detectar arquivo aberto (After Effects, Illustrator, Cinema 4D, Blender…) e sugerir o projeto pelo nome do arquivo.
- S4. Tipo de trabalho pelo app em uso (After Effects → Motion, Illustrator → Ilustração, Cinema 4D/Blender → 3D, Zoom/Meet → Reunião).
- S5. Detectar reunião (Zoom/Meet/Teams) e sugerir sessão "Reunião".
- S6. Abrir ao ligar o Mac e perguntar se quer iniciar o registro.
- S7. Notificações nativas com botões (Encerrar / Continuar / Pausar).
### Time Sheet inteligente
- S8. Lacunas do dia: "entre 14h e 14h40 não há registro — lançar?".
- S9. Resumo ao encerrar o dia (total, projetos, lacunas, sessões sem tipo).
- S10. Trocar de tarefa sem parar (divide a sessão em duas).
- S11. Ao registrar tempo em projeto já "Enviado", perguntar se é rodada de revisão.
- S12. Meta de horas por dia/semana.
### Alertas de projeto e dinheiro
- S13. Projeto chegou a 80% / 100% das horas estimadas.
- S14. R$/hora do projeto caiu abaixo de um mínimo definido.
- S15. Cobrança: concluído há X dias e não pago → aviso + texto de cobrança pronto para copiar.
- S16. Previsão de recebimentos por mês.
### iPhone e integrações
- S17. Atalhos da Siri / app Atalhos: "Iniciar Tempo no projeto X" via link.
- S18. Google Agenda: reuniões viram sugestões de apontamento.
- S19. Relatório de horas por cliente/agência para enviar (PDF).

### Dúvidas a confirmar antes de implementar o item 3
- [x] DECIDIDO (17/10/2026): BV sobre A+B; imposto sobre A+B+C. Cálculo "por dentro", como nota fiscal: total = líquido ÷ (1 − %).

---

## Versão 2.01 — status

### Feito nesta versão
- **Avisos** (`src/notices.js`): tabela única `tempo_notices` para sugestões de pausa, prazos, cobranças, orçamentos com validade próxima e lembretes exibidos. Cada aviso fica registrado para sempre com decisão (aceito, ignorado, adiado) e data; aba **Avisos** com filtros (Pendentes, Adiados, Aceitos, Ignorados, Todos) agrupada por dia.
- Sugestões de pausa migradas para avisos (Aceitar, Ignorar, Aceitar todas); ao encerrar a sessão, as pausas não aceitas viram "ignoradas" no histórico.
- Varredura automática (ao abrir e a cada 5 min): prazo vencido ou em até 2 dias, cobrança atrasada, orçamento que vence em até 3 dias.
- Adiar 1 dia (volta a aparecer automaticamente).
- **To-do** manual com painel lateral na tela inicial (Time Sheet), marcar como feito e remover.
- Painel lateral com avisos pendentes na tela inicial.
- Coluna `tempo_notices` adicionada a `db/schema.sql` (RLS aplicada na lista de tabelas).
- Versão exibida no rodapé da barra lateral (v2.01).

### Ainda não feito (fica para 2.02)
- S8 lacunas, S9 resumo do dia, S10 trocar de tarefa sem parar, S11 revisão ao enviar, S12 metas, S17 link de início.
- Financeiro: parcelas a receber (R1), contas a pagar com terceiros (R2), fluxo de caixa (R3), bruto × líquido (R4), valor original/desconto, tipo principal, gastos fixos (F2).
- Relatórios e orçamentos: RP1–RP7, O2–O8, R5–R8.
- Importação do Notion mais inteligente (cliente pelo prefixo, datas de pagamento na observação, "Era X" como valor original, terceiros, LIQUIDO, tipo por palavra-chave) — tudo como sugestão a aprovar.
- Decisões: base do BV/imposto e "por dentro" já decididas (ver item 3). Pendentes: modelo de reembolso do plano de saúde e de custos fixos pessoais (o Tulio explica a partir do Notion); desenho detalhado do to-do.
- Login e sincronização com Supabase (o schema existe, a ligação não).

### Adicionado na 2.01 (depois da primeira entrega)
- **Reembolsos** (tela própria, separada dos custos fixos): uma tabela por mês com Despesa, Anotação, Data, Pagamento, Reembolso, Requerimento e Valor. No dia 1 de cada mês a tabela nova é criada sozinha, copiando as linhas do mês anterior com Pagamento "a Pagar", Reembolso "a Pagar", Requerimento "a Fazer" e data no dia 10. Botão "Novo mês" para criar na hora.
- Totais do mês: pago por você, já reembolsado, saldo líquido (custo real) e ainda a reembolsar.
- Importação do CSV do Notion (mês pela coluna Data; linhas sem data seguem o mês anterior). Os dados não ficam no código: são importados dentro do app.
- Pendente: levar o saldo líquido de reembolsos para o balanço mensal do Financeiro (2.02) e persistir no Supabase.

### Banco online e login (2.01)
- Login por e-mail e senha (Supabase Auth). Sem sessão, aparece a tela de entrar. "Sair" fica no rodapé da barra lateral.
- Dados gravados no Supabase (tabelas tempo_*, com RLS por usuário). Gravações são enfileiradas na ordem em que acontecem, para respeitar as chaves estrangeiras.
- Sem login (ou sem a biblioteca do Supabase), o app continua em modo memória com dados fictícios.
- Chave pública em src/config.js. Nunca colocar a service_role no repositório.
- Campos sem coluna no banco aparecem no console como aviso; tabela tempo_reminders guarda o conteúdo em jsonb.
- Pendente: migração completa do Notion (Terapias e Freelas) e teste real com a conta no navegador.

## Terapias — notas fiscais, comprovantes e reembolso (pedido do Tulio, 17/10/2026)
Adendo ao item de reembolsos acima. Tudo que o app lê ou sugere vai para a fila de avisos; nada muda a tabela sem confirmação, exceto onde indicado.

### Upload de nota fiscal
- Área para subir o PDF da nota fiscal. O app lê o **valor** e identifica a **terapeuta** (pelo CNPJ ou pelo nome no documento).
- Se identificar: preenche a linha daquela terapeuta no mês de referência com o valor. O valor pode ser editado depois.
- Se não identificar: aviso pedindo para você informar quem é a terapeuta. Na primeira vez, você escolhe; depois, o app reconhece aquele CNPJ ou nome como a terapia X ou Y e não pergunta de novo.
- O PDF fica anexado à linha da terapia no mês.

### Mês de referência (janela de datas)
- Notas enviadas de **20 do mês anterior até 19 do mês atual** entram no **mês atual**.
  - Exemplo: nota enviada entre 20/09 e 19/10 → Outubro. Nota enviada a partir de 20/10 → Novembro.
- Confirmado pelo Tulio: o mês do nome do arquivo é o mês da **janela** (o mês que será pago), não o mês em que a nota foi enviada.

### Arquivo no iCloud
- Pasta: `iCloud/Terapias/Ano_Mes` (ex.: `Terapias/2026_11`).
- Nota fiscal renomeada para `NotaFiscal_Ano_Mes_NomeDaTerapeuta.pdf`.
- Comprovante de pagamento renomeado para `Comprovante_Ano_Mes_NomeDaTerapeuta.png`, salvo na mesma pasta do mês. Ao subir o comprovante, a linha vai para **Pagamento: Pago**.
- Decidido: o app de Mac faz a gravação na pasta do iCloud. A versão web não grava em pasta do iCloud, então sem o Mac o salvamento seria manual.

### Leitura de documentos (OCR)
- Nem todas as notas são texto: algumas vêm como imagem ou PDF escaneado. Os comprovantes de pagamento vêm sempre como PNG.
- Por isso a leitura precisa de OCR como caminho padrão, com texto nativo do PDF como atalho quando existir.
- Sugestão: no app de Mac, usar o reconhecimento de texto nativo do macOS (Vision), que roda localmente e não envia documentos para fora. Decisão a confirmar.
- Campos a extrair: valor, CNPJ, nome da terapeuta, data de emissão e, no comprovante, data do pagamento e valor pago.
- Se a leitura tiver baixa confiança, o app não preenche sozinho: cria aviso para você confirmar.

### Requerimento
- Continua manual. O app não preenche "Requerimento" sozinho.

### Reembolso (futuro, com Open Finance)
- O app identifica os pagamentos do plano (ex.: Aloma 2000, Raquel 3000, Patrícia 1000) e sugere como o reembolso foi feito, inclusive combinações (Aloma + Raquel = 5000; Patrícia = 1000; ou Raquel 3000 + Aloma e Patrícia somadas).
- Se houver uma combinação óbvia, marca automaticamente.
- Se não for óbvia, cria aviso perguntando qual foi feita, para você confirmar.
- Exemplos de valores são apenas referência.
- Depende do Open Finance, que ainda será projetado.

### Ordem sugerida (quando formos implementar)
1. Cadastro de terapeutas com CNPJ e nomes alternativos (aprendidos com a confirmação).
2. Leitura de PDF e PNG: texto nativo quando houver, OCR (Vision, no Mac) quando não houver; extração de valor, CNPJ e nome.
3. Avisos de "não identificado" e confirmação.
4. Renomear e salvar na pasta do mês no iCloud (app de Mac).
5. Comprovante → status Pago.
6. Sugestão de reembolso via Open Finance.

### Exemplos reais recebidos (17/10/2026) — para testar a leitura
- Identificação pelo conteúdo do documento, nunca pelo nome do arquivo (o arquivo enviado se chamava "Homero_Nota" mas a nota é da Raquel).
- Nota fiscal de Raquel Barreto Gama de Oliveira (psicopedagoga), NFS-e nº 77, emitida em 31/08/2026, R$ 2.250,00, veio como foto de impresso (precisa de OCR). Mês de referência: Setembro (janela 20/08–19/09).
- Pix de R$ 1.250,00 em 14/09/2026 para Homero Pedrosa Almeida, da equipe Funcional. Não se relaciona com a nota de Raquel: é outra terapia, com outro fornecedor.
- Próximo passo: receber uma nota e um comprovante do mesmo mês, da mesma terapeuta, para testar a correspondência completa.
- Par de teste (mesmo mês): nota nº 77 da Raquel (R$ 2.250,00, emitida 31/08) e Pix de 14/09/2026 de R$ 2.250,00 para Raquel Barreto Gama de Oliveira. Resultado esperado: valor exato e nome do emitente igual ao destinatário do Pix, então a linha de Raquel em Setembro fica Pago. Nomes de arquivo esperados: NotaFiscal_2026_09_Raquel.pdf e Comprovante_2026_09_Raquel.png.

### Migração do Notion — TERAPIAS (feita em 17/10/2026)
- Importadas 149 linhas com data, de 2024-06 a 2026-10 (29 meses). Soma R$ 393.140,04, igual ao Notion menos as linhas excluídas abaixo.
- Excluídas: 7 linhas-modelo sem data (Homero (2), Claudiane (2), AT (2), Patrícia (2), Raquel (2), Aloma (2), Dentista (2)); a linha "Feito em 15.09" (só observação); "EXTRA HOMERO DE MARCO" (R$ 500, a própria nota pede para apagar quando pago); 3 linhas em branco.
- Pendente de confirmação: "Dentista (2)" (R$ 255, sem data) e "EXTRA HOMERO DE MARCO".
- Bug corrigido: a coluna `kind` de tempo_status_options não aceitava os status de reembolso (reimb_pay, reimb_refund, reimb_req). Corrigido no banco e no db/schema.sql. Os status foram criados na conta.
- Nomes mantidos como no Notion (ex.: "Patricia (1)"). Limpeza do sufixo "(n)" fica para depois.
- FREELAS ainda não migrado.

### Migração do Notion — FREELAS (feita em 17/10/2026)
- 67 projetos (agência, status, orçamento, prazo, observação) e 12 subtarefas viradas em tarefas dentro do projeto pai (NUVEM SHOP V01, V02 e V03).
- Valor Pago gravado como um pagamento por projeto, sem data (53 pagamentos, soma R$ 335.100, igual ao Notion). Valor Restante foi para "remaining_override".
- Conferido: 67 projetos, orçamento total R$ 83.300 (igual ao Notion). Um projeto sem agência (FILME SATYROS), que fica sem cliente.
- Suposição a validar: cada agência virou também um cliente de mesmo nome. Se a agência e o cliente final forem coisas diferentes, o ajuste é renomear ou separar depois.
- Mapeamento de status: Standby → "Stand by"; Não iniciada → "A fazer"; Pagamento "Nota Fiscal Emitida" → não tinha equivalente (nenhuma linha usava). Pagamento vazio em "NETFLIX BTS 2026 - AP 01" → "Não faturado" (confirmar).
- Pendente: "Cancelado" no campo de pagamento ficou sem status de pagamento (o app só tem o status do projeto "Cancelado").

## Bugs (reportados pelo Tulio, 17/10/2026)
- [x] Ao clicar em "Pago" para mudar o status, abre a janelinha mas a página rola até o fim (base). Corrigido: o foco do campo de busca do combo rolava a página; agora usa preventScroll. Provável foco/scroll em um elemento da base ao abrir o popover de status (combo). Investigar.

## Custos pessoais — modelo (Notion "DESPESAS", explicado pelo Tulio em 17/10/2026)
- Uma tabela por mês, como Reembolsos: Despesa (nome com emoji), Valor, Pagamento (Pago / a Pagar), Data, Anotação. Total do mês por soma.
- Sinal do Valor: positivo = saída (gasto); negativo = entrada (ex.: Salário, parte que outra pessoa paga do plano). Total do mês = soma (negativo = sobra).
- Exemplo set/2025 (total −R$ 8.950): Imposto Simples 1.370, Fenix 200, Michele 180, Plano de Saúde 2.300, Energia 260, Diarista 800, Escola + taxa 100, Claro (celular e net) 190, Cartão Nubank 7.900, Aluguel 3.500; entradas: Salário −23.400, Plano de Saúde Amanda −2.350.
- Freela pode aparecer sem valor (linha de lembrete do mês).
- Layout: entradas em cima (+), saídas embaixo (−), cada uma com subtotal. Resumo do mês: previsto, realizado e saldo.
- Sinal fixo: valor guardado positivo + tipo (entrada/saída); a tela mostra + ou − fixo.
- Repetir todo mês: copia o mês anterior, mantém a data, Pagamento volta para "Não pago" (saída) ou "Não recebido" (entrada). Valores editáveis por mês.
- Parcelas: "parcela X de Y", com fim. Status "Não teve" pula o mês sem apagar histórico.
- Coluna "Paga em" (data do pagamento/recebimento), para ligar ao Open Finance depois.
- Vencimento: quando passa do dia sem pagamento, entra como aviso de atrasado (sistema de avisos).
- Plano de Saúde: NÃO é reembolsado. Fica como saída comum, sem ligação com Reembolsos. Os reembolsos são só das terapias do filho (tela de Reembolsos).
- Pendente: categorias (opcional) e quais itens são da empresa.

## Categorias dos custos (confirmado pelo Tulio, 17/10/2026)
- Categoria principal: PESSOAL ou EMPRESA. Dentro de cada uma, subcategorias.
- PESSOAL
  - Moradia: Aluguel
  - Contas da casa: Energia, Claro (celular e net)
  - Casa e serviços: Diarista
  - Saúde: Plano de Saúde (não reembolsado; reembolsos são só das terapias do filho)
  - Educação: Escola + taxa
  - Cartão e dívidas: Cartão Nubank
  - Renda: Pró-labore fixo (entrada), Plano de Saúde Amanda (entrada)
- EMPRESA
  - Impostos: Imposto Simples
  - Contabilidade: Fenix (contador)
  - Assinaturas e programas: Dropbox, Adobe, Cinema 4D
  - Freelas (entrada): Freela (PEDRO, BOTICARIO/REBU, TAL PIET)
- Pró-labore: tratado como entrada pessoal fixa. Confirmar se a empresa também registra como saída.

## Próximos — avisos (pedido do Tulio, 17/10/2026)
- [ ] **Botão "Resolver" nos avisos**: leva até o item que causou o aviso (ex.: a conta ou o recebimento em Despesas, o projeto, a sessão). Não altera nada no aviso; ele só muda para "resolvido" quando o Tulio volta e clica em "Ok, visto".
- [ ] **Conta sem nome em Despesas**: a linha de 10/10/2026 aparece como "Conta vencida: sem nome". É uma linha vazia importada; apagar ou preencher. Também conferir se há outras linhas sem nome.

## Regra das pausas automáticas (definida pelo Tulio, 17/10/2026)
- Qualquer parada (tela bloqueada, mouse/teclado inativo, WhatsApp em primeiro plano) vira **sugestão de pausa** na lista de Avisos. Nada para o cronômetro sozinho.
- **Aceitar:** a pausa fica registrada na sessão e aparece como um intervalo vazio na linha do tempo.
- **Ignorar:** o tempo continua contando normalmente.
- O WhatsApp gera o aviso depois do fato ("WhatsApp: X min, pausar?"), não em tempo real.
- Mac: incluir detecção de tela bloqueada e de app em primeiro plano (WhatsApp) no monitor; o site já cria e registra a pausa aceita.

## Integração com e-mail (pedido do Tulio, 17/10/2026)
- E1. **Demanda por e-mail**: e-mail que chega num endereço/etiqueta dedicado vira projeto ou tarefa em rascunho (cliente e agência pelo remetente; assunto vira o nome; corpo vira notas). Nada é criado sem aprovação.
- E2. **Sugestão de orçamento**: e-mail com pedido de cotação ("quanto custaria…", "pode orçar…") vira um orçamento em rascunho na calculadora, com o cliente já preenchido.
- E3. **Lembrete de retorno**: orçamento enviado sem resposta há X dias gera aviso de follow-up com texto pronto para copiar.
- E4. **Confirmação de pagamento**: e-mail de comprovante ou aviso de recebimento sugere a baixa do pagamento do projeto.
- E5. **Notas fiscais e cobranças**: NF emitida por e-mail anexa o PDF ao projeto/terapia certa (ligação com o item de Terapias).
- E6. **Atualização de prazo**: cliente pede mudança de prazo por e-mail → aviso com a data proposta para o Tulio aceitar.
- E7. **Resumo diário**: e-mails não respondidos de clientes e agências listados no fim do dia, junto com o To-do.
- Cuidados: só ler as pastas/etiquetas escolhidas; nunca enviar e-mail sozinho; tudo que vier por e-mail passa pela fila de Avisos com Aceitar/Ignorar.
- Caminho técnico a avaliar: Gmail API (conector já disponível) com webhook ou leitura periódica.

## Padrão estético (pedido do Tulio, 17/10/2026)
- Controles compactos, sem poluição visual: dropdowns pequenos, nada gigante.
- Nomes de meses com inicial maiúscula (ex.: "Outubro de 2026").
- Tabelas no mesmo padrão da lista de Projetos: ícone no cabeçalho, nome em negrito, etiquetas coloridas.
- Esse padrão vale para tudo que for feito daqui para frente.

## To-do (próximos)
- Aviso na hora do prazo: to-do com horário gera aviso na lista de Avisos quando chega a hora (hoje só fica vermelho depois de vencido).
- Duração no to-do: "reunião de 1h às 14h" preenche início e fim.
- Vínculo com cliente ou projeto: se o texto citar um cliente ou projeto conhecido, o to-do fica ligado a ele.

## Financeiro automático — Organizze + Nubank (decidido pelo Tulio, 18/10/2026)
- Fonte: API REST v2 do Organizze (Basic auth com e-mail + chave de API; conta paga ativa). Conexões Open Finance do Organizze trazem contas e cartões da Nubank (PF e PJ a confirmar).
- Quando consultar: (1) ao abrir o app; (2) a cada 2h; (3) botão "Atualizar" na tela de Financeiro.
- Chave de API fica só no servidor (variável de ambiente), nunca no navegador.
- Os lançamentos novos entram direto na tela de Financeiro, marcados como "novos" até o Tulio revisar (sem passar pela lista de Avisos). Categoria pode ser ajustada depois.
- Pendências: (a) Tulio gera a chave de API no Organizze e confirma se PF e PJ da Nubank conectam; (b) limite de requisições e frequência de sincronização do Organizze não confirmados; (c) a consulta de 2h depende do plano do Vercel (cron de hora em hora/2h pode exigir o plano Pro) ou de uma tarefa agendada do Claude.

## Fixos e conciliação automática (anotado 2026-10-18)
- Tela de Fixos: nome, categoria, valor esperado, dia de vencimento.
- Regras de vínculo: nome do favorecido/estabelecimento → fixo. Criada ao aprovar ou vincular manualmente; não pergunta de novo depois.
- Casamento por frequência + valor parecido: mesmo valor (ex.: 3900 todo mês) ou aproximado (tolerância de arredondamento, ex.: 1900 vs 1923,29 ISAAC). Sugere a conexão na primeira vez; depois do casamento, não pergunta mais.
- Se já marcado como pago manualmente: atualiza o valor pelo documento (fatura/boleto), guarda o histórico da diferença.
- Se não marcado: marca como pago com a data e o valor do documento.
- Documentos com validade (plano de saúde, seguro, assinatura): ler Gmail e atualizar vigência/próximo vencimento.
- Ambiguidade (dois fixos com valor parecido): prioriza o nome do favorecido; pergunta só se ainda empatar.

## Valores herdados de mês anterior (anotado 2026-10-18)
- Ao virar o mês e duplicar um fixo/lançamento, o valor copiado aparece em cinza claro (placeholder).
- Ao clicar e editar, ou quando o app preencher com dado coletado (fatura/boleto/Gmail), o texto volta ao preto normal.

## Decisão atual (2026-10-18)
- Conciliação financeira via e-mail da Nubank por enquanto (OFX da Nu Empresas e da conta PF, PDF da fatura do cartão).
- Organizze fica para reavaliar depois de 14/11/2026 (lembrete agendado).

## Pendências consolidadas (anotado 2026-10-18)

### Financeiro PF (Conta, Investimentos, Cartão, Visão geral)
- Abas do Financeiro PF: Conta Corrente, Investimentos, Cartão e Visão geral (resumão, relatório e gráfico de gastos por categoria). Hoje existe só a lista única com filtro Tudo / Conta / Cartão.
- Investimentos: um card por caixinha do Nubank com saldo e entradas/saídas do mês. Caixinhas: Giro, Reserva, Especial (aviso do teto de R$ 10 mil) e Freelas. Caixinha nova criada no Nubank aparece sozinha.
- Movimentos de caixinha (RDB, Resgate, Aplicação, Caixinha, Rendimento) seguem como "Interna", fora dos totais.
- Cartão: ler o PDF da fatura mensal (precisa de biblioteca de PDF no servidor e de um PDF de exemplo para testar). Os itens entram como gastos no lugar do débito "Pagamento de fatura", que já fica fora das saídas (scope "cartao").
- Conta de cartão (final d660) já vai para PF; a regra está no servidor (api/gmail/sync.js).
- Confirmar transferências da conta PJ: "Tulio de Azevedo Melo Couceiro" (3 movimentos, R$ -46.791) e "BRENDA" (2 movimentos, R$ 40.396). Se for transferência para você ou entre empresas, marcar como interna.
- Categorias: padrão + criação livre. Ao definir a categoria de uma contraparte, vale para todos os lançamentos com esse nome. Falta sugerir categoria automaticamente.
- Mostrar "onde foi" também pelo vínculo automático com gastos (hoje o vínculo é manual, como o do Dentista).
- Fechar mês: decidir se trava edições no mês fechado.

### Sincronização automática do Gmail (a cada 2 horas, app fechado)
- Criar SYNC_SECRET (uma string longa e aleatória) e colocar no Vercel (variável de ambiente) e no GitHub (Settings > Secrets and variables > Actions).
- Ativar o workflow de agendamento: arquivo pronto em /tmp/claude-0/-home-claude/7ff19e21-23d4-5897-a91a-cb413343fd03/scratchpad/.github/workflows/sync-email.yml. Mover para repo-extra/.github/workflows/ depois que o segredo existir. O Vercel no plano gratuito só roda cron uma vez por dia, por isso o GitHub Actions.
- Testar ponta a ponta: conexão, leitura de OFX e recarga com o app fechado.

### Custos fixos e reembolsos
- Conciliação automática de fixos (regras por favorecido, casamento por valor com tolerância, validade pelo Gmail): ver seção "Fixos e conciliação automática".
- Reembolso da SulAmérica: hoje a data é marcada à mão ("Reembolsado em"). Falta sugerir o lote quando entrar um crédito da SulAmérica.
- Dentista: recorrência mensal (só outubro/2026 foi criado).
- Cliente REBU CONSULTORIA LTDA (CNPJ 38.540.017/0001-04, R$ 6.000 em 23/09): aguardando confirmação para cadastrar.
- Organizze: decidir depois de 14/11/2026 (lembrete agendado).

### Integração com e-mail
- Ver seção "Integração com e-mail" (E1 a E7). Próxima etapa depois do financeiro.

### Tipos de trabalho e preferências
- Verificar em uso: Arquivar / Mesclar / Apagar com destino / Arquivados (V2.01.55).
- Verificar visualmente: largura automática das colunas, editor de notas crescente, prévias de altura das linhas (geral e financeiro).

### Geral
- Rotacionar a chave secreta do Supabase (recomendado, não confirmado).
- Conferir o schema.sql contra o banco (tempo_bank_txns já tem category e scope "cartao"; tempo_integrations e tempo_reimb_rows.refunded_on também).

### Status em 2026-10-18 (V2.01.55)
- Feito: abas do Financeiro PF (Visão geral, Conta corrente, Cartão, Investimentos); separação conta × cartão; cartão em PF; cancelados fora do restante; linhas do financeiro mais finas, com preferência separada; tipos de trabalho com Mesclar / Arquivar / Apagar com destino; categorias por contraparte; lista completa de "Para onde foi o dinheiro".
- Bloqueado por você: SYNC_SECRET (Vercel e GitHub) e ativação do workflow; PDF de exemplo da fatura; decisão sobre travar o mês fechado; confirmação das transferências PJ→"Tulio de Azevedo Melo Couceiro" e "BRENDA"; confirmação do cliente REBU; chave do Supabase.
- Bloqueado pelo extrato: o OFX só diz "Resgate RDB", sem a caixinha. Para separar Giro, Reserva, Especial e Freelas, preciso que você informe de qual caixinha é cada movimento ou outra fonte de dados.
- Não iniciado: conciliação automática de fixos, sugestão de reembolso SulAmérica, recorrência do Dentista, integração de e-mail (E1–E7).

### V2.01.56 (2026-10-18)
- Feito: sugestão de vínculo de custo fixo (nome parecido, mês igual, valor dentro de R$ 5 ou 3%); ao vincular, o valor e a data do extrato passam para o custo fixo e ele vai para Pago. Sugestão de lote SulAmérica (crédito igual à soma de um mês pendente); ao confirmar, marca "Reembolsado em" com a data do crédito.
- Dentista: a recorrência mensal já existe (o mês novo copia o anterior); confirmar no próximo mês.
- Não iniciado, com decisões pendentes: integração de e-mail E1–E7 (qual endereço ou etiqueta ler, e se orçamento sugerido pode criar rascunho sem aprovação).
- V2.01.56 (ajuste): "Saídas do mês" mostra cada lançamento com data, descrição, valor, conta (PF/PJ, clicável para trocar), categoria e onde foi, com rolagem. Lançamento marcado como PJ entra no resumo do PJ mesmo estando no cartão PF (ex.: Dropbox). A barra cinza foi removida.
- Categorias por sugestão: regras por palavra-chave no nome (mercado/atacadão → Alimentação; bar → Lazer; restaurante/iFood → Alimentação; posto → Transporte; farmácia → Saúde; Amazon/Shopee → Compras; assinaturas → Assinaturas; energia/água/telefone → Casa). A sugestão aparece como "sugerido" e só vira categoria quando você confirma; a confirmação vale para o nome inteiro. Ajustar as regras conforme os nomes reais aparecerem.
- V2.01.57: vínculo de pagamentos de terapia (PF) com a linha de reembolso do mesmo mês: sugestão automática quando o valor bate com uma única linha; botão "Vincular…" para escolher terapia ou custo fixo manualmente. Ao vincular a terapia, a categoria vira Saúde. Coluna reimb_row_id adicionada em tempo_bank_txns.
- V2.01.58: categoria Burocracia (PJ por padrão; contador, cartório, junta, DAS, INSS, Receita). Ao escolher a categoria de um nome, dá para marcar PF ou PJ para todos os lançamentos desse nome. Pendente: gastos fixos (Gastos) ainda usam o prefixo PESSOAL/EMPRESA no campo categoria; confirmar se a escolha PF/PJ deve ir também para lá.
- V2.01.58 (ajuste): Gastos ganhou o botão "Filtrar" (escondido por padrão): busca por nome (sem acento), categoria, status e faixa de valor. Quando há filtro ativo, o painel continua aberto.
- V2.01.58 (ajuste 2): saídas do extrato mostram o meio (Crédito pela conta de cartão; Pix e Débito pelo texto do extrato; Outro no resto). Gastos ganhou o filtro "Meio", que usa o meio do lançamento vinculado a cada gasto; gasto sem vínculo aparece como "Sem vínculo".
- V2.01.59 (ajuste 3): saídas agrupadas por mês, recolhíveis (o mês selecionado abre; os outros começam fechados); caixa ajustada ao conteúdo; relatório ao lado com barras por categoria, por meio e top 10 de "onde foi" do mês selecionado.
- V2.01.59 (ajuste 4): Entradas e Saídas não contam mais reembolsos recebidos nem terapias pagas; saem em KPIs próprios. Bolinha verde para entradas e vermelha para saídas. Ao confirmar o lote de reembolso, o crédito fica com categoria "Reembolso".
- V2.01.59 (ajuste 5): Saídas do PF mostram PF e PJ (PJ mostra só PJ); busca e filtro escondidos na lista de Saídas (nome, categoria, meio, conta, valor); bolinhas de cor em PF/PJ e nas categorias; gráfico de rosca por categoria e por meio no relatório.
- V2.01.59 (ajuste 6): terapia reembolsável tem categoria própria ("Terapia"), separada de Saúde; no relatório aparece sempre no fim da lista de categorias, em cinza. Lançamentos já vinculados foram atualizados.
- V2.01.60 (ajuste 7): relatório com uma visualização por vez (abas Categoria, Meio, PF/PJ, Onde foi); rosca centralizada; legenda em chips claros com as cores das categorias.
- Ideias para os relatórios (a escolher): evolução mensal empilhada por categoria; comparação com o mês anterior (variação por categoria); média móvel de 3 meses; top 10 maiores gastos do mês; frequência (quantas vezes por semana/mês foi a cada lugar); gasto por dia da semana e por horário; parcelas futuras do cartão; assinaturas ativas e total anual; gastos sem categoria para revisar.
- Ideias de filtros: período (últimos 30/90 dias, ano); valor acima de X; só itens sem categoria; só PJ ou só PF; só cartão ou só Pix; por nome de estabelecimento; só reembolsáveis; só vinculados ou não vinculados a gasto.

## Limpeza do código das telas (revisão de 16/11/2026, deixado para depois pelo Tulio)
A revisão V2.03.15 cuidou de segurança e funcionamento (fila de gravação, sincronização, testes). A limpeza das telas ficou para depois:
- Telas com linhas muito longas e HTML montado dentro do JavaScript: separar em funções menores, uma por bloco da tela.
- Muitas funções e variáveis soltas que todo arquivo enxerga: agrupar por tela, para uma mudança não quebrar outra.
- A divisão de Finanças (view-finance-reports.js, finance-bank.js, finance-links.js) foi mecânica: falta reorganizar por assunto dentro dos arquivos.
- Fazer uma tela por vez, com testes antes de mexer. Começar pelo Time Sheet ou pelo Financeiro (os mais complexos).

## Pendências da revisão de 16/11/2026
- App do Mac: aplicar a correção da leitura de notas (o app marcava o arquivo como lido antes de o site receber; nova versão guarda a fila até o site confirmar) e gerar o app de novo.
- Supabase: ligar a proteção contra senha vazada (Authentication, no painel). Só o Tulio consegue.
- Banco: decidir se apaga as tabelas antigas (4 de backup de 17/10 e 25/10, 11 gpt_old_*).

## Juntar os dois apps do Mac num só (pedido do Tulio, 16/11/2026)
Hoje rodam dois apps, os dois abrindo o site:
- **App antigo (Swift, `~/Applications/Tempo.app`, código em `mac/` deste repositório)** — o principal. Programa e arquivo em uso (reportActivity), pausas por ociosidade e por sono (reportIdle), cronômetro na barra de menu, notificações, ⌃⌥T to-do rápido, atualização sozinha via `~/APPTEMPO/mac/update.sh`. O site só aceita pausas e atividade dele (`isMacApp()` = `window.webkit.messageHandlers.tempo`).
- **App novo (Python/pywebview, `/Applications/Tempo.app`, repositório `tulioamc/tempo-mac`, pasta `~/tempo-build`)** — WhatsApp (contagem de mensagens enviadas), notas fiscais e comprovantes das conversas de terapia (PDF, PDF escaneado, fotos), cópia no iCloud `Terapias/AAAA_MM`, print de feedback (Cmd+J), lembretes no app Lembretes, atualização sozinha.

Plano: levar tudo para o app antigo (Swift), sem tirar nada dele.
- WhatsApp: ler `ChatStorage.sqlite` com SQLite3 (somente leitura, nunca ZTEXT), mesma consulta do `wa.py`.
- Notas: PDFKit para texto do PDF; Vision (VNRecognizeTextRequest) para foto e PDF escaneado; fila até o site confirmar (`reportNfse` devolve os ids).
- iCloud, feedback e lembretes: mesmas funções do `main.py`, chamadas pelo site via `messageHandlers.tempo` (o site hoje chama `window.pywebview.api`; aceitar os dois).
- Segurança: se a compilação falhar, o `update.sh` para antes de trocar o app (o instalado continua funcionando). Testar cada parte no Mac antes de desligar o app novo.
- Ao final: aposentar o app Python e a pasta `~/tempo-build`.


## Passagem para a conversa APP TEMPO [V2.04.00] (16/11/2026)
Estado ao fim da conversa V2.03 (site em V2.03.17):

**Como as coisas estão**
- Site: `tulioamc/APPTEMPO` (main publica na Vercel, https://apptempo-abon.vercel.app). Testes em `tests/` rodam no GitHub a cada envio (`node --test tests/*.test.js`).
- Banco: Supabase `bhupkabvbblcrmdlaukb`. Novidades de hoje: colunas `tempo_reimb_rows.suggested_amount` e `req_on`; gatilho `tempo_touch` (carimba updated_at) e função `tempo_sync_state()` (sincronização leve).
- Dois apps do Mac abertos ao mesmo tempo (ver "Juntar os dois apps do Mac num só"): o **antigo (Swift, ~/Applications)** é o principal — atividade, pausas, cronômetro na barra de menu; o **novo (Python, /Applications, repositório `tulioamc/tempo-mac`, pasta ~/tempo-build)** faz WhatsApp, notas/comprovantes e iCloud e se atualiza sozinho quando o VERSION da pasta muda (atualizar.sh, certificado "Tempo Local").
- Gravação: fila no aparelho (`tempo-outbox-v1`) que reenvia até o banco confirmar. Tela: `js/morph.js` atualiza só o que mudou (preserva foco e digitação); `window.TEMPO_NO_MORPH = true` volta ao jeito antigo se algo estranhar.

**Feito nesta conversa (V2.03.05 → V2.03.17)**
- Reembolsos: "Não se aplica" repete no mês novo; valor do mês anterior vira sugestão cinza; colunas na ordem Despesa, Pagar até, Pagamento, Pago em, Requerimento, Req em, Valor, Reembolso, Reembolsado em, Anotação; datas automáticas ao marcar Pago/Feito/Feito!; "Pagar até" mostra atraso; extrato marca reembolso como Feito! e avisa.
- Notas fiscais e comprovantes do WhatsApp (contatos de terapia), com janela de datas 20→19, cópia no iCloud e links na Anotação; valor só vira real com confirmação (comprovante marca Pago sozinho se o valor bater).
- To-dos: automático apagado não volta; página inicial só com abertos; "adiou" conta só quando a data vencida é trocada.
- Revisão geral (V2.03.15): fila de gravação, backup seguro, carga em paralelo, sincronização leve, atualização da tela sem redesenho, testes, finanças dividido em três arquivos. Corrigiu: agenda do Rafa e "Reembolsado em" não eram salvos.
- Resumo: selecionar na barra abre o mesmo menu da Sessão atual (Zoom, Transferir, Alterar tipo, Excluir). Testado na barra Por programa; na barra Arquivo / site falta conferir com dados reais.

**Pendências, por ordem**
1. Juntar os dois apps do Mac no antigo (plano acima).
2. Conferir se notas/comprovantes do WhatsApp chegam (avisos "Nota de …" na página inicial; tabela `tempo_notices` com key `nfse:`/`comp:`).
3. Cortar a sessão de APP PROMPT de 14/11 (08h04–11h42, 20h02 "Não especificado"): falta o Tulio dizer a hora em que fechou o Mac.
4. Pausa ao abrir o app quando o cronômetro ficou rodando sem atividade (ex.: Mac fechado).
5. Supabase: ligar proteção contra senha vazada (só o Tulio); decidir se apaga as tabelas antigas (backup_* e gpt_old_*).
6. Limpeza do código das telas (seção acima).
7. Item antigo ainda aberto: OFX do Nubank (novembro em diante) e PDF da fatura do cartão (aguardando arquivos).

**V2.05.03 — Análises (relatórios com gráficos e PDF)**
- Aba "Análises" (menu, depois de Metas; `js/view-analises.js`): abas Semana, Mês, 3 meses, 6 meses e Ano, com histórico. Lê `tempo_settings`: prodSemanal:AAAA-MM-DD, prodMensal:AAAA-MM, relTrimestral:AAAA-Tn, relSemestral:AAAA-Sn, relAnual:AAAA. Formato documentado no topo do arquivo (resumo, kpis, graficos colunas/linha/barras em SVG, secoes, comparacoes, sugestoes, acompanhamento, metas, ideias_tempo). Análises antigas (só "numeros") continuam aparecendo.
- PDF: botão gera A4 com capa; no app do Mac (`mac/Sources/TempoMac/PDFExport.swift`, mensagem `pdf`) salva em iCloud Drive/Tempo/Análises e abre; no navegador abre a janela de imprimir.
- Tarefas agendadas (Opus, só leitura no banco, gravam uma chave): semanal (seg 7h13), mensal (dia 1 7h20), trimestral (1/jan, abr, jul, out 7h27), semestral (1/jan e 1/jul 7h34), anual (1/jan 7h41). Juntam produtividade com as áreas do épico Tempo Intelligence (negócio, inadimplência, finanças PJ/PF separadas, reembolsos, WhatsApp, acompanhamento das sugestões anteriores). O épico deixa de usar API da OpenAI: análise fica nas tarefas agendadas do Claude.
- Reembolsos: links com acento (Patrícia) não duplicam mais (compara em NFC).
- Regras comuns das análises ficam no banco: `tempo_settings` chave `analiseGuia` (value.texto). Cada tarefa agendada só tem período, chave e foco, e lê o guia primeiro. Para corrigir uma regra, atualize só essa linha. Atenção: classificação do WhatsApp é `tempo_wa_contacts.tipo_id` (a coluna `tipo` é antiga); no extrato, PJ/PF é `entity`/`biz_entity` e `scope` é externa/interna/cartao.
- V2.05.05: Reembolsos, "Falta você requerer" só conta requerimento "a Fazer"/"Falta Nota" ("Refeito…" é requerido); "Não se aplica" só passa pela etapa de pagar.
- V2.05.04: gráficos com reais curtos ("R$ 32,8 mil") e rótulos de barra mais largos.

**Lição desta conversa:** antes de apagar ou trocar qualquer app/arquivo do Mac, conferir o que ele faz (o app "1.0" parecia velho e era o principal).


## Conversa APP TEMPO [V2.04.00] (16/11/2026)
**V2.04.01 — os dois apps do Mac juntos no antigo (Swift)**
- `mac/Sources/TempoMac/WhatsApp.swift`: contagem de mensagens enviadas (SQLite somente leitura, nunca ZTEXT), notas e comprovantes das conversas de terapia (PDFKit; Vision para foto e PDF escaneado), cópia no iCloud `Terapias/AAAA_MM`, fila até o site confirmar. Usa o mesmo registro do app em Python (`~/Library/Application Support/Tempo/wa_notas_v2.json`), então nada é lido duas vezes.
- Lembretes (alarme de to-do no app Lembretes): o site manda `{type:'reminder'}` por `messageHandlers.tempo` e recebe `TempoBridge.reminderDone`. O caminho `window.pywebview` continua aceito.
- Botão "Atualizar app do Mac" do site funciona no app Swift (`{type:'update'}`). Menu da barra ganhou "Ler WhatsApp agora". A versão do app instalado passa a ser a do site (antes era sempre "1.0").
- Nota do WhatsApp que não der para ler vira aviso "Nota de …: não consegui ler" (antes sumia calada).
- O GitHub compila o app do Mac a cada mudança em `mac/` (workflow "App do Mac (compila)"): erro de compilação aparece lá antes de chegar no Mac.
- Não levado: print de feedback (Cmd+J), que o Tulio já tinha desistido de usar e o site não chama mais.
- **Falta no Mac do Tulio:** atualizar o app (⌘U), dar Acesso Total ao Disco ao Tempo de `~/Applications`, fechar o app em Python e conferir a próxima nota/comprovante. O texto do PDF agora vem do PDFKit (antes pypdf): se uma nota não for lida, aparece o aviso acima. Só depois de conferido: apagar `/Applications/Tempo.app` e `~/tempo-build`.
- Sessão de APP PROMPT de 14/11: removidas 19h12 de "Não especificado" (14:23 de 14/11 a 09:36 de 15/11), direto no banco, com o estado anterior no histórico de edições. Pendência 3 resolvida; a 4 (pausa quando o cronômetro roda com o Mac fechado) continua.

**V2.04.02 — nota fiscal que chega como foto**
- A nota da Raquel (foto, não PDF) não entrava: o leitor exigia a chave de 44 dígitos colada e a linha de competência, que o reconhecimento de texto quebra em grupos. Agora a chave é remontada mesmo com espaços e pontos; sem a chave, a nota ainda entra pelo identificador do arquivo (sha), com o valor em cinza e aviso "Nota de … (foto)" que só vale depois da confirmação dele.
- Foto de nota e de comprovante também ganham cópia no iCloud (antes só PDF e PNG).
- Registro de arquivos lidos (`~/Library/Application Support/Tempo/wa_notas_v2.json`): o que já foi marcado como lido nunca é relido. Apagar esse arquivo faz os 60 dias serem lidos de novo sem duplicar nada (o site reconhece pela chave da nota e pelo sha do arquivo).

**V2.04.03 — excluir um intervalo vazio (lacuna)**
- "Excluir" dizia "Nada para excluir" quando o trecho selecionado não tinha nenhum registro, que é o caso da noite com o computador fechado. Agora a lacuna é marcada como "fora" no segmento anterior (`segsMarkFora` em `js/domain.js`): sai do bruto e das pausas, como já acontecia com trecho movido para outro projeto.
- Sessão de APP PROMPT de 14/11 arrumada no banco do mesmo jeito (a noite de 14 para 15 deixou de contar como ociosidade; ela mostrava "Ocioso 24h 40").

**V2.04.04 — WhatsApp: cliente conta como trabalho, o resto é pausa; link da nota abre o arquivo**
- WhatsApp nunca mais pede aprovação. Conversa com contato de trabalho (Cliente, Agência, Colega, Fornecedor, Administrativo, Misto mais cliente) conta como trabalho na sessão; qualquer outra vira pausa sozinha, que entra como Distração nos relatórios.
- Nova aba "Contatos WhatsApp" em Agências e clientes: lista os contatos com quantas mensagens ele mandou e deixa marcar o tipo (as mesmas caixinhas coloridas do resto do app). Sem marcar, o contato conta como amigo (pausa).
- O app do Mac passa a mandar, junto da atividade do WhatsApp, com quem era a conversa (a que teve mais mensagens no período, com 2 min de folga dos dois lados). Só o nome da conversa; o texto nunca é lido.
- Banco: `tempo_wa_contacts` ganhou `id`, `tipo_id` e `updated_at`, entrou no carregamento do site, no `tempo_sync_state()` e no gatilho `tempo_touch`. Tipos novos em `tempo_status_options` com kind `wa_tipo` (category `trabalho` ou `pausa`).
- Anotação dos reembolsos: o caminho `[LINK NF]`/`[LINK PAGAMENTO]` virou botão. No app do Mac abre o arquivo (só dentro do iCloud); no navegador copia o caminho.

**V2.04.05 — a aba Contatos WhatsApp não abria**
- A contagem de mensagens lia `tempo_wa_daily`, que o site não carregava: a tela quebrava e o botão da aba parecia morto. Agora a tabela entra no carregamento (e no `tempo_sync_state()`), e as leituras dessas duas tabelas são defensivas.
- Teste novo (`tests/telas.test.js`): a tela de Agências e clientes abre nas três abas com o banco vazio, e o tipo do contato manda no "Conta como". Era o tipo de erro que só aparecia clicando.

**V2.04.06 — contatos do WhatsApp mais completos**
- Coluna "Mensagens enviadas", com dica do período ao passar o mouse (as recebidas não entram na conta).
- Conversa em que ele só recebeu mensagem também entra na lista (com zero enviadas): antes um cliente novo que escreveu primeiro não aparecia para ser classificado. Muda o app do Mac (precisa de ⌘U).
- Renomear o contato no WhatsApp atualiza o nome no Tempo; a classificação continua, porque fica presa à conversa (jid), não ao nome.

**V2.04.07 — Contatos WhatsApp: ordem do WhatsApp, novos e atualização sozinha do app do Mac**
- O app do Mac ainda estava na versão antiga às 11h20 (nenhuma conversa só recebida tinha entrado): o ⌘U não foi feito ou não pegou. Agora o app procura atualização sozinho a cada 15 min, quando o Tulio está parado há 5 min (a troca fecha e reabre o app).
- Ordem padrão da lista = a do WhatsApp: última mensagem (enviada ou recebida) primeiro. Coluna "Última mensagem". Banco: `tempo_wa_contacts.last_at`, que só é gravado quando o app do Mac manda a hora (versão antiga não apaga).
- "Só novos (N)": filtra quem nunca foi classificado. Botão "Marcar N sem tipo como Amigo".
- Aviso "N contato(s) do WhatsApp sem classificar" quando algum fica 3 dias ou mais sem tipo, com botão "Classificar agora" (abre a aba já filtrada). Some sozinho quando todos estiverem classificados.

**V2.04.08 — a atualização do site estava travada desde a V2.04.05 (erro meu)**
- `tempo_wa_daily` entrou no carregamento sem `id` e `created_at`, e a leitura do site ordena toda tabela por esses dois campos. A leitura dela falhava e derrubava a atualização inteira: com dados salvos no aparelho, o site seguia mostrando o retrato antigo, sem aviso. Gravações não foram afetadas (a fila de envio é separada).
- Banco: `tempo_wa_daily` ganhou `id`, `created_at`, `updated_at` e o gatilho `tempo_touch`; as duas tabelas do WhatsApp entraram no `tempo_sync_state()` com a fórmula padrão.
- Site mais resistente: uma tabela que falhar fica de fora e é lida de novo na próxima vez, sem travar as outras (`fetchTables` em `js/auth.js`, `sigLidas` em `js/store.js`).
- Teste novo (`tests/tabelas.test.js`): toda tabela carregada tem `id` e `created_at`, e está no `tempo_sync_state()` do schema.
- **Lição:** ao incluir tabela no carregamento do site, conferir se ela segue o formato das outras (id, created_at, updated_at, gatilho e sincronização). O teste agora pega isso.

**V2.04.09 — tela Contatos (fora de Agências e clientes)**
- Item "Contatos" no menu, logo abaixo de Agências e clientes (`js/view-contacts.js`). Três blocos: Não classificados (com "Marcar N como Amigo"), Trabalho (todos que não são amigo) e Outros (pausa). Em cada bloco, a ordem do WhatsApp.
- Contato de trabalho liga a um cliente; contato do tipo Agência liga a uma agência (coluna "Cliente / agência"). O bloco Trabalho mostra quantos estão sem ligação.
- "Tempo no WhatsApp" por contato, somado do registro de atividade (o app do Mac manda o nome da conversa desde a V2.04.04). Coluna "WhatsApp" em Agências e em Clientes soma o tempo dos contatos ligados a cada um.
- O aviso de contatos sem classificar abre esta tela.

**Decisões do Tulio (16/11, 11h40)**
- Travar mês financeiro fechado: não quer. Item encerrado.
- Compra "May" (R$ 36, 03/10): ignorar. Item encerrado.
- Viagem: conta como férias, de 23/10 a 15/11 (volta ao trabalho em 16/11). Ajustado em Férias e folgas (antes ia até 16/11, o que pausava os avisos de hoje).
- Transferências PJ: as dele mesmo ("Tulio de Azevedo…") já estão como internas. Sobram 28 recebimentos da BRENDA de 09/2024 a 01/2026 sem categoria (R$ 184.600; desde 02/2026 estão como Fee) e um Pix de R$ 200 dele mesmo em 11/09/2026 marcado como externo. Aguardando ele confirmar.
- Extratos já importados até o fim de outubro (conta d660 até 31/10). Falta o OFX de novembro em diante e um PDF de fatura do cartão.

**16/11, 11h45 — "Não consegui salvar (inserir em status_options)" ao abrir**
- O banco só aceitava os kinds work, payment, quote e reimb_*: os tipos de contato (`wa_tipo`) eram recusados a cada abertura. Check ampliado no banco e no schema; os 8 tipos criados no banco reaproveitando os ids que o site já tinha usado (Agência e Amigo), para as classificações feitas não se perderem.
- Teste novo: todo kind de `DEFAULT_STATUS` precisa estar no check do schema.
- 16/11, 11h50: os 28 recebimentos antigos da BRENDA (09/2024 a 01/2026) eram freelas de projetos que ele não sabe separar: categoria "Freelas", marcados como revisados.
- 16/11: Pix de R$ 200 dele mesmo (11/09/2026) marcado como interno. Transferências PJ encerradas.

**V2.04.10 — WhatsApp: sugestões, celular, "Responder" e resposta média**
- Sugestão pelo nome (`waSugestao`): contato cujo nome contém o de um cliente, agência (ou sigla) ou, nos grupos, de um projeto ativo ganha sugestão com botão Aceitar (e "Aceitar N sugestões"). Grupo aceito fica ligado ao projeto (`tempo_wa_contacts.project_id`) e ao cliente dele.
- App do Mac manda a cada 5 min `reportWhatsAppConversas`: por conversa, última mensagem recebida e enviada e tempo médio de resposta (30 dias, até 72 h, sem grupos); e os horários das mensagens enviadas nas últimas 24 h. Só horários e nomes.
- Celular rotula pausas (`waRotularPausas`): pausa de parado/sem motivo com mensagem sua a quem não é de trabalho no mesmo horário vira "WhatsApp". Nunca cria pausa; não mexe em computador fechado, trecho movido nem trabalho.
- "Responder [contato]" no To-Do (`waResponder`): cliente e misto mais cliente após 1 h útil sem resposta, os outros de trabalho após 2 h; horário de trabalho = seg a sex, 9h às 19h, fora das férias. Fecha sozinha quando ele responde. Grupos não geram.
- Colunas novas em Contatos: Sugestão, Resposta média, Esperando você. Aviso diário "Hoje: X no WhatsApp com amigos" ao passar do limite (padrão 30 min, ajustável no bloco Outros).
- Pendente: silenciar o WhatsApp por 90 min no horário mais produtivo — falta o Tulio dizer o que "silenciar" deve fazer.

---

## Épico — Tempo Intelligence: inteligência integral, analista autônomo e assistente conversacional
**Proposta consolidada em 16/11/2026.** Funcionalidade futura, sem alteração do código nesta etapa. O objetivo é transformar o Tempo em um sistema que não apenas registra dados, mas investiga, interpreta, identifica oportunidades e ajuda a tomar decisões.

### 1. Assistente conversacional com dados reais
- Área central **Tempo Intelligence**, com conversa em linguagem natural e acesso contextual aos dados do próprio Tempo.
- Perguntas livres, por exemplo: "Quanto faturei nos últimos 3 meses?", "Qual agência mais atrasou pagamentos?", "Quais projetos deram menor R$/hora?", "Como foi minha produtividade nas manhãs?".
- Responder com números calculados a partir dos registros reais, período explícito, critérios usados e links para abrir os registros/telas de origem.
- Permitir investigação em várias etapas: a IA formula perguntas auxiliares, solicita consultas adicionais ao Tempo, cruza resultados e aprofunda a análise antes de responder. Não ficar limitada a um resumo fixo ou a um único conjunto pré-carregado.
- Guardar histórico de conversas e investigações, com possibilidade de retomar análises anteriores.

### 2. Analista autônomo e proativo
- O GPT pode iniciar análises sem uma pergunta do usuário, formular hipóteses, decidir quais dados precisa consultar e pedir ao Tempo consultas adicionais por ferramentas controladas.
- Identificar padrões, desvios, riscos, oportunidades e tendências; explicar evidências, período, grau de confiança e limitações.
- Gerar relatório diário opcional, relatório semanal operacional e relatório mensal estratégico.
- Acompanhar recomendações anteriores: aceita, recusada ou ignorada; depois verificar se o resultado esperado ocorreu.
- Não confundir correlação com causa. Sinalizar quando os dados não permitem concluir algo.
- Apresentar recomendações acionáveis, com impacto estimado quando possível, e permitir abrir os registros que sustentam cada conclusão.

### 3. Áreas de análise
**Trabalho e negócio**
- Projetos, clientes, agências, contatos, propostas, aprovações, prazos, revisões, horas estimadas x realizadas, faturamento, recebimentos, inadimplência, concentração de receita, ticket médio e rentabilidade.
- Investigar relações entre agência, cliente final, tipo de trabalho, preço, tempo gasto e resultado financeiro.
- Detectar contatos sem vínculo, possíveis duplicidades, projetos sem apontamento, lacunas, propostas sem retorno e cobranças pendentes.

**Finanças PJ e PF**
- Manter PJ e PF separadas por padrão, com análises cruzadas somente quando autorizadas.
- Distinguir receita, transferência interna, retirada, reembolso, despesa e custo; não contar transferências entre contas próprias como receita/despesa.
- Analisar fluxo de caixa, contas a pagar/receber, cartão, parcelas futuras, assinaturas, gastos recorrentes, impostos, saldo e previsões.
- Considerar a estrutura atual de reembolsos: destacar custo líquido e valores a receber do plano, sem inflar receitas e despesas.
- Identificar lançamentos possivelmente duplicados, sem categoria, fora do padrão ou que mereçam conciliação, sempre sugerindo antes de alterar.

**Produtividade e rotina**
- Analisar tempo total, produtivo, pausado e não produtivo conforme as classificações já existentes no Tempo.
- Cruzar produtividade por horário, dia da semana, projeto, tipo de atividade e categoria de aplicativo; identificar interrupções, dispersão, lacunas e padrões recorrentes.
- Separar taxa de produtividade, aproveitamento do tempo e entrega efetiva. Tempo em aplicativo classificado como produtivo não comprova, sozinho, resultado entregue.
- Descobrir os horários de maior rendimento a partir dos dados reais, sem assumir previamente que manhã ou tarde é melhor.
- Sugerir experiências de rotina (por exemplo, proteger blocos de criação e concentrar mensagens/administrativo em horários menos produtivos) e comparar os resultados antes/depois.

**Melhoria do próprio Tempo**
- Observar fluxos repetitivos, tarefas manuais, telas pouco usadas, correções recorrentes e ações que poderiam ser automatizadas.
- Sugerir novas funcionalidades, simplificações e automações com justificativa baseada no uso real.
- Encaminhar ideias para uma seção própria do backlog, sem implementar mudanças no aplicativo por conta própria.

### 4. Tempo Inteligente: sugestões e automações
- Detectar novos contatos e sugerir vínculo com agência, cliente ou projeto, usando nome, histórico e contexto disponível.
- Sugerir classificação de contatos e conversas do WhatsApp, vínculo de tempo a projetos, preenchimento de lacunas e identificação de revisões.
- Sugerir conciliação entre extratos, pagamentos, parcelas, notas, reembolsos e contas a pagar/receber.
- Detectar anomalias e avisar sobre prazos, projetos próximos do limite de horas, queda de R$/hora, concentração de receita e pagamentos atrasados.
- Cada sugestão deve mostrar motivo, dados que a sustentam, confiança e impacto esperado, com ações **Aceitar**, **Editar**, **Ignorar** ou **Adiar**, quando aplicável.
- Registrar permanentemente a sugestão e a decisão no histórico. Evitar repetir sugestões já resolvidas.

### 5. Integração com Siri e Atalhos da Apple
- Evoluir o atalho/link de início já previsto no item S17 para uma integração consistente com **Siri, app Atalhos e App Intents**, quando aplicável à arquitetura do app.
- Comandos de voz para iniciar, pausar, retomar, encerrar e trocar a sessão; selecionar projeto, cliente ou tipo de trabalho; consultar a sessão atual e o tempo registrado hoje.
- Exemplos: "E aí Siri, iniciar Tempo no projeto X"; "Pausar meu Tempo"; "Quanto trabalhei hoje?"; "Qual é minha próxima tarefa?".
- Permitir ações rápidas sem abrir a interface, respeitando autenticação, estado da sessão e confirmação quando houver ambiguidade.
- Criar atalhos configuráveis pelo usuário para registrar tarefa/to-do, adicionar anotação rápida e abrir um relatório ou projeto.
- Considerar limitações e diferenças entre iPhone e macOS; oferecer fallback por link universal/URL scheme quando App Intents não estiver disponível.

### 6. Integração com Alexa
- Criar uma **Skill do Tempo** para Alexa, com vinculação segura da conta (account linking/OAuth) e comunicação com uma API do Tempo autenticada.
- Comandos de voz para iniciar, pausar, retomar, encerrar e trocar sessões; consultar projeto atual, horas do dia/semana, tarefas e avisos pendentes.
- Exemplos: "Alexa, peça ao Tempo para iniciar o projeto X"; "Alexa, quanto trabalhei hoje?"; "Alexa, quais são minhas tarefas pendentes?".
- Permitir consultas ao Tempo Intelligence por voz, com respostas curtas e opção de aprofundar pelo app ou por novas perguntas.
- Definir permissões por intenção: consultas não alteram dados; comandos que iniciam/encerram sessões ou criam registros exigem validação do contexto e confirmação quando necessário.
- Avaliar disponibilidade regional/idioma da Alexa, requisitos de publicação da Skill e dependência de conexão com a internet. Não presumir suporte a todos os dispositivos ou idiomas.


#### To-do por voz: criar, organizar e consultar tarefas (Siri e Alexa)
- Criar tarefas por comando de voz, com título e, quando informado, prazo, horário, prioridade, observação e vínculo com projeto, cliente ou agência.
- Exemplos: "Adicionar tarefa: enviar orçamento para Brenda"; "Criar tarefa para amanhã às 10h: finalizar animação"; "Cobrar pagamento do projeto X".
- Interpretar a frase e extrair os campos automaticamente. Se houver ambiguidade relevante, como mais de um projeto com nome parecido, perguntar antes de salvar.
- Consultar tarefas: listar as de hoje, atrasadas, próximas tarefas e tarefas de um projeto específico.
- Atualizar tarefas por voz: marcar como concluída, alterar prazo, prioridade ou descrição; confirmar quando a identificação da tarefa não for inequívoca.
- Usar a lista To-do já existente no Tempo como fonte única. Siri e Alexa não devem criar listas paralelas nem duplicar tarefas.
- Permitir captura rápida sem abrir o app, respeitando autenticação, permissões e confirmação para alterações ambíguas.

### 7. Arquitetura da IA e segurança
- Usar **API oficial da OpenAI (GPT)** para o Tempo Intelligence; não usar API da Anthropic/Claude para esse recurso.
- A assinatura do ChatGPT não inclui créditos da API: prever faturamento, limites e monitoramento próprios da API OpenAI.
- Chave da API exclusivamente no backend/servidor; nunca embutida no JavaScript, app de Mac, PWA ou repositório.
- O GPT não recebe acesso irrestrito ao banco e não executa SQL livre. O Tempo oferece ferramentas de consulta com escopo, filtros, limites e permissões definidos.
- Fluxo: pergunta/hipótese do GPT → solicitação de consulta estruturada → validação e execução pelo Tempo → retorno dos dados necessários → análise do GPT → resposta ou nova consulta.
- Cálculos determinísticos, somas, agrupamentos e métricas simples devem ser feitos localmente pelo Tempo; usar GPT para interpretação, hipóteses, linguagem natural e análises que agreguem valor.
- Separação rigorosa de dados por usuário e por domínio PF/PJ. Dados sensíveis só entram em análises autorizadas.
- A IA pode investigar e recomendar com autonomia, mas não pode apagar dados, alterar históricos, editar lançamentos financeiros, enviar cobranças ou executar ações irreversíveis sem confirmação explícita.
- Registrar consultas, ações propostas, aprovações e resultados para auditoria.

### 8. Controle de custos e desempenho
- Agregar e resumir dados no Tempo antes de enviar à API; enviar apenas o necessário para cada pergunta.
- Evitar reenviar histórico inteiro e repetir análises sem mudança relevante nos dados.
- Cache de resultados, deduplicação de consultas e análises agendadas com frequência configurável.
- Escolher modelo conforme complexidade: modelo econômico para classificação/resumo simples e modelo mais capaz para investigações complexas.
- Definir orçamento mensal, alertas de consumo, limite por usuário e painel de uso/custo por recurso.
- Permitir desligar análises automáticas e controlar quais áreas podem ser analisadas.

### 9. Relatórios e memória de decisões
- Diário opcional: resumo do dia, horas, projetos, pendências e alertas importantes.
- Semanal: produtividade, andamento dos projetos, prazos, contatos, financeiro e prioridades da próxima semana.
- Mensal: visão estratégica do negócio, rentabilidade, fluxo de caixa, concentração de receita, tendências e comparação histórica.
- Cada recomendação deve manter: data, pergunta/hipótese, consultas realizadas, evidências, conclusão, confiança, ação sugerida, decisão do usuário e resultado observado.
- Permitir configurar horário, frequência, áreas incluídas e entrega dentro do app; notificações externas poderão ser avaliadas depois.

### 10. Sequência sugerida de implementação
1. Infraestrutura da API OpenAI no backend, autenticação, ferramentas de consulta controladas, logs e controle de custos.
2. Assistente conversacional que responde com dados reais e consegue pedir consultas adicionais.
3. Relatórios automáticos e analista proativo, com histórico de investigações e recomendações.
4. Análise de produtividade e rotina, com hipóteses e experimentos mensuráveis.
5. Inteligência financeira PF/PJ, conciliação e previsões, respeitando as separações.
6. Tempo Inteligente: sugestões contextuais e automações com fila de aprovação.
7. Integração Siri/Atalhos/App Intents.
8. Skill Alexa com vinculação de conta e comandos de voz.
9. Análise de uso do próprio Tempo e sugestões de evolução do produto.

**Escopo desta entrada:** registrar o épico no backlog. Não altera código, banco, configurações, integrações ou comportamento do aplicativo. Todos os itens acima permanecem como proposta/backlog até priorização e implementação.

**V2.04.11 — encerrar corta o ócio do fim; sugestões com aceitar/negar; "Responder" desligado**
- Encerrar (`stopPlan` / `stopEntryAsk` em `js/domain.js`): a sessão termina no começo da última parada grande (mais de 15 min), atravessando pausas. Parada = tudo que não é atividade de programa dentro da sessão (pausa, ocioso, WhatsApp e apps de pausa). Uso de programa no meio da parada: até 5% e menos de 5 min → ignorado e cortado junto; 5 min ou mais (ainda até 5%) → pergunta, com a opção de cortar depois desse uso. Antes, 10 s no Claude antes do clique em encerrar salvavam toda a parada.
- Contatos: botão "Analisar N sugestões" abre uma lista com Aceitar e Negar em cada uma e "Aplicar". Negada não volta (setting `waSugNegadas`, por contato).
- "Responder [contato]" desligado a pedido do Tulio (não funcionou bem: muitos números sem nome). As tarefas já criadas ficam para apagar.
- Link da Anotação vira caixinha igual às outras tags, com ícone de documento.

**V2.04.12 — To-do**
- Clicar no to-do (ou no chip do projeto/cliente) abre a janela "Editar to-do": tarefa, dia, hora, fim, "é prazo", projeto ou cliente, estimativa, alarme e anotação; Excluir. A ligação escolhida ali não é refeita pelo texto (`data.link_manual`).
- Concluídas hoje ficam no fim da lista, riscadas, no painel da tela inicial e na aba Hoje; no dia seguinte saem do painel (continuam no To-do).
- Aba "Todas": por dia (dia marcado ou, sem dia, o da criação), com "X abertas · Y concluídas · Z atrasadas"; abre e fecha com um clique; hoje começa aberto.
- Relatório à direita da página To-do: Semana / Mês / Ano até hoje, "Não contar fim de semana"; concluídas, média por dia, atrasadas, adiadas (e quantas vezes), criadas, % no prazo e barras de concluídas por dia (ou por mês no ano).

**V2.04.13 — Produtividade: gráfico e Comparações**
- Gráficos de produtividade menos arredondados (cantos de 2–4 px, como as outras barras) e em tons pastel (verde #9FD6AE, vermelho #EFAFAF, amarelo #EED9A0), nas colunas do relatório e na barrinha da sessão e do Resumo.
- Comparações refeitas: primeiro um resumo em palavras (quanto trabalhou, contra o mesmo ponto da semana e do mês passados, % de trabalho de verdade e o que mudou); depois dois cartões, Semana e Mês, com linhas "▲ mais / ▼ menos" contra o mesmo ponto do período passado, o período passado inteiro, a média e o mesmo mês do ano passado; e o mês a mês em barras. Médias não contam os dias de férias. Saíram a tabela de trimestres e os textos técnicos (pp, Δ).

**Para fazer (combinado por voz em 16/11)**
- Modo foco (pedido por voz, 16/11): é o Tulio quem liga, quando quiser, num botão "Ativar foco" na tela inicial e na barra de menu do Mac; escolhe 90 min ou outro tempo. Durante o foco o Tempo esconde o WhatsApp no Mac e, se ele abrir, pergunta "Você está no foco, abrir mesmo assim?" (não tira o acesso). Mensagem de cliente avisa mesmo no foco.
  - Mesma pergunta para os outros apps e sites de distração (Telegram, Mensagens e os sites que já contam como pausa, ex.: Instagram e YouTube no Chrome).
  - Ao ligar o foco, ativar o "Não perturbe" do Mac e, por um atalho, o foco do iPhone. O resto dos avisos do Tempo continua normal.
- Cruzar contatos com projetos: somar o tempo de WhatsApp com cada cliente às horas do projeto, para ver quanto custa atender cada um e se o preço cobre.

**V2.04.14 — Dentista nos reembolsos**
- Comprovantes da dentista do Rafa entram na linha "Dentista", vindos de "Cristiana da Fonte (Dentista Rafa)" ou de "CrescerOdonto Dentista" (app do Mac e site). Ela não passa nota nem tem reembolso: linhas Dentista de out e nov marcadas "Não se aplica" em Reembolso e Requerimento (repete nos meses novos).
- Nome da conversa agora é comparado sem diferença de maiúsculas, acentos, espaços e marcas invisíveis do WhatsApp, no Mac e no site.

**V2.04.15 — notas e comprovantes: nome novo e link abre o Finder**
- Arquivos em iCloud/Terapias/AAAA_MM passam a se chamar NomeDaTerapia_AAAA_MM_Nota.ext ou NomeDaTerapia_AAAA_MM_Comprovante.ext (extensão do arquivo original). O app do Mac renomeia os antigos (NotaFiscal_…/Comprovante_…) ao abrir, sem sobrescrever; as Anotações dos reembolsos foram atualizadas no banco.
- O link na Anotação abre o Finder com o arquivo selecionado (antes abria o arquivo). Link antigo ainda funciona; se o arquivo sumiu, abre a pasta do mês.

**V2.04.16 — nota em PDF ganha cópia em JPG**
- Todo PDF salvo em iCloud/Terapias ganha ao lado uma cópia em JPG com o mesmo nome (primeira página, ~180 dpi). O app do Mac também cria o JPG dos PDFs que já estavam lá. O link continua abrindo o Finder na pasta, com os dois arquivos.

## Passagem para a conversa APP TEMPO [V2.05.00] (16/11/2026)
Estado ao fim da conversa V2.04 (site em V2.04.16). Detalhes de cada versão nas seções "V2.04.xx" acima.

**Como as coisas estão**
- Um app do Mac só: o Swift (`~/Applications/Tempo.app`, código em `mac/`), com WhatsApp, notas/comprovantes, iCloud, lembretes e atualização sozinha (ao abrir e a cada 15 min se ele estiver parado há 5 min). O GitHub compila o app a cada mudança em `mac/`. O app em Python (`/Applications/Tempo.app`, pasta `~/tempo-build`) ainda existe, fechado; aposentar depois de conferir os itens abaixo.
- Banco: `tempo_wa_contacts` (tipo, cliente/agência/projeto, última msg, recebida/enviada, resposta média) e `tempo_wa_daily` entram no carregamento do site e no `tempo_sync_state()`. Toda tabela carregada precisa de id, created_at e updated_at (teste `tests/tabelas.test.js`); todo kind de status precisa estar no check do banco.
- Testes: 45, em `tests/` (rodar `node --test tests/*.test.js`).

**Feito na V2.04** WhatsApp (tela Contatos com blocos, tipos, sugestão pelo nome com Aceitar/Negar, ligação a cliente/agência/projeto, tempo por contato e por cliente, celular rotulando pausas, resposta média, alerta de amigos); encerrar corta o ócio do fim; To-do (janela de edição, Todas por dia, relatório, concluídas riscadas); Comparações e gráficos de produtividade; notas em foto; dentista; nomes Terapia_AAAA_MM_Tipo.ext e link que abre o Finder; correção da atualização do site que travava.

**Pendências, por ordem**
1. ~~Apagar as 28 tarefas "Responder …"~~ (feito em 16/11, V2.05).
2. ~~Conferir no Mac~~ (16/11, V2.05: o ~/APPTEMPO estava parado na V2.04.10; depois de rodar o update.sh, arquivos renomeados, JPG das notas, nota da Raquel e comprovante da dentista ok; app em Python aposentado, `~/tempo-build` esvaziada). Falta o Tulio confirmar o link que abre o Finder e o alarme de to-do virando lembrete.
3. ~~Pausa ao abrir o app quando o cronômetro ficou rodando sem atividade~~ (V2.05.01: o app grava o último uso uma vez por minuto e, ao abrir, manda o intervalo parado como pausa; "sono" se o Mac dormiu ou foi ligado nesse meio-tempo).
   - V2.05.02: coluna "Arquivos" em Reembolsos (campo `files` jsonb: tipo nota/comprovante + caminho); a Anotação fica só com o texto do Tulio. Os [LINK NF]/[LINK PAGAMENTO] antigos foram movidos da anotação para `files`.
   - Também na V2.05.01: menu "Reler notas dos últimos 3 meses" na barra do Mac (relê mesmo o que está no registro e salva no iCloud o que faltar; no site, item já lançado não gera aviso, só ganha o link na linha de Reembolsos).
4. ~~Modo foco~~ (V2.05.06: `js/foco.js` + `mac/Sources/TempoMac/Foco.swift`. Cartão na tela inicial e item "Ativar foco" na barra do Mac (30/60/90/120 min); estado em `tempo_settings` 'foco', histórico em 'focoLog'. Mac esconde os apps de "Apps que pausam" e pergunta ao abrir; sites de "Sites que pausam" no navegador também perguntam; "Abrir mesmo assim" libera 10 min e conta como abertura. Não perturbe pelos atalhos "Tempo Foco" e "Tempo Fim do Foco" do app Atalhos (o Tulio cria); iPhone acompanha se o foco for compartilhado entre dispositivos. Cliente/agência avisa por notificação do Tempo; WhatsApp lido a cada 1 min no foco. Falta testar no Mac.)
- V2.05.07: WhatsApp de amigo (e outros apps/sites de distração) vira pausa a partir de 10 s, não mais 1 min; a maior parte do uso eram espiadas de 20 a 50 s que contavam como trabalho. Pausa abaixo de 1 min entra sem aviso na tela.
- V2.05.08: WhatsApp separado nos gráficos e faixas: "WhatsApp Cliente" (contato de trabalho, verde pastel #47BD86, liso) e "WhatsApp Distração" (verde claro #6cf1ae, listrado nas pausas). `toolName`/`waToolName` em `js/activity.js`. Modo foco virou botão "Modo foco" ao lado do "Iniciar registro" (pergunta 30/60/90/120 ou outro); saiu o cartão grande, o "Iniciar registro" repetido do topo da tela inicial e o botão de setinha da barra de cima (sem sessão).
- V2.05.09: WhatsApp de trabalho fora do cronômetro entra no projeto (`js/wa-projetos.js`): grupo ligado ao projeto vai direto; contato de cliente/agência vai para o projeto daquele cliente trabalhado por último (até 14 dias antes, senão o primeiro depois); dentro de sessão não conta de novo. Projeto: cartão "WhatsApp" e R$/hora com WhatsApp; colunas "WhatsApp" e "R$/hora c/ WhatsApp" na lista (ocultas por padrão). Limpeza: saíram 8 funções sem uso (waResponder e o teste dele, stopCutAt, clientFromPath, longDate, prodDowDays, logEditField, exCatOptions, valOf). Doc "Ideias organizadas": "Próxima conversa" atualizada para V2.06.00. Tela inicial: "Modo foco" + "Iniciar registro" voltam ao topo (lado a lado), além dos botões do cartão.
- V2.06.02: (publica o V2.05.09 depois do ícone novo) pausa de app (WhatsApp de amigo etc.) entra já aplicada, sem piscar o cartão "pausa sugerida" com Aceitar/Ignorar.
- V2.06.28: "loginwindow" (tela de bloqueio do macOS) aparece como "Mac bloqueado" no registro e conta como pausa, nunca como trabalho.
- V2.06.27: Contato da proposta ligado à aba Contatos (calc.proposta.contatoId): lápis ao lado do campo abre a busca nos contatos salvos, telefone e e-mail editáveis e opção de ligar o contato ao cliente da proposta; sugestão do WhatsApp já liga; etiqueta "ligado a Contatos".
- V2.06.26: prazo pedido de cada entrega já vem com os dias úteis previstos pela montagem (sem urgência até você mexer) e a data de entrega correspondente (hoje + dias úteis, `dataAposDiasUteis`); mudar os dias muda a data e vice-versa; campo de data menor. Com prazo pedido, as condições do PDF dizem "Entrega até DD/MM" e a agenda usa essa data.
- V2.06.25: Contato da proposta sugere nomes enquanto digita: contatos do WhatsApp (telefone pelo número da conversa) e do Gmail (`api/gmail/contatos.js`, só cabeçalhos From/To/Cc); escolher preenche nome, telefone e e-mail (calc.proposta.contatoTel/contatoEmail), mostrados embaixo do campo.
- V2.06.24: "Contato" no topo da proposta, ao lado do Cliente (vem do cadastro do cliente; editado aqui ou na tela do PDF, os dois ficam iguais: calc.proposta.contato).
- V2.06.23: orçamento em horas fechadas: cada etapa (com qtd, duração e complexidade) arredonda para cima, reuniões inteiras, campos de horas com passo 1 e textos em "42 h" no lugar de "42:00".
- V2.06.22: prazo pedido e desconto por entrega (no fim de cada entrega: dias úteis ou data → dias úteis até lá, `diasUteisAte`; urgência própria = fechado da entrega ÷ pedido, teto 2×; desconto em R$ ou %); o painel virou "Desconto geral, pagamento e rodadas" (desconto geral sobre tudo, depois dos das entregas). Terceirizado em paralelo agora tem campo de valor. Valor do terceirizado aparece na coluna Valor e passa a contar (era lido como texto e virava 0).
- V2.06.21: modelos de orçamento — na proposta só os favoritos aparecem como botões + "Outros…", que abre a janela de modelos (`js/modelos.js`): clicar usa, ★ favorita ('modelosFav'), lápis edita, lixeira apaga ('modelosOcultos' para os prontos; "Restaurar os prontos apagados"), "Criar novo" do zero. Editor de modelo: nome, "É vídeo", etapas com tipo, qtd, horas (ou R$ no terceirizado), dias, aprovação, paralelo, terceirizado, setas para reordenar. Editar um pronto grava a versão sua por cima ('modelosProprios').
- V2.06.20: PDF da proposta — caixinhas "Terceirizados" (separa o valor dos terceirizados do seu em cada entrega), "Separar etapas" (entrega com subtotal e etapas embaixo) e "Imposto" (itens sem imposto + subtotal, imposto e total no fim); itens agora são por entrega por padrão (`propItens(x, sep)`, níveis). Ao aprovar, abre "Previsão de pagamento" com as parcelas pela condição escolhida (datas pela agenda; editáveis) — ficam em 'previsoes' (`js/previsoes.js`), entram na previsão de entradas do Financeiro e no projeto viram pagamento com "Recebido". Na proposta, "projeto" virou "entrega" (cada entrega vira um projeto ao aprovar).
- V2.06.19: orçamento — coluna Qtd por etapa (multiplica horas e terceirizado; PDF mostra R$/und × und); condições de pagamento (100% no final, 50+50, 3 parcelas, mensal; texto no PDF); "Incluir datas na proposta" (início e entrega pela agenda do Planejamento); "Na agenda" no resumo (quando cabe e o efeito de aprovar também os orçamentos em aberto); histórico de versões com Abrir (Mac abre arquivos da pasta do Dropbox); Duplicar proposta; Salvar projeto como modelo (modelos próprios em 'modelosProprios', apagáveis); média real por etapa discreta (bolinha ≈ no campo de horas, só com 2+ projetos concluídos e diferença ≥ 1 h); condições do PDF por projeto (projetos iguais juntos, ex.: "Motion 2D (2 vídeos)") com prazo de cada um e prazo total; follow-up de orçamento ignora Rascunho e cria 2ª cobrança aos 15 dias; projeto mostra a hora orçada × a real (margem ao vivo); "Montar pelo texto" com o Claude (chave da API em Ajustes › Claude; `escopoPorTexto`). Grade das etapas corrigida (quebrava com a coluna Terc.).
- V2.06.18: proposta — "Clonar projeto" ao lado de "+ Projeto" (escolhe qual, copia etapas/horas/prazos/terceirizados logo depois do original) e setas ↑↓ no cabeçalho de cada projeto para mudar a ordem (vale para o PDF e para os projetos criados).
- V2.06.17: modelo "Tradução de vídeo" (Tradução e Locução terceirizadas, Adaptação Estática e Animada 4 h/2 dias). Checkbox "Terc." por etapa: conta prazo, não conta horas; pede o valor pago (entra no terceirizado, sem multiplicar). Duração do vídeo por projeto de vídeo (cada um com a sua; não multiplica identidade nem terceirizado). "Converter para outra moeda" (dólar, euro, libra pela cotação do dia via AwesomeAPI; tela e PDF convertidos, por dentro continua em reais; `st.moeda`). Arquivo: NÚMERO+versão_AGÊNCIA_CLIENTE_ANOMÊSDIA tudo junto (1021_BRENDA_BEMBRASIL_2026NOV17); alterar depois de salvo gera versão: o original vira 1021A (renomeado no Mac, `pdfRenomear`) e a nova 1021B, depois C… (`propVersionar`, assinatura do conteúdo do PDF).
- V2.06.16: proposta ganha "Texto da proposta" no formulário (Cliente, Contato, Descrição, Condições, já preenchidos e editáveis; só o editado fica em calc.proposta). Ao salvar, ganha número (a partir de 1021; 'propostaNum') e o app do Mac grava o PDF calado em ~/BAQUER Dropbox/Tulio Couceiro/_TULIO COUCEIRO LTDA/_ADMIN/Orçamento ('propostaPasta'), nome NÚMERO_Agência_Cliente_ANO_MÊS (cliente direto sem agência). Mac: PDFExport aceita pasta absoluta (dir) e abrir=false.
- V2.06.15: proposta com vários projetos (`st.grupos`, etapa com `grp`): cada modelo adicionado vira um projeto (Identidade, Manual, Vídeo 2D…), com nome editável, horas e valor próprios; "+ Projeto" cria um vazio; ao aprovar cria um projeto no app por grupo (valor e horas proporcionais, tarefas das etapas). Etapas reordenáveis arrastando pela alça (também entre projetos). "Paral." é checkbox: etapa em paralelo não conta horas nem prazo e fica junto com a de cima. Duração do vídeo vale só para os projetos de vídeo. PDF lista um item por projeto quando há mais de um.
- V2.06.14: proposta — "Data da proposta" (hoje por padrão) e "Validade" em dias (30 por padrão; grava valid_until e entra no texto do PDF); imposto por dentro marcado por padrão; botão "Criar PDF da proposta" sempre visível (salva antes); mais de um modelo por proposta: ao clicar outro modelo pergunta "Adicionar" ou "Apagar e substituir"; clicar num modelo já usado tira as etapas dele (`st.modelos`, `escolhaBox` em ui.js); duas colunas viram uma em janela estreita.
- V2.06.13: proposta com calculadora em duas colunas: formulário mais compacto à esquerda e "Resumo" fixo à direita (acompanha o scroll, total no topo, composição, parecidos e total final), atualizando enquanto digita; "Modelo" no topo do bloco de horas.
- V2.06.12: resumo da calculadora com a linha do total contínua. Tela nova "Planejamento" (etapa 1, `js/planejamento.js`): horas que faltam (estimado − real) dos projetos ativos distribuídas por prazo na semana, até 8 h por dia útil, 9h–19h com almoço 12h–14h e segunda 11h30–14h (Rafa); feriados e férias fora; esticar/encurtar o dia (+/−, 'planoDias'); bloqueios avulsos ('planoBloqueios'); aviso do que não cabe no prazo; "Hoje: planejado × feito". Falta: arrastar blocos, Google Agenda, jantar/noites com o Rafa, melhor horário por tipo.
- V2.06.11: cliente/agência ganha "Relatório do mês" em PDF (horas por projeto e tarefa, entregas e rodadas reenviadas, sem valores; `js/relatorio-cliente.js`), no visual da proposta; no Mac salva em iCloud/Tempo/Clientes.
- V2.06.10: duração do vídeo só aparece e só conta nos modelos Motion 2D/3D (horas do modelo são por minuto). Financeiro PJ: painel "Para o contador" (entradas do mês no extrato, de quem, projetos pagos sem nota, botão copiar resumo). Relatório Produtividade: seção WhatsApp (com quem, trabalho × amigos por dia, horários, clientes que mais chamam) no período escolhido.
- V2.06.09: proposta mostra a média de projetos/propostas parecidos (comparar antes de mandar); projeto ganha "Orçado × realizado" por etapa (lê "Estimado: X h" das tarefas); Orçamentos ganha "Taxa de aprovação" por tipo/modelo e por cliente com média de aprovados × recusados; fee mensal mostra a sua hora no fee e se cobre as horas pela hora base.
- V2.06.08: "Aprovações" virou "Reuniões de aprovação" (quantidade × horas por reunião, padrão 1 h) e o total mostra etapas + reuniões separados.
- V2.06.07: proposta — cliente por campo de busca (dropdown com busca, "+" ao lado cadastra); modelos na calculadora (Identidade visual 34 h/12 dias, Manual 16 h/5, Motion 2D 42 h/21 dias por min, Motion 3D 62 h por min; `MODELOS` em `js/orcamento.js`) com coluna de dias úteis por etapa, prazo fechado e provável (+40% de ajuste nas etapas com aprovação); tarefas criadas levam horas e prazo. Proposta em PDF (`js/proposta.js`) no visual dos orçamentos dele (DM Mono, data vermelha, itens entre linhas vermelhas, condições, assinatura `icons/assinatura.png`, rodapé em 'propostaRodape', numeração 'propostaNum' a partir de 1021): tela com edição e prévia; no Mac salva em iCloud/Tempo/Propostas e abre.
- V2.06.06: "Nova proposta" abre com a calculadora dentro (nome, cliente, status, datas + valor-hora, horas, prazo, desconto, NF/BV/terceirizado, total); botão "Orçamento simplificado" no topo volta ao formulário curto (valor e horas). Proposta antiga sem a calculadora nova abre no simplificado. Ao salvar como aprovada (ou "Converter em projeto"), cria o projeto com uma tarefa por etapa (tipo de trabalho e horas estimadas nas notas) + "Reuniões e aprovações". Saiu o botão separado "Calculadora".
- V2.06.05: calculadora completa (conta da seção 5 do doc, em `js/orcamento.js`): duração do vídeo (mín. 30 s) × complexidade (1 / 1,3 / 1,7) + 1 h por aprovação; × hora × porte × mercado; urgência = prazo fechado ÷ pedido (teto 2×); desconto em R$ ou %; total digitado ajusta só a minha parte; total das etapas redistribui na proporção; valor por etapa e "sua hora neste orçamento". Saíram contingência e margem. WhatsApp: colunas "Mensagens/semana" e "Fora do horário" em Contatos (`msgs_7d`, `fora_30d`, lidos pelo app do Mac). A trava de sessões sobrepostas (tempo_time_claims) já estava aplicada.
- V2.06.04: calculadora com os multiplicadores combinados em out/2026: hora base (R$ 200) × porte (pequeno 0,85 / médio 1,15 / grande 1,5) × mercado (local/Recife 1 / nacional 1,5 / internacional 2,5), todos ajustáveis e salvos em `tempo_settings` 'precoBase'; escolher o cliente lembra porte e mercado dele ('clientePreco'); "Outro valor-hora" ignora os multiplicadores. Saiu o valor-hora fixo por perfil ('rates', nunca salvo).
- V2.06.03: calculadora de preços — valores digitados sumiam no app do Mac (Safari não dispara "change" em campo de dinheiro). Agora o estado lê no "input": resumo, total e botão atualizam enquanto digita; valor-hora salva nas preferências.
- V2.06.01: ícone novo do Tempo (relógio azul em quadrado branco) no site, atalho do celular, favicon e app do Mac.
5. ~~Tempo de WhatsApp com cada cliente~~ (V2.05.09) somado às horas do projeto.
6. Supabase: proteção contra senha vazada (só o Tulio) e decidir sobre as tabelas antigas (backup_* e gpt_old_*).
7. Limpeza do código das telas.
8. OFX do Nubank de novembro em diante e PDF da fatura (aguardando arquivos).
9. Doc "APP TEMPO — Ideias organizadas": a seção "Próxima conversa" está desatualizada (vários itens feitos na V2.04).

**V2.05.03 — Análises (relatórios com gráficos e PDF)**
- Aba "Análises" (menu, depois de Metas; `js/view-analises.js`): abas Semana, Mês, 3 meses, 6 meses e Ano, com histórico. Lê `tempo_settings`: prodSemanal:AAAA-MM-DD, prodMensal:AAAA-MM, relTrimestral:AAAA-Tn, relSemestral:AAAA-Sn, relAnual:AAAA. Formato documentado no topo do arquivo (resumo, kpis, graficos colunas/linha/barras em SVG, secoes, comparacoes, sugestoes, acompanhamento, metas, ideias_tempo). Análises antigas (só "numeros") continuam aparecendo.
- PDF: botão gera A4 com capa; no app do Mac (`mac/Sources/TempoMac/PDFExport.swift`, mensagem `pdf`) salva em iCloud Drive/Tempo/Análises e abre; no navegador abre a janela de imprimir.
- Tarefas agendadas (Opus, só leitura no banco, gravam uma chave): semanal (seg 7h13), mensal (dia 1 7h20), trimestral (1/jan, abr, jul, out 7h27), semestral (1/jan e 1/jul 7h34), anual (1/jan 7h41). Juntam produtividade com as áreas do épico Tempo Intelligence (negócio, inadimplência, finanças PJ/PF separadas, reembolsos, WhatsApp, acompanhamento das sugestões anteriores). O épico deixa de usar API da OpenAI: análise fica nas tarefas agendadas do Claude.
- Reembolsos: links com acento (Patrícia) não duplicam mais (compara em NFC).
- Regras comuns das análises ficam no banco: `tempo_settings` chave `analiseGuia` (value.texto). Cada tarefa agendada só tem período, chave e foco, e lê o guia primeiro. Para corrigir uma regra, atualize só essa linha. Atenção: classificação do WhatsApp é `tempo_wa_contacts.tipo_id` (a coluna `tipo` é antiga); no extrato, PJ/PF é `entity`/`biz_entity` e `scope` é externa/interna/cartao.
- V2.05.05: Reembolsos, "Falta você requerer" só conta requerimento "a Fazer"/"Falta Nota" ("Refeito…" é requerido); "Não se aplica" só passa pela etapa de pagar.
- V2.05.04: gráficos com reais curtos ("R$ 32,8 mil") e rótulos de barra mais largos.

**Lição desta conversa:** mudança no banco (tabela nova, coluna, tipo de status) precisa ir junto no schema, no carregamento do site e na sincronização; uma tabela fora do formato travou a atualização do site inteiro sem aviso.

- V2.06.29: Mac bloqueado (loginwindow) vira pausa sozinha e nunca conta como trabalho; "Ajustar automaticamente" tira bloqueios ao salvar intervalo.
- V2.06.30: bloqueio aparece como "Tela bloqueada"; sessões antigas corrigidas.
- V2.06.31: tempo sem nenhum registro do computador (2 min+) vira pausa sozinha ("Sem registro"); retroativo desde 16/11.
- V2.06.32: janela única para projeto/cliente/agência, com o timesheet completo (mesma barra do Resumo) embutido.
- V2.06.33: pausa por falta de registro e bloqueio também leem a lixeira do log; correção retroativa desde 19/10 (só onde o log existe).
- V2.06.34: setinha dos grupos abre a lista; caminho no Editar sessão com links (agência, cliente, projeto, tarefa).
- V2.06.35: faixa do timesheet troca entre por tarefa, por projeto e por cliente.
- V2.06.36: chaves "Mostrar alternância em outro projeto" e "Esconder pausas" (ambas desligadas por padrão).
- V2.06.37: prazo rápido — "Hoje", "Amanhã" e "em X dias" no Editar to-do; "em X dias" (dias corridos) também no prazo do projeto (cadastro e detalhe) e das tarefas (`emDiasHTML` em js/ui.js, bloco dentro de `data-dias-wrap`). "Esconder pausas" também tira as pausas do Log e o bloco "Pausas" do Editar sessão. To-do: "adiado Nx" conta toda troca de data para um dia depois (vencida ou não; trazer para antes não conta).
- V2.06.38: seletor do Iniciar registro com "+ Nova agência / Novo cliente / Novo projeto / Nova tarefa / Nova subtarefa" no topo de cada coluna (`pkNovoBtn`/`pkNovo`); só clicável com o nível anterior escolhido, senão avisa o que falta. "Esconder pausas/tempo ocioso" também tira o "Não especificado" (faixas e chip). Editar sessão: chaves novas "Aglomerar" (um bloco por programa/arquivo) e "Corrido" (sem os espaços parados), desligadas por padrão (`actStripJuntoHTML`, `actToggleClick`). Pausa "Sem registro" não se perde mais quando outra pausa (sono) entrou antes dela: `suggestPause` usa o maior trecho trabalhado do período, não o início do último intervalo.
- V2.06.39: WhatsApp com contato/grupo de trabalho entra nas faixas e chips de programa e arquivo da sessão (`actWaTrabalho` em actList); antes contava como trabalho mas aparecia como "Não especificado". Tela bloqueada vira pausa a partir de 10 s (antes, só com 2 min ou mais). Sessão de 18/11 corrigida no banco (8h14–8h24 sem registro e 10h09 tela bloqueada viraram pausa).
- V2.06.40: revisão das pausas pelo registro do computador (`js/pausas.js`): fonte única do "tempo parado". Todo tempo da sessão sem trabalho registrado vira pausa ("Sem registro" com 2 min ou mais; tela bloqueada e apps de pausa a partir de 10 s, com o motivo; WhatsApp de trabalho é trabalho). Roda no app do Mac a cada registro, a cada minuto e ao abrir; só acrescenta pausas; cada trecho é revisto uma vez (`tempo_settings.pausasAte`), para não desfazer correção manual; retroativo desde 16/11; reunião e sessão sem registro ficam de fora. Testes em tests/pausas.test.js. Também: "Cores das faixas" nas Preferências (listra e fundo de Não especificado, pausas, WhatsApp Distração e WhatsApp Produtivo; `FAIXA_CORES`, `faixaCor`, variáveis --fx-*); WhatsApp Produtivo listrado verde/branco e Distração verde/verde escuro; Não especificado âmbar; total do "Não especificado" agora conta todo trabalho sem programa (sem mínimo de 1 min), para os chips somarem o Produtivo; mudar a cor do programa limpa a cor própria dos arquivos dele (`actLimparCoresArquivos`).
- V2.06.41: passar o mouse no chip "WhatsApp Distração" (sessão e Resumo) mostra as conversas que mais tomaram tempo (`waDistracaoTop`).
- V2.06.42: WhatsApp Produtivo liso, verde clarinho (#A7F3D0, uma cor só nas Preferências); todas as pausas (parado, distração, WhatsApp, Instagram…) com listras horizontais em todas as faixas, inclusive a de uso.
- V2.06.43: parado continua sendo 2 min de mouse E teclado sem uso (decisão do Tulio: lendo conta como trabalho). Buraco menor que 2 min entre dois registros fica com o programa de antes (actList estende o registro), em vez de "Não especificado"; o que sobra de não especificado é o programa em uso agora, que só entra no registro na troca de app. Chip e trecho do trabalho sem programa viram "Em uso agora" com a sessão rodando (o programa atual só entra no registro na troca de app); "Não especificado" só em sessão encerrada.
- V2.06.44: "Em uso agora/Não especificado" liso cinza; cores de WhatsApp Cliente e das conversas voltam a mudar (tirado o CSS que forçava a cor; padrão do WhatsApp Cliente vem de Cores das faixas via toolColor; mudar a cor do WhatsApp Cliente/Distração leva as conversas daquele tipo junto). Sessão sem projeto abre o seletor com sugestão marcada (`sugestaoProjeto`: pasta do arquivo ligada a projeto, senão a última sessão). Intervalos de duração zero (separadores de pausa) não aparecem na lista de intervalos.
- V2.06.45: "Separar" em Outros agora vale de vez (`actSemOutros` em tempo_settings; antes o item voltava para Outros por ter menos de 5 min). Mudar a cor do programa limpa a cor própria dos arquivos também quando o nome do app é longo ("Adobe Illustrator 2027 (Beta)" = Illustrator).
- V2.06.46: arquivo/site herda a cor do programa mãe em qualquer agrupamento (`actCorDoGrupo`: cor própria do grupo → cor do site do Chrome → cor do programa do item principal). Antes, grupos por família de app (app:), prefixo (pre:), separados (solo:) e juntados à mão não herdavam.
- V2.06.47: Iniciar registro também abre com sugestão de projeto marcada (`sugestaoProjeto(null)`: pasta ligada a projeto nos arquivos abertos desde o fim da última sessão, até 3 h; senão a última sessão), com aviso de onde veio.
- V2.06.48: Planejamento etapa 2 — blocos arrastáveis (para cima/baixo muda o horário de 15 em 15 min; para outra coluna muda o dia; fica "fixado" em `planoPins`, × solta) e o resto se encaixa em volta; horários fixos completos (`planoFixosDoDia`: almoço, segunda Rafa 11h30–14h, ter/qui 6h30–8h40 escola+academia, Rafa 19h–20h seg/qua e sexta alternada com botão "Rafa" na sexta (`planoSextaRef`), jantar 20h–21h); dia esticado acima de 8 h com fundo âmbar. Falta: Google Agenda nos dois sentidos, melhor horário por tipo, replanejar com aviso, resumo de sexta.
- V2.06.49: Planejamento mostra o que já foi registrado em cada dia (intervalos trabalhados, sem pausas; trechos do mesmo projeto a menos de 10 min se emendam), na cor do projeto (ou do cliente), em bloco claro com borda; clique abre o projeto. Blocos planejados também passam a usar a cor do projeto.
- V2.06.50: Planejamento com Dia / Semana / Mês (escolha lembrada em `planoModo`). Mês = calendário corrido seg–dom rolando 3 meses para trás e 7 para frente (rótulo do mês fixo no topo ao rolar, meses alternando o fundo, hoje destacado, feriado, prazos, compromissos, projetos feito/planejado por dia; clique abre o Dia). Dia = grade grande + resumo (projetos feito × plano, prazos, compromissos, bloqueio do dia). Linha do "agora". Camada única de compromissos `planoEventos(dia)`: bloqueios + Google Agenda (o app do Mac só precisa gravar `tempo_settings.agendaEventos` = [{id, ini, fim, titulo, agenda, diaTodo}]); evento ocupa a agenda como bloqueio. Feitos em `planoFeitosDoDia`. Rotina fixa editável (`planoRotina` em tempo_settings, versões com desde/ate: mudar vale de hoje em diante; painel "Rotina fixa" com nome, dias, início, fim, repete toda semana/a cada 2 semanas). Padrão: ter/qui acordar o Rafa 5h30–6h30, levar à escola 6h30–7h, academia 7h20–8h20, volta 8h20–8h40 (trabalho começa 8h40, `planoInicioDia`); seg buscar o Rafa na escola 11h30–13h30 + almoço 13h30–14h; almoço 12h–14h ter–sex; Rafa na casa da mãe 19h–20h seg/qua e sexta quinzenal; jantar 20h–21h. Blocos da rotina arrastáveis só naquele dia (`planoRotinaDia`), com × (tirar do dia) e ↺ (voltar ao padrão). Regra do Google Agenda (Tulio, 20/11): o Google é só futuro — recebe planejado/bloqueios de agora em diante, nunca o que foi registrado; o Tempo guarda passado, presente e futuro. Grade de Dia e Semana com as 24 h (0h–24h) dentro de uma área com rolagem (cabeçalho dos dias fixo), abrindo perto das 5h e guardando a posição.
- V2.06.51: To-dos no calendário (via `planoEventos`, origem "todo"): com hora = bloco no horário (fim marcado, estimativa ou 15 min), ocupa a agenda, arrastável (muda a hora) e com borda de baixo para aumentar; só com data = chip no topo do dia (marca `semHora`; antigos às 20h sem fim contam igual, `todoSemHora`); clique abre o to-do. Sem data: lista "To-do sem data" na visão Dia com "Encaixar" (primeiro horário livre do dia, 15 min ou a estimativa). Para o Google (futuro): to-dos com data entram como eventos (com hora) ou dia inteiro (só data).
- V2.06.52: blocos do calendário no estilo Google Agenda (cantos de 4 px, texto em cima à esquerda; registrado com barra na cor do projeto à esquerda e fundo claro); bloco flexível só se espreme dentro do próprio horário (não cresce: o jantar não vira 19h–22h, a academia não começa antes). Colunas do dia em terços: registrado sempre na 1ª terça parte (barras finas na cor do projeto, nome só com 15 px ou mais, detalhe no hover); agenda (planejado, rotina, to-dos, compromissos) nos outros dois terços, cada bloco com no máximo 1/3 da largura (até 3 ao mesmo tempo contando o registrado); 3+ to-dos no mesmo horário viram um bloco "N to-dos" com a lista no hover; rótulos "Registrado | Agenda" na visão Dia. Criar arrastando no vazio da grade (clique cria 30 min): menu com bloqueio, to-do ou bloco de projeto (`planoCriarMenu`). Plano × real: foto do plano de hoje na primeira abertura do dia (`planoFoto`, ~6 meses), % no cabeçalho do dia e caixa na visão Dia; bloco planejado que não aconteceu aparece tracejado (`planoVsReal`). Número do dia e letra do Rafa maiores.
- V2.06.53: Semana legível: 7 dias cabem na largura (--plw calculado; rolagem lateral encaixa de segunda a domingo), rotina vira fundo na largura toda, to-dos viram marcadores na borda direita (bolinha + hora, nome no hover), registrado/planejado/compromisso na largura toda e só dividem quando se sobrepõem; cabeçalho sem "00:00", − / + só no hover, hachura de folga mais suave. Visual estilo Calendário da Apple: cantos de 6 px, fundo claro na cor, título num tom mais escuro, sem borda nem listra (tracejado só para planejado que não aconteceu). Dia continua em terços.
- V2.06.54: Semana — segunda toda cinza era a classe "seg" batendo com o estilo do seletor segmentado (renomeada para pl-segunda); − / + de esticar o dia saiu do cabeçalho e foi para a visão Dia ("Horas de trabalho neste dia"); folga/fim de semana/feriado com fundo liso bem claro, sem hachura (Semana, Dia e Mês).
- V2.06.55: zoom do tempo no Planejamento com Alt (Option) + rolagem do mouse (16–160 px por hora, mantém a hora sob o cursor; salvo em `planoZoom`); ícone de prazo gigante na lateral da visão Dia corrigido.
- V2.06.56: aba **Notas fiscais** (tabela `tempo_invoices`): o app do Mac lê a pasta iCloud FINANCEIRO/NOTAS FISCAIS (texto do PDF; escaneada vai por OCR) e o site identifica número, série (nacional/Recife), emissão, valor, tomador e descrição; cancelada/substituída automática (chave citada na nova, "substituída pela NFS-e N", mesma descrição+tomador em até 3 dias, ou nome do arquivo); liga agência/cliente (mapa `nfVinculos`, CNPJ aprendido, nome do tomador, nome do arquivo) e o pagamento do mesmo valor; conferência mês a mês com o Simples (PGDAS lido da pasta: receita declarada, DAS e % de imposto) e números faltando; chip [NF36] (clique abre o PDF, botão direito: enviada/cancelada/substituída) no Financeiro PJ, pagamentos, gaveta do projeto e da agência/cliente. NF que chega pelo WhatsApp (ex.: conversa da contabilidade) é salva na pasta e renomeada no padrão NF 36 - AGÊNCIA - CLIENTE - PROJETO. Terapia ainda sem vínculo fica fora das saídas do mês.
- V2.06.57: vínculo automático de custo fixo pelo extrato reconhece a mesma contraparte escrita com maiúsculas/acentos/complementos diferentes (ex.: HUDSON ALVES PINHEIRO = Hudson Alves Pinheiro → Aluguel).
- V2.06.58: notas fiscais: situação "Paga" à mão (menu e botão direito no chip); as 85 notas já emitidas entraram no banco como pagas; nota carregada antes passa a acompanhar o arquivo quando o Mac lê a pasta.
- V2.06.59 (fila 22/11): fatura do cartão paga no mês → linha Cartão de Despesas (várias faturas somam; cria "Cartão Nubank" se faltar); linha com mesmo nome e mês em Reembolsos e Despesas (ex.: Dentista) fica igual nos dois (pago, data, valor); anotação não é mais copiada para o mês novo; alarme de conta vencida (qualquer mês dos últimos 90 dias, notificação do Mac 1x por dia); "Despesas em aberto: R$" no topo de cada mês; Notas fiscais: tabela com colunas fixas (sem quebrar) e regra de substituição só com descrição igual incluindo números, valor parecido e sem parcela/parte (corrigidas NF 04/14/15/39 de Recife e NF 16); depósitos da Brenda vão para o projeto "Fee mensal" (entrada aprende o projeto mais usado para valor parecido, não o primeiro).
- V2.06.60 (fila 22/11): Despesas: valor por dia da semana (botão direito na linha → ex.: Diarista R$ 160 por terça; o mês sugere qtd de terças × valor, também ao criar o mês novo; conta aparece ao lado do valor).
- V2.06.61 (fila 22/11): Despesas — botão Abrir em cada linha (e botão direito → Editar) abre painel com nome, categoria, anotação e "cobrança por sessão" (dia da semana × valor por sessão; ex.: diarista, psicóloga), válida para os próximos meses; ao salvar, o mês ainda não pago já recalcula.
- V2.06.62 (fila 22/11): painel da despesa por sessão — quantas sessões teve no mês (− / +, com as datas do dia da semana), escolha "Este mês e os próximos" ou "Só este mês" para dia e valor (ajuste do mês em `exSessaoMes`); valor ao lado mostra "3 de 4 terças × R$ 160".
- V2.06.63: dinheiro que entra é ligado pelo cliente/agência de quem pagou, não pelo último projeto — escolhe parcela prevista com o valor, projeto cujo saldo bate, projeto recorrente (fee) ou o único em aberto que comporta; senão fica sem vínculo (`bankProjetoDoPix`). Dentista out/2026 marcado pago no reembolso.
- V2.06.64 (fila 22/11): Despesas por sessão — conta ("4 terças × R$ 160") à esquerda e valor à direita, cinza até confirmar/pagar. Notas fiscais: média mensal nos quadros do topo; "falta na pasta" só como aviso ao lado da aba (só série nacional); "Enviar?" só em nota não paga. Relatórios: uma seção só com abas (Produtividade, Uso de programas, PJ, PF, Metas, Análises); Análises com as cores do app. Relatório PF refeito sobre o extrato PF (categorias do Financeiro PF, estornos abatendo, fatura e terapias fora; média só de meses fechados). Pastas do iCloud: _FINANCEIRO/NOTAS FISCAIS e _RAFAEL/_Terapias (app do Mac e caminhos salvos). Testes na nuvem com fuso de Recife (fim dos e-mails "Run failed").
- V2.06.65 (fila 22/11): Despesas — todos os meses, só o atual aberto (chevron); cabeçalho do mês em colunas alinhadas (Entradas, Saídas, Saldo do mês verde/vermelho, Realizado, Falta pagar). Entradas: pagamento de projeto (desde nov/2026) vira linha "Recebido" ligada ao projeto; nota emitida sem pagamento vira "Não recebido" até ser paga; link ↗ do projeto na linha e "Vínculo" no painel. Financeiro: cabeçalho dos meses em colunas (Lançamentos, Entradas verde, Saídas vermelho, Interno azul), valores das linhas coloridos. Calendário (Mês) repaginado: número grande, chips à direita, feriado/compromissos/observação, tempo por projeto e lista de horários com rolagem. Ciclo da Alice: app do Mac lê só a conversa dela com "menstru…"/"cistite"; curta marca AL:M / AL:C, longa vira aviso Sim/Não; AL:F (10º–20º dia) e AL:PM (5 dias antes do próximo previsto).
- Backlog: seção de Saúde (minha) com a análise do ciclo da Alice — dias de menstruação, intervalo entre elas, duração do ciclo, dias de TPM, dias de cistite perto da menstruação.
- V2.06.66 (fila 22/11): nota do dia com dono (Tulio, Amanda ou Neutro) em Dias de Rafa, colorida lá e no calendário do Planejamento; botão + no dia do calendário abre a mesma nota.
- V2.06.67 (fila 22/11): calendário (Mês) — projetos previstos em destaque azul no topo da lista da direita ([sigla] Projeto · horas); rotina fixa só na semana atual; à esquerda só o tempo trabalhado. Opções de layout do dia no canvas "APP TEMPO — Calendário mensal (opções de layout)".
- V2.06.68 (22/11): calendário (Mês) em uma coluna — registro (tempo trabalhado) abaixo dos previstos/to-dos; caixa azul com borda e horários em branco; cores: Tulio #a100ff, Amanda #df6788 (chips, notas e Dias de Rafa), AL:M carmesim, AL:PM laranja, AL:C azul, fundo dos chips 30%; borda fina no dia de hoje.
- V2.06.69 (fila 22/11): Dias de Rafa — arrastar um dia sobre outro troca quem fica (A ↔ T); horário e nota ficam em cada dia.
- V2.06.70 (fila 22/11): notas do dia — várias por dia, cada uma de Tulio, Amanda ou Neutro (caixa pequena, botão "Adicionar nota", × para tirar); aparecem coloridas em Dias de Rafa e no calendário do Planejamento (`diaNotas`; a nota antiga vira a primeira).
- V2.06.71 (fila 22/11): Relatórios sem repetição — PJ sem "Horas por dia" (fica em Produtividade), Produtividade sem a tabela que repetia o gráfico da Tendência semanal; título da aba "Produtividade".
- V2.06.72 (fila 22/11): Alice — marcar AL:M / AL:C à mão na janela do dia (Dias de Rafa ou + no calendário). Feriado sempre como "[FERIADO] Nome" (Mês, Semana e Dia). Calendário (Mês): filtros para esconder Alice, Rafa, Trabalho, To-dos e Rotina (`planoMesFiltro`).
- V2.06.73 (22/11): chips do calendário cheios (fundo forte, letra clara): T #5507D2, A #F470B8, AL:C #4683E6, AL:F #64C78A, AL:M #FF0000, AL:PM #E7A243.
- V2.06.74 (fila 22/11): Semana e Dia com os chips (AL e T/A) e as notas do dia; filtros em botão "Mostrar" (padrão do Filtrar) valendo nos três modos e nos itens da grade; todas as caixas de seleção do app no mesmo estilo. Mover trecho: lacuna que começa/termina na borda de um pedaço também vira "movido" (antes ficava pausa falsa, ex.: WhatsApp 2h48); conserto contínuo `repairMovedGaps` (60 dias, ao abrir e depois de mover). "Planejamento" agora se chama "Calendário"; linhas das horas na grade; janelinha do arrasto "Novo início / Novo fim / Novo horário" (15 em 15 min).
- V2.06.75 (fila 22/11): Calendário — dias do Mês alinhados pelo topo; filtros sempre à vista (botões ligados/desligados ao lado de "Mostrar"); sem o título "Calendário" ao lado do Hoje; Dia sem hachura no fim de semana; Semana junta o registrado em blocos de 15 min (cada quarto de hora fica com o projeto que mais teve tempo; menos de 5 min fica vazio).
- V2.06.76 (22/11): sem hachura em nenhum dia do calendário (fim de semana/feriado com fundo levemente cinza e linhas das horas); Dia também junta o registrado em blocos de 15 min (projeto com mais tempo em cada quarto de hora).
- V2.06.77 (22/11): Semana e Dia no visual do Mês — linhas das horas também na Semana; registrado com borda e fundo claro na cor do projeto e quadradinho; planejado azul forte com [sigla] Projeto; to-dos/compromissos/bloqueios brancos com borda e letra azul; rotina azul clarinho.
- V2.06.78 (fila 22/11): calendário (Mês) sem a linha acima de "Tempo trabalhado" quando não há nada acima dele no dia.
- V2.06.79 (22/11): projeto › Tempo — arquivos de pasta ligada a outro projeto ficam fora (com aviso do tempo que saiu); Sessões recolhidas (clique abre); barra por tarefa abaixo de Programas e Arquivo/site. Projeto › Financeiro — caixa "Não cobrado" (marcada sozinha em projeto Pessoal) com "Quanto teria custado" = horas × valor da hora (padrão dos orçamentos; mudar vale só para o projeto; `projNaoCobrado`).
- V2.06.80 (22/11): "Quanto teria custado" conta trabalho + pausa/distração (sem ócio) por padrão, com as opções "Considerar pausa (distração)" e "Considerar ócio" por projeto.
- V2.06.81 (22/11): Configurações › Valor da hora — valor padrão (R$ 175) e calculadora (horas/dia, dias/semana, quanto receber, impostos com a média das notas fiscais); só salva em "Salvar novo valor da hora". Botão de calculadora ao lado de todo campo de valor-hora (orçamento e Não cobrado), em janelinha, preenchendo o campo ao lado.
- V2.06.82 (23/11): Sessão atual — caminho agência › cliente › projeto em chips (clicáveis). App do Mac: microfone ligado = reunião — parado no mouse/teclado não vira pausa e o tempo é marcado como "Reunião" (Meet, Zoom, Teams, FaceTime, WhatsApp…), mesmo com outra aba (ex.: Gmail) na frente.
- V2.06.83 (23/11): App do Mac: em reunião (microfone ligado), procura em todas as abas do Chrome um endereço de chamada (Meet, Zoom, Teams…); achando, o tempo fica como Chrome › Reunião mesmo com o Gmail ou outra aba na frente. Pede permissão para controlar o Chrome na primeira vez.
- V2.06.84 (23/11): Google Agenda direto pelo servidor (sem depender do Mac): botão "Conectar Google Agenda" no Calendário (mesmo login do Gmail, provider gcal; retorno pelo /api/gmail/callback). Vão para a agenda "Tempo" no Google os to-dos com data e o planejado dos próximos 14 dias; vêm os compromissos das outras agendas (agendaEventos, ocupam o planejamento) e horários mudados lá (to-do muda a hora; planejado vira bloco fixado). Sincroniza ao abrir e a cada 5 min com o app aberto. Apple Calendário recebe pela conta Google.
- V2.06.85 (23/11): Google Agenda com várias contas: botão Google no Calendário abre as contas (Sincronizar agora, Adicionar outra conta, Desconectar). A principal guarda a agenda "Tempo"; as outras só trazem os compromissos. Mesma agenda/convite em duas contas entra uma vez.
- V2.06.86 (23/11): Projeto › Tarefas mais simples: uma linha por tarefa (status, nome com "depois de …", responsável, prazo com "amanhã/em X dias", tempo feito de estimado, ▶ e seta que abre o resto: seguir o projeto, tipo, dependências, subtarefa, ajuste, excluir); sem o aviso roxo e sem o "Criar tarefa" repetido. App do Mac lê o Calendário da Apple (só leitura, -7 a +30 dias; 'agendaEventosMac') e junta com o Google sem repetir (agendaTodosEventos). Calendário: um botão por conta (Gmail, brenda.ag…) ao lado de Mostrar para esconder da visualização (continua ocupando o planejamento; 'agendaContasOff').
- V2.06.87 (23/11): Tarefas do projeto no layout do desenho (nome largo com "(Depende de …)", status, responsável, data 23/11/2026 com "Hoje, em 03h21"/"Amanhã"/"2 dias", hora do prazo nova `deadline_time`; ▶ e seta só no hover; + roxo em Nova tarefa). Responsável padrão Tulio nas tarefas novas (`souEu`). Projeto com tipo de trabalho (`work_type_id`, obrigatório ao criar; vem do orçamento): tarefas novas herdam; mudar o do projeto leva as tarefas que estavam no tipo antigo; mudar a tarefa não mexe no projeto. Projetos abrem em Ativos; Tarefas em "Ativas" (sem tarefas de projeto concluído/cancelado). Sessão de hoje 9h30–9h53 virou Reunião.
- V2.06.88 (23/11): Projetos sem tipo de trabalho: aviso no topo de Projetos + "Definir agora" (lista com sugestão pelo tipo mais usado, "aplicar a todos"; tarefas sem tipo herdam). Tarefa nova nasce com a data e hora da última tarefa criada no projeto (`ultimoPrazoDoProjeto`). Tempo previsto por tarefa: Tulio vai desenhar o layout.
- V2.06.89 (23/11): Tarefas com tempo trabalhado × previsto (layout do Tulio: nome · responsável · status · tempo · data · hora; `est_min`). Previsão sugerida quando não digitada (≈, em degraus: mesmo nome+tipo → nome parecido → tipo de trabalho → projetos parecidos → horas do projeto → chute 1h; mediana; histórico = tarefas concluídas com ≥10 min) e fator de "otimismo" após 10 tarefas. Fila única de todos os projetos (`tkMotor` em js/tarefas-prazo.js) vira o planejado do Calendário (blocos por tarefa, blocos fixados à mão respeitados, projetos sem tarefas pelas horas estimadas) e vai para o Google. ⚠ estourou o previsto (aumentar previsão / concluir) e ⚠ não dá tempo (Resolver o projeto: novas entregas antes × depois; mudar só esta; prever o que cabe; rever a que segura). Faixa "N tarefas não cabem no prazo · Resolver" no topo das tarefas.
- V2.06.90 (23/11): Calendário não abria: uma tarefa tinha "depende de" gravado como {} em vez de lista e a fila quebrava. Dado corrigido no banco e o código passa a aceitar qualquer formato (Array.isArray) em todo lugar que lê depends_on.
- V2.06.91 (23/11): Calendário (Semana e Dia): pinça do trackpad dá zoom nas horas (além de Alt+rolagem); três faixas por dia — rotina | to-dos e planejado | registrado e compromissos — com aviso vermelho quando dois itens do meio batem; arrastar um item para o lado no mesmo dia muda a faixa só dele (planoFaixaFix). Arrastar bloco planejado ou to-do para outro dia (blocos guardam a tarefa: pin com tid). Bloco solto sobre a rotina pergunta: dividir em volta dela ou em paralelo; passando das 19h pergunta se continua no próximo dia útil às 9h (bloco separado). Compromisso da agenda dentro do registrado vira uma coisa só com o registro (nome e horário no registro, ícone de agenda). Reunião de pauta de hoje movida para BRENDA > LEVE > CAMPANHA FINAL DE ANO.
- V2.06.92 (23/11): Semana volta como era (rotina de fundo), agora com sobreposição em cascata estilo Google/iCal (quem começa depois entra à direita e fica por cima; texto nunca coberto; começando juntos ficam lado a lado); três faixas ficam só no Dia. To-dos na Semana/Dia como bloco com caixinha de concluir e vermelho quando passam do horário em aberto. Rotina com contorno leve e "No mês" por bloco. Semana não pula mais de semana (volta pelo dia, não pelo pixel). Cabeçalho "Semana de" sem corte. Juntar pedaços da mesma tarefa puxando um sobre o outro (e arrastar um pedaço não apaga o outro). Um botão "Agendas" com caixinha de cada agenda + Google (sincronizar, contas) no lugar dos botões por conta e do botão Google.
- V2.06.93 (23/11): Semana não pula mais (setas vão direto para a segunda, sem animação; Mês volta pelo dia do topo). Cancelar em todas as janelinhas de escolha (Passa das 19h, rotina, não dá tempo, passou do previsto). Calendário: pedaços colados da mesma tarefa viram um bloco só (pins agrupados); mover/esticar para frente empurra os blocos fixados seguintes em cadeia pulando a rotina (para trás só o arrastado); Shift+clique seleciona vários blocos/to-dos e arrastar move todos juntos (Esc ou clique no vazio limpa).
- V2.06.94 (23/11): Semana parava de pular para trás: o encaixe nas segundas (scroll-snap) animava a rolagem e cada redesenho guardava um ponto do meio da animação; agora a restauração desliga o encaixe e ignora a rolagem que não é sua. Blocos fixados nunca ficam um em cima do outro: o que você solta fica e os que ele cobre vão para depois, em cadeia, pulando a rotina. Fila não cria pedacinhos (brecha < 30 min só se for o que falta). Botão ↺ no cabeçalho do dia: solta os blocos fixados do dia e o app reorganiza.
- V2.06.95 (23/11): Semana/Mês ainda pulavam: o redesenho mexe só no que mudou, e no meio disso o navegador às vezes encolhia a rolagem e mandava um evento de rolagem que era guardado como posição. Agora só a rolagem feita por você (roda, trackpad, toque, teclado, barra) é guardada, e a posição é restaurada logo após desenhar.
- V2.06.96 (23/11): Fila: janela do projeto com as tarefas menores e cabendo (container query; some a regra antiga que escondia o responsável e quebrava a grade). Status parados (Aguardando cliente, Enviado, Aprovação, Stand by — `statusParado`) saem do planejamento e não ficam "atrasados" (mostram o status); Cancelado/Concluído sem aviso de prazo. Responsável Túlio em todas as tarefas sem responsável (e padrão das novas). Clicar num bloco de tarefa no Calendário abre o projeto já na tarefa, aberta e destacada.
- V2.06.97 (23/11): Agência e cliente: blocos (Infos, Clientes, Fee mensal, Nota fiscal, Time sheet, Tempo por projeto, Relatório do mês, Projetos) recolhem com chevron e mudam de ordem arrastando o ⋮⋮; ordem e recolhidos salvos para todos (partySecOrdem, partySecFechado). Cliente no padrão da agência: chip da agência em cima, nome grande, chip do cliente. Regra: agência e cliente seguem sempre o mesmo padrão.
- V2.06.98 (23/11): Fila: Semana não pula ao clicar em blocos (clique não conta mais como rolagem sua; rolagem durante o redesenho ignorada; Mês igual). Tarefas do projeto no tamanho exato do desenho (px), ícone gigante do painel corrigido. Hora da tarefa sem hora de entrega mostra ≈ a hora em que fica pronta pelo planejamento. Linha de entrega no Calendário (Semana/Dia): fina, azul, com o nome da tarefa, na hora da entrega (sem hora = 19h); arrastar muda dia/hora da entrega. Blocos de trabalho com o chip do cliente na cor dele (no lugar da sigla da agência); Google e Mês com o nome do cliente.
- V2.06.99 (23/11): Projeto: no topo, o chip do cliente (só o cliente, sem a sigla da agência) abre o cliente; trocar o cliente ficou no lápis ao lado.
- V2.06.100 (23/11): Tarefas do projeto não estouram mais a janela (status sem a setinha que roubava espaço; ▶ e seta flutuam no hover). Calendário em blocos de 15 min (início e fim em :00/:15/:30/:45; o que falta arredonda para 15). Agência/cliente: cabeçalho dos blocos no desenho do Tulio (⠿ · botão [v] · TÍTULO em negrito, bem juntos).
- V2.06.101 (23/11): Semana refeita sem rolagem lateral: mostra só os 7 dias da semana escolhida (título com as datas); setas, Hoje e arrastar para os lados no trackpad trocam a semana. Acaba com a causa de raiz dos pulos. Agência: tirado o "Clientes" repetido dentro do bloco Clientes.
- V2.06.102 (23/11): Pausas: pausa de app (WhatsApp…) que continuou com o computador parado só fica com o nome do app enquanto há registro; trecho sem registro ≥ 2 min vira "Sem registro" (pzReconciliar 3b); passada única em todas as sessões desde 16/11 (pzDividirV1, só divide, não acrescenta). Pausa em rotina/compromisso do Calendário não conta como distração nem ócio (resumo e relatórios; "Rotina/compromisso" à parte). Rotina fixa: grade com uma coluna por campo (nome limitado, × na mesma linha).
- V2.06.103 (23/11): Mês: rotina marcada "No mês" só na semana atual; desmarcada nunca. Tarefas do projeto mais fiéis ao desenho (fontes menores, previsto/hora sem itálico, ▶ e seta sempre visíveis). Calendário: filtro "Não rolou" (planejado que não aconteceu), desligado por padrão.
- V2.06.104 (23/11): Tarefas com texto menor (nome 12; resto 10). Entregas (deadlines) do projeto como faixa roxa entre as tarefas (⠿ NOME ··· DEADLINE data hora ×): vale para o bloco de tarefas acima; criar em "+ Deadline", renomear/mudar data e hora clicando, mover arrastando o ⠿; motor usa o menor entre o prazo da tarefa e o da entrega (⚠/Resolver). Calendário: linha roxa por entrega (arrastar muda dia/hora); linha azul por tarefa só se ela tiver hora própria. Guardado em projEntregas.
- V2.06.105 (23/11): App do Mac abre sempre ocupando a tela inteira (área visível, sem esconder Dock/menu).
- V2.06.106 (23/11): Sessão nova (registro) sempre puxa o tipo de trabalho da tarefa (ou da tarefa mãe) ou, sem isso, do projeto.
- V2.06.107 (23/11): Ócio não é mais "não produtivo": % produtivo = produtivo ÷ (produtivo + distração) em relatórios, barrinha da sessão/Resumo, metas, comparações e no guia das análises (`analiseGuia`); ócio aparece à parte como "fora do computador" (almoço, trânsito, buscar o Rafa). Tela bloqueada por mais de 1 h encerra a sessão sozinha no começo do bloqueio (`lockAutoEnd`/`lockCheck`); sessões de 16/11 (4h54) e 19/11 (9h41) corrigidas no banco (16/11 sem a parte vazia 02:39–03:58; manhã de 20/11 virou sessão própria). WhatsApp: tipo novo "Serviços" (categoria `servico`: plano de saúde, seguro, terapias, condomínio, contabilidade, lojas), bloco próprio em Contatos, fora do alerta de amigos e contando como ócio (não distração: pausa "WhatsApp Serviços"); 24 contatos reclassificados. Diretoria Braza.ag continua Amigo (não é a Brenda). Aviso "Recebido 100%, mas está Pago Parcial" (BTS AP 01, AP 02, FILME); projeto com pagamento fechado não conta mais o "restante" antigo do Notion como a receber.
- V2.06.108 (24/11): o + roxo de "Nova tarefa" e de "Deadline" no projeto virou botão (antes era só desenho; só o Enter funcionava). No Deadline, + com o campo vazio cria "ENTREGA 01"; na tarefa, foca o campo.
- V2.06.109 (24/11): to-do com hora ocupa no mínimo 30 min no Calendário e no Google (lembrete só com a hora também); "Encaixar" usa 30 min.
- V2.06.109 (24/11, Calendário): barra de capacidade do dia (feito · planejado · livre) no cabeçalho da Semana e no painel do Dia ("Cabe mais Xh"); horário livre de 1 h ou mais aparece tracejado na grade ("+ livre 1h"), clique abre o menu de criar; linha do agora com a hora escrita; "Empurrar para amanhã" no Dia de hoje (blocos fixados daqui para a frente e to-dos com hora vão para o próximo dia útil, mesmo horário).
- V2.06.109 (24/11, Contatos): coluna "Cliente / agência" com uma lista só (agências e clientes, com a etiqueta de cada um); dá para ligar qualquer contato de trabalho a agência ou a cliente, qualquer que seja o tipo (antes o tipo Agência só deixava escolher agência e os outros só cliente).
- V2.06.109 (24/11, Tarefas): hora do prazo da tarefa e da entrega (deadline) virou seletor de 15 em 15 min (o campo de hora escondido não abria no app do Mac); faixa da entrega na mesma grade das tarefas (DEADLINE embaixo do tempo, data embaixo da data, hora embaixo da hora); previsto "≈03:00" não corta mais.
- V2.06.109 (24/11, Tela inicial): painel "Tarefas de hoje" acima de Projetos ativos — o que o planejamento pôs hoje (de agora em diante), na ordem, com hora, tarefa, projeto, cliente, horas e ▶; to-dos com hora de hoje juntos; feito × planejado no cabeçalho; clique abre o projeto já na tarefa; recolhível; "Ver no Calendário".
- V2.06.109 (24/11, Projetos): card de projeto novo (inspirado no pin do Tulio) em Projetos ativos e no bloco Projetos do cliente/agência. Fechado: nome, barra de tarefas concluídas (%), status, prazo (Hoje/Amanhã/atrasado) e cliente. 1º clique: o card "se aproxima" (cresce com sombra) e abre com as tarefas (círculo marca feita/reabre), status editável, prazo e cliente; clique no título abre a janela do projeto. Botão "Resumo" no card aberto; saiu o botão Card (`pjcHTML` em view-shared.js).
- V2.06.110 (24/11): "Ver no Calendário" nas tarefas do projeto (abre a semana da próxima tarefa planejada). Projeto "A fazer" passa sozinho para "Em andamento" quando uma tarefa entra em andamento ou quando se inicia um registro nele (`iniciarProjetoSeAFazer`); corrigidos no banco APP PROMPT, NUVEM CHAT e ALBUM FOTO (CAMPANHA FINAL DE ANO já estava Em andamento).
- V2.06.110 (24/11): cards de Projetos ativos com pin (ícone) e "Trocar" na mesma linha; check verde e barra verde clara no card; "agora" refeito (chip verde pequeno). Tarefas de hoje: círculo para concluir cada tarefa — se a sessão estava nela, a sessão passa sozinha para a próxima tarefa da lista (`hj-feita`); to-dos também concluem ali.
- V2.06.110 (24/11): Tarefas de hoje no desenho do Tulio — concluída fica com a linha verde e círculo branco com ✓ (clique reabre), inclusive tarefas concluídas hoje que tiveram tempo hoje; em andamento = círculo com ponto verde + chip "Em andamento"; ▶ e chip antes do cliente, horas na ponta.
- V2.06.111 (24/11): verde #75EF86 em Tarefas de hoje (linha concluída, ✓, ponto e chip Em andamento) e no card de projeto (barra e ✓).
- V2.06.112 (24/11): Calendário — registrado por tarefa (não só projeto) e no mesmo desenho do planejado (chip do cliente · tarefa / projeto · hora · duração), com fundo na cor do cliente. Nova visão "Tarefas" (Gantt, `planoGanttHTML`): projetos ativos com as tarefas embaixo (recolhível), 21 dias a partir da segunda, barra = começo→fim pelo planejamento (cor do cliente; verde #75EF86 se concluída; ⚠ se passa do prazo; listrada se parada), linha roxa da entrega (deadline), bandeirinha do prazo da tarefa, setas de dependência, linha do agora; arrastar a barra para os lados muda o prazo em dias. Tela inicial: botão "Próximos prazos" (14 dias: deadlines, tarefas e projetos) ao lado de "Ver no Calendário"; depois das 19h30 a lista vira "Fim do dia" (feito hoje com % do plano, não rolou, prazos vencidos e "Empurrar para amanhã"; "Ver lista" volta).
- V2.06.113 (24/11): Calendário › Tarefas — rolagem do mouse/trackpad anda nos dias; pinça do trackpad (ou Ctrl/Alt + rolagem) dá zoom nos dias, mantendo o dia sob o cursor (fica salvo em planoGanttZoom); quantos dias aparecem acompanha o zoom.
- V2.06.114 (24/11): Calendário — só a entrega (deadline, roxa) vira linha na grade; as linhas azuis da hora de entrega de cada tarefa saíram.
- V2.06.115 (24/11): planejamento — bloco fixado à mão antes de a tarefa anterior (dependência) terminar só vale a parte depois dela (antes a Apresentação ficava antes dos DOOHs); tarefa que passaria da entrega pelo limite de 8 h/dia usa as horas livres do dia além do limite até a entrega (antes sobrava "livre" no dia e o bloco ficava vermelho).
- V2.06.116 (24/11): regra do Tulio — o planejado não divide uma tarefa por causa de outra: só rotina, compromissos e fim do dia dividem. A fila põe a tarefa inteira depois do bloco fixado de outra tarefa (`andar` com contiguidade; teste novo). Ao soltar um bloco por cima de outra atividade fixada, pergunta: empurrar para depois (inteira, sem dividir) ou deixar onde está; Cancelar volta.
- V2.06.117 (24/11): Calendário à prova de erro (`js/plano-seguro.js`, novo) — (1) porta única dos blocos fixados: nada inválido/órfão entra (sem projeto/tarefa, tarefa concluída, hora ou data sem sentido; horas em 15 min; não passa da meia-noite); (2) empurrar sem choque numa conta só (`planoEmpurrar`, pula rotina e compromissos, vai inteiro para o próximo dia útil se não couber); (3) cada ação do Calendário é UM passo do desfazer, volta tudo se der erro no meio, aviso "Desfazer" + botão ↶ no cabeçalho e Ctrl+Z cobrem blocos, bloqueios, rotina e entregas; (4) botão "Plano" no cabeçalho: diagnóstico (bloco que sobra, fixado antes da dependência, tarefa de outra pessoa/parada, dependência em volta, choque entre blocos, prazo/hora inválidos) com "Corrigir" em 1 clique; (5) se o cálculo quebrar, mostra o último plano bom e um aviso em vez de tela vazia; cada bloco desenha isolado. Verde de concluído/positivo único **#77DB89** em todo o app (texto verde sobre fundo claro usa o tom escuro `--ok-ink` para continuar legível). Gantt: zoom até 720 px/dia, nome ao lado da barra quando não cabe, grade de horas (10h–18h) e abre em hoje nos zooms altos. Testes novos (`tests/plano-seguro.test.js`, 400 cenários aleatórios conferindo: sem sobreposição, dependência, tarefa inteira, só em horas livres, horas = o que falta).
- V2.06.118 (24/11): Calendário e integração — tela inicial: cartão "Agora/Próximo" (a atividade do plano que está rolando ou a mais perto, com ▶ e atalho ao Calendário) e chip do plano (aparece só com aviso; clique conserta); Dia: % no dia quando passa de 80% (amarelo) e de 100% (vermelho); Semana: linha com feito · planejado · livre e aviso de semana cheia; Mês: cor do cliente; menu de criar horário ganhou "Entrega" (marca o deadline do projeto); botão "Tarefas" no Dia/Semana abre bandeja para arrastar a tarefa até o horário (vira bloco fixado, troca o fixado antigo e empurra quem estava ali, desfaz num passo); clique na barra do Gantt abre a tarefa no projeto; dicas do plano agora têm campo de minutos para tarefa sem tempo previsto (some depois de digitar). Contatos do cliente BRENDA passaram para a agência BRENDA (dados). Arquivo novo `js/plano-extras.js`.
- V2.06.119 (24/11): Calendário › Tarefas — o Gantt agora anda com a rolagem de verdade (trackpad para os lados e para cima/baixo, roda, barra), como as outras telas: faixa de 60 dias para trás e 180 para a frente, abre em hoje (zoom grande) ou na segunda da semana; setas ‹ › andam uma semana e "Hoje" volta; o título mostra o mês que está na tela; Ctrl/Alt + roda e pinça continuam dando zoom (mantém o dia sob o cursor). Novo em todo o Calendário (Gantt, Dia, Semana e Mês): segurar a barra de espaço com o mouse em cima vira a mãozinha (estilo Illustrator) — arrastar anda na tela sem mexer em bloco nenhum; fora do Calendário o espaço continua normal.
- V2.06.120 (24/11): tela Hoje — saiu o "Resumo do dia" (bruto/trabalho/pausas, meta e lacunas) e o cartão AGORA da lista de Tarefas de hoje; o box de Registrando ganhou a linha "No plano agora / Depois no plano: tarefa · hora"; painéis recolhidos (Projetos ativos, Tarefas de hoje) não mostram mais a linha do cabeçalho sobrando.
- V2.06.121 (24/11): Extratos — o vínculo automático de gasto fixo agora também reconhece a pessoa/empresa pelo CPF/CNPJ (além do nome) e aceita regras combinadas à mão (`bankPagadores`: nome, doc, gasto). Primeira regra: KM PSICOLOGIA LTDA → "Psicóloga (Alice)" (R$ 275, Pix de 24/11); quando o Pix entrar no extrato, liga sozinho a esse gasto todo mês.
- V2.06.122 (24/11): Modo foco — o Claude (app e claude.ai) entra na lista que o app do Mac esconde e pergunta antes de abrir durante o foco, sem pausar a sessão (ferramenta de trabalho); lista editável em `focoApps`/`focoSites`. Ao ligar o foco, a janela lista todos os apps e sites com caixinhas (marcados = escondidos; lembra o que você desmarcou) e só o marcado vai para o Mac. Depende do app de Mac receber a lista (não compilado aqui).
- V2.06.123 (24/11): Retomar a sessão e "Computar o tempo pausado?" — o intervalo escolhido agora sai das pausas da sessão original antes de virar um lançamento (antes ficava duplicado no mesmo horário e o salvamento era recusado com "já está em outra sessão"); o fim do lançamento é o instante em que você deu play, não o de quando respondeu.
- V2.06.124 (24/11): Corte de trechos (`js/corte.js`) — ao retomar depois de pausa longa abre uma faixa com os apps usados; arraste em área vazia para criar trecho, "Cortar no cursor" (C) divide em dois com alças próprias, alças redimensionam, arrastar o meio move, lixeira apaga, ímã nas bordas dos apps (Option solta), dica do app/arquivo ao passar o mouse, tarefa sugerida pelo arquivo, setas/Delete/N/S/⌘Z; trechos nunca se sobrepõem e saem da sessão de origem. Botão "Ajustar tempo" na sessão em andamento abre o mesmo corte sobre a sessão toda. Ainda não está nas barras do dia nem nas sessões já registradas.
- V2.06.125 (24/11): Corte de trechos, 2ª rodada — zoom na faixa (+/−/0, Ctrl+roda; roda anda para o lado), trechos sem atividade listrados e botão "Tirar ociosos" (I; respeita o limite de ociosidade das Preferências), prévia de minutos por tarefa, "Desfazer" no aviso depois de computar, e botão de tesoura em cada sessão da lista do dia (aparece ao passar o mouse) abrindo o mesmo corte.
- V2.06.126 (24/11): Calendário — (1) fim do dia: se o que sobra de uma tarefa depois do expediente é até 1h, o dia estica e ela termina nele (nunca por cima de rotina ou bloco de outra tarefa); mais que isso vai inteira para o próximo dia. (2) Ao puxar um bloco para depois das 19h ele fica onde você soltou (até 1h sem perguntar; acima disso pergunta se mantém ou divide) e o pedaço da mesma tarefa que sobrava lá na frente some. (3) Ao soltar um bloco que o plano não vai usar (a tarefa espera outra), avisa na hora e oferece "Tirar a espera de …". (4) A pergunta "Mexer nas outras atividades?" ignora blocos fixados invisíveis (que esperam outra tarefa), que davam a falsa batida em tudo.
- V2.06.127 (24/11): Calendário — (1) o plano preenche buracos: tarefa sem dependência e sem bloco fixado que cabe inteira num horário livre mais cedo vai para lá (nunca divide, nunca passa o limite de horas do dia, não entra no meio de outra tarefa dividida); (2) todo bloco que espera outra tarefa diz "depois de X" (na linha e na dica); (3) bloco fixado que o plano não usa aparece tracejado com o motivo ("não vale: espera X terminar" / é de outra pessoa / parada), com × para soltar e pode ser arrastado.
- V2.06.128 (24/11): Calendário (Semana) — o que cai no mesmo horário agora divide a largura lado a lado (ex.: to-do "Marcar Psiquiatra" dentro de um bloco de trabalho), em vez de entrar em cascata por cima.
- V2.06.129 (24/11): Horas digitadas — hora da entrega (tarefa e entrega do projeto) agora é campo de digitar, em vez de menu; valores quebrados arredondam para 15 em 15 min. O mesmo para a previsão em horas de trabalho (tarefa e projeto).
- V2.06.130 (24/11): (1) "Não rolou" virou botão (desligado por padrão): ao ligar, esmaece o calendário e mostra o plano da manhã por cima — verde = rolou, amarelo = não rolou como planejado mas houve trabalho no projeto depois, vermelho = não rolou e nada foi feito depois (a classificação é por projeto). (2) Motor: blocos fixados de quem espera uma tarefa (ex.: OOHs/DOOHs esperando KV Curitiba) não seguram mais o horário dessa tarefa — antes o Curitiba ia para 12h30 em vez das 9h.
- V2.06.131 (24/11): Rotina fixa com pin — inegociável (fixado: Rafa, buscar, levar à escola, acordar/arrumar, volta) × maleável (almoço, jantar, academia). Pin no bloco do Calendário (aparece ao passar o mouse, com dica) e coluna "Fixo" em Rotina fixa; clicar troca e vale para o bloco todo (`pin` na regra; padrão em `PL_MALEAVEL`; bloco novo nasce fixado). Motor: quando uma tarefa não cabe até a entrega nem usando as horas livres além do limite, tenta de novo usando também o horário dos blocos maleáveis (`janDe(…, solto)`), só se adiantar; o bloco maleável usado aparece esmaecido com a dica "o plano passou por cima". Inegociável nunca é usado. Teste novo em tarefas-prazo; o teste aleatório conta o maleável como horário livre.
- Testes: +2 (bloco fixado de quem espera não segura o horário de quem é esperado).
- V2.06.132 (24/11): Calendário — botão "Cor do cliente" (desligado por padrão): o planejado fica preenchido com a cor do cliente, com texto branco ou preto conforme a legibilidade e o chip do cliente invertido; o registrado continua como está (contorno e fundo clarinho).
- V2.06.133 (24/11): Dica ao passar o mouse redesenhada (opção 4 escolhida pelo Tulio): lilás clarinho com borda, título em azul do app, seta apontando para o elemento; ancorada no elemento (barras e blocos grandes seguem o mouse), aparece após 300 ms, troca na hora entre elementos vizinhos e some ao clicar/rolar; funciona no modo escuro. Varredura automática: todo `title` vira essa dica (sem a dica nativa do sistema) e botões só com ícone, datas e horas usam o aria-label; o elemento mais perto do mouse ganha. Manual: data e hora de entrega das tarefas agora dizem o que são ("Entrega da tarefa" / "Hora da entrega", com data, hora e quanto falta).
- V2.06.134 (24/11): cartão de hover do Relatório de produtividade (colunas) no mesmo padrão da dica nova: lilás com borda, título azul e o mesmo tamanho de letra (o Tulio prefere a letra menor ao título grande antigo).
- V2.06.135 (24/11): Combinado do plano — o planejado de HOJE não anda mais com o relógio nem é empurrado pelo registrado: é montado desde o começo do dia, com o que faltava de cada tarefa ao começar o dia (o registrado de hoje corre em paralelo); nada pula para outro horário ou dia ao longo do dia (antes, às 18h45 o KV Curitiba de 2h pulava para amanhã). Pedaços de bloco fixado que ficavam "antes de agora" e viravam fantasma também somem com isso. Calendário: ao arrastar um bloco para outro dia ele flutua com o mouse (cópia que segue o cursor; o original fica esmaecido) em vez de ficar preso na coluna de origem. Testes ajustados à regra nova e 1 teste novo.
- V2.06.136 (24/11): bloco fixado maior que o que a tarefa precisa encolhe sozinho ao tamanho dela (só no cálculo; o salvo não muda) e o horário que sobra fica livre — o próximo trabalho solto sobe e encosta nele. Some o bloco tracejado "o plano não usa" desse caso (ex.: KV Curitiba fixado com 2h que pelo histórico leva menos). O aviso "bloco fixado maior que a tarefa" do diagnóstico deixa de aparecer, porque o conserto passou a ser automático.
- V2.06.136 (cont.): vários pedaços da mesma tarefa (2, 3, quantos tiver) — o que fica solto encosta no bloco fixado que você puxou, somando as horas ali, e some dos outros dias; não passa por cima de outras tarefas já colocadas (desvia inteira, sem dividir). Regra da tarefa inteira agora também olha os dias do meio (nenhuma outra tarefa entre dois pedaços em dias diferentes). Teste novo.
- Testes (24/11): `tests/regras-plano.test.js` — uma regra combinada do planejamento por teste (14 casos, semana sem feriado e rotina controlada): plano de hoje parado; registrado em paralelo; tarefa inteira; limite de 8 h; fim do dia; dependência; rotina inegociável × maleável; bloco fixado que encolhe; pedaços soltos encostando no puxado; preencher buracos; nada no passado/fim de semana/de outra pessoa; nada sobreposto; caso real do KV Curitiba; dois fixados da mesma tarefa.
- V2.06.137 (24/11): Calendário — prévia ao arrastar: enquanto você segura um bloco planejado, os outros blocos da mesma semana (ou do dia, no Dia) deslizam suavemente para onde vão ficar se soltar ali; os mais perto andam primeiro e cada seguinte espera 1/24 s; os que sairiam do dia ficam esmaecidos. Usa a mesma conta do soltar (empurra fixados que batem e refaz o plano) sem gravar nada (`tkMotor(…, { pins })` não usa nem guarda o cache). Outras semanas não animam. Respeita "reduzir movimento" do sistema. Teste novo.
- V2.06.138 (24/11): Calendário — edição: (1) puxar a borda de um bloco de tarefa segurando ⌘ muda também a previsão da tarefa (a janelinha mostra "Previsão da tarefa: 2h → 3h" e, sem ⌘, avisa "Segure ⌘…"); (3) ímã: o bloco gruda na borda do vizinho e da rotina a até 20 min, Option segurado solta o ímã (a janelinha avisa; ⌘ ficou para a previsão para não brigar); (4) clique direito no bloco planejado: fixar aqui / soltar, mover para o próximo dia útil, iniciar cronômetro, marcar a tarefa como feita, abrir a tarefa, fixar o dia inteiro, soltar os fixados do dia; (5) teclado: com UM bloco selecionado (Shift + clique), ↑/↓ movem 15 min e Shift + ←/→ trocam de dia útil; (6) botão de pin no cabeçalho de cada dia: fixa todos os blocos do dia como estão, e com o dia fixado solta todos; (7) a dica do bloco diz por que ele está ali (você fixou, continua o fixado, espera X, fila depois de Y, encaixado num horário livre, primeiro da fila — com a entrega), se passou por cima de rotina maleável e se o dia foi esticado. Janelinha do arrastar no estilo da dica nova. Teste novo.
- V2.06.139 (24/11): (1) pedaços fixados da mesma tarefa no mesmo dia com horário livre entre eles (ex.: almoço encolhido) — o de trás sobe e encosta no da frente, sem pular por cima de outra tarefa fixada (ARG 60s no dia 26); (2) arrastar não seleciona mais texto; (3) levando para outro dia, a cópia que flutua tem as cores do bloco e o original fica quase invisível (antes parecia estar nos dois dias). Teste novo.
- V2.06.140 (24/11): Fila de ajustes + teste de "brincar". Fila: (1) chips da barra da semana (Relatório do Time Sheet) com o cliente antes: [LEVE] CAMPANHA…; (2) "Cortar bloco" no menu de arrastar sobre a faixa da sessão (abre o corte só naquele trecho) e a faixa do Zoom também aceita arrastar para cortar/transferir; (3) chip "Outro projeto" da sessão com borda contínua fina (a cor faltava) e destaque no hover; (4) chip do cliente nos blocos com "Cor do cliente" segue a regra do cliente (cor e texto), com contorno leve; (5) alça de 6 pontinhos para reordenar tarefas do projeto; (6) tarefa "Sem pressa" (botão nas opções da tarefa): vai depois de todas as outras e anda conforme entram novas; com entrega, volta ao normal 2 dias úteis antes; (7) "Esconder canceladas" na lista de tarefas. Calendário: o pedaço fixado da mesma tarefa empurrado para depois de outra volta a encostar no bloco da manhã quando há horário livre logo depois dele; cópia flutuante com as cores do bloco (invólucro .pl-grade). Erros achados pelo teste `tests/brincar-plano.test.js` (sessões aleatórias de edição com as contas da tela) e corrigidos: empurrar para o próximo dia caía em cima de outro fixado; ordenação de fixados por texto ("9.5" depois de "14"); "fixar o dia" salva o dia exatamente como aparece; fixados sobrepostos da mesma tarefa viram um; sobra sem motivo é aparada e o plano refeito; pedaços divididos pelo plano apontam para o fixado salvo.
- V2.06.141 (24/11): Calendário com "Cor do cliente" no desenho do Tulio — o texto segue a cor de texto definida no cliente (senão preto/branco pela leitura); chip do cliente invertido (fundo na cor do texto, letra na cor do cliente); tarefa em destaque; projeto em caixa alta à direita (até 2 linhas); × num quadradinho na cor do texto; linha "Começo Est. 09h00 - Duração Est. 02h00" e "Depois de X" quando espera outra tarefa. Aviso "campo before (notices) não foi salvo": aceitar sugestão de pausa/encerrar gravava uma cópia da sessão no aviso, sem coluna no banco — tirado (a cópia já fica no histórico de correções da sessão). Banco: colunas novas em tempo_tasks — sem_pressa (o botão "Sem pressa" da V2.06.140 não salvava por falta dela) e tipo. Tarefa fixa "Reuniões" (tipo reuniao): uma por projeto, sem prazo, fora do planejamento e do % do card; registro com tipo de trabalho "Reunião" sem tarefa entra nela sozinho (cria se faltar), ao abrir o app e a cada mudança; botão "Tarefa de reuniões" na lista de tarefas do projeto. Teste novo.
- V2.06.142 (24/11): Fila — alça de 6 pontinhos na mesma linha do nome da tarefa; status abreviado na lista fechada ("Em andam.", "Aguard. cliente"; nome inteiro na dica e no seletor); blocos com "Cor do cliente": só o título até ~40 px de altura, começo/duração a partir daí e "Depois de X" a partir de ~58 px, projeto em 2 linhas equilibradas (text-wrap: balance) e escondido quando o bloco é estreito (container query < 210 px), × de soltar só ao passar o mouse. Mais: ao passar o mouse num trabalho planejado os outros blocos esmaecem e só os da mesma tarefa ficam normais (planejados e registrado dela); no lugar das listras em cima/embaixo, só um contorno fino azul no bloco.
- V2.06.143 (24/11): Novo projeto/editar — saiu o campo "Tipo" (repetia o Tipo de trabalho; o fluxo de vídeo pré-montado agora é oferecido quando o tipo de trabalho é animação/motion/vídeo); Prazo marcado como opcional (projeto pode não ter prazo final) e com campo de hora ao lado (coluna nova tempo_projects.deadline_time; sem hora = fim do expediente; o planejamento usa a hora). Mais: caixinha "Sem prazo final" (esconde e apaga data, hora e o prazo original); bloco com "Cor do cliente": × só ao passar o mouse, no canto, e a linha de cima na largura toda.
- V2.06.144 (24/11): Tarefas do projeto — linha "Reuniões" nas mesmas colunas das outras (ícone ao lado do nome, "Tarefa fixa · só soma o tempo", chip Fixa, trabalhado, "sem prazo", ▶); painel de opções da tarefa aberta refeito: grupos com rótulo pequeno (Status / Tipo de trabalho / Depende de) na mesma altura, ações à direita (Sem pressa, + Subtarefa, + Ajuste, lixeira); "Segue o projeto" virou caixinha que liga e desliga (antes só dava para voltar a seguir); saiu o ícone de camadas. Calendário: nada da grade passa mais por cima das janelas (a linha de entrega tinha camada acima delas). Desenho do Tulio (artefato): Reuniões com o ícone depois do nome e chip Fixa branco; "Amanhã" em #FFAA16; opções da tarefa com linha fina separando, grupos espalhados na largura, divisória e ações embaixo (lixeira com borda como os outros botões); entrega como uma pílula arredondada recuada, com fio e losango em cada ponta, nome como digitado.
- V2.06.145 (25/11): Corte de trechos (Cortar bloco / Ajustar tempo) usa as cores originais de cada programa/site, as mesmas da Sessão atual e dos relatórios (antes tinha paleta própria). Fundo da faixa liso; só os vãos sem atividade ficam listrados (antes a faixa toda era listrada, parecendo pausa). Recentes do Time Sheet: menos espaço vertical, linhas de dentro (tarefa, sessões) nas mesmas colunas do projeto (data, nome, tipo, duração), total da tarefa na coluna da duração, sem linhas tracejadas (inclusive a etiqueta "editada"). Visual no padrão do app: nome do projeto em negrito, cliente como etiqueta colorida (como nas tabelas), contagem de sessões discreta ao lado, controles compactos, cartões com sombra leve ao passar o mouse.
- V2.06.146 (25/11): Relatórios numa seção só, em grupos — PJ (Financeiro, Produtividade, Uso de programas), PF (Financeiro), Filho (Despesas e dias, novo: gasto mês a mês, parte da Amanda, recebido, diferença, saldo acumulado e dias com você), Relatórios (semanal, mensal e mais) e Geral (Metas); cada grupo lembra a última aba aberta. Recentes do Time Sheet: sem nome de tarefa repetido (Aglomerado sem cabeçalho; Cronológico com cabeçalho e sessões só com horário, tipo e duração).
- V2.06.147 (25/11): Recentes sempre aglomerado (sem botões Cronológico/Aglomerado); sessões de uma tarefa aparecem como "Sessão 01, 02…" (com selo editada), sem repetir nome, cliente e projeto; linha clarinha entre sessões e fundo cinza bem claro no grupo.
- V2.06.148 (25/11): voltou a aparecer a hora da entrega nas tarefas e no deadline (o campo de hora tinha ficado invisível por herdar o estilo do campo de data).
- V2.06.149 (25/11): + Nova tarefa e + Deadline saíram da lista e viraram um bloco separado, embaixo.
- V2.06.150 (25/11): paleta única dos gráficos (GRAF_CORES em colors.js, tons médios, nada escuro; cores escolhidas escuras são clareadas só no desenho) aplicada em faixas de registro, programas, corte, Financeiro, PF, Produtividade, Análises (tela e PDF com capa clara) e barras; relatórios no mesmo padrão (cartões sem listras, insights neutros, colunas do PF iguais às do app). Relatório PF: rosca mostra toda categoria com 1% ou mais e junta só as menores (a dica lista quais); tabela com valores curtos (exato na dica) e gráfico de linha da evolução ao passar o mouse na categoria. Deadline: pílula alinhada à coluna das tarefas, puxador só no hover, nome com ~75% mais espaço e crescendo com o texto. Recentes: sem linha embaixo do projeto fechado. Cronômetro: 3 botões numa linha e 'Continuar de onde parou' numa linha. Avisos resolvidos por outro caminho saem sozinhos (pausa já cortada/sessão encerrada, sessão apagada, reembolso já pago/com valor, Alice já marcada). Testes: paleta, dica com gráfico, avisos; teste de fumaça com todas as telas e dados reais.
- V2.06.151 (25/11): barras dos relatórios com cor de cliente/agência passam pela paleta (escuras clareadas); destaque de hover dos gráficos em cinza do app.
- V2.06.152 (25/11): Tarefas de hoje no layout do Tulio: etiquetas alinhadas com o botão Próximos prazos, tempo "(estimado)" alinhado com Ver no Calendário e o play com borda no fim da linha.
- V2.06.153 (25/11): lista de tarefas do projeto sem a coluna Responsável (tarefa de outra pessoa fica com a linha cinza clara; o Responsável aparece nas opções, embaixo do Status); todas as grades da lista realinhadas em 6 colunas; nada vaza pelas bordas da lista (faixa da Reuniões e linha do deadline) e deadline no começo/fim da lista ganha espaço para não encostar na borda arredondada.
- V2.06.154 (25/11): Relatórios viram um grupo do menu (depois de Filho, antes de Geral), um item por relatório: Receita PJ, Produtividade, Uso de programas, Gastos PF, Gastos e dias do Rafa, Análises e Metas (cada um com dica no menu); saem as abas de grupo do topo.
- V2.06.155 (25/11): Gastos PF: passar o mouse em qualquer parte da linha da tabela mostra a evolução da categoria (num valor, o exato); clicar deixa o gráfico parado num cartão maior, com o valor de cada mês ao passar nas bolinhas; fecha no X, clicando fora ou com Esc. Vale também para a rosca.
- V2.06.156 (25/11): Análises redesenhadas: resumo com a frase principal em destaque; cartões de número com meta (✓/✕) e tendência; gráficos na paleta do app (colunas empilhadas, linha com área e valores, barras com trilho); cada item com título em negrito e o texto depois, números realçados; seções em cartões com ícone e contagem; prioridades e sugestões numeradas; sugestões anteriores com selo Seguiu/Em parte/Não; comparações e metas em blocos; brechas, integrações e ideias recolhidas; atalhos para as seções no topo; PDF no mesmo visual (capa clara).
- V2.06.157 (25/11): Análises com dados do app: evolução das análises do mesmo tipo (horas e % produtivo por semana/mês), gráficos por hora do dia e por dia da semana do registro quando o relatório não traz, cores fixas para Produtivo/Distração/Ocioso; comparar com outra análise (tabela com diferença verde/vermelha, do registro do app); metas com barra de progresso (as do período seguinte ao vivo, redesenhando a cada minuto); prioridades e sugestões com botão + To-do; nomes de projeto viram link. Guia das análises (analiseGuia no banco) pede item no formato 'Título: até 2 frases', quebrando em mais itens em vez de cortar informação.
- V2.06.158 (25/11): Metas da análise sem quebra (ícone em coluna estreita, meta e resultado corridos, barra no lugar do resultado repetido); resumo sem listra lateral (tela e PDF). Guia das análises: semanal curta (2 frases, 4–6 números, 2–3 gráficos, só Produtividade, Projetos e Prioridades) e mensal completa e detalhada (todas as seções, 4–5 gráficos, comparações); trimestral em diante com foco em tendência.
- V2.06.159 (25/11): sugestões das análises: aviso de cronômetro esquecido (3 h sem nenhum sinal do Mac — mouse, teclado ou troca de programa —; mexendo o mouse é trabalho e não avisa; cortar no último sinal ou manter; some quando o Mac volta a registrar); aviso de dia útil quase sem registro depois das 19h (lançar horas manuais ou 'não trabalhei'; some quando as horas entram); Reembolsos mostra há quantos dias o reembolso mais antigo espera o plano (dica lista cada um).
- V2.06.160 (25/11): subtarefas por programa: na janelinha da subtarefa escolhe os programas/sites dela (ex.: Photoshop e Illustrator = Preparar telas; After Effects = Animar 2D; Magnific = Gerar IA; Meet = Reunião); na janelinha da tarefa mãe aparece a sugestão (tempo das sessões da tarefa/projeto nesses programas) com Aceitar (vira sessão da subtarefa) e Ignorar; pontinho na seta da tarefa quando há sugestão. Modo foco no Mac: depois dos 10 min o app de distração volta a ser escondido e pergunta de novo; da segunda vez no dia aparece 'Liberar por hoje' (vale até meia-noite; no dia seguinte bloqueia de novo). Cronômetro esquecido só avisa sem sinal do Mac (mouse mexendo é trabalho).
- V2.06.161 (25/11): Fila de ajustes dentro do app: ⌃⌥F (de qualquer tela; no Mac, de qualquer programa, e no menu da barra) abre a janelinha para escrever o ajuste e colar prints (⌘V; o print copiado com ⌃⇧⌘4 já entra sozinho no Mac); vai para a tabela tempo_ajustes; tela 'Fila de ajustes' no menu Geral com os abertos numerados e os feitos (com a versão). O Claude lê a fila daqui quando você pede.
- V2.06.162 (25/11): Fila de ajustes: editar um ajuste já enviado (texto e prints). Doc: to-dos e itens curtos no Calendário não ficam mais um por cima do outro (o que ocupa ~20 min na tela conta assim para dividir a largura); 'Terminei uma etapa' na sessão atual (dá nome ou escolhe subtarefa; o tempo desde a última marca vira sessão da subtarefa e o cronômetro segue; lista de etapas de hoje com horário e duração); Chrome em site fora da lista conta como Chrome › Outros sites (sem guardar o título) e o Mac pergunta se quer registrar um site quando ele passa de 1 h em 3 dias. Agulha do 'agora' por cima de tudo, em grafite com contorno branco. Análises agendadas: semanal curta e mensal completa também nos prompts das tarefas agendadas.
- V2.06.163 (25/11): Calendário: to-dos e rotina maleável ficam por cima dos blocos (fundo translúcido, contorno inteiro), sem espremer o bloco de baixo: entram um pouco recuados e podem cobrir o corpo do bloco; se cairiam em cima do texto dele (topo, ~44 px), ficam na metade da direita; se mesmo assim não couber, dividem a largura no meio. Rotina fixada continua de fundo.
- V2.06.164 (25/11): to-dos por cima de outros to-dos: o de cima começa logo depois de onde termina o texto do de baixo (texto curto = sobra mais espaço); se o texto do de baixo é grande e não sobra espaço, os dois dividem a largura no meio (o de baixo quebra o texto); bloco de trabalho continua: metade da direita se cair no texto dele.
- V2.06.165 (25/11): Calendário: blocos de baixo deixam uma calha de 7% à direita (como no Google Agenda), por onde os to-dos de cima passam; item de cima sem nada embaixo ocupa como bloco comum; to-do em cima da rotina começa depois do texto dela (nome e horário); fundo dos itens de cima mais claro (o de baixo aparece de leve), caixinha colada no texto e texto inteiro (quebra em vez de cortar).
- V2.06.166 (25/11): Subtarefas dentro da sessão (`js/subtarefas-sessao.js`, novo). Na janela da sessão (Sessão atual / Editar sessão), antes das Notas, seção "Subtarefas": (1) barra "Por subtarefa" com a sessão inteira (cada pedaço na cor da subtarefa; pausa listrada; mesmo o começo que já foi para uma subtarefa continua aparecendo, `sbJanela`), arraste para marcar um trecho (clicar num pedaço marca ele todo; Shift soma outro trecho); (2) "Programa › Subtarefa": escolher um programa (só o tempo dele, dentro do trecho marcado se houver) e a subtarefa (ou "+ Nova subtarefa…"), com prévia ("Vai mover 18min de Photoshop (10:12–10:40) para Preparar telas") e "Lembrar" (liga o programa à subtarefa para as sugestões de V2.06.160); dá para pintar de novo por cima e devolver para "Sem subtarefa"; cada ação tem "Desfazer" próprio (também com a sessão rodando); (3) bandeirinha "Terminei uma etapa" refeita: diz qual etapa terminou (nova ou existente), qual é a próxima (fica como "Etapa atual", também no card da sessão) e, se quiser, a hora em que terminou; ao encerrar a sessão a etapa atual fecha sozinha (com "Desfazer"); (4) botão "+ Subtarefa" cria a subtarefa na hora; clicar numa cor/chip escolhe o destino. Motor único `sbPintar` (um horário, uma sessão; buraco vira "movido" e não pausa; usado também pelo "Terminei uma etapa"). Correção: mover tempo pelas faixas dentro da janela da sessão agora atualiza a lista de intervalos do formulário (antes o "Salvar" podia devolver o trecho que tinha saído). Chip de pausas "Em subtarefas" separado de "Outro projeto". Testes novos em `tests/subtarefas-sessao.test.js`.
- V2.06.167 (25/11): Subtarefas na sessão agora só DIVIDEM: marcar um trecho, um programa ou "Terminei uma etapa" com uma subtarefa não tira mais o tempo da sessão nem da tarefa (a sessão, as faixas de programa e os totais ficam inteiros). A marcação fica em `tempo_settings.sbDiv` {sessão: [{a,b,sub}]}; `sbSubMs(sub)` dá o tempo da subtarefa (usado nas linhas de subtarefa em Projeto e Tarefas e na lista "Etapas de hoje"). Botão "Mover" virou "Marcar". "Desfazer" agora fica fixo na seção (faixa embaixo, até fechar a sessão), além do aviso rápido; vale também para "Terminei uma etapa" e para o fechamento ao encerrar. Ao abrir uma sessão, trechos que a versão anterior tinha "levado" (notas "Movido de outra sessão", subtarefa da mesma tarefa, dentro da janela da sessão) voltam para a sessão e viram marcação (`sbReintegra`). Testes reescritos.
- V2.06.168 (25/11): Seção Subtarefas da sessão reorganizada: barra no topo; embaixo, à esquerda a lista de subtarefas (clique escolhe; tempo de cada uma; botão "Detalhes" abre renomear e apagar) e à direita o "Marcar". Chevron ao lado do título esconde/mostra a barra e os menus (lembrado em `sbFechado`; fechado mostra só um resumo). Apagar subtarefa: some das marcações, sessões dela passam para a tarefa mãe, com Desfazer. Reintegração do que a versão anterior tinha "levado" ficou mais tolerante (trecho dentro da janela da sessão ou encostado nela, mesmo se o buraco virou pausa comum).
- V2.06.169 (25/11): "Detalhes" da subtarefa (na seção Subtarefas da sessão) agora abre uma janela: nome (renomear), tempo registrado, nº de trechos e sessões, programas usados nesse tempo (barras), programas associados (adicionar/tirar), lista de registros (dia, hora, tempo, em qual sessão) e Apagar (com Desfazer). Edição inline saiu. Recuperação: buracos "movidos" para o mesmo projeto cujo lançamento de destino não existe mais (tempo que tinha se perdido numa versão anterior) voltam para a sessão ao abri-la, marcados com a subtarefa citada no histórico da sessão (`sbReintegra`, parte 2). Subtarefa continua contando dentro da tarefa mãe; a divisão aparece só na seção Subtarefas.
- V2.06.170 (25/11): Programa associado à subtarefa já aplica sozinho. Janela "Detalhes": as SUGESTÕES vêm primeiro (programas usados nas sessões da tarefa, do que mais ao que menos tempo; clique associa), depois os associados. Associar divide as sessões da tarefa na hora (`sbAuto`/`sbDivsEf`, sem tirar tempo de ninguém). Regras: o que o usuário marcou à mão (barra, Marcar, etapa, "Sem subtarefa") vale mais que o programa e continua mesmo se o programa mudar; um programa fica em UMA subtarefa da tarefa (`subAssocia`): se passar para outra, vale a nova. Marcar um trecho que o programa já dava "fixa" o tempo (prévia avisa). A sugestão com "Aceitar" na janela da tarefa mãe (que tirava o tempo da sessão) saiu.
- V2.06.171 (25/11): Fila de ajustes: (1) Sessão atual: sem o campo "Notas da sessão" no cartão; botões menores, em grade que preenche a largura, com Pausar e Encerrar lado a lado no começo (depois Terminei uma etapa, Trocar de projeto, Ajustar tempo, Início pelo log, Foco, Abrir sessão atual). (2) Seção Subtarefas da sessão: lista resumida (nome, minutos e Detalhes pequeno) com rolagem. (3) Aviso "Começar X? / Detectada atividade no Y": agora mostra a hora em que a atividade começou; some sozinho se a sessão já roda há mais de 1 h ou se a sessão atual já cobre a atividade; novo botão "Juntar à sessão atual" (puxa o início da sessão rodando para a hora da atividade e tira o aviso; reabrir devolve a provisória).
  PROPOSTA (aguardando OK do Tulio, precisa de atualização do app do Mac): "avisar para salvar". O app do Mac já vê programa, documento e pasta de cada registro. Ideia: (a) saber se o arquivo está sem salvar: título da janela com * ou •/"Untitled/Sem título/New Project" e atributo de janela editada (AXEdited) pelo Accessibility; (b) contar só o tempo EM QUE VOCÊ ESTÁ TRABALHANDO NAQUELE ARQUIVO (programa em primeiro plano + mouse/teclado), então arquivo aberto parado não gera aviso; (c) aos 20 min sem salvar, notificação com [Salvar] [Daqui a 5 min] [Não avisar sobre este arquivo]; se ignorar, repete a cada 5 min enquanto continuar trabalhando nele; (d) [Salvar] manda ⌘S ao programa e, se o arquivo é novo/sem título, abre o Salvar como já na pasta do projeto; (e) mais insistente no Photoshop e no Cinema 4D (não salvam sozinhos); Illustrator e After só avisam enquanto o arquivo for novo/sem título (depois o autosave cuida); (f) "não avisar para este arquivo" fica guardado por caminho/nome.
- V2.06.172 (25/11): FEITO "avisar para salvar" (precisa do app do Mac atualizado). O Mac conta só o tempo em que você trabalha no arquivo (programa na frente + mouse/teclado nos últimos 60 s) e, aos 20 min sem salvar, mostra um painel pequeno no canto da tela, sem tirar o foco do programa: [Salvar] [Daqui a 5 min] [Não avisar deste arquivo]. Repete a cada 5 min de trabalho; some em 30 s, se você trocar de arquivo/programa ou se salvar. Photoshop avisa em qualquer arquivo; Illustrator, After Effects e Cinema 4D (têm autosave) só enquanto o arquivo é novo/sem título. [Salvar] manda ⌘S; em arquivo novo e com a pasta do projeto conhecida (vem do site: última pasta de arquivo de criação da sessão ou das sessões anteriores do mesmo projeto), tenta abrir o Salvar como já nela (⇧⌘G). "Não avisar" fica guardado por caminho/nome (arquivo novo só até fechar o Tempo). Menu da barra: ligar/desligar o aviso, "ver o que o Tempo lê" (diagnóstico: mostra título da janela, documento, marca de editado) e "Voltar a avisar nos arquivos ignorados". O aviso antigo do site (só via o registro depois) fica quieto quando o Mac avisa (`window.TempoMacSalvar`). NÃO TESTADO NO MAC: a leitura de "sem salvar" depende de o programa expor o título com * ou a marca de editado pela Acessibilidade; se não avisar, usar o "ver o que o Tempo lê" e ajustar `SalvarLembrete.interpretar`.
  Modo Foco: o próprio Tempo entra na lista (checkbox "Tempo", marcado por padrão, desmarcável). Com ele marcado, abrir o Tempo durante o foco pergunta antes (Continuar no foco / Abrir por 10 min / Liberar por hoje) como qualquer distração; o Tempo não se esconde ao ligar o foco.
- V2.06.173 (25/11): FEITO (fila do app + pedido no chat). Etapas da sessão compactas (trechos seguidos da mesma subtarefa viram uma linha; lista com rolagem). To-do não ocupa horário do planejamento: pode coexistir com tarefa planejada (sem aviso de choque e sem dividir no Reorganizar). Alice: AL:M conta o dia marcado e os 4 seguintes (tirar um dia guarda a exceção); varredura do WhatsApp da Alice 1x por dia no horário configurável (padrão 9h; roda ao abrir se perdeu; só com WhatsApp aberto há 1 min), botão "Procurar agora" no painel "Ciclo Alice" (filtros do calendário), só mensagens novas (aliceUltimoId), cistite e menstruação viram aviso Sim/Não. Time Sheet: programas repetidos unidos (Adobe Photoshop (Beta) = Photoshop), sugestões em lista alinhada; Marcar com Programa e depois Site/arquivo opcional; se o programa já está em outra subtarefa: Dividir / Mudar tudo / Só o site-arquivo; regra de sempre Pinterest → "Procura de referência" e Magnific → "Geração de Imagem IA". NÃO TESTADO NO MAC (Swift não compilado): precisa "Atualizar app".
- V2.06.174 (25/11): FEITO (fila do app). Foco: clicar no Foco ativo abre a janela de edição (apps/sites em bolinhas, hora final, "Bloquear de novo o que liberei" que revoga os 10 min e o "liberar por hoje", Encerrar); ao criar, "terminar às HH:MM" e "terminar quando acabar a tarefa". Avisos: "Ok, visto" passou a valer também por Ignorar (um botão só), novo "Resolvido" (o app confere e, se não achar, o aviso continua) e "Adiar…" abre janela com dias ou data. Time Sheet: com programa/site escolhido e nenhum trecho marcado o botão vira "Associar" (vale para tudo e para os próximos registros). Cor de site do Chrome agora é global por ferramenta (n:<site>) e a cor antiga do grupo não esconde a nova. Mac: janela 1920x1080 (ou o que couber), mínimo 1280x720; Foco.revogar. PENDENTE: comprovantes de pagamento (Pedro Melo / Amanda Godoy no WhatsApp → anexar ao pagamento, salvar no iCloud, link nas anotações) — não feito. NÃO TESTADO NO MAC.
- V2.06.175 (25/11): FEITO (fila do app). Cores: novo seletor (24 cores bem distintas, "Cores recentes" que valem para todos os apps, hex digitado, "Mais cores…", pré-visualização, bolinha atual com contorno, OK/Cancelar, "Cor padrão"); cor escolhida à mão não é mais clareada (corGraf) — era o motivo de "não mudar" em cores escuras/fora da paleta. Foco: um único "Ativar" com o que foi mexido por último (30/60/90/120 ou "Outro" minutos ou "terminar às"); Enter ativa; "Terminar quando acabar a tarefa" vale para todas as opções, abaixo de tudo. Time Sheet: etapas mostram um total por subtarefa (mescladas); Aglomerar/Corrido/Ocultar pausas também valem para a barra das subtarefas; sem subtarefas não há barra. Layout: painel lateral (To-do) não estoura mais a janela. Comprovantes de entrada (WhatsApp): Pedro Melo liga sozinho à linha de Entradas de mesmo valor (Recebido + data + "LINK COMPROVANTE" na Anotação, que vira botão); Amanda Godoy sempre pergunta ("Ligar à entrada"); arquivo salvo em iCloud/_RAFAEL/_Pagamentos/<Ano_Mes>/. Parcelas ("03/09") já passam para o mês seguinte com o número novo (exCopyMonth). NÃO TESTADO NO MAC (Swift não compilado).
- V2.06.176 (25/11): FEITO (fila do app). Modo Foco: "Abrir por 10 min" passou a "Abrir por 3 min" (libera o app por 3 minutos; depois volta a esconder e perguntar). NÃO TESTADO NO MAC.
- V2.06.177 (25/11): FEITO. Time Sheet (Subtarefas da sessão): passar o mouse em "Sem subtarefa" mostra quais programas estão sem subtarefa e quanto tempo de cada; nas subtarefas, os programas dela.
- V2.06.178 (25/11): FEITO. Time Sheet: "Por programa" e "Por arquivo / site" ganharam a setinha de esconder/mostrar a barra e os menus (igual à de Subtarefas), na sessão e no resumo do projeto; o estado fica salvo.
  (V2.06.178) Dica de "Sem subtarefa": soma fechando — o tempo sem leitura de programa aparece como "Sem leitura de programa: Xmin".
- V2.06.179 (25/11): FEITO. Acordo Pedro (FILME + Nuvem Shop, 9 x R$ 1.500): entrada parcelada passa a repetir no mês seguinte com a parcela nova (ex.: 4/9 → 5/9) e continua ligada ao projeto; o comprovante do WhatsApp (Pedro Melo) marca Recebido e lança o pagamento no projeto. Dados: removida a linha de R$ 17.000 do Notion (repetia os extratos do FILME); as parcelas 1 a 3 ficam no NUVEM CHAT (saldo R$ 9.000); linha de dezembro 4/9 criada; as seguintes nascem sozinhas.
- V2.06.180 (25/11): FEITO. Extratos: (1) o Pix do Pedro de 31/10 (parcela 2/9) foi ligado ao pagamento do Nuvem Chat; (2) Pix de quem já teve pagamento ligado a um projeto, mesmo na conta PF, passa a virar pagamento do projeto sozinho (antes só na PJ); (3) to-do "Pedir o extrato PF de <mês> ao Nubank" aparece quando o mês passado não chegou até os últimos dias, e some sozinho quando o extrato entra. Motivo: a PF não envia extrato automático e o Nubank entrega um mês por vez, então pedir no meio do mês deixa buraco.
- V2.06.181 (25/11): FEITO. Extratos (PF/PJ): a linha de cada mês agora tem Entradas, Saídas, Saldo (Entradas − Saídas; verde se positivo, vermelho se negativo), Interno e Reembolso. Entradas e Saídas seguem as mesmas regras do resumo do mês (terapias e reembolsos do plano ficam fora e aparecem em Reembolso; estorno abate a saída), com dica ao passar o mouse em cada coluna.
- V2.06.182 (25/11): FEITO. Extratos PF: a linha do mês (e a lista) agora conta como entrada também o que entra na conta PJ (PF = PF + PJ como uma conta só, igual às saídas); o repasse PJ → PF segue em Interno e não conta de novo. Antes as entradas só somavam a conta PF e as saídas somavam PF + PJ, o que fazia o saldo parecer muito negativo. Reembolso de terapia continua fora das Entradas (coluna Reembolso).
- V2.06.183 (25/11): FEITO. Extratos: linha do mês em fonte menor, com Lançamentos, Entradas, Saídas, Saldo (Entradas − Saídas, sem terapias e sem interno; verde/vermelho), Terapias, Reembolso (só reembolso de terapia; outros reembolsos contam como entrada) e Interno (RDB, investimentos, entre contas). Rótulo em cima, valor embaixo, alinhados à direita.
- V2.06.184 (25/11): FEITO. Financeiro pessoal: só conta a partir de jan/2026 (antes disso não há extrato nem cartão completos). Extratos, comparação entre meses e Relatórios PF ignoram lançamentos anteriores; eles continuam guardados no banco. Constante FIN_INICIO em config.js.
  (V2.06.184) Extratos: o filtro "Tudo / Entradas / Saídas" virou cinco botões liga/desliga (Entrada, Saída, Terapia, Reembolso, Interno), todos ligados no começo; a lista da PF passa a mostrar também as saídas internas (aplicações, Pix entre contas suas). Os totais do mês não mudam com o filtro.
- V2.06.185 (25/11): FEITO (fila do app, 3 itens). (1) Reembolsos: as tabelas de todos os meses usam as mesmas larguras de coluna (alinhadas entre si). (2) Dentista não tem reembolso: deixa de ser tratado como terapia (não liga à tabela de reembolsos nem entra em Terapias), pagamento fica como Saúde; linhas "Não se aplica" saem de pago/pendente/média na tela de Reembolsos. (3) Extratos: lista de Entradas alinhada dentro do cartão (valor e % não passam da borda) e, ao lado, gráfico de linhas mês a mês de Entrada, Saída, Saldo, Terapia, Reembolso e Interno (3 meses, 6 meses, Ano, Tudo; legenda liga/desliga cada linha; dica por mês).
- V2.06.186 (25/11): FEITO. Dentista volta para a tabela de Reembolsos (liga ao pagamento do extrato), mas como é "Não se aplica" não cobra reembolso: fora de Terapias, conta como Saída normal (Saúde) e só o pendente de reembolso o ignora.
- V2.06.186 (25/11): FEITO. Dentista volta para a tabela de Reembolsos (liga ao pagamento do extrato), mas como é "Não se aplica" não cobra reembolso: fora de Terapias, conta como Saída normal (Saúde) e só o pendente de reembolso o ignora.
- V2.06.187 (25/11): FEITO. Meses antes de jan/2026 voltam à tabela dos extratos (incompletos), com o aviso "Incompleto" ao lado do mês; continuam fora das análises, do gráfico mês a mês, da comparação e dos Relatórios PF.
- V2.06.188 (25/11): FEITO. Editar to-do (janela) entende data e hora escritas na tarefa, como o adicionar ("reunião sexta 15h" define dia/hora e sai do título). Campos Hora e Até aceitam só números: 1300 vira 13:00, 930 vira 09:30.
- V2.06.189 (25/11): FEITO. Nova aba Rendimentos (PF): Caixinhas do Nubank com saldo do print, % do CDI, previsão mês a mês (entrou, saiu, rendeu, imposto, fim), movimentos previstos (entra, sai, passa para outra caixinha, mensal), meta do Giro com alerta, previsto x real a cada print. Regras do Nubank no motor: rende no 1º dia útil, só dia útil, IR regressivo, IOF até 30 dias, resgate do depósito mais antigo. Lembrete todo dia 1 pedindo o print.
- V2.06.190 — Subtarefas: etapa corrente. O tempo trabalhado que nenhum programa associado nem marcação à mão cobre vai para a subtarefa "atual": a única, ou a última escolhida (botão "Tornar atual" na lista, ou "Terminei uma etapa" com a próxima). Programas e marcações valem mais. Criar a 2ª subtarefa mantém a 1ª como atual. Trocas guardadas com horário (tempo_settings 'etapaHist'); "Sem subtarefa" agora volta ao padrão (etapa atual).
- V2.06.191 — Despesas Rafa / Gastos e dias do Rafa: puxa sozinha do extrato as saídas com a etiqueta Rafa (escola, dentista, remédios…) e a parte do Rafa no plano (plan.filho = 566,32, desde 2026-10, nos meses com pagamento da SulAmérica). A Amanda paga metade da soma; "recebido" vem da linha "Amanda - Contas Rafa" de Despesas se não digitado; mês sem pagamento + quase o dobro no seguinte = média entre os meses.
- V2.06.192 — Pendências de Reembolsos não listam mais "Não se aplica" (Dentista) nem linhas sem valor. Rendimentos: gráfico "Quanto foi adicionado por mês" (sem o Giro, meta de 3 mil subindo a 6 mil em 12 meses, média de 3 meses decide verde/vermelho, meses previstos vazados), gráfico do saldo previsto por caixinha, histórico "Previsto × real, mês a mês" com aviso quando erra mais de 2%; Giro deixou de alertar falta (vai e volta ~27 mil).
- V2.06.193 — Financeiro PF: Relatório volta ao lado da tabela de meses em telas largas; Relatório por período (mês, 3 meses, 6 meses, 1 ano, sempre desde jan/2026) com Total ou Média por mês; gráfico Mês a mês com linha mais fina e bolinha de contorno igual e miolo claro; novos modos "Saldo" (entrada e saída com o espaço entre elas verde/vermelho clarinho) e "Saldo detalhado" (linha lançamento a lançamento). Faltam: Notas do mês e grandes gastos.
- V2.06.194 — Financeiro PF: ao abrir um mês aparece a janela "Notas do mês" (texto curto salvo por mês) e a lista de grandes gastos (acima de R$ 300, sem terapias) com a explicação que você deu e o botão "mercado" para tirar um nome da lista. Falta: botão de tirar print da tela.
- V2.06.195 — Despesas Rafa: o plano de saúde entra todo mês desde jan/2026 (e nos próximos): parte do Rafa dividida por 2 e parte da Amanda (R$ 1.042,55) integral, sem dividir; o valor acompanha a cobrança real da SulAmérica e muda sozinho no reajuste. O que Amanda transferiu continua sendo descontado.
- V2.06.196 — Financeiro PF: subcategoria por lançamento (aparece como "Compras › Livros" na lista; guardada em txnSub). Compras da Amazon de agosto a outubro classificadas lendo os e-mails de pedido.
- V2.06.197 — Notas do mês: lista de grandes gastos recolhível e mais compacta; cada gasto tem campos para explicação, classe e pessoa (Eu/Rafa/Alice); fixos (nome em 4+ meses ou Moradia) e mercado saem da lista, com contagem de ocultos.
- V2.06.198 — Grandes gastos: nomes recorrentes (4+ meses) saem da lista mesmo quando o código no nome muda (ex.: Dropbox); Pagar.me de R$ 1.757,70 anotado como aliança da Alice. (3 testes de relógio falham depois da meia-noite; não vêm desta mudança.)
- V2.06.199 — Despesas Rafa: sem lançamento em Despesas nem valor digitado, o recebido da Amanda vem das transferências dela no extrato (junho R$ 2.360). Julho/setembro acertados para bater com as transferências de R$ 5.633 (28/07) e R$ 4.720 (13/10), que cobriam dois meses cada.
- V2.06.200 — Grandes gastos: Dropbox (e outros nomes com código variável) sai como recorrente. Despesas Rafa: transferências extras da Amanda somadas (janeiro R$ 1.867, fevereiro R$ 330, março R$ 300).
- V2.06.201 — Grandes gastos: a classe de cada gasto já vem preenchida com a categoria do lançamento (troque se quiser); o resumo agrupa por essa classe.
- V2.06.202 — Grandes gastos: SulAmérica (plano de saúde) sempre fora da lista.
- V2.06.203 — Grandes gastos: os botões fixo, mercado e recolher não respondiam (o bloco impedia o clique de chegar ao app); corrigido.
- V2.06.204 — Grandes gastos: Dropbox, energia (Celpe/Neoenergia) e SulAmérica sempre fora da lista.
- V2.06.205 — Grandes gastos: Dropbox/assinaturas e DAS/Receita Federal/impostos (contabilidade) sempre fora da lista, por serem fixos.
- V2.06.206 — Grandes gastos: DAS volta à lista (aumenta a saída), Dropbox/assinaturas continuam fora. Nota do mês virou introdução (manchete + submanchete, lápis para editar). Chips e campo de classe usam as mesmas cores das categorias em todo o app (gráficos incluídos). Despesas Rafa: só conta como recebido da Amanda o que está marcado "Recebido" (novembro aparecia como recebido sem ter chegado). Testes de relógio não quebram mais depois da meia-noite.
- V2.06.207 — Finanças PF: cada mês vira cabeçalho + introdução (manchete e submanchete) + "Grandes gastos" e "Extrato do mês" recolhíveis, ambos fechados por padrão e lembrando o que você deixou aberto. Chevrons e textos alinhados à coluna do nome do mês.
- V2.07.01 — App de Mac: avisos saem pelo próprio macOS em nome do Tempo (ícone do Tempo, clicar traz o app para frente). Antes iam por script e o macOS abria o Editor de Script ao clicar. Na primeira abertura o macOS pede para permitir avisos do Tempo.
- V2.07.02 — Fila de ajustes: trocar de projeto não pausa mais o cronômetro (o banco recusava a sessão nova; trava removida). Chevrons "Por programa" e "Por arquivo / site" e os botões Arquivo/Site respondem na hora na Sessão atual. Sugestões da subtarefa: tempo nesta sessão e na tarefa, com "Associar nesta sessão" e "Em todas as sessões". Finanças PF: "Grandes gastos" e "Extrato do mês" com o mesmo tamanho, peso e alinhamento; gráficos "Mês a mês" desenhados na largura real (letras menores, linhas finas, grade tracejada). Dias de Rafa: arrastar para um dia vazio move a letra (com Desfazer). Gastos e dias do Rafa: clicar no mês abre o que você gastou e cada entrada da Amanda; passar o mouse em Gasto/Recebido mostra o mesmo. Projetos: coluna "Concluído em", aba "Concluídos recentes" por mês, e ao concluir a última tarefa pergunta se o projeto fica Concluído ou Aprovação. Ajustes: botão "Print da tela" (no Mac, sem pedir nada).
- V2.07.03 — Finanças PF: a tag "Incompleto" dos meses antes de 2026 desce para a linha de baixo, alinhada ao nome do mês, em vez de ficar espremida e cortada.
- V2.07.04 — Gaveta do projeto (e outras janelas que se atualizam sozinhas): atualiza só o que mudou, então a rolagem fica na gaveta e não passa para a tela de baixo. Painel da direita do Time Sheet rola sozinho quando é mais alto que a tela. Tarefas: setinha antes do nome esconde/mostra as subtarefas (fica salvo, mostra quantas são); o botão de opções da linha virou "⋯".
- V2.07.05 — Gaveta do projeto › Tarefas: a lista não é mais espremida e cortada na altura da janela; a janela rola até a última tarefa (vale para painéis em outras janelas também).
- V2.07.06 — Reunião automática: com o app do Mac, microfone ligado + Meet/Zoom/Teams aberto começa a gravar sozinho na tarefa Reuniões do projeto (o do evento da agenda que está acontecendo, se o nome bater; senão o da sessão atual ou o último usado). Durante a chamada tudo conta como reunião, qualquer app na frente. Ao terminar (1 min sem chamada), encerra e retoma a sessão que estava rodando. Liga/desliga em Preferências.
- V2.07.07 — Esqueci de iniciar / Início pelo log: sugestão "Iniciou o Meet (reunião)" (também Zoom, Teams, FaceTime), em destaque, para cada vez que entrou numa chamada.

## Versão 3 (27/11/2026)
- V3.00.00 — Visual novo (camada css/v3.css por cima do v2; nada muda de lugar): moldura escura, folha clara arredondada, menu lateral escuro com a tela aberta numa pílula branca, painéis e cartões sem borda e bem arredondados, botões em pílula (principal preto), campos e abas em pílula, números em blocos pastel, cronômetro em cartão lilás, To-do amarelo-manteiga e Avisos azul-céu. Calendário: bloco puxado voa levemente na diagonal com sombra. Voltar ao visual antigo: Configurações › Tema › Visual › V2 (por aparelho). A versão 2 inteira ficou salva no GitHub no ramo "v2" (última: V2.07.07).
- V3.00.01 — V3: chips de cliente como pílula partida [sigla da agência][cliente] (mesma lógica de antes, ex.: [BR][LEVE]); Calendário com dias em cartões brancos arredondados e blocos de cantos macios. A V3 é só CSS: nenhum botão ou informação foi tirado.
- V3.00.02 — Chips de cliente: sigla e cliente em duas pílulas inteiras, separadas, texto em negrito.
- V3.00.03 — Acabamento do visual novo no app todo (só aparência; nenhum botão ou informação mudou). Tela inicial fiel ao desenho: cronômetro lilás mais largo com HORA e MINUTO grandes e segundo menor, estado em pílula branca com ponto vermelho, botões em duas colunas (Pausar preto, Encerrar branco com texto vermelho, os outros brancos) e caminho com chips [sigla][cliente]; resumo do dia mais estreito e To-do com mais espaço (cliente/projeto da tarefa desce para a linha de baixo). Botões e campos que ficam em cima de cores (To-do, Avisos, avisos de página, cronômetro, topo das janelas) agora são brancos. Azul padrão virou preto com realce lilás (escolher outra cor em Configurações › Aparência continua valendo). Janelas e gavetas com topo lilás; tabelas com linhas suaves e realce lilás; abas em pílula (sem cápsula gorda quando quebram linha); botão × redondo; avisos e toasts arredondados; menus, cartões, quadro, barras, Dias de Rafa, tela de entrar e estados vazios no mesmo estilo; chips que não cabem encolhem com reticências em vez de cortar; menu de Configurações deixou de ficar apagado.
- V3.00.04 — Chips de programa/arquivo/site (Por programa, Arquivo/site, Uso de programas): pílula cheia na cor, sem contorno e sem quadradinho, igual aos de agência/cliente; texto preto em cor clara e branco em cor escura. Barra de atividade com metade da altura.
- V3.00.05 — Ajustes da fila: boxes brancos do Time Sheet voltam a aparecer (fundo da folha um pouco mais escuro e contorno suave nos boxes); cronômetro mais estreito, com números e botões menores como no desenho; To-do do painel da direita numa linha só, com letra menor (o nome só quebra se for muito grande); chip do cliente branco no cronômetro; chip do cliente do Calendário em pílula; "Trocar de projeto" lista só tarefas (sem subtarefas).
- V3.00.06 — Corrige a V3.00.05 (um trecho do visual novo tinha ido para o lugar errado). Fundo cinza e boxes brancos sem contorno; caixas do relatório do To-do coloridas pelo sentido (verde positivo, azul/cinza neutro, amarelo atenção, vermelho negativo); To-do do Time Sheet mostra só nome e quando (cliente, estimativa e "adiado" na dica ao passar o mouse) e ficou mais largo; janela do relatório mais estreita e barras do gráfico mais baixas, iguais à do registro.
- V3.00.07 — Calendário: tudo que tem contorno é planejado e, quando é feito, fica cheio e sem contorno. Registro em cor cheia do cliente (sem quadradinho; texto preto em cor clara, branco em escura); planejado em cor pastel com contorno; To-do e rotinas com contorno; to-do feito cheio e sem contorno; nome do cliente solto nos blocos, sem o chip.
- V3.00.08 — Ajustes da fila: × do To-do com bolinha preta por padrão; cinza só em botão sobre fundo branco (sobre cor o botão é branco e escurece ao passar o mouse); Calendário: cabeçalho dos dias reorganizado (nada passa por cima do vizinho), texto dos blocos registrados sempre legível (preto em cor clara, branco em escura), bloco só inclina enquanto o mouse se mexe ao mover (parado fica reto para encaixar) e esticar/encolher nunca inclina.
- V3.00.09 — Boxes brancos voltam a aparecer para quem usa um tema salvo em Aparência: o tema deixava o fundo igual à caixa (por isso o box sumia). No visual novo o tema não mexe mais em fundo, caixas, linhas e cor do texto (a cor de destaque continua a do tema).
- V3.00.10 — Menu lateral: miniatura do registro de tempo e rodapé (Sincronizado/Em memória, versão e botão Atualizar) agora legíveis sobre o fundo escuro, com texto claro.
- V3.00.11 — To-do: checkbox redondo, play e × do mesmo tamanho (redondos), sem contorno e com linhas brancas no painel colorido. Chips de programas/arquivos: pílula clara com letra preta e uma bolinha na cor da categoria (cinza bem claro quando está sobre caixa branca).
- V3.00.12 — Cronômetro: cartão mais estreito (largura fixa de cerca de 400px, o Relatório ocupa o resto), HORA e MINUTO maiores, e o "Registrando" com uma única bolinha vermelha.
- V3.00.13 — Cronômetro: botões em duas colunas de tamanho igual (no mínimo a largura do maior) e "Abrir sessão atual" passa a se chamar "Sessão atual".
- V3.00.14 — Cronômetro: agência, cliente e projeto dentro de uma única pílula branca, com os chips nas próprias cores (o do cliente volta a ser colorido), como no desenho.
- V3.00.15 — Chips dos gráficos (Relatório do Time Sheet e demais): voltam a ser pílulas na cor do cliente/categoria; só a sigla do cliente (e o "+N" da pausa) fica numa mini-pílula branca com letra preta, como no desenho.
- V3.00.16 — Chips de todos os gráficos de registro (Time Sheet, relatório do período, dia, produtividade, uso): nome com peso normal e tempo em negrito, mais respiro entre os dois, como no desenho.
- V3.00.17 — Relatório do Time Sheet: "Por projeto (bruto do período)" agora começa fechado e só abre quando você abrir (e continua como você deixou enquanto a tela se atualiza); barras e chips dessa seção herdam a cor do cliente. To-do: o × agora é bolinha branca com × preto.
- V3.00.18 — Calendário: o cliente dentro dos blocos vira mini-pílula branca com letra preta. Checkbox redondo (sem contorno, marcado = preto com check branco) em todo o app, inclusive o do to-do dentro do calendário (no to-do feito, bolinha branca com check preto). Calendário: saiu o botão "Cor do cliente" — o planejado fica sempre na cor do cliente. Rotinas tinham contorno duplo (borda + sombra): agora um só, da mesma espessura do to-do e do planejado.
- V3.00.19 — Calendário semanal: topo dos dias no desenho do Tulio (data grande "30.11" com o dia da semana embaixo, chips no alto à direita, pin + plano numa linha, Rafa em pílula preta com bolinha, linha fina entre os dias). Novo ícone de pin (mesmo tamanho) em todo o app. Tarefa criada com o nome "Reunião" vira a tarefa fixa de reuniões (tipo Reunião, sem prazo/previsto; registros dela passam a contar como reunião). Tarefas do projeto: a tarefa aberta fica no box branco.
- V3.00.20 — Calendário semanal: topo dos dias mais baixo — a altura acompanha o dia mais cheio da semana (todos iguais); Rafa na mesma linha do plano quando cabe e alinhado à esquerda; a data não é mais cortada quando há muitos chips.
- V3.00.21 — Calendário: chip do cliente alinhado com o nome do projeto/tarefa; to-do usa só o check (sem a caixinha) dentro da bolinha; rotinas com texto afastado do canto e pin menor. Checkbox: ao marcar, a bolinha não sai mais do lugar. (Corrige também os testes, quebrados na V3.00.20.)
- V3.00.22 — Calendário: o check do Rafa e o do to-do agora são a mesma bolinha com o mesmo desenho de check (o do Rafa era um caractere de texto, mais grosso). Rotina curta (ex.: almoço): menos margem, o texto cabe centralizado.
- V3.00.23 — Calendário: quando o mesmo projeto/tarefa tem vários registros no dia, só o primeiro bloco mostra o texto; os outros ficam só com a cor. Passando o mouse num registro, o resto esmaece e todos os blocos daquele projeto aparecem escritos. Sessão: o caminho agência › cliente › projeto vira pílula e o botão Alterar fica branco (antes sumia no fundo cinza).
- V3.00.24 — Revisão visual geral (regras V3): botões brancos sobre fundo cinza/cores e cinza só sobre branco (Despesas, Avisos, Uso, Configurações, Despesas do filho, cards); cards de Projetos ativos, Recentes, comparações e metas sem contorno (cinza claro; meta conquistada em verde); seções da Produtividade e das análises em box branco; Avisos cada um num box branco; Despesas do filho com KPIs e boxes; Dias de Rafa sem contorno nas células (tracejado só no que o app preencheu); colunas do Portfólio sem virar bolha; KPIs com cores de sentido no Financeiro (entrada verde, saída vermelha, sobra pelo sinal) e nota sem pagamento em amarelo; o 4º KPI das fileiras não some mais; Time Sheet com o relatório mais largo em telas menores.
- V3.00.25 — Fila de ajustes do app (24 itens). CORREÇÃO: os blocos planejados do Calendário tinham parado de aparecer desde a V3.00.18 (e deixavam o registro dividido sem nada ao lado) — voltaram. Calendário: bloco estreito põe o cliente numa linha e o nome embaixo; texto dos blocos mais longe das bordas; rotinas por cima do registro. Time Sheet: tarefa fora da pílula do cronômetro; botões com texto centralizado; "Continuar de onde parou" quebra em linhas; cronômetro e relatório com a mesma altura; "em andamento" sem bolinha; seletor de projeto com os recentes do último mês no topo (agência, cliente, projeto) e depois todos em ordem alfabética. Chip da agência igual ao do cliente (altura, letra, centralização). Orçamento: média do imposto dos últimos 3 meses ao lado da nota fiscal; Porte e Mercado com a mesma largura e multiplicador à direita; campos de número sem as setinhas por cima do texto; linha fina antes de prazo/desconto; "+ Etapa" alinhado; entregas sem contorno. Financeiro: botão de abrir o extrato em bolinha; dica com gráfico em fundo branco. Notas fiscais: agência/cliente em chips (lápis para trocar). Dias de Rafa: espaço entre semanas igual ao entre dias. Produtividade e demais telas: seletor e botões do topo brancos. Uso de programas: a dica do programa lista os arquivos mais usados. Gastos do Rafa: plano de saúde da Amanda aparece no detalhe do mês (você paga, ela devolve inteiro) com a conta da parte dela; pagamentos à dentista (Cristiana / CrescerOdonto) entram sozinhos. Campos de data abrem o calendariozinho ao clicar.
- V3.00.26 — Cronômetro parado: texto de Iniciar registro / Modo foco / Esqueci de iniciar centralizado de verdade (um ícone invisível empurrava o texto para a direita).
- V3.00.27 — Tráfego do Supabase (aviso de cota estourada, 27/11): a atualização de 1 em 1 min baixa só as linhas novas/alteradas da tabela que mudou (antes baixava a tabela inteira, ~460 KB de configurações a cada gravação do registro de atividade do Mac); corrigido também um erro antigo que fazia a atualização seguinte baixar TODAS as tabelas de novo; prints dos ajustes feitos são apagados (a tela da fila baixava 5 MB de imagens). Teste novo: sync-parcial.
- V3.00.28 — Calendário revisado com teste automático de texto coberto (Dia e Semana, 1440 e 1920 px): toda rotina (fixa ou flexível) fica por cima do registro e desvia do texto dele; bloco com to-do/rotina por cima deixa o texto só na parte livre (quebra linha); na semana, 2 to-dos no mesmo horário viram um bloco só; bloco muito baixo (15 min) fica só com a cor; a 2ª linha só aparece quando cabe. Animações: o bloco arrastado voltou a ter sombra embaixo; redesenho da tela no meio do arrasto não corta mais a animação (espera soltar). Testado: arrastar inclina e mostra o horário novo, parado fica reto, esticar não inclina. Avisos: botões cinza dentro do box branco.
- V3.00.29 — Calendário: clicar num bloco (registro, planejado, rotina ou to-do) traz ele para a frente, acima das rotinas e dos outros blocos, para dar para pegar a borda e esticar mesmo com rotina por cima; volta ao normal ao clicar em outro. Rotinas continuam por cima por padrão. Testado em Dia e Semana.
- V3.00.30 — Ideias organizadas, lote 1. Aviso do DAS: 7 dias antes do dia 20 (dia útil seguinte se cair no fim de semana), com o valor da declaração ou estimado (o que entrou no mês × imposto médio de 3 meses); sai quando a conta "Imposto Simples" do mês fica Paga ou Não teve; atrasado com a conta lançada fica com o aviso "Conta vencida" (sem dois avisos). Fluxo de caixa dos próximos 3 meses no Financeiro PJ (entra − contas em aberto − DAS = sobra, e acumulado); o "A receber" e o fluxo usam a mesma conta (finPrevisto). Resumo da sexta: aviso "Semana: X% do plano" com planejado × feito por projeto (foto do plano de cada manhã × registros).
- V3.00.31 — Ideias organizadas, lote 2. Avisos de horas do projeto em 80% e 100% das horas estimadas; aviso de hora abaixo do mínimo (projeto com 5 h ou mais e R$/hora abaixo de 70% do valor da hora; ajustável em horaMinPct). Relatórios: "Produção, reunião e retrabalho por cliente" (barra empilhada por cliente; retrabalho = rodada de revisão ou registro depois de o projeto ser concluído). Financeiro PJ: "Meses fortes e fracos" (12 meses × média, 3 mais fortes em verde e 3 mais fracos em pêssego, mais a previsão dos 3 próximos com a mesma conta do fluxo). Resumo da sexta avisa semana pesada (acima de 45 h registradas, ajustável em semanaPesadaH).
- V3.00.32 — Ideias organizadas, lote 3. Férias: lista pré-férias (aviso nos 5 dias antes de férias de 3+ dias: projetos abertos, prazos que vencem durante as férias, tarefas, quanto falta receber) e tela de retomada (aviso nos 3 dias depois da volta: por onde começar, o que ficou parado, a receber, to-dos). Behance: projeto de cliente concluído pergunta "Vira case?" (Sim cria a tarefa "Case: …" no projeto Behance com o checklist Arquivos finais / Mockups / Texto do case / Publicação no Behance); concluir a "Publicação" conta para a meta; Metas › Portfólio passou a contar cases publicados (não projetos novos), com botão manual e a fila por categoria (a lista que o Tulio mandou em 28/11, com Mameluco já publicado; clicar num case da fila cria a tarefa); aviso depois do dia 20 se o mês ainda não tem case.
- V3.00.33 — Ideias organizadas, lote 4. Rodada extra: quando um projeto passa das rodadas incluídas (rodada pedida nos últimos 30 dias), aviso "3ª rodada, fora do escopo" com o preço da proposta e o botão "Cobrar a extra" (cria o to-do). Bom dia às 9h (dias úteis, até meio-dia): plano de hoje por projeto, o que vence hoje e, com 2 h ou mais livres, sugestão de projeto pessoal (próximo case do Behance); tira a foto do plano do dia mesmo sem abrir o Calendário (o resumo da sexta passa a ter os dias todos). Conferido: versões da proposta e custo de terceiro virando despesa já existiam.
- V3.00.34 — Ideias organizadas, lote 5. Análises ganharam três abas calculadas na hora: "E se…" (valor da hora, horas por dia, dias, férias e % de horas pagas → receita do mês, % da meta e hora necessária; projetos hipotéticos com checagem na agenda dos próximos 30 dias; nada é salvo), "Seus horários" (média por hora do dia e por dia da semana nos últimos 90 dias, com o melhor bloco de 3 h) e "Retrospectiva" (o ano em números contra o anterior, mês a mês, quem mais pagou, e reajuste da hora pela inflação com botão para aplicar). Valores atrás do olhinho da meta. Behance: projetos da agência PESSOAL não perguntam "Vira case?". Criar entrega pelo menu do Calendário já existia.
- V3.00.35 — Revisão geral com teste automático: abri as 27 telas, 49 janelas/abas (projeto em todas as abas, proposta, sessão, cliente, agência, modelos, fluxo, Configurações em todas as abas, Calendário em todos os modos, Análises e Relatórios em todas as abas) e cliquei em ~1.200 botões: nenhum erro (só o modo de extrato sem banco, que ganhou proteção). Padronização: botão normal 38px/13px, pequeno 30px/12px (abas e segmentos também), botão-ícone 38/30px, ícone no botão 15/14px e nunca encolhe; todas as caixas de seleção com o mesmo desenho e 18px (a lista do Resumo do dia usava outro desenho, de contorno verde; no Calendário, dentro do bloco, 16px). Varredura de texto cortado ou partido em 1440 e 1180 px, telas e janelas: nada fora do esperado.
- V3.00.36 — As 12 integrações propostas em 28/11. (1) Melhor horário (bloco de 3 h com mais registro nos últimos 90 dias) aparece como faixa listrada verde no Calendário, avisa ao criar to-do/bloqueio nele e entra no Bom dia (com o que já está marcado nele). (2) Bom dia junta plano, melhor horário, to-dos do dia, avisos de horas/fee (que deixam de vir soltos), DAS da semana e cobranças em aberto; roda no fim da varredura. (3) DAS: a conta "Imposto Simples" do mês do vencimento recebe o valor estimado (ou o da declaração) e é criada se faltar; o lembrete foi para o Bom dia; depois do dia 20, o "próximo DAS" passa a ser o do mês corrente. (4) "Cobrar a extra" cria a proposta da rodada extra (com o preço da proposta original); aprovada, o valor soma no orçamento do projeto (e numa previsão, se o projeto usa previsões) e entra no fluxo de caixa. (5 e 11) Calculadora/proposta mostra o histórico do cliente: retrabalho ≥15% no último ano e hora real abaixo de 80% da sua, com sugestão. (6) Resumo da sexta com botão "Ver a próxima semana"; o número fica salvo (resumoSemana:<segunda>) para a análise usar o mesmo. (7) "Dá para passar para a PF neste mês" no fluxo de caixa PJ e nas Caixinhas (recebido + a receber − contas da empresa − imposto do mês). (8) "E se eu aceitar?" no rodapé da proposta abre o simulador com o projeto. (9) Case do Behance nasce com rascunho do texto (cliente, período, horas, escopo, entregas, etapas) do projeto de origem. (10) Férias vão para o Google Agenda como evento de dia todo; pré-férias ganhou "Pedir mais prazo" (to-do por projeto que vence nas férias). (12) Fee: aviso em 80%/100% das horas do fee e linha "Horas do fee" no relatório mensal do cliente.
- V3.00.37 — Calendário › Rotina: rotinas por período. Além da Normal, dá para criar rotinas extras (ex.: "Férias do Rafa") com os próprios blocos fixos e um ou mais períodos (começo e fim escolhidos). Nos dias de um período vale a rotina extra; nos outros, a Normal. Fora dos períodos a rotina fica guardada para reusar (é só adicionar outro período, ex.: julho). Nasce com cópia dos blocos da Normal; mudanças nela não mexem na Normal; ponto verde marca a rotina em vigor hoje. Pin do bloco no Calendário acha a rotina certa. Tabela da rotina com colunas fixas (cabeçalho alinhado às linhas, horários inteiros).
- V3.00.38 — Rotinas por período: escolha de como valem no período. "Sobrepõe a Normal" (padrão): só os blocos da rotina extra valem; a Normal para. "Junto com a Normal": os blocos da extra se somam aos da Normal, e um bloco que existe nas duas (a cópia editada) fica com o horário da extra. Toda rotina nova continua nascendo com a cópia da Normal.
- V3.00.39 — Nova rotina por período nasce sem nome e sem datas: o nome é obrigatório (escolhido na hora); começo e fim são opcionais (sem datas, fica guardada sem valer) e tudo pode ser mudado depois.
- V3.00.40 — Calendário do Rafa, etapa 1 (só para o Tulio). A letra do dia (T/A/T-A) agora é só com quem ele DORME; M (Maria Adélia) saiu e o que era M virou T. Novo "quem leva e busca": pessoas com cores (lado do Tulio em tons frios: Tulio, Adélia, Alice; lado da Amanda em tons quentes: Amanda, Buba, Fernanda, Niegile; "Outro" cadastra mais, e dá para trocar cor e nome). Horas de Tulio/Adélia/Alice contam como do Tulio, as demais como da Amanda. Compromissos (terapia, médico, escola, outro; presencial ou online; "precisa do Rafa"), rotina do Rafa Normal + por período (sobrepõe ou junto, mudança na Normal vale de hoje em diante), bolinhas coloridas em cada dia, dia sem responsável em amarelo, aviso de choque (30 min de margem, 10 se online) na janela do dia e ao marcar, "Responsabilidades do mês" (horas por lado, sem responsável, choques), o que é do Tulio entra no Calendário dele ("Rafa: …"), remédios fixos e de doença com a semana, Ficha do Rafa e "Qual melhor horário?". Arquivo novo js/rafa-cal.js; tudo guardado em ajustes (sem tabela nova).
- V3.00.41 — Calendário do Rafa: o aviso de choque vale só para compromissos novos (contra a rotina ou entre si); dois itens da rotina não geram aviso.
- V3.00.42 — O Calendário do Rafa ganhou tela própria no menu Filho ("Calendário do Rafa"): mês com compromissos e bolinhas de quem leva e busca, janela do dia com os responsáveis, horas por semana e todos os painéis (compromissos, rotina, remédios, ficha, melhor horário, pessoas e cores). "Dias de Rafa" voltou a ser só com quem ele dorme e a contagem de dias.
- V3.00.43 — CORREÇÃO: sessão que ficava aberta com o computador fechado (o último trecho começava e o Mac parava de mandar registro, sem pausa de "Sem registro" porque nada mais chegava). Agora, com mais de 1 h sem registro do Mac, a sessão encerra sozinha no último registro (vale em qualquer aparelho, inclusive no celular). Sessão iniciada à mão sem o Mac não é mexida.
- V3.00.44 — Calendário do Rafa: vistas Mês, Semana e Dia (como o seu Calendário, com horários); sem bolinhas: cada compromisso é um bloco na cor de quem está com ele, com o nome do compromisso e de quem vai (contorno amarelo = sem responsável, vermelho = choque). "Qual melhor horário?" agora lê o que você escreve, uma possibilidade por linha (ex.: "dia 21/12 a partir das 10h", "entre 10 e 23 de novembro, terças, às 9h", "quartas ou quintas, em novembro, pela manhã", "terça à tarde"), tira o que bate com a agenda da pessoa (com a margem) e ordena do melhor para o pior, com o motivo e botão Marcar.
- V3.00.45 — Calendário do Rafa: contador de horas (Tulio × Amanda) só para você (some para convidados quando a área for compartilhada). No celular: Semana vira uma lista de dias com cartões grandes na cor de quem vai (abre nela), Mês mostra barrinhas coloridas e letras dos dias maiores, Dia com blocos e texto maiores, janela do dia e rotina em cartões empilhados.
- V3.00.46 — Calendário do Rafa: bloco que não precisa de ninguém (ex.: Escola) não mostra mais "só aviso". Rotina do Rafa preenchida: escola 7h15 até a busca de cada dia, terapias de seg/qui (Adélia), ter/sex (Amanda) e quarta (escola integral e Patricia, Adélia).
- V3.00.47 — Calendário do Rafa: "Quem dormiu com ele" como responsável de um item da rotina (segue o Dias de Rafa: quem dormiu com ele na noite anterior leva de manhã). "Levar na escola" 6h45–7h15 de seg a sex usa essa regra; não duplica no seu Calendário, que já tem "Levar o Rafa à escola". Escola segue sem responsável e não conta horas para ninguém.
- V3.00.48 — Calendário do Rafa: compromissos (não rotina) com outra pessoa aparecem no seu Calendário na cor dela, sem ocupar o seu horário (os seus continuam ocupando). Painel "Rotina do Rafa" mostra a semana com os itens de cada dia. Semana: grade com horários vagos e botão "Resumo" (lista com compromissos e horários livres, toque no livre para marcar). Zoom na linha do tempo (− / +, Ctrl + rolagem no Mac, pinça no celular); letra dos blocos igual em todos, do tamanho que cabe no menor. Celular: semana com rolagem para os lados, 2,5 dias por tela, abre no dia de hoje, horas fixas à esquerda. Dentista de 18/12 (Amanda) virou compromisso do Rafa.
- V3.00.49 — Calendário do Rafa: "Rotina do Rafa" virou área de edição na própria tela (como a Rotina fixa do seu Calendário), em largura inteira logo abaixo do calendário: abas Normal e rotinas por período, itens editáveis na linha, cada mudança guardada na hora (na Normal, vale de hoje em diante).
- V3.00.50 — Calendário do Rafa: na Semana (e no Dia), puxar para o lado além da borda passa para a próxima semana/dia (ou a anterior): dedo no celular quando a rolagem chega ao fim, rolagem lateral do trackpad no Mac. Celular deitado mostra a semana inteira; girar redesenha a tela no layout certo.
- V3.00.51 — Celular deitado: sem a barra lateral escura (menu pelo botão, como em pé) e sem a moldura escura em volta (também em pé). Calendário do Rafa deitado: semana com seg a sex na tela e sáb/dom ao lado, puxando; no sábado ou domingo já abre mostrando o fim de semana.
- V3.00.52 — Calendário do Rafa: bloco com nome + hora de início na primeira linha (hora alinhada à direita; se não couber, desce para a linha de baixo) e quem leva embaixo.
- V3.00.53 — Calendário do Rafa: bloco sem responsável em preto (antes cinza quase igual ao fundo); quando precisa de alguém, preto com contorno amarelo.
- V3.00.54 — Calendário do Rafa no celular: a segunda-feira não fica mais escondida atrás da coluna de horas (o encaixe da rolagem para logo depois dela); coluna de horas um pouco mais larga, com sombra leve.
- V3.00.55 — Calendário do Rafa: ‹ › em círculo e Hoje em pílula; zoom por último, numa cápsula com lupa − e lupa + (opção B); legenda no fim do calendário (bolinha da cor + nome de cada pessoa, sem responsável, choque e letra de quem dorme). Responsável não é cobrado antes: compromisso futuro sem responsável fica preto normal; só quando o horário passa sem ninguém fica com contorno amarelo e "quem foi?". "Sem responsável" (já passaram) é clicável e lista os pendentes do mês; clicar abre o dia para escolher. Celular: a pinça na linha do tempo não dá mais zoom na página (deslocava a barra do cronômetro); zoom guardado separado em pé, deitado e no computador, padrão 44 px/h em pé.
- V3.00.56 — Ficha do Rafa: cada campo pode ter um link (Dropbox, Drive…) ou a pasta no iCloud; aparece um botão ao lado para abrir (no app do Mac a pasta abre com um clique; fora dele copia o caminho). Ficha preenchida: nome completo, nascimento, SulAmérica e carteirinha, RG e certidão (links do Dropbox), laudo e vacinação (pastas no iCloud).
- V3.00.57 — Ficha do Rafa ganhou tela própria no menu Filho (saiu do Calendário do Rafa): nome completo e idade no topo, Dados (plano, escola, pediatra, alergias…), Documentos com botão Abrir (carteirinha, RG frente e verso, certidão, laudo, vacinação) e Remédios em uso. Editar ficha continua com valor e link por campo.
- V3.00.58 — Calendário do Rafa: "Rotina do Rafa" retrátil e fechada por padrão; aberta mostra cada item com nome e resumo (dias, horário, quem), e clicar abre a edição completa do item (arrumado para o celular). Legenda mostra só quem aparece no calendário da tela (e sem responsável/choque só quando há). Cores trocadas: Adélia verde-água, Alice azul.
- V3.00.59 — Ficha do Rafa: CPF, RG e carteirinha do plano em destaque, número grande com botão Copiar (e Abrir o documento quando tem link). Nascimento com a hora (12/04/2013 às 16h36). Saíram escola, pediatra, alergias e local de nascimento.
- V3.00.60 — Ficha do Rafa: botão "+ Adicionar campo" embaixo (título, informação e link opcional); relê o banco antes de gravar para não apagar nada.
- V3.00.61 — Ficha do Rafa: CPF, RG e carteirinha voltaram para "Dados" (cada um com Copiar e, quando tem documento, Abrir); nascimento com a hora também em Dados; "+ Adicionar campo" no fim dos Dados.
- V3.00.62 — Ficha do Rafa: Copiar e Abrir documento viraram botões só com ícone, em bolinha; ao copiar aparece um aviso no centro da tela ("Copiado" + o número), que some em 3 s ou ao tocar na tela.
- V3.00.63 — Aviso de copiado com o verde único do app (#77DB89).
- V3.00.64 — Ficha do Rafa: campos podem ser agrupados (título maior); "Plano de Saúde" com Tipo (SulAmérica Clássico Apartamento), Produto (557) e Carteirinha (número completo, copiar e abrir).
- V3.00.65 — Ficha do Rafa: nome e idade no topo do mesmo quadro, sem o título "Dados"; Nascimento, CPF, RG, Tipo sanguíneo e Plano de Saúde nessa ordem, todos com o título no estilo do Plano de Saúde e a informação embaixo; contato de emergência saiu.
- V3.00.66 — Calendário do Rafa (Semana e Dia): remédio de doença aparece em cada horário (lido do campo Horários, ex.: "8h e 20h") como etiqueta branca com contorno preto, ícone de cápsula, nome e hora, por cima do bloco que estiver no horário ou sozinha; letra do mesmo tamanho dos blocos. Clicar abre o remédio.
- V3.00.67 — Calendário do Rafa: bloco de fundo (sem responsável e sem precisar de ninguém, como a Escola) ocupa a largura toda por baixo, e o que cai no mesmo horário (ex.: Dentista) fica por cima dele, sem dividir a coluna. Celular: os blocos do dia anterior não aparecem mais atrás da coluna de horas.
- V3.00.68 — Remédios (Calendário do Rafa e Ficha): cada remédio virou um cartão clicável, com ícone de cápsula e seta, para ficar claro que abre a edição. Saiu o minicalendário da semana dos remédios.
- V3.00.69 — Rotina do Rafa: seta de abrir/fechar maior, igual às do resto do app (› fechado, ⌄ aberto), no título e em cada item.
- V3.00.70 — Calendário do Rafa: todos os painéis abrem e fecham pela seta do título, dentro de um círculo (Responsabilidades, Compromissos, Remédios, Qual melhor horário?, Pessoas e cores começam abertos; Rotina começa fechada); o aberto/fechado fica guardado no aparelho. Pessoas e cores passou para o fim. Título da rotina só com a quantidade de itens.
- V3.00.71 — Calendário do Rafa: trocar de semana (puxando para o lado ou pelas setas) desliza a grade para o lado e abre a nova semana na segunda (voltando, abre no domingo); horas alinhadas à esquerda com o título, sem folga onde os dias apareciam atrás, e mais espaço para os dias; contador de horas saiu da semana, do dia e do mês e fica só em "Responsabilidades", que agora tem ‹ mês › para ver meses passados.
- V3.00.72 — Calendário do Rafa: Compromissos (e Remédios) vêm antes da Rotina; horas em Responsabilidades no formato 1h30min (não 1,5 h).
- V3.00.73 — Calendário do Rafa: trocar de semana arrastando refeito. Quando a rolagem chega ao fim, a grade acompanha o dedo; soltando depois de ~70 px ela sai de lado e a nova semana entra deslizando (abre na segunda; voltando, no domingo); soltando antes, volta ao lugar. Setas ‹ › e trackpad usam a mesma animação. Painel fechado (ex.: Responsabilidades) esconde o mês e a legenda do título.
- V3.00.74 — Calendário do Rafa, janela do dia: cada item virou um bloco na cor de quem vai (igual aos blocos do calendário), todos da mesma altura, como lista: nome e horário em cima, quem leva embaixo (trocar já pinta o bloco com a cor da pessoa); compromisso tem lápis para editar.
- V3.00.75 — Calendário do Rafa, janela do dia: tocar no bloco abre o horário (começo e fim) para mudar só naquele dia (rotina) — compromisso muda direto; aparece "só hoje" no horário mudado. Sem ninguém: o bloco fica só preto, sem "Ninguém ainda" nem "não precisa de ninguém"; a escolha de quem vai aparece ao tocar no bloco.
- V3.00.76 — CORREÇÃO Calendário do Rafa no celular: depois de trocar de semana os dias ficavam finos (os 7 espremidos na tela) porque o navegador reescrevia o estilo da grade e a regra de largura deixava de valer; agora usa uma classe própria. Trava da animação com liberação automática (não fica presa) e rolagem lateral contida na grade.
- V3.00.77 — CORREÇÃO Calendário do Rafa: voltar uma semana (puxar para a direita na segunda) agora abre no domingo da semana anterior; antes um redesenho logo depois rolava de volta para o dia de hoje/segunda.
- V3.00.78 — Calendário do Rafa: Almoço automático em cada dia de escola, do fim da escola (e da busca logo depois) até a próxima atividade, no máximo até 14h. Quem dá é quem leva para a atividade seguinte (sem atividade, quem buscou); trocar quem dá ou o horário na janela do dia vale só naquele dia.
- V3.00.79 — Calendário do Rafa: Almoço é bloco especial, na cor de quem dá com 50% de opacidade (texto escuro).
- V3.00.80 — Almoço do Rafa com a cor de quem dá a 20%.
- V3.00.81 — Dias de Rafa: quadrado do dia na cor de quem dorme (Tulio roxo, Amanda rosa, troca metade de cada), letra e número em branco; observações em pílula branca com o texto na cor de quem colocou; compromissos fora da rotina (do Calendário do Rafa) aparecem no dia também, em pílula branca com hora e nome, na cor de quem vai.
- V3.00.82 — Extratos: lançamento do cartão que entrou pela fatura em CSV não duplica quando o OFX do cartão chegar depois (o OFX confirma e fica com o código oficial).
- V3.00.83 — Financeiro PF: categoria nova "Livros" (cor fixa própria, sem mudar a cor das outras); livraria, livro, leitura, Kindle, Estante Virtual e Saraiva entram sozinhos em Livros (antes livraria ia para Lazer). Livrarias e Leitura do histórico passaram para Livros (o material escolar do Rafa de janeiro continua em Educação); Palato é Alimentação.
- V3.00.84 — Celular (todas as telas, a começar pelo Financeiro PF): abas e filtros numa linha só, rolando para o lado em vez de quebrar em duas, com letra menor; painéis, cartões de números e tabelas mais compactos.
- V3.00.85 — Revisão do celular em pé (só até 760 px; o computador não muda). Rolagem: os ouvintes de toque que podiam segurar a rolagem estavam presos no documento inteiro (calendário do Rafa e arrastar to-do), o que fazia o celular esperar o JavaScript a cada movimento do dedo em qualquer tela; agora ficam só na grade do calendário e na tarefa (`toqueAtivo` em ui.js). Sem desfoque atrás da barra do topo no celular. Sem rolagem dentro da rolagem: lista de meses e extrato do Financeiro crescem e a página rola de uma vez. Tabelas mais baixas e estreitas (letra 11,5px, linhas de 4px); a que ainda não cabe rola só para o lado dentro do quadro. Extratos em duas linhas (nome, meio e valor; categoria, vincular e PF/PJ). Mês fechado mostra só Entradas, Saídas e Saldo. Time Sheet: uma coluna (cronômetro e relatório › tarefas de hoje › to-do e avisos › projetos › registros), botões do topo só com ícone, barra do cronômetro do rodapé escondida nessa tela. Avisos com texto em cima e botões embaixo. Receita PJ: barra do cliente embaixo do nome.
- V3.00.86 — Celular: (1) Extrato do Financeiro (mês aberto e "Extratos PF/PJ"): o dia vira título ("sex, 27/11") antes dos lançamentos daquele dia e cada lançamento cabe numa linha só (nome, categoria e valor); sem meio, PF/PJ nem botão de vincular na linha. Tocar no lançamento abre uma janela com tudo (valor, data, meio, tipo, conta PF/PJ, categoria, etiqueta, descrição) e o "Vincular…"/"Desvincular"; os botões de dentro fazem a ação e a janela fecha. (2) Tela inicial: resumo do dia primeiro — Tarefas de hoje (planejado + to-do com hora), novo bloco "Rafa hoje" (o que é com você no calendário do Rafa) e To-do/Avisos; depois o Time Sheet (cronômetro, relatório, projetos, registros). A barra do cronômetro do rodapé voltou nessa tela. Computador sem mudança (títulos de dia e bloco do Rafa ficam escondidos).
- V3.00.87 — Celular, Financeiro PF: resumo do mês alinhado à esquerda; setas de abrir/fechar dentro de círculo (mês e extrato); "Grandes gastos" mostra só o título e abre numa janela com dia, nome, valor, nota e classe; caixinhas de seleção do extrato escondidas no celular. Computador sem mudança.
- V3.00.88 — Celular: o app não redesenha a tela enquanto a rolagem do dedo está ativa (dados chegando redesenhavam e devolviam a rolagem, a tela "ia e voltava"); extrato com as etiquetas alinhadas pela direita, junto do valor, e as grandes demais encolhem com reticências. Computador sem mudança.
- V3.00.89 — Celular, Financeiro PF mais leve: a conta de vínculos de custos fixos era refeita a cada lançamento (agora é guardada); o app não redesenha a tela quando o que apareceria é igual ao que já está (toques em celular/tablet); a leitura de rolagem antes de redesenhar olha só os elementos que importam. No teste com 2.500 lançamentos e processador 6x mais lento: redesenho de ~220 ms para ~50 ms. Computador: só a conta guardada.
- V3.00.90 — Celular, extrato: coluna do valor com largura fixa (bolinhas de entrada/saída alinhadas na vertical e valores à direita), etiquetas com a borda direita alinhada e reticências quando longas; o navegador só desenha as linhas visíveis (acaba com os blocos pretos ao rolar rápido). Computador sem mudança.
- V3.00.91 — Celular: o botão "Definir categoria" vira um botão preto "Definir" do mesmo tamanho das etiquetas; categorias grandes abreviadas (Reemb., Ass., Alim., Transp.) e bolinha de entrada/saída mais perto do valor; rodapé do menu lateral arrumado (bolinha sem encostar no texto, Atualizar/Sair numa linha). Financeiro: os cartões de totais (Entradas, Saídas, Sobra…) ficam num bloco "Resumo" fechado, que só é calculado ao abrir. Todo o app: várias mudanças de dados seguidas viram um só redesenho por quadro. Computador sem mudança visual.
- V3.00.91 (cont.) — Celular, Financeiro: sem o botão "Comparar meses"; Tudo/Conta/Cartão e os tipos (Entrada, Saída, Terapia, Reembolso, Interno) ficam dentro do Filtrar (aparecem sozinhos se algum estiver ativo).
- V3.00.92 — Mais leve: a tela inicial (Time Sheet) e o planejamento gastavam muito criando formatadores de data a cada bloco/projeto; agora o formatador é criado uma vez e o texto de entrega é guardado por tarefa. Montagem da tela inicial: ~120 ms → ~50 ms no teste com processador 4x mais lento. Nada muda na aparência.
- V3.00.93 — Celular: janelas (Definir categoria, Apelido etc.) abrem sem travar e dá para digitar sem atraso por letra (tirado o desfoque do fundo, que pesava no iPhone); os campos das janelas têm letra de 16px, então o iPhone não dá mais zoom ao digitar e o botão Salvar/OK continua visível; as janelas não abrem mais o teclado sozinhas no celular; no Apelido, Enter salva. Computador sem mudança.
- V3.00.94 — Relatório do Time Sheet redesenhado: "Trabalho" em número grande com Bruto e Pausas ao lado (cada um com dica); setas de dia anterior/próximo no cabeçalho; semana em botões-pílula (Seg 1h 12…) no lugar do gráfico de barras (15 dias e Mês mantêm as barras); abas Tudo (como era), Projetos, Tipos, Pausas, Programas e Arquivos no lugar do filtro; cada aba, menos Tudo, mostra rosca + lista com tempo e % (em Projetos a rosca é o bruto, com as pausas na lista e "Bruto" no centro). (zoom da linha do dia: feito na V3.00.96)
- V3.00.95 — Relatório do Time Sheet: a aba "Tudo" agora é o bruto do período dividido entre projetos (inclusive "Sem projeto") e pausas; "Projetos" mostra só os projetos registrados; na lista, o nome vira pílula colorida (cliente + projeto) como no resto do app, no lugar de bolinha + nome; saíram da aba "Tudo" os blocos recolhíveis antigos (cobertos pelas abas). Nova diretriz permanente no topo do BACKLOG (mesma linguagem visual no app todo).
- V3.00.96 — Linha do dia (Relatório e tela inicial): zoom automático — mostra só do começo do primeiro registro ao fim do último (arredondado para hora cheia, mínimo de 4 h; dia vazio: 8h às 18h), com rótulos de hora na posição certa; arrastar para dar zoom e a agulha de "agora" continuam funcionando.

- V3.00.97 — Relatório do Time Sheet: o seletor Dia/Semana/15 dias/Mês virou uma lista (mesmo padrão dos outros seletores do app) com 3 meses, 6 meses e Ano; 3 e 6 meses terminam no dia aberto e Ano é o ano do dia aberto; nesses períodos as barras somam por semana (3 e 6 meses) ou por mês (ano) e clicar numa barra abre aquela semana ou mês.
- V3.00.98 — Relatório do Time Sheet: voltou o visual de pílulas (Dia, Semana, 15 dias, Mês) com um botão redondo "+" depois; o "+" abre uma janela com 3 meses, 6 meses, Ano e "de um dia até outro dia" (Aplicar); o período escolhido aparece como uma pílula a mais, já marcada (ex.: "3 meses" ou "01/11/2026 a 20/11/2026"). De um dia a outro: até 31 dias barras por dia, até 200 por semana, acima disso por mês. Substitui a lista da V3.00.97.
- V3.00.99 — Relatório do Time Sheet: o botão redondo "+" agora tem a mesma altura do grupo de pílulas (Dia, Semana, 15 dias, Mês).

- V3.01.01 — Vacinas do Rafa: cartões avulsos (gripe 2015, VOP 2015, Coronavac 2022, Pfizer 2023, gripe 2026) ao final da tela.
- V3.01.00 — Vacinas do Rafa (menu Filho, `js/rafa-vac.js`): cartão de vacina digital no mesmo layout e nas mesmas posições da caderneta verde "Calendário da Criança e Adolescente" (16 colunas de vacinas × 1ª/2ª/3ª dose, 1º e 2º reforço) e da página "Situações Especiais", inclusive as caixas em branco. Cada caixa mostra data e vacina; lote, validade e vacinador ficam pequenos embaixo. Clique numa caixa para editar (a primeira edição salva o cartão inteiro em `tempo_settings.rafaVacinas`; até lá vale a transcrição). "?" amarelo = leitura incerta para conferir no cartão físico. Botão "Fonte" (escondido atrás dele): fotos originais guardadas na tabela `tempo_vacina_fontes` (fora da sincronização geral), cada uma baixada com um clique. Dose do HPV, Q Denga (20/04/2024, provável) e a caixa de 12/08/2024 estão marcadas como incertas. Faltam os cartões avulsos (COVID, VOP, gripe 2026): estão na planilha "Cartão de Vacina — Rafael" (Claude Sheets).
- V3.01.02 — Vacinas do Rafa: caixas fora do lugar (COVID na coluna do HPV, gripe na coluna do Tétano, dengue na coluna do Meningo) ou fora de ordem de data ficam esmaecidas (20%) no cartão; passar o mouse mostra o motivo e clicar leva ao registro correto nos cartões avulsos (destacado) com um aviso explicando, e um botão para editar a caixa; os cartões avulsos agora reúnem também todas as de gripe e de campanhas, em ordem de data, com COVID-19 juntas primeiro, depois Gripe e depois as outras; busca no topo por nome da vacina, doença ou data (destaca as caixas que combinam e filtra os avulsos).
- V3.01.03 — Vacinas do Rafa: as dengues ganham um grupo próprio nos cartões avulsos (COVID-19, Gripe, Dengue, outras); toda caixa de gripe, influenza ou dengue, mesmo no lugar certo, tem a dica "clique para ver" e leva ao registro nos avulsos (com aviso e botão "Editar esta caixa"); só as fora do lugar ou de ordem ficam esmaecidas.
- V3.01.04 — Vacinas do Rafa: botões no topo "Layout do cartão físico" (como estava) e "Layout correto" (covid, gripe e dengue em colunas próprias por data e a pólio avulsa VOP na coluna de pólio, sem cartões avulsos embaixo).
- V3.01.05 — Behance: as tarefas "Case: …" (aviso "Vira case?" e fila de cases) nascem como "sem pressa" e vão depois do trabalho de cliente no Calendário; as já criadas são ajustadas uma vez.
- V3.01.06 — Behance: "Sim, vira case" só adiciona à lista de cases a fazer (sem criar tarefa); "Começar" na lista cria a tarefa, que fica na fila de tarefas mas só entra no Calendário se um bloco for fixado à mão.
- V3.01.07 — Vacinas do Rafa, layout correto: as situações especiais (raiva, pneumo 23V, meningo B) entram na mesma tabela, nas últimas colunas.
- V3.01.08 — Vacinas do Rafa, layout correto: Febre Amarela e Febre Tifóide ganham coluna própria (a de febre amarela recebe a dose de 28/11/2026).
- V3.01.09 — Vacinas do Rafa: anotações a lápis do cartão (previsão da próxima dose) viram caixa tracejada com "a lápis · próxima dose"; lidas da foto: gripe 6 meses e dTpa 15 a 16 anos (marcadas com ? para conferir); campo novo na edição da caixa.
- V3.01.10 — Vacinas do Rafa: dTpa a lápis confirmada (15 a 16 anos, sem ?) e a anotação de gripe (6 meses) descartada.
- V3.01.11 — Vacinas do Rafa: avisos de próxima dose nos Avisos com botão "Criar to-do" (gripe do ano a partir de 1º de abril; dTpa aos 15 anos pela data de nascimento da Ficha).
- V3.01.12 — Notas fiscais: o que chega pela conversa da Alyne (Fênix) no WhatsApp passa a alimentar as Notas fiscais emitidas (mesma leitura da pasta do iCloud), sem duplicar; as notas de reembolso continuam como antes.
- V3.01.13 — Relatório do Time Sheet: no topo da caixa, botões "Relatório" (como era) e "Resumo do dia" (trabalho, bruto e pausas, projetos, tarefas trabalhadas, to-dos feitos e a fazer, compromissos do dia). A escolha fica salva.
- V3.01.14 — Resumo do dia só com o planejado, em lista com check ao lado: to-do marcado conclui o to-do; job planejado pergunta se conclui a tarefa; compromissos e entregas ficam como 'visto' do dia; clicar na linha abre os detalhes.
- V3.01.15 — Lista de to-dos separada em Hoje · Atrasados · Próximos; modal Editar to-do refeito (Data, Hoje/Amanhã/Em x dias, Começo e Fim) sem quebrar no celular.
- V3.01.16 — Reembolsos: preencher 'Reembolsado em' passa o Reembolso de 'a Pagar' para 'Feito!'; linhas antigas com data e 'a Pagar' foram acertadas uma vez.
- V3.01.17 — Resumo do dia: linhas refeitas (check, hora, texto e situação em fila, sem quebrar no celular).
- V3.01.18 — Comprovante do WhatsApp também compara com o valor que a nota deixou como sugestão: se bater, dá baixa e confirma o valor; se não bater, o aviso diz o valor da nota.
- V3.01.19 — Reembolso recebido que liga sozinho a uma linha agora passa o Reembolso para 'Feito!' e preenche 'Reembolsado em' com a data do extrato (Negado e Parcial não mudam).
- V3.01.20 — Reembolso parcial segue à procura: linhas 'Parcial (Errado)' continuam candidatas e, quando entra o valor cheio ou só o que faltava, a linha vira Feito! com observação. O que o plano pagou de cada parcial fica guardado (rbParcial).
- V3.01.21 — App Mac: toda nota ou comprovante salvo em imagem (PNG/JPG) ganha o PDF ao lado, e todo PDF ganha o JPG (mesmo nome). Ao abrir o app, os que já estavam na pasta também ganham o par que falta.
- V3.01.22 — Reembolsos: o botão 'Importar CSV do Notion' saiu do topo e entrou 'Reler notas (3 meses)', que manda o app Mac reler o WhatsApp e salvar no iCloud as notas e comprovantes que faltarem. (O importador de Despesas continua.)
- V3.01.23 — Pagamentos de quem paga você (Pedro, Amanda) saem da pasta _RAFAEL: o app Mac passa a salvar em _FINANCEIRO/PAGAMENTOS/Ano_Mes. Outubro de Homero e Patrícia ganhou nota e comprovante (JPG e PDF) na pasta 2026_10 das terapias e ligados às linhas.
- V3.01.24 — A pasta dos comprovantes de quem paga você (Pedro, Amanda) passa a se chamar _FINANCEIRO/PAGAMENTOS RECEBIDOS.
- V3.01.25 — Reembolsos no celular: o topo ficou compacto (as três etapas lado a lado; média e totais saem do celular) e entrou o botão 'Versão resumida', que tira as datas e deixa nome · valor · pagamento · requerimento · reembolso · links · notas. Começa ligada no celular; a escolha fica salva.
- V3.01.26 — Reembolsos, versão resumida no celular: a tabela cabe na largura da tela, sem rolar para o lado. Rótulos curtos (Nome, Valor, Pgto, Req., Reemb., Links, Notas), valor sem R$ e sem ,00, links só com a inicial (N = nota, C = comprovante) e notas cortadas com … (toque para ver/editar).
- V3.01.27 — Reembolsos: o formato compacto da versão resumida (rótulos curtos, valor sem R$, links N/C, sem o ×) vale só no celular; no computador a versão resumida mantém as colunas normais, só sem as datas.
- V3.01.28 — Reembolsos, resumida no celular: 1ª linha com nome · valor · pagamento · requerimento · reembolso e, logo abaixo, links e anotação completos (sem cortar). As três caixas do topo ficaram menos arredondadas.
- V3.01.29 — Reembolsos, resumida no celular: tudo em uma linha só (nome · valor · pagamento · requerimento · reembolso · links · notas); links e notas completos à direita, rola-se para o lado; nome fixo à esquerda.
- V3.01.30 — Reembolsos, resumida no celular: nome · valor · 3 status pequenos e fixos · botão "+" em círculo que abre datas, links e notas completos embaixo da linha.
- V3.01.31 — Reembolsos, resumida no celular: colunas com largura fixa (ignora larguras salvas que escondiam os status): nome · valor · 3 status · +.
- V3.01.32 — Reembolsos, resumida no celular: colunas mais apertadas para o + aparecer na tela inicial, sem rolar para o lado; rodapé de contagem oculto.
- V3.02.01 — Fila de ajustes: botão "Baixar prints" (salva os prints na pasta Downloads) e versão do ajuste visível ao lado da tela. Time Sheet: a caixa "Etapa atual" só aparece quando há etapa atual definida.
- V3.02.02 — Financeiro: regra fixa PJ — Magnific, Claude e ChatGPT (categoria Assinaturas) e Fênix, PJBank, DAS-Simples, MEI, Receita Federal e prefeitura contam sempre como PJ, mesmo pagos pela conta PF. O PF continua mostrando; o PJ nunca mostra gasto pessoal. IPVA, Detran e tarifa do banco ficam no PF.
- V3.02.03 — Financeiro: o estorno de IOF ("IOF de volta de Anthropic* Claude Sub") também conta como PJ, junto com a assinatura do Claude.
- V3.02.04 — Categorias: "Assinaturas e programas" virou só "Assinaturas" (PF/PJ vem da conta); novo tipo PJ "Salário"; Pedro (Nuvem Shop) é Freela PJ e continua se repetindo todo mês; Adobe entra na regra fixa PJ (Assinaturas); Freela recebido conta sempre como PJ. Lista de categorias do extrato sem nomes repetidos.
- V3.02.05 — Despesas PJ: o tipo "Salário" passou a se chamar "Fee" (mesmo nome já usado no extrato); fee de dezembro em R$ 15.000.
- V3.02.06 — Importador do OFX do Nubank: compra internacional e o IOF dela têm o mesmo FITID e só o IOF entrava; agora a compra entra com sufixo "#compra". Recuperadas 15 compras de novembro (Magnific R$ 186,30, Claude R$ 113,85, Anthropic R$ 29,94, Paypal Freebird R$ 731,73 e outras da viagem).
- V3.02.07 — Extratos: cada OFX recebido por e-mail agora é guardado no banco (tabela tempo_ofx_arquivos), para reler o histórico sem depender do Gmail.
- V3.02.08 — Rodapé da barra lateral sem sobreposição; Despesas abre no mês em vigência; pagamento de um mês não marca o mês seguinte antes do dia 25; botões de vínculo no Financeiro menores e à direita (texto "Vincular"); botão apertado fica preto com texto branco; chips com nome longo cortado.
- V3.02.09 — Botões do cabeçalho das janelas na mesma altura; X das opções da tarefa vira seta pra cima; rolagem escura no menu; "+" de períodos preto fixo; pin/↺/X do Calendário em círculos; to-do feito por baixo com transparência; setas de abrir/fechar em círculo no Financeiro; Ficha do Rafa abre links no navegador (app do Mac).
- V3.02.10 — Fila de ajustes: pílula do caminho no cartão do timer na largura toda; blocos do Calendário com cantos de 8px; nomes longos nos chips de arquivo mostram só o começo + …; botão "Ciclo Alice" sai do Calendário e vai para o menu do app do Mac ("Ciclo da Alice…", logo abaixo de "Ler WhatsApp agora"); caixas de botões (Categoria/Meio/PF-PJ…) com cantos concêntricos.
- V3.02.11 — Calendário: to-dos mesclados no mesmo horário aparecem um a um, escritos e com check cada um (o bloco cresce para mostrar todos).
- V3.02.12 — Exames do Rafa (menu Filho): fotos viram páginas escaneadas (acha a folha, endireita, limpa) e um PDF único; lista com busca e filtro por tipo/ano; exame aberto mostra resumo, pontos de atenção, tudo o que está escrito (texto, tabelas, recortes de gráficos/imagens) e as páginas; "Copiar instruções" para o GPT e "Colar resultado da IA" (formato fixo). No app do Mac, PDF e fotos originais reduzidas vão para iCloud/_RAFAEL/_Exames. Precisa da tabela tempo_exames (db/schema.sql).
- V3.02.13 — Exames: ao escolher a foto, abre o editor (como o do iPhone) com o recorte proposto, cantos e bordas arrastáveis, filtros Original / Quadro branco / P&B com intensidade e Girar.
- V3.02.14 — Exames: a foto no editor cabe na tela (cantos e bordas continuam alinhados).
- V3.02.15 — Exames: a leitura propõe título, data, tipo, palavras-chave, resumo e pontos de atenção numa tela de conferência (tudo editável antes e depois); palavras-chave no fim do exame, clicáveis e na busca; botão "Ler com IA" (precisa da chave ANTHROPIC_API_KEY no Vercel; sem ela, "Copiar instruções" + GPT).
- V3.02.16 — Exames: aceita PDF (Arquivos do iPhone) e pasta, lê o texto (OCR no navegador / texto do PDF) e manda só texto à IA (GPT ou Claude, modelo pequeno); busca pelo texto; Mac: clicar no app traz a janela (minimizada/escondida)
- V3.02.17 — Exames: ao salvar, leitura (OCR + IA) em segundo plano com aviso 'Processando em segundo plano'; IA preenche título, data, tipo, palavras, laboratório, médico, resumo e atenção sozinha
- V3.02.18 — Exames: seções do exame dobráveis com chevron em círculo; só Resumo e Pontos de atenção abertos
- V3.02.19 — Botões: hover nunca branco sobre branco (cabeçalho das janelas)
- V3.02.20 — Exames: círculo do chevron visível sobre o fundo cinza
- V3.02.21 — Avisos: só 'Ok' e 'Está errado, resolver' (abre a janela do item); tirado o 'Resolvido' que dizia não ter resolvido
- V3.02.22 — Check padrão do to-do (só o tique, sem caixa) em todos os círculos de concluído (Hoje, projeto, planejamento)
- V3.02.23 — Exames: várias fotos de uma vez (recorte proposto já aplicado, Editar página a página depois); Salvar fecha na hora e grava/lê em segundo plano
- V3.02.24 — Exames: abre só com os textos; imagens das páginas só carregam ao abrir 'Páginas', 'O que está escrito' (com imagens), Baixar PDF ou reler
- V3.02.25 — Exames: Baixar PDF volta a funcionar (janela com link Baixar/Abrir; no Mac salva na pasta do iCloud)
- V3.02.26 — Exames do Tulio: mesma tela e mesmo código dos do Rafa; a IA lê o nome do paciente (Rafael/Rafa/RN de Amanda → Rafael; Tulio → Tulio) e manda o exame para a lista certa; Mac guarda em _TULIO/_Exames
- V3.02.27 — Exames: câmera própria com Repetir / Continuar fotografando / Concluir; anexa todas as fotos no fim
- V3.02.28 — Exames: data antes do título (25/11/2026 - …); exames sem resumo voltam a ser lidos sozinhos ao abrir o app (se a aba fechou no meio); lista do Tulio atualiza ao carregar
- V3.02.29 — Nova seção 'Saúde' no menu: Exames do Tulio (saiu de Filho) e placeholder 'Ciclo da Alice' (do backlog); demais páginas entram quando o Tulio passar os pontos
- V3.02.30 — Saúde: páginas reservadas Sono, Nutrição e Academia
- V3.02.31 — Exames: chevron redondo (tamanho fixo) e busca/filtros em caixa branca com borda, bem visíveis
- V3.02.32 — Exames: botão 'Enviar mais de um exame' (salva e abre outro em branco) e 'Vários PDFs' (cada PDF vira um exame)
- V3.02.33 — Exames: rede de segurança — o exame fica guardado no aparelho (IndexedDB) até o banco confirmar; se falhar ou a aba fechar, é reenviado ao abrir o app, com aviso de erro de 10s
- V3.02.34 — Exames: botão 'Enviar mais de um exame' no topo da lista (modo sequência: Salvar e enviar o próximo / Terminar); 'Trocar de projeto sem pausar' só aparece no Time Sheet
- V3.02.35 — Exames: 'Enviar mais de um exame' abre o seletor de arquivos direto (ex.: 30 PDFs); cada arquivo vira um exame, a IA lê no máximo 2 por vez
- V3.02.36 — Exames: lista por ano com Resumido/Completo; sem pontos de atenção na lista; botões Editar / Ver similares / Apagar em cada exame; tipos dinâmicos (a IA casa com um existente ou cria novo); nomes padronizados pela IA (recebe os nomes e categorias já usados)
- V3.02.37: Fila de ajustes abre rápido (abertos completos; feitos escondidos, 10 por página, sem prints); exames: tipos/títulos padronizados.
- V3.02.38: lista de exames no celular com botões só ícone (título volta a aparecer).
- V3.02.39: sincronização do Gmail/OFX leve (consulta em lote, no máx. a cada 15 min): tirava o banco do ar com milhares de leituras.
- V3.02.40: leitura por IA: resposta maior (16k) e uma nova tentativa automática se vier fora do formato.
- V3.02.41: aviso 'Vira case no Behance?' só para projetos criados no app e concluídos a partir de 01/12/2026 (não mais por tarefa importada); avisos antigos apagados.
- V3.02.42: sync do Gmail com trava (não repete em 5 min, marca início); avisos/ajustes duplicados por corrida entre aparelhos não geram mais alarme.
- V3.02.43: banco com chave única por aviso (sem duplicata entre aparelhos); 70 avisos repetidos apagados.
- V3.02.44: extrato do banco só é lido ao entrar nas telas financeiras (e no botão Atualizar), sem releitura a cada minuto nem ao abrir o app.
- V3.02.45: aviso de exame repetido (mesma pessoa, data e nome).
- V3.02.46: extrato do banco lido também ao abrir o app e a cada 60 min (com o app visível).
- V3.02.47: aviso EXAME REPETIDO com botão 'Ver o que já tem registrado'.
- V3.02.48: abertura mais leve: extrato do banco lido uma vez só (era três), em páginas paralelas, e só 15 s depois de abrir o app.
- V3.02.49: "Uso do app" (Relatórios > Geral): tempo e aberturas de cada tela por dia, semana, mês, ano e sempre, no Mac, celular e navegador; telas removidas em cinza, renomeadas com o nome novo; resumo no fim da análise semanal e mensal.
- V3.02.50: cache do aparelho sem os avisos resolvidos há mais de 30 dias (ficam no banco; pendentes e adiados continuam). Nada some da memória nem do banco.
- V3.02.51: envio de exames um por vez e banco devolve só os dados leves (antes 10 PDFs juntos davam Load failed/500/502); uma segunda tentativa antes de avisar.
- V3.02.52: exames de PDF digital ficam bem mais leves (páginas menores, sem segunda cópia das imagens); a leitura do texto não muda (vem do próprio PDF). PDF escaneado continua como antes.
- V3.02.53: menu do app do Mac: "Ler WhatsApp agora", "Ciclo da Alice…" e "Reler notas…" viram um item só, "Reler WhatsApp nos últimos 3 meses", que lê só o que for novidade (notas, comprovantes, contagens e a varredura da Alice). O botão Reler da tela de reembolso continua relendo tudo.
- V3.02.54: fila de ajustes: texto dos botões da lista de exames alinhado ao ícone; "+" do botão preto mais firme; botão de enviar vários exames só no app do Mac; chevron sempre círculo perfeito (menu lateral e seções); To-do: Próximos em ordem de data (sem prazo por último) e check sempre visível; trava automática contra botão branco sobre branco (js/contraste.js); Uso do app com filtros nomeados e separador; aviso de conta vencida/recebimento atrasado oferece abrir, gerar to-do ou adiar.
- V3.02.55: Despesas: clicar na despesa mostra a evolução mês a mês (linha) e o botão Editar; cobrança por sessão só aparece com o checkbox marcado; caminho de arquivo na Anotação vira o botão do arquivo. Exames: o envio guarda um id no aparelho (reenvio não cria linha igual) e arquivo com o mesmo texto de um exame já registrado não é salvo de novo (aviso EXAME REPETIDO).
- V3.02.56: exame repetido não entra: além do texto igual, o mesmo número de ficha do laudo também barra o envio.
- V3.02.57: pastas do iCloud: _FINANCEIRO/PJ (Notas fiscais e Pagamentos recebidos) e _FINANCEIRO/PF (contas pessoais, ex.: luz). App do Mac e links salvos apontam para os novos caminhos.
- V3.02.58 (fila 1/12): rolagem do menu na cor do menu; setas dos grupos do menu brancas e sem bola; cabeçalho da janela do cliente na cor do cliente e da janela do projeto na cor do cliente clarinha; projeto concluído não aparece como atrasado; cards de projeto encaixados (sem buracos); lista de exames não perde o resumo quando uma carga antiga chega depois da leitura da IA.
- V3.02.59 (fila 1/12): Clientes: caixa "Só clientes com projeto ativo" (padrão ligado; a busca ignora o filtro).
- V3.02.60 (fila 1/12): menu: Agências, Clientes, Projetos, Tarefas e Contatos viram itens separados, acima de PJ (que fica com Orçamentos, Financeiro PJ e Notas fiscais).
- V3.02.61: o visual V2 foi apagado: só existe o V3. Saiu o botão Visual das Configurações, o arquivo css/v3.css foi juntado ao fim de css/styles.css (mesma ordem, mesma aparência) e o <html> já nasce com a classe v3.
- V3.02.62: calendário em modo manual (padrão): tarefa nova não ganha horário sozinha; botão 'Abrir tarefas pendentes (N)' mostra todas sem horário para puxar à grade; botão 'Encaixe automático' liga/desliga. Corrige hover da aba ativa e contraste do chip da Amanda.
- V3.02.63: grupo "tempo" do WhatsApp: protocolos de reembolso (print 'Solicitação recebida' ou 'Histórico') ligam à linha do mês pelo valor, SR e protocolo vão para a Anotação, requerimento vira Feito/Refeito, print salvo em _Terapias/<mês>/protocolo. Não reconhecido → pergunta à API. Precisa 'Atualizar app' no Mac.
- V3.02.64: texto do protocolo na Anotação padronizado pelo app: 'SR … · Protocolo … · Pedido dd/mm' (reescreve versões antigas do mesmo protocolo).
- V3.02.65: fila de ajustes: média por mês sem o mês atual; relatório do banco em duas linhas; fluxo com zoom (pinça/Alt+scroll), mover com Espaço e criar etapa ao soltar o fio no vazio; Reunião alinhada; status sem opções repetidas; tarefa arrasta com as subtarefas; mês novo de reembolsos só quando chega nota/pedido/vira o mês, com terapeutas repetidas zeradas; previsão de reembolso (10/15 dias úteis); check verde com tique preto; cabeçalho de exame no celular.
- V3.02.66: tarefas pendentes em painel lateral no calendário (busca, cartões na cor do projeto com o tempo que falta, arrastar até o horário).
- V3.02.67: tarefas pendentes em painel sobre sábado/domingo (some ao puxar para dentro do calendário), filtros (cliente, agência, projeto, prazo, tamanho); bloco de vários to-dos arrasta inteiro.
- V3.02.68: to-do dentro do bloco de vários arrasta sozinho; X nos blocos 'Rafa: …' (Calendário do Rafa) agora tira do dia de verdade.
- V3.02.69: to-dos próximos (mesmo horário, sobrepostos ou até 30 min de distância) grudam num bloco só; arrastar o bloco mantém o afastamento entre eles.
- V3.02.70: proposta de nova entrega nunca no passado; filtros das pendentes atrás de um botão (ativos viram pílulas); cartões pendentes do tamanho dos blocos do calendário.
- V3.02.71: cartões das pendentes mais baixos (cerca de 55% da altura no calendário, entre 58 e 150 px).
- V3.02.72: cartões das pendentes todos da mesma altura e texto no tamanho do calendário; ícone no botão Filtros.
- V3.02.73: tarefa planejada que está sendo registrada: o registro pinta do começo até agora e o plano só aparece dali para baixo.
- V3.02.74: o plano da tarefa registrada recomeça depois do registro mesmo que o registro tenha começado depois do início planejado.
- V3.02.75: seletor de projeto do registro mostra os fechados no fim da coluna (clique pergunta 'Reabrir projeto?'); lembretes padrão não se multiplicam mais (cada parte só é semeada se não existir).
- V3.02.76: linha 'Reunião' da lista de tarefas alinhada com as outras (espaço do chevron); o app funde sozinho cópias de status e tipos de trabalho na abertura.
- V3.02.77: lembrete com aviso ainda aberto não empilha outro igual (de madrugada apareciam 9 de 'Noite e fim de semana'); o novo substitui o antigo.
- V3.02.78: to-do com seleção de vários (Shift ou ⌘+clique): barra Para hoje · Amanhã · Concluir · Editar; edição em grupo só aplica o que foi mexido (título e hora de cada um ficam); Excluir vários com confirmação; Esc limpa.
- V3.02.79: barra de seleção do to-do em duas linhas (cabe no painel estreito) e Shift+clique não seleciona texto da página.
- V3.02.80: botões da barra de seleção do to-do com contraste (Editar estava preto no preto); to-do marcado não sai do alinhamento.
- V3.02.81: Alice: a varredura do WhatsApp conta também as suas mensagens na conversa dela (menstru…/cistite); data escrita (02/12) vale mais que 'ontem'; data de hoje não vira ano passado.
- V3.03.06 — Calendário: contorno de 1px nos blocos; to-dos agrupados respeitam a largura da caixa; textos dos blocos altos quebram linha, e os curtos ficam em uma linha; no celular, degradê e desfoque mais leves.
- V3.03.07 — Calendário conforme Assets do Figma: chips de cliente com 14px e padding de componente; checkboxes circulares de 14px; contornos de 1px e raio de 12px; caixas de to-do com mínimo de 24px; botões do cabeçalho em pílula de 30px; ocultar contagem de to-dos agrupados.
- V3.03.08 — Calendário: refinado pelo componente selecionado no Figma; caixa de to-do com borda 1px + padding 4px (mínimo exato de 24px), títulos 10/14, checks alinhados e esmaecimento de 37px com blur 1px.
- V3.03.09 — Calendário: registros sem contorno; rotinas com preenchimento lilás em degradê transparente; To-Dos alinhados pelo topo, com checkbox a 4px do topo e lateral e 4px do texto, cantos de 12px e altura mínima de 24px; desfoque lateral dos grupos contido dentro da caixa; check marcado verde com tique preto e sem aro; linhas da grade com 4px, bloco de 15 min com 24px e To-Dos com 24px + 18px por item extra; ações de hover brancas com contorno roxo; pin de 14px sempre visível, a 4px do topo e da lateral, e X visível só no hover; texto das rotinas em Inter 12 Semibold com padding do Figma; pin roxo indica bloco bloqueado, sem edição ou desbloqueio.
- V3.03.14 — Calendário: pin e X dos boxes de rotina usam os vetores originais de 14px do Figma; pin fica sempre visível, com estado roxo preenchido para bloqueios, e o X aparece só no hover.
- V3.03.15 — Calendário: títulos e horários padronizados em Sora no tamanho de “Trocar Pneu”; blocos de 24px alinhados pelo topo com o mesmo recuo; espaçamento entre chip e título ajustado.
- V3.03.16 — Calendário: rotinas com o mesmo arredondamento de 12px dos outros boxes; texto com 8px à esquerda e 6px no topo.
- V3.03.17 — Calendário: visualização de um dia usa a cascata da semana; bloco sozinho ocupa toda a largura e sobreposições se empilham da esquerda para a direita.
- V3.03.18 — Calendário: seis ícones vetoriais do Figma (pin, X e retorno com estados) em 14px; registro de projeto com cliente em raio 12px.
- V3.03.19 — Calendário: raio de 12px também na variação automática dos registros com chip de cliente (ex.: BEM BRASIL).
- V3.03.20 — Dias de Rafa: nova visão anual somente para consulta, com os 12 meses e dias representados por pontos coloridos; legenda e orientação de edição permanecem na visualização mensal, com layout responsivo.
- V3.03.21 — Dias de Rafa: espaçamento horizontal entre bolinhas igual ao espaçamento vertical, mantendo o vertical como referência em desktop e celular.
- V3.03.22 — Dias de Rafa: espaçamento horizontal das bolinhas igual ao vertical, usando o vertical como referência; removida a legenda explicativa extensa da visão mensal.


## V3.03.23
- Visão anual de Dias de Rafa: três meses por linha em telas estreitas.
- Contadores mensais T, A e T/A ao lado do nome de cada mês, com cores correspondentes; T/A em cinza.
- Contadores disponíveis em mobile e desktop.

## V3.03.24
- Calendário do Rafa: Fabi/Sarah (AT) muda automaticamente para a cor de Túlio quando Rafa dormiu com ele e para a cor de Amanda quando dormiu com ela.
- Aloma em janeiro fica somente em 07/01 e 11/01, das 14h às 14h50.

## V3.03.25
- Calendário do Rafa: editor agrupa cada terapeuta em uma ficha com vários períodos independentes, cada um com datas, dias, horários, responsável e modalidade próprios.
- Períodos podem ser adicionados, editados ou apagados individualmente; o editor impede sobreposição de datas, dias e horários dentro da mesma terapeuta.
- A rotina do calendário expande os períodos agrupados sem perder ajustes de horário/responsável por dia nem regras dinâmicas como Fabi/Sarah.


## V3.03.26
- Calendário do Rafa: Fabi/Sarah preserva a casa padrão de cada atendimento como fallback quando não existe registro de com quem Rafa dormiu na noite anterior (por exemplo, domingo). Períodos novos dessa ficha copiam a regra dinâmica e o fallback.


## V3.03.27
- Dias de Rafa: cartões da visão anual seguem o frame 38:807 do Figma, com mês/ano em chip, contagens T/A/T-A e pontos diários coloridos conforme com quem Rafa dormiu.
- Calendário Rafa: nome da seção padronizado; preferência regional “de Rafa”, não “do Rafa”.


## V3.03.28
- Dias de Rafa anual: cartões ajustados aos frames Mac e iPhone do Figma. Mac usa quatro colunas maiores; iPhone, três colunas menores. Mês por extenso, pontos e contagens T/A/T-A dinâmicos seguem o registro real; controles e legenda permanecem.


## V3.03.29
- Calendário Rafa: correção de gravação de configurações quando a linha já existe no Supabase, mesmo que ainda não esteja no cache local. Lixeira no detalhe do dia apaga só aquela ocorrência recorrente; os demais dias e regras dinâmicas permanecem.


## V3.03.30
- Dias de Rafa anual: distribuição dos pontos diários segue o Figma; primeira linha com recuo de duas colunas, mantendo o total de dias e os dados reais de cada data.

## V3.03.36
- Detalhe do projeto (Tarefas + observações) atualizado com base no frame 77:11647 do Figma: gaveta ampla, cabeçalho amarelo, abas e ações em pílula, tarefas alinhadas, prazos roxos e observações integradas.
- Tipografia Sora e alturas dos controles padronizadas na página; versão mobile reorganizada sem remover ações.

## V3.03.37
- Detalhe do projeto: escala de títulos, abas, tarefas, editor e rodapé alinhada às medidas do frame 77:11647 do Figma; cores corrigidas no cabeçalho, reuniões e tarefa concluída.
- Entregas voltam ao formato de faixa roxa preenchida do Figma, com nome, prazo, horário e exclusão editáveis.

## V3.03.38
- Detalhe do projeto: revertido o aumento indevido de tipografia e controles da V3.03.37, mantendo as correções de cor e a faixa roxa preenchida de entrega.
- Gaveta do projeto ocupa toda a altura útil da janela (1028 px no Mac), sem margem vertical.

## V3.03.39
- Detalhe do projeto calibrado pelo frame original 77:11647 do Figma: escala proporcional para a altura da janela, preservando a proporção da gaveta e a hierarquia visual.
- Cabeçalho segue os chips do Figma (sigla da agência e cliente em chip branco); observações editáveis aparecem logo abaixo das tarefas e seguem visíveis no resumo.
- Tipografia, cores, faixas de tarefa/entrega, botões, editor e rodapé alinhados às medidas do frame.

## V3.03.40
- Detalhe do projeto: aviso de prazo ocupa a mesma faixa das ações, sem empurrar tarefas e observações para baixo; a rolagem horizontal das abas fica oculta como no Figma.
- Botões Arquivar e Editar dados do rodapé recebem o preenchimento escuro e texto branco da referência, respeitando a cascata global de estilos.

## V3.03.47
- Detalhe do projeto: sem prazo definido, exibe a data e hora estimadas pelo planejamento no formato do Figma; o campo de hora permanece editável ao passar o mouse.

## V3.03.46
- Detalhe do projeto: cápsulas de tempo, ícone de reuniões e ações das tarefas ajustados às cores, posição e formato do frame original.

## V3.03.45
- Detalhe do projeto: cabeçalho alinhado às coordenadas do frame 77:11647, com chips e título sem deslocamento duplicado e ações agrupadas à direita como no Figma.

## V3.03.44
- Detalhe do projeto: alinhar nome, rótulo, data e hora da faixa de entrega às posições percentuais do frame original do Figma.

## V3.03.43
- Faixa de entrega no detalhe do projeto: texto e campos posicionados sem sobreposição, seguindo as colunas da referência Figma.

## V3.03.42
- Detalhe do projeto: linhas de prazo e horário compartilham a coluna do Figma, tarefa fixa mostra o tempo dentro do chip branco, e cada tarefa tem checkbox funcional para concluir/reabrir.
- Faixa de entrega alinhada à posição da referência original do Figma.

## V3.03.41
- Detalhe do projeto: aviso de prazo vira um indicador compacto na faixa de ações, mantendo a altura e a posição do conteúdo iguais ao frame 77:11647 do Figma.
- V3.03.48 — Fila de ajustes (lote 1): chevron do extrato sempre em círculo; Atualizar verde com texto branco e Sair branco com texto preto; botões do projeto com fundo branco; Salvar com texto branco e Excluir vermelho sólido nos modais; Dias de Rafa sem tracejado; horário produtivo sem listras; cor da Amanda #FF3976 em todo o app.
- V3.03.49 — Fila de ajustes (lote 2): janela de agência/cliente na cor dela com pílulas brancas e texto preto; pílulas de sigla com largura padrão; Cliente Direto duplicado vazio apagado; Cliente do projeto com dropdown de busca.
- V3.03.50 — Avisos: botões por caso. Padrão: Ok · Resolver · Criar to-do · Adiar…; cada tipo ganha só o que faz sentido (despesa vencida, cobrança, nota, orçamento, exame, alerta do WhatsApp: to-do e adiar; hora sem registro, semana, férias, Behance: adiar; pausa, sessão e início ficam como estavam). Resolver vai direto ao item.
- V3.03.51 — Fila: links da Anotação nas Despesas viram pílula (Comprovante, Fatura, Nota fiscal, Arquivo ou Link; caminhos do iCloud com espaço funcionam); chips agência e cliente sempre com a mesma altura e peso.
- V3.03.52 — Fila: grupo 'Trabalho' no menu (Agências, Clientes, Projetos, Tarefas, Contatos); Avisos acima do To-do no painel lateral; rotinas curtas do Calendário com o texto centralizado.
- V3.03.53 — Fila Time Sheet: fim do dia mostra 'Falta fazer' (o dia só fecha na virada); etapas do fluxo ganham deadline; tempo previsto em h:mm (5:30); lista da rosca sem linhas e mais junta; checkbox volta nas tarefas de 'Feito hoje'; saiu a pergunta 'vira case' e a menção ao Behance no Bom dia; sessão atual lista as tarefas do projeto com 'Terminei, próximo' (pergunta antes de concluir) e 'Trocar'.
- V3.03.54 — Fila Calendário: pergunta de concluir o projeto ignora a tarefa fixa de Reuniões e vale também ao cancelar; caixa 'Dia cheio' sem a barra bagunçada; esticar o bloco além da previsão amplia a previsão (não volta mais ao tamanho antigo); filtro Trabalho dividido em Registrado e Planejado (Planejado ligado mostra o planejado de dias passados, a partir do plano da manhã); Desfazer vira botão redondo com ícone; campo de link das observações abre junto da barra; to-do feito riscado nos dois formatos; compromissos (bloqueios) abrem para editar e apagar.
- V3.03.55 — Fila Calendário Rafa: compromisso com opção 'Dia todo' (só o título, sem hora; antigos 0h–23h59 contam como dia todo, em faixa fina na grade); arrastar para mudar hora/dia e puxar a borda de baixo para mudar duração na grade da semana/dia (rotina muda só naquele dia); seletor 'quem leva e busca' e horas do dia no padrão pílula do app.
- V3.03.56 — Fila: cabeçalho da semana no celular sem data cortada pelas letras; botões do topo (Baixar prints e +) com a mesma altura; Vacinas do Rafa: caixas em dia ficam verdinhas, coluna atrasada ou com registro errado fica vermelha e vai para a primeira posição, depois gripe, covid e dengue (layout correto passa a ser o padrão).
- V3.03.57 — Fila Projetos: Editar e Fechar do projeto com a mesma altura do botão Registrar tempo; deadline com rótulo, data e hora alinhados às colunas das tarefas.
- V3.03.58 — Despesas: plano de saúde da Alice. O app do Mac lê o PDF que ela manda no WhatsApp (conversa Alice Pires), guarda no iCloud (_RAFAEL/_Plano Alice) e o site liga à despesa 'Plano Saúde Alice' do mês com a pílula Plano e o código para abrir. Requer reinstalar o app do Mac. Fênix/Nibo e fatura Nubank ligadas pela tarefa automática de e-mails.
- V3.03.59 — Gaveta do projeto (aba Tarefas) refeita igual ao Figma: cabeçalho amarelo, abas, linhas de tarefa/reunião/deadline, campos de nova tarefa, observações e rodapé nas medidas do Mac.
- V3.03.60 — Gaveta do projeto: deadline com data e hora na mesma linha e campo Previsto sem corte.
- V3.03.61 — Gaveta do projeto: deadline com data e hora corretamente lado a lado.
- V3.03.62 — Tarefas igual ao Figma (VER AQUI): seta em círculo nas linhas, painel Detalhes da tarefa (subtarefas, registro de concluída/reaberta/prazo) e Detalhes do deadline (Marcar como entregue); coluna do prazo mostra Entregue em / Prazo / Entrega estimada.
- V3.03.63 — Tarefas: barra de cima (Esconder canceladas, aviso e Resolver) e Observações sem rótulos, com o título dentro da caixa, como no Figma.
- V3.03.64 — Fluxo de nós igual ao Figma: deadline vira quadro (verde entregue / roxo aberto) em volta das etapas, check no cabeçalho da etapa, campos Deadline, Responsável e Custo em pílulas; o quadro arrasta com as etapas.
- V3.03.65 — Fluxo de nós: o quadro do deadline nunca fica cortado no topo e as etapas ficam mais juntas.
- V3.03.66 — Subtarefas na lista iguais ao Figma: seta só nas tarefas que têm subtarefa (à direita do nome), subtarefa mais enxuta (bolinha, nome, tempo trabalhado e Entregue em).
- V3.03.67 — Tarefas iguais ao Figma: sem ≈ no previsto, números em pílula de largura fixa com Trabalhado/Previsto alinhados à esquerda, triângulo de aviso no fim da pílula, chevron antes do play e aviso vermelho (Resolver) com o triângulo cheio.
- V3.03.68 — Reordenar tarefas e deadlines arrastando a linha inteira (sem alça): mãozinha em qualquer espaço que não seja botão/campo, as outras linhas deslizam ao arrastar; o deadline pode ir antes de qualquer tarefa.
- V3.03.69 — Faixas da lista de tarefas todas com a mesma altura fixa (110 px): tarefa, concluída, deadline e Reuniões (o fio entre faixas não soma mais 1 px).
- V3.03.70 — Fluxo de nós: o quadro do deadline tem largura mínima para o cabeçalho (nome, Entregue em/Prevista para e Deadline) caber inteiro.
- V3.03.71 — Nome do deadline aproveita o espaço até 10 px antes do status (antes cortava em 294 px).
- V3.03.72 — Fluxo de nós: sem o campo Custo R$; Responsável só aparece quando alguma etapa é de outra pessoa (aí em todas, mostrando Túlio ou o nome); a altura da etapa acompanha.
- V3.03.73 — Nome do deadline vai até 10 px antes do "Prevista para/Entregue em" (deadline não tem status).
- V3.03.74 — Fluxo de nós: quadros de deadline que se sobrepunham (posições antigas) são rearranjados uma vez, sem mexer nos que já estão certos.
- V3.03.75 — Fluxo de nós: nome do deadline sem a pílula preta, em até 3 linhas, para aparecer inteiro.
- V3.03.76 — Sincronização do Gmail liga sozinha a fatura do cartão Nubank (despesa Cartão Nubank) e o DAS do Nibo/Fênix (Imposto Simples e Fenix) com o link do e-mail; só acrescenta na nota, nunca apaga.
- V3.03.77 — Detalhes da tarefa (opção B): tempo previsto·trabalhado juntos, Responsável/Tipo/Status em pílulas alinhadas, checkboxes em círculo (Segue o projeto, Sem pressa), Depende de por último com chips; + Ajuste cria "Ajuste 01: nome da tarefa".
- V3.03.78 — Detalhes da tarefa: corrige o texto de "Segue o projeto" que quebrava em duas linhas.
- V3.03.79 — Detalhes da tarefa: chips de "Depende de" com o tamanho do nome, lado a lado.
- V3.03.80 — Observações do projeto: campo de link redesenhado no padrão do app (campo pílula, botão Aplicar com tique em círculo, X em círculo para fechar).
- V3.03.81 — Observações do projeto: ícones em traço (link, negrito, itálico), menu de estilo do app (sem o menu do sistema), estilo atual mostrado no botão, alternar Texto/Título/Subtítulo/Leve e itálico sem travar, link abre ao clicar (Shift+clique edita).
- V3.03.82 — Observações do projeto: igual ao Figma (placeholder leve que some ao digitar, vão antes da dica, campo de link 820 com fechar vermelho); texto digitado/colado não some mais quando a tela se atualiza; colar entra limpo (sem fundo cinza).
- V3.03.83 — Observações: o rascunho também é mantido nas abas Tarefas e Conteúdo (o texto colado não some mais quando a tela atualiza).
- V3.03.84 — Observações: colar sempre sem formatação (cada linha vira um bloco, listas com • viram lista, endereços viram link); trocar Texto/Título/Subtítulo/Leve agora só troca o estilo da linha, com tamanhos distintos.
- V3.03.85 — Observações: a seleção é mantida ao alternar Texto/Título/Subtítulo/Leve várias vezes seguidas.
- V3.03.86 — Observações: uma caixa só (o exemplo "Ex.: briefing…" fica dentro do texto e some ao digitar); medidas do Figma (fontes 24, círculos 38, botão salvar 70, cabeçalho 89).
- V3.03.87 — Observações: clicar no link abre o endereço em nova aba (no texto em edição e na leitura).
- V3.03.88 — Observações: ajustes finos contra o Figma (rótulo do estilo 24, botões #F1F1EF, salvar 271x70, caixa 410, item ativo do menu marcado ao abrir).
- V3.03.89 — Links das observações abrem também no app do Mac; rodapé do projeto com texto 24px e ícones com traço 2px.
- V3.03.90 — Dica da barra some com o campo de link aberto; textos da gaveta do projeto maiores.
- V3.03.91 — Dica da barra não quebra mais de linha; ícones da barra/menu com traço de 2px.
- V3.03.92 — Energia: o app do Mac lê o PDF da conta de luz que o Hudson manda no WhatsApp, guarda em _FINANCEIRO/PF e o site preenche valor, vencimento e link na despesa Energia. Falta conferir com uma conta real (reinstalar o app do Mac).
- V3.03.93 — Sincronização do Gmail passa a somar pagamentos da fatura Nubank (inclusive parciais) no valor de Cartão Nubank, com a explicação na note, e a ligar e-mails de Claro, SulAmérica e escola às despesas de mesmo vencimento. Só mexe quando o casamento é inequívoco; valor escrito à mão e despesas que já têm LINK FATURA ficam como estão. A tarefa agendada de vínculos foi desativada: agora é só o código do app.
- V3.03.94 — Dias de Rafa (anual): os totais T / A / T/A de cada mês agora saem dos mesmos pontos desenhados, então nunca divergem deles.
- V3.03.95 — Grupo "tempo": comprovante de Pix da Genier (diarista) liga à despesa Diarista, confere o valor, marca como Pago e guarda o link; arquivo vai para _FINANCEIRO/PF/COMPROVANTES (Mac, ainda não compilado).
- V3.03.96 — Tabela de despesas: tocar num link (fatura, nota, e-mail) agora abre o link em vez de abrir o editor da célula; no celular, o arquivo do iCloud mostra onde está no app Arquivos.
- V3.03.97 — Grupo "tempo": comprovantes de Pix da Fênix e da escola também são lidos: liga à despesa pelo destinatário (ou, se for outro nome, pelo valor), marca como Pago na data do comprovante e guarda o link; arquivo vai para _FINANCEIRO/PF/COMPROVANTES (Mac, ainda não compilado).
- V3.03.98 — Comprovantes (escola, Fênix, Claro) e plano da Alice agora ficam em _FINANCEIRO/PF (COMPROVANTES/<mês> e PLANO ALICE/<mês>), não mais na pasta do Rafa; comprovante sem rotina própria liga pelo valor (mesmo já pago); data por extenso do Nubank; Fênix reconhecida por PJBank. Mac precisa ser reinstalado para valer.
- V3.03.99 — Mac: PDF da Alice só vira "plano" se for o boleto com senha; nota da psicóloga vai para _FINANCEIRO/PF/COMPROVANTES/<mês> e o resto (viagem, TRE) para "_Fora do plano", sem virar item (Mac, ainda não compilado).
- V3.03.100 — Documentos na nuvem: o app do Mac envia ao Supabase (bucket privado "docs") uma cópia leve (o menor entre PDF e JPG, recomprimido se passar de 1 MB) de cada arquivo do iCloud citado em Despesas e Reembolsos; no celular, tocar no link abre essa cópia (link temporário de 1 h). Precisa atualizar o app do Mac (Swift ainda não compilado).
- V3.03.101 — To-do: na lista, o que não é hoje nem amanhã mostra só dia/mês (24/12), sem a hora.
- V3.03.102 — "Bloqueio" do calendário virou "Compromisso": é um to-do (mesmas opções: check, alarme, estimativa, projeto, anotação) com hora marcada; aparece na lista de To-Do e no calendário como bloco próprio, sem aglomerar. Caixa "Compromisso" na janela do to-do; os bloqueios antigos viram to-dos sozinhos.
- V3.03.103 — Compromisso: o botão do calendário abre a janela do to-do (data, hora, duração, deslocamento antes/depois, projeto, alarme, anotação); duração (tempo estimado) e deslocamentos em 00:00 em todo o to-do; deslocamento aparece no calendário como faixa listrada antes/depois do compromisso e ocupa o horário.
- V3.03.104 — Estética: pílula colorida sem bolinha em todo o app; check de concluído verde com tique preto (preto com tique branco sobre fundo verde); texto sobre o verde (--ok-on) fixo em #121212; todas as dicas nativas (title) viraram dicas do app (data-tip).
- V3.03.105 — Revisão visual: Sora em tudo (texto e números; fonte agora também dentro do app); vermelho único #E5484D (tira #DC2626, #E5353A, #C8362E); painéis, KPIs e cartões em 28px; botões só com ícone sem dica ganharam data-tip (fechar, excluir).
- V3.04.01 — Janela Editar to-do no desenho do Figma (03.4): data com "em X dias" e Hoje/Amanhã à direita; Começo, Fim, É prazo, Alarme e Duração numa linha; Compromisso e deslocamentos abaixo (também na edição de vários). Hora sempre 00:00 em campo curto em todo o app (sem AM/PM); data da agenda dd/mm curta (to-do, compromisso, adiar aviso, planejamento, Rafa, lembretes); demais datas dd/mm/aaaa com largura fixa.
- V3.04.02 — Ajuste de tarefa: o botão "+ Ajuste" cria "nome da tarefa (Ajuste 01)", depois (Ajuste 02)… (antes "Ajuste 01: nome"; os nomes antigos continuam contando na numeração).
- V3.04.03 — Check: verde só em conclusão/positivo (to-do feito, marcar como feito, aprovado); os outros checkboxes (alarme, compromisso, opções, filtros, seleção) ficam pretos com tique branco, e brancos com tique preto em fundo escuro. Aba "Todas" do To-do: chevron do dia dentro de círculo pequeno (estava gigante) e data dd/mm.
- V3.04.04 — "+ Ajuste" reabre o projeto concluído: ele volta para "A fazer" (fica registrado no histórico do projeto). Ajustes antigos renomeados no banco para "nome (Ajuste NN)".
- V3.04.05 — Tarefas do projeto: abrir uma tarefa fecha as outras. Prazo do projeto = último deadline da lista (projetos com deadlines); se houver tarefa depois do último deadline (ex.: ajuste), o projeto fica sem prazo até ter um deadline no fim. Ajuste novo vai sempre para o fim da lista, depois do último deadline.
- V3.04.06 — Play com outro registro rodando: pergunta "Encerrar o registro atual?". Continuar no atual = nada muda; Encerrar e começar = encerra e computa as sessões abertas e começa um registro novo, do zero, na tarefa/projeto pedido (play da tarefa, gaveta do projeto, Tarefas de hoje, to-do, projetos ativos, recentes).
- V3.04.07 — Janela "Encerrar o registro atual?" mostra pílulas de agência e cliente + projeto › tarefa (e o tempo) do registro atual e do novo. Depois de "Encerrar e começar", pergunta "Concluir a tarefa?" (ou o projeto, se não havia tarefa): Não só troca; Sim (botão verde com check, novo .btn.ok) conclui pelo mesmo caminho do check (propaga o status).
- V3.04.08 — Calendário: o que é do Tulio no Calendário do Rafa (blocos "Rafa: …" atribuídos a Tulio) e os compromissos do Rafa com outras pessoas ligam/desligam com o botão Rafa do filtro (antes os do Tulio dependiam do filtro Rotina).
- V3.04.09 — Calendário: blocos do Rafa "quem dormiu leva" que caem no Tulio (ex.: Fabi/Sarah (AT) · casa do Túlio) agora aparecem no Calendário dele e ligam/desligam com o botão Rafa; levar/buscar/escola continuam só na rotina pessoal para não duplicar.
- V3.04.10 — Fila de ajustes: tempo previsto aceita 0045 → 00:45 (e máscara ao digitar); compromisso que passa da meia-noite (21:30 → 02:00) termina no dia seguinte (Calendário, atraso); bolinha (A) em #FF3976 com letra branca; check do botão Rafa concêntrico; mais espaço entre a pílula e Trabalhado/Previsto; clicar bloco registrado sem projeto abre o registro (como no Timesheet) para atribuir projeto/tarefa; Dia no desktop: blocos com metade da largura e paralelos lado a lado; Calendário Rafa: rotina em vigência primeiro e aberta por padrão, campos e dias da rotina com cara de campo/botão.
- V3.04.11 — Calendário (Dia, Semana, Mês): quando a rolagem da grade chega ao limite de cima ou de baixo, a rolagem continua na janela inteira (overscroll-behavior: auto).
- V3.04.12 — aviso "Detectada atividade" some sozinho quando a sessão provisória já recebeu tarefa/projeto ou foi encerrada
- V3.04.13 — gaveta: detalhes do deadline como último da lista seguem a curva (sem linha reta atrás); Calendário Rafa: edição do período em campos compactos (desktop) e horas lado a lado (celular)
- V3.04.14 — chips Trabalhado/Previsto da lista de tarefas mais largos (218px)
- V3.04.15 — Rotina fixa do Calendário: dias em círculo preto, pin preto, cabeçalho no padrão
- V3.04.16 — texto Trabalhado/Previsto alinhado ao número; dias da rotina fixa sempre circulares (flex:none); checkbox desmarcado com borda real
- V3.04.17 — registro encerrado com menos de 1 minuto é descartado
- V3.04.18 — Trabalhado/Previsto: número e texto centralizados na pílula (descem ~2px; a .16 tinha subido o texto)
- V3.04.19 — Psicóloga da Alice: cobrança por link do Nubank (WhatsApp da Alice) lança valor (múltiplo de 137,50) e LINK FATURA; comprovante Pix 'KM Psicologia' (grupo TEMPO ou conversa da Alice) marca como Pago. Swift mexido: reinstalar o app do Mac
- V3.04.20 — 'Reler WhatsApp nos últimos 3 meses' também varre de novo a conversa da Alice inteira (ignora o último id lido) e avisa que leu todas as conversas com despesa ligada. Swift mexido (AppDelegate): reinstalar o app do Mac
- V3.04.21 — Despesas: sai 'Importar CSV do Notion'; entram 'Atualizar' (só novidades) e 'Forçar varredura de 1 mês' (janela com Cancelar / Atualizar / Sim, forçar). Swift mexido (AppDelegate/WhatsApp): reinstalar o app do Mac
- V3.04.22 — comprovante de boleto da CASSI (Caixa de Assistência dos Funcionários do Banco) liga sozinho à despesa Plano Saúde Alice
- V3.04.23 — Imposto Simples (Despesas): previsão em cinza = notas fiscais válidas do mês passado × % médio (DAS ÷ notas dos últimos 3 meses); a cobrança real atualiza depois
- V3.04.24 — Despesas: colunas Status, Categoria, Parcela e Anotação passam a ordenar (clique no cabeçalho)
- V3.04.25 — Preferências > Status: ordem dos status das Despesas (saídas e entradas) com setas e arrastar; vale na classificação da coluna Status e na lista de escolha
- V3.04.26 — Tarefa "Fora do deadline" (gaveta da tarefa): fica acima do deadline na lista, mas sem prazo; o deadline continua valendo para as outras e para o projeto. Toggles da gaveta (Segue o projeto, Sem pressa, Fora do deadline) com check preto.
- V3.04.27 — Calendário Dia: metade esquerda to-do/rotina/planejado, metade direita registros; play das tarefas na gaveta não bate mais na borda
- V3.04.28 — Calendário Dia: aba "Tarefas de hoje" (mesmas funções do Time Sheet) entre a grade e o resumo; cabeçalho das metades na ordem certa (agenda | registrado)
- V3.04.29 — 'Rodada de revisão/rodada' renomeada para 'Ajuste' em todo o app (editor do registro, projeto, relatórios, avisos); tabelas do banco não mudam
- V3.04.30 — fila de ajustes: botões Hoje/período/tesoura legíveis, alerta do Previsto dentro da pílula, vermelho único, aviso WhatsApp amigos desligado, concluir encerra registros abertos, reunião do Mac nasce como Reunião, clique em deadline e em Tarefas pendentes abre a tarefa, título longo do projeto em 2 linhas, dia todo sem 0h (Rafa)
- V3.04.31 — Tarefas de hoje: não feitos primeiro; Despesas: tabelas irmãs (Entradas/Saídas) dividem ordem e colunas visíveis (mexeu numa, mexe em todas)
- V3.04.32 — Observações do projeto: link não se desfaz mais ao clicar (rascunho guarda o link); link vira pílula roxa em negrito, sem sublinhado
- V3.04.33 — Tarefas de hoje / Feito hoje: check aberto volta a aparecer (branco com contorno preto de 2px)
- V3.04.34 — fila: desligados os lembretes "Encerrar registro" (19h) e "Noite e fim de semana"; lembrete repetido dispara uma vez só; Dias de Rafa: compromisso de dia todo sem "0h", com "(Dia todo)"
- V3.04.35 — Preferências revisadas: saem Importar do Notion, Tema/Cor de destaque/Fonte/Temas/Raio dos cards (o que estava salvo continua aplicado), Gmail e cartões "etapa futura", Regras do cronômetro, texto antigo do banco; Lixeira de log só em Dados e backup; Dados de exemplo só no modo demonstração; cores em bolinha e dicas nos botões
- V3.04.36 — Tempo Intelligence (passos 1 e 2 do épico): aba Relatórios › Intelligence com conversa em linguagem natural. A IA (Claude, rota /api/ia/chat, chave ANTHROPIC_API_KEY no Vercel, IA_MODEL opcional) pede consultas prontas que rodam no app (horas por projeto/cliente/agência/tipo/dia/semana/mês/hora/dia da semana, projetos com R$/hora e em aberto, recebimentos PJ, despesas PF, to-dos, registros); só leitura. Conversas em tempo_settings iaConversas (até 20).
- V3.04.37 — Intelligence monta projeto pela conversa: ferramentas cadastros e criar_projeto (cliente, nome, tipo, valor, etapas com horas, deadlines depois de uma etapa); cartão Criar projeto / Cancelar antes de gravar, prazo sai do último deadline; linha 'Projeto criado' com Abrir. Conexão que cai (iPhone 'Load failed') tenta de novo e explica; função com até 60 s no Vercel.
- V3.04.38 — Intelligence em todas as telas: botão de faísca no topo (ao lado do play) abre Perguntar com o texto da tela e janelas abertas; no Mac, botão de câmera manda print da janela (WKWebView takeSnapshot, mensagem snapshot) e atalho global ⌃⌥I. Faísca no menu, nas sugestões e em Ler com IA. Consumo da IA em Uso do app (iaUso em tempo_settings; custo pela tabela da Anthropic; por dia/semana/mês; dias acima do normal com explicação). Escopo do orçamento e prints do grupo tempo passam pelo servidor (sem chave no banco); exames devolvem o uso. Cache de prompt no servidor.
- V3.04.39 — Ícone da IA trocado pelo "ICONE IA" do Figma (asterisco de 3 traços); no Perguntar o botão Nova tem a mesma altura do X e o play fica centralizado com a caixa de texto.
- V3.04.40 — Tempo Intelligence altera, arquiva e exclui (agência, cliente, projeto, tarefa, to-do, despesa, pagamento) e cria to-do/compromisso, sempre com cartão de confirmação; excluir agência, cliente ou projeto pede a senha da conta. Agências (inclusive Cliente Direto) agora podem ser arquivadas e excluídas: os clientes passam para a agência escolhida, nada de projeto ou registro é apagado.
- V3.04.41 — cabeçalho do detalhe do projeto usa a cor do cliente (texto preto ou branco pelo contraste); sem cor, amarelo padrão
- V3.04.42 — Janela Perguntar (IA) flutua no computador: não escurece nem bloqueia o app, arrasta pela barra de cima, lembra a posição e acompanha a tela aberta.
- V3.04.43 — Caderno da IA (o app faz as contas; o Sonnet escreve um semanal a cada 7 dias e um geral no começo do mês; correções do usuário; entra em toda conversa), IA controla o cronômetro (iniciar, trocar, pausar, retomar, encerrar) e botão "Perguntar ✱" em cada aviso.
- V3.04.44 — Aviso de salvar (Mac): ⌘S no programa, ou o arquivo mudar no disco, zera a contagem na hora (antes só zerava se o Tempo visse o título sem "*", e quem salvava e voltava a editar recebia "155 min sem salvar"). Lembrete "Revisar sessão longa" desligado (pedido do Tulio).
- V3.04.45 — Localização pelo iPhone: endereço /api/local/evento recebe "chegou/saiu" do app Atalhos (chave em Configurações › Integrações); nova tela Relatórios › Trajetos (saídas de casa com ida, tempo lá e volta, e média por lugar); pergunta de reunião presencial opcional. Fechamento do dia completo (horas hoje, prontas, amanhã). Ao registrar em tarefa de projeto já enviado, pergunta se é ajuste. Mac: ⌃⌥P pausa/retoma e ⌃⌥S inicia/troca de tarefa de qualquer programa. Exames do Rafa viram Exames e relatórios (tipos Escola e Terapia).
