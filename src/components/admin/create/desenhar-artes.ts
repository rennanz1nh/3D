"use client";

import { ajustarTexto, AMARELO, corCss, cotas, encaixar, FORMATOS, grade, PRETO, textoCota, textoPreco, type Retangulo, type TipoArte } from "@/lib/create/artes";
import { mmParaPol } from "@/lib/create/campos";
import { altura, carregarImagem, largura, novoCanvas, type Desenhavel } from "./imagens";

/* Templates de canvas das artes (sem API nenhuma). A conta de layout fica em src/lib/create/artes.ts.

   As 7 do anúncio são para o MARKETPLACE, não para a nossa marca:
   • 1 (capa): só a peça, fundo transparente quando o recorte funciona e branco quando não,
     sem texto e sem logo — é a regra da imagem principal da Amazon e do Walmart.
   • 2 a 7: fundo claro, texto preto, amarelo só como destaque e a marca apenas como o símbolo
     pequeno no canto inferior direito.
   As extras (oferta, post, story) seguem preto + #FFC400, com a marca grande: são nossas. */

export type TextosArte = {
  nome: string;
  slogan: string;
  presente: string;
  preco: number | null;
  precoPromo: number | null;
  cores: string[];
  diasProducao: number;
  larguraMm: number | null;
  profundidadeMm: number | null;
  alturaMm: number | null;
  material: string;
  /** "controller holder", "planter"… escrito nas Especificações; entra nos títulos das artes. */
  tipoPeca: string;
  /** Formas de uso em inglês, uma por painel da arte de casos de uso. */
  usos: string[];
  /** Destaques do produto: as chamadas numeradas da arte de detalhes. */
  destaques: string[];
  /** Selos verdadeiros (Made in USA, Made to Order…). */
  selos: string[];
  /** "@prophecystudio" or a site, shown on the Instagram arts. */
  handle: string;
};

export type FotoArte = { img: Desenhavel; recortada: boolean };

const CLARO = "#F7F5F1";
const BRANCO = "#FFFFFF";
const SUAVE = "rgba(10,10,10,0.55)";
const marcas = new Map<string, Promise<HTMLImageElement | null>>();
function marca(nome: string) {
  if (!marcas.has(nome)) marcas.set(nome, carregarImagem(`/marca/${nome}`).catch(() => null));
  return marcas.get(nome)!;
}

let familia = "";
async function fonte() {
  if (!familia) {
    const v = getComputedStyle(document.documentElement).getPropertyValue("--font-display").trim();
    familia = v ? `${v}, Arial, Helvetica, sans-serif` : "Arial, Helvetica, sans-serif";
    try {
      await Promise.all([document.fonts.load(`800 40px ${familia}`), document.fonts.load(`600 40px ${familia}`)]);
    } catch {
      // system font then
    }
  }
  return familia;
}

type Ctx = CanvasRenderingContext2D;

function retanguloArredondado(ctx: Ctx, r: Retangulo, raio: number) {
  ctx.beginPath();
  ctx.roundRect(r.x, r.y, r.w, r.h, raio);
}

/** Text block fitted into `max` width and `linhas` lines; returns the height used. */
function texto(ctx: Ctx, t: string, x: number, y: number, o: { max: number; linhas: number; tamanho: number; minimo?: number; peso?: number; cor: string; alinhar?: CanvasTextAlign; maiusculas?: boolean; entrelinha?: number }) {
  if (!t.trim()) return 0;
  const s = o.maiusculas ? t.toUpperCase() : t;
  const peso = o.peso ?? 800;
  const medir = (str: string, tam: number) => {
    ctx.font = `${peso} ${tam}px ${familia}`;
    return ctx.measureText(str).width;
  };
  const { tamanho, linhas } = ajustarTexto(s, o.max, o.linhas, o.tamanho, o.minimo ?? Math.round(o.tamanho * 0.45), medir);
  ctx.font = `${peso} ${tamanho}px ${familia}`;
  ctx.fillStyle = o.cor;
  ctx.textAlign = o.alinhar ?? "left";
  ctx.textBaseline = "top";
  const lh = tamanho * (o.entrelinha ?? 1.12);
  linhas.forEach((l, i) => ctx.fillText(l, x, y + i * lh));
  return linhas.length * lh;
}

