"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { dbNavegador } from "@/lib/db/cliente";

/** Landing page of the "Esqueci a senha" e-mail: the link signs the user in, here they choose a new password. */
export default function NovaSenhaPage() {
  const router = useRouter();
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  return (
    <main lang="pt-BR" className="flex min-h-screen items-center justify-center bg-bg p-5 text-ink">
      <form
        className="flex w-full max-w-sm flex-col gap-3 rounded-2xl border border-line bg-surface p-6"
        onSubmit={async (e) => {
          e.preventDefault();
          const { error } = await dbNavegador().auth.updateUser({ password: senha });
          if (error) setErro(error.message);
          else router.replace("/admin");
        }}
      >
        <h1 className="text-lg font-bold">Nova senha</h1>
        <Input type="password" minLength={8} required placeholder="Pelo menos 8 caracteres" value={senha} onChange={(e) => setSenha(e.target.value)} />
        {erro && <p className="text-[13px] font-semibold text-bad">{erro}</p>}
        <Button type="submit">Salvar e entrar</Button>
      </form>
    </main>
  );
}
