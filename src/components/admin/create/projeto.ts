"use client";

import { dbNavegador } from "@/lib/db/cliente";
import { dadosDoJson, dadosVazios, type DadosFonte } from "@/lib/create/campos";
import { copyDoJson, copyVazio, type CopyProjeto } from "@/lib/create/copy";
import { briefDoJson, copyComBrief, dadosComBrief, type BriefEsteira } from "@/lib/create/esteira";
import type { ArteProjeto } from "@/lib/create/artes";
import type { ProjetoCreate } from "@/lib/loja/tipos";

/* State of one Esteira project and how it maps to prophecy_3d.create_projects. */

export type AjustesArte = { removerFundo: boolean; tolerancia: number; handle: string };
export const AJUSTES_PADRAO: AjustesArte = { removerFundo: false, tolerancia: 40, handle: "" };

export type EstadoEsteira = {
  id: string | null;
  dados: DadosFonte;
  fotoUrl: string | null;
  artes: ArteProjeto[];
  copy: CopyProjeto;
  productId: string | null;
  ajustes: AjustesArte;
  /** Brief of the product this project was born from (source_data._brief), kept as it is. */
  brief: BriefEsteira | null;
};

export const estadoInicial = (): EstadoEsteira => ({ id: null, dados: dadosVazios(), fotoUrl: null, artes: [], copy: copyVazio(), productId: null, ajustes: { ...AJUSTES_PADRAO }, brief: null });

/** Project progress, saved in create_projects.status. */
export function statusDoEstado(e: EstadoEsteira) {
  if (e.productId) return "produto";
  if (e.copy.titulo) return "texto";
  if (e.artes.length) return "artes";
  if (e.fotoUrl) return "foto";
  return "rascunho";
}

export const ROTULO_STATUS_PROJETO: Record<string, string> = { rascunho: "Rascunho", foto: "Com foto", artes: "Artes prontas", texto: "Texto pronto", produto: "Produto criado" };

export function linhaDoEstado(e: EstadoEsteira) {
  return {
    title: e.dados.nome.trim() || e.copy.titulo.trim() || "Projeto sem nome",
    source_url: e.dados.url || null,
    // O brief do produto volta inteiro: salvar aqui não pode apagar o que veio da página do produto.
    source_data: { ...e.dados, _ajustes: e.ajustes, ...(e.brief ? { _brief: e.brief } : {}) },
    base_image: e.fotoUrl,
    arts: e.artes,
    copy: e.copy,
    product_id: e.productId,
    status: statusDoEstado(e),
    updated_at: new Date().toISOString(),
  };
}

export function estadoDaLinha(p: ProjetoCreate): EstadoEsteira {
  const sd = (p.source_data ?? {}) as Record<string, unknown>;
  const aj = (sd._ajustes ?? {}) as Partial<AjustesArte>;
  // Projeto nascido na página de um produto: os campos vêm do brief (nome, preço, medidas, frases).
  const brief = briefDoJson(sd);
  return {
    id: p.id,
    dados: dadosComBrief(dadosDoJson(sd, p.source_url ?? ""), brief),
    fotoUrl: p.base_image,
    artes: Array.isArray(p.arts) ? (p.arts as ArteProjeto[]).filter((a) => a && typeof a.url === "string") : [],
    copy: copyComBrief(copyDoJson(p.copy), brief),
    productId: p.product_id,
    ajustes: { ...AJUSTES_PADRAO, ...aj, handle: aj.handle || brief?.handle || "" },
    brief,
  };
}

export async function carregarProjeto(id: string) {
  const { data, error } = await dbNavegador().from("create_projects").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? estadoDaLinha(data as ProjetoCreate) : null;
}

/** Inserts (no id yet) or updates the project; returns its id. */
export async function salvarProjeto(e: EstadoEsteira): Promise<string> {
  const db = dbNavegador();
  const linha = linhaDoEstado(e);
  if (e.id) {
    const { error } = await db.from("create_projects").update(linha).eq("id", e.id);
    if (error) throw new Error(error.message);
    return e.id;
  }
  const { data, error } = await db.from("create_projects").insert(linha).select("id").single();
  if (error) throw new Error(error.message);
  return (data as { id: string }).id;
}

/** Instagram handle of the store (site_settings.instagram) for the arts. */
export async function handleDaLoja() {
  const { data } = await dbNavegador().from("site_settings").select("instagram").limit(1).maybeSingle();
  const ig = (data as { instagram?: string | null } | null)?.instagram?.trim();
  if (!ig) return "";
  const m = /instagram\.com\/([^/?#]+)/i.exec(ig);
  return `@${(m ? m[1] : ig).replace(/^@/, "")}`;
}
