/**
 * Cloud Party Transport Service
 * Zero-config cross-device realtime synchronization using MQTT over WebSockets
 * (with automatic failover across public SSL brokers configured via mqttConfig)
 * + Local BroadcastChannel + Server WS/REST.
 *
 * Guarantees that mobile phones (4G / Wi-Fi) scanning a TV's QR Code synchronize
 * immediately on the topic `roda-de-bobo-v2/room/${roomCode}` without requiring
 * Supabase API keys or manual network setup.
 */

import type { MqttClient, IClientOptions } from 'mqtt';
import { applyTimerTickToState, type TimerPatch, type TimerTickMessage } from './timerTick';
import { GameRoom } from '../types/game';
import { getMqttConfig, getAllBrokerEndpoints, getRoomMqttTopic } from '../config/mqttConfig';
import { isRoomApiAvailable, postToApi } from './apiAvailability';
import { roomWriteKey } from './roomWriteKey';

export type TransportStatus = 'connecting' | 'connected' | 'reconnecting' | 'offline';

/** Espera antes de reabrir o WebSocket do servidor: 1 s, 2 s, 4 s ... ate 30 s (com um pouco de sorteio). */
export function wsReconnectDelay(attempt: number, random = Math.random): number {
  const base = Math.min(30_000, 1000 * 2 ** Math.max(0, attempt));
  return Math.round(base * (0.8 + random() * 0.4));
}

export type CloudPartyMessage =
  | {
      type: 'CLIENT_PING' | 'HELLO_HOST';
      clientId: string;
      playerName?: string;
      avatar?: string;
      timestamp: number;
    }
  | {
      type: 'HOST_PONG';
      hostId: string;
      roomCode: string;
      state: GameRoom;
      timestamp: number;
    }
  | {
      type: 'REQUEST_SYNC';
      clientId: string;
      roomCode: string;
      timestamp: number;
    }
  | {
      type: 'ROOM_STATE_UPDATE';
      roomCode: string;
      state: GameRoom;
      senderId?: string;
      /** Só celulares: reenvio de uma sala que já circulou. Nunca desfaz a mais nova que alguém tenha. */
      echo?: boolean;
      /** Só celulares: resposta a quem pediu a sala. Para os outros, vale como reenvio. */
      to?: string;
      timestamp: number;
    }
  | {
      type: 'PLAYER_JOIN_REQUEST';
      roomCode: string;
      clientId: string;
      playerName: string;
      avatar?: string;
      color?: string;
      role?: 'player' | 'master';
      fixedPlayerId?: string;
      timestamp: number;
    }
  | {
      type: 'PLAYER_ACTION';
      roomCode: string;
      clientId: string;
      playerId: string;
      actionType: string;
      payload?: Record<string, unknown>;
      timestamp: number;
    }
  | TimerTickMessage;

export interface CloudPartyTransportOptions {
  roomCode: string;
  clientId: string;
  isHost: boolean;
  isPad?: boolean;
  initialState?: GameRoom;
  /** Só celulares: data da cópia guardada neste aparelho. A mensagem retida mais velha que ela não vale. */
  savedAt?: number;
  onStatusChange?: (status: TransportStatus, details?: string) => void;
  onReady?: () => void;
  onStateUpdate?: (state: GameRoom) => void;
  onJoinRequest?: (req: {
    clientId: string;
    playerName: string;
    avatar?: string;
    color?: string;
    role?: 'player' | 'master';
    fixedPlayerId?: string;
  }) => void;
  onPlayerAction?: (action: {
    clientId: string;
    playerId: string;
    actionType: string;
    payload?: Record<string, unknown>;
  }) => void;
  onClientPing?: (ping: { clientId: string; playerName?: string; avatar?: string }) => void;
  /** Devolve false quando a sala recebida não pode virar a que este aparelho reenvia (Desembola). */
  acceptsState?: (state: GameRoom) => boolean;
}

