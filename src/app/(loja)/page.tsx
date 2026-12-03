import { BannerMeio } from "@/components/loja/BannerMeio";
import { FaixaGigante } from "@/components/loja/BarraAnuncio";
import { BlocosColecoes } from "@/components/loja/BlocosColecoes";
import { ComoEFeito } from "@/components/loja/ComoEFeito";
import { Hero } from "@/components/loja/Hero";
import { NavegadorProdutos } from "@/components/loja/NavegadorProdutos";
import { TrilhoProdutos } from "@/components/loja/TrilhoProdutos";
import { VazioLoja } from "@/components/loja/VazioLoja";
import { configLoja, listarBanners, listarProdutos, notasPorProduto } from "@/lib/loja/consultas";
import { categoriasDe, colecoesDe, ordenarProdutos } from "@/lib/loja/vitrine";

export const revalidate = 60;

export default async function InicioLoja() {
  const [config, herois, meios, produtos, notas] = await Promise.all([configLoja(), listarBanners("hero"), listarBanners("mid"), listarProdutos(), notasPorProduto()]);
  const categorias = categoriasDe(produtos);
  const colecoes = colecoesDe(produtos);
  const destaques = ordenarProdutos(produtos.filter((p) => p.featured), "newest").slice(0, 16);
  const novidades = ordenarProdutos(produtos, "newest").slice(0, 12);

  return (
    <>
      <Hero banners={herois} tagline={config.tagline} />
      <div className="py-6 md:py-8">
        <FaixaGigante palavras={["Figures", "Busts", "Decor", "Gifts", "Nativity", "Keychains"]} />
      </div>

      <section className="mx-auto max-w-[1600px] px-4 py-10 md:py-14 lg:px-8" aria-labelledby="loja-titulo">
        <div className="mb-6">
          <p className="text-xs font-extrabold uppercase tracking-[0.3em] text-loja-yellow">The shop</p>
          <h2 id="loja-titulo" className="titulo-loja mt-2 text-4xl md:text-6xl">
            Fresh off the plate
          </h2>
        </div>
        {produtos.length === 0 ? (
          <VazioLoja origem="home-empty" />
        ) : (
          <NavegadorProdutos produtos={produtos} notas={notas} categorias={categorias} meio={<BannerMeio banner={meios[0]} />} semBusca />
        )}
      </section>

      <BlocosColecoes colecoes={colecoes} categorias={categorias} />

      {destaques.length > 0 ? (
        <TrilhoProdutos sobretitulo="Staff picks" titulo="Featured prints" produtos={destaques} notas={notas} verTudo={{ href: "/products", texto: "Shop all" }} />
      ) : (
        <TrilhoProdutos sobretitulo="Just dropped" titulo="New arrivals" produtos={novidades} notas={notas} verTudo={{ href: "/products?sort=newest", texto: "See what's new" }} />
      )}

      <ComoEFeito />

      <div className="py-10">
        <FaixaGigante invertida palavras={["Made to order", "Printed in Florida", "Custom colors", "Ships US-wide"]} />
      </div>
    </>
  );
}
