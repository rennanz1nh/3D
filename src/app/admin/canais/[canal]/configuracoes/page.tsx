import type { Metadata } from "next";
import { AcoesConexao } from "@/components/admin/canais/AcoesConexao";
import { ChavesWalmart, ConfigCanal } from "@/components/admin/canais/ConfigCanal";
import { PassosConfiguracao } from "@/components/admin/canais/PassosConfiguracao";
import { StatusConexao } from "@/components/admin/canais/StatusConexao";
import { lerTokens } from "@/lib/canais/base";
import { dataHora } from "@/lib/canais/formato";
import { INFO_CANAIS } from "@/lib/canais/info";
import { carregarConexao, envDefinidas, origemSite, servicoConfigurado } from "@/lib/canais/painel";
import type { CanalVenda } from "@/lib/canais/tipos";
import { dbServico } from "@/lib/db/servidor";

export const metadata: Metadata = { title: "Configurações do canal" };
export const dynamic = "force-dynamic";

export default async function ConfiguracoesCanal({ params }: { params: Promise<{ canal: string }> }) {
  const canal = (await params).canal as CanalVenda;
  const info = INFO_CANAIS[canal];
  const cx = await carregarConexao(canal);
  const env = envDefinidas(info.env.map((v) => v.nome));
  const origem = await origemSite();
  const conectado = cx?.status === "connected" || cx?.status === "error";

  // Walmart: only whether keys exist (never their values).
  let walmartChaves = false;
  if (canal === "walmart") {
    const db = dbServico();
    walmartChaves = !!(db && (await lerTokens(db, "walmart").catch(() => null))?.client_id);
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-line bg-surface p-4">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-[14px] font-bold">Conexão</h3>
          <StatusConexao status={cx?.status} />
        </div>
        <dl className="mt-2 grid gap-x-6 gap-y-1 text-[13px] sm:grid-cols-2">
          <div><dt className="inline text-muted">Conta: </dt><dd className="inline font-semibold">{cx?.account_name ?? "—"}</dd></div>
          <div><dt className="inline text-muted">ID: </dt><dd className="v2-mono inline text-[12px]">{cx?.shop_id ?? "—"}</dd></div>
          <div><dt className="inline text-muted">Conectado em: </dt><dd className="inline">{dataHora(cx?.connected_at)}</dd></div>
          <div><dt className="inline text-muted">Última sincronização: </dt><dd className="inline">{dataHora(cx?.last_sync_at)}</dd></div>
        </dl>
        {cx?.last_error && <p className="mt-2 rounded-md bg-bad-bg px-2.5 py-1.5 text-[12px] text-bad">{cx.last_error}</p>}
        {!servicoConfigurado() && <p className="mt-2 rounded-md bg-warn-bg px-2.5 py-1.5 text-[12px] text-warn">Falta SUPABASE_SERVICE_ROLE_KEY na Vercel: conectar e sincronizar precisam dela.</p>}
        <div className="mt-3">
          <AcoesConexao canal={canal} conectado={conectado} compacto />
        </div>
        <p className="mt-3 text-[12px] text-muted">Os tokens ficam na tabela protegida channel_tokens (só o servidor lê) e são renovados todo dia pelo cron /api/cron/tokens.</p>
      </div>

      {canal === "walmart" && <ChavesWalmart temChaves={walmartChaves} envDefinido={env.WALMART_CLIENT_ID && env.WALMART_CLIENT_SECRET} />}
      <ConfigCanal canal={canal} nome={info.nome} settings={cx?.settings ?? {}} />
      <PassosConfiguracao info={info} env={env} origem={origem} />
    </div>
  );
}
