# IAs do Roda de Bobo: níveis que fazem diferença

Branch `Blackmund/bobo-a4-ia`, a partir de `origin/main` em `4006184`. Mexi em `src/ai`, nos parâmetros e bancos dos bots e no simulador. Nenhuma engine nem tela de jogo foi alterada. O modo offline continua o padrão e não fiz nenhuma chamada ao Gemini.

## Resumo

- **Os níveis já tinham ordem na maior parte dos jogos. O simulador antigo é que não conseguia mostrar isso.** Ele punha dois bots do mesmo nível um contra o outro. Nos jogos de disputa, os dois dividem o ponto e a média fica presa em ~0,5 (Duvido, Limite) ou em 1,5 (Quem Sou Eu com 2 jogadores), seja qual for o nível. O banco novo (`src/tests/botBench.ts`) põe o bot medido contra uma IA Média fixa e conta só os pontos dele. Nos jogos de dupla, a dupla inteira é do nível medido e tem 6 palavras para 7 tentativas. Assim o nível aparece no resultado.
- **Com o banco novo, a ordem Fácil < Médio < Difícil vale nos 18 jogos com IA**, antes e depois. 100% das jogadas foram aceitas.
- **Na Sua Faixa:** a IA agora lê a carta (um banco de expressões em português) e o histórico do líder. Por barra, o Difícil faz 1,18 pontos contra 0,53 da barra ao acaso. O Médio faz 0,92 e o Fácil 0,50. No simulador antigo, que mede uma rodada sem histórico, o Difícil foi de 0,13 para 0,69 e o Médio de 0,13 para 0,33, contra 0,13 do acaso.
- **Limite:** o erro do Difícil caiu de 2,3% para 1,1% e o do Médio de 7,5% para 4,6%. O Médio estoura 3,1% das vezes (antes 10,4%).
- **Estádios:** Fácil 1,41, Médio 2,57 e Difícil 3,57. Antes eram 1,97, 2,57 e 2,85. No simulador antigo, o Médio (2,71) ganhava do Difícil (2,56); agora fica 1,58 < 2,71 < 3,56.
- **Adedanha:** a folha sai em até 4,2 s (antes até 15,3 s no Fácil com 5 categorias). O STOP passou a esperar 28 s no Difícil e 40 s no Médio, e o Fácil não pede STOP. Assim, uma folha rápida não encerra a rodada de quem ainda está escrevendo.
- **Driver:** a jogada só conta como feita quando a sala muda. Se não mudar, ou se o adaptador falhar, o driver avisa com `console.warn` (jogo e fase) e tenta de novo depois de 0,8 s, 1,6 s, 3,2 s e 6,4 s, desistindo na 5ª tentativa. Se a sala andou e a jogada perdeu o sentido, ele desiste sem avisar.
- **Proibido:** medido na rodada real (60 s, as 5 cartas de um baralho, com o tempo de cada fala e palpite descontado do relógio). Antes, o Médio (4,50) e o Difícil (4,54) ficavam juntos. Agora são Fácil 2,56, Médio 3,80 e Difícil 4,99 cartas, contra 1,81 do acaso. O orador repetia a mesma dica quando a carta voltava: eram 2,73 falas repetidas por rodada no Fácil, agora 0,16.
- **Repetição:** Mímica, Mega Resenha, Quem Sou Eu, Proibido e Tem ou Não Tem não repetem mais o mesmo palpite errado na rodada. Antes eram até 0,8 falas repetidas por rodada na Mímica.

## O que mudou, jogo a jogo

