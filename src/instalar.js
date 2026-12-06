#!/usr/bin/env node
"use strict";
// Trivo Neutron Nova: instala o tema no Trivo Desktop, liga/desliga e volta ao original.
// Um arquivo só, sem dependências. Windows.
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const cp = require("node:child_process");
const crypto = require("node:crypto");
const readline = require("node:readline");
const asar = require("./asar");
const fuses = require("./fuses");
const patch = require("./patch");

const JANELA = "dist/main/janela.js";
const TEMA_DIR = path.join(__dirname, "..", "tema");
const ARQUIVOS_TEMA = ["neutron-nova-barra.css", "neutron-nova-animacoes.css"];
const gerarTema = require("./gerar-tema");
// Versões antigas dos CSS (hash). Se o arquivo do usuário for idêntico a uma delas, ele nunca foi editado
// e pode ser atualizado em silêncio; qualquer outro conteúdo é edição do usuário e é respeitado.
const CSS_ANTERIORES = { "neutron-nova.css": ["e4fc90533f25ec95ccbc373c3f65611d2d72ade1"] };

/**
 * Lista temas disponíveis na pasta de presets.
 * @param {string} perfil - Caminho do perfil do usuário.
 * @returns {Array<{nome: string, caminho: string}>} Lista de temas.
 */
function listarTemas(perfil) {
  const dir = path.join(perfil, "temas", "presets");
  if (!fs.existsSync(dir)) return [];
  const arquivos = fs.readdirSync(dir).filter(n => /\.preset\.json$/.test(n));
  return arquivos.map(n => ({ nome: n.replace(".preset.json", ""), caminho: path.join(dir, n) }));
}

/**
 * Carrega o preset de um tema específico.
 * @param {string} perfil - Caminho do perfil do usuário.
 * @param {string} nome - Nome do tema (sem .preset.json).
 * @returns {Object|null} Objeto do preset ou null se não encontrado.
 */
function carregarTema(perfil, nome) {
  const caminho = path.join(perfil, "temas", "presets", nome + ".preset.json");
  if (fs.existsSync(caminho)) {
    return JSON.parse(fs.readFileSync(caminho, "utf8"));
  }
  return null;
}

/**
 * Salva um preset de tema.
 * @param {string} perfil - Caminho do perfil do usuário.
 * @param {string} nome - Nome do tema (sem .preset.json).
 * @param {Object} dados - Dados do preset.
 */
function salvarTema(perfil, nome, dados) {
  const dir = path.join(perfil, "temas", "presets");
  fs.mkdirSync(dir, { recursive: true });
  const caminho = path.join(dir, nome + ".preset.json");
  fs.writeFileSync(caminho, JSON.stringify(dados, null, 2), "utf8");
}
const sha1 = (b) => crypto.createHash("sha1").update(b).digest("hex");

// ---------- utilidades ----------
function lerArgs(argv) {
  const a = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const v = argv[i];
    if (v === "--sim") a.sim = true;
    else if (v === "--limpar") a.limpar = true;
    else if (v === "--religar-fusivel") a.religar = true;
    else if (v === "--nao-abrir") a.naoAbrir = true;
    else if (v === "--pasta" || v === "--fundo" || v === "--perfil") a[v.slice(2)] = argv[++i];
    else a._.push(v);
  }
  return a;
}

const cor = (n, t) => (process.stdout.isTTY && !process.env.NO_COLOR ? `\x1b[${n}m${t}\x1b[0m` : t);
const verde = (t) => cor(32, t), amarelo = (t) => cor(33, t), vermelho = (t) => cor(31, t), negrito = (t) => cor(1, t);

// Lê uma linha por vez. Guarda em fila as linhas que chegam antes da pergunta (entrada colada/redirecionada)
// e, se a entrada acabar, responde vazio (= Enter) em vez de travar.
let rl = null;
const fila = [];
let espera = null;
let entradaFechada = false;
function abrirEntrada() {
  rl = readline.createInterface({ input: process.stdin, terminal: false });
  rl.on("line", (l) => { if (espera) { const r = espera; espera = null; r(l); } else fila.push(l); });
  rl.on("close", () => { entradaFechada = true; if (espera) { const r = espera; espera = null; r(null); } });
}
async function perguntar(texto) {
  if (!rl) abrirEntrada();
  process.stdout.write(texto);
  let linha;
  if (fila.length) linha = fila.shift();
  else if (entradaFechada) linha = null;
  else linha = await new Promise((res) => { espera = res; });
  return (linha === null ? "" : linha).trim();
}
/** Pergunta sim/não. Enter vale o `padrao`. Com --sim responde sim a tudo. */
async function sn(texto, padrao, args) {
  if (args.sim) return true;
  const r = (await perguntar(`${texto} ${padrao ? "[S/n]" : "[s/N]"} `)).toLowerCase();
  if (!r) return padrao;
  return r.startsWith("s") || r.startsWith("y");
}

