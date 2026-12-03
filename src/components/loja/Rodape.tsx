import Link from "next/link";
import type { ConfigLoja } from "@/lib/loja/tipos";
import { formatUSD } from "@/lib/utils";
import { FormNewsletter } from "./FormNewsletter";
import { Logo } from "./Logo";
import type { LinkMenu } from "./Cabecalho";

function urlSocial(valor: string | null, base: string) {
  if (!valor) return null;
  const v = valor.trim();
  if (/^https?:\/\//i.test(v)) return v;
  return base + v.replace(/^@/, "");
}

export function Rodape({ config, categorias }: { config: ConfigLoja; categorias: LinkMenu[] }) {
  const sociais = [
    { nome: "Instagram", url: urlSocial(config.instagram, "https://instagram.com/"), icone: <IconeInstagram /> },
    { nome: "TikTok", url: urlSocial(config.tiktok, "https://www.tiktok.com/@"), icone: <IconeTikTok /> },
    { nome: "Facebook", url: urlSocial(config.facebook, "https://facebook.com/"), icone: <IconeFacebook /> },
  ].filter((s) => s.url);
  const ano = new Date().getFullYear();

  return (
    <footer className="border-t border-loja-line bg-loja-bg">
      <div className="mx-auto grid max-w-[1600px] grid-cols-1 gap-10 px-4 py-14 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.4fr] lg:px-8">
        <div className="flex flex-col gap-4">
          <Logo />
          <p className="max-w-xs text-sm leading-relaxed text-loja-muted">{config.tagline || "Bold 3D printed collectibles & decor, printed to order in Florida."}</p>
          {sociais.length > 0 && (
            <div className="flex gap-2">
              {sociais.map((s) => (
                <a key={s.nome} href={s.url!} target="_blank" rel="noopener noreferrer" aria-label={s.nome} className="flex h-10 w-10 items-center justify-center rounded-full border border-loja-line text-loja-ink hover:border-loja-yellow hover:bg-loja-yellow hover:text-loja-black">
                  {s.icone}
                </a>
              ))}
            </div>
          )}
          {config.contact_email && (
            <a href={`mailto:${config.contact_email}`} className="text-sm font-semibold text-loja-yellow hover:underline">
              {config.contact_email}
            </a>
          )}
        </div>

        <div>
          <h3 className="mb-4 text-xs font-extrabold uppercase tracking-[0.2em] text-loja-yellow">Shop</h3>
          <ul className="space-y-2 text-sm">
            <li><Link href="/products" className="text-loja-ink/85 hover:text-loja-yellow">All products</Link></li>
            <li><Link href="/products?sort=newest" className="text-loja-ink/85 hover:text-loja-yellow">New drops</Link></li>
            <li><Link href="/collections" className="text-loja-ink/85 hover:text-loja-yellow">Collections</Link></li>
            {categorias.slice(0, 6).map((c) => (
              <li key={c.href}><Link href={c.href} className="text-loja-ink/85 hover:text-loja-yellow">{c.nome}</Link></li>
            ))}
            <li><Link href="/sale" className="font-bold text-loja-sale hover:underline">Sale</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="mb-4 text-xs font-extrabold uppercase tracking-[0.2em] text-loja-yellow">Help</h3>
          <ul className="space-y-2 text-sm">
            <li><Link href="/custom-orders" className="text-loja-ink/85 hover:text-loja-yellow">Custom orders</Link></li>
            <li><Link href="/contact-us" className="text-loja-ink/85 hover:text-loja-yellow">Contact us</Link></li>
            <li><Link href="/shipping-policy" className="text-loja-ink/85 hover:text-loja-yellow">Shipping policy</Link></li>
            <li><Link href="/refund-policy" className="text-loja-ink/85 hover:text-loja-yellow">Refund policy</Link></li>
            <li><Link href="/cart" className="text-loja-ink/85 hover:text-loja-yellow">Your cart</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="mb-2 text-xs font-extrabold uppercase tracking-[0.2em] text-loja-yellow">Newsletter</h3>
          <p className="mb-4 text-sm text-loja-muted">New drops and studio-only deals. One email a week, tops.</p>
          <FormNewsletter origem="footer" />
          <p className="mt-6 text-xs text-loja-muted">
            Standard US shipping {formatUSD(config.flat_shipping)}
            {config.free_shipping_over ? ` · free over ${formatUSD(config.free_shipping_over)}` : ""}.
          </p>
        </div>
      </div>

      <div className="border-t border-loja-line">
        <div className="mx-auto flex max-w-[1600px] flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-loja-muted sm:flex-row lg:px-8">
          <p>© {ano} {config.site_name || "Prophecy Studio"} · Printed in Florida, USA</p>
          <nav className="flex flex-wrap justify-center gap-x-4 gap-y-2" aria-label="Legal">
            <Link href="/terms" className="hover:text-loja-ink">Terms</Link>
            <Link href="/privacy-policy" className="hover:text-loja-ink">Privacy</Link>
            <Link href="/refund-policy" className="hover:text-loja-ink">Refunds</Link>
            <Link href="/shipping-policy" className="hover:text-loja-ink">Shipping</Link>
            <Link href="/accessibility" className="hover:text-loja-ink">Accessibility</Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}

function IconeInstagram() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="2" y="2" width="20" height="20" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}
function IconeTikTok() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.33 6.33 0 00-.79-.05 6.34 6.34 0 00-6.34 6.34 6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.33-6.34V8.79a8.18 8.18 0 004.78 1.54V6.88a4.85 4.85 0 01-1.01-.19z" />
    </svg>
  );
}
function IconeFacebook() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M18 2h-3a5 5 0 00-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 011-1h3z" />
    </svg>
  );
}
