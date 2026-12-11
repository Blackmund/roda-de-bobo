/**
 * Core Game Engine Types & State Machine Models
 * "Roda de Bobo" Party Games Edition
 */

export type GameId =
  | 'limite'
  | 'duvido'
  | 'proibido'
  | 'nota'
  | 'tem-ou-nao-tem'
  | 'perguntas-e-verdades'
  | 'mimica'
  | 'quem-sou-eu'
  | 'mega-resenha'
  | 'repetente'
  | 'respostas-sem-perguntas'
  | 'estadios'
  | 'pontinhos'
  | 'como-eu-pinto'
  | 'onde-estou'
  | 'com-terra'
  | 'adedanha'
  | 'na-sua-faixa'
  | 'desembola';

export type TeamId = 'A' | 'B' | 'C' | 'D';

export type ScreenState = 
  | 'mode-select'
  | 'lobby'
  | 'game-setup'
  | 'rules'
  | 'playing'
  | 'round-summary'
  | 'game-over';

export type VisualTheme = 'neon' | 'clean' | 'cazetv' | 'original';

export type ConnectionMode = 'local' | 'host' | 'multi';

export type GameDifficulty = 'facil' | 'medio' | 'dificil' | 'impossivel';

export type LimitePowerCardType = 'ligacao' | 'troca' | 'x2' | 'menos1';

export interface PowerCardsState {
  ligacao: boolean; // 30s call
  troca: boolean;   // Swap guesses with another player
  x2: boolean;      // 2 points if win
  menos1: boolean;  // Worst guess loses 1 pt
}

export interface Player {
  id: string;
  name: string;
  avatar: string;
  color: string;
  team: TeamId;
  isVip: boolean;
  score: number;
  roundsPlayed?: number;
  roundsWon?: number;
  accuracy?: number;
  isFixedPlayer?: boolean;
  fixedPlayerId?: string;
  powerCards: PowerCardsState;
  assignedPowerCard?: LimitePowerCardType;
  powerCardUsed?: boolean;
  connected: boolean;
  lastActive: number;
  deviceClientId?: string;
  isMobile?: boolean;
  connectionType?: 'tv-local' | 'mobile' | 'master';
  isMasterControl?: boolean;
  lastPingAt?: number;
  lastBuzzAt?: number;
  /** Ilustracao do jogador para a tela de vitoria (opcional; sem ela a tela usa a marca com iniciais). */
  winnerSpriteUrl?: string;
  /** Entrou no meio de uma partida: espera a proxima rodada para jogar (o celular mostra o aviso). */
  waitingNextRound?: boolean;
}

export interface Team {
  id: TeamId;
  name: string;
  color?: string;
  score: number;
  members: string[]; // player ids
}

// 1. JOGO DO LIMITE
export type LimiteCategory =
  | 'Filmes'
  | 'Esportes'
  | 'Cultura Pop'
  | 'Geral'
  | 'Música'
  | 'História';

export interface LimiteRoundData {
  pergunta: string;
  valor_exato: number;
  unidade: string;
  curiosidade_explicacao: string;
  category?: LimiteCategory;
}

export interface LimiteGameState {
  phase: 'QUESTION' | 'SECRET_GUESS' | 'CALL_TIMEOUT' | 'REVEAL' | 'SCORING';
  playMode?: 'mesa' | 'digital';
  activePowerCard?: LimitePowerCardType | null;
  assignedPowerCards?: Record<string, LimitePowerCardType>;
  usedPowerCardsByPlayer?: Record<string, boolean>;
  roundData: LimiteRoundData;
  guesses: Record<string, number>; // playerId -> number
  submittedPlayers: string[];
  powerCardsPlayed: Record<string, LimitePowerCardType>;
  swapTarget?: { player1: string; player2: string };
  callTimerRemaining: number;
  timerActive: boolean;
  timerSeconds: number;
  revealedOrder: boolean;
  winners: string[];
  bustedPlayers: string[];
  closestDifference: number;
  pointsAwarded: Record<string, number>;
  revealCountdown?: number | null;
  /** Pontos de quem crava o número exato (regra da casa = 2; modo programa = 0). */
  exactBonus?: number;
}

// 2. JOGO DO DUVIDO
export interface DuvidoRoundData {
  id?: string;
  tema_macro?: string;
  categoria_secreta: string;
  total_itens_possiveis: number;
  dica_arbitro?: string;
  exemplos_validos: string[];
}

export interface DuvidoGameState {
  phase: 'BLINDFOLD' | 'SECRET_CATEGORY' | 'AUCTION' | 'EXECUTION' | 'RESULT';
  roundData: DuvidoRoundData;
  blindfoldedPlayers: { A: string; B: string; C?: string; D?: string };
  negotiators: { A: string; B: string; C?: string; D?: string };
  blindfoldConfirmed: { A: boolean; B: boolean; C?: boolean; D?: boolean };
  currentBid: number;
  currentBidTeam: TeamId | null;
  teamBids?: Partial<Record<TeamId, number>>;
  lastBidDelta?: number;
  activeTurnTeam: TeamId;
  activePlayerId?: string;
  timerSeconds: number;
  timerActive: boolean;
  validCount: number;
  acceptedItems?: (string | null)[];
  challengedTeam: TeamId | null;
  doubtingTeam?: TeamId;
  challengedPlayerId: string | null;
  resultWinnerTeam: TeamId | null;
  /** Crédito de uma versão que contabilizava o tema inteiro como um ponto. */
  creditedTeam?: TeamId | null;
  creditedPoints?: Record<TeamId, number>;
  resultReason: string;
}

