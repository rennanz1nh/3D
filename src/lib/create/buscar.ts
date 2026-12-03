import "server-only";
import { detectarSite, idMakerWorld, idPrintables } from "./campos";
import { lerJsonApi, lerPagina, paginaBloqueada, type Parcial } from "./fonte";

/* Fetches a model page from the server. Tries the site's public JSON first (MakerWorld design API,
   Printables GraphQL), then the HTML page with normal browser headers. Sites behind Cloudflare
   usually answer 403 "Just a moment…" to servers: then `bloqueado` is true and the owner pastes the
   page text (or a screenshot) instead. */

const CABECALHOS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  "Accept-Language": "en-US,en;q=0.9",
};
const MAX_BYTES = 4_000_000;

/** Only public web hosts (no localhost / private networks / bare IPs). */
export function hostPublico(url: string) {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return false;
  const h = u.hostname.toLowerCase();
  if (!h.includes(".") || h.endsWith(".local") || h.endsWith(".internal") || h === "localhost") return false;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(h) || h.startsWith("[")) return false;
  return true;
}

async function baixar(url: string, init: RequestInit = {}): Promise<{ status: number; texto: string; url: string }> {
  let atual = url;
  for (let i = 0; i < 4; i++) {
    if (!hostPublico(atual)) throw new Error("Endereço não permitido");
    const r = await fetch(atual, { ...init, headers: { ...CABECALHOS, ...init.headers }, redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(12_000) });
    const destino = r.headers.get("location");
    if (r.status >= 300 && r.status < 400 && destino) {
      atual = new URL(destino, atual).toString();
      continue;
    }
    const tamanho = Number(r.headers.get("content-length") ?? 0);
    if (tamanho > MAX_BYTES) throw new Error("Página grande demais");
    const buf = new Uint8Array(await r.arrayBuffer());
    return { status: r.status, texto: new TextDecoder().decode(buf.slice(0, MAX_BYTES)), url: atual };
  }
  throw new Error("Redirecionamentos demais");
}

export type ResultadoBusca = { dados: Parcial; texto: string; bloqueado: boolean; origens: string[]; erro?: string };

const juntar = (a: Parcial, b: Parcial | null) => {
  if (!b) return a;
  const r = { ...a } as Record<string, unknown>;
  for (const [k, v] of Object.entries(b)) if ((r[k] == null || r[k] === "" || (Array.isArray(r[k]) && !(r[k] as unknown[]).length)) && v != null && v !== "") r[k] = v;
  return r as Parcial;
};

async function apiMakerWorld(id: string, url: string) {
  const r = await baixar(`https://makerworld.com/api/v1/design-service/design/${id}`, { headers: { Accept: "application/json", Referer: url } });
  if (r.status !== 200) return null;
  try {
    return lerJsonApi(JSON.parse(r.texto), url);
  } catch {
    return null;
  }
}

const QUERY_PRINTABLES = `query Print($id: ID!) { print(id: $id) { id name summary description printDuration weight user { publicUsername } license { name abbreviation } image { filePath } tags { name } } }`;

async function apiPrintables(id: string, url: string) {
  const r = await baixar("https://api.printables.com/graphql/", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json", Origin: "https://www.printables.com", Referer: url },
    body: JSON.stringify({ operationName: "Print", query: QUERY_PRINTABLES, variables: { id } }),
  });
  if (r.status !== 200) return null;
  try {
    return lerJsonApi(JSON.parse(r.texto), url);
  } catch {
    return null;
  }
}

export async function buscarFonte(url: string): Promise<ResultadoBusca> {
  const site = detectarSite(url);
  let dados: Parcial = { url, site };
  const origens: string[] = [];
  let texto = "";
  let bloqueado = false;
  let erro: string | undefined;

  try {
    const mw = site === "makerworld" ? idMakerWorld(url) : null;
    const pr = site === "printables" ? idPrintables(url) : null;
    const api = mw ? await apiMakerWorld(mw, url) : pr ? await apiPrintables(pr, url) : null;
    if (api?.nome) {
      dados = juntar(dados, api);
      origens.push(mw ? "API do MakerWorld" : "API do Printables");
      texto = api.descricaoFonte ?? "";
    }
  } catch {
    // fall through to the HTML page
  }

  try {
    const r = await baixar(url, { headers: { Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8" } });
    if (paginaBloqueada(r.status, r.texto)) bloqueado = true;
    else if (r.status >= 400) erro = `A página respondeu ${r.status}.`;
    else {
      const p = lerPagina(r.texto, url);
      dados = juntar(dados, p.dados);
      origens.push("página");
      texto = [texto, p.texto].filter(Boolean).join("\n\n").slice(0, 14000);
    }
  } catch (e) {
    erro = (e as Error).name === "TimeoutError" ? "A página demorou demais para responder." : `Não foi possível abrir a página (${(e as Error).message}).`;
  }
  // The API answered: the page block does not matter.
  if (origens.length) bloqueado = false;
  return { dados, texto, bloqueado, origens, erro: origens.length ? undefined : erro };
}
