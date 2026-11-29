import { z } from "zod";

/* Schemas for everything under catalogo/. Each JSON file is validated against these at
   build time (and by `npm run validar`), so a typo in a file fails loudly instead of
   silently producing a wrong price. */

const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "use só letras minúsculas, números e hífen");
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "cor no formato #RRGGBB");
const data = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "data no formato AAAA-MM-DD");

// ── Custos globais ─────────────────────────────────────────────────────────────
export const configSchema = z.object({
  impressora: z.object({
    nome: z.string(),
    valor: z.number().nonnegative().describe("Quanto custou a impressora (US$)"),
    vidaUtilHoras: z.number().positive().describe("Horas de impressão até 'pagar' a máquina"),
    manutencaoPorHora: z.number().nonnegative().describe("Bicos, PEI, correias, graxa (US$/h)"),
    consumoMedioW: z.number().positive().describe("Consumo médio durante a impressão (W)"),
  }),
  energia: z.object({ tarifaKwh: z.number().nonnegative() }),
  maoDeObra: z.object({ valorHora: z.number().nonnegative() }),
  falhaPct: z.number().min(0).max(1).describe("Margem para impressões perdidas"),
  impostoPct: z.number().min(0).max(1).describe("Custo por venda além das taxas. Sales tax é cobrado do cliente (e os marketplaces recolhem), então normalmente 0"),
  margemAlvoPct: z.number().min(0).max(0.95),
  embalagemPadrao: z.number().nonnegative(),
});
export type Config = z.infer<typeof configSchema>;

// ── Canais de venda e taxas ────────────────────────────────────────────────────
export const faixaSchema = z.object({
  ate: z.number().positive().nullable().describe("Preço máximo da faixa (null = sem limite)"),
  pct: z.number().min(0).max(1),
  fixo: z.number().nonnegative(),
});
export const canalSchema = z.object({
  id: slug,
  nome: z.string(),
  faixas: z.array(faixaSchema).min(1),
  notas: z.string().optional(),
  fonte: z.string().optional(),
  conferidoEm: data.optional(),
});
export const canaisSchema = z.array(canalSchema).min(1);
export type Faixa = z.infer<typeof faixaSchema>;
export type Canal = z.infer<typeof canalSchema>;

// ── Filamentos ─────────────────────────────────────────────────────────────────
export const MATERIAIS = ["PLA", "PLA+", "PETG", "ABS", "ASA", "TPU", "PLA-CF", "PETG-CF", "PA", "PC", "Suporte"] as const;
export const filamentoSchema = z.object({
  id: slug,
  marca: z.string(),
  linha: z.string().optional(),
  material: z.enum(MATERIAIS),
  cor: z.string(),
  hex,
  precoKg: z.number().positive(),
  pesoRoloG: z.number().positive().default(1000),
  estoqueG: z.number().nonnegative().optional(),
  temperaturaBico: z.number().optional(),
  temperaturaMesa: z.number().optional(),
  amsCompativel: z.boolean().default(true),
  presetBambu: z.string().optional().describe("Nome do preset de filamento no Bambu Studio"),
  notas: z.string().optional(),
});
export type Filamento = z.infer<typeof filamentoSchema>;

// ── Perfis de impressão (processo) ─────────────────────────────────────────────
export const perfilSchema = z.object({
  id: slug,
  nome: z.string(),
  usoIdeal: z.string(),
  presetBase: z.string().describe("Preset do Bambu Studio usado como ponto de partida"),
  impressora: z.string(),
  bico: z.number().positive(),
  placa: z.string(),
  alturaCamada: z.number().positive(),
  primeiraCamada: z.number().positive(),
  paredes: z.number().int().positive(),
  camadasTopo: z.number().int().nonnegative(),
  camadasBase: z.number().int().nonnegative(),
  preenchimentoPct: z.number().min(0).max(100),
  padraoPreenchimento: z.string(),
  suportes: z.enum(["nenhum", "normal", "arvore"]),
  brim: z.enum(["nenhum", "auto", "externo"]),
  velocidade: z.string().optional(),
  ajustes: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
  notas: z.string().optional(),
});
export type Perfil = z.infer<typeof perfilSchema>;

// ── Produtos ───────────────────────────────────────────────────────────────────
export const STATUS = ["ideia", "prototipo", "testado", "a-venda", "pausado"] as const;
export const STATUS_LABEL: Record<(typeof STATUS)[number], string> = {
  ideia: "Ideia",
  prototipo: "Protótipo",
  testado: "Testado",
  "a-venda": "À venda",
  pausado: "Pausado",
};

export const ORIGEM = ["estimado", "fatiado", "medido"] as const;
export const ORIGEM_LABEL: Record<(typeof ORIGEM)[number], string> = {
  estimado: "Estimativa",
  fatiado: "Bambu Studio",
  medido: "Medido na impressão",
};

export const produtoSchema = z.object({
  slug,
  nome: z.string(),
  categoria: z.string(),
  status: z.enum(STATUS),
  resumo: z.string(),
  tags: z.array(z.string()).default([]),
  licenca: z.object({
    tipo: z.enum(["propria", "comercial", "nao-comercial", "verificar"]),
    fonte: z.string().optional(),
    notas: z.string().optional(),
  }),
  dimensoesMm: z.object({ x: z.number(), y: z.number(), z: z.number() }).optional(),
  arquivos: z
    .array(
      z.object({
        caminho: z.string().describe("Relativo à pasta do produto"),
        tipo: z.enum(["3mf", "stl", "step", "scad", "svg", "outro"]),
        descricao: z.string().optional(),
        slot: z.number().int().min(1).max(16).optional().describe("Slot do AMS (cor) desta parte, para o visualizador 3D"),
      })
    )
    .default([]),
  personalizacao: z
    .array(z.object({ campo: z.string(), descricao: z.string(), exemplo: z.string().optional() }))
    .default([]),
  impressao: z.object({
    perfil: slug,
    ajustes: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
    placa: z.string().optional(),
    orientacao: z.string().optional(),
    unidadesPorMesa: z.number().int().positive().default(1),
    tempoMin: z.number().positive().describe("Tempo da mesa inteira"),
    ams: z
      .array(
        z.object({
          slot: z.number().int().min(1).max(16),
          filamento: slug,
          parte: z.string().describe("O que essa cor imprime (base, texto, borda…)"),
          gramas: z.number().nonnegative().describe("Gramas da mesa inteira"),
        })
      )
      .min(1),
    purgaG: z.number().nonnegative().default(0).describe("Desperdício de troca de cor (flush + torre)"),
    origem: z.enum(ORIGEM),
  }),
  venda: z.object({
    maoDeObraMin: z.number().nonnegative().describe("Pós-processamento + embalagem, por unidade"),
    embalagem: z.number().nonnegative().optional(),
    extras: z.array(z.object({ item: z.string(), valor: z.number().nonnegative() })).default([]),
    precos: z.record(slug, z.number().positive()).default({}).describe("Preço praticado por canal"),
  }),
  impressoes: z
    .array(
      z.object({
        data,
        resultado: z.enum(["ok", "ajustar", "falha"]),
        tempoRealMin: z.number().positive().optional(),
        gramasReais: z.number().positive().optional(),
        perfil: slug.optional(),
        notas: z.string().optional(),
      })
    )
    .default([]),
  notas: z.string().optional(),
});
export type Produto = z.infer<typeof produtoSchema>;
export type ProdutoInput = z.input<typeof produtoSchema>;
