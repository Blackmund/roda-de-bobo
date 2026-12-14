import express from 'express';
import { createServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type, ThinkingLevel, HarmCategory, HarmBlockThreshold } from '@google/genai';
import {
  claimOrRegisterPlayerInRoom,
  cleanPlayerName,
  triggerBuzzReadyInRoom
} from './src/utils/partyNetworkEngine.ts';
import { validPlayerAvatar } from './src/utils/retroAvatars.ts';
import { DEFAULT_AVATAR } from './src/utils/avatarCatalog.ts';
import {
  AI_CACHE_TTL_MS,
  AI_LIGHT_RATE_LIMIT_PER_MIN,
  AI_RATE_LIMIT_PER_MIN,
  HTTP_JSON_LIMIT,
  TokenBucket,
  TtlCache,
  WS_MAX_PAYLOAD_BYTES,
  WindowRateLimiter,
  checkIncomingState,
  isValidRoomCodeFormat,
  stableStringify
} from './src/server/serverGuards.ts';
import { DEFAULT_GAME_CUSTOM_CONFIG, type GameId, type GameRoom } from './src/types/game.ts';
import {
  AI_HEALTH_TTL_MS,
  aiStatusPayload,
  blockMsFor,
  classifyGeminiError,
  healthFromError,
  isTerminalForModel,
  type AiHealthState
} from './src/utils/geminiErrors.ts';
import { pickThemes } from './src/utils/themeBank.ts';
import {
  selectFewShotLimiteExamples,
  buildLimitePrompt,
  type LimiteQuestion
} from './src/utils/limiteGoldenDatabase.ts';
import {
  selectFewShotDuvidoExamples,
  buildDuvidoPrompt,
  type DuvidoCategory
} from './src/utils/duvidoGoldenDatabase.ts';
import {
  selectFewShotProibidoExamples,
  buildProibidoPrompt,
  type ProibidoGoldenCard
} from './src/utils/proibidoGoldenDatabase.ts';
import {
  selectFewShotNotaExamples,
  buildNotaPrompt,
  type NotaPromptItem
} from './src/utils/notaGoldenDatabase.ts';
import {
  selectFewShotTemOuNaoTemExamples,
  buildTemOuNaoTemPrompt,
  type TemOuNaoTemQuestion
} from './src/utils/temOuNaoTemGoldenDatabase.ts';
import { isRelated } from './src/utils/similarText.ts';
import { applyTimerTickToState } from './src/utils/timerTick.ts';
import { staticCompression } from './src/server/staticCompression.ts';
import { findMomentImages } from './src/utils/momentImages.ts';
interface ServerSubAngleDefinition {
  id: number;
  label: string;
  semanticDomain: string;
  instruction: string;
}

// Configuração Permissiva de Segurança da API Gemini para Temas Adultos (+18, Gore/Terror, Humor Ácido, Sexo)
const PERMISSIVE_SAFETY_SETTINGS = [
  {
    category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
    threshold: HarmBlockThreshold.BLOCK_NONE
  },
  {
    category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
    threshold: HarmBlockThreshold.BLOCK_NONE
  },
  {
    category: HarmCategory.HARM_CATEGORY_HARASSMENT,
    threshold: HarmBlockThreshold.BLOCK_NONE
  },
  {
    category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,
    threshold: HarmBlockThreshold.BLOCK_NONE
  },
  {
    category: HarmCategory.HARM_CATEGORY_CIVIC_INTEGRITY,
    threshold: HarmBlockThreshold.BLOCK_NONE
  }
];

const SEMANTIC_SUB_ANGLES: ServerSubAngleDefinition[] = [
  {
    id: 1,
    label: 'Ângulo 1: Personagens, Figuras Históricas, Ídolos ou Profissionais',
    semanticDomain: 'DOMÍNIO HUMANO & BIOGRÁFICO (Pessoas, Ídolos, Profissionais, Vilões e Lendas)',
    instruction:
      'Foque exclusivamente em PESSOAS, personagens famosos, figuras históricas, ídolos, criadores, atletas, artistas ou profissionais marcantes dentro deste tema. PROIBIDO focar em objetos ou conceitos genéricos.'
  },
  {
    id: 2,
    label: 'Ângulo 2: Objetos Físicos, Ferramentas, Comidas ou Equipamentos',
    semanticDomain: 'DOMÍNIO MATERIAL & ARTEFATOS (Objetos Físicos, Comidas, Bebidas, Ferramentas e Equipamentos)',
    instruction:
      'Foque exclusivamente em OBJETOS FÍSICOS concretos, ferramentas, comidas, bebidas, instrumentos, roupas, acessórios ou equipamentos palpáveis ligados a este tema.'
  },
  {
    id: 3,
    label: 'Ângulo 3: Lugares Específicos, Construções, Países ou Cenários',
    semanticDomain: 'DOMÍNIO GEOGRÁFICO & ESPACIAL (Lugares, Arenas, Cidades, Construções e Cenários)',
    instruction:
      'Foque exclusivamente em LUGARES ESPECÍFICOS, cidades, países, arenas, ambientes, construções famosas, hábitats ou cenários icônicos deste universo.'
  },
  {
    id: 4,
    label: 'Ângulo 4: Eventos Marcantes, Recordes Bizarros, Gafes ou Bastidores',
    semanticDomain: 'DOMÍNIO HISTÓRICO & CURIOSIDADES EXTREMAS (Recordes, Gafes, Bastidores e Eventos)',
    instruction:
      'Foque exclusivamente em EVENTOS MARCANTES, recordes extremos, curiosidades surpreendentes de bastidores, histórias engraçadas, gafes famosas ou momentos históricos desse tema.'
  },
  {
    id: 5,
    label: 'Ângulo 5: Conceitos Específicos, Gírias, Regras, Manias ou Fenômenos',
    semanticDomain: 'DOMÍNIO CULTURAL & COMPORTAMENTAL (Gírias, Regras, Rituais, Manias e Fenômenos)',
    instruction:
      'Foque exclusivamente em GÍRIAS, expressões populares, regras específicas, manias, rituais, comportamentos ou fenômenos curiosos típicos desse tema.'
  },
  {
    id: 6,
    label: 'Ângulo 6: Nostalgia (Anos 80/90/2000) vs. Atualidade',
    semanticDomain: 'DOMÍNIO TEMPORAL & GERACIONAL (Nostalgia Anos 80/90/2000 vs. Tendências Atuais)',
    instruction:
      'Foque no contraste entre CLÁSSICOS NOSTÁLGICOS (anos 80, 90, 2000, infância) e tendências ultra-atuais dentro deste tema.'
  }
];

const FEW_SHOT_STYLE_GUIDE = {
  limite: [
    {
      pergunta: "Quantos episódios teve a série 'A Grande Família' somando todas as temporadas?",
      valor_exato: 485,
      unidade: 'episódios',
      curiosidade_explicacao: 'A Grande Família teve 14 temporadas e 485 episódios exibidos na TV Globo.'
    },
    {
      pergunta: 'Quantos metros de comprimento teve o maior sanduíche do mundo registrado no Guinness?',
      valor_exato: 735,
      unidade: 'metros',
      curiosidade_explicacao: 'O recorde mundial de maior sanduíche contava com 735 metros de comprimento.'
    }
  ],
  duvido: [
    'Clubes que disputam a atual temporada da Premier League',
    'Países do mundo que começam com a letra B',
    'Filmes dirigidos por Quentin Tarantino'
  ],
  proibido: [
    {
      palavra_alvo: 'ZICO',
      palavras_proibidas: ['FLAMENGO', 'GALINHO', 'MARACANÃ', 'FUTEBOL', '1981']
    },
    {
      palavra_alvo: 'ABACAXI',
      palavras_proibidas: ['FRUTA', 'COROA', 'ESPINHO', 'AMARELO', 'BOB ESPONJA']
    },
    {
      palavra_alvo: 'POLO AQUÁTICO',
      palavras_proibidas: ['ÁGUA', 'NATAÇÃO', 'PISCINA', 'BOLA', 'GOL']
    }
  ],
  nota: [
    'Qual estádio de futebol brasileiro?',
    'Qual comida vendida em estádio?',
    'Qual lugar para levar alguém no primeiro encontro (date)?',
    'Qual animal predador da natureza?'
  ],
  temOuNaoTem: [
    {
      pergunta: 'Diga um jogador que você lembra imediatamente quando o assunto é cobrança de pênalti',
      respostas: [
        { texto: 'Cristiano Ronaldo', votos: 70 },
        { texto: 'Henrique Dourado', votos: 10 },
        { texto: 'Neymar Jr.', votos: 10 },
        { texto: 'Gabigol', votos: 6 },
        { texto: 'Fábio Santos', votos: 4 }
      ]
    }
  ]
} as const;

function buildSessionMemoryPromptBlock(
  snapshot: any,
  currentTheme: string,
  activeSubAngle: ServerSubAngleDefinition,
  extraExcludedTerms: string[] = []
): string {
  const normCurrentTheme = String(currentTheme || '').trim().toLowerCase();
  const previousOtherThemes = (Array.isArray(snapshot?.usedThemes) ? snapshot.usedThemes : []).filter(
    (t: string) => String(t || '').trim().toLowerCase() !== normCurrentTheme
  );
  const themeKey = normCurrentTheme || 'default';
  const rejectedAngleIdsForTheme = (
    Array.isArray(snapshot?.usedSubAngleIdsByTheme?.[themeKey])
      ? snapshot.usedSubAngleIdsByTheme[themeKey]
      : []
  ).filter((id: number) => id !== activeSubAngle.id);
  const rejectedAngleLabels = SEMANTIC_SUB_ANGLES.filter((a) =>
    rejectedAngleIdsForTheme.includes(a.id)
  ).map((a) => a.label);

  const combinedKeywords = Array.from(
    new Set([
      ...(Array.isArray(snapshot?.usedTargetsAndKeywords) ? snapshot.usedTargetsAndKeywords : []),
      ...extraExcludedTerms
    ])
  ).slice(-90);

  const recentQuestions = (Array.isArray(snapshot?.usedQuestions) ? snapshot.usedQuestions : []).slice(-35);

  const embeddedSnapshot = {
    roundCounter: Number(snapshot?.roundCounter) || 0,
    activeTheme: currentTheme,
    rejectedPreviousThemes: previousOtherThemes.slice(-15),
    rejectedPreviousSubAngles: Array.from(
      new Set([
        ...(Array.isArray(snapshot?.usedSubAngles) ? snapshot.usedSubAngles.slice(-12) : []),
        ...rejectedAngleLabels
      ])
    ),
    mandatoryActiveSubAngle: {
      id: activeSubAngle.id,
      label: activeSubAngle.label,
      semanticDomain: activeSubAngle.semanticDomain || activeSubAngle.label
    },
    blockedKeywordsAndTargets: combinedKeywords,
    blockedQuestions: recentQuestions
  };

  return `
MEMÓRIA DE BLOQUEIO SEMÂNTICO (PROIBIÇÃO ABSOLUTA) & SNAPSHOT EXPLÍCITO DO SESSION_MEMORY:
\`\`\`json
${JSON.stringify(embeddedSnapshot, null, 2)}
\`\`\`

DIRETRIZES INVIOLÁVEIS DE BLOQUEIO SEMÂNTICO E PIVÔ DE DOMÍNIO (SESSION_MEMORY):
1. REJEIÇÃO DE TEMAS ANTERIORES: Ignore e rejeite 100% qualquer resquício dos temas anteriores (${JSON.stringify(embeddedSnapshot.rejectedPreviousThemes)}). O universo atual é EXCLUSIVAMENTE "${currentTheme}".
2. REJEIÇÃO ESTRITA DE SUB-ÂNGULOS ANTERIORES: Os sub-ângulos ${JSON.stringify(embeddedSnapshot.rejectedPreviousSubAngles)} JÁ FORAM USADOS e estão BLOQUEADOS nesta rodada.
3. PIVÔ OBRIGATÓRIO DE DOMÍNIO SEMÂNTICO: Faça um pivô radical para o domínio semântico atual -> [${activeSubAngle.semanticDomain || activeSubAngle.label}] (${activeSubAngle.label}: ${activeSubAngle.instruction}). Escolha um campo lexical, época, categoria de objetos/pessoas/lugares TOTALMENTE INDEPENDENTE e SEM RELAÇÃO SEMÂNTICA com as rodadas passadas.
4. PROIBIÇÃO ABSOLUTA DE TERMOS E PERGUNTAS USADAS: É ESTRITAMENTE PROIBIDO repetir, parafrasear ou usar derivados de qualquer item em \`blockedKeywordsAndTargets\` ou \`blockedQuestions\`.`;
}

