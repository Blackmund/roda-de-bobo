import type { GenerateRoundResponse } from '../utils/aiGameGenerator';
import { drawFaixaCard } from '../data/naSuaFaixaBank';
import { buildFaixaState } from '../utils/naSuaFaixaEngine';
import type { GameRoom } from '../types/game';
import { GameId, GameCustomConfig, DEFAULT_GAME_CUSTOM_CONFIG, LimiteGameState, DuvidoGameState, ProibidoGameState, MimicaGameState, QuemSouEuGameState, MegaResenhaGameState, RepetenteGameState, RespostasSemPerguntasState, EstadiosGameState, GeoGuessGameState, AdedanhaState, ComTerraState, ComoEuPintoState, NotaGameState, TemOuNaoTemGameState, PerguntasEVerdadesGameState, TeamId, Player } from '../types/game';
import { getActiveTeamIds, getTeamCount, getNextTeamId, normalizePlayersToTeamCount } from '../utils/teamUtils';
import { normalizeTemVotesTo100 } from '../utils/aiGameGenerator';
import { buildMimicaState, pickMimicaPair } from '../utils/mimicaEngine';
import { buildQuemSouEuState, drawIdentities } from '../utils/quemSouEuEngine';
import { drawMoments, normalizeMomentKey } from '../data/ondeEstouMoments';
import { buildMegaResenhaState } from '../utils/megaResenhaEngine';
import { buildRepetenteGroups, buildRepetenteState } from '../utils/repetenteEngine';
import { buildRespostasState } from '../utils/respostasEngine';
import { buildEstadiosState } from '../utils/estadiosEngine';
import { buildAdedanhaState, drawLetter } from '../utils/adedanhaEngine';
import { ADEDANHA_PADRAO, ADEDANHA_LETRAS_EXCLUIDAS_PADRAO } from '../data/adedanhaCategorias';
import { buildComTerraState } from '../utils/comTerraEngine';
import { buildComoEuPintoState, pickPintoPair } from '../utils/comoEuPintoEngine';
import { drawPontinho, normalizePontinhoKey } from '../data/pontinhosBank';
import { drawGeoLocal } from '../data/geoguessBank';
import { buildGeoGuessState } from '../utils/geoguessEngine';
import { drawRespostaQuestion, normalizeRespostaKey } from '../data/respostasSemPerguntas';
import { drawRepetenteTheme, normalizeThemeKey } from '../data/repetenteThemes';
import { normalizeIdentity, type QuemSouEuIdentity } from '../data/quemSouEuIdentities';
import { drawLimitePowerCardsForPlayers } from '../utils/limiteRound';
import { drawRandomScoreCSPRNG } from '../components/SpinningNumberWheel';
import { isShowRuleset, limiteExactBonusFor } from '../config/rulesets';
import { tiebreakTeamForRound } from './tiebreak';
import { newNotaSecretId, storeNotaSecret } from '../utils/notaSecret';

/** Jogos em que cada rodada e a vez de UMA equipe: a partida tem de dar o mesmo numero de vezes a cada equipe. */
const TEAM_TURN_GAMES: GameId[] = ['mimica', 'mega-resenha', 'como-eu-pinto', 'proibido'];

/**
 * Rodadas da partida, ajustadas no inicio (rodada 1):
 * - Mimica no modo show: cada "rodada" do programa e uma volta (todas as equipes jogam, valendo 1, 2 e 3).
 * - Outros jogos de vez por equipe: arredonda para cima ate um multiplo do numero de equipes.
 * - Quem Sou Eu / Onde Estou no modo show: pelo menos 1 rodada por jogador.
 */
export function matchRoundsFor(gameId: GameId, rounds: number, teamCount: number, playerCount: number, config: Partial<GameCustomConfig>): number {
  const n = Math.max(1, rounds || 1);
  const teams = Math.max(1, teamCount);
  // 2 jogadores nos jogos de equipe = dupla cooperativa: nao ha vez de equipe a equilibrar
  if (TEAM_TURN_GAMES.includes(gameId) && playerCount > 2) {
    if (gameId === 'mimica' && isShowRuleset(config)) return n * teams;
    return Math.ceil(n / teams) * teams;
  }
  if ((gameId === 'quem-sou-eu' || gameId === 'onde-estou') && isShowRuleset(config)) return Math.max(n, playerCount);
  return n;
}