| Jogo | Mudança | Arquivo |
| --- | --- | --- |
| Na Sua Faixa | O manual não tem dica falada: o líder lê a carta e marca a linha em segredo. Por isso a "dica do líder" que a IA usa é a carta lida em voz alta mais as linhas que ele já revelou. `faixaCardReading` classifica cada resposta por expressões em português: as moderadas ("algumas", "o básico", "se for perto") pesam mais, e as recusas ("passo a vez", "prefiro") e os exageros ("tudo", "até o fim", "de cabeça") pesam menos. Disso sai o centro provável. `faixaLeaderTendency` estima o jeito do líder: as linhas do mesmo tema pesam 1 e as de outros temas 0,6, com encolhimento quando há pouca evidência. A barra é escolhida pelo retorno esperado com uma Normal. **Fácil:** lembra só às vezes da última linha e prefere a barra longa (60%), mirando com erro grande e hesitando 0,9 s a mais. **Médio:** usa o histórico do mesmo tema e a carta, mira com algum erro e usa as barras longa ou média. **Difícil:** junta carta, jeito geral, mesmo tema e barras dos outros (peso 0,15) e usa os três tamanhos. **Como líder**, a IA responde com sinceridade, com uma personalidade fixa na partida (um jeito geral e um por tema), igual em todos os níveis. Antes ela sorteava a linha na 1ª vez de cada tema. | `src/ai/faixaLeitura.ts` (novo), `src/ai/naSuaFaixa.ts` |
| Duvido | Separei quanto a IA sabe (`duvidoKnow`: 50/72/92% dos itens) de quanto ela acha que sabe (erro `duvidoMisjudge` e blefe `duvidoBluff`). O Fácil se superestima, sobe demais e trava mais na lista (12% por item). O Difícil se conhece bem, duvida na hora certa e trava 1,2% por item. | `src/ai/adapters.ts`, `src/ai/bots.ts` |
| Quem Sou Eu / Onde Estou | Saber a identidade depende das respostas recebidas: (perguntas ÷ `qseNeed`)^1,6, com `qseNeed` de 9, 5 e 3. O Fácil chuta antes de ter certeza (30% a partir da 2ª pergunta) e o Difícil só chuta quando sabe ou na última chance. Os chutes errados não se repetem. | `src/ai/adapters3.ts` |
| Mega Resenha | A qualidade da dica (`express`) e a leitura das dicas (`read`) agora vêm de uma tabela por nível (45/70/95% e 45/70/92%), e não mais do `acc` geral, que deixava o Médio perto do Difícil. O palpite não repete o que já foi tentado. | `src/ai/adapters2.ts` |
| Mímica | Mesma tabela para o gesto e para a leitura. Gestos novos por categoria ("imita o jeito de andar do bicho", "finge morder e mastigar"...) e por palavra (casa, bola, pizza, carro, sol, peixe). O gesto "específico" passou a ser o da própria palavra, e não um regex de três termos. O palpite não repete. | `src/ai/adapters3.ts`, `src/ai/knowledge.ts` |
| Como Eu Pinto | O desenhista usa `express` (fração dos traços) e quem adivinha usa `read`. O palpite não repete. | `src/ai/adapters3.ts` |
| Limite | `spread` de 0,10 para 0,06 no Médio, de 0,03 para 0,015 no Difícil e de 0,005 para 0,004 no Impossível. A chance de arriscar acima do valor (`limiteOvershoot`) é de 20%, 6% e 1,2%. Antes era 17,5%, 8,4% e 2,5%. | `src/ai/bots.ts`, `src/ai/adapters.ts` |
| Estádios | Mantive o `acc`, que vale para todos os jogos, e criei a curva de reconhecimento por nível: `geoFloor` (chance na 1ª imagem) de 3%, 8% e 16%, e `geoCurve` (expoente) de 2,6, 2 e 1,4. O Difícil reconhece antes. | `src/ai/bots.ts`, `src/ai/adapters2.ts` |
| Adedanha | A folha sai em `min(4,2 s, 0,9 × pensar + 120 ms × categorias)`: 2,9–4,2 s no Fácil, 2,3–3,6 s no Médio e 1,8–2,8 s no Difícil. O STOP virou uma jogada separada que só vale com a folha completa e depois de `adedanhaStopAfter`. | `src/ai/adapters.ts`, `src/ai/bots.ts` |
| Proibido | Mesmo modelo da Mega Resenha, com `express` e `read` do `BOT_SKILL`. **Orador:** as dicas vão da melhor para a mais vaga (a descrição da carta, a categoria, o número de letras e a inicial). A cada fala entram 1 dica nova (Fácil e Médio) ou 2 (Difícil). Com chance `express` (45/70/95%), a nova é a melhor que falta, e nas outras vezes é qualquer uma. As já ditas são repetidas antes da novidade. Ele fala quando a carta chega ou volta e depois de um chute errado, sempre acrescentando uma dica. Sem dica nova, reorganiza o que já disse com outra abertura ("Pensa de novo:"). **Quem adivinha:** usa só o texto falado. O Difícil cruza todas as dicas, e o Fácil e o Médio se prendem à última que ouviram. A escolha entre os candidatos usa `pickByReading`. Um palpite errado não volta na mesma rodada, nem em outra carta. Antes, o número de dicas vinha do `acc` geral, e cada volta da carta repetia a mesma frase. | `src/ai/adapters.ts` |
| Tem ou Não Tem | O time guarda os chutes errados de cada pergunta e não oferece o mesmo de novo, nem vindo do banco nem do Gemini. | `src/ai/adapters.ts` |
| Driver | A lógica saiu do hook para `createBotDriver`, que pode ser testado sem React. O hook ficou só como invólucro. | `src/ai/botDriverCore.ts` (novo), `src/ai/useBotDriver.ts` |
| Memória curta | Guarda os palpites que a IA já fez na rodada, até 300 chaves. | `src/ai/botMemory.ts` (novo) |

