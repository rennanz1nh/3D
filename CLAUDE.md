# Prophecy Studios — notas para agentes

- Idioma do projeto, da UI e dos commits: **português do Brasil**.
- O estúdio vende **nos EUA**: valores em **US$** (`formatUSD`, números em formato en-US, datas MM/DD/AAAA, preços terminando em .99), canais americanos (Etsy, eBay, TikTok Shop, Amazon Handmade, Stripe/Square, direto/Zelle), energia com tarifa da Flórida. Sales tax é do cliente.
- Impressora: **Bambu Lab P2S Combo** (AMS 2 Pro, bico 0,4 aço endurecido, mesa 256³ mm, bico até 300 °C, mesa até 110 °C, câmara não aquecida). Ficha completa com fontes em `docs/impressora-p2s.md`; confira lá antes de sugerir configurações.
- Next.js **16** (App Router, Turbopack), React 19, Tailwind 4. Antes de usar uma API do Next, confira a doc em `node_modules/next/dist/docs/` (`params` é `Promise`, etc.).
- O site lê `catalogo/` em build (`src/lib/catalogo.ts`, validado pelos schemas zod de `src/lib/schema.ts`).
- **Filamentos ficam no Supabase** (projeto **CRM - Cosmetic MKT** `wlynwymobvcwxjpozkqi`, schema `prophecy_3d`, tabela privada `prophecy_3d.filamentos`). O site só usa as funções `prophecy_3d.p3d_listar_filamentos()` e `prophecy_3d.p3d_salvar_filamento(senha, filamento)` (chamadas REST com o cabeçalho `Content-Profile: prophecy_3d`); o salvar exige a senha do estúdio (hash em `prophecy_3d.config`, nunca no repositório). `catalogo/filamentos/*.json` é o ponto de partida e o reserva se o banco cair. Para saber o estoque/configs reais antes de uma impressão, consulte o banco.
- Não crie projeto novo no Supabase (custa ~US$10/mês a mais): **todos os apps ficam no projeto CRM - Cosmetic MKT**, cada um no seu schema: Cosmetic em `public`, Prophecy Cosmetic em `prophecy`, Vertex em `vertex`, Prophecy Studio em `prophecy_3d`, Affiliate em `affiliate`. Nunca crie nada do estúdio em `public`. O antigo projeto prophecy-cosmetic (`wtsvvdyomltsmtxvafru`) foi aposentado em 12/2026.
- Toda conta de custo/preço fica em `src/lib/calculo.ts` (funções puras, com testes). A calculadora e as páginas de produto usam as mesmas funções.
- Visual: tokens do "Admin V2" do repositório cosmetic-marketplace (`src/app/globals.css`, classes `bg-surface`, `text-muted`, `border-line`, `bg-pill`, `text-accent`…). Componentes estilo shadcn em `src/components/ui`.
- Página do produto: visualizador 3D com three.js (`src/components/produto/Visualizador3D.tsx`, só no cliente), análise de malha em `src/lib/analise-malha.ts`, regras de impressão (paredes ≥ 0,8 mm, pisos ≥ 2 camadas, pontes ≤ 5 mm, quinas < 45°, volume de suporte, 6 posições na mesa) em `src/lib/regras-impressao.ts` (adaptadas do text-to-cad, MIT: mantenha o crédito, veja `docs/creditos.md`) e dicas em `src/lib/dicas-impressao.ts` (funções puras, com testes). O editor tem o botão **Melhor posição** (`melhoresPosicoes`); a rotação salva é Y, depois X, depois Z. Cada STL usa a cor do slot indicado em `arquivos[].slot`.
- Editor (`src/components/produto/EditorModelo.tsx`, botão “Editar para imprimir”): escala, giro 90°, cópias (arranjo em `src/lib/edicao.ts`), cor por parte, exporta 3MF/STL (`src/lib/exportar3mf.ts`) e salva só os parâmetros em `prophecy_3d.edicoes` (`p3d_salvar_edicao` / `p3d_listar_edicoes` / `p3d_apagar_edicao`, com senha). A barra de IA (`pedirIA` em `src/app/admin/modelos/acoes.ts`) e o criador de produtos usam `gerarObjeto` em `src/lib/ia.ts`: com `ANTHROPIC_API_KEY` nas variáveis da Vercel, chama o **Claude direto** pelo SDK oficial `@anthropic-ai/sdk` (`client.beta.messages.parse` + `betaZodOutputFormat`, modelo `MODELO_CLAUDE` = `CLAUDE_MODELO` ou `claude-opus-5-5`, `fallbacks: "default"` fora do Haiku); sem a chave, ou se o Claude falhar, usa o Vercel AI Gateway (tenta `anthropic/claude-haiku-5.5` e, se o plano grátis bloquear, cai para Haiku 4.5 / Gemini Flash, listas `MODELOS_IA`/`MODELOS_CODIGO`). As páginas `/admin/modelos` e `/admin/modelos/[slug]` têm `maxDuration = 300` para as server actions da IA e só devolve ações desse tipo + explicação; ela não altera a geometria.
- **Arquivos e fotos dos produtos ficam no Supabase Storage** (bucket público `prophecy-3d`, pasta `produtos/<slug>/arquivos/...` e `.../fotos/...`). O site lista com `prophecy_3d.p3d_listar_arquivos()` (`carregarProdutos()` em `src/lib/catalogo.ts`, junção com o `produto.json` em `src/lib/arquivos.ts`) e envia/apaga pela edge function `p3d-arquivos` (código em `supabase/functions/p3d-arquivos`, confere a senha com `p3d_conferir_senha`, que só o service_role executa). O card "Arquivos" da página tem Enviar/Apagar/Baixar tudo (zip feito no navegador). O `produto.json` continua dizendo tipo, slot do AMS e descrição de cada arquivo.
- **Criar produto com IA** (barra no topo de `/admin/modelos`, `src/components/produtos/CriarProduto.tsx`): a IA (`criarProdutoIA` em `src/app/admin/modelos/criar-acoes.ts`, regras e schema em `src/lib/produto-ia.ts`) escreve o modelo em OpenSCAD com `parte = "tudo"` e um bloco `if (parte == "<id>")` por cor; o navegador compila cada parte com o OpenSCAD WebAssembly (`openscad-wasm`, GPL, copiado para `public/openscad/` por `scripts/preparar-openscad.mjs`; worker em `src/lib/openscad.worker.ts`; fontes Liberation em `public/fonts/`, OFL). Se não compilar, a IA recebe o erro com o trecho do código e corrige até 2 vezes. **Foto/logo**: o botão Foto manda a imagem (JPEG ≤ 1024 px) para a IA ver (modelo com visão) e o navegador traça a silhueta (`src/lib/silhueta.ts`, limiar de Otsu, linhas de pixels) que entra no .scad como `module desenho()` (bloco marcado com `MARCA_DESENHO`, nunca enviado à IA; ela só chama `desenho()`). Salvar envia .scad + STL por cor + imagem para o bucket e grava o produto em `prophecy_3d.produtos` (`p3d_salvar_produto` / `p3d_listar_produtos` / `p3d_apagar_produto`, com senha). `carregarProdutos()` junta esses produtos (`doBanco: true`, status "ideia") com os de `catalogo/`. **Todo produto** tem "Apagar produto" (página e cartão da lista): apaga os arquivos do bucket, a linha do banco e grava o slug em `prophecy_3d.produtos_removidos` (`p3d_listar_removidos`), que esconde até os produtos de `catalogo/`; salvar um produto com o mesmo slug tira da lista de removidos.
## Onde publicar: um único link de dev

