import React, { useState, useEffect, useRef } from 'react';
import { GameRoom } from '../../types/game';
import {
  PartyRole,
  QuickSelectSeatOption,
  getUnclaimedQuickSelectPlayers,
  checkJoinName,
  sanitizeRoomCode
} from '../../utils/partyNetworkEngine';
import { saveLastSelectedAvatar } from '../../utils/retroAvatars';
import { WhoAreYouCard } from '../WhoAreYouCard';
import { JOIN_COPY } from '../joinCopy';
import { pickStarterAvatar } from '../../utils/avatarChoice';
import { DEFAULT_AVATAR } from '../../utils/avatarCatalog';
import { sounds } from '../../utils/soundEffects';
import { RdbLogo } from '../rdb/RdbLogo';
import { IconText } from '../rdb/rdbIcons';

export interface ScreenMobileJoinProps {
  room: GameRoom;
  currentClientId: string;
  connectionStatus?: 'Connected' | 'Reconnecting' | 'Offline';
  initialRoomCodeFromUrl?: string;
  hasQrRoomParam?: boolean;
  onJoinSession: (params: {
    roomCode: string;
    playerName: string;
    avatar?: string;
    role: PartyRole;
    fixedPlayerId?: string;
    color?: string;
  }) => void;
  onSwitchToHostMode?: () => void;
  onForceSync?: () => void;
}

