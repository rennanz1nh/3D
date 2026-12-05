"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, Check, Copy, Download, Link2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ARTES, type TipoArte } from "@/lib/create/artes";
import { cn } from "@/lib/utils";
import { Aviso, Campo, CampoNumero, copiar } from "./bits";
import { desenharArte, formatoDaArte, type TextosArte } from "./desenhar-artes";
import { baixarBlob, carregarImagem, enviarArquivo, paraBlob, recortarFundo } from "./imagens";
import { handleDaLoja } from "./projeto";

const TEXTOS: TextosArte = { nome: "", slogan: "", presente: "", preco: null, precoPromo: null, cores: [], diasProducao: 3, larguraMm: null, profundidadeMm: null, alturaMm: null, material: "PLA", tipoPeca: "", usos: [], destaques: [], selos: [], handle: "" };

/** One art from any photo with the same templates as the Esteira (nothing is saved unless you ask). */
export function EstudioLivre() {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [tipo, setTipo] = useState<TipoArte>("capa");
  const [t, setT] = useState<TextosArte>(TEXTOS);
  const [removerFundo, setRemoverFundo] = useState(false);
  const [tolerancia, setTolerancia] = useState(40);
  const [desenhando, setDesenhando] = useState(false);
  const [ocupado, setOcupado] = useState<"baixar" | "link" | null>(null);
  const [link, setLink] = useState("");
  const [copiado, setCopiado] = useState(false);
  const [erro, setErro] = useState("");
  const previa = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    handleDaLoja()
      .then((h) => h && setT((x) => (x.handle ? x : { ...x, handle: h })))
      .catch(() => {});
  }, []);

  const recorte = useMemo(() => (img && removerFundo ? recortarFundo(img, tolerancia) : null), [img, removerFundo, tolerancia]);
  const foto = useMemo(() => (img ? (recorte ? { img: recorte.canvas, recortada: true } : { img, recortada: false }) : null), [img, recorte]);

  // Live preview at a smaller scale.
  useEffect(() => {
    if (!foto) return;
    let cancelado = false;
    const id = setTimeout(async () => {
      setDesenhando(true);
      try {
        const c = await desenharArte(tipo, foto, t, tipo === "story" ? 0.5 : 0.45);
        const alvo = previa.current;
        if (cancelado || !alvo) return;
        alvo.width = c.width;
        alvo.height = c.height;
        alvo.getContext("2d")!.drawImage(c, 0, 0);
      } finally {
        if (!cancelado) setDesenhando(false);
      }
    }, 250);
    return () => {
      cancelado = true;
      clearTimeout(id);
    };
  }, [foto, tipo, t]);

  const set = <K extends keyof TextosArte>(k: K, v: TextosArte[K]) => setT((x) => ({ ...x, [k]: v }));

  const gerarBlob = async () => paraBlob(await desenharArte(tipo, foto!, t), "image/jpeg", 0.9);

  const baixar = async () => {
    setErro("");
    setOcupado("baixar");
    try {
      const fmt = formatoDaArte(tipo);
      baixarBlob(await gerarBlob(), `prophecy-${tipo}-${fmt.w}x${fmt.h}.jpg`);
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setOcupado(null);
    }
  };

  const enviar = async () => {
    setErro("");
    setOcupado("link");
    try {
      setLink(await enviarArquivo(`social/estudio/${tipo}-${Date.now().toString(36)}.jpg`, await gerarBlob()));
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setOcupado(null);
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[380px_1fr]">
      <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4">
        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border-2 border-dashed border-line bg-surface-2 px-3 py-5 text-[13px] font-semibold text-muted hover:border-flag hover:text-ink">
          <Camera className="h-4 w-4" /> {img ? "Trocar foto" : "Escolher foto"}
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              setErro("");
              setLink("");
              try {
                setImg(await carregarImagem(f));
              } catch (err) {
                setErro((err as Error).message);
              }
            }}
          />
        </label>
        <label className="flex items-center gap-2 text-[13px] font-semibold">
          <input type="checkbox" checked={removerFundo} onChange={(e) => setRemoverFundo(e.target.checked)} className="h-4 w-4 accent-[var(--v2-flag)]" /> Remover o fundo
        </label>
        {removerFundo && (
          <label className="flex items-center gap-3 text-[12px] text-muted">
            Tolerância
            <input type="range" min={10} max={110} step={5} value={tolerancia} onChange={(e) => setTolerancia(Number(e.target.value))} className="flex-1 accent-[var(--v2-flag)]" />
          </label>
        )}
        {removerFundo && img && !recorte && <Aviso tom="atencao">Não deu para separar o fundo; usando a foto inteira.</Aviso>}

        <div className="flex flex-wrap gap-1.5">
          {ARTES.map((a) => (
            <button
              key={a.tipo}
              type="button"
              onClick={() => setTipo(a.tipo)}
              className={cn("rounded-md border px-2.5 py-1 text-[12px] font-semibold", tipo === a.tipo ? "border-transparent bg-primary text-primary-fg" : "border-line text-muted hover:text-ink")}
            >
              {a.titulo}
            </button>
          ))}
        </div>
        <p className="text-[12px] text-muted">{ARTES.find((a) => a.tipo === tipo)?.descricao} {formatoDaArte(tipo).rotulo}.</p>

        <Campo rotulo="Nome do produto">
          <Input value={t.nome} onChange={(e) => set("nome", e.target.value)} placeholder="Articulated Dragon" />
        </Campo>
        <Campo rotulo="Frase principal">
          <Input value={t.slogan} onChange={(e) => set("slogan", e.target.value)} placeholder="Meet your new desk buddy" />
        </Campo>
        {tipo === "presente" && (
          <Campo rotulo="Frase de presente">
            <Input value={t.presente} onChange={(e) => set("presente", e.target.value)} placeholder="The perfect gift for dragon lovers" />
          </Campo>
        )}
        {(tipo === "oferta" || tipo === "story") && (
          <div className="grid grid-cols-2 gap-2">
            <Campo rotulo="Preço (US$)">
              <CampoNumero valor={t.preco} aoMudar={(v) => set("preco", v)} />
            </Campo>
            <Campo rotulo="Promoção (US$)">
              <CampoNumero valor={t.precoPromo} aoMudar={(v) => set("precoPromo", v)} />
            </Campo>
          </div>
        )}
        {tipo === "medidas" && (
          <div className="grid grid-cols-3 gap-2">
            <Campo rotulo="Larg. mm">
              <CampoNumero valor={t.larguraMm} aoMudar={(v) => set("larguraMm", v)} />
            </Campo>
            <Campo rotulo="Prof. mm">
              <CampoNumero valor={t.profundidadeMm} aoMudar={(v) => set("profundidadeMm", v)} />
            </Campo>
            <Campo rotulo="Alt. mm">
              <CampoNumero valor={t.alturaMm} aoMudar={(v) => set("alturaMm", v)} />
            </Campo>
          </div>
        )}
        {tipo === "cores" && (
          <>
            <Campo rotulo="Cores" dica="Separe por vírgula: #FFC400, black, red">
              <Input value={t.cores.join(", ")} onChange={(e) => set("cores", e.target.value.split(",").map((c) => c.trim()).filter(Boolean))} />
            </Campo>
            <div className="grid grid-cols-2 gap-2">
              <Campo rotulo="Material">
                <Input value={t.material} onChange={(e) => set("material", e.target.value)} />
              </Campo>
              <Campo rotulo="Dias de produção">
                <CampoNumero valor={t.diasProducao} aoMudar={(v) => set("diasProducao", v ?? 3)} passo="1" />
              </Campo>
            </div>
          </>
        )}
        {tipo === "instagram" && (
          <Campo rotulo="@ do Instagram">
            <Input value={t.handle} onChange={(e) => set("handle", e.target.value)} placeholder="@prophecystudio" />
          </Campo>
        )}
      </div>

      <div className="flex min-w-0 flex-col gap-3">
        <div className="relative flex min-h-[320px] items-center justify-center overflow-hidden rounded-xl border border-line bg-surface-2 p-3">
          {img ? <canvas ref={previa} className={cn("h-auto max-h-[70vh] w-auto max-w-full rounded-md shadow", desenhando && "opacity-70")} /> : <p className="text-[13px] text-muted">Escolha uma foto para ver a arte.</p>}
          {desenhando && <Loader2 className="absolute right-3 top-3 h-4 w-4 animate-spin text-muted" />}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={baixar} disabled={!foto || !!ocupado}>
            {ocupado === "baixar" ? <Loader2 className="animate-spin" /> : <Download />} Baixar JPG
          </Button>
          <Button type="button" variant="outline" onClick={enviar} disabled={!foto || !!ocupado}>
            {ocupado === "link" ? <Loader2 className="animate-spin" /> : <Link2 />} Salvar e pegar link
          </Button>
        </div>
        {link && (
          <div className="flex items-center gap-2 rounded-lg border border-line bg-surface p-2">
            <Input value={link} readOnly className="v2-mono text-[11.5px]" onFocus={(e) => e.target.select()} />
            <Button
              type="button"
              size="icon"
              variant="outline"
              onClick={async () => {
                if (await copiar(link)) {
                  setCopiado(true);
                  setTimeout(() => setCopiado(false), 1500);
                }
              }}
              aria-label="Copiar link"
            >
              {copiado ? <Check /> : <Copy />}
            </Button>
          </div>
        )}
        {link && <p className="text-[12px] text-muted">O link pode ser usado como mídia de um post em Social Media.</p>}
        {erro && <Aviso tom="erro">{erro}</Aviso>}
      </div>
    </div>
  );
}
