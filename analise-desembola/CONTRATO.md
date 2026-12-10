# Desembola — contrato para TV e celular

A chave do jogo é `desembola`. A base é `97c7180`, ponta de `origin/main` conferida em 09/12. A referência de regras é a revisão `d703a53`.

O módulo `src/types/desembola.ts` define `DesembolaConfig`, `DesembolaState`, `DesembolaAction`, `DesembolaReply` e os seletores. Leia as configurações de `room.customConfig?.desembola` e aplique `normalizeDesembolaConfig`. O jogo ativo expõe `room.desembola`. O elenco da rodada é `playerIds`; quem entra tarde espera a seguinte. `GameId` e os registros obrigatórios de UI entram com a integração do motor e das telas.

- O contrato do envio é `sendDesembolaAction(action): Promise<DesembolaReply>`. O motor fornece a função no retorno de `useGameRoom`. TV e celular devem repassá-la pelas props quando montarem suas telas.
- Envie `{ type: 'word', path }` com índices da grade da esquerda para a direita, de cima para baixo. `desembolaBoardFor` seleciona a grade apropriada, e `desembolaWordFromPath` serve para prévia. A autoridade deriva a palavra do caminho. O retorno positivo pode trazer `word`; o celular pode guardá-la na própria sessão sob a chave da rodada `state.id`.
- O relógio usa `endsAt` e `Date.now()`, em milissegundos. Na Sobrevivência, use o prazo individual em `participants[playerId].survival.expiresAt`. A tela comum recebe contagens. As palavras ficam disponíveis em `results` na fase de julgamento ou revelação.
- `end-round`, `end-judging`, `next-round` e `finish` pertencem ao anfitrião. O motor também trata o prazo da rodada sem depender da animação da TV. Para julgar, o desafiante usa `verdict` com o ID recebido em `challenges`. `next-round` no resultado final leva ao fim de jogo da sala.

## Regras de referência

| Item | Tratamento no Desembola |
| --- | --- |
| Festa, grade compartilhada, caminhos e diagonais, QU e acentos | Copiados como regras, com motor independente em TypeScript. |
| Tabuleiros 4×4, 5×5, 6×6, 60–240 s, mínimo 3 ou 4, 1/2/3/5/10 rodadas ou infinito | Configuração do Roda de Bobo. Padrão de 4×4, 90 s e 3 rodadas. |
| Pontuação Festa e Clássica, palavras únicas e repetidas, estrelas e desempate por pontos | Regras de jogo com placar e tela final da sala. |
| Desafio diário | Grade determinística pelo dia de Brasília, 90 s, uma rodada, colocação da sala. |
| Sobrevivência | Grade individual, expansão na moldura 6×6, recarga pela palavra e colocação pelo tempo. |
| Desafio de palavras, definição e metas | Contestação em sala e resultado a partir das palavras reveladas. Definições da fonte lexical externa dependem do serviço Wikcionário. |
| Pegadinhas | Giro, gelo, neblina e tinta com duas por jogador a cada rodada. |
| Vocabulário e filtros | Base em português local ao Roda de Bobo, modo família e gírias modernas. |
| Revelação, ritmo de animação, conquistas e dicas | Tratados na integração das telas, com envelopes de resultado do motor. |
| Solo local e papel e caneta | Fora da sala multiplayer. A adaptação de TV e celular usa os modos de sala. |
| Identidade, idioma inglês, ranking global, perfis, contas, XP e infraestrutura externa | Fora. O jogo usa português brasileiro e as sessões e serviços do Roda de Bobo. |
