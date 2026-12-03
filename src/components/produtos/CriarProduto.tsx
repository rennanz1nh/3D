"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { AlertTriangle, Bot, CheckCircle2, Code2, Download, ImagePlus, Loader2, Save, Send, Sparkles, X, XCircle } from "lucide-react";
import { criarProdutoIA, conferirProdutoCriado, salvarProdutoCriado } from "@/app/admin/modelos/criar-acoes";
import { arquivosAtualizados } from "@/app/admin/modelos/arquivos-acoes";
import { AmsSimulado } from "@/components/produto/AmsSimulado";
import { enviarParaBucket, guardarSenha, senhaGuardada } from "@/components/produto/ArquivosNuvem";
import type { ResultadoAnalise } from "@/components/produto/Visualizador3D";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { checagens, type Nivel } from "@/lib/analise-malha";
import { gerarSTL } from "@/lib/exportar3mf";
import { compilarScad } from "@/lib/openscad-cliente";
import { estimarProduto, montarProduto, paraSlug, slotsDasPartes, volumeCm3, type RespostaCriar } from "@/lib/produto-ia";
import { checagensRegras } from "@/lib/regras-impressao";
import { lerImagem, retracar, type ImagemPedido } from "@/lib/imagem-cliente";
import { comDesenho } from "@/lib/silhueta";
import { cn, formatDuracao, formatGramas } from "@/lib/utils";

/* "Criar produto com IA": describe a product, the AI writes it in OpenSCAD, the browser compiles
   it (OpenSCAD WebAssembly) and shows it on the P2S plate with the printability checks. Saving
   sends the .scad, one STL per colour and a picture to Supabase and creates the product. */

const Visualizador3D = dynamic(() => import("@/components/produto/Visualizador3D").then((m) => m.Visualizador3D), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center text-[13px] text-muted">Carregando visualizador…</div>,
});

export type FilamentoCriar = { id: string; nome: string; hex: string };
type Compilado = { partes: { id: string; vertices: Float32Array; url: string }[]; avisos: string[]; ms: number };
type Mensagem = { autor: "voce" | "ia"; texto: string; erro?: boolean; foto?: string };
type Etapa = "pensando" | "compilando" | "corrigindo" | null;

const EXEMPLOS = [
  "Chaveiro com o nome Luna e uma patinha de cachorro, 2 cores",
  "Porta-copos hexagonal com borda em relevo, kit de 4",
  "Placa OPEN para porta de loja, letras pretas sobre fundo branco",
  "Suporte de celular de mesa, inclinado, sem suporte na impressão",
];

const ICONE: Record<Nivel, React.ReactNode> = {
  ok: <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-good" />,
  atencao: <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warn" />,
  erro: <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-bad" />,
};

const numerarLinhas = (scad: string) =>
  scad
    .split("\n")
    .map((l, i) => `${String(i + 1).padStart(3)} | ${l}`)
    .join("\n");

/** Compiler error plus the numbered lines around the line it points at, for the AI to fix. */
function explicarErro(erro: string, scad: string) {
  const n = Number(/line (\d+)/.exec(erro)?.[1] ?? 0);
  const linhas = scad.split("\n");
  if (!n) return erro;
  const de = Math.max(0, n - 5), ate = Math.min(linhas.length, n + 3);
  const trecho = linhas.slice(de, ate).map((l, i) => `${de + i + 1}${de + i + 1 === n ? " >>" : "   "} ${l}`).join("\n");
  return `${erro}\n\nTrecho (a linha marcada com >> é a do erro, ou o erro está logo antes dela):\n${trecho}\n\nLembre: é OpenSCAD 2021, não JavaScript nem Python. Sem "else if" sem chaves aninhadas erradas, sem ponto e vírgula depois de "}", sem operadores como += ou ++, sem "const"/"let x =" fora de let(), sem strings com aspas simples.`;
}

