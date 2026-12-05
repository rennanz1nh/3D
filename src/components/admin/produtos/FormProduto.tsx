"use client";

/* Store product form (Cosmetic ProductModal, for 3D prints). No "Fita" block: in its place "Tamanho e medidas".
   Photos to Supabase Storage, "Enviar para a loja", marketplace tags + Instagram hashtags, model source,
   variants, SEO, stock / made to order, and "Importar de um Modelo 3D". Saves with the admin session. */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle, ArrowLeft, Boxes, Code2, Copy, DollarSign, ExternalLink, Hash, Image as ImageIcon, Images, Loader2, Plus, Ruler, Save, Search, Sparkles, Store, Table2, Tag, Trash2, Wand2, Warehouse, X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { dbNavegador } from "@/lib/db/cliente";
import { arredondar } from "@/lib/calculo";
import {
  ACABAMENTOS, doRascunho, LICENCAS, licencaNaoComercial, margemDe, MATERIAIS_LOJA, paraRascunho, produtoSpecsDoRascunho, rascunhoDoModelo, rascunhoVazio, siteDaUrl,
  SITES_ORIGEM, STATUS_PRODUTO_LABEL, TAMANHOS, validarRascunho, type ModeloImportavel, type RascunhoProduto,
} from "@/lib/admin/produto";
import { gerarSku, gParaOz, lerHashtags, lerLista, lerNumero, LIMITE_CARACTERES_TAG_ETSY, LIMITE_HASHTAGS_INSTAGRAM, LIMITE_TAGS_ETSY, mmParaPol, slugify, slugUnico } from "@/lib/admin/texto";
import type { ProdutoLoja, StatusProduto } from "@/lib/loja/tipos";
import { cn, formatDuracao, formatPct, formatUSD } from "@/lib/utils";
import { AreaTexto, Campo, EntradaLista, Interruptor, Secao, Seletor, useAvisos } from "../dashboard/kit";
import { apagarFotos } from "./fotos-upload";
import { Fotos } from "./Fotos";
import { ImportarModelo } from "./ImportarModelo";
import { AbaHtml } from "./AbaHtml";
import { AbaSpecs } from "./AbaSpecs";
import { buscarProjetoDoProduto, garantirProjetoDoProduto, salvarArtesDoProduto } from "./artes-projeto";
import { PainelArtes } from "../artes/PainelArtes";
import { carregarImagem, jpegDataUrl } from "../create/imagens";
import { handleDaLoja } from "../create/projeto";
import { analisarProdutoIA } from "@/app/admin/produtos/acoes";
import { aplicarAnalise } from "@/lib/admin/produto-ia";
import { briefDoRascunho } from "@/lib/admin/produto-artes";
import { CAMPOS_SPEC, campoFaltando, lerSpecs } from "@/lib/loja/specs";
import { artesEscolhidas, imagensParaLoja, type ArteProjeto } from "@/lib/create/artes";
import { TOTAL_SLOTS } from "@/lib/create/esteira";

type AbaProduto = "produto" | "specs" | "html" | "artes";
const ABAS: { id: AbaProduto; rotulo: string; icone: React.ComponentType<{ className?: string }> }[] = [
  { id: "produto", rotulo: "Produto", icone: Tag },
  { id: "specs", rotulo: "Especificações", icone: Table2 },
  { id: "html", rotulo: "HTML", icone: Code2 },
  { id: "artes", rotulo: `${TOTAL_SLOTS} artes`, icone: Images },
];

const CATEGORIAS_PADRAO = ["Figures", "Busts", "Keychains", "Home Decor", "Planters & Vases", "Desk Accessories", "Toys & Fidgets", "Nativity Sets", "Signs", "Custom"];
const COLECOES_PADRAO = ["Best Sellers", "New Arrivals", "Gifts", "Fantasy", "Holiday", "Sale"];
const CANAIS_ID = [
  { id: "etsy", nome: "Etsy listing ID" },
  { id: "ebay", nome: "eBay item ID" },
  { id: "amazon", nome: "Amazon ASIN" },
  { id: "tiktok", nome: "TikTok Shop product ID" },
  { id: "walmart", nome: "Walmart item ID" },
];

type Outro = Pick<ProdutoLoja, "id" | "slug" | "sku" | "category" | "collections" | "studio_slug" | "name">;

function mensagemErro(msg: string) {
  if (/store_products_slug_key/.test(msg)) return "Já existe um produto com esse endereço (slug). Troque o slug.";
  if (/store_products_sku_key/.test(msg)) return "Já existe um produto com esse SKU. Troque o SKU.";
  return msg;
}

