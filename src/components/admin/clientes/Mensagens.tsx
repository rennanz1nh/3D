"use client";

/* Site messages (Cosmetic admin/forms): contact form and custom-order requests, unread first,
   mark read, reply by e-mail, turn the sender into a client, delete. */

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CheckCheck, ExternalLink, Inbox, Mail, MailOpen, Phone, Search, Trash2, UserPlus, UserRound, Wand2 } from "lucide-react";
import { PageHeader } from "@/components/shell/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { dbNavegador } from "@/lib/db/cliente";
import { fmtDataHoraNY } from "@/lib/admin/datas";
import { casaBusca } from "@/lib/admin/texto";
import { cn } from "@/lib/utils";
import { Carregando, Chip, EstadoVazio, ErroCarga, useAvisos } from "../dashboard/kit";

type Mensagem = {
  id: string;
  kind: "contact" | "custom_order";
  name: string;
  email: string;
  phone: string | null;
  subject: string | null;
  message: string;
  reference_url: string | null;
  read: boolean;
  created_at: string;
};

type Filtro = "nao-lidas" | "todas" | "contact" | "custom_order";

export function Mensagens() {
  const { avisar, avisos } = useAvisos();
  const [lista, setLista] = useState<Mensagem[]>([]);
  const [clientes, setClientes] = useState<Map<string, string>>(new Map());
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [busca, setBusca] = useState("");
  const [ocupado, setOcupado] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    const db = dbNavegador();
    const [m, c] = await Promise.all([db.from("contact_messages").select("*").order("created_at", { ascending: false }), db.from("clients").select("id, email")]);
    setErro(m.error?.message ?? "");
    const msgs = (m.data ?? []) as Mensagem[];
    setLista(msgs);
    setClientes(new Map(((c.data ?? []) as { id: string; email: string | null }[]).filter((x) => x.email).map((x) => [x.email!.trim().toLowerCase(), x.id])));
    if (msgs.some((x) => !x.read)) setFiltro("nao-lidas");
    setCarregando(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- data fetching on mount
    carregar();
  }, [carregar]);

  const conta = useMemo(
    () => ({
      "nao-lidas": lista.filter((m) => !m.read).length,
      todas: lista.length,
      contact: lista.filter((m) => m.kind === "contact").length,
      custom_order: lista.filter((m) => m.kind === "custom_order").length,
    }),
    [lista]
  );
  const visiveis = lista.filter(
    (m) =>
      (filtro === "todas" || (filtro === "nao-lidas" ? !m.read : m.kind === filtro)) && casaBusca(busca, [m.name, m.email, m.phone, m.subject, m.message])
  );

  const marcar = async (ids: string[], lida: boolean) => {
    if (!ids.length) return;
    const { error } = await dbNavegador().from("contact_messages").update({ read: lida }).in("id", ids);
    if (error) return avisar(error.message, "erro");
    setLista((l) => l.map((m) => (ids.includes(m.id) ? { ...m, read: lida } : m)));
  };

  const apagar = async (m: Mensagem) => {
    if (!confirm(`Apagar a mensagem de ${m.name}?`)) return;
    const { error } = await dbNavegador().from("contact_messages").delete().eq("id", m.id);
    if (error) return avisar(error.message, "erro");
    setLista((l) => l.filter((x) => x.id !== m.id));
  };

  const virarCliente = async (m: Mensagem) => {
    setOcupado(m.id);
    const { data, error } = await dbNavegador()
      .from("clients")
      .insert({ name: m.name.trim(), email: m.email.trim().toLowerCase(), phone: m.phone, source: "Site", notes: m.kind === "custom_order" ? `Pedido personalizado pelo site em ${fmtDataHoraNY(m.created_at)}` : null })
      .select("id")
      .single();
    setOcupado(null);
    if (error) return avisar(error.message, "erro");
    setClientes((c) => new Map(c).set(m.email.trim().toLowerCase(), (data as { id: string }).id));
    avisar(`${m.name} agora está em Clientes.`);
  };

  return (
    <div>
      {avisos}
      <PageHeader
        eyebrow="Site"
        title="Mensagens do site"
        description="Formulário de contato e pedidos de peça personalizada (custom orders) da loja."
        actions={
          conta["nao-lidas"] > 0 && (
            <Button variant="outline" onClick={() => marcar(lista.filter((m) => !m.read).map((m) => m.id), true)}>
              <CheckCheck /> Marcar todas como lidas
            </Button>
          )
        }
      />
      {erro && <ErroCarga mensagem={erro} aoTentar={carregar} />}
      {carregando ? (
        <Carregando />
      ) : lista.length === 0 ? (
        <EstadoVazio
          icone={Inbox}
          titulo="Nenhuma mensagem ainda"
          acao={
            <Button variant="outline" asChild>
              <a href="/custom-orders" target="_blank" rel="noreferrer">
                <ExternalLink /> Ver o formulário na loja
              </a>
            </Button>
          }
        >
          Quando alguém escrever pela página de contato ou pedir uma peça personalizada, a mensagem chega aqui (e o celular recebe um aviso).
        </EstadoVazio>
      ) : (
        <>
          <div className="mb-3 flex flex-col gap-2 md:flex-row md:items-center">
            <div className="v2-noscrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 md:mx-0 md:px-0">
              <Chip ativo={filtro === "nao-lidas"} onClick={() => setFiltro("nao-lidas")} conta={conta["nao-lidas"]}>
                Não lidas
              </Chip>
              <Chip ativo={filtro === "todas"} onClick={() => setFiltro("todas")} conta={conta.todas}>
                Todas
              </Chip>
              <Chip ativo={filtro === "custom_order"} onClick={() => setFiltro("custom_order")} conta={conta.custom_order}>
                Personalizados
              </Chip>
              <Chip ativo={filtro === "contact"} onClick={() => setFiltro("contact")} conta={conta.contact}>
                Contato
              </Chip>
            </div>
            <div className="relative md:ml-auto md:w-72">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar" className="pl-8" />
            </div>
          </div>
          {visiveis.length === 0 ? (
            <p className="rounded-xl border border-dashed border-line bg-surface py-10 text-center text-[13px] text-muted">{filtro === "nao-lidas" ? "Tudo lido." : "Nenhuma mensagem com esses filtros."}</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {visiveis.map((m) => {
                const clienteId = clientes.get(m.email.trim().toLowerCase());
                const assunto = m.subject || (m.kind === "custom_order" ? "Your custom order request" : "Your message");
                return (
                  <li key={m.id} className={cn("rounded-xl border bg-surface p-4", m.read ? "border-line" : "border-flag shadow-[0_0_0_1px_var(--v2-flag)]")}>
                    <div className="flex flex-wrap items-start gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {!m.read && <span className="h-2 w-2 rounded-full bg-flag" aria-label="Não lida" />}
                          <Badge variant={m.kind === "custom_order" ? "default" : "muted"}>{m.kind === "custom_order" ? <><Wand2 className="h-3 w-3" /> Personalizado</> : "Contato"}</Badge>
                          <span className="text-[14px] font-bold">{m.name}</span>
                        </div>
                        <p className="mt-0.5 flex flex-wrap gap-x-3 text-[12px] text-muted">
                          <a href={`mailto:${m.email}`} className="hover:underline">
                            {m.email}
                          </a>
                          {m.phone && (
                            <a href={`tel:${m.phone}`} className="inline-flex items-center gap-1 hover:underline">
                              <Phone className="h-3 w-3" /> {m.phone}
                            </a>
                          )}
                          <span>{fmtDataHoraNY(m.created_at)}</span>
                        </p>
                      </div>
                    </div>
                    {m.subject && <p className="mt-2 text-[13.5px] font-bold">{m.subject}</p>}
                    <p className="mt-1 whitespace-pre-line text-[13.5px] leading-relaxed">{m.message}</p>
                    {m.reference_url && (
                      <a href={m.reference_url} target="_blank" rel="noreferrer" className="mt-2 inline-flex max-w-full items-center gap-1 truncate text-[12.5px] font-semibold text-accent hover:underline">
                        <ExternalLink className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">{m.reference_url}</span>
                      </a>
                    )}
                    <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
                      <Button size="sm" asChild onClick={() => !m.read && marcar([m.id], true)}>
                        <a href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${assunto}`)}`}>
                          <Mail /> Responder
                        </a>
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => marcar([m.id], !m.read)}>
                        {m.read ? <Mail /> : <MailOpen />} {m.read ? "Marcar não lida" : "Marcar lida"}
                      </Button>
                      {clienteId ? (
                        <Button size="sm" variant="outline" asChild>
                          <Link href={`/admin/clientes?cliente=${clienteId}`}>
                            <UserRound /> Ver cliente
                          </Link>
                        </Button>
                      ) : (
                        <Button size="sm" variant="outline" disabled={ocupado === m.id} onClick={() => virarCliente(m)}>
                          <UserPlus /> Salvar como cliente
                        </Button>
                      )}
                      {m.kind === "custom_order" && clienteId && (
                        <Button size="sm" variant="outline" asChild>
                          <Link href={`/admin/pedidos?novo=1&cliente=${clienteId}`}>Criar pedido</Link>
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" className="ml-auto text-bad" onClick={() => apagar(m)}>
                        <Trash2 /> Apagar
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
