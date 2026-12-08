import type { Player } from '../types/game';

/**
 * Jogadores controlados pela IA. A marca fica no proprio id ("ia-<nivel>-<n>"), assim nao precisa de campo novo
 * em todos os lugares que criam jogador: qualquer tela que trata Player ja aceita a IA.
 */
export type BotLevel = 'facil' | 'medio' | 'dificil' | 'impossivel';

export const BOT_LEVELS: { value: BotLevel; label: string; hint: string }[] = [
  { value: 'facil', label: 'Fácil', hint: 'Acerta metade e às vezes demora.' },
  { value: 'medio', label: 'Médio', hint: 'Acerta três em cada quatro.' },
  { value: 'dificil', label: 'Difícil', hint: 'Quase não erra e joga a melhor jogada.' },
  { value: 'impossivel', label: 'Impossível', hint: 'Não erra e responde rápido.' }
];

export interface BotParams {
  /** chance de acertar uma decisao de conhecimento (resposta certa, palavra valida...) */
  acc: number;
  /** espalhamento de palpites numericos (fracao do valor real) */
  spread: number;
  /** tempo para "pensar" antes de agir (ms) */
  think: [number, number];
  /** apetite de risco em leiloes/apostas (0 = conservador, 1 = agressivo) */
  risk: number;
}

export const BOT_PARAMS: Record<BotLevel, BotParams> = {
  facil: { acc: 0.5, spread: 0.25, think: [2600, 4400], risk: 0.4 },
  medio: { acc: 0.76, spread: 0.06, think: [1900, 3300], risk: 0.6 },
  dificil: { acc: 0.93, spread: 0.015, think: [1300, 2400], risk: 0.78 },
  impossivel: { acc: 0.995, spread: 0.004, think: [800, 1500], risk: 0.9 }
};

/**
 * Habilidades por jogo, onde um único `acc` não separa bem os níveis. Cada campo diz o que a IA consegue fazer com
 * a informação que um jogador teria naquele momento (nada aqui dá acesso a resposta escondida).
 */
export interface BotSkill {
  /** Estádios: expoente da curva "quanto mais perto, mais fácil reconhecer" (menor = reconhece antes) */
  geoCurve: number;
  /** Estádios: chance de reconhecer já na primeira imagem (fração do acc) */
  geoFloor: number;
  /** Limite: chance de arriscar acima do valor */
  limiteOvershoot: number;
  /** Duvido: fração dos itens da categoria que a IA consegue listar */
  duvidoKnow: number;
  /** Duvido: erro (desvio) ao avaliar quantos itens consegue listar */
  duvidoMisjudge: number;
  /** Duvido: chance de travar ou dizer um item errado a cada item da lista */
  duvidoSlip: number;
  /** Duvido: chance de blefar um item a mais no lance */
  duvidoBluff: number;
  /** Quem Sou Eu: perguntas respondidas de que precisa para deduzir a identidade */
  qseNeed: number;
  /** Quem Sou Eu: chance de chutar cedo, antes de ter certeza */
  qseRush: number;
  /** Mímica/Mega Resenha/Como Eu Pinto: chance de ler bem a dica ou o gesto recebido */
  read: number;
  /** Mímica/Mega Resenha/Como Eu Pinto: fração das boas dicas/gestos/traços que a IA consegue passar */
  express: number;
  /** Adedanha: espera mínima (s) antes de pedir STOP com a folha completa; Infinity = não pede */
  adedanhaStopAfter: number;
  /** Perguntas e Verdades: quantas buscas independentes a IA faz para montar hipóteses da mão do adversário */
  pvSamples: number;
  /** Perguntas e Verdades: chance de esquecer cada resposta já dada sobre o alvo */
  pvForget: number;
  /** Perguntas e Verdades: fôlego (nós) da busca que tenta achar outra mão antes de declarar; 0 = confia nas hipóteses */
  pvProofNodes: number;
  /** Perguntas e Verdades: chance de escolher a pergunta que mais corta possibilidades (senão uma qualquer das boas) */
  pvAskBest: number;
  /** Perguntas e Verdades: chance de arriscar a verdade com uma ou duas hipóteses na cabeça, antes de ter certeza */
  pvRush: number;
}

