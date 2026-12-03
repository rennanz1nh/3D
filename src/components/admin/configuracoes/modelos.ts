/* Push templates (prophecy_3d.push_notifications): what each one is and which {placeholders} it gets. */
export type InfoModelo = { titulo: string; descricao: string; vars: string[]; exemplo: Record<string, string> };

export const MODELOS_PUSH: Record<string, InfoModelo> = {
  new_order: {
    titulo: "Nova venda",
    descricao: "Qualquer pedido novo (site, Etsy, eBay, TikTok Shop, Walmart, manual), enviado direto pelo banco no momento do registro.",
    vars: ["canal", "total"],
    exemplo: { canal: "Etsy", total: "US$ 32.97" },
  },
  amazon_sale: {
    titulo: "Venda Amazon",
    descricao: "Vendas da Amazon usam este aviso quando ele está ligado; desligado, caem em “Nova venda”.",
    vars: ["bandeira", "pais", "valor", "hora", "pedido"],
    exemplo: { bandeira: "🇺🇸", pais: "US", valor: "US$ 27.97", hora: "03/12 14:32", pedido: "111-0000000-0000001" },
  },
  checkout_started: {
    titulo: "Checkout iniciado",
    descricao: "Alguém abriu o pagamento (Stripe) na loja.",
    vars: ["amount", "location"],
    exemplo: { amount: "$24.99", location: "Orlando, FL, US" },
  },
  daily_report: {
    titulo: "Resumo diário",
    descricao: "Todo dia às 20h (Nova York): vendas e pedidos de hoje e de ontem.",
    vars: ["revenue", "orders", "hoje_receita", "hoje_pedidos", "ontem_receita", "ontem_pedidos"],
    exemplo: { revenue: "$120.00 hoje (ontem $87.50)", orders: "5 hoje (ontem 3)", hoje_receita: "$120.00", hoje_pedidos: "5", ontem_receita: "$87.50", ontem_pedidos: "3" },
  },
  new_form_submission: {
    titulo: "Formulário do site",
    descricao: "Contato, newsletter ou outro formulário da loja.",
    vars: ["form", "who", "preview"],
    exemplo: { form: "Contato", who: "Jane · jane@example.com", preview: "Do you ship to Canada?" },
  },
  new_review: {
    titulo: "Nova avaliação",
    descricao: "Um cliente avaliou um produto na loja (fica esperando aprovação).",
    vars: ["product", "rating", "who"],
    exemplo: { product: "Geometric Planter", rating: "5", who: "Mary" },
  },
  ebay_reconnect_needed: {
    titulo: "eBay: reconexão necessária",
    descricao: "A renovação do token do eBay falhou: é preciso clicar em Reconectar.",
    vars: ["error"],
    exemplo: { error: "invalid_grant" },
  },
  etsy_alert: {
    titulo: "Etsy: alerta",
    descricao: "Aviso da loja Etsy (anúncio esgotado/expirado).",
    vars: ["title", "message"],
    exemplo: { title: "Geometric Planter", message: "Anúncio esgotado" },
  },
  channel_sync_error: {
    titulo: "Falha de sincronização",
    descricao: "Um canal falhou ao importar pedidos ou renovar o token (avisa na primeira falha seguida).",
    vars: ["canal", "job", "error"],
    exemplo: { canal: "TikTok Shop", job: "pedidos-canais", error: "HTTP 401" },
  },
};

export const ORDEM_MODELOS = ["new_order", "amazon_sale", "daily_report", "checkout_started", "new_form_submission", "new_review", "channel_sync_error", "ebay_reconnect_needed", "etsy_alert"];

export const preencher = (t: string, vars: Record<string, string>) => t.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