`BOT_SKILL` em `src/ai/bots.ts` reúne as habilidades por jogo. Cada campo descreve o que a IA faz com a informação que um jogador teria. Nenhum lê resposta escondida. O `acc` geral de `BOT_PARAMS` ficou igual, para não mexer nos jogos que já estavam bem.

## Medição

`npx tsx scripts/botBench.ts 96 saida.json` roda 96 amostras por jogo e por perfil, com sementes fixas (`101 + i × 7919`), relógio virtual e rede desligada. O "antes" é o mesmo banco rodando sobre o código de `4006184` (numa worktree temporária). Os arquivos estão nesta pasta: `antes.json` / `antes.md`, `depois.json` / `depois.md`, e o simulador antigo em `antes-simulador-antigo.json` e `depois-simulador-antigo.json` (24 amostras, `BOT_REPORT=1`).

O Proibido passou a ser medido na rodada real: 60 s de relógio, as 5 cartas de um baralho curado e o tempo de cada fala e palpite descontado. O acaso gasta ~5,5 s por vez e acerta 1 carta em 6. O "antes" dessa linha é o adaptador de `55769c9` rodando no mesmo banco novo e com as mesmas sementes (`antes-proibido-rodada-real.json`). O `antes.json` original mede só uma carta (0,69 / 0,96 / 0,97 / 0,18).

Os pontos são por amostra: nos jogos de disputa contam só os do bot medido contra a IA Média de referência, e nos de dupla, os da dupla. "Aleatório" é o bot medido (ou a dupla) jogando ao acaso contra a mesma referência. Em Na Sua Faixa, o valor é a média de pontos por barra em 5 rodadas seguidas, com a referência como líder.

### Antes → depois (96 amostras)

