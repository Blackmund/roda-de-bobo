# Desembola: integração e teste

Tudo aqui foi visto com o **motor real** e o **build de produção** (`npm run build`, servido por `server.ts` com `NODE_ENV=production`), no Chromium, com um contexto separado para a TV e outro para cada celular. O arrasto usou toque nativo do navegador. Os celulares são emulados (360×640 e 390×844). Nenhuma captura em `capturas/` usa dados de exemplo.

## Partidas jogadas

| Partida | Quem | Resultado |
| --- | --- | --- |
| Festa, 2 rodadas, com dúvidas e pegadinhas | 2 celulares e 2 IAs | Até a vitória. Regras trocadas entre as rodadas (4×4 para 5×5, 60 s para 30 s) |
| Desafio diário, modo família ligado | 2 celulares e 1 IA | Até a vitória, e a revanche começou |
| Sobrevivência | 2 celulares e 1 IA | Até a vitória em 2 min 17 s. O tabuleiro cresceu até 6×6, com cerca de 40 palavras seguidas e nenhuma recusada |
| Festa sem fim, 6×6 | 4 celulares e 4 IAs | 3 rodadas, encerrada pelo anfitrião. Uma pessoa saiu e outra entrou atrasada, jogando a partir da rodada 2 |
| Festa só com celulares | 3 celulares, um deles conduz | Até a vitória, com quem conduz entrando antes e depois do começo |
| Festa só pela nuvem (sem servidor local) | 2 celulares e 2 IAs | Até a vitória, pelo mesmo caminho que o site publicado usa |

Os 17 jogos que já estavam no catálogo abriram e começaram, com 2 celulares e 2 IAs, sem erro no console. Neles só foi testado o começo da partida.

## O que foi pedido

1. **Tempo entre soltar o dedo e ver a resposta.** Na rede local, cerca de 30 ms, com picos de 113 ms. Só pela nuvem, de 414 a 632 ms, mediana de 449 ms em 14 palavras. Certa, errada, repetida e curta mostraram a resposta certa. Dez palavras em 3 s, sem esperar a resposta, entraram todas.
2. **Modos.** Os três foram até a vitória, além da Festa com 8 e do modo sem fim.
3. **Dúvida, pegadinha, dica e metas.** Usadas em partida. A definição do Wikcionário chegou em cerca de 0,8 s. Quando falha ou não existe, a tela segue sem ela e a decisão continua normal. Palavras conjugadas ou com acento costumam ficar sem definição, porque a busca usa a forma sem acento.
4. **Recargas.** Celular e TV recarregados no meio da rodada: nenhuma palavra perdida nem contada duas vezes, inclusive com o dedo no tabuleiro enquanto a TV recarregava.
5. **Anfitrião pelo celular.** Funciona. O motor roda no aparelho que abriu a sala, e só ele conduz. Se a TV fechar, o celular avisa "Sem resposta. Enviando de novo" e guarda a palavra. Ao reabrir a TV no mesmo navegador, a palavra entra uma vez e a rodada continua. Se o tempo acabar com a TV fechada, a contagem sai quando ela voltar. Sem esse navegador, a partida não continua.
6. **Dicionário.** Refeito com o gerador da revisão `d703a53` e as fontes públicas, o resultado foi idêntico: 246.112 palavras, 110.301 comuns, 278 bloqueadas no modo família, 92 gírias e 86 nomes, sem diferença. As 109 palavras do dia a dia testadas existem. Ele herda formas discutíveis da origem, como SOUZA e TEASE.
7. **Rede lenta.** São 777 kB comprimidos, e o download começa na tela de configuração. Escolhendo o jogo e iniciando sem mexer em nada:

| Rede simulada | Espera depois de "Começar a jogar" |
| --- | ---: |
| 400 kbps, 400 ms | 17,4 s |
| 1,6 Mbps, 150 ms | 4,3 s |
| 4 Mbps, 80 ms | 1,2 s |

Durante a espera aparece "Embolando as letras". Se o dicionário não chegar, aparece "Tentar de novo", na TV e no celular.

## Licenças

