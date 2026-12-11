import { TurnControls } from '../components/host/TurnControls';
import React from 'react';
import { Suspense } from 'react';
import { useDevMode } from './devMode';
import { motion } from 'motion/react';
import { GameId, GameRoom } from '../types/game';
import { ScreenLimite, ScreenDuvido, ScreenComoEuPinto, ScreenGeoGuess, ScreenPontinhos, ScreenAdedanha, ScreenComTerra, ScreenRespostasSemPerguntas, ScreenRepetente, ScreenMegaResenha, ScreenQuemSouEu, ScreenMimica, ScreenProibido, ScreenNota, ScreenTemOuNaoTem, ScreenPerguntasEVerdades } from './lazyScreens';
import { updateFixedPlayersAfterMatch } from '../utils/fixedPlayers';
import { applyPVMatchWinner } from './pvMatchWinner';
import { PhaseStinger } from '../components/art/PhaseStinger';
import { ActiveTurnBanner } from '../components/ActiveTurnBanner';
import { useBotDriver } from '../ai/useBotDriver';
import { BotSpeech } from '../components/ai/BotSpeech';
import { updateActiveRound } from './updateActiveRound';
import { ScreenDesembola, ScreenNaSuaFaixa } from './lazyScreens';
import type { SendDesembolaAction } from '../types/desembola';

/** Jogos que ainda nao desenham a propria faixa "Vez de": ela entra aqui, acima do jogo. */
const TURN_BAR_GAMES: GameId[] = [
  'mimica',
  'quem-sou-eu',
  'onde-estou',
  'mega-resenha',
  'repetente',
  'respostas-sem-perguntas',
  'pontinhos',
  'como-eu-pinto',
  'perguntas-e-verdades',
  'com-terra'
];

interface PlayingScreenProps {
  room: GameRoom;
  isTvMode: boolean;
  broadcastState: (updater: GameRoom | ((prev: GameRoom) => GameRoom)) => void;
  handleNextRound: () => void;
  sendDesembolaAction?: SendDesembolaAction;
}

