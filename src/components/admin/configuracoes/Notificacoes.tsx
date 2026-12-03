"use client";

import { useCallback, useEffect, useState } from "react";
import { Bell, Loader2, RefreshCw, Save, Send, Shuffle } from "lucide-react";
import { Copiar } from "@/components/admin/canais/Copiar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { dataHora } from "@/lib/canais/formato";
import { dbNavegador } from "@/lib/db/cliente";
import { MODELOS_PUSH, ORDEM_MODELOS, preencher } from "./modelos";

type Mestre = { id: string; enabled: boolean; ntfy_topic: string | null };
type Modelo = { trigger_key: string; enabled: boolean; title: string; message: string; tags: string | null };
type Alerta = { order_id: string; canal: string | null; payload: { title?: string; message?: string } | null; status: string; attempts: number; last_error: string | null; created_at: string; sent_at: string | null };

const limparTopico = (t: string) => t.trim().replace(/^https?:\/\//i, "").replace(/^ntfy\.sh\//i, "").replace(/^\/+|\/+$/g, "");

function Interruptor({ ligado, onChange, rotulo }: { ligado: boolean; onChange: (v: boolean) => void; rotulo: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={ligado}
      aria-label={rotulo}
      onClick={() => onChange(!ligado)}
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border border-line transition-colors ${ligado ? "bg-flag" : "bg-surface-2"}`}
    >
      <span className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${ligado ? "translate-x-4" : "translate-x-0.5"}`} />
    </button>
  );
}

function LinhaModelo({ modelo, onSalvo }: { modelo: Modelo; onSalvo: (m: Modelo) => void }) {
  const info = MODELOS_PUSH[modelo.trigger_key];
  const [form, setForm] = useState(modelo);
  const [salvando, setSalvando] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const mudou = form.title !== modelo.title || form.message !== modelo.message || (form.tags ?? "") !== (modelo.tags ?? "") || form.enabled !== modelo.enabled;

  const salvar = async (dados = form) => {
    setSalvando(true);
    setMsg(null);
    const { error } = await dbNavegador()
      .from("push_notifications")
      .update({ enabled: dados.enabled, title: dados.title, message: dados.message, tags: dados.tags?.trim() || null, updated_at: new Date().toISOString() })
      .eq("trigger_key", dados.trigger_key);
    setSalvando(false);
    if (error) setMsg(error.message);
    else onSalvo(dados);
  };

  return (
    <details className="group border-b border-line last:border-0">
      <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="text-[13.5px] font-semibold">{info?.titulo ?? modelo.trigger_key}</p>
          <p className="truncate text-[12px] text-muted">{info?.descricao ?? modelo.trigger_key}</p>
        </div>
        <span onClick={(e) => e.preventDefault()}>
          <Interruptor
            ligado={form.enabled}
            rotulo={`Ligar ${info?.titulo ?? modelo.trigger_key}`}
            onChange={(v) => {
              const novo = { ...form, enabled: v };
              setForm(novo);
              void salvar(novo);
            }}
          />
        </span>
      </summary>
      <div className="space-y-3 px-4 pb-4">
        <div>
          <Label htmlFor={`t-${modelo.trigger_key}`}>Título</Label>
          <Input id={`t-${modelo.trigger_key}`} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="mt-1" />
        </div>
        <div>
          <Label htmlFor={`m-${modelo.trigger_key}`}>Mensagem</Label>
          <textarea
            id={`m-${modelo.trigger_key}`}
            rows={3}
            value={form.message}
            onChange={(e) => setForm({ ...form, message: e.target.value })}
            className="mt-1 w-full rounded-md border border-line bg-surface px-3 py-2 text-[13.5px] text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flag"
          />
        </div>
        <div>
          <Label htmlFor={`g-${modelo.trigger_key}`}>Ícones (tags do ntfy, separadas por vírgula)</Label>
          <Input id={`g-${modelo.trigger_key}`} value={form.tags ?? ""} onChange={(e) => setForm({ ...form, tags: e.target.value })} placeholder="moneybag,tada" className="mt-1" />
        </div>
        {info && (
          <div className="text-[12px] text-muted">
            <p>
              Variáveis:{" "}
              {info.vars.map((v) => (
                <code key={v} className="v2-mono mr-1 rounded bg-surface-2 px-1 py-0.5 text-[11px] text-ink">{`{${v}}`}</code>
              ))}
            </p>
            <div className="mt-2 rounded-md border border-line bg-surface-2 px-3 py-2">
              <p className="v2-mono text-[9.5px] uppercase tracking-[0.14em]">Exemplo</p>
              <p className="font-semibold text-ink">{preencher(form.title, info.exemplo)}</p>
              <p className="whitespace-pre-wrap">{preencher(form.message, info.exemplo)}</p>
            </div>
          </div>
        )}
        <div className="flex items-center gap-3">
          <Button size="sm" onClick={() => salvar()} disabled={!mudou || salvando}>
            {salvando ? <Loader2 className="animate-spin" /> : <Save />}
            Salvar modelo
          </Button>
          {msg && <span className="text-[12px] text-bad">{msg}</span>}
        </div>
      </div>
    </details>
  );
}

