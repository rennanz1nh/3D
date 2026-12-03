"use client";

/* Client form (Cosmetic ClientForm): contact, Instagram, US address, origin, tags, notes. */

import { useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { dbNavegador } from "@/lib/db/cliente";
import { lerInstagram, ORIGENS_CLIENTE } from "@/lib/admin/clientes";
import type { Cliente } from "@/lib/loja/tipos";
import { AreaTexto, Campo, EntradaLista, Seletor } from "../dashboard/kit";

type Estado = Omit<Cliente, "id" | "created_at" | "tags"> & { tags: string[] };

const vazio = (): Estado => ({
  name: "",
  email: "",
  phone: "",
  instagram: "",
  address_line1: "",
  address_line2: "",
  city: "",
  state: "",
  zip: "",
  country: "US",
  source: "",
  tags: [],
  notes: "",
});

export function FormCliente({
  cliente,
  emailsUsados,
  aoSalvar,
  aoCancelar,
  aoErro,
}: {
  cliente: Cliente | null;
  emailsUsados: Map<string, string>;
  aoSalvar: (c: Cliente) => void;
  aoCancelar: () => void;
  aoErro: (m: string) => void;
}) {
  const [f, setF] = useState<Estado>(() => (cliente ? { ...vazio(), ...cliente, tags: cliente.tags ?? [] } : vazio()));
  const [salvando, setSalvando] = useState(false);
  const set = <K extends keyof Estado>(k: K, v: Estado[K]) => setF((x) => ({ ...x, [k]: v }));
  const email = (f.email ?? "").trim().toLowerCase();
  const dono = email ? emailsUsados.get(email) : undefined;
  const duplicado = dono && dono !== cliente?.id;

  const salvar = async () => {
    if (!f.name.trim()) return aoErro("Escreva o nome do cliente.");
    if (email && !/^\S+@\S+\.\S+$/.test(email)) return aoErro("E-mail inválido.");
    if (duplicado) return aoErro("Já existe um cliente com esse e-mail.");
    setSalvando(true);
    const t = (v: string | null | undefined) => (v ?? "").trim() || null;
    const linha = {
      name: f.name.trim(),
      email: email || null,
      phone: t(f.phone),
      instagram: f.instagram ? lerInstagram(f.instagram) || null : null,
      address_line1: t(f.address_line1),
      address_line2: t(f.address_line2),
      city: t(f.city),
      state: t(f.state)?.toUpperCase() ?? null,
      zip: t(f.zip),
      country: t(f.country)?.toUpperCase() ?? "US",
      source: t(f.source),
      tags: f.tags,
      notes: t(f.notes),
    };
    const db = dbNavegador();
    const r = cliente
      ? await db.from("clients").update({ ...linha, updated_at: new Date().toISOString() }).eq("id", cliente.id).select("*").single()
      : await db.from("clients").insert(linha).select("*").single();
    setSalvando(false);
    if (r.error) return aoErro(r.error.message);
    aoSalvar(r.data as Cliente);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo rotulo="Nome *" className="sm:col-span-2">
          <Input value={f.name} onChange={(e) => set("name", e.target.value)} autoFocus={!cliente} />
        </Campo>
        <Campo rotulo="E-mail" dica={duplicado ? <span className="font-semibold text-bad">Já existe um cliente com esse e-mail.</span> : undefined}>
          <Input type="email" value={f.email ?? ""} onChange={(e) => set("email", e.target.value)} />
        </Campo>
        <Campo rotulo="Telefone">
          <Input type="tel" value={f.phone ?? ""} onChange={(e) => set("phone", e.target.value)} placeholder="(305) 555-0100" />
        </Campo>
        <Campo rotulo="Instagram">
          <Input value={f.instagram ?? ""} onChange={(e) => set("instagram", e.target.value)} placeholder="@perfil" />
        </Campo>
        <Campo rotulo="Como chegou">
          <Seletor value={f.source ?? ""} onChange={(e) => set("source", e.target.value)}>
            <option value="">—</option>
            {ORIGENS_CLIENTE.map((o) => (
              <option key={o}>{o}</option>
            ))}
            {f.source && !ORIGENS_CLIENTE.includes(f.source) && <option>{f.source}</option>}
          </Seletor>
        </Campo>
      </div>
      <div className="grid grid-cols-6 gap-3">
        <Campo rotulo="Endereço" className="col-span-6 sm:col-span-4">
          <Input value={f.address_line1 ?? ""} onChange={(e) => set("address_line1", e.target.value)} placeholder="123 Main St" />
        </Campo>
        <Campo rotulo="Apto" className="col-span-6 sm:col-span-2">
          <Input value={f.address_line2 ?? ""} onChange={(e) => set("address_line2", e.target.value)} />
        </Campo>
        <Campo rotulo="Cidade" className="col-span-6 sm:col-span-3">
          <Input value={f.city ?? ""} onChange={(e) => set("city", e.target.value)} />
        </Campo>
        <Campo rotulo="Estado" className="col-span-2 sm:col-span-1">
          <Input value={f.state ?? ""} onChange={(e) => set("state", e.target.value.toUpperCase().slice(0, 3))} placeholder="FL" />
        </Campo>
        <Campo rotulo="ZIP" className="col-span-2 sm:col-span-1">
          <Input value={f.zip ?? ""} onChange={(e) => set("zip", e.target.value)} inputMode="numeric" />
        </Campo>
        <Campo rotulo="País" className="col-span-2 sm:col-span-1">
          <Input value={f.country ?? ""} onChange={(e) => set("country", e.target.value.toUpperCase().slice(0, 2))} />
        </Campo>
      </div>
      <Campo rotulo="Etiquetas" dica="Ex.: atacado, recorrente, feira de Orlando, VIP.">
        <EntradaLista valores={f.tags} aoMudar={(v) => set("tags", v)} placeholder="Adicionar etiqueta" />
      </Campo>
      <Campo rotulo="Observações">
        <AreaTexto value={f.notes ?? ""} onChange={(e) => set("notes", e.target.value)} rows={3} />
      </Campo>
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={aoCancelar}>
          Cancelar
        </Button>
        <Button onClick={salvar} disabled={salvando}>
          {salvando ? <Loader2 className="animate-spin" /> : <Check />} {cliente ? "Salvar" : "Criar cliente"}
        </Button>
      </div>
    </div>
  );
}
