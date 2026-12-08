# Integração da Roda de Bobo

A branch `Blackmund/bobo-a4-integracao` partiu de `origin/main` em `4006184`. A conferência com o remoto confirmou a mesma base. Os pushes foram feitos somente para a branch de integração.

## Integração e revisão

| Parte | Referência | Resolução |
| --- | --- | --- |
| Regras, salas, servidor e testes | `f3ca2e2` | A branch incorporou esta parte primeiro, por avanço direto. |
| Visual | `85b2e0b`, merge `40f681b` | O merge automático manteve as duas séries de mudanças. |
| IAs | `c09c891`, merge `712e105` | O merge automático manteve os níveis, as correções dos bots e as regras da sala. |
| IA do Perguntas e Verdades | `603e07e`, merge final `ec2a59e` | O merge automático preservou as mudanças de tela e integrou a dedução de cartas, as perguntas e a declaração de verdade da IA. |

A revisão do Perguntas e Verdades reinicia o leilão pelo primeiro apostador quando a TV pula a vez. Ao tirar um jogador da rodada, o jogo limpa seu lance e escolhe um alvo diferente do novo jogador da vez. O celular de quem está fora da mesa mostra a tela de espera. A recarga de duas fichas se restringe às pessoas na mesa. A configuração permite escolher de dois a seis lugares.

A Nota guarda o valor sorteado no navegador da TV e o publica na revelação. O teste em duas abas confirmou que o segundo carregamento revela o mesmo valor. O carregador de rodadas impede que uma falha de download fique presa em uma promessa rejeitada. Em um teste no Chromium, a tentativa seguinte abriu o jogo.

No servidor local, estados completos e patches da TV exigem a credencial do anfitrião. O controle comum cadastrado tem acesso ao jogo ativo e aos seus próprios dados. O VIP mantém o controle da sala. O protocolo mantém a prancheta compartilhada. Essa proteção atua no servidor local. As ações de jogo ainda aceitam atualizações de estado do jogo ativo, e o transporte por broker público tem seu modelo de confiança próprio.

Foram traduzidos o status de conexão, a contagem on-line, os controles de entrada e a terminologia de fichas do PV. Saíram `perguntasEVerdadesLogic.ts` e o ramo de empate antigo do leilão. `showQuestions.ts` foi restaurado durante a integração porque ainda carrega o banco de perguntas do programa.

## Desempenho

O build carrega cada tela de jogo sob demanda. Supabase, gráficos e as peças do Com Terra ficam fora da carga inicial. O servidor local comprime os arquivos estáticos e invalida o HTML comprimido após um novo build. As publicações ignoram atualizações de conteúdo idêntico e o cronômetro envia um patch para uma base exata. A sala mantém as últimas 30 partidas, o registro rodada a rodada das três mais recentes, 300 assinaturas de conteúdo e as últimas 120 perguntas do PV.

| Medida | Antes | Depois |
| --- | ---: | ---: |
| Chunk principal, sem compressão | 1.077 kB | 231,66 kB |
| Chunk principal, gzip | 342 kB | 75,25 kB |
| Primeira pintura no celular, servidor local | 41,40 s | 5,75 s |
| Primeiro botão no celular, servidor local | 41,59 s | 5,88 s |
| Dados transferidos na medição do celular | 2.107 KiB | 440 KiB |
| TV envia via WebSocket | 15.575 B/s | 11.868 B/s |
| TV envia via HTTP | 14.858 B/s | 1.311 B/s |
| TV recebe via WebSocket | 42.742 B/s | 11.530 B/s |
| Celular recebe via WebSocket | 46.326 B/s | 14.592 B/s |
| Celular recebe via HTTP | 6.359 B/s | 932 B/s |
| Estado serializado depois de três partidas | 17.241 B | 18.877 B |

O teste móvel usou Chromium em 390 × 844, cache desativado, rede de 400 Kibit/s, latência de 400 ms, CPU com desaceleração de 4× e o caminho `/?join=ZZZZZZ`. A análise original registrou FCP de 12,7 s na Vercel. A comparação da tabela usa o servidor local nas duas medições.