/**
 * Ações entregues mesmo a quem não conduz: as do Desembola, que são para o aparelho que abriu a sala, e a confirmação
 * do lugar, que é para o celular que pediu para entrar.
 */
const ACTIONS_FOR_ANYONE: ReadonlySet<string> = new Set(['DESEMBOLA_HELLO', 'DESEMBOLA_START', 'SEAT_OK']);

/** Sala em que qualquer celular muda o estado (só celulares; no Desembola só quem conduz muda). */
const sharedByPhones = (state: GameRoom) => state.connectionMode === 'multi' && state.activeGame !== 'desembola';

/** Espera antes de reter a sala mexida por outro celular: um cronômetro correndo não vira uma cópia por segundo. */
const RETAIN_DELAY_MS = 2000;

export class CloudPartyTransport {
  private client: MqttClient | null = null;
  private brokerList: string[];
  private currentBrokerIndex = 0;
  private roomCode: string;
  private clientId: string;
  private isHost: boolean;
  private isPad: boolean;
  private topic: string;
  private isDestroyed = false;
  private broadcastChannel: BroadcastChannel | null = null;
  private serverWs: WebSocket | null = null;
  private wsReconnectAttempts = 0;
  private wsReconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private pingInterval: ReturnType<typeof setInterval> | null = null;
  private status: TransportStatus = 'connecting';
  private lastKnownState: GameRoom | null = null;
  private lastTickSyncAt = 0;
  private pendingMessages: CloudPartyMessage[] = [];
  private savedAt: number;
  /** Data do último estado que este aparelho deixou retido no servidor de mensagens. */
  private retainedAt = 0;
  private retainTimer: ReturnType<typeof setTimeout> | null = null;
  private offerTimer: ReturnType<typeof setTimeout> | null = null;

  private onStatusChange?: (status: TransportStatus, details?: string) => void;
  private onReady?: () => void;
  private onStateUpdate?: (state: GameRoom) => void;
  private onJoinRequest?: CloudPartyTransportOptions['onJoinRequest'];
  private onPlayerAction?: CloudPartyTransportOptions['onPlayerAction'];
  private onClientPing?: CloudPartyTransportOptions['onClientPing'];
  private acceptsState?: CloudPartyTransportOptions['acceptsState'];

  constructor(options: CloudPartyTransportOptions) {
    this.roomCode = (options.roomCode || 'RODA').toUpperCase().trim();
    this.clientId = options.clientId;
    this.isHost = options.isHost;
    this.isPad = options.isPad === true;
    this.lastKnownState = options.initialState || null;
    this.savedAt = options.savedAt || 0;
    this.brokerList = getAllBrokerEndpoints();
    this.topic = getRoomMqttTopic(this.roomCode);

    this.onStatusChange = options.onStatusChange;
    this.onReady = options.onReady;
    this.onStateUpdate = options.onStateUpdate;
    this.onJoinRequest = options.onJoinRequest;
    this.onPlayerAction = options.onPlayerAction;
    this.onClientPing = options.onClientPing;
    this.acceptsState = options.acceptsState;

    this.initLocalBroadcast();
    this.initServerWebSocket();
    this.connectMqtt();

    // Start periodic heartbeat / state refresh
    this.startHeartbeat();
  }

  private updateStatus(status: TransportStatus, details?: string) {
    this.status = status;
    if (this.onStatusChange) {
      try {
        this.onStatusChange(status, details);
      } catch {
        // ignore callback errors
      }
    }
  }

  /**
   * Troca de papel sem reconectar (modo só celulares e Desembola). A sala entregue aqui é publicada por quem conduz,
   * então a mensagem retida no servidor de mensagens é sempre a mais nova.
   */
  public setHost(isHost: boolean, state?: GameRoom) {
    if (this.isHost === isHost) return;
    if (!isHost && state) this.publishStateUpdate(state);
    this.isHost = isHost;
    if (isHost && state) this.publishStateUpdate(state);
  }