- **Dev (o único link, nunca muda): https://prophecy-studio-dev.vercel.app** — é para lá que vai
  todo teste. Suba com **`npm run subir-dev`** (`scripts/subir-dev.mjs`): faz um deploy de prévia na
  Vercel com o que está na pasta e reaponta esse mesmo endereço para ele. Não precisa commitar nem
  dar push para subir, e o link que você manda para o dono é sempre esse.
- **Nunca** crie branch nova, nem um endereço novo de prévia, nem mande o link `...-<hash>-...` que o
  CLI imprime: o dono trabalha com um link só. Se precisar de outro nome, troque o alias no script
  (ou `P3D_DEV_ALIAS`), não crie um segundo.
- O **`.vercelignore`** tira do pacote o `.next` local (sem ele o `--archive=tgz` empacota ~700 MB e
  o deploy trava). Cuidado: padrão sem barra casa com qualquer pasta de mesmo nome — `pedidos` pegaria
  `src/components/admin/pedidos/`; pastas da raiz vão com `/` na frente.
- **Produção**: `https://prophecy-studio-sigma.vercel.app`, só com o OK do dono. Lembre que **push na
  branch `claude/dazzling-turing-k2nlaq` dispara deploy de produção** — então subir para dev é o
  `npm run subir-dev`, não `git push`.
- A prévia pede o login da Vercel antes (proteção de deployment) e usa as variáveis de **Preview**,
  que hoje não têm as chaves do Stripe (checkout só fecha em produção).

