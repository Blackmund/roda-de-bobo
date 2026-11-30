# Etapa 3 dos bots do Roda de Bobo

A branch `Blackmund/bobo-etapa3-ia` partiu de `ad4e76d`, a mesma base das outras duas etapas. O código e os testes estão no commit `e5d00f9`. O catálogo tem 16 jogos. O registro tem 17 entradas porque **Onde Estou** é um modo de **Quem Sou Eu** com banco próprio. A etapa usa os adaptadores e motores existentes e não muda a UI nem as regras.

## Como os bots jogam

| Jogo | Antes | Depois |
| --- | --- | --- |
| Limite | Aplicava ruído proporcional ao número secreto. O arredondamento podia estourar mesmo numa tentativa conservadora. | Usa a unidade de arredondamento para manter o palpite conservador abaixo do teto, inclusive com números negativos. O nível facilita ou dificulta a aproximação e os erros ocasionais podem estourar. |
| Tem ou Não Tem | Médio e acima sempre tentavam o item de mais votos ao acertar. O erro podia coincidir com um sinônimo do painel. | A popularidade continua orientando o palpite, com chance de fugir do primeiro item. As alternativas locais excluem respostas e sinônimos conhecidos. |
| Repetente | Escolhia candidatos genéricos da categoria, às vezes repetindo uma palavra da própria pergunta. | Dá prioridade a exemplos brasileiros do tema específico, como Pelé para maior craque e Tênis para esporte de raquete. |
| Respostas sem Perguntas | Escolhia uma palavra informativa para abrir e acertava por sorteio contra a resposta secreta. | Compara as palavras e posições já abertas com o banco; o nível determina quão frequentemente escolhe a hipótese mais forte. |
| Adedanha | Preenchia com léxico local e evitava respostas já enviadas por outros. Na votação, verificava apenas a letra e às vezes invertia o voto. | Os bots escrevem sem olhar folhas alheias. A votação verifica a letra e identifica respostas conhecidas que pertencem a outra categoria, preservando margem para regionalismos. |
| Nota | Dava descrições genéricas e chutava em torno da nota secreta. | Gera analogias graduadas e, quando o orador é bot, espera e interpreta a segunda dica antes de votar. |
| Duvido | A estimativa de capacidade extrapolava o banco e o bot podia desafiar sem associar o executor ao desafio. | O lance depende de exemplos disponíveis e deduplicados. O bot que executa é o desafiado, e o nível define a chance de blefe e de falha durante a lista. |
| Proibido | Só o orador reagia. As dicas offline tendiam a ser genéricas. | Usa exemplos descritivos em português e filtra radicais. A dupla de bots cruza as dicas com o banco, registra acertos e pode pular uma carta difícil pelo fluxo do jogo. |
| GeoGuess | Acertava com maior frequência conforme avançava o zoom e usava um local aleatório como erro. | Evita repetir palpites e prefere erros próximos da área, com penalidade para categorias diferentes e exclusão de aliases aceitos. |
| Pontinhos | A chance aumentava com as pistas. Os erros vinham de outro estádio do país ou de uma opção aleatória do tema. | Mantém a progressão por pistas. Nos outros temas, os erros favorecem candidatos do banco com palavras em comum com as pistas já abertas. |
| Mega Resenha | Usava associações locais para a dica. O acerto dependia de um sorteio contra a palavra secreta. | Compara as dicas válidas com as associações do banco. Prefere uma hipótese com mais evidência e evita repetir dicas. |
| Perguntas e Verdades | Dosava lances com pouca informação sobre a mesa e copiava a mão secreta do rival para declarar a verdade. | Considera as fichas disponíveis, faz perguntas que revelam posições primeiro e só preenche uma declaração quando há cartas reveladas ou hipóteses salvas para todas as posições. |
| Mímica | Descrevia a categoria e simulava palpites sem esperar a descrição. | Inclui gestos concretos e só começa a adivinhar um parceiro bot depois de receber a mímica. Pode tentar de novo se errar. |
| Quem Sou Eu | Perguntava por categoria e podia revelar a identidade na primeira jogada. | Exige perguntas antes de arriscar a identidade e reduz a confiança depois de erros. |
| Onde Estou | Reutilizava as perguntas do Quem Sou Eu. | Usa perguntas próprias para cenas, memes e momentos, com palpites do banco de momentos. |
| Como Eu Pinto | Usava 14 modelos de traço como reserva. O bot só tentava adivinhar desenho humano. | Usa 20 modelos e compara os traços recebidos aos modelos. Admite dois bots na mesma dupla e usa desenhos anteriores no roubo. |
| Com Terra | Otimizava pontos, recompensas e encaixes. Em Arquiteto, buscava recompensas pelo valor de face. | Considera a utilidade das recompensas no parque e a redundância no estoque. Em Fronteiras, favorece peças com espaço para contornar ocupações. Em Plano do Diabo, mantém o uso de sabotagem conforme a posição na partida. |

