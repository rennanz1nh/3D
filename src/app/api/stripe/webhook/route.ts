/* POST /api/stripe/webhook — Stripe → prophecy_3d.orders.
   Configure in Stripe: endpoint https://<site>/api/stripe/webhook, events
   checkout.session.completed + checkout.session.async_payment_succeeded, signing secret in
   STRIPE_WEBHOOK_SECRET. Writes use the service_role client. Idempotent: orders has
   unique(channel, channel_order_id) and items are only inserted while the order has none.
   The DB trigger on orders sends the owner's "new order" push. */
import { NextResponse, type NextRequest } from "next/server";
import type Stripe from "stripe";
import { dbServico } from "@/lib/db/servidor";
import type { Db } from "@/lib/db/cliente";
import { juntarMetadados } from "@/lib/loja/checkout";
import { stripeServidor } from "@/lib/loja/stripe";

export const runtime = "nodejs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const dinheiro = (centavos: number | null | undefined) => Math.round(centavos ?? 0) / 100;

export async function POST(req: NextRequest) {
  const stripe = stripeServidor();
  const segredo = process.env.STRIPE_WEBHOOK_SECRET;
  const db = dbServico();
  if (!stripe || !segredo || !db) return NextResponse.json({ error: "Webhook not configured" }, { status: 503 });

  const corpo = await req.text();
  const assinatura = req.headers.get("stripe-signature");
  if (!assinatura) return NextResponse.json({ error: "Missing signature" }, { status: 400 });

  let evento: Stripe.Event;
  try {
    evento = await stripe.webhooks.constructEventAsync(corpo, assinatura, segredo);
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  if (evento.type === "checkout.session.completed" || evento.type === "checkout.session.async_payment_succeeded") {
    const sessao = evento.data.object as Stripe.Checkout.Session;
    // Delayed methods (e.g. bank debits) complete unpaid first; we record them when the payment succeeds.
    if (sessao.payment_status === "paid" || sessao.payment_status === "no_payment_required") {
      try {
        await gravarPedido(stripe, db, sessao);
      } catch (e) {
        console.error("[stripe webhook] order not saved:", sessao.id, e instanceof Error ? e.message : e);
        return NextResponse.json({ error: "Order not saved, Stripe will retry" }, { status: 500 });
      }
    }
  }

  return NextResponse.json({ received: true });
}

async function gravarPedido(stripe: Stripe, db: Db, s: Stripe.Checkout.Session) {
  const cliente = s.customer_details;
  const envio = s.collected_information?.shipping_details ?? null;
  const end = envio?.address ?? cliente?.address ?? null;
  const email = cliente?.email?.trim().toLowerCase() || null;
  const nome = envio?.name || cliente?.name || email || "Stripe customer";
  const endereco = end
    ? { line1: end.line1 ?? "", line2: end.line2 ?? "", city: end.city ?? "", state: end.state ?? "", zip: end.postal_code ?? "", country: end.country ?? "US" }
    : null;

  // Already recorded (Stripe retries / both events)?
  const { data: existente, error: erroBusca } = await db.from("orders").select("id").eq("channel", "Site").eq("channel_order_id", s.id).maybeSingle();
  if (erroBusca) throw erroBusca;
  let pedidoId = (existente as { id: string } | null)?.id ?? null;

  if (!pedidoId) {
    const clienteId = email ? await salvarCliente(db, { nome, email, telefone: cliente?.phone ?? null, endereco }) : null;
    const taxa = await taxaStripe(stripe, s);
    const { data, error } = await db
      .from("orders")
      .insert({
        channel: "Site",
        channel_order_id: s.id,
        status: "novo",
        payment_status: "pago",
        client_id: clienteId,
        customer_name: nome,
        customer_email: email,
        customer_phone: cliente?.phone ?? null,
        shipping_address: endereco,
        country: endereco?.country || "US",
        subtotal: dinheiro(s.amount_subtotal),
        shipping: dinheiro(s.shipping_cost?.amount_total),
        tax: dinheiro(s.total_details?.amount_tax),
        discount: dinheiro(s.total_details?.amount_discount),
        fees: taxa,
        total: dinheiro(s.amount_total),
        currency: (s.currency ?? "usd").toUpperCase(),
        placed_at: new Date(s.created * 1000).toISOString(),
        raw: { session: s, cart: juntarMetadados("cart", s.metadata) || null },
      })
      .select("id")
      .single();
    if (error) {
      // Lost a race with a parallel delivery: unique(channel, channel_order_id).
      if (error.code !== "23505") throw error;
      const { data: outro, error: e2 } = await db.from("orders").select("id").eq("channel", "Site").eq("channel_order_id", s.id).single();
      if (e2) throw e2;
      pedidoId = (outro as { id: string }).id;
    } else pedidoId = (data as { id: string }).id;
  }

  const { count, error: erroItens } = await db.from("order_items").select("id", { count: "exact", head: true }).eq("order_id", pedidoId);
  if (erroItens) throw erroItens;
  if ((count ?? 0) > 0) return;

  const itens = await stripe.checkout.sessions.listLineItems(s.id, { limit: 100, expand: ["data.price.product"] });
  const linhas = itens.data.map((li) => {
    const produto = li.price?.product && typeof li.price.product === "object" && !("deleted" in li.price.product && li.price.product.deleted) ? (li.price.product as Stripe.Product) : null;
    const meta = produto?.metadata ?? {};
    let opcoes: Record<string, string> | null = null;
    try {
      const o = meta.options ? JSON.parse(meta.options) : null;
      opcoes = o && typeof o === "object" && Object.keys(o).length ? o : null;
    } catch {
      opcoes = null;
    }
    const qtd = li.quantity ?? 1;
    return {
      order_id: pedidoId,
      product_id: meta.product_id && UUID.test(meta.product_id) ? meta.product_id : null,
      name: produto?.name ?? li.description ?? "Item",
      sku: meta.sku || null,
      options: opcoes,
      quantity: qtd,
      unit_price: li.price?.unit_amount != null ? dinheiro(li.price.unit_amount) : dinheiro(li.amount_subtotal / Math.max(1, qtd)),
    };
  });
  if (!linhas.length) return;
  const { error } = await db.from("order_items").insert(linhas);
  if (error) {
    // A product deleted since the purchase breaks the foreign key: keep the line without the link.
    if (error.code !== "23503") throw error;
    const { error: e2 } = await db.from("order_items").insert(linhas.map((l) => ({ ...l, product_id: null })));
    if (e2) throw e2;
  }
}

type DadosCliente = {
  nome: string;
  email: string;
  telefone: string | null;
  endereco: { line1: string; line2: string; city: string; state: string; zip: string; country: string } | null;
};

/** Finds the client by e-mail (case-insensitive) or creates one; refreshes phone/address. */
async function salvarCliente(db: Db, c: DadosCliente): Promise<string | null> {
  const campos = {
    ...(c.telefone ? { phone: c.telefone } : {}),
    ...(c.endereco
      ? {
          address_line1: c.endereco.line1 || null,
          address_line2: c.endereco.line2 || null,
          city: c.endereco.city || null,
          state: c.endereco.state || null,
          zip: c.endereco.zip || null,
          country: c.endereco.country || "US",
        }
      : {}),
  };
  const { data: achado } = await db.from("clients").select("id").ilike("email", c.email.replace(/[%_\\]/g, "\\$&")).limit(1).maybeSingle();
  const id = (achado as { id: string } | null)?.id;
  if (id) {
    if (Object.keys(campos).length) await db.from("clients").update(campos).eq("id", id);
    return id;
  }
  const { data, error } = await db
    .from("clients")
    .insert({ name: c.nome, email: c.email, source: "Site", ...campos })
    .select("id")
    .single();
  if (error) {
    console.error("[stripe webhook] client not saved:", error.message);
    return null;
  }
  return (data as { id: string }).id;
}

/** Stripe processing fee of the payment (best effort; 0 when not available yet). */
async function taxaStripe(stripe: Stripe, s: Stripe.Checkout.Session) {
  const pi = typeof s.payment_intent === "string" ? s.payment_intent : s.payment_intent?.id;
  if (!pi) return 0;
  try {
    const intent = await stripe.paymentIntents.retrieve(pi, { expand: ["latest_charge.balance_transaction"] });
    const cobranca = intent.latest_charge;
    const bt = cobranca && typeof cobranca === "object" ? cobranca.balance_transaction : null;
    return bt && typeof bt === "object" ? dinheiro(bt.fee) : 0;
  } catch {
    return 0;
  }
}
