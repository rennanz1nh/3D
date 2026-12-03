import Link from "next/link";

export default function ProdutoNaoEncontrado() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-24 text-center">
      <p className="text-xs font-extrabold uppercase tracking-[0.3em] text-loja-yellow">404 · Not on the plate</p>
      <h1 className="titulo-loja mt-3 text-5xl md:text-7xl">This piece isn&apos;t here</h1>
      <p className="mt-4 text-sm text-loja-muted">It may have sold out or moved. Browse the shop — or ask us to print it for you.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/products" className="rounded-full bg-loja-yellow px-6 py-3 text-sm font-extrabold uppercase text-loja-black">
          Shop all
        </Link>
        <Link href="/custom-orders" className="rounded-full border-2 border-loja-ink px-6 py-3 text-sm font-extrabold uppercase">
          Custom order
        </Link>
      </div>
    </div>
  );
}