export const BOT_SKILL: Record<BotLevel, BotSkill> = {
  facil: { geoCurve: 2.6, geoFloor: 0.03, limiteOvershoot: 0.2, duvidoKnow: 0.5, duvidoMisjudge: 2.2, duvidoSlip: 0.12, duvidoBluff: 0.45, qseNeed: 9, qseRush: 0.3, read: 0.45, express: 0.45, adedanhaStopAfter: Infinity, pvSamples: 3, pvForget: 0.25, pvProofNodes: 0, pvAskBest: 0.15, pvRush: 0.2 },
  medio: { geoCurve: 2, geoFloor: 0.08, limiteOvershoot: 0.06, duvidoKnow: 0.72, duvidoMisjudge: 1, duvidoSlip: 0.05, duvidoBluff: 0.2, qseNeed: 5, qseRush: 0.12, read: 0.7, express: 0.7, adedanhaStopAfter: 40, pvSamples: 6, pvForget: 0.04, pvProofNodes: 20_000, pvAskBest: 0.5, pvRush: 0 },
  dificil: { geoCurve: 1.4, geoFloor: 0.16, limiteOvershoot: 0.012, duvidoKnow: 0.92, duvidoMisjudge: 0.35, duvidoSlip: 0.012, duvidoBluff: 0.05, qseNeed: 3, qseRush: 0, read: 0.92, express: 0.95, adedanhaStopAfter: 28, pvSamples: 10, pvForget: 0, pvProofNodes: 400_000, pvAskBest: 1, pvRush: 0 },
  impossivel: { geoCurve: 1, geoFloor: 0.3, limiteOvershoot: 0, duvidoKnow: 1, duvidoMisjudge: 0, duvidoSlip: 0, duvidoBluff: 0, qseNeed: 2, qseRush: 0, read: 0.99, express: 1, adedanhaStopAfter: 20, pvSamples: 14, pvForget: 0, pvProofNodes: 800_000, pvAskBest: 1, pvRush: 0 }
};

export const botSkillOf = (p: Pick<Player, 'id'> | string): BotSkill => BOT_SKILL[botLevelOf(p)];

const LEVEL_NAMES: Record<BotLevel, string> = { facil: 'Fácil', medio: 'Média', dificil: 'Difícil', impossivel: 'Impossível' };

export const isBotId = (id: string | undefined | null): boolean => !!id && /^ia-(facil|medio|dificil|impossivel)-/.test(id);
export const isBot = (p: Pick<Player, 'id'> | undefined | null): boolean => !!p && isBotId(p.id);

export function botLevelOf(p: Pick<Player, 'id'> | string): BotLevel {
  const id = typeof p === 'string' ? p : p.id;
  const m = /^ia-(facil|medio|dificil|impossivel)-/.exec(id);
  return (m?.[1] as BotLevel) || 'medio';
}

export const botParamsOf = (p: Pick<Player, 'id'> | string): BotParams => BOT_PARAMS[botLevelOf(p)];

/** Dados para criar uma IA nova (para passar ao onAddPlayer de sempre). */
export function newBotPlayer(level: BotLevel, existing: Pick<Player, 'id'>[]): { id: string; name: string; avatar: string; color: string } {
  let n = 1;
  while (existing.some((p) => p.id === `ia-${level}-${n}`)) n++;
  const sameLevel = existing.filter((p) => botLevelOf(p) === level && isBot(p)).length;
  return {
    id: `ia-${level}-${n}`,
    name: `IA ${LEVEL_NAMES[level]}${sameLevel > 0 ? ' ' + (sameLevel + 1) : ''}`,
    avatar: '🤖',
    color: level === 'impossivel' ? '#E6194B' : level === 'dificil' ? '#FFC93C' : level === 'medio' ? '#17B8B8' : '#7A8CFF'
  };
}

/** Utilitarios de sorteio. */
export const chance = (p: number) => Math.random() < p;
export const between = ([a, b]: [number, number]) => a + Math.random() * (b - a);
export function gauss(): number {
  // Box-Muller
  const u = 1 - Math.random();
  const v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
export const pickOne = <T,>(arr: T[]): T | undefined => (arr.length ? arr[Math.floor(Math.random() * arr.length)] : undefined);

/** Mantém escolhas plausíveis até quando o jogador se afasta da primeira opção. */
export function pickRanked<T>(ranked: T[], bot: Pick<Player, 'id'>): T | undefined {
  const { acc } = botParamsOf(bot);
  if (chance(acc)) return ranked[0];
  return pickOne(ranked.slice(1, acc >= 0.9 ? 3 : acc >= 0.7 ? 5 : 9)) ?? ranked[0];
}

/** Como `pickRanked`, mas pela leitura de dicas do nível (`BOT_SKILL.read`). */
export function pickByReading<T>(ranked: T[], bot: Pick<Player, 'id'>): T | undefined {
  const { read } = botSkillOf(bot);
  if (chance(read)) return ranked[0];
  return pickOne(ranked.slice(1, read >= 0.9 ? 3 : read >= 0.65 ? 5 : 9)) ?? ranked[0];
}
