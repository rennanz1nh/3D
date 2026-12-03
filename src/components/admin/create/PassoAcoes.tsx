"use client";

import { useState } from "react";
import Link from "next/link";
import { strToU8, zipSync } from "fflate";
import { Camera, Download, ExternalLink, Loader2, PackagePlus, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { dbNavegador } from "@/lib/db/cliente";
import { artesEscolhidas, imagensParaLoja, type ArteProjeto } from "@/lib/create/artes";
import { NOME_SITE, slugify, type DadosFonte } from "@/lib/create/campos";
import { descricaoCompleta, normalizarCopy, type CopyProjeto } from "@/lib/create/copy";
import { avaliarLicenca } from "@/lib/create/licenca";
import { linhaDoProjeto, slugLivre } from "@/lib/create/produto";
import { MAX_CARROSSEL } from "@/lib/social/posts";
import { legendaCompleta } from "@/lib/social/hashtags";
import type { ProdutoLoja } from "@/lib/loja/tipos";
import { Aviso, Passo } from "./bits";
import { baixarBlob, extensao } from "./imagens";

const IconeOcupado = ({ ativo, children }: { ativo: boolean; children: React.ReactNode }) => (ativo ? <Loader2 className="animate-spin" /> : <>{children}</>);

type Produto = Pick<ProdutoLoja, "id" | "slug" | "name" | "status" | "store_visible" | "price" | "images">;

export function PassoAcoes({
  dados,
  copy,
  artes,
  productId,
  produto,
  aoCriarProduto,
  aoAtualizarProduto,
  salvarAgora,
}: {
  dados: DadosFonte;
  copy: CopyProjeto;
  artes: ArteProjeto[];
  productId: string | null;
  produto: Produto | null;
  aoCriarProduto: (id: string) => void;
  aoAtualizarProduto: (p: Produto | null) => void;
  salvarAgora: () => Promise<string>;
}) {
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [erro, setErro] = useState("");
  const [ok, setOk] = useState<React.ReactNode>(null);
  const lic = avaliarLicenca(dados.licenca);
  const imagens = imagensParaLoja(artes);
  const nomeBase = slugify(dados.nome || copy.titulo || "produto") || "produto";

  const rodar = async (qual: string, f: () => Promise<void>) => {
    setErro("");
    setOk(null);
    setOcupado(qual);
    try {
      await f();
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setOcupado(null);
    }
  };

  const confirmarLicenca = () =>
    lic.nivel !== "proibida" || window.confirm(`${lic.titulo}: ${lic.detalhe}\n\nContinuar mesmo assim? (Só faça isso se você comprou a licença comercial do autor.)`);

  const criarOuAtualizar = () =>
    rodar("produto", async () => {
      if (!dados.nome.trim() && !copy.titulo.trim()) throw new Error("Dê um nome ao produto (passo 1).");
      if (!productId && !confirmarLicenca()) return;
      const db = dbNavegador();
      const c = normalizarCopy(copy);
      if (productId) {
        const linha = linhaDoProjeto(dados, c, imagens);
        // Slug, status and visibility are managed on the product page once it exists.
        const { slug: _s, status: _st, store_visible: _v, ...resto } = linha;
        void _s;
        void _st;
        void _v;
        const { data, error } = await db.from("store_products").update({ ...resto, updated_at: new Date().toISOString() }).eq("id", productId).select("id,slug,name,status,store_visible,price,images").single();
        if (error) throw new Error(error.message);
        aoAtualizarProduto(data as Produto);
        setOk("Produto atualizado com as artes e o texto deste projeto.");
        return;
      }
      const base = slugify(dados.nome || c.titulo) || `produto-${Date.now().toString(36)}`;
      const { data: ocupados } = await db.from("store_products").select("slug").like("slug", `${base}%`);
      const slug = slugLivre(base, (ocupados ?? []).map((x: { slug: string }) => x.slug));
      const { data, error } = await db.from("store_products").insert(linhaDoProjeto(dados, c, imagens, slug)).select("id,slug,name,status,store_visible,price,images").single();
      if (error) throw new Error(error.message);
      aoCriarProduto((data as Produto).id);
      aoAtualizarProduto(data as Produto);
      setOk(`Produto “${(data as Produto).name}” criado como rascunho (não aparece na loja ainda).`);
    });

  const enviarParaLoja = () =>
    rodar("loja", async () => {
      if (!productId) throw new Error("Crie o produto primeiro.");
      if (!dados.preco) throw new Error("Defina o preço (passo 1) e clique em “Atualizar produto”.");
      if (!imagens.length) throw new Error("Gere as artes (passo 3) e atualize o produto.");
      if (!confirmarLicenca()) return;
      const { data, error } = await dbNavegador().from("store_products").update({ store_visible: true, status: "active", updated_at: new Date().toISOString() }).eq("id", productId).select("id,slug,name,status,store_visible,price,images").single();
      if (error) throw new Error(error.message);
      aoAtualizarProduto(data as Produto);
      setOk(
        <>
          Publicado na loja.{" "}
          <a className="font-semibold underline" href={`/products/${(data as Produto).slug}`} target="_blank" rel="noreferrer">
            Ver na loja
          </a>
        </>
      );
    });

  const criarPost = (kind: "post" | "story") =>
    rodar(kind, async () => {
      const escolhidas = artesEscolhidas(artes);
      // Feed: the Instagram art first, then the other square arts. Story: the vertical art.
      const midia =
        kind === "story"
          ? escolhidas.filter((a) => a.formato === "story").map((a) => a.url).slice(0, 1)
          : [...escolhidas.filter((a) => a.tipo === "instagram"), ...escolhidas.filter((a) => a.tipo !== "instagram" && a.formato !== "story")].map((a) => a.url).slice(0, MAX_CARROSSEL);
      if (!midia.length) throw new Error(kind === "story" ? "Gere a arte de story (passo 3)." : "Gere as artes (passo 3).");
      await salvarAgora();
      const { data, error } = await dbNavegador()
        .from("social_posts")
        .insert({ product_id: productId, platform: "instagram", kind: kind === "story" ? "story" : midia.length > 1 ? "carousel" : "post", caption: copy.legenda || null, hashtags: copy.hashtags, media: midia, status: "rascunho" })
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      setOk(
        <>
          {kind === "story" ? "Story" : "Post"} criado como rascunho.{" "}
          <Link className="font-semibold underline" href={`/admin/social?post=${(data as { id: string }).id}`}>
            Abrir no Social Media
          </Link>
        </>
      );
    });

  const baixarZip = () =>
    rodar("zip", async () => {
      const lista = artesEscolhidas(artes);
      if (!lista.length) throw new Error("Não há artes para baixar.");
      const arquivos: Record<string, Uint8Array> = {};
      let i = 0;
      for (const a of lista) {
        i++;
        const r = await fetch(a.url);
        if (!r.ok) throw new Error(`Falha ao baixar ${a.titulo}.`);
        arquivos[`${String(i).padStart(2, "0")}-${slugify(a.titulo) || a.tipo}.${extensao(a.url)}`] = new Uint8Array(await r.arrayBuffer());
      }
      const c = normalizarCopy(copy);
      const texto = [
        `TITLE\n${c.titulo}`,
        `DESCRIPTION\n${descricaoCompleta(c)}`,
        `ETSY TAGS (${c.tags.length})\n${c.tags.join(", ")}`,
        `INSTAGRAM\n${legendaCompleta(c.legenda, c.hashtags)}`,
        dados.url ? `SOURCE\n${dados.url} — ${dados.autor || "?"} (${NOME_SITE[dados.site]}) — ${dados.licenca || "licence?"}` : "",
      ]
        .filter(Boolean)
        .join("\n\n");
      arquivos["listing.txt"] = strToU8(texto);
      const zip = zipSync(arquivos, { level: 0 });
      baixarBlob(new Blob([zip as BlobPart], { type: "application/zip" }), `${nomeBase}-artes.zip`);
    });

  return (
    <Passo n={5} id="acoes" titulo="Publicar" descricao="Cria o produto (rascunho) com tudo preenchido, envia para a loja, prepara o post do Instagram e baixa as artes.">
      {lic.nivel === "proibida" && (
        <Aviso tom="erro" className="mb-3">
          <strong>Atenção à licença:</strong> {lic.detalhe}
        </Aviso>
      )}
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <Button type="button" onClick={criarOuAtualizar} disabled={!!ocupado} className="h-auto min-h-10 whitespace-normal py-2">
          <IconeOcupado ativo={ocupado === "produto"}>
            <PackagePlus />
          </IconeOcupado>
          {productId ? "Atualizar produto" : "Criar produto"}
        </Button>
        <Button type="button" variant="outline" onClick={enviarParaLoja} disabled={!!ocupado || !productId || (produto?.store_visible && produto.status === "active")} className="h-auto min-h-10 whitespace-normal py-2">
          <IconeOcupado ativo={ocupado === "loja"}>
            <Store />
          </IconeOcupado>
          {produto?.store_visible && produto.status === "active" ? "Já está na loja" : "Enviar para a loja"}
        </Button>
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={() => criarPost("post")} disabled={!!ocupado || !artes.length} className="h-auto min-h-10 flex-1 whitespace-normal py-2">
            <IconeOcupado ativo={ocupado === "post"}>
              <Camera />
            </IconeOcupado>
            Post no Instagram
          </Button>
          <Button type="button" variant="outline" onClick={() => criarPost("story")} disabled={!!ocupado || !artes.some((a) => a.formato === "story")} className="h-auto min-h-10 whitespace-normal py-2" title="Criar story">
            <IconeOcupado ativo={ocupado === "story"}>Story</IconeOcupado>
          </Button>
        </div>
        <Button type="button" variant="outline" onClick={baixarZip} disabled={!!ocupado || !artes.length} className="h-auto min-h-10 whitespace-normal py-2">
          <IconeOcupado ativo={ocupado === "zip"}>
            <Download />
          </IconeOcupado>
          Baixar artes (zip)
        </Button>
      </div>
      <div className="mt-3 space-y-2">
        {produto && (
          <p className="text-[12.5px] text-muted">
            Produto: <strong className="text-ink">{produto.name}</strong> · {produto.status === "active" && produto.store_visible ? "na loja" : "rascunho"} · {produto.images.length} imagens ·{" "}
            <Link className="inline-flex items-center gap-1 underline" href={`/admin/produtos/${produto.id}`}>
              abrir <ExternalLink className="h-3 w-3" />
            </Link>
          </p>
        )}
        <p className="text-[12px] text-muted">
          {imagens.length} arte(s) vão como imagens do produto (a vertical do story fica só para o Instagram). {productId ? "Mudou algo? Clique em “Atualizar produto”." : ""}
        </p>
        {ok && <Aviso tom="bom">{ok}</Aviso>}
        {erro && <Aviso tom="erro">{erro}</Aviso>}
      </div>
    </Passo>
  );
}
