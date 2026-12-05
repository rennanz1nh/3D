"use client";

/* "Especificações" tab of the product page (same idea as the Cosmetic Marketplace tab, adapted to
   3D prints): every field the marketplaces ask for, grouped, with a chip per store that uses it and
   a readiness score. A store that is not connected yet on /admin/canais stays visible but greyed
   out and locked, so the structure is ready for the day it is connected. */

import { useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Check, ExternalLink, Lock, Sparkles, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { produtoSpecsDoRascunho, type RascunhoProduto } from "@/lib/admin/produto";
import {
  aplicarSugestoes, CAMPOS_SPEC, campoBloqueado, campoFaltando, GRUPOS, lerCampo, lerSpecs, gravarCampo, nomeNaLoja, PLATAFORMAS, PLATAFORMA_POR_ID,
  plataformaAtiva, preenchido, prontidao, type AlvoSpecs, type CampoSpec, type Medida, type PlataformaId,
} from "@/lib/loja/specs";
import { cn } from "@/lib/utils";
import { AreaTexto, Campo, Chip, EntradaLista, Secao, Seletor } from "../dashboard/kit";

const lista = (v: unknown) => (Array.isArray(v) ? v.map((x) => String(x ?? "")) : String(v ?? "").split("\n").filter(Boolean));
const medida = (v: unknown): Medida => (v && typeof v === "object" ? (v as Medida) : { value: "", unit: "" });

/** Chip of a store next to a field: "a" for Amazon, red ring when the store requires the field. */
function SeloLoja({ id, obrigatorio, como, ativa }: { id: PlataformaId; obrigatorio?: boolean; como?: string; ativa: boolean }) {
  const p = PLATAFORMA_POR_ID.get(id);
  if (!p) return null;
  return (
    <span
      title={`${p.nome}${obrigatorio ? " — obrigatório" : ""}${como ? ` (${como})` : ""}${ativa ? "" : " — não conectado"}`}
      className={cn("grid h-5 min-w-5 place-items-center rounded px-1 text-[10px] font-extrabold leading-none", obrigatorio && "ring-1 ring-bad", !ativa && "opacity-35 grayscale")}
      style={{ background: p.cor, color: p.corTexto }}
    >
      {p.sigla}
    </span>
  );
}

export function AbaSpecs({ r, aoMudar, conectados }: { r: RascunhoProduto; aoMudar: (patch: Partial<RascunhoProduto>) => void; conectados: string[] }) {
  const [loja, setLoja] = useState<PlataformaId | "todas">("todas");
  const [soObrigatorios, setSoObrigatorios] = useState(false);
  const [soFaltando, setSoFaltando] = useState(false);

  const specs = useMemo(() => lerSpecs(r.marketplace_specs), [r.marketplace_specs]);
  const valores = useMemo(() => specs.valores ?? {}, [specs]);
  const alvo: AlvoSpecs = useMemo(() => ({ produto: produtoSpecsDoRascunho(r), valores }), [r, valores]);
  const prontos = useMemo(() => prontidao(alvo, conectados), [alvo, conectados]);

  const gravar = (f: CampoSpec, valor: unknown) => {
    const patch = gravarCampo(alvo, f, valor);
    aoMudar({ ...(patch.produto as Partial<RascunhoProduto>), ...(patch.valores ? { marketplace_specs: { ...specs, valores: patch.valores } } : {}) });
  };

  const sugerir = () => {
    const { patch, preenchidos } = aplicarSugestoes(alvo, conectados);
    if (!preenchidos) return;
    aoMudar({ ...(patch.produto as Partial<RascunhoProduto>), marketplace_specs: { ...specs, valores: patch.valores ?? {} } });
  };

  const escolherNome = (id: PlataformaId, escolha: "loja" | "comercial") =>
    aoMudar({ marketplace_specs: { ...specs, nomes: { ...(specs.nomes ?? {}), [id]: escolha } } });

  const mostra = (f: CampoSpec) => {
    if (loja !== "todas" && !f.usos.some((u) => u.id === loja)) return false;
    if (soObrigatorios && !f.usos.some((u) => u.obrigatorio && (loja === "todas" || u.id === loja))) return false;
    if (soFaltando && !campoFaltando(alvo, f, conectados)) return false;
    return true;
  };

  const visiveis = CAMPOS_SPEC.filter(mostra);
  const faltando = CAMPOS_SPEC.filter((f) => campoFaltando(alvo, f, conectados));
  const comSugestao = CAMPOS_SPEC.filter((f) => f.derivar && !campoBloqueado(f, conectados) && !preenchido(lerCampo(alvo, f)) && preenchido(f.derivar(alvo.produto))).length;

  return (
    <div className="flex flex-col gap-4">
      {/* Readiness per store */}
      <section className="rounded-xl border border-line bg-surface p-4">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Store className="h-4 w-4 text-accent" />
          <h2 className="flex-1 text-[14px] font-bold">Pronto para cada loja</h2>
          <Button size="sm" variant="outline" onClick={sugerir} disabled={!comSugestao}>
            <Sparkles /> Preencher sugestões{comSugestao ? ` (${comSugestao})` : ""}
          </Button>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {prontos.map((p) => {
            const completo = p.ativa && p.preenchidos === p.total;
            return (
              <div key={p.plataforma.id} className={cn("flex items-center gap-2.5 rounded-lg border px-3 py-2", p.ativa ? (completo ? "border-good/40 bg-good-bg/40" : "border-line bg-surface-2") : "border-dashed border-line bg-pill/20")}>
                <span className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-md text-[11px] font-extrabold", !p.ativa && "opacity-40 grayscale")} style={{ background: p.plataforma.cor, color: p.plataforma.corTexto }}>
                  {p.plataforma.sigla}
                </span>
                <div className="min-w-0 flex-1">
                  <p className={cn("truncate text-[13px] font-bold", !p.ativa && "text-muted")}>{p.plataforma.nome}</p>
                  <p className="text-[11.5px] text-muted">
                    {p.ativa ? (
                      completo ? (
                        <span className="font-semibold text-good">obrigatórios completos</span>
                      ) : (
                        `${p.preenchidos}/${p.total} obrigatórios`
                      )
                    ) : (
                      <span className="flex items-center gap-1">
                        <Lock className="h-3 w-3" /> não conectado
                      </span>
                    )}
                  </p>
                </div>
                {p.ativa ? completo && <Check className="h-4 w-4 text-good" /> : null}
              </div>
            );
          })}
        </div>
        <p className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11.5px] text-muted">
          As lojas desconectadas ficam cinzas e travadas: nada do que elas pedem é cobrado aqui.
          <Link href="/admin/canais" className="inline-flex items-center gap-1 font-semibold text-accent hover:underline">
            Conectar canais <ExternalLink className="h-3 w-3" />
          </Link>
        </p>
      </section>

      {/* Names per store */}
      <Secao titulo="Nome em cada loja" icone={Store} resumo={r.commercial_name ? "Com nome comercial" : "Usa o nome da loja"} abertaNoCelular>
        <div className="flex flex-col gap-3">
          <Campo rotulo="Nome comercial (marketplaces)" dica="Título longo com palavras-chave, para Amazon/eBay/Walmart. Vazio = usa o nome da loja.">
            <Input value={r.commercial_name} onChange={(e) => aoMudar({ commercial_name: e.target.value })} placeholder={`${r.name || "Articulated Crystal Dragon"} — 3D Printed Fidget Figure, Made to Order in the USA`} />
          </Campo>
          <div className="grid gap-2 sm:grid-cols-2">
            {PLATAFORMAS.map((p) => {
              const ativa = plataformaAtiva(p.id, conectados);
              const nome = nomeNaLoja(alvo, specs, p.id);
              const escolha = specs.nomes?.[p.id] ?? (p.id === "site" ? "loja" : "comercial");
              return (
                <div key={p.id} className={cn("rounded-lg border border-line bg-surface-2 p-2.5", !ativa && "border-dashed opacity-60")}>
                  <div className="mb-1.5 flex items-center gap-2">
                    <SeloLoja id={p.id} ativa={ativa} />
                    <span className="flex-1 text-[12.5px] font-bold">{p.nome}</span>
                    <span className={cn("v2-mono text-[11px]", nome.length > p.limiteTitulo ? "font-bold text-bad" : "text-muted")}>
                      {nome.length}/{p.limiteTitulo}
                    </span>
                  </div>
                  <div className="flex gap-1.5">
                    {(["loja", "comercial"] as const).map((op) => (
                      <button
                        key={op}
                        type="button"
                        disabled={!ativa || p.id === "site" || (op === "comercial" && !r.commercial_name.trim())}
                        onClick={() => escolherNome(p.id, op)}
                        className={cn(
                          "h-7 rounded-full border px-2.5 text-[11.5px] font-semibold",
                          escolha === op ? "border-primary bg-primary text-primary-fg" : "border-line bg-surface text-muted",
                          (!ativa || p.id === "site" || (op === "comercial" && !r.commercial_name.trim())) && "cursor-not-allowed opacity-50"
                        )}
                      >
                        {op === "loja" ? "Nome da loja" : "Nome comercial"}
                      </button>
                    ))}
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-[11.5px] text-muted">{nome || "—"}</p>
                </div>
              );
            })}
          </div>
        </div>
      </Secao>

      {/* Filters */}
      <div className="v2-noscrollbar flex gap-1.5 overflow-x-auto">
        <Chip ativo={loja === "todas"} onClick={() => setLoja("todas")}>
          Todas as lojas
        </Chip>
        {PLATAFORMAS.map((p) => (
          <Chip key={p.id} ativo={loja === p.id} onClick={() => setLoja(p.id)}>
            <span className={cn(!plataformaAtiva(p.id, conectados) && "opacity-50")}>{p.nome}</span>
          </Chip>
        ))}
        <span className="w-2 shrink-0" />
        <Chip ativo={soObrigatorios} onClick={() => setSoObrigatorios((v) => !v)}>
          Só obrigatórios
        </Chip>
        <Chip ativo={soFaltando} onClick={() => setSoFaltando((v) => !v)} conta={faltando.length}>
          Só o que falta
        </Chip>
      </div>

      {faltando.length > 0 && (
        <p className="flex items-start gap-2 rounded-lg bg-warn-bg px-3 py-2 text-[12.5px] text-warn">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          {faltando.length} campo(s) obrigatório(s) de lojas conectadas ainda em branco: {faltando.slice(0, 4).map((f) => f.rotulo).join(", ")}
          {faltando.length > 4 ? "…" : ""}
        </p>
      )}

      {GRUPOS.map((g) => {
        const campos = visiveis.filter((f) => f.grupo === g.id);
        if (!campos.length) return null;
        const faltamAqui = campos.filter((f) => campoFaltando(alvo, f, conectados)).length;
        return (
          <Secao key={g.id} titulo={g.nome} resumo={faltamAqui ? `${faltamAqui} em branco` : `${campos.length} campo(s)`} abertaNoCelular={g.id === "ident"}>
            <p className="mb-3 text-[11.5px] leading-snug text-muted">{g.dica}</p>
            <div className="grid gap-3.5 lg:grid-cols-2">
              {campos.map((f) => (
                <CampoSpecUI key={f.key} f={f} alvo={alvo} conectados={conectados} aoGravar={(v) => gravar(f, v)} />
              ))}
            </div>
          </Secao>
        );
      })}
    </div>
  );
}