Antes, os adaptadores já sorteavam atrasos por dificuldade, com algumas constantes para votos, traços e transições. Foi mantida a espera aleatória de cada nível. A fila do driver agora limpa pendências quando muda a sala, jogo ou rodada. O modo Impossível existente continua disponível. As decisões usam bancos locais por padrão. O cliente só chama o Gemini com `VITE_BOT_LLM=true` e o servidor configurado. Nenhuma chave foi adicionada.

## Simulação e interpretação

Execute `$env:BOT_MATCHES='24'; $env:BOT_REPORT='1'; npm exec -- tsx --test src/tests/botSimulation.test.ts` no PowerShell. Use os mesmos testes na base `ad4e76d` para reproduzir o antes. A semente e o relógio são controlados pelo teste, as posições dos bots se alternam e a rede retorna 503 na base. Cada versão mede 1.632 amostras, 24 por jogo e política. O perfil aleatório amostra opções sem ranking, usa probabilidades fixas para decisões como desafiar e mantém alguns papéis de preparação quando o jogo exige dados estruturados.

Cada amostra cobre uma rodada ou uma janela jogável. A simulação chama os adaptadores e motores reais e exerce o papel do diretor onde o fluxo exige, como liberar pistas, abrir votação ou encerrar por tempo. Em jogos de duplas com apresentação, mede uma palavra por amostra. Perguntas e Verdades mede leilão e pergunta, com fichas restantes como medida auxiliar. O teste não cobre uma partida inteira de Perguntas e Verdades. Uma ação aceita retorna nova sala, incluindo um palpite errado que o jogo registrou ou uma fala de bot. A aceitação mede progresso pela interface dos adaptadores, e a distribuição de pontos mede o resultado da janela.

Os jogos com interação exclusivamente física ainda têm limitações. A Mímica humana e as respostas faladas de Quem Sou Eu/Onde Estou não chegam como dados estruturados. Nesses papéis, o bot simula conhecimento com as informações da rodada. O reconhecimento offline do Como Eu Pinto tem melhor cobertura nos traços do próprio banco. A lista de cartas, palavras e perguntas amostradas é fixa e parte dela é conhecida pelo banco dos bots, portanto a medição não equivale a um teste cego com conteúdo novo. No Proibido, as capturas mostram as dicas e o resultado de uma rodada com cartas fora do recorte curto do teste. O avanço após erro está coberto no teste de regressão. O Arquiteto ainda pode passar do limite de turnos da simulação.

Os comandos `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build` e `git diff --check` foram executados localmente. O Vite emitiu o aviso de chunk acima de 700 kB.

### Arquivos do commit de implementação

- `src/ai/adapters.ts`, `src/ai/adapters2.ts`, `src/ai/adapters3.ts`
- `src/ai/botThink.ts`, `src/ai/bots.ts`, `src/ai/knowledge.ts`, `src/ai/useBotDriver.ts`
- `src/tests/botKnowledge.test.ts`, `src/tests/botSimulation.test.ts`

## Resultados com 24 amostras por jogo e política

Somados os modos Fácil, Médio e Difícil, a aceitação foi de 12.738/12.790 (99,59%) para 13.231/13.231 (100%). As janelas registradas como concluídas foram 1.213/1.224 antes e 1.209/1.224 depois, com as pendências concentradas em Com Terra.