| Jogo | Fácil | Médio | Difícil | Aleatório | Válidas | Espera média ms F/M/D | Espera máx ms F/M/D |
| --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| limite | 0,25 → **0,18** | 0,52 → **0,57** | 0,96 → **1,06** | 0,10 → 0,08 | 100% | 4996 / 4097 / 3348 | 5892 / 4793 / 3895 |
| tem-ou-nao-tem | 30,76 | 50,31 | 60,74 | 24,06 | 100% | 3508 / 2609 / 1846 | 4392 / 3293 / 2400 |
| repetente | 0,40 | 0,61 | 0,89 | 0,16 | 100% | 4621 / 3745 / 3016 | 5596 / 4475 / 3581 |
| respostas-sem-perguntas | 3,38 | 4,96 | 6,22 | 1,40 | 100% | 3662 / 2775 / 2015 | 5196 / 4075 / 3181 |
| adedanha | 25,36 | 36,72 | 42,60 | 7,76 | 100% | 3693→**1629** / 3512→**1471** / 2133→**1350** | 15329→**4200** / 14245→**3520** / 6857→**2721** |
| nota | 0,38 | 0,68 | 0,86 | 0,10 | 100% | 3979 / 3083 / 2336 | 5897 / 4797 / 3898 |
| duvido | 0,34 → 0,35 | 0,53 → 0,45 | 0,89 → 0,85 | 0,18 → 0,21 | 100% | 3333 / 2055 / 1294 | 4384 / 3288 / 2390 |
| proibido (cartas em 60 s) | 3,13 → **2,56** | 4,50 → **3,80** | 4,54 → **4,99** | 1,97 → 1,81 | 100% | 3184 / 2283 / 1543 | 4400 / 3299 / 2399 |
| estadios | 1,97 → **1,41** | 2,57 | 2,85 → **3,57** | 0,07 | 100% | 6008 / 5101 / 4344 | 6900 / 5800 / 4896 |
| pontinhos | 1,18 | 1,53 | 2,93 | 0,30 | 100% | 4086 / 3180 / 2454 | 4958 / 3868 / 2975 |
| mega-resenha | 4,24 → 4,19 | 5,41 → **5,19** | 5,94 → 5,96 | 1,26 | 100% | 3749 / 2696 / 1724 | 6894 / 5790 / 4851 |
| com-terra | 43,20 | 45,53 | 48,37 | 18,22 | 100% | 3598 / 2667 / 1858 | 4800 / 3699 / 2800 |
| mimica | 2,79 → **2,49** | 4,17 → 4,02 | 5,01 → **5,30** | 1,26 | 100% | 2829 / 1917 / 1148 | 3798 / 2698 / 1799 |
| quem-sou-eu | 1,27 → 1,24 | 1,48 → 1,50 | 1,67 → **1,82** | 0,98 | 100% | 4081 / 3179 / 2421 | 4996 / 3897 / 3000 |
| onde-estou | 1,27 → 1,24 | 1,48 → 1,50 | 1,67 → **1,82** | 1,16 → 1,23 | 100% | 4081 / 3179 / 2421 | 4996 / 3897 / 3000 |
| como-eu-pinto | 3,54 → **2,55** | 5,10 → 4,94 | 5,87 → 5,85 | 1,19 → 1,11 | 100% | 2713 / 1969 / 1336 | 3996 / 2900 / 1999 |
| na-sua-faixa | 0,39 → **0,50** | 0,93 → 0,92 | 0,99 → **1,18** | 0,46 → 0,53 | 100% | 3539→4386 / 2597 / 1851 | 4400→5298 / 3297 / 2399 |

Sem seta, o número não mudou. Em Duvido, o Médio contra a referência Média deveria dar ~0,5: o 0,45 é ruído da posição na mesa. Em Na Sua Faixa, o "antes" já ficava acima do acaso com histórico porque o líder antigo repetia a linha do mesmo tema ±110. O "aleatório" mudou porque o líder de referência passou a responder com personalidade. No Proibido, o acaso passou de 1,97 para 1,81 só porque o orador consome o sorteio de outro jeito: o acaso continua acertando 1 carta em 6.

### Medidas extras (depois; antes entre parênteses quando mudou)

