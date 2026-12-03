"use client";

/* Clients (Cosmetic admin-pages/Clients): totals from orders (orders, spent, last purchase, origin), search,
   origin filter, sort, quick filters, client card sheet, new client, CSV export. Starts empty. */

import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, Plus, Search, Users } from "lucide-react";
import { PageHeader } from "@/components/shell/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { dbNavegador } from "@/lib/db/cliente";
import { enderecoCliente, totaisPorCliente, totaisVazios } from "@/lib/admin/clientes";
import { diaNY, fmtDataNY, hojeNY, somarDias } from "@/lib/admin/datas";
import { casaBusca, iniciais, paraCsv } from "@/lib/admin/texto";
import type { Cliente } from "@/lib/loja/tipos";
import { formatUSD } from "@/lib/utils";
import { baixarArquivo, Carregando, Chip, EstadoVazio, ErroCarga, Seletor, useAvisos } from "../dashboard/kit";
import { CanalMarca } from "../pedidos/CanalMarca";
import { DetalheCliente, type PedidoResumo } from "./DetalheCliente";

const ORDENS = {
  nome: "Nome (A–Z)",
  gasto: "Maior gasto",
  pedidos: "Mais pedidos",
  ultima: "Compra mais recente",
  cadastro: "Cadastro mais recente",
} as const;
type Ordem = keyof typeof ORDENS;
type Rapido = "com" | "sem" | "recorrentes" | "30d";

