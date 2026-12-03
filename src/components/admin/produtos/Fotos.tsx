"use client";

/* Photo manager of the product form (Cosmetic ProductPhotoManager): upload several, drag to reorder,
   arrows on phones, first photo is the cover, delete, add by link. */

import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ImagePlus, Link2, Loader2, Star, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { enviarFoto } from "./fotos-upload";

export function Fotos({
  fotos,
  aoMudar,
  slug,
  aoRemover,
  aoErro,
}: {
  fotos: string[];
  aoMudar: (f: string[]) => void;
  slug: string;
  aoRemover: (url: string) => void;
  aoErro: (msg: string) => void;
}) {
  const entrada = useRef<HTMLInputElement>(null);
  const [enviando, setEnviando] = useState(0);
  const [arrastando, setArrastando] = useState<number | null>(null);
  const [soltarAqui, setSoltarAqui] = useState(false);
  const [link, setLink] = useState("");

  const enviar = async (arquivos: FileList | File[]) => {
    const lista = [...arquivos].filter((f) => f.type.startsWith("image/"));
    if (!lista.length) return;
    setEnviando((n) => n + lista.length);
    const novas: string[] = [];
    for (const f of lista) {
      try {
        novas.push(await enviarFoto(slug, f));
      } catch (e) {
        aoErro(`Falha ao enviar ${f.name}: ${(e as Error).message}`);
      } finally {
        setEnviando((n) => n - 1);
      }
    }
    if (novas.length) aoMudar([...fotos, ...novas]);
  };

  const mover = (de: number, para: number) => {
    if (para < 0 || para >= fotos.length || de === para) return;
    const l = [...fotos];
    const [x] = l.splice(de, 1);
    l.splice(para, 0, x);
    aoMudar(l);
  };

  const remover = (i: number) => {
    aoRemover(fotos[i]);
    aoMudar(fotos.filter((_, j) => j !== i));
  };

  return (
    <div>
      <div
        className={cn("grid grid-cols-3 gap-2 sm:grid-cols-4", soltarAqui && "rounded-lg ring-2 ring-flag ring-offset-2 ring-offset-surface")}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes("Files")) {
            e.preventDefault();
            setSoltarAqui(true);
          }
        }}
        onDragLeave={() => setSoltarAqui(false)}
        onDrop={(e) => {
          if (e.dataTransfer.files.length) {
            e.preventDefault();
            setSoltarAqui(false);
            void enviar(e.dataTransfer.files);
          }
        }}
      >
        {fotos.map((url, i) => (
          <div
            key={url + i}
            draggable
            onDragStart={() => setArrastando(i)}
            onDragEnd={() => setArrastando(null)}
            onDragOver={(e) => arrastando != null && e.preventDefault()}
            onDrop={(e) => {
              if (arrastando == null) return;
              e.preventDefault();
              mover(arrastando, i);
              setArrastando(null);
            }}
            className={cn(
              "group relative aspect-square cursor-grab overflow-hidden rounded-lg border bg-surface-2",
              i === 0 ? "border-flag" : "border-line",
              arrastando === i && "opacity-40",
              i === 0 && "col-span-2 row-span-2"
            )}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt={`Foto ${i + 1}`} className="h-full w-full object-cover" draggable={false} />
            {i === 0 && <span className="absolute left-1.5 top-1.5 rounded bg-flag px-1.5 py-0.5 text-[10px] font-black uppercase text-[#141414]">Capa</span>}
            <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-gradient-to-t from-black/70 to-transparent p-1.5 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
              <div className="flex gap-1">
                <BotaoFoto rotulo="Mover para a esquerda" onClick={() => mover(i, i - 1)} disabled={i === 0}>
                  <ArrowLeft />
                </BotaoFoto>
                <BotaoFoto rotulo="Mover para a direita" onClick={() => mover(i, i + 1)} disabled={i === fotos.length - 1}>
                  <ArrowRight />
                </BotaoFoto>
                {i > 0 && (
                  <BotaoFoto rotulo="Usar como capa" onClick={() => mover(i, 0)}>
                    <Star />
                  </BotaoFoto>
                )}
              </div>
              <BotaoFoto rotulo="Apagar foto" onClick={() => remover(i)} perigo>
                <Trash2 />
              </BotaoFoto>
            </div>
          </div>
        ))}
        {Array.from({ length: enviando }).map((_, i) => (
          <div key={`env-${i}`} className="grid aspect-square place-items-center rounded-lg border border-dashed border-line bg-surface-2">
            <Loader2 className="h-5 w-5 animate-spin text-muted" />
          </div>
        ))}
        <button
          type="button"
          onClick={() => entrada.current?.click()}
          className={cn(
            "flex aspect-square flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-line bg-surface text-center text-[11.5px] font-semibold text-muted hover:border-flag hover:text-ink",
            !fotos.length && "col-span-3 aspect-auto py-10 sm:col-span-4"
          )}
        >
          <ImagePlus className="h-6 w-6" strokeWidth={1.5} />
          {fotos.length ? "Adicionar" : "Enviar fotos (arraste aqui ou toque)"}
          {!fotos.length && <span className="font-normal">JPG, PNG ou WebP. Reduzidas para até 2000 px.</span>}
        </button>
      </div>
      <input
        ref={entrada}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          if (e.target.files) void enviar(e.target.files);
          e.target.value = "";
        }}
      />
      <div className="mt-3 flex gap-2">
        <div className="relative flex-1">
          <Link2 className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input value={link} onChange={(e) => setLink(e.target.value)} placeholder="ou cole o link de uma foto" className="pl-8" />
        </div>
        <Button
          type="button"
          variant="outline"
          disabled={!/^https?:\/\/\S+$/.test(link.trim())}
          onClick={() => {
            aoMudar([...fotos, link.trim()]);
            setLink("");
          }}
        >
          Adicionar
        </Button>
      </div>
      <p className="mt-1.5 text-[11.5px] text-muted">Arraste para reordenar. A primeira foto é a capa na loja e nos marketplaces.</p>
    </div>
  );
}

function BotaoFoto({ rotulo, onClick, disabled, perigo, children }: { rotulo: string; onClick: () => void; disabled?: boolean; perigo?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      title={rotulo}
      aria-label={rotulo}
      onClick={onClick}
      disabled={disabled}
      className={cn("grid h-7 w-7 place-items-center rounded-md bg-black/55 text-white backdrop-blur disabled:opacity-30 [&_svg]:h-3.5 [&_svg]:w-3.5", perigo ? "hover:bg-bad" : "hover:bg-black/80")}
    >
      {children}
    </button>
  );
}