function pilula(ctx: Ctx, t: string, cx: number, cy: number, tam: number, fundo: string, cor: string, peso = 800) {
  ctx.font = `${peso} ${tam}px ${familia}`;
  const w = ctx.measureText(t).width + tam * 1.4;
  const h = tam * 1.9;
  ctx.fillStyle = fundo;
  retanguloArredondado(ctx, { x: cx - w / 2, y: cy - h / 2, w, h }, h / 2);
  ctx.fill();
  ctx.fillStyle = cor;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(t, cx, cy + tam * 0.05);
  return { w, h };
}

/** Draws the product photo in a box: cut-outs float with a shadow; photos get rounded corners and a frame. */
function desenharFoto(ctx: Ctx, f: FotoArte, caixa: Retangulo, o: { moldura?: string; raio?: number; sombra?: boolean } = {}): Retangulo {
  if (f.recortada) {
    const r = encaixar(largura(f.img), altura(f.img), caixa, "contain");
    ctx.save();
    if (o.sombra !== false) {
      ctx.shadowColor = "rgba(0,0,0,0.35)";
      ctx.shadowBlur = caixa.w * 0.04;
      ctx.shadowOffsetY = caixa.w * 0.02;
    }
    ctx.drawImage(f.img, r.x, r.y, r.w, r.h);
    ctx.restore();
    return r;
  }
  const r = encaixar(largura(f.img), altura(f.img), caixa, "contain");
  const raio = o.raio ?? r.w * 0.04;
  ctx.save();
  if (o.sombra !== false) {
    ctx.shadowColor = "rgba(0,0,0,0.3)";
    ctx.shadowBlur = r.w * 0.04;
    ctx.shadowOffsetY = r.w * 0.015;
  }
  retanguloArredondado(ctx, r, raio);
  ctx.fillStyle = "#fff";
  ctx.fill();
  ctx.restore();
  ctx.save();
  retanguloArredondado(ctx, r, raio);
  ctx.clip();
  ctx.drawImage(f.img, r.x, r.y, r.w, r.h);
  ctx.restore();
  if (o.moldura) {
    ctx.lineWidth = Math.max(4, r.w * 0.012);
    ctx.strokeStyle = o.moldura;
    retanguloArredondado(ctx, r, raio);
    ctx.stroke();
  }
  return r;
}

function brilho(ctx: Ctx, cx: number, cy: number, raio: number, cor: string) {
  const g = ctx.createRadialGradient(cx, cy, raio * 0.1, cx, cy, raio);
  g.addColorStop(0, cor);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(cx - raio, cy - raio, raio * 2, raio * 2);
}

async function logo(ctx: Ctx, nome: string, x: number, y: number, w: number, alinhar: "left" | "center" | "right" = "left") {
  const img = await marca(nome);
  if (!img) return 0;
  const h = (w * img.naturalHeight) / img.naturalWidth;
  const lx = alinhar === "center" ? x - w / 2 : alinhar === "right" ? x - w : x;
  ctx.drawImage(img, lx, y, w, h);
  return h;
}

/** A marca das artes do anúncio: só o símbolo, pequeno, no canto inferior direito. */
async function marcaCanto(ctx: Ctx, W: number, H: number, claro = false) {
  const w = W * 0.055;
  const img = await marca(claro ? "cheetah-branco-512.png" : "cheetah-preto-512.png");
  if (!img) return;
  const h = (w * img.naturalHeight) / img.naturalWidth;
  ctx.save();
  ctx.globalAlpha = claro ? 0.95 : 0.8;
  ctx.drawImage(img, W - w - W * 0.035, H - h - W * 0.035, w, h);
  ctx.restore();
}

