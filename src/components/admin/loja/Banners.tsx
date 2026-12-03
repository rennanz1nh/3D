"use client";
/* eslint-disable @next/next/no-img-element */

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ImageUp, Loader2, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { dbNavegador } from "@/lib/db/cliente";
import type { Banner } from "@/lib/loja/tipos";

const LUGARES: { id: Banner["placement"]; nome: string; dica: string }[] = [
  { id: "hero", nome: "Topo (hero)", dica: "carrossel no topo da home · 1920 × 800 px" },
  { id: "mid", nome: "Meio da página", dica: "faixa entre as seções · 1600 × 500 px" },
  { id: "popup", nome: "Pop-up", dica: "janela ao entrar na loja · 800 × 800 px" },
];

type Form = Omit<Banner, "id" | "sort_order"> & { id?: string; sort_order?: number };
const VAZIO: Form = { placement: "hero", title: "", subtitle: "", cta: "Shop now", link_url: "/", image_url: "", active: true };
const BUCKET = "prophecy-3d";

export function Banners() {
  const [lista, setLista] = useState<Banner[] | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const arquivo = useRef<HTMLInputElement>(null);

  const carregar = useCallback(async () => {
    const { data, error } = await dbNavegador().from("banners").select("*").order("placement").order("sort_order");
    if (error) setErro(error.message);
    setLista((data ?? []) as Banner[]);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void carregar();
  }, [carregar]);

  const enviarImagem = async (f: File) => {
    if (!form) return;
    if (!f.type.startsWith("image/")) return setErro("Escolha uma imagem (JPG, PNG ou WebP).");
    if (f.size > 8 * 1024 * 1024) return setErro("Imagem acima de 8 MB: reduza antes de enviar.");
    setOcupado("upload");
    setErro(null);
    const ext = (f.name.split(".").pop() ?? "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
    const caminho = `loja/banners/${crypto.randomUUID()}.${ext}`;
    const st = dbNavegador().storage.from(BUCKET);
    const { error } = await st.upload(caminho, f, { contentType: f.type, cacheControl: "31536000", upsert: false });
    setOcupado(null);
    if (error) return setErro(`Não consegui enviar a imagem: ${error.message}`);
    setForm({ ...form, image_url: st.getPublicUrl(caminho).data.publicUrl });
  };

  const salvar = async () => {
    if (!form) return;
    if (!form.image_url && !form.title?.trim()) return setErro("O banner precisa de imagem ou título.");
    const link = form.link_url?.trim() || null;
    if (link && !link.startsWith("/") && !/^https:\/\//.test(link)) return setErro("O link deve começar com / (página da loja) ou https://");
    setOcupado("salvar");
    setErro(null);
    const linha = {
      placement: form.placement,
      title: form.title?.trim() || null,
      subtitle: form.subtitle?.trim() || null,
      cta: form.cta?.trim() || null,
      link_url: link,
      image_url: form.image_url || null,
      active: form.active,
      sort_order: form.sort_order ?? Math.max(0, ...(lista ?? []).filter((b) => b.placement === form.placement).map((b) => b.sort_order + 1)),
    };
    const db = dbNavegador();
    const { error } = form.id ? await db.from("banners").update(linha).eq("id", form.id) : await db.from("banners").insert(linha);
    setOcupado(null);
    if (error) return setErro(error.message);
    setForm(null);
    void carregar();
  };

  const apagar = async (b: Banner) => {
    if (!confirm("Apagar este banner?")) return;
    setOcupado(b.id);
    const { error } = await dbNavegador().from("banners").delete().eq("id", b.id);
    // Remove our own uploaded image too (only files under loja/banners/ of our bucket).
    const marca = `/storage/v1/object/public/${BUCKET}/`;
    if (!error && b.image_url?.includes(`${marca}loja/banners/`)) {
      await dbNavegador().storage.from(BUCKET).remove([b.image_url.split(marca)[1]]);
    }
    setOcupado(null);
    if (error) setErro(error.message);
    else void carregar();
  };

  const alternar = async (b: Banner) => {
    setOcupado(b.id);
    const { error } = await dbNavegador().from("banners").update({ active: !b.active }).eq("id", b.id);
    setOcupado(null);
    if (error) setErro(error.message);
    else setLista((l) => l?.map((x) => (x.id === b.id ? { ...x, active: !b.active } : x)) ?? null);
  };

  /** Swaps with the neighbour in the same placement (renumbers 0..n so equal orders never stall). */
  const mover = async (b: Banner, dir: -1 | 1) => {
    const grupo = (lista ?? []).filter((x) => x.placement === b.placement).sort((x, y) => x.sort_order - y.sort_order);
    const i = grupo.findIndex((x) => x.id === b.id);
    const j = i + dir;
    if (j < 0 || j >= grupo.length) return;
    [grupo[i], grupo[j]] = [grupo[j], grupo[i]];
    setOcupado(b.id);
    const db = dbNavegador();
    const mudancas = grupo.map((x, k) => ({ id: x.id, sort_order: k })).filter((x) => grupo.find((g) => g.id === x.id)!.sort_order !== x.sort_order);
    for (const m of mudancas) {
      const { error } = await db.from("banners").update({ sort_order: m.sort_order }).eq("id", m.id);
      if (error) {
        setErro(error.message);
        break;
      }
    }
    setOcupado(null);
    void carregar();
  };

  return (
    <section>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-[15px] font-bold">Banners</h2>
        {!form && (
          <Button size="sm" onClick={() => setForm({ ...VAZIO })}>
            <Plus /> Novo banner
          </Button>
        )}
      </div>
      {erro && <p className="mb-3 rounded-lg bg-bad-bg px-3.5 py-2.5 text-[13px] text-bad">{erro}</p>}

      {form && (
        <div className="mb-4 rounded-xl border border-line bg-surface p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-[14px] font-bold">{form.id ? "Editar banner" : "Novo banner"}</h3>
            <Button variant="ghost" size="icon" aria-label="Fechar" onClick={() => setForm(null)}>
              <X />
            </Button>
          </div>
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label htmlFor="b-lugar">Onde aparece</Label>
                <select
                  id="b-lugar"
                  value={form.placement}
                  onChange={(e) => setForm({ ...form, placement: e.target.value as Banner["placement"], sort_order: undefined })}
                  className="mt-1 flex h-9 w-full rounded-md border border-line bg-surface px-2.5 text-[13.5px] text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flag"
                >
                  {LUGARES.map((l) => <option key={l.id} value={l.id}>{l.nome} — {l.dica}</option>)}
                </select>
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="b-titulo">Título (inglês)</Label>
                <Input id="b-titulo" value={form.title ?? ""} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Holiday Collection" className="mt-1" />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="b-sub">Subtítulo</Label>
                <Input id="b-sub" value={form.subtitle ?? ""} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} placeholder="Made to order in Florida" className="mt-1" />
              </div>
              <div>
                <Label htmlFor="b-cta">Botão</Label>
                <Input id="b-cta" value={form.cta ?? ""} onChange={(e) => setForm({ ...form, cta: e.target.value })} className="mt-1" />
              </div>
              <div>
                <Label htmlFor="b-link">Link</Label>
                <Input id="b-link" value={form.link_url ?? ""} onChange={(e) => setForm({ ...form, link_url: e.target.value })} placeholder="/collections/holiday" className="mt-1" />
              </div>
              <label className="flex items-center gap-2 text-[13px] sm:col-span-2">
                <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} className="h-4 w-4 accent-[var(--v2-flag)]" />
                Ativo na loja
              </label>
            </div>
            <div>
              <Label>Imagem</Label>
              <div className="mt-1 flex aspect-[12/5] items-center justify-center overflow-hidden rounded-lg border border-dashed border-line bg-surface-2">
                {form.image_url ? <img src={form.image_url} alt="" className="h-full w-full object-cover" /> : <span className="text-[12.5px] text-muted">sem imagem</span>}
              </div>
              <input ref={arquivo} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => e.target.files?.[0] && enviarImagem(e.target.files[0])} />
              <div className="mt-2 flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => arquivo.current?.click()} disabled={ocupado === "upload"}>
                  {ocupado === "upload" ? <Loader2 className="animate-spin" /> : <ImageUp />}
                  {form.image_url ? "Trocar imagem" : "Enviar imagem"}
                </Button>
                {form.image_url && (
                  <Button size="sm" variant="ghost" onClick={() => setForm({ ...form, image_url: "" })}>
                    Remover
                  </Button>
                )}
              </div>
              <p className="mt-1 text-[11.5px] text-muted">{LUGARES.find((l) => l.id === form.placement)?.dica}. Até 8 MB.</p>
            </div>
          </div>
          <div className="mt-4 flex gap-2">
            <Button onClick={salvar} disabled={ocupado !== null}>
              {ocupado === "salvar" ? <Loader2 className="animate-spin" /> : <Save />}
              Salvar banner
            </Button>
            <Button variant="outline" onClick={() => setForm(null)}>Cancelar</Button>
          </div>
        </div>
      )}

      {lista === null ? (
        <p className="flex items-center gap-2 text-[13px] text-muted"><Loader2 className="h-4 w-4 animate-spin" /> Carregando…</p>
      ) : (
        <div className="space-y-4">
          {LUGARES.map((l) => {
            const grupo = lista.filter((b) => b.placement === l.id).sort((a, b) => a.sort_order - b.sort_order);
            return (
              <div key={l.id} className="overflow-hidden rounded-xl border border-line bg-surface">
                <div className="flex items-center justify-between border-b border-line px-4 py-2">
                  <p className="text-[13px] font-bold">{l.nome}</p>
                  <span className="text-[11.5px] text-muted">{grupo.length} banner(s)</span>
                </div>
                {grupo.map((b, i) => (
                  <div key={b.id} className="flex flex-col gap-2 border-b border-line px-4 py-3 last:border-0 sm:flex-row sm:items-center sm:gap-3">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <div className="h-12 w-24 shrink-0 overflow-hidden rounded-md border border-line bg-surface-2">
                        {b.image_url && <img src={b.image_url} alt="" className="h-full w-full object-cover" />}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-[13.5px] font-semibold">{b.title || "(sem título)"}</p>
                        <p className="truncate text-[12px] text-muted">{[b.subtitle, b.link_url].filter(Boolean).join(" · ") || "—"}</p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button onClick={() => alternar(b)} disabled={ocupado === b.id} className="mr-1">
                        <Badge variant={b.active ? "good" : "muted"}>{b.active ? "ativo" : "oculto"}</Badge>
                      </button>
                      <Button variant="ghost" size="icon" aria-label="Subir" onClick={() => mover(b, -1)} disabled={i === 0 || ocupado !== null}><ArrowUp /></Button>
                      <Button variant="ghost" size="icon" aria-label="Descer" onClick={() => mover(b, 1)} disabled={i === grupo.length - 1 || ocupado !== null}><ArrowDown /></Button>
                      <Button variant="ghost" size="icon" aria-label="Editar" onClick={() => setForm({ ...b })}><Pencil /></Button>
                      <Button variant="ghost" size="icon" aria-label="Apagar" onClick={() => apagar(b)} disabled={ocupado !== null}><Trash2 /></Button>
                    </div>
                  </div>
                ))}
                {!grupo.length && <p className="px-4 py-4 text-[12.5px] text-muted">Nenhum banner aqui.</p>}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