| Jogo | Medida | Fácil | Médio | Difícil | Aleatório |
| --- | --- | ---: | ---: | ---: | ---: |
| limite | erro relativo | 17,6% (17,8%) | **4,6%** (7,5%) | **1,1%** (2,3%) | 49,8% |
| limite | estouro | 22,9% (19,8%) | **3,1%** (10,4%) | 2,1% | 46,9% |
| quem-sou-eu | perguntas até acertar | 4,78 (3,81) | 3,19 (2,50) | 2,10 (2,04) | — |
| quem-sou-eu | chutes errados | 1,46 (0,60) | 0,19 (0,09) | 0 | — |
| quem-sou-eu | palpite repetido | 0 (0,12) | 0 | 0 | — |
| mega-resenha | falas repetidas | 0 (0,39) | 0 (0,21) | 0 (0,02) | — |
| mimica | falas repetidas | 0 (0,52) | 0 (0,75) | 0 (0,83) | — |
| proibido | falas repetidas | **0,16** (2,73) | **0,13** (0,64) | **0** (0,55) | 0,08 (4,14) |
| tem-ou-nao-tem | falas repetidas | **0** (0,10) | **0** (0,01) | **0** (0,01) | 0 |
| na-sua-faixa | barras que pontuam | 36,7% | 45,8% | 39,2% | 17,7% |

Em Na Sua Faixa, o Médio acerta mais barras que o Difícil, mas faz menos pontos. O Difícil arrisca a barra curta, de 3 pontos. As falas repetidas que sobram no Proibido são a mesma dica genérica ("Começa com a letra C") em cartas diferentes, o que uma pessoa também diria.

### Simulador antigo (24 amostras, dois bots do mesmo nível): antes → depois

| Jogo | Fácil | Médio | Difícil | Aleatório |
| --- | ---: | ---: | ---: | ---: |
| na-sua-faixa (1 rodada, média dos 2 jogadores) | 0,19 → 0,25 | 0,13 → **0,33** | 0,13 → **0,69** | 0,13 |
| estadios | 1,92 → 1,58 | 2,71 | 2,56 → **3,56** | 0 |
| limite | 0,52 | 0,56 | 0,60 → 0,73 | 0,52 |
| adedanha (espera máx ms) | 10988 → **4200** | 9891 → **3321** | 5093 → **2513** | — |
| duvido | 0,5 | 0,5 | 0,5 | 0,5 |
| quem-sou-eu | 1,46 → 1,50 | 1,50 | 1,50 | 1,02 |

Duvido e Quem Sou Eu continuam iguais nesse simulador por construção: dois bots do mesmo nível dividem o ponto. Mantive o teste antigo (`botSimulation.test.ts`) sem mudança, para servir de regressão.

## Testes e verificação

- `npm run lint` (tsc do app e dos testes): ok.
- `npm test`: 403 testes, 0 falhas. Os testes novos são `src/tests/botLevels.test.ts` (18 testes: a ordem Fácil < Médio < Difícil nos 12 jogos ajustados, o Proibido com o Médio a pelo menos 0,5 carta do Difícil, todos acima do acaso e no máximo 0,5 fala repetida por rodada, o Tem ou Não Tem sem chute repetido, Na Sua Faixa com Difícil ≥ 1,8× o acaso e Médio entre os dois, precisão e estouro do Limite, perguntas e chutes do Quem Sou Eu, folha da Adedanha ≤ 4,2 s) e `src/tests/botDriver.test.ts` (5 testes: só marca quando muda, funciona com updater atrasado, nova tentativa com espera crescente e aviso com jogo e fase, erro do adaptador avisado uma vez, desistência silenciosa quando a jogada perde o sentido).
- `npm run build`: ok (só o aviso de chunk acima de 700 kB, que já existia).

### No navegador

Servidor de produção local (`npm run build` + `NODE_ENV=production tsx server.ts`, porta 3190). TV 1582×848 e 1 celular 390×844 ("Ana"), contra IA Fácil, IA Média e IA Difícil, com Playwright. O celular e a TV clicaram nos botões de jogo; a TV fez o papel do diretor. Em nenhuma partida houve aviso `[bots]` do driver nem erro no console.

