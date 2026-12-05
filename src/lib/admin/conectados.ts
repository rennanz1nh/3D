import { carregarConexoes } from "@/lib/canais/painel";
import { CANAIS_VENDA } from "@/lib/canais/tipos";
import { iaConfigurada } from "@/lib/ia";
import { imagemIAConfigurada } from "@/lib/create/imagem-ia";

/* What the product page needs to know about the studio's connections (server side): which sales
   channels are live — the others stay greyed out in the Especificações tab — and which AI keys the
   server has. */

/** Sales channels with a healthy connection on /admin/canais. */
export async function canaisConectados(): Promise<string[]> {
  try {
    const conexoes = await carregarConexoes();
    return (CANAIS_VENDA as readonly string[]).filter((c) => conexoes[c]?.status === "connected");
  } catch {
    return [];
  }
}

/** Which AI the server can use: `texto` writes the listing, `imagem` draws the arts. */
export const estadoIA = () => ({ texto: iaConfigurada(), imagem: imagemIAConfigurada() });