/** Fundo claro das artes do anúncio, com um leve degradê para a peça não ficar “colada”. */
function fundoClaro(ctx: Ctx, W: number, H: number) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, BRANCO);
  g.addColorStop(1, CLARO);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

/** Título da arte: texto preto e um traço amarelo embaixo. Devolve o y onde o conteúdo começa. */
function tituloTopo(ctx: Ctx, W: number, H: number, titulo: string, sub = "", largura = 0.88) {
  const y = H * 0.055;
  const usado = texto(ctx, titulo, W * 0.06, y, { max: W * largura, linhas: 2, tamanho: W * 0.05, cor: PRETO, maiusculas: true });
  ctx.fillStyle = AMARELO;
  ctx.fillRect(W * 0.06, y + usado + H * 0.012, W * 0.1, Math.max(5, H * 0.008));
  let fim = y + usado + H * 0.034;
  if (sub.trim()) fim += texto(ctx, sub, W * 0.06, fim, { max: W * 0.88, linhas: 2, tamanho: W * 0.027, peso: 600, cor: SUAVE }) + H * 0.012;
  return fim;
}

const sloganOu = (t: TextosArte) => t.slogan.trim() || "3D printed · made to order";
const presenteOu = (t: TextosArte) => t.presente.trim() || `The perfect gift${t.nome ? ` · ${t.nome}` : ""}`;
const tamanhoCurto = (t: TextosArte) => textoCota(t.alturaMm) || textoCota(t.larguraMm) || "";
const usoOu = (t: TextosArte, i: number, padrao: string) => (t.usos[i] ?? "").trim() || padrao;

/* ---- 1. Principal: só a peça ----------------------------------------------------------------
   Sem texto, sem logo e sem moldura: a imagem 1 do anúncio é só o produto. Quando o recorte do
   fundo funcionou, o canvas fica transparente (o arquivo sai em PNG) e o marketplace mostra
   branco; quando não funcionou, pintamos branco puro atrás da foto. */
async function capa(ctx: Ctx, W: number, H: number, f: FotoArte) {
  if (!f.recortada) {
    ctx.fillStyle = BRANCO;
    ctx.fillRect(0, 0, W, H);
  }
  desenharFoto(ctx, f, { x: W * 0.08, y: H * 0.08, w: W * 0.84, h: H * 0.84 }, { sombra: false, raio: 0 });
}

/* ---- 2. Em uso ------------------------------------------------------------------------------ */
async function uso(ctx: Ctx, W: number, H: number, f: FotoArte, t: TextosArte) {
  fundoClaro(ctx, W, H);
  const tam = tamanhoCurto(t);
  const y = tituloTopo(ctx, W, H, t.nome || t.tipoPeca || "In use", usoOu(t, 0, sloganOu(t)), tam ? 0.6 : 0.88);
  const caixa = { x: W * 0.08, y, w: W * 0.84, h: H * 0.86 - y };
  desenharFoto(ctx, f, caixa, { sombra: f.recortada });
  if (tam) pilula(ctx, tam, W * 0.79, H * 0.085, W * 0.026, PRETO, BRANCO);
  ctx.fillStyle = PRETO;
  ctx.fillRect(0, H * 0.88, W, H * 0.12);
  texto(ctx, usoOu(t, 1, usoOu(t, 0, "Made to order, printed just for you")), W * 0.06, H * 0.915, {
    max: W * 0.78,
    linhas: 1,
    tamanho: W * 0.032,
    peso: 700,
    cor: BRANCO,
  });
  await marcaCanto(ctx, W, H, true);
}

