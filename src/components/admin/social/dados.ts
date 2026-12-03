"use client";

import { dbNavegador } from "@/lib/db/cliente";
import { gruposDasConfiguracoes, type GrupoHashtag } from "@/lib/social/hashtags";
import type { ConexaoCanal, PostSocial, ProdutoLoja } from "@/lib/loja/tipos";

/* Browser reads/writes of the Social Media pages (RLS: studio admins only). */

export type ProdutoResumo = Pick<ProdutoLoja, "id" | "name" | "slug" | "subtitle" | "description" | "highlights" | "hashtags" | "images" | "price" | "sale_price" | "made_to_order" | "status" | "store_visible">;
const COLUNAS_PRODUTO = "id,name,slug,subtitle,description,highlights,hashtags,images,price,sale_price,made_to_order,status,store_visible";

export async function carregarProdutosResumo(): Promise<ProdutoResumo[]> {
  const { data, error } = await dbNavegador().from("store_products").select(COLUNAS_PRODUTO).neq("status", "archived").order("updated_at", { ascending: false }).limit(500);
  if (error) throw new Error(error.message);
  return (data ?? []) as ProdutoResumo[];
}

export async function carregarConexaoInstagram(): Promise<ConexaoCanal | null> {
  const { data } = await dbNavegador().from("channel_connections").select("channel,status,account_name,shop_id,connected_at,last_sync_at,last_error,settings").eq("channel", "instagram").maybeSingle();
  return (data as ConexaoCanal | null) ?? null;
}

export async function carregarGrupos(): Promise<GrupoHashtag[]> {
  const c = await carregarConexaoInstagram();
  return gruposDasConfiguracoes(c?.settings ?? {});
}

/** Merges keys into channel_connections('instagram').settings (creates the row when missing). */
export async function salvarConfigInstagram(patch: Record<string, unknown>, extra: Partial<Pick<ConexaoCanal, "status" | "account_name" | "shop_id" | "connected_at" | "last_error">> = {}) {
  const db = dbNavegador();
  const atual = await carregarConexaoInstagram();
  const settings = { ...(atual?.settings ?? {}), ...patch };
  const { error } = await db.from("channel_connections").upsert({ channel: "instagram", status: atual?.status ?? "disconnected", ...extra, settings, updated_at: new Date().toISOString() }, { onConflict: "channel" });
  if (error) throw new Error(error.message);
  return settings;
}

export const salvarGrupos = (grupos: GrupoHashtag[]) => salvarConfigInstagram({ hashtag_groups: grupos });

export async function carregarPosts(): Promise<PostSocial[]> {
  const { data, error } = await dbNavegador().from("social_posts").select("*").eq("platform", "instagram").order("created_at", { ascending: false }).limit(500);
  if (error) throw new Error(error.message);
  return (data ?? []) as PostSocial[];
}