// 3. JOGO DO PROIBIDO
export interface ProibidoCard {
  palavra_alvo: string;
  palavras_proibidas: string[];
}

export interface ProibidoGameState {
  phase: 'READY' | 'PLAYING' | 'SUMMARY';
  cards: ProibidoCard[];
  currentCardIndex: number;
  pendingQueue?: number[];
  speakerTeam: TeamId;
  speakerPlayerId: string;
  guesserPlayerId?: string;
  refereeTeam: TeamId;
  refereePlayerId?: string;
  timerSeconds: number;
  timerActive: boolean;
  roundScore: number;
  cardOutcomes: Array<'pending' | 'correct' | 'foul' | 'skipped'>;
  antiSpoilerMode: 'guesser-back-to-tv' | 'guesser-looking-tv';
  tvWordsHidden?: boolean;
  is2PlayerMode?: boolean;
  /** Ultima carta anulada por falta (permite contestar: o juiz devolve a carta). */
  lastFoulIndex?: number;
}

// NOV-01: JOGO DA MIMICA (duplas; o mimico faz 3 palavras em tempo limitado; o parceiro adivinha)
export interface MimicaGameState {
  phase: 'READY' | 'PLAYING' | 'SUMMARY';
  /** palavras da rodada (3 no programa) */
  words: string[];
  currentIndex: number;
  /** resultado de cada palavra */
  outcomes: Array<'pending' | 'correct' | 'skipped'>;
  mimeTeam: TeamId;
  mimePlayerId: string;
  guesserPlayerId?: string;
  timerSeconds: number;
  timerActive: boolean;
  /** pontos por palavra acertada nesta rodada (no programa: 1, 2 e 3 nas rodadas 1 a 3) */
  roundValue: number;
  roundScore: number;
  /** o mimico ve as palavras; esconde na TV quando o parceiro esta olhando */
  wordsHidden?: boolean;
}

// NOV-02: QUEM SOU EU (cada jogador tem uma identidade na testa: todos veem, menos ele)
export interface QuemSouEuEntry {
  playerId: string;
  identity: string;
  category: string;
  image?: string;
  status: 'searching' | 'found' | 'out';
  questions: number;
  wrongGuesses: number;
  /** 1 = primeiro a descobrir */
  foundOrder?: number;
}

export interface QuemSouEuGameState {
  phase: 'READY' | 'PLAYING' | 'SUMMARY';
  entries: QuemSouEuEntry[];
  turnPlayerId: string;
  /** perguntas de sim/nao que cada jogador pode fazer antes de ficar de fora */
  maxQuestions: number;
  pointsAwarded: Record<string, number>;
  /** na TV, as identidades so aparecem quando o diretor libera (quem esta jogando nao pode olhar) */
  identitiesVisible: boolean;
  /** ultimo evento, para a tela narrar o que aconteceu */
  lastEvent?: string;
}

// NOV-03: MEGA RESENHA (duplas; quem da as dicas ve a palavra, o parceiro vendado chuta; dica = UMA palavra)
export interface MegaResenhaClue {
  text: string;
  /** false = dica invalida (varias palavras, a propria palavra ou mesmo radical); nao conta */
  valid: boolean;
  reason?: string;
  /** o juiz aceitou mesmo assim */
  overruled?: boolean;
}

export interface MegaResenhaGameState {
  phase: 'READY' | 'PLAYING' | 'SUMMARY';
  words: string[];
  currentIndex: number;
  outcomes: Array<'pending' | 'correct' | 'skipped'>;
  /** dicas dadas em cada palavra */
  clues: MegaResenhaClue[][];
  team: TeamId;
  giverPlayerId: string;
  guesserPlayerId?: string;
  timerSeconds: number;
  timerActive: boolean;
  roundScore: number;
  wordsHidden?: boolean;
  lastEvent?: string;
}

// NOV-05: REPETENTE (duplas escrevem em segredo UMA palavra para o mesmo tema; combinou = ponto)
export interface RepetenteGroup {
  id: string;
  /** equipe da dupla; ausente no modo cooperativo (2 jogadores): os dois somam para as duas equipes */
  team?: TeamId;
  playerIds: string[];
}

export interface RepetenteGroupResult {
  groupId: string;
  matched: boolean;
  /** o juiz aceitou como combinada (palavras quase iguais) */
  overruled?: boolean;
  points: number;
}

