import "server-only";
import { carregarFilamentos, carregarProdutos, getCanais, getConfig } from "@/lib/catalogo";
import { modeloImportavel, type ModeloImportavel } from "./produto";

/** Studio models (catalogo/ + created on the site) ready for "Importar de um Modelo 3D". Never throws. */
export async function carregarModelosImportaveis(): Promise<ModeloImportavel[]> {
  try {
    const [produtos, filamentos] = await Promise.all([carregarProdutos(), carregarFilamentos()]);
    const config = getConfig();
    const canais = getCanais();
    const direta = canais.find((c) => c.id === "venda-direta") ?? canais[0] ?? null;
    return produtos.map((p) => modeloImportavel(p, filamentos, config, direta));
  } catch (e) {
    console.warn("Modelos do estúdio indisponíveis:", (e as Error).message);
    return [];
  }
}

/** Fee tables (catalogo/canais.json) for the order form's fee estimate. */
export function carregarCanaisTaxa() {
  try {
    return getCanais();
  } catch {
    return [];
  }
}