const existe = (p) => { try { fs.accessSync(p); return true; } catch { return false; } };
const perfilDe = (args) => args.perfil || path.join(process.env.APPDATA || path.join(os.homedir(), "AppData", "Roaming"), "Trivo");

function candidatos(args) {
  const lista = [];
  if (args.pasta) lista.push(args.pasta);
  const e = process.env;
  if (e.LOCALAPPDATA) lista.push(path.join(e.LOCALAPPDATA, "Programs", "Trivo"));
  if (e.ProgramFiles) lista.push(path.join(e.ProgramFiles, "Trivo"));
  if (e["ProgramFiles(x86)"]) lista.push(path.join(e["ProgramFiles(x86)"], "Trivo"));
  return lista;
}

async function acharTrivo(args) {
  const ok = (p) => existe(path.join(p, "resources", "app.asar")) && existe(path.join(p, "Trivo.exe"));
  for (const p of candidatos(args)) if (ok(p)) return montar(p);
  if (args.sim) throw new Error("não achei o Trivo. Use --pasta \"C:\\caminho\\do\\Trivo\".");
  console.log("Não achei o Trivo nos lugares de costume.");
  for (;;) {
    const p = await perguntar("Cole o caminho da pasta onde está o Trivo.exe (Enter cancela): ");
    if (!p) throw new Error("cancelado");
    const limpo = p.replace(/^"|"$/g, "");
    if (ok(limpo)) return montar(limpo);
    console.log("Aí não tem Trivo.exe e resources\\app.asar. Tente de novo.");
  }
}
function montar(pasta) {
  const recursos = path.join(pasta, "resources");
  return { pasta, exe: path.join(pasta, "Trivo.exe"), asar: path.join(recursos, "app.asar"), original: path.join(recursos, "app.asar.original"), novo: path.join(recursos, "app.asar.novo") };
}

function trivoRodando() {
  if (process.platform !== "win32") return false;
  try { return /Trivo\.exe/i.test(cp.execSync('tasklist /FI "IMAGENAME eq Trivo.exe" /NH', { encoding: "utf8" })); } catch { return false; }
}
async function garantirFechado(args) {
  if (!trivoRodando()) return;
  console.log("O Trivo está aberto (olhe também o ícone perto do relógio).");
  if (!(await sn("Posso fechar o Trivo agora?", true, args))) throw new Error("feche o Trivo e rode de novo.");
  try { cp.execSync("taskkill /F /IM Trivo.exe", { stdio: "ignore" }); } catch { /* já fechou */ }
  await new Promise((r) => setTimeout(r, 1500));
  if (trivoRodando()) throw new Error("não consegui fechar o Trivo. Feche pelo Gerenciador de Tarefas.");
}

function lerConfig(perfil) {
  try { return JSON.parse(fs.readFileSync(path.join(perfil, "temas", "neutron-nova.json"), "utf8")); } catch { return null; }
}
function gravarConfig(perfil, parcial) {
  const atual = lerConfig(perfil) || {};
  const cfg = {
    ...atual, // preserva campos que este código não conhece (escurecer, cor...)
    ativo: atual.ativo === true,
    fundo: typeof atual.fundo === "string" ? atual.fundo : "",
    animacoes: atual.animacoes !== false,
    presetAtivo: typeof atual.presetAtivo === "string" ? atual.presetAtivo : "neutron-nova", // padrão "neutron-nova"
    ...parcial,
  };
  fs.mkdirSync(path.join(perfil, "temas"), { recursive: true });
  fs.writeFileSync(path.join(perfil, "temas", "neutron-nova.json"), JSON.stringify(cfg, null, 2), "utf8");
}
/** 
 * Copia os CSS do tema para o perfil e também os presets iniciais.
 * Arquivo que já existe só é trocado quando `sobrescrever` (e a versão anterior vira .bak):
 * assim uma reaplicação automática não apaga as suas edições.
 * Também copia presets de TEMA_DIR/presets/ para o perfil, sem sobrescrever se já existirem.
 */
