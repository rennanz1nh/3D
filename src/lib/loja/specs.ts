/**
 * One catalogue of everything the marketplaces ask us to fill in for a 3D printed product (the
 * "Especificações" tab of the product page, ported from the Cosmetic Marketplace and adapted to
 * prints). Each field says which stores need it and whether it is required there, so the page can
 * show the channel chips next to it and a "ready for store X" score.
 *
 * Values live in `store_products.marketplace_specs.values`; fields with a `campo` read and write
 * the column the product already has (SKU, description, colors…), so there is only one truth.
 *
 * A channel that is not connected yet is greyed out: its fields stay visible (so the structure is
 * ready) but cannot be edited and do not count as missing. Pure TypeScript, tested.
 */

import { CANAIS_VENDA, type CanalVenda } from "@/lib/canais/tipos";

/** Stores we fill specs for: the sales channels + our own store and the Google feed. */
export type PlataformaId = CanalVenda | "site" | "google";

export type Plataforma = {
  id: PlataformaId;
  nome: string;
  /** Chip colours (same palette as /admin/canais). */
  cor: string;
  corTexto: string;
  sigla: string;
  limiteTitulo: number;
};

export const PLATAFORMAS: Plataforma[] = [
  { id: "etsy", nome: "Etsy", cor: "#F56400", corTexto: "#FFFFFF", sigla: "E", limiteTitulo: 140 },
  { id: "ebay", nome: "eBay", cor: "#0064D2", corTexto: "#FFFFFF", sigla: "eB", limiteTitulo: 80 },
  { id: "amazon", nome: "Amazon", cor: "#232F3E", corTexto: "#FF9900", sigla: "a", limiteTitulo: 200 },
  { id: "walmart", nome: "Walmart", cor: "#0071DC", corTexto: "#FFC220", sigla: "W", limiteTitulo: 200 },
  { id: "tiktok", nome: "TikTok Shop", cor: "#000000", corTexto: "#25F4EE", sigla: "TT", limiteTitulo: 255 },
  { id: "google", nome: "Google Shopping", cor: "#1A73E8", corTexto: "#FFFFFF", sigla: "G", limiteTitulo: 150 },
  { id: "site", nome: "Loja Prophecy", cor: "#FFC400", corTexto: "#0A0A0A", sigla: "P", limiteTitulo: 200 },
];

export const PLATAFORMA_POR_ID = new Map(PLATAFORMAS.map((p) => [p.id, p]));

/** Channels that only work through a connection on /admin/canais. "site" is always on. */
export const PLATAFORMAS_CONECTAVEIS: PlataformaId[] = [...CANAIS_VENDA];

/** A platform is editable when it is our own store or a connected channel. Google has no connector yet. */
export const plataformaAtiva = (id: PlataformaId, conectados: readonly string[]) => id === "site" || conectados.includes(id);

export type Tipo = "texto" | "area" | "numero" | "selecao" | "chips" | "simnao" | "lista" | "medida";
export type Uso = { id: PlataformaId; obrigatorio?: boolean; como?: string };

export type GrupoId = "ident" | "conteudo" | "peca" | "medidas" | "envio" | "regras" | "loja";

export const GRUPOS: { id: GrupoId; nome: string; dica: string }[] = [
  { id: "ident", nome: "Identificação", dica: "Códigos e marca. Sem UPC/GTIN, Walmart, Amazon e Google não listam (a Amazon aceita isenção de GTIN para marca própria)." },
  { id: "conteudo", nome: "Conteúdo e busca", dica: "O texto que o comprador lê e as palavras que fazem o anúncio aparecer." },
  { id: "peca", nome: "Características da peça", dica: "Os filtros que as lojas usam para impressão 3D: tipo, tema, estilo, cor, material e acabamento." },
  { id: "medidas", nome: "Medidas, peso e embalagem", dica: "As medidas da peça (você preenche na aba Produto) e a caixa enviada, que define o frete." },
  { id: "envio", nome: "Envio e prazo", dica: "Quanto tempo levamos para imprimir e postar (feito sob encomenda)." },
  { id: "regras", nome: "Avisos e conformidade", dica: "Avisos de peças pequenas, garantia e a licença do modelo." },
  { id: "loja", nome: "Categoria e dados de cada loja", dica: "Campos que só uma loja pede (categoria, título próprio, id do anúncio)." },
];

