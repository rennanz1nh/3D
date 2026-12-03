"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { dbNavegador } from "@/lib/db/cliente";
import { cn } from "@/lib/utils";

export function Sair({ className, compacto }: { className?: string; compacto?: boolean }) {
  const router = useRouter();
  return (
    <button
      type="button"
      title="Sair"
      onClick={async () => {
        await dbNavegador().auth.signOut();
        router.replace("/login");
        router.refresh();
      }}
      className={cn("inline-flex h-9 items-center gap-2 rounded-[10px] border border-line px-3 text-[13px] font-semibold text-muted hover:text-ink", className)}
    >
      <LogOut className="h-4 w-4" />
      {!compacto && "Sair"}
    </button>
  );
}
