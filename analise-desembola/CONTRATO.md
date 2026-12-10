# Desembola — contrato para TV e celular

A chave do jogo é `desembola`. A base é `97c7180`, ponta de `origin/main` conferida em 09/12. A referência de regras é a revisão `d703a53`.

O módulo `src/types/desembola.ts` define `DesembolaConfig`, `DesembolaState`, `DesembolaAction`, `DesembolaReply` e os seletores. Leia as configurações de `room.customConfig?.desembola` e aplique `normalizeDesembolaConfig`. O jogo ativo expõe `room.desembola`. O elenco da rodada é `playerIds`. Quem entra tarde espera a seguinte.

- O contrato do envio é `sendDesembolaAction(action): Promise<DesembolaReply>`. `useGameRoom` fornece a função e `desembolaOwnWords`, a lista particular do celular atual. Repasse ambos pelas props ao montar as telas.
- Envie `{ type: 'word', path }` com índices da grade da esquerda para a direita, de cima para baixo. `desembolaBoardFor` seleciona a grade e `desembolaWordFromPath` serve para prévia. Na Sobrevivência a tela pode enviar `boardRevision` capturada no começo do gesto. A autoridade deriva a palavra do caminho. O retorno positivo pode trazer `word`.
- O relógio usa `startsAt`, `endsAt` e `Date.now()`, em milissegundos. Na Sobrevivência use o prazo individual em `participants[playerId].survival.expiresAt`. As contagens são públicas e as listas completas aparecem em `results` na revelação. Em julgamento, use `challengeCandidates` para as palavras abertas a contestação. `definition` é opcional e traz URL do Wikcionário para atribuição.
- `participants[playerId].prankKinds` lista as pegadinhas sorteadas que ainda podem ser usadas. `effects` contém os efeitos com prazo. `results[*].goals` entrega as metas e `totals` contém pontos, estrelas e tempo de sobrevivência.
- `hint` pode devolver `path` de uma palavra curta disponível. O retorno vai apenas ao celular que pediu.
- `end-round`, `end-judging`, `next-round` e `finish` pertencem ao anfitrião. O motor também trata o prazo da rodada sem depender da animação da TV. Para julgar, o desafiante usa `verdict` com o ID recebido em `challenges`. `next-round` no resultado final leva ao fim de jogo da sala.
- O anfitrião pode enviar `configure-next` na revelação para ajustar `nextConfig` antes de avançar. No Diário, `dailyOffset` escolhe hoje (0) ou um dos seis dias anteriores. Na Sobrevivência, `rounds` pode ser configurado como na Festa.

## Regras de referência

| Item | Tratamento no Desembola |
| --- | --- |
| Festa, grade compartilhada, caminhos e diagonais, QU e acentos | Copiados como regras, com motor independente em TypeScript. |
| Tabuleiros 4×4, 5×5, 6×6, 30–240 s, mínimo 3 ou 4, 1/2/3/5/10 rodadas ou infinito | Configuração do Roda de Bobo. Padrão de 4×4, 90 s e 3 rodadas. |
| Pontuação Festa e Clássica, palavras únicas e repetidas, estrelas e desempate por pontos | Regras de jogo com placar e tela final da sala. |
| Desafio diário | Grade determinística pelo dia de Brasília, 90 s, uma rodada, colocação da sala. |
| Sobrevivência | Grade individual, expansão na moldura 6×6, recarga pela palavra e colocação pelo tempo. |
| Desafio de palavras, definição e metas | Contestação de palavras raras e únicas em uma janela do anfitrião. Palavra rejeitada mantém valor-base e perde o bônus. Definições opcionais do Wikcionário. |
| Pegadinhas | Giro, gelo, neblina e tinta, com duas sorteadas por jogador a cada rodada. |
| Vocabulário e filtros | Base em português local ao Roda de Bobo, modo família e gírias modernas. |
| Revelação, ritmo de animação, conquistas e dicas | Tratados na integração das telas, com envelopes de resultado do motor. |
| Solo local e papel e caneta | Fora da sala multiplayer. A adaptação de TV e celular usa os modos de sala. |
| Identidade, idioma inglês, ranking global, perfis, contas, XP e infraestrutura externa | Fora. O jogo usa português brasileiro e as sessões e serviços do Roda de Bobo. |

O motor fica na TV anfitriã. Os caminhos viajam cifrados no envelope `DESEMBOLA_ACTION` pelo transporte existente. Os recibos cifrados são publicados com a sala, e cada celular usa um identificador estável por envio, inclusive ao retomar o envio pela mesma aba. A TV guarda a chave e as palavras no armazenamento local e pode retomar a partida nesse navegador. O tabuleiro do dia usa a data de Brasília e o gerador do Desembola.
