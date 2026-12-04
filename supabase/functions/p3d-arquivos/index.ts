// Edge function "p3d-arquivos" (Supabase, projeto CRM - Cosmetic MKT, schema prophecy_3d).
// Guarda os arquivos dos produtos no bucket público "prophecy-3d", em produtos/<slug>/<caminho>.
// Toda escrita exige a senha do estúdio (conferida por prophecy_3d.p3d_conferir_senha, só service_role).
//   { acao: "assinar", senha, produto, caminho } → URL assinada para enviar o arquivo direto ao Storage
//   { acao: "apagar",  senha, produto, caminho } → apaga o arquivo
// A lista de arquivos é pública: prophecy_3d.p3d_listar_arquivos().
import { createClient } from "npm:@supabase/supabase-js@2";

const BUCKET = "prophecy-3d";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
// arquivos/... ou fotos/..., sem "..", só caracteres seguros.
const CAMINHO = /^(arquivos|fotos)(\/[A-Za-z0-9][A-Za-z0-9._ -]{0,120})+$/;

function json(corpo: unknown, status = 200) {
  return new Response(JSON.stringify(corpo), { status, headers: { ...CORS, "Content-Type": "application/json" } });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ erro: "Use POST." }, 405);

  let dados: { acao?: string; senha?: string; produto?: string; caminho?: string };
  try {
    dados = await req.json();
  } catch {
    return json({ erro: "Corpo inválido." }, 400);
  }
  const { acao, senha = "", produto = "", caminho = "" } = dados;
  if (!SLUG.test(produto)) return json({ erro: "Produto inválido." }, 400);
  if (!CAMINHO.test(caminho) || caminho.includes("..")) return json({ erro: "Caminho inválido: use arquivos/... ou fotos/..." }, 400);

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: ok, error: e1 } = await sb.schema("prophecy_3d").rpc("p3d_conferir_senha", { senha: String(senha).trim() });
  if (e1) return json({ erro: "Não consegui conferir a senha agora." }, 500);
  if (!ok) return json({ erro: "Senha incorreta." }, 401);

  const nome = `produtos/${produto}/${caminho}`;
  if (acao === "assinar") {
    const { data, error } = await sb.storage.from(BUCKET).createSignedUploadUrl(nome, { upsert: true });
    if (error) return json({ erro: error.message }, 500);
    return json({ caminho: nome, token: data.token, url: data.signedUrl });
  }
  if (acao === "apagar") {
    const { error } = await sb.storage.from(BUCKET).remove([nome]);
    if (error) return json({ erro: error.message }, 500);
    return json({ ok: true });
  }
  return json({ erro: "Ação desconhecida." }, 400);
});
