"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, CloudOff, FilePlus2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { dbNavegador } from "@/lib/db/cliente";
import type { ArteProjeto } from "@/lib/create/artes";
import type { DadosFonte } from "@/lib/create/campos";
import type { CopyProjeto } from "@/lib/create/copy";
import { usosDoBrief } from "@/lib/create/esteira";
import type { ParamsPreco } from "@/lib/create/preco";
import type { ProdutoLoja } from "@/lib/loja/tipos";
import { Aviso } from "./bits";
import type { FotoArte, TextosArte } from "./desenhar-artes";
import { carregarImagem, recortarFundo } from "./imagens";
import { PassoAcoes } from "./PassoAcoes";
import { PassoArtes } from "./PassoArtes";
import { PassoCopy } from "./PassoCopy";
import { PassoFonte } from "./PassoFonte";
import { PassoFoto } from "./PassoFoto";
import { carregarProjeto, estadoInicial, handleDaLoja, salvarProjeto, type AjustesArte, type EstadoEsteira } from "./projeto";

type Produto = Pick<ProdutoLoja, "id" | "slug" | "name" | "status" | "store_visible" | "price" | "images">;
type Salvo = "salvo" | "salvando" | "pendente" | "erro";

/** Create → Esteira 3D: link → photo → 7 arts → copy → product/store/Instagram. Auto-saves in create_projects. */
export function EsteiraCreate({ projetoId, ia, preco }: { projetoId: string | null; ia: { imagem: boolean; modeloImagem: string }; preco: ParamsPreco | null }) {
  const router = useRouter();
  const [estado, setEstado] = useState<EstadoEsteira>(estadoInicial);
  const [carregando, setCarregando] = useState(!!projetoId);
  const [erroCarga, setErroCarga] = useState("");
  const [salvo, setSalvo] = useState<Salvo>("salvo");
  const [erroSalvar, setErroSalvar] = useState("");
  const [produto, setProduto] = useState<Produto | null>(null);
  const [imgCarregada, setImgCarregada] = useState<{ url: string; img: HTMLImageElement | null } | null>(null);
  const [versao, setVersao] = useState(0);

  const ref = useRef(estado);
  const idPromessa = useRef<Promise<string> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sujo = useRef(false);

  // Load the project from ?p=<id> (not when the URL only caught up with the project being edited).
  useEffect(() => {
    let cancelado = false;
    if (projetoId && projetoId === ref.current.id) return;
    if (!projetoId) {
      handleDaLoja()
        .then((h) => {
          if (cancelado || !h || ref.current.ajustes.handle) return;
          ref.current = { ...ref.current, ajustes: { ...ref.current.ajustes, handle: h } };
          setEstado(ref.current);
        })
        .catch(() => {});
      return () => {
        cancelado = true;
      };
    }
    carregarProjeto(projetoId)
      .then((p) => {
        if (cancelado) return;
        if (!p) setErroCarga("Projeto não encontrado (talvez tenha sido apagado).");
        else {
          ref.current = p;
          setEstado(p);
          setImgCarregada(null);
          setProduto(null);
          setVersao((v) => v + 1);
        }
      })
      .catch((e) => !cancelado && setErroCarga((e as Error).message))
      .finally(() => !cancelado && setCarregando(false));
    return () => {
      cancelado = true;
    };
  }, [projetoId]);

  // Linked product (status/visibility shown in step 5).
  useEffect(() => {
    if (!estado.productId) return;
    let cancelado = false;
    dbNavegador()
      .from("store_products")
      .select("id,slug,name,status,store_visible,price,images")
      .eq("id", estado.productId)
      .maybeSingle()
      .then(({ data }) => !cancelado && setProduto((data as Produto) ?? null));
    return () => {
      cancelado = true;
    };
  }, [estado.productId]);

  // Product photo as an image element (for the canvas arts).
  useEffect(() => {
    const url = estado.fotoUrl;
    if (!url) return;
    let cancelado = false;
    carregarImagem(url)
      .then((i) => !cancelado && setImgCarregada({ url, img: i }))
      .catch(() => !cancelado && setImgCarregada({ url, img: null }));
    return () => {
      cancelado = true;
    };
  }, [estado.fotoUrl]);

  const img = estado.fotoUrl && imgCarregada?.url === estado.fotoUrl ? imgCarregada.img : null;
  const carregandoFoto = !!estado.fotoUrl && imgCarregada?.url !== estado.fotoUrl;
  const recorte = useMemo(() => (img && estado.ajustes.removerFundo ? recortarFundo(img, estado.ajustes.tolerancia) : null), [img, estado.ajustes.removerFundo, estado.ajustes.tolerancia]);
  const foto: FotoArte | null = img ? (recorte ? { img: recorte.canvas, recortada: true } : { img, recortada: false }) : null;

  const salvarAgora = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    // First save creates the row; later calls wait for it so there is only one insert.
    if (!ref.current.id) {
      if (!idPromessa.current) {
        idPromessa.current = salvarProjeto(ref.current).then((id) => {
          ref.current = { ...ref.current, id };
          setEstado((e) => ({ ...e, id }));
          router.replace(`/admin/create?p=${id}`, { scroll: false });
          return id;
        });
        idPromessa.current.catch(() => {
          idPromessa.current = null;
        });
      }
      setSalvo("salvando");
      try {
        const id = await idPromessa.current;
        sujo.current = false;
        setSalvo("salvo");
        return id;
      } catch (e) {
        setSalvo("erro");
        setErroSalvar((e as Error).message);
        throw e;
      }
    }
    setSalvo("salvando");
    try {
      sujo.current = false;
      const id = await salvarProjeto(ref.current);
      setSalvo(sujo.current ? "pendente" : "salvo");
      setErroSalvar("");
      return id;
    } catch (e) {
      setSalvo("erro");
      setErroSalvar((e as Error).message);
      throw e;
    }
  }, [router]);

  const garantirId = useCallback(async () => ref.current.id ?? (await salvarAgora()), [salvarAgora]);

  /** Changes state and schedules an auto-save (1.2 s after the last change). */
  const mudar = useCallback(
    (f: (e: EstadoEsteira) => EstadoEsteira) => {
      ref.current = f(ref.current);
      setEstado(ref.current);
      sujo.current = true;
      setSalvo("pendente");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        const e = ref.current;
        // Do not create empty projects just from typing nothing.
        if (!e.id && !e.dados.url && !e.dados.nome.trim() && !e.fotoUrl) {
          setSalvo("salvo");
          return;
        }
        salvarAgora().catch(() => {});
      }, 1200);
    },
    [salvarAgora]
  );

  // Save before leaving the page.
  useEffect(() => {
    const antes = (ev: BeforeUnloadEvent) => {
      if (sujo.current) ev.preventDefault();
    };
    window.addEventListener("beforeunload", antes);
    return () => window.removeEventListener("beforeunload", antes);
  }, []);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      if (sujo.current && (ref.current.id || ref.current.dados.url || ref.current.dados.nome)) salvarProjeto(ref.current).catch(() => {});
    },
    []
  );

  const novoProjeto = async () => {
    if (sujo.current) await salvarAgora().catch(() => {});
    const handle = ref.current.ajustes.handle;
    ref.current = { ...estadoInicial(), ajustes: { ...estadoInicial().ajustes, handle } };
    idPromessa.current = null;
    sujo.current = false;
    setEstado(ref.current);
    setImgCarregada(null);
    setProduto(null);
    setSalvo("salvo");
    setVersao((v) => v + 1);
    router.replace("/admin/create", { scroll: false });
    window.scrollTo({ top: 0 });
  };

  const textos: TextosArte = {
    nome: estado.dados.nome,
    slogan: estado.copy.slogan,
    presente: estado.copy.presente,
    preco: estado.dados.preco,
    precoPromo: estado.dados.precoPromo,
    cores: estado.dados.cores,
    diasProducao: estado.dados.diasProducao,
    larguraMm: estado.dados.larguraMm,
    profundidadeMm: estado.dados.profundidadeMm,
    alturaMm: estado.dados.alturaMm,
    material: estado.dados.material,
    tipoPeca: estado.brief?.tipoPeca ?? "",
    usos: estado.brief ? usosDoBrief(estado.brief) : [],
    destaques: estado.copy.bullets,
    selos: estado.brief?.selos ?? [],
    handle: estado.ajustes.handle,
  };

  if (carregando)
    return (
      <div className="flex items-center gap-2 py-10 text-muted">
        <Loader2 className="h-4 w-4 animate-spin" /> Abrindo o projeto…
      </div>
    );

  const chave = `${estado.id ?? "novo"}-${versao}`;

  return (
    <div className="flex flex-col gap-4 pb-24">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-[12px] text-muted">
          {salvo === "salvando" ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Salvando…
            </>
          ) : salvo === "erro" ? (
            <span className="flex items-center gap-1.5 text-bad">
              <CloudOff className="h-3.5 w-3.5" /> Não salvou: {erroSalvar}
            </span>
          ) : salvo === "pendente" ? (
            "Alterações não salvas…"
          ) : estado.id ? (
            <>
              <Check className="h-3.5 w-3.5 text-good" /> Projeto salvo
            </>
          ) : (
            "O projeto é salvo sozinho assim que você colar um link, um nome ou uma foto."
          )}
        </p>
        <div className="flex gap-2">
          {estado.id && (
            <Button size="sm" variant="outline" onClick={novoProjeto}>
              <FilePlus2 /> Novo projeto
            </Button>
          )}
          {salvo === "erro" && (
            <Button size="sm" variant="outline" onClick={() => salvarAgora().catch(() => {})}>
              Tentar salvar
            </Button>
          )}
        </div>
      </div>
      {erroCarga && <Aviso tom="erro">{erroCarga}</Aviso>}

      <PassoFonte key={`f-${chave}`} dados={estado.dados} aoMudar={(d: DadosFonte) => mudar((e) => ({ ...e, dados: d }))} preco={preco} />
      <PassoFoto
        fotoUrl={estado.fotoUrl}
        foto={foto}
        carregandoFoto={carregandoFoto}
        ajustes={estado.ajustes}
        dados={estado.dados}
        garantirId={garantirId}
        aoMudarFoto={(url) => mudar((e) => ({ ...e, fotoUrl: url }))}
        aoMudarAjustes={(a: AjustesArte) => mudar((e) => ({ ...e, ajustes: a }))}
        aoMudarDados={(d) => mudar((e) => ({ ...e, dados: d }))}
        fundoFalhou={!!img && estado.ajustes.removerFundo && !recorte}
      />
      <PassoArtes
        artes={estado.artes}
        aoMudar={(a) => mudar((e) => ({ ...e, artes: typeof a === "function" ? a(e.artes) : a }))}
        foto={foto}
        fotoUrl={estado.fotoUrl}
        textos={textos}
        slogan={estado.copy.slogan}
        presente={estado.copy.presente}
        handle={estado.ajustes.handle}
        aoMudarTextos={(t) =>
          mudar((e) => ({
            ...e,
            copy: { ...e.copy, ...(t.slogan !== undefined ? { slogan: t.slogan } : {}), ...(t.presente !== undefined ? { presente: t.presente } : {}) },
            ajustes: t.handle !== undefined ? { ...e.ajustes, handle: t.handle } : e.ajustes,
          }))
        }
        garantirId={garantirId}
        ia={ia}
        destaques={estado.copy.bullets}
        tamanho={estado.dados.tamanho}
        nomeArquivo={(estado.dados.nome || "arte").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40) || "arte"}
      />
      <PassoCopy key={`c-${chave}`} copy={estado.copy} aoMudar={(c: CopyProjeto) => mudar((e) => ({ ...e, copy: c }))} dados={estado.dados} foto={img} />
      <PassoAcoes
        dados={estado.dados}
        copy={estado.copy}
        artes={estado.artes as ArteProjeto[]}
        productId={estado.productId}
        produto={produto}
        aoCriarProduto={(id) => mudar((e) => ({ ...e, productId: id }))}
        aoAtualizarProduto={setProduto}
        salvarAgora={salvarAgora}
      />
    </div>
  );
}