export function FormProduto({
  inicial,
  modelos,
  modeloInicial,
  conectados = [],
  ia = { texto: false, imagem: false },
}: {
  inicial: ProdutoLoja | null;
  modelos: ModeloImportavel[];
  modeloInicial?: string | null;
  /** Sales channels already connected on /admin/canais: the rest stays greyed out in Especificações. */
  conectados?: string[];
  /** Which AI keys the server has (texto = listagem com IA, imagem = artes com IA). */
  ia?: { texto: boolean; imagem: boolean };
}) {
  const router = useRouter();
  const { avisar, avisos } = useAvisos();
  const [r, setR] = useState<RascunhoProduto>(() => {
    if (inicial) return paraRascunho(inicial);
    const m = modeloInicial ? modelos.find((x) => x.slug === modeloInicial) : null;
    return m ? rascunhoDoModelo(m) : rascunhoVazio();
  });
  const [salvo, setSalvo] = useState(() => JSON.stringify(inicial ? paraRascunho(inicial) : rascunhoVazio()));
  const [slugManual, setSlugManual] = useState(!!inicial);
  const [outros, setOutros] = useState<Outro[]>([]);
  const [removidas, setRemovidas] = useState<string[]>([]);
  const [salvando, setSalvando] = useState(false);
  const [importar, setImportar] = useState(false);
  const [tentouSalvar, setTentouSalvar] = useState(false);
  const [aba, setAba] = useState<AbaProduto>("produto");
  const [analisando, setAnalisando] = useState(false);
  const [artes, setArtes] = useState<ArteProjeto[]>([]);
  const [projetoId, setProjetoId] = useState<string | null>(null);
  const [painel, setPainel] = useState(false);
  const [handle, setHandle] = useState("");

  useEffect(() => {
    let vivo = true;
    dbNavegador()
      .from("store_products")
      .select("id, slug, sku, category, collections, studio_slug, name")
      .then(({ data }) => {
        if (vivo) setOutros(((data ?? []) as Outro[]).filter((o) => o.id !== inicial?.id));
      });
    return () => {
      vivo = false;
    };
  }, [inicial?.id]);

  const sujo = JSON.stringify(r) !== salvo;
  useEffect(() => {
    if (!sujo) return;
    const aviso = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", aviso);
    return () => window.removeEventListener("beforeunload", aviso);
  }, [sujo]);

  const set = useCallback(<K extends keyof RascunhoProduto>(k: K, v: RascunhoProduto[K]) => setR((x) => ({ ...x, [k]: v })), []);
  const aplicar = useCallback((patch: Partial<RascunhoProduto>) => setR((x) => ({ ...x, ...patch })), []);

  // The arts of this product live in the Create project linked to it (create_projects.product_id).
  useEffect(() => {
    let vivo = true;
    void handleDaLoja().then((h) => vivo && setHandle(h));
    const id = inicial?.id;
    if (id)
      void buscarProjetoDoProduto(id)
        .then((p) => {
          if (!vivo || !p) return;
          setProjetoId(p.id);
          setArtes(p.artes);
        })
        .catch(() => {
          // no project yet (or no access): the panel creates one when the first art is made
        });
    return () => {
      vivo = false;
    };
  }, [inicial?.id]);
  const slugsUsados = useMemo(() => outros.map((o) => o.slug), [outros]);
  const skusUsados = useMemo(() => outros.map((o) => o.sku).filter((s): s is string => !!s), [outros]);
  const categorias = useMemo(() => [...new Set([...outros.map((o) => o.category).filter((c): c is string => !!c), ...CATEGORIAS_PADRAO])], [outros]);
  const colecoes = useMemo(() => [...new Set([...outros.flatMap((o) => o.collections ?? []), ...COLECOES_PADRAO])], [outros]);
  const usados = useMemo(() => new Map(outros.filter((o) => o.studio_slug).map((o) => [o.studio_slug!, o.name])), [outros]);

  const mudarNome = (nome: string) =>
    setR((x) => ({ ...x, name: nome, slug: slugManual ? x.slug : slugUnico(nome, slugsUsados) }));

  const { erros, avisos: alertas } = validarRascunho(r);
  const linha = doRascunho(r);
  const naLoja = r.store_visible && r.status === "active";
  const margem = margemDe(linha.sale_price && linha.price && linha.sale_price < linha.price ? linha.sale_price : linha.price, linha.cost);
  const modeloLigado = modelos.find((m) => m.slug === r.studio_slug) ?? null;

  const salvar = async (mudancas?: Partial<RascunhoProduto>) => {
    const alvo = { ...r, ...mudancas };
    setTentouSalvar(true);
    const v = validarRascunho(alvo);
    if (v.erros.length) {
      avisar(v.erros[0], "erro");
      return false;
    }
    if (slugsUsados.includes(slugify(alvo.slug || alvo.name))) {
      avisar("Já existe um produto com esse endereço (slug).", "erro");
      return false;
    }
    setSalvando(true);
    const db = dbNavegador();
    const dados = doRascunho(alvo);
    try {
      if (alvo.id) {
        const { error } = await db.from("store_products").update({ ...dados, updated_at: new Date().toISOString() }).eq("id", alvo.id);
        if (error) throw new Error(error.message);
        setR(alvo);
        setSalvo(JSON.stringify(alvo));
        avisar(mudancas?.store_visible === true ? "Enviado para a loja." : mudancas?.store_visible === false ? "Tirado da loja." : "Produto salvo.");
      } else {
        const { data, error } = await db.from("store_products").insert(dados).select("id").single();
        if (error) throw new Error(error.message);
        const salvoAgora = { ...alvo, id: (data as { id: string }).id };
        setR(salvoAgora);
        setSalvo(JSON.stringify(salvoAgora));
        avisar("Produto criado.");
        router.replace(`/admin/produtos/${salvoAgora.id}`);
      }
      if (removidas.length) {
        void apagarFotos(removidas);
        setRemovidas([]);
      }
      router.refresh();
      return true;
    } catch (e) {
      avisar(mensagemErro((e as Error).message), "erro");
      return false;
    } finally {
      setSalvando(false);
    }
  };

  const publicar = (sim: boolean) => salvar(sim ? { store_visible: true, status: "active" } : { store_visible: false });

  const duplicar = async () => {
    if (!r.id) return;
    if (sujo && !confirm("Há mudanças não salvas. Duplicar mesmo assim (a cópia sai do que está salvo)?")) return;
    setSalvando(true);
    const base = JSON.parse(salvo) as RascunhoProduto;
    const copia = doRascunho({ ...base, id: null, name: `${base.name} (cópia)`, slug: slugUnico(`${base.slug}-copia`, [...slugsUsados, base.slug]), sku: "", store_visible: false, status: "draft", channel_ids: {} });
    const { data, error } = await dbNavegador().from("store_products").insert(copia).select("id").single();
    setSalvando(false);
    if (error) return avisar(mensagemErro(error.message), "erro");
    router.push(`/admin/produtos/${(data as { id: string }).id}`);
  };

  const apagar = async () => {
    if (!r.id) return;
    if (!confirm(`Apagar “${r.name}”? As avaliações dele também somem. Pedidos antigos continuam, sem o vínculo.`)) return;
    setSalvando(true);
    const { error } = await dbNavegador().from("store_products").delete().eq("id", r.id);
    setSalvando(false);
    if (error) return avisar(error.message, "erro");
    void apagarFotos([...(JSON.parse(salvo) as RascunhoProduto).images, ...r.images, ...removidas]);
    setSalvo(JSON.stringify(r));
    router.push("/admin/produtos");
    router.refresh();
  };

  const aplicarModelo = (m: ModeloImportavel) => {
    setR((x) => rascunhoDoModelo(m, x));
    setImportar(false);
    avisar(`Dados de “${m.nome}” aplicados. Revise e salve.`);
  };

  // ── "Completar com IA": the photo becomes the listing (measurements and price stay manual) ──
  const completarIA = async (forcar = false) => {
    setAnalisando(true);
    try {
      let imagem: string | undefined;
      const foto = r.images[0];
      if (foto) {
        try {
          imagem = await jpegDataUrl(await carregarImagem(foto));
        } catch {
          avisar("Não deu para ler a foto: a IA vai usar só o que está escrito.", "erro");
        }
      }
      const res = await analisarProdutoIA({
        imagem,
        contexto: {
          nome: r.name,
          categoria: r.category,
          material: r.material,
          acabamento: r.finish,
          tamanho: r.size_label,
          cores: r.colors,
          larguraMm: r.width_mm,
          profundidadeMm: r.depth_mm,
          alturaMm: r.height_mm,
          pesoG: r.weight_g,
          preco: r.price,
          diasProducao: r.production_days,
          licenca: r.source_license,
          descricao: r.description,
        },
      });
      if (!res.ok) return avisar(res.erro, "erro");
      const { rascunho, preenchidos } = aplicarAnalise(r, res.analise, { forcar });
      setR(rascunho);
      avisar(
        preenchidos.length
          ? `IA preencheu ${preenchidos.length} campo(s): ${preenchidos.slice(0, 5).join(", ")}${preenchidos.length > 5 ? "…" : ""}. Revise e salve.`
          : "Já estava tudo preenchido: nada foi mexido."
      );
    } catch (e) {
      avisar((e as Error).message, "erro");
    } finally {
      setAnalisando(false);
    }
  };

  // ── The 7 arts, shared with the Create pipeline ──
  const brief = useMemo(() => briefDoRascunho(r, { handle }), [r, handle]);
  const artesAprovadas = artesEscolhidas(artes).length;

  // How many required fields of connected stores are still blank (badge on the Especificações tab).
  const faltandoSpecs = useMemo(() => {
    const alvo = { produto: produtoSpecsDoRascunho(r), valores: lerSpecs(r.marketplace_specs).valores ?? {} };
    return CAMPOS_SPEC.filter((f) => campoFaltando(alvo, f, conectados)).length;
  }, [r, conectados]);

  const garantirProjeto = useCallback(async () => {
    if (!r.id) throw new Error("Salve o produto antes de gerar as artes.");
    if (projetoId) return projetoId;
    const p = await garantirProjetoDoProduto(r.id, r.name, brief);
    setProjetoId(p.id);
    if (p.artes.length) setArtes((atual) => (atual.length ? atual : p.artes));
    return p.id;
  }, [brief, projetoId, r.id, r.name]);

  // What the project row needs when the arts change (read inside the effect, so editing the product
  // does not keep re-saving the project).
  const ctxArtes = useRef({ titulo: r.name, brief, fotoUrl: r.images[0] ?? null });
  const artesSalvas = useRef<string | null>(null);

  useEffect(() => {
    ctxArtes.current = { titulo: r.name, brief, fotoUrl: r.images[0] ?? null };
  }, [r.name, brief, r.images]);

  useEffect(() => {
    if (!projetoId) return;
    const chave = JSON.stringify(artes);
    if (artesSalvas.current === null) {
      artesSalvas.current = chave; // what came from the database
      return;
    }
    if (artesSalvas.current === chave) return;
    artesSalvas.current = chave;
    const { titulo, brief: b, fotoUrl } = ctxArtes.current;
    void salvarArtesDoProduto({ projetoId, titulo, artes, brief: b, fotoUrl }).catch((e) => avisar((e as Error).message, "erro"));
  }, [artes, projetoId, avisar]);

  const usarArtesNasFotos = (urls: string[]) => {
    const novas = urls.filter((u) => !r.images.includes(u));
    if (!novas.length) return avisar("As artes aprovadas já estão nas fotos do produto.");
    set("images", [...r.images, ...novas]);
    avisar(`${novas.length} arte(s) adicionada(s) às fotos. Salve o produto para valer na loja.`);
  };

  const medidas = [r.width_mm, r.depth_mm, r.height_mm].map((v) => lerNumero(v));
  const polegadas = medidas.some((v) => v != null) ? `${medidas.map((v) => (v == null ? "?" : mmParaPol(v))).join(" × ")} in` : null;
  const peso = lerNumero(r.weight_g);
  const tempo = lerNumero(r.print_time_min);
  const tamanhoOutro = !!r.size_label && !(TAMANHOS as readonly string[]).includes(r.size_label);

  return (
    <div className="pb-24">
      {avisos}
      {/* Top bar */}
      <div className="sticky top-14 z-10 -mx-4 -mt-4 mb-4 flex flex-wrap items-center gap-2 border-b border-line bg-bg/95 px-4 py-2.5 backdrop-blur md:-mx-7 md:-mt-5 md:px-7">
        <Button variant="ghost" size="sm" asChild className="-ml-2">
          <Link href="/admin/produtos">
            <ArrowLeft /> Produtos
          </Link>
        </Button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[17px] font-extrabold leading-tight md:text-[20px]">{r.name || (r.id ? "Sem nome" : "Novo produto")}</h1>
          <div className="flex flex-wrap items-center gap-1.5 text-[11.5px]">
            <Badge variant={naLoja ? "good" : r.status === "archived" ? "muted" : "outline"}>{naLoja ? "Na loja" : STATUS_PRODUTO_LABEL[r.status]}</Badge>
            {r.featured && <Badge>Destaque</Badge>}
            {sujo && <span className="font-semibold text-warn">Alterações não salvas</span>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => completarIA(false)}
            disabled={analisando || !ia.texto}
            title={ia.texto ? "A IA olha a foto do produto e preenche o que ainda está em branco (medidas e preço continuam seus)" : "Falta GEMINI_API_KEY nas variáveis da Vercel"}
          >
            {analisando ? <Loader2 className="animate-spin" /> : <Sparkles />} <span className="max-sm:hidden">Completar com IA</span>
            <span className="sm:hidden">IA</span>
          </Button>
          {modelos.length > 0 && (
            <Button variant="outline" size="sm" onClick={() => setImportar(true)}>
              <Boxes /> <span className="max-sm:hidden">Importar de um Modelo 3D</span>
              <span className="sm:hidden">Importar</span>
            </Button>
          )}
          {r.id && (
            <>
              <Button variant="outline" size="sm" onClick={duplicar} disabled={salvando} title="Duplicar">
                <Copy /> <span className="max-md:hidden">Duplicar</span>
              </Button>
              <Button variant="outline" size="sm" onClick={apagar} disabled={salvando} title="Apagar" className="text-bad">
                <Trash2 /> <span className="max-md:hidden">Apagar</span>
              </Button>
            </>
          )}
          <Button size="sm" onClick={() => salvar()} disabled={salvando || (!sujo && !!r.id)}>
            {salvando ? <Loader2 className="animate-spin" /> : <Save />} {r.id ? "Salvar" : "Criar produto"}
          </Button>
        </div>
      </div>

      {/* Internal tabs: the product cards stay exactly as they are; the rest are new tabs */}
      <div className="v2-noscrollbar -mx-4 mb-4 flex gap-1 overflow-x-auto border-b border-line px-4 md:-mx-7 md:px-7">
        {ABAS.map((a) => {
          const Icone = a.icone;
          const faltamSpecs = a.id === "specs" ? faltandoSpecs : 0;
          return (
            <button
              key={a.id}
              type="button"
              onClick={() => setAba(a.id)}
              className={cn(
                "flex h-10 shrink-0 items-center gap-1.5 border-b-2 px-3 text-[13px] font-semibold transition-colors",
                aba === a.id ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink"
              )}
            >
              <Icone className="h-4 w-4" /> {a.rotulo}
              {a.id === "artes" && artesAprovadas > 0 && <Badge variant="good">{artesAprovadas}</Badge>}
              {faltamSpecs > 0 && <Badge variant="outline">{faltamSpecs}</Badge>}
            </button>
          );
        })}
      </div>

      {(tentouSalvar && erros.length > 0) || alertas.length > 0 ? (
        <div className="mb-4 flex flex-col gap-1.5">
          {tentouSalvar &&
            erros.map((e) => (
              <p key={e} className="flex items-center gap-2 rounded-lg bg-bad-bg px-3 py-2 text-[12.5px] font-semibold text-bad">
                <X className="h-4 w-4 shrink-0" /> {e}
              </p>
            ))}
          {alertas.map((a) => (
            <p key={a} className="flex items-center gap-2 rounded-lg bg-warn-bg px-3 py-2 text-[12.5px] text-warn">
              <AlertTriangle className="h-4 w-4 shrink-0" /> {a}
            </p>
          ))}
        </div>
      ) : null}

      {aba === "produto" && (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          {/* ── Left column ── */}
          <div className="flex min-w-0 flex-col gap-4">
            <Secao titulo="Fotos e vídeo" icone={ImageIcon} resumo={`${r.images.length} foto(s)`} abertaNoCelular>
              <Fotos
                fotos={r.images}
                aoMudar={(f) => set("images", f)}
                slug={slugify(r.slug || r.name) || "novo"}
                aoRemover={(u) => setRemovidas((x) => [...x, u])}
                aoErro={(m) => avisar(m, "erro")}
              />
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <Campo rotulo="Vídeo (URL)" dica="YouTube, TikTok, Instagram ou um .mp4.">
                  <Input value={r.video_url} onChange={(e) => set("video_url", e.target.value)} placeholder="https://…" inputMode="url" />
                </Campo>
                <Campo rotulo="Arquivo 3D (URL do STL/3MF/GLB)" dica="Para o visualizador 3D da loja.">
                  <Input value={r.model_url} onChange={(e) => set("model_url", e.target.value)} placeholder="https://…/modelo.stl" inputMode="url" />
                </Campo>
              </div>
            </Secao>

            <Secao titulo="Informações básicas" icone={Tag} resumo={[r.sku, r.category].filter(Boolean).join(" · ") || "Nome, SKU, categoria"} abertaNoCelular>
              <div className="grid gap-3 sm:grid-cols-2">
                <Campo rotulo="Nome do produto *" className="sm:col-span-2">
                  <Input value={r.name} onChange={(e) => mudarNome(e.target.value)} placeholder="Articulated Crystal Dragon" autoFocus={!r.id} />
                </Campo>
                <Campo rotulo="Subtítulo" className="sm:col-span-2">
                  <Input value={r.subtitle} onChange={(e) => set("subtitle", e.target.value)} placeholder="Flexible print-in-place fidget toy" />
                </Campo>
                <Campo rotulo="Endereço na loja (slug)" dica={<span className="v2-mono">/products/{slugify(r.slug || r.name) || "…"}</span>}>
                  <Input
                    value={r.slug}
                    onChange={(e) => {
                      setSlugManual(true);
                      set("slug", e.target.value.toLowerCase().replace(/\s+/g, "-"));
                    }}
                    onBlur={() => set("slug", slugify(r.slug))}
                    className="v2-mono"
                  />
                </Campo>
                <Campo rotulo="SKU">
                  <div className="flex gap-2">
                    <Input value={r.sku} onChange={(e) => set("sku", e.target.value.toUpperCase())} placeholder="PS-DRAG-L" className="v2-mono" />
                    <Button type="button" variant="outline" size="icon" title="Gerar SKU" onClick={() => set("sku", gerarSku(r.name, r.size_label, skusUsados))} disabled={!r.name.trim()}>
                      <Wand2 />
                    </Button>
                  </div>
                </Campo>
                <Campo rotulo="Categoria" className="sm:col-span-2">
                  <Input value={r.category} onChange={(e) => set("category", e.target.value)} list="p3d-categorias" placeholder="Figures" />
                  <datalist id="p3d-categorias">
                    {categorias.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </Campo>
                <Campo rotulo="Descrição" className="sm:col-span-2" dica="Em inglês: é o texto da loja e dos marketplaces.">
                  <AreaTexto value={r.description} onChange={(e) => set("description", e.target.value)} rows={6} placeholder="Describe the piece, how it's printed, what makes it special…" />
                </Campo>
                <Campo rotulo="Destaques (um por linha)" className="sm:col-span-2">
                  <AreaTexto value={r.highlights} onChange={(e) => set("highlights", e.target.value)} rows={3} placeholder={"Prints in one piece, no assembly\nMade to order in Florida"} />
                </Campo>
              </div>
            </Secao>

            <Secao
              titulo="Tamanho e medidas"
              icone={Ruler}
              resumo={[r.size_label, medidas.some((v) => v != null) ? `${medidas.map((v) => v ?? "?").join("×")} mm` : null, r.material].filter(Boolean).join(" · ") || "Tamanho, medidas, material"}
              abertaNoCelular
            >
              <div className="flex flex-col gap-3">
                <Campo rotulo="Tamanho">
                  <div className="flex flex-wrap gap-1.5">
                    {[...TAMANHOS, "Outro"].map((t) => {
                      const ativo = t === "Outro" ? tamanhoOutro : r.size_label === t;
                      return (
                        <button
                          key={t}
                          type="button"
                          onClick={() => set("size_label", t === "Outro" ? (tamanhoOutro ? r.size_label : " ") : ativo ? "" : t)}
                          className={cn("h-8 rounded-full border px-3 text-[12.5px] font-semibold", ativo ? "border-primary bg-primary text-primary-fg" : "border-line bg-surface text-muted hover:text-ink")}
                        >
                          {t}
                        </button>
                      );
                    })}
                    {tamanhoOutro && <Input value={r.size_label.trimStart()} onChange={(e) => set("size_label", e.target.value || " ")} placeholder='Ex.: 6" tall, XL, Mini' className="h-8 w-44" autoFocus />}
                  </div>
                </Campo>
                <Campo rotulo="Medidas (largura × profundidade × altura, mm)" dica={polegadas ? `≈ ${polegadas} para o comprador americano` : "A mesa da P2S imprime até 256 × 256 × 256 mm."}>
                  <div className="grid grid-cols-3 gap-2">
                    {(["width_mm", "depth_mm", "height_mm"] as const).map((k, i) => (
                      <div key={k} className="relative">
                        <Input value={r[k]} onChange={(e) => set(k, e.target.value)} inputMode="decimal" placeholder={["L", "P", "A"][i]} className="pr-9" />
                        <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-muted">mm</span>
                      </div>
                    ))}
                  </div>
                  {medidas.some((v) => v != null && v > 256) && <p className="text-[11.5px] font-semibold text-warn">Maior que a mesa (256 mm): imprime em partes.</p>}
                </Campo>
                <div className="grid grid-cols-2 gap-3">
                  <Campo rotulo="Peso (g)" dica={peso ? `≈ ${gParaOz(peso)} oz` : undefined}>
                    <Input value={r.weight_g} onChange={(e) => set("weight_g", e.target.value)} inputMode="decimal" placeholder="85" />
                  </Campo>
                  <Campo rotulo="Material">
                    <Input value={r.material} onChange={(e) => set("material", e.target.value)} list="p3d-materiais" placeholder="PLA" />
                    <datalist id="p3d-materiais">
                      {MATERIAIS_LOJA.map((m) => (
                        <option key={m} value={m} />
                      ))}
                    </datalist>
                  </Campo>
                </div>
                <Campo rotulo="Cores">
                  <EntradaLista valores={r.colors} aoMudar={(v) => set("colors", v)} placeholder="Black, Silk Gold… (Enter para adicionar)" />
                </Campo>
                <Campo rotulo="Acabamento">
                  <Input value={r.finish} onChange={(e) => set("finish", e.target.value)} list="p3d-acabamentos" placeholder="Matte" />
                  <datalist id="p3d-acabamentos">
                    {ACABAMENTOS.map((m) => (
                      <option key={m} value={m} />
                    ))}
                  </datalist>
                </Campo>
                <div className="grid grid-cols-2 gap-3">
                  <Campo rotulo="Tempo de impressão (min/un)" dica={tempo ? formatDuracao(tempo) : undefined}>
                    <Input value={r.print_time_min} onChange={(e) => set("print_time_min", e.target.value)} inputMode="numeric" placeholder="135" />
                  </Campo>
                  <Campo rotulo="Filamento (g/un)">
                    <Input value={r.filament_g} onChange={(e) => set("filament_g", e.target.value)} inputMode="decimal" placeholder="42" />
                  </Campo>
                </div>
              </div>
            </Secao>

            <Secao titulo="Opções e variações" icone={Plus} resumo={r.options.length ? r.options.map((o) => o.name).join(", ") : "Sem variações"}>
              <div className="flex flex-col gap-3">
                {r.options.map((o, i) => (
                  <div key={i} className="rounded-lg border border-line bg-surface-2/50 p-3">
                    <div className="mb-2 flex gap-2">
                      <Input
                        value={o.name}
                        onChange={(e) => set("options", r.options.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
                        placeholder="Color, Size, Name…"
                        className="font-semibold"
                      />
                      <Button type="button" variant="ghost" size="icon" title="Tirar opção" onClick={() => set("options", r.options.filter((_, j) => j !== i))}>
                        <X />
                      </Button>
                    </div>
                    <EntradaLista valores={o.values} aoMudar={(v) => set("options", r.options.map((x, j) => (j === i ? { ...x, values: v } : x)))} placeholder="Valores: Red, Blue… (Enter)" />
                  </div>
                ))}
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => set("options", [...r.options, { name: "", values: [] }])}>
                    <Plus /> Adicionar opção
                  </Button>
                  {!r.options.some((o) => o.name.toLowerCase() === "color") && r.colors.length > 1 && (
                    <Button type="button" variant="ghost" size="sm" onClick={() => set("options", [...r.options, { name: "Color", values: r.colors }])}>
                      Usar as cores como opção
                    </Button>
                  )}
                </div>
                <p className="text-[11.5px] text-muted">O cliente escolhe na loja (ex.: Color = Red/Blue; Size = Small/Large). O preço é o mesmo para todas.</p>
              </div>
            </Secao>
          </div>

          {/* ── Right column ── */}
          <div className="flex min-w-0 flex-col gap-4">
            <section className={cn("rounded-xl border p-4 sm:p-5", naLoja ? "border-good/50 bg-good-bg/40" : "border-flag bg-pill/30")}>
              <div className="mb-3 flex items-center gap-2">
                <Store className="h-4 w-4 text-accent" />
                <h2 className="flex-1 text-[14px] font-bold">Loja online</h2>
                <Badge variant={naLoja ? "good" : "outline"}>{naLoja ? "Na loja" : "Fora da loja"}</Badge>
              </div>
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap gap-2">
                  {!naLoja ? (
                    <Button onClick={() => publicar(true)} disabled={salvando} className="flex-1">
                      <Store /> Enviar para a loja
                    </Button>
                  ) : (
                    <Button variant="outline" onClick={() => publicar(false)} disabled={salvando} className="flex-1">
                      <X /> Tirar da loja
                    </Button>
                  )}
                  {naLoja && r.id && !sujo && (
                    <Button variant="outline" asChild>
                      <a href={`/products/${slugify(r.slug)}`} target="_blank" rel="noreferrer">
                        <ExternalLink /> Ver na loja
                      </a>
                    </Button>
                  )}
                </div>
                <p className="text-[11.5px] text-muted">
                  {naLoja
                    ? "Visível no site público. Salvar aplica as mudanças na loja na hora."
                    : "“Enviar para a loja” salva o produto, marca como ativo e publica no site. Precisa de preço (e de preferência fotos)."}
                </p>
                <Campo rotulo="Coleções na loja" dica="Onde o produto aparece (Best Sellers, Holiday, Sale…).">
                  <EntradaLista valores={r.collections} aoMudar={(v) => set("collections", v)} placeholder="Adicionar coleção" sugestoes={colecoes} normalizar={(t) => lerLista(t)} />
                </Campo>
                <div className="flex flex-wrap gap-1.5">
                  {colecoes
                    .filter((c) => !r.collections.includes(c))
                    .slice(0, 8)
                    .map((c) => (
                      <button key={c} type="button" onClick={() => set("collections", [...r.collections, c])} className="rounded-full border border-dashed border-line px-2.5 py-0.5 text-[11.5px] text-muted hover:border-flag hover:text-ink">
                        + {c}
                      </button>
                    ))}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Campo rotulo="Status">
                    <Seletor value={r.status} onChange={(e) => set("status", e.target.value as StatusProduto)}>
                      {(Object.keys(STATUS_PRODUTO_LABEL) as StatusProduto[]).map((s) => (
                        <option key={s} value={s}>
                          {STATUS_PRODUTO_LABEL[s]}
                        </option>
                      ))}
                    </Seletor>
                  </Campo>
                  <div className="flex flex-col justify-end gap-2 pb-1">
                    <Interruptor ligado={r.featured} aoMudar={(v) => set("featured", v)} rotulo="Destaque na home" />
                  </div>
                </div>
              </div>
            </section>

            <Secao
              titulo="Preços"
              icone={DollarSign}
              resumo={[linha.price != null ? formatUSD(linha.price) : null, linha.sale_price ? `promo ${formatUSD(linha.sale_price)}` : null].filter(Boolean).join(" · ") || "Sem preço"}
              abertaNoCelular
            >
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <Campo rotulo="Preço (US$)">
                  <Input value={r.price} onChange={(e) => set("price", e.target.value)} inputMode="decimal" placeholder="24.99" />
                </Campo>
                <Campo rotulo="Promocional (US$)">
                  <Input value={r.sale_price} onChange={(e) => set("sale_price", e.target.value)} inputMode="decimal" placeholder="19.99" />
                </Campo>
                <Campo rotulo="Custo (US$/un)" className="col-span-2 sm:col-span-1">
                  <Input value={r.cost} onChange={(e) => set("cost", e.target.value)} inputMode="decimal" placeholder="4.20" />
                </Campo>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-[12.5px]">
                {margem != null && (
                  <Badge variant={margem < 0 ? "bad" : margem < 0.3 ? "warn" : "good"}>
                    Margem {formatPct(margem, 0)} · lucro {formatUSD((linha.sale_price && linha.price && linha.sale_price < linha.price ? linha.sale_price : linha.price ?? 0) - (linha.cost ?? 0))}/un
                  </Badge>
                )}
                {linha.price != null && linha.price > 0 && arredondar(linha.price) !== linha.price && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => set("price", String(arredondar(linha.price!)))}>
                    Arredondar para {formatUSD(arredondar(linha.price))}
                  </Button>
                )}
                {modeloLigado?.precoSugerido != null && linha.price !== modeloLigado.precoSugerido && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => set("price", String(modeloLigado.precoSugerido))}>
                    Usar sugerido do estúdio ({formatUSD(modeloLigado.precoSugerido)})
                  </Button>
                )}
                {modeloLigado?.custo != null && linha.cost !== modeloLigado.custo && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => set("cost", String(modeloLigado.custo))}>
                    Custo da calculadora ({formatUSD(modeloLigado.custo)})
                  </Button>
                )}
              </div>
              <p className="mt-2 text-[11.5px] text-muted">O promocional só vale quando é menor que o preço: a loja mostra o preço cheio riscado. Sales tax é cobrado à parte.</p>
            </Secao>

            <Secao titulo="Estoque e produção" icone={Warehouse} resumo={r.made_to_order ? `Sob encomenda · ${r.production_days || 0} dia(s)` : `Estoque ${r.stock || 0}`}>
              <div className="flex flex-col gap-3">
                <Interruptor
                  ligado={r.made_to_order}
                  aoMudar={(v) => set("made_to_order", v)}
                  rotulo="Feito sob encomenda"
                  dica="Imprimimos depois da compra; o estoque não limita a venda."
                />
                <div className="grid grid-cols-2 gap-3">
                  <Campo rotulo="Estoque pronto (un)" dica={r.made_to_order ? "Peças já impressas (opcional)." : "Zerou = esgotado na loja."}>
                    <Input value={r.stock} onChange={(e) => set("stock", e.target.value)} inputMode="numeric" />
                  </Campo>
                  <Campo rotulo="Dias de produção" dica="Antes de despachar.">
                    <Input value={r.production_days} onChange={(e) => set("production_days", e.target.value)} inputMode="numeric" />
                  </Campo>
                </div>
              </div>
            </Secao>

            <Secao titulo="Tags e hashtags" icone={Hash} resumo={`${r.tags.length} tags · ${r.hashtags.length} hashtags`}>
              <div className="flex flex-col gap-3">
                <Campo rotulo={`Tags dos marketplaces (Etsy: até ${LIMITE_TAGS_ETSY}, ${LIMITE_CARACTERES_TAG_ETSY} caracteres cada)`}>
                  <EntradaLista valores={r.tags} aoMudar={(v) => set("tags", v)} limite={LIMITE_TAGS_ETSY} placeholder="dragon fidget, articulated dragon…" normalizar={(t) => lerLista(t)} />
                </Campo>
                <Campo rotulo={`Hashtags do Instagram (até ${LIMITE_HASHTAGS_INSTAGRAM})`}>
                  <EntradaLista valores={r.hashtags} aoMudar={(v) => set("hashtags", v)} limite={LIMITE_HASHTAGS_INSTAGRAM} placeholder="#3dprinting #fidgettoy" normalizar={(t) => lerHashtags(t)} />
                </Campo>
                {r.tags.length > 0 && r.hashtags.length === 0 && (
                  <Button type="button" variant="ghost" size="sm" className="self-start" onClick={() => set("hashtags", lerHashtags(r.tags).slice(0, LIMITE_HASHTAGS_INSTAGRAM))}>
                    Criar hashtags a partir das tags
                  </Button>
                )}
                <details className="rounded-lg border border-line px-3 py-2">
                  <summary className="cursor-pointer text-[12.5px] font-semibold text-muted">IDs nos marketplaces</summary>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {CANAIS_ID.map((c) => (
                      <Campo key={c.id} rotulo={c.nome}>
                        <Input
                          value={r.channel_ids[c.id] ?? ""}
                          onChange={(e) => set("channel_ids", { ...r.channel_ids, [c.id]: e.target.value })}
                          className="v2-mono"
                        />
                      </Campo>
                    ))}
                  </div>
                </details>
              </div>
            </Secao>

            <Secao titulo="Origem do modelo" icone={Boxes} resumo={r.source_site || (r.studio_slug ? "Estúdio" : "Não informada")}>
              <div className="grid gap-3 sm:grid-cols-2">
                <Campo rotulo="Modelo do estúdio" className="sm:col-span-2" dica={modeloLigado ? <Link className="text-accent hover:underline" href={`/admin/modelos/${modeloLigado.slug}`}>Abrir “{modeloLigado.nome}” no estúdio</Link> : "Liga o produto ao modelo 3D, ao custo e ao arquivo do estúdio."}>
                  <div className="flex gap-2">
                    <Seletor value={r.studio_slug} onChange={(e) => set("studio_slug", e.target.value)} className="flex-1">
                      <option value="">— nenhum —</option>
                      {modelos.map((m) => (
                        <option key={m.slug} value={m.slug}>
                          {m.nome}
                        </option>
                      ))}
                      {r.studio_slug && !modeloLigado && <option value={r.studio_slug}>{r.studio_slug} (não encontrado)</option>}
                    </Seletor>
                    {modeloLigado && (
                      <Button type="button" variant="outline" onClick={() => aplicarModelo(modeloLigado)} title="Puxar medidas, filamento, tempo e custo do modelo">
                        <Search /> <span className="max-sm:hidden">Puxar dados</span>
                      </Button>
                    )}
                  </div>
                </Campo>
                <Campo rotulo="Site">
                  <Seletor value={r.source_site} onChange={(e) => set("source_site", e.target.value)}>
                    <option value="">—</option>
                    {SITES_ORIGEM.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                    {r.source_site && !(SITES_ORIGEM as readonly string[]).includes(r.source_site) && <option value={r.source_site}>{r.source_site}</option>}
                  </Seletor>
                </Campo>
                <Campo rotulo="Autor">
                  <Input value={r.source_author} onChange={(e) => set("source_author", e.target.value)} placeholder="@designer" />
                </Campo>
                <Campo rotulo="Link do modelo (MakerWorld, Printables…)" className="sm:col-span-2">
                  <div className="flex gap-2">
                    <Input
                      value={r.source_url}
                      onChange={(e) => {
                        const v = e.target.value;
                        setR((x) => ({ ...x, source_url: v, source_site: x.source_site || siteDaUrl(v) || "" }));
                      }}
                      placeholder="https://makerworld.com/en/models/…"
                      inputMode="url"
                    />
                    {/^https?:\/\//.test(r.source_url) && (
                      <Button variant="outline" size="icon" asChild>
                        <a href={r.source_url} target="_blank" rel="noreferrer" title="Abrir">
                          <ExternalLink />
                        </a>
                      </Button>
                    )}
                  </div>
                </Campo>
                <Campo rotulo="Licença" className="sm:col-span-2">
                  <Input value={r.source_license} onChange={(e) => set("source_license", e.target.value)} list="p3d-licencas" placeholder="Licença comercial comprada" />
                  <datalist id="p3d-licencas">
                    {LICENCAS.map((l) => (
                      <option key={l} value={l} />
                    ))}
                  </datalist>
                  {licencaNaoComercial(r.source_license) && <p className="text-[11.5px] font-semibold text-bad">Licença não comercial: não venda impressões deste modelo.</p>}
                </Campo>
              </div>
            </Secao>

            <Secao titulo="SEO (Google)" icone={Search} resumo={r.seo_title ? "Preenchido" : "Usa nome e descrição"}>
              <div className="flex flex-col gap-3">
                <Campo rotulo={`Título (${r.seo_title.length}/60)`}>
                  <Input value={r.seo_title} onChange={(e) => set("seo_title", e.target.value)} placeholder={r.name || "Título na busca"} />
                </Campo>
                <Campo rotulo={`Descrição (${r.seo_description.length}/160)`}>
                  <AreaTexto value={r.seo_description} onChange={(e) => set("seo_description", e.target.value)} rows={3} placeholder={r.description.slice(0, 160) || "Resumo que aparece no Google"} />
                </Campo>
                <div className="rounded-lg border border-line bg-surface-2/50 p-3">
                  <p className="v2-mono text-[10px] uppercase tracking-[0.14em] text-muted">Prévia</p>
                  <p className="mt-1 truncate text-[15px] font-semibold text-accent">{(r.seo_title || r.name || "Nome do produto").slice(0, 60)}</p>
                  <p className="truncate text-[12px] text-good">prophecystudio.com › products › {slugify(r.slug || r.name) || "…"}</p>
                  <p className="line-clamp-2 text-[12.5px] text-muted">{(r.seo_description || r.description || "Descrição do produto.").slice(0, 160)}</p>
                </div>
              </div>
            </Secao>
          </div>
        </div>
      )}

      {aba === "specs" && <AbaSpecs r={r} aoMudar={aplicar} conectados={conectados} />}

      {aba === "html" && <AbaHtml r={r} aoMudar={aplicar} />}

      {aba === "artes" && (
        <div className="flex flex-col gap-4">
          <section className="rounded-xl border border-line bg-surface p-4 sm:p-5">
            <div className="mb-3 flex items-center gap-2">
              <Images className="h-4 w-4 text-accent" />
              <h2 className="flex-1 text-[14px] font-bold">Esteira de {TOTAL_SLOTS} artes</h2>
              <Badge variant={artesAprovadas ? "good" : "outline"}>{artesAprovadas} aprovada(s)</Badge>
            </div>
            <p className="mb-3 text-[12.5px] text-muted">
              O carrossel do anúncio, feito a partir da foto deste produto: principal (só a peça, fundo limpo, sem logo), em uso, casos de uso, medidas, detalhes,
              cores e o que você recebe. Da 2ª em diante entra só a marca pequena no canto. Cada uma sai do template (números exatos) ou da IA, que entende o tipo de
              peça — um porta-controles sai com controles encaixados. Preço, post e story ficam nos extras, fora do marketplace. O que você aprovar entra nas fotos do
              produto e aparece no projeto deste produto dentro do Create.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => setPainel(true)} disabled={!r.id}>
                <Images /> Abrir a esteira de {TOTAL_SLOTS} artes
              </Button>
              {artesAprovadas > 0 && (
                <Button variant="outline" onClick={() => usarArtesNasFotos(imagensParaLoja(artes))}>
                  <ImageIcon /> Usar as aprovadas nas fotos
                </Button>
              )}
              {projetoId && (
                <Button variant="outline" asChild>
                  <Link href={`/admin/create?p=${projetoId}`}>
                    <ExternalLink /> Abrir no Create
                  </Link>
                </Button>
              )}
            </div>
            {!r.id && <p className="mt-2.5 text-[12px] font-semibold text-warn">Crie o produto primeiro (botão “Criar produto”): as artes ficam penduradas nele.</p>}
            {r.id && !r.images.length && <p className="mt-2.5 text-[12px] font-semibold text-warn">Envie uma foto do produto na aba Produto: todas as artes saem dela.</p>}
          </section>

          {artes.length > 0 && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {artes.map((a) => (
                <figure key={a.id} className={cn("overflow-hidden rounded-xl border bg-surface", a.usar === false ? "border-dashed border-line opacity-60" : "border-line")}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- bucket URL in the admin */}
                  <img src={a.url} alt={a.titulo} className={cn("w-full object-contain", a.formato === "story" ? "aspect-[9/16]" : "aspect-square")} />
                  <figcaption className="truncate px-2 py-1.5 text-[11.5px] text-muted">{a.titulo}</figcaption>
                </figure>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Phone save bar */}
      <div className="fixed inset-x-0 bottom-[68px] z-20 border-t border-line bg-surface px-4 py-2.5 md:hidden">
        <Button className="w-full" onClick={() => salvar()} disabled={salvando || (!sujo && !!r.id)}>
          {salvando ? <Loader2 className="animate-spin" /> : <Save />} {r.id ? (sujo ? "Salvar alterações" : "Salvo") : "Criar produto"}
        </Button>
      </div>

      <ImportarModelo aberta={importar} aoFechar={() => setImportar(false)} modelos={modelos} usados={usados} aoEscolher={aplicarModelo} />

      <PainelArtes
        aberto={painel}
        aoFechar={() => setPainel(false)}
        brief={brief}
        profundidadeMm={lerNumero(r.depth_mm)}
        fotoUrl={r.images[0] ?? null}
        artes={artes}
        aoMudar={setArtes}
        garantirProjeto={garantirProjeto}
        iaImagem={ia.imagem}
        aoAprovar={usarArtesNasFotos}
      />
    </div>
  );
}
