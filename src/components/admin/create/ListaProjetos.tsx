"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ImageOff, Loader2, Plus, Search, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BUCKET } from "@/lib/arquivos";
import { dbNavegador } from "@/lib/db/cliente";
import type { ProjetoCreate } from "@/lib/loja/tipos";
import { NOME_SITE, detectarSite } from "@/lib/create/campos";
import { avaliarLicenca } from "@/lib/create/licenca";
import { fmtData } from "@/lib/utils";
import { Aviso } from "./bits";
import { ROTULO_STATUS_PROJETO } from "./projeto";

type Linha = Pick<ProjetoCreate, "id" | "title" | "source_url" | "base_image" | "arts" | "status" | "product_id" | "updated_at"> & { source_data: { licenca?: string } };

export function ListaProjetos() {
  const [lista, setLista] = useState<Linha[] | null>(null);
  const [erro, setErro] = useState("");
  const [busca, setBusca] = useState("");
  const [apagando, setApagando] = useState<string | null>(null);

  useEffect(() => {
    dbNavegador()
      .from("create_projects")
      .select("id,title,source_url,base_image,arts,status,product_id,updated_at,source_data")
      .order("updated_at", { ascending: false })
      .limit(300)
      .then(({ data, error }) => {
        if (error) setErro(error.message);
        setLista((data ?? []) as Linha[]);
      });
  }, []);

  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return (lista ?? []).filter((p) => !q || p.title.toLowerCase().includes(q) || (p.source_url ?? "").toLowerCase().includes(q));
  }, [lista, busca]);

  const apagar = async (p: Linha) => {
    if (!window.confirm(`Apagar o projeto “${p.title}” e as artes dele? O produto da loja (se houver) continua.`)) return;
    setApagando(p.id);
    try {
      const db = dbNavegador();
      const pasta = `create/${p.id}`;
      const { data: arquivos } = await db.storage.from(BUCKET).list(pasta, { limit: 1000 });
      if (arquivos?.length) await db.storage.from(BUCKET).remove(arquivos.map((a) => `${pasta}/${a.name}`));
      const { error } = await db.from("create_projects").delete().eq("id", p.id);
      if (error) throw new Error(error.message);
      setLista((l) => (l ?? []).filter((x) => x.id !== p.id));
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setApagando(null);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative sm:w-80">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar projeto" className="pl-9" />
        </div>
        <Button asChild>
          <Link href="/admin/create">
            <Plus /> Novo projeto
          </Link>
        </Button>
      </div>
      {erro && <Aviso tom="erro">{erro}</Aviso>}
      {lista === null ? (
        <div className="flex items-center gap-2 py-10 text-muted">
          <Loader2 className="h-4 w-4 animate-spin" /> Carregando…
        </div>
      ) : filtrados.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line p-10 text-center text-[13px] text-muted">
          {lista.length ? "Nenhum projeto com essa busca." : "Nenhum projeto ainda. Comece colando um link na Esteira 3D."}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {filtrados.map((p) => {
            const capa = (Array.isArray(p.arts) && p.arts[0]?.url) || p.base_image;
            const lic = avaliarLicenca(p.source_data?.licenca);
            return (
              <div key={p.id} className="flex overflow-hidden rounded-xl border border-line bg-surface">
                <Link href={`/admin/create?p=${p.id}`} className="block w-28 shrink-0 bg-surface-2 sm:w-32">
                  {capa ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={capa} alt="" className="h-full w-full object-cover" loading="lazy" />
                  ) : (
                    <span className="grid h-full min-h-28 place-items-center text-muted">
                      <ImageOff className="h-5 w-5" />
                    </span>
                  )}
                </Link>
                <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-3">
                  <Link href={`/admin/create?p=${p.id}`} className="line-clamp-2 text-[14px] font-bold leading-tight hover:underline">
                    {p.title}
                  </Link>
                  <div className="flex flex-wrap gap-1">
                    <Badge variant={p.product_id ? "good" : "muted"}>{ROTULO_STATUS_PROJETO[p.status] ?? p.status}</Badge>
                    {p.source_url && <Badge variant="outline">{NOME_SITE[detectarSite(p.source_url)]}</Badge>}
                    {lic.nivel === "proibida" && <Badge variant="bad">licença</Badge>}
                  </div>
                  <p className="text-[11.5px] text-muted">
                    {Array.isArray(p.arts) ? p.arts.length : 0} artes · {fmtData(p.updated_at.slice(0, 10))}
                  </p>
                  <div className="mt-auto flex justify-end">
                    <Button type="button" size="sm" variant="ghost" className="hover:text-bad" onClick={() => apagar(p)} disabled={apagando === p.id}>
                      {apagando === p.id ? <Loader2 className="animate-spin" /> : <Trash2 />} Apagar
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
