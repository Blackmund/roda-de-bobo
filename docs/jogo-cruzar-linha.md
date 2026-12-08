# Na Sua Faixa

Na Sua Faixa é o 17º jogo do catálogo do Roda de Bobo. A TV mostra a carta e as barras. O celular de quem está na mira guarda a linha até a revelação.

## Manual e decisões da versão digital

A primeira página do manual traz as regras e a segunda informa 2 a 8 jogadores, idade sugerida de 10 anos ou mais e cerca de 30 minutos. As figuras do manual orientam as barras e a tela que cobre a linha. A imagem de referência do dono orienta o arranjo da TV, com a pergunta à esquerda e a régua abaixo das fileiras, à direita. [Manual oficial](https://ludopedia-anexos.nyc3.cdn.digitaloceanspaces.com/cross_the_line_manual_de_regras_345859.pdf)

| Regra ou componente do manual | Na Sua Faixa |
| --- | --- |
| O primeiro a atingir 12 pontos vence. | **Seguido.** A rodada inteira é revelada e todos os acertos são contabilizados. Se mais de uma pessoa alcançar 12 na mesma revelação, vence o maior total. Totais iguais no topo compartilham a vitória, pois o manual não prevê esse empate. |
| Monte o dispositivo em pé no suporte da bandeja. | **Adaptado.** A TV representa o dispositivo, o suporte da carta e a tela que cobre a linha. |
| Cada pessoa recebe três barras e um peão da mesma cor. Os peões começam na casa mais à esquerda. | **Adaptado.** Cada pessoa começa com zero pontos, recebe uma cor fixa, uma fileira e acesso aos três tamanhos. O placar numérico substitui os peões e a grade. |
| O material inclui 100 cartas frente e verso, 8 peões, um dispositivo, uma tela e 24 barras. | **Adaptado.** O banco tem 16 cartas de duas faces, totalizando 32 perguntas e 160 respostas originais em português. O dispositivo, o placar, a tela e as barras são digitais. |
| Quem começa compra uma carta, escolhe um lado, põe a carta no suporte e lê a pergunta e as cinco respostas em voz alta. | **Seguido.** A primeira pessoa na ordem da sala recebe uma carta sorteada. O celular mostra as duas faces. A TV apresenta a face escolhida e pede a leitura em voz alta. |
| A pessoa desliza a linha até onde se encontra no espectro e a cobre. As respostas devem ser honestas. | **Seguido.** Quem está na mira move um controle deslizante entre as marcas e confirma em segredo. A escala usa passos de 0,1% para aceitar posições entre as cinco respostas. |
| A pessoa à esquerda aposta primeiro e as demais seguem no sentido horário, uma por vez, sobre as fileiras. | **Seguido.** A ordem da sala representa os assentos, com a pessoa seguinte como primeira a apostar. Uma barra confirmada já aparece para as pessoas seguintes. |
| Pode-se usar qualquer barra em qualquer turno. A mais curta rende mais pontos. | **Seguido.** A barra longa vale 1, a média 2 e a curta 3, conforme a ilustração da pontuação. **Medidas adaptadas:** 28%, 21% e 14% da régua. O manual ilustra os tamanhos sem informar dimensões numéricas. |
| Retire a tela depois da última aposta. Cada barra que cruza a linha rende seu valor. Mova os peões conforme os pontos. | **Seguido.** O diretor só pode pedir a revelação depois da última barra. A tela some quando a linha é recebida, as barras que tocam nela se destacam e os pontos são somados. A borda faz parte da barra. |
| A vez passa em sentido horário e a pessoa seguinte começa com a própria carta. | **Seguido.** O assento seguinte recebe uma carta diferente enquanto houver cartas inéditas no baralho. |
| Toda carta tem pelo menos um lado que alguém com menos de 16 anos pode responder. | **Seguido.** As duas faces de cada carta foram escritas com assuntos cotidianos. |
| 2 a 8 pessoas, sugestão de 10+ e cerca de 30 minutos. | **Seguido quanto ao número de jogadores.** A idade e a duração são orientações do manual. As rodadas digitais ficam sem cronômetro. |

A explicação do Pauta Fria também demonstra a colocação das barras em ordem, a diferença entre os tamanhos e a revelação (0:51–4:13). A Ludopedia apresenta a ideia da escala secreta e a faixa de participantes. [Pauta Fria](https://www.youtube.com/watch?v=CStG8FBMHoU&t=51s) · [Ludopedia](https://ludopedia.com.br/jogo/cross-the-line)

## TV, celular e segredo

A TV mantém a pergunta grande à esquerda. Cada pessoa tem uma barra colorida à direita. A régua tem cinco respostas com marcas maiores nas posições descritas e marcas menores entre elas. Depois da revelação, a linha atravessa as fileiras. A pergunta da referência usa a grafia “não”.

Ao confirmar, o aparelho que marcou a linha transmite apenas que ela foi coberta. A posição fica na memória e no `sessionStorage` daquela aba, fora dos snapshots de sala, do armazenamento público e dos transportes. Quando o diretor pede a revelação, a aba original publica a posição e a rodada pode pontuar. Recarregar a mesma aba preserva a posição. Se o aparelho não retornar ou a aba original for fechada, o diretor pode anular a rodada, que termina sem pontos. Uma rodada antiga em andamento, salva no formato que punha a resposta no estado compartilhado, volta ao catálogo com a atualização.

Os bots escolhem faces, marcam linhas privadas e apostam na sua vez. Como líderes, respondem com uma personalidade fixa por partida (um jeito geral e um por tema). Ao apostar, usam só o que está na mesa: a leitura da carta por um banco de expressões em português (`src/ai/faixaLeitura.ts`: respostas moderadas pesam mais, recusas e exageros nas pontas pesam menos), as linhas já reveladas do líder e as barras colocadas antes. O Fácil lembra só às vezes da última linha do líder e prefere a barra longa, o Médio usa o histórico do mesmo tema com barras longa ou média e o Difícil junta a carta, o jeito geral do líder e as barras dos outros e compara os três tamanhos pelo retorno esperado.

## Rodar localmente

```sh
npm install
npm run dev
```

Abra o endereço do servidor, escolha **TV + celulares** e use o QR Code no celular. Na etapa de jogadores, adicione as IAs desejadas. Em dois aparelhos físicos, conecte-os à mesma rede. O banco e os bots funcionam sem chave Gemini.

## Arquivos principais

- `src/utils/naSuaFaixaEngine.ts` e `src/utils/naSuaFaixaSecret.ts` tratam fases, pontuação e armazenamento privado.
- `src/utils/roomManager.ts`, `src/utils/concurrentSubmissions.ts` e `src/utils/sessionRoomStorage.ts` preservam a ordem e sanitizam o estado público.
- `src/components/host/ScreenNaSuaFaixa.tsx`, `src/components/controller/games/NaSuaFaixaController.tsx` e `src/components/faixa/FaixaScale.tsx` tratam TV, controle e régua.
- `src/data/naSuaFaixaBank.ts` e `src/ai/naSuaFaixa.ts` implementam conteúdo original e bots sequenciais.
- As telas de setup e tutorial e os atualizadores de rodada integram a meta de 12, a progressão e o placar final. Os testes de regras, bot e partida foram atualizados.

## Verificação

- `npm run lint`, `npm exec -- tsc --noEmit`, `npm test` (379 aprovados) e `npm run build` passaram. O Vite emitiu o aviso sobre chunks acima de 700 kB.
- As simulações cobriram partidas só com bots em mesas de 2, 4, 6 e 8 jogadores, com rotação em sentido horário, pontuação consistente e encerramento por meta. A simulação por nível inclui Fácil, Médio, Difícil e uma referência aleatória.
- No Orca, uma TV e um celular em 390 × 844 jogaram com dois bots. A IA Difícil venceu na 13ª rodada com 12 pontos, seguida pela IA Fácil com 3 e Nina com 0.
- A resposta sobreviveu à recarga do celular que a marcou. A TV, o celular e o endpoint local de estado foram inspecionados. A posição da rodada estava ausente enquanto as barras eram colocadas e com a tela fechada. Ficou disponível após a revelação.
- [TV enquanto as barras são colocadas](prints/na-sua-faixa/tv-colocando-barras.png) · [TV com a tela fechada](prints/na-sua-faixa/tv-tela-fechada.png) · [Revelação na TV](prints/na-sua-faixa/tv-revelacao.png) · [Marcação da linha no celular](prints/na-sua-faixa/celular-linha.png) · [Controle de aposta](prints/na-sua-faixa/celular-barra.png) · [Comparação com a referência da TV](prints/na-sua-faixa/tv-comparacao.png) · [Placar final no celular](prints/na-sua-faixa/celular-placar-12.png)

O redesenho segue a composição da referência da TV, com a pergunta à esquerda e o aparelho à direita. Do manual entram o entalhe, os trilhos em pílula, a tela de cobertura, a linha com pegador e a carta clara com marcações coloridas e respostas em alturas alternadas.

O aparelho usa azul-marinho com contorno carmim para fazer parte da moldura retrô. A tipografia da casa e o logo na carta conectam o jogo ao Roda de Bobo. O placar sob a pergunta identifica os jogadores pelas mesmas cores das barras e deixa os trilhos livres de rótulos. No celular, a régua e o aparelho mantêm o mesmo eixo nos controles de linha e de barra.
