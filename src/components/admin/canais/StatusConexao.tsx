import { Badge } from "@/components/ui/badge";
import type { ConexaoCanal } from "@/lib/loja/tipos";

export function StatusConexao({ status }: { status: ConexaoCanal["status"] | undefined }) {
  if (status === "connected") return <Badge variant="good">Conectado</Badge>;
  if (status === "error") return <Badge variant="bad">Erro — reconectar</Badge>;
  return <Badge variant="muted">Desconectado</Badge>;
}
