"use server";
/* Storefront forms (newsletter, contact / custom order, reviews). Inserts go through the anon
   client: RLS only allows these inserts (reviews land with approved = false). DB triggers send the
   owner's push. A hidden "website" field catches simple bots. */
import { z } from "zod";
import { dbPublico } from "@/lib/db/servidor";

export type Resposta = { ok: true } | { ok: false; erro: string };

const FALHA = "Something went wrong. Please try again in a moment.";
const semLinks = (t: string) => !/(https?:\/\/|www\.)/i.test(t);

const newsletterSchema = z.object({
  email: z.string().trim().toLowerCase().email("Please enter a valid email.").max(200),
  source: z.string().trim().max(40).default("site"),
  website: z.string().max(500).optional(),
});

export async function assinarNewsletter(dados: { email: string; source?: string; website?: string }): Promise<Resposta> {
  const r = newsletterSchema.safeParse(dados);
  if (!r.success) return { ok: false, erro: r.error.issues[0]?.message ?? "Please enter a valid email." };
  if (r.data.website) return { ok: true };
  try {
    const { error } = await dbPublico().from("newsletter_subscribers").insert({ email: r.data.email, source: r.data.source });
    // Already subscribed (primary key on email) counts as success.
    if (error && error.code !== "23505") return { ok: false, erro: FALHA };
    return { ok: true };
  } catch {
    return { ok: false, erro: FALHA };
  }
}

const contatoSchema = z.object({
  kind: z.enum(["contact", "custom_order"]),
  name: z.string().trim().min(1, "Please tell us your name.").max(120),
  email: z.string().trim().email("Please enter a valid email.").max(200),
  phone: z.string().trim().max(40).optional().default(""),
  subject: z.string().trim().max(200).optional().default(""),
  message: z.string().trim().min(5, "Please write a short message.").max(5000),
  reference_url: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .default("")
    .refine((v) => !v || /^https?:\/\/\S+$/i.test(v), "The reference link must start with http:// or https://"),
  website: z.string().max(500).optional(),
});

export async function enviarContato(dados: z.input<typeof contatoSchema>): Promise<Resposta> {
  const r = contatoSchema.safeParse(dados);
  if (!r.success) return { ok: false, erro: r.error.issues[0]?.message ?? FALHA };
  if (r.data.website) return { ok: true };
  const d = r.data;
  try {
    const { error } = await dbPublico()
      .from("contact_messages")
      .insert({
        kind: d.kind,
        name: d.name,
        email: d.email,
        phone: d.phone || null,
        subject: d.subject || null,
        message: d.message,
        reference_url: d.reference_url || null,
      });
    if (error) return { ok: false, erro: FALHA };
    return { ok: true };
  } catch {
    return { ok: false, erro: FALHA };
  }
}

const avaliacaoSchema = z.object({
  productId: z.string().uuid(),
  rating: z.number().int().min(1, "Please choose 1 to 5 stars.").max(5),
  name: z.string().trim().min(1, "Please tell us your name.").max(60),
  title: z.string().trim().max(120).optional().default(""),
  body: z.string().trim().min(5, "Please write a few words about the product.").max(2000).refine(semLinks, "Links are not allowed in reviews."),
  website: z.string().max(500).optional(),
});

export async function enviarAvaliacao(dados: z.input<typeof avaliacaoSchema>): Promise<Resposta> {
  const r = avaliacaoSchema.safeParse(dados);
  if (!r.success) return { ok: false, erro: r.error.issues[0]?.message ?? FALHA };
  if (r.data.website) return { ok: true };
  const d = r.data;
  try {
    const { error } = await dbPublico()
      .from("reviews")
      .insert({ product_id: d.productId, rating: d.rating, author_name: d.name, title: d.title || null, body: d.body, approved: false });
    if (error) return { ok: false, erro: FALHA };
    return { ok: true };
  } catch {
    return { ok: false, erro: FALHA };
  }
}
