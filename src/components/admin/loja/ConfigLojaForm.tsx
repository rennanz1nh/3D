"use client";

import { useEffect, useState } from "react";
import { Loader2, Plus, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { dbNavegador } from "@/lib/db/cliente";
import type { ConfigLoja } from "@/lib/loja/tipos";
import { formatUSD } from "@/lib/utils";

type Form = Omit<ConfigLoja, "id" | "free_shipping_over" | "flat_shipping"> & { free_shipping_over: string; flat_shipping: string };

const numero = (s: string) => {
  const v = Number(s.replace(",", "."));
  return Number.isFinite(v) && v >= 0 ? v : null;
};

const linkSocial = (s: string) => s.trim().replace(/^@/, "") || null;

/** prophecy_3d.site_settings (row id = 1), edited with the admin session. */
export function ConfigLojaForm() {
  const [form, setForm] = useState<Form | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    dbNavegador()
      .from("site_settings")
      .select("*")
      .eq("id", 1)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) setMsg({ ok: false, texto: error.message });
        const c = (data ?? { site_name: "Prophecy Studio", flat_shipping: 5.99 }) as Partial<ConfigLoja>;
        setForm({
          site_name: c.site_name ?? "Prophecy Studio",
          site_url: c.site_url ?? "",
          tagline: c.tagline ?? "",
          announcement: c.announcement ?? [],
          contact_email: c.contact_email ?? "",
          instagram: c.instagram ?? "",
          tiktok: c.tiktok ?? "",
          facebook: c.facebook ?? "",
          free_shipping_over: c.free_shipping_over != null ? String(c.free_shipping_over) : "",
          flat_shipping: String(c.flat_shipping ?? 5.99),
        });
      });
  }, []);

  if (!form) return <p className="flex items-center gap-2 text-[13px] text-muted"><Loader2 className="h-4 w-4 animate-spin" /> Carregando…</p>;

  const campo = (k: keyof Form) => ({ value: form[k] as string, onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value }) });

  const salvar = async () => {
    if (!form.site_name.trim()) return setMsg({ ok: false, texto: "O nome da loja é obrigatório." });
    const url = form.site_url?.trim().replace(/\/+$/, "") || null;
    if (url && !/^https:\/\/[^\s/]+/.test(url)) return setMsg({ ok: false, texto: "O endereço precisa começar com https://" });
    const email = form.contact_email?.trim() || null;
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setMsg({ ok: false, texto: "E-mail de contato inválido." });
    const fixo = numero(form.flat_shipping);
    if (fixo == null) return setMsg({ ok: false, texto: "Frete fixo inválido." });
    setSalvando(true);
    setMsg(null);
    const linha = {
      id: 1,
      site_name: form.site_name.trim(),
      site_url: url,
      tagline: form.tagline?.trim() || null,
      announcement: form.announcement.map((a) => a.trim()).filter(Boolean),
      contact_email: email,
      instagram: linkSocial(form.instagram ?? ""),
      tiktok: linkSocial(form.tiktok ?? ""),
      facebook: linkSocial(form.facebook ?? ""),
      free_shipping_over: form.free_shipping_over.trim() ? numero(form.free_shipping_over) : null,
      flat_shipping: fixo,
      updated_at: new Date().toISOString(),
    };
    const { error } = await dbNavegador().from("site_settings").upsert(linha, { onConflict: "id" });
    setSalvando(false);
    setMsg(error ? { ok: false, texto: error.message } : { ok: true, texto: "Configurações salvas. A loja atualiza em instantes." });
  };

  const gratis = numero(form.free_shipping_over);
  return (
    <section className="rounded-xl border border-line bg-surface p-4">
      <h2 className="text-[15px] font-bold">Configurações da loja</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="l-nome">Nome da loja</Label>
          <Input id="l-nome" {...campo("site_name")} className="mt-1" />
        </div>
        <div>
          <Label htmlFor="l-url">Endereço (URL)</Label>
          <Input id="l-url" type="url" placeholder="https://prophecystudio.com" {...campo("site_url")} className="mt-1" />
          <p className="mt-0.5 text-[11.5px] text-muted">Usado nos links dos avisos do celular.</p>
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="l-slogan">Slogan</Label>
          <Input id="l-slogan" placeholder="3D printed decor, made in Florida" {...campo("tagline")} className="mt-1" />
        </div>
        <div className="sm:col-span-2">
          <Label>Barra de avisos (uma frase por linha, em inglês)</Label>
          <div className="mt-1 space-y-1.5">
            {form.announcement.map((a, i) => (
              <div key={i} className="flex gap-1.5">
                <Input
                  aria-label={`Aviso ${i + 1}`}
                  value={a}
                  onChange={(e) => setForm({ ...form, announcement: form.announcement.map((x, j) => (j === i ? e.target.value : x)) })}
                />
                <Button variant="ghost" size="icon" aria-label="Remover aviso" onClick={() => setForm({ ...form, announcement: form.announcement.filter((_, j) => j !== i) })}>
                  <Trash2 />
                </Button>
              </div>
            ))}
            <Button variant="outline" size="sm" onClick={() => setForm({ ...form, announcement: [...form.announcement, ""] })}>
              <Plus /> Adicionar aviso
            </Button>
          </div>
        </div>
        <div>
          <Label htmlFor="l-email">E-mail de contato</Label>
          <Input id="l-email" type="email" placeholder="hello@…" {...campo("contact_email")} className="mt-1" />
        </div>
        <div>
          <Label htmlFor="l-insta">Instagram</Label>
          <Input id="l-insta" placeholder="@prophecystudio ou link" {...campo("instagram")} className="mt-1" />
        </div>
        <div>
          <Label htmlFor="l-tiktok">TikTok</Label>
          <Input id="l-tiktok" placeholder="@prophecystudio ou link" {...campo("tiktok")} className="mt-1" />
        </div>
        <div>
          <Label htmlFor="l-face">Facebook</Label>
          <Input id="l-face" placeholder="link da página" {...campo("facebook")} className="mt-1" />
        </div>
        <div>
          <Label htmlFor="l-fixo">Frete fixo (US$)</Label>
          <Input id="l-fixo" inputMode="decimal" {...campo("flat_shipping")} className="mt-1" />
        </div>
        <div>
          <Label htmlFor="l-gratis">Frete grátis acima de (US$)</Label>
          <Input id="l-gratis" inputMode="decimal" placeholder="vazio = nunca" {...campo("free_shipping_over")} className="mt-1" />
        </div>
      </div>
      <p className="mt-2 text-[12px] text-muted">
        Regra: frete de {formatUSD(numero(form.flat_shipping) ?? 0)} por pedido{gratis != null ? `, grátis a partir de ${formatUSD(gratis)}` : ", sem frete grátis"}. Sales tax é cobrado do cliente no checkout.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button onClick={salvar} disabled={salvando}>
          {salvando ? <Loader2 className="animate-spin" /> : <Save />}
          Salvar configurações
        </Button>
        {msg && <span className={`text-[12.5px] ${msg.ok ? "text-good" : "text-bad"}`}>{msg.texto}</span>}
      </div>
    </section>
  );
}
