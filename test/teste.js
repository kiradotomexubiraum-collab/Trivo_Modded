"use strict";
// Testes sem dependências: node test/teste.js
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const asar = require("../src/asar");
const fuses = require("../src/fuses");
const patch = require("../src/patch");
const { instalar, voltar } = require("../src/instalar");

const JANELA_FALSA = `"use strict";
const electron_1 = require("electron");
const node_fs_1 = require("node:fs");
const node_path_1 = require("node:path");
const sessao_1 = require("./sessao");
function sessaoDoTrivo(origem, versao) {
    const sessao = electron_1.session.fromPartition("x");
    return sessao;
}
function criarJanela(opcoes) {
    const janela = {};
    const barra = {};
    const focarConteudo = () => { };
    janela.webContents.on("did-finish-load", focarConteudo);
    return janela;
}
`;

// monta um .asar de teste no mesmo formato do Electron
function montarAsar(destino, arquivos, unpacked = []) {
  const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");
  const raiz = { files: {} };
  let cursor = 0;
  const dados = [];
  for (const [caminho, conteudo] of Object.entries(arquivos)) {
    const partes = caminho.split("/");
    let no = raiz;
    for (const p of partes.slice(0, -1)) no = no.files[p] = no.files[p] || { files: {} };
    const buf = Buffer.from(conteudo);
    no.files[partes.at(-1)] = { size: buf.length, offset: String(cursor), integrity: { algorithm: "SHA256", hash: sha(buf), blockSize: 4194304, blocks: [sha(buf)] } };
    cursor += buf.length;
    dados.push(buf);
  }
  for (const caminho of unpacked) raiz.files[caminho] = { size: 10, unpacked: true };
  const json = Buffer.from(JSON.stringify(raiz));
  const carga = 4 + ((json.length + 3) & ~3);
  const cab = Buffer.alloc(4 + carga);
  cab.writeUInt32LE(carga, 0); cab.writeUInt32LE(json.length, 4); json.copy(cab, 8);
  const tam = Buffer.alloc(8); tam.writeUInt32LE(4, 0); tam.writeUInt32LE(cab.length, 4);
  fs.writeFileSync(destino, Buffer.concat([tam, cab, ...dados]));
}

function exeFalso(destino, integridade) {
  const sentinela = Buffer.from("dL7pKGdnNz796PbbjQWNKmHXBZaB9tsX");
  const fios = Buffer.from([0x30, 0x31, 0x30, 0x31, integridade, 0x31, 0x30, 0x30]);
  fs.writeFileSync(destino, Buffer.concat([Buffer.alloc(5000, 7), sentinela, Buffer.from([1, fios.length]), fios, Buffer.alloc(5000, 9)]));
}

let n = 0;
const t = async (nome, fn) => { await fn(); n++; console.log("ok  " + nome); };
const compila = (src) => new vm.Script(src);

(async () => {
  await t("patch: aplica, compila e é idempotente", () => {
    const a = patch.aplicar(JANELA_FALSA);
    compila(a);
    assert.ok(patch.temMarca(a));
    assert.equal(patch.aplicar(a), a);
  });
  await t("patch: limpar desfaz exatamente", () => {
    assert.equal(patch.limpar(patch.aplicar(JANELA_FALSA)), JANELA_FALSA);
  });
  await t("patch: respeita CRLF", () => {
    const a = patch.aplicar(JANELA_FALSA.replace(/\n/g, "\r\n"));
    assert.ok(a.includes("\r\n") && !/[^\r]\n/.test(a));
  });
  await t("patch: erro claro quando a versão é diferente", () => {
    assert.throws(() => patch.aplicar("function outra() {}"), /versão do Trivo é diferente/);
  });

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nn-"));
  await t("asar: lê, reescreve e preserva o resto", () => {
    const p = path.join(tmp, "a.asar");
    montarAsar(p, { "dist/main/janela.js": JANELA_FALSA, "dist/x.js": "x".repeat(100), "package.json": "{}" }, ["nativo.node"]);
    const arq = asar.abrir(p);
    assert.equal(asar.ler(arq, "dist/x.js").toString(), "x".repeat(100));
    const saida = path.join(tmp, "b.asar");
    asar.reescrever(arq, { "dist/main/janela.js": Buffer.from("// novo, maior que antes\n" + JANELA_FALSA) }, saida);
    const b = asar.abrir(saida);
    assert.ok(asar.ler(b, "dist/main/janela.js").toString().startsWith("// novo"));
    assert.equal(asar.ler(b, "package.json").toString(), "{}");
    assert.equal(b.cabecalho.files["nativo.node"].unpacked, true);
    assert.equal(b.cabecalho.files.dist.files["x.js"].integrity.hash, arq.cabecalho.files.dist.files["x.js"].integrity.hash);
  });
  await t("fusíveis: liga -> desliga, e acha a sentinela certa", () => {
    const e = path.join(tmp, "x.exe");
    exeFalso(e, 0x31);
    assert.equal(fuses.estado(e).valor, "ligado");
    assert.equal(fuses.desligarIntegridade(e), "desligado");
    assert.equal(fuses.estado(e).valor, "desligado");
    assert.equal(fuses.desligarIntegridade(e), "ja-desligado");
    fs.writeFileSync(e, Buffer.alloc(100));
    assert.equal(fuses.desligarIntegridade(e), "sem-fusivel");
  });
  await t("fluxo completo: instalar -> ligar/desligar -> voltar", async () => {
    const pasta = path.join(tmp, "Trivo"), perfil = path.join(tmp, "perfil");
    fs.mkdirSync(path.join(pasta, "resources"), { recursive: true });
    exeFalso(path.join(pasta, "Trivo.exe"), 0x31);
    const asarPath = path.join(pasta, "resources", "app.asar");
    montarAsar(asarPath, { "dist/main/janela.js": JANELA_FALSA, "package.json": "{}" });
    const antes = fs.readFileSync(asarPath);
    const args = { pasta, perfil, sim: true, fundo: "https://i.exemplo.test/a.jpg", _: [] };

    await instalar(args);
    const js = asar.ler(asar.abrir(asarPath), "dist/main/janela.js").toString();
    assert.ok(patch.temMarca(js)); compila(js);
    assert.ok(fs.existsSync(path.join(perfil, "temas", "neutron-nova.css")));
    assert.equal(JSON.parse(fs.readFileSync(path.join(perfil, "temas", "neutron-nova.json"))).ativo, true);
    assert.equal(fuses.estado(path.join(pasta, "Trivo.exe")).valor, "desligado");

    await instalar(args); // de novo: não empilha nada
    assert.equal(asar.ler(asar.abrir(asarPath), "dist/main/janela.js").toString(), js);

    await voltar({ ...args, limpar: true });
    assert.ok(antes.equals(fs.readFileSync(asarPath)), "app.asar voltou idêntico ao original");
    assert.ok(!fs.existsSync(path.join(perfil, "temas")));
  });
  console.log(`\n${n} testes passaram.`);
})().catch((e) => { console.error("FALHOU:", e); process.exit(1); });
