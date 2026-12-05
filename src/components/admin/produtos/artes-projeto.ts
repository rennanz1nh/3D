"use client";

/* The link between a store product and the 7-art pipeline of Create: every product that gets arts
   has one row in prophecy_3d.create_projects with product_id = the product, so the same arts show
   up in /admin/create/projetos and in the product page. Browser client, admin session (RLS). */

import { dbNavegador } from "@/lib/db/cliente";
import type { ArteProjeto } from "@/lib/create/artes";
import type { BriefEsteira } from "@/lib/create/esteira";
import type { ProjetoCreate } from "@/lib/loja/tipos";

export type ProjetoDoProduto = { id: string; artes: ArteProjeto[]; criado: boolean };

const limparArtes = (bruto: unknown): ArteProjeto[] =>
  Array.isArray(bruto) ? (bruto as ArteProjeto[]).filter((a) => a && typeof a.url === "string" && typeof a.tipo === "string") : [];

/** The project of this product, if it already has one. */
export async function buscarProjetoDoProduto(productId: string): Promise<ProjetoDoProduto | null> {
  const { data, error } = await dbNavegador()
    .from("create_projects")
    .select("id, arts")
    .eq("product_id", productId)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const p = data as Pick<ProjetoCreate, "id" | "arts">;
  return { id: p.id, artes: limparArtes(p.arts), criado: false };
}

/** The project of this product, created on the spot when it is the first time. */
export async function garantirProjetoDoProduto(productId: string, titulo: string, brief?: BriefEsteira): Promise<ProjetoDoProduto> {
  const existente = await buscarProjetoDoProduto(productId);
  if (existente) return existente;
  const { data, error } = await dbNavegador()
    .from("create_projects")
    .insert({
      product_id: productId,
      title: titulo.trim() || "Produto sem nome",
      source_data: brief ? { _brief: brief } : {},
      arts: [],
      copy: {},
      status: "produto",
      updated_at: new Date().toISOString(),
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  return { id: (data as { id: string }).id, artes: [], criado: true };
}

/** Saves the arts (and the brief that made them) on the product's project. */
export async function salvarArtesDoProduto({ projetoId, titulo, artes, brief, fotoUrl }: { projetoId: string; titulo: string; artes: ArteProjeto[]; brief?: BriefEsteira; fotoUrl?: string | null }) {
  const { error } = await dbNavegador()
    .from("create_projects")
    .update({
      title: titulo.trim() || "Produto sem nome",
      arts: artes,
      base_image: fotoUrl ?? null,
      source_data: brief ? { _brief: brief } : {},
      status: "produto",
      updated_at: new Date().toISOString(),
    })
    .eq("id", projetoId);
  if (error) throw new Error(error.message);
}
