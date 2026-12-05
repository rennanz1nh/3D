/**
 * The product page HTML of a listing (eBay-safe: tables + inline styles, no <script>, no external CSS),
 * built from the product's own fields. Ported from the Cosmetic Marketplace ("HTML" tab of the product
 * modal: src/lib/product-html.ts + product-html-render.ts) and adapted to 3D prints.
 *
 * Pure: the palette comes in ready (src/lib/loja/paleta.ts reads it from the photo in the browser).
 */

import { PALETA_PADRAO, type Paleta } from "./paleta";
import { itensDeLinhas, lerDescricao, separarLabel, type ModeloProduto } from "./html-modelo";

export type SecaoHtml = { key: string; rotulo: string };

export const ROTULOS_SECAO: Record<string, string> = {
  intro: "Overview",
  beneficios: "Key Features",
  perfeito: "Perfect For",
  specs: "Specifications",
  passos: "Care & Use",
  materiais: "Materials & Colors",
  encomenda: "Made to Order",
};

/** Photo-only slot at the end of the page (not a text section). */
export const ROTULO_FOTO_FINAL = "Foto final (antes do rodapé)";

export type ConfigHtml = {
  title?: string;
  subtitle?: string;
  palette?: Paleta;
  includeCover?: boolean;
  /** Photo URL per section key, placed right above that section. */
  photos?: Record<string, string>;
};

export function lerConfigHtml(bruto: unknown): ConfigHtml {
  if (!bruto || typeof bruto !== "object") return {};
  const o = bruto as Record<string, unknown>;
  const fotos = o.photos && typeof o.photos === "object" ? Object.fromEntries(Object.entries(o.photos as Record<string, unknown>).filter(([, v]) => typeof v === "string" && v)) : undefined;
  return {
    title: typeof o.title === "string" ? o.title : undefined,
    subtitle: typeof o.subtitle === "string" ? o.subtitle : undefined,
    palette: (o.palette as Paleta | undefined) ?? undefined,
    includeCover: typeof o.includeCover === "boolean" ? o.includeCover : undefined,
    photos: fotos as Record<string, string> | undefined,
  };
}

export type EntradaHtml = {
  nome: string;
  nomeComercial?: string;
  categoria?: string;
  descricao: string;
  /** Highlights of the product (one per line in the form). */
  destaques: string[];
  tamanho?: string;
  larguraMm?: number | null;
  profundidadeMm?: number | null;
  alturaMm?: number | null;
  pesoG?: number | null;
  material?: string;
  acabamento?: string;
  cores?: string[];
  tempoMin?: number | null;
  diasProducao?: number | null;
  feitoSobEncomenda?: boolean;
  /** From the "Especificações" tab. */
  cuidados?: string;
  perfeitoPara?: string[];
  selos?: string[];
  diferenciais?: string[];
  tipoPeca?: string;
  licenca?: string;
  fotoCapa?: string;
  config?: ConfigHtml;
  /** Brand bits (so the lib stays pure). */
  logoUrl?: string;
  local?: string;
  loja?: string;
};

export type ResultadoHtml = { html: string; notas: string[]; secoes: SecaoHtml[] };

