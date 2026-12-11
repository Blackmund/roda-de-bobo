# Desembola: direção visual

**Ideia:** as letras chegam emboladas num barbante. Achar uma palavra é puxar o fio: no tabuleiro ele anda torto, de letra em letra; em cima, a mesma palavra aparece esticada em linha reta. Torto embaixo, reto em cima. Essa dupla aparece na TV, no celular, no cartão do catálogo e no tutorial.

## O que vem do Roda de Bobo
- Janela, barra do jogo (`rdb-lim-bar`), botões (`rdb-btn`, `rdb-seg`), marca do jogador (`PlayerMark`), diálogo de confirmação, vinheta de rodada e tela de vitória.
- Cores da casa: navy, creme, teal, crimson e âmbar, chapadas, com contorno reto. Nada de gradiente, brilho ou peça em 3D.
- Anton nas letras, nos números e nos títulos; Inter no resto.
- Sons do `soundEffects.ts`, nos três temas. Nenhum som novo.

## O que é só do Desembola
| Peça | Como é | Onde aparece |
| --- | --- | --- |
| **Peça de letra** | Quadrado creme com letra navy em Anton | Tabuleiro, palavra esticada, cartão |
| **Fio** | Barbante com contorno navy e torção, que liga as letras; cada letra fica numa conta da mesma cor | Traço da palavra |
| **Palavra esticada** | As letras em fila sobre um fio reto, com um nó em cada ponta | Prévia no celular, revelação na TV |
| **Novelo** | O tempo é um fio que encurta e se enrola numa bola | Relógio e Sobrevivência |
| **Fio de pontos** | A linha de cada jogador cresce a cada palavra contada | Revelação e placar |

## Estados (nunca só pela cor)
| Estado | Cor | Forma | Texto |
| --- | --- | --- | --- |
| Puxando | âmbar | fio inteiro, com uma argola na última letra | a palavra |
| Certa | teal | fio inteiro, ícone de certo | "Desembolou!" |
| Errada | crimson | fio arrebentado (tracejado), ícone de X | "Não está na lista" |
| Repetida | creme | fio pontilhado, ícone de igual | "Você já achou essa" |

## Movimento
1. **Embolado:** na preparação as peças ficam amontoadas, sem letra, presas num barbante crimson, com a contagem por cima.
2. **Desembola:** quando o tempo começa, o barbante é puxado para fora e cada peça vai para a sua casa.
3. **Revelação:** o fio percorre o tabuleiro e a palavra sai esticada ao lado.

Com movimento reduzido as peças já aparecem no lugar e o fio aparece pronto. A ordem e o tempo de leitura continuam iguais.

## Medidas
- TV: tabuleiro com quase toda a altura útil; textos de jogo a partir de 18 px em 1280x720, crescendo com a tela.
- Celular a partir de 360 px: casa de 53 px ou mais no 4×4 e no 5×5. No 6×6 a 360 px, a casa tem 42 px e o toque aceita 44 px, contando o vão. O tabuleiro não rola a página nem seleciona texto.
- Arrastar: a casa só pega perto do centro, então a diagonal passa entre duas vizinhas sem esbarrar. Voltar para a letra anterior desfaz.
- Tocar: uma letra de cada vez e depois "Enviar". Teclado: setas, espaço, Enter, Backspace e Esc.

## O que fica de fora
Nome, logotipo, personagens, ícones, paleta e bateria do jogo de referência.