/* ---- 3. Casos de uso: um painel por forma de usar ------------------------------------------- */
function painelFoto(ctx: Ctx, f: FotoArte, caixa: Retangulo, variacao: number) {
  const raio = caixa.w * 0.05;
  ctx.save();
  retanguloArredondado(ctx, caixa, raio);
  ctx.fillStyle = BRANCO;
  ctx.fill();
  retanguloArredondado(ctx, caixa, raio);
  ctx.clip();
  if (f.recortada) {
    const zoom = [0.82, 0.95, 0.72, 0.88][variacao % 4];
    const r = encaixar(largura(f.img), altura(f.img), caixa, "contain");
    const dx = [0, caixa.w * 0.06, -caixa.w * 0.05, 0][variacao % 4];
    ctx.drawImage(f.img, r.x + (r.w * (1 - zoom)) / 2 + dx, r.y + (r.h * (1 - zoom)) / 2, r.w * zoom, r.h * zoom);
  } else {
    // Foto com fundo: corte "cover" com um zoom diferente por painel, para não ficarem iguais.
    const zoom = [1, 1.25, 1.15, 1.35][variacao % 4];
    const r = encaixar(largura(f.img), altura(f.img), caixa, "cover");
    ctx.drawImage(f.img, r.x - (r.w * (zoom - 1)) / 2, r.y - (r.h * (zoom - 1)) / 2, r.w * zoom, r.h * zoom);
  }
  ctx.restore();
  ctx.lineWidth = Math.max(3, caixa.w * 0.008);
  ctx.strokeStyle = "rgba(10,10,10,0.1)";
  retanguloArredondado(ctx, caixa, raio);
  ctx.stroke();
}

