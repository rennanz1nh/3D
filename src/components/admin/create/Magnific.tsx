"use client";

/* A conta do Magnific do estúdio: conectar (OAuth pelo MCP deles), ver o saldo de créditos e
   desconectar. Quem desenha as artes com o Magnific é a esteira (PainelArtes); aqui é só a conta.
   As chaves e os tokens ficam no servidor (prophecy_3d.magnific_connection, só service_role). */

import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, Link2, Loader2, LogOut, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { MODELOS_MAGNIFIC } from "@/lib/create/magnific/catalogo";
import { Aviso } from "./bits";

type Saldo = { disponivel: number; total: number | null; gasto: number | null; plano: string | null };
type Estado = { conectado: boolean; conectadoEm?: string | null; saldo?: Saldo };

const data = (iso?: string | null) => (iso ? new Date(iso).toLocaleString("pt-BR") : "");

type Resposta = { estado: Estado | null; erro: string };

/** Pergunta o estado da conta ao servidor. Fora do componente: não mexe em estado do React. */
async function buscarSaldo(): Promise<Resposta> {
  try {
    const r = await fetch("/api/create/magnific/saldo", { cache: "no-store" });
    const j = (await r.json()) as Estado & { erro?: string };
    if (r.ok) return { estado: j, erro: "" };
    return { estado: { conectado: r.status !== 409 && !!j.conectado }, erro: j.erro ?? "Não foi possível falar com o Magnific." };
  } catch {
    return { estado: null, erro: "Não foi possível falar com o servidor." };
  }
}

export function Magnific() {
  const router = useRouter();
  const busca = useSearchParams();
  const [estado, setEstado] = useState<Estado | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [indo, setIndo] = useState<"conectar" | "desconectar" | null>(null);
  const [erro, setErro] = useState(busca.get("erro") ?? "");
  const voltou = busca.get("conectado") === "1";

  const aplicar = useCallback((r: Resposta) => {
    if (r.estado) setEstado(r.estado);
    setErro(r.erro);
    setCarregando(false);
  }, []);

  const ler = useCallback(async () => {
    setCarregando(true);
    aplicar(await buscarSaldo());
  }, [aplicar]);

  // A primeira leitura: o setState só acontece quando a resposta chega.
  useEffect(() => {
    let vivo = true;
    void buscarSaldo().then((r) => {
      if (vivo) aplicar(r);
    });
    return () => {
      vivo = false;
    };
  }, [aplicar]);

  const conectar = async () => {
    setErro("");
    setIndo("conectar");
    try {
      const r = await fetch("/api/create/magnific/conectar", { method: "POST" });
      const j = (await r.json()) as { urlAutorizacao?: string; conectado?: boolean; erro?: string };
      if (j.urlAutorizacao) {
        window.location.assign(j.urlAutorizacao);
        return;
      }
      if (j.conectado) await ler();
      else setErro(j.erro ?? "O Magnific não devolveu a página de login.");
    } catch {
      setErro("Não foi possível começar o login do Magnific.");
    } finally {
      setIndo(null);
    }
  };

  const desconectar = async () => {
    if (!window.confirm("Desconectar a conta do Magnific? As artes já feitas continuam no bucket.")) return;
    setErro("");
    setIndo("desconectar");
    try {
      await fetch("/api/create/magnific/conectar", { method: "DELETE" });
      router.replace("/admin/create/magnific");
      await ler();
    } finally {
      setIndo(null);
    }
  };

  const conectado = !!estado?.conectado;

  return (
    <div className="flex flex-col gap-4">
      {voltou && conectado && <Aviso tom="bom">Conta do Magnific conectada. O motor “Magnific” já aparece na esteira de artes.</Aviso>}
      {erro && <Aviso tom="erro">{erro}</Aviso>}

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <CardTitle className="flex items-center gap-2">
              Conta do Magnific
              {carregando ? (
                <Loader2 className="h-4 w-4 animate-spin text-muted" />
              ) : conectado ? (
                <Badge variant="good">conectada</Badge>
              ) : (
                <Badge variant="outline">desconectada</Badge>
              )}
            </CardTitle>
            <CardDescription>
              As artes de IA da esteira saem daqui (Nano Banana), com a foto do produto como referência. Gasta créditos da conta do Magnific.
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => void ler()} disabled={carregando}>
              <RefreshCw /> Atualizar
            </Button>
            {conectado ? (
              <Button variant="outline" className="text-bad" onClick={() => void desconectar()} disabled={indo === "desconectar"}>
                {indo === "desconectar" ? <Loader2 className="animate-spin" /> : <LogOut />} Desconectar
              </Button>
            ) : (
              <Button onClick={() => void conectar()} disabled={indo === "conectar"}>
                {indo === "conectar" ? <Loader2 className="animate-spin" /> : <Link2 />} Conectar o Magnific
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {conectado ? (
            <>
              <div className="flex flex-wrap gap-2">
                <Badge variant={estado?.saldo && estado.saldo.disponivel > 0 ? "good" : "outline"}>
                  {estado?.saldo ? `${estado.saldo.disponivel} crédito(s) disponíveis` : "saldo indisponível"}
                </Badge>
                {estado?.saldo?.total != null && <Badge variant="outline">plano com {estado.saldo.total}</Badge>}
                {estado?.saldo?.gasto != null && <Badge variant="outline">{estado.saldo.gasto} já usados</Badge>}
                {estado?.saldo?.plano && <Badge variant="outline">{estado.saldo.plano}</Badge>}
              </div>
              {estado?.conectadoEm && <p className="text-[12px] text-muted">Conectada em {data(estado.conectadoEm)}.</p>}
              <p className="flex items-center gap-1.5 text-[12px] text-muted">
                <CheckCircle2 className="h-3.5 w-3.5 text-good" /> Tudo que a esteira cria fica na pasta “Prophecy Studios 3D” da conta.
              </p>
            </>
          ) : (
            <p className="text-[13px] text-muted">
              Conectar abre o login do Magnific numa página deles. Nada da senha passa por aqui: o estúdio guarda só o token, no banco, fora do
              repositório. Sem a conta conectada, a esteira continua funcionando com os templates e com o Gemini.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Modelos de imagem</CardTitle>
          <CardDescription>O modelo é escolhido na esteira, no topo do painel das artes.</CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="flex flex-col gap-2">
            {MODELOS_MAGNIFIC.map((m) => (
              <li key={m.id} className="flex flex-col gap-0.5 rounded-xl border border-line bg-surface p-3">
                <span className="text-[13.5px] font-bold">{m.rotulo}</span>
                <span className="text-[12px] text-muted">{m.nota}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
