"use client";

import { useState, useTransition } from "react";
import { ClipboardPaste, ExternalLink, ImagePlus, Link2, Loader2, ScanSearch, Sparkles } from "lucide-react";
import { lerLink, extrairDoTexto, type RespostaLink } from "@/app/admin/create/acoes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { detectarSite, mesclarDados, NOME_SITE, normalizarUrl, rotuloTamanho, SITES, type DadosFonte, type SiteFonte } from "@/lib/create/campos";
import { avaliarLicenca } from "@/lib/create/licenca";
import { sugerirPreco, type ParamsPreco } from "@/lib/create/preco";
import { formatDuracao, formatUSD } from "@/lib/utils";
import { AreaTexto, Aviso, Campo, CampoNumero, Passo, Selecao } from "./bits";
import { jpegDataUrl } from "./imagens";

const ROTULO_CAMPO: Partial<Record<keyof DadosFonte, string>> = {
  nome: "nome", autor: "autor", licenca: "licença", larguraMm: "largura", profundidadeMm: "profundidade", alturaMm: "altura", pesoG: "peso", material: "material",
  cores: "cores", tempoMin: "tempo", filamentoG: "filamento", placas: "placas", descricaoFonte: "descrição", imagemFonte: "imagem", tagsFonte: "tags",
};

export function LicencaAviso({ licenca }: { licenca: string }) {
  const a = avaliarLicenca(licenca);
  const tom = a.nivel === "proibida" ? "erro" : a.nivel === "desconhecida" ? "atencao" : "bom";
  return (
    <Aviso tom={tom}>
      <strong>{a.titulo}.</strong> {a.detalhe}
    </Aviso>
  );
}