async function casos(ctx: Ctx, W: number, H: number, f: FotoArte, t: TextosArte) {
  fundoClaro(ctx, W, H);
  const lista = (t.usos.length ? t.usos : ["Everyday use", "On a desk", "On a shelf", "Gift ready"]).slice(0, 4);
  const y = tituloTopo(ctx, W, H, lista.length > 1 ? `${lista.length} ways to use it` : "How you use it", t.nome);
  const paineis = grade({ x: W * 0.06, y, w: W * 0.88, h: H * 0.88 - y }, lista.length, W * 0.025);
  paineis.forEach((p, i) => {
    painelFoto(ctx, f, p, i);
    // Legenda do painel: faixa escura embaixo, dentro do próprio painel.
    const faixa = { x: p.x, y: p.y + p.h * 0.7, w: p.w, h: p.h * 0.3 };
    ctx.save();
    retanguloArredondado(ctx, p, p.w * 0.05);
    ctx.clip();
    ctx.fillStyle = "rgba(10,10,10,0.82)";
    ctx.fillRect(faixa.x, faixa.y, faixa.w, faixa.h);
    ctx.restore();
    texto(ctx, lista[i], p.x + p.w * 0.06, faixa.y + p.h * 0.055, { max: p.w * 0.88, linhas: 2, tamanho: p.h * 0.085, minimo: p.h * 0.05, peso: 700, cor: BRANCO, entrelinha: 1.1 });
    const r = p.w * 0.055;
    ctx.beginPath();
    ctx.arc(p.x + r * 1.8, p.y + r * 1.8, r, 0, Math.PI * 2);
    ctx.fillStyle = AMARELO;
    ctx.fill();
    ctx.fillStyle = PRETO;
    ctx.font = `800 ${r * 1.2}px ${familia}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(i + 1), p.x + r * 1.8, p.y + r * 1.85);
  });
  await marcaCanto(ctx, W, H);
}

/* ---- 4. Medidas ----------------------------------------------------------------------------- */
function linhaCota(ctx: Ctx, x1: number, y1: number, x2: number, y2: number, esp: number, cor: string) {
  ctx.strokeStyle = cor;
  ctx.fillStyle = cor;
  ctx.lineWidth = esp;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const seta = esp * 5;
  for (const [x, y, a] of [[x1, y1, ang + Math.PI], [x2, y2, ang]] as const) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - seta * Math.cos(a - 0.45), y - seta * Math.sin(a - 0.45));
    ctx.lineTo(x - seta * Math.cos(a + 0.45), y - seta * Math.sin(a + 0.45));
    ctx.closePath();
    ctx.fill();
    // end ticks
    const p = a + Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(p) * seta, y + Math.sin(p) * seta);
    ctx.lineTo(x - Math.cos(p) * seta, y - Math.sin(p) * seta);
    ctx.stroke();
  }
}

async function medidas(ctx: Ctx, W: number, H: number, f: FotoArte, t: TextosArte) {
  fundoClaro(ctx, W, H);
  ctx.strokeStyle = "rgba(10,10,10,0.05)";
  ctx.lineWidth = 2;
  for (let i = 1; i < 20; i++) {
    ctx.beginPath();
    ctx.moveTo((W / 20) * i, H * 0.16);
    ctx.lineTo((W / 20) * i, H * 0.88);
    ctx.moveTo(0, H * 0.16 + ((H * 0.72) / 20) * i);
    ctx.lineTo(W, H * 0.16 + ((H * 0.72) / 20) * i);
    ctx.stroke();
  }
  tituloTopo(ctx, W, H, "Size & scale", t.nome);
  const caixa = { x: W * 0.14, y: H * 0.24, w: W * 0.6, h: H * 0.52 };
  const r = desenharFoto(ctx, f, caixa, { sombra: f.recortada });
  const folga = W * 0.045;
  const esp = Math.max(3, W * 0.004);
  ctx.font = `800 ${W * 0.03}px ${familia}`;
  for (const c of cotas(r, t, folga)) {
    linhaCota(ctx, c.x1, c.y1, c.x2, c.y2, esp, PRETO);
    if (c.vertical) {
      ctx.save();
      ctx.translate(c.tx + W * 0.015, c.ty);
      ctx.rotate(-Math.PI / 2);
      pilula(ctx, c.texto, 0, 0, W * 0.026, AMARELO, PRETO);
      ctx.restore();
    } else pilula(ctx, c.texto, c.tx, c.ty + W * 0.015, W * 0.026, AMARELO, PRETO);
  }
  const v = [t.larguraMm, t.profundidadeMm, t.alturaMm];
  const resumo = v.some((x) => x != null)
    ? `W × D × H  ${v.map((x) => (x == null ? "?" : Math.round(x * 10) / 10)).join(" × ")} mm  ·  ${v.map((x) => (x == null ? "?" : mmParaPol(x))).join(" × ")} in`
    : "Add the measurements in step 1";
  ctx.fillStyle = PRETO;
  ctx.fillRect(0, H * 0.88, W, H * 0.12);
  texto(ctx, resumo, W / 2, H * 0.905, { max: W * 0.9, linhas: 1, tamanho: W * 0.032, cor: BRANCO, alinhar: "center", peso: 700 });
  texto(ctx, "Approximate size · made to order, small variations are normal", W / 2, H * 0.95, { max: W * 0.9, linhas: 1, tamanho: W * 0.018, cor: "rgba(255,255,255,0.7)", alinhar: "center", peso: 500 });
  await marcaCanto(ctx, W, H, true);
}

/* ---- 5. Detalhes: a foto e as chamadas numeradas -------------------------------------------- */
async function detalhes(ctx: Ctx, W: number, H: number, f: FotoArte, t: TextosArte) {
  fundoClaro(ctx, W, H);
  const y = tituloTopo(ctx, W, H, "Details that matter", t.nome);
  desenharFoto(ctx, f, { x: W * 0.05, y, w: W * 0.48, h: H * 0.86 - y }, { sombra: f.recortada });
  const itens = (t.destaques.length ? t.destaques : ["Reinforced walls", "Smooth printed finish", "Made to order in your color"]).slice(0, 4);
  const x = W * 0.58;
  const alturaItem = (H * 0.84 - y) / itens.length;
  itens.forEach((item, i) => {
    const cy = y + alturaItem * i;
    const r = W * 0.028;
    ctx.beginPath();
    ctx.arc(x + r, cy + r, r, 0, Math.PI * 2);
    ctx.fillStyle = AMARELO;
    ctx.fill();
    ctx.fillStyle = PRETO;
    ctx.font = `800 ${r * 1.1}px ${familia}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(i + 1), x + r, cy + r * 1.05);
    const [titulo, resto] = item.split(/\s+[–-]\s+/);
    const usado = texto(ctx, titulo, x + r * 2.8, cy + r * 0.2, { max: W * 0.33, linhas: 2, tamanho: W * 0.034, cor: PRETO });
    if (resto) texto(ctx, resto, x + r * 2.8, cy + r * 0.2 + usado + H * 0.008, { max: W * 0.33, linhas: 3, tamanho: W * 0.023, peso: 600, cor: SUAVE, entrelinha: 1.25 });
  });
  await marcaCanto(ctx, W, H);
}

