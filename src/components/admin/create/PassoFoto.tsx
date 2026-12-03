"use client";

import { useEffect, useRef, useState } from "react";
import { Box, Camera, Loader2, Ruler } from "lucide-react";
import { Button } from "@/components/ui/button";
import { medirArquivo, type Medicao } from "@/lib/create/medir";
import type { DadosFonte } from "@/lib/create/campos";
import { formatDuracao } from "@/lib/utils";
import { Aviso, Passo } from "./bits";
import { carregarImagem, enviarArquivo, paraBlob, reduzir } from "./imagens";
import type { AjustesArte } from "./projeto";
import type { FotoArte } from "./desenhar-artes";

/** Checkerboard behind transparent previews. */
const XADREZ = { backgroundImage: "conic-gradient(#0000 25%, #8882 0 50%, #0000 0 75%, #8882 0)", backgroundSize: "16px 16px" };

function Previa({ foto }: { foto: FotoArte }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const p = reduzir(foto.img, 640);
    c.width = p.width;
    c.height = p.height;
    c.getContext("2d")!.drawImage(p, 0, 0);
  }, [foto]);
  return <canvas ref={ref} className="mx-auto block max-h-72 w-auto max-w-full rounded-lg" style={foto.recortada ? XADREZ : undefined} />;
}

