"use server";

import { z } from "zod";
import { dbSessao, usuarioAtual } from "@/lib/db/servidor";
import { gerarObjeto } from "@/lib/ia";
import type { PostSocial } from "@/lib/loja/tipos";
import { limparHashtags } from "@/lib/social/hashtags";
import { FUSO_PADRAO, horaLocalNoFuso, payloadZernio, problemasParaPublicar } from "@/lib/social/posts";
import { apagarPostZernio, consultarPostZernio, contasInstagram, criarPostZernio, zernioConfigurado, type ContaZernio } from "@/lib/social/zernio";

/* Server actions of /admin/social. Publishing goes through Zernio (ZERNIO_API_KEY, server only);
   without it the page uses the manual flow (copy caption, download media, mark as published). */

async function exigirAdmin() {
  const { admin } = await usuarioAtual();
  if (!admin) throw new Error("Sem acesso");
}

type ConfigIG = { zernio_account_id?: string; zernio_account_name?: string; timezone?: string };

async function configInstagram() {
  const db = await dbSessao();
  const { data } = await db.from("channel_connections").select("settings").eq("channel", "instagram").maybeSingle();
  return (data?.settings ?? {}) as ConfigIG;
}

export type RespostaContas = { ok: true; configurado: boolean; contas: ContaZernio[]; escolhida: string | null } | { ok: false; erro: string };

export async function listarContasZernio(): Promise<RespostaContas> {
  await exigirAdmin();
  if (!zernioConfigurado()) return { ok: true, configurado: false, contas: [], escolhida: null };
  const r = await contasInstagram();
  if (!r.ok) return r;
  const cfg = await configInstagram();
  return { ok: true, configurado: true, contas: r.contas, escolhida: cfg.zernio_account_id ?? null };
}

/** Saves the Zernio Instagram account used to publish (channel_connections 'instagram'). */
export async function escolherContaZernio(conta: { id: string; usuario: string } | null): Promise<{ ok: boolean; erro?: string }> {
  await exigirAdmin();
  const db = await dbSessao();
  const { data } = await db.from("channel_connections").select("settings").eq("channel", "instagram").maybeSingle();
  const settings = { ...((data?.settings ?? {}) as Record<string, unknown>), zernio_account_id: conta?.id ?? null, zernio_account_name: conta?.usuario ?? null };
  const { error } = await db.from("channel_connections").upsert(
    {
      channel: "instagram",
      status: conta ? "connected" : "disconnected",
      account_name: conta ? `@${conta.usuario.replace(/^@/, "")}` : null,
      shop_id: conta?.id ?? null,
      connected_at: conta ? new Date().toISOString() : null,
      last_error: null,
      settings,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "channel" }
  );
  return error ? { ok: false, erro: error.message } : { ok: true };
}

async function contaParaPublicar(): Promise<{ id: string } | { erro: string }> {
  const cfg = await configInstagram();
  if (cfg.zernio_account_id) return { id: cfg.zernio_account_id };
  const r = await contasInstagram();
  if (!r.ok) return { erro: r.erro };
  if (r.contas.length === 1) return { id: r.contas[0].id };
  return { erro: r.contas.length ? "Escolha a conta do Instagram na aba Conta." : "Nenhuma conta do Instagram conectada no Zernio." };
}

export type RespostaPublicar = { ok: true; post: PostSocial; aviso?: string } | { ok: false; erro: string };

