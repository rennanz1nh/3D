"use client";

import { ajustarTexto, AMARELO, corCss, cotas, encaixar, FORMATOS, PRETO, textoPreco, type Retangulo, type TipoArte } from "@/lib/create/artes";
import { mmParaPol } from "@/lib/create/campos";
import { altura, carregarImagem, largura, novoCanvas, type Desenhavel } from "./imagens";

/* Canvas templates of the 7 listing arts (no API needed). Layout maths in src/lib/create/artes.ts.
   Brand: black + #FFC400, cheetah logo and wordmarks from public/marca/. */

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
  /** "@prophecystudio" or a site, shown on the Instagram arts. */
  handle: string;
};

export type FotoArte = { img: Desenhavel; recortada: boolean };

const CLARO = "#F7F5F1";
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

const sloganOu = (t: TextosArte) => t.slogan.trim() || "3D printed · made to order";
const presenteOu = (t: TextosArte) => t.presente.trim() || `The perfect gift${t.nome ? ` · ${t.nome}` : ""}`;

async function capa(ctx: Ctx, W: number, H: number, f: FotoArte, t: TextosArte) {
  ctx.fillStyle = PRETO;
  ctx.fillRect(0, 0, W, H);
  brilho(ctx, W / 2, H * 0.44, W * 0.48, "rgba(255,196,0,0.55)");
  ctx.fillStyle = AMARELO;
  ctx.fillRect(0, H - H * 0.012, W, H * 0.012);
  await logo(ctx, "logo-texto-branco-800.png", W * 0.06, H * 0.05, W * 0.26);
  pilula(ctx, "MADE TO ORDER", W * 0.83, H * 0.075, W * 0.022, AMARELO, PRETO);
  desenharFoto(ctx, f, { x: W * 0.12, y: H * 0.13, w: W * 0.76, h: H * 0.6 }, { moldura: AMARELO });
  const usado = texto(ctx, t.nome || "Your product", W / 2, H * 0.77, { max: W * 0.86, linhas: 2, tamanho: W * 0.065, cor: "#FFFFFF", alinhar: "center", maiusculas: true });
  texto(ctx, sloganOu(t), W / 2, H * 0.77 + usado + H * 0.012, { max: W * 0.8, linhas: 1, tamanho: W * 0.034, peso: 600, cor: AMARELO, alinhar: "center" });
}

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
  ctx.fillStyle = CLARO;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(0,0,0,0.05)";
  ctx.lineWidth = 2;
  for (let i = 1; i < 20; i++) {
    ctx.beginPath();
    ctx.moveTo((W / 20) * i, H * 0.12);
    ctx.lineTo((W / 20) * i, H);
    ctx.moveTo(0, H * 0.12 + ((H * 0.88) / 20) * i);
    ctx.lineTo(W, H * 0.12 + ((H * 0.88) / 20) * i);
    ctx.stroke();
  }
  ctx.fillStyle = PRETO;
  ctx.fillRect(0, 0, W, H * 0.12);
  texto(ctx, "SIZE GUIDE", W * 0.06, H * 0.035, { max: W * 0.5, linhas: 1, tamanho: W * 0.05, cor: AMARELO });
  await logo(ctx, "cheetah-branco-512.png", W * 0.94, H * 0.015, W * 0.09, "right");
  const caixa = { x: W * 0.14, y: H * 0.2, w: W * 0.6, h: H * 0.56 };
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
  texto(ctx, resumo, W / 2, H * 0.905, { max: W * 0.9, linhas: 1, tamanho: W * 0.032, cor: "#FFFFFF", alinhar: "center", peso: 700 });
  texto(ctx, "Approximate size · handmade to order, small variations are normal", W / 2, H * 0.95, { max: W * 0.9, linhas: 1, tamanho: W * 0.018, cor: "rgba(255,255,255,0.7)", alinhar: "center", peso: 500 });
}