export interface RepetenteGameState {
  phase: 'READY' | 'WRITING' | 'REVEAL';
  theme: string;
  category: string;
  groups: RepetenteGroup[];
  /** palavra de cada jogador (so aparece na TV depois da revelacao) */
  answers: Record<string, string>;
  timerSeconds: number;
  timerActive: boolean;
  /** juiz: dupla -> considerar combinada mesmo com palavras diferentes */
  overrides: Record<string, boolean>;
  result?: { groups: RepetenteGroupResult[]; pointsByTeam: Record<TeamId, number> };
}

export type AdedanhaStopRule = 'first' | 'host' | 'majority' | 'none';

// ADEDANHA (Stop): letra sorteada, cada um escreve no celular, STOP, validacao por voto
export interface AdedanhaState {
  phase: 'READY' | 'WRITING' | 'STOPPING' | 'VOTING' | 'SUMMARY';
  letter: string;
  categories: string[];
  /** quem joga a rodada (ordem fixa) */
  playerIds: string[];
  /** respostas de cada jogador, na ordem das categorias (so aparecem depois do STOP) */
  answers: Record<string, string[]>;
  submitted: Record<string, boolean>;
  /** 0 = sem limite */
  timerSeconds: number;
  /** horario (ms) em que o tempo acaba; null = sem limite ou ainda nao comecou */
  endsAt: number | null;
  stopBy: string | null;
  stopAt: number | null;
  /** categoria em validacao */
  voteIndex: number;
  /** "cat|jogador" -> votante -> vale? */
  votes: Record<string, Record<string, boolean>>;
  /** decisao do diretor, vence os votos */
  overrides: Record<string, boolean>;
  pointsAwarded?: Record<string, number>;
  stopRule?: AdedanhaStopRule;
  /** quando a letra foi sorteada (o giro na tela usa isso) */
  startedAt?: number;
  /** pedidos de STOP (regra da maioria) */
  stopVotes?: Record<string, boolean>;
}

// NOV-08: RESPOSTAS SEM PERGUNTAS (a pergunta e oculta; so se sabe quantas palavras tem)
export interface RespostasAttempt {
  playerId: string;
  /** posicao (0-based) da palavra revelada nesta tentativa */
  position: number;
  correct: boolean;
}

export interface RespostasSemPerguntasState {
  phase: 'READY' | 'PLAYING' | 'SUMMARY';
  category: string;
  /** a pergunta inteira, palavra por palavra (sem o "?") */
  words: string[];
  /** resposta esperada (so o diretor ve) */
  answer: string;
  revealed: boolean[];
  turnPlayerId: string;
  /** 'pick' = escolhe a palavra a revelar; 'guess' = chuta a resposta */
  step: 'pick' | 'guess';
  attempts: RespostasAttempt[];
  /** posicao revelada na etapa atual, aguardando o palpite */
  pendingPosition?: number;
  winnerPlayerId?: string;
  pointsAwarded: Record<string, number>;
  answerVisible: boolean;
}

// NOV-06: ESTADIOS (descubra o estadio; cada erro revela mais uma pista e tira 1 ponto: 5, 4, 3, 2, 1)
export interface EstadiosAttempt {
  playerId: string;
  correct: boolean;
}

/**
 * Jogo dos Pontinhos (antigo jogo de pistas do Estadios): descubra a resposta com dicas em etapas (5, 4, 3, 2, 1).
 * `cidade` e `pais` formam a linha de detalhe da resposta; `tema` diz de que assunto e a rodada.
 */
export interface EstadiosGameState {
  phase: 'READY' | 'PLAYING' | 'SUMMARY';
  /** tema da rodada (ex.: Animais, Estadios) */
  tema?: string;
  nome: string;
  cidade: string;
  pais: string;
  /** as 5 pistas, da mais vaga para a mais obvia */
  pistas: string[];
  /** foto opcional (caminho de imagem) */
  foto?: string;
  turnPlayerId: string;
  attempts: EstadiosAttempt[];
  winnerPlayerId?: string;
  pointsAwarded: Record<string, number>;
  answerVisible: boolean;
}

export type PontinhosGameState = EstadiosGameState;

// GEOGUESS: o mesmo lugar em imagens de satelite, do close mais dificil a cidade inteira (5, 4, 3, 2, 1 pontos)
/** Uma etapa: zoom do tile, quantos tiles cabem na largura e deslocamento em metros (leste, norte) a partir do ponto. */
export interface GeoEtapa {
  z: number;
  span: number;
  dx?: number;
  dy?: number;
}

export interface GeoGuessPalpite {
  text: string;
  /** etapa (0-based) em que o palpite foi enviado */
  stage: number;
  verdict?: 'right' | 'wrong';
  at: number;
}

