import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { Abas } from "@/components/shell/Abas";
import { AcoesConexao } from "@/components/admin/canais/AcoesConexao";
import { AvisoRetorno } from "@/components/admin/canais/AvisoRetorno";
import { LogoCanal } from "@/components/admin/canais/LogoCanal";
import { StatusConexao } from "@/components/admin/canais/StatusConexao";
import { INFO_CANAIS } from "@/lib/canais/info";
import { carregarConexao } from "@/lib/canais/painel";
import { ehCanalVenda } from "@/lib/canais/tipos";

export default async function CanalLayout({ children, params }: { children: React.ReactNode; params: Promise<{ canal: string }> }) {
  const { canal } = await params;
  if (!ehCanalVenda(canal)) notFound();
  const info = INFO_CANAIS[canal];
  const cx = await carregarConexao(canal);
  const base = `/admin/canais/${canal}`;
  return (
    <>
      <Link href="/admin/canais" className="mb-2 inline-block text-[12.5px] font-semibold text-muted hover:text-ink">
        ← Canais e conexões
      </Link>
      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <LogoCanal {...info} className="h-12 w-12 text-[22px]" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[22px] font-extrabold leading-tight tracking-tight md:text-[26px]">{info.nome}</h1>
              <StatusConexao status={cx?.status} />
            </div>
            <p className="truncate text-[13px] text-muted">
              {cx?.account_name ?? "Nenhuma conta conectada"} ·{" "}
              <a href={info.painelVendedor} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 hover:text-ink">
                painel do vendedor <ExternalLink className="h-3 w-3" />
              </a>
            </p>
          </div>
        </div>
        <AcoesConexao canal={canal} conectado={cx?.status === "connected" || cx?.status === "error"} />
      </div>
      <Suspense>
        <AvisoRetorno />
      </Suspense>
      <Abas
        abas={[
          { title: "Visão geral", url: base, exact: true },
          { title: "Produtos", url: `${base}/produtos` },
          { title: "Pedidos", url: `${base}/pedidos` },
          { title: `Site → ${info.nome}`, url: `${base}/publicar` },
          { title: "Configurações", url: `${base}/configuracoes` },
        ]}
      />
      {children}
    </>
  );
}
