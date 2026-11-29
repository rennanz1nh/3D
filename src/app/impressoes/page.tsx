import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardList } from "lucide-react";
import { PageHeader } from "@/components/shell/PageHeader";
import { Vazio } from "@/components/catalogo/bits";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getProdutos } from "@/lib/catalogo";
import { formatDuracao, formatGramas } from "@/lib/utils";

export const metadata: Metadata = { title: "Impressões" };

const RESULTADO = { ok: { label: "Ok", v: "good" }, ajustar: { label: "Ajustar", v: "warn" }, falha: { label: "Falha", v: "bad" } } as const;

export default function Impressoes() {
  const linhas = getProdutos()
    .flatMap((p) => p.impressoes.map((i) => ({ ...i, produto: p })))
    .sort((a, b) => b.data.localeCompare(a.data));
  const ok = linhas.filter((l) => l.resultado === "ok").length;

  return (
    <div>
      <PageHeader
        eyebrow="Estúdio"
        title="Impressões"
        description={linhas.length ? `${linhas.length} impressões registradas · ${Math.round((ok / linhas.length) * 100)}% deram certo de primeira.` : "O histórico de todas as impressões, de todos os produtos."}
      />
      {linhas.length ? (
        <Card>
          <CardContent className="px-2 pb-2 pt-2">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead>Produto</TableHead>
                  <TableHead>Resultado</TableHead>
                  <TableHead className="text-right">Tempo</TableHead>
                  <TableHead className="text-right">Gramas</TableHead>
                  <TableHead>Notas</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {linhas.map((l, k) => (
                  <TableRow key={k}>
                    <TableCell className="v2-mono whitespace-nowrap">{l.data.split("-").reverse().join("/")}</TableCell>
                    <TableCell>
                      <Link href={`/produtos/${l.produto.slug}`} className="font-semibold hover:text-accent">
                        {l.produto.nome}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Badge variant={RESULTADO[l.resultado].v}>{RESULTADO[l.resultado].label}</Badge>
                    </TableCell>
                    <TableCell className="v2-mono text-right">{l.tempoRealMin ? formatDuracao(l.tempoRealMin) : "—"}</TableCell>
                    <TableCell className="v2-mono text-right">{l.gramasReais ? formatGramas(l.gramasReais) : "—"}</TableCell>
                    <TableCell className="text-muted">{l.notas}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : (
        <Vazio titulo="Nenhuma impressão registrada ainda" icon={ClipboardList}>
          <p>Quando a P1S estiver montada, cada impressão vira uma linha no produto.json do produto:</p>
          <pre className="v2-mono mt-3 overflow-x-auto rounded-lg bg-surface-2 p-3 text-left text-[11.5px] text-ink">{`"impressoes": [
  { "data": "2026-12-05", "resultado": "ok",
    "tempoRealMin": 82, "gramasReais": 37.5,
    "notas": "Primeira placa, QR leu de primeira" }
]`}</pre>
        </Vazio>
      )}
    </div>
  );
}
