import type { Metadata } from "next";
import Link from "next/link";
import { Camera, CreditCard, ExternalLink } from "lucide-react";
import { PageHeader, Stat } from "@/components/shell/PageHeader";
import { AcoesConexao } from "@/components/admin/canais/AcoesConexao";
import { AvisoRetorno } from "@/components/admin/canais/AvisoRetorno";
import { LogoCanal } from "@/components/admin/canais/LogoCanal";
import { StatusConexao } from "@/components/admin/canais/StatusConexao";
import { Badge } from "@/components/ui/badge";
import { dataHora, haQuanto } from "@/lib/canais/formato";
import { INFO_CANAIS, ORDEM_CANAIS } from "@/lib/canais/info";
import { carregarConexoes, envDefinidas, servicoConfigurado } from "@/lib/canais/painel";
import { dbSessao } from "@/lib/db/servidor";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Canais e conexões" };
export const dynamic = "force-dynamic";

export default async function CanaisPage() {
  const conexoes = await carregarConexoes();
  const db = await dbSessao();
  const { data: runs } = await db.from("cron_runs").select("job, started_at, finished_at, status, message").order("started_at", { ascending: false }).limit(40);
  const ultimo = (job: string) => (runs ?? []).find((r) => r.job === job);
  const conectados = ORDEM_CANAIS.filter((c) => conexoes[c]?.status === "connected").length;
  const comErro = ORDEM_CANAIS.filter((c) => conexoes[c]?.status === "error" || conexoes[c]?.last_error).length;
  const stripe = envDefinidas(["STRIPE_SECRET_KEY"]).STRIPE_SECRET_KEY;
  const servico = servicoConfigurado();
  const cronSecret = envDefinidas(["CRON_SECRET"]).CRON_SECRET;

  return (
    <>
      <PageHeader eyebrow="Canais de venda" title="Canais e conexões" description="Contas da Prophecy em cada marketplace (novas, separadas da Cosmetic). Os pedidos dos canais conectados chegam sozinhos a cada 15 minutos, com aviso no celular." />
      <Suspense>
        <AvisoRetorno />
      </Suspense>

      {(!servico || !cronSecret) && (
        <div className="mb-4 rounded-lg border border-line bg-warn-bg px-3.5 py-2.5 text-[13px] text-warn">
          {!servico && <p>Falta <b>SUPABASE_SERVICE_ROLE_KEY</b> na Vercel: sem ela não dá para conectar canais nem rodar os crons.</p>}
          {!cronSecret && <p>Falta <b>CRON_SECRET</b> na Vercel: os crons recusam rodar sem ele.</p>}
        </div>
      )}

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Conectados" value={`${conectados}/${ORDEM_CANAIS.length}`} hint="marketplaces com conta ligada" />
        <Stat label="Com problema" value={comErro} hint={comErro ? "veja o erro no cartão" : "nenhum"} />
        <Stat label="Pedidos" value={haQuanto(ultimo("pedidos-canais")?.started_at)} hint="última rodada do cron de pedidos" />
        <Stat label="Alertas" value={haQuanto(ultimo("order-alerts")?.started_at)} hint="última conferência dos pushes" />
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {ORDEM_CANAIS.map((c) => {
          const info = INFO_CANAIS[c];
          const cx = conexoes[c];
          const ligado = cx?.status === "connected" || cx?.status === "error";
          return (
            <div key={c} className="flex flex-col rounded-xl border border-line bg-surface">
              <div className="flex items-start gap-3 p-4">
                <LogoCanal {...info} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/admin/canais/${c}`} className="text-[16px] font-bold hover:underline">
                      {info.nome}
                    </Link>
                    <StatusConexao status={cx?.status} />
                  </div>
                  <p className="truncate text-[12.5px] text-muted">{cx?.account_name ?? "Nenhuma conta conectada"}</p>
                </div>
              </div>
              <dl className="grid grid-cols-2 gap-px border-y border-line bg-line text-[12.5px]">
                <div className="bg-surface px-4 py-2">
                  <dt className="v2-mono text-[9.5px] uppercase tracking-[0.14em] text-muted">Última sincronização</dt>
                  <dd className="font-semibold">{cx?.last_sync_at ? haQuanto(cx.last_sync_at) : "—"}</dd>
                </div>
                <div className="bg-surface px-4 py-2">
                  <dt className="v2-mono text-[9.5px] uppercase tracking-[0.14em] text-muted">Conectado em</dt>
                  <dd className="font-semibold">{dataHora(cx?.connected_at).split(",")[0]}</dd>
                </div>
              </dl>
              <div className="flex flex-1 flex-col gap-3 p-4">
                {cx?.last_error ? (
                  <p className="rounded-md bg-bad-bg px-2.5 py-1.5 text-[12px] leading-snug text-bad">{cx.last_error}</p>
                ) : (
                  <p className="text-[12.5px] leading-snug text-muted">{info.descricao}</p>
                )}
                <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
                  <AcoesConexao canal={c} conectado={ligado} compacto />
                  <Link href={`/admin/canais/${c}`} className="text-[12.5px] font-semibold text-accent hover:underline">
                    Abrir →
                  </Link>
                </div>
              </div>
            </div>
          );
        })}

        <div className="flex flex-col rounded-xl border border-line bg-surface p-4">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-line text-white" style={{ background: "linear-gradient(45deg,#F58529,#DD2A7B,#8134AF)" }}>
              <Camera className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[16px] font-bold">Instagram</span>
                <StatusConexao status={conexoes.instagram?.status} />
              </div>
              <p className="truncate text-[12.5px] text-muted">{conexoes.instagram?.account_name ?? "Posts e vendas por DM"}</p>
            </div>
          </div>
          <p className="mt-3 text-[12.5px] text-muted">A conta do Instagram e as publicações ficam em Social Media. Vendas pelo direct entram como pedidos do canal “Instagram”.</p>
          <Link href="/admin/social" className="mt-auto pt-3 text-[12.5px] font-semibold text-accent hover:underline">
            Abrir Social Media →
          </Link>
        </div>

        <div className="flex flex-col rounded-xl border border-line bg-surface p-4">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-[#635BFF] text-white">
              <CreditCard className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[16px] font-bold">Stripe</span>
                {stripe ? <Badge variant="good">Chave definida</Badge> : <Badge variant="muted">Sem chave</Badge>}
              </div>
              <p className="truncate text-[12.5px] text-muted">Checkout da loja online</p>
            </div>
          </div>
          <p className="mt-3 text-[12.5px] text-muted">
            O Stripe é o pagamento do próprio site (não é marketplace). Ele funciona quando <code className="v2-mono">STRIPE_SECRET_KEY</code> está nas variáveis da Vercel — {stripe ? "está definida." : "ainda não está."}
          </p>
          <a href="https://dashboard.stripe.com/" target="_blank" rel="noopener noreferrer" className="mt-auto inline-flex items-center gap-1 pt-3 text-[12.5px] font-semibold text-accent hover:underline">
            Painel do Stripe <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>

      <h2 className="mb-2 mt-8 text-[15px] font-bold">Rotinas automáticas</h2>
      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        {[
          { job: "pedidos-canais", nome: "Pedidos dos canais", quando: "a cada 15 min" },
          { job: "order-alerts", nome: "Reenvio de “Nova venda”", quando: "a cada 10 min" },
          { job: "tokens", nome: "Renovação de tokens", quando: "todo dia" },
          { job: "resumo-diario", nome: "Resumo diário no celular", quando: "20h (Nova York)" },
        ].map((j) => {
          const r = ultimo(j.job);
          return (
            <div key={j.job} className="flex flex-col gap-1 border-b border-line px-4 py-2.5 last:border-0 sm:flex-row sm:items-center sm:gap-4">
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold">{j.nome}</p>
                <p className="v2-mono text-[11px] text-muted">/api/cron/{j.job} · {j.quando}</p>
              </div>
              <div className="flex items-center gap-2 text-[12px] text-muted">
                {r ? (
                  <>
                    <Badge variant={r.status === "ok" ? "good" : r.status === "erro" ? "bad" : r.status === "running" ? "warn" : "muted"}>{r.status}</Badge>
                    <span>{dataHora(r.started_at)}</span>
                  </>
                ) : (
                  <span>ainda não rodou</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
