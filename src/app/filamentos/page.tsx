import type { Metadata } from "next";
import { PageHeader } from "@/components/shell/PageHeader";
import { Swatch } from "@/components/catalogo/bits";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getFilamentos, getProdutos } from "@/lib/catalogo";
import { formatBRL } from "@/lib/utils";

export const metadata: Metadata = { title: "Filamentos" };

export default function Filamentos() {
  const filamentos = getFilamentos();
  const produtos = getProdutos();
  const usos = (id: string) => produtos.filter((p) => p.impressao.ams.some((a) => a.filamento === id)).length;

  return (
    <div>
      <PageHeader
        eyebrow="Impressão"
        title="Filamentos"
        description={
          <>
            Um arquivo por rolo em <code className="v2-mono text-[12px]">catalogo/filamentos/</code>. O preço por kg alimenta todos os custos: mantenha atualizado com o que você paga.
          </>
        }
      />
      <Card>
        <CardContent className="px-2 pb-2 pt-2">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Filamento</TableHead>
                <TableHead>Material</TableHead>
                <TableHead className="text-right">R$/kg</TableHead>
                <TableHead className="text-right">R$/g</TableHead>
                <TableHead>Estoque</TableHead>
                <TableHead>Temperaturas</TableHead>
                <TableHead>Preset Bambu</TableHead>
                <TableHead className="text-right">Produtos</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filamentos.map((f) => {
                const pct = f.estoqueG != null ? Math.min(1, f.estoqueG / f.pesoRoloG) : null;
                return (
                  <TableRow key={f.id}>
                    <TableCell>
                      <span className="flex items-center gap-2.5">
                        <Swatch hex={f.hex} className="h-5 w-5" />
                        <span>
                          <span className="block font-semibold">{f.cor}</span>
                          <span className="block text-[11.5px] text-muted">
                            {f.marca}
                            {f.linha ? ` · ${f.linha}` : ""}
                          </span>
                        </span>
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge variant="muted">{f.material}</Badge>
                      {!f.amsCompativel && (
                        <Badge variant="warn" className="ml-1">
                          fora do AMS
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="v2-mono text-right font-semibold">{formatBRL(f.precoKg)}</TableCell>
                    <TableCell className="v2-mono text-right text-muted">R$ {(f.precoKg / 1000).toLocaleString("pt-BR", { minimumFractionDigits: 3, maximumFractionDigits: 3 })}</TableCell>
                    <TableCell className="min-w-[140px]">
                      {pct == null ? (
                        <span className="text-muted">—</span>
                      ) : (
                        <span className="flex items-center gap-2">
                          <span className="h-1.5 w-20 overflow-hidden rounded-full bg-surface-2">
                            <span className="block h-full rounded-full" style={{ width: `${pct * 100}%`, background: pct < 0.2 ? "var(--v2-bad)" : "var(--v2-flag)" }} />
                          </span>
                          <span className="v2-mono text-[12px] text-muted">{f.estoqueG} g</span>
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="v2-mono text-[12px] text-muted">{f.temperaturaBico ? `${f.temperaturaBico}° / ${f.temperaturaMesa ?? "—"}°` : "—"}</TableCell>
                    <TableCell className="text-[12.5px]">{f.presetBambu ?? "—"}</TableCell>
                    <TableCell className="v2-mono text-right">{usos(f.id)}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      {filamentos.some((f) => f.notas) && (
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {filamentos
            .filter((f) => f.notas)
            .map((f) => (
              <div key={f.id} className="flex gap-2.5 rounded-xl border border-line bg-surface p-3.5 text-[12.5px]">
                <Swatch hex={f.hex} className="mt-0.5" />
                <p>
                  <b>
                    {f.material} {f.cor}:
                  </b>{" "}
                  <span className="text-muted">{f.notas}</span>
                </p>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}