| Jogo | Fim | Tempo | Placar final |
| --- | --- | ---: | --- |
| Na Sua Faixa | fim de jogo, IA Difícil campeã | 196 s, 14 rodadas | Fácil 5, Média 6, **Difícil 12**, Ana 7 |
| Limite | fim de jogo, IA Difícil campeã | 94 s, 10 rodadas | Fácil 0, Média 2, **Difícil 8**, Ana 0 |
| Duvido | fim de jogo, Equipe Alfa | 95 s | Alfa (Fácil + Difícil) 5, Bravo (Média + Ana) 1 |
| Estádios | fim de jogo, IA Média campeã | 102 s, 10 rodadas | Fácil 14, **Média 22**, Difícil 18, Ana 0 |
| Quem Sou Eu | fim de jogo | 15 s, 1 rodada (modo show) | Fácil 4, Média 1, Difícil 3, Ana 2 |
| Mega Resenha | fim de jogo, Equipe Alfa | 48 s, 5 rodadas | Alfa 11, Bravo 10 |
| Mímica | fim de jogo, Equipe Alfa | 22 s, 3 rodadas | Alfa 12, Bravo 6 |
| Como Eu Pinto | fim de jogo, Equipe Alfa | 41 s, 5 rodadas | Alfa 9, Bravo 6 |
| Adedanha | fim de jogo (tela diz "Equipe Alfa", Bug 1 da análise) | 514 s, 5 rodadas | Fácil 125, Média 165, **Difícil 215**, Ana 90 |
| Onde Estou | fim de jogo, Equipe Alfa | 155 s, 9 rodadas | Alfa 5, Bravo 4 |

A Adedanha ainda levou 514 s, quase o mesmo da análise (519 s). Agora as folhas das IAs saem em até 4,2 s, então o tempo da rodada vem do cronômetro, do giro da letra e da votação categoria a categoria, e não mais dos bots. Numa única partida o acaso pesa. Em Estádios, a Média ganhou da Difícil por 22 a 18, uma diferença dentro do desvio de 10 rodadas (~6 pontos). No banco de 96 amostras, a ordem é clara. No Duvido, o primeiro teste travou porque o clicador automático não apertava "+1 ITEM VÁLIDO" / "DESISTIU", que são botões do diretor humano, e não por causa de um bot. Com esses botões, a partida terminou. Nos jogos de dupla, a TV também aperta "ACERTOU" nas vezes humanas, então o placar não mede só os bots.

## Perguntas e Verdades

A IA monta hipóteses para as oito posições usando as cartas abertas do alvo e o histórico público. Como cada jogador monta a mão com seu próprio baralho, uma carta pode aparecer em duas mãos. A busca respeita a ordem crescente por naipe e compara as respostas oficiais de cada mão possível. O Fácil esquece parte das pistas e arrisca a declaração. O Médio retém mais pistas e testa alternativas com uma busca menor. O Difícil escolhe a pergunta que melhor divide as hipóteses amostradas e exige que a busca esgote as alternativas antes de declarar. O motor consulta a mão do alvo para responder à pergunta ou verificar a declaração, depois que o bot escolhe a ação.

O bot inicia o turno após a revelação do leilão e conclui a vez depois da sua pergunta ou de uma tentativa errada. Se não houver ação disponível, ele conclui a vez imediatamente. O adaptador segue o limite de lugares da mesa usado pela TV. A fala “Minhas 8 cartas estão prontas” vinha do adaptador anterior, que podia montar cartas para qualquer IA da sala. Na TV, a montagem termina quando todos os participantes registram as oito cartas, inclusive quando as mãos são registradas no celular ou pelos bots.

O diretor rodou partidas digitais de uma rodada por série, com 24 sementes iguais em cada confronto (`101 + i × 7919`), alternando o assento testado. Ele abre e resolve o leilão. Os próprios jogadores perguntam, passam a vez e declaram a verdade. O aleatório joga uma pergunta e um lance sorteados e, em 4% de suas ações, arrisca uma sequência sorteada. Todas as partidas abaixo terminaram.

