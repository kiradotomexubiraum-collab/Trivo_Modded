# Trivo Neutron Nova

Mod de personalização completa para o **Trivo Desktop** (Windows): temas e cores ajustáveis (**Tema Custom** + editor visual **Editar temas**), plano de fundo dinâmico (cor sólida, imagem, GIF animado ou vídeo em loop de até 30s), animações opcionais e envio/visualização de mídia e arquivos no chat. Um executável só: instala, liga/desliga na hora e volta ao Trivo original.

> Projeto de fãs, sem ligação oficial com o Trivo. Ele **não distribui código do Trivo**: só edita, em pontos fixos, a cópia que já está no seu computador.

## Novidades da v1.2.0

- **Escolher do PC:** selecione imagens, GIFs e vídeos em loop diretamente do computador, sem precisar hospedar o arquivo antes.
- **Presets inteligentes:** cada preset salva e alterna automaticamente o plano de fundo (imagem, GIF ou vídeo), o escurecimento, o desfoque, a opacidade e a cor de destaque junto com o tema.
- **Sincronização em tempo real:** as cores e o plano de fundo ficam sincronizados entre **Tema Custom** e **Editar temas**.
- **Abas superiores reorganizáveis:** arraste e solte as abas como num navegador; a ordem escolhida fica salva.
- **Configurações em tela cheia ou janela flutuante:** escolha entre a janela flutuante centralizada e o modo que ocupa a tela inteira.
- **Push-to-Talk global no Windows:** use **Apertar para falar** com a coluna **VALE SEMPRE** em Atalhos.
- **Mensagens longas:** textos acima de 2.000 caracteres são enviados automaticamente como anexo `mensagem.txt`.
- **Modo econômico automático:** em segundo plano (minimizado ou sem foco), o mod pausa o vídeo de fundo e reduz `backdrop-filter` para economizar recursos.

## Usar

1. Baixe `TrivoNeutronNova.exe` em **Releases** e dê dois cliques (de qualquer pasta). O Windows pode avisar que o programa é de editor desconhecido: o `.exe` não é assinado, e o `SHA256.txt` da release serve para conferir o arquivo.
2. Na primeira vez ele acha o Trivo, mostra **o que vai alterar** e pergunta `Instalar o tema agora? [S/n]`. Depois pede o link da imagem de fundo (`https://...`, opcional) e, se o Trivo estiver aberto, pergunta antes de fechá-lo.
3. No fim pergunta se abre o Trivo. Nas próximas vezes o mesmo programa mostra um painel (abrir, ligar/desligar o tema, ligar/desligar as animações, trocar a imagem, desinstalar, criar atalho); **Enter abre o Trivo**. Se o Trivo tiver se atualizado e o tema saído, ele avisa e oferece reaplicar.

| Quero | Como |
|---|---|
| Ligar/desligar o tema sem reiniciar | **Ctrl+Shift+N** dentro do Trivo, ou o cartão **Neutron Nova** em Configurações > Tema (a escolha fica salva) |
| Abrir o Trivo e manter o tema após atualizações | abra o executável e aperte Enter (ou use **6) Criar atalho** e abra o Trivo por ele) |
| Voltar ao Trivo original | executável → **5) Voltar ao Trivo original**; ele pergunta antes (Enter = não) |
| Ligar/desligar as animações | executável → **3) Animações** (ou `animacoes ligar|desligar`); Ctrl+Shift+N duas vezes aplica com o Trivo aberto |
| Mudar cores/imagem (preset) | use **Configurações > Aparência > Editar temas** ou edite `%APPDATA%\Trivo\temas\neutron-nova.preset.json` e rode `TrivoNeutronNova.exe gerar`; a imagem é `fundo.url`, as cores ficam em `escuro` e `claro`. Ctrl+Shift+N duas vezes para ver |
| ~~Mudar cores/imagem~~ (CSS manual) | edite `%APPDATA%\Trivo\temas\neutron-nova.css` (ou use **4) Trocar a imagem**); Ctrl+Shift+N duas vezes para ver |
| Mudar as animações | edite `%APPDATA%\Trivo\temas\neutron-nova-animacoes.css` |
| Depois que o Trivo se atualizar | abra o executável: ele oferece reaplicar o tema. Se a versão nova for desconhecida, não altera nada e o Trivo continua sem tema |
| Depois de baixar uma versão nova deste programa | abra o executável: se os blocos instalados no Trivo forem de uma versão anterior, ele avisa e oferece atualizar. Os CSS que você editou só são trocados pelo comando `instalar` (e a sua versão vira `.bak`) |

