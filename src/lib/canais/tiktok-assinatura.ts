/* TikTok Shop request signature (pure): sort query params (minus sign/access_token), concatenate
   key+value, prefix the path, append the JSON body, wrap with the app secret on both sides and
   HMAC-SHA256 it with the app secret. */
import { createHmac } from "node:crypto";

export function assinarTikTok({ caminho, consulta, corpo, segredo }: { caminho: string; consulta: Record<string, string>; corpo?: string; segredo: string }) {
  const chaves = Object.keys(consulta).filter((k) => k !== "sign" && k !== "access_token").sort();
  const entrada = caminho + chaves.map((k) => k + consulta[k]).join("") + (corpo ?? "");
  return createHmac("sha256", segredo).update(segredo + entrada + segredo).digest("hex");
}
