/**
 * Jogos em que a IA ja joga. Lista fixa para a tela inicial nao baixar todos os adaptadores de bot (e os bancos
 * de perguntas que eles importam). O teste botReadyGames.test.ts confere que ela bate com ALL_ADAPTERS.
 */
export const BOT_READY_GAME_IDS: readonly string[] = [
  'limite', 'tem-ou-nao-tem', 'repetente', 'respostas-sem-perguntas', 'adedanha', 'nota', 'duvido', 'proibido',
  'estadios', 'pontinhos', 'mega-resenha', 'com-terra', 'perguntas-e-verdades', 'mimica', 'quem-sou-eu',
  'onde-estou', 'como-eu-pinto', 'na-sua-faixa', 'desembola'
];