## Presets incluídos

Além do **Neutron Nova**, o mod já vem com 5 presets prontos (cada um com versão escura e clara harmonizadas):

| Preset | Estilo |
|---|---|
| **Midnight OLED** | preto profundo com azul elétrico |
| **Sakura Neon** | rosa neon sobre fundo quase preto |
| **Emerald Matrix** | verde esmeralda sobre fundo escuro esverdeado |
| **Sunset Amber** | laranja e âmbar quentes |
| **Arctic Ice** | azul gelo e ciano |

Eles são embutidos no código (não dependem de arquivos externos nem de links) e aparecem em **Configurações > Aparência**:

- nos cartões da seção **Tema Custom**, junto do cartão Neutron Nova;
- na lista **Presets salvos** do editor **Editar temas**.

Dá para aplicar e editar à vontade. Como o Neutron Nova, eles **não têm o botão Excluir**; para guardar uma variação, use **Salvar como novo** com outro nome.

## Enviar arquivos e pastas no chat

No chat do Trivo, o mod adiciona um botão **+** ao lado da caixa de mensagem e também aceita arrastar/soltar:

- **Anexar** pelo botão **+**: escolha um ou vários arquivos;
- **Arrastar e soltar** arquivos ou pastas direto na conversa;
- **Colar** um arquivo da área de transferência.

Arquivos são enviados em partes e hospedados no Catbox/Litterbox (limite de 1 GB por envio). Pastas e vários arquivos de uma vez são compactados em `.zip` automaticamente antes do upload.

## Galeria de Wallpapers

O repositório tem uma pasta `wallpapers/` para compartilhar fundos prontos:

- `wallpapers/imagens/` — imagens (PNG, JPG, WEBP...);
- `wallpapers/gifs/` — GIFs animados;
- `wallpapers/videos/` — vídeos em loop (`.mp4` ou `.webm`, até 30 segundos).

As pastas ficam versionadas mesmo vazias (cada uma tem um `.gitkeep`). Para pegar o link direto de um arquivo no GitHub:

1. Abra o arquivo dentro de `wallpapers/` no GitHub.
2. Clique em **Raw** (ou **Baixar** / ícone de copiar o link bruto).
3. Copie a URL direta, que fica no domínio `githubusercontent.com` (normalmente `https://raw.githubusercontent.com/...`).
4. No Trivo, abra **Configurações > Aparência > Neutron Nova > Plano de fundo**:
   - para imagens e GIFs, escolha **Imagem / GIF**, cole o link e clique em **Aplicar**;
   - para vídeos, escolha **Vídeo em loop**, cole o link `.mp4`/`.webm` e clique em **Aplicar**.

A CSP do mod já libera `https://raw.githubusercontent.com/kiradotomexubiraum-collab/Trivo_Modded/main/wallpapers/` e `https://raw.githubusercontent.com` para imagens e mídia, então os links crus do GitHub funcionam direto no plano de fundo.

### 🖼️ Imagens Estáticas

