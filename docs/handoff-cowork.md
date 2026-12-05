# Prophecy Studio — passagem de bastão (04/12/2026)

Cole este arquivo (ou o caminho dele) no começo da sessão nova. Ele não contém
nenhuma chave: tudo já está nas variáveis da Vercel.

## Onde as coisas estão

- Repositório: `rennanz1nh/3D` no GitHub. Clone local: `C:\dev\prophecy-studio`.
- Branch `claude/dazzling-turing-k2nlaq` — é a branch **padrão e de produção**.
  Push nela dispara deploy de produção na Vercel.
- Projeto na Vercel: `prophecy-studio`, time `renantadeu94-7114s-projects`
  (`prj_q18ICu5N4IPfhGXZ9YDCRqyOEy4R` / `team_IMfhq6UKlDGpDXLH347ki52P`).
- Site no ar: https://prophecy-studio-sigma.vercel.app ("Sigma" é só esse alias,
  não é outro serviço).
- **Dev: https://prophecy-studio-dev.vercel.app** — link único e fixo de teste.
  Suba com `npm run subir-dev` (prévia na Vercel + alias). Nada de branch nova
  nem de link novo a cada deploy; veja "Onde publicar" no CLAUDE.md.
- Banco: Supabase **CRM - Cosmetic MKT** (`wlynwymobvcwxjpozkqi`), schema
  `prophecy_3d`. O projeto antigo `wtsvvdyomltsmtxvafru` foi **aposentado**.
- Leia o `CLAUDE.md` antes de mexer: ele é obrigatório e está atualizado.

## Estado atual (tudo validado e no ar)

- `next` em **16.5.0**. A 16.2.9 tinha falha crítica (RCE sem autenticação na
  otimização de imagens, faixa vulnerável até 16.4.4). `npm audit` = 0.
- Os 6 scripts de `scripts/` usam `fileURLToPath(import.meta.url)` para achar a
  raiz. Antes usavam `new URL(...).pathname`, que no Windows devolve `/C:/...` e
  quebrava `predev`, `enviar-arquivos`, `importar-3mf`, `placa-qr` e `chaveiro`.
  **Não reverta isso** e use `fileURLToPath` em script novo.
- Últimos commits: `288194b` (Next 16.5.0), `af606d2` (scripts), `6920208`
  (migração do Supabase, de outra sessão).
- Bateria de validação passando: `npm run validar`, `npm test` (220/220),
  `npx tsc --noEmit`, `npx eslint .`, `npm run build`.

## Variáveis já configuradas na Vercel (6)

`SUPABASE_SERVICE_ROLE_KEY` (validada, é a `sb_secret_` do CRM - Cosmetic MKT) ·
`NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` (`pk_live_`) · `CRON_SECRET` ·
`OAUTH_STATE_SECRET` · `NEXT_PUBLIC_SITE_URL` · `CLAUDE_MODELO=claude-haiku-5-5`.

Para trabalhar local: `vercel env pull .env.local`. Escrever variável só pela
CLI (`vercel api /v10/projects/<id>/env --method POST --input arq.json`): o
token do MCP da Vercel dá **403** em ler e escrever variável.

## Decisões já tomadas pelo dono (não reabra)

1. **Stripe em produção, sem fase de teste.** As chaves são `sk_live_` / `pk_live_`.
2. **Sem `ANTHROPIC_API_KEY`.** O dono não quer gastar com API. Em consequência o
   gerador de produtos com IA, a barra de IA e os textos do Create 3D ficam
   desligados — isso é esperado, não é bug a consertar.
3. **`CLAUDE_MODELO` travado em `claude-haiku-5-5`** (1/40 do custo do Opus, que
   era o padrão do código), como proteção caso uma chave entre algum dia.
4. **Não existe caminho gratuito para a IA.** Já foi investigado: o Gemini está na
   cadeia de fallback, o plano grátis da Vercel o libera, e ele falha com
   `AI_NoObjectGeneratedError` (8 ocorrências) porque não devolve o objeto
   estruturado com o OpenSCAD. O Claude pelo Gateway é recusado no plano grátis.
   Não sugira "usar o modelo grátis": já foi testado em produção.
5. **Nunca criar projeto novo no Supabase.** Tudo do estúdio vive no schema
   `prophecy_3d` do CRM - Cosmetic MKT.

## O que falta fazer

1. **`STRIPE_SECRET_KEY`** — a `sk_live_` de `dashboard.stripe.com/apikeys`
   (*Reveal live key*). Só o dono tem.
2. **`STRIPE_WEBHOOK_SECRET`** — criar o endpoint em
   `dashboard.stripe.com/webhooks` apontando para
   `https://prophecy-studio-sigma.vercel.app/api/stripe/webhook`, com
   **exatamente** os eventos `checkout.session.completed` e
   `checkout.session.async_payment_succeeded` (é o que
   `src/app/api/stripe/webhook/route.ts` trata). Depois copiar a `whsec_`.
3. **Redeploy** depois disso para ligar o checkout. Os **4 crons de `vercel.json`
   já estão rodando** desde o deploy de `c62085c` (04/12 22:15 UTC): a primeira
   linha de `prophecy_3d.cron_runs` (`id: 1`, job `pedidos-canais`) registrou
   `status: "pulado"` com os cinco canais "desconectado" — comportamento correto
   sem canal conectado. A dupla `service_role` + `CRON_SECRET` está validada.
4. **Conferir a cobrança de verdade**: como as chaves são live, a primeira compra
   cobra cartão real. Validar que o pedido cai em `prophecy_3d.orders` e que o
   push chega (gatilho `notify_new_order`).
5. **Rotacionar a `sb_secret_`** do CRM - Cosmetic MKT: ela foi colada numa
   conversa, então deve ser trocada no painel do Supabase e reconfigurada.
6. **Canais de venda** (13 variáveis): só depois de criar os apps nos portais da
   Etsy, Amazon, eBay, TikTok e Walmart. A página `/admin/canais` mostra o passo a
   passo com as URLs de retorno já preenchidas e botão de copiar.
7. Opcional e grátis: **`GEMINI_API_KEY`** (aistudio.google.com/apikey) destrava
   só as cenas com IA do Create 3D, não o gerador de produtos.

## Achados menores, ainda abertos

- ~~`GEMINI_API_KEY`, `ZERNIO_API_KEY` e `ZERNIO_PROFILE_ID` fora do checklist~~
  **RESOLVIDO** em `c62085c`: as três entraram em `VARIAVEIS_SITE`.
  Correção de uma versão anterior deste documento: o checklist de variáveis é a
  página **`/admin/configuracoes/integracoes`**, que é o único lugar que consome
  `VARIAVEIS_SITE`. `/admin/canais` é outra tela (canais de venda); ela avisa
  sobre `SUPABASE_SERVICE_ROLE_KEY` e `CRON_SECRET` e mostra os passos de cada
  portal, mas não o checklist completo.
- Uma credencial `mk_1TpJJs…` foi fornecida e **não foi identificada**. Não a
  configure em lugar nenhum sem saber o que é.
- 404 em `/contact-us%5C` (2x) por URL malformada de crawler — inofensivo.

## Peça o OK do dono antes de

Dar push (é deploy de produção), gravar qualquer chave de pagamento, redeploiar
produção (subir para o dev fixo com `npm run subir-dev` é livre),
apagar arquivo do bucket ou linha do banco, e commitar. Nada disso está
pré-aprovado por este documento.