/** The product columns the specs read and write (a slice of the product form draft). */
export type ProdutoSpecs = {
  name: string;
  sku: string;
  category: string;
  description: string;
  /** One per line, as in the form. */
  highlights: string;
  tags: string[];
  hashtags: string[];
  colors: string[];
  material: string;
  finish: string;
  size_label: string;
  width_mm: string;
  depth_mm: string;
  height_mm: string;
  weight_g: string;
  production_days: string;
  made_to_order: boolean;
  price: string;
  sale_price: string;
  seo_title: string;
  seo_description: string;
  source_license: string;
  source_url: string;
  source_author: string;
  /** Marketplace title, when it differs from the store name. */
  commercial_name: string;
};

export type Medida = { value: number | ""; unit: string };
export type ValoresSpecs = Record<string, unknown>;
export type AlvoSpecs = { produto: ProdutoSpecs; valores: ValoresSpecs };

export type CampoSpec = {
  key: string;
  rotulo: string;
  grupo: GrupoId;
  tipo: Tipo;
  usos: Uso[];
  dica?: string;
  exemplo?: string;
  opcoes?: string[];
  unidades?: string[];
  /** Product column that holds the value (so it is the same field as in the Produto tab). */
  campo?: keyof ProdutoSpecs;
  /** Suggestion built from what the product already has. */
  derivar?: (p: ProdutoSpecs) => unknown;
};

const W = (obrigatorio = false, como?: string): Uso => ({ id: "walmart", obrigatorio, como });
const A = (obrigatorio = false, como?: string): Uso => ({ id: "amazon", obrigatorio, como });
const E = (obrigatorio = false, como?: string): Uso => ({ id: "ebay", obrigatorio, como });
const T = (obrigatorio = false, como?: string): Uso => ({ id: "etsy", obrigatorio, como });
const K = (obrigatorio = false, como?: string): Uso => ({ id: "tiktok", obrigatorio, como });
const G = (obrigatorio = false, como?: string): Uso => ({ id: "google", obrigatorio, como });
const S = (): Uso => ({ id: "site" });

const UNID_PESO = ["lb", "oz", "g", "kg"];
const UNID_COMPR = ["in", "cm"];

export const MARCA = "Prophecy Studios";
export const PAIS_ORIGEM = "United States";

/** Written warranty (Walmart asks for the text; the same promise we show in the store). */
export const TEXTO_GARANTIA =
  "Prophecy Studios prints every piece to order in Florida and inspects it before shipping. If your item arrives damaged, defective or not as described, contact us within 30 days and we will reprint it or refund your purchase.";

/** Safety line every print carries (small parts / not a toy unless stated). */
export const AVISO_PADRAO =
  "3D printed item. Not a toy unless stated. Small parts may be a choking hazard: keep away from children under 3 and from pets. Keep away from open flame, high heat and prolonged direct sunlight (PLA softens around 60 °C / 140 °F).";

export const CUIDADOS_PADRAO = [
  "Wipe with a soft dry cloth; for a deeper clean use mild soap and lukewarm water.",
  "Keep out of hot cars and direct sun: PLA softens with heat.",
  "Do not put in the dishwasher, microwave or oven.",
];

export const TIPOS_PECA = [
  "Figurine", "Bust", "Articulated Toy", "Fidget Toy", "Puzzle", "Keychain", "Planter", "Vase", "Organizer", "Desk Accessory",
  "Sign", "Wall Art", "Lamp / Light", "Box / Container", "Holder / Stand", "Hook / Bracket", "Tool / Jig", "Replacement Part",
  "Ornament", "Cosplay Prop", "Game Accessory", "Controller Holder", "Headphone Stand", "Phone / Tablet Stand", "Cable Organizer",
  "Coaster / Mat", "Other",
];
export const ESTILOS = ["Modern", "Minimalist", "Geometric / Low Poly", "Fantasy", "Sci-Fi", "Cute / Kawaii", "Industrial", "Rustic", "Art Deco", "Novelty", "Realistic"];
export const OCASIOES = ["Everyday", "Birthday", "Christmas", "Halloween", "Valentine's Day", "Mother's Day", "Father's Day", "Graduation", "Wedding", "Housewarming", "Anniversary"];
export const AMBIENTES = ["Living Room", "Bedroom", "Home Office", "Kitchen", "Bathroom", "Kids Room", "Garage / Workshop", "Garden / Outdoor", "Car", "Office"];
export const SELOS = ["Made in USA", "Made to Order", "Hand-Finished", "Plant-Based PLA", "Multicolor (AMS)", "Gift Ready", "Custom Colors", "Small Business"];
export const PUBLICOS = ["Unisex", "Women", "Men", "Kids", "Teens"];
export const FAIXAS_IDADE = ["Adults only (18+)", "Teens and adults (14+)", "Kids 8+ (with supervision)", "Kids 3+ (no small parts)"];