| Tema | Prévia | Link direto (`Raw`) |
| :--- | :---: | :--- |
| **Lírio Vermelho** | <img src="wallpapers/imagens/lirio-vermelho-branco.png" width="160"/> | `https://raw.githubusercontent.com/kiradotomexubiraum-collab/Trivo_Modded/main/wallpapers/imagens/lirio-vermelho-branco.png` |
| **Rei na Batalha** | <img src="wallpapers/imagens/rei-coroa-batalha.png" width="160"/> | `https://raw.githubusercontent.com/kiradotomexubiraum-collab/Trivo_Modded/main/wallpapers/imagens/rei-coroa-batalha.png` |
| **Cavaleiro nas Rosas** | <img src="wallpapers/imagens/cavaleiro-rosas-vermelhas.png" width="160"/> | `https://raw.githubusercontent.com/kiradotomexubiraum-collab/Trivo_Modded/main/wallpapers/imagens/cavaleiro-rosas-vermelhas.png` |
| **Evangelion Lua Vermelha** | <img src="wallpapers/imagens/evangelion-lua-vermelha.png" width="160"/> | `https://raw.githubusercontent.com/kiradotomexubiraum-collab/Trivo_Modded/main/wallpapers/imagens/evangelion-lua-vermelha.png` |
| **Eclipse nas Montanhas** | <img src="wallpapers/imagens/eclipse-montanhas-pb.png" width="160"/> | `https://raw.githubusercontent.com/kiradotomexubiraum-collab/Trivo_Modded/main/wallpapers/imagens/eclipse-montanhas-pb.png` |
| **Mimikyu** | <img src="wallpapers/imagens/mimikyu-pokemon.png" width="160"/> | `https://raw.githubusercontent.com/kiradotomexubiraum-collab/Trivo_Modded/main/wallpapers/imagens/mimikyu-pokemon.png` |
| **A Criação de Adão (P&B)** | <img src="wallpapers/imagens/criacao-de-adao-pb.png" width="160"/> | `https://raw.githubusercontent.com/kiradotomexubiraum-collab/Trivo_Modded/main/wallpapers/imagens/criacao-de-adao-pb.png` |
| **Árvore e Lua Cheia** | <img src="wallpapers/imagens/arvore-lua-cheia-vermelha.png" width="160"/> | `https://raw.githubusercontent.com/kiradotomexubiraum-collab/Trivo_Modded/main/wallpapers/imagens/arvore-lua-cheia-vermelha.png` |
| **Reze (Chainsaw Man)** | <img src="wallpapers/imagens/reze-chainsaw-man.png" width="160"/> | `https://raw.githubusercontent.com/kiradotomexubiraum-collab/Trivo_Modded/main/wallpapers/imagens/reze-chainsaw-man.png` |
| **Godzilla Neon Roxo** | <img src="wallpapers/imagens/godzilla-neon-roxo.png" width="160"/> | `https://raw.githubusercontent.com/kiradotomexubiraum-collab/Trivo_Modded/main/wallpapers/imagens/godzilla-neon-roxo.png` |
| **Windows 7 Anime Neko** | <img src="wallpapers/imagens/windows7-anime-neko.png" width="160"/> | `https://raw.githubusercontent.com/kiradotomexubiraum-collab/Trivo_Modded/main/wallpapers/imagens/windows7-anime-neko.png` |
| **Windows 10 Roxo Gato** | <img src="wallpapers/imagens/windows10-roxo-gato.png" width="160"/> | `https://raw.githubusercontent.com/kiradotomexubiraum-collab/Trivo_Modded/main/wallpapers/imagens/windows10-roxo-gato.png` |
| **Gengar Neon Roxo** | <img src="wallpapers/imagens/gengar-neon-roxo.png" width="160"/> | `https://raw.githubusercontent.com/kiradotomexubiraum-collab/Trivo_Modded/main/wallpapers/imagens/gengar-neon-roxo.png` |

### 🎞️ GIFs Animados

