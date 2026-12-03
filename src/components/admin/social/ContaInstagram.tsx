"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Loader2, Plug, RefreshCw, Save, Unplug } from "lucide-react";
import { escolherContaZernio, listarContasZernio, salvarFuso } from "@/app/admin/social/acoes";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { ConexaoCanal } from "@/lib/loja/tipos";
import { dataHoraUS } from "@/lib/social/calendario";
import { FUSO_PADRAO } from "@/lib/social/posts";
import type { ContaZernio } from "@/lib/social/zernio";
import { cn } from "@/lib/utils";
import { Aviso, Campo, Selecao } from "@/components/admin/create/bits";
import { carregarConexaoInstagram } from "./dados";

const FUSOS = [
  ["America/New_York", "Leste (Flórida, NY) — ET"],
  ["America/Chicago", "Central — CT"],
  ["America/Denver", "Montanha — MT"],
  ["America/Phoenix", "Arizona — MST"],
  ["America/Los_Angeles", "Pacífico — PT"],
  ["America/Sao_Paulo", "Brasília — BRT"],
] as const;

const ROTULO_CONEXAO: Record<ConexaoCanal["status"], { texto: string; variante: "good" | "muted" | "bad" }> = {
  connected: { texto: "Conectado", variante: "good" },
  disconnected: { texto: "Desconectado", variante: "muted" },
  error: { texto: "Erro", variante: "bad" },
};

