/**
 * Tudo o que prepara uma rodada (gerador, bancos de perguntas, montagem do estado). Fica num chunk proprio,
 * carregado sob demanda: o celular que so controla nao baixa nada disso, e a TV pre-carrega quando sobra tempo.
 */
export { generateRoundContent, prefetchRoundsForTheme } from '../utils/aiGameGenerator';
export { buildStartedRoundUpdater } from './buildStartedRoundUpdater';
