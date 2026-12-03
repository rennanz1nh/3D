"use client";

import { useEffect, useState, useTransition } from "react";
import { Check, Copy, Hash, Loader2, Sparkles } from "lucide-react";
import { gerarCopyIA } from "@/app/admin/create/acoes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { avisosCopy, LIMITE_TAG, LIMITE_TITULO, limparTags, MAX_HASHTAGS, QTD_BULLETS, QTD_TAGS, type CopyProjeto } from "@/lib/create/copy";
import type { DadosFonte } from "@/lib/create/campos";
import { extrairHashtags, legendaCompleta, linhaHashtags, somarGrupo, type GrupoHashtag } from "@/lib/social/hashtags";
import { cn } from "@/lib/utils";
import { carregarGrupos } from "@/components/admin/social/dados";
import { AreaTexto, Aviso, Campo, Contador, copiar, Passo } from "./bits";
import { jpegDataUrl, type Desenhavel } from "./imagens";

function BotaoCopiar({ texto, rotulo = "Copiar" }: { texto: string; rotulo?: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-muted hover:text-ink"
      onClick={async () => {
        if (await copiar(texto)) {
          setOk(true);
          setTimeout(() => setOk(false), 1500);
        }
      }}
    >
      {ok ? <Check className="h-3.5 w-3.5 text-good" /> : <Copy className="h-3.5 w-3.5" />} {ok ? "Copiado" : rotulo}
    </button>
  );
}

