# Aulinhas
App separado (projeto Vercel "aulinhas", raiz = aulas/). Tabela Supabase: aulas_sessoes (RLS por usuário). Conteúdo em tasks.js.

## Antes de publicar: tamanho de iPhone (regra do Tulio, 15/12/2026)
- Abrir cada tela nova ou alterada em 390 x 844 (iPhone) e em computador.
- Nada pode ficar cortado embaixo nem quebrar a palavra ou a frase em duas linhas.
- O app mede o conteúdo de cada questão e aumenta o quadro quando não cabe (função `cabe` em app.js); mesmo assim, conferir na tela.

## Estilo dos ícones (regra do Tulio, 19/12/2026)
- Referência para TODO ícone novo do Aulinhas: as folhas aprovadas em 19/12 (`aulas/loja/icones/`), no mesmo estilo dos pacotinhos de figurinha.
- Pixel grande e grosso (o mesmo tamanho de pixel das figurinhas), contorno escuro, cores pastel com brilho holográfico, fundo transparente.
- Ícone novo: gerar com essas folhas e os pacotinhos (pacote-1, pacote-3) como referência de estilo, recortar com fundo transparente e salvar em webp sem suavizar os pixels.
- Personagens que mudam de pose (o comandante) usam o mesmo tamanho, escala, enquadramento e linha do chão em todas as poses, para parecer animação.
