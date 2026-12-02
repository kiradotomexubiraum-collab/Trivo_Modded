# Trivo Neutron Nova

Tema roxo com imagem de fundo para o **Trivo Desktop** (Windows). Um executável só: instala, liga/desliga na hora e volta ao Trivo original.

> Projeto de fãs, sem ligação oficial com o Trivo. Ele **não distribui código do Trivo**: só edita, em pontos fixos, a cópia que já está no seu computador.

## Usar

1. Baixe `TrivoNeutronNova.exe` em **Releases** e dê dois cliques (de qualquer pasta).
2. Escolha **1) Instalar**. Ele acha o Trivo, fecha se estiver aberto (pergunta antes), instala e pergunta o link da imagem de fundo (`https://...`, opcional).
3. Abra o Trivo.

| Quero | Como |
|---|---|
| Ligar/desligar o tema sem reiniciar | **Ctrl+Shift+N** dentro do Trivo, ou o cartão **Neutron Nova** em Configurações > Tema (a escolha fica salva) |
| Abrir o Trivo e manter o tema após atualizações | executável → **6) Abrir o Trivo** (ou **7) Criar atalho** na área de trabalho e abra por ele) |
| Voltar ao Trivo original | executável → **2) Voltar ao Trivo original** |
| Mudar cores/imagem | edite `%APPDATA%\Trivo\temas\neutron-nova.css` (ou `neutron-nova.json` para a imagem); Ctrl+Shift+N duas vezes para ver |
| Depois que o Trivo se atualizar | abra o Trivo pelo **Abrir**/atalho: ele reaplica o tema sozinho. Se a versão nova for desconhecida, abre o Trivo sem tema e não altera nada |

Linha de comando: `TrivoNeutronNova.exe instalar|voltar|ligar|desligar|status|abrir|atalho` (opções: `--pasta`, `--fundo`, `--perfil`, `--sim`, `--limpar`, `--religar-fusivel`, `--nao-abrir`).

## O que ele mexe (transparência)

- `resources\app.asar`: insere 3 blocos marcados `NEUTRON-NOVA` em `dist/main/janela.js`. O original fica salvo em `resources\app.asar.original`.
- `Trivo.exe`: desliga **um byte** (o fusível `EnableEmbeddedAsarIntegrityValidation`), senão o Electron recusa um `app.asar` editado. Isso reduz a proteção do app contra adulteração e invalida a assinatura digital do `.exe` enquanto o tema estiver instalado. O instalador guarda como o fusível estava (`temas\neutron-nova.estado.json`) e **"Voltar ao original" o religa**, deixando o `Trivo.exe` idêntico ao original. Se o estado anterior não for conhecido, use `voltar --religar-fusivel`.
- CSP do servidor: acrescenta só a origem da sua imagem, `fonts.googleapis.com` e `fonts.gstatic.com`.
- `%APPDATA%\Trivo\temas\`: o CSS do tema, a configuração e o estado do fusível.
- Na página do Trivo: um cartão "Neutron Nova" é acrescentado, só na tela, ao seletor de temas (clonado do cartão "Brasa", achado pelo texto). Se o seletor mudar e o cartão não aparecer, o resto do tema continua funcionando; **F8** grava `%APPDATA%\Trivo\diagnostico-tema.html` para ajustar.

Se o instalador não reconhecer a versão do Trivo, ele **para sem alterar nada**.

## Desenvolver

```bash
node test/teste.js        # testes (sem dependências)
node src/instalar.js      # menu
npm i -g @yao-pkg/pkg && npm run build   # gera dist/TrivoNeutronNova.exe
```

O `.exe` também é gerado pelo GitHub Actions ao criar uma tag `v*`.
