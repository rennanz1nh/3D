/**
 * The bridge between a store product and the 7-art pipeline of Create: turns the product draft
 * (plus what the Especificações tab filled in) into the brief the prompts and the canvas templates
 * read. Pure, tested.
 */

import { briefVazio, type BriefEsteira } from "@/lib/create/esteira";
import { lerSpecs } from "@/lib/loja/specs";
import { lerNumero } from "./texto";
import type { RascunhoProduto } from "./produto";

const txt = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const lista = (v: unknown) =>
  (Array.isArray(v) ? v.map((x) => String(x ?? "")) : txt(v).split("\n")).map((x) => x.trim()).filter(Boolean);
const linhas = (s: string) => s.split("\n").map((l) => l.trim()).filter(Boolean);
/** Campo "sim/não" das Especificações: em branco quer dizer "deixa a esteira decidir". */
const simNao = (v: unknown) => {
  const t = txt(v).toLowerCase();
  if (/^(yes|sim|true)$/.test(t)) return true;
  if (/^(no|não|nao|false)$/.test(t)) return false;
  return null;
};

export function briefDoRascunho(r: RascunhoProduto, extra: { handle?: string; loja?: string } = {}): BriefEsteira {
  const valores = lerSpecs(r.marketplace_specs).valores ?? {};
  const preco = lerNumero(r.price);
  const promo = lerNumero(r.sale_price);
  const v = briefVazio();
  return {
    nome: r.name.trim(),
    tipoPeca: txt(valores.item_type),
    material: r.material.trim() || v.material,
    acabamento: r.finish.trim(),
    cores: r.colors.filter(Boolean),
    tamanho: r.size_label.trim(),
    larguraMm: lerNumero(r.width_mm),
    alturaMm: lerNumero(r.height_mm),
    destaques: linhas(r.highlights),
    selos: lista(valores.seals),
    diferenciais: lista(valores.differentials),
    usos: lista(valores.use_cases),
    comPessoa: simNao(valores.art_person),
    perfeitoPara: lista(valores.perfect_for),
    ambientes: lista(valores.room),
    tema: txt(valores.theme),
    estilo: txt(valores.style),
    slogan: txt(valores.slogan) || r.subtitle.trim(),
    presente: txt(valores.gift_line),
    preco,
    precoPromo: promo != null && preco != null && promo < preco ? promo : null,
    diasProducao: lerNumero(r.production_days) ?? v.diasProducao,
    handle: extra.handle?.trim() ?? "",
    loja: extra.loja?.trim() || v.loja,
  };
}
