# Avatares da Roda de Bobo

Os 64 personagens têm duas versões. Consulte a [prancha dos SVGs em repouso](colecao.png) e a [prancha de adesivos WebP](estaticos.png).

A Bancada segue o estilo do Chico Moedas, com traços grossos, cores chapadas e expressões exageradas. As referências do Chico foram as fotos enviadas pelo usuário. Para os outros cinco retratos, usamos as caricaturas da [coleção anterior](prancha.webp). A venda vermelha do Igor veio da versão do commit `224955a`. O novo retrato de Luis Felipe Freitas combina o [estudo de semelhança](../../analise-avatares/SEMELHANCA.md) com [uma foto da transmissão publicada pela CNN Brasil](https://www.cnnbrasil.com.br/esportes/futebol/ge-tv-casimiro-revela-que-globo-tentou-tirar-narrador-da-cazetv/). A risca lateral, o bigode, o moletom e o microfone escuro seguem a referência da cabine. As outras categorias preservam as ilustrações da primeira série de sete pranchas.

- **Vetorial** usa `public/avatars/<id>.svg`. A respiração do grupo `head` tem período independente da reação de `gesture`. Os raios do círculo acompanham a mudança de pose com uma pequena rotação. Os olhos piscam em intervalos irregulares e os acessórios acompanham a ação. O Cazé abre as mãos, o Donan aponta, a venda do Igor acompanha a cabeça e o Beltrão levanta o cartão. A boca e o microfone do LFF acompanham a narração. A mão do Chico lança a moeda e amortece a volta. Para inspecionar a pose de repouso, abra o SVG com o fragmento `#still`.
- **Estático** usa `public/avatars/static/<id>.webp`, com transparência, 384 × 384 pixels, contorno de adesivo e texturas mais finas. Os arquivos WebP antigos na raiz foram preservados.

## Perfil e sala

O jogador abre a aba **Avatares** ou toca no retrato ao lado do nome. A seleção destaca a borda, dá um salto curto na miniatura e mostra duas estrelas na prévia. Ao trocar de formato, o jogador mantém o personagem escolhido. Na modalidade local, o retrato de cada jogador abre a mesma galeria em um diálogo.

Quando o sistema pede movimento reduzido, a seleção usa apenas o destaque fixo e `PlayerMark` exibe o WebP correspondente. Essa preferência afeta somente o dispositivo e preserva a escolha enviada à sala.

O manifesto `src/utils/avatarIllustrations.json` associa IDs a nomes e categorias. Em `Player.avatar`, o ID simples indica o SVG, `static:<id>` indica o WebP e `initials` representa a escolha explícita das iniciais. A sala permite avatares repetidos. O perfil e o ranking priorizam a seleção atual da sala, inclusive em reconexões. Use `PlayerMark` para exibir o avatar com fallback para as iniciais.

## Referências da coleção anterior

A [prancha em WebP](prancha.webp) registra as artes anteriores que orientaram as silhuetas e os acessórios dos novos SVGs.

As ilustrações foram geradas individualmente pela ferramenta de imagem integrada do Codex. Cada geração recebeu um personagem, objeto ou ação próprios, conforme os rótulos da prancha. Nas caricaturas, foram pedidas poses e roupas inventadas, usando as fotos como referência facial. Para o cinema, foram pedidas silhuetas e figurinos próprios, com inspiração no cinema mudo, na matinê e em histórias como as de Mary Shelley.

> One original square avatar sticker for Roda de Bobo Brazilian retro party game. Flat saturated retro screen-print colors, very thick dark plum outlines, exaggerated expression, chunky graphic shapes, cream die-cut edge, true transparent background. Center close-up occupying 80% with margin all around, legible at 48 px. One distinct graphic, no lettering, logo, framing shapes or watermark.

- Cazé, Luís Felipe Freitas (LFF), Donan e Igor aparecem juntos no Desafio do Proibido. As participações de Beltrão aparecem em um CazéTV Live e em um episódio do Quem Sou Eu. [Desafio do Proibido](https://www.youtube.com/watch?v=4mPuaMRZKqA), [CazéTV Live](https://www.youtube.com/watch?v=KeJQ6Yz7pJI), [Quem Sou Eu?](https://www.youtube.com/watch?v=nIdI_VyeZOo)
- As entrevistas de Fernando Campos e Igor Rodrigues foram referências complementares para as aparências e nomes. [Donan no Charla Podcast](https://www.youtube.com/watch?v=17DiAK3AdZk), [Igor no Resenha com TF](https://www.youtube.com/watch?v=RqtYVZ20c1U)
- A Jabutilha reinterpreta a menção à maldição no Mega Resenha. A Venda da Nota e o Palpite de Testa exploram a venda e a faixa dos desafios. A coleção de arquibancada retrata situações de transmissão, como o chute na trave. [Mega Resenha](https://www.youtube.com/watch?v=7hSI_3uDmgg)
