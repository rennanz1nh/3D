import type { Metadata } from "next";
import Link from "next/link";
import { Thermometer } from "lucide-react";
import { Stat } from "@/components/shell/PageHeader";
import { BotaoEditar, CabecalhoFilamentos, FilamentosProvider, PainelFilamento } from "@/components/filamentos/FormFilamento";
import { Carretel } from "@/components/filamentos/Carretel";
import { Badge } from "@/components/ui/badge";
import { carregarFilamentos, carregarProdutos } from "@/lib/catalogo";
import { formatNum, formatUSD } from "@/lib/utils";

export const metadata: Metadata = { title: "Filamentos" };

export default async function Filamentos() {
  const filamentos = [...(await carregarFilamentos())].sort((a, b) => a.material.localeCompare(b.material) || a.cor.localeCompare(b.cor, "pt-BR"));
  const produtos = await carregarProdutos();
  const usadoEm = (id: string) => produtos.filter((p) => p.impressao.ams.some((a) => a.filamento === id));
  const estoqueG = filamentos.reduce((s, f) => s + (f.estoqueG ?? 0), 0);
  const valor = filamentos.reduce((s, f) => s + ((f.estoqueG ?? 0) / 1000) * f.precoKg, 0);
  const acabando = filamentos.filter((f) => f.estoqueG != null && f.estoqueG / f.pesoRoloG < 0.2);

  return (
    <FilamentosProvider>
      <CabecalhoFilamentos
        eyebrow="Impressão"
        titulo="Filamentos"
        descricao="Os rolos que temos, com cor, preço e quanto sobrou. O preço por kg entra no custo de todos os produtos."
      />
      <PainelFilamento idsExistentes={filamentos.map((f) => f.id)} />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Rolos" value={filamentos.length} hint={(() => {
            const n = new Set(filamentos.map((f) => f.material)).size;
            return `${n} ${n === 1 ? "material" : "materiais"}`;
          })()} />
        <Stat label="Em estoque" value={`${formatNum(estoqueG / 1000)} kg`} hint="somando todos os rolos" />
        <Stat label="Valor em estoque" value={formatUSD(valor)} hint="pelo preço por kg" />
        <Stat label="Acabando" value={acabando.length} hint={acabando.length ? acabando.map((f) => `${f.material} ${f.cor}`).join(", ") : "nenhum rolo abaixo de 20%"} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {filamentos.map((f) => {
          const restante = f.estoqueG != null ? f.estoqueG / f.pesoRoloG : null;
          const usos = usadoEm(f.id);
          return (
            <div key={f.id} className="flex flex-col overflow-hidden rounded-xl border border-line bg-surface">
              <div className="h-1.5 w-full" style={{ background: f.hex }} />
              <div className="flex gap-4 p-4">
                <Carretel hex={f.hex} restante={restante ?? 1} className="h-20 w-20" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="muted">{f.material}</Badge>
                    {!f.amsCompativel && <Badge variant="warn">fora do AMS</Badge>}
                    {restante != null && restante < 0.2 && <Badge variant="bad">acabando</Badge>}
                  </div>
                  <h3 className="mt-1.5 truncate text-[16px] font-bold leading-tight">{f.cor}</h3>
                  <p className="truncate text-[12.5px] text-muted">
                    {f.marca}
                    {f.linha ? ` · ${f.linha}` : ""}
                  </p>
                  <p className="v2-mono mt-1 text-[11px] text-muted">{f.hex}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-px border-t border-line bg-line">
                <div className="bg-surface px-4 py-2.5">
                  <p className="v2-mono text-[9.5px] uppercase tracking-[0.14em] text-muted">Preço</p>
                  <p className="text-[14px] font-bold">
                    {formatUSD(f.precoKg)}
                    <span className="text-[11px] font-medium text-muted">/kg</span>
                  </p>
                </div>
                <div className="bg-surface px-4 py-2.5">
                  <p className="v2-mono text-[9.5px] uppercase tracking-[0.14em] text-muted">Estoque</p>
                  {restante == null ? (
                    <p className="text-[14px] font-bold text-muted">—</p>
                  ) : (
                    <>
                      <p className="text-[14px] font-bold">
                        {formatNum(f.estoqueG!, 0)} g <span className="text-[11px] font-medium text-muted">de {formatNum(f.pesoRoloG, 0)}</span>
                      </p>
                      <span className="mt-1 block h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
                        <span className="block h-full rounded-full" style={{ width: `${Math.min(1, restante) * 100}%`, background: restante < 0.2 ? "var(--v2-bad)" : "var(--v2-flag)" }} />
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex flex-1 flex-col gap-2 border-t border-line px-4 py-3 text-[12.5px]">
                <p className="flex items-center gap-1.5 text-muted">
                  <Thermometer className="h-3.5 w-3.5" />
                  {f.temperaturaBico ? `Bico ${f.temperaturaBico}°C · mesa ${f.temperaturaMesa ?? "—"}°C` : "Temperaturas não informadas"}
                </p>
                {f.presetBambu && (
                  <p className="text-muted">
                    Preset: <span className="font-semibold text-ink">{f.presetBambu}</span>
                  </p>
                )}
                {f.notas && <p className="leading-snug text-muted">{f.notas}</p>}
                <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-1">
                  {usos.length ? (
                    usos.map((p) => (
                      <Link key={p.slug} href={`/admin/modelos/${p.slug}`}>
                        <Badge variant="outline" className="hover:border-flag hover:text-ink">
                          {p.nome}
                        </Badge>
                      </Link>
                    ))
                  ) : (
                    <span className="text-[11.5px] text-muted">Ainda não usado em produtos</span>
                  )}
                </div>
                <div className="border-t border-line pt-3">
                  <BotaoEditar filamento={f} />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </FilamentosProvider>
  );
}