/* ---- 6. Cores e material -------------------------------------------------------------------- */
async function cores(ctx: Ctx, W: number, H: number, f: FotoArte, t: TextosArte) {
  fundoClaro(ctx, W, H);
  const y = tituloTopo(ctx, W, H, t.cores.length ? "Pick your color" : "Colors & material", t.nome);
  desenharFoto(ctx, f, { x: W * 0.05, y, w: W * 0.46, h: H * 0.84 - y }, { sombra: f.recortada });
  const x = W * 0.56;
  let cy = y;
  const lista = (t.cores.length ? t.cores : ["#FFC400", "#111111", "#F5F5F5", "#D7263D", "#1E5AA8", "#2E8B57"]).slice(0, 8);
  const raio = W * 0.034;
  lista.forEach((c, i) => {
    const px = x + raio + (i % 4) * raio * 2.5;
    const py = cy + raio + Math.floor(i / 4) * raio * 2.5;
    ctx.beginPath();
    ctx.arc(px, py, raio, 0, Math.PI * 2);
    ctx.fillStyle = corCss(c);
    ctx.fill();
    ctx.lineWidth = Math.max(3, W * 0.003);
    ctx.strokeStyle = "rgba(10,10,10,0.15)";
    ctx.stroke();
  });
  cy += Math.ceil(lista.length / 4) * raio * 2.5 + H * 0.015;
  if (t.cores.length) cy += texto(ctx, t.cores.slice(0, 6).join(" · "), x, cy, { max: W * 0.38, linhas: 3, tamanho: W * 0.024, peso: 600, cor: PRETO, entrelinha: 1.3 }) + H * 0.02;
  cy += texto(ctx, t.material ? `${t.material}${t.cores.length ? " · custom colors on request" : ""}` : "Custom colors on request", x, cy, { max: W * 0.38, linhas: 2, tamanho: W * 0.026, cor: PRETO }) + H * 0.015;
  texto(ctx, `Made to order · printed in Florida and shipped in ${t.diasProducao || 3} business days.`, x, cy, {
    max: W * 0.38,
    linhas: 4,
    tamanho: W * 0.024,
    peso: 600,
    cor: SUAVE,
    entrelinha: 1.3,
  });
  await marcaCanto(ctx, W, H);
}

