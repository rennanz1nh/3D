import type { Metadata } from "next";
/* eslint-disable @next/next/no-img-element */
import { Stat } from "@/components/shell/PageHeader";
import { ConecteConta } from "@/components/admin/canais/ConecteConta";
import { VinculoAnuncio } from "@/components/admin/canais/VinculoAnuncio";
import { Badge } from "@/components/ui/badge";
import { INFO_CANAIS } from "@/lib/canais/info";
import { carregarConexao } from "@/lib/canais/painel";
import type { CanalVenda } from "@/lib/canais/tipos";
import { dbSessao } from "@/lib/db/servidor";
import { precoFinal, type ProdutoLoja } from "@/lib/loja/tipos";
import { formatUSD } from "@/lib/utils";

export const metadata: Metadata = { title: "Produtos do canal" };
export const dynamic = "force-dynamic";

type Linha = Pick<ProdutoLoja, "id" | "name" | "sku" | "price" | "sale_price" | "status" | "images" | "channel_ids">;

export default async function ProdutosCanal({ params }: { params: Promise<{ canal: string }> }) {
  const canal = (await params).canal as CanalVenda;
  const info = INFO_CANAIS[canal];
  const cx = await carregarConexao(canal);
  if (cx?.status !== "connected" && cx?.status !== "error") return <ConecteConta info={info} />;

  const db = await dbSessao();
  const { data } = await db.from("store_products").select("id, name, sku, price, sale_price, status, images, channel_ids").neq("status", "archived").order("name");
  const produtos = (data ?? []) as Linha[];
  const vinculados = produtos.filter((p) => p.channel_ids?.[canal]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Stat label="Produtos da loja" value={produtos.length} hint="ativos e rascunhos" />
        <Stat label={`No ${info.nome}`} value={vinculados.length} hint="com ID do anúncio vinculado" />
        <Stat label="Faltando" value={produtos.length - vinculados.length} hint={`use a aba Site → ${info.nome}`} className="col-span-2 lg:col-span-1" />
      </div>
      <p className="text-[12.5px] text-muted">
        O ID do anúncio liga o produto da loja ao anúncio no {info.nome}: é assim que os itens dos pedidos importados encontram o produto (além do SKU).
      </p>
      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        {produtos.map((p) => (
          <div key={p.id} className="flex flex-col gap-2 border-b border-line px-4 py-3 last:border-0 sm:flex-row sm:items-center sm:gap-4">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              {p.images?.[0] ? <img src={p.images[0]} alt="" className="h-10 w-10 shrink-0 rounded-md border border-line object-cover" /> : <span className="h-10 w-10 shrink-0 rounded-md border border-line bg-surface-2" />}
              <div className="min-w-0">
                <p className="truncate text-[13.5px] font-semibold">{p.name}</p>
                <p className="flex flex-wrap items-center gap-1.5 text-[12px] text-muted">
                  <span className="v2-mono">{p.sku ?? "sem SKU"}</span> · {formatUSD(precoFinal(p))}
                  {p.status !== "active" && <Badge variant="muted">{p.status}</Badge>}
                  {p.channel_ids?.[canal] ? <Badge variant="good">vinculado</Badge> : <Badge variant="outline">sem anúncio</Badge>}
                </p>
              </div>
            </div>
            <div className="sm:w-64">
              <VinculoAnuncio produtoId={p.id} canal={canal} valor={p.channel_ids?.[canal] ?? null} />
            </div>
          </div>
        ))}
        {!produtos.length && <p className="px-4 py-8 text-center text-[13px] text-muted">Nenhum produto na loja ainda.</p>}
      </div>
    </div>
  );
}