export interface GeoGuessGameState {
  phase: 'READY' | 'PLAYING' | 'REVEAL';
  localId: string;
  nome: string;
  /** cidade, pais */
  lugar: string;
  /** o que se pergunta: o lugar, a cidade ou o pais */
  pergunta: 'local' | 'cidade' | 'pais';
  dica: string;
  lat: number;
  lon: number;
  etapas: GeoEtapa[];
  revelacao: GeoEtapa;
  stage: number;
  /** palpite atual de cada jogador (um por etapa; quem acertou fica com o palpite certo) */
  guesses: Record<string, GeoGuessPalpite>;
  /** etapa em que cada jogador acertou */
  solvedAt: Record<string, number>;
  /** palpites errados ja julgados, para o resumo */
  history: Array<{ playerId: string; text: string; stage: number; correct: boolean }>;
  pointsAwarded: Record<string, number>;
  /** a TV mostra o texto dos palpites (senao, so quem ja chutou) */
  showGuesses: boolean;
  answerVisible: boolean;
}

// NOV-07: COMO EU PINTO (duplas; um desenha a palavra, o parceiro adivinha; a dupla rival rouba as que faltarem)
export interface DrawStroke {
  /** pontos normalizados (0 a 1) em relacao a largura e a altura da area de desenho */
  points: Array<[number, number]>;
  color: string;
  /** espessura relativa a largura da area (ex.: 0.008) */
  width: number;
  /** opacidade do traco (0.15 a 1.0, padrao 1) */
  opacity?: number;
}

// COM TERRA (poliminos com furo vazado; 3 modos: arquiteto, diabo, fronteiras). Motor em utils/comTerraEngine.ts

// Com Terra - Arquiteto nas regras do Barenpark
export type BPIcon = 'pit' | 'wheel' | 'cement' | 'excavator' | 'crew';
/** recompensa pendente: um icone coberto ou a Area Verde de quem passou a vez */
export type BPRewardKind = 'wheel' | 'cement' | 'excavator' | 'crew' | 'pass';
export type BPTileType =
  | 'toilet' | 'playground' | 'food' | 'river'
  | 'h-polar' | 'h-gobi' | 'h-koala' | 'h-panda'
  | 'e-polar' | 'e-gobi' | 'e-koala' | 'e-panda'
  | 'e-arara' | 'e-mico' | 'e-tamandua' | 'e-lobo'
  | 'e-boto' | 'e-tucano' | 'e-preguica' | 'e-jabuti';
export interface BPTile {
  uid: string;
  type: BPTileType;
  pts: number;
}
export interface BPArea {
  id: string;
  /** posicao na grade de areas (7 x 4); a Entrada fica em (3, 3) */
  ax: number;
  ay: number;
  icons: Array<BPIcon | null>;
  entrance?: boolean;
  /** valor da estatua que foi para o fosso (area completa) */
  statue?: number;
}
export interface BPPark {
  areas: BPArea[];
  /** casas ocupadas: "x,y" -> peca */
  cells: Record<string, { uid: string; type: BPTileType; pts: number }>;
  /** estoque pessoal (pecas ainda nao colocadas) */
  supply: BPTile[];
  statues: number[];
}
export interface BPState {
  turnIdx: number;
  order: string[];
  parks: Record<string, BPPark>;
  /** Areas Verdes que sobram no estoque geral, por tipo */
  greens: Record<string, number>;
  /** pilhas de Casas e de Cercados (o ultimo do array e o topo) */
  houses: Record<string, number[]>;
  enclosures: Record<string, number[]>;
  /** duas pilhas de areas de parque (ids; o ultimo e o topo) */
  areaPiles: [string[], string[]];
  areaDefs: Record<string, string>;
  /** estatuas restantes, da maior para a menor */
  statues: number[];
  pending: Array<{ playerId: string; kind: BPRewardKind }>;
  endTriggeredBy: string | null;
  /** depois do gatilho do fim: quantas vezes ainda faltam */
  turnsLeft: number | null;
  /** passes seguidos; uma volta inteira so de passes encerra a partida */
  passStreak?: number;
  finished: boolean;
  log: Array<{ id: number; playerId: string; text: string }>;
}

export type CTMode = 'arquiteto' | 'diabo' | 'fronteiras';
/** visual das pecas da Reserva: clean (chapado, padrao) ou classic (tabuleiro ilustrado) */
export type CTSkin = 'clean' | 'classic' | 'cartoon';
export type CTPendingKind = 'tree' | 'tok';

export interface CTPiece {
  uid: string;
  /** 0 = vazio, 1 = bloco solido, 2 = bloco com furo vazado */
  shape: number[][];
  /** numero da peca (1 a 7): quantos blocos ela tem; define pontos e ordem de iniciativa */
  size: number;
  pts: number;
  /** Plano do Diabo: Peca do Diabo (1 bloco neutro, vale -1, vai em qualquer casa livre) */
  devil?: boolean;
}

export interface CTCell {
  /** terreno: 0 = fora do mapa, 1 = terra, 2 = agua */
  t: 0 | 1 | 2;
  /** zona (Fronteiras): id do jogador dono da base ou 'ilha' */
  z?: string;
  tree?: boolean;
  /** ficha de bueiro: +1, +2 ou -1 */
  tok?: number;
  /** icone de acao: cobrir com bloco solido da a acao */
  act?: CTPendingKind;
  /** Arquiteto (Barenpark): icone impresso na area, entrada, estatua no fosso e pontos da peca */
  bpi?: BPIcon;
  entrance?: boolean;
  statue?: number;
  tilePts?: number;
  tileType?: BPTileType;
  /** peca que cobre a casa: dono, tipo do bloco (1 solido, 2 furo, 3 ponte) e id da peca */
  o?: string;
  k?: 1 | 2 | 3;
  p?: string;
}