export function ContaInstagram({ zernio }: { zernio: boolean }) {
  const [conexao, setConexao] = useState<ConexaoCanal | null | undefined>(undefined);
  const [contas, setContas] = useState<ContaZernio[] | null>(null);
  const [escolhida, setEscolhida] = useState<string | null>(null);
  const [fuso, setFuso] = useState<string>(FUSO_PADRAO);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");

  const lerConexao = useCallback(async () => {
    const c = await carregarConexaoInstagram().catch(() => null);
    setConexao(c);
    const tz = c?.settings?.timezone;
    if (typeof tz === "string" && tz) setFuso(tz);
  }, []);

  const lerContas = useCallback(async () => {
    if (!zernio) return;
    const r = await listarContasZernio();
    if (!r.ok) {
      setErro(r.erro);
      setContas([]);
      return;
    }
    setContas(r.contas);
    setEscolhida(r.escolhida);
  }, [zernio]);

  useEffect(() => {
    let vivo = true;
    carregarConexaoInstagram()
      .catch(() => null)
      .then((c) => {
        if (!vivo) return;
        setConexao(c);
        const tz = c?.settings?.timezone;
        if (typeof tz === "string" && tz) setFuso(tz);
      });
    if (zernio)
      listarContasZernio()
        .then((r) => {
          if (!vivo) return;
          if (!r.ok) {
            setErro(r.erro);
            setContas([]);
          } else {
            setContas(r.contas);
            setEscolhida(r.escolhida);
          }
        })
        .catch((e) => vivo && (setErro((e as Error).message), setContas([])));
    return () => {
      vivo = false;
    };
  }, [zernio]);

  const rodar = async (qual: string, f: () => Promise<string | void>) => {
    setOcupado(qual);
    setErro("");
    setAviso("");
    try {
      const msg = await f();
      if (msg) setAviso(msg);
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setOcupado(null);
    }
  };

  const usarConta = (c: ContaZernio | null) =>
    rodar(c ? `conta-${c.id}` : "desligar", async () => {
      const r = await escolherContaZernio(c ? { id: c.id, usuario: c.usuario } : null);
      if (!r.ok) throw new Error(r.erro ?? "Não salvou.");
      setEscolhida(c?.id ?? null);
      await lerConexao();
      return c ? `Publicando como @${c.usuario.replace(/^@/, "")}.` : "Conta desligada.";
    });

  const st = conexao ? ROTULO_CONEXAO[conexao.status] : ROTULO_CONEXAO.disconnected;
  const fusoConhecido = FUSOS.some(([v]) => v === fuso);

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[15px] font-extrabold">Instagram</h2>
          {conexao === undefined ? <Loader2 className="h-4 w-4 animate-spin text-muted" /> : <Badge variant={st.variante}>{st.texto}</Badge>}
        </div>
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-[13px]">
          <dt className="text-muted">Conta</dt>
          <dd className="truncate font-semibold">{conexao?.account_name ?? "—"}</dd>
          <dt className="text-muted">Desde</dt>
          <dd>{conexao?.connected_at ? dataHoraUS(conexao.connected_at) : "—"}</dd>
          <dt className="text-muted">Publicação</dt>
          <dd>{zernio ? "Automática (Zernio)" : "Manual"}</dd>
        </dl>
        {conexao?.last_error && <Aviso tom="erro">{conexao.last_error}</Aviso>}

        <div className="flex flex-col gap-2 border-t border-line pt-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[13px] font-bold">Contas no Zernio</h3>
            {zernio && (
              <Button type="button" variant="ghost" size="sm" disabled={!!ocupado} onClick={() => rodar("listar", async () => void (await lerContas()))}>
                {ocupado === "listar" ? <Loader2 className="animate-spin" /> : <RefreshCw />} Atualizar
              </Button>
            )}
          </div>
          {!zernio ? (
            <Aviso tom="atencao">
              <code className="v2-mono">ZERNIO_API_KEY</code> não está configurada na Vercel. Os posts continuam funcionando pelo fluxo “Publicar manualmente”.
            </Aviso>
          ) : contas === null ? (
            <p className="flex items-center gap-2 text-[13px] text-muted">
              <Loader2 className="h-4 w-4 animate-spin" /> Buscando contas…
            </p>
          ) : contas.length === 0 ? (
            <p className="text-[13px] text-muted">Nenhuma conta do Instagram conectada no Zernio. Conecte em zernio.com (Accounts → Instagram) e clique em Atualizar.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {contas.map((c) => {
                const ativa = escolhida === c.id;
                return (
                  <li key={c.id} className={cn("flex items-center gap-3 rounded-lg border p-2", ativa ? "border-flag bg-pill" : "border-line")}>
                    {c.foto ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={c.foto} alt="" className="h-9 w-9 shrink-0 rounded-full object-cover" />
                    ) : (
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-surface-2 text-[13px] font-bold">{c.usuario.slice(0, 1).toUpperCase() || "@"}</span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold">@{c.usuario.replace(/^@/, "")}</p>
                      {c.nome && <p className="truncate text-[11.5px] text-muted">{c.nome}</p>}
                    </div>
                    {ativa ? (
                      <span className="flex items-center gap-1 text-[12px] font-semibold text-good">
                        <CheckCircle2 className="h-4 w-4" /> Em uso
                      </span>
                    ) : (
                      <Button type="button" size="sm" variant="outline" disabled={!!ocupado} onClick={() => usarConta(c)}>
                        {ocupado === `conta-${c.id}` ? <Loader2 className="animate-spin" /> : <Plug />} Usar
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {zernio && escolhida && (
            <Button type="button" variant="ghost" size="sm" className="self-start text-bad" disabled={!!ocupado} onClick={() => usarConta(null)}>
              {ocupado === "desligar" ? <Loader2 className="animate-spin" /> : <Unplug />} Desligar conta
            </Button>
          )}
        </div>

        <div className="flex flex-col gap-2 border-t border-line pt-3">
          <Campo rotulo="Fuso dos agendamentos" dica="A data e a hora que você escolhe no post são enviadas ao Zernio neste fuso.">
            <div className="flex gap-2">
              <Selecao value={fuso} onChange={(e) => setFuso(e.target.value)} className="min-w-0 flex-1">
                {!fusoConhecido && <option value={fuso}>{fuso}</option>}
                {FUSOS.map(([v, r]) => (
                  <option key={v} value={v}>
                    {r}
                  </option>
                ))}
              </Selecao>
              <Button
                type="button"
                variant="outline"
                disabled={!!ocupado}
                onClick={() =>
                  rodar("fuso", async () => {
                    const r = await salvarFuso(fuso);
                    if (!r.ok) throw new Error(r.erro ?? "Não salvou.");
                    return "Fuso salvo.";
                  })
                }
              >
                {ocupado === "fuso" ? <Loader2 className="animate-spin" /> : <Save />} Salvar
              </Button>
            </div>
          </Campo>
        </div>
        {erro && <Aviso tom="erro">{erro}</Aviso>}
        {aviso && <Aviso tom="bom">{aviso}</Aviso>}
      </section>

      <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4 text-[13px] leading-relaxed">
        <h2 className="text-[15px] font-extrabold">Como a publicação funciona</h2>
        <div className="flex flex-col gap-1">
          <h3 className="font-bold">Automática (Zernio)</h3>
          <ol className="list-decimal space-y-1 pl-5 text-muted">
            <li>
              Crie uma conta em zernio.com, conecte o Instagram (conta profissional ou de criador) e gere uma API key.
            </li>
            <li>
              Na Vercel, adicione <code className="v2-mono">ZERNIO_API_KEY</code> (e, se usar vários perfis, <code className="v2-mono">ZERNIO_PROFILE_ID</code>). A chave fica só no servidor; o navegador nunca a vê.
            </li>
            <li>Volte aqui, clique em Atualizar e escolha a conta em “Contas no Zernio”.</li>
            <li>No post: “Publicar agora” envia na hora; “Agendar” manda a data/hora para o Zernio publicar sozinho. “Atualizar status” traz o link do post.</li>
          </ol>
        </div>
        <div className="flex flex-col gap-1">
          <h3 className="font-bold">Manual (sem chave)</h3>
          <ol className="list-decimal space-y-1 pl-5 text-muted">
            <li>Abra o post e clique em “Publicar manualmente”.</li>
            <li>Copie a legenda com as hashtags e baixe as mídias.</li>
            <li>Poste pelo app do Instagram e cole o link do post para marcar como publicado.</li>
          </ol>
          <p className="text-muted">O calendário serve de agenda nos dois modos: posts com data aparecem lá mesmo sem o Zernio.</p>
        </div>
        <div className="flex flex-col gap-1">
          <h3 className="font-bold">Regras do Instagram</h3>
          <ul className="list-disc space-y-1 pl-5 text-muted">
            <li>Até 30 hashtags e 2.200 caracteres na legenda.</li>
            <li>Carrossel: 2 a 10 itens. Reel: um vídeo. Story: uma mídia (sem legenda).</li>
            <li>As mídias precisam estar em link público (o upload daqui já vai para o bucket público).</li>
          </ul>
        </div>
      </section>
    </div>
  );
}
