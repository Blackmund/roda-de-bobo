export type FaixaTema = 'convívio' | 'rotina' | 'curiosidade' | 'improviso';
type Respostas = readonly [string, string, string, string, string];

export interface FaixaFace {
  tema: FaixaTema;
  pergunta: string;
  respostas: Respostas;
}

export interface FaixaCard {
  id: number;
  faces: readonly [FaixaFace, FaixaFace];
}

const faces: readonly FaixaFace[] = [
  { tema: 'convívio', pergunta: 'Quanto você gosta de apresentar pessoas que ainda não se conhecem?', respostas: ['Deixo acontecer', 'Faço um cumprimento', 'Apresento pelo nome', 'Procuro um assunto em comum', 'Organizo um encontro'] },
  { tema: 'rotina', pergunta: 'Quão planejadas são suas compras da semana?', respostas: ['Decido na hora', 'Confiro a geladeira', 'Anoto o essencial', 'Faço a lista da semana', 'Separo a lista por corredor'] },
  { tema: 'curiosidade', pergunta: 'Você provaria um sabor que nunca ouviu falar?', respostas: ['Passo a vez', 'Só sinto o cheiro', 'Provo uma pontinha', 'Peço para dividir', 'Escolho uma porção inteira'] },
  { tema: 'improviso', pergunta: 'Você organizaria um piquenique para daqui a duas horas?', respostas: ['Proponho outro dia', 'Levo uma bebida', 'Cuido do lanche', 'Combino o lugar', 'Organizo tudo'] },
  { tema: 'rotina', pergunta: 'Quanto você demora para escolher um filme?', respostas: ['Escolho no primeiro título', 'Olho a capa', 'Leio algumas sinopses', 'Vejo trailers', 'A busca dura mais que o filme'] },
  { tema: 'convívio', pergunta: 'Como você reage a uma visita sem aviso?', respostas: ['Sugiro outro dia', 'Converso na porta', 'Convido para entrar', 'Passo um café', 'Já penso no jantar'] },
  { tema: 'curiosidade', pergunta: 'Como você exploraria uma cidade com um mapa de papel?', respostas: ['Fico perto da hospedagem', 'Vou até a praça', 'Sigo um roteiro', 'Escolho caminhos novos', 'Exploro até a borda do mapa'] },
  { tema: 'improviso', pergunta: 'Você montaria um móvel sem as instruções?', respostas: ['Espero o manual', 'Separo as peças', 'Monto se for simples', 'Testo a ordem dos encaixes', 'Começo pela peça maior'] },
  { tema: 'rotina', pergunta: 'Como você se prepara para sair num dia de chuva?', respostas: ['Saio como estou', 'Ponho um casaco', 'Levo guarda-chuva', 'Troco de sapato', 'Carrego roupa seca'] },
  { tema: 'convívio', pergunta: 'Você ensinaria seu passatempo a alguém?', respostas: ['Prefiro praticar só', 'Mostro como funciona', 'Explico o básico', 'Marco uma tarde de prática', 'Preparo uma primeira aula'] },
  { tema: 'curiosidade', pergunta: 'Quanto do teatro você gostaria de conhecer nos bastidores?', respostas: ['Só a plateia', 'A entrada dos artistas', 'O camarim', 'A oficina de cenários', 'Até o depósito de figurinos'] },
  { tema: 'improviso', pergunta: 'Você cozinharia com três ingredientes sorteados?', respostas: ['Peço comida', 'Só ajudo no preparo', 'Tento um lanche', 'Improviso um prato', 'Sirvo um menu completo'] },
  { tema: 'rotina', pergunta: 'Como você reage quando o despertador toca?', respostas: ['Adio várias vezes', 'Espero o segundo alarme', 'Fico mais um minuto', 'Sento na cama', 'Levanto de uma vez'] },
  { tema: 'convívio', pergunta: 'Como você lembra dos aniversários?', respostas: ['Só quando me avisam', 'Pelo grupo de mensagens', 'Salvo os mais próximos', 'Uso um calendário', 'Sei as datas de cabeça'] },
  { tema: 'curiosidade', pergunta: 'O que você faria numa feira de objetos antigos?', respostas: ['Passo direto', 'Espio da calçada', 'Entro numa banca', 'Pergunto a origem das peças', 'Percorro todas as bancas'] },
  { tema: 'improviso', pergunta: 'Você inventaria uma história na hora para um grupo?', respostas: ['Peço um roteiro', 'Sugiro um personagem', 'Conto uma cena', 'Invento começo e fim', 'Faço até as vozes'] },
  { tema: 'rotina', pergunta: 'Como está sua caixa de entrada?', respostas: ['Mensagens se acumulam', 'Leio só as urgentes', 'Reviso toda semana', 'Organizo por assunto', 'Arquivo tudo no mesmo dia'] },
  { tema: 'convívio', pergunta: 'Como você participa de uma gincana?', respostas: ['Torço de longe', 'Ajudo a preparar', 'Faço uma prova', 'Faço várias provas', 'Quero capitanear'] },
  { tema: 'curiosidade', pergunta: 'Quanto tempo você passaria observando o céu à noite?', respostas: ['Prefiro dormir', 'Saio por alguns minutos', 'Espero ver uma estrela cadente', 'Levo cadeira e casaco', 'Fico até amanhecer'] },
  { tema: 'improviso', pergunta: 'Você dançaria em público algo que acabou de aprender?', respostas: ['Só pratico em casa', 'Faço um passo discreto', 'Danço se alguém vier junto', 'Entro na roda', 'Puxo a fila'] },
  { tema: 'rotina', pergunta: 'Com que frequência você repete o café da manhã?', respostas: ['Mudo todo dia', 'Alterno com o que sobrou', 'Repito em dias corridos', 'Repito durante a semana', 'Repito todos os dias'] },
  { tema: 'convívio', pergunta: 'Você montaria a playlist de uma festa?', respostas: ['Deixo tocar', 'Sugiro uma música', 'Escolho algumas faixas', 'Monto a lista toda', 'Preparo até os pedidos de bis'] },
  { tema: 'curiosidade', pergunta: 'O que você faria ao encontrar uma planta desconhecida?', respostas: ['Sigo andando', 'Reparo no formato', 'Tiro uma foto', 'Pesquiso em casa', 'Volto com um guia'] },
  { tema: 'improviso', pergunta: 'Você faria uma fantasia com o que tem em casa?', respostas: ['Prefiro comprar pronta', 'Uso um acessório', 'Combino peças do armário', 'Personalizo uma roupa', 'Transformo até a cortina'] },
  { tema: 'rotina', pergunta: 'Quanto você guarda potes vazios para reutilizar?', respostas: ['Libero espaço', 'Guardo um reserva', 'Separo os mais úteis', 'Tenho uma prateleira', 'Tenho uma gaveta só deles'] },
  { tema: 'convívio', pergunta: 'Quanto de um relato de viagem você quer ouvir?', respostas: ['Só o destino', 'O melhor momento', 'Os lugares favoritos', 'A viagem dia a dia', 'Quero ouvir até sobre as escalas'] },
  { tema: 'curiosidade', pergunta: 'Você mudaria o caminho para conhecer uma rua bonita?', respostas: ['Sigo pelo mais curto', 'Olho de longe', 'Dou meia volta se for perto', 'Passo por ela de propósito', 'Exploro as ruas vizinhas'] },
  { tema: 'improviso', pergunta: 'Você começaria um jogo sem ler todas as regras?', respostas: ['Leio até o fim', 'Confiro um exemplo', 'Leio o básico e começo', 'Faço uma rodada de teste', 'Abro a caixa e improviso'] },
  { tema: 'rotina', pergunta: 'Com quanta antecedência você chega a um compromisso?', respostas: ['No minuto marcado', 'Poucos minutos antes', 'Com tempo para me ajeitar', 'Com tempo para um café', 'Antes até de abrirem'] },
  { tema: 'curiosidade', pergunta: 'Quanto você se anima com uma aula de cerâmica?', respostas: ['Só quero ver', 'Testo a argila', 'Faço uma peça simples', 'Tento modelar uma caneca', 'Já imagino um jogo de pratos'] },
  { tema: 'improviso', pergunta: 'Você trocaria seus planos por um convite de última hora?', respostas: ['Mantenho os planos', 'Peço para remarcar', 'Mudo se for perto', 'Reorganizo a agenda', 'Já estou saindo'] },
  { tema: 'convívio', pergunta: 'O que você faria se a conversa do grupo parasse?', respostas: ['Aproveito o silêncio', 'Faço um comentário', 'Pergunto como foi o dia', 'Lanço um assunto novo', 'Proponho uma brincadeira'] },
];

export const FAIXA_CARDS: readonly FaixaCard[] = Array.from({ length: faces.length / 2 }, (_, id) => ({
  id, faces: [faces[id * 2], faces[id * 2 + 1]]
}));

export function drawFaixaCard(signatures: string[], matchUsed: number[]): FaixaCard {
  const unused = FAIXA_CARDS.filter((card) => !matchUsed.includes(card.id));
  const fresh = unused.filter((card) => !signatures.includes('faixa:' + card.id));
  const pool = fresh.length ? fresh : unused.length ? unused : FAIXA_CARDS;
  return pool[Math.floor(Math.random() * pool.length)];
}
