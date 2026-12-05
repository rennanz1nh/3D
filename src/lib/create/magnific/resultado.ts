import { decode } from "@toon-format/toon";

/**
 * Leitura das respostas do MCP do Magnific (saldo, custo, identificadores, estado da criação).
 * Portado do Cosmetic Marketplace. Puro: sem I/O, com teste.
 */

export class ErroMagnific extends Error {}

type RespostaFerramenta = { content?: { type?: string; text?: string }[]; structuredContent?: unknown; isError?: boolean };

const obj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const txt = (v: unknown): string | undefined => (typeof v === "string" && v ? v : undefined);
const num = (v: unknown): number | undefined => (typeof v === "number" && Number.isFinite(v) ? v : undefined);

/** O Magnific responde as chamadas pequenas em JSON e as listas grandes em TOON (texto compacto). */
export function lerPayload(resultado: RespostaFerramenta): unknown {
  const texto = (resultado.content ?? [])
    .filter((c) => c.type === "text" && typeof c.text === "string")
    .map((c) => c.text)
    .join("\n")
    .trim();
  if (resultado.isError) throw new ErroMagnific(texto || "O Magnific recusou o pedido.");
  if (obj(resultado.structuredContent)) return resultado.structuredContent;
  if (!texto) return {};
  try {
    return JSON.parse(texto);
  } catch {
    try {
      return decode(texto);
    } catch {
      return texto;
    }
  }
}

export type Saldo = { disponivel: number; total: number | null; gasto: number | null; plano: string | null };

export function lerSaldo(payload: unknown): Saldo {
  const p = obj(payload) ? payload : {};
  const creditos = obj(p.credits) ? p.credits : {};
  const disponivel = num(creditos.available);
  if (disponivel === undefined) throw new ErroMagnific("O Magnific não informou o saldo de créditos.");
  return {
    disponivel,
    total: num(creditos.totalPlan) ?? null,
    gasto: num(creditos.spent) ?? null,
    plano: txt(obj(p.plan) ? p.plan.productName : undefined) ?? null,
  };
}

export type Custo = { creditos: number; exato: boolean };

export function lerCusto(payload: unknown): Custo {
  const p = obj(payload) ? payload : {};
  const creditos = num(p.credits);
  if (creditos === undefined) throw new ErroMagnific("O Magnific não informou o custo.");
  return { creditos, exato: p.certainty === "exact" };
}

/** Todo identificador de criação citado numa resposta (geração na fila, upload, busca). */
export function lerIdentificadores(payload: unknown): string[] {
  const achados = new Set<string>();
  const andar = (v: unknown) => {
    if (Array.isArray(v)) return v.forEach(andar);
    if (!obj(v)) return;
    for (const [chave, valor] of Object.entries(v)) {
      if ((chave === "identifier" || chave === "creationIdentifier") && txt(valor)) achados.add(valor as string);
      else if (chave === "identifiers" && Array.isArray(valor)) valor.forEach((x) => txt(x) && achados.add(x as string));
      else andar(valor);
    }
  };
  andar(payload);
  return [...achados];
}

export function pastaPorNome(payload: unknown, nome: string): string | undefined {
  const itens = obj(payload) && Array.isArray(payload.items) ? payload.items : [];
  const achou = itens.find((i) => obj(i) && i.name === nome);
  return obj(achou) ? txt(achou.reference) : undefined;
}

export function lerReferencia(payload: unknown): string | undefined {
  if (!obj(payload)) return undefined;
  if (txt(payload.reference)) return payload.reference as string;
  for (const v of Object.values(payload)) {
    const dentro = Array.isArray(v) ? v[0] : v;
    const ref = obj(dentro) ? lerReferencia(dentro) : undefined;
    if (ref) return ref;
  }
  return undefined;
}

export type EstadoCriacao = "pronta" | "falhou" | "fazendo";

export function lerEstado(status: unknown): EstadoCriacao {
  const s = typeof status === "string" ? status.toLowerCase() : "";
  if (/complet|done|success|ready|finish/.test(s)) return "pronta";
  if (/fail|error|reject|cancel|block/.test(s)) return "falhou";
  return "fazendo";
}

/** URL pronta de uma resposta de creation_status (results.url) ou de uma criação já salva. */
export function lerUrl(payload: unknown): string | undefined {
  if (!obj(payload)) return undefined;
  const results = obj(payload.results) ? payload.results : {};
  return txt(results.url) ?? txt(payload.url);
}
