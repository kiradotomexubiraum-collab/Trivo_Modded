#!/usr/bin/env node
"use strict";
// Trivo Neutron Nova: instala o tema no Trivo Desktop, liga/desliga e volta ao original.
// Um arquivo só, sem dependências. Windows.
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const cp = require("node:child_process");
const readline = require("node:readline/promises");
const asar = require("./asar");
const fuses = require("./fuses");
const patch = require("./patch");

const JANELA = "dist/main/janela.js";
const TEMA_DIR = path.join(__dirname, "..", "tema");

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

let rl = null;
async function perguntar(texto) {
  if (!rl) rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return (await rl.question(texto)).trim();
}
async function confirmar(texto, args) {
  if (args.sim) return true;
  return /^s/i.test(await perguntar(`${texto} (s/n) `));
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
  if (!(await confirmar("Posso fechar o Trivo agora?", args))) throw new Error("feche o Trivo e rode de novo.");
  try { cp.execSync("taskkill /F /IM Trivo.exe", { stdio: "ignore" }); } catch { /* já fechou */ }
  await new Promise((r) => setTimeout(r, 1500));
  if (trivoRodando()) throw new Error("não consegui fechar o Trivo. Feche pelo Gerenciador de Tarefas.");
}

function lerConfig(perfil) {
  try { return JSON.parse(fs.readFileSync(path.join(perfil, "temas", "neutron-nova.json"), "utf8")); } catch { return null; }
}
function gravarConfig(perfil, cfg) {
  fs.mkdirSync(path.join(perfil, "temas"), { recursive: true });
  fs.writeFileSync(path.join(perfil, "temas", "neutron-nova.json"), JSON.stringify(cfg, null, 2), "utf8");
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
  try { return new URL(u).protocol === "https:"; } catch { return false; }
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
  // readFileSync/writeFileSync (e não copyFileSync): funcionam com os arquivos de dentro do executável do pkg
  for (const nome of ["neutron-nova.css", "neutron-nova-barra.css"]) fs.writeFileSync(path.join(perfil, "temas", nome), fs.readFileSync(path.join(TEMA_DIR, nome)));
  const anterior = lerConfig(perfil);
  let fundo = args.fundo !== undefined ? args.fundo : anterior ? anterior.fundo : "";
  if (args.fundo === undefined && !args.sim) {
    const r = await perguntar(`Link direto da imagem de fundo (https://..., Enter ${fundo ? "mantém a atual" : "para ficar sem imagem"}): `);
    if (r) fundo = r;
  }
  if (fundo && !fundoValido(fundo)) { console.log("Esse link não é um https:// válido; vou ficar sem imagem."); fundo = ""; }
  // reaplicação automática (abrir) respeita um tema que o usuário tinha deixado desligado
  gravarConfig(perfil, { ativo: args.silencioso && anterior ? anterior.ativo !== false : true, fundo });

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
    precisa = !bruto || !patch.temMarca(bruto.toString("utf8"));
    if (!precisa && fuses.estado(t.exe).valor === "ligado") precisa = true; // exe novo com asar nosso: não abriria
  } catch (e) {
    console.log(`Não consegui conferir o Trivo (${e.message}).`);
  }
  if (precisa) {
    if (trivoRodando()) {
      console.log("O Trivo já está aberto; para reaplicar o tema, feche e abra por aqui.");
    } else {
      console.log("O Trivo foi atualizado: reaplicando o tema...");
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
    else if (!cmd) await menu(args);
    else throw new Error(`comando desconhecido: ${cmd}. Use: instalar | voltar | ligar | desligar | status | abrir | atalho`);
  } catch (e) {
    console.error(`\nErro: ${e.message}${dicaDeErro(e)}`);
    process.exitCode = 1;
  }
  if (!cmd && process.stdin.isTTY) await perguntar("\nAperte Enter para sair.");
  if (rl) rl.close();
}

if (require.main === module) main();
module.exports = { instalar, voltar, status, abrir };
