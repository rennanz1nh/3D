import Link from "next/link";
import { ArrowRight, Calculator, CheckCircle2, Circle, Spool } from "lucide-react";
import { PageHeader, Stat } from "@/components/shell/PageHeader";
import { ProdutoCard } from "@/components/catalogo/bits";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { carregarFilamentos, getCanais, getConfig, getPerfis, carregarProdutos } from "@/lib/catalogo";
import { custoDoProduto, precoSugerido } from "@/lib/calculo";
import { STATUS, STATUS_LABEL } from "@/lib/schema";
import { formatNum, formatUSD } from "@/lib/utils";

const PASSOS = [
  { feito: true, titulo: "Catálogo e calculadora no ar", texto: "Este site: cada produto com arquivos, perfil e custo." },
  { feito: false, titulo: "Montar e calibrar a P2S", texto: "Siga o guia de primeira configuração da Bambu e rode a calibração completa (nivelamento, vibração e fluxo)." },
  { feito: false, titulo: "Atualizar preços", texto: "Valor pago na P2S e em cada rolo, e a tarifa da sua conta de luz (catalogo/)." },
  { feito: false, titulo: "Imprimir os dois protótipos", texto: "Chaveiro e placa QR. Anote tempo e gramas reais no histórico do produto." },
  { feito: false, titulo: "Fotos e primeiro anúncio", texto: "Com o custo real, defina o preço por canal e publique (Etsy é um bom começo)." },
];

export default async function Dashboard() {
  const config = getConfig();
  const produtos = await carregarProdutos();
  const filamentos = await carregarFilamentos();
  const perfis = getPerfis();
  const direta = getCanais().find((c) => c.id === "venda-direta") ?? getCanais()[0];
  const estoqueKg = filamentos.reduce((s, f) => s + (f.estoqueG ?? 0), 0) / 1000;
  const impressoes = produtos.reduce((s, p) => s + p.impressoes.length, 0);
  const porStatus = STATUS.map((s) => ({ s, n: produtos.filter((p) => p.status === s).length })).filter((x) => x.n);

  return (
    <div>
      <PageHeader
        eyebrow="Prophecy Studios"
        title="Painel do estúdio"
        description="Tudo o que a gente imprime fica registrado aqui: arquivo, perfil, cores do AMS, custo e preço por canal. Imprimiu, deu certo? Registra e repete igual."
        actions={
          <>
            <Button asChild variant="outline">
              <Link href="/admin/modelos">Ver produtos</Link>
            </Button>
            <Button asChild>
              <Link href="/admin/calculadora">
                <Calculator /> Calculadora
              </Link>
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Produtos" value={produtos.length} hint={porStatus.map((x) => `${x.n} ${STATUS_LABEL[x.s].toLowerCase()}`).join(" · ") || "nenhum ainda"} />
        <Stat label="Filamento em estoque" value={`${formatNum(estoqueKg)} kg`} hint={`${filamentos.length} rolos cadastrados`} />
        <Stat label="Perfis de impressão" value={perfis.length} hint={`${config.impressora.nome}`} />
        <Stat label="Impressões registradas" value={impressoes} hint={impressoes ? "no histórico dos produtos" : "registre a primeira!"} />
      </div>

      <div className="mt-6 grid gap-5 xl:grid-cols-[1fr_340px]">
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[16px] font-bold">Produtos</h2>
            <Link href="/admin/modelos" className="inline-flex items-center gap-1 text-[13px] font-semibold text-accent hover:underline">
              Todos <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
            {produtos.slice(0, 6).map((p) => {
              const custo = custoDoProduto(p, filamentos, config).total;
              return <ProdutoCard key={p.slug} produto={p} filamentos={filamentos} custo={custo} preco={precoSugerido(custo, direta, config.margemAlvoPct, config.impostoPct)} />;
            })}
          </div>
        </section>

        <aside className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Primeiros passos</CardTitle>
              <CardDescription>Do unboxing à primeira venda.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {PASSOS.map((p) => (
                <div key={p.titulo} className="flex gap-3">
                  {p.feito ? <CheckCircle2 className="mt-0.5 h-[18px] w-[18px] shrink-0 text-good" /> : <Circle className="mt-0.5 h-[18px] w-[18px] shrink-0 text-muted" />}
                  <div>
                    <p className="text-[13px] font-bold leading-snug">{p.titulo}</p>
                    <p className="text-[12px] text-muted">{p.texto}</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Spool className="h-4 w-4 text-accent" /> AMS
              </CardTitle>
              <CardDescription>Filamentos cadastrados e preço por kg.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              {filamentos.map((f) => (
                <div key={f.id} className="flex items-center gap-2.5 text-[13px]">
                  <span className="h-4 w-4 shrink-0 rounded-full border border-[rgba(128,128,128,.5)]" style={{ background: f.hex }} />
                  <span className="min-w-0 flex-1 truncate">
                    {f.material} {f.cor} <span className="text-muted">· {f.marca}</span>
                  </span>
                  <span className="v2-mono text-[12px] text-muted">{formatUSD(f.precoKg)}/kg</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