| Adversário | Perfil medido | Vitórias | Turnos próprios até a primeira declaração | Turnos próprios até acertar, nas vitórias | Declarações erradas |
| --- | --- | ---: | ---: | ---: | ---: |
| Média | Fácil | 3/24 | 14,00 | 14,00 | 0 |
| Média | Médio | 12/24 | 9,67 | 9,67 | 0 |
| Média | Difícil | 23/24 | 8,57 | 8,57 | 0 |
| Média | Aleatório | 0/24 | 5,00 | — | 9 |
| Aleatório | Fácil | 24/24 | 12,42 | 15,88 | 11 |
| Aleatório | Médio | 24/24 | 9,38 | 9,38 | 0 |
| Aleatório | Difícil | 24/24 | 8,42 | 8,42 | 0 |

A média até a primeira declaração inclui somente partidas em que o perfil chegou a declarar. Contra a Média, a taxa de vitórias separa os três níveis. Contra o aleatório, a taxa de vitórias chega a 100% nos três níveis e a diferença aparece nos turnos até a declaração.

Para reproduzir o banco no PowerShell, use as mesmas 24 sementes que o teste de níveis.

```powershell
$env:BOT_GAMES = 'perguntas-e-verdades'
$env:PV_OPPONENT = 'medio'
npx tsx scripts/botBench.ts 24
$env:PV_OPPONENT = 'aleatorio'
npx tsx scripts/botBench.ts 24
```

### Build de produção no navegador

As duas partidas foram jogadas até a tela de vitória com a versão de produção servida pelo Express. O controle móvel usou um navegador emulado em sessão separada, conectado pelo código da sala.

| Cenário | Resultado | Tempo até a tela de vitória | Leilões | Perguntas registradas | Maior turno concluído pela IA |
| --- | --- | ---: | ---: | ---: | ---: |
| Só IAs | IA Difícil declarou a verdade contra a IA Média | 1 min 54 s | 8 | 7 | 8,01 s |
| TV, um celular e IAs | IA Difícil declarou a verdade contra Duda | 2 min 02 s | 9 | 8 | 8,06 s |

No segundo cenário, o celular registrou as oito cartas de Duda e enviou nove lances. A IA espectadora ficou sem mão, lance e fala nas duas partidas. O lint, o build e os 467 testes passaram. O build emitiu o aviso de tamanho de chunk já registrado acima.

## O que ficou de fora ou continua fraco

- **Com Terra (Arquiteto):** os bots repetem "Nenhuma peça cabe agora: passo e pego uma Área Verde." de 27 a 41 vezes por janela. É o loop de passes do `bpPass` (Bug 2 da análise), uma correção de engine que cabe ao worker de regras. A IA não muda isso.
- **Proibido:** o banco de cartas é pequeno, e duas dicas estruturais juntas (letras e inicial) quase sempre apontam uma palavra só. Por isso, o Difícil, que cruza todas as dicas, chega a 5 de 5. A diferença entre os níveis está em cruzar ou não as dicas e no tempo de cada vez. Com Gemini, as dicas são mais ricas e o teto tende a cair. Também não testei o Proibido no navegador nesta rodada: a medida é só a do banco.
- **Estádios e Mega Resenha** têm as esperas mais longas: até 6,9 s no Fácil. É o tempo de "olhar a imagem" (+2,5 s) e de esperar entre dicas. Não encurtei porque o Fácil deve hesitar.
- **Quem Sou Eu:** um chute errado não gasta pergunta (regra da engine), então até o Fácil acaba descobrindo (99%). Ele precisa de mais perguntas e erra mais chutes.
- **Na Sua Faixa com líder humano:** a leitura da carta assume que a pessoa tende ao meio e evita os extremos. Contra um líder que marca ao acaso, a conta (não medida) dá ao Difícil o mesmo que o acaso: ~0,42 por barra, sem ficar abaixo. O ganho grande vem de aprender o jeito do líder ao longo da partida.
- **Gemini:** não chamei a API. As mudanças valem para o modo offline, que é o padrão. Com `VITE_BOT_LLM=true`, as dicas e os palpites do Gemini entram nas mesmas listas e passam pelo mesmo filtro por nível.