export interface CTBoard {
  id: string;
  w: number;
  h: number;
  /** dono do tabuleiro (Arquiteto) ou null quando e de todos */
  owner: string | null;
  cells: CTCell[];
}

export interface ComTerraState {
  mode: CTMode;
  /** TURN = turnos em rodizio (todos os modos); PICK/SABOTAGE/PLACE = fases do Plano do Diabo antigo (nao usadas mais) */
  phase: 'TURN' | 'PICK' | 'SABOTAGE' | 'PLACE' | 'SUMMARY';
  round: number;
  totalRounds: number;
  order: string[];
  queue: string[];
  turnIdx: number;
  shop: CTPiece[];
  bag: CTPiece[];
  bagNo: number;
  shopSize: number;
  /** peca comprada e ainda nao colocada, por jogador */
  hand: Record<string, CTPiece>;
  pickSeq: Record<string, number>;
  sabotaged: string[];
  pending: Array<{ playerId: string; kind: CTPendingKind }>;
  boards: CTBoard[];
  pointsAwarded: Record<string, number>;
  log: Array<{ id: number; playerId: string; text: string; delta: number }>;
  seq: number;
  seed: number;
  /** Arquiteto nas regras do Barenpark */
  bp?: BPState;
  /** visual das pecas (escolhido na configuracao) */
  skin?: CTSkin;
  /** Plano do Diabo: diabinhos (sabotagens) que cada um ainda tem */
  devils?: Record<string, number>;
  /** Plano do Diabo: variantes ligadas na configuracao */
  variants?: CTVariants;
  /** Plano do Diabo: contratos publicos e quem ja cumpriu (1o e 2o) */
  contracts?: Array<{ id: string; done: string[] }>;
  /** Plano do Diabo: maior quadrado ja fechado por jogador */
  bestSq?: Record<string, number>;
  /** Plano do Diabo: maior territorio no fim e quem levou o bonus */
  territory?: Record<string, number>;
  territoryWinners?: string[];
}

export interface CTVariants {
  /** Mare Alta: a agua avanca no fim de cada rodada */
  mare?: boolean;
  /** Contratos do Diabo: 3 objetivos publicos */
  contratos?: boolean;
}

export type PintoPlayMode = 'pad' | 'tv';

export interface ComoEuPintoState {
  /** STEAL = acabou o tempo e a dupla rival tenta as palavras que faltam */
  phase: 'READY' | 'PLAYING' | 'STEAL' | 'SUMMARY';
  /** No modo local: 'pad' (1 celular como prancheta, estilo Gartic TV) ou 'tv' (so pela TV) */
  inputMode?: PintoPlayMode;
  /** Quando true na TV (modo 'tv'), pede para todos fecharem os olhos antes de mostrar a palavra */
  tvRevealGate?: boolean;
  /** Quando true na prancheta unica ('pad'), pede para passar o celular antes de mostrar a palavra */
  padPassGate?: boolean;
  /** Indica se a prancheta unica conectou a sala */
  padConnected?: boolean;
  /** Traco em andamento enviado ao vivo antes de soltar o dedo */
  liveStroke?: DrawStroke | null;
  words: string[];
  currentIndex: number;
  /** 'correct' = a dupla que desenha acertou; 'stolen' = a dupla rival roubou */
  outcomes: Array<'pending' | 'correct' | 'stolen'>;
  drawTeam: TeamId;
  /** equipe rival (a que rouba); ausente no modo cooperativo (2 jogadores) */
  rivalTeam?: TeamId;
  drawerPlayerId: string;
  guesserPlayerId?: string;
  timerSeconds: number;
  timerActive: boolean;
  /** desenho da palavra atual */
  strokes: DrawStroke[];
  /** pilha de refazer do desenho atual */
  redoStrokes?: DrawStroke[];
  /** desenhos ja feitos, um por palavra (para o resumo) */
  drawings: DrawStroke[][];
  wordHidden?: boolean;
}

// 4. JOGO DA NOTA
export interface NotaRoundData {
  pergunta: string;
  eixo_principal_futebol_ou_tema1?: string;
  eixo_secundario_cultura_pop_ou_tema2?: string;
}

export type NotaPhase =
  | 'STEP_1_DRAW'
  | 'STEP_2_CLUE_1'
  | 'STEP_3_CLUE_2'
  | 'STEP_4_REVEAL'
  | 'DRAW'
  | 'CLUES'
  | 'VOTING'
  | 'REVEAL';

