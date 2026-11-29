import Link from "next/link";
import { ArrowLeft, Calculator, Download, FileBox, FileCode2, History, Image as ImageIcon, TriangleAlert } from "lucide-react";
import { Kv, OrigemBadge, StatusBadge, Swatch, Vazio, valorAjuste } from "@/components/catalogo/bits";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn, fmtData, formatDuracao, formatGramas, formatPct, formatUSD } from "@/lib/utils";
import type { DadosProduto } from "./dados";

/* Building blocks shared by the four product page layouts. Each block only renders data;
   the layouts decide where they go. */

export const LICENCA = { propria: "Modelo próprio", comercial: "Licença comercial", "nao-comercial": "NÃO pode vender", verificar: "Verificar licença" } as const;
const RESULTADO = { ok: { label: "Ok", v: "good" }, ajustar: { label: "Ajustar", v: "warn" }, falha: { label: "Falha", v: "bad" } } as const;

export function bytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export function Voltar() {
  return (
    <Link href="/produtos" className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-muted hover:text-ink">
      <ArrowLeft className="h-4 w-4" /> Produtos
    </Link>
  );
}

export function Selos({ d }: { d: DadosProduto }) {
  const p = d.produto;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <StatusBadge status={p.status} />
      <Badge variant={p.licenca.tipo === "nao-comercial" ? "bad" : p.licenca.tipo === "verificar" ? "warn" : "outline"}>{LICENCA[p.licenca.tipo]}</Badge>
      {p.tags.map((t) => (
        <Badge key={t} variant="muted">
          #{t}
        </Badge>
      ))}
    </div>
  );
}

export function Acoes({ d, compacto }: { d: DadosProduto; compacto?: boolean }) {
  return (
    <div className="flex shrink-0 flex-wrap gap-2">
      {d.produto.zipUrl && (
        <Button asChild size={compacto ? "sm" : "default"}>
          <a href={d.produto.zipUrl} download>
            <Download /> Baixar arquivos (.zip)
          </a>
        </Button>
      )}
      <Button asChild variant="outline" size={compacto ? "sm" : "default"}>
        <Link href={`/calculadora?produto=${d.produto.slug}`}>
          <Calculator /> Calculadora
        </Link>
      </Button>
    </div>
  );
}

export function Titulo({ d }: { d: DadosProduto }) {
  return (
    <div className="min-w-0">
      <h1 className="text-[24px] font-extrabold leading-tight tracking-tight md:text-[28px]">{d.produto.nome}</h1>
      <p className="mt-1 max-w-2xl text-[13.5px] text-muted">{d.produto.resumo}</p>
    </div>
  );
}

export function AvisoEstimado({ d }: { d: DadosProduto }) {
  if (d.imp.origem !== "estimado") return null;
  return (
    <div className="flex gap-3 rounded-xl border border-warn/30 bg-warn-bg p-3.5 text-[13px] text-warn">
      <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
      <p>
        Tempo e gramas são <b>estimativas</b>. Depois de fatiar no Bambu Studio, rode <code className="v2-mono">npm run importar-3mf</code> com o arquivo exportado para ficar exato.
      </p>
    </div>
  );
}

export function Galeria({ d, colunas = 2, className }: { d: DadosProduto; colunas?: 1 | 2; className?: string }) {
  const fotos = d.produto.fotos;
  if (!fotos.length)
    return (
      <Vazio titulo="Sem fotos" icon={ImageIcon}>
        Coloque imagens em catalogo/produtos/{d.produto.slug}/fotos.
      </Vazio>
    );
  return (
    <div className={cn("grid gap-3", colunas === 2 ? "grid-cols-2" : "grid-cols-1", className)}>
      {fotos.map((f, i) => (
        <a key={f} href={f} target="_blank" rel="noreferrer" className={cn("overflow-hidden rounded-xl border border-line bg-surface-2", colunas === 2 && i === 0 && fotos.length % 2 === 1 && "col-span-2")}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={f} alt={`${d.produto.nome} — foto ${i + 1}`} className="aspect-[4/3] h-full w-full object-contain p-3" />
        </a>
      ))}
    </div>
  );
}

