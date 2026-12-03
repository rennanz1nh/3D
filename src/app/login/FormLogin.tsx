"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { dbNavegador } from "@/lib/db/cliente";

export function FormLogin() {
  const router = useRouter();
  const params = useSearchParams();
  const destino = params.get("next")?.startsWith("/admin") ? params.get("next")! : "/admin";
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setErro(null);
    const { error } = await dbNavegador().auth.signInWithPassword({ email: email.trim(), password: senha });
    setEnviando(false);
    if (error) {
      setErro(error.message === "Invalid login credentials" ? "E-mail ou senha incorretos." : error.message);
      return;
    }
    router.replace(destino);
    router.refresh();
  }

  async function esqueci() {
    if (!email.trim()) {
      setErro("Digite o e-mail primeiro.");
      return;
    }
    const { error } = await dbNavegador().auth.resetPasswordForEmail(email.trim(), { redirectTo: `${location.origin}/login/nova-senha` });
    if (error) setErro(error.message);
    else setAviso("Se o e-mail tiver conta, chega um link para criar uma senha nova.");
  }

  return (
    <form onSubmit={entrar} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="email">E-mail</Label>
        <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="senha">Senha</Label>
        <Input id="senha" type="password" autoComplete="current-password" required value={senha} onChange={(e) => setSenha(e.target.value)} />
      </div>
      {erro && <p className="text-[13px] font-semibold text-bad">{erro}</p>}
      {aviso && <p className="text-[13px] text-good">{aviso}</p>}
      <Button type="submit" disabled={enviando} className="mt-1">
        {enviando ? "Entrando…" : "Entrar"}
      </Button>
      <button type="button" onClick={esqueci} className="text-[12.5px] font-semibold text-muted hover:text-ink">
        Esqueci a senha
      </button>
    </form>
  );
}