function buildSemanticBlockInstruction(
  usedHistory: string[],
  snapshot?: any,
  currentTheme: string = 'Geral',
  activeSubAngle: ServerSubAngleDefinition = SEMANTIC_SUB_ANGLES[0]
): string {
  const effectiveSnapshot = snapshot || {
    usedThemes: [],
    usedSubAngles: [],
    usedSubAngleIdsByTheme: {},
    usedTargetsAndKeywords: usedHistory,
    usedQuestions: [],
    roundCounter: 0
  };
  return buildSessionMemoryPromptBlock(
    effectiveSnapshot,
    currentTheme,
    activeSubAngle,
    usedHistory
  );
}

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Vercel: o app vira uma funcao (api/index.mjs) so com as rotas de IA; sem porta, sem Vite, sem salas em memoria.
const IS_SERVERLESS = Boolean(process.env.VERCEL);

const app = express();
const server = createServer(app);
// Mensagem WS acima de 512 KB fecha a conexao (codigo 1009) em vez de ser guardada e retransmitida a sala toda.
const wss = new WebSocketServer({ noServer: true, maxPayload: WS_MAX_PAYLOAD_BYTES });

// Route WebSocket upgrades: /ws to app wss, safely handle socket errors
server.on('upgrade', (req, socket, head) => {
  socket.on('error', () => {
    // Ignore socket errors during handshake/pre-warming
  });
  try {
    const url = new URL(req.url || '', `http://${req.headers.host || 'localhost'}`);
    if (url.pathname === '/ws') {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    } else if (process.env.DISABLE_HMR === 'true') {
      socket.destroy();
    }
  } catch {
    socket.destroy();
  }
});

// O estado da sala (histórico, decks, assinaturas de rodadas) pode ultrapassar o limite padrão de 100kb
// do express.json(). 1 MB cobre com folga uma sala grande (~100 KB) sem aceitar corpos gigantes.
app.use(express.json({ limit: HTTP_JSON_LIMIT }));

// Na Vercel (funcao sem estado) nao existem salas em memoria: as rotas de sala respondem 404 em JSON.
app.use('/api/rooms', (_req, res, next) => {
  if (!IS_SERVERLESS) return next();
  res.status(404).json({ success: false, error: 'rooms_unavailable', message: 'Salas nao ficam neste servidor.' });
});

// In-Memory Room Store
interface RoomStateStore {
  [roomId: string]: any;
}

const rooms: RoomStateStore = {};
const roomHostKeys = new Map<string, string>();
const roomControllerKeys = new Map<string, Map<string, string>>();

function validWriteKey(key: unknown): key is string {
  return typeof key === 'string' && /^[a-f0-9]{48}$/.test(key);
}

function canPublishRoom(roomId: string, key: unknown): key is string {
  const hostKey = roomHostKeys.get(roomId);
  return validWriteKey(key) && (!hostKey || hostKey === key);
}

function bindControllerKey(roomId: string, clientId: string, key: string) {
  const controllers = roomControllerKeys.get(roomId) ?? new Map<string, string>();
  controllers.set(clientId, key);
  roomControllerKeys.set(roomId, controllers);
}

function validateRoomAvatars(room: GameRoom) {
  if (!Array.isArray(room.players)) return room;
  return {
    ...room,
    players: room.players.map((player) =>
      player && typeof player === 'object' && player.avatar !== ''
        ? { ...player, avatar: validPlayerAvatar(player.avatar) ?? DEFAULT_AVATAR }
        : player
    )
  };
}

const controllerGameFields: Partial<Record<GameId, keyof GameRoom>> = {
  limite: 'limite', duvido: 'duvido', proibido: 'proibido', 'tem-ou-nao-tem': 'temOuNaoTem',
  'perguntas-e-verdades': 'perguntasEVerdades', mimica: 'mimica', 'quem-sou-eu': 'quemSouEu',
  'onde-estou': 'quemSouEu', 'mega-resenha': 'megaResenha', repetente: 'repetente',
  'respostas-sem-perguntas': 'respostasSemPerguntas', estadios: 'geoguess', pontinhos: 'pontinhos',
  'com-terra': 'comTerra', 'na-sua-faixa': 'naSuaFaixa', adedanha: 'adedanha', 'como-eu-pinto': 'comoEuPinto'
};

function controllerUpdate(roomId: string, current: GameRoom, incoming: GameRoom, clientId: unknown, key: unknown, isPad: boolean) {
  const actor = typeof clientId === 'string' && validWriteKey(key) && roomControllerKeys.get(roomId)?.get(clientId) === key
    ? current.players?.find((player) => player.deviceClientId === clientId || player.id === clientId)
    : undefined;
  if (actor && actor.isVip) return { ...incoming, hostId: current.hostId };

  const field = current.activeGame && controllerGameFields[current.activeGame];
  const playing = current.screen === 'playing' && incoming.screen === 'playing' &&
    current.roundNumber === incoming.roundNumber && current.activeGame === incoming.activeGame;
  if (!actor && !(isPad && playing && field === 'comoEuPinto')) return null;

  const next = { ...current };
  if (playing && field && !actor?.waitingNextRound && incoming[field] && current[field]) {
    Object.assign(next, { [field]: incoming[field] });
  }
  if (actor && Array.isArray(incoming.players)) {
    const proposed = incoming.players.find((player) => player.id === actor.id);
    if (proposed) {
      next.players = current.players.map((player) => player.id === actor.id ? {
        ...player,
        avatar: validPlayerAvatar(proposed.avatar) ?? player.avatar,
        ...(current.screen !== 'playing' && ['A', 'B', 'C', 'D'].includes(proposed.team) ? { team: proposed.team } : {}),
        ...(playing && field === 'limite' ? { powerCards: proposed.powerCards, powerCardUsed: proposed.powerCardUsed } : {})
      } : player);
    }
  }
  return next;
}
// WebSocket connections per room
const roomClients = new Map<string, Set<WebSocket>>();
// SSE connections per room (for environments without WS upgrade)
const roomSSEClients = new Map<string, Set<express.Response>>();

// Evita vazamento de memória: salas sem clientes conectados e sem atividade há muito tempo são descartadas.
const ROOM_IDLE_TTL_MS = 6 * 60 * 60 * 1000; // 6 horas
const ROOM_SWEEP_INTERVAL_MS = 10 * 60 * 1000; // 10 minutos
setInterval(() => {
  const now = Date.now();
  for (const id of Object.keys(rooms)) {
    const hasClients =
      (roomClients.get(id)?.size || 0) > 0 || (roomSSEClients.get(id)?.size || 0) > 0;
    const lastActivity = Number(rooms[id]?.lastUpdated) || 0;
    if (!hasClients && now - lastActivity > ROOM_IDLE_TTL_MS) {
      delete rooms[id];
      roomHostKeys.delete(id);
      roomControllerKeys.delete(id);
    }
  }
}, ROOM_SWEEP_INTERVAL_MS).unref();

// Serve SVG favicon directly for favicon.ico and favicon.svg requests
app.get(['/favicon.ico', '/favicon.svg'], (_req, res) => {
  res.sendFile(path.resolve(__dirname, 'public', 'favicon.svg'), {
    headers: { 'Content-Type': 'image/svg+xml' }
  });
});

let activeServerPort = Number(process.env.PORT && process.env.PORT !== '8080' ? process.env.PORT : 3000);

function getLocalNetworkInfo(port: number = activeServerPort) {
  const interfaces = os.networkInterfaces();
  const candidates: Array<{ ip: string; name: string; score: number }> = [];

  for (const [ifName, addrs] of Object.entries(interfaces)) {
    if (!addrs) continue;
    const lowerName = ifName.toLowerCase();
    for (const addr of addrs) {
      const family = String(addr.family);
      if ((family !== 'IPv4' && family !== '4') || addr.internal) continue;
      const ip = addr.address;
      if (!ip || ip.startsWith('127.') || ip.startsWith('169.254.')) continue;

      let score = 0;
      if (ip.startsWith('192.168.')) score += 40;
      else if (ip.startsWith('10.')) score += 30;
      else if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(ip)) score += 10;

      if (/(wi-?fi|wlan|wireless|ethernet|eth|en\d|lan)/i.test(lowerName)) {
        score += 50;
      }
      if (/(wsl|docker|vethernet|virtual|vbox|vmware|hyper-v|vpn|tailscale|ZeroTier|hamachi)/i.test(lowerName)) {
        score -= 100;
      }

      candidates.push({ ip, name: ifName, score });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  const allIps = Array.from(new Set(candidates.map((c) => c.ip)));
  const lanIp = allIps[0] || null;

  return {
    lanIp,
    port,
    lanOrigin: lanIp ? `http://${lanIp}:${port}` : null,
    allIps
  };
}

app.get('/api/network-info', (_req, res) => {
  res.json(getLocalNetworkInfo(activeServerPort));
});

function ensureServerRoom(roomId: string) {
  const code = roomId.toUpperCase();
  if (!rooms[code]) {
    rooms[code] = {
      roomId: code,
      hostId: 'host_server',
      teamCount: 2,
      screen: 'mode-select',
      connectionMode: 'host',
      activeGame: null,
      theme: 'Animais e Vida Selvagem',
      activeSubtheme: '',
      usedRoundSignatures: [],
      customConfig: { ...DEFAULT_GAME_CUSTOM_CONFIG },
      roundNumber: 1,
      maxRounds: 5,
      timerConfig: 60,
      players: [],
      teams: {
        A: { id: 'A', name: 'Dupla Alfa', score: 0, members: [] },
        B: { id: 'B', name: 'Dupla Bravo', score: 0, members: [] },
        C: { id: 'C', name: 'Dupla Charlie', score: 0, members: [] },
        D: { id: 'D', name: 'Dupla Delta', score: 0, members: [] }
      },
      sessionStats: {
        totalMatches: 0,
        victoriesA: 0,
        victoriesB: 0,
        victoriesC: 0,
        victoriesD: 0,
        totalPointsA: 0,
        totalPointsB: 0,
        totalPointsC: 0,
        totalPointsD: 0,
        history: []
      },
      roundLog: [],
      lastUpdated: Date.now()
    };
  }
  return rooms[code];
}

function getRoomOnlineCount(roomId: string) {
  const wsCount = roomClients.get(roomId)?.size || 0;
  const sseCount = roomSSEClients.get(roomId)?.size || 0;
  return Math.max(1, wsCount + sseCount);
}

function broadcastRoomPresence(roomId: string) {
  const onlineCount = getRoomOnlineCount(roomId);
  const msg = JSON.stringify({
    type: 'ROOM_PRESENCE',
    roomId,
    onlineCount,
    timestamp: Date.now()
  });

  const clients = roomClients.get(roomId);
  if (clients) {
    clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(msg);
      }
    });
  }

  const sseClients = roomSSEClients.get(roomId);
  if (sseClients) {
    const sseMsg = `data: ${msg}\n\n`;
    sseClients.forEach((res) => {
      try {
        res.write(sseMsg);
      } catch {
        // ignore
      }
    });
  }
}

