/* What the admin shows about each channel: name, colours, the env vars of the Prophecy app on each
   provider and the steps to create it. Client-safe (only env var NAMES live here, never values). */
import type { CanalPedido } from "@/lib/loja/tipos";
import type { CanalVenda } from "./tipos";

export type VarAmbiente = { nome: string; descricao: string; opcional?: boolean };

export type InfoCanal = {
  id: CanalVenda;
  nome: string;
  /** Value of orders.channel for this channel. */
  canalPedido: CanalPedido;
  /** Brand colour of the logo chip (background / text). */
  cor: string;
  corTexto: string;
  sigla: string;
  /** "oauth": the seller clicks Conectar and approves on the provider. "chaves": API keys pasted/set (Walmart). */
  conexao: "oauth" | "chaves";
  descricao: string;
  env: VarAmbiente[];
  /** Where the owner creates the Prophecy app. */
  portalDev: { nome: string; url: string };
  /** Seller dashboard (link from the page). */
  painelVendedor: string;
  /** Step by step to create the app on the provider. {redirect} is replaced by the callback URL. */
  passos: string[];
  /** Where the redirect URL is registered ("" when the provider has no redirect URL). */
  ondeRedirect: string;
};

export const INFO_CANAIS: Record<CanalVenda, InfoCanal> = {
  amazon: {
    id: "amazon",
    nome: "Amazon",
    canalPedido: "Amazon",
    cor: "#232F3E",
    corTexto: "#FF9900",
    sigla: "a",
    conexao: "oauth",
    descricao: "Amazon.com (EUA) pelo Selling Partner API: pedidos a cada 15 minutos, com o aviso “Venda Amazon” no celular.",
    env: [
      { nome: "AMAZON_LWA_CLIENT_ID", descricao: "LWA client identifier do app SP-API da Prophecy" },
      { nome: "AMAZON_LWA_CLIENT_SECRET", descricao: "LWA client secret do mesmo app" },
      { nome: "AMAZON_APP_ID", descricao: "Application ID (amzn1.sp.solution…) usado na tela de autorização" },
      { nome: "AMAZON_APP_BETA", descricao: "“true” enquanto o app estiver em rascunho (Draft) — adiciona version=beta", opcional: true },
    ],
    portalDev: { nome: "Seller Central › Apps and Services › Develop Apps", url: "https://sellercentral.amazon.com/sellingpartner/developerconsole" },
    painelVendedor: "https://sellercentral.amazon.com/",
    passos: [
      "Na conta de vendedor NOVA da Prophecy (não use a da Cosmetic), registre-se como desenvolvedor (Develop Apps › Developer profile).",
      "Crie um app “Prophecy Studio” do tipo SP-API, com os papéis Inventory and Order Tracking e Product Listing.",
      "Em OAuth Login URI coloque {login} e em OAuth Redirect URI coloque {redirect}.",
      "Copie LWA client ID, client secret e o Application ID para as variáveis da Vercel.",
      "Enquanto o app estiver em Draft, defina AMAZON_APP_BETA=true.",
    ],
    ondeRedirect: "OAuth Redirect URI do app",
  },
  ebay: {
    id: "ebay",
    nome: "eBay",
    canalPedido: "eBay",
    cor: "#FFFFFF",
    corTexto: "#E53238",
    sigla: "e",
    conexao: "oauth",
    descricao: "eBay.com pela Sell Fulfillment API: pedidos a cada 15 minutos; o token é renovado todo dia e avisa se precisar reconectar.",
    env: [
      { nome: "EBAY_CLIENT_ID", descricao: "App ID (Client ID) do keyset de Production" },
      { nome: "EBAY_CLIENT_SECRET", descricao: "Cert ID (Client Secret) do mesmo keyset" },
      { nome: "EBAY_RU_NAME", descricao: "RuName (eBay Redirect URL name) criado em User Tokens" },
    ],
    portalDev: { nome: "eBay Developers Program", url: "https://developer.ebay.com/my/keys" },
    painelVendedor: "https://www.ebay.com/sh/ord",
    passos: [
      "Entre no eBay Developers Program com a conta NOVA da Prophecy e crie um keyset de Production.",
      "Em User Tokens › Get a Token from eBay via Your Application, adicione um RuName.",
      "No RuName, “Your auth accepted URL” = {redirect} e “Your auth declined URL” = {recusado}.",
      "Copie App ID, Cert ID e o RuName para as variáveis da Vercel.",
      "Responda à notificação de exclusão de conta (Marketplace Account Deletion) ou marque a isenção, senão o keyset fica bloqueado.",
    ],
    ondeRedirect: "Your auth accepted URL do RuName",
  },
  etsy: {
    id: "etsy",
    nome: "Etsy",
    canalPedido: "Etsy",
    cor: "#F1641E",
    corTexto: "#FFFFFF",
    sigla: "E",
    conexao: "oauth",
    descricao: "Loja Etsy pela Open API v3 (OAuth2 com PKCE): recibos a cada 15 minutos.",
    env: [
      { nome: "ETSY_API_KEY", descricao: "Keystring do app (é o client_id do OAuth)" },
      { nome: "ETSY_SHARED_SECRET", descricao: "Shared secret do app (vai no cabeçalho x-api-key junto com a keystring)" },
    ],
    portalDev: { nome: "Etsy Developers › Your apps", url: "https://www.etsy.com/developers/your-apps" },
    painelVendedor: "https://www.etsy.com/your/orders/sold",
    passos: [
      "Com a conta Etsy NOVA da Prophecy, crie um app em etsy.com/developers/register.",
      "Em “Callback URLs” adicione {redirect}.",
      "Copie a Keystring para ETSY_API_KEY e o Shared secret para ETSY_SHARED_SECRET.",
      "Apps novos começam com acesso pessoal: basta para a própria loja.",
    ],
    ondeRedirect: "Callback URLs do app",
  },
  walmart: {
    id: "walmart",
    nome: "Walmart",
    canalPedido: "Walmart",
    cor: "#0071DC",
    corTexto: "#FFC220",
    sigla: "W",
    conexao: "chaves",
    descricao: "Walmart Marketplace (EUA) com Client ID e Client Secret (client credentials): pedidos a cada 15 minutos.",
    env: [
      { nome: "WALMART_CLIENT_ID", descricao: "Client ID da chave de produção (ou cole na aba Configurações)", opcional: true },
      { nome: "WALMART_CLIENT_SECRET", descricao: "Client Secret da mesma chave (ou cole na aba Configurações)", opcional: true },
    ],
    portalDev: { nome: "Walmart Developer Portal › API Keys", url: "https://developer.walmart.com/account/generateKey" },
    painelVendedor: "https://seller.walmart.com/",
    passos: [
      "Com a conta de vendedor NOVA da Prophecy aprovada no Walmart Marketplace, abra o Developer Portal.",
      "Em API Keys › Production Keys, gere uma chave (Full Access ou Orders + Items).",
      "Coloque Client ID e Client Secret nas variáveis WALMART_CLIENT_ID/WALMART_CLIENT_SECRET, ou cole na aba Configurações (ficam só no servidor).",
      "Walmart não usa URL de retorno: a conexão é testada pedindo um token.",
    ],
    ondeRedirect: "",
  },
  tiktok: {
    id: "tiktok",
    nome: "TikTok Shop",
    canalPedido: "TikTok Shop",
    cor: "#000000",
    corTexto: "#FFFFFF",
    sigla: "T",
    conexao: "oauth",
    descricao: "TikTok Shop (EUA) pela Partner API 202309: pedidos a cada 15 minutos.",
    env: [
      { nome: "TIKTOK_APP_KEY", descricao: "App key do app no TikTok Shop Partner Center" },
      { nome: "TIKTOK_APP_SECRET", descricao: "App secret do mesmo app" },
      { nome: "TIKTOK_SERVICE_ID", descricao: "Service ID do app (vai no link de autorização)" },
      { nome: "TIKTOK_AUTH_URL", descricao: "Link de autorização do Partner Center, se for diferente de services.tiktokshops.us", opcional: true },
    ],
    portalDev: { nome: "TikTok Shop Partner Center", url: "https://partner.tiktokshop.com/" },
    painelVendedor: "https://seller-us.tiktok.com/",
    passos: [
      "No Partner Center, crie um app próprio (Custom app / Seller in-house) para o mercado US com a loja NOVA da Prophecy.",
      "Peça os escopos de Order Information e Product, e em Redirect URL coloque {redirect}.",
      "Copie App key, App secret e Service ID para as variáveis da Vercel.",
      "Se o Partner Center mostrar outro “Authorization link”, salve-o em TIKTOK_AUTH_URL.",
    ],
    ondeRedirect: "Redirect URL do app",
  },
};

