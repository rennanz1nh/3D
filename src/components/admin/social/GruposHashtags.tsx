"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Loader2, Plus, RotateCcw, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GRUPOS_PADRAO, limparHashtags, linhaHashtags, MAX_HASHTAGS_IG, type GrupoHashtag } from "@/lib/social/hashtags";
import { cn } from "@/lib/utils";
import { AreaTexto, Aviso, copiar } from "@/components/admin/create/bits";
import { carregarGrupos, salvarGrupos } from "./dados";

/** Editable copy of a group: the tags stay as typed text until saved. */
type Edicao = { id: string; nome: string; texto: string };

const paraEdicao = (g: GrupoHashtag): Edicao => ({ id: g.id, nome: g.nome, texto: linhaHashtags(g.tags) });
const tagsDoTexto = (t: string) => limparHashtags(t.split(/[\s,;]+/), 60);
const novoId = () => `grupo-${Date.now().toString(36)}`;

export function GruposHashtags() {
  const [grupos, setGrupos] = useState<Edicao[] | null>(null);
  const [sujo, setSujo] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [copiado, setCopiado] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    carregarGrupos()
      .then((g) => vivo && setGrupos(g.map(paraEdicao)))
      .catch((e) => {
        if (!vivo) return;
        setErro((e as Error).message);
        setGrupos(GRUPOS_PADRAO.map(paraEdicao));
      });
    return () => {
      vivo = false;
    };
  }, []);

  useEffect(() => {
    if (!sujo) return;
    const aviso = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", aviso);
    return () => window.removeEventListener("beforeunload", aviso);
  }, [sujo]);

  const mudar = (lista: Edicao[]) => {
    setGrupos(lista);
    setSujo(true);
    setAviso("");
  };
  const editar = (id: string, p: Partial<Edicao>) => grupos && mudar(grupos.map((g) => (g.id === id ? { ...g, ...p } : g)));

  const salvar = async () => {
    if (!grupos) return;
    setSalvando(true);
    setErro("");
    try {
      const limpos: GrupoHashtag[] = grupos.map((g, i) => ({ id: g.id, nome: g.nome.trim() || `Grupo ${i + 1}`, tags: tagsDoTexto(g.texto) }));
      await salvarGrupos(limpos);
      setGrupos(limpos.map(paraEdicao));
      setSujo(false);
      setAviso("Grupos salvos. Eles aparecem no editor de posts e no passo 4 do Create.");
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setSalvando(false);
    }
  };

  if (!grupos) {
    return (
      <div className="flex items-center gap-2 py-10 text-muted">
        <Loader2 className="h-4 w-4 animate-spin" /> Carregando…
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[13px] text-muted">
          Grupos prontos para somar à legenda (o Instagram aceita até {MAX_HASHTAGS_IG} hashtags por post). Escreva as tags separadas por espaço; o “#” é opcional.
        </p>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              if (confirm("Trocar todos os grupos pelos grupos padrão? As mudanças só valem depois de salvar.")) mudar(GRUPOS_PADRAO.map(paraEdicao));
            }}
          >
            <RotateCcw /> Padrão
          </Button>
          <Button type="button" variant="outline" onClick={() => mudar([...grupos, { id: novoId(), nome: "Novo grupo", texto: "" }])}>
            <Plus /> Grupo
          </Button>
          <Button type="button" onClick={salvar} disabled={!sujo || salvando}>
            {salvando ? <Loader2 className="animate-spin" /> : <Save />} Salvar
          </Button>
        </div>
      </div>
      {erro && <Aviso tom="erro">{erro}</Aviso>}
      {aviso && <Aviso tom="bom">{aviso}</Aviso>}
      {sujo && !aviso && <Aviso tom="atencao">Há mudanças não salvas.</Aviso>}

      {grupos.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line p-8 text-center text-[13px] text-muted">Nenhum grupo. Crie um ou volte aos grupos padrão.</p>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {grupos.map((g) => {
            const tags = tagsDoTexto(g.texto);
            const n = tags.length;
            return (
              <div key={g.id} className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-3">
                <div className="flex items-center gap-2">
                  <Input value={g.nome} onChange={(e) => editar(g.id, { nome: e.target.value })} aria-label="Nome do grupo" className="font-semibold" />
                  <span className={cn("v2-mono shrink-0 text-[11px]", n > MAX_HASHTAGS_IG ? "font-bold text-bad" : "text-muted")}>{n} tags</span>
                </div>
                <AreaTexto rows={4} value={g.texto} onChange={(e) => editar(g.id, { texto: e.target.value })} placeholder="#3dprinting #bambulab #giftideas" aria-label={`Hashtags de ${g.nome}`} />
                {n > MAX_HASHTAGS_IG && <p className="text-[11.5px] text-bad">Mais de {MAX_HASHTAGS_IG}: no post, só as primeiras entram.</p>}
                <div className="flex flex-wrap justify-end gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={!n}
                    onClick={async () => {
                      await copiar(linhaHashtags(tags));
                      setCopiado(g.id);
                      setTimeout(() => setCopiado((c) => (c === g.id ? null : c)), 1500);
                    }}
                  >
                    {copiado === g.id ? <Check /> : <Copy />} Copiar
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-bad"
                    onClick={() => {
                      if (confirm(`Apagar o grupo “${g.nome}”?`)) mudar(grupos.filter((x) => x.id !== g.id));
                    }}
                  >
                    <Trash2 /> Apagar
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