| Tema | Prévia | Link direto (`Raw`) |
| :--- | :---: | :--- |
| **Campo e Borboletas** | <img src="wallpapers/gifs/campo-borboletas-anime.gif" width="160"/> | `https://raw.githubusercontent.com/kiradotomexubiraum-collab/Trivo_Modded/main/wallpapers/gifs/campo-borboletas-anime.gif` |
| **Pôr do Sol Roxo (Anime)** | <img src="wallpapers/gifs/por-do-sol-roxo-anime.gif" width="160"/> | `https://raw.githubusercontent.com/kiradotomexubiraum-collab/Trivo_Modded/main/wallpapers/gifs/por-do-sol-roxo-anime.gif` |
| **Sino de Vento Roxo** | <img src="wallpapers/gifs/sino-de-vento-roxo.gif" width="160"/> | `https://raw.githubusercontent.com/kiradotomexubiraum-collab/Trivo_Modded/main/wallpapers/gifs/sino-de-vento-roxo.gif` |
| **Olhos Laranja e Flores** | <img src="wallpapers/gifs/olhos-laranja-flores.gif" width="160"/> | `https://raw.githubusercontent.com/kiradotomexubiraum-collab/Trivo_Modded/main/wallpapers/gifs/olhos-laranja-flores.gif` |
| **Paisagem Pixel Roxa** | <img src="wallpapers/gifs/paisagem-pixel-roxa.gif" width="160"/> | `https://raw.githubusercontent.com/kiradotomexubiraum-collab/Trivo_Modded/main/wallpapers/gifs/paisagem-pixel-roxa.gif` |
| **Trem e Rua no Japão** | <img src="wallpapers/gifs/trem-rua-japao-anime.gif" width="160"/> | `https://raw.githubusercontent.com/kiradotomexubiraum-collab/Trivo_Modded/main/wallpapers/gifs/trem-rua-japao-anime.gif` |
| **Gatos na Colina (Pixel)** | <img src="wallpapers/gifs/gatos-colina-pixel.gif" width="160"/> | `https://raw.githubusercontent.com/kiradotomexubiraum-collab/Trivo_Modded/main/wallpapers/gifs/gatos-colina-pixel.gif` |
| **Cachoeira na Floresta (Pixel)** | <img src="wallpapers/gifs/cachoeira-floresta-pixel.gif" width="160"/> | `https://raw.githubusercontent.com/kiradotomexubiraum-collab/Trivo_Modded/main/wallpapers/gifs/cachoeira-floresta-pixel.gif` |
| **Janela Céu Roxo Lo-fi** | <img src="wallpapers/gifs/janela-ceu-roxo-lofi.gif" width="160"/> | `https://raw.githubusercontent.com/kiradotomexubiraum-collab/Trivo_Modded/main/wallpapers/gifs/janela-ceu-roxo-lofi.gif` |
| **Campo de Flores (P&B)** | <img src="wallpapers/gifs/campo-flores-pb-anime.gif" width="160"/> | `https://raw.githubusercontent.com/kiradotomexubiraum-collab/Trivo_Modded/main/wallpapers/gifs/campo-flores-pb-anime.gif` |
| **Casa Japonesa na Chuva** | <img src="wallpapers/gifs/casa-japonesa-chuva.gif" width="160"/> | `https://raw.githubusercontent.com/kiradotomexubiraum-collab/Trivo_Modded/main/wallpapers/gifs/casa-japonesa-chuva.gif` |
| **Estação Pixel na Chuva** | <img src="wallpapers/gifs/estacao-pixel-chuva.gif" width="160"/> | `https://raw.githubusercontent.com/kiradotomexubiraum-collab/Trivo_Modded/main/wallpapers/gifs/estacao-pixel-chuva.gif` |
| **Flores Brancas ao Vento** | <img src="wallpapers/gifs/flores-brancas-vento.gif" width="160"/> | `https://raw.githubusercontent.com/kiradotomexubiraum-collab/Trivo_Modded/main/wallpapers/gifs/flores-brancas-vento.gif` |
| **Céu Estrelado e Pinheiros** | <img src="wallpapers/gifs/ceu-estrelado-pinheiros.gif" width="160"/> | `https://raw.githubusercontent.com/kiradotomexubiraum-collab/Trivo_Modded/main/wallpapers/gifs/ceu-estrelado-pinheiros.gif` |
| **Nuvens no Lago (Anime)** | <img src="wallpapers/gifs/nuvens-lago-anime.gif" width="160"/> | `https://raw.githubusercontent.com/kiradotomexubiraum-collab/Trivo_Modded/main/wallpapers/gifs/nuvens-lago-anime.gif` |
| **Cerejeiras Sakura** | <img src="wallpapers/gifs/cerejeiras-sakura-anime.gif" width="160"/> | `https://raw.githubusercontent.com/kiradotomexubiraum-collab/Trivo_Modded/main/wallpapers/gifs/cerejeiras-sakura-anime.gif` |