/** Publishes now, or schedules on Zernio when the post has a future scheduled_at and `agendar` is true. */
export async function publicarViaZernio(id: string, agendar: boolean): Promise<RespostaPublicar> {
  await exigirAdmin();
  if (!zernioConfigurado()) return { ok: false, erro: "Configure ZERNIO_API_KEY na Vercel para publicar automaticamente, ou use “Publicar manualmente”." };
  const db = await dbSessao();
  const { data: post, error } = await db.from("social_posts").select("*").eq("id", id).maybeSingle();
  if (error || !post) return { ok: false, erro: error?.message ?? "Post não encontrado." };
  const p = post as PostSocial;
  if (p.status === "publicado") return { ok: false, erro: "Este post já foi publicado." };
  const problemas = problemasParaPublicar(p);
  if (problemas.length) return { ok: false, erro: problemas.join(" ") };
  if (p.media.some((m) => !/^https:\/\//.test(m))) return { ok: false, erro: "As mídias precisam ser links públicos (https)." };
  const conta = await contaParaPublicar();
  if ("erro" in conta) return { ok: false, erro: conta.erro };

  let agenda: { quando: string; fuso: string } | null = null;
  if (agendar) {
    if (!p.scheduled_at || Date.parse(p.scheduled_at) < Date.now() + 60_000) return { ok: false, erro: "Escolha uma data/hora futura para agendar." };
    const fuso = (await configInstagram()).timezone || FUSO_PADRAO;
    agenda = { quando: horaLocalNoFuso(p.scheduled_at, fuso), fuso };
  }
  // A post already scheduled on Zernio is replaced (cancel, then create again).
  if (p.external_id && p.status === "agendado" && !/^https?:/.test(p.external_id)) await apagarPostZernio(p.external_id);

  const r = await criarPostZernio(payloadZernio(p, conta.id, agenda));
  const agora = new Date().toISOString();
  const mudanca = r.ok
    ? agenda
      ? { status: "agendado", external_id: r.id, error: null, updated_at: agora }
      : { status: "publicado", external_id: r.id, published_at: agora, error: null, updated_at: agora }
    : { status: "falhou", error: r.erro.slice(0, 500), updated_at: agora };
  const { data: novo, error: e2 } = await db.from("social_posts").update(mudanca).eq("id", id).select("*").single();
  if (!r.ok) return { ok: false, erro: r.erro };
  if (e2) return { ok: false, erro: `Enviado ao Zernio, mas não salvou aqui: ${e2.message}` };
  return { ok: true, post: novo as PostSocial, aviso: !agenda && r.status && r.status !== "published" ? `Zernio: ${r.status}. Confira em alguns minutos (botão Atualizar status).` : undefined };
}

/** Reads the post status on Zernio (scheduled → published / failed). */
export async function atualizarStatusZernio(id: string): Promise<RespostaPublicar> {
  await exigirAdmin();
  const db = await dbSessao();
  const { data: post } = await db.from("social_posts").select("*").eq("id", id).maybeSingle();
  const p = post as PostSocial | null;
  if (!p?.external_id || /^https?:/.test(p.external_id)) return { ok: false, erro: "Este post não foi enviado pelo Zernio." };
  if (!zernioConfigurado()) return { ok: false, erro: "ZERNIO_API_KEY não configurada." };
  const r = await consultarPostZernio(p.external_id);
  if (!r.ok) return { ok: false, erro: r.erro };
  const s = (r.status ?? "").toLowerCase();
  const agora = new Date().toISOString();
  const mudanca =
    s === "published" ? { status: "publicado", published_at: p.published_at ?? agora, error: null, updated_at: agora } : s === "failed" || s === "error" ? { status: "falhou", error: r.erroPlataforma ?? "Falhou no Instagram", updated_at: agora } : null;
  if (!mudanca) return { ok: true, post: p, aviso: `Status no Zernio: ${r.status ?? "desconhecido"}.` };
  const { data } = await db.from("social_posts").update(mudanca).eq("id", id).select("*").single();
  return { ok: true, post: (data as PostSocial) ?? p, aviso: r.url ? `Link: ${r.url}` : undefined };
}

/** Cancels a post scheduled on Zernio; it goes back to draft. */
export async function cancelarAgendamentoZernio(id: string): Promise<RespostaPublicar> {
  await exigirAdmin();
  const db = await dbSessao();
  const { data: post } = await db.from("social_posts").select("*").eq("id", id).maybeSingle();
  const p = post as PostSocial | null;
  if (!p) return { ok: false, erro: "Post não encontrado." };
  if (p.external_id && !/^https?:/.test(p.external_id) && zernioConfigurado()) {
    const r = await apagarPostZernio(p.external_id);
    if (!r.ok) return { ok: false, erro: r.erro ?? "Zernio recusou cancelar." };
  }
  const { data, error } = await db.from("social_posts").update({ status: "rascunho", external_id: null, updated_at: new Date().toISOString() }).eq("id", id).select("*").single();
  if (error) return { ok: false, erro: error.message };
  return { ok: true, post: data as PostSocial };
}

const legendaSchema = z.object({
  legenda: z.string().describe("Instagram caption in English: hook, 2–4 short lines with emoji, call to action (link in bio / DM to order). No hashtags"),
  hashtags: z.array(z.string()).describe("20 to 30 hashtags without #, mixing broad 3D printing tags and niche tags for this product"),
});

/** AI caption + hashtags for a post (from the product or a short brief). */
export async function gerarLegendaIA({ produto, pedido, tipo }: { produto?: { name: string; subtitle?: string | null; description?: string | null; highlights?: string[]; price?: number | null } | null; pedido?: string; tipo: PostSocial["kind"] }): Promise<{ ok: true; legenda: string; hashtags: string[] } | { ok: false; erro: string }> {
  await exigirAdmin();
  const partes = [
    `Post type: ${tipo}`,
    produto ? `Product: ${produto.name}${produto.subtitle ? ` — ${produto.subtitle}` : ""}` : "",
    produto?.price ? `Price: $${Number(produto.price).toFixed(2)}` : "",
    produto?.highlights?.length ? `Highlights: ${produto.highlights.join("; ")}` : "",
    produto?.description ? `Description: ${produto.description.slice(0, 1500)}` : "",
    pedido ? `Owner's brief: ${pedido.slice(0, 800)}` : "",
  ].filter(Boolean);
  if (partes.length < 2) return { ok: false, erro: "Escolha um produto ou escreva sobre o que é o post." };
  const r = await gerarObjeto(legendaSchema, {
    system: "You write Instagram captions for Prophecy Studio, a small Florida shop selling 3D printed decor, figures and gifts made to order. American English, friendly and punchy, never invent facts, prices or discounts.",
    prompt: partes.join("\n"),
    maxOutputTokens: 1200,
    rotulo: "social-legenda",
  });
  if (!r.ok) return { ok: false, erro: r.erro };
  return { ok: true, legenda: r.output.legenda.replace(/(^|\s)#[\p{L}\p{N}_]+/gu, "").trim(), hashtags: limparHashtags(r.output.hashtags) };
}

/** Saves the posting time zone used when scheduling on Zernio. */
export async function salvarFuso(fuso: string): Promise<{ ok: boolean; erro?: string }> {
  await exigirAdmin();
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: fuso });
  } catch {
    return { ok: false, erro: "Fuso inválido." };
  }
  const db = await dbSessao();
  const { data } = await db.from("channel_connections").select("settings,status").eq("channel", "instagram").maybeSingle();
  const settings = { ...((data?.settings ?? {}) as Record<string, unknown>), timezone: fuso };
  const { error } = await db.from("channel_connections").upsert({ channel: "instagram", status: (data?.status as string) ?? "disconnected", settings, updated_at: new Date().toISOString() }, { onConflict: "channel" });
  return error ? { ok: false, erro: error.message } : { ok: true };
}
