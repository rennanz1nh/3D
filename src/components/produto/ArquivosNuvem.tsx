"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CloudUpload, Download, Loader2, Trash2 } from "lucide-react";
import { zipSync } from "fflate";
import { arquivosAtualizados } from "@/app/admin/modelos/arquivos-acoes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CHAVE_PUBLICA, URL_SUPABASE, caminhoParaEnvio } from "@/lib/arquivos";
import { cn } from "@/lib/utils";

/* Product files in Supabase Storage (bucket prophecy-3d): zip download, upload and delete.
   Writes go through the edge function p3d-arquivos, which checks the studio password. */

const CHAVE_SENHA = "prophecy-senha-estudio";

export function senhaGuardada() {
  try {
    return window.localStorage.getItem(CHAVE_SENHA) ?? "";
  } catch {
    return "";
  }
}

export function guardarSenha(s: string) {
  try {
    window.localStorage.setItem(CHAVE_SENHA, s);
  } catch {
    // storage blocked
  }
}

export async function chamarFuncao(corpo: Record<string, string>) {
  const r = await fetch(`${URL_SUPABASE}/functions/v1/p3d-arquivos`, {
    method: "POST",
    headers: { apikey: CHAVE_PUBLICA, "Content-Type": "application/json" },
    body: JSON.stringify(corpo),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erro ?? `Erro ${r.status}`);
  return j as { url?: string; ok?: boolean };
}

/** Sends one file to produtos/<slug>/<caminho> in the bucket (signed upload, studio password). */
export async function enviarParaBucket(senha: string, slug: string, caminho: string, dados: Blob) {
  const { url } = await chamarFuncao({ acao: "assinar", senha, produto: slug, caminho });
  const r = await fetch(url!, { method: "PUT", headers: { "Content-Type": dados.type || "application/octet-stream", "x-upsert": "true" }, body: dados });
  if (!r.ok) throw new Error(`${caminho}: o Storage recusou (${r.status}).`);
}

/** "Baixar tudo": zips every file of the product in the browser. */
export function BaixarTudo({ slug, arquivos, className, children }: { slug: string; arquivos: { caminho: string; url: string }[]; className?: string; children: React.ReactNode }) {
  const [baixando, setBaixando] = useState(false);
  if (!arquivos.length) return null;
  const baixar = async () => {
    setBaixando(true);
    try {
      const entradas: Record<string, Uint8Array> = {};
      await Promise.all(
        arquivos.map(async (a) => {
          const r = await fetch(a.url);
          if (!r.ok) throw new Error(a.caminho);
          entradas[`${slug}/${a.caminho.replace(/^arquivos\//, "")}`] = new Uint8Array(await r.arrayBuffer());
        })
      );
      const zip = zipSync(entradas, { level: 9 });
      const url = URL.createObjectURL(new Blob([zip as BlobPart], { type: "application/zip" }));
      const link = Object.assign(document.createElement("a"), { href: url, download: `${slug}-arquivos.zip` });
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (e) {
      window.alert(`Não consegui baixar ${(e as Error).message}. Tente de novo.`);
    } finally {
      setBaixando(false);
    }
  };
  return (
    <Button className={className} onClick={baixar} disabled={baixando}>
      {baixando ? <Loader2 className="animate-spin" /> : <Download />} {children}
    </Button>
  );
}

/** Sends new files to the product folder in the bucket (pictures → fotos/, the rest → arquivos/). */
export function EnviarArquivos({ slug }: { slug: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [aberto, setAberto] = useState(false);
  const [senha, setSenha] = useState("");
  const [arquivos, setArquivos] = useState<File[]>([]);
  const [status, setStatus] = useState<string[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  const abrir = () => {
    setSenha(senhaGuardada());
    setAberto(true);
    setStatus([]);
    setErro("");
  };

  const enviar = async () => {
    if (!senha.trim()) return setErro("Digite a senha do estúdio.");
    if (!arquivos.length) return setErro("Escolha pelo menos um arquivo.");
    setEnviando(true);
    setErro("");
    const feitos: string[] = [];
    try {
      for (const f of arquivos) {
        const caminho = caminhoParaEnvio(f.name);
        setStatus([...feitos, `Enviando ${caminho}…`]);
        await enviarParaBucket(senha.trim(), slug, caminho, f);
        feitos.push(`✓ ${caminho}`);
        setStatus([...feitos]);
      }
      guardarSenha(senha.trim());
      await arquivosAtualizados();
      setArquivos([]);
      if (input.current) input.current.value = "";
      router.refresh();
    } catch (e) {
      setErro((e as Error).message);
      setStatus([...feitos]);
    } finally {
      setEnviando(false);
    }
  };

  if (!aberto)
    return (
      <Button variant="outline" className="mt-1.5" onClick={abrir}>
        <CloudUpload /> Enviar arquivos
      </Button>
    );

  return (
    <div className="mt-1.5 flex flex-col gap-2 rounded-lg border border-line bg-surface-2/60 p-3">
      <p className="text-[12px] text-muted">Vão para o Supabase, na pasta deste produto. Fotos entram na galeria; .stl, .3mf e .scad entram nos arquivos.</p>
      <input
        ref={input}
        type="file"
        multiple
        aria-label="Arquivos para enviar"
        className="text-[12px] file:mr-2 file:rounded-md file:border file:border-line file:bg-surface file:px-2.5 file:py-1 file:text-[12px] file:font-semibold"
        onChange={(e) => setArquivos(Array.from(e.target.files ?? []))}
      />
      <Input type="password" placeholder="Senha do estúdio" aria-label="Senha do estúdio" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="current-password" />
      {status.length > 0 && <ul className="v2-mono text-[11px] text-muted">{status.map((s) => <li key={s}>{s}</li>)}</ul>}
      {erro && <p className="text-[12px] font-semibold text-bad">{erro}</p>}
      <div className="flex gap-2">
        <Button className="flex-1" onClick={enviar} disabled={enviando}>
          {enviando ? <Loader2 className="animate-spin" /> : <CloudUpload />} Enviar
        </Button>
        <Button variant="ghost" onClick={() => setAberto(false)} disabled={enviando}>
          Fechar
        </Button>
      </div>
    </div>
  );
}

/** Trash button for one file of the bucket. */
export function ApagarArquivo({ slug, caminho, className }: { slug: string; caminho: string; className?: string }) {
  const router = useRouter();
  const botao = useRef<HTMLButtonElement>(null);
  const [apagando, setApagando] = useState(false);
  const apagar = async () => {
    let senha = senhaGuardada();
    if (!senha) senha = window.prompt("Senha do estúdio para apagar o arquivo:") ?? "";
    if (!senha || !window.confirm(`Apagar “${caminho}” do Supabase?`)) return;
    setApagando(true);
    try {
      await chamarFuncao({ acao: "apagar", senha, produto: slug, caminho });
      // Hide the row right away; the refreshed page (without the file) replaces it.
      const linha = botao.current?.closest<HTMLElement>("[data-arquivo]");
      if (linha) linha.style.display = "none";
      await arquivosAtualizados();
      router.refresh();
    } catch (e) {
      window.alert((e as Error).message);
    } finally {
      setApagando(false);
    }
  };
  return (
    <button ref={botao} type="button" onClick={apagar} disabled={apagando} aria-label={`Apagar ${caminho}`} className={cn("rounded-md p-1.5 text-muted transition-colors hover:bg-bad-bg hover:text-bad", className)}>
      {apagando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
    </button>
  );
}
