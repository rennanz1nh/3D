import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calculator, Download, FileBox, FileCode2, History, Image as ImageIcon, TriangleAlert } from "lucide-react";
import { Kv, OrigemBadge, StatusBadge, Swatch, Vazio, valorAjuste } from "@/components/catalogo/bits";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getCanais, getConfig, getFilamentos, getPerfis, getProduto, getProdutos } from "@/lib/catalogo";
import { custoDoProduto, precoSugerido, simularVenda } from "@/lib/calculo";
import { cn, fmtData, formatUSD, formatDuracao, formatGramas, formatPct } from "@/lib/utils";

export function generateStaticParams() {
  return getProdutos().map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  return { title: getProduto(slug)?.nome ?? "Produto" };
}

const LICENCA = { propria: "Modelo próprio", comercial: "Licença comercial", "nao-comercial": "NÃO pode vender", verificar: "Verificar licença" } as const;
const RESULTADO = { ok: { label: "Ok", v: "good" }, ajustar: { label: "Ajustar", v: "warn" }, falha: { label: "Falha", v: "bad" } } as const;

function bytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export default async function ProdutoPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const produto = getProduto(slug);
  if (!produto) notFound();

  const config = getConfig();
  const canais = getCanais();
  const filamentos = getFilamentos();
  const perfil = getPerfis().find((p) => p.id === produto.impressao.perfil)!;
  const byId = new Map(filamentos.map((f) => [f.id, f]));
  const custo = custoDoProduto(produto, filamentos, config);
  const imp = produto.impressao;
  const totalG = imp.ams.reduce((s, a) => s + a.gramas, 0);
  const ajustes = { ...(perfil.ajustes ?? {}), ...(imp.ajustes ?? {}) };

  const linhasCusto = [
    { label: "Filamento", v: custo.filamento },
    { label: "Purga (troca de cor)", v: custo.purga },
    { label: "Energia", v: custo.energia },
    { label: "Desgaste da máquina", v: custo.maquina },
    { label: `Margem de falha (${formatPct(config.falhaPct, 0)})`, v: custo.falha },
    { label: `Mão de obra (${produto.venda.maoDeObraMin} min)`, v: custo.maoDeObra },
    { label: "Embalagem", v: custo.embalagem },
    ...(custo.extras ? [{ label: produto.venda.extras.map((e) => e.item).join(", "), v: custo.extras }] : []),
  ];

  return (
    <div>
      <Link href="/produtos" className="mb-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Produtos
      </Link>

      <div className="mb-5 flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <StatusBadge status={produto.status} />
            <Badge variant={produto.licenca.tipo === "nao-comercial" ? "bad" : produto.licenca.tipo === "verificar" ? "warn" : "outline"}>{LICENCA[produto.licenca.tipo]}</Badge>
            {produto.tags.map((t) => (
              <Badge key={t} variant="muted">
                #{t}
              </Badge>
            ))}
          </div>
          <h1 className="text-[24px] font-extrabold leading-tight tracking-tight md:text-[28px]">{produto.nome}</h1>
          <p className="mt-1 max-w-2xl text-[13.5px] text-muted">{produto.resumo}</p>
        </div>
        <Button asChild variant="outline" className="shrink-0">
          <Link href={`/calculadora?produto=${produto.slug}`}>
            <Calculator /> Abrir na calculadora
          </Link>
        </Button>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
          {produto.fotos.length ? (
            <div className="grid grid-cols-2 gap-3">
              {produto.fotos.map((f, i) => (
                <a key={f} href={f} target="_blank" rel="noreferrer" className={cn("overflow-hidden rounded-xl border border-line bg-surface-2", i === 0 && produto.fotos.length % 2 === 1 && "col-span-2")}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={f} alt={`${produto.nome} — foto ${i + 1}`} className="aspect-[4/3] h-full w-full object-contain p-3" />
                </a>
              ))}
            </div>
          ) : (
            <Vazio titulo="Sem fotos" icon={ImageIcon}>
              Coloque imagens em catalogo/produtos/{produto.slug}/fotos.
            </Vazio>
          )}

          <Tabs defaultValue="impressao" className="mt-6">
            <TabsList>
              <TabsTrigger value="impressao">Impressão</TabsTrigger>
              <TabsTrigger value="precos">Custos e preços</TabsTrigger>
              <TabsTrigger value="arquivos">Arquivos</TabsTrigger>
              <TabsTrigger value="historico">Histórico ({produto.impressoes.length})</TabsTrigger>
            </TabsList>

            <TabsContent value="impressao" className="flex flex-col gap-4">
              {imp.origem === "estimado" && (
                <div className="flex gap-3 rounded-xl border border-warn/30 bg-warn-bg p-3.5 text-[13px] text-warn">
                  <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                  <p>
                    Tempo e gramas são <b>estimativas</b>. Depois de fatiar no Bambu Studio, rode <code className="v2-mono">npm run importar-3mf</code> com o arquivo
                    exportado (ou edite o produto.json) para ficar exato.
                  </p>
                </div>
              )}
              <Card>
                <CardHeader>
                  <CardTitle>Cores no AMS</CardTitle>
                  <CardDescription>
                    Mesa com {imp.unidadesPorMesa} {imp.unidadesPorMesa > 1 ? "unidades" : "unidade"} · {formatDuracao(imp.tempoMin)} · {formatGramas(totalG + imp.purgaG)} no total
                  </CardDescription>
                </CardHeader>
                <CardContent className="px-2 pb-2">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Slot</TableHead>
                        <TableHead>Filamento</TableHead>
                        <TableHead>Imprime</TableHead>
                        <TableHead className="text-right">Gramas (mesa)</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {imp.ams.map((a) => {
                        const f = byId.get(a.filamento)!;
                        return (
                          <TableRow key={a.slot}>
                            <TableCell>
                              <span className="v2-mono inline-flex h-6 w-6 items-center justify-center rounded-md bg-surface-2 text-[12px] font-bold">{a.slot}</span>
                            </TableCell>
                            <TableCell>
                              <span className="flex items-center gap-2">
                                <Swatch hex={f.hex} />
                                <span>
                                  <span className="font-semibold">
                                    {f.material} {f.cor}
                                  </span>
                                  <span className="block text-[11.5px] text-muted">{f.presetBambu ?? f.marca}</span>
                                </span>
                              </span>
                            </TableCell>
                            <TableCell>{a.parte}</TableCell>
                            <TableCell className="v2-mono text-right">{formatGramas(a.gramas)}</TableCell>
                          </TableRow>
                        );
                      })}
                      {imp.purgaG > 0 && (
                        <TableRow>
                          <TableCell />
                          <TableCell className="text-muted" colSpan={2}>
                            Purga / torre de troca de cor
                          </TableCell>
                          <TableCell className="v2-mono text-right text-muted">{formatGramas(imp.purgaG)}</TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex flex-wrap items-center gap-2">
                    Perfil: <Link href="/perfis" className="text-accent hover:underline">{perfil.nome}</Link>
                    <OrigemBadge origem={imp.origem} />
                  </CardTitle>
                  <CardDescription>Base: {perfil.presetBase}</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-x-8 md:grid-cols-2">
                  <div>
                    <Kv label="Impressora / bico">{`${perfil.impressora} · ${perfil.bico} mm`}</Kv>
                    <Kv label="Placa">{imp.placa ?? perfil.placa}</Kv>
                    <Kv label="Altura de camada">{`${perfil.alturaCamada} mm (1ª ${perfil.primeiraCamada})`}</Kv>
                    <Kv label="Paredes / topo / base">{`${perfil.paredes} / ${perfil.camadasTopo} / ${perfil.camadasBase}`}</Kv>
                  </div>
                  <div>
                    <Kv label="Preenchimento">{`${perfil.preenchimentoPct}% ${perfil.padraoPreenchimento}`}</Kv>
                    <Kv label="Suportes / brim">{`${perfil.suportes} / ${perfil.brim}`}</Kv>
                    {imp.orientacao && <Kv label="Orientação">{imp.orientacao}</Kv>}
                    {Object.entries(ajustes).map(([k, v]) => (
                      <Kv key={k} label={k}>
                        {valorAjuste(v)}
                      </Kv>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="precos">
              <Card>
                <CardHeader>
                  <CardTitle>Preço por canal</CardTitle>
                  <CardDescription>
                    Sugerido para {formatPct(config.margemAlvoPct, 0)} de lucro sobre o preço{config.impostoPct ? `, com ${formatPct(config.impostoPct)} de custo extra por venda` : " (sales tax é pago pelo cliente)"}. Taxas em{" "}
                    <Link href="/canais" className="text-accent hover:underline">
                      Canais e taxas
                    </Link>
                    .
                  </CardDescription>
                </CardHeader>
                <CardContent className="px-2 pb-2">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Canal</TableHead>
                        <TableHead className="text-right">Sugerido</TableHead>
                        <TableHead className="text-right">Taxas</TableHead>
                        <TableHead className="text-right">Lucro</TableHead>
                        <TableHead className="text-right">Praticado</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {canais.map((c) => {
                        const sug = precoSugerido(custo.total, c, config.margemAlvoPct, config.impostoPct);
                        const v = sug ? simularVenda(sug, custo.total, c, config.impostoPct) : null;
                        const praticado = produto.venda.precos[c.id];
                        const vp = praticado ? simularVenda(praticado, custo.total, c, config.impostoPct) : null;
                        return (
                          <TableRow key={c.id}>
                            <TableCell className="font-semibold">{c.nome}</TableCell>
                            <TableCell className="text-right font-bold text-accent">{sug ? formatUSD(sug) : "—"}</TableCell>
                            <TableCell className="v2-mono text-right text-muted">{v ? formatUSD(v.taxa) : "—"}</TableCell>
                            <TableCell className="v2-mono text-right">{v ? formatUSD(v.lucro) : "—"}</TableCell>
                            <TableCell className="text-right">
                              {vp ? (
                                <span>
                                  {formatUSD(praticado!)}
                                  <span className={cn("block text-[11px]", vp.lucro < 0 ? "text-bad" : "text-good")}>
                                    {formatUSD(vp.lucro)} ({formatPct(vp.margem, 0)})
                                  </span>
                                </span>
                              ) : (
                                <span className="text-muted">—</span>
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="arquivos" className="flex flex-col gap-4">
              <Card>
                <CardHeader>
                  <CardTitle>Arquivos</CardTitle>
                  <CardDescription>Em catalogo/produtos/{produto.slug}/</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-2">
                  {produto.arquivosDisco.map((a) => (
                    <div key={a.caminho} className="flex items-center gap-3 rounded-lg border border-line p-3">
                      {a.tipo === "scad" ? <FileCode2 className="h-5 w-5 shrink-0 text-accent" /> : <FileBox className="h-5 w-5 shrink-0 text-accent" />}
                      <span className="min-w-0 flex-1">
                        <span className="v2-mono block truncate text-[12.5px] font-semibold">{a.caminho}</span>
                        <span className="block text-[12px] text-muted">
                          {a.descricao} {a.existe ? `· ${bytes(a.bytes)}` : ""}
                        </span>
                      </span>
                      {a.existe ? (
                        <Button asChild size="sm" variant="outline">
                          <a href={a.url} download>
                            <Download /> Baixar
                          </a>
                        </Button>
                      ) : (
                        <Badge variant="bad">Faltando</Badge>
                      )}
                    </div>
                  ))}
                  {!produto.arquivosDisco.length && <p className="text-[13px] text-muted">Nenhum arquivo listado no produto.json.</p>}
                </CardContent>
              </Card>
              {produto.personalizacao.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle>O que pedir ao cliente</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {produto.personalizacao.map((p) => (
                      <Kv key={p.campo} label={p.campo}>
                        <span className="font-normal">
                          {p.descricao}
                          {p.exemplo && <span className="v2-mono block text-[11.5px] text-muted">ex.: {p.exemplo}</span>}
                        </span>
                      </Kv>
                    ))}
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            <TabsContent value="historico">
              {produto.impressoes.length ? (
                <Card>
                  <CardContent className="px-2 pb-2 pt-2">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Data</TableHead>
                          <TableHead>Resultado</TableHead>
                          <TableHead className="text-right">Tempo</TableHead>
                          <TableHead className="text-right">Gramas</TableHead>
                          <TableHead>Notas</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {[...produto.impressoes].reverse().map((i, k) => (
                          <TableRow key={k}>
                            <TableCell className="v2-mono whitespace-nowrap">{fmtData(i.data)}</TableCell>
                            <TableCell>
                              <Badge variant={RESULTADO[i.resultado].v}>{RESULTADO[i.resultado].label}</Badge>
                            </TableCell>
                            <TableCell className="v2-mono text-right">{i.tempoRealMin ? formatDuracao(i.tempoRealMin) : "—"}</TableCell>
                            <TableCell className="v2-mono text-right">{i.gramasReais ? formatGramas(i.gramasReais) : "—"}</TableCell>
                            <TableCell className="text-muted">{i.notas}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              ) : (
                <Vazio titulo="Nenhuma impressão registrada" icon={History}>
                  Depois de cada impressão, adicione uma linha em <code className="v2-mono">impressoes</code> no produto.json: data, resultado (ok / ajustar / falha), tempo e gramas
                  reais e o que mudou.
                </Vazio>
              )}
            </TabsContent>
          </Tabs>
        </div>

        <aside className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Custo por unidade</CardTitle>
              <CardDescription>
                {formatGramas(custo.gramasPorUnidade)} · {formatDuracao(custo.minutosPorUnidade)} de máquina
              </CardDescription>
            </CardHeader>
            <CardContent>
              {linhasCusto.map((l) => (
                <Kv key={l.label} label={l.label} mono>
                  {formatUSD(l.v)}
                </Kv>
              ))}
              <div className="mt-3 flex items-baseline justify-between rounded-lg bg-surface-2 px-3 py-2.5">
                <span className="text-[13px] font-bold">Custo total</span>
                <span className="text-[20px] font-extrabold">{formatUSD(custo.total)}</span>
              </div>
            </CardContent>
          </Card>
          {produto.dimensoesMm && (
            <Card>
              <CardHeader>
                <CardTitle>Ficha</CardTitle>
              </CardHeader>
              <CardContent>
                <Kv label="Categoria">{produto.categoria}</Kv>
                <Kv label="Tamanho" mono>
                  {`${produto.dimensoesMm.x} × ${produto.dimensoesMm.y} × ${produto.dimensoesMm.z} mm`}
                </Kv>
                <Kv label="Licença">{LICENCA[produto.licenca.tipo]}</Kv>
              </CardContent>
            </Card>
          )}
          {produto.notas && (
            <Card>
              <CardHeader>
                <CardTitle>Notas</CardTitle>
              </CardHeader>
              <CardContent className="text-[13px] leading-relaxed text-muted">{produto.notas}</CardContent>
            </Card>
          )}
        </aside>
      </div>
    </div>
  );
}
