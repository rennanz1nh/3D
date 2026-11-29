"use client";

import { useMemo, useState } from "react";
import { Check, ClipboardCopy, Download, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MATERIAIS } from "@/lib/schema";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/shell/PageHeader";
import { Carretel } from "./Carretel";

type Material = (typeof MATERIAIS)[number];

/** Typical P1S temperatures (nozzle / bed °C) to prefill the form. */
const TEMPERATURAS: Record<Material, [number, number]> = {
  PLA: [220, 55],
  "PLA+": [220, 55],
  PETG: [250, 70],
  ABS: [260, 90],
  ASA: [260, 90],
  TPU: [230, 35],
  "PLA-CF": [220, 55],
  "PETG-CF": [260, 70],
  PA: [280, 100],
  PC: [270, 100],
  Suporte: [220, 55],
};
/** Materials that don't go through the AMS (flexible / abrasive). */
const FORA_DO_AMS: Material[] = ["TPU", "PLA-CF", "PETG-CF", "PA"];

/** Quick colour picks (common filament colours). */
const CORES = [
  { nome: "Preto", hex: "#1A1A1A" },
  { nome: "Branco", hex: "#F4F4F0" },
  { nome: "Cinza", hex: "#8E9089" },
  { nome: "Prata", hex: "#A6A9AA" },
  { nome: "Vermelho", hex: "#C12E1F" },
  { nome: "Laranja", hex: "#FF6A13" },
  { nome: "Amarelo", hex: "#F4C430" },
  { nome: "Verde", hex: "#00AE42" },
  { nome: "Azul", hex: "#0A2989" },
  { nome: "Ciano", hex: "#0086D6" },
  { nome: "Roxo", hex: "#5E43B7" },
  { nome: "Rosa", hex: "#F55A74" },
  { nome: "Marrom", hex: "#9D432C" },
  { nome: "Bege", hex: "#E8D5B7" },
  { nome: "Dourado", hex: "#E4BD68" },
];

const slug = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const num = (s: string) => {
  const v = parseFloat(s.replace(",", "."));
  return Number.isFinite(v) ? v : undefined;
};

function Campo({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <Label>{label}</Label>
      {children}
    </div>
  );
}

/** Page header with a "Cadastrar filamento" button; the form opens full-width below it and
 *  builds the JSON file of the new filament for catalogo/filamentos/. */
