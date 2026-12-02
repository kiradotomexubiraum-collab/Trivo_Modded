"use strict";
// Leitor/escritor mínimo do formato .asar (sem dependências), só o que o instalador precisa:
// ler um arquivo de dentro e reescrever o pacote trocando o conteúdo de alguns arquivos.
const fs = require("node:fs");
const crypto = require("node:crypto");

const BLOCO = 4 * 1024 * 1024;
const alinhar = (n) => (n + 3) & ~3;
const sha256 = (b) => crypto.createHash("sha256").update(b).digest("hex");

function abrir(caminho) {
  const buf = fs.readFileSync(caminho);
  if (buf.length < 16 || buf.readUInt32LE(0) !== 4) throw new Error("não parece um arquivo .asar");
  const tamanhoCab = buf.readUInt32LE(4);
  const cab = buf.subarray(8, 8 + tamanhoCab);
  const tamJson = cab.readUInt32LE(4);
  const cabecalho = JSON.parse(cab.toString("utf8", 8, 8 + tamJson));
  return { buf, cabecalho, base: 8 + tamanhoCab };
}

function achar(cabecalho, caminho) {
  let no = cabecalho;
  for (const parte of caminho.split("/")) {
    if (!no.files || !no.files[parte]) return null;
    no = no.files[parte];
  }
  return no;
}

function ler(arq, caminho) {
  const no = achar(arq.cabecalho, caminho);
  if (!no || no.offset === undefined) return null;
  const ini = arq.base + Number(no.offset);
  return arq.buf.subarray(ini, ini + no.size);
}

function integridade(dados) {
  const blocks = [];
  for (let i = 0; i < dados.length; i += BLOCO) blocks.push(sha256(dados.subarray(i, i + BLOCO)));
  if (blocks.length === 0) blocks.push(sha256(Buffer.alloc(0)));
  return { algorithm: "SHA256", hash: sha256(dados), blockSize: BLOCO, blocks };
}

function serializarCabecalho(obj) {
  const json = Buffer.from(JSON.stringify(obj), "utf8");
  const carga = 4 + alinhar(json.length);
  const cab = Buffer.alloc(4 + carga);
  cab.writeUInt32LE(carga, 0);
  cab.writeUInt32LE(json.length, 4);
  json.copy(cab, 8);
  const tam = Buffer.alloc(8);
  tam.writeUInt32LE(4, 0);
  tam.writeUInt32LE(cab.length, 4);
  return Buffer.concat([tam, cab]);
}

/** Grava em `destino` uma cópia de `arq` com o conteúdo de alguns arquivos trocado.
 *  `substituicoes`: { "dist/main/janela.js": Buffer }. Arquivos "unpacked" não mudam. */
function reescrever(arq, substituicoes, destino) {
  const novo = JSON.parse(JSON.stringify(arq.cabecalho));
  const lista = [];
  (function visitar(no, prefixo) {
    for (const [nome, filho] of Object.entries(no.files || {})) {
      const caminho = prefixo ? `${prefixo}/${nome}` : nome;
      if (filho.files) visitar(filho, caminho);
      else if (filho.offset !== undefined && !filho.unpacked && !filho.link) {
        lista.push({ caminho, no: filho, origem: Number(filho.offset), tam: filho.size });
      }
    }
  })(novo, "");
  lista.sort((a, b) => a.origem - b.origem);

  let cursor = 0;
  const partes = [];
  for (const item of lista) {
    const dados = substituicoes[item.caminho]
      ? substituicoes[item.caminho]
      : arq.buf.subarray(arq.base + item.origem, arq.base + item.origem + item.tam);
    item.no.offset = String(cursor);
    item.no.size = dados.length;
    if (substituicoes[item.caminho] && item.no.integrity) item.no.integrity = integridade(dados);
    cursor += dados.length;
    partes.push(dados);
  }
  const fd = fs.openSync(destino, "w");
  try {
    fs.writeSync(fd, serializarCabecalho(novo));
    for (const p of partes) fs.writeSync(fd, p);
  } finally {
    fs.closeSync(fd);
  }
  // confere o que acabou de gravar: tudo igual ao original, menos o que foi trocado
  const lido = abrir(destino);
  for (const item of lista) {
    const esperado = substituicoes[item.caminho]
      ? substituicoes[item.caminho]
      : arq.buf.subarray(arq.base + item.origem, arq.base + item.origem + item.tam);
    const obtido = ler(lido, item.caminho);
    if (!obtido || !obtido.equals(esperado)) throw new Error(`verificação falhou em ${item.caminho}`);
  }
}

module.exports = { abrir, ler, achar, reescrever };