const lastPresenceBroadcast = new Map<string, number>();

wss.on('connection', (ws, req) => {
  const url = new URL(req.url || '', `http://${req.headers.host}`);
  const roomId = url.searchParams.get('roomId')?.toUpperCase() || 'DEFAULT';

  if (!roomClients.has(roomId)) {
    roomClients.set(roomId, new Set());
  }
  roomClients.get(roomId)!.add(ws);

  // Send current room state if exists
  if (rooms[roomId]) {
    ws.send(JSON.stringify({ type: 'ROOM_SYNC', state: rooms[roomId] }));
  }
  broadcastRoomPresence(roomId);

  // Limite por conexao: rajada de 60 mensagens, 20 por segundo depois. Quem insiste muito acima disso e desligado.
  const bucket = new TokenBucket(60, 20);
  let dropped = 0;

  ws.on('message', (message) => {
    if (!bucket.take()) {
      dropped += 1;
      if (dropped > 300) ws.close(1008, 'rate limit');
      return;
    }
    try {
      const data = JSON.parse(message.toString());
      if (data.roomId && String(data.roomId).toUpperCase() !== roomId) return;
      if ((data.type === 'UPDATE_STATE' || data.type === 'CONTROLLER_UPDATE') && data.state && typeof data.state === 'object' && !Array.isArray(data.state)) {
        const targetRoomId = roomId;
        const existingRoom = rooms[targetRoomId];
        const hostWrite = data.type === 'UPDATE_STATE';
        const incoming = hostWrite
          ? (canPublishRoom(roomId, data.writeKey) ? data.state : null)
          : (existingRoom ? controllerUpdate(roomId, existingRoom, data.state, data.clientId, data.writeKey, data.isPad === true) : null);
        if (!incoming) return;
        const check = checkIncomingState(data.state?.lastUpdated, existingRoom?.lastUpdated);
        if (!check.ok && check.reason === 'future') {
          ws.send(JSON.stringify({ type: 'STATE_REJECTED', reason: 'future_timestamp', serverTime: Date.now() }));
        }
        if (check.ok) {
          // Preserve existing players if an uninitialized client sends 0 players
          if (hostWrite) roomHostKeys.set(roomId, data.writeKey);
          const mergedState = { ...incoming, roomId, lastUpdated: data.state.lastUpdated, serverUpdatedAt: Date.now() };
          if (
            existingRoom &&
            Array.isArray(existingRoom.players) &&
            existingRoom.players.length > 0 &&
            (!Array.isArray(mergedState.players) || mergedState.players.length === 0) &&
            mergedState.hostId !== existingRoom.hostId
          ) {
            mergedState.players = existingRoom.players;
          }
          const state = validateRoomAvatars(mergedState);
          rooms[targetRoomId] = state;
          broadcastToRoom(targetRoomId, { type: 'ROOM_SYNC', state }, ws);
        }
      } else if (data.type === 'TIMER_TICK' && data.roomId && Array.isArray(data.patch) && data.patch.length <= 20) {
        if (!roomHostKeys.has(roomId) || !canPublishRoom(roomId, data.writeKey)) return;
        // so um cronometro andou: aplica o patch na sala guardada e repassa (poucos bytes em vez da sala inteira)
        const targetRoomId = String(data.roomId).toUpperCase();
        const existingRoom = rooms[targetRoomId];
        const lastUpdated = Number(data.lastUpdated);
        const check = checkIncomingState(lastUpdated, existingRoom?.lastUpdated);
        if (existingRoom && check.ok) {
          const res = applyTimerTickToState(existingRoom, { baseTs: Number(data.baseTs) || 0, lastUpdated, patch: data.patch });
          // so repassa o que o servidor conseguiu aplicar (patch validado: caminhos existentes e campos de cronometro)
          if (res.kind === 'applied') {
            rooms[targetRoomId] = { ...res.state, serverUpdatedAt: Date.now() };
            broadcastToRoom(
              targetRoomId,
              { type: 'TIMER_TICK', roomId: targetRoomId, baseTs: data.baseTs, lastUpdated, patch: data.patch },
              ws
            );
          } else if (res.kind === 'needs-sync') {
            ws.send(JSON.stringify({ type: 'REQUEST_HOST_STATE' }));
          }
        }
      } else if (data.type === 'REQUEST_STATE' && rooms[roomId]) {
        ws.send(JSON.stringify({ type: 'ROOM_SYNC', state: rooms[roomId] }));
      } else if (data.type === 'DISPATCH_ACTION' && data.roomId) {
        const targetRoomId = String(data.roomId).toUpperCase();
        const action = data.action;
        if (action?.type === 'PLAYER_JOIN_REQUEST' && cleanPlayerName(String(action.playerName || ''))) {
          const registeredKey = roomControllerKeys.get(roomId)?.get(action.clientId);
          if (registeredKey && registeredKey !== data.writeKey) return;
          // O primeiro pedido pode chegar antes do estado inicial da TV. Um estado
          // provisório com data mais nova impediria o anfitrião de publicar a sala.
          const baseRoom = rooms[targetRoomId];
          if (!baseRoom || baseRoom.hostId === 'host_server') return;
          const { nextRoom, claimedPlayer } = claimOrRegisterPlayerInRoom(baseRoom, {
            clientId: action.clientId || `cli_${Date.now()}`,
            playerName: cleanPlayerName(String(action.playerName)),
            avatar: action.avatar,
            color: action.color,
            role: action.role === 'master' ? 'master' : 'player',
            roomCode: targetRoomId,
            fixedPlayerId: action.fixedPlayerId
          });
          if (claimedPlayer && typeof action.clientId === 'string' && validWriteKey(data.writeKey)) {
            bindControllerKey(roomId, action.clientId, data.writeKey);
          }
          nextRoom.lastUpdated = Math.max(Date.now(), (baseRoom.lastUpdated || 0) + 1);
          rooms[targetRoomId] = nextRoom;
          broadcastToRoom(targetRoomId, { type: 'ROOM_SYNC', state: nextRoom });
        } else if (action?.type === 'PLAYER_ACTION' && action.actionType === 'BUZZ_READY' && action.playerId) {
          const baseRoom = ensureServerRoom(targetRoomId);
          const nextRoom = triggerBuzzReadyInRoom(baseRoom, action.playerId);
          nextRoom.lastUpdated = Math.max(Date.now(), (baseRoom.lastUpdated || 0) + 1);
          rooms[targetRoomId] = nextRoom;
          broadcastToRoom(targetRoomId, { type: 'ROOM_SYNC', state: nextRoom });
        }
        broadcastToRoom(targetRoomId, { type: 'ACTION', action: data.action });
      } else if (data.type === 'PING_PRESENCE') {
        // No maximo um aviso de presenca por sala por segundo (antes, 2000 pings = 2000 broadcasts).
        const now = Date.now();
        if (now - (lastPresenceBroadcast.get(roomId) || 0) >= 1000) {
          lastPresenceBroadcast.set(roomId, now);
          broadcastRoomPresence(roomId);
        }
      }
    } catch (e) {
      console.error('Error handling WS message:', e);
    }
  });

  ws.on('error', () => {
    // Ignore client socket errors
  });

  ws.on('close', () => {
    const clients = roomClients.get(roomId);
    if (clients) {
      clients.delete(ws);
      if (clients.size === 0) {
        roomClients.delete(roomId);
        lastPresenceBroadcast.delete(roomId);
      } else {
        broadcastRoomPresence(roomId);
      }
    }
  });
});

function broadcastToRoom(roomId: string, payload: any, senderWs?: WebSocket) {
  // Send to WebSockets
  const clients = roomClients.get(roomId);
  if (clients) {
    const msg = JSON.stringify(payload);
    clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN && client !== senderWs) {
        client.send(msg);
      }
    });
  }

  // Send to SSE clients
  const sseClients = roomSSEClients.get(roomId);
  if (sseClients) {
    const sseMsg = `data: ${JSON.stringify(payload)}\n\n`;
    sseClients.forEach((res) => {
      try {
        res.write(sseMsg);
      } catch {
        // ignore
      }
    });
  }
}

// Server-Sent Events (SSE) fallback endpoint for environments where WS upgrade is proxied/blocked
app.get('/api/rooms/:roomId/events', (req, res) => {
  const roomId = req.params.roomId.toUpperCase();
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  if (!roomSSEClients.has(roomId)) {
    roomSSEClients.set(roomId, new Set());
  }
  roomSSEClients.get(roomId)!.add(res);

  // Send initial room state if present
  const initialData = {
    type: 'ROOM_SYNC',
    state: rooms[roomId] || null,
    onlineCount: getRoomOnlineCount(roomId)
  };
  res.write(`data: ${JSON.stringify(initialData)}\n\n`);
  broadcastRoomPresence(roomId);

  const keepAlive = setInterval(() => {
    try {
      res.write(': keepalive\n\n');
    } catch {
      clearInterval(keepAlive);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(keepAlive);
    const sseSet = roomSSEClients.get(roomId);
    if (sseSet) {
      sseSet.delete(res);
      if (sseSet.size === 0) {
        roomSSEClients.delete(roomId);
      }
    }
    broadcastRoomPresence(roomId);
  });
});

// REST fallback endpoints
app.get('/api/rooms/:roomId', (req, res) => {
  const roomId = req.params.roomId.toUpperCase();
  const state = rooms[roomId] || null;
  const onlineCount = getRoomOnlineCount(roomId);

  // Polling condicional: se o cliente já possui a versão mais recente (?since=<lastUpdated>),
  // evita reenviar o estado inteiro da sala a cada 1,5s por dispositivo.
  const since = Number(req.query.since);
  if (state && Number.isFinite(since) && since > 0 && (Number(state.lastUpdated) || 0) <= since) {
    res.json({ state: null, unchanged: true, onlineCount });
    return;
  }

  res.json({ state, onlineCount });
});

app.post('/api/rooms/:roomId/state', (req, res) => {
  const roomId = req.params.roomId.toUpperCase();
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    res.status(400).json({ success: false, error: 'Estado da sala inválido' });
    return;
  }
  const existingRoom = rooms[roomId];
  const key = req.get('X-Room-Write-Key');
  if (!canPublishRoom(roomId, key)) {
    res.status(403).json({ success: false, error: 'room_write_forbidden' });
    return;
  }
  const check = checkIncomingState(req.body?.lastUpdated, existingRoom?.lastUpdated);
  if (!check.ok && check.reason === 'future') {
    res.status(409).json({ success: false, error: 'future_timestamp', serverTime: Date.now(), state: rooms[roomId] || null });
    return;
  }
  if (check.ok) {
    roomHostKeys.set(roomId, key);
    const mergedState = { ...req.body, roomId, serverUpdatedAt: Date.now() };
    if (
      existingRoom &&
      Array.isArray(existingRoom.players) &&
      existingRoom.players.length > 0 &&
      (!Array.isArray(mergedState.players) || mergedState.players.length === 0) &&
      mergedState.hostId !== existingRoom.hostId
    ) {
      mergedState.players = existingRoom.players;
    }
    const state = validateRoomAvatars(mergedState);
    rooms[roomId] = state;
    broadcastToRoom(roomId, { type: 'ROOM_SYNC', state });
  }
  res.json({ success: true, state: rooms[roomId] });
});

