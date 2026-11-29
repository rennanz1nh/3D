# Prophecy Studios — notas para agentes

- Idioma do projeto, da UI e dos commits: **português do Brasil**.
- O estúdio vende **nos EUA**: valores em **US$** (`formatUSD`, números em formato en-US, datas MM/DD/AAAA, preços terminando em .99), canais americanos (Etsy, eBay, TikTok Shop, Amazon Handmade, Stripe/Square, direto/Zelle), energia com tarifa da Flórida. Sales tax é do cliente.
- Impressora: **Bambu Lab P2S Combo** (AMS 2 Pro, bico 0,4 aço endurecido, mesa 256³ mm, bico até 300 °C, mesa até 110 °C, câmara não aquecida). Ficha completa com fontes em `docs/impressora-p2s.md`; confira lá antes de sugerir configurações.
- Next.js **16** (App Router, Turbopack), React 19, Tailwind 4. Antes de usar uma API do Next, confira a doc em `node_modules/next/dist/docs/` (`params` é `Promise`, etc.).
- O site lê `catalogo/` em build (`src/lib/catalogo.ts`, validado pelos schemas zod de `src/lib/schema.ts`).
- **Filamentos ficam no Supabase** (projeto prophecy-cosmetic, área `prophecy_3d`, tabela privada `prophecy_3d.filamentos`). O site só usa as funções `public.p3d_listar_filamentos()` e `public.p3d_salvar_filamento(senha, filamento)`; o salvar exige a senha do estúdio (hash em `prophecy_3d.config`, nunca no repositório). `catalogo/filamentos/*.json` é o ponto de partida e o reserva se o banco cair. Para saber o estoque/configs reais antes de uma impressão, consulte o banco. O bucket de arquivos `prophecy-3d` já existe no Storage.
- Não crie projeto novo no Supabase (custa ~US$10/mês a mais): tudo do estúdio vai na área `prophecy_3d` do prophecy-cosmetic.
- Toda conta de custo/preço fica em `src/lib/calculo.ts` (funções puras, com testes). A calculadora e as páginas de produto usam as mesmas funções.
- Visual: tokens do "Admin V2" do repositório cosmetic-marketplace (`src/app/globals.css`, classes `bg-surface`, `text-muted`, `border-line`, `bg-pill`, `text-accent`…). Componentes estilo shadcn em `src/components/ui`.
- Página do produto: visualizador 3D com three.js (`src/components/produto/Visualizador3D.tsx`, só no cliente), análise de malha em `src/lib/analise-malha.ts` e dicas em `src/lib/dicas-impressao.ts` (funções puras, com testes). Cada STL usa a cor do slot indicado em `arquivos[].slot`.
- Editor (`src/components/produto/EditorModelo.tsx`, botão “Editar para imprimir”): escala, giro 90°, cópias (arranjo em `src/lib/edicao.ts`), cor por parte, exporta 3MF/STL (`src/lib/exportar3mf.ts`) e salva só os parâmetros em `prophecy_3d.edicoes` (`p3d_salvar_edicao` / `p3d_listar_edicoes` / `p3d_apagar_edicao`, com senha). A barra de IA (`pedirIA` em `src/app/produtos/acoes.ts`) usa o Vercel AI Gateway (tenta `anthropic/claude-haiku-5.5` e, se o plano grátis bloquear, cai para Haiku 4.5 / Gemini Flash, lista `MODELOS_IA`) e só devolve ações desse tipo + explicação; ela não altera a geometria.
- `scripts/publicar-arquivos.mjs` copia fotos/arquivos de cada produto para `public/catalogo/` (gerado, fora do git) antes de `dev`/`build`.
- Geradores (`scripts/placa-qr.mjs`, `scripts/chaveiro.mjs`) usam OpenSCAD 2021 e gravam em `pedidos/` (fora do git: dados de cliente).
- Antes de commitar: `npm run validar`, `npm test`, `npx tsc --noEmit`, `npx eslint .`, `npm run build`.
- Repositório público: nunca commitar links de pagamento, nomes ou endereços de clientes reais.
