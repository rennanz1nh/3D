"use client";

import { useCallback, useEffect, useState } from "react";
import type { PostSocial } from "@/lib/loja/tipos";
import type { GrupoHashtag } from "@/lib/social/hashtags";
import { carregarGrupos, carregarPosts, carregarProdutosResumo, type ProdutoResumo } from "./dados";

/** Posts, products and hashtag groups shared by the Posts and Calendar tabs. */
export function useSocial() {
  const [posts, setPosts] = useState<PostSocial[] | null>(null);
  const [produtos, setProdutos] = useState<ProdutoResumo[]>([]);
  const [grupos, setGrupos] = useState<GrupoHashtag[]>([]);
  const [erro, setErro] = useState("");

  const recarregar = useCallback(async () => {
    try {
      const [p, pr, g] = await Promise.all([carregarPosts(), carregarProdutosResumo().catch(() => []), carregarGrupos().catch(() => [])]);
      setPosts(p);
      setProdutos(pr);
      setGrupos(g);
      setErro("");
    } catch (e) {
      setErro((e as Error).message);
      setPosts((x) => x ?? []);
    }
  }, []);

  useEffect(() => {
    let vivo = true;
    Promise.all([carregarPosts(), carregarProdutosResumo().catch(() => []), carregarGrupos().catch(() => [])])
      .then(([p, pr, g]) => {
        if (!vivo) return;
        setPosts(p);
        setProdutos(pr);
        setGrupos(g);
      })
      .catch((e) => {
        if (!vivo) return;
        setErro((e as Error).message);
        setPosts([]);
      });
    return () => {
      vivo = false;
    };
  }, []);

  const salvo = useCallback((p: PostSocial) => setPosts((l) => [p, ...(l ?? []).filter((x) => x.id !== p.id)]), []);
  const apagado = useCallback((id: string) => setPosts((l) => (l ?? []).filter((x) => x.id !== id)), []);

  return { posts, produtos, grupos, erro, recarregar, salvo, apagado };
}