// Atomic endpoint for mobile controllers joining a room over LAN or Cloud Server
app.post('/api/rooms/:roomId/join', (req, res) => {
  const roomId = req.params.roomId.toUpperCase();
  const { clientId, playerName, avatar, color, fixedPlayerId } = req.body || {};
  const key = req.get('X-Room-Write-Key');
  const registeredKey = roomControllerKeys.get(roomId)?.get(clientId);
  if (registeredKey && registeredKey !== key) {
    res.status(403).json({ success: false, error: 'room_write_forbidden' });
    return;
  }
  const cleanName = typeof playerName === 'string' ? cleanPlayerName(playerName) : '';
  if (!cleanName) {
    res.status(400).json({ success: false, error: 'Nome do jogador é obrigatório' });
    return;
  }
  const baseRoom = rooms[roomId];
  if (!baseRoom || baseRoom.hostId === 'host_server') {
    res.status(404).json({ success: false, error: 'A sala ainda não está disponível' });
    return;
  }
  const { nextRoom, claimedPlayer } = claimOrRegisterPlayerInRoom(baseRoom, {
    clientId: String(clientId || `cli_${Date.now()}`),
    playerName: cleanName,
    avatar: validPlayerAvatar(avatar),
    color: color ? String(color) : undefined,
    role: 'player',
    roomCode: roomId,
    fixedPlayerId: fixedPlayerId ? String(fixedPlayerId) : undefined
  });
  if (claimedPlayer && typeof clientId === 'string' && validWriteKey(key)) bindControllerKey(roomId, clientId, key);
  nextRoom.lastUpdated = Math.max(Date.now(), (baseRoom.lastUpdated || 0) + 1);
  rooms[roomId] = nextRoom;
  broadcastToRoom(roomId, { type: 'ROOM_SYNC', state: nextRoom });
  res.json({ success: true, state: nextRoom, player: claimedPlayer });
});

// Atomic endpoint for mobile controller actions (e.g. BUZZ_READY)
app.post('/api/rooms/:roomId/action', (req, res) => {
  const roomId = req.params.roomId.toUpperCase();
  const { actionType, playerId } = req.body || {};
  const baseRoom = ensureServerRoom(roomId);
  if (actionType === 'BUZZ_READY' && playerId) {
    const nextRoom = triggerBuzzReadyInRoom(baseRoom, String(playerId));
    nextRoom.lastUpdated = Math.max(Date.now(), (baseRoom.lastUpdated || 0) + 1);
    rooms[roomId] = nextRoom;
    broadcastToRoom(roomId, { type: 'ROOM_SYNC', state: nextRoom });
  }
  res.json({ success: true, state: rooms[roomId] });
});

function getTemTotalRespondents(targetCount: number): number {
  const count = Math.min(10, Math.max(3, Math.round(targetCount || 5)));
  if (count <= 5) return 100;
  return 100 + (count - 5) * 20;
}

function stripPerguntamosPrefix(question: string): string {
  const cleaned = (question || '')
    .replace(/^perguntamos\s+a\s+\d+\s+pessoas\s*:\s*/i, '')
    .trim();
  if (!cleaned) return '';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

// Helper to normalize Tem ou Não Tem votes so they strictly sum to totalRespondents in descending order
function normalizeVotesToTotal(
  items: Array<{ texto: string; sinonimos_aceitos: string[]; votos: number }>,
  targetCount: number
) {
  const totalTarget = getTemTotalRespondents(targetCount);
  const sliced = items.slice(0, targetCount);
  if (sliced.length === 0) return [];
  // Sort descending by initial votes
  sliced.sort((a, b) => (b.votos || 1) - (a.votos || 1));
  const rawTotal = sliced.reduce((acc, it) => acc + Math.max(1, it.votos || 1), 0);
  let remaining = totalTarget;
  const normalized = sliced.map((it, idx) => {
    if (idx === sliced.length - 1) {
      return { ...it, votos: Math.max(1, remaining) };
    }
    const minNeededForRest = sliced.length - 1 - idx;
    const rawShare = Math.round((Math.max(1, it.votos || 1) / rawTotal) * totalTarget);
    const clamped = Math.max(1, Math.min(remaining - minNeededForRest, rawShare));
    remaining -= clamped;
    return { ...it, votos: clamped };
  });
  normalized.sort((a, b) => b.votos - a.votos);
  return normalized;
}

function sanitizeCleanGameText(rawText: string, gameId?: string): string {
  let text = String(rawText || '').trim();
  if (!text) return '';

  // Remove wrapping quotes ("...", '...', “...”)
  text = text.replace(/^["'“”«»]+|["'“”«»]+$/g, '').trim();

  // Remove fake template prefixes like "No universo de X (Y):" or "Sobre X:"
  text = text
    .replace(/^no\s+universo\s+de\s+[^:]+:\s*/i, '')
    .replace(/^sobre\s+[^:]+:\s*/i, '')
    .replace(/\([^)]*:\s*[^)]*\)\s*:?\s*/g, '')
    .trim();

  // Remove wrapping quotes again if they were inside
  text = text.replace(/^["'“”«»]+|["'“”«»]+$/g, '').trim();

  if (gameId === 'nota') {
    // Strip any trailing rule explanations mentioning "nota"
    text = text
      .replace(
        /\s*(?:cujo\s+\w+\s+)?(?:que\s+represente|que\s+mere[cç]a|que\s+resume|correspondente\s+[aà]|de\s+acordo\s+com|com\s+essa|que\s+vale|representa(?:\s+exatamente)?(?:\s+o\s+n[ií]vel\s+d[ae])?)\s+(?:exatamente\s+)?(?:o\s+n[ií]vel\s+da\s+)?(?:a\s+)?(?:sua\s+|essa\s+)?nota(?:\s+que\s+voc[eê]\s+tirou)?(?:\s*\(?de\s*\d+\s*a\s*\d+\)?)?\??$/i,
        ''
      )
      .replace(/\s*:?\s*o\s+que\s+merece\s+exatamente\s+a\s+nota\s+que\s+voc[eê]\s+tirou\??$/i, '')
      .trim();

    if (/^cite\s+um(?:a)?\s+/i.test(text)) {
      text = text.replace(/^cite\s+um(?:a)?\s+/i, 'Qual ');
      if (!text.endsWith('?')) text += '?';
    }
  }

  text = text.replace(/^["'“”«»]+|["'“”«»]+$/g, '').trim();
  if (!text) return '';
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// Cache models that hit quota/errors with TTL so subsequent requests don't waste time waiting on them
const unavailableModels = new Map<string, number>();

// Saude real da IA (402/403 nao ficam mais escondidos atras de um "Conectada" fixo).
let aiHealth: { state: AiHealthState; at: number } = { state: 'unknown', at: 0 };
function setAiHealth(state: AiHealthState) {
  if (aiHealth.state !== state) {
    console.warn(`[IA] estado: ${aiHealth.state} -> ${state}`);
  }
  aiHealth = { state, at: Date.now() };
}

// Helper to execute a single Gemini SDK call with a strict 5-second timeout and exponential backoff
async function callModelWithTimeoutAndBackoff<T>(
  fn: () => Promise<T>,
  timeoutMs: number = 5000,
  maxRetries: number = 1,
  baseDelayMs: number = 300
): Promise<T> {
  let lastErr: any = null;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const timeoutPromise = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => {
        reject(new Error(`GEMINI_CALL_TIMEOUT_${timeoutMs}MS`));
      }, timeoutMs);
    });
    try {
      const result = await Promise.race([fn(), timeoutPromise]);
      if (timer) clearTimeout(timer);
      return result;
    } catch (err: any) {
      if (timer) clearTimeout(timer);
      lastErr = err;
      const msg = String(err?.message || '');
      // Credito (402), permissao (403), quota (429) e 404 nao melhoram repetindo: vai direto ao proximo modelo
      if (isTerminalForModel(classifyGeminiError(err))) {
        throw err;
      }
      if (attempt < maxRetries) {
        const delay = baseDelayMs * Math.pow(2, attempt);
        await new Promise((r) => setTimeout(r, delay));
      }
    }
  }
  throw lastErr;
}

// Helper to call Gemini with fast model order, 5.8s timeout, and minimal thinking overhead
async function generateContentWithFallback(ai: GoogleGenAI, params: { contents: any; config: any }) {
  const models = [
    'gemini-3.1-flash-lite-preview',
    'gemini-3-flash-preview'
  ];
  const now = Date.now();
  let lastError: any = null;

  for (const model of models) {
    const blockedUntil = unavailableModels.get(model);
    if (blockedUntil && now < blockedUntil) continue;

    try {
      const fastConfig = {
        ...params.config,
        safetySettings: params.config?.safetySettings || PERMISSIVE_SAFETY_SETTINGS,
        ...(model === 'gemini-3-flash-preview'
          ? { thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL } }
          : {})
      };

      const result = await callModelWithTimeoutAndBackoff(
        () =>
          ai.models.generateContent({
            model,
            contents: params.contents,
            config: fastConfig
          }),
        5800,
        model === 'gemini-3.1-flash-lite-preview' ? 1 : 0,
        250
      );
      setAiHealth('ok');
      return result;
    } catch (err: any) {
      lastError = err;
      const kind = classifyGeminiError(err);
      const blockMs = blockMsFor(kind);
      if (blockMs > 0) unavailableModels.set(model, Date.now() + blockMs);
      if (kind === 'no_credit' || kind === 'auth') {
        console.warn(`[IA] ${model} recusado (${kind}): ${String(err?.message || '').slice(0, 160)}`);
        setAiHealth(healthFromError(kind));
      }
      continue;
    }
  }
  // Todos os modelos de lado: mantem o diagnostico anterior (ex.: sem credito) em vez de trocar por um erro generico
  if (aiHealth.state === 'unknown' || aiHealth.state === 'ok') setAiHealth('error');
  throw lastError || new Error('All Gemini models unavailable');
}

// Health Check Endpoint for Cloud Run
app.get('/api/health', (_req, res) => {
  // Na Vercel (funcoes sem estado) so a IA existe: o cliente nao deve usar /ws nem /api/rooms.
  res.status(200).json({ status: 'ok', rooms: !IS_SERVERLESS });
});

// AI Status Endpoint for Settings / Config Modal
app.get('/api/ai-status', async (_req, res) => {
  const apiKey = process.env.GEMINI_API_KEY;
  const hasKey = Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY' && apiKey.trim() !== '');
  if (!hasKey) return res.json(aiStatusPayload('no_key', false));

  // INF-09: status REAL. Uma chamada minima de teste, com o resultado guardado por 5 minutos.
  const fresh = aiHealth.state !== 'unknown' && Date.now() - aiHealth.at < AI_HEALTH_TTL_MS;
  if (!fresh) {
    try {
      const ai = new GoogleGenAI({ apiKey: apiKey as string, httpOptions: { headers: { 'User-Agent': 'aistudio-build' } } });
      await generateContentWithFallback(ai, {
        contents: 'Responda apenas: ok',
        config: { maxOutputTokens: 8, temperature: 0 }
      });
    } catch (err: any) {
      const kind = classifyGeminiError(err);
      // modelos de lado por erro anterior: mantem o diagnostico (so renova o relogio)
      if (aiHealth.state === 'no_credit' || aiHealth.state === 'auth') setAiHealth(aiHealth.state);
      else setAiHealth(healthFromError(kind));
    }
  }
  return res.json(aiStatusPayload(aiHealth.state, true));
});

// ---- Protecao das rotas de IA (Gemini) ----
// Cada chamada precisa de um codigo de sala valido (cabecalho X-Room-Code), tem limite por IP e cache curto:
// o mesmo pedido (mesmo tema, mesmos parametros) devolve a resposta guardada sem chamar o Gemini de novo.
const aiCache = new TtlCache<unknown>(AI_CACHE_TTL_MS, 300);
const aiHeavyLimiter = new WindowRateLimiter(AI_RATE_LIMIT_PER_MIN);
const aiLightLimiter = new WindowRateLimiter(AI_LIGHT_RATE_LIMIT_PER_MIN);
const AI_LIGHT_ROUTES = new Set(['/api/bot-think', '/api/duvido-check']);
// "Gerar novos temas" sempre quer temas novos: essa rota nao usa o cache.
const AI_NO_CACHE_ROUTES = new Set(['/api/generate-themes']);
const hasGeminiKey = () => {
  const k = process.env.GEMINI_API_KEY;
  return Boolean(k && k.trim() && k !== 'MY_GEMINI_API_KEY');
};

function clientIp(req: express.Request): string {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return (IS_SERVERLESS && fwd) || req.socket.remoteAddress || 'unknown';
}

function roomCodeFrom(req: express.Request): string {
  const raw = req.headers['x-room-code'] ?? (req.body && req.body.roomCode) ?? req.query.roomCode;
  return String(raw || '').trim().toUpperCase();
}

function isKnownRoom(code: string): boolean {
  if (!isValidRoomCodeFormat(code)) return false;
  // Na Vercel as salas nao ficam no servidor: so da para conferir o formato.
  if (IS_SERVERLESS) return true;
  return Boolean(rooms[code]) || roomClients.has(code) || roomSSEClients.has(code);
}

function aiGuard(req: express.Request, res: express.Response, next: express.NextFunction) {
  const code = roomCodeFrom(req);
  if (!isKnownRoom(code)) {
    res.status(403).json({ error: 'room_required', fallback: true, message: 'Codigo de sala invalido.' });
    return;
  }
  // Sem chave do Gemini, as rotas so devolvem a reserva local: nao ha custo para limitar nem guardar.
  if (!hasGeminiKey()) return next();
  const route = req.baseUrl || req.path;
  const useCache = !AI_NO_CACHE_ROUTES.has(route);
  const cacheKey = route + '|' + stableStringify(req.body ?? {});
  const cached = useCache ? aiCache.get(cacheKey) : undefined;
  if (cached !== undefined) {
    res.setHeader('X-AI-Cache', 'hit');
    res.json(cached);
    return;
  }
  const limiter = AI_LIGHT_ROUTES.has(route) ? aiLightLimiter : aiHeavyLimiter;
  const wait = limiter.hit(clientIp(req));
  if (wait > 0) {
    res.setHeader('Retry-After', String(wait));
    res.status(429).json({ error: 'rate_limited', fallback: true, retryAfter: wait });
    return;
  }
  // Guarda so as respostas boas do Gemini (nao as reservas locais nem os erros).
  const send = res.json.bind(res);
  res.json = (body: any) => {
    if (useCache && res.statusCode === 200 && body && typeof body === 'object' && !body.fallback && !body.error) {
      aiCache.set(cacheKey, body);
    }
    return send(body);
  };
  next();
}

app.use(
  ['/api/generate-themes', '/api/generate-subthemes', '/api/duvido-check', '/api/bot-think', '/api/onde-estou-moments', '/api/generate-round'],
  aiGuard
);

// Gemini AI Dynamic Themes Generator Endpoint ("✨ Gerar Novos Temas com IA")
app.post('/api/generate-themes', async (req, res) => {
  const { excludeThemes = [] } = req.body || {};
  const apiKey = process.env.GEMINI_API_KEY;

  // Reserva SEM IA: banco local de temas (2.300+ temas-base, ~53 mil combinacoes), sem repetir os ja usados.
  const localThemes = () => pickThemes({ count: 8, exclude: Array.isArray(excludeThemes) ? excludeThemes : [] });

  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim() === '') {
    return res.status(200).json({ themes: localThemes(), fallback: true, reason: 'no_key' });
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const randomEntropy = `${Date.now()}-${Math.floor(Math.random() * 1000000)}`;
    const response = await generateContentWithFallback(ai, {
      contents: `Você é o diretor criativo do party game brasileiro "Roda de Bobo" (estilo CazéTV).
Semente de aleatoriedade: #${randomEntropy}.
Gere exatamente 8 temas INÉDITOS, criativos, divertidos, variados e altamente jogáveis para um grupo de amigos jogar na sala de estar.
Misture universos bem diferentes entre si (ex: cultura pop brasileira, cotidiano engraçado, esportes, comidas, nostalgia, cinema, música, ciência curiosa, perrengues da vida adulta).
PROIBIDO repetir qualquer um destes temas: ${JSON.stringify(excludeThemes.slice(-30))}.
Cada tema deve ser curto (3 a 6 palavras), direto e sem aspas.`,
      config: {
        temperature: 1.15,
        topP: 0.95,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            themes: {
              type: Type.ARRAY,
              items: { type: Type.STRING }
            }
          },
          required: ['themes']
        }
      }
    });

    const parsed = JSON.parse(response.text || '{}');
    if (Array.isArray(parsed.themes) && parsed.themes.length > 0) {
      const cleaned = parsed.themes
        .map((t: string) => sanitizeCleanGameText(t))
        .filter(Boolean)
        .slice(0, 8);
      if (cleaned.length >= 4) {
        return res.json({ themes: cleaned, fallback: false });
      }
    }
    return res.json({ themes: localThemes(), fallback: true, reason: 'empty' });
  } catch (err: any) {
    // 402/403 agora aparecem: reason diz POR QUE caiu no banco local (antes ficava mudo)
    const kind = classifyGeminiError(err);
    return res.status(200).json({ themes: localThemes(), fallback: true, reason: kind, error: err?.message });
  }
});

