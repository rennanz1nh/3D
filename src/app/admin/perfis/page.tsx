import type { Metadata } from "next";
import Link from "next/link";
import { Abas } from "@/components/shell/Abas";
import { PageHeader } from "@/components/shell/PageHeader";
import { Kv, valorAjuste } from "@/components/catalogo/bits";
import { ABAS_CALCULADORA } from "../calculadora/abas";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { carregarProdutos, getPerfis } from "@/lib/catalogo";

export const metadata: Metadata = { title: "Perfis de impressão" };

export default async function Perfis() {
  const perfis = getPerfis();
  const produtos = await carregarProdutos();

  return (
    <div>
      <Abas abas={ABAS_CALCULADORA} />
      <PageHeader
        eyebrow="Impressão"
        title="Perfis de impressão"
        description={
          <>
            Nossos ajustes de processo, um por arquivo em <code className="v2-mono text-[12px]">catalogo/perfis/</code>. Crie o mesmo perfil no Bambu Studio (Salvar como… com o mesmo nome) para
            repetir sempre igual.
          </>
        }
      />
      <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
        {perfis.map((p) => {
          const usam = produtos.filter((x) => x.impressao.perfil === p.id);
          return (
            <Card key={p.id} className="flex flex-col">
              <CardHeader>
                <div className="flex items-start justify-between gap-3">
                  <CardTitle>{p.nome}</CardTitle>
                  <Badge variant="default" className="v2-mono shrink-0">
                    {p.alturaCamada} mm
                  </Badge>
                </div>
                <CardDescription>{p.usoIdeal}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col">
                <Kv label="Preset base">{p.presetBase.replace(/ \(.*\)$/, "")}</Kv>
                <Kv label="Placa · bico">{`${p.placa} · ${p.bico} mm`}</Kv>
                <Kv label="Paredes / topo / base">{`${p.paredes} / ${p.camadasTopo} / ${p.camadasBase}`}</Kv>
                <Kv label="Preenchimento">{`${p.preenchimentoPct}% ${p.padraoPreenchimento}`}</Kv>
                <Kv label="Suportes · brim">{`${p.suportes} · ${p.brim}`}</Kv>
                {Object.entries(p.ajustes ?? {}).map(([k, v]) => (
                  <Kv key={k} label={k}>
                    {valorAjuste(v)}
                  </Kv>
                ))}
                {p.notas && <p className="mt-3 text-[12.5px] leading-relaxed text-muted">{p.notas}</p>}
                <div className="mt-auto pt-3">
                  <p className="v2-mono mb-1.5 text-[10px] uppercase tracking-[0.16em] text-muted">Usado em</p>
                  <div className="flex flex-wrap gap-1.5">
                    {usam.length ? (
                      usam.map((x) => (
                        <Link key={x.slug} href={`/admin/modelos/${x.slug}`}>
                          <Badge variant="outline" className="hover:border-flag hover:text-ink">
                            {x.nome}
                          </Badge>
                        </Link>
                      ))
                    ) : (
                      <span className="text-[12.5px] text-muted">nenhum produto ainda</span>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
