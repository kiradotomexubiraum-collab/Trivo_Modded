"use strict";
// Gera temas/neutron-nova.css a partir de temas/presets/*.json (múltiplos presets).
// Você edita o preset (ou o menu do Neutron Nova); este CSS é gerado e não deve ser editado à mão.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const MARCA = "GERADO por gerar-tema.js";
const sha1 = (b) => crypto.createHash("sha1").update(b).digest("hex");

function rgba(hex, a) {
  if (typeof hex !== "string" || !/^#[0-9a-fA-F]{6}$/.test(hex)) throw new Error(`cor inválida no preset: "${hex}" (use #rrggbb)`);
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}
function num(v, nome, min, max) {
  if (typeof v !== "number" || !(v >= min && v <= max)) throw new Error(`"${nome}" no preset deve ser um número entre ${min} e ${max}`);
  return v;
}

/** Monta o CSS a partir de um preset já lido. Lança erro com o nome do campo ruim.
 * Validação: links apenas https://, cores #rrggbb, números dentro dos limites
 */
const PADRAO_PRESET = {
  fundo: { url: "", escurecimento: 0.4, desfoque_paineis: 10 },
  escuro: {
    fundo: "#0c0818", principal: "#603ecf", destaque: "#b49cff", texto: "#f1ecff", texto_secundario: "#cbbff2", texto_discreto: "#a99bd8",
    opacidade_fundo: 0.38, opacidade_painel: 0.48, opacidade_painel_alto: 0.62,
  },
  claro: {
    fundo: "#f4f7fa", principal: "#5b3fc4", destaque: "#6a4fd6", texto: "#17202b", texto_secundario: "#536171", texto_discreto: "#5b6979",
    veu: 0.35, opacidade_fundo: 0.55, opacidade_painel: 0.55, opacidade_painel_alto: 0.72,
  },
};

function montarCss(preset) {
  // Presets salvos pelo menu podem ter só as cores: completa com os padrões.
  preset = preset || {};
  const entrada = {
    fundo: preset.fundo && typeof preset.fundo === "object" ? preset.fundo : {},
    escuro: preset.escuro && typeof preset.escuro === "object" ? preset.escuro : {},
    claro: preset.claro && typeof preset.claro === "object" ? preset.claro : {},
  };
  preset = {
    fundo: { ...PADRAO_PRESET.fundo, ...entrada.fundo },
    escuro: { ...PADRAO_PRESET.escuro, ...entrada.escuro },
    claro: { ...PADRAO_PRESET.claro, ...entrada.claro },
  };
  const e = preset.escuro, c = preset.claro, f = preset.fundo;
  // Validação de segurança nos campos do preset
  if (typeof f.url !== "string" || (f.url !== "" && !/^https:\/\//.test(f.url))) throw new Error('"fundo.url" deve ser https://... (ou vazio)');
  if (typeof f.escurecimento !== "number" || !(f.escurecimento >= 0 && f.escurecimento <= 1)) throw new Error('"fundo.escurecimento" entre 0 e 1');
  if (typeof f.desfoque_paineis !== "number" || !(f.desfoque_paineis >= 0 && f.desfoque_paineis <= 40)) throw new Error('"fundo.desfoque_paineis" entre 0 e 40');
  const esc = num(f.escurecimento, "fundo.escurecimento", 0, 1);
  const desf = num(f.desfoque_paineis, "fundo.desfoque_paineis", 0, 40);
  const veu = num(c.veu, "claro.veu", 0, 1);
  const url = String(f.url || "");
  // Validação de cores: apenas #rrggbb
  const validarCor = (v, nome) => {
    if (typeof v !== "string" || !/^#[0-9a-fA-F]{6}$/.test(v)) throw new Error(`cor inválida no preset: "${v}" (use #rrggbb)`);
    return v;
  };
  const fundoEscuro = validarCor(e.fundo, "escuro.fundo");
  const principalEscuro = validarCor(e.principal, "escuro.principal");
  const destaqueEscuro = validarCor(e.destaque, "escuro.destaque");
  const textoEscuro = validarCor(e.texto, "escuro.texto");
  const textoSecundarioEscuro = validarCor(e.texto_secundario, "escuro.texto_secundario");
  const textoDiscretoEscuro = validarCor(e.texto_discreto, "escuro.texto_discreto");
  const fundoClaro = validarCor(c.fundo, "claro.fundo");
  const principalClaro = validarCor(c.principal, "claro.principal");
  const destaqueClaro = validarCor(c.destaque, "claro.destaque");
  const textoClaro = validarCor(c.texto, "claro.texto");
  const textoSecundarioClaro = validarCor(c.texto_secundario, "claro.texto_secundario");
  const textoDiscretoClaro = validarCor(c.texto_discreto, "claro.texto_discreto");
  
  // Converte cores hex para rgba com opacidade
  return `/* ${MARCA} a partir de neutron-nova.preset.json. Não edite este arquivo: edite o preset. */
@import url("https://fonts.googleapis.com/css2?family=Quicksand:wght@400;500;600;700&display=swap");

:root { --fundo-imagem: ${url ? `url("${url}")` : "none"}; }

html:not([data-tema="claro"]) {
  --background: ${rgba(fundoEscuro, num(e.opacidade_fundo, "escuro.opacidade_fundo", 0, 1))} !important;
  --surface-sidebar: ${rgba(fundoEscuro, num(e.opacidade_painel, "escuro.opacidade_painel", 0, 1))} !important;
  --surface-raised: ${rgba(fundoEscuro, num(e.opacidade_painel_alto, "escuro.opacidade_painel_alto", 0, 1))} !important;
  --surface-input: rgba(255, 255, 255, 0.08) !important;
  --foreground: ${textoEscuro} !important;
  --muted: ${textoSecundarioEscuro} !important;
  --soft: ${textoSecundarioEscuro} !important;
  --dim: ${textoSecundarioEscuro} !important;
  --text-muted: ${textoSecundarioEscuro} !important;
  --header-secondary: ${textoSecundarioEscuro} !important;
  --channels-default: ${textoSecundarioEscuro} !important;
  --channel-icon: ${textoSecundarioEscuro} !important;
  --nn-principal: ${principalEscuro} !important;
  --nn-texto: ${textoEscuro} !important;
  --nn-texto-secundario: ${textoSecundarioEscuro} !important;
  --interactive-normal: ${textoSecundarioEscuro} !important;
  --interactive-hover: ${textoEscuro} !important;
  --interactive-active: ${principalEscuro} !important;
  --interactive-muted: ${textoSecundarioEscuro} !important;
  --icon-primary: ${textoEscuro} !important;
  --icon-secondary: ${textoSecundarioEscuro} !important;
  --icon-tertiary: ${textoSecundarioEscuro} !important;
  --icon-muted: ${textoSecundarioEscuro} !important;
  --text-primary: ${textoEscuro} !important;
  --text-secondary: ${textoSecundarioEscuro} !important;
  --text-tertiary: ${textoSecundarioEscuro} !important;
  --header-primary: ${textoEscuro} !important;
  --blue: ${principalEscuro} !important;
  --blue-light: ${destaqueEscuro} !important;
  --focus-ring: ${destaqueEscuro} !important;
  --text-on-accent: #fff !important;
}
html:not([data-tema="claro"]) body {
  background-color: ${fundoEscuro} !important;
  background-image: linear-gradient(rgba(0, 0, 0, var(--nn-escurecer, ${esc})), rgba(0, 0, 0, var(--nn-escurecer, ${esc}))), var(--fundo-imagem) !important;
}

html[data-tema="claro"] {
  --background: ${rgba(fundoClaro, num(c.opacidade_fundo, "claro.opacidade_fundo", 0, 1))} !important;
  --surface-sidebar: rgba(255, 255, 255, ${num(c.opacidade_painel, "claro.opacidade_painel", 0, 1)}) !important;
  --surface-raised: rgba(255, 255, 255, ${num(c.opacidade_painel_alto, "claro.opacidade_painel_alto", 0, 1)}) !important;
  --blue: ${principalClaro} !important;
  --blue-light: ${destaqueClaro} !important;
  --focus-ring: ${destaqueClaro} !important;
  --foreground: ${textoClaro} !important;
  --muted: ${textoSecundarioClaro} !important;
  --dim: ${textoSecundarioClaro} !important;
  --text-muted: ${textoSecundarioClaro} !important;
  --header-secondary: ${textoSecundarioClaro} !important;
  --channels-default: ${textoSecundarioClaro} !important;
  --channel-icon: ${textoSecundarioClaro} !important;
  --nn-principal: ${principalClaro} !important;
  --nn-texto: ${textoClaro} !important;
  --nn-texto-secundario: ${textoSecundarioClaro} !important;
  --interactive-normal: ${textoSecundarioClaro} !important;
  --interactive-hover: ${textoClaro} !important;
  --interactive-active: ${principalClaro} !important;
  --interactive-muted: ${textoSecundarioClaro} !important;
  --icon-primary: ${textoClaro} !important;
  --icon-secondary: ${textoSecundarioClaro} !important;
  --icon-tertiary: ${textoSecundarioClaro} !important;
  --icon-muted: ${textoSecundarioClaro} !important;
  --text-primary: ${textoClaro} !important;
  --text-secondary: ${textoSecundarioClaro} !important;
  --text-tertiary: ${textoSecundarioClaro} !important;
  --header-primary: ${textoClaro} !important;
}
html[data-tema="claro"] body {
  background-image: linear-gradient(rgba(255, 255, 255, ${veu}), rgba(255, 255, 255, ${veu})), var(--fundo-imagem) !important;
}

body {
  background-size: cover !important;
  background-position: center !important;
  background-repeat: no-repeat !important;
  background-attachment: fixed !important;
}
body, button, input, textarea, select { font-family: 'Quicksand', sans-serif !important; }

[class*="_sidebarColumn"], aside[class*="_painel"] {
  backdrop-filter: blur(${desf}px);
}

html:not([data-tema="claro"]) [role="menu"], html:not([data-tema="claro"]) [role="listbox"],
html:not([data-tema="claro"]) [role="dialog"], html:not([data-tema="claro"]) [data-radix-popper-content-wrapper] > * {
  background-color: color-mix(in srgb, ${fundoEscuro} 88%, white) !important;
  color: ${textoEscuro} !important;
}
html[data-tema="claro"] [role="menu"], html[data-tema="claro"] [role="listbox"],
html[data-tema="claro"] [role="dialog"], html[data-tema="claro"] [data-radix-popper-content-wrapper] > * {
  background-color: color-mix(in srgb, ${fundoClaro} 94%, black) !important;
  color: ${textoClaro} !important;
}
[role="menuitem"]:hover, [role="option"]:hover,
[role="menuitem"][data-highlighted], [role="option"][data-highlighted] {
  background-color: rgba(${parseInt(principalEscuro.slice(1, 3), 16)}, ${parseInt(principalEscuro.slice(3, 5), 16)}, ${parseInt(principalEscuro.slice(5, 7), 16)}, 0.22) !important;
}
html:not([data-tema="claro"]) h2, html:not([data-tema="claro"]) h3,
html:not([data-tema="claro"]) [class*="category"], html:not([data-tema="claro"]) [class*="sectionTitle"],
html:not([data-tema="claro"]) [class*="header"] {
  color: ${textoSecundarioEscuro} !important;
}
html[data-tema="claro"] h2, html[data-tema="claro"] h3,
html[data-tema="claro"] [class*="category"], html[data-tema="claro"] [class*="sectionTitle"],
html[data-tema="claro"] [class*="header"] {
  color: ${textoSecundarioClaro} !important;
}
/* Controles de áudio do rodapé do usuário: sempre visíveis. */
[data-nn-audio], [aria-label*="microfone" i], [aria-label*="microphone" i], [aria-label*="udio" i],
[aria-label*="ilenciar" i], [aria-label*="nsurdecer" i], [title*="icrofone" i], [title*="udio" i],
[title*="ilenciar" i], [title*="nsurdecer" i] {
  opacity: 1 !important;
  visibility: visible !important;
  translate: none !important;
  scale: 1 !important;
  pointer-events: auto !important;
  color: var(--nn-texto-secundario) !important;
}
[data-nn-audio] svg, [aria-label*="microfone" i] svg, [aria-label*="microphone" i] svg, [aria-label*="udio" i] svg,
[aria-label*="ilenciar" i] svg, [aria-label*="nsurdecer" i] svg, [title*="icrofone" i] svg, [title*="udio" i] svg,
[title*="ilenciar" i] svg, [title*="nsurdecer" i] svg {
  opacity: 1 !important;
  visibility: visible !important;
  color: inherit !important;
}
[data-nn-audio][aria-pressed="true"], [data-nn-audio][aria-checked="true"], [data-nn-audio][data-state="on"],
[data-nn-audio][data-mutado="true"] {
  color: #ff6b6b !important;
}

`;
}

/**
 * Regenera temas/neutron-nova.css a partir do preset da pasta (temas/presets/).
 * - Sem CSS: cria.
 * - CSS gerado antes, ou versão antiga conhecida (`anteriores`, hashes sha1): troca.
 * - CSS editado à mão: NÃO mexe, a menos que `forcar` (aí guarda .bak).
 * Devolve "gerado" | "pulado" | "sem-preset".
 * Suporta múltiplos presets na pasta temas/presets/*.json
 */
function gerar(pasta, { anteriores = [], forcar = false, presetAtivo } = {}) {
  // Tenta ler o preset específico primeiro (neutron-nova.preset.json), depois varre a pasta de presets
  const presetPathPrincipal = path.join(pasta, "neutron-nova.preset.json");
  const folderPresets = path.join(pasta, "presets");
  
  let presetPath;
  if (fs.existsSync(presetPathPrincipal)) {
    presetPath = presetPathPrincipal; // usa o do perfil (prioridade)
  } else if (fs.existsSync(folderPresets)) {
    // varre a pasta de presets e tenta encontrar o preset específico por presetAtivo
    const arquivos = fs.readdirSync(folderPresets).filter(n => /\.preset\.json$/.test(n));
    if (presetAtivo) {
      // Tenta achar o preset pelo nome específico
      const arquivoAlvo = arquivos.find(a => a.replace(".preset.json", "") === presetAtivo);
      if (arquivoAlvo) {
        presetPath = path.join(folderPresets, arquivoAlvo);
      } else {
        // Se não achou o específico, pega o primeiro que existe
        presetPath = path.join(folderPresets, arquivos[0]);
      }
    } else {
      // Sem presetAtivo especificado, pega o primeiro que existe
      presetPath = path.join(folderPresets, arquivos[0]);
    }
  } else {
    return "sem-preset";
  }
  
  if (!fs.existsSync(presetPath)) return "sem-preset";
  const preset = JSON.parse(fs.readFileSync(presetPath, "utf8"));
  const css = montarCss(preset);
  const destino = path.join(pasta, "neutron-nova.css");
  const selo = path.join(pasta, ".neutron-nova.gerado.sha1");
  if (fs.existsSync(destino)) {
    const atual = fs.readFileSync(destino);
    // "nosso" = é exatamente o que geramos da última vez (hash guardado) ou uma versão antiga conhecida.
    const ultimo = fs.existsSync(selo) ? fs.readFileSync(selo, "utf8").trim() : null;
    const nosso = (ultimo && sha1(atual) === ultimo) || anteriores.includes(sha1(atual));
    if (!nosso && !forcar) return "pulado";
    if (!nosso) fs.writeFileSync(destino + ".bak", atual);
  }
  fs.writeFileSync(destino, css, "utf8");
  fs.writeFileSync(selo, sha1(Buffer.from(css, "utf8")), "utf8");
  return "gerado";
}

module.exports = { gerar, montarCss, MARCA };

if (require.main === module) {
  const pasta = path.join(process.env.APPDATA || "", "Trivo", "temas");
  try {
    const r = gerar(pasta, { forcar: process.argv.includes("--forcar") });
    if (r === "gerado") console.log("Tema gerado em " + path.join(pasta, "neutron-nova.css") + ". Com o Trivo aberto, Ctrl+Shift+N duas vezes.");
    else if (r === "pulado") console.log("O neutron-nova.css foi editado à mão, então não foi trocado. Use --forcar para gerar de novo (guarda um .bak).");
    else console.log("Não achei neutron-nova.preset.json em " + pasta);
  } catch (e) {
    console.error("Erro: " + e.message);
    process.exitCode = 1;
  }
}