/** Download list: one row per file plus the zip button. */
export function Arquivos({ d, mostrarZip = true, caminhoCompleto }: { d: DadosProduto; mostrarZip?: boolean; caminhoCompleto?: boolean }) {
  const lista = d.produto.arquivosDisco;
  return (
    <div className="flex flex-col gap-1.5">
      {lista.map((a) =>
        a.existe ? (
          <a key={a.caminho} href={a.url} download className="group flex items-center gap-2.5 rounded-lg border border-line px-3 py-2 transition-colors hover:border-flag hover:bg-surface-2">
            {a.tipo === "scad" ? <FileCode2 className="h-4 w-4 shrink-0 text-muted" /> : <FileBox className="h-4 w-4 shrink-0 text-accent" />}
            <span className="min-w-0 flex-1">
              <span className="v2-mono block truncate text-[12px] font-semibold">{caminhoCompleto ? a.caminho : a.caminho.split("/").pop()}</span>
              <span className="block truncate text-[11.5px] text-muted">{a.descricao}</span>
            </span>
            <span className="v2-mono shrink-0 text-[11px] text-muted">{bytes(a.bytes)}</span>
            <Download className="h-4 w-4 shrink-0 text-muted group-hover:text-ink" />
          </a>
        ) : (
          <div key={a.caminho} className="flex items-center gap-2.5 rounded-lg border border-dashed border-line px-3 py-2">
            <FileBox className="h-4 w-4 shrink-0 text-muted" />
            <span className="v2-mono min-w-0 flex-1 truncate text-[12px]">{a.caminho}</span>
            <Badge variant="bad">Faltando</Badge>
          </div>
        )
      )}
      {!lista.length && <p className="text-[12.5px] text-muted">Nenhum arquivo ainda: coloque em catalogo/produtos/{d.produto.slug}/arquivos/.</p>}
      {mostrarZip && d.produto.zipUrl && (
        <Button asChild className="mt-1.5">
          <a href={d.produto.zipUrl} download>
            <Download /> Baixar tudo (.zip)
          </a>
        </Button>
      )}
    </div>
  );
}

export function AmsTabela({ d }: { d: DadosProduto }) {
  return (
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
        {d.ams.map((a) => (
          <TableRow key={a.slot}>
            <TableCell>
              <span className="v2-mono inline-flex h-6 w-6 items-center justify-center rounded-md bg-surface-2 text-[12px] font-bold">{a.slot}</span>
            </TableCell>
            <TableCell>
              <span className="flex items-center gap-2">
                <Swatch hex={a.filamentoInfo.hex} />
                <span>
                  <span className="font-semibold">
                    {a.filamentoInfo.material} {a.filamentoInfo.cor}
                  </span>
                  <span className="block text-[11.5px] text-muted">{a.filamentoInfo.presetBambu ?? a.filamentoInfo.marca}</span>
                </span>
              </span>
            </TableCell>
            <TableCell>{a.parte}</TableCell>
            <TableCell className="v2-mono text-right">{formatGramas(a.gramas)}</TableCell>
          </TableRow>
        ))}
        {d.imp.purgaG > 0 && (
          <TableRow>
            <TableCell />
            <TableCell className="text-muted" colSpan={2}>
              Purga / torre de troca de cor
            </TableCell>
            <TableCell className="v2-mono text-right text-muted">{formatGramas(d.imp.purgaG)}</TableCell>
          </TableRow>
        )}
      </TableBody>
    </Table>
  );
}

