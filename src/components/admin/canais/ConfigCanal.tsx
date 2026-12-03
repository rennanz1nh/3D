"use client";

import { useActionState, useState, useTransition } from "react";
import { KeyRound, Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { salvarChavesWalmart, salvarConfigCanal, type EstadoForm } from "@/app/admin/canais/acoes";
import type { CanalVenda } from "@/lib/canais/tipos";

/** Channel preferences kept in channel_connections.settings. */
export function ConfigCanal({ canal, nome, settings }: { canal: CanalVenda; nome: string; settings: Record<string, unknown> }) {
  const [importar, setImportar] = useState(settings.importar_pedidos !== false);
  const [acrescimo, setAcrescimo] = useState(String(settings.acrescimo_preco_pct ?? "0"));
  const [msg, setMsg] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  const salvar = () =>
    iniciar(async () => {
      const pct = Math.max(0, Math.min(100, Number(acrescimo) || 0));
      const r = await salvarConfigCanal(canal, { importar_pedidos: importar, acrescimo_preco_pct: pct });
      setMsg(r.mensagem);
    });
  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <h3 className="text-[14px] font-bold">Preferências</h3>
      <label className="mt-3 flex cursor-pointer items-start gap-2.5 text-[13px]">
        <input type="checkbox" checked={importar} onChange={(e) => setImportar(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--v2-flag)]" />
        <span>
          <b>Importar pedidos automaticamente</b>
          <span className="block text-[12px] text-muted">O cron de 15 minutos traz os pedidos pagos do {nome} e avisa no celular (“Nova venda”).</span>
        </span>
      </label>
      <div className="mt-4 max-w-xs">
        <Label htmlFor={`acr-${canal}`}>Acréscimo de preço no {nome} (%)</Label>
        <Input id={`acr-${canal}`} type="number" min={0} max={100} step={1} inputMode="decimal" value={acrescimo} onChange={(e) => setAcrescimo(e.target.value)} className="mt-1" />
        <p className="mt-1 text-[11.5px] text-muted">Usado na aba Site → {nome} para cobrir as taxas do canal (o preço sempre termina em .99).</p>
      </div>
      <div className="mt-4 flex items-center gap-3">
        <Button size="sm" onClick={salvar} disabled={pendente}>
          {pendente ? <Loader2 className="animate-spin" /> : <Save />}
          Salvar
        </Button>
        {msg && <span className="text-[12px] text-muted">{msg}</span>}
      </div>
    </div>
  );
}

/** Walmart Client ID/Secret pasted in the admin → tested and saved on the server (never shown again). */
export function ChavesWalmart({ temChaves, envDefinido }: { temChaves: boolean; envDefinido: boolean }) {
  const [estado, enviar, pendente] = useActionState<EstadoForm, FormData>(salvarChavesWalmart, null);
  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <h3 className="flex items-center gap-2 text-[14px] font-bold">
        <KeyRound className="h-4 w-4" /> Chaves da API do Walmart
      </h3>
      <p className="mt-1 text-[12.5px] text-muted">
        {envDefinido
          ? "WALMART_CLIENT_ID e WALMART_CLIENT_SECRET já estão na Vercel. Colar aqui substitui essas chaves."
          : temChaves
            ? "Já há chaves salvas no servidor. Cole novas para trocar."
            : "Developer Portal › API Keys › Production. As chaves são conferidas com o Walmart e ficam só no servidor (channel_tokens); nunca voltam para o navegador."}
      </p>
      <form action={enviar} className="mt-3 grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="wm-id">Client ID</Label>
          <Input id="wm-id" name="client_id" autoComplete="off" className="mt-1" required />
        </div>
        <div>
          <Label htmlFor="wm-secret">Client Secret</Label>
          <Input id="wm-secret" name="client_secret" type="password" autoComplete="new-password" className="mt-1" required />
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="wm-nome">Nome da conta (opcional)</Label>
          <Input id="wm-nome" name="nome" placeholder="Prophecy Studio" className="mt-1" />
        </div>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <Button size="sm" type="submit" disabled={pendente}>
            {pendente ? <Loader2 className="animate-spin" /> : <KeyRound />}
            Testar e salvar
          </Button>
          {estado?.mensagem && <span className={estado.ok ? "text-[12.5px] text-good" : "text-[12.5px] text-bad"}>{estado.mensagem}</span>}
        </div>
      </form>
    </div>
  );
}
