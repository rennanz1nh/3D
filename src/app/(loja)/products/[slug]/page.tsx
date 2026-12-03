import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avaliacoes } from "@/components/loja/Avaliacoes";
import { DetalheProduto } from "@/components/loja/DetalheProduto";
import { TrilhoProdutos } from "@/components/loja/TrilhoProdutos";
import { avaliacoesDe, configLoja, listarProdutos, notasPorProduto, produtoPorSlug, resumoNotas, urlDoSite } from "@/lib/loja/consultas";
import { precoFinal } from "@/lib/loja/tipos";
import { disponivel, relacionados, slugify, type ProdutoVitrine } from "@/lib/loja/vitrine";

export const revalidate = 60;

// Product pages render on first visit and are then cached (ISR, 60 s).
export async function generateStaticParams() {
  return [];
}

type Params = { params: Promise<{ slug: string }> };

const cortar = (t: string, n: number) => (t.length <= n ? t : `${t.slice(0, n - 1).trimEnd()}…`);

function descricaoSeo(p: ProdutoVitrine) {
  return cortar(
    p.seo_description || p.subtitle || p.description?.replace(/\s+/g, " ") || `${p.name} — 3D printed to order in Florida by Prophecy Studio. Ships across the US.`,
    160,
  );
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const p = await produtoPorSlug(slug);
  if (!p) return { title: "Product not found", robots: { index: false } };
  const titulo = cortar(p.seo_title || p.name, 60);
  const descricao = descricaoSeo(p);
  return {
    title: titulo,
    description: descricao,
    alternates: { canonical: `/products/${p.slug}` },
    openGraph: { title: titulo, description: descricao, url: `/products/${p.slug}`, type: "website", images: p.images.slice(0, 4) },
    twitter: { card: p.images.length ? "summary_large_image" : "summary", title: titulo, description: descricao, images: p.images.slice(0, 1) },
  };
}

export default async function ProdutoPagina({ params }: Params) {
  const { slug } = await params;
  const produto = await produtoPorSlug(slug);
  if (!produto) notFound();

  const [avaliacoes, todos, notas, site, config] = await Promise.all([avaliacoesDe(produto.id), listarProdutos(), notasPorProduto(), urlDoSite(), configLoja()]);
  const nota = resumoNotas(avaliacoes);
  const parecidos = relacionados(produto, todos, 10);
  const url = `${site}/products/${produto.slug}`;
  const preco = precoFinal(produto);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: produto.name,
    description: descricaoSeo(produto),
    ...(produto.images.length ? { image: produto.images } : {}),
    sku: produto.sku || produto.id,
    brand: { "@type": "Brand", name: config.site_name || "Prophecy Studio" },
    ...(produto.category ? { category: produto.category } : {}),
    ...(produto.material ? { material: produto.material } : {}),
    ...(produto.colors.length ? { color: produto.colors.join(", ") } : {}),
    ...(produto.weight_g ? { weight: { "@type": "QuantitativeValue", value: produto.weight_g, unitCode: "GRM" } } : {}),
    ...(produto.width_mm ? { width: { "@type": "QuantitativeValue", value: produto.width_mm, unitCode: "MMT" } } : {}),
    ...(produto.depth_mm ? { depth: { "@type": "QuantitativeValue", value: produto.depth_mm, unitCode: "MMT" } } : {}),
    ...(produto.height_mm ? { height: { "@type": "QuantitativeValue", value: produto.height_mm, unitCode: "MMT" } } : {}),
    ...(nota
      ? {
          aggregateRating: { "@type": "AggregateRating", ratingValue: nota.media.toFixed(1), reviewCount: nota.total, bestRating: "5", worstRating: "1" },
          review: avaliacoes.slice(0, 5).map((a) => ({
            "@type": "Review",
            author: { "@type": "Person", name: a.author_name },
            datePublished: a.created_at.slice(0, 10),
            ...(a.title ? { name: a.title } : {}),
            ...(a.body ? { reviewBody: a.body } : {}),
            reviewRating: { "@type": "Rating", ratingValue: a.rating, bestRating: "5", worstRating: "1" },
          })),
        }
      : {}),
    ...(preco > 0
      ? {
          offers: {
            "@type": "Offer",
            url,
            priceCurrency: "USD",
            price: preco.toFixed(2),
            availability: disponivel(produto) ? (produto.made_to_order ? "https://schema.org/PreOrder" : "https://schema.org/InStock") : "https://schema.org/OutOfStock",
            itemCondition: "https://schema.org/NewCondition",
            shippingDetails: {
              "@type": "OfferShippingDetails",
              shippingDestination: { "@type": "DefinedRegion", addressCountry: "US" },
              shippingRate: { "@type": "MonetaryAmount", value: (config.free_shipping_over && preco >= config.free_shipping_over ? 0 : config.flat_shipping).toFixed(2), currency: "USD" },
            },
          },
        }
      : {}),
  };
  const trilha = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: site },
      { "@type": "ListItem", position: 2, name: "Shop", item: `${site}/products` },
      ...(produto.category ? [{ "@type": "ListItem", position: 3, name: produto.category, item: `${site}/products?category=${slugify(produto.category)}` }] : []),
      { "@type": "ListItem", position: produto.category ? 4 : 3, name: produto.name, item: url },
    ],
  };
  // "</script>" inside a product text must not close the JSON-LD tag.
  const seguro = (o: unknown) => JSON.stringify(o).replace(/</g, "\\u003c");

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: seguro(jsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: seguro(trilha) }} />
      <nav aria-label="Breadcrumb" className="mx-auto max-w-[1600px] px-4 pt-5 text-xs font-semibold text-loja-muted lg:px-8">
        <Link href="/" className="hover:text-loja-ink">
          Home
        </Link>{" "}
        /{" "}
        <Link href="/products" className="hover:text-loja-ink">
          Shop
        </Link>
        {produto.category && (
          <>
            {" "}
            /{" "}
            <Link href={`/products?category=${slugify(produto.category)}`} className="hover:text-loja-ink">
              {produto.category}
            </Link>
          </>
        )}
      </nav>
      <DetalheProduto produto={produto} nota={nota} />
      <Avaliacoes productId={produto.id} avaliacoes={avaliacoes} nota={nota} />
      <TrilhoProdutos sobretitulo="Keep looking" titulo="You may also like" produtos={parecidos} notas={notas} verTudo={{ href: "/products", texto: "Shop all" }} />
    </>
  );
}
