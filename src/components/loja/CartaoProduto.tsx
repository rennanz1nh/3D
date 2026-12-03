import Link from "next/link";
import { Box } from "lucide-react";
import { precoFinal } from "@/lib/loja/tipos";
import { descontoPct, disponivel, emPromocao, type NotaProduto, type ProdutoVitrine } from "@/lib/loja/vitrine";
import { cn, formatUSD } from "@/lib/utils";
import { BotaoAdicionar } from "./BotaoAdicionar";
import { Estrelas } from "./Estrelas";
import { ImagemLoja } from "./ImagemLoja";

export function CartaoProduto({ produto, nota, prioridade, className }: { produto: ProdutoVitrine; nota?: NotaProduto; prioridade?: boolean; className?: string }) {
  const [capa, segunda] = produto.images;
  const promo = emPromocao(produto);
  const preco = precoFinal(produto);
  const href = `/products/${produto.slug}`;
  return (
    <article className={cn("group flex flex-col", className)}>
      <Link href={href} className="relative block aspect-square overflow-hidden rounded-2xl bg-loja-paper" aria-label={produto.name}>
        {capa ? (
          <>
            <ImagemLoja
              src={capa}
              alt={produto.name}
              priority={prioridade}
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
              className={cn("object-cover transition duration-500", segunda ? "group-hover:opacity-0" : "group-hover:scale-105")}
            />
            {segunda && <ImagemLoja src={segunda} alt="" sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw" className="object-cover opacity-0 transition duration-500 group-hover:opacity-100" />}
          </>
        ) : (
          <span className="camadas flex h-full w-full flex-col items-center justify-center gap-2 bg-loja-yellow text-loja-black">
            <Box size={40} strokeWidth={1.8} />
            <span className="text-[10px] font-extrabold uppercase tracking-[0.2em]">Photo soon</span>
          </span>
        )}
        <span className="absolute top-2 left-2 flex flex-col items-start gap-1">
          {promo && <span className="rounded-full bg-loja-sale px-2.5 py-1 text-[10px] font-extrabold uppercase text-white">-{descontoPct(produto)}%</span>}
          {produto.featured && !promo && <span className="rounded-full bg-loja-black px-2.5 py-1 text-[10px] font-extrabold uppercase text-loja-yellow">Hot</span>}
          {produto.made_to_order && <span className="rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-bold uppercase text-loja-black">Made to order</span>}
        </span>
        {!disponivel(produto) && preco > 0 && (
          <span className="absolute inset-x-0 bottom-0 bg-loja-black/80 py-1.5 text-center text-[11px] font-extrabold uppercase tracking-wide text-loja-ink">Sold out</span>
        )}
      </Link>
      <div className="flex flex-1 flex-col pt-3">
        {(produto.category || produto.size_label) && (
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-loja-muted">{[produto.category, produto.size_label].filter(Boolean).join(" · ")}</p>
        )}
        <h3 className="mt-0.5 line-clamp-2 text-sm leading-snug font-bold md:text-[15px]">
          <Link href={href} className="hover:text-loja-yellow">
            {produto.name}
          </Link>
        </h3>
        {nota && nota.total > 0 && (
          <p className="mt-1 flex items-center gap-1.5">
            <Estrelas valor={nota.media} tamanho={12} />
            <span className="text-[11px] text-loja-muted">({nota.total})</span>
          </p>
        )}
        <p className="mt-auto flex items-baseline gap-2 pt-2">
          {preco > 0 ? (
            <>
              <span className={cn("text-base font-extrabold tabular-nums", promo && "text-loja-sale")}>{formatUSD(preco)}</span>
              {promo && <span className="text-xs text-loja-muted line-through tabular-nums">{formatUSD(produto.price ?? 0)}</span>}
            </>
          ) : (
            <span className="text-sm font-bold text-loja-muted">Price soon</span>
          )}
        </p>
        <BotaoAdicionar produto={produto} className="mt-3" />
      </div>
    </article>
  );
}