## Produto, especificações, HTML e as 7 artes
- **IA**: `gerarObjeto` (`src/lib/ia.ts`) tenta Claude → **Gemini direto** (`src/lib/ia-gemini.ts`, `GEMINI_API_KEY`, schema limpo pelo `schemaGemini`) → Vercel AI Gateway. A mesma chave do Gemini gera as imagens (`src/lib/create/imagem-ia.ts`).
- **Página do produto** (`/admin/produtos/[id]`) tem 4 abas internas no `FormProduto`: **Produto** (todos os cards de antes, intactos), **Especificações** (`AbaSpecs`), **HTML** (`AbaHtml`) e **7 artes** (`PainelArtes`). O botão **Completar com IA** manda a foto (visão) para `analisarProdutoIA` e preenche só o que está em branco — medidas, peso, preço, estoque e licença continuam manuais (`src/lib/admin/produto-ia.ts`).
- **Especificações**: catálogo em `src/lib/loja/specs.ts` (campo por campo, com as lojas que pedem cada um). Loja sem conexão em `/admin/canais` fica **cinza e travada** e não conta como pendência (`campoBloqueado`, `prontidao`); os valores ficam em `store_products.marketplace_specs.valores` e os campos com `campo` escrevem na própria coluna do produto. `commercial_name` é o título dos marketplaces.
- **HTML**: `src/lib/loja/html.ts` + `html-modelo.ts` + `paleta.ts` montam a descrição rica (só tabelas e estilo inline: é o que eBay/Amazon aceitam), paleta tirada da foto; salva em `html_description` / `html_settings`.
- **7 artes (carrossel de marketplace, não cartaz da marca)**: `src/lib/create/esteira.ts` define os
  slots, o prompt em inglês e as notas. `SLOTS` são as 7 do anúncio, nesta ordem: **capa** (só a peça,
  fundo transparente quando o recorte funciona e branco quando não, **sem texto e sem logo** — regra da
  imagem principal da Amazon; sai em PNG, `arquivoDaArte`), **uso**, **casos** (um painel por forma de
  usar), **medidas** (cotas em cm + in), **detalhes** (chamadas numeradas com os destaques), **cores** e
  **presente** ("o que você recebe"). Da 2ª em diante a marca entra só como o símbolo pequeno no canto
  inferior direito (`marcaCanto`). `SLOTS_EXTRA` (oferta, post, story) é para a nossa loja e as redes:
  Amazon e Walmart proíbem preço na imagem, então `imagensParaLoja` deixa esses três de fora.
  Os prompts entendem o **tipo de peça**: `FAMILIAS`/`familiaDoBrief`/`usosDoBrief` traduzem
  "Controller Holder" em controles encaixados, mesa de gamer e nicho de TV; "Planter" em planta e
  janela. As formas de uso vêm do campo **Formas de uso** (`use_cases`, aba Especificações) e, em
  branco, da família do tipo. `item_type`, `room` e `use_cases` têm `S()` para nunca travarem por falta
  de loja conectada. `PainelArtes` (`src/components/admin/artes/`) é compartilhado pela página do
  produto e pela esteira do Create e mostra as duas listas; cada slot sai do **template** (canvas,
  números exatos), do **Magnific** ou da **IA (Gemini)**. As artes de um produto ficam no `create_projects` ligado a ele
  (`product_id`, `src/components/admin/produtos/artes-projeto.ts`), então o produto aparece na lista de
  projetos do Create, e o que é aprovado entra nas fotos do produto.
- **Pessoa nas artes**: `FAMILIAS[].pessoa` diz, por tipo de peça, que pessoa vende aquela peça (mãos
  encaixando o controle no porta-controles, mão segurando as chaves no chaveiro); vaso e luminária vão
  sem gente. `pessoaDoBrief` decide, e o dono manda pelo campo **Pessoa nas artes** (`art_person`, aba
  Especificações) ou pelo seletor no topo do painel (automático / sim / não). Capa, medidas, detalhes e
  cores **nunca** levam gente (`semGente` no prompt); uso, post e story levam quando faz sentido; em
  `casos` só um painel tem gente. Nada de rosto em close.
- **Magnific** (mesma tecnologia do Cosmetic Marketplace, portada em `src/lib/create/magnific/`): é
  falado por **MCP** (`https://mcp.magnific.com`, SDK `@modelcontextprotocol/client`) com OAuth
  (registro dinâmico + PKCE + `offline_access`). Modelos em `catalogo.ts` (Nano Banana Pro / 2 /
  Nano Banana / Lite; padrão Nano Banana 2); `servico.ts` confere o custo (`simulate_cost`) contra o
  saldo (`account_balance`), sobe a foto do produto como referência (`creations_upload_image`), gera
  (`images_generate`) e espera a criação ficar pronta. Tudo cai na pasta **Prophecy Studios 3D** da
  conta. Os tokens ficam em `prophecy_3d.magnific_connection` (uma linha, `id = 1`, RLS ligada e
  **revogada para anon/authenticated**, com `grant select, insert, update … to service_role`, que
  tabela nova não ganha sozinha: só o `service_role` lê, por `dbServico`) — nunca no
  repositório. Conectar/desconectar/saldo em **`/admin/create/magnific`** (rotas
  `/api/create/magnific/{conectar,retorno,saldo}`). A ação `gerarArteIA` recebe `motor`
  (`"magnific" | "ia"`), baixa o resultado e salva no bucket (`create/<projeto>/mag-<tipo>-*`), e
  devolve quantos créditos custou (o painel soma). As páginas do produto e `/admin/create` têm
  `maxDuration = 300`: o Magnific pode levar minutos.
