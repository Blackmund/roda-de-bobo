export type FaixaTema = 'convívio' | 'rotina' | 'curiosidade' | 'improviso';

export interface FaixaCard {
  id: number;
  tema: FaixaTema;
  pergunta: string;
  extremos: readonly [string, string];
}

const perguntas: readonly [FaixaTema, string, string, string][] = [
  ['convívio', 'Quanto você anima um grupo que ficou em silêncio?', 'Deixo o silêncio', 'Puxo assunto na hora'],
  ['rotina', 'Quanto você planeja as compras da semana?', 'Decido na loja', 'Lista por corredor'],
  ['curiosidade', 'Qual seria sua coragem para provar um sabor que você nunca ouviu falar?', 'Passo a vez', 'Peço uma porção'],
  ['improviso', 'Quanto você toparia organizar um piquenique para daqui a duas horas?', 'Marco outro dia', 'Já estou montando a cesta'],
  ['rotina', 'Quanto você demora para escolher um filme?', 'Escolho já', 'Gasto mais que o filme'],
  ['convívio', 'Quanto você gosta de receber visitas sem aviso?', 'Prefiro combinar', 'A porta está aberta'],
  ['curiosidade', 'Quanto você exploraria uma cidade com um mapa de papel?', 'Fico perto do hotel', 'Dobro todas as esquinas'],
  ['improviso', 'Quanto você confiaria em si para montar um móvel sem instruções?', 'Preciso do manual', 'Já peguei a chave'],
  ['rotina', 'Quanto você se prepara para sair num dia de chuva?', 'Vou como estou', 'Kit completo'],
  ['convívio', 'Qual sua disposição para ensinar seu passatempo a alguém?', 'Prefiro praticar só', 'Já abri uma turma'],
  ['curiosidade', 'Quanto você se interessa por conhecer os bastidores de um teatro?', 'Fico na plateia', 'Quero ver até o depósito'],
  ['improviso', 'Quanto você toparia cozinhar só com três ingredientes sorteados?', 'Peço comida', 'Sirvo três pratos'],
  ['rotina', 'Quanto você levanta logo depois de tocar o despertador?', 'Adio várias vezes', 'Em pé no primeiro toque'],
  ['convívio', 'Quanto você costuma lembrar dos aniversários de quem conhece?', 'Vivo esquecendo', 'Tenho todos na cabeça'],
  ['curiosidade', 'Quanto você se empolga com uma feira de objetos antigos?', 'Passo direto', 'Olho banca por banca'],
  ['improviso', 'Qual sua disposição para inventar uma história na hora?', 'Preciso de roteiro', 'Já tenho três personagens'],
  ['rotina', 'Quanto você mantém a caixa de entrada organizada?', 'Mil mensagens abertas', 'Tudo em pastas'],
  ['convívio', 'Quanto você gosta de participar de uma gincana?', 'Torço de longe', 'Quero todas as provas'],
  ['curiosidade', 'Quanto você gostaria de passar uma noite observando o céu?', 'Prefiro dormir', 'Espero até o amanhecer'],
  ['improviso', 'Quanto você arriscaria uma dança que acabou de aprender em público?', 'Treino em casa', 'Chamo todo mundo'],
  ['rotina', 'Quanto você repete o mesmo café da manhã?', 'Mudo sempre', 'Todo dia igual'],
  ['convívio', 'Quanto você se oferece para montar a playlist da festa?', 'Deixo tocar', 'Até preparo bis'],
  ['curiosidade', 'Quanto você investigaria o nome de uma planta que viu na rua?', 'Sigo andando', 'Volto com um guia'],
  ['improviso', 'Quanto você toparia fazer uma fantasia com o que tem em casa?', 'Compro pronta', 'Transformo até a cortina'],
  ['rotina', 'Quanto você guarda potes para reutilizar?', 'Libero espaço', 'Tenho uma gaveta só deles'],
  ['convívio', 'Quanto você gosta de apresentar duas pessoas que ainda não se conhecem?', 'Deixo acontecer', 'Organizo um encontro'],
  ['curiosidade', 'Quanto você mudaria o caminho para conhecer uma rua bonita?', 'Vou pelo mais curto', 'Faço questão do desvio'],
  ['improviso', 'Quanto você toparia começar um jogo sem ler as regras todas?', 'Leio até o fim', 'Vamos descobrir jogando'],
  ['rotina', 'Quanto você chega com antecedência a um compromisso?', 'No minuto marcado', 'Chego bem antes'],
  ['convívio', 'Quanto você gosta de ouvir relatos longos de viagem?', 'Prefiro os destaques', 'Quero até as escalas'],
  ['curiosidade', 'Quanto você se anima com a ideia de aprender cerâmica?', 'Só quero ver', 'Já quero fazer uma caneca'],
  ['improviso', 'Quanto você toparia trocar todos os planos por um convite de última hora?', 'Mantenho os planos', 'Já estou saindo'],
];

export const FAIXA_CARDS: readonly FaixaCard[] = perguntas.map(([tema, pergunta, inicio, fim], id) => ({
  id, tema, pergunta, extremos: [inicio, fim]
}));

export function drawFaixaCard(signatures: string[], matchUsed: number[]): FaixaCard {
  const unused = FAIXA_CARDS.filter((card) => !matchUsed.includes(card.id));
  const fresh = unused.filter((card) => !signatures.includes('faixa:' + card.id));
  const pool = fresh.length ? fresh : unused.length ? unused : FAIXA_CARDS;
  return pool[Math.floor(Math.random() * pool.length)];
}
