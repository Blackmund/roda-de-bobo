# Escolha de avatar: como está hoje e 3 jeitos de deixar óbvio

Etapa 1: só diagnóstico e proposta. Nenhum código do jogo foi alterado.
Teste feito em 14/12/2026 no site publicado (https://roda-de-bobo.vercel.app), partindo do código da `origin/main` (c356bbb). Usei um perfil de navegador limpo, a TV em 1920×1080 e os celulares emulados em retrato (Pixel 7, 412×839).
Caminhos testados: TV + celulares (um celular entrou pelo link do QR, outro digitou o código), lobby, Desembola, Jogo do Limite, Só celulares e Uma tela só.

## Resumo em 4 linhas

1. Hoje o avatar só pode ser escolhido no **celular**, por uma aba chamada **"Avatares"**, ao lado da aba "Perfil". Nada na tela diz "escolha sua cara".
2. Quem não escolhe vira um **quadrado com as iniciais** (ex.: "BT"). A TV mostra esse quadrado em todos os jogos.
3. **Durante a partida não dá para trocar.** No modo **Uma tela só**, também não dá para escolher, mesmo com a TV dizendo "Toque no avatar para personalizar".
4. Recomendo a **Proposta 1**: avatar grande e já sorteado ao lado do nome, com o selo "TROCAR". Depois, a **Proposta 2** como complemento: o mesmo avatar tocável no topo do controle.

## 1. Onde dá para escolher hoje

| Lugar | Como chega | Funciona? | Captura |
|---|---|---|---|
| Celular, tela de entrada pelo QR/link (`ScreenMobileJoin`) | Aba **Avatares**, abaixo do código da sala | Sim | [04](capturas/04-cel-entrada-aba-avatares.png), [06](capturas/06-cel-entrada-perfil-com-avatar.png) |
| Celular, entrada por código (botão "Entrar na sala", `ScreenJoinRoom`) | A mesma aba **Avatares**, em outra tela com outros textos ("2. Identificação do jogador") | Sim | [10](capturas/10-cel2-entrar-por-codigo.png) |
| Celular, controle no lobby (`ScreenMobileController`) | Tocar no quadradinho de 44 px ao lado do nome **ou** na aba **Avatares** | Sim | [07](capturas/07-cel-controle-lobby.png), [14](capturas/14-cel2-lobby-aba-avatares.png) |
| Celular, durante o jogo (Desembola, Limite…) | Não há caminho | **Não** | [23](capturas/23-cel2-desembola-jogando.png), [27](capturas/27-cel1-limite.png) |
| TV, modo Uma tela só (`PlayerRosterSelector`) | A tela diz "Toque no avatar para personalizar" | **Não**: o toque não faz nada | [38](capturas/38-umatela-jogadores.png) |
| TV, lobby do TV + celulares e escalação dos jogos | Não há botão | Não | [13](capturas/13-tv-lobby-2-jogadores.png), [19](capturas/19-tv-desembola-jogadores.png) |
| Só celulares, celular de quem criou a sala | Só depois de "Iniciar jogo" o celular cai na tela de entrada; aí aparece a aba Avatares | Sim, mas tarde | [31](capturas/31-socel-anfitriao.png), [34](capturas/34-socel-anfitriao-desembola.png) |

No código, os seletores do lado da TV existem, mas não há nada que os abra:

* Em `ScreenLobby.tsx`, `setEditingAvatarPlayerId` só recebe `null` e `setIsGuestAvatarModalOpen(true)` nunca é chamado.
* Em `PlayerRosterSelector.tsx`, `setShowGuestAvatarModal(true)` e `setEditingAvatarPlayer(...)` também nunca são chamados. O texto da linha 514 ficou para trás desde o commit 04289bd, que trocou os avatares por iniciais.
* Em `ControllerView.tsx`, `showProfileAvatarModal` também nunca é aberto.

## 2. Como a pessoa descobre e o que confunde

**Descoberta.** A única pista é a palavra "Avatares" numa aba que parece um filtro, com o mesmo peso de "Perfil". O pedido da tela é outro: "Digite o código… escolha seu nome e entre". Nenhum texto convida a escolher uma cara.

O que confunde, em ordem de impacto:

1. **O "?" parece botão, mas não é.** Ao lado do nome há um quadrado branco com "?" ([06](capturas/06-cel-entrada-perfil-com-avatar.png), [10](capturas/10-cel2-entrar-por-codigo.png)). Ele tem cara de "toque aqui para pôr sua foto", mas no código é um `span aria-hidden`: tocar não faz nada. É o lugar onde a pessoa naturalmente tentaria.
2. **Abas escondem uma coisa ou a outra.** Na aba Avatares o campo do nome some, e na aba Perfil a grade some. Não dá para ver nome e cara juntos enquanto se escolhe.
3. **Fica abaixo da dobra.** Com o QR, a aba aparece só no meio da tela, e o botão "Entrar na sessão" fica abaixo da dobra ([04](capturas/04-cel-entrada-aba-avatares.png)). O foco automático vai para o campo do nome, que está na aba Perfil.
4. **Duas telas de entrada diferentes.** Quem entra pelo QR vê "Seu nome • Quem é você?". Quem toca em "Entrar na sala" vê "1. Código… / 2. Identificação do jogador" e "Ou digite seu apelido…". Os textos, a ordem e o visual mudam, e as duas usam as mesmas abas.
5. **No lobby, o picker abre dentro do cabeçalho.** Tocar no quadradinho de 44 px empurra todo o conteúdo para baixo ([14](capturas/14-cel2-lobby-aba-avatares.png)). Não há "Fechar" nem "Pronto": para sair é preciso tocar em "Perfil", que é onde ficam "Modo jogador / Controle mestre", algo sem relação com o avatar. O botão de 44 px não tem lápis nem rótulo visível (só `aria-label`).
6. **A grade abre na categoria "Bancada"**, que tem 5 caricaturas. A categoria aparece como "Bancada", "Resenha", "Arquibancada" etc., e só 4 dos 5 chips cabem na tela. São 63 avatares em 5 grupos, então achar um "de bicho" exige rolar os chips sem pista ("Mascotes" aparece cortado como "Mascote…").
7. **A primeira opção da grade é "Iniciais"**, já marcada. Isso passa a ideia de que já está tudo escolhido.

**Quantos toques hoje** (entrando pelo QR, nome já digitado): aba Avatares (1) → categoria, opcional (1) → avatar (1) → aba Perfil para conferir o nome, opcional (1) → rolar e "Entrar" (1). São de 3 a 5 toques, e o primeiro não é óbvio. No lobby também são de 3 a 4, com a tela pulando.

## 3. O que acontece se a pessoa não escolher

* Ela entra com o quadrado das iniciais (fundo vermelho, ex.: "BT"), no celular ([12](capturas/12-cel2-controle-sem-avatar.png)) e na TV ([13](capturas/13-tv-lobby-2-jogadores.png)).
* O avatar escolhido na última vez **não é reaproveitado** na tela de entrada, apesar de o código salvar `rb_selected_avatar_v1`. A entrada começa sempre em "Iniciais", a não ser que a pessoa toque num amigo da casa.
* Quem é adicionado pelo nome na TV, ou no modo Uma tela só, fica sempre com as iniciais, sem como mudar ([38](capturas/38-umatela-jogadores.png)).

## 4. A TV mostra a escolha?

Sim, a troca aparece na TV em poucos segundos ([16](capturas/16-tv-lobby-avatar-trocado.png)), mas em tamanho pequeno:

| Tela da TV | Tamanho do avatar | Captura |
|---|---|---|
| Lobby "Jogadores conectados" | cerca de 50 px | [16](capturas/16-tv-lobby-avatar-trocado.png) |
| Escalação do jogo | cerca de 50 px | [19](capturas/19-tv-desembola-jogadores.png) |
| Desembola, placar | grande, cerca de 190 px | [21](capturas/21-tv-desembola-jogo.png) |
| Jogo do Limite | cerca de 38 px | [26](capturas/26-tv-limite.png) |

A TV não dá nenhum aviso quando alguém troca. Na tela de escolher o jogo, ela não mostra ninguém.

No celular, durante o jogo: o Desembola mostra o avatar pequeno, sem toque ([23](capturas/23-cel2-desembola-jogando.png)). O Limite não mostra nem avatar nem nome ([27](capturas/27-cel1-limite.png)).

Outros achados no caminho, que não são de avatar:

* No **Só celulares**, o celular convidado ainda diz "Ao vivo na TV", "Olhe para a TV" e "Ver tela da TV".
* Na escalação do TV + celulares, os jogadores que estão no celular aparecem como "Local".
* Ao tocar em "Entrar na sala" num celular novo, o campo do código já vem com o código da sala que esse próprio celular acabou de criar (ex.: SRH2LX), e não vazio.

## 5. Propostas

Esboço das três: [esboco-propostas.png](esboco-propostas.png) (o fonte editável é [esboco-propostas.html](esboco-propostas.html)). Todas usam o mesmo picker que já existe (`RetroAvatarPicker`) e as cores e fontes da marca (navy #0a0b1e, crimson #e6194b, teal #17b8b8, creme, Anton).

![Esboços](esboco-propostas.png)

### Proposta 1: cara e nome no mesmo cartão (recomendada)

**Fluxo.**

1. A pessoa abre o link do QR ou digita o código.
2. Vê o cartão **"Quem é você?"**: avatar grande (cerca de 84 px), **já sorteado**, com o selo amarelo **TROCAR**, ao lado do campo do nome.
3. Tocar no avatar abre uma **gaveta de baixo** com o picker: Sortear, categorias e grade. O botão **Pronto** fecha.
4. "Entrar na sala".

Os amigos da casa continuam como atalhos. Tocar em um deles põe o nome e o avatar dele no cartão.

**Toques.** Zero para quem aceita o sorteio; 2 para trocar (avatar → escolhido, e a gaveta fecha sozinha ou com Pronto).

**Arquivos que mudariam.**

* `src/components/controller/ScreenMobileJoin.tsx` e `src/components/ScreenJoinRoom.tsx`: tirar as abas, montar o cartão e transformar o `?` num botão de verdade. Vale aproveitar para unificar os textos das duas telas.
* `src/components/AvatarProfileTabs.tsx`: deixa de ser usado na entrada.
* `src/components/RetroAvatarPicker.tsx`: uma variante "gaveta", com `<dialog>` preso embaixo e botão Pronto, ou o `RetroAvatarModal` reaproveitado.
* `src/utils/retroAvatars.ts` / `avatarCatalog.ts`: função de sorteio que evita avatares já usados na sala e reaproveita `loadLastSelectedAvatar`.

**Riscos para os outros jogos.** Baixos: a mudança fica toda antes da entrada na sala, e o `avatar` continua sendo enviado em `onRegisterPlayer`, igual a hoje. Pontos de atenção:

* O foco automático no nome, para quem chega pelo QR.
* O amigo da casa deve manter o avatar preferido dele (hoje é `quickSelectOptions`).
* `checkJoinName` continua igual.
* Os testes com `mobile-join-*` / `join-room-*`, como `mobileControllerRouting.test.ts`, `joinKeepsTeams.test.ts` e `fase1Backlog.test.ts`, precisam ser conferidos.
* Sortear em vez de "Iniciais" muda o padrão visual: a TV deixa de mostrar quadrados com letras para quem não escolhe. Os bots já têm avatar próprio e não são afetados.

### Proposta 2: avatar tocável no cabeçalho do celular (complemento)

**Fluxo.**

1. No lobby, entre rodadas e no fim da partida, o topo do controle mostra o avatar grande (cerca de 56 px) com o selo **TROCAR**.
2. Tocar abre a mesma gaveta da Proposta 1, sem empurrar a tela.
3. Ao escolher, a TV mostra um aviso curto: "Beto virou o Tatu Porteiro".

"Modo jogador / Controle mestre" ficam sempre visíveis, sem as abas.

**Toques.** 2: avatar → escolhido.

**Arquivos que mudariam.**

* `src/components/controller/ScreenMobileController.tsx`: tirar `AvatarProfileTabs`, aumentar o botão, pôr o selo e abrir a gaveta.
* Telas de fim de partida no celular (`mobile-gameover-*`), para trocar entre partidas.
* `src/components/host/ScreenModeSelect.tsx`: avatar maior na lista de conectados e o aviso de troca.
* Opcional: mostrar o avatar no topo dos controles dos jogos que hoje não mostram, como o Limite (`src/components/controller/games/*`).

**Riscos.**

* A troca grava em `room.players` por `onUpdateRoom`. Liberar isso **durante a rodada** pode concorrer com o estado do jogo que a TV está escrevendo, e alguns jogos usam `players` para turno e placar. Por isso a proposta libera a troca só no lobby, entre rodadas e no fim da partida.
* Mexer no cabeçalho do controle afeta todos os jogos que usam `ScreenMobileController` no lobby. Os testes de roteamento do controle precisam ser conferidos.

### Proposta 3: sorteio com "trocar" numa tela própria (alternativa)

**Fluxo.**

1. Depois de digitar o nome e tocar em "Continuar", aparece uma tela só para o avatar: "Beto, sua cara na roda é…", com o avatar sorteado em tamanho grande (cerca de 150 px) e o nome dele.
2. Os botões são **Fechou, entrar**, **Sortear outro** e **Ver todos** (que abre a grade).

**Toques.** 1 a mais que hoje para quem aceita ("Continuar" e depois "Fechou"). É divertido e combina com o tom do jogo.

**Arquivos que mudariam.** Os mesmos da Proposta 1, mais um passo extra (estado de etapa) nas duas telas de entrada.

**Riscos.**

* Acrescenta um passo para todo mundo, inclusive quem não liga para avatar, e isso pesa em festa com muita gente entrando ao mesmo tempo.
* Muda a ordem da entrada, que os testes de entrada esperam.
* O mesmo cuidado com amigos da casa e com o foco pelo QR.

## Recomendação

Recomendo a **Proposta 1 agora e a Proposta 2 em seguida**. Juntas, cobrem o momento da entrada e o lobby, sem passo novo e sem mexer na regra de nenhum jogo.

* **Resolve exatamente a queixa** ("nem sei onde consigo escolher"): a cara fica ao lado do nome, grande e com a palavra TROCAR, no lugar onde hoje há um "?" que parece botão e não é.
* **Ninguém fica sem avatar.** O sorteio substitui as iniciais e a TV fica mais viva, sem custar nenhum toque.
* **Menor risco:** só mexe antes da entrada na sala. O dado gravado (`avatar` em `players`) continua igual, então nenhum jogo precisa mudar.
* A **Proposta 2** reaproveita a mesma gaveta. Ela resolve "quero trocar depois" e a tela que pula no lobby, e o aviso na TV mostra que a troca funcionou.
* A Proposta 3 fica como variação de tom: dá para aplicá-la depois só ao botão "Sortear" da gaveta, com a revelação animada, sem o passo extra.

À parte das três propostas, sugiro corrigir já o texto **"Toque no avatar para personalizar"** no modo Uma tela só: ou religar o `RetroAvatarModal` que já está em `PlayerRosterSelector.tsx`, ou apagar a frase. Hoje ela promete algo que não acontece.

## Capturas

Todas estão em [capturas/](capturas/):

| Arquivo | O que mostra |
|---|---|
| `02-tv-host.png` | TV com o QR, sem jogadores |
| `04-cel-entrada-aba-avatares.png` | Entrada pelo QR, aba Avatares |
| `06-cel-entrada-perfil-com-avatar.png` | Aba Perfil com o avatar escolhido (o "?" vira a figura) |
| `07-cel-controle-lobby.png` | Controle no lobby, com o avatar de 44 px no topo |
| `10-cel2-entrar-por-codigo.png` | Entrada por código: outra tela, com o "?" |
| `12-cel2-controle-sem-avatar.png` | Quem não escolheu: iniciais "BT" |
| `13-tv-lobby-2-jogadores.png` | TV mostrando um avatar e um "BT" |
| `14-cel2-lobby-aba-avatares.png` | Picker aberto dentro do cabeçalho no lobby |
| `16-tv-lobby-avatar-trocado.png` | A TV reflete a troca, em tamanho pequeno |
| `19-tv-desembola-jogadores.png` | Escalação do Desembola, sem como editar |
| `21-tv-desembola-jogo.png` | Desembola na TV: avatares grandes |
| `23-cel2-desembola-jogando.png` | Desembola no celular: avatar pequeno, sem troca |
| `26-tv-limite.png` | Limite na TV: avatar de cerca de 38 px |
| `27-cel1-limite.png` | Limite no celular: sem avatar nem nome |
| `31-socel-anfitriao.png` | Só celulares: quem cria a sala não é jogador |
| `34-socel-anfitriao-desembola.png` | Só celulares: o dono só escolhe o avatar depois de iniciar o jogo |
| `37-socel-convidado-depois.png` | Só celulares: Desembola no celular convidado |
| `38-umatela-jogadores.png` | Uma tela só: "Toque no avatar para personalizar", e o toque não funciona |

## Implementado (P1 + P2)

Capturas do depois em [capturas-depois/](capturas-depois/), servidor local com TV e celulares emulados (Pixel 7).

| Antes | Depois |
|---|---|
| `04-cel-entrada-aba-avatares.png` (abas Perfil/Avatares) | `01-cel-entrada-qr.png` e `02-cel-gaveta-aberta.png`: cartão "Quem é você?" com avatar sorteado, selo TROCAR e gaveta |
| `10-cel2-entrar-por-codigo.png` (outra tela, "?") | `06-cel2-entrada-codigo.png`: mesmo cartão e mesmos textos |
| `12-cel2-controle-sem-avatar.png` (iniciais) | `07-cel2-controle-avatar-sorteado.png`: entra já com avatar |
| `14-cel2-lobby-aba-avatares.png` (picker empurra a tela) | `09-cel2-lobby-gaveta.png`: gaveta por cima; `10-tv-aviso-troca.png`: aviso na TV |
| `23-cel2-desembola-jogando.png` | `12`/`17b`: sem troca durante a rodada; `13`, `15`, `19`, `20`: troca entre rodadas e no fim, com aviso na TV |
| `27-cel1-limite.png` | `22`: sem troca na rodada; `24`/`25`: troca depois da revelação; `27`: fim |
| `37-socel-convidado-depois.png` | `30`–`32`: Só celulares, entrada e aviso no celular do anfitrião |
| `38-umatela-jogadores.png` (toque não funcionava) | `41`–`44`: Uma tela só, a gaveta abre para convidado e para amigo da casa |

O que mudou no código:

* Cartão compartilhado `WhoAreYouCard` nas duas entradas, com textos em `joinCopy.ts`. O avatar inicial vem de `pickStarterAvatar`: o último escolhido, se estiver livre; se não, um sorteado entre os livres. Amigo da casa tocado na lista mantém nome e avatar dele.
* `AvatarSheet` (gaveta de baixo, por cima da tela) reaproveita o `RetroAvatarPicker` com Sortear, categorias e grade.
* No controle: avatar grande com TROCAR no topo do lobby, sem abas. Também aparece a barra `ControllerAvatarBar` entre rodadas e no fim da partida, só nos momentos que `isBetweenRounds` reconhece.
* A troca vai como ação `SET_AVATAR`, que a TV aplica mesmo durante o Desembola, quando ela recusa estado inteiro vindo do celular. A TV mostra `AvatarChangeToast` por 3,5 s.
* Uma tela só: o botão do convidado e o avatar de cada jogador da lista abrem o `RetroAvatarModal`. A frase passou a ser "Toque na figura para trocar o avatar".