/** Compact AMS list (no table), for narrow columns. */
export function AmsLista({ d, grande }: { d: DadosProduto; grande?: boolean }) {
  return (
    <div className="flex flex-col gap-2">
      {d.ams.map((a) => (
        <div key={a.slot} className={cn("flex items-center gap-3 rounded-lg border border-line", grande ? "p-3.5" : "px-3 py-2")}>
          <span className={cn("v2-mono flex shrink-0 items-center justify-center rounded-md bg-surface-2 font-bold", grande ? "h-9 w-9 text-[15px]" : "h-6 w-6 text-[12px]")}>{a.slot}</span>
          <Swatch hex={a.filamentoInfo.hex} className={grande ? "h-8 w-8" : undefined} />
          <span className="min-w-0 flex-1">
            <span className={cn("block font-semibold", grande ? "text-[15px]" : "text-[13px]")}>
              {a.filamentoInfo.material} {a.filamentoInfo.cor}
            </span>
            <span className="block truncate text-[11.5px] text-muted">
              {a.parte} · {a.filamentoInfo.presetBambu ?? a.filamentoInfo.marca}
            </span>
          </span>
          <span className="v2-mono shrink-0 text-[12.5px]">{formatGramas(a.gramas)}</span>
        </div>
      ))}
      {d.imp.purgaG > 0 && <p className="px-1 text-[12px] text-muted">+ {formatGramas(d.imp.purgaG)} de purga / torre por mesa</p>}
    </div>
  );
}

export function PerfilKv({ d, duasColunas }: { d: DadosProduto; duasColunas?: boolean }) {
  const { perfil, imp, ajustes } = d;
  const linhas: [string, string][] = [
    ["Impressora / bico", `${perfil.impressora} · ${perfil.bico} mm`],
    ["Placa", imp.placa ?? perfil.placa],
    ["Altura de camada", `${perfil.alturaCamada} mm (1ª ${perfil.primeiraCamada})`],
    ["Paredes / topo / base", `${perfil.paredes} / ${perfil.camadasTopo} / ${perfil.camadasBase}`],
    ["Preenchimento", `${perfil.preenchimentoPct}% ${perfil.padraoPreenchimento}`],
    ["Suportes / brim", `${perfil.suportes} / ${perfil.brim}`],
    ...(imp.orientacao ? ([["Orientação", imp.orientacao]] as [string, string][]) : []),
    ...Object.entries(ajustes).map(([k, v]) => [k, valorAjuste(v)] as [string, string]),
  ];
  const meio = Math.ceil(linhas.length / 2);
  const col = (ls: [string, string][]) => ls.map(([k, v]) => <Kv key={k} label={k}>{v}</Kv>);
  return duasColunas ? (
    <div className="grid gap-x-8 md:grid-cols-2">
      <div>{col(linhas.slice(0, meio))}</div>
      <div>{col(linhas.slice(meio))}</div>
    </div>
  ) : (
    <div>{col(linhas)}</div>
  );
}

export function PerfilTitulo({ d }: { d: DadosProduto }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-2 align-middle">
      <Link href="/perfis" className="text-accent hover:underline">
        {d.perfil.nome}
      </Link>
      <OrigemBadge origem={d.imp.origem} />
    </span>
  );
}

