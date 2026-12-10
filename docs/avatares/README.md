# Avatares da Roda de Bobo

A [prancha para aprovação](prancha.webp) mostra a coleção em tamanho ampliado e com uma amostra de cada arte a 48 px. Os arquivos do jogo ficam em `public/avatars/`, em WebP quadrado de 224 × 224 px. O manifesto `src/utils/avatarIllustrations.json` associa cada arquivo a um ID permanente, a um nome acessível em português e a uma categoria.

## Direção de arte

As ilustrações foram geradas individualmente pela ferramenta de imagem integrada do Codex. Cada geração recebeu um personagem, objeto ou ação próprios, conforme os rótulos da prancha. Nas caricaturas, foram pedidas poses e roupas inventadas, usando as fotos como referência facial. Para o cinema, foram pedidas silhuetas e figurinos próprios, com inspiração no cinema mudo, na matinê e em histórias como as de Mary Shelley.

> One original square avatar sticker for Roda de Bobo Brazilian retro party game. Flat saturated retro screen-print colors, very thick dark plum outlines, exaggerated expression, chunky graphic shapes, cream die-cut edge, true transparent background. Center close-up occupying 80% with margin all around, legible at 48 px. One distinct graphic, no lettering, logo, framing shapes or watermark.

- Cazé, Luís Felipe Freitas (LFF), Donan e Igor aparecem juntos no Desafio do Proibido. As participações de Beltrão aparecem em um CazéTV Live e em um episódio do Quem Sou Eu. [Desafio do Proibido](https://www.youtube.com/watch?v=4mPuaMRZKqA), [CazéTV Live](https://www.youtube.com/watch?v=KeJQ6Yz7pJI), [Quem Sou Eu?](https://www.youtube.com/watch?v=nIdI_VyeZOo)
- As entrevistas de Fernando Campos e Igor Rodrigues foram referências complementares para as aparências e nomes. [Donan no Charla Podcast](https://www.youtube.com/watch?v=17DiAK3AdZk), [Igor no Resenha com TF](https://www.youtube.com/watch?v=RqtYVZ20c1U)
- A Jabutilha reinterpreta a menção à maldição no Mega Resenha. A Venda da Nota e o Palpite de Testa exploram a venda e a faixa dos desafios. A coleção de arquibancada retrata situações de transmissão, como o chute na trave. [Mega Resenha](https://www.youtube.com/watch?v=7hSI_3uDmgg)

## Integração com o Desembola

- Reutilize `PlayerMark` com o jogador da sala, incluindo o campo `avatar`. A marca escolhe a figura pelo ID do catálogo e usa as iniciais quando a arte não se aplica ou falha ao carregar. Um nome visível continua identificando o jogador.
- `AvatarProfileTabs` e `RetroAvatarPicker` são as peças de interface. A galeria só monta ao abrir a aba Avatares e só renderiza as imagens da categoria ativa.
- A escolha usa o campo `Player.avatar` e o transporte existente da sala. Os valores legados continuam legíveis e o ID `initials` representa a escolha explícita de usar as iniciais. A entrada envia a escolha somente quando ela é feita, de modo que a vaga reconectada possa conservar o seu próprio avatar.
- As duas branches do Desembola têm dois arquivos em comum com esta entrega. Em `roomManager` (motor), preserve a confirmação de entrada junto do tratamento de revisões da partida. Em `ScreenMobileController` (visual), preserve a aba do perfil e a opção do Desembola no controle. Se houver mudanças simultâneas no servidor, regenere `api/index.mjs` no estado integrado com `npm run build:api`.

## Validação

A conferência local usou Chromium com a TV e os celulares em contextos separados. Um jogador sem controle mestre escolheu o avatar na entrada, trocou o avatar na sala, recarregou e voltou à mesma vaga. A TV acompanhou a troca e a volta para as iniciais. A galeria foi testada por teclado, em 360 × 500 e 640 × 310 px, e a entrada sem avatar escolhido abriu sem requisitar arquivos da galeria.