export function Clientes({ clienteInicial }: { clienteInicial?: string | null }) {
  const { avisar, avisos } = useAvisos();
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [pedidos, setPedidos] = useState<PedidoResumo[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [busca, setBusca] = useState("");
  const [origem, setOrigem] = useState("");
  const [ordem, setOrdem] = useState<Ordem>("nome");
  const [rapido, setRapido] = useState<Rapido | null>(null);
  // Sheet: a client id, "novo", or closed.
  const [aberto, setAberto] = useState<string | null>(clienteInicial ?? null);

  const carregar = useCallback(async () => {
    const db = dbNavegador();
    const [c, p] = await Promise.all([
      db.from("clients").select("*").order("name"),
      db.from("orders").select("id, order_number, client_id, customer_email, channel, status, total, placed_at, itens:order_items(name, quantity)").order("placed_at", { ascending: false }),
    ]);
    setErro(c.error?.message ?? "");
    setClientes((c.data ?? []) as Cliente[]);
    setPedidos((p.data ?? []) as PedidoResumo[]);
    setCarregando(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- data fetching on mount
    carregar();
  }, [carregar]);

  const totais = useMemo(
    () => totaisPorCliente(clientes, pedidos.map((p) => ({ ...p, unidades: p.itens.reduce((s, i) => s + (Number(i.quantity) || 0), 0) }))),
    [clientes, pedidos]
  );
  const emails = useMemo(() => new Map(clientes.filter((c) => c.email).map((c) => [c.email!.trim().toLowerCase(), c.id])), [clientes]);
  const origemDe = useCallback((c: Cliente) => totais.get(c.id)?.origem ?? c.source ?? "", [totais]);
  const origens = useMemo(() => [...new Set(clientes.map(origemDe).filter(Boolean))].sort(), [clientes, origemDe]);
  const corte30 = useMemo(() => somarDias(hojeNY(), -29), []);

  const base = useMemo(
    () =>
      clientes.filter(
        (c) =>
          (!origem || origemDe(c) === origem) &&
          casaBusca(busca, [c.name, c.email, c.phone, c.instagram, c.city, c.state, c.zip, ...(c.tags ?? [])])
      ),
    [clientes, busca, origem, origemDe]
  );
  const testeRapido = useCallback(
    (c: Cliente, r: Rapido) => {
      const t = totais.get(c.id);
      if (r === "com") return !!t?.pedidos;
      if (r === "sem") return !t?.pedidos;
      if (r === "recorrentes") return (t?.pedidos ?? 0) > 1;
      return !!t?.ultima && diaNY(t.ultima) >= corte30;
    },
    [totais, corte30]
  );
  const visiveis = useMemo(() => {
    const l = rapido ? base.filter((c) => testeRapido(c, rapido)) : base;
    const t = (c: Cliente) => totais.get(c.id) ?? totaisVazios();
    const f: Record<Ordem, (a: Cliente, b: Cliente) => number> = {
      nome: (a, b) => a.name.localeCompare(b.name, "en"),
      gasto: (a, b) => t(b).total - t(a).total,
      pedidos: (a, b) => t(b).pedidos - t(a).pedidos,
      ultima: (a, b) => (t(b).ultima ?? "").localeCompare(t(a).ultima ?? ""),
      cadastro: (a, b) => b.created_at.localeCompare(a.created_at),
    };
    return [...l].sort(f[ordem]);
  }, [base, rapido, testeRapido, totais, ordem]);

  const exportar = () => {
    const cab = ["Nome", "E-mail", "Telefone", "Instagram", "Endereço", "Origem", "Etiquetas", "Pedidos", "Total gasto", "Última compra", "Cadastro"];
    const linhas = visiveis.map((c) => {
      const t = totais.get(c.id) ?? totaisVazios();
      return [c.name, c.email, c.phone, c.instagram, enderecoCliente(c).replace(/\n/g, ", "), origemDe(c), (c.tags ?? []).join("; "), t.pedidos, t.total.toFixed(2), t.ultima ? fmtDataNY(t.ultima) : "", fmtDataNY(c.created_at)];
    });
    baixarArquivo(`clientes-${hojeNY()}.csv`, paraCsv([cab, ...linhas]));
  };

  const atual = aberto && aberto !== "novo" ? (clientes.find((c) => c.id === aberto) ?? null) : null;
  const pedidosDe = (c: Cliente) => {
    const email = c.email?.trim().toLowerCase();
    return pedidos.filter((p) => p.client_id === c.id || (!p.client_id && email && p.customer_email?.trim().toLowerCase() === email));
  };

  return (
    <div>
      {avisos}
      <PageHeader
        eyebrow="Vendas"
        title="Clientes"
        description="Quem compra de você, em todos os canais. Total gasto e última compra vêm dos pedidos."
        actions={
          <>
            {clientes.length > 0 && (
              <Button variant="outline" onClick={exportar} className="max-md:hidden">
                <Download /> Exportar CSV
              </Button>
            )}
            <Button onClick={() => setAberto("novo")}>
              <Plus /> Novo cliente
            </Button>
          </>
        }
      />
      {erro && <ErroCarga mensagem={erro} aoTentar={carregar} />}
      {carregando ? (
        <Carregando />
      ) : clientes.length === 0 ? (
        <EstadoVazio
          icone={Users}
          titulo="Nenhum cliente ainda"
          acao={
            <Button onClick={() => setAberto("novo")}>
              <Plus /> Cadastrar primeiro cliente
            </Button>
          }
        >
          Os clientes entram sozinhos quando você lança um pedido (opção “Salvar em Clientes”), ou cadastre aqui quem comprou na feira ou pelo Instagram.
        </EstadoVazio>
      ) : (
        <>
          <div className="mb-3 flex flex-col gap-2 md:flex-row md:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Nome, e-mail, telefone, cidade ou etiqueta" className="pl-8" />
            </div>
            <div className="flex gap-2">
              {origens.length > 0 && (
                <Seletor value={origem} onChange={(e) => setOrigem(e.target.value)} className="min-w-0 flex-1 md:w-40">
                  <option value="">Todas as origens</option>
                  {origens.map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </Seletor>
              )}
              <Seletor value={ordem} onChange={(e) => setOrdem(e.target.value as Ordem)} className="min-w-0 flex-1 md:w-48">
                {(Object.keys(ORDENS) as Ordem[]).map((o) => (
                  <option key={o} value={o}>
                    {ORDENS[o]}
                  </option>
                ))}
              </Seletor>
            </div>
          </div>
          <div className="v2-noscrollbar -mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
            <Chip ativo={rapido === null} onClick={() => setRapido(null)} conta={base.length}>
              Todos
            </Chip>
            {(
              [
                ["com", "Com pedidos"],
                ["recorrentes", "Recorrentes"],
                ["30d", "Compraram em 30 dias"],
                ["sem", "Sem pedidos"],
              ] as [Rapido, string][]
            ).map(([id, rotulo]) => (
              <Chip key={id} ativo={rapido === id} onClick={() => setRapido(rapido === id ? null : id)} conta={base.filter((c) => testeRapido(c, id)).length}>
                {rotulo}
              </Chip>
            ))}
          </div>

          {visiveis.length === 0 ? (
            <p className="rounded-xl border border-dashed border-line bg-surface py-10 text-center text-[13px] text-muted">Nenhum cliente com esses filtros.</p>
          ) : (
            <>
              <ul className="flex flex-col gap-2 md:hidden">
                {visiveis.map((c) => {
                  const t = totais.get(c.id) ?? totaisVazios();
                  return (
                    <li key={c.id}>
                      <button type="button" onClick={() => setAberto(c.id)} className="flex w-full items-center gap-3 rounded-xl border border-line bg-surface p-3 text-left">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-pill text-[13px] font-extrabold">{iniciais(c.name)}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[14px] font-bold">{c.name}</span>
                          <span className="block truncate text-[12px] text-muted">{c.email || c.phone || c.instagram || "Sem contato"}</span>
                        </span>
                        <span className="text-right">
                          <span className="block text-[13px] font-bold tabular-nums">{formatUSD(t.total)}</span>
                          <span className="text-[11px] text-muted">{t.pedidos} pedido(s)</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <div className="hidden overflow-hidden rounded-xl border border-line bg-surface md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Cliente</TableHead>
                      <TableHead>Contato</TableHead>
                      <TableHead>Local</TableHead>
                      <TableHead>Origem</TableHead>
                      <TableHead className="text-right">Pedidos</TableHead>
                      <TableHead className="text-right">Total gasto</TableHead>
                      <TableHead>Última compra</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visiveis.map((c) => {
                      const t = totais.get(c.id) ?? totaisVazios();
                      const o = origemDe(c);
                      return (
                        <TableRow key={c.id} className="cursor-pointer" onClick={() => setAberto(c.id)}>
                          <TableCell>
                            <span className="flex items-center gap-2.5">
                              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-pill text-[11.5px] font-extrabold">{iniciais(c.name)}</span>
                              <span className="min-w-0">
                                <span className="block max-w-[200px] truncate font-bold">{c.name}</span>
                                {(c.tags ?? []).length > 0 && <span className="block max-w-[200px] truncate text-[11px] text-muted">{c.tags.join(", ")}</span>}
                              </span>
                            </span>
                          </TableCell>
                          <TableCell className="max-w-[220px] text-[12.5px]">
                            <span className="block truncate">{c.email || "—"}</span>
                            <span className="v2-mono block truncate text-[11px] text-muted">{c.phone || c.instagram || ""}</span>
                          </TableCell>
                          <TableCell className="text-[12.5px]">{[c.city, c.state].filter(Boolean).join(", ") || "—"}</TableCell>
                          <TableCell>{t.origem ? <CanalMarca canal={t.origem} /> : <span className="text-[12.5px] text-muted">{o || "—"}</span>}</TableCell>
                          <TableCell className="text-right tabular-nums">{t.pedidos}</TableCell>
                          <TableCell className="text-right font-bold tabular-nums">{formatUSD(t.total)}</TableCell>
                          <TableCell className="text-[12.5px]">{t.ultima ? fmtDataNY(t.ultima) : "—"}</TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
              <p className="mt-2 text-[12px] text-muted">
                {visiveis.length} de {clientes.length} cliente(s)
              </p>
            </>
          )}
        </>
      )}

      {!carregando && aberto && (aberto === "novo" || atual) && (
        <DetalheCliente
          key={aberto}
          cliente={atual}
          totais={atual ? totais.get(atual.id) : undefined}
          pedidos={atual ? pedidosDe(atual) : []}
          emailsUsados={emails}
          editarDeInicio={aberto === "novo"}
          aoFechar={() => setAberto(null)}
          avisar={avisar}
          aoSalvar={(c) => {
            setClientes((l) => (l.some((x) => x.id === c.id) ? l.map((x) => (x.id === c.id ? c : x)) : [...l, c].sort((a, b) => a.name.localeCompare(b.name))));
            avisar(aberto === "novo" ? "Cliente cadastrado." : "Cliente salvo.");
            if (aberto === "novo") setAberto(c.id);
          }}
          aoApagar={(id) => {
            setClientes((l) => l.filter((x) => x.id !== id));
            setAberto(null);
            avisar("Cliente apagado.");
          }}
        />
      )}
    </div>
  );
}