export const PlayingScreen: React.FC<PlayingScreenProps> = ({
  room,
  isTvMode,
  broadcastState,
  handleNextRound,
  sendDesembolaAction
}) => {
  const devMode = useDevMode();
  // jogadores IA: fazem as proprias jogadas
  useBotDriver(room, broadcastState);
  return (
            <motion.div
              key={`screen-playing-${room.activeGame}`}
              initial={{ opacity: 0, scale: 0.985 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.985 }}
              transition={{ duration: 0.12, ease: [0.16, 1, 0.3, 1] }}
              className="relative w-full h-full flex-1 min-h-0 flex flex-col gap-1.5"
            >
              <PhaseStinger room={room} />
              <BotSpeech room={room} />
              {devMode && room.roundSource && room.activeGame !== 'com-terra' && (
                <div
                  data-testid="round-source-badge"
                  title={room.roundSource === 'ai' ? 'Conteúdo desta rodada gerado pela IA (Gemini)' : 'Conteúdo desta rodada vem do banco de perguntas do jogo'}
                  className="pointer-events-none self-end shrink-0 border border-white/15 px-2 py-1 font-mono text-xs uppercase tracking-wider text-slate-300"
                >
                  {room.roundSource === 'ai' ? 'Conteúdo: IA' : 'Conteúdo: banco'}
                </div>
              )}
              {room.activeGame && TURN_BAR_GAMES.includes(room.activeGame) && !(room.activeGame === 'como-eu-pinto' && room.comoEuPinto?.phase === 'SUMMARY') && (
                <div className="shrink-0" data-testid="playing-turn-bar">
                  <ActiveTurnBanner room={room} />
                </div>
              )}
              {isTvMode && <TurnControls room={room} broadcastState={broadcastState} />}
              <div className="flex-1 min-h-0 relative">
              <Suspense
                fallback={
                  <div className="py-24 text-center font-anton text-2xl text-cyan-300 uppercase tracking-wider animate-pulse">
                    CARREGANDO JOGO...
                  </div>
                }
              >
              {room.activeGame === 'limite' && (
                <ScreenLimite
                  room={room}
                  isTvMode={isTvMode}
                  onUpdateLimiteState={(updater) =>
                    broadcastState((prev) => updateActiveRound(prev, room, 'limite', updater))
                  }
                  onNextRound={handleNextRound}
                />
              )}
              {room.activeGame === 'duvido' && (
                <ScreenDuvido
                  room={room}
                  isTvMode={isTvMode}
                  onUpdateDuvidoState={(updater) =>
                    broadcastState((prev) => ({
                      ...prev,
                      duvido: prev.duvido ? updater(prev.duvido) : undefined
                    }))
                  }
                  onNextRound={handleNextRound}
                />
              )}
              {room.activeGame === 'proibido' && (
                <ScreenProibido
                  room={room}
                  isTvMode={isTvMode}
                  onUpdateProibidoState={(updater) =>
                    broadcastState((prev) => ({
                      ...prev,
                      proibido: prev.proibido ? updater(prev.proibido) : undefined
                    }))
                  }
                  onNextRound={handleNextRound}
                />
              )}
              {room.activeGame === 'como-eu-pinto' && (
                <ScreenComoEuPinto
                  room={room}
                  isTvMode={isTvMode}
                  onUpdatePintoState={(updater) =>
                    broadcastState((prev) => ({
                      ...prev,
                      comoEuPinto: prev.comoEuPinto ? updater(prev.comoEuPinto) : undefined
                    }))
                  }
                  onNextRound={handleNextRound}
                />
              )}
              {room.activeGame === 'com-terra' && (
                <ScreenComTerra
                  room={room}
                  isTvMode={isTvMode}
                  onUpdateComTerraState={(updater) =>
                    broadcastState((prev) => ({
                      ...prev,
                      comTerra: prev.comTerra ? updater(prev.comTerra) : undefined
                    }))
                  }
                  onNextRound={handleNextRound}
                />
              )}
              {room.activeGame === 'na-sua-faixa' && (
                <ScreenNaSuaFaixa room={room} onUpdateRoom={broadcastState} onNextRound={handleNextRound} />
              )}
              {room.activeGame === 'desembola' && sendDesembolaAction && (
                <ScreenDesembola room={room} send={sendDesembolaAction} />
              )}
              {room.activeGame === 'adedanha' && (
                <ScreenAdedanha
                  room={room}
                  onUpdateAdedanhaState={(updater) =>
                    broadcastState((prev) => ({
                      ...prev,
                      adedanha: prev.adedanha ? updater(prev.adedanha) : undefined
                    }))
                  }
                  onNextRound={handleNextRound}
                />
              )}
              {room.activeGame === 'estadios' && (
                <ScreenGeoGuess
                  room={room}
                  onUpdateGeoState={(updater) =>
                    broadcastState((prev) => ({
                      ...prev,
                      geoguess: prev.geoguess ? updater(prev.geoguess) : undefined
                    }))
                  }
                  onNextRound={handleNextRound}
                />
              )}
              {room.activeGame === 'pontinhos' && (
                <ScreenPontinhos
                  room={room}
                  isTvMode={isTvMode}
                  onUpdatePontinhosState={(updater) =>
                    broadcastState((prev) => ({
                      ...prev,
                      pontinhos: prev.pontinhos ? updater(prev.pontinhos) : undefined
                    }))
                  }
                  onNextRound={handleNextRound}
                />
              )}
              {room.activeGame === 'respostas-sem-perguntas' && (
                <ScreenRespostasSemPerguntas
                  room={room}
                  isTvMode={isTvMode}
                  onUpdateRespostasState={(updater) =>
                    broadcastState((prev) => ({
                      ...prev,
                      respostasSemPerguntas: prev.respostasSemPerguntas ? updater(prev.respostasSemPerguntas) : undefined
                    }))
                  }
                  onNextRound={handleNextRound}
                />
              )}
              {room.activeGame === 'repetente' && (
                <ScreenRepetente
                  room={room}
                  isTvMode={isTvMode}
                  onUpdateRepetenteState={(updater) =>
                    broadcastState((prev) => ({
                      ...prev,
                      repetente: prev.repetente ? updater(prev.repetente) : undefined
                    }))
                  }
                  onNextRound={handleNextRound}
                />
              )}
              {room.activeGame === 'mega-resenha' && (
                <ScreenMegaResenha
                  room={room}
                  isTvMode={isTvMode}
                  onUpdateMegaState={(updater) =>
                    broadcastState((prev) => ({
                      ...prev,
                      megaResenha: prev.megaResenha ? updater(prev.megaResenha) : undefined
                    }))
                  }
                  onNextRound={handleNextRound}
                />
              )}
              {(room.activeGame === 'quem-sou-eu' || room.activeGame === 'onde-estou') && (
                <ScreenQuemSouEu
                  room={room}
                  isTvMode={isTvMode}
                  onUpdateQuemSouEuState={(updater) =>
                    broadcastState((prev) => ({
                      ...prev,
                      quemSouEu: prev.quemSouEu ? updater(prev.quemSouEu) : undefined
                    }))
                  }
                  onNextRound={handleNextRound}
                />
              )}
              {room.activeGame === 'mimica' && (
                <ScreenMimica
                  room={room}
                  isTvMode={isTvMode}
                  onUpdateMimicaState={(updater) =>
                    broadcastState((prev) => ({
                      ...prev,
                      mimica: prev.mimica ? updater(prev.mimica) : undefined
                    }))
                  }
                  onNextRound={handleNextRound}
                />
              )}
              {room.activeGame === 'nota' && (
                <ScreenNota
                  room={room}
                  isTvMode={isTvMode}
                  onUpdateNotaState={(updater) =>
                    broadcastState((prev) => ({
                      ...prev,
                      nota: prev.nota ? updater(prev.nota) : undefined
                    }))
                  }
                  onNextRound={handleNextRound}
                />
              )}
              {room.activeGame === 'tem-ou-nao-tem' && (
                <ScreenTemOuNaoTem
                  room={room}
                  isTvMode={isTvMode}
                  onUpdateTemOuNaoTemState={(updater) =>
                    broadcastState((prev) => updateActiveRound(prev, room, 'temOuNaoTem', updater))
                  }
                  onNextRound={handleNextRound}
                />
              )}
              {room.activeGame === 'perguntas-e-verdades' && (
                <ScreenPerguntasEVerdades
                  room={room}
                  isTvMode={isTvMode}
                  onUpdatePVState={(updater) =>
                    broadcastState((prev) => ({
                      ...prev,
                      perguntasEVerdades: prev.perguntasEVerdades
                        ? updater(prev.perguntasEVerdades)
                        : undefined
                    }))
                  }
                  onDeclareMatchWinner={(winnerPlayerId, reason) => {
                    broadcastState((prev) => {
                      const updatedMatchRoom = applyPVMatchWinner(prev, winnerPlayerId, reason);
                      updateFixedPlayersAfterMatch(updatedMatchRoom);
                      return updatedMatchRoom;
                    });
                  }}
                />
              )}
              </Suspense>
              </div>
            </motion.div>
          );
};