export function PassoFoto({
  fotoUrl,
  foto,
  carregandoFoto,
  ajustes,
  dados,
  garantirId,
  aoMudarFoto,
  aoMudarAjustes,
  aoMudarDados,
  fundoFalhou,
}: {
  fotoUrl: string | null;
  foto: FotoArte | null;
  carregandoFoto: boolean;
  ajustes: AjustesArte;
  dados: DadosFonte;
  garantirId: () => Promise<string>;
  aoMudarFoto: (url: string) => void;
  aoMudarAjustes: (a: AjustesArte) => void;
  aoMudarDados: (d: DadosFonte) => void;
  fundoFalhou: boolean;
}) {
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const [medicao, setMedicao] = useState<(Medicao & { arquivo: string }) | null>(null);
  const [medindo, setMedindo] = useState(false);

  const enviarFoto = async (f: File | undefined) => {
    if (!f) return;
    setErro("");
    setEnviando(true);
    try {
      const img = await carregarImagem(f);
      const blob = await paraBlob(reduzir(img, 2400, "#fff"), "image/jpeg", 0.92);
      const id = await garantirId();
      const url = await enviarArquivo(`create/${id}/foto-${Date.now().toString(36)}.jpg`, blob);
      aoMudarFoto(url);
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setEnviando(false);
    }
  };

  const medir = async (f: File | undefined) => {
    if (!f) return;
    setErro("");
    setMedindo(true);
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      // Parsing a big mesh blocks the page for a moment; let the spinner paint first.
      await new Promise((r) => setTimeout(r, 30));
      setMedicao({ ...medirArquivo(f.name, bytes), arquivo: f.name });
    } catch (e) {
      setErro(`Não foi possível medir: ${(e as Error).message}`);
    } finally {
      setMedindo(false);
    }
  };

  const usarMedidas = (m: Medicao, qual: "tamanho" | "maiorObjeto") => {
    const t = m[qual];
    // STL/3MF are Z-up: X = width, Y = depth, Z = height.
    const d: DadosFonte = { ...dados, larguraMm: t[0] || dados.larguraMm, profundidadeMm: t[1] || dados.profundidadeMm, alturaMm: t[2] || dados.alturaMm, tamanho: "" };
    if (m.tempoMin) d.tempoMin = m.tempoMin;
    if (m.filamentoG) d.filamentoG = m.filamentoG;
    if (m.placas) d.placas = m.placas;
    if (m.materiais.length) d.material = m.materiais.join(" + ");
    if (m.cores.length && !dados.cores.length) d.cores = m.cores;
    aoMudarDados(d);
  };

  const fmt = (t: [number, number, number]) => t.map((x) => Math.round(x * 10) / 10).join(" × ");

  return (
    <Passo n={2} id="foto" titulo="Foto do produto" descricao="Uma foto da peça impressa (de preferência num fundo liso). As 7 artes saem dela. Opcional: o arquivo 3D para medir.">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-3">
          <label className="relative flex min-h-[220px] cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border-2 border-dashed border-line bg-surface-2 p-3 text-center text-[13px] text-muted hover:border-flag hover:text-ink">
            {foto ? (
              <Previa foto={foto} />
            ) : carregandoFoto ? (
              <Loader2 className="h-6 w-6 animate-spin" />
            ) : (
              <>
                <Camera className="h-7 w-7" />
                <span className="font-semibold">Escolher foto</span>
                <span className="text-[12px]">JPG/PNG/HEIC exportado; reduzimos para 2400 px</span>
              </>
            )}
            {enviando && (
              <span className="absolute inset-0 grid place-items-center bg-black/40 text-white">
                <Loader2 className="h-6 w-6 animate-spin" />
              </span>
            )}
            <input type="file" accept="image/*" className="hidden" onChange={(e) => enviarFoto(e.target.files?.[0])} disabled={enviando} />
          </label>
          {fotoUrl && <p className="text-[12px] text-muted">Toque na foto para trocar.</p>}
          <div className="rounded-lg border border-line p-3">
            <label className="flex items-center gap-2 text-[13px] font-semibold">
              <input type="checkbox" checked={ajustes.removerFundo} onChange={(e) => aoMudarAjustes({ ...ajustes, removerFundo: e.target.checked })} className="h-4 w-4 accent-[var(--v2-flag)]" />
              Remover o fundo
            </label>
            <p className="mt-1 text-[12px] text-muted">Funciona bem com fundo liso (papel, parede). Ajuste a tolerância se cortar a peça ou deixar fundo.</p>
            {ajustes.removerFundo && (
              <label className="mt-2 flex items-center gap-3 text-[12px] text-muted">
                Tolerância
                <input type="range" min={10} max={110} step={5} value={ajustes.tolerancia} onChange={(e) => aoMudarAjustes({ ...ajustes, tolerancia: Number(e.target.value) })} className="flex-1 accent-[var(--v2-flag)]" />
                <span className="v2-mono w-8 text-right">{ajustes.tolerancia}</span>
              </label>
            )}
            {ajustes.removerFundo && fundoFalhou && <Aviso tom="atencao" className="mt-2">Não deu para separar a peça do fundo nesta foto. Mude a tolerância ou use a foto inteira (as artes funcionam igual, com moldura).</Aviso>}
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <div className="rounded-lg border border-line p-3">
            <p className="flex items-center gap-2 text-[13px] font-semibold">
              <Ruler className="h-4 w-4" /> Medir pelo arquivo 3D
            </p>
            <p className="mt-1 text-[12px] text-muted">Envie o .stl ou .3mf baixado. Medimos aqui no navegador (o arquivo não é enviado). Um .3mf fatiado no Bambu Studio também traz tempo e gramas.</p>
            <label className="mt-2 inline-flex">
              <span className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-md border border-line bg-surface px-3 text-[12.5px] font-semibold hover:bg-surface-2">
                {medindo ? <Loader2 className="h-4 w-4 animate-spin" /> : <Box className="h-4 w-4" />} Escolher .stl / .3mf
              </span>
              <input type="file" accept=".stl,.3mf" className="hidden" onChange={(e) => medir(e.target.files?.[0])} />
            </label>
            {medicao && (
              <div className="mt-3 space-y-1 text-[12.5px]">
                <p className="truncate font-semibold">{medicao.arquivo}</p>
                <p>
                  Tudo: <span className="v2-mono">{fmt(medicao.tamanho)} mm</span> (L × P × A)
                </p>
                {medicao.objetos > 1 && (
                  <p>
                    Maior peça: <span className="v2-mono">{fmt(medicao.maiorObjeto)} mm</span> · {medicao.objetos} peças
                  </p>
                )}
                {(medicao.tempoMin || medicao.filamentoG) && (
                  <p>
                    Fatiado: {medicao.tempoMin ? formatDuracao(medicao.tempoMin) : "—"} · {medicao.filamentoG ? `${medicao.filamentoG} g` : "—"}
                    {medicao.placas ? ` · ${medicao.placas} placa(s)` : ""}
                  </p>
                )}
                {medicao.materiais.length > 0 && <p>Materiais: {medicao.materiais.join(", ")}</p>}
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button type="button" size="sm" onClick={() => usarMedidas(medicao, "tamanho")}>
                    Usar estas medidas
                  </Button>
                  {medicao.objetos > 1 && (
                    <Button type="button" size="sm" variant="outline" onClick={() => usarMedidas(medicao, "maiorObjeto")}>
                      Usar a maior peça
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>
          {erro && <Aviso tom="erro">{erro}</Aviso>}
        </div>
      </div>
    </Passo>
  );
}