function CampoSpecUI({ f, alvo, conectados, aoGravar }: { f: CampoSpec; alvo: AlvoSpecs; conectados: string[]; aoGravar: (v: unknown) => void }) {
  const bloqueado = campoBloqueado(f, conectados);
  const falta = campoFaltando(alvo, f, conectados);
  const valor = lerCampo(alvo, f);
  const obrigatorio = f.usos.some((u) => u.obrigatorio && plataformaAtiva(u.id, conectados));
  const sugestao = f.derivar ? f.derivar(alvo.produto) : undefined;

  const rotulo = (
    <span className="flex flex-wrap items-center gap-1.5">
      <span className={cn(bloqueado && "text-muted")}>
        {f.rotulo}
        {obrigatorio && <span className="text-bad"> *</span>}
      </span>
      {f.usos.map((u) => (
        <SeloLoja key={u.id} id={u.id} obrigatorio={u.obrigatorio} como={u.como} ativa={plataformaAtiva(u.id, conectados)} />
      ))}
      {bloqueado && (
        <span className="flex items-center gap-1 text-[10.5px] font-semibold text-muted">
          <Lock className="h-3 w-3" /> loja não conectada
        </span>
      )}
      {f.campo && <span className="text-[10.5px] font-semibold text-accent">aba Produto</span>}
    </span>
  );

  const dica = (
    <>
      {f.dica}
      {!bloqueado && !preenchido(valor) && preenchido(sugestao) && (
        <button type="button" onClick={() => aoGravar(sugestao)} className="ml-1 font-semibold text-accent hover:underline">
          usar “{Array.isArray(sugestao) ? sugestao.join(", ") : typeof sugestao === "object" ? `${(sugestao as Medida).value} ${(sugestao as Medida).unit}` : String(sugestao)}”
        </button>
      )}
    </>
  );

  const comum = { disabled: bloqueado, className: cn(bloqueado && "cursor-not-allowed opacity-60", falta && "ring-1 ring-warn") };

  return (
    <Campo rotulo={rotulo} dica={f.dica || (!bloqueado && preenchido(sugestao) && !preenchido(valor)) ? dica : undefined} className={cn(f.tipo === "area" && "lg:col-span-2")}>
      {f.tipo === "area" ? (
        <AreaTexto value={String(valor ?? "")} onChange={(e) => aoGravar(e.target.value)} rows={3} placeholder={f.exemplo} {...comum} />
      ) : f.tipo === "selecao" ? (
        <Seletor value={String(valor ?? "")} onChange={(e) => aoGravar(e.target.value)} {...comum}>
          <option value="">—</option>
          {(f.opcoes ?? []).map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </Seletor>
      ) : f.tipo === "simnao" ? (
        <div className="flex gap-1.5">
          {["Yes", "No"].map((o) => (
            <button
              key={o}
              type="button"
              disabled={bloqueado}
              onClick={() => aoGravar(valor === o ? "" : o)}
              className={cn(
                "h-9 flex-1 rounded-md border text-[12.5px] font-semibold",
                valor === o ? "border-primary bg-primary text-primary-fg" : "border-line bg-surface text-muted hover:text-ink",
                bloqueado && "cursor-not-allowed opacity-60"
              )}
            >
              {o === "Yes" ? "Sim" : "Não"}
            </button>
          ))}
        </div>
      ) : f.tipo === "chips" ? (
        <div className="flex flex-wrap gap-1.5">
          {(f.opcoes ?? []).map((o) => {
            const atuais = lista(valor);
            const ativo = atuais.includes(o);
            return (
              <button
                key={o}
                type="button"
                disabled={bloqueado}
                onClick={() => aoGravar(ativo ? atuais.filter((x) => x !== o) : [...atuais, o])}
                className={cn(
                  "h-8 rounded-full border px-3 text-[12px] font-semibold",
                  ativo ? "border-primary bg-primary text-primary-fg" : "border-line bg-surface text-muted hover:text-ink",
                  bloqueado && "cursor-not-allowed opacity-60"
                )}
              >
                {o}
              </button>
            );
          })}
        </div>
      ) : f.tipo === "lista" ? (
        <div className={cn(bloqueado && "pointer-events-none opacity-60")}>
          <EntradaLista valores={lista(valor)} aoMudar={(v) => aoGravar(v)} placeholder={f.exemplo ?? "Adicionar"} sugestoes={f.opcoes} />
        </div>
      ) : f.tipo === "medida" ? (
        <div className="flex gap-2">
          <Input
            type="number"
            inputMode="decimal"
            step="any"
            min={0}
            value={medida(valor).value === "" ? "" : String(medida(valor).value)}
            onChange={(e) => aoGravar({ value: e.target.value === "" ? "" : Number(e.target.value), unit: medida(valor).unit || (f.unidades?.[0] ?? "") })}
            {...comum}
          />
          <Seletor value={medida(valor).unit || (f.unidades?.[0] ?? "")} onChange={(e) => aoGravar({ value: medida(valor).value, unit: e.target.value })} disabled={bloqueado} className={cn("w-24", bloqueado && "opacity-60")}>
            {(f.unidades ?? []).map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </Seletor>
        </div>
      ) : f.tipo === "numero" ? (
        <Input type="number" inputMode="numeric" min={0} value={valor == null ? "" : String(valor)} onChange={(e) => aoGravar(e.target.value === "" ? "" : Number(e.target.value))} placeholder={f.exemplo} {...comum} />
      ) : (
        <Input value={String(valor ?? "")} onChange={(e) => aoGravar(e.target.value)} placeholder={f.exemplo} {...comum} />
      )}
    </Campo>
  );
}
