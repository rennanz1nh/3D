import "server-only";
import Stripe from "stripe";

let unico: Stripe | null = null;

/** Stripe server client, or null while STRIPE_SECRET_KEY is not set on Vercel. */
export function stripeServidor(): Stripe | null {
  const chave = process.env.STRIPE_SECRET_KEY;
  if (!chave) return null;
  if (!unico) unico = new Stripe(chave, { appInfo: { name: "Prophecy Studio store" } });
  return unico;
}