function copiarTema(perfil, sobrescrever) {
  const dir = path.join(perfil, "temas");
  fs.mkdirSync(dir, { recursive: true });
  gerarSeHouverPreset(perfil, sobrescrever);

  // Copia presets iniciais de TEMA_DIR/presets/ (se existirem), sem sobrescrever o que já existe no perfil
  const dirPresetsOrigem = path.join(TEMA_DIR, "presets");
  if (fs.existsSync(dirPresetsOrigem)) {
    const arquivosOrigem = fs.readdirSync(dirPresetsOrigem).filter(n => /\.preset\.json$/.test(n));
    for (const arquivo of arquivosOrigem) {
      const nomePreset = arquivo.replace(".preset.json", "");
      const destinoPreset = path.join(dir, "presets", nomePreset + ".preset.json");
      const origemPreset = path.join(dirPresetsOrigem, arquivo);
      
      // Cria pasta de presets no perfil se não existir
      fs.mkdirSync(path.join(dir, "presets"), { recursive: true });
      
      // Só copia se o arquivo de destino não existir (não sobrescreve)
      if (!fs.existsSync(destinoPreset)) {
        fs.copyFileSync(origemPreset, destinoPreset);
      }
    }
  }

  for (const nome of ARQUIVOS_TEMA) {
    // readFileSync/writeFileSync (e não copyFileSync): funcionam com os arquivos de dentro do executável do pkg
    const novo = fs.readFileSync(path.join(TEMA_DIR, nome));
    const destino = path.join(dir, nome);
    if (existe(destino)) {
      const atual = fs.readFileSync(destino);
      const intacto = (CSS_ANTERIORES[nome] || []).includes(sha1(atual)); // versão antiga, sem edições do usuário
      if (!sobrescrever && !intacto) continue;
      if (atual.equals(novo)) continue;
      if (!intacto) fs.writeFileSync(destino + ".bak", atual);
    }
    fs.writeFileSync(destino, novo);
  }
}
/** 
 * Gera o neutron-nova.css a partir do preset.
 * O neutron-nova.css sai do preset (neutron-nova.preset.json). 
 * O preset do usuário nunca é sobrescrito.
 * Também passa o presetAtivo para gerarTema.gerar().
 */
function gerarSeHouverPreset(perfil, forcar) {
  const dir = path.join(perfil, "temas");
  fs.mkdirSync(dir, { recursive: true });
  const presetPadraoDestino = path.join(dir, "neutron-nova.preset.json");
  const presetPadraoOrigem = path.join(TEMA_DIR, "neutron-nova.preset.json");
  if (!existe(presetPadraoDestino) && existe(presetPadraoOrigem)) {
    fs.copyFileSync(presetPadraoOrigem, presetPadraoDestino);
  }
  const cfg = lerConfig(perfil);
  const presetAtivo = cfg && cfg.presetAtivo ? cfg.presetAtivo : "neutron-nova";
  const r = gerarTema.gerar(dir, { anteriores: CSS_ANTERIORES["neutron-nova.css"], forcar, presetAtivo });
  if (r === "pulado") console.log("Seu neutron-nova.css foi editado à mão, então o preset não foi aplicado. Use: node src\\instalar.js gerar --forcar (guarda um .bak).");
  return r;
}