/* ---- 7. O que você recebe ------------------------------------------------------------------- */
async function presente(ctx: Ctx, W: number, H: number, f: FotoArte, t: TextosArte) {
  fundoClaro(ctx, W, H);
  const y = tituloTopo(ctx, W, H, "What you get", presenteOu(t));
  desenharFoto(ctx, f, { x: W * 0.06, y, w: W * 0.42, h: H * 0.82 - y }, { sombra: f.recortada });
  const x = W * 0.54;
  let cy = y;
  const itens = [
    t.nome ? `1 × ${t.nome}` : "1 × 3D printed piece",
    t.cores.length ? `Your color choice: ${t.cores.slice(0, 3).join(", ")}` : "Your color choice",
    t.material ? `Printed in ${t.material}${t.alturaMm ? ` · ${textoCota(t.alturaMm)} tall` : ""}` : "Printed just for you",
    `Made to order · ships in ${t.diasProducao || 3} business days`,
  ];
  for (const item of itens) {
    const r = W * 0.016;
    ctx.beginPath();
    ctx.arc(x + r, cy + r * 1.4, r, 0, Math.PI * 2);
    ctx.fillStyle = AMARELO;
    ctx.fill();
    cy += texto(ctx, item, x + r * 3, cy, { max: W * 0.38, linhas: 2, tamanho: W * 0.028, peso: 700, cor: PRETO, entrelinha: 1.25 }) + H * 0.022;
  }
  const selos = t.selos.filter(Boolean).slice(0, 3);
  if (selos.length) {
    cy += H * 0.01;
    let sx = x;
    ctx.font = `800 ${W * 0.022}px ${familia}`;
    for (const s of selos) {
      const w = ctx.measureText(s.toUpperCase()).width + W * 0.034;
      if (sx + w > W * 0.95) {
        sx = x;
        cy += W * 0.055;
      }
      pilula(ctx, s.toUpperCase(), sx + w / 2, cy + W * 0.021, W * 0.022, PRETO, AMARELO);
      ctx.font = `800 ${W * 0.022}px ${familia}`;
      sx += w + W * 0.012;
    }
  }
  ctx.fillStyle = PRETO;
  ctx.fillRect(0, H * 0.9, W, H * 0.1);
  texto(ctx, "Birthdays · Holidays · Just because", W * 0.06, H * 0.925, { max: W * 0.7, linhas: 1, tamanho: W * 0.03, peso: 700, cor: BRANCO });
  await marcaCanto(ctx, W, H, true);
}

/* ---- Extras: nossa loja e redes (marca grande, preto + amarelo) ----------------------------- */
async function oferta(ctx: Ctx, W: number, H: number, f: FotoArte, t: TextosArte) {
  ctx.fillStyle = PRETO;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = AMARELO;
  ctx.beginPath();
  ctx.moveTo(0, H * 0.7);
  ctx.lineTo(W, H * 0.55);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();
  await logo(ctx, "logo-texto-branco-800.png", W * 0.06, H * 0.05, W * 0.24);
  desenharFoto(ctx, f, { x: W * 0.06, y: H * 0.14, w: W * 0.56, h: H * 0.62 }, { moldura: AMARELO });
  const p = textoPreco(t.preco, t.precoPromo);
  const x = W * 0.66;
  if (p.desconto) {
    ctx.save();
    ctx.translate(W * 0.83, H * 0.2);
    ctx.rotate(-0.18);
    ctx.beginPath();
    ctx.arc(0, 0, W * 0.11, 0, Math.PI * 2);
    ctx.fillStyle = AMARELO;
    ctx.fill();
    ctx.fillStyle = PRETO;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `800 ${W * 0.05}px ${familia}`;
    ctx.fillText(p.desconto.replace(" OFF", ""), 0, -W * 0.02);
    ctx.font = `800 ${W * 0.03}px ${familia}`;
    ctx.fillText("OFF", 0, W * 0.035);
    ctx.restore();
  }
  let y = H * 0.38;
  if (p.riscado) {
    ctx.font = `700 ${W * 0.045}px ${familia}`;
    ctx.fillStyle = "rgba(255,255,255,0.6)";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(p.riscado, x, y);
    const w = ctx.measureText(p.riscado).width;
    ctx.fillRect(x, y + W * 0.024, w, Math.max(3, W * 0.004));
    y += W * 0.065;
  }
  y += texto(ctx, p.principal || "SHOP NOW", x, y, { max: W * 0.3, linhas: 1, tamanho: W * 0.09, cor: AMARELO });
  texto(ctx, p.desconto ? "LIMITED TIME" : "Made to order", x, y + H * 0.01, { max: W * 0.3, linhas: 1, tamanho: W * 0.028, peso: 700, cor: BRANCO });
  texto(ctx, t.nome, W * 0.06, H * 0.82, { max: W * 0.88, linhas: 2, tamanho: W * 0.05, cor: PRETO, maiusculas: true });
}

