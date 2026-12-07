# Na Sua Faixa

Na Sua Faixa é o 17º jogo do catálogo do Roda de Bobo. De 2 a 8 pessoas ou IAs tentam prever onde os outros se colocariam numa escala.

## Referências e regras do jogo físico

- O Pauta Fria mostra como o jogador da vez posiciona e esconde o marcador (0:51–1:05), como ler as posições da carta (1:15–1:46), e como os demais escolhem uma peça de 1, 2 ou 3 pontos, da maior para a menor cobertura (1:55–2:45). Os palpites são posicionados um após o outro (3:05–3:40). Na revelação aparecem a linha e os acertos de mais de um jogador (3:58–4:13). [Vídeo do Pauta Fria](https://www.youtube.com/watch?v=CStG8FBMHoU&t=51s)
- A Ludopedia confirma o objetivo de prever a resposta alheia, a escolha secreta numa escala deslizante, o risco de uma aposta mais estreita e o intervalo de 2 a 8 jogadores. [Ficha da Ludopedia](https://ludopedia.com.br/jogo/cross-the-line)
- No jogo físico, quem responde escolhe um dos dois lados da carta. Após a revelação, cada peça que toca a linha rende seu valor. Quem respondeu passa a vez sem pontuar. O jogo termina quando pelo menos um jogador chega a 12 pontos e vence quem tem a maior pontuação. [Asmodee](https://store.asmodee.com/products/cross-the-line) · [Rainspire Studios](https://rainspirestudios.com/games/cross-the-line) · [Análise com as regras do jogo físico](https://whatsericplaying.com/2026/09/07/cross-the-line/)

## Regras do Roda de Bobo

1. Sai uma carta do banco de 32 perguntas originais em português, com os dois extremos de uma escala de 1 a 7. Uma pessoa por rodada confirma sua posição no celular. Em **Uma tela só**, a mesa passa o controle para cada pessoa fazer sua jogada em particular.
2. Assim que a resposta é confirmada, os outros escolhem uma faixa em paralelo. Cada jogador escolhe quanto o acerto vale e toca na primeira posição da faixa. Pode cobrir 5 posições por 1 ponto, 3 por 2 pontos ou 1 por 4 pontos. As faixas precisam caber na escala.
3. O diretor revela a resposta e os palpites. Todos que cobriram a posição revelada somam os pontos da própria faixa. Quem errou, deixou de enviar ou estava na mira recebe zero. Se houver alguém ausente, o diretor pode encerrar a rodada com as entregas recebidas ou pular quando ainda não há resposta.
4. A vez muda na ordem inicial de jogadores. O total escolhido no setup é arredondado para cima até completar um ciclo, para que cada jogador responda o mesmo número de vezes. Vence a maior soma após a última rodada. O topo pode ser compartilhado em caso de empate.

A adaptação usa uma pergunta por carta, sete posições discretas, palpites simultâneos em segredo e uma partida por ciclos completos. O placar e a arte seguem o Roda de Bobo. No modo conectado, o segredo é mantido pela interface do jogo. A sincronização usa o estado de sala compartilhado, que inclui a resposta.

Os bots têm respostas próprias em português e podem formar preferências consistentes por assunto. O Fácil sorteia faixas seguras ou intermediárias, o Médio usa os resultados revelados para posicionar uma faixa de três posições e o Difícil compara o retorno esperado de todas as faixas válidas. Os palpites dos bots usam o histórico revelado, sem consultar a resposta secreta.

## Rodar localmente

```sh
npm install
npm run dev
```

Abra o endereço que o servidor imprimir, escolha **TV + celulares** e use o QR Code para entrar no celular. Conecte ambos à mesma rede se estiver usando dois aparelhos. Adicione IAs na etapa de jogadores e selecione **Na Sua Faixa** no catálogo. O banco e os bots funcionam sem chave Gemini.

```sh
npm run lint
npm exec -- tsc --noEmit
npm test
npm run build
```

## Verificação

- Lint, typecheck, suíte com 379 testes e build passaram. O Vite avisou sobre chunks acima de 700 kB.
- `matchSimulation` concluiu partidas só com bots em mesas de 2, 4, 6 e 8 jogadores. Conferiu rotação de todos os participantes, duração em ciclos completos e consistência do placar. `botSimulation` exercitou 12 amostras de cada perfil Fácil, Médio, Difícil e aleatório de referência.
- No navegador Orca, joguei nove rodadas com uma TV, um controle de celular em 390 × 844 e dois bots. Recarreguei o controle entre o envio e a revelação da primeira resposta. O celular voltou com a resposta confirmada, e recebeu o placar final de Nina 10, IA Difícil 8, IA Fácil 7. [TV na revelação](prints/na-sua-faixa/tv.png) · [Controle com a resposta selecionada](prints/na-sua-faixa/celular.png) · [Resultado no celular](prints/na-sua-faixa/celular-resultado.png)

## Arquivos principais

A branch `Blackmund/bobo-cruzar-linha` partiu de `origin/main` em `bf435a7`.

- `src/data/naSuaFaixaBank.ts`, `src/utils/naSuaFaixaEngine.ts` e `src/ai/naSuaFaixa.ts` implementam cartas, regras e bots.
- `src/components/host/ScreenNaSuaFaixa.tsx`, `src/components/controller/games/NaSuaFaixaController.tsx` e `src/components/faixa/FaixaScale.tsx` implementam a TV, o controle e a escala.
- `src/app/` e as telas de catálogo, setup, tutorial e controle registram o jogo, conduzem as fases e ligam o resultado ao placar individual comum.
- `src/utils/roomManager.ts` e `src/utils/concurrentSubmissions.ts` integram sincronização e reconexão.
- `src/tests/naSuaFaixa.test.ts`, `src/tests/botSimulation.test.ts` e `src/tests/matchSimulation.test.ts` cobrem regras, concorrência e simulações. `git show --stat HEAD` lista todos os arquivos do commit na branch.