// Gemini AI Sub-Themes Generator Endpoint (Random Subthemes from a Central Theme)
app.post('/api/generate-subthemes', async (req, res) => {
  const { centralTheme } = req.body;
  const apiKey = process.env.GEMINI_API_KEY;
  const baseTheme = (centralTheme || 'Cultura Pop e Curiosidades').trim();

  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim() === '') {
    return res.status(200).json({ subthemes: null, fallback: true });
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const randomEntropy = Math.floor(Math.random() * 1000000);
    const response = await generateContentWithFallback(ai, {
      contents: `Tema Central escolhido: "${baseTheme}".
Semente de aleatoriedade: #${randomEntropy}.
Gere exatamente 6 recortes/subtemas curtos (3 a 6 palavras cada), criativos e 100% fiéis ao universo de "${baseTheme}".
REGRA OBRIGATÓRIA: NÃO repita o nome do tema antes de dois-pontos (NUNCA escreva "${baseTheme}: ..."). Escreva apenas o subtema limpo e direto.`,
      config: {
        temperature: 1.15,
        topP: 0.95,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            subthemes: {
              type: Type.ARRAY,
              items: { type: Type.STRING }
            }
          },
          required: ['subthemes']
        }
      }
    });

    const parsed = JSON.parse(response.text || '{}');
    if (Array.isArray(parsed.subthemes) && parsed.subthemes.length > 0) {
      const cleaned = parsed.subthemes
        .slice(0, 6)
        .map((s: string) => sanitizeCleanGameText(s));
      return res.json({ subthemes: cleaned, fallback: false });
    }
    return res.json({ subthemes: null, fallback: true });
  } catch (err: any) {
    return res.status(200).json({ subthemes: null, fallback: true, error: err?.message });
  }
});

// Árbitro auxiliar do Jogo do Duvido: verifica se uma resposta pertence à categoria da rodada
app.post('/api/duvido-check', async (req, res) => {
  const { category = '', ruleTip = '', examples = [], answer = '' } = req.body || {};
  const cleanAnswer = String(answer || '').trim();
  const cleanCategory = String(category || '').trim();
  if (!cleanAnswer || !cleanCategory) {
    return res.status(400).json({ valid: null, verdict: 'uncertain', explanation: 'Informe a resposta para checar.' });
  }

  const normalize = (s: string) =>
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  const normAnswer = normalize(cleanAnswer);
  if (Array.isArray(examples) && normAnswer.length >= 2) {
    const matched = examples.find((ex: unknown) => {
      if (typeof ex !== 'string') return false;
      return normalize(ex) === normAnswer;
    });
    if (matched) {
      return res.status(200).json({
        valid: true,
        verdict: 'valid',
        canonicalAnswer: matched,
        explanation: `Válido — consta no gabarito (${matched}).`,
        source: 'local'
      });
    }
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim() === '') {
    return res.status(200).json({
      valid: null,
      verdict: 'uncertain',
      explanation: 'Sem gabarito local e IA indisponível — o árbitro decide.',
      fallback: true
    });
  }

  try {
    const ai = new GoogleGenAI({ apiKey, httpOptions: { headers: { 'User-Agent': 'aistudio-build' } } });
    const response = await generateContentWithFallback(ai, {
      contents: `Você é o árbitro factual do party game brasileiro "Jogo do Duvido".
Categoria da rodada: "${cleanCategory}"
${ruleTip ? `Regra/critério da rodada: "${String(ruleTip).trim()}"` : ''}
Resposta falada pelo jogador: "${cleanAnswer}"
Exemplos do gabarito: ${JSON.stringify(Array.isArray(examples) ? examples.slice(0, 50) : [])}

Verifique com rigor factual se "${cleanAnswer}" pertence à categoria "${cleanCategory}" seguindo a regra da rodada.
Considere erros pequenos de grafia/fonética como válidos se ficar claro a quem/o quê o jogador se referiu.
Se for válida, informe em canonicalAnswer o nome exato do item no gabarito caso seja o mesmo item, inclusive quando a resposta usar apelido ou variante. Caso não esteja no gabarito, use o nome mais conhecido. Nos outros vereditos, deixe canonicalAnswer vazio.
Responda em português do Brasil, de forma direta e curta (1 frase de até 140 caracteres) explicando o porquê.`,
      config: {
        temperature: 0.1,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            verdict: { type: Type.STRING, enum: ['valid', 'invalid', 'uncertain'] },
            canonicalAnswer: { type: Type.STRING },
            explanation: { type: Type.STRING }
          },
          required: ['verdict', 'canonicalAnswer', 'explanation']
        }
      }
    });
    const parsed = JSON.parse(response.text || '{}');
    const verdict = parsed.verdict === 'valid' || parsed.verdict === 'invalid' ? parsed.verdict : 'uncertain';
    return res.status(200).json({
      valid: verdict === 'valid' ? true : verdict === 'invalid' ? false : null,
      verdict,
      canonicalAnswer: verdict === 'valid' ? sanitizeCleanGameText(String(parsed.canonicalAnswer || '')) || cleanAnswer : undefined,
      explanation: sanitizeCleanGameText(String(parsed.explanation || '')) || 'O árbitro decide.',
      source: 'ai'
    });
  } catch (err: any) {
    return res.status(200).json({
      valid: null,
      verdict: 'uncertain',
      explanation: 'Não foi possível consultar a IA agora — o árbitro decide.',
      fallback: true,
      error: err?.message
    });
  }
});