function baixarTexto(texto: string, nome: string) {
  const url = URL.createObjectURL(new Blob([texto], { type: "text/plain" }));
  Object.assign(document.createElement("a"), { href: url, download: nome }).click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** The bar on the Produtos page; opens the creator window with what was typed. */
export function BarraCriarProduto({ filamentos }: { filamentos: FilamentoCriar[] }) {
  const [texto, setTexto] = useState("");
  const [aberto, setAberto] = useState<{ texto: string; arquivo?: File } | null>(null);
  const foto = useRef<HTMLInputElement>(null);
  const abrir = (t: string, arquivo?: File) => (t.trim() || arquivo) && setAberto({ texto: t.trim(), arquivo });
  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          abrir(texto);
        }}
        className="mb-6 flex flex-col gap-2 rounded-xl border border-flag/40 bg-surface p-3 shadow-sm sm:flex-row sm:items-center"
      >
        <span className="flex shrink-0 items-center gap-2 px-1 text-[13px] font-bold">
          <Sparkles className="h-4 w-4 text-accent" /> Criar produto com IA
        </span>
        <Input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Descreva o produto: “chaveiro com nome e patinha, 2 cores”, “porta-copos hexagonal”…" aria-label="Descreva o produto" className="flex-1" />
        <input
          ref={foto}
          type="file"
          accept="image/*"
          className="hidden"
          aria-label="Foto ou logo para a IA"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) abrir(texto, f);
          }}
        />
        <Button type="button" variant="outline" onClick={() => foto.current?.click()} title="Mande uma foto ou um logo">
          <ImagePlus /> Foto
        </Button>
        <Button type="submit" disabled={!texto.trim()}>
          <Send /> Criar
        </Button>
      </form>
      {aberto !== null && <CriarProduto filamentos={filamentos} pedidoInicial={aberto.texto} imagemInicial={aberto.arquivo} onFechar={() => setAberto(null)} />}
    </>
  );
}