export interface NotaGameState {
  phase: NotaPhase;
  drawSubState?: 'BLINDFOLD_WARNING' | 'SPINNING' | 'MEMORIZED_READY';
  revealSubState?: 'SPINNING' | 'REVEALED_LOCKED' | 'SCORING' | 'REVEALED';
  roundData: NotaRoundData;
  speakerPlayerId: string;
  /**
   * Nota secreta (scaleMin a scaleMax). So vai no estado publico depois da revelacao; antes disso fica so na TV
   * que sorteou (utils/notaSecret.ts, ligada a `secretId`).
   */
  secretScore?: number;
  /** id da nota sorteada nesta rodada (para achar o numero guardado na TV) */
  secretId?: string;
  scaleMin?: number; // default 1
  scaleMax: number; // default 10 (can be 5, 10, 15, 20, or custom)
  allowCloseVote?: boolean;
  selectedCorrectPlayerIds?: string[]; // toggled winners in Step 4
  votes: Record<string, number>;
  pointsAwarded: Record<string, number>;
  correctVoters: string[];
}

// 5. TEM OU NÃO TEM
export interface TemItem {
  texto: string;
  sinonimos_aceitos: string[];
  votos: number;
  revealed: boolean;
  revealedByTeam?: TeamId;
}

export interface TemOuNaoTemRoundData {
  pergunta: string;
  respostas: Array<{
    texto: string;
    sinonimos_aceitos: string[];
    votos: number;
  }>;
}

export interface TemOuNaoTemGameState {
  phase: 'FACEOFF' | 'GUESSING' | 'ROUND_END';
  roundData: TemOuNaoTemRoundData;
  items: TemItem[];
  activeTeam: TeamId;
  activePlayerId?: string;
  turnStepIndex?: number;
  maxStrikes: number; // default 2 (can be 1, 2, 3, 4)
  strikes: { A: number; B: number; C?: number; D?: number };
  eliminatedTeams: TeamId[];
  freeDomainTeam: TeamId | null;
  roundScore: { A: number; B: number; C?: number; D?: number };
  lastGuessFeedback?: {
    text: string;
    hit: boolean;
    itemIndex?: number;
    team: TeamId;
  };
}

// 6. PERGUNTAS E VERDADES (O Jogo do Diabo — Questions and Truth)
export type PVDeckMode = 'assisted' | 'physical';
export type PVDeckStyle = 'compacto' | 'padrao' | 'holografico';
export type PVPhase = 'DECK_SETUP' | 'TOKEN_AUCTION' | 'PLAYER_ACTION' | 'TRUTH_DECLARATION' | 'VICTORY' | 'FINISHED';

export interface PVQuestionLogEntry {
  id: string;
  roundNumber: number;
  askerPlayerId: string;
  askerName: string;
  targetPlayerId: string;
  targetName: string;
  questionNumber: number;
  formattedQuestion: string;
  answerSummary: string;
  timestamp: number;
}

export interface PerguntasEVerdadesGameState {
  phase: PVPhase;
  deckMode: PVDeckMode;
  deckStyle?: PVDeckStyle;
  auctionRound: number;
  activeTurnPlayerId: string | null;
  targetOpponentId: string | null;
  auctionWinnerId: string | null;
  auctionWinningBid: number;
  auctionTieMessage: string | null;
  tokens: Record<string, number>;
  tokenAlertLight: Record<string, boolean>;
  currentBids: Record<string, number>;
  bidSubmitted: Record<string, boolean>;
  playerHands: Record<
    string,
    Array<{
      id: string;
      value: number;
      suit: 'spades' | 'hearts' | 'clubs' | 'diamonds';
      label: string;
    }>
  >;
  handReady: Record<string, boolean>;
  revealedCards: Record<string, boolean[]>;
  selectedQuestionNumber: number | null;
  selectedPositionsQ1: [number, number, number];
  selectedValueQ7: number;
  selectedSuitQ8: 'spades' | 'hearts' | 'clubs' | 'diamonds';
  questionHistory: PVQuestionLogEntry[];
  truthGuessValues: number[];
  savedTruthSlotsByTarget?: Record<
    string,
    Array<{
      id: string;
      value: number;
      suit: 'spades' | 'hearts' | 'clubs' | 'diamonds';
      label: string;
    } | null>
  >;
  lastTruthAttemptMessage?: string | null;
  tokenTimerConfig: number;
  turnTimerConfig: number;
  timerSeconds: number;
  timerActive: boolean;
  winnerPlayerId: string | null;
  winReason: string | null;
  setupPlayerIndex?: number;
  bettingPlayerIndex?: number;
  matchRoundNumber?: number;
  totalMatchRounds?: number;
  roundWinsByPlayer?: Record<string, number>;
  roundWinBannerMessage?: string | null;
  auctionRevealPending?: boolean;
  auctionOutcomeType?: 'WIN' | 'NO_BIDS' | null;
}