const arquivoEstado = (perfil) => path.join(perfil, "temas", "neutron-nova.estado.json");
function lerEstado(perfil) {
  try { return JSON.parse(fs.readFileSync(arquivoEstado(perfil), "utf8")); } catch { return null; }
}
/** Guarda como estava o fusível ANTES de o desligarmos, para o "voltar" poder religá-lo. */
function registrarFusivel(perfil, antes) {
  if (!antes || antes === "removido") return;
  const atual = lerEstado(perfil);
  if (atual && antes === "desligado") return; // já sabemos como era o original
  fs.mkdirSync(path.join(perfil, "temas"), { recursive: true });
  fs.writeFileSync(arquivoEstado(perfil), JSON.stringify({ ...atual, integridade: antes }, null, 2), "utf8");
}
function fundoValido(u) {
  if (typeof u !== "string" || !u) return false;
  if (/^data:image\//i.test(u)) return true;
  try {
    const url = new URL(u);
    if (url.protocol === "https:") return true;
    if (url.protocol === "neutron:") return url.hostname === "midia";
    if (url.protocol === "file:") return true; // imagem/GIF local copiado para temas/midia
  } catch { }
  return false;
}
function dicaDeErro(e) {
  if (["EPERM", "EBUSY", "EACCES"].includes(e.code)) return " (arquivo em uso ou sem permissão: feche o Trivo por completo; se ele estiver em Program Files, rode como administrador)";
  return "";
}

// ---------- comandos ----------
async function instalar(args) {
  const t = await acharTrivo(args);
  const perfil = perfilDe(args);
  await garantirFechado(args);

  const fusivelAntes = fuses.estado(t.exe);
  const atual = asar.abrir(t.asar);
  const bruto = asar.ler(atual, JANELA);
  if (!bruto) throw new Error(`não achei ${JANELA} dentro do app.asar. Este não parece ser o Trivo Desktop.`);
  const nosso = patch.temMarca(bruto.toString("utf8"));

  let base = atual;
  if (nosso) {
    if (!existe(t.original)) throw new Error("o tema já está instalado, mas o backup original sumiu. Reinstale o Trivo (ou deixe ele atualizar) e rode de novo.");
    base = asar.abrir(t.original);
  }
  const fonte = asar.ler(base, JANELA).toString("utf8");
  if (!nosso && fonte !== patch.limpar(fonte)) {
    console.log("Achei remendos antigos de teste no app.asar e vou limpá-los. Para um Trivo 100% original, reinstale o Trivo.");
  }
  const novoJs = patch.aplicar(fonte);

  console.log("Montando o novo app.asar...");
  asar.reescrever(base, { [JANELA]: Buffer.from(novoJs, "utf8") }, t.novo);

  registrarFusivel(perfil, fusivelAntes.achou ? fusivelAntes.valor : null);
  const f = fuses.desligarIntegridade(t.exe);
  if (f === "sem-fusivel") console.log("Aviso: não achei o fusível de integridade no Trivo.exe. Se o app não abrir, rode: npx @electron/fuses write --app Trivo.exe EnableEmbeddedAsarIntegrityValidation=off");
  else console.log(f === "desligado" ? "Fusível de integridade desligado." : "Fusível de integridade já estava desligado.");

  if (!nosso) fs.copyFileSync(t.asar, t.original);
  fs.renameSync(t.novo, t.asar);

  // arquivos do tema no perfil
  fs.mkdirSync(path.join(perfil, "temas"), { recursive: true });
  copiarTema(perfil, !args.silencioso);
  const anterior = lerConfig(perfil);
  let fundo = args.fundo !== undefined ? args.fundo : anterior ? anterior.fundo : "";
  if (args.fundo === undefined && !args.sim) {
    const r = await perguntar(`Link direto da imagem de fundo (https://..., Enter ${fundo ? "mantém a atual" : "para ficar sem imagem"}): `);
    if (r) fundo = r;
  }
  if (fundo && !fundoValido(fundo)) { console.log("Esse link não é um https:// válido; vou ficar sem imagem."); fundo = ""; }
  // reaplicação automática (abrir) respeita um tema que o usuário tinha deixado desligado
  gravarConfig(perfil, {
    ativo: args.silencioso && anterior ? anterior.ativo !== false : true,
    fundo,
    animacoes: anterior && typeof anterior.animacoes === "boolean" ? anterior.animacoes : true,
  });

  if (args.silencioso) return;
  console.log("\nPronto. Abra o Trivo.");
  console.log("  Ctrl+Shift+N liga/desliga o tema na hora; também aparece em Configurações > Tema.");
  console.log(`  Para editar cores e imagem: ${path.join(perfil, "temas")}`);
  console.log("  Se o Trivo se atualizar, o tema some: abra o Trivo pelo comando \"abrir\" (ou pelo atalho) que ele reaplica sozinho.");
}

async function voltar(args) {
  const t = await acharTrivo(args);
  const perfil = perfilDe(args);
  await garantirFechado(args);
  const estado = lerEstado(perfil); // antes do --limpar
  const bruto = asar.ler(asar.abrir(t.asar), JANELA);
  let restaurou = false;
  if (!bruto || !patch.temMarca(bruto.toString("utf8"))) {
    console.log("Este Trivo já está sem o tema do projeto. Nada a fazer.");
  } else {
    if (!existe(t.original)) throw new Error("não achei o backup (app.asar.original). Reinstale o Trivo para voltar ao original.");
    fs.copyFileSync(t.original, t.novo);
    fs.renameSync(t.novo, t.asar);
    restaurou = true;
    console.log("Trivo restaurado ao original (app.asar.original).");
  }
  // Só religa o fusível quando o app.asar acabou de voltar a ser o original (senão o Trivo não abriria).
  const religar = restaurou ? (estado && estado.integridade === "ligado") || args.religar : args.religar;
  if (religar) {
    const r = fuses.ligarIntegridade(t.exe);
    if (r === "ligado") console.log("Fusível de integridade religado: o Trivo.exe voltou ao original.");
    else if (r === "ja-ligado") console.log("O fusível de integridade já estava ligado.");
    else console.log("Não consegui religar o fusível de integridade (" + r + ").");
  } else if (restaurou) {
    console.log("O fusível de integridade continua desligado (não sei se ele estava ligado antes). Para religar: voltar --religar-fusivel.");
  }
  if (args.limpar) {
    fs.rmSync(path.join(perfil, "temas"), { recursive: true, force: true });
    console.log("Arquivos do tema apagados de " + path.join(perfil, "temas"));
  }
}

async function ligarDesligar(args, ativo) {
  const perfil = perfilDe(args);
  const cfg = lerConfig(perfil);
  if (!cfg) throw new Error("o tema não está instalado (não achei neutron-nova.json). Rode a instalação primeiro.");
  gravarConfig(perfil, { ativo, fundo: cfg.fundo || "" });
  console.log(`Tema ${ativo ? "ligado" : "desligado"}. Com o Trivo aberto, aperte Ctrl+Shift+N para aplicar agora; ao abrir de novo já vale.`);
}

async function animacoesLigarDesligar(args, ligado) {
  const perfil = perfilDe(args);
  const cfg = lerConfig(perfil);
  if (!cfg) throw new Error("o tema não está instalado (não achei neutron-nova.json). Rode a instalação primeiro.");
  gravarConfig(perfil, { animacoes: ligado });
  console.log(`Animações ${ligado ? "ligadas" : "desligadas"}. Com o Trivo aberto, aperte Ctrl+Shift+N duas vezes para aplicar agora; ao abrir de novo já vale.`);
}

async function status(args) {
  const t = await acharTrivo(args);
  const perfil = perfilDe(args);
  const bruto = asar.ler(asar.abrir(t.asar), JANELA);
  const cfg = lerConfig(perfil);
  const f = fuses.estado(t.exe);
  console.log(`Trivo: ${t.pasta}`);
  console.log(`Tema instalado no app.asar: ${bruto && patch.temMarca(bruto.toString("utf8")) ? "sim" : "não"}`);
  console.log(`Backup original: ${existe(t.original) ? "sim" : "não"}`);
  console.log(`Fusível de integridade: ${f.achou ? f.valor : "não encontrado"}`);
  const est = lerEstado(perfil);
  if (est && est.integridade) console.log(`Fusível antes do tema (guardado): ${est.integridade}`);
  console.log(`Tema ligado: ${cfg ? (cfg.ativo ? "sim" : "não") : "(sem configuração)"}${cfg && cfg.fundo ? `, imagem: ${cfg.fundo}` : ""}`);
  if (cfg) console.log(`Animações: ${cfg.animacoes === false ? "desligadas" : "ligadas"}`);
  if (bruto && patch.temMarca(bruto.toString("utf8"))) {
    console.log(`Blocos do tema: ${patch.versaoInstalada(bruto.toString("utf8")) === patch.versaoAtual() ? "atualizados" : "versão antiga (use Instalar/Abrir para atualizar)"}`);
  }
}

function iniciar(t, args) {
  if (args.naoAbrir) return;
  const filho = cp.spawn(t.exe, [], { cwd: t.pasta, detached: true, stdio: "ignore" });
  filho.on("error", (e) => console.error("Não consegui abrir o Trivo: " + e.message));
  filho.unref();
  console.log("Abrindo o Trivo...");
}

/** Abre o Trivo. Se ele se atualizou (e o tema sumiu), reaplica o tema antes; se a versão for desconhecida, abre sem tema. */
async function abrir(args) {
  const t = await acharTrivo(args);
  const perfil = perfilDe(args);
  if (!lerConfig(perfil)) {
    console.log("O tema ainda não está instalado (use a opção Instalar). Abrindo o Trivo normal.");
    return iniciar(t, args);
  }
  let precisa = false;
  try {
    const bruto = asar.ler(asar.abrir(t.asar), JANELA);
    const js = bruto ? bruto.toString("utf8") : "";
    precisa = !bruto || !patch.temMarca(js) || patch.versaoInstalada(js) !== patch.versaoAtual();
    if (!precisa && fuses.estado(t.exe).valor === "ligado") precisa = true; // exe novo com asar nosso: não abriria
  } catch (e) {
    console.log(`Não consegui conferir o Trivo (${e.message}).`);
  }
  if (precisa) {
    if (trivoRodando()) {
      console.log("O Trivo já está aberto; para reaplicar o tema, feche e abra por aqui.");
    } else {
      console.log("O tema precisa ser (re)aplicado: reaplicando...");
      try {
        await instalar({ ...args, pasta: t.pasta, sim: true, silencioso: true });
        console.log("Tema reaplicado.");
      } catch (e) {
        console.log(`Não deu para reaplicar o tema (${e.message}). Abrindo o Trivo sem ele.`);
      }
    }
  }
  iniciar(t, args);
}

/** Atalho na área de trabalho que roda "abrir" (Windows). */
async function atalho(args) {
  if (process.platform !== "win32") throw new Error("o atalho só funciona no Windows.");
  const t = await acharTrivo(args);
  const alvo = process.execPath;
  const argumentos = process.pkg ? "abrir" : `"${__filename}" abrir`;
  const q = (x) => String(x).replace(/'/g, "''");
  const ps = "$d=[Environment]::GetFolderPath('Desktop');" +
    "$s=(New-Object -ComObject WScript.Shell).CreateShortcut($d+'\\Trivo (Neutron Nova).lnk');" +
    `$s.TargetPath='${q(alvo)}';$s.Arguments='${q(argumentos)}';$s.WorkingDirectory='${q(path.dirname(alvo))}';` +
    `$s.IconLocation='${q(t.exe)},0';$s.WindowStyle=7;$s.Save()`;
  cp.execFileSync("powershell", ["-NoProfile", "-NonInteractive", "-Command", ps], { stdio: "ignore" });
  console.log("Atalho criado na área de trabalho: \"Trivo (Neutron Nova)\".");
  console.log("Abra o Trivo por ele: depois de uma atualização o tema volta sozinho. Não mova nem apague este programa.");
}

const AMOSTRA = `function sessaoDoTrivo(o) {
    const sessao = 1;
    return sessao;
}
function criarJanela(opcoes) {
    const janela = 1;
    const barra = 2;
    janela.webContents.on("did-finish-load", focarConteudo);
    return janela;
}
`;
/** Autoteste do programa empacotado: confere os arquivos embutidos e o encaixe do patch numa amostra. */
function verificar() {
  const falta = [];
  for (const n of ARQUIVOS_TEMA) {
    try { if (!fs.readFileSync(path.join(TEMA_DIR, n), "utf8").trim()) falta.push(n); } catch { falta.push(n); }
  }
  let aplicado = "";
  try { aplicado = patch.aplicar(AMOSTRA); } catch (e) { falta.push("inserir/* (" + e.message + ")"); }
  if (aplicado && !patch.temMarca(aplicado)) falta.push("inserir/*");
  if (falta.length) throw new Error("arquivos embutidos com problema: " + falta.join(", "));
  let versao = "?";
  try { versao = require("../package.json").version; } catch { /* sem package.json embutido */ }
  console.log(`Trivo Neutron Nova ${versao}: arquivos embutidos ok.`);
}

function situacao(t, perfil) {
  const bruto = asar.ler(asar.abrir(t.asar), JANELA);
  if (!bruto) throw new Error(`não achei ${JANELA} dentro do app.asar. Este não parece ser o Trivo Desktop.`);
  const js = bruto.toString("utf8");
  const marca = patch.temMarca(js);
  return { marca, cfg: lerConfig(perfil), desatualizado: marca && patch.versaoInstalada(js) !== patch.versaoAtual() };
}

async function perguntarFundo(atual, args) {
  if (args.fundo !== undefined) return args.fundo; // veio por --fundo
  console.log("\nImagem de fundo (opcional): cole o link direto de uma imagem (https://...).");
  for (;;) {
    const r = await perguntar(`Link ${atual ? "[Enter mantém a atual; escreva 'nenhuma' para tirar]" : "[Enter para ficar sem imagem]"}: `);
    if (!r) return atual;
    if (/^(nenhuma|nenhum|remover)$/i.test(r)) return "";
    if (fundoValido(r)) return r;
    console.log(amarelo("Esse link não é um https:// válido. Tente de novo."));
    if (args.sim) return atual;
  }
}

async function primeiraInstalacao(t, perfil, args) {
  console.log("\nO tema ainda não está instalado. O que eu vou fazer:");
  console.log("  • guardar uma cópia do app.asar original (app.asar.original);");
  console.log("  • inserir 3 blocos marcados NEUTRON-NOVA no dist/main/janela.js;");
  console.log("  • desligar 1 byte do Trivo.exe (o fusível de integridade do Electron);");
  console.log(`  • criar os arquivos do tema em ${path.join(perfil, "temas")}.`);
  console.log("Dá para desfazer tudo depois, em \"Voltar ao Trivo original\".\n");
  if (!(await sn("Instalar o tema agora?", true, args))) return console.log("Tudo bem, nada foi alterado.");
  const fundo = await perguntarFundo("", args);
  await instalar({ ...args, fundo, silencioso: true });
  console.log(verde("\nPronto! Tema instalado."));
  console.log("  Ctrl+Shift+N liga/desliga na hora; também aparece em Configurações > Tema.");
  console.log("  Depois de uma atualização do Trivo, abra por aqui de novo: o tema volta sozinho.\n");
  if (await sn("Abrir o Trivo agora?", true, args)) iniciar(t, args);
}

async function reaplicar(t, perfil, args) {
  console.log(amarelo("\nO Trivo parece ter se atualizado: o tema saiu junto com a versão antiga."));
  if (await sn("Reaplicar o tema agora?", true, args)) {
    try {
      await instalar({ ...args, silencioso: true });
      console.log(verde("Tema reaplicado."));
    } catch (e) {
      console.log(vermelho(`Não deu para reaplicar: ${e.message}`));
      console.log("O Trivo continua funcionando normalmente, só sem o tema.");
    }
  }
  if (await sn("Abrir o Trivo agora?", true, args)) iniciar(t, args);
}

async function atualizarBlocos(t, perfil, args) {
  console.log(amarelo("\nEste programa trouxe uma versão nova do tema; o Trivo ainda está com a anterior."));
  if (!(await sn("Atualizar o tema agora?", true, args))) return;
  try {
    await instalar({ ...args, silencioso: true });
    console.log(verde("Tema atualizado."));
  } catch (e) {
    console.log(vermelho(`Não deu para atualizar: ${e.message}`));
  }
}

async function painel(t, perfil, args) {
  for (;;) {
    const cfg = lerConfig(perfil) || { ativo: false, fundo: "" };
    const anim = cfg.animacoes !== false;
    console.log(`\nTema instalado: ${cfg.ativo ? verde("LIGADO") : amarelo("DESLIGADO")}${cfg.fundo ? ", com imagem de fundo" : ", sem imagem de fundo"}; animações ${anim ? "ligadas" : "desligadas"}`);
    console.log("  1) Abrir o Trivo");
    console.log(`  2) ${cfg.ativo ? "Desligar" : "Ligar"} o tema`);
    console.log(`  3) ${anim ? "Desligar" : "Ligar"} as animações`);
    console.log("  4) Trocar a imagem de fundo");
    console.log("  5) Voltar ao Trivo original (desinstalar)");
    console.log("  6) Criar atalho \"Abrir\" na área de trabalho");
    console.log("  0) Sair");
    const r = (await perguntar("Escolha [1]: ")) || "1";
    if (r === "1") return abrir(args);
    if (r === "0") return;
    if (r === "2") await ligarDesligar(args, !cfg.ativo);
    else if (r === "3") await animacoesLigarDesligar(args, !anim);
    else if (r === "4") {
      const fundo = await perguntarFundo(cfg.fundo, { ...args, fundo: undefined });
      gravarConfig(perfil, { fundo });
      console.log("Imagem salva. Feche e abra o Trivo para ela aparecer.");
    } else if (r === "5") {
      if (!(await sn("Voltar ao Trivo original? O tema será removido.", false, args))) continue;
      const limpar = await sn("Apagar também os arquivos do tema (CSS e configuração)?", false, args);
      await voltar({ ...args, limpar });
      return;
    } else if (r === "6") {
      try { await atalho(args); } catch (e) { console.log(vermelho(`Erro: ${e.message}`)); }
    } else console.log("Não entendi. Digite um número do menu.");
  }
}

/** O que roda ao abrir o programa sem argumentos: olha o estado e conduz, sempre pedindo confirmação. */
async function assistente(args) {
  if (process.platform === "win32" && process.stdout.isTTY) {
    try { cp.execSync("chcp 65001", { stdio: "ignore" }); } catch { /* segue com o código de página atual */ }
  }
  console.log(negrito("\nTrivo Neutron Nova") + " - tema roxo para o Trivo Desktop\n");
  const t = await acharTrivo(args);
  const perfil = perfilDe(args);
  console.log(`Trivo encontrado em: ${t.pasta}`);
  const { marca, cfg, desatualizado } = situacao(t, perfil);
  if (!marca && !cfg) return primeiraInstalacao(t, perfil, args);
  if (!marca && cfg) return reaplicar(t, perfil, args);
  if (desatualizado) await atualizarBlocos(t, perfil, args);
  return painel(t, perfil, args);
}

async function menu(args) {
  console.log("Trivo Neutron Nova\n");
  console.log("  1) Instalar / atualizar o tema");
  console.log("  2) Voltar ao Trivo original");
  console.log("  3) Ligar o tema");
  console.log("  4) Desligar o tema");
  console.log("  5) Ver o estado");
  console.log("  6) Abrir o Trivo (reaplica o tema se ele se atualizou)");
  console.log("  7) Criar atalho \"Abrir\" na área de trabalho");
  console.log("  0) Sair\n");
  const r = await perguntar("Escolha: ");
  const mapa = { 1: () => instalar(args), 2: () => voltar(args), 3: () => ligarDesligar(args, true), 4: () => ligarDesligar(args, false), 5: () => status(args), 6: () => abrir(args), 7: () => atalho(args) };
  if (mapa[r]) await mapa[r]();
}

async function main() {
  const args = lerArgs(process.argv.slice(2));
  const cmd = args._[0];
  try {
    if (cmd === "instalar") await instalar(args);
    else if (cmd === "voltar" || cmd === "restaurar") await voltar(args);
    else if (cmd === "ligar") await ligarDesligar(args, true);
    else if (cmd === "desligar") await ligarDesligar(args, false);
    else if (cmd === "status") await status(args);
    else if (cmd === "abrir") await abrir(args);
    else if (cmd === "atalho") await atalho(args);
    else if (cmd === "animacoes") {
      if (!["ligar", "desligar"].includes(args._[1])) throw new Error("use: animacoes ligar | animacoes desligar");
      await animacoesLigarDesligar(args, args._[1] === "ligar");
    }
    else if (cmd === "verificar") verificar();
    else if (cmd === "gerar") {
      const r = gerarSeHouverPreset(perfilDe(args), !!args.forcar);
      console.log(r === "gerado" ? "Tema regenerado a partir do preset. Com o Trivo aberto, Ctrl+Shift+N duas vezes." : r === "sem-preset" ? "Não achei o preset: rode a instalação primeiro." : "Nada feito.");
    }
    else if (cmd === "menu") await menu(args);
    else if (!cmd) await assistente(args);
    else throw new Error(`comando desconhecido: ${cmd}. Use: instalar | voltar | ligar | desligar | animacoes | status | abrir | atalho | verificar | gerar | menu`);
  } catch (e) {
    console.error(`\nErro: ${e.message}${dicaDeErro(e)}`);
    process.exitCode = 1;
  }
  if (!cmd && process.stdin.isTTY) await perguntar("\nAperte Enter para sair.");
  if (rl) rl.close();
}

if (require.main === module) main();
module.exports = { instalar, voltar, status, abrir, verificar, animacoesLigarDesligar, gerarSeHouverPreset };
