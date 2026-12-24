# Avatares da Roda de Bobo

A galeria tem 170 figuras: a coleção original, com 64, e os [106 bonecos](#bonecos). As [pranchas dos SVGs](colecao.png) e dos [WebPs estáticos](estaticos.png) registram as duas versões da original. O manifesto `src/utils/avatarIllustrations.json` associa cada figura a um ID permanente, a um nome em português e a uma categoria.

- `public/avatars/<id>.svg` contém as animações e a composição circular.
- `public/avatars/static/<id>.webp` contém a variante estática transparente de 384 × 384 px.
- A [prancha anterior](prancha.webp) registra a coleção de 63 WebPs legados, ainda disponível nos endereços originais.

## Direção de arte

As ilustrações foram geradas individualmente pela ferramenta de imagem integrada do Codex. Cada geração recebeu um personagem, objeto ou ação próprios, conforme os rótulos da prancha. Nas caricaturas, foram pedidas poses e roupas inventadas, usando as fotos como referência facial. Para o cinema, foram pedidas silhuetas e figurinos próprios, com inspiração no cinema mudo, na matinê e em histórias como as de Mary Shelley.

> One original square avatar sticker for Roda de Bobo Brazilian retro party game. Flat saturated retro screen-print colors, very thick dark plum outlines, exaggerated expression, chunky graphic shapes, cream die-cut edge, true transparent background. Center close-up occupying 80% with margin all around, legible at 48 px. One distinct graphic, no lettering, logo, framing shapes or watermark.

- Cazé, Luís Felipe Freitas (LFF), Donan e Igor aparecem juntos no Desafio do Proibido. As participações de Beltrão aparecem em um CazéTV Live e em um episódio do Quem Sou Eu. [Desafio do Proibido](https://www.youtube.com/watch?v=4mPuaMRZKqA), [CazéTV Live](https://www.youtube.com/watch?v=KeJQ6Yz7pJI), [Quem Sou Eu?](https://www.youtube.com/watch?v=nIdI_VyeZOo)
- As entrevistas de Fernando Campos e Igor Rodrigues foram referências complementares para as aparências e nomes. [Donan no Charla Podcast](https://www.youtube.com/watch?v=17DiAK3AdZk), [Igor no Resenha com TF](https://www.youtube.com/watch?v=RqtYVZ20c1U)
- A Jabutilha reinterpreta a menção à maldição no Mega Resenha. A Venda da Nota e o Palpite de Testa exploram a venda e a faixa dos desafios. A coleção de arquibancada retrata situações de transmissão, como o chute na trave. [Mega Resenha](https://www.youtube.com/watch?v=7hSI_3uDmgg)

## Bonecos

![Prancha dos bonecos](bonecos.png)

Quatro abas somadas à galeria: um boneco para cada um dos 19 jogos, a bancada, bichos e lendas do Brasil, e a resenha. Os IDs começam com `boneco-`.

- **Referência.** O traço segue as artes originais dos jogos em `public/assets/cazetv`: pele creme, contorno navy, cabelo navy com brilho, olho recortado, língua crimson e a camiseta do programa. O objeto de cada boneco de jogo vem da cartela dele em `GameCardArt.tsx`. Teal, crimson, creme e navy dominam; o âmbar é detalhe.
- **Bancada.** Caricaturas em desenho, sem foto. Casimiro, Luisinho, Igor Rodrigues e Donan são citados na [descrição oficial do programa](https://www.youtube.com/watch?v=aXA_fdwAzY8). Simões, Beltrão, Chico Moedas, Bruninho e Allan Stag aparecem em outros episódios. Quem está também na coleção original leva "retrô" no nome. Uso público ou comercial da imagem dessas pessoas pede autorização.
- **Fontes.** Os desenhos ficam em `scripts/avatares-bonecos/`, em código, e os nomes em `personagens.ts`. Para mudar ou somar um boneco: `npx tsx scripts/avatares-bonecos/gerar.tsx` e depois `python scripts/avatares-bonecos/estaticos.py docs/avatares/bonecos.png` (precisa de Pillow e do Chrome).
- **Corpo inteiro.** `gerar.tsx` grava também `public/avatars/corpo/boneco-*.svg`: a cabeça e o tronco do boneco sobre braços, short e tênis do programa (`corpo.ts`). A pose vem do fragmento da URL, sem JavaScript: `#palma`, `#vitoria` (braços para cima, balançando) e `#ombro`; sem fragmento, parado. `corpo/_corpo.svg` é só o corpo, para quem usa avatar da coleção original ou as iniciais: a tela de vitória põe o retrato redondo no lugar da cabeça.
- **Caricaturas da bancada.** Seguem as feições das caricaturas da coleção original, feitas a partir de fotos: a barba cheia e os óculos do Cazé, o fone do Luisinho, o boné virado do Igor, o platinado e os óculos escuros do Chico, o cartão do Beltrão e o cabelo cheio e o crachá do Allan Stag.
- **Movimento.** Cada um faz o próprio gesto por cerca de 2 segundos e descansa até completar o ciclo de 5,6 a 7,6 segundos. Com movimento reduzido, fica parado.
- **Peso.** Os 106 SVGs somam 620 KB (média de 6 KB, máximo de 13 KB). Os WebPs têm média de 16 KB.

## Integração com o Desembola

- Reutilize `PlayerMark` com o jogador da sala, incluindo o campo `avatar`. Ele compartilha com a gaveta o carregamento pela área visível. Até seis retratos simultâneos podem rodar em SVG animado por documento. Os demais retratos visíveis, e todos em dispositivos com movimento reduzido, usam WebP. Se os arquivos aplicáveis falharem, a marca usa as iniciais.
- O cartão **Quem é você?** e o controle abrem `AvatarSheet`, que usa `RetroAvatarPicker`. A galeria mostra as opções da categoria ativa. A prévia e o aviso de troca têm prioridade sobre as miniaturas.
- `Player.avatar` continua guardando o ID. `initials` representa a escolha explícita das iniciais. A leitura aceita também `static:<id>` da coleção de origem, e o sorteio trata as duas variantes como a mesma figura.

## Validação

A conferência local usou Chromium com a TV e os celulares em contextos separados. Um jogador sem controle mestre escolheu o avatar na entrada, trocou o avatar na sala, recarregou e voltou à mesma vaga. A TV acompanhou a troca e a volta para as iniciais. A galeria foi testada por teclado, em 360 × 500 e 640 × 310 px, e a entrada sem avatar escolhido abriu sem requisitar arquivos da galeria.

### Coleção animada

- **Peso da coleção original.** Os 64 SVGs somam 1,8 MB, ou 622 KB com gzip (média de 28 KB, máximo de 50 KB). Os 64 WebPs estáticos somam 3,1 MB (média de 48 KB, máximo de 59 KB). Nenhum arquivo entra no bundle. Cada retrato só pede o seu arquivo quando aparece na tela, e um retrato que sai da tela fica parado no WebP em vez de voltar às iniciais.
- **Roteiro.** `python scripts/avatar-integration-local.py full|desembola|limite|local|compare` usa o servidor em `http://localhost:4182` (`NODE_ENV=production PORT=4182 npx tsx server.ts` depois de `npm run build`). As capturas e o GIF ficam em [`integracao/`](integracao/). O roteiro cobre a entrada por QR e por código, a gaveta, o topo do controle, a troca no lobby com aviso na TV, o movimento reduzido, Desembola e Limite até o fim, Uma tela só com oito convidados (6 animações e o resto em WebP) e o celular de 360 px.