export function Notificacoes() {
  const [mestre, setMestre] = useState<Mestre | null>(null);
  const [topico, setTopico] = useState("");
  const [modelos, setModelos] = useState<Modelo[] | null>(null);
  const [alertas, setAlertas] = useState<Alerta[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<"salvar" | "teste" | null>(null);

  const carregar = useCallback(async () => {
    const db = dbNavegador();
    const [m, p, a] = await Promise.all([
      db.from("notification_settings").select("id, enabled, ntfy_topic").limit(1).maybeSingle(),
      db.from("push_notifications").select("trigger_key, enabled, title, message, tags"),
      db.from("order_alerts").select("order_id, canal, payload, status, attempts, last_error, created_at, sent_at").order("created_at", { ascending: false }).limit(20),
    ]);
    if (m.error || p.error) setErro((m.error ?? p.error)!.message);
    if (m.data) {
      setMestre(m.data as Mestre);
      setTopico((m.data as Mestre).ntfy_topic ?? "");
    }
    const lista = ((p.data ?? []) as Modelo[]).sort((x, y) => {
      const ix = ORDEM_MODELOS.indexOf(x.trigger_key), iy = ORDEM_MODELOS.indexOf(y.trigger_key);
      return (ix < 0 ? 99 : ix) - (iy < 0 ? 99 : iy);
    });
    setModelos(lista);
    setAlertas((a.data ?? []) as Alerta[]);
  }, []);

  useEffect(() => {
    // Initial load from Supabase (browser session; RLS lets admins read these tables).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void carregar();
  }, [carregar]);

  const salvarMestre = async (dados: Partial<Mestre>) => {
    if (!mestre) return;
    setOcupado("salvar");
    setMsg(null);
    const { error } = await dbNavegador().from("notification_settings").update({ ...dados, updated_at: new Date().toISOString() }).eq("id", mestre.id);
    setOcupado(null);
    if (error) setMsg(error.message);
    else {
      setMestre({ ...mestre, ...dados });
      setMsg("Salvo.");
    }
  };

  const testar = async () => {
    setOcupado("teste");
    setMsg(null);
    const { data, error } = await dbNavegador().rpc("testar_push");
    setOcupado(null);
    setMsg(error ? error.message : data == null ? "Nada enviado: confira se as notificações estão ligadas e o tópico salvo." : "Teste enviado. Deve chegar no celular em segundos.");
  };

  if (erro) return <p className="rounded-lg bg-bad-bg px-3.5 py-2.5 text-[13px] text-bad">Não consegui ler as configurações: {erro}</p>;
  if (!mestre || !modelos) return <p className="flex items-center gap-2 text-[13px] text-muted"><Loader2 className="h-4 w-4 animate-spin" /> Carregando…</p>;

  const topicoSalvo = mestre.ntfy_topic ?? "";
  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-line bg-surface p-4">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-pill text-accent">
            <Bell className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[15px] font-bold">Notificações no celular</h2>
            <p className="text-[12.5px] text-muted">
              Pelo app gratuito{" "}
              <a href="https://ntfy.sh" target="_blank" rel="noopener noreferrer" className="font-semibold text-accent hover:underline">ntfy</a>
              . O banco manda o push assim que um pedido entra; o cron a cada 10 minutos reenvia o que falhar.
            </p>
          </div>
          <Interruptor ligado={mestre.enabled} rotulo="Notificações ligadas" onChange={(v) => salvarMestre({ enabled: v })} />
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div>
            <Label htmlFor="topico">Tópico ntfy da Prophecy</Label>
            <div className="mt-1 flex gap-1.5">
              <Input id="topico" value={topico} onChange={(e) => setTopico(e.target.value)} className="v2-mono text-[12.5px]" />
              <Button
                variant="outline"
                size="icon"
                aria-label="Gerar tópico novo"
                title="Gerar tópico novo"
                onClick={() => setTopico(`prophecy-studio-${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`)}
              >
                <Shuffle />
              </Button>
            </div>
            {topicoSalvo && <Copiar valor={topicoSalvo} className="mt-2" />}
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" onClick={() => salvarMestre({ ntfy_topic: limparTopico(topico) || null })} disabled={ocupado !== null || limparTopico(topico) === topicoSalvo}>
                {ocupado === "salvar" ? <Loader2 className="animate-spin" /> : <Save />}
                Salvar tópico
              </Button>
              <Button size="sm" variant="outline" onClick={testar} disabled={ocupado !== null || !topicoSalvo}>
                {ocupado === "teste" ? <Loader2 className="animate-spin" /> : <Send />}
                Enviar teste
              </Button>
            </div>
            {msg && <p className="mt-2 text-[12.5px] text-muted">{msg}</p>}
          </div>
          <div className="rounded-lg border border-line bg-surface-2 p-3 text-[12.5px]">
            <p className="font-semibold">Como receber no celular</p>
            <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-muted">
              <li>Instale o app <b>ntfy</b> (App Store ou Google Play).</li>
              <li>Toque em <b>+</b> (Subscribe to topic) e cole o tópico acima, com o servidor padrão ntfy.sh.</li>
              <li>Toque em <b>Enviar teste</b> aqui e confira se chegou.</li>
            </ol>
            <p className="mt-2 text-muted">Quem souber o nome do tópico consegue ler os avisos: use um nome difícil (botão de embaralhar) e não use o tópico da Cosmetic. Ao trocar, assine o novo nome no app.</p>
          </div>
        </div>
      </div>

      <div>
        <h3 className="mb-2 text-[15px] font-bold">Modelos dos avisos</h3>
        <div className="overflow-hidden rounded-xl border border-line bg-surface">
          {modelos.map((m) => (
            <LinhaModelo key={m.trigger_key} modelo={m} onSalvo={(novo) => setModelos((l) => l?.map((x) => (x.trigger_key === novo.trigger_key ? novo : x)) ?? null)} />
          ))}
        </div>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-[15px] font-bold">Últimos avisos de venda</h3>
          <Button size="sm" variant="ghost" onClick={() => void carregar()}>
            <RefreshCw /> Atualizar
          </Button>
        </div>
        <div className="overflow-hidden rounded-xl border border-line bg-surface">
          {alertas.map((a) => (
            <div key={a.order_id} className="flex flex-col gap-1 border-b border-line px-4 py-2.5 text-[12.5px] last:border-0 sm:flex-row sm:items-center sm:gap-3">
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{a.payload?.title ?? a.canal ?? "Pedido"}</p>
                <p className="truncate text-muted">{a.payload?.message ?? ""}</p>
                {a.last_error && a.status !== "sent" && <p className="truncate text-bad">{a.last_error}</p>}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Badge variant={a.status === "sent" ? "good" : a.status === "pending" ? "warn" : a.status === "gave_up" ? "bad" : "warn"}>
                  {{ sent: "entregue", pending: "enviando", failed: "falhou — reenviando", gave_up: "desistiu" }[a.status] ?? a.status}
                </Badge>
                <span className="text-muted">{a.attempts}× · {dataHora(a.sent_at ?? a.created_at)}</span>
              </div>
            </div>
          ))}
          {!alertas.length && <p className="px-4 py-6 text-center text-[13px] text-muted">Nenhum aviso de venda ainda.</p>}
        </div>
      </div>
    </div>
  );
}