## Menu nas Configurações

Em **Configurações**, logo depois da caixa "Tema", aparece a caixa **Neutron Nova** (e o cartão "Neutron Nova" dentro do seletor de temas). Ela copia a aparência da caixa do próprio app e usa as cores dele. Tudo vale na hora e fica salvo:

- **Tema Neutron Nova** e **Animações:** as duas chaves.
- **Plano de fundo:** três modos em cartões (o selecionado ganha a borda de destaque):
  - **Cor sólida:** usa a cor `fundo` do preset ativo, permitindo temas totalmente sólidos (ex.: preto puro `#000000`);
  - **Imagem / GIF:** link `https://` direto da imagem (inclusive `.gif` animado). Se a imagem vier de um domínio novo, a página recarrega uma vez (a política de segurança do app só muda no carregamento); trocar por outra imagem do mesmo domínio ou remover a imagem não recarrega;
  - **Vídeo em loop:** link `https://` de um `.mp4`/`.webm` ou um arquivo local (até 25 MB), tocado em loop, mudo e em tela cheia atrás da interface. O vídeo deve ter **até 30 segundos**: durações maiores são recusadas e a configuração é limpa. O player espera o domínio novo entrar na CSP e recarrega a página uma vez quando necessário.
- **Escurecimento da imagem:** de 0 a 80% (também escurece o vídeo de fundo).
- **Cor de destaque:** botões, seleção e linhas. **Restaurar** volta ao roxo.

Os cartões personalizados (incluindo os 5 presets embutidos) aparecem na seção **Tema Custom**, logo abaixo de **Tema** e antes da caixa **Neutron Nova**. A grade nativa (Automático, Escuro, Claro, Brasa) não é alterada, e o cartão aplicado no momento recebe o selo **Ativo**.

### Editor de temas

A aba **Editar temas** (dentro de Aparência) abre o editor da Neutron Nova: escolha de preset, **Cor de fundo**, cores principal/destaque/texto dos temas escuro e claro, desfoque, opacidade e o rodapé para **Salvar como novo**, **Aplicar / Salvar**, **Excluir**, **Exportar JSON** e **Importar JSON**. Sem imagem ou vídeo, a cor de fundo do preset vira o fundo sólido do app. O preset ativo, o "Padrão" e os presets incluídos no mod não podem ser excluídos. Tudo é salvo em `%APPDATA%\Trivo\temas\`.

O que o menu manda para o programa é filtrado: só chaves conhecidas, link só `https://`, escurecimento entre 0 e 80% e cor no formato `#rrggbb`. Qualquer outra coisa é ignorada.

O escurecimento usa a variável `--nn-escurecer` do `neutron-nova.css`. Se você editou esse CSS à mão numa versão antiga, troque o `0.40` do `linear-gradient` por `var(--nn-escurecer, 0.4)`; o CSS sem edições é atualizado sozinho.

## Animações

Ficam num arquivo à parte (`neutron-nova-animacoes.css`) e valem só com o tema ligado. Todas usam apenas `translate`, `scale`, `rotate` e `opacity` (baratas), nada roda em loop e **nenhuma aparece se o Windows estiver com as animações desligadas** ("reduzir movimento").