export function CriarProduto({ filamentos, pedidoInicial, imagemInicial, onFechar }: { filamentos: FilamentoCriar[]; pedidoInicial: string; imagemInicial?: File; onFechar: () => void }) {
  const router = useRouter();
  const [dados, setDados] = useState<RespostaCriar | null>(null);
  const [compilado, setCompilado] = useState<Compilado | null>(null);
  const [etapa, setEtapa] = useState<Etapa>(null);
  const [conversa, setConversa] = useState<Mensagem[]>([]);
  const [texto, setTexto] = useState("");
  const [res, setRes] = useState<ResultadoAnalise | null>(null);
  // Only mounted after a click (never on the server), so localStorage is there.
  const [senha, setSenha] = useState(() => (typeof window === "undefined" ? "" : senhaGuardada()));
  const [salvando, setSalvando] = useState<string | null>(null);
  const [erroSalvar, setErroSalvar] = useState("");
  const [verCodigo, setVerCodigo] = useState(false);
  const [falhou, setFalhou] = useState<{ scad: string; erro: string } | null>(null);
  const [modelo, setModelo] = useState("");
  const [imagem, setImagem] = useState<ImagemPedido | null>(null);
  const [erroImagem, setErroImagem] = useState("");
  const entradaFoto = useRef<HTMLInputElement>(null);
  const previa = useRef<HTMLDivElement>(null);
  const fimConversa = useRef<HTMLDivElement>(null);
  const iniciado = useRef(false);
  const porId = useMemo(() => new Map(filamentos.map((f) => [f.id, f])), [filamentos]);

  useEffect(() => {
    fimConversa.current?.scrollIntoView({ block: "end" });
  }, [conversa, etapa]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && !salvando && onFechar();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onFechar, salvando]);
  // Free the STL blob URLs of the previous version.
  useEffect(() => {
    return () => compilado?.partes.forEach((p) => URL.revokeObjectURL(p.url));
  }, [compilado]);

  const compilar = async (d: RespostaCriar): Promise<{ ok: true; c: Compilado } | { ok: false; erro: string }> => {
    const r = await compilarScad(d.scad, d.partes.map((p) => p.id));
    if (!r.ok) return { ok: false, erro: r.erro };
    const partes = r.partes.map((p) => ({ ...p, url: URL.createObjectURL(new Blob([gerarSTL(p.vertices, p.id) as BlobPart], { type: "model/stl" })) }));
    return { ok: true, c: { partes, avisos: r.avisos, ms: r.ms } };
  };

  const pedir = async (pedido: string, img: ImagemPedido | null = imagem) => {
    if (etapa) return;
    if (pedido || img) setConversa((c) => [...c, { autor: "voce", texto: pedido || "(só a imagem)", foto: img?.dataUrl }]);
    setEtapa("pensando");
    const silhueta = img?.usar ? img.silhueta : null;
    // The outline traced from the picture goes in as module desenho() when the code calls it.
    const comImagem = (d: RespostaCriar): RespostaCriar => ({ ...d, scad: comDesenho(d.scad, silhueta) });
    const medida = silhueta ? { larguraMm: silhueta.larguraMm, alturaMm: silhueta.alturaMm } : null;
    try {
      let r = await criarProdutoIA({ pedido, anterior: dados ?? undefined, imagem: img?.dataUrl, silhueta: medida });
      if (!r.ok) return setConversa((c) => [...c, { autor: "ia", texto: r.ok ? "" : r.erro, erro: true }]);
      r = { ...r, dados: comImagem(r.dados) };
      setEtapa("compilando");
      let comp = await compilar(r.dados);
      // Up to two automatic fixes: the AI gets the compiler error with the lines around it.
      for (let tentativa = 0; !comp.ok && tentativa < 2; tentativa++) {
        console.warn("OpenSCAD não compilou:", comp.erro, "\n" + numerarLinhas(r.dados.scad));
        setEtapa("corrigindo");
        const r2 = await criarProdutoIA({ pedido: "", anterior: r.dados, erroCompilacao: explicarErro(comp.erro, r.dados.scad), silhueta: medida });
        if (!r2.ok) break;
        r = { ...r2, dados: comImagem(r2.dados) };
        setEtapa("compilando");
        comp = await compilar(r.dados);
      }
      if (!comp.ok) {
        console.warn("OpenSCAD não compilou (final):", comp.erro, "\n" + numerarLinhas(r.dados.scad));
        setFalhou({ scad: r.dados.scad, erro: comp.erro });
        setConversa((c) => [...c, { autor: "ia", texto: `O modelo não compilou: ${comp.ok ? "" : comp.erro.split("\n")[0]}. Tente pedir de outro jeito ou mais simples.`, erro: true }]);
        return;
      }
      setFalhou(null);
      setRes(null);
      setDados(r.dados);
      setCompilado(comp.c);
      setModelo(r.modelo);
      setConversa((c) => [...c, { autor: "ia", texto: r.ok ? r.dados.resposta : "" }]);
    } finally {
      setEtapa(null);
    }
  };

  const anexar = async (arquivo: File) => {
    setErroImagem("");
    try {
      const img = await lerImagem(arquivo);
      setImagem(img);
      return img;
    } catch (e) {
      setErroImagem((e as Error).message || "Não consegui ler essa imagem.");
      return null;
    }
  };

  useEffect(() => {
    if (iniciado.current) return;
    iniciado.current = true;
    void (async () => {
      const img = imagemInicial ? await anexar(imagemInicial) : null;
      // With only a picture, wait for the person to say what they want (or press Enviar).
      if (pedidoInicial || !img) void pedir(pedidoInicial, img);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const enviar = () => {
    const t = texto.trim();
    if ((!t && !imagem) || etapa) return;
    setTexto("");
    void pedir(t);
  };

  const mudarParte = (i: number, filamento: string) => setDados((d) => (d ? { ...d, partes: d.partes.map((p, j) => (j === i ? { ...p, filamento } : p)) } : d));
  const mudarProduto = (campo: "nome" | "slug" | "resumo", valor: string) => setDados((d) => (d ? { ...d, produto: { ...d.produto, [campo]: valor } } : d));

  const medidas = useMemo(() => {
    if (!compilado) return null;
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const p of compilado.partes)
      for (let i = 0; i < p.vertices.length; i++) {
        const e = i % 3;
        if (p.vertices[i] < min[e]) min[e] = p.vertices[i];
        if (p.vertices[i] > max[e]) max[e] = p.vertices[i];
      }
    return { partes: compilado.partes.map((p) => ({ id: p.id, volumeCm3: volumeCm3(p.vertices) })), tamanho: [max[0] - min[0], max[1] - min[1], max[2] - min[2]] as [number, number, number] };
  }, [compilado]);
  const est = dados && medidas ? estimarProduto(dados, medidas) : null;
  const slots = dados ? slotsDasPartes(dados.partes) : new Map<string, number>();
  const pecas = useMemo(
    () => (compilado && dados ? compilado.partes.map((p) => ({ url: p.url, nome: dados.partes.find((x) => x.id === p.id)?.nome ?? p.id, cor: porId.get(dados.partes.find((x) => x.id === p.id)?.filamento ?? "")?.hex ?? "#9CA3AF" })) : []),
    [compilado, dados, porId]
  );
  const chave = pecas.map((p) => p.url + p.cor).join("|");
  const lista = res ? [...checagens(res.regras ? { ...res.total, balancoMm2: Math.max(0, res.total.balancoMm2 - res.regras.pontes.areaCurtasMm2) } : res.total), ...(res.regras ? checagensRegras(res.regras) : [])] : [];
  const slug = dados ? paraSlug(dados.produto.slug) : "";

  const salvar = async () => {
    if (!dados || !compilado || !medidas || salvando) return;
    setErroSalvar("");
    const s = senha.trim();
    const produto = montarProduto({ ...dados, produto: { ...dados.produto, slug } }, medidas, slug);
    try {
      setSalvando("Conferindo…");
      const ok = await conferirProdutoCriado(s, produto);
      if (!ok.ok) throw new Error(ok.erro);
      setSalvando("Enviando o modelo…");
      await enviarParaBucket(s, slug, `arquivos/${slug}.scad`, new Blob([dados.scad], { type: "text/plain" }));
      for (const p of compilado.partes) {
        setSalvando(`Enviando ${p.id}.stl…`);
        await enviarParaBucket(s, slug, `arquivos/${p.id}.stl`, new Blob([gerarSTL(p.vertices, `${slug} ${p.id}`) as BlobPart], { type: "model/stl" }));
      }
      const canvas = previa.current?.querySelector("canvas");
      const foto = canvas ? await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png")) : null;
      if (foto) {
        setSalvando("Enviando a imagem…");
        await enviarParaBucket(s, slug, "fotos/1-render.png", foto);
      }
      setSalvando("Criando o produto…");
      const r = await salvarProdutoCriado(s, produto);
      if (!r.ok) throw new Error(r.erro);
      guardarSenha(s);
      await arquivosAtualizados();
      router.push(`/admin/modelos/${r.slug}`);
      onFechar();
    } catch (e) {
      setErroSalvar((e as Error).message);
    } finally {
      setSalvando(null);
    }
  };

  const titulo = "v2-mono mb-2 text-[10.5px] uppercase tracking-[0.16em] text-accent";
  const secao = "rounded-xl border border-line bg-surface p-3.5";
  const ocupado = etapa !== null;
  const textoEtapa = etapa === "pensando" ? "A IA está desenhando o modelo…" : etapa === "corrigindo" ? "Deu erro ao compilar; a IA está corrigindo o código…" : "Compilando no navegador (OpenSCAD)…";

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-bg" role="dialog" aria-modal="true" aria-label="Criar produto com IA">
      <header className="flex items-center gap-3 border-b border-line bg-surface px-4 py-2.5">
        <Sparkles className="h-5 w-5 text-accent" />
        <div className="min-w-0 flex-1">
          <p className="v2-mono text-[10.5px] uppercase tracking-[0.16em] text-accent">Criar produto com IA · P2S</p>
          <p className="truncate text-[15px] font-bold">{dados?.produto.nome ?? "Novo produto"}</p>
        </div>
        <Button variant="ghost" size="icon" aria-label="Fechar" onClick={onFechar} disabled={!!salvando}>
          <X />
        </Button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* preview + conversation */}
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-[300px] flex-1 overflow-y-auto p-3">
            {dados && est && (
              <AmsSimulado slots={est.ams.map((a) => ({ slot: a.slot, nome: porId.get(a.filamento)?.nome ?? a.filamento, parte: a.parte, hex: porId.get(a.filamento)?.hex ?? "#9CA3AF", gramas: a.gramas }))} />
            )}
            <div ref={previa} className={cn("relative h-[min(56vh,520px)] overflow-hidden border border-line bg-surface-2", dados ? "-mt-px rounded-b-xl" : "rounded-xl")}>
              {pecas.length > 0 ? (
                <Visualizador3D key={chave} pecas={pecas} onAnalise={setRes} className="h-full w-full rounded-none border-0" />
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
                  {ocupado ? <Loader2 className="h-8 w-8 animate-spin text-accent" /> : <Bot className="h-8 w-8 text-muted" />}
                  <p className="max-w-sm text-[13px] text-muted">{ocupado ? textoEtapa : "Descreva o produto abaixo. A IA desenha, o navegador gera os STLs e você confere aqui na mesa da P2S."}</p>
                </div>
              )}
              {ocupado && pecas.length > 0 && (
                <div className="absolute inset-x-0 top-0 flex items-center justify-center gap-2 bg-surface/90 py-2 text-[12.5px] font-semibold">
                  <Loader2 className="h-4 w-4 animate-spin" /> {textoEtapa}
                </div>
              )}
            </div>
            {!dados && !ocupado && (
              <div className="mt-3 flex flex-wrap gap-2">
                {EXEMPLOS.map((e) => (
                  <button key={e} type="button" onClick={() => pedir(e)} className="rounded-full border border-line bg-surface px-3 py-1.5 text-[12px] hover:border-flag">
                    {e}
                  </button>
                ))}
              </div>
            )}
            <div className="mt-3 flex flex-col gap-2">
              {conversa.map((m, i) => (
                <div key={i} className={cn("max-w-[85%] rounded-xl px-3 py-2 text-[13px] leading-snug", m.autor === "voce" ? "self-end bg-primary text-primary-fg" : m.erro ? "bg-bad-bg text-bad" : "bg-surface border border-line")}>
                  {m.foto && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={m.foto} alt="Imagem enviada" className="mb-1.5 max-h-28 rounded-md" />
                  )}
                  {m.texto}
                </div>
              ))}
              {ocupado && (
                <div className="flex items-center gap-2 text-[12.5px] text-muted">
                  <Loader2 className="h-4 w-4 animate-spin" /> {textoEtapa}
                </div>
              )}
              <div ref={fimConversa} />
            </div>
          </div>
          {(imagem || erroImagem) && (
            <div className="flex flex-wrap items-center gap-3 border-t border-line bg-surface-2/60 px-3 py-2">
              {erroImagem && <p className="text-[12px] font-semibold text-bad">{erroImagem}</p>}
              {imagem && (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={imagem.dataUrl} alt="Imagem anexada" className="h-14 w-14 rounded-md border border-line object-cover" />
                  {imagem.previa ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={imagem.previa} alt="Contorno tirado da imagem" className="h-14 max-w-[120px] rounded-md border border-line bg-white object-contain p-1" />
                  ) : (
                    <span className="text-[11.5px] text-muted">Sem contorno nítido: a IA vai olhar a foto.</span>
                  )}
                  <div className="flex min-w-0 flex-1 flex-col gap-1 text-[12px]">
                    <span className="truncate font-semibold">{imagem.nome}</span>
                    {imagem.silhueta && (
                      <span className="flex flex-wrap items-center gap-3">
                        <label className="flex items-center gap-1.5">
                          <input type="checkbox" checked={imagem.usar} onChange={(e) => setImagem({ ...imagem, usar: e.target.checked })} /> Usar o contorno (logo/desenho)
                        </label>
                        <button type="button" className="underline underline-offset-2" onClick={() => setImagem(retracar(imagem, !imagem.inverter))}>
                          Inverter
                        </button>
                      </span>
                    )}
                  </div>
                  <Button type="button" variant="ghost" size="icon" aria-label="Tirar a imagem" onClick={() => setImagem(null)}>
                    <X />
                  </Button>
                </>
              )}
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              enviar();
            }}
            className="flex gap-2 border-t border-line bg-surface p-3"
          >
            <input
              ref={entradaFoto}
              type="file"
              accept="image/*"
              className="hidden"
              aria-label="Anexar foto ou logo"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) void anexar(f);
              }}
            />
            <Button type="button" variant="outline" size="icon" aria-label="Anexar foto ou logo" title="Foto ou logo" disabled={ocupado} onClick={() => entradaFoto.current?.click()}>
              <ImagePlus />
            </Button>
            <Input
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder={
                imagem && !dados
                  ? "Diga o que fazer com a imagem: “chaveiro no formato do logo, 2 cores”, “placa com o logo em relevo”…"
                  : dados
                    ? "Peça um ajuste: “letras maiores”, “furo para argola”, “base em vermelho”, “mais fino”…"
                    : "Descreva o produto…"
              }
              aria-label="Pedido para a IA"
              disabled={ocupado}
            />
            <Button type="submit" disabled={ocupado || (!texto.trim() && !imagem)}>
              {ocupado ? <Loader2 className="animate-spin" /> : <Send />} Enviar
            </Button>
          </form>
        </div>

        {/* side panel */}
        <aside className="flex w-full shrink-0 flex-col gap-3 overflow-y-auto border-t border-line bg-bg p-3 lg:w-[380px] lg:border-l lg:border-t-0">
          {falhou && (
            <section className={cn(secao, "border-bad/40")}>
              <p className={titulo}>Código que não compilou</p>
              <p className="v2-mono mb-2 text-[11px] text-bad">{falhou.erro.split("\n")[0]}</p>
              <pre className="v2-mono max-h-56 overflow-auto rounded-lg bg-surface-2 p-2 text-[10.5px] leading-snug">{numerarLinhas(falhou.scad)}</pre>
            </section>
          )}
          {!dados ? (
            <div className={secao}>
              <p className={titulo}>Como funciona</p>
              <ol className="list-decimal space-y-1.5 pl-4 text-[12.5px] text-muted">
                <li>A IA escreve o modelo em OpenSCAD seguindo as regras de impressão da P2S.</li>
                <li>O navegador compila e mostra a peça na mesa, com a análise de parede, suporte e posição.</li>
                <li>Peça ajustes na barra até ficar do jeito certo.</li>
                <li>Salvar envia o .scad, os STLs por cor e uma imagem para o Supabase e cria o produto como “Ideia”.</li>
              </ol>
            </div>
          ) : (
            <>
              <section className={secao}>
                <p className={titulo}>Produto</p>
                <label className="mb-2 block text-[12px] font-semibold">
                  Nome
                  <Input className="mt-1" value={dados.produto.nome} onChange={(e) => mudarProduto("nome", e.target.value)} />
                </label>
                <label className="mb-2 block text-[12px] font-semibold">
                  Id (endereço)
                  <Input className="v2-mono mt-1" value={dados.produto.slug} onChange={(e) => mudarProduto("slug", e.target.value)} onBlur={() => mudarProduto("slug", paraSlug(dados.produto.slug))} />
                </label>
                <label className="block text-[12px] font-semibold">
                  Resumo
                  <textarea className="mt-1 w-full rounded-md border border-line bg-surface px-2.5 py-1.5 text-[13px]" rows={2} value={dados.produto.resumo} onChange={(e) => mudarProduto("resumo", e.target.value)} />
                </label>
                <p className="mt-1.5 text-[11.5px] text-muted">
                  {dados.produto.categoria} · {dados.produto.orientacao}
                </p>
              </section>

              <section className={secao}>
                <p className={titulo}>Cores (AMS)</p>
                <div className="flex flex-col gap-2">
                  {dados.partes.map((p, i) => (
                    <div key={p.id} className="flex items-center gap-2">
                      <span className="h-5 w-5 shrink-0 rounded-full border border-line" style={{ background: porId.get(p.filamento)?.hex }} />
                      <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">{p.nome}</span>
                      <span className="v2-mono rounded bg-pill px-1.5 text-[11px] font-bold">A{slots.get(p.filamento)}</span>
                      <select aria-label={`Cor de ${p.nome}`} value={p.filamento} onChange={(e) => mudarParte(i, e.target.value)} className="h-8 max-w-[150px] rounded-md border border-line bg-surface px-1.5 text-[12.5px]">
                        {filamentos.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.nome}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </section>

              {est && medidas && (
                <section className={secao}>
                  <p className={titulo}>Estimativa</p>
                  <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-[12.5px]">
                    <dt className="text-muted">Tamanho</dt>
                    <dd className="v2-mono text-right">{medidas.tamanho.map((n) => Math.round(n * 10) / 10).join(" × ")} mm</dd>
                    <dt className="text-muted">Por unidade</dt>
                    <dd className="v2-mono text-right">{formatGramas(est.gramasPorUnidade)}</dd>
                    <dt className="text-muted">Mesa ({dados.unidadesPorMesa} un.)</dt>
                    <dd className="v2-mono text-right">
                      {formatGramas(est.totalG)} · {formatDuracao(est.tempoMin)}
                    </dd>
                    <dt className="text-muted">Compilou em</dt>
                    <dd className="v2-mono text-right">{(compilado!.ms / 1000).toFixed(1)} s</dd>
                    {modelo && (
                      <>
                        <dt className="text-muted">IA</dt>
                        <dd className="v2-mono truncate text-right">{modelo.split("/").pop()}</dd>
                      </>
                    )}
                  </dl>
                  <p className="mt-1.5 text-[11px] text-muted">Pelo volume do modelo. Depois de fatiar, importe o 3MF para ficar exato.</p>
                </section>
              )}

              <section className={secao}>
                <p className={titulo}>Pronto para imprimir?</p>
                {!res ? (
                  <p className="flex items-center gap-2 text-[12.5px] text-muted">
                    <Loader2 className="h-4 w-4 animate-spin" /> Analisando…
                  </p>
                ) : (
                  <ul className="flex flex-col gap-1.5">
                    {lista
                      .filter((c) => c.nivel !== "ok")
                      .concat(lista.filter((c) => c.nivel === "ok").slice(0, lista.some((c) => c.nivel !== "ok") ? 2 : 4))
                      .map((c) => (
                        <li key={c.titulo} className="flex gap-2 text-[12px] leading-snug">
                          {ICONE[c.nivel]}
                          <span>
                            <b>{c.titulo}.</b> <span className="text-muted">{c.detalhe}</span>
                          </span>
                        </li>
                      ))}
                    {!res.regras && <li className="text-[11.5px] text-muted">Medindo paredes…</li>}
                  </ul>
                )}
              </section>

              <section className={secao}>
                <button type="button" className="flex w-full items-center gap-2 text-left" onClick={() => setVerCodigo((v) => !v)}>
                  <Code2 className="h-4 w-4 text-muted" />
                  <span className={cn(titulo, "mb-0 flex-1")}>Código OpenSCAD</span>
                  <span className="text-[11.5px] text-muted">{verCodigo ? "esconder" : "ver"}</span>
                </button>
                {verCodigo && (
                  <>
                    <pre className="v2-mono mt-2 max-h-64 overflow-auto rounded-lg bg-surface-2 p-2 text-[11px] leading-snug">{dados.scad}</pre>
                    <Button variant="outline" size="sm" className="mt-2 w-full" onClick={() => baixarTexto(dados.scad, `${slug}.scad`)}>
                      <Download /> Baixar .scad
                    </Button>
                  </>
                )}
              </section>

              <section className={cn(secao, "border-flag/50")}>
                <p className={titulo}>Salvar produto</p>
                <Input type="password" placeholder="Senha do estúdio" aria-label="Senha do estúdio" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="current-password" />
                {erroSalvar && <p className="mt-2 text-[12px] font-semibold text-bad">{erroSalvar}</p>}
                <Button className="mt-2 w-full" onClick={salvar} disabled={!!salvando || ocupado || !compilado || !senha.trim()}>
                  {salvando ? <Loader2 className="animate-spin" /> : <Save />} {salvando ?? "Salvar e abrir o produto"}
                </Button>
                <p className="mt-1.5 text-[11px] text-muted">Entra no catálogo como “Ideia”, com o .scad, um STL por cor e a imagem da prévia.</p>
              </section>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
