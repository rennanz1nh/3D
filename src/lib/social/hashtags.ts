/* Instagram hashtags: cleaning, limits and the saved groups for 3D printing niches. Pure. */

export const MAX_HASHTAGS_IG = 30;
export const LIMITE_LEGENDA_IG = 2200;

/** "#3D Printing!" → "3DPrinting". Letters (any language), digits and underscore only; no leading '#'. */
export function limparHashtag(h: string) {
  return h
    .normalize("NFC")
    .replace(/^#+/, "")
    .replace(/[^\p{L}\p{N}_]/gu, "")
    .slice(0, 100);
}

/** Cleaned, unique (case-insensitive), at most `max`. Pure numbers are dropped (Instagram ignores them). */
export function limparHashtags(lista: string[], max = MAX_HASHTAGS_IG) {
  const vistos = new Set<string>();
  const r: string[] = [];
  for (const h of lista) {
    const c = limparHashtag(h);
    if (!c || /^\d+$/.test(c)) continue;
    const k = c.toLowerCase();
    if (vistos.has(k)) continue;
    vistos.add(k);
    r.push(c);
    if (r.length >= max) break;
  }
  return r;
}

/** Reads hashtags typed in any form: "#a #b", "a, b", one per line. */
export function extrairHashtags(texto: string) {
  return limparHashtags(texto.split(/[\s,;]+/), 1000);
}

/** "#a #b #c" */
export const linhaHashtags = (hs: string[]) => limparHashtags(hs, 1000).map((h) => `#${h}`).join(" ");

/** Caption + blank line + hashtags (what goes to Instagram). */
export function legendaCompleta(legenda: string, hashtags: string[]) {
  const l = legenda.trim();
  const h = linhaHashtags(hashtags);
  return [l, h].filter(Boolean).join("\n\n");
}

/** Hashtags written inside the caption itself (they also count toward the 30). */
export const hashtagsNaLegenda = (legenda: string) => (legenda.match(/(^|\s)#[\p{L}\p{N}_]+/gu) ?? []).length;

export type GrupoHashtag = { id: string; nome: string; tags: string[] };

export const GRUPOS_PADRAO: GrupoHashtag[] = [
  {
    id: "impressao-3d",
    nome: "Impressão 3D (geral)",
    tags: ["3dprinting", "3dprinted", "3dprint", "3dprinter", "3dprintingcommunity", "3dprintlife", "bambulab", "bambulabprinter", "madewithbambulab", "additivemanufacturing", "3ddesign", "pla"],
  },
  {
    id: "colecionaveis",
    nome: "Figuras e colecionáveis",
    tags: ["figurecollector", "figurecollection", "collectibles", "actionfigures", "toycollector", "articulatedtoy", "deskbuddy", "fidgettoy", "flexiprint", "printinplace"],
  },
  {
    id: "decoracao",
    nome: "Decoração",
    tags: ["homedecor", "deskdecor", "deskSetup", "shelfdecor", "modernhome", "decorideas", "roomdecor", "planter", "minimalistdecor", "interiorstyling"],
  },
  {
    id: "presentes",
    nome: "Presentes",
    tags: ["giftideas", "uniquegifts", "giftsforhim", "giftsforher", "christmasgifts", "birthdaygift", "personalizedgifts", "stockingstuffers", "giftshop"],
  },
  {
    id: "geek",
    nome: "Geek / games",
    tags: ["geek", "nerd", "gamer", "gamingsetup", "dnd", "tabletopgaming", "dragon", "cosplayprops", "fandom"],
  },
  {
    id: "pequeno-negocio",
    nome: "Pequeno negócio (EUA)",
    tags: ["smallbusiness", "shopsmall", "supportsmallbusiness", "etsyfinds", "etsyshop", "handmadegifts", "madetoorder", "floridasmallbusiness", "madeinusa"],
  },
];

/** Groups saved in channel_connections('instagram').settings.hashtag_groups, or the defaults. */
export function gruposDasConfiguracoes(settings: unknown): GrupoHashtag[] {
  const g = settings && typeof settings === "object" ? (settings as Record<string, unknown>).hashtag_groups : null;
  if (!Array.isArray(g)) return GRUPOS_PADRAO;
  const r = g
    .filter((x): x is Record<string, unknown> => !!x && typeof x === "object")
    .map((x, i) => ({
      id: typeof x.id === "string" && x.id ? x.id : `grupo-${i + 1}`,
      nome: typeof x.nome === "string" ? x.nome : `Grupo ${i + 1}`,
      tags: limparHashtags(Array.isArray(x.tags) ? x.tags.filter((t): t is string => typeof t === "string") : [], 60),
    }));
  return r;
}

/** Adds a group's tags to a list without passing the limit. */
export function somarGrupo(atuais: string[], grupo: string[], max = MAX_HASHTAGS_IG) {
  return limparHashtags([...atuais, ...grupo], max);
}