export function CadastroFilamento({ idsExistentes, eyebrow, titulo, descricao }: { idsExistentes: string[]; eyebrow: string; titulo: string; descricao: string }) {
  const [aberto, setAberto] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [f, setF] = useState({
    marca: "Bambu Lab",
    linha: "PLA Basic",
    material: "PLA" as Material,
    cor: "Preto",
    hex: "#1A1A1A",
    precoKg: "20",
    pesoRoloG: "1000",
    estoqueG: "1000",
    temperaturaBico: "220",
    temperaturaMesa: "55",
    presetBambu: "Bambu PLA Basic",
    notas: "",
  });
  const set = (k: keyof typeof f) => (v: string) => setF((s) => ({ ...s, [k]: v }));

  const id = slug(`${f.material} ${f.marca.split(" ")[0]} ${f.cor}`);
  const repetido = idsExistentes.includes(id);
  const json = useMemo(() => {
    const o: Record<string, unknown> = {
      id,
      marca: f.marca.trim(),
      ...(f.linha.trim() ? { linha: f.linha.trim() } : {}),
      material: f.material,
      cor: f.cor.trim(),
      hex: f.hex.toUpperCase(),
      precoKg: num(f.precoKg) ?? 0,
      pesoRoloG: num(f.pesoRoloG) ?? 1000,
      ...(num(f.estoqueG) != null ? { estoqueG: num(f.estoqueG) } : {}),
      ...(num(f.temperaturaBico) ? { temperaturaBico: num(f.temperaturaBico) } : {}),
      ...(num(f.temperaturaMesa) ? { temperaturaMesa: num(f.temperaturaMesa) } : {}),
      amsCompativel: !FORA_DO_AMS.includes(f.material),
      ...(f.presetBambu.trim() ? { presetBambu: f.presetBambu.trim() } : {}),
      ...(f.notas.trim() ? { notas: f.notas.trim() } : {}),
    };
    return JSON.stringify(o, null, 2) + "\n";
  }, [f, id]);

  const valido = !!f.marca.trim() && !!f.cor.trim() && (num(f.precoKg) ?? 0) > 0 && /^#[0-9a-fA-F]{6}$/.test(f.hex);

  const baixar = () => {
    const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(json);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 1800);
    } catch {
      window.prompt("Copie o JSON:", json);
    }
  };

  const cabecalho = (
    <PageHeader
      eyebrow={eyebrow}
      title={titulo}
      description={descricao}
      actions={
        !aberto && (
          <Button onClick={() => setAberto(true)}>
            <Plus /> Cadastrar filamento
          </Button>
        )
      }
    />
  );
  if (!aberto) return cabecalho;

  return (
    <>
    {cabecalho}
    <Card className="mb-5 w-full border-flag/60">
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div>
          <CardTitle>Cadastrar filamento</CardTitle>
          <CardDescription>Preencha e baixe o arquivo. Ele vai para catalogo/filamentos/ (ou me mande os dados no chat que eu adiciono).</CardDescription>
        </div>
        <Button variant="ghost" size="icon" aria-label="Fechar" onClick={() => setAberto(false)}>
          <X />
        </Button>
      </CardHeader>
      <CardContent className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_260px]">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Campo label="Marca">
            <Input value={f.marca} onChange={(e) => set("marca")(e.target.value)} />
          </Campo>
          <Campo label="Linha (opcional)">
            <Input value={f.linha} onChange={(e) => set("linha")(e.target.value)} placeholder="PLA Basic, Matte…" />
          </Campo>
          <Campo label="Material">
            <Select
              value={f.material}
              onValueChange={(v) => {
                const m = v as Material;
                setF((s) => ({ ...s, material: m, temperaturaBico: String(TEMPERATURAS[m][0]), temperaturaMesa: String(TEMPERATURAS[m][1]) }));
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MATERIAIS.map((m) => (
                  <SelectItem key={m} value={m}>
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Campo>

          <div className="col-span-2 flex flex-col gap-1.5 sm:col-span-3">
            <Label>Cor</Label>
            <div className="flex flex-wrap gap-1.5">
              {CORES.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  title={c.nome}
                  aria-label={c.nome}
                  onClick={() => setF((s) => ({ ...s, cor: c.nome, hex: c.hex }))}
                  className={cn("h-7 w-7 rounded-full border border-[rgba(128,128,128,.5)] transition-transform hover:scale-110", f.hex.toUpperCase() === c.hex && "ring-2 ring-flag ring-offset-2 ring-offset-surface")}
                  style={{ background: c.hex }}
                />
              ))}
            </div>
          </div>
          <Campo label="Nome da cor">
            <Input value={f.cor} onChange={(e) => set("cor")(e.target.value)} />
          </Campo>
          <Campo label="Cor exata">
            <span className="flex gap-2">
              <input type="color" value={f.hex} onChange={(e) => set("hex")(e.target.value)} className="h-9 w-11 shrink-0 cursor-pointer rounded-md border border-line bg-surface p-1" aria-label="Escolher cor" />
              <Input value={f.hex} onChange={(e) => set("hex")(e.target.value)} className="v2-mono" />
            </span>
          </Campo>
          <Campo label="Preset no Bambu Studio">
            <Input value={f.presetBambu} onChange={(e) => set("presetBambu")(e.target.value)} />
          </Campo>

          <Campo label="Preço do rolo por kg ($)">
            <Input inputMode="decimal" value={f.precoKg} onChange={(e) => set("precoKg")(e.target.value)} className="v2-mono" />
          </Campo>
          <Campo label="Peso do rolo (g)">
            <Input inputMode="numeric" value={f.pesoRoloG} onChange={(e) => set("pesoRoloG")(e.target.value)} className="v2-mono" />
          </Campo>
          <Campo label="Quanto tem agora (g)">
            <Input inputMode="numeric" value={f.estoqueG} onChange={(e) => set("estoqueG")(e.target.value)} className="v2-mono" />
          </Campo>
          <Campo label="Bico (°C)">
            <Input inputMode="numeric" value={f.temperaturaBico} onChange={(e) => set("temperaturaBico")(e.target.value)} className="v2-mono" />
          </Campo>
          <Campo label="Mesa (°C)">
            <Input inputMode="numeric" value={f.temperaturaMesa} onChange={(e) => set("temperaturaMesa")(e.target.value)} className="v2-mono" />
          </Campo>
          <Campo label="Notas (opcional)">
            <Input value={f.notas} onChange={(e) => set("notas")(e.target.value)} placeholder="Onde comprou, dicas…" />
          </Campo>
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex flex-col items-center gap-2 rounded-xl border border-line bg-surface-2 p-4 text-center">
            <Carretel hex={/^#[0-9a-fA-F]{6}$/.test(f.hex) ? f.hex : "#888888"} restante={(num(f.estoqueG) ?? 0) / (num(f.pesoRoloG) || 1000)} className="h-28 w-28" />
            <p className="text-[14px] font-bold">
              {f.material} {f.cor || "—"}
            </p>
            <p className="text-[12px] text-muted">
              {f.marca}
              {f.linha ? ` · ${f.linha}` : ""}
            </p>
            {FORA_DO_AMS.includes(f.material) && <p className="text-[11.5px] font-semibold text-warn">Use pelo carretel externo, não pelo AMS</p>}
          </div>
          <p className="v2-mono break-all text-[11.5px] text-muted">catalogo/filamentos/{id}.json</p>
          {repetido && <p className="text-[12px] font-semibold text-warn">Já existe um filamento com esse nome: o arquivo novo vai substituir o antigo.</p>}
          <Button onClick={baixar} disabled={!valido}>
            <Download /> Baixar arquivo
          </Button>
          <Button variant="outline" onClick={copiar} disabled={!valido}>
            {copiado ? <Check /> : <ClipboardCopy />} {copiado ? "Copiado" : "Copiar JSON"}
          </Button>
        </div>
      </CardContent>
    </Card>
    </>
  );
}
