"use client";

/* Newsletter sign-ups from the store: search, sign-ups per source, copy all e-mails, CSV, remove. */

import { useCallback, useEffect, useMemo, useState } from "react";
import { Copy, Download, ExternalLink, Mail, Search, Trash2 } from "lucide-react";
import { PageHeader, Stat } from "@/components/shell/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { dbNavegador } from "@/lib/db/cliente";
import { diaNY, fmtDataNY, hojeNY, somarDias } from "@/lib/admin/datas";
import { casaBusca, paraCsv } from "@/lib/admin/texto";
import { baixarArquivo, Carregando, Chip, copiar, EstadoVazio, ErroCarga, useAvisos } from "../dashboard/kit";

type Inscrito = { email: string; source: string | null; created_at: string };

export function Newsletter() {
  const { avisar, avisos } = useAvisos();
  const [lista, setLista] = useState<Inscrito[]>([]);
  const [clientes, setClientes] = useState<Set<string>>(new Set());
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [busca, setBusca] = useState("");
  const [fonte, setFonte] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    const db = dbNavegador();
    const [n, c] = await Promise.all([db.from("newsletter_subscribers").select("*").order("created_at", { ascending: false }), db.from("clients").select("email")]);
    setErro(n.error?.message ?? "");
    setLista((n.data ?? []) as Inscrito[]);
    setClientes(new Set(((c.data ?? []) as { email: string | null }[]).map((x) => x.email?.trim().toLowerCase() ?? "").filter(Boolean)));
    setCarregando(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- data fetching on mount
    carregar();
  }, [carregar]);

  const fontes = useMemo(() => {
    const m = new Map<string, number>();
    for (const i of lista) m.set(i.source || "site", (m.get(i.source || "site") ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [lista]);
  const visiveis = lista.filter((i) => (!fonte || (i.source || "site") === fonte) && casaBusca(busca, [i.email, i.source]));
  const corte = somarDias(hojeNY(), -29);
  const ultimos30 = lista.filter((i) => diaNY(i.created_at) >= corte).length;
  const compraram = lista.filter((i) => clientes.has(i.email.trim().toLowerCase())).length;

  const remover = async (i: Inscrito) => {
    if (!confirm(`Tirar ${i.email} da newsletter?`)) return;
    const { error } = await dbNavegador().from("newsletter_subscribers").delete().eq("email", i.email);
    if (error) return avisar(error.message, "erro");
    setLista((l) => l.filter((x) => x.email !== i.email));
  };

  return (
    <div>
      {avisos}
      <PageHeader
        eyebrow="Site"
        title="Newsletter"
        description="Quem se inscreveu na loja para receber novidades e cupons."
        actions={
          lista.length > 0 && (
            <>
              <Button variant="outline" onClick={async () => avisar((await copiar(visiveis.map((i) => i.email).join(", "))) ? `${visiveis.length} e-mail(s) copiados.` : "Não deu para copiar.")}>
                <Copy /> Copiar e-mails
              </Button>
              <Button variant="outline" onClick={() => baixarArquivo(`newsletter-${hojeNY()}.csv`, paraCsv([["email", "source", "subscribed"], ...visiveis.map((i) => [i.email, i.source, fmtDataNY(i.created_at)])]))}>
                <Download /> CSV
              </Button>
            </>
          )
        }
      />
      {erro && <ErroCarga mensagem={erro} aoTentar={carregar} />}
      {carregando ? (
        <Carregando />
      ) : lista.length === 0 ? (
        <EstadoVazio
          icone={Mail}
          titulo="Nenhum inscrito ainda"
          acao={
            <Button variant="outline" asChild>
              <a href="/" target="_blank" rel="noreferrer">
                <ExternalLink /> Ver a loja
              </a>
            </Button>
          }
        >
          O campo de newsletter fica no rodapé da loja. Os e-mails aparecem aqui para você exportar para o seu programa de e-mail.
        </EstadoVazio>
      ) : (
        <>
          <div className="mb-4 grid grid-cols-3 gap-3">
            <Stat label="Inscritos" value={lista.length} />
            <Stat label="Últimos 30 dias" value={ultimos30} />
            <Stat label="Já compraram" value={compraram} hint="e-mail também em Clientes" />
          </div>
          <div className="mb-3 flex flex-col gap-2 md:flex-row md:items-center">
            <div className="v2-noscrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 md:mx-0 md:px-0">
              <Chip ativo={fonte === null} onClick={() => setFonte(null)} conta={lista.length}>
                Todas as origens
              </Chip>
              {fontes.map(([f, n]) => (
                <Chip key={f} ativo={fonte === f} onClick={() => setFonte(fonte === f ? null : f)} conta={n}>
                  {f}
                </Chip>
              ))}
            </div>
            <div className="relative md:ml-auto md:w-72">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar e-mail" className="pl-8" />
            </div>
          </div>
          <div className="overflow-hidden rounded-xl border border-line bg-surface">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>E-mail</TableHead>
                  <TableHead className="max-sm:hidden">Origem</TableHead>
                  <TableHead>Desde</TableHead>
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {visiveis.map((i) => (
                  <TableRow key={i.email}>
                    <TableCell className="max-w-[220px]">
                      <a href={`mailto:${i.email}`} className="block truncate font-semibold hover:underline">
                        {i.email}
                      </a>
                      {clientes.has(i.email.trim().toLowerCase()) && <span className="text-[11px] text-good">cliente</span>}
                    </TableCell>
                    <TableCell className="text-[12.5px] text-muted max-sm:hidden">{i.source || "site"}</TableCell>
                    <TableCell className="whitespace-nowrap text-[12.5px]">{fmtDataNY(i.created_at)}</TableCell>
                    <TableCell>
                      <button type="button" onClick={() => remover(i)} className="text-muted hover:text-bad" aria-label={`Tirar ${i.email}`}>
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {!visiveis.length && <p className="py-8 text-center text-[13px] text-muted">Nenhum e-mail com essa busca.</p>}
          </div>
        </>
      )}
    </div>
  );
}
