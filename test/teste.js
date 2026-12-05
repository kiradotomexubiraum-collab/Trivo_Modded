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
const { instalar, voltar, abrir, animacoesLigarDesligar } = require("../src/instalar");
const gerarTema = require("../src/gerar-tema");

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
    reload: () => { c.reload = (c.reload || 0) + 1; },
    executeJavaScript: async (js) => { c.js.push(js); return js.includes("function neutronEsqueleto") ? "<html>ESQUELETO" : ""; },
    c,
  };
}
function executar(src, userData) {
  const sessao = { csp: null, webRequest: { onHeadersReceived(fn) { sessao.csp = fn; } } };
  const eletron = { app: { getPath: () => userData }, session: { fromPartition: () => sessao } };
  const mod = { exports: {} };
  const req = (n) => (n === "electron" ? eletron : n === "./sessao" ? { pertenceAOrigem: (u, o) => u.startsWith(o) } : require(n));
  const contexto = { require: req, module: mod, exports: mod.exports, URL, console, __NEUTRON_TESTE: true };
  vm.runInNewContext(src, contexto, { filename: "janela.js" });
  return { api: mod.exports, sessao, teste: contexto.__nnTeste };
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
    fs.writeFileSync(path.join(p, "temas", "neutron-nova-animacoes.css"), "/*ANIM*/");
    return p;
  };
  const jsonGravado = (p) => JSON.parse(fs.readFileSync(path.join(p, "temas", "neutron-nova.json"), "utf8"));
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
  await t("módulo executa: CSP libera media-src para vídeo (https e arquivos locais)", async () => {
    const { api, sessao } = executar(patch.aplicar(JANELA_FALSA), perfilTema("csp5", { ativo: true, fundo: "", video: "https://cdn.exemplo.test/clipe.mp4" }));
    api.sessaoDoTrivo("o", "v");
    let r;
    sessao.csp({ responseHeaders: { "Content-Security-Policy": ["default-src 'self'"] } }, (x) => { r = x; });
    const csp = r.responseHeaders["Content-Security-Policy"][0];
    assert.match(csp, /media-src [^;]*'self'/);
    assert.match(csp, /media-src [^;]*data:/);
    assert.match(csp, /media-src [^;]*blob:/);
    assert.match(csp, /media-src [^;]*file:/);
    assert.match(csp, /media-src [^;]*https:\/\/cdn\.exemplo\.test/);
  });
  await t("módulo executa: CSP preserva os domínios do Trivo e libera Catbox/Litterbox", async () => {
    const { api, sessao } = executar(patch.aplicar(JANELA_FALSA), perfilTema("csp6", { ativo: true, fundo: "" }));
    api.sessaoDoTrivo("o", "v");
    let r;
    sessao.csp({ responseHeaders: { "Content-Security-Policy": ["default-src 'self' https://trivo.app.br; img-src 'self' https://cdn.trivo.app.br"] } }, (x) => { r = x; });
    const csp = r.responseHeaders["Content-Security-Policy"][0];
    assert.match(csp, /default-src 'self' https:\/\/trivo\.app\.br/);
    assert.match(csp, /img-src [^;]*https:\/\/cdn\.trivo\.app\.br/);
    assert.match(csp, /img-src [^;]*https:\/\/files\.catbox\.moe/);
    assert.match(csp, /img-src [^;]*https:\/\/litterbox\.catbox\.moe/);
    assert.match(csp, /connect-src [^;]*https:\/\/catbox\.moe/);
    assert.match(csp, /connect-src [^;]*https:\/\/trivo\.app\.br/);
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
    assert.equal(j.remove.length, 2, "tema + animações");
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

  const abrirJanela = (nome, cfg) => {
    const perfil = perfilTema(nome, cfg);
    const { api } = executar(patch.aplicar(JANELA_FALSA), perfil);
    const janela = { webContents: wc("https://trivo.app.br/app"), isDestroyed: () => false };
    const barra = { webContents: wc("file:///barra.html"), isDestroyed: () => false };
    api.criarJanela({ criar: () => janela, criarBarra: () => barra, origem: "https://trivo.app.br" });
    return { perfil, janela, barra, j: janela.webContents.c };
  };
  await t("animações: sem o campo na configuração valem ligadas (quem atualiza ganha as animações)", async () => {
    const { janela, j } = abrirJanela("anim1", { ativo: true, fundo: "" });
    janela.webContents.emitir("dom-ready"); await tick(); await tick(); await tick();
    assert.ok(j.insertCSS.some((c) => c === "/*ANIM*/"), "css das animações");
    assert.ok(j.js.some((c) => c.includes("__neutronAnim") && c.trim().endsWith("(true);")), "script do painel do usuário");
  });
  await t("animações: desligadas não injetam css nem script", async () => {
    const { janela, j } = abrirJanela("anim2", { ativo: true, fundo: "", animacoes: false });
    janela.webContents.emitir("dom-ready"); await tick(); await tick(); await tick();
    assert.ok(!j.insertCSS.some((c) => c === "/*ANIM*/"));
    assert.ok(!j.js.some((c) => c.includes("__neutronAnim")));
    assert.ok(j.insertCSS.some((c) => c.includes("--blue:red")), "o tema em si continua");
  });
  await t("animações: desligar o tema tira o css e o script; a escolha de animações é preservada", async () => {
    const { perfil, janela, j } = abrirJanela("anim3", { ativo: true, fundo: "", animacoes: false });
    janela.webContents.emitir("dom-ready"); await tick(); await tick();
    janela.webContents.emitir("before-input-event", semPadrao, teclaN); await tick(); await tick();
    assert.equal(jsonGravado(perfil).ativo, false);
    assert.equal(jsonGravado(perfil).animacoes, false, "não perdeu animacoes ao regravar");
    const a = abrirJanela("anim4", { ativo: true, fundo: "", animacoes: true });
    a.janela.webContents.emitir("dom-ready"); await tick(); await tick(); await tick();
    a.janela.webContents.emitir("before-input-event", semPadrao, teclaN); await tick(); await tick(); await tick();
    assert.equal(a.j.remove.length, 2, "removeu tema e animações");
    assert.ok(a.j.js.some((c) => c.includes("__neutronAnim.ligar(false)")));
    assert.equal(jsonGravado(a.perfil).animacoes, true);
    a.janela.webContents.emitir("before-input-event", semPadrao, teclaN); await tick(); await tick(); await tick();
    assert.equal(a.j.insertCSS.filter((c) => c === "/*ANIM*/").length, 2, "voltou a injetar as animações");
  });

  const msgCfg = (janela, obj) => janela.webContents.emitir("console-message", { message: "__NEUTRON__:cfg:" + (typeof obj === "string" ? obj : JSON.stringify(obj)) });
  await t("menu: a página recebe o script do menu com a configuração atual", async () => {
    const { janela, j } = abrirJanela("menu1", { ativo: true, fundo: "https://i.exemplo.test/a.jpg", animacoes: false, escurecer: 0.55, cor: "#112233" });
    janela.webContents.emitir("dom-ready"); await tick(); await tick(); await tick();
    const sc = j.js.find((c) => c.includes("function neutronMenu"));
    assert.ok(sc, "script do menu enviado");
    assert.ok(sc.includes('"escurecer":0.55') && sc.includes('"cor":"#112233"') && sc.includes('"animacoes":false'));
    assert.ok(j.insertCSS.some((c) => c.includes(".nn-menu-linha")), "css do menu");
  });
  await t("menu: mudanças são filtradas, gravadas e reaplicadas (css novo entra, antigo sai)", async () => {
    const { perfil, janela, j } = abrirJanela("menu2", { ativo: true, fundo: "", animacoes: true });
    janela.webContents.emitir("dom-ready"); await tick(); await tick(); await tick();
    const antes = j.remove.length;
    msgCfg(janela, { escurecer: 0.6 }); await tick(); await tick(); await tick();
    assert.equal(jsonGravado(perfil).escurecer, 0.6);
    assert.ok(j.remove.length > antes, "tirou o css anterior");
    assert.ok(j.insertCSS.some((c) => c.includes("--nn-escurecer:0.6")), "css com o escurecimento novo");
    msgCfg(janela, { cor: "#112233" }); await tick(); await tick(); await tick();
    assert.equal(jsonGravado(perfil).cor, "#112233");
    assert.ok(j.insertCSS.some((c) => c.includes("--blue: rgb(17, 34, 51) !important")), "css com a cor");
    assert.ok(j.insertCSS.some((c) => c.includes("--blue-light: rgb(136, 145, 153) !important")), "tom claro calculado");
    msgCfg(janela, { cor: "" }); await tick(); await tick(); await tick();
    assert.equal(jsonGravado(perfil).cor, "");
    msgCfg(janela, { animacoes: false }); await tick(); await tick(); await tick();
    assert.equal(jsonGravado(perfil).animacoes, false);
    assert.equal(jsonGravado(perfil).escurecer, 0.6, "uma mudança não apaga as outras");
    assert.ok(j.js.some((c) => c.includes("__neutronMenu.atualizar")), "avisa a página para atualizar o menu");
  });
  await t("menu: valores inválidos ou desconhecidos são ignorados", async () => {
    const { perfil, janela } = abrirJanela("menu3", { ativo: true, fundo: "", animacoes: true });
    janela.webContents.emitir("dom-ready"); await tick(); await tick();
    const antes = fs.readFileSync(path.join(perfil, "temas", "neutron-nova.json"), "utf8");
    for (const ruim of [
      { fundo: "http://inseguro.test/a.png" }, { fundo: "javascript:alert(1)" }, { fundo: "isso nao e link" }, { fundo: 42 },
      { escurecer: 2 }, { escurecer: -1 }, { escurecer: "0.5" }, { cor: "red" }, { cor: "#12345" }, { cor: "url(x)" },
      { ativo: "sim" }, { animacoes: 1 }, { foo: "bar", __proto__: { ativo: false } }, "{quebrado", "null", "123", "[]",
    ]) { msgCfg(janela, ruim); await tick(); await tick(); }
    assert.equal(fs.readFileSync(path.join(perfil, "temas", "neutron-nova.json"), "utf8"), antes, "nada mudou no arquivo");
  });
  await t("menu: só recarrega a página quando a imagem vem de um domínio novo (a CSP muda no carregamento)", async () => {
    const { janela, j } = abrirJanela("menu4", { ativo: true, fundo: "", animacoes: true });
    janela.webContents.emitir("dom-ready"); await tick(); await tick();
    msgCfg(janela, { fundo: "https://novo.test/a.png" }); await tick(); await tick(); await tick();
    assert.equal(j.reload, 1, "domínio novo: recarrega");
    msgCfg(janela, { fundo: "https://novo.test/b.png" }); await tick(); await tick(); await tick();
    assert.equal(j.reload, 1, "mesmo domínio: não recarrega");
    msgCfg(janela, { fundo: "https://outro.test/c.png" }); await tick(); await tick(); await tick();
    assert.equal(j.reload, 2);
    msgCfg(janela, { fundo: "" }); await tick(); await tick(); await tick();
    assert.equal(j.reload, 2, "remover a imagem não recarrega");
  });
  await t("menu: com o tema desligado, mudar opções não injeta o CSS do tema", async () => {
    const { perfil, janela, j } = abrirJanela("menu5", { ativo: false, fundo: "", animacoes: true });
    janela.webContents.emitir("dom-ready"); await tick(); await tick(); await tick();
    msgCfg(janela, { escurecer: 0.7 }); await tick(); await tick(); await tick();
    assert.equal(jsonGravado(perfil).escurecer, 0.7);
    assert.ok(!j.insertCSS.some((c) => c.includes("--blue:red")), "tema continua desligado");
    msgCfg(janela, { ativo: true }); await tick(); await tick(); await tick();
    assert.ok(j.insertCSS.some((c) => c.includes("--blue:red") && c.includes("--nn-escurecer:0.7")), "ligar pelo menu aplica já com o escurecimento escolhido");
  });
  await t("menu: vídeo só aceita https ou arquivo local do tema; tipoFundo acompanha", async () => {
    const { perfil, janela } = abrirJanela("video1", { ativo: true, fundo: "", animacoes: true });
    janela.webContents.emitir("dom-ready"); await tick(); await tick();
    msgCfg(janela, { video: "https://cdn.exemplo.test/a.mp4" }); await tick(); await tick(); await tick();
    assert.equal(jsonGravado(perfil).video, "https://cdn.exemplo.test/a.mp4");
    assert.equal(jsonGravado(perfil).tipoFundo, "video");
    for (const ruim of [{ video: "http://inseguro.test/a.mp4" }, { video: "javascript:alert(1)" }, { video: 42 }, { video: "C:\\fora\\a.mp4" }]) {
      msgCfg(janela, ruim); await tick(); await tick();
    }
    assert.equal(jsonGravado(perfil).video, "https://cdn.exemplo.test/a.mp4", "vídeos inválidos ignorados");
    const local = path.join(perfil, "temas", "fundo-custom.webm");
    msgCfg(janela, { video: local }); await tick(); await tick(); await tick();
    assert.equal(jsonGravado(perfil).video, local);
    msgCfg(janela, { video: "" }); await tick(); await tick(); await tick();
    assert.equal(jsonGravado(perfil).video, "");
    assert.equal(jsonGravado(perfil).tipoFundo, "imagem");
  });
  await t("config: lê video/presetAtivo e validar recusa valores inválidos", async () => {
    const { perfil, janela, j } = abrirJanela("cfg1", { ativo: true, fundo: "", animacoes: true, video: "https://cdn.exemplo.test/a.mp4", presetAtivo: "meu-preset" });
    janela.webContents.emitir("dom-ready"); await tick(); await tick(); await tick();
    const menu = j.js.find((c) => c.includes("function neutronMenu"));
    assert.ok(menu.includes('"video":"https://cdn.exemplo.test/a.mp4"'), "config leu o video");
    assert.ok(menu.includes('"presetAtivo":"meu-preset"'), "config leu o presetAtivo");
    const antes = fs.readFileSync(path.join(perfil, "temas", "neutron-nova.json"), "utf8");
    for (const ruim of [{ video: "http://inseguro.test/a.mp4" }, { video: "javascript:alert(1)" }, { presetAtivo: "com espaço" }, { presetAtivo: "x".repeat(41) }]) {
      msgCfg(janela, ruim); await tick(); await tick();
    }
    assert.equal(fs.readFileSync(path.join(perfil, "temas", "neutron-nova.json"), "utf8"), antes, "valores inválidos ignorados");
    msgCfg(janela, { video: "https://cdn.exemplo.test/b.webm", presetAtivo: "outro_preset-2" }); await tick(); await tick(); await tick();
    assert.equal(jsonGravado(perfil).video, "https://cdn.exemplo.test/b.webm");
    assert.equal(jsonGravado(perfil).presetAtivo, "outro_preset-2");
  });
  await t("presets: mescla com o padrão, ignora cores inválidas e nomes reservados", async () => {
    const perfil = perfilTema("mix1", { ativo: true, fundo: "" });
    const dir = path.join(perfil, "temas", "presets");
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "custom.preset.json"), JSON.stringify({ escuro: { fundo: "#000000", principal: "#ff0000", destaque: "vermelho" }, claro: { texto: "#123456" } }));
    fs.writeFileSync(path.join(dir, "neutron-nova.preset.json"), JSON.stringify({ escuro: { principal: "#111111" } }));
    fs.writeFileSync(path.join(dir, "Padrão.preset.json"), JSON.stringify({ escuro: { principal: "#222222" } }));
    const { api } = executar(patch.aplicar(JANELA_FALSA), perfil);
    const janela = { webContents: wc("https://trivo.app.br/app"), isDestroyed: () => false };
    const barra = { webContents: wc("file:///barra.html"), isDestroyed: () => false };
    api.criarJanela({ criar: () => janela, criarBarra: () => barra, origem: "https://trivo.app.br" });
    janela.webContents.emitir("dom-ready"); await tick(); await tick(); await tick();
    const sc = janela.webContents.c.js.find((c) => c.includes("window.__neutronPresets="));
    assert.ok(sc, "script dos presets enviado");
    const ini = sc.indexOf("window.__neutronPresets=") + "window.__neutronPresets=".length;
    const fim = sc.indexOf(";window.__neutronPresetAtivo=");
    const lista = JSON.parse(sc.slice(ini, fim));
    assert.deepEqual(lista.map((p) => p.nome), ["custom"], "neutron-nova e Padrão ignorados");
    const c = lista[0];
    assert.equal(c.escuro.principal, "#ff0000");
    assert.equal(c.escuro.destaque, "#b49cff", "cor inválida cai no padrão");
    assert.equal(c.escuro.fundo, "#000000", "fundo do preset é preservado");
    assert.equal(c.claro.fundo, "#f4f7fa", "fundo ausente cai no padrão");
    assert.equal(c.claro.texto, "#123456");
    assert.equal(c.claro.principal, "#5b3fc4", "cor ausente cai no padrão");
  });
  await t("chat: classifica URLs de mídia/arquivo e ignora links comuns", () => {
    const { teste } = executar(patch.aplicar(JANELA_FALSA), perfilTema("chat1"));
    const c = teste.classificarMidia;
    assert.equal(c("https://files.catbox.moe/abc.png"), "imagem");
    assert.equal(c("https://litterbox.catbox.moe/resources/internals/api.php"), "arquivo");
    assert.equal(c("https://exemplo.test/foto.jpg"), "imagem");
    assert.equal(c("https://exemplo.test/anim.gif"), "imagem");
    assert.equal(c("https://exemplo.test/clipe.webm"), "video");
    assert.equal(c("https://exemplo.test/pacote.zip"), "arquivo");
    assert.equal(c("https://exemplo.test/audio.mp3"), "arquivo");
    assert.equal(c("https://exemplo.test/pagina"), "");
    assert.equal(c("javascript:alert(1)"), "");
    assert.equal(c(42), "");
  });
  await t("chat: link de mídia é marcado uma única vez (idempotência)", () => {
    const { teste } = executar(patch.aplicar(JANELA_FALSA), perfilTema("chat2"));
    const marcar = teste.marcarMidia;
    const attrs = {};
    const el = {
      hasAttribute: (n) => Object.prototype.hasOwnProperty.call(attrs, n),
      getAttribute: (n) => attrs[n],
      setAttribute: (n, v) => { attrs[n] = v; },
    };
    assert.equal(marcar(el), true);
    assert.equal(marcar(el), false, "não processa duas vezes");
    assert.equal(attrs["data-nn-processado"], "1");
    assert.equal(marcar(null), false);
  });
  await t("F7: grava o esqueleto do layout (até 5 arquivos por sessão)", async () => {
    const { perfil, janela } = abrirJanela("f7", { ativo: false, fundo: "" });
    const f7 = { type: "keyDown", key: "F7", control: false, shift: false, alt: false };
    janela.webContents.emitir("before-input-event", semPadrao, f7); await tick(); await tick();
    janela.webContents.emitir("before-input-event", semPadrao, f7); await tick(); await tick();
    assert.equal(fs.readFileSync(path.join(perfil, "diagnostico-layout-1.txt"), "utf8"), "<html>ESQUELETO");
    assert.ok(fs.existsSync(path.join(perfil, "diagnostico-layout-2.txt")));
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

  // ---- assistente: roda o programa de verdade (processo separado) com respostas digitadas
  const cp = require("node:child_process");
  const rodar = (v, argv, entrada) => {
    const r = cp.spawnSync(process.execPath, [path.join(__dirname, "..", "src", "instalar.js"), ...argv, "--pasta", v.pasta, "--perfil", v.perfil, "--nao-abrir"], { input: entrada, encoding: "utf8" });
    return { codigo: r.status, saida: (r.stdout || "") + (r.stderr || "") };
  };
  const semFlags = { pasta: undefined };

  await t("assistente: primeira vez pergunta, instala com a imagem e oferece abrir", async () => {
    const v = await novoTrivo("ass1");
    const r = rodar(v, [], "s\nhttps://i.exemplo.test/a.jpg\nn\n");
    assert.equal(r.codigo, 0, r.saida);
    assert.match(r.saida, /Instalar o tema agora\? \[S\/n\]/);
    assert.match(r.saida, /Tema instalado\./);
    assert.ok(patch.temMarca(janelaDe(v.asarPath)));
    assert.equal(cfgDe(v.perfil).fundo, "https://i.exemplo.test/a.jpg");
    assert.equal(cfgDe(v.perfil).ativo, true);
  });
  await t("assistente: responder 'n' na primeira vez não altera nada", async () => {
    const v = await novoTrivo("ass2");
    const asarAntes = fs.readFileSync(v.asarPath), exeAntes = fs.readFileSync(v.exe);
    const r = rodar(v, [], "n\n");
    assert.equal(r.codigo, 0, r.saida);
    assert.ok(asarAntes.equals(fs.readFileSync(v.asarPath)) && exeAntes.equals(fs.readFileSync(v.exe)));
    assert.ok(!fs.existsSync(path.join(v.perfil, "temas")));
  });
  await t("assistente: painel liga/desliga, troca a imagem e Enter abre o Trivo", async () => {
    const v = await novoTrivo("ass3");
    await instalar({ ...v.args, silencioso: true });
    let r = rodar(v, [], "2\n4\nhttps://i.exemplo.test/b.png\n0\n");
    assert.equal(r.codigo, 0, r.saida);
    assert.equal(cfgDe(v.perfil).ativo, false);
    assert.equal(cfgDe(v.perfil).fundo, "https://i.exemplo.test/b.png");
    r = rodar(v, [], "2\n4\nnenhuma\n\n"); // liga, tira a imagem, Enter = abrir
    assert.equal(cfgDe(v.perfil).ativo, true);
    assert.equal(cfgDe(v.perfil).fundo, "");
    assert.match(r.saida, /Escolha \[1\]/);
    r = rodar(v, [], "4\nnao-e-link\n0\n"); // link inválido não é aceito
    assert.match(r.saida, /não é um https/);
    assert.equal(cfgDe(v.perfil).fundo, "");
  });
  await t("assistente: Trivo atualizado -> oferece reaplicar", async () => {
    const v = await novoTrivo("ass4");
    await instalar({ ...v.args, silencioso: true });
    montarAsar(v.asarPath, { "dist/main/janela.js": JANELA_FALSA + "// v2\n", "package.json": "{}" });
    exeFalso(v.exe, 0x31);
    const r = rodar(v, [], "s\nn\n");
    assert.equal(r.codigo, 0, r.saida);
    assert.match(r.saida, /parece ter se atualizado/);
    assert.ok(patch.temMarca(janelaDe(v.asarPath)));
    assert.equal(fuses.estado(v.exe).valor, "desligado");
  });
  await t("assistente: Trivo atualizado e versão desconhecida -> avisa, não quebra", async () => {
    const v = await novoTrivo("ass5");
    await instalar({ ...v.args, silencioso: true });
    montarAsar(v.asarPath, { "dist/main/janela.js": "function outra() {}\n", "package.json": "{}" });
    exeFalso(v.exe, 0x31);
    const asarAntes = fs.readFileSync(v.asarPath);
    const r = rodar(v, [], "s\nn\n");
    assert.equal(r.codigo, 0, r.saida);
    assert.match(r.saida, /Não deu para reaplicar/);
    assert.ok(asarAntes.equals(fs.readFileSync(v.asarPath)));
  });
  await t("assistente: desinstalar pede confirmação (Enter = não) e restaura tudo", async () => {
    const v = await novoTrivo("ass6");
    const asarOriginal = fs.readFileSync(v.asarPath), exeOriginal = fs.readFileSync(v.exe);
    await instalar({ ...v.args, silencioso: true });
    rodar(v, [], "5\n\n0\n"); // Enter na confirmação = não
    assert.ok(patch.temMarca(janelaDe(v.asarPath)), "ainda instalado");
    const r = rodar(v, [], "5\ns\nn\n");
    assert.equal(r.codigo, 0, r.saida);
    assert.ok(asarOriginal.equals(fs.readFileSync(v.asarPath)), "asar idêntico ao original");
    assert.ok(exeOriginal.equals(fs.readFileSync(v.exe)), "exe idêntico ao original");
    assert.ok(fs.existsSync(path.join(v.perfil, "temas")), "arquivos do tema ficaram (não pediu para apagar)");
  });

  await t("instalar: configuração ganha animacoes=true e o css de animações é copiado", async () => {
    const v = await novoTrivo("an1");
    await instalar({ ...v.args, silencioso: true });
    assert.equal(cfgDe(v.perfil).animacoes, true);
    assert.ok(fs.existsSync(path.join(v.perfil, "temas", "neutron-nova-animacoes.css")));
  });
  await t("painel: animações e tema são independentes e nenhum apaga a escolha do outro", async () => {
    const v = await novoTrivo("an2");
    await instalar({ ...v.args, silencioso: true });
    rodar(v, [], "3\n0\n");
    assert.equal(cfgDe(v.perfil).animacoes, false);
    rodar(v, [], "2\n0\n");
    assert.equal(cfgDe(v.perfil).ativo, false);
    assert.equal(cfgDe(v.perfil).animacoes, false);
    rodar(v, [], "4\nhttps://i.exemplo.test/c.png\n0\n");
    assert.equal(cfgDe(v.perfil).animacoes, false);
    assert.equal(cfgDe(v.perfil).ativo, false);
    assert.equal(rodar(v, ["animacoes", "ligar"], "").codigo, 0);
    assert.equal(cfgDe(v.perfil).animacoes, true);
    assert.equal(rodar(v, ["animacoes", "xyz"], "").codigo, 1);
  });
  await t("css do tema: reaplicação automática respeita as suas edições; Instalar troca e guarda .bak", async () => {
    const v = await novoTrivo("an3");
    await instalar({ ...v.args, silencioso: true });
    const css = path.join(v.perfil, "temas", "neutron-nova.css");
    fs.writeFileSync(css, "/* minha edição */");
    montarAsar(v.asarPath, { "dist/main/janela.js": JANELA_FALSA, "package.json": "{}" }); exeFalso(v.exe, 0x31);
    await abrir(v.args); // reaplica sozinho
    assert.ok(patch.temMarca(janelaDe(v.asarPath)));
    assert.equal(fs.readFileSync(css, "utf8"), "/* minha edição */", "edição preservada");
    await instalar(v.args); // Instalar de propósito: atualiza e guarda backup
    assert.notEqual(fs.readFileSync(css, "utf8"), "/* minha edição */");
    assert.equal(fs.readFileSync(css + ".bak", "utf8"), "/* minha edição */");
  });

  await t("reinstalar/atualizar preserva escurecimento e cor escolhidos no menu", async () => {
    const v = await novoTrivo("pres1");
    await instalar({ ...v.args, silencioso: true });
    const f = path.join(v.perfil, "temas", "neutron-nova.json");
    fs.writeFileSync(f, JSON.stringify({ ativo: true, fundo: "", animacoes: true, escurecer: 0.7, cor: "#aabbcc" }));
    await instalar({ ...v.args, silencioso: true });
    await animacoesLigarDesligar(v.args, false);
    const c = cfgDe(v.perfil);
    assert.equal(c.escurecer, 0.7); assert.equal(c.cor, "#aabbcc"); assert.equal(c.animacoes, false);
  });
  await t("CSS gerado: muda com o preset; edição à mão é respeitada; Instalar troca e guarda .bak", async () => {
    const v = await novoTrivo("css1");
    await instalar({ ...v.args, silencioso: true });
    const css = path.join(v.perfil, "temas", "neutron-nova.css");
    const preset = path.join(v.perfil, "temas", "neutron-nova.preset.json");
    assert.ok(fs.readFileSync(css, "utf8").includes("var(--nn-escurecer, 0.4)"), "CSS gerado usa a variável");
    const p = JSON.parse(fs.readFileSync(preset, "utf8"));
    p.fundo.escurecimento = 0.6;
    fs.writeFileSync(preset, JSON.stringify(p));
    await instalar({ ...v.args, silencioso: true });
    assert.ok(fs.readFileSync(css, "utf8").includes("var(--nn-escurecer, 0.6)"), "preset novo regenera o CSS em silêncio");
    fs.writeFileSync(css, fs.readFileSync(css, "utf8") + "\n/* meu ajuste */");
    await instalar({ ...v.args, silencioso: true });
    assert.ok(fs.readFileSync(css, "utf8").includes("meu ajuste"), "edição do usuário respeitada");
    assert.ok(!fs.existsSync(css + ".bak"), "sem .bak quando não houve troca");
    await instalar({ ...v.args, silencioso: false, sim: true });
    assert.ok(!fs.readFileSync(css, "utf8").includes("meu ajuste"), "Instalar troca o CSS editado");
    assert.ok(fs.readFileSync(css + ".bak", "utf8").includes("meu ajuste"), "e guarda a edição em .bak");
  });
  await t("blocos desatualizados: abrir e o assistente detectam e atualizam", async () => {
    const v = await novoTrivo("an4");
    await instalar({ ...v.args, silencioso: true });
    const velho = janelaDe(v.asarPath).replace("// versao=" + patch.versaoAtual(), "// versao=00000000");
    montarAsar(v.asarPath, { "dist/main/janela.js": velho, "package.json": "{}" });
    assert.notEqual(patch.versaoInstalada(janelaDe(v.asarPath)), patch.versaoAtual());
    await abrir(v.args);
    assert.equal(patch.versaoInstalada(janelaDe(v.asarPath)), patch.versaoAtual(), "abrir atualizou");
    // pelo assistente (o asar fica com o fusível já desligado; o original guardado continua o mesmo)
    const velho2 = janelaDe(v.asarPath).replace("// versao=" + patch.versaoAtual(), "// versao=11111111");
    montarAsar(v.asarPath, { "dist/main/janela.js": velho2, "package.json": "{}" });
    const r = rodar(v, [], "s\n0\n");
    assert.equal(r.codigo, 0, r.saida);
    assert.match(r.saida, /versão nova do tema/);
    assert.equal(patch.versaoInstalada(janelaDe(v.asarPath)), patch.versaoAtual());
  });
  await t("verificar: autoteste dos arquivos embutidos; comando desconhecido sai com erro", async () => {
    const v = await novoTrivo("ass7");
    let r = rodar(v, ["verificar"], "");
    assert.equal(r.codigo, 0, r.saida);
    assert.match(r.saida, /arquivos embutidos ok/);
    r = rodar(v, ["xyz"], "");
    assert.equal(r.codigo, 1);
  });

  await t("gerador: preset padrão gera CSS completo e sem undefined/NaN", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "gt-"));
    fs.copyFileSync(path.join(__dirname, "..", "tema", "neutron-nova.preset.json"), path.join(d, "neutron-nova.preset.json"));
    assert.equal(gerarTema.gerar(d), "gerado");
    const css = fs.readFileSync(path.join(d, "neutron-nova.css"), "utf8");
    assert.ok(css.includes(gerarTema.MARCA) && css.includes("--fundo-imagem: url(\"https://i.vgy.me/nRrqd7.jpg\")"));
    assert.ok(!/undefined|NaN/.test(css));
  });
  await t("gerador: troca de cor no preset aparece no CSS; cor inválida dá erro claro", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "gt-"));
    const p = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "tema", "neutron-nova.preset.json"), "utf8"));
    p.escuro.principal = "#ff0000";
    fs.writeFileSync(path.join(d, "neutron-nova.preset.json"), JSON.stringify(p));
    gerarTema.gerar(d);
    assert.ok(fs.readFileSync(path.join(d, "neutron-nova.css"), "utf8").includes("--blue: #ff0000"));
    p.escuro.principal = "vermelho";
    fs.writeFileSync(path.join(d, "neutron-nova.preset.json"), JSON.stringify(p));
    assert.throws(() => gerarTema.gerar(d), /cor inválida no preset: "vermelho"/);
  });
  await t("gerador: CSS editado à mão é respeitado (pulado), --forcar guarda .bak", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "gt-"));
    fs.copyFileSync(path.join(__dirname, "..", "tema", "neutron-nova.preset.json"), path.join(d, "neutron-nova.preset.json"));
    gerarTema.gerar(d);
    fs.appendFileSync(path.join(d, "neutron-nova.css"), "/* mexi */");
    assert.equal(gerarTema.gerar(d), "pulado");
    assert.equal(gerarTema.gerar(d, { forcar: true }), "gerado");
    assert.ok(fs.readFileSync(path.join(d, "neutron-nova.css.bak"), "utf8").includes("/* mexi */"));
  });
  console.log(`\n${n} testes passaram.`);
})().catch((e) => { console.error("FALHOU:", e); process.exit(1); });