O tráfego foi medido por CDP em Limite, Duvido e Proibido, com TV, dois celulares e duas IAs. As partidas variaram nos resultados e no número de rodadas. O estado final ficou 1.636 bytes maior nesta amostra. As duas salas registraram três partidas, com 22 assinaturas antes e 24 depois. Os limites de crescimento também foram verificados por teste automatizado.

## Verificação

- `npm run lint` passou com o typecheck da aplicação e dos testes. `npm test` passou com 460 testes. `npm run build` e `npm run build:api` passaram. O bundle `api/index.mjs` foi versionado com a última mudança do servidor em `0073f4f`.
- O `wstest2` com a TV autenticada confirmou os limites de tamanho e frequência, a rejeição do relógio adiantado, o limite de nome e as respostas HTTP esperadas. O ensaio complementar em LAN bloqueou gravações diretas sem credencial via REST e WebSocket. Com MQTT bloqueado, os dois celulares permaneceram conectados e o celular fechado passou a aparecer como ausente.
- O verificador visual usou o mesmo código de `verify-44px-and-all.mjs`, com a URL e o diretório de saída ajustados. Registrou zero falhas de 44 px e zero erros de página.
- No replay, o nome repetido recebeu a sugestão de sufixo, a Nota chegou à vitória compartilhada com quatro jogadores, e Pontinhos chegou ao fim com um celular fechado no meio e reconectado mais tarde. Mímica também retomou depois de F5.

### Replay de produção

Cada jogo do catálogo chegou à tela de vitória em pelo menos uma execução com TV, dois celulares e duas IAs. As partidas foram distribuídas entre salas e builds da integração. Onde Estou foi selecionado pela configuração de Quem Sou Eu e conferido à parte.

| Jogo | Tempo até o fim |
| --- | ---: |
| Limite | 181 s |
| Duvido | 66 s |
| Proibido | 28 s |
| Nota | 104 s |
| Tem ou Não Tem | 23 s |
| Perguntas e Verdades | 77 s |
| Mímica | 37 s |
| Quem Sou Eu | 30 s |
| Mega Resenha | 38 s |
| Repetente | 35 s |
| Respostas sem Perguntas | 36 s |
| GeoGuess | 94 s |
| Pontinhos | 86 s |
| Como Eu Pinto | 37 s |
| Com Terra, Plano do Diabo | 36 s |
| Adedanha, uma rodada | 103 s |
| Na Sua Faixa | 72 s |
| Onde Estou, modo de Quem Sou Eu | 48 s |

O Plano do Diabo completou três rodadas. A TV pulou seis turnos humanos durante o ensaio. O PV da mesa mista teve sete leilões, seis perguntas registradas e sete ações em cada celular. O PV só com IAs chegou ao fim em 148 s, depois de dez leilões e nove perguntas. A IA Difícil venceu as duas mesas com a declaração da verdade. Os dois ensaios do PV registraram zero erros de página.

## Prancha e preview

- [Prancha em PNG](board/painel.png) com 28 capturas da TV em 1920 × 1080 e 1280 × 720 e dos celulares em 390 × 844 e 360 × 640. Inclui início, entrada, sala, Limite, Duvido, Proibido, Perguntas e Verdades e Com Terra.
- A Vercel confirmou o preview. O endereço da branch requer sessão autenticada. No Orca, um celular em 390 × 844 entrou pelo código, enviou um palpite no Limite e a TV passou a mostrá-lo como recebido. [Preview da branch](https://roda-de-bobo-git-blackmund-bobo-a4-integracao-mandre3.vercel.app/) · [Implantação validada](https://vercel.com/mandre3/roda-de-bobo/4atQbnPT1cZTuwXyKgDoCGV3ckhd)

## Fora da cobertura

O ensaio com a Reserva Bärenpark chegou a 420 s e encerrou por limite de tempo do roteiro. A conclusão desse modo foi verificada pelas simulações automatizadas. O replay de navegador do Com Terra usou o Plano do Diabo. O teste no preview cobriu o fluxo de entrada e de partida do Limite. Para a Nota, recuperar uma nota secreta já sorteada depende do mesmo navegador.
