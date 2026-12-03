"use client";

/* Client card in a sheet (Cosmetic ClientDetailSheet): totals, contact with copy / e-mail / WhatsApp /
   Instagram, address, order history, notes; edit and delete. */

import { useState } from "react";
import Link from "next/link";
import { AtSign, Copy, Mail, MessageCircle, Pencil, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { dbNavegador } from "@/lib/db/cliente";
import { enderecoCliente, telefoneDigitos, totaisVazios, type TotaisCliente } from "@/lib/admin/clientes";
import { fmtDataNY } from "@/lib/admin/datas";
import { contaComoVenda, numeroPedido } from "@/lib/admin/pedidos";
import { iniciais } from "@/lib/admin/texto";
import type { Cliente, Pedido } from "@/lib/loja/tipos";
import { cn, formatUSD } from "@/lib/utils";
import { copiar, Folha, Mini } from "../dashboard/kit";
import { CanalMarca, StatusPedidoBadge } from "../pedidos/CanalMarca";
import { FormCliente } from "./FormCliente";

export type PedidoResumo = Pick<Pedido, "id" | "order_number" | "client_id" | "customer_email" | "channel" | "status" | "total" | "placed_at"> & {
  itens: { name: string; quantity: number }[];
};

export function DetalheCliente({
  cliente,
  totais,
  pedidos,
  emailsUsados,
  editarDeInicio,
  aoFechar,
  aoSalvar,
  aoApagar,
  avisar,
}: {
  cliente: Cliente | null;
  totais: TotaisCliente | undefined;
  pedidos: PedidoResumo[];
  emailsUsados: Map<string, string>;
  editarDeInicio: boolean;
  aoFechar: () => void;
  aoSalvar: (c: Cliente) => void;
  aoApagar: (id: string) => void;
  avisar: (m: string, t?: "ok" | "erro") => void;
}) {
  const [editando, setEditando] = useState(editarDeInicio || !cliente);
  const t = totais ?? totaisVazios();
  const novo = !cliente;

  const copia = async (texto: string, rotulo: string) => avisar((await copiar(texto)) ? `${rotulo} copiado.` : "Não deu para copiar.", "ok");

  const apagar = async () => {
    if (!cliente) return;
    if (!confirm(`Apagar ${cliente.name}? Os pedidos continuam, sem o vínculo.`)) return;
    const { error } = await dbNavegador().from("clients").delete().eq("id", cliente.id);
    if (error) return avisar(error.message, "erro");
    aoApagar(cliente.id);
  };

  const end = cliente ? enderecoCliente(cliente) : "";
  const fone = telefoneDigitos(cliente?.phone);
  const produtoTop = (() => {
    const m = new Map<string, number>();
    for (const p of pedidos) if (contaComoVenda(p.status)) for (const i of p.itens) m.set(i.name, (m.get(i.name) ?? 0) + i.quantity);
    return [...m.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  })();

  return (
    <Folha
      aberta
      aoFechar={aoFechar}
      titulo={novo ? "Novo cliente" : editando ? `Editar ${cliente.name}` : cliente.name}
      subtitulo={
        !novo && !editando ? (
          <span className="flex flex-wrap items-center gap-1.5">
            {t.origem ? (
              <>
                veio por <CanalMarca canal={t.origem} />
              </>
            ) : (
              cliente.source && <>veio por {cliente.source}</>
            )}
            <span>· cliente desde {fmtDataNY(t.primeira ?? cliente.created_at)}</span>
          </span>
        ) : undefined
      }
      largura="max-w-xl"
      rodape={
        !editando && cliente ? (
          <div className="flex gap-2">
            <Button variant="ghost" className="text-bad" onClick={apagar}>
              <Trash2 /> Apagar
            </Button>
            <div className="flex-1" />
            <Button variant="outline" asChild>
              <Link href={`/admin/pedidos?novo=1&cliente=${cliente.id}`}>
                <Plus /> Pedido
              </Link>
            </Button>
            <Button onClick={() => setEditando(true)}>
              <Pencil /> Editar
            </Button>
          </div>
        ) : undefined
      }
    >
      {editando ? (
        <FormCliente
          cliente={cliente}
          emailsUsados={emailsUsados}
          aoErro={(m) => avisar(m, "erro")}
          aoCancelar={() => (novo ? aoFechar() : setEditando(false))}
          aoSalvar={(c) => {
            aoSalvar(c);
            setEditando(false);
          }}
        />
      ) : (
        cliente && (
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-pill text-[16px] font-extrabold">{iniciais(cliente.name)}</span>
              <div className="min-w-0">
                <p className="truncate text-[17px] font-extrabold">{cliente.name}</p>
                <div className="flex flex-wrap gap-1">
                  {t.pedidos > 1 && <Badge variant="good">Recorrente</Badge>}
                  {(cliente.tags ?? []).map((tag) => (
                    <Badge key={tag} variant="muted">
                      {tag}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Mini rotulo="Total gasto" valor={formatUSD(t.total)} nota={t.cancelados ? "sem os cancelados" : undefined} />
              <Mini rotulo="Pedidos" valor={t.pedidos} nota={t.cancelados ? `+${t.cancelados} cancelado(s)` : undefined} />
              <Mini rotulo="Ticket médio" valor={formatUSD(t.pedidos ? t.total / t.pedidos : 0)} nota={produtoTop ? `mais comprado: ${produtoTop}` : undefined} />
              <Mini rotulo="Última compra" valor={t.ultima ? fmtDataNY(t.ultima) : "—"} />
            </div>

            <Bloco titulo="Contato">
              <Linha valor={cliente.email} vazio="Sem e-mail">
                {cliente.email && (
                  <>
                    <BotaoP onClick={() => copia(cliente.email!, "E-mail")} icone={Copy} rotulo="Copiar" />
                    <Button size="sm" variant="outline" asChild>
                      <a href={`mailto:${cliente.email}`}>
                        <Mail /> E-mail
                      </a>
                    </Button>
                  </>
                )}
              </Linha>
              <Linha valor={cliente.phone} vazio="Sem telefone" mono>
                {cliente.phone && <BotaoP onClick={() => copia(cliente.phone!, "Telefone")} icone={Copy} rotulo="Copiar" />}
                {fone.length >= 10 && (
                  <Button size="sm" variant="outline" asChild>
                    <a href={`https://wa.me/${fone}`} target="_blank" rel="noreferrer">
                      <MessageCircle /> WhatsApp
                    </a>
                  </Button>
                )}
              </Linha>
              {cliente.instagram && (
                <Linha valor={cliente.instagram} vazio="">
                  <Button size="sm" variant="outline" asChild>
                    <a href={`https://instagram.com/${cliente.instagram.replace(/^@/, "")}`} target="_blank" rel="noreferrer">
                      <AtSign /> Abrir
                    </a>
                  </Button>
                </Linha>
              )}
            </Bloco>

            <Bloco titulo="Endereço">
              <Linha valor={end || null} vazio="Sem endereço" multilinha>
                {end && <BotaoP onClick={() => copia(`${cliente.name}\n${end}`, "Endereço")} icone={Copy} rotulo="Copiar" />}
              </Linha>
            </Bloco>

            <Bloco titulo={`Pedidos (${pedidos.length})`}>
              {pedidos.length === 0 ? (
                <p className="text-[13px] italic text-muted">Nenhum pedido ainda.</p>
              ) : (
                <ul className="flex flex-col divide-y divide-line">
                  {pedidos.map((p) => (
                    <li key={p.id}>
                      <Link href={`/admin/pedidos?pedido=${p.id}`} className="flex items-start gap-3 py-2.5 hover:bg-surface-2/50">
                        <div className="min-w-0 flex-1">
                          <p className="flex items-center gap-1.5 text-[13px] font-semibold">
                            <span className="v2-mono">{numeroPedido(p.order_number)}</span> {fmtDataNY(p.placed_at)} <CanalMarca canal={p.channel} nome={false} />
                          </p>
                          <p className="line-clamp-2 text-[12px] text-muted">{p.itens.map((i) => `${i.quantity}× ${i.name}`).join(" + ") || "Sem itens"}</p>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <span className={cn("text-[13px] font-bold tabular-nums", !contaComoVenda(p.status) && "text-muted line-through")}>{formatUSD(Number(p.total))}</span>
                          <StatusPedidoBadge status={p.status} />
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Bloco>

            <Bloco titulo="Observações">
              <p className={cn("whitespace-pre-wrap text-[13px]", !cliente.notes && "italic text-muted")}>{cliente.notes || "Nenhuma observação"}</p>
            </Bloco>
          </div>
        )
      )}
    </Folha>
  );
}

function Bloco({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2.5 rounded-xl border border-line bg-surface px-4 py-3">
      <p className="v2-mono text-[10px] uppercase tracking-[0.14em] text-muted">{titulo}</p>
      {children}
    </div>
  );
}

function Linha({ valor, vazio, mono, multilinha, children }: { valor: string | null | undefined; vazio: string; mono?: boolean; multilinha?: boolean; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
      <span className={cn("min-w-[9rem] flex-1 break-words text-[13.5px]", valor ? "font-medium" : "italic text-muted", mono && valor && "v2-mono", multilinha && "whitespace-pre-line")}>{valor || vazio}</span>
      {children}
    </div>
  );
}

function BotaoP({ onClick, icone: Icone, rotulo }: { onClick: () => void; icone: React.ComponentType; rotulo: string }) {
  return (
    <Button size="sm" variant="outline" onClick={onClick}>
      <Icone /> {rotulo}
    </Button>
  );
}