export const ScreenMobileJoin: React.FC<ScreenMobileJoinProps> = ({
  room,
  currentClientId,
  connectionStatus = 'Connected',
  initialRoomCodeFromUrl,
  hasQrRoomParam = false,
  onJoinSession,
  onSwitchToHostMode,
  onForceSync
}) => {
  const [roomCode, setRoomCode] = useState<string>(() =>
    sanitizeRoomCode(initialRoomCodeFromUrl || room.roomId || 'BOBO')
  );
  const [playerName, setPlayerName] = useState<string>('');
  const [chosenAvatar, setChosenAvatar] = useState<string>();
  const [selectedColor, setSelectedColor] = useState<string>('#17B8B8');
  const [selectedFixedPlayerId, setSelectedFixedPlayerId] = useState<string | undefined>(
    undefined
  );
  const [selectedRole, setSelectedRole] = useState<PartyRole>('player');
  // Ninguém entra sem cara: começa com o último avatar usado ou um sorteado que ninguém da sala tem.
  const [starterAvatar, setStarterAvatar] = useState<string>(() => pickStarterAvatar(room.players));
  // a sala chegou ou mudou e alguém já usa a figura sorteada: sorteia outra livre
  useEffect(() => {
    if (room.players.some((p) => p.avatar === starterAvatar)) setStarterAvatar(pickStarterAvatar(room.players));
  }, [room.players, starterAvatar]);
  const [isConnecting, setIsConnecting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pasteFeedback, setPasteFeedback] = useState<string | null>(null);

  const nameInputRef = useRef<HTMLInputElement | null>(null);

  const quickSelectOptions: QuickSelectSeatOption[] = getUnclaimedQuickSelectPlayers(
    room,
    currentClientId
  );
  const matchedSeat = quickSelectOptions.find(
    (seat) => seat.name.toLowerCase() === playerName.trim().toLowerCase()
  );
  // Amigo da casa mantém o avatar dele; os outros ficam com o sorteado até trocar.
  const selectedAvatar = chosenAvatar ?? (matchedSeat ? matchedSeat.avatar || DEFAULT_AVATAR : starterAvatar);
  const avatarToSend = chosenAvatar ?? (matchedSeat ? undefined : starterAvatar);

  // If opened via QR Code with ?room=XXXX, focus straight on the name input
  useEffect(() => {
    if (hasQrRoomParam && nameInputRef.current) {
      nameInputRef.current.focus();
    }
  }, [hasQrRoomParam]);

  const handlePasteCode = async () => {
    sounds.playTick();
    setErrorMessage(null);
    try {
      if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
        const clipText = await navigator.clipboard.readText();
        const cleaned = sanitizeRoomCode(clipText);
        if (cleaned) {
          setRoomCode(cleaned);
          setPasteFeedback(JOIN_COPY.pasted);
          window.setTimeout(() => setPasteFeedback(null), 2000);
          return;
        }
      }
      setPasteFeedback(JOIN_COPY.pasteFailed);
      window.setTimeout(() => setPasteFeedback(null), 2000);
    } catch {
      setPasteFeedback(JOIN_COPY.pasteFailed);
      window.setTimeout(() => setPasteFeedback(null), 2000);
    }
  };

  const handleSelectQuickSeat = (seat: QuickSelectSeatOption) => {
    sounds.playSuccess();
    setErrorMessage(null);
    setPlayerName(seat.name);
    setChosenAvatar(undefined);
    setSelectedColor(seat.color);
    setSelectedFixedPlayerId(seat.fixedPlayerId);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = sanitizeRoomCode(roomCode);
    const cleanName = playerName.trim();

    if (cleanCode.length < 3) {
      sounds.playBuzzer();
      setErrorMessage(JOIN_COPY.errorCode);
      return;
    }

    if (!cleanName) {
      sounds.playBuzzer();
      setErrorMessage(JOIN_COPY.errorName);
      nameInputRef.current?.focus();
      return;
    }

    // nome repetido ou de IA nao toma o lugar de ninguem: avisa e sugere "Carla 2"
    const nameCheck = checkJoinName(cleanCode === room.roomId ? room : { players: [] }, cleanName, currentClientId);
    if (!nameCheck.ok) {
      sounds.playBuzzer();
      if (nameCheck.suggestion) setPlayerName(nameCheck.suggestion);
      setErrorMessage(
        nameCheck.suggestion
          ? JOIN_COPY.nameTaken(nameCheck.message, nameCheck.suggestion)
          : nameCheck.message
      );
      return;
    }

    setErrorMessage(null);
    setIsConnecting(true);
    sounds.playPowerup();

    if (chosenAvatar) saveLastSelectedAvatar(chosenAvatar);

    window.setTimeout(() => {
      onJoinSession({
        roomCode: cleanCode,
        playerName: cleanName,
        avatar: avatarToSend,
        role: selectedRole,
        fixedPlayerId: selectedFixedPlayerId,
        color: selectedColor
      });
      setIsConnecting(false);
    }, 120);
  };

  const isOnline = connectionStatus === 'Connected';

  return (
    <div
      data-testid="screen-mobile-join"
      className="rdb-mobile-join min-h-[100dvh] bg-[#07080d] text-white p-4 flex flex-col justify-between max-w-md mx-auto gap-4 select-none"
    >
      {/* 1. Header Compacto do Portal */}
      <div className="space-y-2.5">
        <header className="bg-slate-900/80 backdrop-blur-md border border-slate-800 rounded-2xl px-3.5 py-3 flex flex-wrap items-center justify-between gap-2 shadow-lg">
          <div className="flex items-center gap-2 min-w-0 shrink-0">
            <span className="flex items-center gap-2 min-w-0 font-anton text-sm sm:text-base tracking-wider uppercase text-cyan-300 drop-shadow-[0_0_10px_rgba(6,182,212,0.5)]">
              <RdbLogo variant="inline" className="h-5 w-auto max-w-[116px] shrink-0" />
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-1.5 ml-auto">
            {onForceSync && (
              <button
                type="button"
                data-testid="mobile-join-force-sync-btn"
                onClick={() => {
                  sounds.playTick();
                  onForceSync();
                }}
                className="min-h-[44px] px-3 py-2 rounded-full border border-cyan-400/50 bg-cyan-950/60 hover:bg-cyan-400 hover:text-black text-cyan-300 text-[11px] font-mono-code font-bold uppercase cursor-pointer transition-colors"
                title="Forçar sincronização com a TV"
              >
                Sincronizar
              </button>
            )}
            <span
              data-testid="mobile-join-network-status"
              className={`px-2.5 py-1.5 rounded-full text-[11px] font-mono-code font-bold shrink-0 border ${
                isOnline
                  ? 'bg-emerald-950/70 border-emerald-500/50 text-emerald-300'
                  : 'bg-amber-950/70 border-amber-500/50 text-amber-300 animate-pulse'
              }`}
            >
              {isOnline ? `Sala ${roomCode} OK` : `Buscando ${roomCode}...`}
            </span>
          </div>
        </header>

        <p className="text-xs text-slate-300 text-center px-2 leading-relaxed">
          {JOIN_COPY.intro}
        </p>
      </div>

      {/* 2. Card Principal de Conexão (Formulário Robusto) */}
      <form
        onSubmit={handleSubmit}
        data-testid="mobile-join-form"
        className="bg-slate-900/90 border-2 border-cyan-500/40 rounded-2xl p-5 shadow-2xl space-y-5 my-auto"
      >
        {/* Campo 1 — Código da Sessão (Session Code) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label
              htmlFor="mobile-join-room-code"
              className="text-xs font-mono-code font-black uppercase tracking-wider text-slate-200"
            >
              {JOIN_COPY.codeLabel}
            </label>
            <button
              type="button"
              data-testid="mobile-join-paste-code-btn"
              onClick={handlePasteCode}
              className="min-h-[44px] px-2.5 py-2 text-xs font-mono-code font-bold text-cyan-400 hover:text-cyan-300 transition-colors cursor-pointer flex items-center gap-1"
            >
              <span>{pasteFeedback || JOIN_COPY.paste}</span>
            </button>
          </div>

          <div className="relative">
            <input
              id="mobile-join-room-code"
              data-testid="mobile-join-room-code-input"
              type="text"
              value={roomCode}
              onChange={(e) => {
                setRoomCode(sanitizeRoomCode(e.target.value));
                if (errorMessage) setErrorMessage(null);
              }}
              maxLength={6}
              placeholder="BOBO"
              autoComplete="off"
              className="w-full text-center font-mono text-3xl md:text-4xl font-black tracking-[0.35em] uppercase bg-slate-950 border-2 border-slate-800 focus:border-cyan-400 focus:outline-none rounded-xl py-4 text-white placeholder:text-slate-700 transition-colors"
            />
            <span className="absolute right-3.5 top-1/2 -translate-y-1/2 px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-xs font-mono text-slate-500 pointer-events-none">
              #
            </span>
          </div>

          {hasQrRoomParam && (
            <div
              data-testid="mobile-join-qr-badge"
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-950/80 border border-emerald-500/50 text-emerald-300 text-[11px] font-mono-code font-bold"
            >
              <span><IconText icon="check">Sala encontrada pelo QR Code</IconText></span>
            </div>
          )}

          <p className="text-[11px] text-slate-400 font-mono-code">
            {JOIN_COPY.codeHint}
          </p>
        </div>

        {/* Campo 2 — Quem é você: a cara e o nome juntos */}
        <div className="pt-1 border-t border-slate-800/80">
          <WhoAreYouCard
            testIdPrefix="mobile-join"
            seatTestId={(id) => `mobile-join-seat-pill-${id}`}
            playerName={playerName}
            onNameChange={(name) => {
              setPlayerName(name);
              setSelectedFixedPlayerId(undefined);
              if (errorMessage) setErrorMessage(null);
            }}
            quickSelectOptions={quickSelectOptions}
            onSelectSeat={handleSelectQuickSeat}
            selectedAvatar={selectedAvatar}
            onSelectAvatar={setChosenAvatar}
            nameInputRef={nameInputRef}
          />
        </div>

        {/* Seletor de Papel na Sala (Modo Individual vs. Controle Mestre) */}
        <div className="space-y-1.5 pt-1 border-t border-slate-800/80">
          <div className="text-[10px] font-mono-code text-slate-400 uppercase font-bold">
            {JOIN_COPY.roleLabel}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="mobile-join-role-player"
              onClick={() => {
                sounds.playTick();
                setSelectedRole('player');
              }}
              className={`min-h-[44px] py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                selectedRole === 'player'
                  ? 'border-cyan-400 bg-cyan-950/60 text-cyan-200 shadow-[0_0_12px_rgba(6,182,212,0.25)]'
                  : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:text-white'
              }`}
            >
              <span>{JOIN_COPY.rolePlayer}</span>
            </button>

            <button
              type="button"
              data-testid="mobile-join-role-master"
              onClick={() => {
                sounds.playTick();
                setSelectedRole('master');
              }}
              className={`min-h-[44px] py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                selectedRole === 'master'
                  ? 'border-amber-400 bg-amber-950/60 text-amber-200 shadow-[0_0_12px_rgba(251,191,36,0.25)]'
                  : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:text-white'
              }`}
            >
              <span>{JOIN_COPY.roleMaster}</span>
            </button>
          </div>
        </div>

        {errorMessage && (
          <div
            data-testid="mobile-join-error"
            className="p-3 rounded-xl bg-rose-950/80 border border-rose-500/70 text-rose-200 text-xs font-mono-code font-bold text-center"
          >
            {errorMessage}
          </div>
        )}

        {/* Botão Principal de Ação (CTA) */}
        <button
          type="submit"
          data-testid="mobile-join-submit-btn"
          disabled={isConnecting}
          className="w-full py-4 rounded-full font-black text-lg uppercase tracking-wider bg-gradient-to-r from-cyan-500 to-rose-500 text-white shadow-[0_0_25px_rgba(6,182,212,0.4)] hover:brightness-110 active:scale-[0.98] disabled:opacity-60 transition-all cursor-pointer"
        >
          {isConnecting ? JOIN_COPY.submitting : JOIN_COPY.submit}
        </button>
      </form>

      {/* 3. Card Inferior ("Sem código ainda? Crie uma sala como Host") */}
      <div className="bg-slate-900/50 border border-slate-800/80 rounded-2xl p-4 flex flex-col gap-2">
        <div className="font-bold text-xs text-slate-200">
          Sem código ainda? Crie uma sala como Host.
        </div>
        <p className="text-[11px] text-slate-400 leading-relaxed">
          Abra a tela principal na TV ou computador para gerar o código e comandar os jogos.
        </p>
        {onSwitchToHostMode && (
          <button
            type="button"
            data-testid="mobile-join-switch-to-host-btn"
            onClick={() => {
              sounds.playTick();
              onSwitchToHostMode();
            }}
            className="mt-1 py-2.5 px-4 rounded-xl bg-slate-800/90 hover:bg-slate-800 border border-slate-700 hover:border-cyan-400/60 text-cyan-300 text-xs font-mono-code font-bold uppercase tracking-wider transition-all cursor-pointer text-center"
          >
            <IconText icon="arrow-right" after>Abrir modo TV neste aparelho</IconText>
          </button>
        )}
      </div>

    </div>
  );
};
