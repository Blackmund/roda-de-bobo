# Roda de Bobo — Party Games Retro OS

Jogos de auditório para a TV (host) e para os celulares (controle), inspirados no programa Roda de Bobo da CazéTV. Interface em estilo "Retro OS", com dois visuais de lobby (padrão e CazéTV).

## Jogos

| Jogo | Formato | Jogadores |
|---|---|---|
| Limite | individual, palpite numérico sem estourar, com cartas de poder | 2–8 |
| Duvido | equipes, leilão de quantos itens do tema cada uma cita | 2–8 |
| Proibido | duplas, explicar a palavra sem falar as 5 proibidas (juiz pode contestar a falta) | 2–8 |
| Nota | individual, deduzir a nota secreta do narrador | 2–8 |
| Tem ou Não Tem | o Top 5: equipes descobrem as respostas mais votadas | 2–8 |
| Perguntas e Verdades | duelo de cartas (2 jogam por vez; os demais assistem) | 2–6 |

### Regras da casa × regras do programa
No setup de cada jogo que existe no programa há o seletor **Modo de regras**. "Regras do programa" aplica rodadas, tempo e parâmetros fiéis à atração (ex.: Duvido com 9 temas e vitória em 5; Limite com 10 rodadas e sem bônus por cravar o número). "Regras da casa" mantém as adaptações mais flexíveis. Os presets ficam em `src/config/rulesets.ts`.

## Rodar localmente

Pré-requisito: Node.js 22 ou superior.

```bash
npm install
npm run dev
```

O servidor (`server.ts`, Express + Vite) sobe em `http://localhost:3000` e também atende a API de IA e o tempo real (WebSocket).

| Comando | O que faz |
|---|---|
| `npm run dev` / `npm start` | servidor local com Vite |
| `npm run build` | build de produção em `dist/` |
| `npm run build:api` | gera `api/index.mjs` (Vercel) a partir do `server.ts`; rode e faça commit sempre que mudar o `server.ts` |
| `npm run lint` | checagem de tipos (app e testes) |
| `npm test` | testes (`node:test` via `tsx`) |

## Variáveis de ambiente

| Variável | Para quê |
|---|---|
| `GEMINI_API_KEY` | geração de rodadas e temas por IA (opcional; sem ela o site usa os bancos prontos) |
| `VITE_API_URL` | endereço do servidor quando o front e a API ficam em hosts diferentes |
| `PORT` | porta do servidor (padrão 3000) |

## Dados e perguntas

- Bancos prontos por jogo em `src/utils/*GoldenDatabase.ts` (+ `src/data/extra/*.json`, carregados em segundo plano por `src/data/extraBanks.ts`).
- Banco do programa (172 itens, com vídeo e minuto de origem) em `src/data/showQuestions.json`.
- Itens marcados `aConferir` ainda precisam ser checados antes de serem tratados como fato.

## Desempenho e sincronização

- **Carregamento:** o chunk principal tem só o necessário para a primeira tela (~230 KB, ~74 KB com gzip). As telas da TV, os controles de cada jogo no celular, o gerador de rodadas e os bancos de perguntas (`src/app/roundLoader.ts`, `src/data/extraBanks.ts`) e o Supabase vêm sob demanda. Os bancos começam a baixar 4 s depois que a primeira tela carrega, só na TV.
- **Servidor local:** `server.ts` entrega `dist/` com brotli ou gzip (`src/server/staticCompression.ts`) e cache imutável em `/assets`.
- **Publicação por mudança:** quando só um cronômetro anda (`timerSeconds`, `callTimerRemaining`, `revealCountdown`), a TV publica um patch de poucos bytes (`TIMER_TICK`, `src/utils/timerTick.ts`). O patch exige a versão exata usada para calculá-lo. Se a versão divergir, o aparelho pede uma sincronização. Atualizações sem mudança de conteúdo são descartadas e os sinais de presença trafegam pelo WebSocket local e pelo MQTT.
- **Escrita na sala pela rede local:** a credencial do anfitrião fica no navegador e autoriza os estados completos e os patches de cronômetro. O controle comum cadastrado pode enviar mudanças do jogo em andamento e de seus próprios dados. O controle VIP mantém os comandos da sala e a prancheta compartilhada mantém o acesso ao Como Eu Pinto.
- **Crescimento do estado:** `src/utils/limitRoomGrowth.ts` guarda as 30 últimas partidas do histórico (só as 3 últimas com o registro rodada a rodada), 300 assinaturas de conteúdo usado e 120 perguntas do Perguntas e Verdades. Os contadores da sessão não mudam.
- **localStorage:** uma chave por sala (`sessionRoomStorage.ts`); as chaves globais antigas só são lidas como reserva.

## Deploy

- **Vercel:** publica o front e as rotas de IA em `api/index.mjs`. As salas usam MQTT porque a função da Vercel não mantém o estado de sala nem um WebSocket próprio. O app verifica a disponibilidade da API de salas uma vez por sessão e usa os bancos prontos quando a geração por IA está indisponível.
- **Servidor completo** (IA e tempo real): rode `server.ts` em um host Node (Cloud Run, Render, Fly) e aponte `VITE_API_URL` para ele.

## Testes e CI

`npm test` roda os testes em `src/tests/` e `src/utils/__tests__/`. O workflow `.github/workflows/ci.yml` roda tipos, testes e build a cada push e pull request.