- Dentro do Create, a aba do estúdio livre chama **Create Post Social Media**.

## Loja + painel (clone do Cosmetic Marketplace)
- **Rotas**: a loja pública (inglês, clientes nos EUA) fica na raiz, no grupo `src/app/(loja)/`. O painel (português) fica em `/admin` e exige login. As páginas do estúdio estão em `/admin/modelos`, `/admin/filamentos`, `/admin/perfis`, `/admin/calculadora` e `/admin/estudio`; os endereços antigos (`/produtos`…) redirecionam pelo `next.config.ts`.
- **Login**: Supabase Auth do CRM - Cosmetic MKT (o mesmo usuário e senha da Cosmetic), com e-mail e senha. Só entra quem está em `prophecy_3d.admins`. Para adicionar alguém: `insert into prophecy_3d.admins (user_id, email) select id, email from auth.users where email = '…'`. A sessão é renovada por `src/proxy.ts` (o middleware do Next 16). A checagem de admin fica em `src/app/admin/layout.tsx`.
- **Banco da loja**: schema `prophecy_3d`, exposto na Data API. O `pgrst.db_schemas` do papel authenticator é `public, graphql_public, prophecy, vertex, prophecy_3d, affiliate`; **mantenha todos**, cada um é de um app.
  - Tabelas: `store_products`, `orders`, `order_items`, `clients`, `reviews`, `banners`, `site_settings`, `newsletter_subscribers`, `contact_messages`, `notification_settings`, `push_notifications`, `order_alerts`, `channel_connections`, `channel_tokens` (só service_role), `cron_runs`, `campaigns`, `create_projects`, `social_posts`.
  - O RLS segue `prophecy_3d.is_admin()`. O anon lê só produtos publicados (`store_visible and status='active'`), banners, configurações e avaliações aprovadas.
  - Clientes do banco em `src/lib/db/`:
    - `dbNavegador`: navegador, com a sessão.
    - `dbSessao`: servidor, com a sessão.
    - `dbPublico`: loja, anônimo.
    - `dbServico`: service role; precisa de `SUPABASE_SERVICE_ROLE_KEY` e é usado por crons, webhooks e OAuth.
  - Os tipos das tabelas ficam em `src/lib/loja/tipos.ts`. O Cosmetic fica no projeto dele (CRM - Cosmetic MKT): nunca misture contas, dados nem tokens.
- **Notificações** (mesmo modelo do Cosmetic): o gatilho `prophecy_3d.notify_new_order()` em `orders` manda push pelo ntfy (`pg_net`) usando os modelos de `push_notifications`. O tópico fica em `notification_settings`. Contato e avaliações também avisam, por `enviar_push`. `retry_order_alerts()` é chamado pelo cron.
- **Fotos da loja** no bucket `prophecy-3d`, nas pastas `loja/`, `create/` e `social/`: admins logados enviam direto, pelas políticas de storage.
  São quatro em `storage.objects`, todas para `authenticated` e todas com `prophecy_3d.is_admin()`:
  `p3d_admin_envia_loja` (insert), `p3d_admin_atualiza_loja` (update), `p3d_admin_apaga_loja` (delete) e
  `p3d_admin_le_bucket` (**select**, no bucket inteiro). A de select é obrigatória mesmo sendo bucket
  público: o bucket público só libera o download anônimo, e o storage-api grava com
  `insert ... on conflict do update ... returning *`, que o Postgres só aceita se as políticas de select
  também passarem — sem ela o envio quebra com "new row violates row-level security policy".

- Depois de adicionar arquivos em `catalogo/produtos/<slug>/`, rode `P3D_SENHA='…' npm run enviar-arquivos` (só manda o que mudou). `scripts/publicar-arquivos.mjs` copia a pasta para `public/catalogo/` antes de `dev`/`build`, só como reserva se o Supabase cair.
- Geradores (`scripts/placa-qr.mjs`, `scripts/chaveiro.mjs`) usam OpenSCAD 2021 e gravam em `pedidos/` (fora do git: dados de cliente).
- Antes de commitar: `npm run validar`, `npm test`, `npx tsc --noEmit`, `npx eslint .`, `npm run build`.
- Repositório público: nunca commitar links de pagamento, nomes ou endereços de clientes reais.
