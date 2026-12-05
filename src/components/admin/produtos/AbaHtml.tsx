"use client";

/* "HTML" tab of the product page (ported from the Cosmetic Marketplace): turns what is already in
   the product into the rich description of the listing — tables and inline styles only, the way eBay
   and Amazon accept — with the palette taken from the product photo, optional photos per section and
   a preview. The result is saved in store_products.html_description (look in html_settings). */

import { useMemo, useState } from "react";
import { Check, Code2, Copy, Eye, ImageIcon, Loader2, Palette, RefreshCw, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { produtoSpecsDoRascunho, type RascunhoProduto } from "@/lib/admin/produto";
import { lerNumero } from "@/lib/admin/texto";
import { lerSpecs } from "@/lib/loja/specs";
import { extrairPaleta, PALETA_PADRAO, paletaDoJson, type Paleta } from "@/lib/loja/paleta";
import { lerConfigHtml, montarHtmlProduto, ROTULO_FOTO_FINAL, type ConfigHtml, type EntradaHtml } from "@/lib/loja/html";
import { cn } from "@/lib/utils";
import { AreaTexto, Campo, Interruptor, Secao, Seletor } from "../dashboard/kit";

const CORES: { chave: keyof Paleta; rotulo: string }[] = [
  { chave: "dark", rotulo: "Escuro (títulos)" },
  { chave: "mid", rotulo: "Médio (textos)" },
  { chave: "tint", rotulo: "Fundo claro" },
  { chave: "accent", rotulo: "Destaque" },
];

const texto = (v: unknown) => (typeof v === "string" ? v : "");
const listaDe = (v: unknown) => (Array.isArray(v) ? v.map((x) => String(x ?? "").trim()).filter(Boolean) : texto(v).split("\n").map((x) => x.trim()).filter(Boolean));

/** Everything the generator needs, read from the product draft and the Especificações tab. */
export function entradaHtmlDoRascunho(r: RascunhoProduto, config?: ConfigHtml): EntradaHtml {
  const p = produtoSpecsDoRascunho(r);
  const valores = lerSpecs(r.marketplace_specs).valores ?? {};
  return {
    nome: p.name,
    nomeComercial: p.commercial_name,
    categoria: p.category,
    descricao: p.description,
    destaques: p.highlights.split("\n").map((l) => l.trim()).filter(Boolean),
    tamanho: p.size_label,
    larguraMm: lerNumero(p.width_mm),
    profundidadeMm: lerNumero(p.depth_mm),
    alturaMm: lerNumero(p.height_mm),
    pesoG: lerNumero(p.weight_g),
    material: p.material,
    acabamento: p.finish,
    cores: p.colors,
    tempoMin: lerNumero(r.print_time_min),
    diasProducao: lerNumero(p.production_days),
    feitoSobEncomenda: p.made_to_order,
    cuidados: texto(valores.care),
    perfeitoPara: listaDe(valores.perfect_for),
    selos: listaDe(valores.seals),
    diferenciais: listaDe(valores.differentials),
    tipoPeca: texto(valores.item_type),
    licenca: p.source_license,
    fotoCapa: r.images[0] ?? "",
    config,
  };
}

export function AbaHtml({ r, aoMudar }: { r: RascunhoProduto; aoMudar: (patch: Partial<RascunhoProduto>) => void }) {
  const [verCodigo, setVerCodigo] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [extraindo, setExtraindo] = useState(false);
  const [erro, setErro] = useState("");

  const config = useMemo(() => lerConfigHtml(r.html_settings), [r.html_settings]);
  const entrada = useMemo(() => entradaHtmlDoRascunho(r, config), [r, config]);
  const previa = useMemo(() => montarHtmlProduto(entrada), [entrada]);
  const paleta = config.palette ?? PALETA_PADRAO;
  const atual = r.html_description.trim();
  const desatualizado = !!atual && atual !== previa.html.trim();

  const mudarConfig = (patch: Partial<ConfigHtml>) => aoMudar({ html_settings: { ...config, ...patch } as Record<string, unknown> });

  const gerar = () => aoMudar({ html_description: previa.html });

  const extrair = async () => {
    const foto = r.images[0];
    if (!foto) return setErro("Envie uma foto do produto (aba Produto) para tirar as cores dela.");
    setErro("");
    setExtraindo(true);
    try {
      mudarConfig({ palette: await extrairPaleta(foto) });
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setExtraindo(false);
    }
  };

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(atual || previa.html);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      setErro("O navegador não deixou copiar: abra “Ver o código” e copie à mão.");
    }
  };

  const secoesComFoto = [...previa.secoes.filter((s) => s.key !== "final"), { key: "final", rotulo: ROTULO_FOTO_FINAL }];

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-xl border border-line bg-surface p-4">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Code2 className="h-4 w-4 text-accent" />
          <h2 className="flex-1 text-[14px] font-bold">Descrição em HTML do anúncio</h2>
          {atual ? <Badge variant={desatualizado ? "outline" : "good"}>{desatualizado ? "Mudou o produto: atualize" : "Salvo e igual ao produto"}</Badge> : <Badge variant="outline">Ainda não gerado</Badge>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={gerar} disabled={!!atual && !desatualizado}>
            {atual ? <RefreshCw /> : <Sparkles />} {atual ? "Atualizar o HTML" : "Gerar o HTML"}
          </Button>
          <Button variant="outline" onClick={copiar}>
            {copiado ? <Check /> : <Copy />} {copiado ? "Copiado" : "Copiar"}
          </Button>
          <Button variant="outline" onClick={() => setVerCodigo((v) => !v)}>
            {verCodigo ? <Eye /> : <Code2 />} {verCodigo ? "Ver a prévia" : "Ver o código"}
          </Button>
          {atual && (
            <Button variant="outline" className="text-bad" onClick={() => aoMudar({ html_description: "" })}>
              Limpar
            </Button>
          )}
        </div>
        <p className="mt-2.5 text-[11.5px] text-muted">
          Só tabelas e estilos na própria tag, sem script e sem CSS externo: é o que o eBay e a Amazon aceitam. A loja do site mostra a descrição normal; este HTML é para os marketplaces.
        </p>
        {erro && <p className="mt-2 rounded-lg bg-bad-bg px-3 py-2 text-[12.5px] font-semibold text-bad">{erro}</p>}
        {previa.notas.length > 0 && (
          <ul className="mt-2.5 flex flex-col gap-1">
            {previa.notas.map((n) => (
              <li key={n} className="rounded-lg bg-warn-bg px-3 py-1.5 text-[12px] text-warn">
                {n}
              </li>
            ))}
          </ul>
        )}
      </section>

      <Secao titulo="Aparência" icone={Palette} resumo={`${previa.secoes.length} seção(ões)`} abertaNoCelular>
        <div className="flex flex-col gap-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo rotulo="Título do bloco" dica="Vazio = nome comercial ou nome da loja.">
              <Input value={config.title ?? ""} onChange={(e) => mudarConfig({ title: e.target.value })} placeholder={entrada.nomeComercial || entrada.nome} />
            </Campo>
            <Campo rotulo="Subtítulo" dica="Uma linha curta sob o título.">
              <Input value={config.subtitle ?? ""} onChange={(e) => mudarConfig({ subtitle: e.target.value })} placeholder="3D printed to order in Florida" />
            </Campo>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[12.5px] font-bold">Cores</span>
                <Button size="sm" variant="outline" onClick={extrair} disabled={extraindo || !r.images.length}>
                  {extraindo ? <Loader2 className="animate-spin" /> : <ImageIcon />} Tirar da foto
                </Button>
                <Button size="sm" variant="outline" onClick={() => mudarConfig({ palette: PALETA_PADRAO })}>
                  Cores da marca
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {CORES.map((c) => (
                  <label key={c.chave} className="flex items-center gap-2 rounded-lg border border-line bg-surface-2 px-2.5 py-2">
                    <input
                      type="color"
                      value={paleta[c.chave]}
                      onChange={(e) => mudarConfig({ palette: { ...paleta, [c.chave]: e.target.value } })}
                      className="h-7 w-9 shrink-0 cursor-pointer rounded border border-line bg-transparent p-0"
                      aria-label={c.rotulo}
                    />
                    <span className="min-w-0 flex-1 truncate text-[11.5px] text-muted">{c.rotulo}</span>
                    <span className="v2-mono text-[11px] text-muted">{paleta[c.chave].toUpperCase()}</span>
                  </label>
                ))}
              </div>
              {paletaDoJson(config.palette) == null && <p className="text-[11.5px] text-muted">Usando as cores da marca (preto + amarelo).</p>}
            </div>
            <div className="flex flex-col gap-3">
              <Interruptor ligado={config.includeCover !== false} aoMudar={(v) => mudarConfig({ includeCover: v })} rotulo="Mostrar a foto de capa no topo" dica={r.images.length ? undefined : "Sem fotos no produto ainda."} />
              <Campo rotulo="Fotos por seção" dica="Opcional: uma foto do produto no fim de cada bloco.">
                <div className="flex flex-col gap-2">
                  {secoesComFoto.map((s) => (
                    <div key={s.key} className="flex items-center gap-2">
                      <span className="w-28 shrink-0 truncate text-[11.5px] text-muted">{s.rotulo}</span>
                      <Seletor
                        value={config.photos?.[s.key] ?? ""}
                        onChange={(e) => mudarConfig({ photos: { ...(config.photos ?? {}), [s.key]: e.target.value } })}
                        disabled={!r.images.length}
                        className="min-w-0 flex-1"
                      >
                        <option value="">— sem foto —</option>
                        {r.images.map((u, i) => (
                          <option key={u} value={u}>
                            Foto {i + 1}
                          </option>
                        ))}
                      </Seletor>
                    </div>
                  ))}
                </div>
              </Campo>
            </div>
          </div>
        </div>
      </Secao>

      <Secao titulo={verCodigo ? "Código" : "Prévia"} icone={verCodigo ? Code2 : Eye} resumo={`${(atual || previa.html).length} caracteres`} abertaNoCelular>
        {verCodigo ? (
          <AreaTexto readOnly value={atual || previa.html} rows={18} className="v2-mono text-[11.5px]" />
        ) : (
          <iframe
            title="Prévia do HTML do anúncio"
            sandbox=""
            srcDoc={`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;background:#fff">${atual || previa.html}</body>`}
            className={cn("h-[640px] w-full rounded-lg border border-line bg-white")}
          />
        )}
      </Secao>
    </div>
  );
}