export interface GameCustomConfig {
  desembola?: import('./desembola').DesembolaConfig;
  // Conjunto de regras da sala: 'show' (fiel ao programa, estilo CazéTV: PADRÃO) ou 'home' (casa)
  ruleset?: 'home' | 'show';
  // DAD-05: origem do conteudo das perguntas: 'auto' (mistura banco + IA, padrao), 'bank' (so banco pronto) ou 'ai' (so IA)
  contentSource?: 'auto' | 'bank' | 'ai';
  // Adedanha: categorias da partida e letras que nao saem
  adedanhaCategories?: string[];
  // GeoGuess: tags de tema escolhidas (regiao e categoria; vazio = tudo)
  geoTags?: string[];
  // Jogo dos Pontinhos: temas escolhidos (vazio = todos)
  pontinhosTemas?: string[];
  adedanhaExcludedLetters?: string[];
  /** quem pode pedir STOP: o primeiro que completar, so o diretor, a maioria ou ninguem (so o tempo) */
  adedanhaStopRule?: AdedanhaStopRule;
  // Tem ou Não Tem
  temItemsCount: number; // default 5 (range 3..10)
  temMaxStrikes: number; // default 2 (range 1..4)
  // Jogo do Proibido
  proibidoCardsCount: number; // default 5 (range 3..10)
  proibidoForbiddenCount: number; // default 5 (range 3..7)
  // Jogo da Nota
  notaScaleMin?: number; // default 1
  notaScaleMax: number; // default 10 (5, 10, 15, 20)
  notaAllowCloseVote: boolean; // default false
  // Jogo do Duvido
  duvidoStartingBid: number; // default 1 (1, 2, 3, 5)
  duvidoExamplesCount: number; // default 12 (8, 12, 16, 20)
  // Jogo do Limite
  limiteEnablePowerCards: boolean; // default true
  limiteCallTimeoutSeconds: number; // default 30 (15, 30, 45, 60)
  limiteExactBonus: number; // default 2 (1, 2, 3)
  // Com Terra
  ctMode?: CTMode; // default 'arquiteto'
  ctSkin?: CTSkin; // default 'clean'
  ctVariants?: CTVariants; // Plano do Diabo: variantes
  // Perguntas e Verdades (O Jogo do Diabo)
  pvDeckMode: PVDeckMode; // 'assisted' (default) | 'physical'
  pvDeckStyle?: PVDeckStyle; // 'padrao' (CazéTV Ilustrado) | 'compacto' | 'holografico'
  pvTokenTimerSeconds: number; // 30 (default), 60, or 0 (unlimited)
  pvTurnTimerSeconds: number; // 180 (3m), 300 (5m default), 600 (10m), or 0 (unlimited)
  pvMaxPlayers: number; // 2 to 6 players (default 2)
  pvHybridDigitalTokens?: boolean; // default true
  pvHybridDigitalCards?: boolean; // default true
  pvHybridAutoAnswers?: boolean; // default true
  // AI Random Sub-Theme Expansion
  autoRandomSubtheme: boolean; // default true
  difficulty?: GameDifficulty; // default 'dificil'
  connectionMode?: ConnectionMode; // default 'local'
  teamCount?: 2 | 3 | 4; // default 2 (allows 2, 3, or 4 teams in team games)
  startingPlayerId?: string | null;
}

export const DEFAULT_GAME_CUSTOM_CONFIG: GameCustomConfig = {
  ruleset: 'show',
  contentSource: 'auto',
  temItemsCount: 5,
  temMaxStrikes: 2,
  proibidoCardsCount: 5,
  proibidoForbiddenCount: 5,
  notaScaleMin: 1,
  notaScaleMax: 10,
  notaAllowCloseVote: false,
  duvidoStartingBid: 1,
  duvidoExamplesCount: 12,
  limiteEnablePowerCards: true,
  limiteCallTimeoutSeconds: 30,
  limiteExactBonus: 2,
  pvDeckMode: 'assisted',
  pvDeckStyle: 'padrao',
  pvTokenTimerSeconds: 30,
  pvTurnTimerSeconds: 300,
  pvMaxPlayers: 2,
  pvHybridDigitalTokens: true,
  pvHybridDigitalCards: true,
  pvHybridAutoAnswers: true,
  autoRandomSubtheme: true,
  difficulty: 'dificil',
  connectionMode: 'local',
  teamCount: 2
};

// Session Historical Stats across games
export interface PlayerScoreSnapshot {
  id: string;
  name: string;
  avatar: string;
  team: TeamId;
  score: number;
  roundsPlayed?: number;
  roundsWon?: number;
  accuracy?: number;
}

export interface MatchMVPSnapshot {
  playerId: string;
  name: string;
  avatar: string;
  team: TeamId;
  score: number;
  roundsPlayed?: number;
  roundsWon?: number;
  accuracy?: number;
  isFixedPlayer?: boolean;
  fixedPlayerId?: string;
}

export interface RoundActivityEvent {
  id: string;
  roundNumber: number;
  gameId: GameId;
  gameName: string;
  winnerTeam: TeamId | 'EMPATE';
  pointsA: number;
  pointsB: number;
  cumulativeScoreA: number;
  cumulativeScoreB: number;
  headline: string;
  subheadline: string;
  topPlayerName?: string;
  timestamp: number;
}

