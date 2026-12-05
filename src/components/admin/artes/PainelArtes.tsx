"use client";

/* O painel da esteira, usado pela página do produto e pelo Create. São duas listas:
   • as 7 artes do anúncio no marketplace (SLOTS) — capa limpa, uso, casos de uso, medidas,
     detalhes, cores e o que você recebe;
   • os extras (SLOTS_EXTRA) — preço, post e story, que são da nossa loja e das redes e não podem
     ir para Amazon/Walmart (preço na imagem é proibido).
   Cada slot sai do template do navegador (números exatos) ou da IA, a partir da mesma foto; o dono
   aprova as que vão para o anúncio. Slots, prompts e notas vêm de src/lib/create/esteira.ts. */

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, Check, Download, Image as ImageIcon, Loader2, RefreshCw, Sparkles, Trash2, Wand2, X } from "lucide-react";
import { gerarArteIA, magnificPronto } from "@/app/admin/produtos/acoes";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MODELO_MAGNIFIC_PADRAO, MODELOS_MAGNIFIC } from "@/lib/create/magnific/catalogo";
import { arquivoDaArte, artesEscolhidas, imagensParaLoja, type ArteProjeto, type TipoArte } from "@/lib/create/artes";
import { pendenciasDoBrief, planoDoSlot, SLOTS, SLOTS_EXTRA, TODOS_SLOTS, TOTAL_SLOTS, type BriefEsteira, type Motor, type SlotEsteira, usosDoBrief } from "@/lib/create/esteira";
import { cn } from "@/lib/utils";
import { AreaTexto, Aviso, Modal } from "../create/bits";
import { desenharArte, formatoDaArte, type FotoArte, type TextosArte } from "../create/desenhar-artes";
import { baixarUrl, carregarImagem, enviarArquivo, extensao, paraBlob, recortarFundo } from "../create/imagens";

const novoId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);

const ROTULO_MOTOR: Record<Motor, string> = { template: "Template", magnific: "Magnific", ia: "IA (Gemini)" };

/** Pessoa usando a peça: "auto" deixa a esteira decidir pelo tipo (porta-controle sim, vaso não). */
type EscolhaPessoa = "auto" | "sim" | "nao";

export type PainelArtesProps = {
  aberto: boolean;
  aoFechar: () => void;
  /** Everything the prompts and the templates need (built from the product or the project). */
  brief: BriefEsteira;
  profundidadeMm?: number | null;
  /** Cover photo, already in the studio bucket (the AI engine needs a bucket URL). */
  fotoUrl: string | null;
  artes: ArteProjeto[];
  aoMudar: (a: ArteProjeto[] | ((atual: ArteProjeto[]) => ArteProjeto[])) => void;
  /** Creates (or finds) the project row these arts belong to and returns its id. */
  garantirProjeto: () => Promise<string>;
  /** False when GEMINI_API_KEY is missing: the AI engine stays visible but disabled. */
  iaImagem: boolean;
  /** "Usar as aprovadas nas fotos do produto" (left out in Create, where the step already does it). */
  aoAprovar?: (urls: string[]) => void;
  rodape?: React.ReactNode;
};

