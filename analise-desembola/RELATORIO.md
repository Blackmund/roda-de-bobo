# Motor do Desembola

Base do Roda de Bobo `97c7180`, ponta de `origin/main` conferida em 09/12. Contrato inicial `6ffc737`. Motor e vocabulário `1521943`. O trabalho foi publicado em `Blackmund/bobo-desembola-motor`. A referência foi lida do arquivo temporário da revisão `d703a53`.

| Regra ou modo | Tratamento |
| --- | --- |
| Grade 4×4, 5×5 ou 6×6, QU, acentos, diagonais e caminho sem repetir casa | Regras mantidas. Gerador e validação implementados em TypeScript. O sorteio usa a densidade de soluções para selecionar a grade. |
| Festa e Clássica | Fórmulas de pontuação, repetição individual bloqueada, exclusividade e estrelas. No Diário, uma palavra exclusiva rende o valor-base. |
| Desafio diário | Semente pela data de Brasília, com os seis dias anteriores disponíveis, 90 segundos e rodada única. Placar da sala. |
| Sobrevivência | Grade individual em moldura 6×6, expansão por tempo e letras aceitas, troca de casas e tolerância à revisão anterior. Bateria acelera, cada acerto recarrega. O placar usa segundos e número de palavras para desempatar a rodada. |
| Configuração, infinito, alteração entre rodadas e pódio | Configuração validada, com dois a oito jogadores, 30–240 s, mínimo de três ou quatro letras, várias rodadas ou infinito. O fim de partida e o histórico usam o fluxo da sala. |
| Contestação, definições, metas, dicas e pegadinhas | Contestações de palavras raras e únicas com até três por pessoa, em uma janela única de 45 s. Veredito rejeitado retira o bônus. Definições opcionais do Wikcionário. Metas e dicas derivadas da rodada. Duas pegadinhas sorteadas por pessoa. |
| Vocabulário | 246.112 palavras locais, 110.301 marcadas como comuns, filtros editoriais de família, gírias modernas e nomes próprios. O arquivo da revisão contém o gerador. As listas foram geradas com os dados públicos disponíveis na compilação. |
| Entrada, vinculação de jogador, reconexão, placar e vitórias | Controle da sala pelo Roda de Bobo, com fase e geração sob autoridade da TV anfitriã. |
| Solo, papel e caneta, cadastro, ranking global, XP e infraestrutura externa | Fora do motor para sala com TV e celulares. A integração visual trata tutorial, efeitos, revelação, sons e apresentação das conquistas. |

O contrato atualizado está em [CONTRATO.md](CONTRATO.md). Os anexos cifrados usam o mesmo caminho de ações da sala no WebSocket e no MQTT. O host processa cada ID uma vez e guarda as palavras e os recibos no armazenamento local. O celular guarda envios pendentes e seus próprios recibos no armazenamento da sessão. Durante o jogo o estado compartilhado contém contagens. No julgamento entram as palavras elegíveis à contestação. As listas completas chegam na revelação.

## Verificações

- `npm run lint` e `npm run build` passaram. `npm test` passou com 473 testes e zero falhas.
- Partidas completas de Festa, Diário e Sobrevivência, cada modo com 2 e 8 jogadores. O teste de Festa também cobre modo infinito, alteração de regras e encerramento pelo anfitrião.
- WebSocket com o servidor real em porta local e MQTT QoS 0 com broker local. Foram aceitas duas palavras por canais distintos, repetidas em quatro entregas, sem pontuação duplicada e sem resultados públicos antecipados. O teste automatizado também restaura os armazenamentos do navegador e reenvia os mesmos IDs.
- Sem alterações em `server.ts` ou `api/index.mjs`. O protocolo de sala existente já encaminha `PLAYER_ACTION`.

## Bundle

| Chunk de entrada | Base | Motor | Diferença |
| --- | ---: | ---: | ---: |
| JS minificado | 231,66 kB | 236,54 kB | +4,88 kB |
| JS minificado, gzip | 75,24 kB | 76,95 kB | +1,71 kB |

Builds com Vite 6.4.5 e o mesmo `node_modules`. O motor e a criptografia ficam em chunks carregados durante o jogo. Os dois arquivos lexicais somam 3.833.686 bytes no disco, cerca de 832 kB combinados em gzip, e são pedidos pela TV ao iniciar a partida.

## IAs

Simulação de 48 rodadas do Diário por nível em `BOT_GAMES=desembola npx tsx scripts/botBench.ts 48`, com uma IA Média como adversária. Todas as palavras enviadas foram aceitas.

| Nível | Palavras por rodada | Pontos por rodada | Espera média |
| --- | ---: | ---: | ---: |
| Fácil | 7,10 | 9,88 | 12,01 s |
| Médio | 11,90 | 20,65 | 7,23 s |
| Difícil | 21,40 | 40,92 | 4,01 s |

## Arquivos compartilhados

- Fluxo da sala e tipos em `src/App.tsx`, `src/types/game.ts` e `src/utils/roomManager.ts`.
- Registro, nomes e tutoriais em `src/app/gameNames.ts`, `src/config/gameLimits.ts`, `src/config/localGames.ts`, `src/components/WindowWrapper.tsx`, `src/components/host/ScreenLobby.tsx`, `src/components/setup/gameTutorials.ts`, `src/components/setup/tutorialExamples.ts` e `src/utils/fixedPlayers.ts`. Os títulos e tutorial mínimos atendem aos registros tipados até a integração visual.
- Rodadas, vitória e histórico em `src/app/buildNextRoundUpdater.ts`, `src/app/victory/victoryModel.ts`, `src/utils/matchExtras.ts`, `src/utils/sessionMvp.ts` e `src/utils/sessionRoundActivity.ts`.
- Cadastro das IAs em `src/ai/registry.ts` e `src/ai/botReadyGames.ts`. Os testes de catálogo, simulador de partidas e benchmark acompanham o novo ID. `package.json` e `bun.lock` registram `tweetnacl`.

## Limites da validação

A apresentação e os gestos nas telas dependem da integração visual. O MQTT foi exercitado com broker local. A Vercel de produção, celulares físicos e a consulta ao Wikcionário em navegador ficam para a validação da integração. A restauração usa o navegador da TV que criou a rodada e a aba do celular que fez o envio. A sala aceita até 180 palavras por pessoa por rodada para limitar o tamanho do estado de revelação. Se o host receber uma tentativa após o fim da rodada, ela fica fora do placar.
