import type { Metadata } from "next";
import { ExternalLink, TriangleAlert } from "lucide-react";
import { PageHeader } from "@/components/shell/PageHeader";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getCanais, getConfig } from "@/lib/catalogo";
import { fmtData, formatUSD, formatPct } from "@/lib/utils";

export const metadata: Metadata = { title: "Canais e taxas" };

export default function Canais() {
  const canais = getCanais();
  const config = getConfig();

  return (
    <div>
      <PageHeader
        eyebrow="Vendas"
        title="Canais e taxas"
        description={
          <>
            Taxas usadas na calculadora e nos preços sugeridos, em <code className="v2-mono text-[12px]">catalogo/canais.json</code>. Os marketplaces mudam as regras com frequência.
          </>
        }
      />
      <div className="mb-5 flex gap-3 rounded-xl border border-warn/30 bg-warn-bg p-3.5 text-[13px] text-warn">
        <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          Taxas conferidas em 11/29/2026 em fontes públicas, que nem sempre concordam (o TikTok Shop, por exemplo, publica 6% mas vendedores relatam 8%). Antes do primeiro anúncio, confira no painel de
          vendedor de cada plataforma e corrija o canais.json.
        </p>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {canais.map((c) => (
          <Card key={c.id}>
            <CardHeader>
              <CardTitle>{c.nome}</CardTitle>
              {c.notas && <CardDescription>{c.notas}</CardDescription>}
            </CardHeader>
            <CardContent className="px-2 pb-2">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Faixa de preço</TableHead>
                    <TableHead className="text-right">Comissão</TableHead>
                    <TableHead className="text-right">Fixo/item</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {[...c.faixas]
                    .sort((a, b) => (a.ate ?? Infinity) - (b.ate ?? Infinity))
                    .map((f, i, arr) => {
                      const de = i === 0 ? 0 : (arr[i - 1].ate ?? 0) + 0.01;
                      return (
                        <TableRow key={i}>
                          <TableCell className="v2-mono">{f.ate == null ? (i === 0 ? "qualquer valor" : `acima de ${formatUSD(de - 0.01)}`) : `${formatUSD(de)} – ${formatUSD(f.ate)}`}</TableCell>
                          <TableCell className="v2-mono text-right font-semibold">{formatPct(f.pct)}</TableCell>
                          <TableCell className="v2-mono text-right">{f.fixo ? formatUSD(f.fixo) : "—"}</TableCell>
                        </TableRow>
                      );
                    })}
                </TableBody>
              </Table>
              {(c.fonte || c.conferidoEm) && (
                <p className="flex flex-wrap items-center gap-x-3 px-3 pb-2 pt-3 text-[11.5px] text-muted">
                  {c.conferidoEm && <span>Conferido em {fmtData(c.conferidoEm)}</span>}
                  {c.fonte && (
                    <a href={c.fonte} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-accent hover:underline">
                      fonte <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
      <Card className="mt-4">
        <CardHeader>
          <CardTitle>Custos fixos do estúdio</CardTitle>
          <CardDescription>catalogo/config.json, usados em todos os cálculos.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-x-8 text-[13px] md:grid-cols-2">
          {[
            ["Impressora", `${config.impressora.nome} · ${formatUSD(config.impressora.valor)}`],
            ["Vida útil considerada", `${config.impressora.vidaUtilHoras.toLocaleString("en-US")} h`],
            ["Desgaste + manutenção", `${formatUSD(config.impressora.valor / config.impressora.vidaUtilHoras + config.impressora.manutencaoPorHora)}/h`],
            ["Energia", `${config.impressora.consumoMedioW} W × ${formatUSD(config.energia.tarifaKwh)}/kWh`],
            ["Mão de obra", `${formatUSD(config.maoDeObra.valorHora)}/h`],
            ["Margem de falha", formatPct(config.falhaPct, 0)],
            ["Custo extra por venda", config.impostoPct ? formatPct(config.impostoPct) : "0% (sales tax é do cliente)"],
            ["Margem alvo", formatPct(config.margemAlvoPct, 0)],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between border-b border-line py-2">
              <span className="text-muted">{k}</span>
              <span className="font-semibold">{v}</span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