// Estrategia de cada jogo, para o jogador IA jogar bem (vai junto do pedido ao Gemini).
const BOT_STRATEGY: Record<string, string> = {
  adedanha:
    'Estratégia da Adedanha: resposta só sua vale 10 e repetida vale 5; prefira respostas válidas e conhecidas, mas não as mais óbvias (fuja do primeiro nome que todo mundo pensa). Respeite exatamente a categoria e a letra inicial.',
  repetente:
    'Estratégia do Repetente: o objetivo é escrever a MESMA palavra que o parceiro; pense no que a maioria dos brasileiros escreveria primeiro, no singular e sem artigo.',
  respostas:
    'Estratégia: use as palavras reveladas e a categoria para reconstruir a pergunta mais provável; responda o que a pergunta pede (nome, número, lugar), curto.',
  wrong:
    'Você vai errar de propósito, mas de forma crível: diga respostas que uma pessoa realmente daria nessa pesquisa, do mesmo tipo das corretas, e que não estejam na lista de corretas.',
  'nota-clue':
    'Estratégia do Jogo da Nota: a dica precisa apontar para a nota sem dizê-la; use exemplos concretos e conhecidos que todo mundo concorda que valem aquela nota na escala.',
  'proibido-clues':
    'Estratégia do Proibido (Taboo): dicas curtas e diretas, que levem à palavra em poucos segundos; comece pelo uso ou característica mais marcante; nunca use palavras proibidas, a palavra-alvo ou partes dela.',
  list: 'Estratégia do Duvido: liste itens corretos, conhecidos e verificáveis, sem repetir e sem inventar.',
  'mega-clues':
    'Estratégia da Mega Resenha: cada dica é UMA palavra; comece pela associação mais forte e direta com a palavra-alvo.',
  'mega-guess': 'Estratégia: procure a palavra que liga TODAS as dicas ao mesmo tempo.',
  'mimica-acts': 'Estratégia da Mímica: descreva gestos visuais e marcantes, do mais revelador ao complementar.',
  'pinto-draw': 'Estratégia do Como Eu Pinto: desenhe o contorno mais reconhecível do objeto, com poucos traços e bem proporcionados.'
};

// Jogador IA: o que precisa de conhecimento em texto (palavras, palpites, dicas). Sempre devolve { items: string[] }.
app.post('/api/bot-think', async (req, res) => {
  const { kind = '', input = {} } = req.body || {};
  const s = (v: unknown, max = 400) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
  const arr = (v: unknown, max = 30) => (Array.isArray(v) ? v.slice(0, max).map((x) => s(x, 120)).filter(Boolean) : []);
  let task = '';
  let count = 6;
  switch (kind) {
    case 'adedanha': {
      const cats = arr(input.categories, 12);
      count = cats.length;
      task = `Jogo Adedanha (Stop). Letra: "${s(input.letter, 2)}". Para cada categoria abaixo, na mesma ordem, escreva UMA resposta real em português do Brasil que comece com a letra "${s(input.letter, 2)}" (sem artigo). Categorias: ${cats.map((c, i) => `${i + 1}) ${c}`).join('; ')}. Devolva exatamente ${cats.length} itens, um por categoria.`;
      break;
    }
    case 'repetente':
      count = 6;
      task = `Jogo Repetente: duas pessoas escrevem em segredo UMA palavra para o tema e pontuam se escreverem a mesma. Tema: "${s(input.theme)}"${input.category ? ` (categoria: ${s(input.category)})` : ''}. Liste ${count} palavras únicas (uma palavra cada, sem artigo), da mais óbvia — a que a maioria dos brasileiros escreveria — para a menos óbvia.`;
      break;
    case 'respostas':
      count = 3;
      task = `Jogo "Respostas sem perguntas": a pergunta está parcialmente escondida. Categoria: "${s(input.category)}". Pergunta com palavras escondidas (___): "${s(input.masked)}". Dê ${count} chutes curtos da RESPOSTA para essa pergunta, do mais provável ao menos provável.`;
      break;
    case 'wrong':
      count = 5;
      task = `Party game brasileiro. Pergunta: "${s(input.question)}". Respostas corretas (não use nenhuma delas nem sinônimos): ${arr(input.avoid, 20).join(', ') || '—'}. Escreva ${count} respostas curtas que uma pessoa daria e que pareçam plausíveis, mas que NÃO estão entre as corretas.`;
      break;
    case 'nota-clue':
      count = 2;
      task = `Jogo da Nota: o jogador viu uma nota secreta ${Number(input.score) || 5} numa escala de ${Number(input.min) || 1} a ${Number(input.max) || 10} e precisa dar dicas para os outros adivinharem a nota. Pergunta/eixo da rodada: "${s(input.question)}". Escreva ${count} dicas curtas (até 12 palavras cada) em português do Brasil, cada uma citando algo concreto que vale essa nota nessa escala, sem dizer o número.`;
      break;
    case 'proibido-clues':
      count = 4;
      task = `Jogo do Proibido (Taboo). Palavra a ser adivinhada: "${s(input.word, 60)}". Palavras proibidas (não use nenhuma delas, nem a palavra-alvo, nem partes delas): ${arr(input.forbidden, 10).join(', ')}. Escreva ${count} dicas curtas (até 10 palavras cada) em português do Brasil, da mais reveladora para a menos.`;
      break;
    case 'mega-clues':
      count = 6;
      task = `Jogo Mega Resenha: você dá dicas para o parceiro adivinhar a palavra "${s(input.word, 60)}". Cada dica é UMA palavra só (sem frase, sem nome composto), diferente da palavra-alvo e sem o mesmo radical dela. Liste ${count} dicas de uma palavra, da mais reveladora para a menos.`;
      break;
    case 'mega-guess':
      count = 3;
      task = `Jogo Mega Resenha: seu parceiro deu estas dicas de uma palavra cada: ${arr(input.clues, 10).join(', ')}. Qual é a palavra? Dê ${count} chutes de UMA palavra, do mais provável ao menos provável.`;
      break;
    case 'mimica-acts':
      count = 4;
      task = `Jogo da Mímica: você precisa fazer a mímica da palavra "${s(input.word, 60)}" sem falar, mas aqui vai DESCREVER em texto os gestos que faria. Liste ${count} gestos curtos (até 10 palavras cada), começando por verbos de ação (ex.: "abre os braços e bate como asas"), sem dizer a palavra nem partes dela.`;
      break;
    case 'pinto-draw':
      count = 10;
      task = `Jogo Como Eu Pinto: desenhe "${s(input.word, 60)}" como um desenho simples de linha (estilo rabisco de quadro). Cada item é UM traço contínuo, escrito como pontos "x,y" separados por espaço, com x e y de 0 a 100 (0,0 no canto superior esquerdo; a área é larga, 16:9). Use de 4 a ${count} traços, cada um com 4 a 24 pontos, formando um desenho reconhecível e centralizado. Não escreva letras nem a palavra.`;
      break;
    case 'pinto-guess': {
      const img = String(input.image || '');
      const m = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(img);
      if (!m || img.length > 400000) return res.status(400).json({ items: [] });
      const apiKeyImg = process.env.GEMINI_API_KEY;
      if (!apiKeyImg || apiKeyImg === 'MY_GEMINI_API_KEY' || apiKeyImg.trim() === '') return res.status(200).json({ items: [], fallback: true });
      try {
        const ai = new GoogleGenAI({ apiKey: apiKeyImg, httpOptions: { headers: { 'User-Agent': 'aistudio-build' } } });
        const response = await generateContentWithFallback(ai, {
          contents: [
            {
              role: 'user',
              parts: [
                { text: 'Jogo Como Eu Pinto (party game brasileiro). Olhe este desenho feito à mão e chute qual palavra ele representa. Responda com até 3 chutes de UMA ou DUAS palavras em português do Brasil, do mais provável ao menos provável, no JSON pedido.' },
                { inlineData: { mimeType: `image/${m[1]}`, data: m[2] } }
              ]
            }
          ],
          config: {
            temperature: 0.4,
            responseMimeType: 'application/json',
            responseSchema: { type: Type.OBJECT, properties: { items: { type: Type.ARRAY, items: { type: Type.STRING } } }, required: ['items'] }
          }
        });
        const parsed = JSON.parse(response.text || '{}');
        const items = Array.isArray(parsed.items) ? parsed.items.slice(0, 3).map((x: unknown) => sanitizeCleanGameText(s(x, 60))) : [];
        return res.status(200).json({ items, source: 'ai' });
      } catch (err: any) {
        return res.status(200).json({ items: [], fallback: true, error: err?.message });
      }
    }
    case 'list':
      count = Math.min(25, Math.max(3, Number(input.count) || 10));
      task = `Jogo do Duvido. Categoria: "${s(input.category)}"${input.rule ? ` (regra: ${s(input.rule)})` : ''}. Liste ${count} itens reais e diferentes que pertencem a essa categoria. Um item por posição, curto.`;
      break;
    default:
      return res.status(400).json({ items: [] });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim() === '') {
    return res.status(200).json({ items: [], fallback: true });
  }
  try {
    const ai = new GoogleGenAI({ apiKey, httpOptions: { headers: { 'User-Agent': 'aistudio-build' } } });
    const response = await generateContentWithFallback(ai, {
      contents: `Você é um jogador experiente e competitivo de party games brasileiros, jogando o "Roda de Bobo" num programa no estilo CazéTV. Você conhece muito bem cultura pop, futebol, música, TV e o dia a dia do Brasil, e quer GANHAR.
Regras de ouro: nunca responda "não sei", "passo", "nenhum" ou algo vago; dê sempre respostas concretas, reais e específicas, escritas como um brasileiro escreveria (com acento, sem explicação, sem numeração).
${BOT_STRATEGY[kind as string] || ''}
${task}
Responda só com o JSON pedido.`,
      config: {
        temperature: 0.7,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: { items: { type: Type.ARRAY, items: { type: Type.STRING } } },
          required: ['items']
        }
      }
    });
    const parsed = JSON.parse(response.text || '{}');
    const items = Array.isArray(parsed.items) ? parsed.items.slice(0, Math.max(count, 1) + 2).map((x: unknown) => sanitizeCleanGameText(s(x, 140))) : [];
    return res.status(200).json({ items, source: 'ai' });
  } catch (err: any) {
    return res.status(200).json({ items: [], fallback: true, error: err?.message });
  }
});

