import type { Metadata } from "next";
import { Stat } from "@/components/shell/PageHeader";
import { ConecteConta } from "@/components/admin/canais/ConecteConta";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { dataHora } from "@/lib/canais/formato";
import { INFO_CANAIS } from "@/lib/canais/info";
import { carregarConexao } from "@/lib/canais/painel";
import type { CanalVenda } from "@/lib/canais/tipos";
import { dbSessao } from "@/lib/db/servidor";
import type { Pedido } from "@/lib/loja/tipos";
import { formatUSD } from "@/lib/utils";

export const metadata: Metadata = { title: "Pedidos do canal" };
export const dynamic = "force-dynamic";

const COR: Record<string, "good" | "warn" | "bad" | "muted" | "default"> = { novo: "warn", imprimindo: "default", pronto: "default", enviado: "good", entregue: "good", cancelado: "bad", reembolsado: "bad" };

export default async function PedidosCanal({ params }: { params: Promise<{ canal: string }> }) {
  const canal = (await params).canal as CanalVenda;
  const info = INFO_CANAIS[canal];
  const cx = await carregarConexao(canal);
  const db = await dbSessao();
  const { data } = await db
    .from("orders")
    .select("id, order_number, channel_order_id, status, payment_status, customer_name, country, total, fees, placed_at, tracking_number")
    .eq("channel", info.canalPedido)
    .order("placed_at", { ascending: false })
    .limit(200);
  const pedidos = (data ?? []) as Pick<Pedido, "id" | "order_number" | "channel_order_id" | "status" | "payment_status" | "customer_name" | "country" | "total" | "fees" | "placed_at" | "tracking_number">[];
  if (cx?.status !== "connected" && cx?.status !== "error" && !pedidos.length)
    return <ConecteConta info={info} texto={`Os pedidos do ${info.nome} aparecem aqui sozinhos (a cada 15 minutos) depois que a conta for conectada.`} />;

  const validos = pedidos.filter((p) => p.status !== "cancelado" && p.status !== "reembolsado");
  const abertos = pedidos.filter((p) => p.status === "novo" || p.status === "imprimindo" || p.status === "pronto");
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Pedidos" value={pedidos.length} hint="últimos 200" />
        <Stat label="Para produzir/enviar" value={abertos.length} />
        <Stat label="Receita" value={formatUSD(validos.reduce((s, p) => s + Number(p.total), 0))} hint="sem cancelados" />
        <Stat label="Taxas do canal" value={formatUSD(validos.reduce((s, p) => s + Number(p.fees ?? 0), 0))} hint="quando o canal informa" />
      </div>
      <div className="rounded-xl border border-line bg-surface">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Pedido</TableHead>
              <TableHead>Data</TableHead>
              <TableHead>Cliente</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Total</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pedidos.map((p) => (
              <TableRow key={p.id}>
                <TableCell>
                  <span className="font-semibold">#{p.order_number}</span>
                  <span className="v2-mono block text-[11px] text-muted">{p.channel_order_id}</span>
                </TableCell>
                <TableCell className="whitespace-nowrap text-muted">{dataHora(p.placed_at)}</TableCell>
                <TableCell className="max-w-[180px] truncate">{p.customer_name ?? "—"}{p.country && p.country !== "US" ? ` · ${p.country}` : ""}</TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    <Badge variant={COR[p.status] ?? "muted"}>{p.status}</Badge>
                    {p.payment_status !== "pago" && <Badge variant="warn">{p.payment_status}</Badge>}
                  </div>
                </TableCell>
                <TableCell className="text-right font-semibold">{formatUSD(Number(p.total))}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {!pedidos.length && <p className="px-4 py-8 text-center text-[13px] text-muted">Nenhum pedido importado ainda. Use “Sincronizar agora” ou espere o próximo ciclo de 15 minutos.</p>}
      </div>
      <p className="text-[12px] text-muted">Para mudar status, rastreio e produção, abra o pedido em Pedidos. A sincronização nunca volta o status que o estúdio definiu; só avança para enviado/entregue ou marca cancelado/reembolsado.</p>
    </div>
  );
}
