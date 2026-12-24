import React from 'react';
import { GameRoom, Player } from '../../../types/game';
import { sounds } from '../../../utils/soundEffects';
import { EyeOff, Minus, CheckCircle2, Gavel } from 'lucide-react';
import { safeVibrate } from '../../../utils/hapticFeedback';
import { getActiveTeamIds, getNextTeamId, TEAM_META } from '../../../utils/teamUtils';
import { addDuvidoItem, duvidoThemesWon, duvidoThemeWinner, failDuvidoChallenge, invalidateLastDuvidoItem, normalizeDuvidoAnswer, undoDuvidoItem } from '../../../utils/duvidoScoring';
import { updateActiveRound } from '../../../app/updateActiveRound';
import { IconText } from '../../rdb/rdbIcons';

interface DuvidoControllerProps {
  room: GameRoom;
  player: Player;
  customBid: number;
  onUpdateRoom: (updater: (prev: GameRoom) => GameRoom) => void;
  wrapIfMultiMode: (...args: any[]) => any;
  renderMobileTurnSpotlightBanner: (...args: any[]) => any;
  renderMobileTimerBanner: (...args: any[]) => any;
  setCustomBid: React.Dispatch<React.SetStateAction<number>>;
}

export const DuvidoController: React.FC<DuvidoControllerProps> = ({
  room,
  player,
  customBid,
  onUpdateRoom,
  wrapIfMultiMode,
  renderMobileTurnSpotlightBanner,
  renderMobileTimerBanner,
  setCustomBid
}) => {
  // Mantem o estreitamento de tipos que o bloco tinha dentro do componente original.
  if (!(room.activeGame === 'duvido' && room.duvido)) return null;

    const duvido = room.duvido;
    const isBlindfolded =
      (player.team === 'A' && duvido.blindfoldedPlayers.A === player.id) ||
      (player.team === 'B' && duvido.blindfoldedPlayers.B === player.id);
    const isNegotiator = !isBlindfolded;
    const isMyTurn = duvido.activeTurnTeam === player.team;
    const isChallengedTeam = Boolean(duvido.challengedTeam && player.team === duvido.challengedTeam);
    const updateDuvido = (update: (state: typeof duvido) => typeof duvido) =>
      onUpdateRoom((prev) => updateActiveRound(prev, room, 'duvido', update));

    const handleRaiseBid = () => {
      const nextBid = duvido.currentBid + customBid;
      sounds.playSuccess();
      safeVibrate(50);
      updateDuvido((state) =>
        state.phase === 'AUCTION' && state.activeTurnTeam === player.team && nextBid > state.currentBid
          ? {
              ...state,
              currentBid: nextBid,
              currentBidTeam: player.team,
              activeTurnTeam: getNextTeamId(player.team, getActiveTeamIds(room))
            }
          : state);
    };

    const handleCallDuvido = () => {
      sounds.playAlarm();
      safeVibrate([100, 80, 120]);
      updateDuvido((state) =>
        state.phase === 'AUCTION' && state.activeTurnTeam === player.team && state.currentBidTeam
          ? {
              ...state,
              phase: 'EXECUTION',
              challengedTeam: state.currentBidTeam,
              doubtingTeam: player.team,
              challengedPlayerId: state.blindfoldedPlayers[state.currentBidTeam] || null,
              timerActive: room.timerConfig > 0
            }
          : state);
    };

    const handleAddValid = (answer?: string) => {
      sounds.playSuccess();
      safeVibrate([60, 40, 80]);
      updateDuvido((state) => addDuvidoItem(state, answer));
    };

    const handleDecrementValid = () => {
      sounds.playTick();
      safeVibrate(60);
      updateDuvido(undoDuvidoItem);
    };

    const handleCallInvalid = (invalidate: boolean) => {
      sounds.playBuzzer();
      safeVibrate([150, 100, 150]);
      const finish = invalidate ? invalidateLastDuvidoItem : failDuvidoChallenge;
      const reason = invalidate ? 'ITEM INVÁLIDO!' : 'DESISTÊNCIA!';
      updateDuvido((state) => finish(state, room, `${reason} Ponto para a equipe que duvidou.`));
    };

    const themes = duvidoThemesWon(room);
    const themeWinner = duvidoThemeWinner(room);
    const scoreboard = (
      <div aria-label="Placar da partida" data-testid="duvido-mobile-score" className="flex flex-wrap justify-center gap-x-4 gap-y-1 border border-cyan-400/50 bg-black px-3 py-2 font-mono-code text-xs text-cyan-200">
        {getActiveTeamIds(room).map((team) => (
          <span key={team}>{room.teams[team]?.name || TEAM_META[team].defaultName}: <strong>{room.teams[team]?.score || 0}</strong> <small>· Temas {themes[team] + Number(themeWinner === team)}</small></span>
        ))}
      </div>
    );

    if (isBlindfolded && duvido.phase !== 'EXECUTION' && duvido.phase !== 'RESULT') {
      const activeTeamName = room.teams[duvido.activeTurnTeam]?.name || `Equipe ${duvido.activeTurnTeam}`;
      const bidTeamName = duvido.currentBidTeam ? (room.teams[duvido.currentBidTeam]?.name || `Equipe ${duvido.currentBidTeam}`) : null;
      return wrapIfMultiMode(
        <div className="min-h-[60vh] bg-black p-6 flex flex-col items-center justify-center text-center space-y-5">
          {scoreboard}
          <EyeOff size={72} className="text-amber-400 animate-pulse" />
          <h1 className="font-anton text-4xl text-white uppercase">
            VOCÊ ESTÁ VENDADO!
          </h1>
          <div className="border border-amber-400/50 bg-amber-950/30 px-4 py-2.5 space-y-1 max-w-xs w-full">
            <div className="font-anton text-lg text-amber-300 uppercase">
              Vez de: {activeTeamName}
            </div>
            <div className="font-mono-code text-xs text-cyan-200">
              {duvido.currentBid > 0
                ? `Lance atual: ${duvido.currentBid} itens${bidTeamName ? ` (${bidTeamName})` : ''}`
                : 'Aguardando o primeiro lance...'}
            </div>
          </div>
          <p className="text-sm text-slate-300 max-w-xs">
            Feche os olhos ou vire o celular para baixo. Ouça apenas a voz da sala até ouvir o alarme do "DUVIDO!".
          </p>
        </div>
      );
    }

    return wrapIfMultiMode(
      <div className="bg-[#07080d] p-4 flex flex-col justify-between max-w-md mx-auto space-y-4">
        <div className="space-y-4">
          {duvido.phase === 'RESULT' && duvido.resultWinnerTeam ? (
            <div className="border border-cyan-400/50 bg-black p-3 font-anton text-cyan-200 uppercase">
              {room.teams[duvido.resultWinnerTeam]?.name || TEAM_META[duvido.resultWinnerTeam].defaultName} vence o tema
            </div>
          ) : renderMobileTurnSpotlightBanner()}
          {duvido.phase === 'EXECUTION' && renderMobileTimerBanner()}
          {scoreboard}

          {/* Secret Category only for Negotiators */}
          <div className="border-2 border-rose-500 bg-rose-950/40 p-4 space-y-1">
            <span className="text-[10px] font-mono-code font-bold uppercase text-rose-300">
              CATEGORIA SECRETA DO LEILÃO:
            </span>
            <div className="font-anton text-xl text-white uppercase">
              "{duvido.roundData.categoria_secreta}"
            </div>
            <div className="text-xs text-cyan-300 font-mono-code">
              Lance Atual: {duvido.currentBid} itens
            </div>
          </div>

          {duvido.phase === 'AUCTION' && (
            <div className="border-2 border-cyan-400 bg-black p-4 space-y-4">
              <span className="text-xs font-anton text-cyan-300 uppercase tracking-wide block">
                {isMyTurn ? <IconText icon="arrow-right">SUA VEZ DE DAR O LANCE NO LEILÃO!</IconText> : 'Aguardando lance do rival...'}
              </span>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCustomBid(Math.max(1, customBid - 1))}
                  className="w-12 h-12 bg-slate-800 text-white font-anton text-xl border border-slate-700"
                >
                  -
                </button>
                <div className="flex-1 text-center font-anton text-3xl text-white">
                  +{customBid}
                </div>
                <button
                  onClick={() => setCustomBid(customBid + 1)}
                  className="w-12 h-12 bg-slate-800 text-white font-anton text-xl border border-slate-700"
                >
                  +
                </button>
              </div>

              <button
                onClick={handleRaiseBid}
                disabled={!isMyTurn}
                className="w-full py-3.5 border-2 border-cyan-300 bg-cyan-400 disabled:opacity-40 text-black font-anton text-base uppercase tracking-wider"
              >
                AUMENTAR APOSTA PARA {duvido.currentBid + customBid} ITENS
              </button>

              <button
                onClick={handleCallDuvido}
                disabled={!isMyTurn || duvido.currentBid <= 0}
                className="w-full py-4 border-2 border-rose-500 bg-rose-600 disabled:opacity-40 text-white font-anton text-xl uppercase tracking-widest shadow-neon-rose"
              >
                <IconText icon="siren">DUVIDO!</IconText>
              </button>
            </div>
          )}

          {duvido.phase === 'EXECUTION' && (
            isChallengedTeam ? (
              /* Screen for the challenged team on the berlinda (no answers shown to prevent cheating) */
              <div className="border-2 border-amber-400 bg-amber-950/40 p-4 space-y-3 text-center rounded-lg shadow-lg">
                <div className="text-xs font-mono-code text-amber-300 font-bold uppercase tracking-wider">
                  <IconText icon="flame">SUA EQUIPE ESTÁ NA BERLINDA!</IconText>
                </div>
                <div className="font-anton text-xl sm:text-2xl text-white uppercase leading-tight">
                  Cite em voz alta {duvido.currentBid} itens válidos!
                </div>
                <div className="border border-amber-400/50 bg-black/80 p-3 space-y-1">
                  <div className="text-[10px] font-mono-code text-slate-400 uppercase">
                    ACERTOS VALIDADOS PELA EQUIPE ADVERSÁRIA:
                  </div>
                  <div className="font-anton text-4xl sm:text-5xl text-cyan-300">
                    {duvido.validCount} / {duvido.currentBid}
                  </div>
                </div>
                <p className="text-xs font-mono-code text-slate-300 leading-relaxed">
                  A equipe adversária está com o gabarito oficial no celular e avaliando cada resposta dita em voz alta.
                </p>
              </div>
            ) : (
              /* Screen for the doubting / refereeing team with + / - scoring and complete gabarito */
              <div className="space-y-3">
                <div className="border-2 border-cyan-400 bg-cyan-950/40 p-3 text-center space-y-1">
                  <div className="flex items-center justify-center gap-1.5 text-xs font-mono-code font-bold uppercase text-cyan-300">
                    <Gavel size={14} />
                    <span>SUA EQUIPE ESTÁ DUVIDANDO & FISCALIZANDO</span>
                  </div>
                  <div className="font-anton text-sm sm:text-base text-white uppercase">
                    Equipe {duvido.challengedTeam} precisa citar {duvido.currentBid} itens válidos!
                  </div>
                </div>

                <div className="border-2 border-emerald-400 bg-black p-4 space-y-3 text-center shadow-lg">
                  <div className="text-xs font-mono-code uppercase font-bold text-emerald-400">
                    PLACAR DE RESPOSTAS VÁLIDAS:
                  </div>
                  <div
                    data-testid="duvido-mobile-valid-counter"
                    className="font-anton text-4xl sm:text-5xl text-white leading-none"
                  >
                    {duvido.validCount} / {duvido.currentBid}
                  </div>
                  <div className="text-[11px] font-mono-code text-slate-300">
                    Meta: faltam {Math.max(0, duvido.currentBid - duvido.validCount)} itens
                  </div>

                  {/* Direct +1 and -1 Scoring Buttons */}
                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <button
                      type="button"
                      data-testid="duvido-mobile-add-btn"
                      onClick={() => handleAddValid()}
                      className="py-3.5 px-2 border-2 border-emerald-400 bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 font-anton text-base sm:text-lg uppercase flex items-center justify-center gap-1.5 shadow-md transition-transform cursor-pointer"
                    >
                      <CheckCircle2 size={20} />
                      <span>+1 ACERTOU</span>
                    </button>

                    <button
                      type="button"
                      data-testid="duvido-mobile-dec-btn"
                      onClick={handleDecrementValid}
                      disabled={duvido.validCount <= 0}
                      className="py-3.5 px-2 border-2 border-rose-400 bg-rose-950/80 hover:bg-rose-900 active:scale-95 disabled:opacity-40 text-rose-200 font-anton text-base sm:text-lg uppercase flex items-center justify-center gap-1.5 transition-transform cursor-pointer"
                      title="Diminuir se o item não for correto ou clique acidental"
                    >
                      <Minus size={20} />
                      <span>-1 DIMINUIR</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    data-testid="duvido-mobile-invalid-btn"
                    onClick={() => handleCallInvalid(true)}
                    className="w-full py-2 border border-rose-500/50 bg-rose-950/30 hover:bg-rose-900/60 text-rose-300 font-mono-code text-xs uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    {duvido.validCount > 0 ? 'Invalidar último item e encerrar' : 'Item inválido'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCallInvalid(false)}
                    className="w-full py-2 border border-rose-500/50 bg-rose-950/30 hover:bg-rose-900/60 text-rose-300 font-mono-code text-xs uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    Desistiu
                  </button>
                </div>

                {/* Gabarito de Apoio com as Respostas Oficiais no Celular */}
                <div className="border border-white/20 bg-slate-950 p-3 space-y-2 text-left shadow-lg">
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1.5 text-xs font-mono-code font-bold uppercase text-amber-300">
                      <span><IconText icon="list">GABARITO OFICIAL ({duvido.roundData.exemplos_validos?.length || 0} RESPOSTAS)</IconText></span>
                    </div>
                    <span className="text-[10px] font-mono-code text-cyan-300 font-semibold">
                      Toque para +1
                    </span>
                  </div>
                  <p className="text-[10px] font-mono-code text-slate-400 leading-tight">
                    Consulte as respostas válidas abaixo para avaliar se o oponente acertou. Toque em um item para pontuar (+1) ou use os botões acima:
                  </p>

                  <div
                    data-testid="duvido-mobile-gabarito-list"
                    className="flex flex-wrap gap-1.5 max-h-56 overflow-y-auto p-1 bg-black/60 border border-white/10"
                  >
                    {duvido.roundData.exemplos_validos?.map((item, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleAddValid(item)}
                        disabled={duvido.acceptedItems?.includes(normalizeDuvidoAnswer(item))}
                        className="px-2.5 py-1 text-xs font-medium border border-cyan-500/30 bg-cyan-950/20 enabled:hover:bg-cyan-500 enabled:hover:text-black disabled:opacity-50 text-cyan-200 transition-colors text-left enabled:cursor-pointer enabled:active:scale-95"
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )
          )}
        </div>
      </div>
    );
  };
