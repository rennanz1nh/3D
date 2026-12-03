"use client";
/* eslint-disable @next/next/no-img-element */

import { useMemo, useState } from "react";
import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { CRIAR_ANUNCIO, LIMITES, pacoteAnuncio, type ProdutoAnuncio } from "@/lib/canais/anuncio";
import type { CanalVenda } from "@/lib/canais/tipos";
import { formatUSD } from "@/lib/utils";
import { Copiar } from "./Copiar";
import { VinculoAnuncio } from "./VinculoAnuncio";

/** Site → canal: pick a store product and get each field ready to paste in the channel's listing form. */
export function PublicarProduto({ canal, nomeCanal, produtos, acrescimoPct }: { canal: CanalVenda; nomeCanal: string; produtos: ProdutoAnuncio[]; acrescimoPct: number }) {
  const [id, setId] = useState(produtos.find((p) => !p.channel_ids?.[canal])?.id ?? produtos[0]?.id ?? "");
  const produto = produtos.find((p) => p.id === id);
  const pacote = useMemo(() => (produto ? pacoteAnuncio(canal, produto, acrescimoPct) : null), [produto, canal, acrescimoPct]);
  const lim = LIMITES[canal];

  if (!produtos.length) return <p className="rounded-xl border border-line bg-surface px-4 py-8 text-center text-[13px] text-muted">Nenhum produto na loja ainda. Cadastre em Produtos.</p>;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-4 rounded-xl border border-line bg-surface p-4">
        <div>
          <Label htmlFor="produto">Produto da loja</Label>
          <select
            id="produto"
            value={id}
            onChange={(e) => setId(e.target.value)}
            className="mt-1 flex h-9 w-full rounded-md border border-line bg-surface px-2.5 text-[13.5px] text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flag"
          >
            {produtos.map((p) => (
              <option key={p.id} value={p.id}>
                {p.channel_ids?.[canal] ? "✓ " : ""}
                {p.name}
              </option>
            ))}
          </select>
        </div>
        {pacote && (
          <>
            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <Label>Título</Label>
                <span className="text-[11px] text-muted">
                  {pacote.titulo.length}/{lim.titulo}
                  {pacote.tituloCortado && <Badge variant="warn" className="ml-1.5">cortado</Badge>}
                </span>
              </div>
              <Copiar valor={pacote.titulo} multilinha />
            </div>
            {pacote.bullets.length > 0 && (
              <div>
                <Label>Bullet points ({pacote.bullets.length}/{lim.bullets})</Label>
                <div className="mt-1 space-y-1.5">
                  {pacote.bullets.map((b, i) => (
                    <Copiar key={i} valor={b} multilinha />
                  ))}
                </div>
              </div>
            )}
            <div>
              <Label>Descrição</Label>
              <Copiar valor={pacote.descricao} multilinha className="mt-1 max-h-72 overflow-auto" />
            </div>
            {lim.tags > 0 && (
              <div>
                <Label>Tags ({pacote.tags.length}/{lim.tags}, até {lim.tamanhoTag} letras)</Label>
                <Copiar valor={pacote.tags.join(", ") || "—"} className="mt-1" multilinha />
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>Preço {acrescimoPct ? `(+${acrescimoPct}% do canal)` : ""}</Label>
                <Copiar valor={pacote.preco.toFixed(2)} className="mt-1" />
                <p className="mt-0.5 text-[11.5px] text-muted">{formatUSD(pacote.preco)}</p>
              </div>
              <div>
                <Label>SKU</Label>
                <Copiar valor={pacote.sku} className="mt-1" />
              </div>
            </div>
          </>
        )}
      </div>

      {pacote && produto && (
        <div className="space-y-4">
          <div className="rounded-xl border border-line bg-surface p-4">
            <h3 className="text-[14px] font-bold">1. Criar o anúncio</h3>
            <p className="mt-1 text-[12.5px] text-muted">Abra o formulário do {nomeCanal}, cole os campos e envie as fotos abaixo.</p>
            <Button asChild size="sm" className="mt-3">
              <a href={CRIAR_ANUNCIO[canal]} target="_blank" rel="noopener noreferrer">
                Novo anúncio no {nomeCanal} <ExternalLink />
              </a>
            </Button>
            {pacote.imagens.length > 0 && (
              <div className="mt-3 grid grid-cols-4 gap-1.5">
                {pacote.imagens.slice(0, 8).map((src) => (
                  <a key={src} href={src} target="_blank" rel="noopener noreferrer" download>
                    <img src={src} alt="" className="aspect-square w-full rounded-md border border-line object-cover" />
                  </a>
                ))}
              </div>
            )}
          </div>
          <div className="rounded-xl border border-line bg-surface p-4">
            <h3 className="text-[14px] font-bold">2. Vincular o anúncio</h3>
            <p className="mb-2 mt-1 text-[12.5px] text-muted">Depois de publicado, cole o ID do anúncio para ligar as vendas a este produto.</p>
            <VinculoAnuncio key={produto.id} produtoId={produto.id} canal={canal} valor={pacote.anuncioId} />
          </div>
        </div>
      )}
    </div>
  );
}
