"use strict";
// Edita o texto do dist/main/janela.js do Trivo em três pontos fixos. Nada do código do Trivo
// é distribuído aqui: só se inserem blocos marcados na cópia que já está no computador.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const lerInserto = (nome) => fs.readFileSync(path.join(__dirname, "inserir", nome), "utf8").replace(/\r\n/g, "\n").replace(/\n$/, "");

/** Identifica a versão dos blocos que este programa insere (hash do conteúdo). Fica gravada no janela.js. */
function versaoAtual() {
  const tudo = ["modulo.txt", "csp.txt", "janela.txt"].map(lerInserto).join("\n");
  return crypto.createHash("sha1").update(tudo).digest("hex").slice(0, 8);
}
/** Versão dos blocos que já estão num janela.js ("" se não houver). */
function versaoInstalada(src) {
  const m = /NEUTRON-NOVA:modulo >>>\r?\n\/\/ versao=([0-9a-f]+)/.exec(src);
  return m ? m[1] : "";
}

const ANCORAS = {
  modulo: "function sessaoDoTrivo(",
  csp: "    return sessao;\n}\n",
  janela: '    janela.webContents.on("did-finish-load", focarConteudo);\n',
};

const temMarca = (src) => src.includes(">>> NEUTRON-NOVA");

/** Remove os blocos de uma versão anterior deste projeto e os remendos manuais da fase de testes. */
function limpar(src) {
  let t = src;
  const r = (re) => { t = t.replace(re, ""); };
  // nosso formato
  r(/\/\/ >>> NEUTRON-NOVA:modulo >>>[\s\S]*?\/\/ <<< NEUTRON-NOVA:modulo <<<\n?/);
  r(/ *\/\/ >>> NEUTRON-NOVA:csp >>>[\s\S]*?\/\/ <<< NEUTRON-NOVA:csp <<<\n?/);
  r(/ *\/\/ >>> NEUTRON-NOVA:janela >>>[\s\S]*?\/\/ <<< NEUTRON-NOVA:janela <<<\n?/);
  // remendos manuais antigos
  r(/ *\/\/ === INJEÇÃO DE TEMA CUSTOMIZADO ===[\s\S]*?\/\/ === FIM DO TEMA NEUTRON NOVA ===\n?/);
  r(/ *\/\/ === TEMA NEUTRON NOVA ===[\s\S]*?\/\/ === FIM DO TEMA NEUTRON NOVA ===\n?/);
  r(/\nfunction afrouxarCsp\(valor\) \{[\s\S]*?\n\}\n(?=function sessaoDoTrivo)/);
  r(/ *sessao\.webRequest\.onHeadersReceived\(\(detalhes, responder\) => \{[\s\S]*?responder\(\{ responseHeaders: cabecalhos \}\);\n *\}\);\n(?= *return sessao;)/);
  return t;
}

function contar(t, s) { return t.split(s).length - 1; }

/** O bloco da janela usa `janela` e `barra`: precisam existir em criarJanela(), antes do ponto de encaixe. */
function conferirNomes(src) {
  const inicio = src.indexOf("function criarJanela(");
  const corpo = src.slice(inicio, src.indexOf(ANCORAS.janela));
  for (const nome of ["janela", "barra"]) {
    if (!new RegExp(`\\b(?:const|let|var)\\s+${nome}\\b`).test(corpo)) {
      throw new Error(`esta versão do Trivo é diferente do que o instalador conhece (não achei "${nome}" em criarJanela)`);
    }
  }
}

/** Devolve o janela.js com o tema encaixado. Lança um erro claro se a versão do Trivo for diferente. */
function aplicar(origem) {
  const crlf = origem.includes("\r\n");
  let src = limpar(origem.replace(/\r\n/g, "\n"));
  for (const [nome, ancora] of Object.entries(ANCORAS)) {
    const n = contar(src, ancora);
    if (n !== 1) {
      throw new Error(`esta versão do Trivo é diferente do que o instalador conhece (ponto "${nome}" achado ${n}x, esperado 1x)`);
    }
  }
  if (src.indexOf(ANCORAS.modulo) > src.indexOf(ANCORAS.csp) || src.indexOf(ANCORAS.csp) > src.indexOf("function criarJanela(")) {
    throw new Error("a ordem das funções no janela.js mudou; o instalador não sabe editar esta versão");
  }
  conferirNomes(src);
  const modulo = lerInserto("modulo.txt").replace("// >>> NEUTRON-NOVA:modulo >>>", () => "// >>> NEUTRON-NOVA:modulo >>>\n// versao=" + versaoAtual());
  src = src.replace(ANCORAS.modulo, () => modulo + "\n" + ANCORAS.modulo);
  src = src.replace(ANCORAS.csp, () => lerInserto("csp.txt") + "\n" + ANCORAS.csp);
  src = src.replace(ANCORAS.janela, () => ANCORAS.janela + lerInserto("janela.txt") + "\n");
  return crlf ? src.replace(/\n/g, "\r\n") : src;
}

module.exports = { aplicar, limpar, temMarca, versaoAtual, versaoInstalada };