async function instagram(ctx: Ctx, W: number, H: number, f: FotoArte, t: TextosArte) {
  ctx.fillStyle = AMARELO;
  ctx.fillRect(0, 0, W, H);
  brilho(ctx, W / 2, H * 0.4, W * 0.45, "rgba(255,255,255,0.6)");
  desenharFoto(ctx, f, { x: W * 0.1, y: H * 0.06, w: W * 0.8, h: H * 0.64 }, { moldura: PRETO });
  ctx.fillStyle = PRETO;
  ctx.fillRect(0, H * 0.76, W, H * 0.24);
  const usado = texto(ctx, t.nome || "New drop", W * 0.06, H * 0.79, { max: W * 0.66, linhas: 2, tamanho: W * 0.055, cor: BRANCO, maiusculas: true });
  texto(ctx, t.handle ? `Link in bio · ${t.handle}` : "Link in bio", W * 0.06, H * 0.79 + usado + H * 0.01, { max: W * 0.66, linhas: 1, tamanho: W * 0.032, peso: 700, cor: AMARELO });
  await logo(ctx, "cheetah-branco-512.png", W * 0.95, H * 0.8, W * 0.14, "right");
}

async function story(ctx: Ctx, W: number, H: number, f: FotoArte, t: TextosArte) {
  ctx.fillStyle = PRETO;
  ctx.fillRect(0, 0, W, H);
  brilho(ctx, W / 2, H * 0.45, W * 0.75, "rgba(255,196,0,0.55)");
  await logo(ctx, "logo-texto-branco-800.png", W / 2, H * 0.08, W * 0.5, "center");
  desenharFoto(ctx, f, { x: W * 0.08, y: H * 0.17, w: W * 0.84, h: H * 0.5 }, { moldura: AMARELO });
  let y = H * 0.7;
  y += texto(ctx, t.nome || "New drop", W / 2, y, { max: W * 0.86, linhas: 2, tamanho: W * 0.085, cor: BRANCO, alinhar: "center", maiusculas: true });
  texto(ctx, sloganOu(t), W / 2, y + H * 0.01, { max: W * 0.84, linhas: 2, tamanho: W * 0.045, peso: 600, cor: AMARELO, alinhar: "center" });
  const p = textoPreco(t.preco, t.precoPromo);
  pilula(ctx, p.principal ? `${p.principal} · LINK IN BIO` : "SHOP · LINK IN BIO", W / 2, H * 0.86, W * 0.045, AMARELO, PRETO);
}

const DESENHOS: Record<TipoArte, (ctx: Ctx, W: number, H: number, f: FotoArte, t: TextosArte) => Promise<void>> = {
  capa,
  uso,
  casos,
  medidas,
  detalhes,
  cores,
  presente,
  oferta,
  instagram,
  story,
};

export const formatoDaArte = (tipo: TipoArte) => FORMATOS[tipo === "instagram" ? "ig" : tipo === "story" ? "story" : "listing"];

/** Renders one art at full size. */
export async function desenharArte(tipo: TipoArte, foto: FotoArte, t: TextosArte, escala = 1): Promise<HTMLCanvasElement> {
  await fonte();
  const fmt = formatoDaArte(tipo);
  const c = novoCanvas(fmt.w * escala, fmt.h * escala);
  const ctx = c.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  await DESENHOS[tipo](ctx, c.width, c.height, foto, t);
  return c;
}
