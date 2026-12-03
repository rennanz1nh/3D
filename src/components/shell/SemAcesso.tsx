import { Sair } from "./Sair";

export function SemAcesso({ email }: { email: string }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-bg p-6 text-ink" lang="pt-BR">
      <div className="max-w-sm rounded-2xl border border-line bg-surface p-6 text-center">
        <h1 className="text-lg font-bold">Sem acesso ao painel</h1>
        <p className="mt-2 text-sm text-muted">
          A conta <b>{email}</b> entrou, mas não está na lista de admins do Prophecy Studio (tabela <code>prophecy_3d.admins</code>).
        </p>
        <div className="mt-5 flex justify-center">
          <Sair />
        </div>
      </div>
    </main>
  );
}
