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
const { instalar, voltar, abrir } = require("../src/instalar");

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
    const janela = opcoes.criar();
    const barra = opcoes.criarBarra();
    const focarConteudo = () => { };
    janela.webContents.on("did-finish-load", focarConteudo);
    return janela;
}
module.exports = { sessaoDoTrivo, criarJanela };
`;

// executa o janela.js (com o tema encaixado) num Electron de mentira
function wc(url) {
  const ev = {};
  const c = { insertCSS: [], remove: [], js: [] };
  return {
    on(n, f) { (ev[n] = ev[n] || []).push(f); },
    emitir(n, ...a) { (ev[n] || []).forEach((f) => f(...a)); },
    getURL: () => url,
    isDestroyed: () => false,
    insertCSS: async (css) => { c.insertCSS.push(css); return "k" + c.insertCSS.length; },
    removeInsertedCSS: async (k) => { c.remove.push(k); },
    executeJavaScript: async (js) => { c.js.push(js); return ""; },
    c,
  };
}
function executar(src, userData) {
  const sessao = { csp: null, webRequest: { onHeadersReceived(fn) { sessao.csp = fn; } } };
  const eletron = { app: { getPath: () => userData }, session: { fromPartition: () => sessao } };
  const mod = { exports: {} };
  const req = (n) => (n === "electron" ? eletron : n === "./sessao" ? { pertenceAOrigem: (u, o) => u.startsWith(o) } : require(n));
  vm.runInNewContext(src, { require: req, module: mod, exports: mod.exports, URL, console }, { filename: "janela.js" });
  return { api: mod.exports, sessao };
}
const tick = () => new Promise((r) => setImmediate(r));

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

  await t("patch: recusa quando criarJanela não tem `barra`", () => {
    assert.throws(() => patch.aplicar(JANELA_FALSA.replace("const barra", "const outra")), /não achei "barra"/);
  });

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nn-"));

  const perfilTema = (nome, cfg = { ativo: true, fundo: "https://i.exemplo.test/a.jpg" }) => {
    const p = path.join(tmp, nome);
    fs.mkdirSync(path.join(p, "temas"), { recursive: true });
    fs.writeFileSync(path.join(p, "temas", "neutron-nova.json"), JSON.stringify(cfg));
    fs.writeFileSync(path.join(p, "temas", "neutron-nova.css"), ":root{--blue:red}{{FUNDO_IMAGEM}}");
    fs.writeFileSync(path.join(p, "temas", "neutron-nova-barra.css"), ":root{--fundo:#140d28}");
    return p;
  };
  const ativoGravado = (p) => JSON.parse(fs.readFileSync(path.join(p, "temas", "neutron-nova.json"), "utf8")).ativo;
  const teclaN = { type: "keyDown", key: "N", control: true, shift: true, alt: false };
  const semPadrao = { preventDefault() {} };

  await t("módulo executa: CSP libera imagem/fonte quando há default-src", async () => {
    const { api, sessao } = executar(patch.aplicar(JANELA_FALSA), perfilTema("csp1"));
    api.sessaoDoTrivo("o", "v");
    let r;
    sessao.csp({ responseHeaders: { "Content-Security-Policy": ["default-src 'self'; script-src 'self'"] } }, (x) => { r = x; });
    const csp = r.responseHeaders["Content-Security-Policy"][0];
    assert.match(csp, /img-src 'self' data: https:\/\/i\.exemplo\.test/);
    assert.match(csp, /font-src 'self' https:\/\/fonts\.gstatic\.com/);
    assert.match(csp, /style-src 'self' https:\/\/fonts\.googleapis\.com/);
    assert.match(csp, /script-src 'self'(;|$)/); // não mexe no que não é dela
  });
  await t("módulo executa: CSP não cria restrição onde era livre", async () => {
    const { api, sessao } = executar(patch.aplicar(JANELA_FALSA), perfilTema("csp2"));
    api.sessaoDoTrivo("o", "v");
    let r;
    sessao.csp({ responseHeaders: { "content-security-policy": ["script-src 'self'"] } }, (x) => { r = x; });
    assert.equal(r.responseHeaders["content-security-policy"][0], "script-src 'self'");
  });
  await t("módulo executa: CSP com style-src-elem existente também é liberada", async () => {
    const { api, sessao } = executar(patch.aplicar(JANELA_FALSA), perfilTema("csp3"));
    api.sessaoDoTrivo("o", "v");
    let r;
    sessao.csp({ responseHeaders: { "Content-Security-Policy": ["img-src 'self'; style-src-elem 'self'"] } }, (x) => { r = x; });
    const csp = r.responseHeaders["Content-Security-Policy"][0];
    assert.match(csp, /style-src-elem 'self' https:\/\/fonts\.googleapis\.com/);
    assert.doesNotMatch(csp, /font-src/);
  });
  await t("módulo executa: CSP intacta com o tema não instalado", async () => {
    const vazio = path.join(tmp, "csp4"); fs.mkdirSync(vazio, { recursive: true });
    const { api, sessao } = executar(patch.aplicar(JANELA_FALSA), vazio);
    api.sessaoDoTrivo("o", "v");
    let r;
    sessao.csp({ responseHeaders: { "Content-Security-Policy": ["default-src 'self'"] } }, (x) => { r = x; });
    assert.equal(r.responseHeaders["Content-Security-Policy"][0], "default-src 'self'");
  });
  await t("janela executa: CSS entra, Ctrl+Shift+N e o cartão ligam/desligam, F8 grava diagnóstico", async () => {
    const perfil = perfilTema("jan1");
    const { api } = executar(patch.aplicar(JANELA_FALSA), perfil);
    const janela = { webContents: wc("https://trivo.app.br/app"), isDestroyed: () => false };
    const barra = { webContents: wc("file:///barra.html"), isDestroyed: () => false };
    api.criarJanela({ criar: () => janela, criarBarra: () => barra, origem: "https://trivo.app.br" });
    janela.webContents.emitir("dom-ready"); barra.webContents.emitir("did-finish-load");
    await tick(); await tick();
    const j = janela.webContents.c;
    assert.ok(j.insertCSS.some((c) => c.includes("--blue:red") && c.includes('url("https://i.exemplo.test/a.jpg")')), "css do tema na página");
    assert.ok(j.insertCSS.some((c) => c.includes("nn-previa")), "css do cartão");
    assert.ok(j.js.some((c) => c.includes("__neutronCartao") && c.trim().endsWith("(true);")), "script do cartão");
    assert.ok(barra.webContents.c.insertCSS.some((c) => c.includes("--fundo")), "css da barra");

    janela.webContents.emitir("before-input-event", semPadrao, teclaN); await tick();
    assert.equal(ativoGravado(perfil), false);
    assert.equal(j.remove.length, 1);
    janela.webContents.emitir("before-input-event", semPadrao, teclaN); await tick(); await tick();
    assert.equal(ativoGravado(perfil), true);
    assert.equal(j.insertCSS.filter((c) => c.includes("--blue:red")).length, 2, "reinseriu o css");

    janela.webContents.emitir("console-message", { message: "__NEUTRON__:desligar" }); await tick();
    assert.equal(ativoGravado(perfil), false);
    janela.webContents.emitir("console-message", {}, 0, "__NEUTRON__:ligar", 1, ""); await tick(); await tick();
    assert.equal(ativoGravado(perfil), true);
    janela.webContents.emitir("console-message", { message: "outra coisa" }); await tick();
    assert.equal(ativoGravado(perfil), true);

    janela.webContents.emitir("before-input-event", semPadrao, { type: "keyDown", key: "F8", control: false, shift: false, alt: false });
    await tick(); await tick();
    assert.ok(fs.existsSync(path.join(perfil, "diagnostico-tema.html")));
  });
  await t("janela executa: fora do domínio do Trivo não injeta nada", async () => {
    const perfil = perfilTema("jan2");
    const { api } = executar(patch.aplicar(JANELA_FALSA), perfil);
    const janela = { webContents: wc("https://outro.site/"), isDestroyed: () => false };
    const barra = { webContents: wc("file:///barra.html"), isDestroyed: () => false };
    api.criarJanela({ criar: () => janela, criarBarra: () => barra, origem: "https://trivo.app.br" });
    janela.webContents.emitir("dom-ready"); await tick(); await tick();
    assert.equal(janela.webContents.c.insertCSS.length, 0);
    assert.equal(janela.webContents.c.js.length, 0);
  });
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
    assert.equal(fuses.ligarIntegridade(e), "ligado");
    assert.equal(fuses.ligarIntegridade(e), "ja-ligado");
    assert.equal(fuses.desligarIntegridade(e), "desligado");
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
    const exeAntes = fs.readFileSync(path.join(pasta, "Trivo.exe"));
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
    assert.ok(exeAntes.equals(fs.readFileSync(path.join(pasta, "Trivo.exe"))), "Trivo.exe voltou idêntico (fusível religado)");
  });

  // Trivo falso numa pasta própria, já com o tema instalado
  const novoTrivo = async (nome, conteudoJanela = JANELA_FALSA) => {
    const pasta = path.join(tmp, nome), perfil = path.join(tmp, nome + "-perfil");
    fs.mkdirSync(path.join(pasta, "resources"), { recursive: true });
    exeFalso(path.join(pasta, "Trivo.exe"), 0x31);
    const asarPath = path.join(pasta, "resources", "app.asar");
    montarAsar(asarPath, { "dist/main/janela.js": conteudoJanela, "package.json": "{}" });
    return { pasta, perfil, asarPath, exe: path.join(pasta, "Trivo.exe"), args: { pasta, perfil, sim: true, naoAbrir: true, fundo: "https://i.exemplo.test/a.jpg", _: [] } };
  };
  const janelaDe = (asarPath) => asar.ler(asar.abrir(asarPath), "dist/main/janela.js").toString();
  const cfgDe = (perfil) => JSON.parse(fs.readFileSync(path.join(perfil, "temas", "neutron-nova.json"), "utf8"));

  await t("voltar: o fusível só é religado se estava ligado antes", async () => {
    const v = await novoTrivo("fus-desl");
    exeFalso(v.exe, 0x30); // já vinha desligado (ex.: remendo manual antigo)
    await instalar(v.args);
    await voltar(v.args);
    assert.equal(fuses.estado(v.exe).valor, "desligado");
    await voltar({ ...v.args, religar: true }); // sem tema, mas o usuário pediu: religa
    assert.equal(fuses.estado(v.exe).valor, "ligado");
  });
  await t("abrir: Trivo atualizado perde o tema -> reaplica sozinho", async () => {
    const v = await novoTrivo("abrir1");
    await instalar(v.args);
    // atualização: asar e exe novos, sem tema, fusível ligado de novo
    const novo = JANELA_FALSA + "// versão 2\n";
    montarAsar(v.asarPath, { "dist/main/janela.js": novo, "package.json": "{}" });
    exeFalso(v.exe, 0x31);
    assert.ok(!patch.temMarca(janelaDe(v.asarPath)));
    await abrir(v.args);
    assert.ok(patch.temMarca(janelaDe(v.asarPath)));
    assert.equal(fuses.estado(v.exe).valor, "desligado");
    assert.equal(fs.readFileSync(path.join(v.pasta, "resources", "app.asar.original")).toString("utf8").includes("versão 2"), true, "backup é o asar novo");
    await abrir(v.args); // de novo: nada a fazer
    assert.equal(janelaDe(v.asarPath).split(">>> NEUTRON-NOVA:modulo").length - 1, 1);
    await voltar(v.args);
    assert.equal(janelaDe(v.asarPath), novo);
    assert.equal(fuses.estado(v.exe).valor, "ligado");
  });
  await t("abrir: respeita o tema que estava desligado", async () => {
    const v = await novoTrivo("abrir2");
    await instalar(v.args);
    fs.writeFileSync(path.join(v.perfil, "temas", "neutron-nova.json"), JSON.stringify({ ativo: false, fundo: "https://i.exemplo.test/a.jpg" }));
    montarAsar(v.asarPath, { "dist/main/janela.js": JANELA_FALSA, "package.json": "{}" });
    exeFalso(v.exe, 0x31);
    await abrir(v.args);
    assert.ok(patch.temMarca(janelaDe(v.asarPath)));
    assert.equal(cfgDe(v.perfil).ativo, false);
    assert.equal(cfgDe(v.perfil).fundo, "https://i.exemplo.test/a.jpg");
  });
  await t("abrir: versão desconhecida do Trivo -> não altera nada e não falha", async () => {
    const v = await novoTrivo("abrir3");
    await instalar(v.args);
    const desconhecida = "function outra() {}\n";
    montarAsar(v.asarPath, { "dist/main/janela.js": desconhecida, "package.json": "{}" });
    exeFalso(v.exe, 0x31);
    const asarAntes = fs.readFileSync(v.asarPath), exeAntes = fs.readFileSync(v.exe);
    await abrir(v.args);
    assert.ok(asarAntes.equals(fs.readFileSync(v.asarPath)));
    assert.ok(exeAntes.equals(fs.readFileSync(v.exe)));
  });
  await t("abrir: tema nunca instalado -> só abre", async () => {
    const v = await novoTrivo("abrir4");
    const asarAntes = fs.readFileSync(v.asarPath);
    await abrir(v.args);
    assert.ok(asarAntes.equals(fs.readFileSync(v.asarPath)));
  });
  console.log(`\n${n} testes passaram.`);
})().catch((e) => { console.error("FALHOU:", e); process.exit(1); });