interface buildStartedRoundUpdaterDeps {
  customTimer: number | undefined;
  customMaxRounds: number | undefined;
  customConfigOverride: GameCustomConfig | undefined;
  gameId: GameId;
  data: any;
  currentUserId: string;
  effectiveTheme: string;
  generated: GenerateRoundResponse<unknown>;
  customTheme: string;
}

export const buildStartedRoundUpdater = ({
  customTimer,
  customMaxRounds,
  customConfigOverride,
  gameId,
  data,
  currentUserId,
  effectiveTheme,
  generated,
  customTheme
}: buildStartedRoundUpdaterDeps): ((prev: GameRoom) => GameRoom) =>
(prev) => {
        const effectiveTimer = customTimer ?? prev.timerConfig;
        const mergedCustomConfig: GameCustomConfig = {
          ...DEFAULT_GAME_CUSTOM_CONFIG,
          ...(prev.customConfig || {}),
          ...(customConfigOverride || {})
        };
        const isFirstRound = prev.roundNumber === 1;
        // desempate so vale dentro da partida em que comecou
        const tiebreak = isFirstRound ? null : prev.tiebreak || null;
        const requestedMaxRounds = customMaxRounds ?? prev.maxRounds;
        const effectiveMaxRounds = isFirstRound
          ? matchRoundsFor(gameId, requestedMaxRounds, getTeamCount(prev, mergedCustomConfig.teamCount), prev.players.length, mergedCustomConfig)
          : requestedMaxRounds;

        let limiteState: LimiteGameState | undefined = undefined;
        let duvidoState: DuvidoGameState | undefined = undefined;
        let proibidoState: ProibidoGameState | undefined = undefined;
        let mimicaState: MimicaGameState | undefined = undefined;
        let quemSouEuState: QuemSouEuGameState | undefined = undefined;
        let megaResenhaState: MegaResenhaGameState | undefined = undefined;
        let repetenteState: RepetenteGameState | undefined = undefined;
        let respostasState: RespostasSemPerguntasState | undefined = undefined;
        let pontinhosState: EstadiosGameState | undefined = undefined;
        let geoguessState: GeoGuessGameState | undefined = undefined;
        let adedanhaState: AdedanhaState | undefined = undefined;
        let comTerraState: ComTerraState | undefined = undefined;
        let pintoState: ComoEuPintoState | undefined = undefined;
        let extraSignature = '';
        let faixaState: GameRoom['naSuaFaixa'];
        let notaState: NotaGameState | undefined = undefined;
        let temOuNaoTemState: TemOuNaoTemGameState | undefined = undefined;
        let perguntasEVerdadesState: PerguntasEVerdadesGameState | undefined = undefined;

        const effectiveTeamCount = getTeamCount(prev, mergedCustomConfig.teamCount);
        const activeTeamIds = getActiveTeamIds(prev, effectiveTeamCount);
        // No desempate entre equipes, so as empatadas tem a vez (uma rodada para cada).
        const tiebreakTeam = tiebreak ? tiebreakTeamForRound({ tiebreak, roundNumber: prev.roundNumber }) : null;
        const startingTeam: TeamId =
          tiebreakTeam || activeTeamIds[(Math.max(1, prev.roundNumber) - 1) % activeTeamIds.length] || 'A';
        const opposingTeam: TeamId = getNextTeamId(startingTeam, activeTeamIds);
        // Rodada de desempate entre jogadores: nos jogos de vez, so os empatados entram na roda.
        const tiebreakPlayers = <T extends { id: string }>(list: T[]): T[] => {
          if (!tiebreak || tiebreak.mode !== 'player') return list;
          const only = list.filter((p) => tiebreak.contenders.includes(p.id));
          return only.length >= 2 ? only : list;
        };
        const tiebreakTeams = (ids: TeamId[]): TeamId[] => {
          if (!tiebreak || tiebreak.mode !== 'team') return ids;
          const only = ids.filter((t) => tiebreak.contenders.includes(t));
          return only.length >= 2 ? only : ids;
        };

        let nextMatchPlayers =
          prev.roundNumber === 1
            ? prev.players.map((p) => ({
                ...p,
                score: 0,
                roundsPlayed: 0,
                roundsWon: 0,
                accuracy: 0
              }))
            : prev.players;

        // Ensure player team assignments respect the clamped team count (2 players = Team A vs Team B)
        if (nextMatchPlayers.length <= 2) {
          if (nextMatchPlayers[0] && nextMatchPlayers[0].team !== 'A') {
            nextMatchPlayers[0] = { ...nextMatchPlayers[0], team: 'A' };
          }
          if (nextMatchPlayers[1] && nextMatchPlayers[1].team !== 'B') {
            nextMatchPlayers[1] = { ...nextMatchPlayers[1], team: 'B' };
          }
        } else {
          nextMatchPlayers = normalizePlayersToTeamCount(nextMatchPlayers, effectiveTeamCount);
        }

        if (gameId === 'limite') {
          const shouldDrawNewPowerCards =
            prev.roundNumber === 1 ||
            !prev.limite?.assignedPowerCards ||
            Object.keys(prev.limite.assignedPowerCards).length === 0;
          const drawnCards = shouldDrawNewPowerCards
            ? drawLimitePowerCardsForPlayers(nextMatchPlayers)
            : null;
          if (drawnCards) {
            nextMatchPlayers = drawnCards.updatedPlayers;
          }
          const defaultPlayMode =
            prev.connectionMode === 'host' || prev.connectionMode === 'multi' ? 'digital' : 'mesa';

          limiteState = {
            phase: 'SECRET_GUESS',
            playMode: isFirstRound ? defaultPlayMode : prev.limite?.playMode ?? defaultPlayMode,
            assignedPowerCards:
              drawnCards?.assignedPowerCards || prev.limite?.assignedPowerCards || {},
            usedPowerCardsByPlayer:
              drawnCards?.usedPowerCardsByPlayer || prev.limite?.usedPowerCardsByPlayer || {},
            roundData: data,
            guesses: {},
            submittedPlayers: [],
            powerCardsPlayed: {},
            callTimerRemaining: 0,
            timerActive: effectiveTimer > 0,
            timerSeconds: effectiveTimer,
            revealedOrder: false,
            winners: [],
            bustedPlayers: [],
            closestDifference: 0,
            pointsAwarded: {},
            revealCountdown: null,
            exactBonus: limiteExactBonusFor(mergedCustomConfig)
          };
        } else if (gameId === 'duvido') {
          const roundIdx = Math.max(0, prev.roundNumber - 1);
          const pickTeamRoles = (teamId: TeamId, suffix: string) => {
            const list = nextMatchPlayers.filter((p) => p.team === teamId);
            if (list.length === 0) {
              return { blind: `p-blind-${suffix}`, neg: `p-neg-${suffix}` };
            }
            const blindIdx = (roundIdx + 1) % list.length;
            const negIdx = roundIdx % list.length;
            return { blind: list[blindIdx].id, neg: list[negIdx].id };
          };
          const rolesA = pickTeamRoles('A', 'a');
          const rolesB = pickTeamRoles('B', 'b');
          const rolesC = pickTeamRoles('C', 'c');
          const rolesD = pickTeamRoles('D', 'd');
          const maxExamples = mergedCustomConfig.duvidoExamplesCount || 16;

          duvidoState = {
            phase: 'AUCTION',
            roundData: {
              ...data,
              exemplos_validos: Array.isArray(data?.exemplos_validos)
                ? data.exemplos_validos.slice(0, maxExamples)
                : []
            },
            blindfoldedPlayers: {
              A: rolesA.blind,
              B: rolesB.blind,
              C: rolesC.blind,
              D: rolesD.blind
            },
            negotiators: {
              A: rolesA.neg,
              B: rolesB.neg,
              C: rolesC.neg,
              D: rolesD.neg
            },
            blindfoldConfirmed: { A: true, B: true, C: true, D: true },
            currentBid: 0,
            currentBidTeam: null,
            activeTurnTeam: startingTeam,
            timerSeconds: effectiveTimer,
            timerActive: false,
            validCount: 0,
            challengedTeam: null,
            challengedPlayerId: null,
            resultWinnerTeam: null,
            resultReason: ''
          };
        } else if (gameId === 'proibido') {
          const rawCards = Array.isArray(data) ? data : [data];
          const targetCardsCount = mergedCustomConfig.proibidoCardsCount || 5;
          const targetForbiddenCount = mergedCustomConfig.proibidoForbiddenCount || 5;
          const cards = rawCards.slice(0, targetCardsCount).map((c: any) => ({
            ...c,
            palavras_proibidas: Array.isArray(c.palavras_proibidas)
              ? c.palavras_proibidas.slice(0, targetForbiddenCount)
              : []
          }));

          const is2PlayerMode = prev.players.length === 2;
          let speakerMember: Player | undefined;
          let guesserMember: Player | undefined;
          let refereeMember: Player | undefined;
          let resolvedSpeakerTeam = startingTeam;
          let resolvedRefereeTeam = opposingTeam;

          if (is2PlayerMode) {
            // 2-player cooperative mode: alternate speaker and guesser roles each round
            const roundIdx = Math.max(1, prev.roundNumber) - 1;
            const spkIdx = roundIdx % 2;
            const gsrIdx = (roundIdx + 1) % 2;
            speakerMember = prev.players[spkIdx];
            guesserMember = prev.players[gsrIdx];
            resolvedSpeakerTeam = speakerMember?.team || 'A';
            resolvedRefereeTeam = guesserMember?.team || 'B';
            refereeMember = undefined;
          } else {
            // Orador e adivinhador revezam dentro da equipe (o mesmo rodizio da Mimica). Antes o adivinhador era
            // sempre o primeiro colega, e em equipes de 3 ou mais alguns nunca adivinhavam.
            const pair = pickMimicaPair(nextMatchPlayers, startingTeam, prev.roundNumber, activeTeamIds.length);
            speakerMember = nextMatchPlayers.find((p) => p.id === pair.mimePlayerId) || nextMatchPlayers[0];
            guesserMember =
              nextMatchPlayers.find((p) => p.id === pair.guesserPlayerId) ||
              nextMatchPlayers.find((p) => p.id !== speakerMember?.id);
            const refereeTeamPlayers = nextMatchPlayers.filter((p) => p.team === opposingTeam);
            refereeMember = refereeTeamPlayers[0];
          }

          proibidoState = {
            phase: 'READY',
            cards,
            currentCardIndex: 0,
            pendingQueue: cards.map((_: any, idx: number) => idx),
            speakerTeam: resolvedSpeakerTeam,
            speakerPlayerId: speakerMember?.id || prev.players[0]?.id || '',
            guesserPlayerId: guesserMember?.id || prev.players[1]?.id || '',
            refereeTeam: resolvedRefereeTeam,
            refereePlayerId: refereeMember?.id,
            timerSeconds: effectiveTimer,
            timerActive: false,
            roundScore: 0,
            cardOutcomes: new Array(cards.length).fill('pending'),
            antiSpoilerMode: 'guesser-back-to-tv',
            tvWordsHidden: false,
            is2PlayerMode
          };
        } else if (gameId === 'nota') {
          const speakerIdx = (Math.max(1, prev.roundNumber) - 1) % Math.max(1, prev.players.length);
          // no desempate, quem conta a nota e alguem de fora do empate (se houver), para os empatados chutarem
          const outsider =
            tiebreak?.mode === 'player' ? prev.players.find((p) => !tiebreak.contenders.includes(p.id)) : undefined;
          const speaker = outsider || prev.players[speakerIdx] || prev.players[0];
          const scaleMin = mergedCustomConfig.notaScaleMin ?? 1;
          const scaleMax = Math.max(scaleMin + 1, mergedCustomConfig.notaScaleMax || 10);
          notaState = {
            phase: 'STEP_1_DRAW',
            drawSubState: 'BLINDFOLD_WARNING',
            revealSubState: 'SPINNING',
            roundData: data,
            speakerPlayerId: speaker?.id || currentUserId,
            // a nota sorteada fica so neste aparelho (TV) ate a revelacao
            secretId: (() => {
              const id = newNotaSecretId();
              storeNotaSecret(id, drawRandomScoreCSPRNG(scaleMin, scaleMax));
              return id;
            })(),
            scaleMin,
            scaleMax,
            selectedCorrectPlayerIds: [],
            allowCloseVote: Boolean(mergedCustomConfig.notaAllowCloseVote),
            votes: {},
            pointsAwarded: {},
            correctVoters: []
          };
        } else if (gameId === 'tem-ou-nao-tem') {
          const targetTemCount = Math.min(
            10,
            Math.max(3, Number(mergedCustomConfig.temItemsCount) || 5)
          );
          const rawSource =
            Array.isArray(data?.rawRespostas) &&
            data.rawRespostas.length >= (data?.respostas?.length || 0)
              ? data.rawRespostas
              : data?.respostas || [];
          const normalizedRespostas = normalizeTemVotesTo100(
            rawSource,
            targetTemCount,
            undefined,
            effectiveTheme
          );
          const items = normalizedRespostas.map((r: any) => ({
            texto: r.texto,
            sinonimos_aceitos: r.sinonimos_aceitos || [],
            votos: r.votos,
            revealed: false
          }));

          temOuNaoTemState = {
            phase: 'GUESSING',
            roundData: {
              ...data,
              respostas: normalizedRespostas
            },
            items,
            activeTeam: startingTeam,
            turnStepIndex: 0,
            strikes: { A: 0, B: 0, C: 0, D: 0 },
            maxStrikes: mergedCustomConfig.temMaxStrikes || 2,
            eliminatedTeams: tiebreak?.mode === 'team' ? activeTeamIds.filter((t) => !tiebreak.contenders.includes(t)) : [],
            freeDomainTeam: null,
            roundScore: { A: 0, B: 0, C: 0, D: 0 }
          };
        } else if (gameId === 'perguntas-e-verdades') {
          const maxTablePlayers = Math.min(6, Math.max(2, mergedCustomConfig.pvMaxPlayers || 6));
          const activePlayers = prev.players.slice(0, maxTablePlayers);
          const deckMode = mergedCustomConfig.pvDeckMode || 'assisted';
          const deckStyle = mergedCustomConfig.pvDeckStyle || 'padrao';
          const tokens: Record<string, number> = {};
          const tokenAlertLight: Record<string, boolean> = {};
          const playerHands: PerguntasEVerdadesGameState['playerHands'] = {};
          const handReady: Record<string, boolean> = {};
          const revealedCards: Record<string, boolean[]> = {};
          const roundWinsByPlayer: Record<string, number> = {};

          activePlayers.forEach((p) => {
            tokens[p.id] = 10;
            tokenAlertLight[p.id] = false;
            playerHands[p.id] = [];
            handReady[p.id] = deckMode === 'physical';
            revealedCards[p.id] = new Array(8).fill(false);
            roundWinsByPlayer[p.id] = 0;
          });

          const firstPlayerId = activePlayers[0]?.id || null;
          const secondPlayerId = activePlayers[1]?.id || activePlayers[0]?.id || null;
          const turnTimerCfg = mergedCustomConfig.pvTurnTimerSeconds ?? 300;
          const tokenTimerCfg = mergedCustomConfig.pvTokenTimerSeconds ?? 30;
          const initialPhase = deckMode === 'assisted' ? 'DECK_SETUP' : 'TOKEN_AUCTION';
          const initialTimer = initialPhase === 'TOKEN_AUCTION' ? tokenTimerCfg : turnTimerCfg;

          perguntasEVerdadesState = {
            phase: initialPhase,
            deckMode,
            deckStyle,
            auctionRound: 1,
            activeTurnPlayerId: firstPlayerId,
            targetOpponentId: secondPlayerId,
            auctionWinnerId: null,
            auctionWinningBid: 0,
            auctionTieMessage: null,
            auctionRevealPending: false,
            auctionOutcomeType: null,
            tokens,
            tokenAlertLight,
            currentBids: {},
            bidSubmitted: {},
            playerHands,
            handReady,
            revealedCards,
            selectedQuestionNumber: 1,
            selectedPositionsQ1: [1, 3, 6],
            selectedValueQ7: 7,
            selectedSuitQ8: 'spades',
            questionHistory: [],
            truthGuessValues: [0, 0, 0, 0, 0, 0, 0, 0],
            savedTruthSlotsByTarget: {},
            lastTruthAttemptMessage: null,
            tokenTimerConfig: tokenTimerCfg,
            turnTimerConfig: turnTimerCfg,
            timerSeconds: initialTimer,
            timerActive: initialPhase !== 'DECK_SETUP' && initialTimer > 0,
            winnerPlayerId: null,
            winReason: null,
            setupPlayerIndex: 0,
            matchRoundNumber: 1,
            totalMatchRounds: effectiveMaxRounds || 1,
            roundWinsByPlayer,
            roundWinBannerMessage: null
          };
        }

        if (gameId === 'mimica') {
          // NOV-01: mimico e parceiro revezam dentro da equipe que joga a rodada.
          const words = (Array.isArray(data) ? data : []).map((x: unknown) => String(x));
          const pair = pickMimicaPair(nextMatchPlayers, startingTeam, prev.roundNumber, activeTeamIds.length);
          mimicaState = buildMimicaState({
            words,
            mimeTeam: startingTeam,
            mimePlayerId: pair.mimePlayerId,
            guesserPlayerId: pair.guesserPlayerId,
            timerSeconds: effectiveTimer,
            // modo show: o valor sobe por volta (todas as equipes jogam valendo o mesmo); no desempate vale o da ultima volta
            roundNumber: tiebreak
              ? Math.ceil(Math.max(1, tiebreak.startRound - 1) / Math.max(1, activeTeamIds.length))
              : Math.ceil(Math.max(1, prev.roundNumber) / (prev.players.length > 2 ? Math.max(1, activeTeamIds.length) : 1)),
            config: mergedCustomConfig
          });
        }

        if (gameId === 'como-eu-pinto') {
          // NOV-07: quem desenha e quem adivinha revezam dentro da equipe; a rival (so com 3+ jogadores) rouba no fim.
          const words = (Array.isArray(data) ? data : []).map((x: unknown) => String(x));
          const pair = pickPintoPair(nextMatchPlayers, startingTeam, prev.roundNumber, activeTeamIds.length);
          const preservedInputMode =
            prev.connectionMode !== 'local'
              ? 'pad'
              : prev.roundNumber > 1 && prev.comoEuPinto?.inputMode
              ? prev.comoEuPinto.inputMode
              : undefined;
          pintoState = buildComoEuPintoState({
            words,
            drawTeam: startingTeam,
            rivalTeam: nextMatchPlayers.length > 2 ? opposingTeam : undefined,
            drawerPlayerId: pair.drawerPlayerId,
            guesserPlayerId: pair.guesserPlayerId,
            timerSeconds: effectiveTimer,
            inputMode: preservedInputMode,
            padConnected: Boolean(prev.comoEuPinto?.padConnected)
          });
        }

        if (gameId === 'com-terra') {
          // A partida inteira corre dentro do estado do jogo; "Rodadas" do setup vira o numero de rodadas internas.
          // Desempate: partida curta so com os empatados (3 rodadas internas; no Arquiteto, 3 vezes para cada).
          const ctPlayers = tiebreakPlayers(nextMatchPlayers);
          const built = buildComTerraState(
            mergedCustomConfig.ctMode || 'arquiteto',
            ctPlayers,
            tiebreak ? 3 : effectiveMaxRounds,
            undefined,
            false,
            mergedCustomConfig.ctVariants || {}
          );
          comTerraState = {
            ...(tiebreak && built.bp ? { ...built, bp: { ...built.bp, turnsLeft: built.bp.order.length * 3 } } : built),
            skin: mergedCustomConfig.ctSkin || 'classic'
          };
        }

        if (gameId === 'na-sua-faixa') {
          const previous = prev.roundNumber === 1 ? undefined : prev.naSuaFaixa;
          const card = drawFaixaCard(prev.usedRoundSignatures || [], previous?.usedCards || []);
          faixaState = buildFaixaState(card, nextMatchPlayers.map((p) => p.id), prev.roundNumber, previous);
          extraSignature = 'faixa:' + card.id;
        }

        if (gameId === 'adedanha') {
          // Uma letra por rodada, sem repetir as ja usadas na partida; categorias e letras excluidas vem da configuracao.
          const usedLetters = (prev.usedRoundSignatures || [])
            .filter((sig) => typeof sig === 'string' && sig.startsWith('ad:'))
            .map((sig) => (sig as string).slice(3));
          const letter = drawLetter(usedLetters, mergedCustomConfig.adedanhaExcludedLetters ?? ADEDANHA_LETRAS_EXCLUIDAS_PADRAO);
          const cats = mergedCustomConfig.adedanhaCategories?.length ? mergedCustomConfig.adedanhaCategories : ADEDANHA_PADRAO;
          // desempate: versao curta (no maximo 4 categorias) so com os empatados
          adedanhaState = buildAdedanhaState(
            tiebreakPlayers(nextMatchPlayers),
            tiebreak ? cats.slice(0, 4) : cats,
            letter,
            effectiveTimer,
            mergedCustomConfig.adedanhaStopRule || 'first'
          );
          extraSignature = 'ad:' + letter;
        }

        if (gameId === 'estadios') {
          // GeoGuess: um lugar por rodada, das tags escolhidas, sem repetir na sessao.
          const usedPlaces = new Set<string>();
          (prev.usedRoundSignatures || []).forEach((sig) => {
            if (typeof sig === 'string' && sig.startsWith('geo:')) usedPlaces.add(sig.slice(4));
          });
          const picked = drawGeoLocal(usedPlaces, mergedCustomConfig.geoTags || []);
          geoguessState = buildGeoGuessState(picked);
          extraSignature = 'geo:' + picked.id;
        }

        if (gameId === 'pontinhos') {
          // Jogo dos Pontinhos: uma resposta por rodada dos temas escolhidos (sem repetir na sessao); quem comeca roda.
          const used = new Set<string>();
          (prev.usedRoundSignatures || []).forEach((sig) => {
            if (typeof sig === 'string' && sig.startsWith('pon:')) used.add(normalizePontinhoKey(sig.slice(4)));
          });
          const picked = drawPontinho(used, mergedCustomConfig.pontinhosTemas || []);
          const firstIdx = (Math.max(1, prev.roundNumber) - 1) % Math.max(1, nextMatchPlayers.length);
          const ponPlayers = tiebreakPlayers(nextMatchPlayers);
          pontinhosState = buildEstadiosState(
            { tema: picked.tema, nome: picked.nome, cidade: picked.detalhe, pistas: picked.pistas },
            ponPlayers,
            firstIdx % ponPlayers.length
          );
          extraSignature = 'pon:' + picked.nome;
        }

        if (gameId === 'respostas-sem-perguntas') {
          // NOV-08: uma pergunta oculta por rodada (sem repetir na sessao); quem comeca roda a cada rodada.
          const usedQuestions = new Set<string>();
          (prev.usedRoundSignatures || []).forEach((sig) => {
            if (typeof sig === 'string' && sig.startsWith('rsp:')) usedQuestions.add(normalizeRespostaKey(sig.slice(4)));
          });
          const picked = drawRespostaQuestion(usedQuestions);
          const firstIdx = (Math.max(1, prev.roundNumber) - 1) % Math.max(1, nextMatchPlayers.length);
          const rspPlayers = tiebreakPlayers(nextMatchPlayers);
          respostasState = buildRespostasState(picked, rspPlayers, firstIdx % rspPlayers.length);
          extraSignature = 'rsp:' + picked.pergunta;
        }

        if (gameId === 'repetente') {
          // NOV-05: um tema por rodada (sem repetir na sessao); as duplas saem das equipes.
          const usedThemes = new Set<string>();
          (prev.usedRoundSignatures || []).forEach((sig) => {
            if (typeof sig === 'string' && sig.startsWith('rep:')) usedThemes.add(normalizeThemeKey(sig.slice(4)));
          });
          const picked = drawRepetenteTheme(usedThemes);
          repetenteState = buildRepetenteState({
            theme: picked.tema,
            category: picked.categoria,
            groups: buildRepetenteGroups(nextMatchPlayers, tiebreakTeams(activeTeamIds)),
            timerSeconds: effectiveTimer
          });
          extraSignature = 'rep:' + picked.tema;
        }

        if (gameId === 'mega-resenha') {
          // NOV-03: quem da as dicas e quem chuta revezam dentro da equipe que joga a rodada.
          const words = (Array.isArray(data) ? data : []).map((x: unknown) => String(x));
          const pair = pickMimicaPair(nextMatchPlayers, startingTeam, prev.roundNumber, activeTeamIds.length);
          megaResenhaState = buildMegaResenhaState({
            words,
            team: startingTeam,
            giverPlayerId: pair.mimePlayerId,
            guesserPlayerId: pair.guesserPlayerId,
            timerSeconds: effectiveTimer
          });
        }

        if (gameId === 'onde-estou') {
          // NOV-06: um grande momento por jogador, sem repetir os ja usados na sessao (mesma dinamica do Quem sou eu).
          const usedMoments = new Set<string>();
          (prev.usedRoundSignatures || []).forEach((sig) => {
            if (typeof sig === 'string' && sig.startsWith('oe:')) {
              sig.slice(3).split('|').forEach((n) => usedMoments.add(normalizeMomentKey(n)));
            }
          });
          // Momentos da IA (com foto) entram primeiro; o banco completa o que faltar.
          const aiMoments: QuemSouEuIdentity[] = (Array.isArray(data?.moments) ? data.moments : [])
            .filter((x: any) => x && typeof x.nome === 'string' && !usedMoments.has(normalizeMomentKey(x.nome)))
            .map((x: any) => ({ nome: x.nome, categoria: x.categoria || 'Momentos', imagem: x.imagem || undefined }));
          const need = nextMatchPlayers.length;
          const fromAi = aiMoments.slice(0, need);
          const moments = fromAi.length >= need
            ? fromAi
            : [...fromAi, ...drawMoments(need - fromAi.length, new Set([...usedMoments, ...fromAi.map((x) => normalizeMomentKey(x.nome))]))];
          const firstIdx = (Math.max(1, prev.roundNumber) - 1) % Math.max(1, nextMatchPlayers.length);
          const oePlayers = tiebreakPlayers(nextMatchPlayers);
          quemSouEuState = buildQuemSouEuState(oePlayers, moments.slice(0, oePlayers.length), firstIdx % oePlayers.length);
          extraSignature = 'oe:' + moments.map((i) => i.nome).join('|');
        }

        if (gameId === 'quem-sou-eu') {
          // NOV-02: uma identidade por jogador, sem repetir as ja usadas na sessao; quem comeca roda a cada rodada.
          const usedIdentities = new Set<string>();
          (prev.usedRoundSignatures || []).forEach((sig) => {
            if (typeof sig === 'string' && sig.startsWith('qse:')) {
              sig.slice(4).split('|').forEach((n) => usedIdentities.add(normalizeIdentity(n)));
            }
          });
          const qsePlayers = tiebreakPlayers(nextMatchPlayers);
          const identities = drawIdentities(qsePlayers.length, usedIdentities);
          const firstIdx = (Math.max(1, prev.roundNumber) - 1) % Math.max(1, qsePlayers.length);
          quemSouEuState = buildQuemSouEuState(qsePlayers, identities, firstIdx);
          extraSignature = 'qse:' + identities.map((i) => i.nome).join('|');
        }

        // quem entrou no meio da partida passa a jogar nesta rodada (no Na Sua Faixa, so quando a volta termina;
        // no Com Terra, a partida inteira e uma rodada: espera a proxima partida)
        const stillWaiting = (id: string) =>
          !isFirstRound &&
          ((gameId === 'na-sua-faixa' && !!faixaState && !faixaState.playerIds.includes(id)) ||
            (gameId === 'com-terra' && !!comTerraState && !comTerraState.order.includes(id)));
        nextMatchPlayers = nextMatchPlayers.map((p) =>
          p.waitingNextRound && !stillWaiting(p.id) ? { ...p, waitingNextRound: false } : p
        );

        const updatedSignatures = generated.signature
          ? Array.from(new Set([...(prev.usedRoundSignatures || []), generated.signature]))
          : prev.usedRoundSignatures || [];

        return {
          ...prev,
          screen: 'playing',
          activeGame: gameId,
          players: nextMatchPlayers,
          theme: customTheme || prev.theme,
          themeByGame: customTheme ? { ...(prev.themeByGame || {}), [gameId]: customTheme } : prev.themeByGame,
          activeSubtheme: generated.subthemeUsed || prev.activeSubtheme || '',
          usedRoundSignatures: extraSignature ? [...updatedSignatures, extraSignature] : updatedSignatures,
          roundSource: generated.source,
          customConfig: {
            ...mergedCustomConfig,
            teamCount: effectiveTeamCount
          },
          teamCount: effectiveTeamCount,
          timerConfig: faixaState ? 0 : effectiveTimer,
          maxRounds: effectiveMaxRounds,
          roundLog: prev.roundNumber === 1 ? [] : prev.roundLog || [],
          matchExtras: prev.roundNumber === 1 ? {} : prev.matchExtras || {},
          baseMaxRounds: prev.roundNumber === 1 ? requestedMaxRounds : prev.baseMaxRounds ?? effectiveMaxRounds,
          tiebreak,
          limite: limiteState,
          duvido: duvidoState,
          duvidoThemesWon: gameId === 'duvido' && prev.roundNumber > 1 ? prev.duvidoThemesWon : undefined,
          proibido: proibidoState,
          mimica: mimicaState,
          quemSouEu: quemSouEuState,
          megaResenha: megaResenhaState,
          repetente: repetenteState,
          respostasSemPerguntas: respostasState,
          estadios: undefined,
          pontinhos: pontinhosState,
          geoguess: geoguessState,
          adedanha: adedanhaState,
          naSuaFaixa: faixaState,
          comTerra: comTerraState,
          comoEuPinto: pintoState,
          nota: notaState,
          temOuNaoTem: temOuNaoTemState,
          perguntasEVerdades: perguntasEVerdadesState
        };
      };