export function PainelArtes({ aberto, aoFechar, brief, profundidadeMm = null, fotoUrl, artes, aoMudar, garantirProjeto, iaImagem, aoAprovar, rodape }: PainelArtesProps) {
  const [motores, setMotores] = useState<Partial<Record<TipoArte, Motor>>>({});
  const [notas, setNotas] = useState<Partial<Record<TipoArte, string>>>({});
  const [fazendo, setFazendo] = useState<TipoArte | null>(null);
  const [lote, setLote] = useState<{ feitas: number; total: number } | null>(null);
  const [erro, setErro] = useState("");
  const [foto, setFoto] = useState<FotoArte | null>(null);
  const [carregandoFoto, setCarregandoFoto] = useState(false);
  const [recortar, setRecortar] = useState(true);
  const [magnificOk, setMagnificOk] = useState(false);
  const [modeloMag, setModeloMag] = useState(MODELO_MAGNIFIC_PADRAO);
  const [pessoa, setPessoa] = useState<EscolhaPessoa>("auto");
  const [creditos, setCreditos] = useState(0);
  const cancelar = useRef(false);

  // "Pessoa usando a peça": o que o dono escolhe aqui manda; "auto" usa o que veio do produto.
  const briefAtivo: BriefEsteira = { ...brief, comPessoa: pessoa === "auto" ? brief.comPessoa : pessoa === "sim" };

  const textos: TextosArte = {
    nome: brief.nome,
    slogan: brief.slogan,
    presente: brief.presente,
    preco: brief.preco,
    precoPromo: brief.precoPromo,
    cores: brief.cores,
    diasProducao: brief.diasProducao,
    larguraMm: brief.larguraMm,
    profundidadeMm,
    alturaMm: brief.alturaMm,
    material: brief.material,
    tipoPeca: brief.tipoPeca,
    usos: usosDoBrief(brief),
    destaques: brief.destaques,
    selos: brief.selos,
    handle: brief.handle,
  };

  // O Magnific só aparece se a conta estiver conectada (Create › Magnific).
  useEffect(() => {
    if (!aberto) return;
    let vivo = true;
    void magnificPronto()
      .then((ok) => vivo && setMagnificOk(ok))
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [aberto]);

  // The photo is loaded once (and cut out, when it works) for the template engine.
  useEffect(() => {
    if (!aberto || !fotoUrl) return;
    let vivo = true;
    void (async () => {
      setCarregandoFoto(true);
      setErro("");
      try {
        const img = await carregarImagem(fotoUrl);
        const corte = recortar ? recortarFundo(img) : null;
        if (vivo) setFoto({ img: corte?.canvas ?? img, recortada: !!corte });
      } catch (e) {
        if (vivo) setErro((e as Error).message);
      } finally {
        if (vivo) setCarregandoFoto(false);
      }
    })();
    return () => {
      vivo = false;
    };
  }, [aberto, fotoUrl, recortar]);

  const motorDo = useCallback(
    (tipo: TipoArte): Motor => {
      const slot = SLOT_DO_TIPO.get(tipo)!;
      const escolhido = motores[tipo];
      if (escolhido && slot.motores.includes(escolhido) && (escolhido !== "magnific" || magnificOk)) return escolhido;
      return slot.motores[0];
    },
    [magnificOk, motores]
  );

  const porTipo = (tipo: TipoArte) => artes.find((a) => a.tipo === tipo) ?? null;

  const gerarSlot = useCallback(
    async (tipo: TipoArte, projetoId: string) => {
      const slot = SLOT_DO_TIPO.get(tipo)!;
      const motor = motorDo(tipo);
      if (motor !== "template") {
        const r = await gerarArteIA({ projetoId, fotoUrl: fotoUrl!, tipo, brief: briefAtivo, extra: notas[tipo], motor, modeloId: motor === "magnific" ? modeloMag : undefined });
        if (!r.ok) throw new Error(r.erro);
        if (r.creditos) setCreditos((c) => c + r.creditos!);
        return { id: novoId(), tipo, titulo: slot.titulo, url: r.url, prompt: r.prompt, usar: true, formato: slot.formato } satisfies ArteProjeto;
      }
      if (!foto) throw new Error("A foto do produto não carregou: envie uma foto na aba Produto.");
      const canvas = await desenharArte(tipo, foto, textos);
      const arq = arquivoDaArte(tipo);
      const blob = await paraBlob(canvas, arq.mime, arq.qualidade);
      const url = await enviarArquivo(`create/${projetoId}/arte-${tipo}-${Date.now().toString(36)}.${arq.ext}`, blob);
      return { id: novoId(), tipo, titulo: slot.titulo, url, usar: true, formato: formatoDaArte(tipo).id } satisfies ArteProjeto;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `textos` is rebuilt on every render from brief
    [briefAtivo, foto, fotoUrl, modeloMag, motorDo, notas]
  );

  const guardar = (nova: ArteProjeto) => aoMudar((atual) => [...atual.filter((a) => a.tipo !== nova.tipo), nova].sort(ordenar));

  const fazer = async (tipo: TipoArte) => {
    setErro("");
    setFazendo(tipo);
    try {
      guardar(await gerarSlot(tipo, await garantirProjeto()));
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setFazendo(null);
    }
  };

  const fazerTodas = async () => {
    setErro("");
    cancelar.current = false;
    let feitas = 0;
    setLote({ feitas, total: TOTAL_SLOTS });
    try {
      const projetoId = await garantirProjeto();
      for (const slot of SLOTS) {
        if (cancelar.current) break;
        try {
          guardar(await gerarSlot(slot.tipo, projetoId));
        } catch (e) {
          setErro(`${slot.titulo}: ${(e as Error).message}`);
        }
        feitas++;
        setLote({ feitas, total: TOTAL_SLOTS });
      }
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setLote(null);
    }
  };

  const aprovadas = artesEscolhidas(artes);
  const pendencias = pendenciasDoBrief(briefAtivo);
  const semFoto = !fotoUrl;

  // O cartão de um slot: o mesmo para as 7 do anúncio e para os extras.
  const cartao = (slot: SlotEsteira) => {
    const arte = porTipo(slot.tipo);
    const motor = motorDo(slot.tipo);
    const plano = planoDoSlot(slot.tipo, briefAtivo);
    const ocupado = fazendo === slot.tipo || (!!lote && !arte);
    const podeIA = slot.motores.includes("ia");
    return (
      <section key={slot.tipo} className="flex min-w-0 flex-col gap-2 rounded-xl border border-line bg-surface p-3">
        <header className="flex items-start gap-2">
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-pill text-[12px] font-extrabold text-accent">{slot.n}</span>
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-[13.5px] font-bold">{slot.titulo}</h3>
            <p className="text-[11.5px] text-muted">{slot.foco}</p>
          </div>
          {arte?.usar !== false && arte && <Check className="h-4 w-4 shrink-0 text-good" />}
        </header>

        {/* Preview */}
        <div className={cn("relative grid place-items-center overflow-hidden rounded-lg border border-line bg-surface-2", slot.formato === "story" ? "aspect-[9/16]" : "aspect-square")}>
          {arte ? (
            // eslint-disable-next-line @next/next/no-img-element -- bucket URL, no optimisation needed in the admin
            <img src={arte.url} alt={slot.titulo} className="h-full w-full object-contain" />
          ) : (
            <span className="flex flex-col items-center gap-1 text-[11.5px] text-muted">
              <ImageIcon className="h-5 w-5" /> sem arte ainda
            </span>
          )}
          {ocupado && (
            <span className="absolute inset-0 grid place-items-center bg-bg/70">
              <Loader2 className="h-5 w-5 animate-spin text-accent" />
            </span>
          )}
        </div>

        {/* Engine */}
        <div className="flex flex-wrap items-center gap-1">
          {(["template", "magnific", "ia"] as Motor[]).map((m) => {
            const disponivel = slot.motores.includes(m) && (m !== "ia" || iaImagem) && (m !== "magnific" || magnificOk);
            return (
              <button
                key={m}
                type="button"
                disabled={!disponivel}
                title={!podeIA && m !== "template" ? "Esta arte é desenhada pelo template: a IA erra números e cotas." : m === "magnific" && !magnificOk ? "Conecte a conta do Magnific em Create › Magnific." : undefined}
                onClick={() => setMotores((x) => ({ ...x, [slot.tipo]: m }))}
                className={cn(
                  "h-7 rounded-full border px-2.5 text-[11.5px] font-semibold",
                  motor === m && disponivel ? "border-primary bg-primary text-primary-fg" : "border-line bg-surface text-muted",
                  !disponivel && "cursor-not-allowed opacity-45"
                )}
              >
                {m !== "template" && <Sparkles className="mr-1 inline h-3 w-3" />}
                {ROTULO_MOTOR[m]}
              </button>
            );
          })}
        </div>

        {motor !== "template" && (
          <>
            <AreaTexto
              rows={2}
              value={notas[slot.tipo] ?? ""}
              onChange={(e) => setNotas((x) => ({ ...x, [slot.tipo]: e.target.value.slice(0, 500) }))}
              placeholder="Observação para a IA (opcional): “sobre mármore claro”, “sem plantas”…"
            />
            <details className="text-[11.5px] text-muted">
              <summary className="cursor-pointer select-none font-semibold">Ver o prompt</summary>
              <p className="mt-1 whitespace-pre-wrap break-words">{plano.prompt}</p>
            </details>
          </>
        )}

        {slot.tipo === "capa" && motor === "template" && foto && !foto.recortada && (
          <p className="flex gap-1.5 text-[11px] text-warn">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" /> O recorte do fundo não pegou nesta foto: a capa sai com a foto inteira sobre branco. Use foto com fundo liso.
          </p>
        )}

        {plano.notas.length > 0 && (
          <ul className="flex flex-col gap-1">
            {plano.notas.map((n) => (
              <li key={n} className="flex gap-1.5 text-[11px] text-muted">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-warn" /> {n}
              </li>
            ))}
          </ul>
        )}

        <div className="mt-auto flex flex-wrap gap-1.5">
          <Button size="sm" variant={arte ? "outline" : "default"} onClick={() => fazer(slot.tipo)} disabled={ocupado || !!lote || semFoto || (motor === "ia" && !iaImagem) || (motor === "magnific" && !magnificOk)}>
            {arte ? <RefreshCw /> : <Wand2 />} {arte ? "Refazer" : "Gerar"}
          </Button>
          {arte && (
            <>
              <Button
                size="sm"
                variant={arte.usar === false ? "outline" : "default"}
                className={arte.usar === false ? undefined : "bg-good text-white hover:opacity-90"}
                onClick={() => aoMudar((atual) => atual.map((a) => (a.id === arte.id ? { ...a, usar: a.usar === false } : a)))}
              >
                <Check /> {arte.usar === false ? "Aprovar" : "Aprovada"}
              </Button>
              <Button size="sm" variant="outline" onClick={() => void baixarUrl(arte.url, `${slot.tipo}.${extensao(arte.url)}`)} title="Baixar">
                <Download />
              </Button>
              <Button size="sm" variant="outline" className="text-bad" onClick={() => aoMudar((atual) => atual.filter((a) => a.id !== arte.id))} title="Tirar da esteira">
                <Trash2 />
              </Button>
            </>
          )}
        </div>
      </section>
    );
  };

  return (
    <Modal aberto={aberto} aoFechar={aoFechar} titulo={`Esteira de ${TOTAL_SLOTS} artes do anúncio${brief.nome ? ` — ${brief.nome}` : ""}`} largura="max-w-6xl">
      <div className="flex flex-col gap-4">
        {/* Bar: generate everything, photo state, AI state */}
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface p-3">
          <Button onClick={fazerTodas} disabled={!!lote || !!fazendo || semFoto}>
            {lote ? <Loader2 className="animate-spin" /> : <Wand2 />} {lote ? `Gerando ${lote.feitas}/${lote.total}…` : `Gerar as ${TOTAL_SLOTS} artes`}
          </Button>
          {lote && (
            <Button variant="outline" onClick={() => (cancelar.current = true)}>
              <X /> Parar
            </Button>
          )}
          <label className="flex items-center gap-2 text-[12.5px] text-muted">
            <input type="checkbox" checked={recortar} onChange={(e) => setRecortar(e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" />
            Recortar o fundo da foto
          </label>
          <label className="flex items-center gap-1.5 text-[12.5px] text-muted">
            Pessoa usando a peça
            <select
              value={pessoa}
              onChange={(e) => setPessoa(e.target.value as EscolhaPessoa)}
              className="h-8 rounded-lg border border-line bg-surface px-2 text-[12.5px] text-fg"
              title="Nas artes de IA. “Automático” põe gente só onde faz sentido (porta-controle sim, vaso não)."
            >
              <option value="auto">automático</option>
              <option value="sim">sim</option>
              <option value="nao">não</option>
            </select>
          </label>
          {magnificOk && (
            <label className="flex items-center gap-1.5 text-[12.5px] text-muted">
              Modelo do Magnific
              <select value={modeloMag} onChange={(e) => setModeloMag(e.target.value)} className="h-8 rounded-lg border border-line bg-surface px-2 text-[12.5px] text-fg">
                {MODELOS_MAGNIFIC.map((m) => (
                  <option key={m.id} value={m.id} title={m.nota}>
                    {m.rotulo}
                  </option>
                ))}
              </select>
            </label>
          )}
          <span className="flex-1" />
          {creditos > 0 && <Badge variant="outline">{creditos} crédito(s) do Magnific</Badge>}
          {carregandoFoto && (
            <span className="flex items-center gap-1.5 text-[12px] text-muted">
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> abrindo a foto…
            </span>
          )}
          <Badge variant={aprovadas.length ? "good" : "outline"}>{aprovadas.length} aprovada(s)</Badge>
        </div>

        {semFoto && <Aviso tom="atencao">Envie uma foto do produto (aba Produto, card “Fotos e vídeo”) e salve: as artes saem todas dessa foto.</Aviso>}
        {!iaImagem && <Aviso tom="info">O motor “IA (Gemini)” aparece desligado: falta a variável GEMINI_API_KEY nas variáveis da Vercel. Os templates funcionam sem nenhuma chave.</Aviso>}
        {!magnificOk && <Aviso tom="info">O motor “Magnific” aparece desligado: conecte a conta em Create › Magnific (as artes gastam créditos da conta).</Aviso>}
        {pendencias.length > 0 && <Aviso tom="atencao">Faltando para as artes saírem completas: {pendencias.join(", ")}.</Aviso>}
        {erro && <Aviso tom="erro">{erro}</Aviso>}

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{SLOTS.map(cartao)}</div>

        <div className="flex flex-wrap items-baseline gap-2 border-t border-line pt-3">
          <h3 className="text-[13.5px] font-bold">Extras — nossa loja e redes</h3>
          <p className="text-[11.5px] text-muted">Fora do carrossel do marketplace: Amazon e Walmart proíbem preço e selo de desconto na imagem do anúncio.</p>
        </div>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{SLOTS_EXTRA.map(cartao)}</div>

        {(aoAprovar || rodape) && (
          <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center gap-2 border-t border-line bg-bg/95 px-4 py-3 backdrop-blur">
            {rodape}
            {aoAprovar && (
              <Button onClick={() => aoAprovar(imagensParaLoja(artes))} disabled={!aprovadas.length}>
                <ImageIcon /> Usar as aprovadas nas fotos do produto
              </Button>
            )}
            <p className="text-[11.5px] text-muted">Vão para o anúncio só as 7 da esteira: story, post e preço ficam de fora (preço na imagem é proibido na Amazon e no Walmart).</p>
          </div>
        )}
      </div>
    </Modal>
  );
}

const SLOT_DO_TIPO = new Map(TODOS_SLOTS.map((s) => [s.tipo, s]));
const ordem = new Map(TODOS_SLOTS.map((s, i) => [s.tipo as string, i]));
const ordenar = (a: ArteProjeto, b: ArteProjeto) => (ordem.get(a.tipo) ?? 99) - (ordem.get(b.tipo) ?? 99);