Sim, as fontes pedem atribuição, e ela faltava. Agora está em `public/assets/desembola/creditos.txt`, com link "Créditos do dicionário" na configuração do jogo. São MIT (fserb/pt-br), LGPL 3 e MPL (VERO), MPL 2.0 (Python Pro), LGPL 2.1 (LanguageTool) e CC BY-SA 4.0 (FrequencyWords). A lista de inglês usada para excluir palavras não é distribuída aqui, mas a página dela desaconselha uso comercial sem licença. Se o site for cobrado, vale uma revisão jurídica.

## Bugs corrigidos

Do motor e da integração:
- `package-lock.json` não tinha `tweetnacl`, e `npm ci` falhava.
- A resposta esperava até 1,25 s pela consulta seguinte do celular.
- No modo só celulares nenhum aparelho rodava o motor.
- Quem conduzia pelo celular era marcado como desconectado após 15 s e saía da rodada seguinte.
- Iniciar pelo celular prendia a rodada nele. Agora o pedido abre a configuração na TV.
- Um celular em "Ver Tela da TV" podia avançar a rodada e tirar a partida da TV. Agora ele só acompanha.
- Ao recarregar, a TV anunciava uma sala vazia, e o celular perdia o traço em andamento.
- Falha do dicionário era silenciosa.
- O tabuleiro do dia mudava com os filtros de vocabulário da sala.
- Quem já tinha saído podia ser campeão.
- Quem esperava a próxima rodada continuava esperando ao começar outra partida.
- O relógio do celular dependia da hora do próprio aparelho.
- A condução dependia do `hostId` da sala.

Das telas:
- O primeiro botão tocado depois de um arrasto não respondia no Chromium.
- A tela final mostrava só pontos, embora as estrelas decidam. Agora mostra as estrelas, e a Sobrevivência mostra segundos.
- A tela da TV vista num celular sobrepunha tabuleiro, relógio e nomes.

As regras do motor e da entrega de respostas têm testes em `desembola.test.ts` e `desembolaTela.test.ts`. As correções que vivem em `App.tsx`, `roomManager.ts` e no gesto foram conferidas só no navegador: anfitrião no celular, sinal de presença, anúncio da TV, tela de erro e botão depois do arrasto.

## Arquivos compartilhados alterados

Com mudança de comportamento só quando o jogo é o Desembola:
- `src/App.tsx`, `src/utils/roomManager.ts`, `src/app/PlayingScreen.tsx`, `src/app/buildNextRoundUpdater.ts`
- `src/app/victory/victoryModel.ts`, `src/app/GameOverScreen.tsx`, `src/components/controller/MobileGameOverView.tsx`
- `src/components/controller/ControllerView.tsx`, `ScreenMobileController.tsx`, `src/components/PlayersManagerModal.tsx`
- `src/components/host/ScreenGameSetup.tsx`, `ScreenLobby.tsx`, `src/components/setup/Step2ConfigureGame.tsx`

Só registro do jogo: `src/types/game.ts`, `src/app/gameNames.ts`, `src/app/lazyScreens.ts`, `src/components/WindowWrapper.tsx`, `src/components/art/{GameCardArt,PhaseStinger}.tsx`, `src/components/setup/{gameTutorials,tutorialExamples}.ts`, `src/config/{gameLimits,localGames}.ts`, `src/utils/{fixedPlayers,matchExtras,sessionMvp,sessionRoundActivity}.ts`, `src/ai/{registry,botReadyGames}.ts`, `package.json`, `package-lock.json`, `bun.lock` e os testes de catálogo e de IA. `server.ts` e `api/index.mjs` não mudaram.

## O que não deu para testar

- Celulares físicos, Safari do iPhone e vibração. O WebKit só foi usado antes, na página de exemplo e com mouse.
- O site publicado na Vercel. O teste pela nuvem usou o build local com a API e o WebSocket locais bloqueados.
- Som ouvido de verdade: os sons usam o sistema da casa, mas ninguém escutou.
- "Uma tela só": o jogo precisa de celulares. A configuração avisa, mas não impede começar.
- No 6×6 em 360 px, a casa tem 42 px visíveis. O toque aceita cerca de 44 px, contando o vão.

## Verificação final

`npm run lint`, `npx tsc --noEmit` e `npm run build` passam. `npm test`: 484 testes, 484 passam.
