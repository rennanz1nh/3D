import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { Copiar } from "@/components/admin/canais/Copiar";
import { dataCurta } from "@/lib/canais/formato";
import { dbSessao, usuarioAtual } from "@/lib/db/servidor";

export const metadata: Metadata = { title: "Admins" };
export const dynamic = "force-dynamic";

export default async function AdminsPage() {
  const { usuario } = await usuarioAtual();
  const db = await dbSessao();
  // RLS (admin_ve_a_si) lets each admin see their own row only.
  const { data } = await db.from("admins").select("user_id, email, created_at").order("created_at");
  const admins = (data ?? []) as { user_id: string; email: string | null; created_at: string }[];
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="rounded-xl border border-line bg-surface">
        <h3 className="border-b border-line px-4 py-2.5 text-[14px] font-bold">Admins que você pode ver</h3>
        {admins.map((a) => (
          <div key={a.user_id} className="flex items-center gap-3 border-b border-line px-4 py-2.5 last:border-0">
            <ShieldCheck className="h-4 w-4 shrink-0 text-accent" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13.5px] font-semibold">
                {a.email ?? a.user_id}
                {a.user_id === usuario?.id && <span className="ml-1.5 text-[11.5px] font-normal text-muted">(você)</span>}
              </p>
              <p className="text-[12px] text-muted">admin desde {dataCurta(a.created_at)}</p>
            </div>
          </div>
        ))}
        {!admins.length && <p className="px-4 py-6 text-center text-[13px] text-muted">Nenhum admin visível.</p>}
        <p className="border-t border-line px-4 py-2.5 text-[12px] text-muted">Por segurança, cada admin só enxerga a própria linha da tabela prophecy_3d.admins. A lista completa fica no Supabase.</p>
      </div>
      <div className="rounded-xl border border-line bg-surface p-4">
        <h3 className="text-[14px] font-bold">Adicionar alguém</h3>
        <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-[13px] leading-snug">
          <li>A pessoa cria a conta (e-mail e senha) no Supabase Auth do projeto CRM - Cosmetic MKT (o mesmo login da Cosmetic) — em Authentication › Users › Add user, ou pelo convite.</li>
          <li>No SQL Editor do Supabase, rode o comando abaixo trocando o e-mail.</li>
          <li>Ela entra em /login. Sem a linha em prophecy_3d.admins, o painel mostra “Sem acesso”.</li>
        </ol>
        <Copiar multilinha className="mt-3" valor={"insert into prophecy_3d.admins (user_id, email)\nselect id, email from auth.users where email = 'pessoa@exemplo.com';"} />
        <p className="mt-3 text-[12px] text-muted">Para remover: <code className="v2-mono">delete from prophecy_3d.admins where email = &apos;…&apos;;</code> Admins veem pedidos, clientes e configurações (os tokens dos canais nunca).</p>
      </div>
    </div>
  );
}
