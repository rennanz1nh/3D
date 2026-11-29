import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDuracao, formatGramas, formatUSD } from "@/lib/utils";
import {
  Acoes,
  AmsTabela,
  Arquivos,
  AvisoEstimado,
  CustoDetalhe,
  FichaKv,
  Historico,
  NotaPrecos,
  Numero,
  PerfilKv,
  PerfilTitulo,
  Personalizacao,
  PrecosTabela,
  Selos,
  Titulo,
  Voltar,
} from "./blocos";
import type { DadosProduto } from "./dados";
import { VisualizadorProduto } from "./VisualizadorProduto";

/** STL parts of the product, each coloured with the filament of its AMS slot. */
function pecas3d(d: DadosProduto) {
  return d.produto.arquivosDisco
    .filter((a) => a.tipo === "stl" && a.existe)
    .map((a) => {
      const slot = d.ams.find((s) => s.slot === a.slot);
      return {
        url: a.url,
        nome: slot?.parte ?? a.caminho.split("/").pop()!.replace(/\.stl$/i, ""),
        cor: slot?.filamentoInfo.hex ?? "#9CA3AF",
        filamento: slot?.filamento ?? d.ams[0]?.filamento ?? "",
      };
    });
}

function Bloco({ titulo, descricao, children, className, semPadding }: { titulo: React.ReactNode; descricao?: React.ReactNode; children: React.ReactNode; className?: string; semPadding?: boolean }) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{titulo}</CardTitle>
        {descricao && <CardDescription>{descricao}</CardDescription>}
      </CardHeader>
      <CardContent className={semPadding ? "px-2 pb-2" : undefined}>{children}</CardContent>
    </Card>
  );
}

/** Key numbers of the product, shown above the photos. */
function Numeros({ d }: { d: DadosProduto }) {
  const direto = d.precos[0];
  return (
    <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
      <Numero label="Tempo da mesa" valor={formatDuracao(d.imp.tempoMin)} dica={`${d.imp.unidadesPorMesa} un · ${formatDuracao(d.custo.minutosPorUnidade)}/un`} />
      <Numero label="Filamento / un" valor={formatGramas(d.custo.gramasPorUnidade)} dica={`${d.ams.length} ${d.ams.length > 1 ? "cores" : "cor"} no AMS`} />
      <Numero label="Custo / un" valor={formatUSD(d.custo.total)} dica={`impressão ${formatUSD(d.custo.impressao)}`} />
      <Numero label={`Sugerido · ${direto.canal.nome.split(" ")[0]}`} valor={direto.sugerido ? formatUSD(direto.sugerido) : "—"} dica={direto.venda ? `lucro ${formatUSD(direto.venda.lucro)}` : undefined} destaque />
      <Numero label="Impressões" valor={`${d.ok}/${d.produto.impressoes.length}`} dica={d.produto.impressoes.length ? "deram certo" : "nenhuma ainda"} />
      <Numero label="Dados" valor={d.imp.origem === "estimado" ? "Estimados" : d.imp.origem === "fatiado" ? "Fatiados" : "Medidos"} dica={d.imp.origem === "estimado" ? "importe o 3MF" : "conferidos"} />
    </div>
  );
}

export function PaginaProduto({ d }: { d: DadosProduto }) {
  const mesa = `Mesa com ${d.imp.unidadesPorMesa} ${d.imp.unidadesPorMesa > 1 ? "unidades" : "unidade"} · ${formatDuracao(d.imp.tempoMin)} · ${formatGramas(d.totalG + d.imp.purgaG)}`;
  return (
    <div>
      <div className="mb-4">
        <Voltar />
      </div>
      <div className="mb-5 flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <div className="mb-2">
            <Selos d={d} />
          </div>
          <Titulo d={d} />
        </div>
        <Acoes d={d} />
      </div>

      <Numeros d={d} />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
          <VisualizadorProduto
            nome={d.produto.nome}
            fotos={d.produto.fotos}
            pecas={pecas3d(d)}
            editor={{
              produto: { slug: d.produto.slug, nome: d.produto.nome },
              filamentos: d.filamentos.map((f) => ({ id: f.id, nome: `${f.linha ?? f.material} ${f.cor}`, hex: f.hex })),
              base: { gramas: d.totalG + d.imp.purgaG, tempoMin: d.imp.tempoMin, unidadesPorMesa: d.imp.unidadesPorMesa },
            }}
            contexto={{
              perfil: d.perfil,
              orientacao: d.imp.orientacao,
              materiais: d.ams.map((a) => a.filamentoInfo.material),
              slots: d.ams.map((a) => ({
                slot: a.slot,
                nome: `${a.filamentoInfo.linha ?? a.filamentoInfo.material} ${a.filamentoInfo.cor}`,
                parte: a.parte,
                preset: a.filamentoInfo.presetBambu,
                temperaturaBico: a.filamentoInfo.temperaturaBico,
                hex: a.filamentoInfo.hex,
                gramas: a.gramas,
              })),
            }}
          />
          <Tabs defaultValue="impressao" className="mt-6">
            <TabsList>
              <TabsTrigger value="impressao">Impressão</TabsTrigger>
              <TabsTrigger value="precos">Custos e preços</TabsTrigger>
              <TabsTrigger value="historico">Histórico ({d.produto.impressoes.length})</TabsTrigger>
            </TabsList>
            <TabsContent value="impressao" className="flex flex-col gap-4">
              <AvisoEstimado d={d} />
              <Bloco titulo="Cores no AMS" descricao={mesa} semPadding>
                <AmsTabela d={d} />
              </Bloco>
              <Bloco
                titulo={
                  <span className="flex flex-wrap items-center gap-2">
                    Perfil: <PerfilTitulo d={d} />
                  </span>
                }
                descricao={`Base: ${d.perfil.presetBase}`}
              >
                <PerfilKv d={d} duasColunas />
              </Bloco>
            </TabsContent>
            <TabsContent value="precos">
              <Bloco titulo="Preço por canal" descricao={<NotaPrecos d={d} />} semPadding>
                <PrecosTabela d={d} />
              </Bloco>
            </TabsContent>
            <TabsContent value="historico">
              <Card>
                <CardContent className="px-2 pb-2 pt-2">
                  <Historico d={d} />
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>

        <aside className="flex flex-col gap-4">
          <Bloco titulo="Arquivos para imprimir" descricao="Abra no Bambu Studio (os .stl de cada cor juntos, como um objeto só)." className="border-flag/60">
            <Arquivos d={d} />
          </Bloco>
          <Bloco titulo="Custo por unidade" descricao={`${formatGramas(d.custo.gramasPorUnidade)} · ${formatDuracao(d.custo.minutosPorUnidade)} de máquina`}>
            <CustoDetalhe d={d} />
          </Bloco>
          {d.produto.personalizacao.length > 0 && (
            <Bloco titulo="O que pedir ao cliente">
              <Personalizacao d={d} />
            </Bloco>
          )}
          <Bloco titulo="Ficha">
            <FichaKv d={d} />
          </Bloco>
          {d.produto.notas && (
            <Bloco titulo="Notas">
              <p className="text-[13px] leading-relaxed text-muted">{d.produto.notas}</p>
            </Bloco>
          )}
        </aside>
      </div>
    </div>
  );
}