| Jogo | Médio antes | Médio depois | Aleatório | Fácil antes → depois | Difícil antes → depois | Ações aceitas / tentadas no Médio |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| limite | 0,56 [0/1/2] | 0,56 [0/1/2] | 0,52 [0/1/2] | 0.52 → 0.52 | 0.60 → 0.60 | 48/48 → 48/48 |
| tem-ou-nao-tem | 48,19 [0/50/100] | 50,00 [0/53/100] | 35,15 [0/28/95] | 36.94 → 39.13 | 50.00 → 50.00 | 149/149 → 155/155 |
| repetente | 0,63 [0/1/1] | 0,63 [0/1/1] | 0,08 [0/0/1] | 0.38 → 0.42 | 0.96 → 0.96 | 48/48 → 48/48 |
| respostas-sem-perguntas | 3,71 [0/3/10] | 5,21 [0/8/14] | 3,73 [0/0/13] | 3.19 → 5.04 | 4.85 → 5.29 | 202/202 → 58/58 |
| adedanha | 19,58 [0/20/30] | 21,67 [10/25/30] | 4,58 [0/0/20] | 9.79 → 16.25 | 28.54 → 25.21 | 166/166 → 166/166 |
| nota | 0,71 [0/1/1] | 0,50 [0/1/1] | 0,08 [0/0/1] | 0.50 → 0.33 | 0.88 → 0.75 | 72/72 → 72/72 |
| duvido | 0,50 [0/1/1] | 0,50 [0/1/1] | 0,50 [0/1/1] | 0.50 → 0.50 | 0.50 → 0.50 | 534/534 → 580/580 |
| proibido | 0,00 [0/0/0] | 0,92 [0/1/1] | 0,17 [0/0/1] | 0.00 → 0.71 | 0.00 → 0.96 | 24/24 → 48/48 |
| estadios | 2,19 [0/2/5] | 2,71 [1/3/5] | 0,00 [0/0/0] | 1.58 → 1.92 | 2.46 → 2.56 | 179/179 → 158/158 |
| pontinhos | 1,85 [0/1/5] | 1,83 [0/1/5] | 0,00 [0/0/0] | 1.54 → 1.46 | 2.27 → 2.23 | 55/55 → 56/56 |
| mega-resenha | 0,96 [0/1/1] | 1,00 [1/1/1] | 0,71 [0/1/1] | 0.92 → 0.96 | 1.00 → 1.00 | 66/67 → 60/60 |
| com-terra | 43,73 [18/35/90] | 45,00 [18/37/89] | 23,10 [8/21/58] | 44.15 → 43.38 | 45.52 → 46.48 | 2110/2111 → 2734/2734 |
| perguntas-e-verdades | 16,33 [4/20/20] | 17,52 [14/20/20] | 10,60 [0/10/20] | 14.13 → 17.19 | 18.83 → 19.44 | 59/59 → 60/60 |
| mimica | 1,00 [1/1/1] | 1,00 [1/1/1] | 0,58 [0/1/1] | 0.83 → 0.88 | 1.00 → 1.00 | 67/67 → 61/61 |
| quem-sou-eu | 1,50 [1/2/2] | 1,50 [1/2/2] | 1,02 [0/1/2] | 1.50 → 1.46 | 1.50 → 1.50 | 146/146 → 175/175 |
| onde-estou | 1,50 [1/2/2] | 1,50 [1/2/2] | 1,23 [0/1/2] | 1.50 → 1.46 | 1.50 → 1.50 | 146/146 → 175/175 |
| como-eu-pinto | 0,00 [0/0/0] | 1,00 [1/1/1] | 0,38 [0/0/1] | 0.00 → 0.92 | 0.00 → 1.00 | 76/92 → 60/60 |

As cinco colunas numéricas de desempenho usam a média de pontos, com mínimo, mediana e máximo entre colchetes no Médio e no aleatório. Perguntas e Verdades usa fichas restantes. Nos jogos que distribuem um ponto entre os dois lados, como Duvido, a média por jogador pode ficar empatada entre políticas mesmo quando o leilão muda.

A média do Médio caiu de 0,71 para 0,50 na Nota ao interpretar dicas em vez de consultar a nota secreta com um orador bot. Nos Pontinhos, ficou em 1,83 ante 1,85. Em Com Terra, o Médio pontuou 45,00 ante 43,73 e concluiu 19 de 24 amostras, ante 20 de 24. Os três modos de Com Terra se alternam nas amostras.

A suíte completa passou com 339 testes, sem falhas.

## Capturas locais

- [Limite com dois palpites registrados, um deles acima do teto](prints/bots/limite-dois-palpites.png)
- [Proibido com dica offline de uma dupla de bots](prints/bots/proibido-dica-offline.png)
- [Proibido com uma carta fora do recorte curto da simulação](prints/bots/proibido-carta-sem-acerto.png)
