import type { Metadata } from "next";
import Link from "next/link";
import { Stat } from "@/components/shell/PageHeader";
import { ConecteConta } from "@/components/admin/canais/ConecteConta";
import { PassosConfiguracao } from "@/components/admin/canais/PassosConfiguracao";
import { Badge } from "@/components/ui/badge";
import { dataHora, diasAtras, haQuanto } from "@/lib/canais/formato";
import { INFO_CANAIS } from "@/lib/canais/info";
import { carregarConexao, envDefinidas, origemSite } from "@/lib/canais/painel";
import type { CanalVenda } from "@/lib/canais/tipos";
import { dbSessao } from "@/lib/db/servidor";
import { formatUSD } from "@/lib/utils";

export const metadata: Metadata = { title: "Canal" };
export const dynamic = "force-dynamic";

export default async function VisaoGeralCanal({ params }: { params: Promise<{ canal: string }> }) {
  const canal = (await params).canal as CanalVenda;
  const info = INFO_CANAIS[canal];
  const cx = await carregarConexao(canal);
  const env = envDefinidas(info.env.map((v) => v.nome));
  const origem = await origemSite();
  const conectado = cx?.status === "connected" || cx?.status === "error";

  if (!conectado)
    return (
      <div className="space-y-4">
        <ConecteConta info={info} texto={`${info.descricao} Siga os passos abaixo e clique em Conectar.`} />
        <PassosConfiguracao info={info} env={env} origem={origem} />
      </div>
    );

  const db = await dbSessao();
  const desde = diasAtras(30);
  const [{ data: pedidos }, { data: runs }] = await Promise.all([
    db.from("orders").select("id, order_number, channel_order_id, customer_name, total, status, placed_at").eq("channel", info.canalPedido).gte("placed_at", desde).order("placed_at", { ascending: false }).limit(500),
    db.from("cron_runs").select("job, started_at, status, message").in("job", ["pedidos-canais", "tokens"]).order("started_at", { ascending: false }).limit(10),
  ]);
  const validos = (pedidos ?? []).filter((p) => p.status !== "cancelado" && p.status !== "reembolsado");
  const receita = validos.reduce((s, p) => s + Number(p.total), 0);
  const resultadoDoCanal = (msg: string | null) => {
    try {
      const r = JSON.parse(msg ?? "{}")?.[canal];
      if (!r) return "—";
      if ("pulado" in r) return `pulado: ${r.pulado}`;
      if (r.ok === false) return `erro: ${r.erro}`;
      return "vistos" in r ? `${r.vistos} lidos · ${r.novos} novos · ${r.atualizados} atualizados` : "ok";
    } catch {
      return msg ?? "—";
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Vendas (30 dias)" value={formatUSD(receita)} hint={`${validos.length} pedido(s)`} />
        <Stat label="Ticket médio" value={validos.length ? formatUSD(receita / validos.length) : "—"} hint="últimos 30 dias" />
        <Stat label="Última sincronização" value={haQuanto(cx?.last_sync_at)} hint={dataHora(cx?.last_sync_at)} />
        <Stat label="Conectado em" value={dataHora(cx?.connected_at).split(",")[0]} hint={cx?.shop_id ? `ID ${cx.shop_id}` : undefined} />
      </div>

      {cx?.last_error && (
        <div className="rounded-lg border border-line bg-bad-bg px-3.5 py-2.5 text-[13px] text-bad">
          <b>Último erro:</b> {cx.last_error}
          {cx.status === "error" && <span className="block">Clique em Reconectar para autorizar de novo.</span>}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-line bg-surface">
          <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
            <h3 className="text-[14px] font-bold">Pedidos recentes</h3>
            <Link href={`/admin/canais/${canal}/pedidos`} className="text-[12.5px] font-semibold text-accent hover:underline">Ver todos</Link>
          </div>
          {(pedidos ?? []).slice(0, 6).map((p) => (
            <div key={p.id} className="flex items-center gap-3 border-b border-line px-4 py-2 text-[13px] last:border-0">
              <span className="v2-mono text-[11.5px] text-muted">#{p.order_number}</span>
              <span className="min-w-0 flex-1 truncate">{p.customer_name ?? p.channel_order_id}</span>
              <Badge variant="muted">{p.status}</Badge>
              <span className="font-semibold">{formatUSD(Number(p.total))}</span>
            </div>
          ))}
          {!pedidos?.length && <p className="px-4 py-6 text-center text-[13px] text-muted">Nenhum pedido nos últimos 30 dias.</p>}
        </div>
        <div className="rounded-xl border border-line bg-surface">
          <h3 className="border-b border-line px-4 py-2.5 text-[14px] font-bold">Últimas rodadas</h3>
          {(runs ?? []).map((r, i) => (
            <div key={i} className="flex flex-col gap-0.5 border-b border-line px-4 py-2 text-[12.5px] last:border-0">
              <div className="flex items-center gap-2">
                <span className="font-semibold">{r.job}</span>
                <span className="text-muted">{dataHora(r.started_at)}</span>
              </div>
              <span className="break-words text-muted">{resultadoDoCanal(r.message)}</span>
            </div>
          ))}
          {!runs?.length && <p className="px-4 py-6 text-center text-[13px] text-muted">Os crons ainda não rodaram.</p>}
        </div>
      </div>
    </div>
  );
}