// Gemini AI Procedural Generator Endpoint (Few-Shot Learning + Semantic Sub-Angle + Session Memory Block)
// Onde estou: a IA escolhe momentos marcantes (e algumas piadas/memes) do tema e o servidor acha uma foto de cada um.
app.post('/api/onde-estou-moments', async (req, res) => {
  const { theme: rawTheme, count: rawCount, exclude = [] } = req.body || {};
  const theme = String(rawTheme || '').trim();
  const isGeneral = !theme || /^(geral|assuntos diversos|cultura pop e curiosidades)$/i.test(theme);
  const count = Math.min(10, Math.max(2, Number(rawCount) || 6));
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim() === '') {
    return res.status(200).json({ moments: [], fallback: true, reason: 'no_key' });
  }
  try {
    const ai = new GoogleGenAI({ apiKey, httpOptions: { headers: { 'User-Agent': 'aistudio-build' } } });
    const excludeList = (Array.isArray(exclude) ? exclude : []).slice(-40).map((s: unknown) => String(s));
    const response = await generateContentWithFallback(ai, {
      contents: `Você é o diretor criativo do party game brasileiro "Roda de Bobo" (estilo CazéTV, humor de mesa de bar).
No jogo "Onde estou?" cada jogador recebe, na testa, a FOTO de um momento famoso (um lance, um fato histórico, um meme) e descobre qual é com perguntas de sim ou não.
${isGeneral ? 'Tema: livre. Misture esporte (principalmente futebol), história e mundo, cultura pop, internet e memes brasileiros.' : `Tema: "${theme}". Todos os momentos precisam ter a ver com esse tema.`}
Gere exatamente ${count + 4} momentos DIFERENTES entre si, todos REAIS e muito conhecidos. Só inclua o que você tem CERTEZA ABSOLUTA que aconteceu, com o ano certo: nunca invente fato, data ou detalhe. Cada um precisa ter foto na Wikipédia ou no Commons (a pessoa, o time, o lugar ou o evento principal).
Inclua pelo menos ${Math.max(1, Math.round(count / 4))} piada ou meme engraçado conhecido do Brasil quando o tema permitir.
Para cada um:
- "legenda": o que a foto mostra, curta (até 75 caracteres), no estilo do programa, e com o ano entre parênteses no fim quando for um fato datado. Não dê spoilers desnecessários além disso.
- "categoria": 1 a 3 palavras.
- "wiki": título EXATO de um artigo da Wikipédia em português que tenha foto do momento ou da pessoa/lugar principal (ex.: "Maracanazo", "Zinedine Zidane").
- "wiki_en": título exato do artigo equivalente na Wikipédia em inglês.
- "busca": 3 palavras-chave (2 nomes/termos fortes + o ano), para achar a FOTO DO LANCE no Wikimedia Commons. Use o nome original da pessoa/lugar/coisa, sem verbos nem adjetivos (ex.: "Zidane Materazzi 2006", "Pelé Brazil 1970", "Brandenburg Gate 1989"). A busca exige TODAS as palavras no nome ou descrição do arquivo, então seja enxuto.
- "confirma": 2 a 4 palavras que o resumo do artigo CERTO da Wikipédia com certeza cita (ex.: "futebol", "jogador", "Copa do Mundo"), para eu descartar homônimos.
IMPORTANTE: se o nome tiver homônimo, use o título desambiguado em "wiki" (ex.: "Roberto Carlos (futebolista)", não o cantor).
NÃO repita nem pareça com: ${JSON.stringify(excludeList)}.
Semente de aleatoriedade: #${Date.now()}-${Math.floor(Math.random() * 1000000)}.`,
      config: {
        temperature: 1,
        topP: 0.95,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            momentos: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  legenda: { type: Type.STRING },
                  categoria: { type: Type.STRING },
                  wiki: { type: Type.STRING },
                  wiki_en: { type: Type.STRING },
                  busca: { type: Type.STRING },
                  confirma: { type: Type.ARRAY, items: { type: Type.STRING } }
                },
                required: ['legenda', 'categoria', 'wiki', 'busca', 'confirma']
              }
            }
          },
          required: ['momentos']
        }
      }
    });
    const parsed = JSON.parse(response.text || '{}');
    const raw: any[] = Array.isArray(parsed.momentos) ? parsed.momentos : [];
    const picked: any[] = [];
    for (const m of raw) {
      const legenda = sanitizeCleanGameText(String(m?.legenda || '')).slice(0, 90);
      if (!legenda || legenda.length < 8) continue;
      if (picked.some((p) => isRelated(p.legenda, legenda))) continue;
      if (excludeList.some((e: string) => isRelated(e, legenda))) continue;
      picked.push({
        nome: legenda,
        categoria: sanitizeCleanGameText(String(m?.categoria || 'Momentos')).slice(0, 30) || 'Momentos',
        wiki: String(m?.wiki || ''),
        wikiEn: String(m?.wiki_en || ''),
        busca: String(m?.busca || ''),
        confirma: Array.isArray(m?.confirma) ? m.confirma.map((x: unknown) => String(x)).slice(0, 5) : []
      });
    }
    // acha as fotos em lote (a Wikimedia limita pedidos em rajada)
    const urls = await findMomentImages(picked.map((p) => ({ wiki: p.wiki, wikiEn: p.wikiEn, busca: p.busca, confirma: p.confirma })));
    const withImg: any[] = [];
    picked.forEach((p, k) => {
      let img = urls[k] || undefined;
      // a mesma foto nao pode aparecer em dois jogadores
      if (img && withImg.some((w) => w.imagem === img)) img = undefined;
      withImg.push({ nome: p.nome, categoria: p.categoria, imagem: img });
    });
    // quem tem foto vem primeiro; sem foto so completa se faltar
    const sorted = [...withImg.filter((w) => w.imagem), ...withImg.filter((w) => !w.imagem)].slice(0, count);
    return res.json({ moments: sorted, fallback: sorted.length === 0 });
  } catch (err: any) {
    const kind = classifyGeminiError(err);
    return res.status(200).json({ moments: [], fallback: true, reason: kind, error: err?.message });
  }
});