  /**
   * A sala que este aparelho reenvia a quem pedir. Quando ela veio de outro celular, também passa a ser a mensagem
   * retida: quem recarregar recebe a partida de agora mesmo se este aparelho estiver com a tela apagada.
   */
  public keepState(state: GameRoom) {
    this.lastKnownState = state;
    if (!this.isHost || this.retainTimer || (state.lastUpdated || 0) <= this.retainedAt) return;
    this.retainTimer = setTimeout(() => {
      this.retainTimer = null;
      const latest = this.lastKnownState;
      if (this.isHost && latest && (latest.lastUpdated || 0) > this.retainedAt && this.client?.connected) this.sendEcho(latest);
    }, RETAIN_DELAY_MS);
  }

  private sendEcho(state: GameRoom) {
    this.sendDirectMessage({
      type: 'ROOM_STATE_UPDATE', roomCode: this.roomCode, state, senderId: this.clientId, echo: true, timestamp: Date.now()
    });
  }

  /** Quem conduz (re)conectou. Só celulares: os outros podem ter jogado enquanto a tela dele estava apagada. */
  private announce(state: GameRoom) {
    if (sharedByPhones(state)) this.sendEcho(state);
    else this.publishStateUpdate(state);
  }

  /** Quem conduz voltou com uma sala velha: um dos celulares devolve a mais nova. */
  private offerNewer() {
    if (this.isHost || this.offerTimer) return;
    this.offerTimer = setTimeout(() => {
      this.offerTimer = null;
      if (this.lastKnownState) this.publishStateUpdate(this.lastKnownState);
    }, 100 + Math.random() * 500);
  }

  public getStatus(): TransportStatus {
    return this.status;
  }

  public getTopic(): string {
    return this.topic;
  }

  private initLocalBroadcast() {
    if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return;
    try {
      this.broadcastChannel = new BroadcastChannel(`roda_cloud_sync_${this.roomCode}`);
      this.broadcastChannel.onmessage = (event) => {
        if (!event?.data) return;
        this.handleIncomingMessage(event.data);
      };
    } catch {
      // BroadcastChannel might fail in private windows or strict sandboxes
    }
  }

  private initServerWebSocket() {
    if (typeof window === 'undefined') return;
    // Sem servidor próprio (ex.: Vercel estático) não há /ws: evita o erro de conexão e segue só com MQTT/BroadcastChannel.
    void isRoomApiAvailable().then((available) => {
      if (available && !this.isDestroyed) this.openServerWebSocket();
    });
  }

