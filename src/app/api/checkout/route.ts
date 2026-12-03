/* POST /api/checkout — builds a Stripe Checkout Session from the cart.
   Only product ids, quantities and options come from the browser: prices, names and stock are
   re-read from the database (anon client, RLS = published products only). */
import { after, NextResponse, type NextRequest } from "next/server";
import type Stripe from "stripe";
import { dbPublico, dbServico } from "@/lib/db/servidor";
import { centavos, localDoVisitante, metadadosEmPartes, montarCheckout, pedidoCheckoutSchema, type ProdutoCheckout } from "@/lib/loja/checkout";
import { configLoja } from "@/lib/loja/consultas";
import { stripeServidor } from "@/lib/loja/stripe";
import { textoOpcoes } from "@/lib/loja/carrinho";
import { formatUSD } from "@/lib/utils";

export const runtime = "nodejs";

const erro = (status: number, mensagem: string, extra: Record<string, unknown> = {}) => NextResponse.json({ error: mensagem, ...extra }, { status });

function origem(req: NextRequest) {
  const cabecalho = req.headers.get("origin");
  if (cabecalho && /^https?:\/\/[^/]+$/.test(cabecalho)) return cabecalho;
  return (process.env.NEXT_PUBLIC_SITE_URL || new URL(req.url).origin).replace(/\/+$/, "");
}

export async function POST(req: NextRequest) {
  const stripe = stripeServidor();
  if (!stripe) return erro(503, "Online checkout opens soon — please contact us to place your order.", { code: "checkout_unavailable" });

  const corpo = await req.json().catch(() => null);
  const pedido = pedidoCheckoutSchema.safeParse(corpo);
  if (!pedido.success) return erro(400, "Your cart looks empty or invalid. Please refresh and try again.");

  const ids = [...new Set(pedido.data.lines.map((l) => l.id))];
  const [{ data, error }, config] = await Promise.all([
    dbPublico()
      .from("store_products")
      .select("id, slug, name, price, sale_price, stock, made_to_order, production_days, sku, images, options, colors")
      .in("id", ids)
      .eq("store_visible", true)
      .eq("status", "active")
      .abortSignal(AbortSignal.timeout(8000)),
    configLoja(),
  ]);
  if (error) return erro(502, "We couldn't load your cart right now. Please try again in a minute.");

  const produtos = ((data ?? []) as ProdutoCheckout[]).map((p) => ({
    ...p,
    price: p.price == null ? null : Number(p.price),
    sale_price: p.sale_price == null ? null : Number(p.sale_price),
    stock: Number(p.stock ?? 0),
    images: Array.isArray(p.images) ? p.images : [],
    options: Array.isArray(p.options) ? p.options : [],
    colors: Array.isArray(p.colors) ? p.colors : [],
  }));
  const m = montarCheckout(pedido.data, produtos, config);
  if (!m.itens.length) return erro(409, m.problemas[0] ?? "Nothing in your cart can be bought right now.", { problems: m.problemas });

  const line_items: Stripe.Checkout.SessionCreateParams.LineItem[] = m.itens.map((i) => {
    const opcoes = textoOpcoes(i.opcoes);
    const descricao = [opcoes, i.produto.made_to_order ? `Made to order · ships in ~${i.produto.production_days || 3}–${(i.produto.production_days || 3) + 2} business days` : null]
      .filter(Boolean)
      .join(" — ");
    return {
      quantity: i.quantidade,
      price_data: {
        currency: "usd",
        unit_amount: centavos(i.preco),
        product_data: {
          name: i.produto.name.slice(0, 250),
          ...(descricao ? { description: descricao.slice(0, 500) } : {}),
          images: i.produto.images.filter((u) => u.startsWith("https://")).slice(0, 1),
          metadata: { product_id: i.produto.id, sku: i.produto.sku ?? "", options: JSON.stringify(i.opcoes).slice(0, 500) },
        },
      },
    };
  });

  const dias = m.diasProducao;
  const carrinho = JSON.stringify(m.itens.map((i) => [i.produto.id, i.quantidade, i.opcoes]));
  const base = origem(req);

  try {
    const sessao = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items,
      currency: "usd",
      shipping_address_collection: { allowed_countries: ["US"] },
      phone_number_collection: { enabled: true },
      billing_address_collection: "auto",
      allow_promotion_codes: true,
      ...(process.env.STRIPE_AUTOMATIC_TAX === "1" ? { automatic_tax: { enabled: true } } : {}),
      shipping_options: [
        {
          shipping_rate_data: {
            type: "fixed_amount",
            display_name: m.frete === 0 ? "Free US shipping (tracked)" : "Standard US shipping (tracked)",
            fixed_amount: { amount: centavos(m.frete), currency: "usd" },
            delivery_estimate: { minimum: { unit: "business_day", value: dias + 2 }, maximum: { unit: "business_day", value: dias + 7 } },
          },
        },
      ],
      metadata: { source: "prophecy-studio-site", subtotal: m.subtotal.toFixed(2), shipping: m.frete.toFixed(2), ...metadadosEmPartes("cart", carrinho) },
      payment_intent_data: { description: `Prophecy Studio — ${m.itens.reduce((s, i) => s + i.quantidade, 0)} item(s)` },
      custom_text: { submit: { message: "Made-to-order pieces are printed in our Florida studio, then shipped with tracking." } },
      success_url: `${base}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${base}/checkout/cancel`,
    });

    // Owner's phone push ("checkout started"); never blocks or fails the checkout.
    const local = localDoVisitante(req.headers.get("x-vercel-ip-city"), req.headers.get("x-vercel-ip-country-region"), req.headers.get("x-vercel-ip-country"));
    after(async () => {
      try {
        await dbServico()?.rpc("enviar_push", { p_trigger: "checkout_started", p_vars: { amount: formatUSD(m.total), location: local }, p_click: "/admin/pedidos" });
      } catch {
        // push is best effort
      }
    });

    return NextResponse.json({ url: sessao.url, problems: m.problemas });
  } catch (e) {
    console.error("[checkout] Stripe session failed:", e instanceof Error ? e.message : e);
    return erro(502, "We couldn't open the secure checkout. Please try again in a moment.");
  }
}