export interface TiebreakState {
  /** 1, 2 ou 3: qual rodada extra de desempate e esta */
  round: number;
  /** 'player' nos jogos individuais, 'team' nos de equipe */
  mode: 'player' | 'team';
  /** ids dos jogadores (mode player) ou das equipes (mode team) empatados */
  contenders: string[];
  /** primeira rodada (roundNumber da sala) deste desempate */
  startRound: number;
  /** quantas rodadas da sala este desempate usa (uma por equipe nos jogos de vez por equipe) */
  rounds: number;
}

export interface GameHistoryEntry {
  id: string;
  gameId: GameId;
  gameName: string;
  timestamp: number;
  winnerTeam: TeamId | 'EMPATE';
  scoreA: number;
  scoreB: number;
  scoreC?: number;
  scoreD?: number;
  roundsPlayed: number;
  theme: string;
  playerScores?: PlayerScoreSnapshot[];
  mvp?: MatchMVPSnapshot;
  roundLog?: RoundActivityEvent[];
  /** 'individual' nos jogos em que cada um joga por si (o vencedor e um jogador, nao a equipe) */
  scoring?: 'individual' | 'team';
  /** quem venceu (jogadores); no empate final, todos os empatados dividem a vitoria */
  winnerPlayerIds?: string[];
  /** equipes que venceram (mais de uma quando a vitoria foi dividida) */
  winnerTeams?: TeamId[];
  /** a partida terminou empatada mesmo depois das rodadas de desempate */
  sharedVictory?: boolean;
  /** rodadas de desempate jogadas */
  tiebreakRounds?: number;
}

export interface SessionStats {
  totalMatches: number;
  victoriesA: number;
  victoriesB: number;
  victoriesC?: number;
  victoriesD?: number;
  totalPointsA: number;
  totalPointsB: number;
  totalPointsC?: number;
  totalPointsD?: number;
  history: GameHistoryEntry[];
}

// Main Global Room State
export interface GameRoom {
  roomId: string;
  sessionKey?: string;
  hostId: string;
  /** Rodada de Desembola que um celular estava vendo quando mandou sair do jogo. */
  leftDesembola?: string;
  connectionMode?: ConnectionMode;
  /** Ultima fala de um jogador IA (balao na TV): o que ele "disse" na jogada. */
  botSay?: { playerId: string; text: string; at: number };
  visualTheme?: VisualTheme;
  difficulty?: GameDifficulty;
  startingPlayerId?: string | null;
  teamCount?: 2 | 3 | 4;
  screen: ScreenState;
  activeGame: GameId | null;
  theme: string;
  activeSubtheme?: string;
  roundNumber: number;
  maxRounds: number;
  timerConfig: number;
  customConfig?: GameCustomConfig;
  usedRoundSignatures?: string[];
  /** DAD-05: de onde veio o conteudo da rodada atual (IA do Gemini ou banco pronto). */
  roundSource?: 'ai' | 'curated';
  /** UX-04: ultimo tema usado em cada jogo; ao voltar a um jogo o tema dele volta (e nao o do jogo anterior). */
  themeByGame?: Partial<Record<GameId, string>>;
  players: Player[];
  teams: {
    A: Team;
    B: Team;
    C?: Team;
    D?: Team;
  };
  sessionStats: SessionStats;
  roundLog?: RoundActivityEvent[];
  /** Numeros proprios do jogo somados na partida (utils/matchExtras.ts), para a tela de vitoria. */
  matchExtras?: Record<string, Record<string, number>>;
  /** Rodadas escolhidas no inicio da partida (antes de morte subita), para a revanche. */
  baseMaxRounds?: number;
  /** Desempate em andamento (app/tiebreak.ts): so os empatados disputam as rodadas extras. */
  tiebreak?: TiebreakState | null;
  limite?: LimiteGameState;
  duvido?: DuvidoGameState;
  duvidoThemesWon?: Record<TeamId, number>;
  proibido?: ProibidoGameState;
  mimica?: MimicaGameState;
  quemSouEu?: QuemSouEuGameState;
  megaResenha?: MegaResenhaGameState;
  repetente?: RepetenteGameState;
  respostasSemPerguntas?: RespostasSemPerguntasState;
  /** legado: estado do antigo Estadios por pistas (hoje Jogo dos Pontinhos) */
  estadios?: EstadiosGameState;
  pontinhos?: PontinhosGameState;
  geoguess?: GeoGuessGameState;
  comoEuPinto?: ComoEuPintoState;
  comTerra?: ComTerraState;
  adedanha?: AdedanhaState;
  naSuaFaixa?: import('../utils/naSuaFaixaEngine').FaixaState;
  desembola?: import('./desembola').DesembolaState;
  nota?: NotaGameState;
  temOuNaoTem?: TemOuNaoTemGameState;
  perguntasEVerdades?: PerguntasEVerdadesGameState;
  lastBuzzEvent?: {
    playerId: string;
    playerName: string;
    avatar: string;
    timestamp: number;
  } | null;
  lastPingEvent?: {
    targetPlayerId: string;
    targetClientId?: string;
    timestamp: number;
  } | null;
  lastUpdated: number;
}


