import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn, formatDuracao, formatGramas, formatUSD } from "@/lib/utils";
import {
  Acoes,
  AmsLista,
  AmsTabela,
  Arquivos,
  AvisoEstimado,
  CustoDetalhe,
  FichaKv,
  Galeria,
  Historico,
  NotaPrecos,
  Numero,
  PerfilKv,
  PerfilTitulo,
  Personalizacao,
  PrecosLista,
  PrecosTabela,
  Selos,
  Titulo,
} from "./blocos";
import type { DadosProduto } from "./dados";

function Cabecalho({ d }: { d: DadosProduto }) {
  return (
    <div className="mb-5 flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
      <div className="min-w-0">
        <div className="mb-2">
          <Selos d={d} />
        </div>
        <Titulo d={d} />
      </div>
      <Acoes d={d} />
    </div>
  );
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

const mesa = (d: DadosProduto) =>
  `Mesa com ${d.imp.unidadesPorMesa} ${d.imp.unidadesPorMesa > 1 ? "unidades" : "unidade"} · ${formatDuracao(d.imp.tempoMin)} · ${formatGramas(d.totalG + d.imp.purgaG)}`;

// ── 1. Abas + lateral (current layout, with the downloads box) ─────────────────
export function LayoutAbas({ d }: { d: DadosProduto }) {
  return (
    <div>
      <Cabecalho d={d} />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
          <Galeria d={d} />
          <Tabs defaultValue="impressao" className="mt-6">
            <TabsList>
              <TabsTrigger value="impressao">Impressão</TabsTrigger>
              <TabsTrigger value="precos">Custos e preços</TabsTrigger>
              <TabsTrigger value="arquivos">Arquivos</TabsTrigger>
              <TabsTrigger value="historico">Histórico ({d.produto.impressoes.length})</TabsTrigger>
            </TabsList>
            <TabsContent value="impressao" className="flex flex-col gap-4">
              <AvisoEstimado d={d} />
              <Bloco titulo="Cores no AMS" descricao={mesa(d)} semPadding>
                <AmsTabela d={d} />
              </Bloco>
              <Bloco titulo={<span className="flex flex-wrap items-center gap-2">Perfil: <PerfilTitulo d={d} /></span>} descricao={`Base: ${d.perfil.presetBase}`}>
                <PerfilKv d={d} duasColunas />
              </Bloco>
            </TabsContent>
            <TabsContent value="precos">
              <Bloco titulo="Preço por canal" descricao={<NotaPrecos d={d} />} semPadding>
                <PrecosTabela d={d} />
              </Bloco>
            </TabsContent>
            <TabsContent value="arquivos" className="flex flex-col gap-4">
              <Bloco titulo="Arquivos" descricao={`Em catalogo/produtos/${d.produto.slug}/`}>
                <Arquivos d={d} caminhoCompleto />
              </Bloco>
              {d.produto.personalizacao.length > 0 && (
                <Bloco titulo="O que pedir ao cliente">
                  <Personalizacao d={d} />
                </Bloco>
              )}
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

// ── 2. Painel com KPIs: everything visible, dashboard style ────────────────────
export function LayoutPainel({ d }: { d: DadosProduto }) {
  const direto = d.precos[0];
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <div className="mb-2">
            <Selos d={d} />
          </div>
          <h1 className="text-[24px] font-extrabold leading-tight tracking-tight md:text-[28px]">{d.produto.nome}</h1>
        </div>
        <Acoes d={d} />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        <Numero label="Tempo da mesa" valor={formatDuracao(d.imp.tempoMin)} dica={`${d.imp.unidadesPorMesa} un · ${formatDuracao(d.custo.minutosPorUnidade)}/un`} />
        <Numero label="Filamento / un" valor={formatGramas(d.custo.gramasPorUnidade)} dica={`${d.ams.length} ${d.ams.length > 1 ? "cores" : "cor"} no AMS`} />
        <Numero label="Custo / un" valor={formatUSD(d.custo.total)} dica={`impressão ${formatUSD(d.custo.impressao)}`} />
        <Numero label={`Sugerido · ${direto.canal.nome.split(" ")[0]}`} valor={direto.sugerido ? formatUSD(direto.sugerido) : "—"} dica={direto.venda ? `lucro ${formatUSD(direto.venda.lucro)}` : undefined} destaque />
        <Numero label="Impressões" valor={`${d.ok}/${d.produto.impressoes.length}`} dica={d.produto.impressoes.length ? "deram certo" : "nenhuma ainda"} />
        <Numero label="Dados" valor={d.imp.origem === "estimado" ? "Estimados" : d.imp.origem === "fatiado" ? "Fatiados" : "Medidos"} dica={d.imp.origem === "estimado" ? "importe o 3MF" : "conferidos"} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Bloco titulo="Arquivos" descricao="Baixe e abra no Bambu Studio." className="border-flag/60">
          <Arquivos d={d} />
        </Bloco>
        <Bloco titulo="Cores no AMS" descricao={mesa(d)}>
          <AmsLista d={d} />
        </Bloco>
        <Bloco titulo={<PerfilTitulo d={d} />} descricao={d.perfil.presetBase.replace(/ \(.*\)$/, "")}>
          <PerfilKv d={d} />
        </Bloco>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Bloco titulo="Preço por canal" descricao={<NotaPrecos d={d} />} semPadding>
          <PrecosTabela d={d} />
        </Bloco>
        <Bloco titulo="Custo por unidade">
          <CustoDetalhe d={d} />
        </Bloco>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Bloco titulo={`Histórico (${d.produto.impressoes.length})`} semPadding>
          <Historico d={d} />
        </Bloco>
        <div className="flex flex-col gap-4">
          <Bloco titulo="Fotos">
            <Galeria d={d} />
          </Bloco>
          {d.produto.notas && (
            <Bloco titulo="Notas">
              <p className="text-[13px] leading-relaxed text-muted">{d.produto.notas}</p>
            </Bloco>
          )}
        </div>
      </div>
    </div>
  );
}

// ── 3. Modo oficina: numbered steps to reprint exactly the same ────────────────
function Passo({ n, titulo, descricao, children, ultimo }: { n: number; titulo: string; descricao?: React.ReactNode; children: React.ReactNode; ultimo?: boolean }) {
  return (
    <div className="relative flex gap-4">
      <div className="flex flex-col items-center">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-[15px] font-extrabold text-primary-fg">{n}</span>
        {!ultimo && <span className="mt-2 w-px flex-1 bg-line" />}
      </div>
      <div className="min-w-0 flex-1 pb-7">
        <h2 className="text-[16px] font-bold leading-9">{titulo}</h2>
        {descricao && <p className="mb-3 text-[13px] text-muted">{descricao}</p>}
        {children}
      </div>
    </div>
  );
}

export function LayoutOficina({ d }: { d: DadosProduto }) {
  return (
    <div>
      <Cabecalho d={d} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0">
          <Passo n={1} titulo="Baixar os arquivos" descricao="No Bambu Studio, importe os .stl de cada cor juntos e responda “Sim” para virar um objeto só.">
            <Arquivos d={d} />
          </Passo>
          <Passo n={2} titulo="Carregar o AMS" descricao="Coloque cada rolo no slot indicado e pinte cada parte com o slot correspondente.">
            <AmsLista d={d} grande />
          </Passo>
          <Passo n={3} titulo="Conferir o perfil" descricao={<>Use o perfil <PerfilTitulo d={d} /> (base: {d.perfil.presetBase.replace(/ \(.*\)$/, "")}).</>}>
            <Card>
              <CardContent className="pt-3">
                <PerfilKv d={d} duasColunas />
              </CardContent>
            </Card>
          </Passo>
          <Passo n={4} titulo="Imprimir" descricao={mesa(d)}>
            <div className="flex flex-col gap-3">
              <AvisoEstimado d={d} />
              <div className="grid grid-cols-3 gap-3">
                <Numero label="Tempo" valor={formatDuracao(d.imp.tempoMin)} />
                <Numero label="Filamento" valor={formatGramas(d.totalG + d.imp.purgaG)} />
                <Numero label="Peças" valor={d.imp.unidadesPorMesa} />
              </div>
            </div>
          </Passo>
          <Passo n={5} titulo="Registrar o resultado" descricao="Anote data, resultado, tempo e gramas reais em impressoes no produto.json." ultimo>
            <Card>
              <CardContent className={cn(d.produto.impressoes.length ? "px-2 pb-2 pt-2" : "p-0")}>
                <Historico d={d} />
              </CardContent>
            </Card>
          </Passo>
        </div>
        <aside className="flex flex-col gap-4 lg:sticky lg:top-[76px] lg:self-start">
          <Card>
            <CardHeader className="flex-row items-baseline justify-between">
              <CardTitle>Custo / unidade</CardTitle>
              <span className="text-[22px] font-extrabold">{formatUSD(d.custo.total)}</span>
            </CardHeader>
            <CardContent>
              <PrecosLista d={d} />
            </CardContent>
          </Card>
          <Galeria d={d} colunas={2} />
          {d.produto.personalizacao.length > 0 && (
            <Bloco titulo="O que pedir ao cliente">
              <Personalizacao d={d} />
            </Bloco>
          )}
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

// ── 4. Ficha única: one column, stacked sections ───────────────────────────────
function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-line pt-4">
      <h2 className="v2-mono sticky top-14 z-[5] -mx-1 mb-3 bg-bg px-1 py-1.5 text-[11px] uppercase tracking-[0.18em] text-accent">{titulo}</h2>
      {children}
    </section>
  );
}

export function LayoutFicha({ d }: { d: DadosProduto }) {
  const foto = d.produto.fotos[0];
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        {foto && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={foto} alt={d.produto.nome} className="h-36 w-36 shrink-0 rounded-xl border border-line bg-surface-2 object-contain p-2" />
        )}
        <div className="min-w-0 flex-1">
          <Selos d={d} />
          <h1 className="mt-2 text-[24px] font-extrabold leading-tight tracking-tight">{d.produto.nome}</h1>
          <p className="mt-1 text-[13px] text-muted">{d.produto.resumo}</p>
          <p className="v2-mono mt-2 text-[12.5px]">
            {formatDuracao(d.imp.tempoMin)} · {formatGramas(d.totalG + d.imp.purgaG)} · custo {formatUSD(d.custo.total)}/un · sugerido {d.precos[0].sugerido ? formatUSD(d.precos[0].sugerido) : "—"}
          </p>
          <div className="mt-3">
            <Acoes d={d} compacto />
          </div>
        </div>
      </div>
      <AvisoEstimado d={d} />

      <Secao titulo="Arquivos">
        <Arquivos d={d} mostrarZip={false} caminhoCompleto />
      </Secao>
      <Secao titulo={`Cores no AMS · ${mesa(d)}`}>
        <AmsLista d={d} />
      </Secao>
      <Secao titulo={`Perfil · ${d.perfil.nome}`}>
        <PerfilKv d={d} duasColunas />
      </Secao>
      <Secao titulo="Custo e preços">
        <div className="grid gap-5 md:grid-cols-2">
          <CustoDetalhe d={d} />
          <PrecosLista d={d} />
        </div>
      </Secao>
      {d.produto.personalizacao.length > 0 && (
        <Secao titulo="O que pedir ao cliente">
          <Personalizacao d={d} />
        </Secao>
      )}
      <Secao titulo={`Histórico (${d.produto.impressoes.length})`}>
        <Historico d={d} />
      </Secao>
      {d.produto.fotos.length > 1 && (
        <Secao titulo="Fotos">
          <Galeria d={d} />
        </Secao>
      )}
      {d.produto.notas && (
        <Secao titulo="Notas">
          <p className="text-[13px] leading-relaxed text-muted">{d.produto.notas}</p>
        </Secao>
      )}
    </div>
  );
}