export function PassoCopy({ copy, aoMudar, dados, foto }: { copy: CopyProjeto; aoMudar: (c: CopyProjeto) => void; dados: DadosFonte; foto: Desenhavel | null }) {
  const [gerando, iniciar] = useTransition();
  const [erro, setErro] = useState("");
  const [modelo, setModelo] = useState("");
  const [notas, setNotas] = useState("");
  const [grupos, setGrupos] = useState<GrupoHashtag[]>([]);
  // Textareas keep the raw text while typing; the clean list is saved.
  const [tagsTexto, setTagsTexto] = useState(copy.tags.join(", "));
  const [hashTexto, setHashTexto] = useState(linhaHashtags(copy.hashtags));

  useEffect(() => {
    carregarGrupos().then(setGrupos).catch(() => setGrupos([]));
  }, []);

  const set = <K extends keyof CopyProjeto>(k: K, v: CopyProjeto[K]) => aoMudar({ ...copy, [k]: v });

  const gerar = () =>
    iniciar(async () => {
      setErro("");
      try {
        const imagem = foto ? await jpegDataUrl(foto, 768, 0.8) : undefined;
        const r = await gerarCopyIA({ dados, preco: dados.precoPromo ?? dados.preco, notas, imagem });
        if (!r.ok) {
          setErro(r.erro);
          return;
        }
        setModelo(r.modelo);
        // Keep what the owner already wrote in the art headlines.
        aoMudar({ ...r.copy, slogan: copy.slogan || r.copy.slogan, presente: copy.presente || r.copy.presente });
        setTagsTexto(r.copy.tags.join(", "));
        setHashTexto(linhaHashtags(r.copy.hashtags));
      } catch (e) {
        setErro((e as Error).message);
      }
    });

  const bullets = Array.from({ length: QTD_BULLETS }, (_, i) => copy.bullets[i] ?? "");
  const avisos = avisosCopy(copy);
  const tagsLongas = tagsTexto.split(",").map((t) => t.trim()).filter((t) => t.length > LIMITE_TAG);

  return (
    <Passo
      n={4}
      id="texto"
      titulo="Texto do anúncio (inglês)"
      descricao="Título, descrição, bullets e tags do Etsy/eBay, legenda e hashtags do Instagram. A IA escreve; você edita."
      acoes={
        <Button type="button" onClick={gerar} disabled={gerando || !dados.nome.trim()}>
          {gerando ? <Loader2 className="animate-spin" /> : <Sparkles />} {copy.titulo ? "Reescrever com IA" : "Escrever com IA"}
        </Button>
      }
    >
      <Campo rotulo="Notas para a IA (opcional)" dica="Ex.: público, ocasião, cores que você vai oferecer. Em português ou inglês." className="mb-4">
        <Input value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Ex.: foco em presente de Natal para crianças; temos em 6 cores" />
      </Campo>
      {!dados.nome.trim() && <Aviso tom="atencao" className="mb-3">Preencha o nome do modelo no passo 1.</Aviso>}
      {erro && <Aviso tom="erro" className="mb-3">{erro}</Aviso>}
      {modelo && <p className="mb-3 text-[11.5px] text-muted">Escrito por {modelo}. Confira medidas e cores antes de publicar.</p>}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="flex flex-col gap-3">
          <Campo rotulo="Título (Etsy/eBay)" dica={<span className="flex justify-between"><Contador n={copy.titulo.length} max={LIMITE_TITULO} /><BotaoCopiar texto={copy.titulo} /></span>}>
            <AreaTexto value={copy.titulo} onChange={(e) => set("titulo", e.target.value.replace(/\n/g, " "))} className="min-h-[64px]" />
          </Campo>
          <Campo rotulo="Descrição" dica={<span className="flex justify-end"><BotaoCopiar texto={copy.descricao} /></span>}>
            <AreaTexto value={copy.descricao} onChange={(e) => set("descricao", e.target.value)} className="min-h-[180px]" />
          </Campo>
          <div className="flex flex-col gap-1.5">
            <span className="text-[12px] font-semibold text-muted">Bullets ({QTD_BULLETS})</span>
            {bullets.map((b, i) => (
              <Input
                key={i}
                value={b}
                placeholder={`Bullet ${i + 1}`}
                onChange={(e) => {
                  const nova = [...bullets];
                  nova[i] = e.target.value;
                  while (nova.length && !nova[nova.length - 1].trim()) nova.pop();
                  set("bullets", nova);
                }}
              />
            ))}
          </div>
          <Campo
            rotulo={`Tags do Etsy (${copy.tags.length}/${QTD_TAGS}, até ${LIMITE_TAG} letras cada)`}
            dica={
              <span className="flex flex-wrap justify-between gap-2">
                <span className={cn(tagsLongas.length && "text-bad")}>{tagsLongas.length ? `Longas demais: ${tagsLongas.join(", ")}` : "Separe por vírgula"}</span>
                <BotaoCopiar texto={copy.tags.join(", ")} />
              </span>
            }
          >
            <AreaTexto
              value={tagsTexto}
              onChange={(e) => {
                setTagsTexto(e.target.value);
                set("tags", limparTags(e.target.value.split(",")));
              }}
              className="min-h-[70px]"
            />
          </Campo>
        </div>

        <div className="flex flex-col gap-3">
          <Campo rotulo="Legenda do Instagram" dica={<span className="flex justify-between"><Contador n={legendaCompleta(copy.legenda, copy.hashtags).length} max={2200} /><BotaoCopiar texto={legendaCompleta(copy.legenda, copy.hashtags)} rotulo="Copiar com hashtags" /></span>}>
            <AreaTexto value={copy.legenda} onChange={(e) => set("legenda", e.target.value)} className="min-h-[160px]" />
          </Campo>
          <Campo rotulo={`Hashtags (${copy.hashtags.length}/${MAX_HASHTAGS})`} dica="Com ou sem #, separadas por espaço. O Instagram aceita até 30.">
            <AreaTexto
              value={hashTexto}
              onChange={(e) => {
                setHashTexto(e.target.value);
                set("hashtags", extrairHashtags(e.target.value).slice(0, MAX_HASHTAGS));
              }}
              className="min-h-[100px]"
            />
          </Campo>
          {grupos.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11.5px] text-muted">Somar grupo:</span>
              {grupos.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  className="inline-flex items-center gap-1 rounded-md bg-pill px-2 py-1 text-[11.5px] font-semibold text-ink hover:opacity-80"
                  onClick={() => {
                    const nova = somarGrupo(copy.hashtags, g.tags);
                    set("hashtags", nova);
                    setHashTexto(linhaHashtags(nova));
                  }}
                >
                  <Hash className="h-3 w-3" /> {g.nome}
                </button>
              ))}
            </div>
          )}
          {avisos.length > 0 && (
            <Aviso tom="atencao">
              <ul className="list-inside list-disc">
                {avisos.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </Aviso>
          )}
        </div>
      </div>
    </Passo>
  );
}
