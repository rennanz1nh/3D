import type { Metadata } from "next";
import { Suspense } from "react";
import { FormLogin } from "./FormLogin";
import { Logo } from "@/components/shell/logo";

export const metadata: Metadata = { title: "Entrar", robots: { index: false, follow: false } };

export default function LoginPage() {
  return (
    <main lang="pt-BR" className="flex min-h-screen items-center justify-center bg-bg p-5 text-ink">
      <div className="w-full max-w-sm rounded-2xl border border-line bg-surface p-6 shadow-sm">
        <div className="mb-5 flex justify-center">
          <Logo />
        </div>
        <h1 className="text-center text-lg font-bold">Painel do Prophecy Studio</h1>
        <p className="mb-5 mt-1 text-center text-[13px] text-muted">Entre com o e-mail e a senha da sua conta.</p>
        <Suspense>
          <FormLogin />
        </Suspense>
      </div>
    </main>
  );
}
