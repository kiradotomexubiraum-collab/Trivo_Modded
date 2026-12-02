# Trivo Neutron Nova

Tema roxo com imagem de fundo para o **Trivo Desktop** (Windows). Um executável só: instala, liga/desliga na hora e volta ao Trivo original.

> Projeto de fãs, sem ligação oficial com o Trivo. Ele **não distribui código do Trivo**: só edita, em pontos fixos, a cópia que já está no seu computador.

## Usar

1. Baixe `TrivoNeutronNova.exe` em **Releases** e dê dois cliques (de qualquer pasta).
2. Escolha **1) Instalar**. Ele acha o Trivo, fecha se estiver aberto (pergunta antes), instala e pergunta o link da imagem de fundo (`https://...`, opcional).
3. Abra o Trivo.

| Quero | Como |
|---|---|
| Ligar/desligar o tema sem reiniciar | **Ctrl+Shift+N** dentro do Trivo (a escolha fica salva) |
| Voltar ao Trivo original | executável → **2) Voltar ao Trivo original** |
| Mudar cores/imagem | edite `%APPDATA%\Trivo\temas\neutron-nova.css` (ou `neutron-nova.json` para a imagem); Ctrl+Shift+N duas vezes para ver |
| Depois que o Trivo se atualizar | o tema some: rode o executável e instale de novo |

Linha de comando: `TrivoNeutronNova.exe instalar|voltar|ligar|desligar|status` (opções: `--pasta`, `--fundo`, `--perfil`, `--sim`, `--limpar`).

## O que ele mexe (transparência)

- `resources\app.asar`: insere 3 blocos marcados `NEUTRON-NOVA` em `dist/main/janela.js`. O original fica salvo em `resources\app.asar.original`.
- `Trivo.exe`: desliga **um byte** (o fusível `EnableEmbeddedAsarIntegrityValidation`), senão o Electron recusa um `app.asar` editado. Isso reduz a proteção do app contra adulteração. "Voltar ao original" **não** religa o fusível.
- CSP do servidor: acrescenta só a origem da sua imagem, `fonts.googleapis.com` e `fonts.gstatic.com`.
- `%APPDATA%\Trivo\temas\`: o CSS do tema e a configuração.

Se o instalador não reconhecer a versão do Trivo, ele **para sem alterar nada**.

## Desenvolver

```bash
node test/teste.js        # testes (sem dependências)
node src/instalar.js      # menu
npm i -g @yao-pkg/pkg && npm run build   # gera dist/TrivoNeutronNova.exe
```

O `.exe` também é gerado pelo GitHub Actions ao criar uma tag `v*`.