const txt = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const linhas = (v: string) => v.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
const num = (v: string) => {
  const n = Number(String(v).replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : null;
};

/** mm → in, rounded to 2 decimals (what the stores ask for). */
export const mmParaIn = (mm: number) => Math.round((mm / 25.4) * 100) / 100;
/** g → lb, rounded to 3 decimals. */
export const gParaLb = (g: number) => Math.round((g / 453.592) * 1000) / 1000;

const medidaDe = (valor: number | null, unit: string): Medida | undefined => (valor == null ? undefined : { value: valor, unit });

export const CAMPOS_SPEC: CampoSpec[] = [
  // ── Identificação ──
  { key: "sku", rotulo: "SKU", grupo: "ident", tipo: "texto", campo: "sku", usos: [W(true), A(true), E(), T(), K(true), G(true, "id")] },
  { key: "upc", rotulo: "UPC (12 dígitos)", grupo: "ident", tipo: "texto", usos: [W(true, "productIdentifiers"), A(true, "externally_assigned_product_identifier"), E(false, "UPC"), K(), G(true, "gtin")], dica: "Cada variação (tamanho, cor) precisa do seu próprio código. Para marca própria a Amazon aceita a isenção de GTIN (GTIN Exemption); o Walmart não." },
  { key: "ean", rotulo: "EAN (13 dígitos)", grupo: "ident", tipo: "texto", usos: [A(false, "externally_assigned_product_identifier"), E(false, "EAN"), G(false, "gtin")] },
  { key: "asin", rotulo: "ASIN", grupo: "ident", tipo: "texto", usos: [A()], dica: "A Amazon preenche depois que o anúncio existe." },
  { key: "brand", rotulo: "Marca", grupo: "ident", tipo: "texto", usos: [W(true, "brand"), A(true, "brand"), E(true, "Brand"), K(true), G(true, "brand")], derivar: () => MARCA },
  { key: "manufacturer", rotulo: "Fabricante", grupo: "ident", tipo: "texto", usos: [W(false, "manufacturer"), A(true, "manufacturer"), E()], derivar: () => MARCA },
  { key: "model", rotulo: "Modelo / MPN", grupo: "ident", tipo: "texto", usos: [W(false, "modelNumber"), A(false, "model_number"), E(false, "MPN"), G(false, "mpn")], derivar: (p) => txt(p.sku) || undefined },
  { key: "condition", rotulo: "Condição", grupo: "ident", tipo: "selecao", opcoes: ["New"], usos: [W(true), A(true), E(true), K(), G(true)], derivar: () => "New" },
  { key: "origin", rotulo: "País de origem", grupo: "ident", tipo: "texto", exemplo: PAIS_ORIGEM, usos: [W(true, "countryOfOriginSubstantialTransformation"), A(true, "country_of_origin"), E(false, "Country/Region of Manufacture"), K(true)], derivar: () => PAIS_ORIGEM, dica: "Imprimimos na Flórida: United States." },
  { key: "handmade", rotulo: "Feito à mão / artesanal", grupo: "ident", tipo: "simnao", usos: [T(true, "who_made"), E(false, "Handmade")], derivar: () => "Yes", dica: "Impressão 3D feita por nós conta como handmade na Etsy." },

  // ── Conteúdo e busca ──
  { key: "description", rotulo: "Descrição completa (EN)", grupo: "conteudo", tipo: "area", campo: "description", usos: [W(true, "shortDescription"), A(true, "product_description"), E(true), T(true), K(true), G(true), S()], dica: "Em inglês. Sem promessa de prazo exato, sem preço e sem link." },
  { key: "features", rotulo: "Destaques (key features / bullets)", grupo: "conteudo", tipo: "lista", campo: "highlights", usos: [W(true, "keyFeatures"), A(true, "bullet_point"), E(false, "Features"), K()], dica: "3 a 5, um benefício por linha. Vem dos Destaques da aba Produto.", derivar: (p) => linhas(p.highlights).slice(0, 5) },
  { key: "keywords", rotulo: "Palavras-chave de busca (EN)", grupo: "conteudo", tipo: "texto", usos: [W(false, "keywords"), A(false, "generic_keyword"), E(), K()], dica: "Sem marcas de terceiros e sem repetir o título. Amazon: menos de 250 bytes." },
  { key: "tags", rotulo: "Tags da Etsy (até 13)", grupo: "conteudo", tipo: "lista", usos: [T(true, "tags")], dica: "Cada tag com até 20 caracteres. Vem das Tags da aba Produto.", derivar: (p) => p.tags.slice(0, 13) },
  { key: "materials", rotulo: "Materiais (Etsy)", grupo: "conteudo", tipo: "lista", usos: [T(false, "materials")], derivar: (p) => [txt(p.material) || "PLA", ...(p.finish ? [txt(p.finish)] : [])] },
  { key: "benefits", rotulo: "Benefícios (Amazon)", grupo: "conteudo", tipo: "lista", usos: [A(false, "product_benefit")], derivar: (p) => linhas(p.highlights).map((h) => h.split(/\s+[–-]\s+/)[0]).slice(0, 5) },
  { key: "care", rotulo: "Cuidados com a peça (EN)", grupo: "conteudo", tipo: "area", usos: [W(false, "instructions"), A(false, "directions"), E(false, "Care Instructions"), K(), S()], derivar: () => CUIDADOS_PADRAO.join("\n"), dica: "Entra no HTML do anúncio como “Care”." },
  { key: "perfect_for", rotulo: "Perfeito para (EN)", grupo: "conteudo", tipo: "lista", usos: [S()], dica: "Um por linha (ex.: Desk decor, Gift for gamers). Vira a seção “Perfect For” do HTML e a arte de presente." },
  { key: "use_cases", rotulo: "Formas de uso (artes, EN)", grupo: "conteudo", tipo: "lista", usos: [S()], dica: "Uma por linha, do jeito que o comprador usa (ex.: Holds two controllers, Mounts on the desk edge, Fits Xbox and PS5 pads). São as legendas da arte de casos de uso e a cena que a IA desenha. Em branco, a esteira usa as formas de uso do tipo de peça." },
  { key: "art_person", rotulo: "Pessoa nas artes (IA)", grupo: "conteudo", tipo: "simnao", usos: [S()], dica: "Mostrar alguém usando a peça nas artes feitas por IA (mão encaixando o controle, mão segurando o chaveiro). Em branco, a esteira decide pelo tipo de peça e não gasta imagem com gente onde não faz sentido." },
  { key: "seals", rotulo: "Selos (artes)", grupo: "conteudo", tipo: "chips", opcoes: SELOS, usos: [S()], dica: "Só marque o que é verdade. Aparece na arte de benefícios da esteira.", derivar: (p) => (p.made_to_order ? ["Made in USA", "Made to Order"] : ["Made in USA"]) },
  { key: "differentials", rotulo: "Diferenciais vs. outras lojas (artes)", grupo: "conteudo", tipo: "lista", usos: [S()], dica: "Um por linha, curto e verdadeiro (ex.: Printed in the USA, Custom colors, Reinforced walls). Vira a arte comparativa." },
  { key: "slogan", rotulo: "Frase principal (artes, EN)", grupo: "conteudo", tipo: "texto", usos: [S()], exemplo: "Meet your new desk buddy" },
  { key: "gift_line", rotulo: "Frase de presente (artes, EN)", grupo: "conteudo", tipo: "texto", usos: [S()], exemplo: "The perfect gift for dragon lovers" },

  // ── Características da peça ──
  { key: "item_type", rotulo: "Tipo de peça", grupo: "peca", tipo: "selecao", opcoes: TIPOS_PECA, usos: [W(true, "productType"), A(false, "item_type_name"), E(false, "Type"), T(), K(true), S()], dica: "É o que a esteira de artes usa para entender a peça: “Controller holder” traz controles de videogame nas cenas, “Planter” traz planta e janela." },
  { key: "theme", rotulo: "Tema", grupo: "peca", tipo: "texto", exemplo: "Dragons, Space, Botanical", usos: [A(false, "theme"), E(false, "Theme"), T(), K()] },
  { key: "style", rotulo: "Estilo", grupo: "peca", tipo: "selecao", opcoes: ESTILOS, usos: [A(false, "style"), E(false, "Style"), G(false, "pattern")] },
  { key: "color", rotulo: "Cores", grupo: "peca", tipo: "lista", campo: "colors", usos: [W(true, "color"), A(true, "color"), E(true, "Color"), G(true, "color"), K()], dica: "Como o comprador vê (Black, Silk Gold). Vem das Cores da aba Produto." },
  { key: "material", rotulo: "Material", grupo: "peca", tipo: "texto", campo: "material", usos: [W(true, "material"), A(true, "material"), E(true, "Material"), G(false, "material"), K()] },
  { key: "finish", rotulo: "Acabamento", grupo: "peca", tipo: "texto", campo: "finish", usos: [A(false, "finish_type"), E(false, "Finish")] },
  { key: "audience", rotulo: "Público", grupo: "peca", tipo: "selecao", opcoes: PUBLICOS, usos: [A(false, "target_audience_keyword"), E(false, "Gender"), G(false, "gender")], derivar: () => "Unisex" },
  { key: "age_range", rotulo: "Faixa de idade", grupo: "peca", tipo: "selecao", opcoes: FAIXAS_IDADE, usos: [A(false, "manufacturer_minimum_age"), K(), W()], dica: "Peça pequena ou com peças soltas não é brinquedo para menores de 3 anos." },
  { key: "occasion", rotulo: "Ocasião", grupo: "peca", tipo: "chips", opcoes: OCASIOES, usos: [A(false, "occasion_type"), E(false, "Occasion"), T(false, "occasion")] },
  { key: "room", rotulo: "Ambiente", grupo: "peca", tipo: "chips", opcoes: AMBIENTES, usos: [A(false, "room_type"), E(false, "Room"), S()], dica: "Onde a peça fica. A esteira usa o primeiro como cena das artes de uso." },
  { key: "assembly", rotulo: "Precisa montar?", grupo: "peca", tipo: "simnao", usos: [A(false, "assembly_required"), E(), W()], derivar: () => "No" },
  { key: "articulated", rotulo: "Articulado / print-in-place", grupo: "peca", tipo: "simnao", usos: [S(), E(false, "Features")] },
  { key: "personalizable", rotulo: "Aceita personalização (nome, cor)", grupo: "peca", tipo: "simnao", usos: [T(false, "personalization"), E(), S()] },
  { key: "indoor_outdoor", rotulo: "Uso interno ou externo", grupo: "peca", tipo: "selecao", opcoes: ["Indoor", "Outdoor", "Indoor and Outdoor"], usos: [A(false, "indoor_outdoor_usage"), E(false, "Indoor/Outdoor")], derivar: () => "Indoor" },

  // ── Medidas, peso e embalagem ──
  { key: "size_label", rotulo: "Tamanho (como no anúncio)", grupo: "medidas", tipo: "texto", campo: "size_label", exemplo: "Medium · 4.7 in tall", usos: [W(true, "size"), A(true, "size"), E(true, "Size"), G(false, "size"), K()] },
  { key: "item_length", rotulo: "Peça: comprimento", grupo: "medidas", tipo: "medida", unidades: UNID_COMPR, usos: [A(true, "item_dimensions"), E(), T(), G()], dica: "Convertido das medidas em mm da aba Produto (você preenche lá).", derivar: (p) => medidaDe(num(p.depth_mm) ? mmParaIn(num(p.depth_mm)!) : null, "in") },
  { key: "item_width", rotulo: "Peça: largura", grupo: "medidas", tipo: "medida", unidades: UNID_COMPR, usos: [A(true, "item_dimensions"), E(), T(), G()], derivar: (p) => medidaDe(num(p.width_mm) ? mmParaIn(num(p.width_mm)!) : null, "in") },
  { key: "item_height", rotulo: "Peça: altura", grupo: "medidas", tipo: "medida", unidades: UNID_COMPR, usos: [A(true, "item_dimensions"), E(), T(), G()], derivar: (p) => medidaDe(num(p.height_mm) ? mmParaIn(num(p.height_mm)!) : null, "in") },
  { key: "item_weight", rotulo: "Peso da peça", grupo: "medidas", tipo: "medida", unidades: UNID_PESO, usos: [A(false, "item_weight"), T(), K()], derivar: (p) => medidaDe(num(p.weight_g) ? gParaLb(num(p.weight_g)!) : null, "lb") },
  { key: "package_weight", rotulo: "Peso da caixa (enviada)", grupo: "medidas", tipo: "medida", unidades: UNID_PESO, usos: [W(true, "ShippingWeight"), A(true, "item_package_weight"), E(true), T(true), K(true), G(false, "shipping_weight")], dica: "Peça + embalagem. As lojas calculam o frete por esse peso." },
  { key: "package_length", rotulo: "Caixa: comprimento", grupo: "medidas", tipo: "medida", unidades: UNID_COMPR, usos: [W(true), A(true, "item_package_dimensions"), E(), T(), K(true), G(false, "shipping_length")] },
  { key: "package_width", rotulo: "Caixa: largura", grupo: "medidas", tipo: "medida", unidades: UNID_COMPR, usos: [W(true), A(true, "item_package_dimensions"), E(), T(), K(true), G(false, "shipping_width")] },
  { key: "package_height", rotulo: "Caixa: altura", grupo: "medidas", tipo: "medida", unidades: UNID_COMPR, usos: [W(true), A(true, "item_package_dimensions"), E(), T(), K(true), G(false, "shipping_height")] },
  { key: "pack_count", rotulo: "Peças no pacote", grupo: "medidas", tipo: "numero", usos: [W(true, "countPerPack"), A(true, "number_of_items"), E(false, "Number in Pack"), G(false, "multipack")], derivar: () => 1 },

  // ── Envio e prazo ──
  { key: "handling_days", rotulo: "Prazo de postagem (dias úteis)", grupo: "envio", tipo: "numero", usos: [W(true, "fulfillmentLagTime"), A(true, "lead_time_to_ship"), E(true, "Handling time"), T(true, "processing time"), K(), G(false, "handling_time")], derivar: (p) => num(p.production_days) ?? 3, dica: "Feito sob encomenda: o prazo começa na confirmação do pedido." },
  { key: "made_to_order", rotulo: "Feito sob encomenda", grupo: "envio", tipo: "simnao", usos: [S(), T(false, "when_made")], derivar: (p) => (p.made_to_order ? "Yes" : "No") },
  { key: "ship_from", rotulo: "Envia de", grupo: "envio", tipo: "texto", usos: [T(false, "shipping profile"), E(false, "Item location")], derivar: () => "Kissimmee, FL, United States" },

  // ── Avisos e conformidade ──
  { key: "warnings", rotulo: "Avisos de segurança (EN)", grupo: "regras", tipo: "area", usos: [A(false, "safety_warning"), W(false, "smallPartsWarnings"), E(), K()], derivar: () => AVISO_PADRAO },
  { key: "choking_hazard", rotulo: "Tem peças pequenas (risco de engasgo)?", grupo: "regras", tipo: "simnao", usos: [W(true, "smallPartsWarnings"), A(true, "cpsia_cautionary_statement")], derivar: () => "Yes", dica: "Peças impressas pequenas ou destacáveis: responda Sim e mantenha o aviso acima." },
  { key: "prop65", rotulo: "Exige aviso da Proposição 65 (Califórnia)?", grupo: "regras", tipo: "simnao", usos: [W(true, "isProp65WarningRequired"), A(true, "california_proposition_65")], derivar: () => "No", dica: "PLA/PETG comuns não exigem. Confirme na ficha do filamento se usar aditivos." },
  { key: "hazmat", rotulo: "É produto perigoso (hazmat)?", grupo: "regras", tipo: "simnao", usos: [W(true, "chemicalAerosolPesticide"), A(true, "supplier_declared_dg_hz_regulation"), K(), G()], derivar: () => "No" },
  { key: "warranty", rotulo: "Garantia escrita", grupo: "regras", tipo: "selecao", opcoes: ["No", "Yes - Warranty Text", "Yes - Warranty URL"], usos: [W(true, "has_written_warranty")], derivar: () => "Yes - Warranty Text" },
  { key: "warranty_text", rotulo: "Texto da garantia", grupo: "regras", tipo: "area", usos: [W(false, "warrantyText")], derivar: () => TEXTO_GARANTIA },
  { key: "license", rotulo: "Licença do modelo", grupo: "regras", tipo: "texto", campo: "source_license", usos: [S()], dica: "Vem da aba Produto. Licença não comercial não pode ser vendida." },
  { key: "source", rotulo: "Origem do modelo", grupo: "regras", tipo: "texto", campo: "source_url", usos: [S()], dica: "Link de onde o modelo veio (vazio = modelo próprio)." },

  // ── Categoria e dados de cada loja ──
  { key: "etsy_taxonomy", rotulo: "Categoria da Etsy (ID)", grupo: "loja", tipo: "texto", usos: [T(true)], dica: "Ex.: 1227 (Home & Living > Home Decor > Ornaments & Accents > Figurines). Veja o ID na URL da categoria ou pela API de taxonomia." },
  { key: "etsy_when", rotulo: "Etsy: quando foi feito", grupo: "loja", tipo: "selecao", opcoes: ["made_to_order", "2020_2026"], usos: [T(true, "when_made")], derivar: () => "made_to_order" },
  { key: "etsy_supply", rotulo: "Etsy: é insumo/ferramenta?", grupo: "loja", tipo: "simnao", usos: [T(true, "is_supply")], derivar: () => "No" },
  { key: "etsy_listing_id", rotulo: "Anúncio na Etsy (listing ID)", grupo: "loja", tipo: "texto", usos: [T()] },
  { key: "ebay_category", rotulo: "Categoria do eBay (ID)", grupo: "loja", tipo: "texto", usos: [E(true)], dica: "Para decoração impressa: Collectibles > Figurines ou Home & Garden > Home Décor. O ID aparece na URL da categoria." },
  { key: "ebay_title", rotulo: "Título do eBay (até 80)", grupo: "loja", tipo: "texto", usos: [E(false, "Title")], dica: "Vazio = usa o nome comercial (ou o nome da loja)." },
  { key: "ebay_specifics", rotulo: "Item specifics do eBay", grupo: "loja", tipo: "area", usos: [E(false, "Item specifics")], exemplo: "Type: Figurine\nMaterial: PLA | PLA Silk", dica: "Um por linha, no formato Nome: valor | valor." },
  { key: "ebay_item_id", rotulo: "Anúncio no eBay (Item ID)", grupo: "loja", tipo: "texto", usos: [E()] },
  { key: "amazon_type", rotulo: "Product type na Amazon", grupo: "loja", tipo: "texto", exemplo: "HOME_DECOR_FIGURINE", usos: [A(true)], dica: "Ex.: HOME_DECOR_FIGURINE, TOYS_AND_GAMES, OFFICE_PRODUCTS." },
  { key: "amazon_title", rotulo: "Título da Amazon (até 200)", grupo: "loja", tipo: "texto", usos: [A(false, "item_name")], dica: "Começa pelas palavras mais buscadas. Vazio = usa o nome comercial." },
  { key: "amazon_sku", rotulo: "SKU do anúncio na Amazon", grupo: "loja", tipo: "texto", usos: [A(false, "sku")] },
  { key: "walmart_type", rotulo: "Tipo de produto no Walmart", grupo: "loja", tipo: "texto", exemplo: "Decorative Accents", usos: [W(true)] },
  { key: "walmart_item_id", rotulo: "Anúncio no Walmart (Item ID)", grupo: "loja", tipo: "texto", usos: [W()] },
  { key: "tiktok_category", rotulo: "Categoria do TikTok Shop (ID)", grupo: "loja", tipo: "texto", usos: [K(true)], dica: "Pegue o ID da categoria folha no Seller Center (Product > Category)." },
  { key: "tiktok_product_id", rotulo: "Produto no TikTok Shop (ID)", grupo: "loja", tipo: "texto", usos: [K()] },
  { key: "google_category", rotulo: "Categoria do Google", grupo: "loja", tipo: "texto", exemplo: "Home & Garden > Decor > Figurines", usos: [G(true)] },
];

export const CAMPO_POR_KEY = new Map(CAMPOS_SPEC.map((f) => [f.key, f]));

// ── Reading and writing values ──

export type MarketplaceSpecs = { nomes?: Partial<Record<PlataformaId, "loja" | "comercial">>; valores?: ValoresSpecs };

export function lerSpecs(bruto: unknown): MarketplaceSpecs {
  return bruto && typeof bruto === "object" && !Array.isArray(bruto) ? (bruto as MarketplaceSpecs) : {};
}

/** Value of a field: from the product column when it has one, otherwise from the specs values. */
export function lerCampo(alvo: AlvoSpecs, f: CampoSpec): unknown {
  if (f.campo) {
    const v = alvo.produto[f.campo];
    // Lists live as arrays in the form; "highlights" is one per line.
    if (f.campo === "highlights") return linhas(String(v ?? ""));
    return v ?? "";
  }
  return alvo.valores[f.key];
}

/** Patch to apply after editing a field (one of the two halves is always empty). */
export type PatchSpecs = { valores?: ValoresSpecs; produto?: Partial<ProdutoSpecs> };

export function gravarCampo(alvo: AlvoSpecs, f: CampoSpec, valor: unknown): PatchSpecs {
  if (f.campo) {
    if (f.campo === "highlights") return { produto: { highlights: (Array.isArray(valor) ? valor : [String(valor ?? "")]).filter(Boolean).join("\n") } };
    if (f.campo === "tags" || f.campo === "hashtags" || f.campo === "colors") {
      const lista = (Array.isArray(valor) ? valor : String(valor ?? "").split(/[,\n]/)).map((x) => String(x).trim()).filter(Boolean);
      return { produto: { [f.campo]: lista } as Partial<ProdutoSpecs> };
    }
    return { produto: { [f.campo]: typeof valor === "string" ? valor : String(valor ?? "") } as Partial<ProdutoSpecs> };
  }
  return { valores: { ...alvo.valores, [f.key]: valor } };
}

export function preenchido(v: unknown): boolean {
  if (v === null || v === undefined) return false;
  if (typeof v === "string") return v.trim() !== "";
  if (Array.isArray(v)) return v.some((x) => String(x ?? "").trim() !== "");
  if (typeof v === "number") return Number.isFinite(v);
  if (typeof v === "object") return Number((v as Medida).value) > 0;
  return true;
}

/** The title that goes to a store: the marketplace name when chosen (and filled), otherwise the store name. */
export function nomeNaLoja(alvo: AlvoSpecs, specs: MarketplaceSpecs, plataforma: PlataformaId): string {
  const loja = txt(alvo.produto.name);
  const comercial = txt(alvo.produto.commercial_name);
  const proprio = plataforma === "ebay" ? txt(alvo.valores.ebay_title) : plataforma === "amazon" ? txt(alvo.valores.amazon_title) : "";
  if (proprio) return proprio;
  const escolha = specs.nomes?.[plataforma] ?? (plataforma === "site" ? "loja" : "comercial");
  return escolha === "comercial" && comercial ? comercial : loja;
}

// ── Readiness per store ──

export type Prontidao = { plataforma: Plataforma; ativa: boolean; total: number; preenchidos: number; faltando: CampoSpec[] };

/** How ready each store is. A channel that is not connected is reported as inactive (greyed out). */
export function prontidao(alvo: AlvoSpecs, conectados: readonly string[]): Prontidao[] {
  return PLATAFORMAS.filter((p) => p.id !== "site").map((plataforma) => {
    const exigidos = CAMPOS_SPEC.filter((f) => f.usos.some((u) => u.id === plataforma.id && u.obrigatorio));
    const faltando = exigidos.filter((f) => !preenchido(lerCampo(alvo, f)));
    return {
      plataforma,
      ativa: plataformaAtiva(plataforma.id, conectados),
      total: exigidos.length,
      preenchidos: exigidos.length - faltando.length,
      faltando,
    };
  });
}

/** True when every store that needs this field is still disconnected: the field is shown greyed out. */
export function campoBloqueado(f: CampoSpec, conectados: readonly string[]) {
  return f.usos.length > 0 && !f.usos.some((u) => plataformaAtiva(u.id, conectados));
}

/** Stores that need this field and are connected (or ours). */
export const lojasAtivas = (f: CampoSpec, conectados: readonly string[]) => f.usos.filter((u) => plataformaAtiva(u.id, conectados));

/** A field counts as missing only when a connected store requires it. */
export function campoFaltando(alvo: AlvoSpecs, f: CampoSpec, conectados: readonly string[]) {
  const exigido = f.usos.some((u) => u.obrigatorio && plataformaAtiva(u.id, conectados));
  return exigido && !preenchido(lerCampo(alvo, f));
}

/** Fills every empty field that has a suggestion (skipping stores that are not connected). */
export function aplicarSugestoes(alvo: AlvoSpecs, conectados: readonly string[]): { patch: PatchSpecs; preenchidos: number } {
  let valores = { ...alvo.valores };
  let produto = { ...alvo.produto };
  let n = 0;
  for (const f of CAMPOS_SPEC) {
    if (!f.derivar || campoBloqueado(f, conectados)) continue;
    const atual = lerCampo({ produto, valores }, f);
    if (preenchido(atual)) continue;
    const s = f.derivar(produto);
    if (!preenchido(s)) continue;
    const patch = gravarCampo({ produto, valores }, f, s);
    if (patch.valores) valores = patch.valores;
    if (patch.produto) produto = { ...produto, ...patch.produto };
    n++;
  }
  return { patch: { valores, produto }, preenchidos: n };
}
