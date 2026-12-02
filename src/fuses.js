"use strict";
// O Trivo.exe traz um "fusível" do Electron que confere o hash do app.asar. Ele precisa estar
// desligado para o app abrir um app.asar editado. É só um byte dentro do .exe.
const fs = require("node:fs");

const SENTINELA = Buffer.from("dL7pKGdnNz796PbbjQWNKmHXBZaB9tsX");
const INDICE_INTEGRIDADE = 4; // EnableEmbeddedAsarIntegrityValidation (fusíveis v1)
const LIGADO = 0x31, DESLIGADO = 0x30, REMOVIDO = 0x72;

function candidatos(caminho) {
  const achados = [];
  const fd = fs.openSync(caminho, "r");
  try {
    const TAM = 8 * 1024 * 1024;
    const buf = Buffer.alloc(TAM + SENTINELA.length);
    let pos = 0, mantido = 0;
    for (;;) {
      const lidos = fs.readSync(fd, buf, mantido, TAM, pos);
      if (lidos === 0) break;
      const total = mantido + lidos;
      let i = 0;
      while ((i = buf.indexOf(SENTINELA, i)) !== -1 && i + SENTINELA.length <= total) {
        achados.push(pos - mantido + i + SENTINELA.length);
        i += SENTINELA.length;
      }
      mantido = Math.min(SENTINELA.length - 1, total);
      buf.copy(buf, 0, total - mantido, total);
      pos += lidos;
    }
    return achados.filter((inicio) => {
      const cab = Buffer.alloc(2);
      fs.readSync(fd, cab, 0, 2, inicio);
      if (cab[0] !== 1 || cab[1] <= INDICE_INTEGRIDADE || cab[1] > 32) return false;
      const fios = Buffer.alloc(cab[1]);
      fs.readSync(fd, fios, 0, cab[1], inicio + 2);
      return [...fios].every((b) => b === LIGADO || b === DESLIGADO || b === REMOVIDO);
    });
  } finally {
    fs.closeSync(fd);
  }
}

function estado(caminho) {
  const [inicio] = candidatos(caminho);
  if (inicio === undefined) return { achou: false };
  const fd = fs.openSync(caminho, "r");
  try {
    const b = Buffer.alloc(1);
    const posicao = inicio + 2 + INDICE_INTEGRIDADE;
    fs.readSync(fd, b, 0, 1, posicao);
    const nome = b[0] === LIGADO ? "ligado" : b[0] === DESLIGADO ? "desligado" : "removido";
    return { achou: true, posicao, valor: nome };
  } finally {
    fs.closeSync(fd);
  }
}

/** Desliga a conferência de integridade do app.asar.
 *  Devolve "ja-desligado" | "desligado" | "sem-fusivel". */
function desligarIntegridade(caminho) {
  const e = estado(caminho);
  if (!e.achou) return "sem-fusivel";
  if (e.valor !== "ligado") return "ja-desligado";
  const fd = fs.openSync(caminho, "r+");
  try {
    fs.writeSync(fd, Buffer.from([DESLIGADO]), 0, 1, e.posicao);
  } finally {
    fs.closeSync(fd);
  }
  if (estado(caminho).valor !== "desligado") throw new Error("não consegui desligar o fusível");
  return "desligado";
}

/** Religa a conferência de integridade (desfaz desligarIntegridade).
 *  Devolve "ja-ligado" | "ligado" | "removido" | "sem-fusivel". */
function ligarIntegridade(caminho) {
  const e = estado(caminho);
  if (!e.achou) return "sem-fusivel";
  if (e.valor === "ligado") return "ja-ligado";
  if (e.valor === "removido") return "removido";
  const fd = fs.openSync(caminho, "r+");
  try {
    fs.writeSync(fd, Buffer.from([LIGADO]), 0, 1, e.posicao);
  } finally {
    fs.closeSync(fd);
  }
  if (estado(caminho).valor !== "ligado") throw new Error("não consegui religar o fusível");
  return "ligado";
}

module.exports = { estado, desligarIntegridade, ligarIntegridade };
