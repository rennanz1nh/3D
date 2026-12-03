import type { Metadata } from "next";
import "./loja.css";
import { BarraAnuncio } from "@/components/loja/BarraAnuncio";
import { Cabecalho, type LinkMenu } from "@/components/loja/Cabecalho";
import { GavetaCarrinho } from "@/components/loja/GavetaCarrinho";
import { PopupBanners } from "@/components/loja/PopupBanners";
import { PorQueNos } from "@/components/loja/PorQueNos";
import { ProvedorLoja } from "@/components/loja/ProvedorLoja";
import { Rodape } from "@/components/loja/Rodape";
import { SecaoNewsletter } from "@/components/loja/SecaoNewsletter";
import { TrilhoProdutos } from "@/components/loja/TrilhoProdutos";
import { configLoja, listarBanners, listarProdutos, notasPorProduto, urlDoSite } from "@/lib/loja/consultas";
import { categoriasDe, colecoesDe, ofertas } from "@/lib/loja/vitrine";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const [config, site] = await Promise.all([configLoja(), urlDoSite()]);
  const nome = config.site_name || "Prophecy Studio";
  const descricao =
    config.tagline && config.tagline.length > 60 ? config.tagline : "Bold 3D printed figures, busts, decor and gifts — printed to order in Florida and shipped across the US.";
  return {
    metadataBase: new URL(site),
    title: { default: `${nome} — 3D printed collectibles & decor`, template: `%s · ${nome}` },
    description: descricao,
    openGraph: { type: "website", siteName: nome, description: descricao, images: ["/marca/logo-completa-512.png"] },
    twitter: { card: "summary" },
  };
}

export default async function LojaLayout({ children }: { children: React.ReactNode }) {
  const [config, popups, produtos, notas, site] = await Promise.all([configLoja(), listarBanners("popup"), listarProdutos(), notasPorProduto(), urlDoSite()]);
  const categorias: LinkMenu[] = categoriasDe(produtos).map((c) => ({ nome: c.nome, href: `/products?category=${c.slug}` }));
  const colecoes: LinkMenu[] = colecoesDe(produtos).map((c) => ({ nome: c.nome, href: `/collections/${c.slug}` }));
  const promocoes = ofertas(produtos).slice(0, 16);

  const organizacao = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: config.site_name || "Prophecy Studio",
    url: site,
    logo: `${site}/marca/logo-quadrado-512.png`,
    ...(config.contact_email ? { email: config.contact_email } : {}),
  };

  return (
    <ProvedorLoja
      dados={{ nome: config.site_name || "Prophecy Studio", email: config.contact_email, flat_shipping: config.flat_shipping, free_shipping_over: config.free_shipping_over }}
    >
      <div className="loja flex min-h-dvh flex-col overflow-x-clip bg-loja-bg font-sans text-loja-ink antialiased">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organizacao) }} />
        <a href="#conteudo" className="sr-only z-[100] rounded-full bg-loja-yellow px-4 py-2 font-bold text-loja-black focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
          Skip to content
        </a>
        <BarraAnuncio textos={config.announcement} />
        <Cabecalho categorias={categorias} colecoes={colecoes} />
        <main id="conteudo" className="flex-1">
          {children}
        </main>
        <TrilhoProdutos sobretitulo="Limited time" titulo="On sale now" produtos={promocoes} notas={notas} verTudo={{ href: "/sale", texto: "Shop the sale" }} />
        <SecaoNewsletter />
        <PorQueNos />
        <Rodape config={config} categorias={categorias} />
        <GavetaCarrinho />
        <PopupBanners banners={popups} />
      </div>
    </ProvedorLoja>
  );
}
