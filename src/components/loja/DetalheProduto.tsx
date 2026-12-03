"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Box, Check, ChevronDown, Clock, Minus, Package, Play, Plus, Rotate3d, ShieldCheck, Truck } from "lucide-react";
import { adicionarAoCarrinho } from "@/lib/loja/carrinho-local";
import { QTD_MAXIMA } from "@/lib/loja/carrinho";
import { medidasPolegadas, medidasTexto, precoFinal } from "@/lib/loja/tipos";
import { descontoPct, disponivel, emPromocao, opcoesValidas, paragrafos, pesoTexto, textoProducao, type NotaProduto, type ProdutoVitrine } from "@/lib/loja/vitrine";
import { cn, formatDuracao, formatUSD } from "@/lib/utils";
import { Estrelas } from "./Estrelas";
import { ImagemLoja } from "./ImagemLoja";
import { useLoja } from "./ProvedorLoja";

const Visualizador3DLoja = dynamic(() => import("./Visualizador3DLoja").then((m) => m.Visualizador3DLoja), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse rounded-3xl bg-loja-card" />,
});

type Midia = { tipo: "foto"; url: string } | { tipo: "video"; url: string } | { tipo: "3d"; url: string };

export function DetalheProduto({ produto, nota }: { produto: ProdutoVitrine; nota: NotaProduto | null }) {
  const router = useRouter();
  const loja = useLoja();
  const grupos = opcoesValidas(produto);
  const [escolhas, setEscolhas] = useState<Record<string, string>>(() => Object.fromEntries(grupos.map((g) => [g.name, g.values[0]])));
  const [qtd, setQtd] = useState(1);
  const [adicionado, setAdicionado] = useState(false);

  const midias: Midia[] = [
    ...produto.images.map((url) => ({ tipo: "foto" as const, url })),
    ...(produto.model_url ? [{ tipo: "3d" as const, url: produto.model_url }] : []),
    ...(produto.video_url ? [{ tipo: "video" as const, url: produto.video_url }] : []),
  ];
  const [atual, setAtual] = useState(0);
  const midia = midias[atual];

  const preco = precoFinal(produto);
  const promo = emPromocao(produto);
  const podeComprar = disponivel(produto);
  const maxQtd = produto.made_to_order ? QTD_MAXIMA : Math.min(QTD_MAXIMA, Math.max(1, produto.stock));
  const producao = textoProducao(produto);
  const mm = medidasTexto(produto);
  const pol = medidasPolegadas(produto);
  const peso = pesoTexto(produto.weight_g);
  const corEscolhida = Object.entries(escolhas).find(([k]) => /^colou?rs?$/i.test(k))?.[1] ?? produto.colors[0];

  const ficha: [string, string][] = [
    ...(produto.size_label ? [["Size", produto.size_label] as [string, string]] : []),
    ...(mm ? [["Dimensions (W × D × H)", `${mm}  ·  ${pol}`] as [string, string]] : []),
    ...(peso ? [["Weight", peso] as [string, string]] : []),
    ...(produto.material ? [["Material", produto.material] as [string, string]] : []),
    ...(produto.finish ? [["Finish", produto.finish] as [string, string]] : []),
    ...(produto.colors.length ? [["Colors", produto.colors.join(", ")] as [string, string]] : []),
    ...(produto.print_time_min ? [["Print time", `about ${formatDuracao(produto.print_time_min)} on the printer`] as [string, string]] : []),
    ...(produto.sku ? [["SKU", produto.sku] as [string, string]] : []),
  ];
  const descricao = paragrafos(produto.description);

  function adicionar(irParaCheckout = false) {
    adicionarAoCarrinho(
      {
        id: produto.id,
        slug: produto.slug,
        name: produto.name,
        price: preco,
        image: produto.images[0] ?? null,
        options: escolhas,
        madeToOrder: produto.made_to_order,
        productionDays: produto.production_days,
      },
      qtd,
      !irParaCheckout,
    );
    if (irParaCheckout) {
      router.push("/checkout");
      return;
    }
    setAdicionado(true);
    setTimeout(() => setAdicionado(false), 1800);
  }

  return (
    <div className="mx-auto grid max-w-[1600px] gap-8 px-4 py-6 md:py-10 lg:grid-cols-[1.15fr_1fr] lg:gap-14 lg:px-8">
      {/* Gallery */}
      <div className="lg:sticky lg:top-24 lg:self-start">
        <div className="relative aspect-square overflow-hidden rounded-3xl bg-loja-paper">
          {!midia ? (
            <div className="camadas flex h-full w-full flex-col items-center justify-center gap-3 bg-loja-yellow text-loja-black">
              <Box size={64} strokeWidth={1.6} />
              <span className="text-xs font-extrabold uppercase tracking-[0.25em]">Photos coming soon</span>
            </div>
          ) : midia.tipo === "foto" ? (
            <ImagemLoja src={midia.url} alt={produto.name} priority={atual === 0} sizes="(max-width: 1024px) 100vw, 55vw" className="object-cover" />
          ) : midia.tipo === "video" ? (
            <video key={midia.url} src={midia.url} className="h-full w-full bg-black object-contain" controls autoPlay muted loop playsInline />
          ) : (
            <Visualizador3DLoja url={midia.url} cor={corEscolhida} nome={produto.name} />
          )}
          {promo && midia?.tipo !== "3d" && <span className="absolute top-4 left-4 rounded-full bg-loja-sale px-3 py-1.5 text-xs font-extrabold uppercase text-white">Save {descontoPct(produto)}%</span>}
          {produto.model_url && midia?.tipo !== "3d" && (
            <button
              type="button"
              onClick={() => setAtual(midias.findIndex((m) => m.tipo === "3d"))}
              className="absolute right-4 bottom-4 inline-flex items-center gap-2 rounded-full bg-loja-black px-4 py-2.5 text-xs font-extrabold uppercase text-loja-yellow shadow-lg hover:bg-black"
            >
              <Rotate3d size={16} /> View in 3D
            </button>
          )}
        </div>
        {midias.length > 1 && (
          <div className="sem-barra mt-3 flex gap-2 overflow-x-auto pb-1">
            {midias.map((m, i) => (
              <button
                key={m.tipo + m.url}
                type="button"
                onClick={() => setAtual(i)}
                aria-label={m.tipo === "foto" ? `Show photo ${i + 1}` : m.tipo === "3d" ? "Show 3D preview" : "Play video"}
                aria-current={i === atual}
                className={cn("relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border-2 bg-loja-paper", i === atual ? "border-loja-yellow" : "border-transparent opacity-70 hover:opacity-100")}
              >
                {m.tipo === "foto" ? (
                  <ImagemLoja src={m.url} alt="" sizes="80px" className="object-cover" />
                ) : (
                  <span className="flex h-full w-full flex-col items-center justify-center gap-1 bg-loja-card text-loja-yellow">
                    {m.tipo === "3d" ? <Rotate3d size={22} /> : <Play size={22} />}
                    <span className="text-[9px] font-extrabold uppercase">{m.tipo === "3d" ? "3D" : "Video"}</span>
                  </span>
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Info */}
      <div>
        {produto.category && <p className="text-xs font-extrabold uppercase tracking-[0.25em] text-loja-yellow">{produto.category}</p>}
        <h1 className="titulo-loja mt-2 text-4xl break-words md:text-6xl">{produto.name}</h1>
        {produto.subtitle && <p className="mt-3 text-base text-loja-muted md:text-lg">{produto.subtitle}</p>}
        {nota && (
          <a href="#reviews" className="mt-3 inline-flex items-center gap-2 text-sm text-loja-muted hover:text-loja-ink">
            <Estrelas valor={nota.media} tamanho={16} />
            {nota.media.toFixed(1)} · {nota.total} review{nota.total === 1 ? "" : "s"}
          </a>
        )}

        <div className="mt-5 flex flex-wrap items-baseline gap-3">
          {preco > 0 ? (
            <>
              <span className={cn("text-4xl font-extrabold tabular-nums", promo && "text-loja-sale")}>{formatUSD(preco)}</span>
              {promo && <span className="text-lg text-loja-muted line-through tabular-nums">{formatUSD(produto.price ?? 0)}</span>}
            </>
          ) : (
            <span className="text-2xl font-extrabold text-loja-muted">Price coming soon</span>
          )}
          {produto.size_label && <span className="rounded-full border border-loja-line px-3 py-1 text-xs font-bold uppercase">{produto.size_label}</span>}
        </div>
        <p className="mt-1 text-xs text-loja-muted">Sales tax, if any, is calculated at checkout.</p>

        {produto.highlights.length > 0 && (
          <ul className="mt-6 space-y-2">
            {produto.highlights.map((h) => (
              <li key={h} className="flex gap-2.5 text-sm leading-relaxed">
                <Check size={17} strokeWidth={3} className="mt-0.5 shrink-0 text-loja-yellow" />
                {h}
              </li>
            ))}
          </ul>
        )}

        {grupos.map((g) => (
          <fieldset key={g.name} className="mt-6">
            <legend className="mb-2 text-xs font-extrabold uppercase tracking-[0.18em]">
              {g.name}: <span className="text-loja-yellow">{escolhas[g.name]}</span>
            </legend>
            <div className="flex flex-wrap gap-2">
              {g.values.map((v) => {
                const ativo = escolhas[g.name] === v;
                return (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setEscolhas((e) => ({ ...e, [g.name]: v }))}
                    aria-pressed={ativo}
                    className={cn(
                      "rounded-full border-2 px-4 py-2 text-sm font-bold transition-colors",
                      ativo ? "border-loja-yellow bg-loja-yellow text-loja-black" : "border-loja-line hover:border-loja-ink",
                    )}
                  >
                    {v}
                  </button>
                );
              })}
            </div>
          </fieldset>
        ))}

        <div className="mt-7 flex items-stretch gap-3">
          <div className="inline-flex items-center rounded-full border-2 border-loja-line">
            <button type="button" onClick={() => setQtd((q) => Math.max(1, q - 1))} disabled={qtd <= 1} className="flex h-12 w-11 items-center justify-center rounded-full disabled:opacity-30" aria-label="Decrease quantity">
              <Minus size={16} />
            </button>
            <span className="w-8 text-center text-base font-extrabold tabular-nums" aria-live="polite">
              {qtd}
            </span>
            <button type="button" onClick={() => setQtd((q) => Math.min(maxQtd, q + 1))} disabled={qtd >= maxQtd} className="flex h-12 w-11 items-center justify-center rounded-full disabled:opacity-30" aria-label="Increase quantity">
              <Plus size={16} />
            </button>
          </div>
          {podeComprar ? (
            <button type="button" onClick={() => adicionar()} className="flex flex-1 items-center justify-center gap-2 rounded-full bg-loja-yellow px-6 text-sm font-extrabold uppercase tracking-wide text-loja-black hover:bg-loja-yellow-2">
              {adicionado ? <Check size={18} strokeWidth={3} /> : <Plus size={18} strokeWidth={3} />}
              {adicionado ? "Added to cart" : "Add to cart"}
            </button>
          ) : (
            <Link href="/custom-orders" className="flex flex-1 items-center justify-center rounded-full border-2 border-loja-ink px-6 text-sm font-extrabold uppercase">
              {preco > 0 ? "Sold out — request a print" : "Ask about this piece"}
            </Link>
          )}
        </div>
        {podeComprar && (
          <button type="button" onClick={() => adicionar(true)} className="mt-3 w-full rounded-full border-2 border-loja-ink py-3.5 text-sm font-extrabold uppercase tracking-wide hover:bg-loja-ink hover:text-loja-black">
            Buy it now
          </button>
        )}

        <div className="mt-6 grid gap-px overflow-hidden rounded-2xl border border-loja-line bg-loja-line sm:grid-cols-2">
          <div className="flex gap-3 bg-loja-card p-4">
            <Clock size={20} className="shrink-0 text-loja-yellow" />
            <div>
              <p className="text-sm font-extrabold">{producao.titulo}</p>
              <p className="text-xs leading-relaxed text-loja-muted">{producao.detalhe}</p>
            </div>
          </div>
          <div className="flex gap-3 bg-loja-card p-4">
            <Truck size={20} className="shrink-0 text-loja-yellow" />
            <div>
              <p className="text-sm font-extrabold">US shipping {formatUSD(loja.flat_shipping ?? 0)}</p>
              <p className="text-xs leading-relaxed text-loja-muted">
                {loja.free_shipping_over ? `Free on orders over ${formatUSD(loja.free_shipping_over)}. ` : ""}Tracked, 50 states.
              </p>
            </div>
          </div>
          <div className="flex gap-3 bg-loja-card p-4">
            <ShieldCheck size={20} className="shrink-0 text-loja-yellow" />
            <div>
              <p className="text-sm font-extrabold">Arrives safe or we reprint</p>
              <p className="text-xs leading-relaxed text-loja-muted">Damaged in transit? Free replacement.</p>
            </div>
          </div>
          <div className="flex gap-3 bg-loja-card p-4">
            <Package size={20} className="shrink-0 text-loja-yellow" />
            <div>
              <p className="text-sm font-extrabold">Printed in Florida</p>
              <p className="text-xs leading-relaxed text-loja-muted">On our Bambu Lab P2S, checked by hand.</p>
            </div>
          </div>
        </div>

        {descricao.length > 0 && (
          <Secao titulo="Description" aberta>
            <div className="texto-longo text-sm leading-relaxed text-loja-ink/85">
              {descricao.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          </Secao>
        )}
        {ficha.length > 0 && (
          <Secao titulo="Details & size" aberta={descricao.length === 0}>
            <dl className="divide-y divide-loja-line text-sm">
              {ficha.map(([k, v]) => (
                <div key={k} className="grid grid-cols-[minmax(0,40%)_1fr] gap-3 py-2.5">
                  <dt className="font-semibold text-loja-muted">{k}</dt>
                  <dd className="font-semibold break-words">{v}</dd>
                </div>
              ))}
            </dl>
          </Secao>
        )}
        <Secao titulo="Shipping & returns">
          <div className="texto-longo text-sm leading-relaxed text-loja-ink/85">
            <p>{producao.detalhe} US orders ship with tracking; most arrive 2–5 business days after they leave the studio.</p>
            <p>
              Because pieces are made to order, we can&apos;t take returns for change of mind on custom or personalized items — but if anything arrives broken or misprinted, we replace it free.{" "}
              <Link href="/refund-policy" className="font-bold text-loja-yellow hover:underline">
                Refund policy
              </Link>{" "}
              ·{" "}
              <Link href="/shipping-policy" className="font-bold text-loja-yellow hover:underline">
                Shipping policy
              </Link>
            </p>
          </div>
        </Secao>
      </div>
    </div>
  );
}

function Secao({ titulo, aberta, children }: { titulo: string; aberta?: boolean; children: React.ReactNode }) {
  return (
    <details open={aberta} className="group mt-4 border-b border-loja-line pb-4 first-of-type:mt-8">
      <summary className="flex cursor-pointer list-none items-center justify-between py-2 text-sm font-extrabold uppercase tracking-[0.15em] [&::-webkit-details-marker]:hidden">
        {titulo}
        <ChevronDown size={18} className="text-loja-yellow transition-transform group-open:rotate-180" />
      </summary>
      <div className="pt-2">{children}</div>
    </details>
  );
}
