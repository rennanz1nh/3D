"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, Download, ImagePlus, Images, Loader2, RefreshCw, Sparkles, Trash2, Wand2 } from "lucide-react";
import { gerarCenaIA } from "@/app/admin/create/acoes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ARTES, ARTES_ESTEIRA, FORMATOS, mover, TITULO_ARTE, type ArteProjeto, type TipoArte } from "@/lib/create/artes";
import { CENAS, type TipoCena } from "@/lib/create/produto";
import { briefVazio, TOTAL_SLOTS, type BriefEsteira } from "@/lib/create/esteira";
import { PainelArtes } from "../artes/PainelArtes";
import { cn } from "@/lib/utils";
import { Aviso, Campo, Passo, Selecao } from "./bits";
import { desenharArte, formatoDaArte, type FotoArte, type TextosArte } from "./desenhar-artes";
import { baixarUrl, carregarImagem, enviarArquivo, extensao, paraBlob, reduzir } from "./imagens";

const novoId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);

export function PassoArtes({
  artes,
  aoMudar,
  foto,
  fotoUrl,
  textos,
  slogan,
  presente,
  handle,
  aoMudarTextos,
  garantirId,
  ia,
  nomeArquivo,
  destaques = [],
  tamanho = "",
}: {
  artes: ArteProjeto[];
  aoMudar: (a: ArteProjeto[] | ((atual: ArteProjeto[]) => ArteProjeto[])) => void;
  foto: FotoArte | null;
  fotoUrl: string | null;
  textos: TextosArte;
  slogan: string;
  presente: string;
  handle: string;
  aoMudarTextos: (t: { slogan?: string; presente?: string; handle?: string }) => void;
  garantirId: () => Promise<string>;
  ia: { imagem: boolean; modeloImagem: string };
  nomeArquivo: string;
  /** Bullets of step 4, used by the AI prompts of the 7-art panel. */
  destaques?: string[];
  tamanho?: string;
}) {
  const [gerando, setGerando] = useState<{ feitas: number; total: number } | null>(null);
  const [refazendo, setRefazendo] = useState<string | null>(null);
  const [erro, setErro] = useState("");
  const [cena, setCena] = useState<TipoCena>("mesa");
  const [cenaExtra, setCenaExtra] = useState("");
  const [gerandoCena, setGerandoCena] = useState(false);
  const [enviandoExtra, setEnviandoExtra] = useState(false);
  const [painel, setPainel] = useState(false);

  // The same brief the product page sends to the shared 7-art panel.
  const brief: BriefEsteira = {
    ...briefVazio(),
    nome: textos.nome,
    material: textos.material || "PLA",
    cores: textos.cores,
    tamanho,
    larguraMm: textos.larguraMm,
    alturaMm: textos.alturaMm,
    destaques,
    tipoPeca: textos.tipoPeca,
    usos: textos.usos,
    selos: textos.selos,
    slogan,
    presente,
    preco: textos.preco,
    precoPromo: textos.precoPromo,
    diasProducao: textos.diasProducao,
    handle,
  };

  const renderizar = async (tipo: TipoArte, id: string) => {
    const c = await desenharArte(tipo, foto!, textos);
    const blob = await paraBlob(c, "image/jpeg", 0.9);
    const url = await enviarArquivo(`create/${id}/arte-${tipo}-${Date.now().toString(36)}.jpg`, blob);
    return { id: novoId(), tipo, titulo: TITULO_ARTE[tipo], url, usar: true, formato: formatoDaArte(tipo).id } satisfies ArteProjeto;
  };

  const gerarTodas = async () => {
    if (!foto) return;
    setErro("");
    const id = await garantirId();
    setGerando({ feitas: 0, total: ARTES_ESTEIRA.length });
    try {
      const novas: ArteProjeto[] = [];
      for (const a of ARTES_ESTEIRA) {
        novas.push(await renderizar(a.tipo, id));
        setGerando({ feitas: novas.length, total: ARTES_ESTEIRA.length });
      }
      // Template arts are replaced; AI scenes and uploaded pictures stay at the end.
      aoMudar((atual) => [...novas, ...atual.filter((x) => !ARTES.some((a) => a.tipo === x.tipo))]);
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setGerando(null);
    }
  };

  const refazer = async (arte: ArteProjeto) => {
    if (!foto || !ARTES.some((a) => a.tipo === arte.tipo)) return;
    setErro("");
    setRefazendo(arte.id);
    try {
      const id = await garantirId();
      const nova = await renderizar(arte.tipo as TipoArte, id);
      aoMudar((atual) => atual.map((x) => (x.id === arte.id ? { ...nova, id: arte.id, usar: arte.usar } : x)));
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setRefazendo(null);
    }
  };

  const gerarCena = async () => {
    if (!fotoUrl) return;
    setErro("");
    setGerandoCena(true);
    try {
      const id = await garantirId();
      const r = await gerarCenaIA({ projetoId: id, fotoUrl, tipo: cena, extra: cenaExtra });
      if (!r.ok) setErro(r.erro);
      else aoMudar((atual) => [...atual, { id: novoId(), tipo: `ia-${cena}`, titulo: `Cena IA: ${CENAS.find((c) => c.tipo === cena)?.titulo ?? cena}`, url: r.url, prompt: r.prompt, usar: true, formato: "listing" }]);
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setGerandoCena(false);
    }
  };

  const enviarExtra = async (f: File | undefined) => {
    if (!f) return;
    setErro("");
    setEnviandoExtra(true);
    try {
      const id = await garantirId();
      const img = await carregarImagem(f);
      const blob = await paraBlob(reduzir(img, 2400, "#fff"), "image/jpeg", 0.9);
      const url = await enviarArquivo(`create/${id}/extra-${Date.now().toString(36)}.jpg`, blob);
      aoMudar((atual) => [...atual, { id: novoId(), tipo: "foto", titulo: "Foto extra", url, usar: true, formato: "listing" }]);
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setEnviandoExtra(false);
    }
  };

  const atualizar = (id: string, p: Partial<ArteProjeto>) => aoMudar((atual) => atual.map((a) => (a.id === id ? { ...a, ...p } : a)));

  return (
    <Passo
      n={3}
      id="artes"
      titulo="Artes"
      descricao="7 artes prontas (Etsy/eBay 2000×2000, Instagram 1080×1080, story 1080×1920) desenhadas aqui no navegador. Marque as que vão para o anúncio e ordene."
      acoes={
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => setPainel(true)} disabled={!fotoUrl}>
            <Images /> Painel das {TOTAL_SLOTS} artes
          </Button>
          <Button type="button" onClick={gerarTodas} disabled={!foto || !!gerando}>
            {gerando ? <Loader2 className="animate-spin" /> : <Wand2 />}
            {gerando ? `Gerando ${gerando.feitas}/${gerando.total}` : artes.length ? "Gerar de novo" : "Gerar as 7 artes"}
          </Button>
        </div>
      }
    >
      {!foto && <Aviso tom="atencao" className="mb-3">Envie a foto do produto no passo 2 para gerar as artes.</Aviso>}
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Campo rotulo="Frase principal (EN)" dica="Capa e story. A IA do passo 4 também sugere.">
          <Input value={slogan} onChange={(e) => aoMudarTextos({ slogan: e.target.value })} placeholder="Meet your new desk buddy" maxLength={60} />
        </Campo>
        <Campo rotulo="Frase de presente (EN)">
          <Input value={presente} onChange={(e) => aoMudarTextos({ presente: e.target.value })} placeholder="The perfect gift for dragon lovers" maxLength={70} />
        </Campo>
        <Campo rotulo="@ do Instagram nas artes">
          <Input value={handle} onChange={(e) => aoMudarTextos({ handle: e.target.value })} placeholder="@prophecystudio" maxLength={40} />
        </Campo>
      </div>
      <p className="mb-3 text-[12px] text-muted">Mudou texto, preço, medidas ou a foto? Clique em “Gerar de novo” (ou ↻ numa arte) para redesenhar.</p>

      {artes.length > 0 && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
          {artes.map((a, i) => (
            <div key={a.id} className={cn("flex flex-col overflow-hidden rounded-lg border bg-surface-2", a.usar === false ? "border-line opacity-55" : "border-line")}>
              <a href={a.url} target="_blank" rel="noreferrer" className="relative block bg-black/5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={a.url} alt={a.titulo} className={cn("w-full object-contain", a.formato === "story" ? "aspect-[9/16]" : "aspect-square")} loading="lazy" />
                <span className="absolute left-1.5 top-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[10.5px] font-bold text-white">{i + 1}</span>
              </a>
              <div className="flex flex-1 flex-col gap-1.5 p-2">
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate text-[12px] font-bold">{a.titulo}</span>
                  {a.tipo.startsWith("ia-") && <Badge variant="default">IA</Badge>}
                </div>
                <span className="text-[10.5px] text-muted">{FORMATOS[(a.formato as keyof typeof FORMATOS) ?? "listing"]?.rotulo ?? a.formato}</span>
                <label className="flex items-center gap-1.5 text-[12px]">
                  <input type="checkbox" checked={a.usar !== false} onChange={(e) => atualizar(a.id, { usar: e.target.checked })} className="h-3.5 w-3.5 accent-[var(--v2-flag)]" /> usar no anúncio
                </label>
                <div className="mt-auto flex flex-wrap gap-0.5">
                  <Button type="button" size="icon" variant="ghost" className="h-7 w-7" title="Mover para trás" onClick={() => aoMudar((atual) => mover(atual, i, -1))} disabled={i === 0}>
                    <ArrowLeft />
                  </Button>
                  <Button type="button" size="icon" variant="ghost" className="h-7 w-7" title="Mover para frente" onClick={() => aoMudar((atual) => mover(atual, i, 1))} disabled={i === artes.length - 1}>
                    <ArrowRight />
                  </Button>
                  {ARTES.some((x) => x.tipo === a.tipo) && (
                    <Button type="button" size="icon" variant="ghost" className="h-7 w-7" title="Redesenhar" onClick={() => refazer(a)} disabled={!foto || refazendo === a.id}>
                      {refazendo === a.id ? <Loader2 className="animate-spin" /> : <RefreshCw />}
                    </Button>
                  )}
                  <Button type="button" size="icon" variant="ghost" className="h-7 w-7" title="Baixar" onClick={() => baixarUrl(a.url, `${nomeArquivo}-${i + 1}-${a.tipo}.${extensao(a.url)}`).catch((e) => setErro((e as Error).message))}>
                    <Download />
                  </Button>
                  <Button type="button" size="icon" variant="ghost" className="h-7 w-7 hover:text-bad" title="Tirar da lista" onClick={() => aoMudar((atual) => atual.filter((x) => x.id !== a.id))}>
                    <Trash2 />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="mt-4 grid gap-3 lg:grid-cols-[1fr_auto]">
        <div className="rounded-lg border border-line p-3">
          <p className="flex items-center gap-2 text-[13px] font-semibold">
            <Sparkles className="h-4 w-4 text-accent" /> Cenas com IA (bônus)
          </p>
          {ia.imagem ? (
            <>
              <p className="mt-1 text-[12px] text-muted">Gera uma foto de ambiente a partir da sua foto ({ia.modeloImagem}). Confira se a peça saiu igual antes de usar.</p>
              <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                <Selecao value={cena} onChange={(e) => setCena(e.target.value as TipoCena)} className="sm:w-48">
                  {CENAS.map((c) => (
                    <option key={c.tipo} value={c.tipo}>
                      {c.titulo}
                    </option>
                  ))}
                </Selecao>
                <Input value={cenaExtra} onChange={(e) => setCenaExtra(e.target.value)} placeholder={cena === "livre" ? "Describe the scene in English" : "Detalhe extra (opcional, em inglês)"} />
                <Button type="button" onClick={gerarCena} disabled={!fotoUrl || gerandoCena || (cena === "livre" && !cenaExtra.trim())}>
                  {gerandoCena ? <Loader2 className="animate-spin" /> : <Sparkles />} Gerar cena
                </Button>
              </div>
            </>
          ) : (
            <p className="mt-1 text-[12px] text-muted">
              Para gerar fotos de ambiente com IA, adicione <code className="v2-mono">GEMINI_API_KEY</code> (Google AI Studio) nas variáveis da Vercel. Sem a chave, as 7 artes acima continuam funcionando.
            </p>
          )}
        </div>
        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-line px-4 py-3 text-[12.5px] font-semibold text-muted hover:text-ink">
          {enviandoExtra ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />} Adicionar outra foto
          <input type="file" accept="image/*" className="hidden" onChange={(e) => enviarExtra(e.target.files?.[0])} />
        </label>
      </div>
      {erro && <Aviso tom="erro" className="mt-3">{erro}</Aviso>}

      <PainelArtes
        aberto={painel}
        aoFechar={() => setPainel(false)}
        brief={brief}
        profundidadeMm={textos.profundidadeMm}
        fotoUrl={fotoUrl}
        artes={artes}
        aoMudar={aoMudar}
        garantirProjeto={garantirId}
        iaImagem={ia.imagem}
      />
    </Passo>
  );
}