- **Engrenagem de configurações:** gira 90° ao passar o mouse. É achada pelo nome acessível do botão (`aria-label`/`title`: "Configurações", "Settings", "Ajustes").
- **Botões de áudio e volume:** no painel do usuário, microfone, fones e afins só aparecem ao passar o mouse (ou ao navegar por teclado). Botões **ativos** (por exemplo, microfone mutado) continuam à vista. O painel é achado sozinho a partir da engrenagem: um bloco baixo (até 120 px) que também tenha botões com nomes de áudio. Se o Trivo não tiver esse painel, nada é escondido.
- **Botões de ícone:** "pulinho" no hover; **transições de cor** suaves em botões, links e campos (sem sobrepor as transições que o app já tem).
- **Menus, selects, popovers e tooltips:** entram deslizando do lado certo; tooltips crescem a partir do ponto de ancoragem. **Modais:** fade e subida. Itens de menu deslizam 2 px no hover.

Hover de canais, lista de membros e nome nas mensagens dependem do HTML do Trivo: aperte **F7** com o app aberto (o ideal é um arquivo com a tela normal, outro com um menu aberto e outro com as Configurações) e use `%APPDATA%\Trivo\diagnostico-layout-N.txt`. O arquivo é o **esqueleto** da página: tags, nomes de classes e nomes de atributos; as duas primeiras linhas (`<html>` e `<body>`) mostram também os **valores** dos atributos, porque ali ficam as chaves do app (tema, movimento); e os contêineres grandes levam uma nota com a cor de fundo, blur e tamanho (para achar painéis translúcidos e modais). Não leva textos, nomes, mensagens, links, ids nem valores de campos. Dá para abri-lo no Bloco de Notas antes de compartilhar: confira só as linhas `<html>` e `<body>`.

As animações são inspiradas em ideias do tema Chillax para Discord; o código é escrito do zero para o Trivo.

Linha de comando: `TrivoNeutronNova.exe instalar|voltar|ligar|desligar|animacoes|status|abrir|atalho|verificar|menu` (opções: `--pasta`, `--fundo`, `--perfil`, `--sim`, `--limpar`, `--religar-fusivel`, `--nao-abrir`).

## O que ele mexe (transparência)

- `resources\app.asar`: insere 3 blocos marcados `NEUTRON-NOVA` em `dist/main/janela.js`. O original fica salvo em `resources\app.asar.original`.
- `Trivo.exe`: desliga **um byte** (o fusível `EnableEmbeddedAsarIntegrityValidation`), senão o Electron recusa um `app.asar` editado. Isso reduz a proteção do app contra adulteração e invalida a assinatura digital do `.exe` enquanto o tema estiver instalado. O instalador guarda como o fusível estava (`temas\neutron-nova.estado.json`) e **"Voltar ao original" o religa**, deixando o `Trivo.exe` idêntico ao original. Se o estado anterior não for conhecido, use `voltar --religar-fusivel`.
- CSP do servidor: acrescenta só a origem da sua imagem, `fonts.googleapis.com` e `fonts.gstatic.com`.
- `%APPDATA%\Trivo\temas\`: os CSS do tema e das animações, a configuração e o estado do fusível.
- Na página do Trivo: um cartão "Neutron Nova" é acrescentado, só na tela, ao seletor de temas, e uma caixa "Neutron Nova" depois da caixa "Tema" das Configurações (clonado do cartão "Brasa", achado pelo texto). Se o seletor mudar e o cartão não aparecer, o resto do tema continua funcionando; **F8** grava `%APPDATA%\Trivo\diagnostico-tema.html` para ajustar. Com as animações ligadas, um pequeno script marca o painel do usuário (atributos `data-nn-*`) para os botões de áudio poderem aparecer só no hover.

Se o instalador não reconhecer a versão do Trivo, ele **para sem alterar nada**.

## Desenvolver

```bash
node test/teste.js        # testes (sem dependências)
node src/instalar.js      # o assistente (o mesmo que o .exe mostra ao abrir)
Gerar-exe.cmd             # no Windows: testa e gera dist\TrivoNeutronNova.exe (precisa de Node 22+ e internet)
```

O `.exe` também é gerado pelo GitHub Actions ao criar uma tag `v*` (roda os testes, empacota com compressão, faz um autoteste do executável e publica o `.exe` com o `SHA256.txt`).