async function cores(ctx: Ctx, W: number, H: number, f: FotoArte, t: TextosArte) {
  ctx.fillStyle = PRETO;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = AMARELO;
  ctx.beginPath();
  ctx.moveTo(W * 0.58, 0);
  ctx.lineTo(W, 0);
  ctx.lineTo(W, H);
  ctx.lineTo(W * 0.42, H);
  ctx.closePath();
  ctx.globalAlpha = 0.12;
  ctx.fill();
  ctx.globalAlpha = 1;
  await logo(ctx, "logo-texto-branco-800.png", W * 0.06, H * 0.05, W * 0.24);
  desenharFoto(ctx, f, { x: W * 0.06, y: H * 0.15, w: W * 0.5, h: H * 0.58 }, { moldura: AMARELO });
  const x = W * 0.61;
  let y = H * 0.17;
  y += texto(ctx, "MADE TO ORDER", x, y, { max: W * 0.34, linhas: 2, tamanho: W * 0.06, cor: AMARELO });
  y += H * 0.02;
  y += texto(ctx, `Printed just for you in Florida and shipped in ${t.diasProducao || 3} business days.`, x, y, { max: W * 0.34, linhas: 4, tamanho: W * 0.028, peso: 600, cor: "#FFFFFF", entrelinha: 1.3 });
  y += H * 0.04;
  texto(ctx, t.cores.length ? "COLORS" : "PICK YOUR COLOR", x, y, { max: W * 0.34, linhas: 1, tamanho: W * 0.026, cor: "rgba(255,255,255,0.7)" });
  y += H * 0.05;
  const lista = (t.cores.length ? t.cores : ["#FFC400", "#111111", "#F5F5F5", "#D7263D", "#1E5AA8", "#2E8B57"]).slice(0, 8);
  const raio = W * 0.032;
  lista.forEach((c, i) => {
    const cx = x + raio + (i % 4) * raio * 2.6;
    const cy = y + raio + Math.floor(i / 4) * raio * 2.6;
    ctx.beginPath();
    ctx.arc(cx, cy, raio, 0, Math.PI * 2);
    ctx.fillStyle = corCss(c);
    ctx.fill();
    ctx.lineWidth = Math.max(3, W * 0.003);
    ctx.strokeStyle = "rgba(255,255,255,0.8)";
    ctx.stroke();
  });
  const linhasCores = Math.ceil(lista.length / 4);
  texto(ctx, t.material ? `${t.material} · custom colors on request` : "Custom colors on request", x, y + linhasCores * raio * 2.6 + H * 0.01, { max: W * 0.34, linhas: 2, tamanho: W * 0.022, peso: 600, cor: "rgba(255,255,255,0.75)" });
  texto(ctx, t.nome, W * 0.06, H * 0.8, { max: W * 0.88, linhas: 2, tamanho: W * 0.05, cor: "#FFFFFF", maiusculas: true });
}

async function presente(ctx: Ctx, W: number, H: number, f: FotoArte, t: TextosArte) {
  ctx.fillStyle = AMARELO;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.beginPath();
  ctx.arc(W / 2, H * 0.56, W * 0.34, 0, Math.PI * 2);
  ctx.fill();
  // ribbon
  ctx.fillStyle = PRETO;
  ctx.fillRect(W * 0.47, 0, W * 0.06, H * 0.08);
  pilula(ctx, "GIFT IDEA", W / 2, H * 0.1, W * 0.03, PRETO, AMARELO);
  texto(ctx, presenteOu(t), W / 2, H * 0.15, { max: W * 0.84, linhas: 2, tamanho: W * 0.06, cor: PRETO, alinhar: "center" });
  desenharFoto(ctx, f, { x: W * 0.2, y: H * 0.32, w: W * 0.6, h: H * 0.5 }, { moldura: PRETO });
  ctx.fillStyle = PRETO;
  ctx.fillRect(0, H * 0.88, W, H * 0.12);
  texto(ctx, "Birthdays · Holidays · Just because", W / 2, H * 0.915, { max: W * 0.9, linhas: 1, tamanho: W * 0.03, peso: 700, cor: "#FFFFFF", alinhar: "center" });
  await logo(ctx, "cheetah-preto-512.png", W * 0.95, H * 0.76, W * 0.09, "right");
}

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
  texto(ctx, p.desconto ? "LIMITED TIME" : "Made to order", x, y + H * 0.01, { max: W * 0.3, linhas: 1, tamanho: W * 0.028, peso: 700, cor: "#FFFFFF" });
  texto(ctx, t.nome, W * 0.06, H * 0.82, { max: W * 0.88, linhas: 2, tamanho: W * 0.05, cor: PRETO, maiusculas: true });
}

async function instagram(ctx: Ctx, W: number, H: number, f: FotoArte, t: TextosArte) {
  ctx.fillStyle = AMARELO;
  ctx.fillRect(0, 0, W, H);
  brilho(ctx, W / 2, H * 0.4, W * 0.45, "rgba(255,255,255,0.6)");
  desenharFoto(ctx, f, { x: W * 0.1, y: H * 0.06, w: W * 0.8, h: H * 0.64 }, { moldura: PRETO });
  ctx.fillStyle = PRETO;
  ctx.fillRect(0, H * 0.76, W, H * 0.24);
  const usado = texto(ctx, t.nome || "New drop", W * 0.06, H * 0.79, { max: W * 0.66, linhas: 2, tamanho: W * 0.055, cor: "#FFFFFF", maiusculas: true });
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
  y += texto(ctx, t.nome || "New drop", W / 2, y, { max: W * 0.86, linhas: 2, tamanho: W * 0.085, cor: "#FFFFFF", alinhar: "center", maiusculas: true });
  texto(ctx, sloganOu(t), W / 2, y + H * 0.01, { max: W * 0.84, linhas: 2, tamanho: W * 0.045, peso: 600, cor: AMARELO, alinhar: "center" });
  const p = textoPreco(t.preco, t.precoPromo);
  pilula(ctx, p.principal ? `${p.principal} · LINK IN BIO` : "SHOP · LINK IN BIO", W / 2, H * 0.86, W * 0.045, AMARELO, PRETO);
}

const DESENHOS: Record<TipoArte, (ctx: Ctx, W: number, H: number, f: FotoArte, t: TextosArte) => Promise<void>> = { capa, medidas, cores, presente, oferta, instagram, story };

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