  private openServerWebSocket() {
    try {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${proto}//${window.location.host}/ws?roomId=${this.roomCode}`;
      const ws = new WebSocket(wsUrl);

      ws.onopen = () => {
        if (this.isDestroyed) {
          ws.close();
          return;
        }
        this.serverWs = ws;
        this.wsReconnectAttempts = 0;
        this.updateStatus('connected', `Conectado na sala (${this.roomCode})`);

        if (this.isHost && this.lastKnownState) {
          try {
            ws.send(
              JSON.stringify({
                type: 'UPDATE_STATE',
                roomId: this.roomCode,
                writeKey: roomWriteKey(),
                state: this.lastKnownState
              })
            );
          } catch {
            // ignore
          }
        } else {
          this.sendClientPing();
        }

        // Flush any queued messages over WebSocket
        if (this.pendingMessages.length > 0) {
          for (const pending of this.pendingMessages) {
            try {
              if (pending.type === 'PLAYER_JOIN_REQUEST' || pending.type === 'PLAYER_ACTION') {
                ws.send(
                  JSON.stringify({
                    type: 'DISPATCH_ACTION',
                    roomId: this.roomCode,
                    action: pending,
                    ...(pending.type === 'PLAYER_JOIN_REQUEST' ? { writeKey: roomWriteKey() } : {})
                  })
                );
              }
            } catch {
              // ignore
            }
          }
        }
        this.onReady?.();
      };

      ws.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data);
          if (parsed.type === 'ROOM_SYNC' && parsed.state) {
            this.handleIncomingMessage({
              type: 'ROOM_STATE_UPDATE',
              roomCode: this.roomCode,
              state: parsed.state,
              timestamp: parsed.state.lastUpdated || Date.now()
            });
          } else if (parsed.type === 'TIMER_TICK' && Array.isArray(parsed.patch)) {
            this.handleIncomingMessage({ ...parsed, roomCode: this.roomCode });
          } else if (parsed.type === 'REQUEST_HOST_STATE' && this.isHost) {
            this.forceSync();
          } else if (parsed.type === 'ACTION' && parsed.action) {
            this.handleIncomingMessage(parsed.action);
          }
        } catch {
          // ignore parsing error
        }
      };

      ws.onerror = () => {
        // Silently handled
      };

      ws.onclose = () => {
        if (this.serverWs === ws) this.serverWs = null;
        this.scheduleServerWsReconnect();
      };
    } catch {
      // Local WS might not be reachable
      this.scheduleServerWsReconnect();
    }
  }

  /** O WebSocket do servidor caiu (servidor reiniciou, Wi-Fi oscilou): tenta de novo com espera crescente. */
  private scheduleServerWsReconnect() {
    if (this.isDestroyed || this.wsReconnectTimer || typeof window === 'undefined') return;
    const delay = wsReconnectDelay(this.wsReconnectAttempts);
    this.wsReconnectAttempts += 1;
    this.wsReconnectTimer = setTimeout(() => {
      this.wsReconnectTimer = null;
      if (!this.isDestroyed && !this.serverWs) this.openServerWebSocket();
    }, delay);
  }

  private async connectMqtt() {
    if (this.isDestroyed) return;
    const config = getMqttConfig();
    const brokerUrl = this.brokerList[this.currentBrokerIndex] || config.primaryBrokerUrl;
    
    let brokerHost = 'broker';
    try {
      brokerHost = new URL(brokerUrl).hostname;
    } catch {
      // ignore
    }
    
    this.updateStatus('connecting', `Conectando via ${brokerHost}...`);

    try {
      const randomId = Math.random().toString(36).substring(2, 8);
      const cleanClientId = `rdb_${this.isHost ? 'host' : 'cli'}_${randomId}`;

      const clientOptions: IClientOptions = {
        clientId: cleanClientId,
        clean: true,
        connectTimeout: config.connectTimeoutMs,
        reconnectPeriod: config.reconnectPeriodMs,
        keepalive: config.keepaliveSec
      };

      if (config.username) {
        clientOptions.username = config.username;
      }
      if (config.password) {
        clientOptions.password = config.password;
      }

      const { default: mqtt } = await import('mqtt');
      if (this.isDestroyed) return;
      const client = mqtt.connect(brokerUrl, clientOptions);
      this.client = client;

      client.on('connect', () => {
        if (this.isDestroyed) {
          client.end();
          return;
        }
        // Subscribe to room topic
        client.subscribe(this.topic, { qos: 0 }, (err) => {
          if (!err && !this.isDestroyed && this.client === client) {
            this.updateStatus('connected', `Conectado à nuvem (${this.roomCode})`);
            // Flush any queued messages first
            if (this.pendingMessages.length > 0) {
              const queue = [...this.pendingMessages];
              this.pendingMessages = [];
              for (const msg of queue) {
                try {
                  client.publish(this.topic, JSON.stringify(msg), { qos: 0, retain: false });
                } catch {
                  // ignore
                }
              }
            }

            if (!this.isHost) {
              // Clients request sync immediately
              this.requestSync();
            } else if (this.lastKnownState) {
              // Host broadcasts latest snapshot with retain: true
              this.announce(this.lastKnownState);
            }
            this.onReady?.();
          }
        });
      });

      client.on('message', (_receivedTopic, payload, packet) => {
        try {
          const str = payload.toString();
          const data = JSON.parse(str);
          if (packet?.retain && data?.state && sharedByPhones(data.state) &&
            (data.state.lastUpdated || 0) < Math.max(this.savedAt, this.lastKnownState?.lastUpdated || 0)) return;
          this.handleIncomingMessage(data);
        } catch {
          // ignore corrupted messages
        }
      });

      client.on('error', () => {
        this.tryNextBroker();
      });

      client.on('offline', () => {
        if (!this.isDestroyed && this.status !== 'connecting') {
          this.updateStatus('reconnecting', 'Tentando reconectar...');
        }
      });
    } catch {
      this.tryNextBroker();
    }
  }

  private tryNextBroker() {
    if (this.isDestroyed) return;
    if (this.client) {
      try {
        this.client.end(true);
      } catch {
        // ignore
      }
      this.client = null;
    }

    if (this.brokerList.length > 0) {
      this.currentBrokerIndex = (this.currentBrokerIndex + 1) % this.brokerList.length;
    }
    this.updateStatus('reconnecting', 'Alternando servidor em nuvem...');

    window.setTimeout(() => {
      if (!this.isDestroyed) {
        this.connectMqtt();
      }
    }, 1200);
  }

  private startHeartbeat() {
    if (this.pingInterval) clearInterval(this.pingInterval);
    this.pingInterval = setInterval(() => {
      if (this.isDestroyed) return;
      if (!this.isHost) {
        // Periodically ping host to maintain freshness
        this.sendClientPing();
      }
    }, 5000);
  }

  private handleIncomingMessage(msg: any) {
    if (!msg || typeof msg !== 'object') return;
    const msgRoom = String(msg.roomCode || '').toUpperCase().trim();
    if (msgRoom && msgRoom !== this.roomCode) {
      return;
    }

    switch (msg.type) {
      case 'CLIENT_PING':
      case 'HELLO_HOST': {
        if (this.isHost) {
          // Notify Host of client ping
          if (this.onClientPing) {
            this.onClientPing({
              clientId: msg.clientId,
              playerName: msg.playerName,
              avatar: msg.avatar
            });
          }
          if (msg.type === 'HELLO_HOST') this.forceSync();
        }
        break;
      }

      case 'REQUEST_SYNC': {
        if (this.isHost && this.lastKnownState) {
          this.sendDirectMessage({
            type: 'ROOM_STATE_UPDATE',
            roomCode: this.roomCode,
            state: this.lastKnownState,
            senderId: this.clientId,
            ...(sharedByPhones(this.lastKnownState) ? { to: msg.clientId } : {}),
            timestamp: Date.now()
          });
        }
        break;
      }

      case 'HOST_PONG':
      case 'ROOM_STATE_UPDATE': {
        if (msg.state && typeof msg.state === 'object') {
          const at = msg.state.lastUpdated || 0;
          const known = this.lastKnownState?.lastUpdated || 0;
          if ((msg.echo || (msg.to && msg.to !== this.clientId)) && at <= known) {
            if (at < known && msg.echo) this.offerNewer();
            return;
          }
          if (at >= known && this.offerTimer) {
            clearTimeout(this.offerTimer);
            this.offerTimer = null;
          }
          if (msg.to) this.lastKnownState = msg.state as GameRoom;
          else if (this.acceptsState?.(msg.state as GameRoom) !== false &&
            (!this.lastKnownState || (msg.state.lastUpdated || 0) >= (this.lastKnownState.lastUpdated || 0))) {
            this.lastKnownState = msg.state as GameRoom;
          }
          if (this.onStateUpdate) {
            this.onStateUpdate(msg.state as GameRoom);
          }
        }
        break;
      }

      case 'TIMER_TICK': {
        // so o cronometro andou: aplica o patch sobre o ultimo estado completo (ver timerTick.ts)
        if (this.isHost || !Array.isArray(msg.patch)) break;
        const res = applyTimerTickToState(this.lastKnownState, msg);
        if (res.kind === 'applied') {
          this.lastKnownState = res.state;
          this.onStateUpdate?.(res.state);
        } else if (res.kind === 'needs-sync' && Date.now() - this.lastTickSyncAt > 3000) {
          this.lastTickSyncAt = Date.now();
          this.requestSync();
        }
        break;
      }

      case 'PLAYER_JOIN_REQUEST': {
        if (this.isHost && this.onJoinRequest) {
          this.onJoinRequest({
            clientId: msg.clientId,
            playerName: msg.playerName,
            avatar: msg.avatar,
            color: msg.color,
            role: msg.role,
            fixedPlayerId: msg.fixedPlayerId
          });
        }
        break;
      }

      case 'PLAYER_ACTION': {
        if ((this.isHost || ACTIONS_FOR_ANYONE.has(msg.actionType)) && this.onPlayerAction) {
          this.onPlayerAction({
            clientId: msg.clientId,
            playerId: msg.playerId,
            actionType: msg.actionType,
            payload: msg.payload
          });
        }
        break;
      }

      default:
        break;
    }
  }

  private sendDirectMessage(msg: CloudPartyMessage) {
    const raw = JSON.stringify(msg);
    const liveSocket = this.serverWs?.readyState === WebSocket.OPEN ? this.serverWs : null;
    const localControllerUpdate = !!liveSocket && !this.isHost && msg.type === 'ROOM_STATE_UPDATE';

    // 1. Send via MQTT Cloud with retain: true for Host state snapshots
    if (!localControllerUpdate && this.client && this.client.connected) {
      try {
        const isRetained = Boolean(this.isHost && msg.type === 'ROOM_STATE_UPDATE');
        this.client.publish(this.topic, raw, { qos: 0, retain: isRetained });
        if (isRetained && msg.type === 'ROOM_STATE_UPDATE') this.retainedAt = msg.state.lastUpdated || 0;
      } catch {
        // ignore
      }
    } else if (msg.type === 'PLAYER_JOIN_REQUEST' || msg.type === 'PLAYER_ACTION') {
      if (msg.type === 'PLAYER_JOIN_REQUEST') this.cancelJoinRequest();
      this.pendingMessages.push(msg);
      if (this.pendingMessages.length > 15) {
        this.pendingMessages.shift();
      }
    }

    // 2. Send via Local BroadcastChannel
    if (!localControllerUpdate && this.broadcastChannel) {
      try {
        this.broadcastChannel.postMessage(msg);
      } catch {
        // ignore
      }
    }

    // 3. Send via Server WebSocket if present
    if (this.serverWs && this.serverWs.readyState === WebSocket.OPEN) {
      try {
        if (msg.type === 'ROOM_STATE_UPDATE') {
          this.serverWs.send(
            JSON.stringify({
              type: this.isHost ? 'UPDATE_STATE' : 'CONTROLLER_UPDATE',
              roomId: this.roomCode,
              writeKey: roomWriteKey(),
              ...(this.isHost ? {} : { clientId: this.clientId, isPad: this.isPad }),
              state: msg.state
            })
          );
        } else if (msg.type === 'TIMER_TICK') {
          if (this.isHost) this.serverWs.send(JSON.stringify({ ...msg, roomId: this.roomCode, writeKey: roomWriteKey() }));
        } else if (msg.type === 'REQUEST_SYNC') {
          this.serverWs.send(JSON.stringify({ type: 'REQUEST_STATE' }));
        } else if (msg.type === 'CLIENT_PING' || msg.type === 'PLAYER_JOIN_REQUEST' || msg.type === 'PLAYER_ACTION') {
          this.serverWs.send(
            JSON.stringify({
              type: 'DISPATCH_ACTION',
              roomId: this.roomCode,
              action: msg,
              ...(msg.type === 'PLAYER_JOIN_REQUEST' ? { writeKey: roomWriteKey() } : {})
            })
          );
        }
      } catch {
        // ignore
      }
    }
  }

  /**
   * TV: so um cronometro andou. Manda o patch (dezenas de bytes) em vez da sala inteira; sem POST,
   * porque o servidor aplica o mesmo patch na sala guardada.
   */
  public publishTimerTick(baseTs: number | undefined, state: GameRoom, patch: TimerPatch) {
    if (!baseTs) {
      this.publishStateUpdate(state);
      return;
    }
    this.lastKnownState = state;
    this.retainedAt = state.lastUpdated || 0; // só o cronômetro andou: não vale uma mensagem inteira
    this.sendDirectMessage({
      type: 'TIMER_TICK',
      roomCode: this.roomCode,
      baseTs,
      lastUpdated: state.lastUpdated || Date.now(),
      patch,
      timestamp: Date.now()
    });
  }

  /**
   * Published by the Host (TV) when room state updates.
   */
  public publishStateUpdate(state: GameRoom) {
    this.lastKnownState = state;
    this.sendDirectMessage({
      type: 'ROOM_STATE_UPDATE',
      roomCode: this.roomCode,
      state,
      senderId: this.clientId,
      timestamp: Date.now()
    });

    // Also persist to server REST endpoint
    if (this.isHost && this.serverWs?.readyState !== WebSocket.OPEN) {
      postToApi(`/api/rooms/${this.roomCode}/state`, state, { 'X-Room-Write-Key': roomWriteKey() });
    }
  }

  /**
   * Dispatched by a Mobile Controller when requesting to join a room.
   */
  public sendJoinRequest(player: {
    name: string;
    avatar?: string;
    color?: string;
    role?: 'player' | 'master';
    fixedPlayerId?: string;
  }) {
    this.sendDirectMessage({
      type: 'PLAYER_JOIN_REQUEST',
      roomCode: this.roomCode,
      clientId: this.clientId,
      playerName: player.name,
      avatar: player.avatar,
      color: player.color,
      role: player.role,
      fixedPlayerId: player.fixedPlayerId,
      timestamp: Date.now()
    });
  }

  public cancelJoinRequest() {
    this.pendingMessages = this.pendingMessages.filter((msg) => msg.type !== 'PLAYER_JOIN_REQUEST');
  }

  /**
   * Dispatched by a Mobile Controller for in-game actions (buzz, guess, reaction).
   */
  public sendPlayerAction(playerId: string, actionType: string, payload?: Record<string, unknown>) {
    this.sendDirectMessage({
      type: 'PLAYER_ACTION',
      roomCode: this.roomCode,
      clientId: this.clientId,
      playerId,
      actionType,
      payload,
      timestamp: Date.now()
    });
  }

  /**
   * Sends a lightweight ping to the Host.
   */
  public sendClientPing(playerName?: string, avatar?: string) {
    this.sendDirectMessage({
      type: 'CLIENT_PING',
      clientId: this.clientId,
      playerName,
      avatar,
      timestamp: Date.now()
    });
  }

  /**
   * Explicitly requests the Host to resend the latest state.
   */
  public requestSync() {
    this.sendDirectMessage({
      type: 'REQUEST_SYNC',
      clientId: this.clientId,
      roomCode: this.roomCode,
      timestamp: Date.now()
    });
  }

  /**
   * Force synchronization triggered by user click on [ 🔄 Forçar Sincronização ].
   */
  public forceSync() {
    if (this.isHost && this.lastKnownState) {
      this.announce(this.lastKnownState);
    } else {
      this.requestSync();
    }
  }

  /**
   * Clean up connections and listeners.
   */
  public destroy() {
    this.isDestroyed = true;
    if (this.retainTimer) clearTimeout(this.retainTimer);
    if (this.offerTimer) clearTimeout(this.offerTimer);
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
    if (this.client) {
      try {
        this.client.end(true);
      } catch {
        // ignore
      }
      this.client = null;
    }
    if (this.broadcastChannel) {
      try {
        this.broadcastChannel.close();
      } catch {
        // ignore
      }
      this.broadcastChannel = null;
    }
    if (this.wsReconnectTimer) {
      clearTimeout(this.wsReconnectTimer);
      this.wsReconnectTimer = null;
    }
    if (this.serverWs) {
      try {
        this.serverWs.close();
      } catch {
        // ignore
      }
      this.serverWs = null;
    }
  }
}