export function PrecosTabela({ d }: { d: DadosProduto }) {
  return (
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
        {d.precos.map(({ canal, sugerido, venda, praticado, vendaPraticada }) => (
          <TableRow key={canal.id}>
            <TableCell className="font-semibold">{canal.nome}</TableCell>
            <TableCell className="text-right font-bold text-accent">{sugerido ? formatUSD(sugerido) : "—"}</TableCell>
            <TableCell className="v2-mono text-right text-muted">{venda ? formatUSD(venda.taxa) : "—"}</TableCell>
            <TableCell className="v2-mono text-right">{venda ? formatUSD(venda.lucro) : "—"}</TableCell>
            <TableCell className="text-right">
              {vendaPraticada ? (
                <span>
                  {formatUSD(praticado!)}
                  <span className={cn("block text-[11px]", vendaPraticada.lucro < 0 ? "text-bad" : "text-good")}>
                    {formatUSD(vendaPraticada.lucro)} ({formatPct(vendaPraticada.margem, 0)})
                  </span>
                </span>
              ) : (
                <span className="text-muted">—</span>
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/** Short price list (channel → suggested price), for side columns. */
export function PrecosLista({ d }: { d: DadosProduto }) {
  return (
    <div>
      {d.precos.map(({ canal, sugerido, venda }) => (
        <div key={canal.id} className="flex items-baseline justify-between gap-3 border-b border-line py-2 last:border-0">
          <span className="min-w-0 truncate text-[12.5px] text-muted">{canal.nome}</span>
          <span className="shrink-0 text-right">
            <span className="text-[14px] font-bold text-accent">{sugerido ? formatUSD(sugerido) : "—"}</span>
            {venda && <span className="v2-mono ml-2 text-[11px] text-muted">lucro {formatUSD(venda.lucro)}</span>}
          </span>
        </div>
      ))}
    </div>
  );
}

export function NotaPrecos({ d }: { d: DadosProduto }) {
  return (
    <>
      Sugerido para {formatPct(d.config.margemAlvoPct, 0)} de lucro sobre o preço{d.config.impostoPct ? `, com ${formatPct(d.config.impostoPct)} de custo extra por venda` : ""}. Taxas em{" "}
      <Link href="/canais" className="text-accent hover:underline">
        Canais e taxas
      </Link>
      .
    </>
  );
}

export function CustoDetalhe({ d }: { d: DadosProduto }) {
  return (
    <div>
      {d.linhasCusto.map((l) => (
        <Kv key={l.label} label={l.label} mono>
          {formatUSD(l.v)}
        </Kv>
      ))}
      <div className="mt-3 flex items-baseline justify-between rounded-lg bg-surface-2 px-3 py-2.5">
        <span className="text-[13px] font-bold">Custo total</span>
        <span className="text-[20px] font-extrabold">{formatUSD(d.custo.total)}</span>
      </div>
    </div>
  );
}

export function Personalizacao({ d }: { d: DadosProduto }) {
  if (!d.produto.personalizacao.length) return null;
  return (
    <div>
      {d.produto.personalizacao.map((p) => (
        <Kv key={p.campo} label={p.campo}>
          <span className="font-normal">
            {p.descricao}
            {p.exemplo && <span className="v2-mono block text-[11.5px] text-muted">ex.: {p.exemplo}</span>}
          </span>
        </Kv>
      ))}
    </div>
  );
}

export function Historico({ d }: { d: DadosProduto }) {
  if (!d.produto.impressoes.length)
    return (
      <Vazio titulo="Nenhuma impressão registrada" icon={History}>
        Depois de cada impressão, adicione uma linha em <code className="v2-mono">impressoes</code> no produto.json: data, resultado (ok / ajustar / falha), tempo e gramas reais e o que mudou.
      </Vazio>
    );
  return (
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
        {[...d.produto.impressoes].reverse().map((i, k) => (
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
  );
}

export function FichaKv({ d }: { d: DadosProduto }) {
  const p = d.produto;
  return (
    <div>
      <Kv label="Categoria">{p.categoria}</Kv>
      {p.dimensoesMm && (
        <Kv label="Tamanho" mono>
          {`${p.dimensoesMm.x} × ${p.dimensoesMm.y} × ${p.dimensoesMm.z} mm`}
        </Kv>
      )}
      <Kv label="Licença">{LICENCA[p.licenca.tipo]}</Kv>
    </div>
  );
}

/** Small labelled number, used in the KPI rows. */
export function Numero({ label, valor, dica, destaque }: { label: string; valor: React.ReactNode; dica?: React.ReactNode; destaque?: boolean }) {
  return (
    <div className="min-w-0 rounded-xl border border-line bg-surface p-3.5">
      <p className="v2-mono truncate text-[10px] uppercase tracking-[0.16em] text-muted">{label}</p>
      <p className={cn("mt-1 truncate text-[20px] font-extrabold leading-tight tracking-tight", destaque && "text-accent")}>{valor}</p>
      {dica && <p className="mt-0.5 truncate text-[11.5px] text-muted">{dica}</p>}
    </div>
  );
}
