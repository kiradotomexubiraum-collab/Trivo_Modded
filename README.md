# Trivo Neutron Nova

Tema roxo com imagem de fundo para o **Trivo Desktop** (Windows). Um executável só: instala, liga/desliga na hora e volta ao Trivo original.

> Projeto de fãs, sem ligação oficial com o Trivo. Ele **não distribui código do Trivo**: só edita, em pontos fixos, a cópia que já está no seu computador.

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
| Mudar cores/imagem | edite `%APPDATA%\Trivo\temas\neutron-nova.css` (ou use **4) Trocar a imagem**); Ctrl+Shift+N duas vezes para ver |
| Mudar as animações | edite `%APPDATA%\Trivo\temas\neutron-nova-animacoes.css` |
| Depois que o Trivo se atualizar | abra o executável: ele oferece reaplicar o tema. Se a versão nova for desconhecida, não altera nada e o Trivo continua sem tema |
| Depois de baixar uma versão nova deste programa | abra o executável: se os blocos instalados no Trivo forem de uma versão anterior, ele avisa e oferece atualizar. Os CSS que você editou só são trocados pelo comando `instalar` (e a sua versão vira `.bak`) |

## Menu nas Configurações

Em **Configurações**, logo depois da caixa "Tema", aparece a caixa **Neutron Nova** (e o cartão "Neutron Nova" dentro do seletor de temas). Ela copia a aparência da caixa do próprio app e usa as cores dele. Tudo vale na hora e fica salvo:

- **Tema Neutron Nova** e **Animações:** as duas chaves.
- **Imagem de fundo:** link `https://` direto da imagem. Se a imagem vier de um domínio novo, a página recarrega uma vez (a política de segurança do app só muda no carregamento); trocar por outra imagem do mesmo domínio ou remover a imagem não recarrega.
- **Escurecimento da imagem:** de 0 a 80%.
- **Cor de destaque:** botões, seleção e linhas. **Restaurar** volta ao roxo.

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
