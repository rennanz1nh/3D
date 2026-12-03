import type { Metadata } from "next";
import { ConecteConta } from "@/components/admin/canais/ConecteConta";
import { PublicarProduto } from "@/components/admin/canais/PublicarProduto";
import type { ProdutoAnuncio } from "@/lib/canais/anuncio";
import { INFO_CANAIS } from "@/lib/canais/info";
import { carregarConexao } from "@/lib/canais/painel";
import type { CanalVenda } from "@/lib/canais/tipos";
import { dbSessao } from "@/lib/db/servidor";

export const metadata: Metadata = { title: "Publicar no canal" };
export const dynamic = "force-dynamic";

export default async function PublicarCanal({ params }: { params: Promise<{ canal: string }> }) {
  const canal = (await params).canal as CanalVenda;
  const info = INFO_CANAIS[canal];
  const cx = await carregarConexao(canal);
  if (cx?.status !== "connected" && cx?.status !== "error") return <ConecteConta info={info} />;
  const db = await dbSessao();
  const { data } = await db
    .from("store_products")
    .select("id, slug, name, subtitle, description, highlights, price, sale_price, sku, tags, material, colors, width_mm, depth_mm, height_mm, weight_g, images, made_to_order, production_days, channel_ids, status")
    .neq("status", "archived")
    .order("name");
  const acrescimo = Number(cx.settings?.acrescimo_preco_pct ?? 0) || 0;
  return (
    <>
      <p className="mb-4 text-[13px] text-muted">
        Monta título, descrição, tags e preço de um produto da loja dentro dos limites do {info.nome}. A publicação direto pela API ainda não está ligada: copie os campos no formulário do canal e vincule o ID do anúncio.
      </p>
      <PublicarProduto canal={canal} nomeCanal={info.nome} produtos={(data ?? []) as ProdutoAnuncio[]} acrescimoPct={acrescimo} />
    </>
  );
}
