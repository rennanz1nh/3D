import "server-only";
/* Cron plumbing: Vercel's Bearer CRON_SECRET check, cron_runs logging and the ntfy resend. */
import { NextResponse, type NextRequest } from "next/server";
import type { Db } from "@/lib/db/cliente";
import { dbServico } from "@/lib/db/servidor";

/** null when authorized; otherwise the response to return. Without CRON_SECRET nothing runs. */
export function recusarCron(req: NextRequest): NextResponse | null {
  const segredo = process.env.CRON_SECRET?.trim();
  if (!segredo) return NextResponse.json({ erro: "CRON_SECRET não está definido nas variáveis da Vercel." }, { status: 503 });
  if (req.headers.get("authorization") !== `Bearer ${segredo}`) return NextResponse.json({ erro: "Não autorizado" }, { status: 401 });
  return null;
}

/** Runs a job with its row in prophecy_3d.cron_runs. Skips (200) when the service key is missing. */
export async function rodarCron(req: NextRequest, job: string, fn: (db: Db) => Promise<{ status?: "ok" | "erro" | "pulado"; resultado: unknown }>) {
  const recusa = recusarCron(req);
  if (recusa) return recusa;
  const db = dbServico();
  if (!db) return NextResponse.json({ pulado: "SUPABASE_SERVICE_ROLE_KEY não está definida" });
  const { data: run } = await db.from("cron_runs").insert({ job, status: "running" }).select("id").single();
  const fechar = async (status: string, mensagem: unknown) => {
    if (!run?.id) return;
    const texto = typeof mensagem === "string" ? mensagem : JSON.stringify(mensagem);
    await db.from("cron_runs").update({ status, finished_at: new Date().toISOString(), message: texto.slice(0, 4000) }).eq("id", run.id);
  };
  try {
    const { status = "ok", resultado } = await fn(db);
    await fechar(status, resultado);
    return NextResponse.json({ job, status, resultado });
  } catch (e) {
    const erro = e instanceof Error ? e.message : String(e);
    await fechar("erro", erro);
    return NextResponse.json({ job, status: "erro", erro }, { status: 500 });
  }
}

type PayloadNtfy = { topic?: string; title?: string; message?: string; tags?: string[]; click?: string; priority?: number };

/** Resends a stored "Nova venda" push straight to ntfy.sh (JSON body, so emoji work). */
export async function reenviarNtfy(p: PayloadNtfy): Promise<{ ok: true } | { ok: false; erro: string }> {
  if (!p?.topic || !p.title || !p.message) return { ok: false, erro: "alerta sem tópico, título ou mensagem" };
  try {
    const res = await fetch("https://ntfy.sh/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ topic: p.topic, title: p.title, message: p.message, priority: p.priority ?? 4, ...(p.tags?.length ? { tags: p.tags.filter(Boolean) } : {}), ...(p.click ? { click: p.click } : {}) }),
      signal: AbortSignal.timeout(15_000),
    });
    return res.ok ? { ok: true } : { ok: false, erro: `ntfy.sh respondeu ${res.status}` };
  } catch (e) {
    return { ok: false, erro: e instanceof Error ? e.message : "falha de rede" };
  }
}
