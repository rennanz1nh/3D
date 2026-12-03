"use client";

import { createContext, useContext, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Lock, Pencil, Plus, Save, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MATERIAIS, type Filamento } from "@/lib/schema";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/shell/PageHeader";
import { salvarFilamento } from "@/app/admin/filamentos/acoes";
import { Carretel } from "./Carretel";

type Material = (typeof MATERIAIS)[number];

/** Typical temperatures on the P2S (nozzle max 300 °C, bed max 110 °C) to prefill the form. */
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

// ── Page state: which filament form is open (new one, or editing an existing roll) ─────────
type Alvo = Filamento | "novo" | null;
const Ctx = createContext<{ alvo: Alvo; abrir: (a: Exclude<Alvo, null>) => void; fechar: () => void }>({ alvo: null, abrir: () => {}, fechar: () => {} });

export function FilamentosProvider({ children }: { children: React.ReactNode }) {
  const [alvo, setAlvo] = useState<Alvo>(null);
  const abrir = (a: Exclude<Alvo, null>) => {
    setAlvo(a);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  return <Ctx.Provider value={{ alvo, abrir, fechar: () => setAlvo(null) }}>{children}</Ctx.Provider>;
}

/** Page header with the "Cadastrar filamento" button. */
export function CabecalhoFilamentos({ eyebrow, titulo, descricao }: { eyebrow: string; titulo: string; descricao: string }) {
  const { alvo, abrir } = useContext(Ctx);
  return (
    <PageHeader
      eyebrow={eyebrow}
      title={titulo}
      description={descricao}
      actions={
        !alvo && (
          <Button onClick={() => abrir("novo")}>
            <Plus /> Cadastrar filamento
          </Button>
        )
      }
    />
  );
}

/** "Editar" button on each filament card. */
export function BotaoEditar({ filamento }: { filamento: Filamento }) {
  const { abrir } = useContext(Ctx);
  return (
    <Button variant="outline" size="sm" onClick={() => abrir(filamento)}>
      <Pencil /> Editar
    </Button>
  );
}

/** The open form (new or edit), full width under the header. */
export function PainelFilamento({ idsExistentes }: { idsExistentes: string[] }) {
  const { alvo, fechar } = useContext(Ctx);
  if (!alvo) return null;
  return <FormFilamento key={alvo === "novo" ? "novo" : alvo.id} inicial={alvo === "novo" ? null : alvo} idsExistentes={idsExistentes} onFechar={fechar} />;
}

const CHAVE_SENHA = "prophecy-senha-estudio";

const texto = (v: number | undefined | null) => (v == null ? "" : String(v));

function FormFilamento({ inicial, idsExistentes, onFechar }: { inicial: Filamento | null; idsExistentes: string[]; onFechar: () => void }) {
  const editando = !!inicial;
  const router = useRouter();
  const [salvando, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const [salvo, setSalvo] = useState(false);
  const [senha, setSenha] = useState(() => {
    try {
      return window.localStorage.getItem(CHAVE_SENHA) ?? "";
    } catch {
      return "";
    }
  });
  const [f, setF] = useState(
    inicial
      ? {
          marca: inicial.marca,
          linha: inicial.linha ?? "",
          material: inicial.material as Material,
          cor: inicial.cor,
          hex: inicial.hex,
          precoKg: texto(inicial.precoKg),
          pesoRoloG: texto(inicial.pesoRoloG),
          estoqueG: texto(inicial.estoqueG),
          temperaturaBico: texto(inicial.temperaturaBico),
          temperaturaMesa: texto(inicial.temperaturaMesa),
          presetBambu: inicial.presetBambu ?? "",
          notas: inicial.notas ?? "",
        }
      : {
          marca: "Insignia",
          linha: "Matte PLA",
          material: "PLA" as Material,
          cor: "Preto",
          hex: "#1E1E1E",
          precoKg: "10.99",
          pesoRoloG: "1000",
          estoqueG: "1000",
          temperaturaBico: "215",
          temperaturaMesa: "55",
          presetBambu: "Generic PLA",
          notas: "",
        }
  );
  const set = (k: keyof typeof f) => (v: string) => setF((s) => ({ ...s, [k]: v }));

  // Editing keeps the id (products point to it); a new roll gets one from material + brand + colour.
  const id = inicial ? inicial.id : slug(`${f.material} ${f.marca.split(" ")[0]} ${f.cor}`);
  const repetido = idsExistentes.includes(id);
  const objeto = useMemo(() => {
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
    return o;
  }, [f, id]);

  const valido = !!f.marca.trim() && !!f.cor.trim() && (num(f.precoKg) ?? 0) > 0 && /^#[0-9a-fA-F]{6}$/.test(f.hex);

  const salvar = () => {
    setErro(null);
    iniciar(async () => {
      const r = await salvarFilamento(senha, objeto);
      if (!r.ok) {
        setErro(r.erro);
        return;
      }
      try {
        window.localStorage.setItem(CHAVE_SENHA, senha.trim());
      } catch {
        // Storage blocked: the password just won't be remembered.
      }
      setSalvo(true);
      router.refresh();
      setTimeout(onFechar, 900);
    });
  };

  return (
    <Card className="mb-5 w-full border-flag/60">
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div>
          <CardTitle>{editando ? `Editar ${inicial.material} ${inicial.cor}` : "Cadastrar filamento"}</CardTitle>
          <CardDescription>
            {editando
              ? "Altere o que precisar e clique em Salvar: preços, custos e cores do site atualizam na hora."
              : "Preencha e clique em Salvar: o rolo entra no estoque e já pode ser usado nos produtos e na calculadora."}
          </CardDescription>
        </div>
        <Button variant="ghost" size="icon" aria-label="Fechar" onClick={onFechar}>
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
          {!editando && repetido && <p className="text-[12px] font-semibold text-warn">Já existe um rolo com esse nome: salvar vai substituir o que está lá.</p>}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="senha-estudio">Senha do estúdio</Label>
            <span className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
              <Input id="senha-estudio" type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} onKeyDown={(e) => e.key === "Enter" && valido && salvar()} className="pl-8" />
            </span>
            <span className="text-[11px] text-muted">Fica lembrada neste navegador.</span>
          </div>
          {erro && <p className="text-[12.5px] font-semibold text-bad">{erro}</p>}
          <Button onClick={salvar} disabled={!valido || salvando || salvo}>
            {salvando ? <Loader2 className="animate-spin" /> : salvo ? <Check /> : <Save />} {salvando ? "Salvando…" : salvo ? "Salvo" : "Salvar"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