const FONTE = "font-family:Arial,Helvetica,sans-serif;";
const LINHA = "#e6e6e6";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escAttr = (s: string) => esc(s).replace(/"/g, "&quot;");

const mmParaIn = (mm: number) => Math.round((mm / 25.4) * 10) / 10;
const gParaOz = (g: number) => Math.round((g / 28.3495) * 10) / 10;

/** "120 mm (4.7 in)" */
export const medidaDupla = (mm: number | null | undefined) => (mm == null || !(mm > 0) ? "" : `${Math.round(mm * 10) / 10} mm (${mmParaIn(mm)} in)`);
/** "90 g (3.2 oz)" */
export const pesoDuplo = (g: number | null | undefined) => (g == null || !(g > 0) ? "" : `${Math.round(g)} g (${gParaOz(g)} oz)`);

const horas = (min: number) => (min < 60 ? `${Math.round(min)} min` : `${Math.round((min / 60) * 10) / 10} h`);

type Fato = { valor: string; rotulo: string };

/** The model (sections) a listing gets: what the description says, completed by the product's own fields. */
export function modeloDoProduto(e: EntradaHtml): { modelo: ModeloProduto; notas: string[] } {
  const notas: string[] = [];
  const modelo = lerDescricao(e.descricao ?? "", { nome: e.nome });

  if (e.destaques.length > 0) modelo.beneficios = e.destaques.map((h) => separarLabel(h));
  else if (modelo.beneficios.length === 0) notas.push("Sem destaques: a seção Key Features não entrou no HTML.");
  if (modelo.intro.length === 0) notas.push("O produto não tem descrição: o HTML ficou sem o texto de abertura.");

  const perfeito = (e.perfeitoPara ?? []).filter(Boolean);
  if (perfeito.length > 0) modelo.perfeitoPara = perfeito;

  if (modelo.passos.length === 0) {
    const passos = itensDeLinhas(e.cuidados ?? "");
    if (passos.length > 0) modelo.passos = [{ titulo: "", passos, dica: "", comoParagrafo: false }];
    else notas.push("Sem “Cuidados com a peça” (aba Especificações): o HTML ficou sem a seção Care & Use.");
  }

  const materiais = [e.material, e.acabamento].filter((x): x is string => !!x && !!x.trim());
  if (modelo.materiais.length === 0 && (materiais.length || (e.cores ?? []).length)) {
    modelo.materiais = [...materiais, ...(e.cores ?? [])];
  }

  const specs: { label: string; valor: string }[] = [];
  const add = (label: string, valor: string) => valor && specs.push({ label, valor });
  add("Type", e.tipoPeca ?? "");
  add("Size", e.tamanho ?? "");
  const medidas = [medidaDupla(e.larguraMm), medidaDupla(e.profundidadeMm), medidaDupla(e.alturaMm)].filter(Boolean);
  if (medidas.length === 3) add("Dimensions (W &times; D &times; H)", medidas.join(" &times; "));
  else {
    add("Width", medidaDupla(e.larguraMm));
    add("Depth", medidaDupla(e.profundidadeMm));
    add("Height", medidaDupla(e.alturaMm));
  }
  add("Weight", pesoDuplo(e.pesoG));
  add("Material", e.material ?? "");
  add("Finish", e.acabamento ?? "");
  add("Colors", (e.cores ?? []).join(", "));
  if (e.tempoMin && e.tempoMin > 0) add("Print time", horas(e.tempoMin));
  if (e.feitoSobEncomenda !== false && e.diasProducao) add("Production time", `${Math.round(e.diasProducao)} business day${Math.round(e.diasProducao) === 1 ? "" : "s"}`);
  // Rows typed inside the description win over the derived ones.
  const jaTem = new Set(modelo.specs.map((r) => r.label.toLowerCase()));
  modelo.specs = [...modelo.specs, ...specs.filter((r) => !jaTem.has(r.label.toLowerCase())).map((r) => ({ label: r.label, valor: r.valor }))];

  if (!medidas.length) notas.push("Sem medidas: preencha largura, profundidade e altura na aba Produto (a IA não mede pela foto).");
  return { modelo, notas };
}

/** Builds the HTML. Returns it with the team notes and the section list (for the per-section photos). */
export function montarHtmlProduto(e: EntradaHtml): ResultadoHtml {
  const cfg = e.config ?? {};
  const P = cfg.palette ?? PALETA_PADRAO;
  const D = P.dark, T = P.tint, A = P.accent;
  const { modelo, notas } = modeloDoProduto(e);
  const loja = e.loja ?? "Prophecy Studios";
  const secoes: SecaoHtml[] = [];
  let corpo = "";

  const foto = (key: string, alt: string) =>
    cfg.photos?.[key] ? `  <img src="${escAttr(cfg.photos[key])}" alt="${escAttr(alt)}" style="width:100%;display:block;">\n` : "";
  const h2 = (t: string) => `<h2 style="margin:0 0 10px;font-size:21px;color:${D};${FONTE}">${esc(t)}</h2>`;
  const bloco = (key: string, interno: string, fundo = "#ffffff") => {
    secoes.push({ key, rotulo: ROTULOS_SECAO[key] });
    corpo += foto(key, ROTULOS_SECAO[key]);
    corpo += `  <div style="padding:22px 18px;background:${fundo};">\n    ${h2(ROTULOS_SECAO[key])}\n    ${interno}\n  </div>\n\n`;
  };

  // ---- Overview
  if (modelo.intro.length > 0) {
    bloco("intro", modelo.intro.map((p) => `<p style="margin:0 0 10px;font-size:15px;">${esc(p)}</p>`).join("\n    "));
  }

  // ---- Key features (two columns of cards)
  if (modelo.beneficios.length > 0) {
    const cartao = (b: { label: string; texto: string }) =>
      `<td style="width:50%;padding:6px;vertical-align:top;"><div style="background:${T};border-top:4px solid ${A};border-radius:8px;padding:12px;">` +
      (b.label ? `<div style="font-weight:bold;color:${D};font-size:15px;margin-bottom:3px;">${esc(b.label)}</div>` : "") +
      `<div style="font-size:13.5px;">${esc(b.texto)}</div></div></td>`;
    let linhas = "";
    for (let i = 0; i < modelo.beneficios.length; i += 2) {
      linhas += `<tr>${cartao(modelo.beneficios[i])}${modelo.beneficios[i + 1] ? cartao(modelo.beneficios[i + 1]) : '<td style="width:50%;"></td>'}</tr>`;
    }
    bloco("beneficios", `<table style="width:100%;border-collapse:collapse;">${linhas}</table>`);
  }

  // ---- Perfect for
  if (modelo.perfeitoPara.length > 0) {
    let linhas = "";
    for (let i = 0; i < modelo.perfeitoPara.length; i += 2) {
      const celula = (t?: string) =>
        t ? `<td style="width:50%;padding:6px;vertical-align:top;"><div style="border:1px solid ${LINHA};border-radius:8px;padding:12px;font-size:14px;background:#ffffff;">${esc(t)}</div></td>` : '<td style="width:50%;"></td>';
      linhas += `<tr>${celula(modelo.perfeitoPara[i])}${celula(modelo.perfeitoPara[i + 1])}</tr>`;
    }
    bloco("perfeito", `<table style="width:100%;border-collapse:collapse;">${linhas}</table>`, T);
  }

  // ---- Care & use
  if (modelo.passos.length > 0) {
    const passo = (n: number, t: string) =>
      `<tr><td style="width:40px;padding:6px 0;vertical-align:top;"><div style="width:28px;height:28px;line-height:28px;border-radius:50%;background:${D};color:#ffffff;font-weight:bold;font-size:13px;text-align:center;">${n}</div></td><td style="padding:6px 0;font-size:14px;">${esc(t)}</td></tr>`;
    const dica = (t: string) => (t ? `<div style="margin-top:8px;font-size:12.5px;color:#555555;"><b>Tip:</b> ${esc(t)}</div>` : "");
    const grupos = modelo.passos;
    const cartao = (g: (typeof grupos)[number], largo: boolean) =>
      `<td style="${largo ? "" : "width:50%;"}padding:6px;vertical-align:top;"><div style="background:${T};border-radius:8px;padding:14px;">` +
      (g.titulo ? `<div style="font-weight:bold;color:${D};font-size:16px;margin-bottom:6px;">${esc(g.titulo)}</div>` : "") +
      (g.comoParagrafo
        ? `<div style="font-size:14px;">${esc(g.passos.join(" "))}</div>`
        : `<table style="width:100%;border-collapse:collapse;">${g.passos.map((s, i) => passo(i + 1, s)).join("")}</table>`) +
      dica(g.dica) +
      `</div></td>`;
    let interno: string;
    if (grupos.length === 1) interno = `<table style="width:100%;border-collapse:collapse;"><tr>${cartao(grupos[0], true)}</tr></table>`;
    else {
      let linhas = "";
      for (let i = 0; i < grupos.length; i += 2) {
        linhas += `<tr>${cartao(grupos[i], false)}${grupos[i + 1] ? cartao(grupos[i + 1], false) : '<td style="width:50%;"></td>'}</tr>`;
      }
      interno = `<table style="width:100%;border-collapse:collapse;">${linhas}</table>`;
    }
    bloco("passos", interno);
  }

  // ---- Materials & colors (chips)
  if (modelo.materiais.length > 0) {
    const chips = modelo.materiais
      .map((n) => `<span style="display:inline-block;background:#ffffff;border:1px solid ${LINHA};color:${D};border-radius:20px;padding:5px 12px;margin:3px;font-size:13px;">${esc(n)}</span>`)
      .join("");
    bloco("materiais", `<div>${chips}</div>`, T);
  }

  // ---- Specifications
  if (modelo.specs.length > 0) {
    const linhas = modelo.specs
      .map((r, i) => {
        const bd = i === modelo.specs.length - 1 ? "" : `border-bottom:1px solid ${LINHA};`;
        const valor = r.valor.includes("&times;") ? r.valor : esc(r.valor);
        const label = r.label.includes("&times;") ? r.label : esc(r.label);
        return r.label
          ? `<tr><td style="padding:9px 10px;font-weight:bold;color:${D};${bd}width:34%;vertical-align:top;">${label}</td><td style="padding:9px 10px;${bd}">${valor}</td></tr>`
          : `<tr><td colspan="2" style="padding:9px 10px;${bd}">${valor}</td></tr>`;
      })
      .join("");
    bloco("specs", `<table style="width:100%;border-collapse:collapse;font-size:14px;">${linhas}</table>`);
  }

  // ---- Made to order + badges
  if (e.feitoSobEncomenda !== false || (e.selos ?? []).length > 0 || (e.diferenciais ?? []).length > 0) {
    const selos = (e.selos ?? [])
      .map((s) => `<span style="display:inline-block;background:${A};color:${D};border-radius:20px;padding:5px 12px;margin:3px;font-size:12.5px;font-weight:bold;">${esc(s)}</span>`)
      .join("");
    const dias = e.diasProducao ? Math.round(e.diasProducao) : null;
    const texto =
      e.feitoSobEncomenda !== false
        ? `<p style="margin:0 0 10px;font-size:15px;">Every piece is printed to order in our studio in ${esc(e.local ?? "Kissimmee, FL")}${dias ? `, usually within ${dias} business day${dias === 1 ? "" : "s"}` : ""}. Layer lines are part of the look of a 3D printed piece, and small variations make each one unique.</p>`
        : "";
    const difs = (e.diferenciais ?? []).length
      ? `<table style="width:100%;border-collapse:collapse;font-size:14px;margin-top:6px;">${(e.diferenciais ?? [])
          .map((d) => `<tr><td style="width:24px;padding:4px 0;color:${D};font-weight:bold;">&#10003;</td><td style="padding:4px 0;">${esc(d)}</td></tr>`)
          .join("")}</table>`
      : "";
    if (texto || selos || difs) bloco("encomenda", `${texto}${selos ? `<div>${selos}</div>` : ""}${difs}`, T);
  }

  // ---- Frame: brand bar, hero, facts, footer
  const logo = e.logoUrl
    ? `<img src="${escAttr(e.logoUrl)}" alt="${escAttr(loja)}" style="height:26px;display:block;">`
    : `<b style="font-size:14px;color:#333333;">${esc(loja)}</b>`;
  const rodapeLogo = e.logoUrl
    ? `<span style="display:inline-block;background:#ffffff;border-radius:6px;padding:6px 10px;"><img src="${escAttr(e.logoUrl)}" alt="${escAttr(loja)}" style="height:20px;display:block;"></span>`
    : `<b style="color:#ffffff;font-size:14px;">${esc(loja)}</b>`;

  const etiqueta = [loja, e.categoria].filter(Boolean).map((x) => esc(String(x))).join(" &bull; ");
  const temCapa = cfg.includeCover !== false && !!e.fotoCapa;
  const titulo = cfg.title?.trim() || e.nomeComercial?.trim() || e.nome;
  const subtitulo = cfg.subtitle ?? (modelo.tagline || e.tipoPeca || "");
  const textoHero =
    `<div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:${T};">${etiqueta}</div>` +
    `<h1 style="margin:6px 0 8px;font-size:${temCapa ? 26 : 30}px;line-height:1.15;color:#ffffff;${FONTE}">${esc(titulo)}</h1>` +
    (subtitulo ? `<div style="font-size:14px;color:${T};">${esc(subtitulo)}</div>` : "");
  const hero = temCapa
    ? `<td style="width:40%;padding:18px;vertical-align:middle;"><img src="${escAttr(e.fotoCapa!)}" alt="${escAttr(titulo)}" style="width:100%;display:block;border-radius:10px;background:#ffffff;"></td><td style="padding:18px 18px 18px 4px;vertical-align:middle;">${textoHero}</td>`
    : `<td style="padding:28px 20px;text-align:center;">${textoHero}</td>`;

  const fatos: Fato[] = [];
  if (e.tamanho?.trim()) fatos.push({ valor: e.tamanho.trim(), rotulo: "Size" });
  if (e.alturaMm && e.alturaMm > 0) fatos.push({ valor: `${mmParaIn(e.alturaMm)} in`, rotulo: "Height" });
  if (e.material?.trim()) fatos.push({ valor: e.material.trim(), rotulo: "Material" });
  if (e.feitoSobEncomenda !== false && e.diasProducao) fatos.push({ valor: `${Math.round(e.diasProducao)} days`, rotulo: "Made to order" });
  let barraFatos = "";
  if (fatos.length >= 2) {
    const w = Math.floor(100 / fatos.length);
    barraFatos =
      `  <table style="width:100%;border-collapse:collapse;background:${T};border-bottom:1px solid ${LINHA};"><tr>` +
      fatos
        .map(
          (f, i) =>
            `<td style="width:${w}%;padding:14px 6px;text-align:center;${i === fatos.length - 1 ? "" : `border-right:1px solid ${LINHA};`}"><div style="font-size:21px;font-weight:bold;color:${D};">${esc(f.valor)}</div><div style="font-size:11px;letter-spacing:1px;text-transform:uppercase;color:#6b6b6b;">${esc(f.rotulo)}</div></td>`
        )
        .join("") +
      `</tr></table>\n`;
  }

  // ---- Closing photo, right above the footer
  secoes.push({ key: "final", rotulo: ROTULO_FOTO_FINAL });
  corpo += foto("final", titulo);

  const fecho = modelo.fecho || "Thank you for supporting a small print studio.";
  const html =
    `<div style="max-width:700px;margin:0 auto;${FONTE}color:#2b2b2b;line-height:1.5;">\n` +
    `  <table style="width:100%;border-collapse:collapse;"><tr><td style="padding:10px 14px;">${logo}</td><td style="padding:10px 14px;text-align:right;font-size:12px;color:#777777;">${esc(e.local ?? "Kissimmee, FL")} &bull; USA</td></tr></table>\n` +
    `  <table style="width:100%;border-collapse:collapse;background:${D};"><tr>${hero}</tr></table>\n` +
    barraFatos +
    `\n${corpo}` +
    `  <table style="width:100%;border-collapse:collapse;background:${D};"><tr><td style="padding:16px;">${rodapeLogo}</td><td style="padding:16px;text-align:right;font-size:12px;color:${T};">${esc(fecho)}</td></tr></table>\n` +
    `</div>`;

  if (e.licenca && /\bNC\b|non-?commercial|não comercial/i.test(e.licenca)) notas.push("A licença do modelo é não comercial: não publique este anúncio.");
  return { html, notas, secoes };
}