export function PassoFonte({ dados, aoMudar, preco }: { dados: DadosFonte; aoMudar: (d: DadosFonte) => void; preco: ParamsPreco | null }) {
  const [link, setLink] = useState(dados.url);
  const [lendo, iniciar] = useTransition();
  const [resultado, setResultado] = useState<RespostaLink | null>(null);
  const [colar, setColar] = useState(false);
  const [textoColado, setTextoColado] = useState("");
  const [print, setPrint] = useState<string | null>(null);
  const [erroPrint, setErroPrint] = useState("");

  const set = <K extends keyof DadosFonte>(k: K, v: DadosFonte[K]) => aoMudar({ ...dados, [k]: v });

  const aplicar = (r: RespostaLink, url: string) => {
    setResultado(r);
    if (!r.ok) {
      if (r.bloqueado) setColar(true);
      aoMudar({ ...dados, url, site: detectarSite(url) });
      return;
    }
    const base = { ...dados, url, site: detectarSite(url) };
    aoMudar(mesclarDados(base, r.dados).dados);
  };

  const ler = () => {
    const url = normalizarUrl(link);
    if (!url) {
      setResultado({ ok: false, erro: "Cole um link válido (ex.: https://makerworld.com/en/models/…).", bloqueado: false });
      return;
    }
    setLink(url);
    iniciar(async () => {
      try {
        aplicar(await lerLink(url), url);
      } catch (e) {
        setResultado({ ok: false, erro: (e as Error).message, bloqueado: false });
      }
    });
  };

  const extrair = () =>
    iniciar(async () => {
      try {
        const url = normalizarUrl(link) ?? "";
        aplicar(await extrairDoTexto({ url, texto: textoColado, imagem: print ?? undefined }), url);
      } catch (e) {
        setResultado({ ok: false, erro: (e as Error).message, bloqueado: false });
      }
    });

  const escolherPrint = async (f: File | undefined) => {
    setErroPrint("");
    if (!f) return;
    try {
      setPrint(await jpegDataUrl(f, 1400, 0.82));
    } catch (e) {
      setErroPrint((e as Error).message);
    }
  };

  const sugestao = preco ? sugerirPreco(dados, preco) : null;
  const tamanhoAuto = rotuloTamanho(dados);

  return (
    <Passo
      n={1}
      id="fonte"
      titulo="Link do modelo"
      descricao="Cole o link de onde veio o modelo (MakerWorld, Printables…). Lemos o que der e você corrige tudo nos campos."
    >
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative min-w-0 flex-1">
          <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input value={link} onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => e.key === "Enter" && ler()} placeholder="https://makerworld.com/en/models/…" className="pl-9" inputMode="url" />
        </div>
        <div className="flex gap-2">
          <Button type="button" onClick={ler} disabled={lendo || !link.trim()} className="flex-1 sm:flex-none">
            {lendo ? <Loader2 className="animate-spin" /> : <ScanSearch />} Ler página
          </Button>
          <Button type="button" variant="outline" onClick={() => setColar((v) => !v)} title="Colar o texto da página">
            <ClipboardPaste /> <span className="sm:hidden lg:inline">Colar texto</span>
          </Button>
        </div>
      </div>

      {resultado && (
        <div className="mt-3">
          {resultado.ok ? (
            <Aviso tom="bom">
              Lido de {resultado.origens.join(" + ")}
              {resultado.modelo ? ` (IA: ${resultado.modelo})` : ""}:{" "}
              {resultado.lidos.length ? resultado.lidos.map((k) => ROTULO_CAMPO[k] ?? k).join(", ") : "nada além do link"}. Campos que você já tinha preenchido não mudam.
              {resultado.aviso && <span className="block text-warn">{resultado.aviso}</span>}
            </Aviso>
          ) : (
            <Aviso tom={resultado.bloqueado ? "atencao" : "erro"}>{resultado.erro}</Aviso>
          )}
        </div>
      )}

      {colar && (
        <div className="mt-3 grid gap-3 rounded-lg border border-dashed border-line p-3 md:grid-cols-[1fr_220px]">
          <Campo rotulo="Texto da página" dica="Abra a página do modelo, selecione tudo (Ctrl+A / ⌘A), copie e cole aqui. A IA tira nome, autor, licença, medidas, tempo e filamento.">
            <AreaTexto value={textoColado} onChange={(e) => setTextoColado(e.target.value)} placeholder="Cole aqui o texto do MakerWorld / Printables…" className="min-h-[120px]" />
          </Campo>
          <div className="flex flex-col gap-2">
            <span className="text-[12px] font-semibold text-muted">Ou um print da página</span>
            <label className="flex min-h-[96px] cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-line bg-surface-2 p-2 text-center text-[12px] text-muted hover:text-ink">
              {print ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={print} alt="Print da página" className="max-h-28 rounded" />
              ) : (
                <>
                  <ImagePlus className="h-5 w-5" /> Enviar print (perfil de impressão, medidas…)
                </>
              )}
              <input type="file" accept="image/*" className="hidden" onChange={(e) => escolherPrint(e.target.files?.[0])} />
            </label>
            {print && (
              <button type="button" className="text-[12px] text-muted underline" onClick={() => setPrint(null)}>
                tirar o print
              </button>
            )}
            {erroPrint && <span className="text-[12px] text-bad">{erroPrint}</span>}
            <Button type="button" onClick={extrair} disabled={lendo || (!textoColado.trim() && !print)}>
              {lendo ? <Loader2 className="animate-spin" /> : <Sparkles />} Ler com IA
            </Button>
          </div>
        </div>
      )}

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Campo rotulo="Nome do modelo" className="sm:col-span-2">
          <Input value={dados.nome} onChange={(e) => set("nome", e.target.value)} placeholder="Articulated Dragon" />
        </Campo>
        <Campo rotulo="Autor / designer">
          <Input value={dados.autor} onChange={(e) => set("autor", e.target.value)} />
        </Campo>
        <Campo rotulo="Site">
          <Selecao value={dados.site} onChange={(e) => set("site", e.target.value as SiteFonte)}>
            {SITES.map((s) => (
              <option key={s} value={s}>
                {NOME_SITE[s]}
              </option>
            ))}
          </Selecao>
        </Campo>
        <Campo rotulo="Licença" className="sm:col-span-2" dica={dados.url ? <a href={dados.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline">abrir a página <ExternalLink className="h-3 w-3" /></a> : undefined}>
          <Input value={dados.licenca} onChange={(e) => set("licenca", e.target.value)} placeholder="Standard Digital File License, CC BY 4.0…" />
        </Campo>
        <div className="sm:col-span-2 sm:self-end">
          <LicencaAviso licenca={dados.licenca} />
        </div>

        <Campo rotulo="Largura (mm)">
          <CampoNumero valor={dados.larguraMm} aoMudar={(v) => set("larguraMm", v)} />
        </Campo>
        <Campo rotulo="Profundidade (mm)">
          <CampoNumero valor={dados.profundidadeMm} aoMudar={(v) => set("profundidadeMm", v)} />
        </Campo>
        <Campo rotulo="Altura (mm)">
          <CampoNumero valor={dados.alturaMm} aoMudar={(v) => set("alturaMm", v)} />
        </Campo>
        <Campo rotulo="Tamanho" dica={tamanhoAuto && tamanhoAuto !== dados.tamanho ? <button type="button" className="underline" onClick={() => set("tamanho", tamanhoAuto)}>usar {tamanhoAuto}</button> : "Small / Medium / Large"}>
          <Input value={dados.tamanho} onChange={(e) => set("tamanho", e.target.value)} placeholder="Medium" />
        </Campo>

        <Campo rotulo="Peso da peça (g)">
          <CampoNumero valor={dados.pesoG} aoMudar={(v) => set("pesoG", v)} />
        </Campo>
        <Campo rotulo="Material">
          <Input value={dados.material} onChange={(e) => set("material", e.target.value)} placeholder="PLA" />
        </Campo>
        <Campo rotulo="Cores" className="sm:col-span-2" dica="Separe por vírgula: #FFC400, black, silk gold">
          <Input value={dados.cores.join(", ")} onChange={(e) => set("cores", e.target.value.split(",").map((c) => c.trim()).filter(Boolean))} />
        </Campo>

        <Campo rotulo="Tempo de impressão (min)" dica={dados.tempoMin ? formatDuracao(dados.tempoMin) : undefined}>
          <CampoNumero valor={dados.tempoMin} aoMudar={(v) => set("tempoMin", v)} passo="1" />
        </Campo>
        <Campo rotulo="Filamento (g)">
          <CampoNumero valor={dados.filamentoG} aoMudar={(v) => set("filamentoG", v)} />
        </Campo>
        <Campo rotulo="Placas">
          <CampoNumero valor={dados.placas} aoMudar={(v) => set("placas", v)} passo="1" />
        </Campo>
        <Campo rotulo="Prazo de produção (dias úteis)">
          <CampoNumero valor={dados.diasProducao} aoMudar={(v) => set("diasProducao", v ?? 3)} passo="1" />
        </Campo>

        <Campo
          rotulo="Preço (US$)"
          dica={
            sugestao?.preco ? (
              <span>
                Sugerido no Etsy: <button type="button" className="font-semibold underline" onClick={() => set("preco", sugestao.preco)}>{formatUSD(sugestao.preco)}</button> (custo {formatUSD(sugestao.custo)})
              </span>
            ) : (
              "Preencha filamento e tempo para sugerir"
            )
          }
        >
          <CampoNumero valor={dados.preco} aoMudar={(v) => set("preco", v)} placeholder="24.99" />
        </Campo>
        <Campo rotulo="Preço promocional (US$)" dica="Opcional: aparece riscado na arte de oferta">
          <CampoNumero valor={dados.precoPromo} aoMudar={(v) => set("precoPromo", v)} />
        </Campo>
        <Campo rotulo="Resumo da página (referência)" className="sm:col-span-2" dica="Não vai para o anúncio como está: a IA reescreve no passo 4.">
          <AreaTexto value={dados.descricaoFonte} onChange={(e) => set("descricaoFonte", e.target.value)} className="min-h-[70px]" />
        </Campo>
      </div>

      {(dados.imagemFonte || dados.tagsFonte.length > 0) && (
        <div className="mt-3 flex flex-wrap items-start gap-3">
          {dados.imagemFonte && (
            <a href={dados.imagemFonte} target="_blank" rel="noreferrer" className="block shrink-0" title="Capa da página (só referência: use fotos suas nos anúncios)">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={dados.imagemFonte} alt="Capa da página de origem" className="h-20 w-20 rounded-md border border-line object-cover" referrerPolicy="no-referrer" />
            </a>
          )}
          <div className="flex min-w-0 flex-1 flex-wrap gap-1">
            {dados.tagsFonte.map((t) => (
              <Badge key={t} variant="muted">
                {t}
              </Badge>
            ))}
          </div>
        </div>
      )}
    </Passo>
  );
}