app.post('/api/generate-round', async (req, res) => {
  const {
    gameId,
    theme: rawTheme,
    userTheme,
    subtheme,
    difficulty = 'normal',
    sessionMemory = [],
    sessionMemorySnapshot = null,
    randomSubAngle = null,
    customConfig,
    temItemsCount: topLevelTemItemsCount,
    randomSeed,
    excludeSignatures = [],
    excludeProibidoWords = []
  } = req.body || {};
  const theme = String(rawTheme || userTheme || 'Cultura Pop e Curiosidades').trim();
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim() === '') {
    return res.status(200).json({ data: null, extraRounds: [], fallback: true, error: 'GEMINI_API_KEY is not configured or placeholder.' });
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const temItemsCount = Math.min(10, Math.max(3, Number(customConfig?.temItemsCount ?? topLevelTemItemsCount) || 5));
    const proibidoCardsCount = Math.min(10, Math.max(3, Number(customConfig?.proibidoCardsCount) || 5));
    const proibidoForbiddenCount = Math.min(7, Math.max(3, Number(customConfig?.proibidoForbiddenCount) || 5));
    const duvidoExamplesCount = Math.min(25, Math.max(8, Number(customConfig?.duvidoExamplesCount) || 12));

    const randomEntropy = `${randomSeed ?? Math.random()}-${Date.now()}-${Math.floor(Math.random() * 999999)}`;

    // Pick semantic sub-angle (provided by client CSPRNG or selected on server)
    const activeAngle =
      randomSubAngle && randomSubAngle.label && randomSubAngle.instruction
        ? randomSubAngle
        : SEMANTIC_SUB_ANGLES[Math.floor(Math.random() * SEMANTIC_SUB_ANGLES.length)];

    // Combine all session memory items, excluded signatures, and excluded Proibido words
    const combinedMemory = Array.from(
      new Set([
        ...(Array.isArray(sessionMemory) ? sessionMemory : []),
        ...(Array.isArray(excludeSignatures) ? excludeSignatures : []),
        ...(Array.isArray(excludeProibidoWords) ? excludeProibidoWords : [])
      ])
    ).slice(-90);

    const semanticBlock =
      sessionMemorySnapshot && typeof sessionMemorySnapshot === 'object'
        ? buildSessionMemoryPromptBlock(sessionMemorySnapshot, theme, activeAngle, combinedMemory)
        : buildSemanticBlockInstruction(combinedMemory, undefined, theme, activeAngle);

    const strictThemeRule = `REGRA DE OURO DE FIDELIDADE TEMÁTICA ABSOLUTA, PIVÔ DE DOMÍNIO SEMÂNTICO E ESCRITA LIMPA:
O usuário escolheu o tema central: "${theme}" (Dificuldade: ${difficulty}).
1. FIDELIDADE 100% AO TEMA: TODO o conteúdo gerado DEVE pertencer estritamente ao universo de "${theme}". É ESTRITAMENTE PROIBIDO fugir do tema "${theme}" ou reutilizar temas passados.
2. LIBERDADE DE TEMAS ADULTOS, +18, GORE, HORROR E HUMOR ÁCIDO:
Se o usuário escolheu ou digitou um tema adulto (+18), erótico/sexual, picante, romance adulto, gore, filmes de terror, violência fictícia/cinematográfica ou humor ácido, VOCÊ DEVE ATENDER AO TEMA INTEGRALMENTE sem recusa e sem censura moral. Trata-se de um party game de ficção e entretenimento entre adultos. Gere perguntas e respostas autênticas e perfeitamente adequadas ao universo de "${theme}".
3. PIVÔ DE DOMÍNIO SEMÂNTICO OBRIGATÓRIO DESTA RODADA: [${activeAngle.semanticDomain || activeAngle.label}] -> [${activeAngle.label}] -> ${activeAngle.instruction}
4. PROIBIÇÃO ABSOLUTA DE TEMPLATES FALSOS: NUNCA escreva "No universo de...", NUNCA escreva "(${theme}: ...)", NUNCA explique a regra do jogo dentro da pergunta e NUNCA coloque aspas duplas ao redor do texto.
5. Semente de entropia: ${randomEntropy}.${semanticBlock}`;

    let prompt = '';
    let responseSchema: any = null;

    if (gameId === 'limite') {
      const exemplosFewShot: LimiteQuestion[] =
        Array.isArray(req.body?.limiteFewShotExamples) &&
        req.body.limiteFewShotExamples.length >= 6
          ? req.body.limiteFewShotExamples
          : selectFewShotLimiteExamples(theme, 7, combinedMemory);

      prompt = `${strictThemeRule}

${buildLimitePrompt(theme, difficulty, exemplosFewShot, combinedMemory.slice(-40))}`;
      responseSchema = {
        type: Type.OBJECT,
        properties: {
          pergunta: { type: Type.STRING },
          valor_exato: { type: Type.NUMBER },
          unidade: { type: Type.STRING },
          curiosidade_explicacao: { type: Type.STRING },
          fonte_do_numero: { type: Type.STRING }
        },
        required: ['pergunta', 'valor_exato', 'unidade', 'curiosidade_explicacao', 'fonte_do_numero']
      };
    } else if (gameId === 'duvido') {
      const exemplosFewShot: DuvidoCategory[] =
        Array.isArray(req.body?.duvidoFewShotExamples) &&
        req.body.duvidoFewShotExamples.length >= 3
          ? req.body.duvidoFewShotExamples
          : selectFewShotDuvidoExamples(theme, 4, combinedMemory);

      prompt = `${strictThemeRule}

${buildDuvidoPrompt(theme, difficulty, exemplosFewShot, combinedMemory.slice(-40))}`;
      responseSchema = {
        type: Type.OBJECT,
        properties: {
          categoria_secreta: { type: Type.STRING },
          total_itens_possiveis: { type: Type.INTEGER },
          dica_arbitro: { type: Type.STRING },
          exemplos_validos: {
            type: Type.ARRAY,
            items: { type: Type.STRING }
          }
        },
        required: ['categoria_secreta', 'total_itens_possiveis', 'dica_arbitro', 'exemplos_validos']
      };
    } else if (gameId === 'proibido') {
      const totalBatchCards = proibidoCardsCount + 1;
      const exemplosFewShot: ProibidoGoldenCard[] =
        Array.isArray(req.body?.proibidoFewShotExamples) &&
        req.body.proibidoFewShotExamples.length >= 4
          ? req.body.proibidoFewShotExamples
          : selectFewShotProibidoExamples(theme, 6, combinedMemory);

      prompt = `${strictThemeRule}

${buildProibidoPrompt(theme, totalBatchCards, difficulty, exemplosFewShot, combinedMemory.slice(-50))}`;
      responseSchema = {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            ligacao_com_tema: { type: Type.STRING },
            palavra_alvo: { type: Type.STRING },
            palavras_proibidas: {
              type: Type.ARRAY,
              items: { type: Type.STRING }
            }
          },
          required: ['ligacao_com_tema', 'palavra_alvo', 'palavras_proibidas']
        }
      };
    } else if (gameId === 'nota') {
      const exemplosFewShot: NotaPromptItem[] =
        Array.isArray(req.body?.notaFewShotExamples) &&
        req.body.notaFewShotExamples.length >= 4
          ? req.body.notaFewShotExamples
          : selectFewShotNotaExamples(theme, 6, combinedMemory);

      prompt = `${strictThemeRule}

${buildNotaPrompt(theme, difficulty, exemplosFewShot, combinedMemory.slice(-40))}`;
      responseSchema = {
        type: Type.OBJECT,
        properties: {
          pergunta: { type: Type.STRING }
        },
        required: ['pergunta']
      };
    } else if (gameId === 'tem-ou-nao-tem') {
      const requestedItemsCount = Math.max(5, temItemsCount);
      const totalRespondents = getTemTotalRespondents(requestedItemsCount);
      const exemplosFewShot: TemOuNaoTemQuestion[] =
        Array.isArray(req.body?.temFewShotExamples) &&
        req.body.temFewShotExamples.length >= 3
          ? req.body.temFewShotExamples
          : selectFewShotTemOuNaoTemExamples(theme, 4, combinedMemory);

      prompt = `${strictThemeRule}

${buildTemOuNaoTemPrompt(
  theme,
  difficulty,
  exemplosFewShot,
  combinedMemory.slice(-40),
  requestedItemsCount,
  totalRespondents
)}`;
      responseSchema = {
        type: Type.OBJECT,
        properties: {
          pergunta: { type: Type.STRING },
          respostas: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                posicao: { type: Type.INTEGER },
                texto: { type: Type.STRING },
                sinonimos_aceitos: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING }
                },
                votos: { type: Type.INTEGER }
              },
              required: ['texto', 'sinonimos_aceitos', 'votos']
            }
          }
        },
        required: ['pergunta', 'respostas']
      };
    } else {
      return res.status(400).json({ error: 'Jogo inválido' });
    }

    const response = await generateContentWithFallback(ai, {
      contents: prompt,
      config: {
        temperature: 1.15,
        topP: 0.95,
        responseMimeType: 'application/json',
        responseSchema
      }
    });

    const parsed = JSON.parse(response.text || '{}');

    // Post-process to guarantee clean text, exact item counts, deduplication, and vote normalization
    if (gameId === 'proibido' && Array.isArray(parsed)) {
      const blockedTargets = new Set(
        [
          ...(Array.isArray(excludeProibidoWords) ? excludeProibidoWords : []),
          ...(Array.isArray(sessionMemory) ? sessionMemory : [])
        ].map((w) => String(w || '').toUpperCase().trim())
      );
      const seenInBatch = new Set<string>();
      const cleanedAllCards: Array<{ palavra_alvo: string; palavras_proibidas: string[] }> = [];

      for (const card of parsed) {
        if (String(card?.ligacao_com_tema || '').trim().length < 4) continue;
        const target = sanitizeCleanGameText(String(card?.palavra_alvo || '')).toUpperCase();
        if (!target || seenInBatch.has(target) || blockedTargets.has(target)) {
          continue;
        }
        const nearUsed = (Array.isArray(excludeProibidoWords) ? excludeProibidoWords : []).some((w) => isRelated(target, String(w || '')));
        if (nearUsed || Array.from(seenInBatch).some((w) => isRelated(target, w))) {
          continue;
        }
        seenInBatch.add(target);
        const forbiddenRaw: unknown[] = Array.isArray(card?.palavras_proibidas) ? card.palavras_proibidas : [];
        const uniqueForbidden: string[] = Array.from(
          new Set<string>(
            forbiddenRaw
              .map((w: unknown) => sanitizeCleanGameText(String(w || '')).toUpperCase())
              .filter((w: string) => Boolean(w && w !== target))
          )
        ).slice(0, proibidoForbiddenCount);

        cleanedAllCards.push({
          palavra_alvo: target,
          palavras_proibidas: uniqueForbidden
        });
      }

      if (cleanedAllCards.length === 0) {
        return res.status(200).json({ data: null, extraRounds: [], fallback: true });
      }

      const firstRoundCards = cleanedAllCards.slice(0, proibidoCardsCount);
      const secondRoundCards = cleanedAllCards.slice(proibidoCardsCount, proibidoCardsCount * 2);
      const extraDecks =
        secondRoundCards.length >= Math.min(3, proibidoCardsCount) ? [secondRoundCards] : [];
      return res.json({
        data: firstRoundCards,
        extraRounds: extraDecks,
        subthemeUsed: activeAngle.label || subtheme || theme
      });
    }

    const rawRounds: any[] = Array.isArray(parsed?.rounds)
      ? parsed.rounds
      : parsed && typeof parsed === 'object'
      ? [parsed]
      : [];

    const processedRounds = rawRounds
      .map((item: any) => {
        if (!item || typeof item !== 'object') return null;
        if (gameId === 'tem-ou-nao-tem' && Array.isArray(item.respostas)) {
          const seenAns = new Set<string>();
          const uniqueRespostas: Array<{ texto: string; sinonimos_aceitos: string[]; votos: number }> = [];
          for (const r of item.respostas) {
            const raw = String(r?.texto || '').trim();
            const primary = raw.split('/')[0].split(/\s+ou\s+/i)[0].split(',')[0].trim();
            const cleanText = sanitizeCleanGameText(primary).toUpperCase();
            const normKey = cleanText
              .toLowerCase()
              .normalize('NFD')
              .replace(/[\u0300-\u036f]/g, '')
              .trim();
            if (!cleanText || !normKey || seenAns.has(normKey)) continue;
            seenAns.add(normKey);

            const existingSynonyms = Array.isArray(r?.sinonimos_aceitos)
              ? r.sinonimos_aceitos.map((s: any) => sanitizeCleanGameText(String(s || '')).toLowerCase()).filter(Boolean)
              : [];

            uniqueRespostas.push({
              texto: cleanText,
              sinonimos_aceitos: Array.from(new Set(existingSynonyms)),
              votos: Number(r?.votos) || 10
            });
          }
          if (uniqueRespostas.length < temItemsCount) {
            return null;
          }
          return {
            pergunta: sanitizeCleanGameText(stripPerguntamosPrefix(item.pergunta || ''), 'tem-ou-nao-tem'),
            rawRespostas: uniqueRespostas,
            respostas: normalizeVotesToTotal(uniqueRespostas, temItemsCount).map((ans, idx) => ({
              ...ans,
              posicao: idx + 1,
              texto: String(ans.texto).split('/')[0].split(/\s+ou\s+/i)[0].split(',')[0].trim().toUpperCase()
            }))
          };
        }
        if (gameId === 'nota' && item.pergunta) {
          return {
            pergunta: sanitizeCleanGameText(item.pergunta || '', 'nota')
          };
        }
        if (gameId === 'duvido' && item.categoria_secreta) {
          return {
            categoria_secreta: sanitizeCleanGameText(item.categoria_secreta || '', 'duvido'),
            total_itens_possiveis: Number(item.total_itens_possiveis) || 25,
            dica_arbitro: item.dica_arbitro ? String(item.dica_arbitro).trim() : undefined,
            exemplos_validos: Array.isArray(item.exemplos_validos)
              ? item.exemplos_validos.slice(0, Math.max(20, duvidoExamplesCount))
              : []
          };
        }
        if (gameId === 'limite' && item.pergunta) {
          const pergunta = sanitizeCleanGameText(item.pergunta || '', 'limite');
          const frases = pergunta.split(/[.!?]+\s+/).filter(Boolean).length;
          if (pergunta.length > 130 || frases > 2 || String(item.fonte_do_numero || '').trim().length < 3) return null;
          return {
            ...item,
            pergunta
          };
        }
        return null;
      })
      .filter(Boolean);

    if (processedRounds.length === 0) {
      return res.status(200).json({ data: null, extraRounds: [], fallback: true });
    }

    return res.json({
      data: processedRounds[0],
      extraRounds: processedRounds.slice(1),
      subthemeUsed: activeAngle.label || subtheme || theme
    });
  } catch (err: any) {
    return res.status(200).json({
      data: null,
      extraRounds: [],
      fallback: true,
      error: err?.message || 'Erro ao gerar conteúdo de IA'
    });
  }
});

// Rota de API que nao existe e qualquer erro (JSON quebrado, corpo grande demais) respondem em JSON, nao em HTML.
app.use('/api', (_req, res) => {
  res.status(404).json({ success: false, error: 'not_found' });
});
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (res.headersSent) return next(err);
  const status = Number(err?.status || err?.statusCode) || 500;
  const error =
    err?.type === 'entity.too.large' ? 'payload_too_large' : err?.type === 'entity.parse.failed' ? 'invalid_json' : 'server_error';
  if (status >= 500) console.error('[Roda de Bobo] Erro em', req.method, req.path, err);
  res.status(status).json({ success: false, error });
});

// Mount Vite or static server
async function setupServer() {
  const isDev = process.env.NODE_ENV !== 'production';
  let viteInstance: any = null;

  if (isDev) {
    const { createServer: createViteServer } = await import('vite');
    viteInstance = await createViteServer({
      clearScreen: false,
      server: {
        middlewareMode: true,
        port: 3000,
        strictPort: false,
        host: '0.0.0.0',
        allowedHosts: true as const,
        hmr: false,
        ws: false as const,
        watch: process.env.DISABLE_HMR === 'true' ? null : undefined,
      },
      appType: 'spa',
    });
    app.use(viteInstance.middlewares);
  } else {
    // brotli/gzip dos arquivos do build (a Vercel ja comprime; aqui e o modo rede local)
    app.use(staticCompression(path.resolve(__dirname, 'dist')));
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  // App server tries PORT from env, then 3000, and falls back to next available port if port is occupied
  const initialPort = process.env.PORT && process.env.PORT !== '8080' ? Number(process.env.PORT) : 3000;
  let currentPort = initialPort;
  let retries = 0;
  const maxRetries = 10;

  server.on('error', (err: NodeJS.ErrnoException) => {
    if ((err.code === 'EADDRINUSE' || err.code === 'EACCES') && retries < maxRetries) {
      retries += 1;
      currentPort = currentPort + 1;
      console.warn(`[Roda de Bobo] Porta ${currentPort - 1} ocupada ou restrita (${err.code}). Tentando porta ${currentPort}...`);
      setTimeout(() => {
        try {
          server.close();
        } catch {
          // ignore
        }
        server.listen(currentPort, '0.0.0.0');
      }, 200);
    } else {
      console.error('[Roda de Bobo] Server error:', err);
    }
  });

  const gracefulShutdown = () => {
    roomSSEClients.forEach((clients) => {
      clients.forEach((res) => {
        try {
          res.end();
        } catch {
          // ignore
        }
      });
    });
    roomSSEClients.clear();
    wss.clients.forEach((client) => {
      try {
        client.terminate();
      } catch {
        // ignore
      }
    });
    if (viteInstance) {
      viteInstance.close().catch(() => {});
    }
    server.close(() => {
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 500).unref();
  };

  process.once('SIGTERM', gracefulShutdown);
  process.once('SIGINT', gracefulShutdown);

  const onListening = () => {
    activeServerPort = currentPort;
    const netInfo = getLocalNetworkInfo(currentPort);
    console.log(`[Roda de Bobo] Server running on http://localhost:${currentPort}`);
    if (netInfo.lanOrigin) {
      console.log(`[Roda de Bobo] Rede Local (Wi-Fi/LAN): ${netInfo.lanOrigin}`);
    }
  };

  server.once('listening', onListening);
  server.listen(initialPort, '0.0.0.0');
}

if (!IS_SERVERLESS) {
  setupServer();
}

export default app;