export const ORDEM_CANAIS: CanalVenda[] = ["etsy", "amazon", "ebay", "tiktok", "walmart"];

/** Channel of an orders.channel value. */
export const canalDoPedido = (c: string): CanalVenda | null =>
  (Object.values(INFO_CANAIS).find((i) => i.canalPedido === c)?.id as CanalVenda | undefined) ?? null;

/** Every env var the site reads, grouped, for the Integrações checklist (names only). */
export const VARIAVEIS_SITE: { grupo: string; vars: VarAmbiente[] }[] = [
  {
    grupo: "Banco e login (Supabase)",
    vars: [
      { nome: "NEXT_PUBLIC_SUPABASE_URL", descricao: "URL do projeto (tem valor padrão no código)", opcional: true },
      { nome: "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", descricao: "Chave pública (tem valor padrão no código)", opcional: true },
      { nome: "SUPABASE_SERVICE_ROLE_KEY", descricao: "Chave service_role: crons, conexões dos canais e tokens" },
    ],
  },
  {
    grupo: "Site",
    vars: [
      { nome: "NEXT_PUBLIC_SITE_URL", descricao: "Endereço público da loja (links e SEO)", opcional: true },
      { nome: "CRON_SECRET", descricao: "Segredo que a Vercel manda nos crons (Authorization: Bearer …)" },
      { nome: "OAUTH_STATE_SECRET", descricao: "Assina o cookie de estado do OAuth (se faltar, usa a chave service_role)", opcional: true },
    ],
  },
  {
    grupo: "Pagamentos (Stripe)",
    vars: [
      { nome: "STRIPE_SECRET_KEY", descricao: "Chave secreta do Stripe (checkout do site)" },
      { nome: "STRIPE_WEBHOOK_SECRET", descricao: "Segredo do webhook do Stripe" },
      { nome: "NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY", descricao: "Chave pública do Stripe", opcional: true },
    ],
  },
  {
    grupo: "Inteligência artificial",
    vars: [
      { nome: "ANTHROPIC_API_KEY", descricao: "Claude direto (sem ela usa o Vercel AI Gateway)", opcional: true },
      { nome: "CLAUDE_MODELO", descricao: "Modelo do Claude (padrão claude-opus-5-5)", opcional: true },
      { nome: "AI_GATEWAY_API_KEY", descricao: "Vercel AI Gateway fora da Vercel (na Vercel usa OIDC)", opcional: true },
      { nome: "GEMINI_API_KEY", descricao: "Destrava as cenas com IA do Create 3D (ou GOOGLE_GEMINI_API_KEY)", opcional: true },
    ],
  },
  {
    grupo: "Redes sociais (Zernio)",
    vars: [
      { nome: "ZERNIO_API_KEY", descricao: "Chave da conta Zernio: publica e lê os posts das redes sociais" },
      { nome: "ZERNIO_PROFILE_ID", descricao: "Restringe a lista de contas a um perfil do Zernio", opcional: true },
    ],
  },
  ...(["etsy", "amazon", "ebay", "tiktok", "walmart"] as CanalVenda[]).map((c) => ({ grupo: INFO_CANAIS[c].nome, vars: INFO_CANAIS[c].env })),
];
