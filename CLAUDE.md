# Prophecy Studio — notas para agentes

- Idioma do projeto, da UI e dos commits: **português do Brasil**.
- Next.js **16** (App Router, Turbopack), React 19, Tailwind 4. Antes de usar uma API do Next, confira a doc em `node_modules/next/dist/docs/` (`params` é `Promise`, etc.).
- O site é 100% estático: lê `catalogo/` em build (`src/lib/catalogo.ts`, validado pelos schemas zod de `src/lib/schema.ts`). Não há banco de dados.
- Toda conta de custo/preço fica em `src/lib/calculo.ts` (funções puras, com testes). A calculadora e as páginas de produto usam as mesmas funções.
- Visual: tokens do "Admin V2" do repositório cosmetic-marketplace (`src/app/globals.css`, classes `bg-surface`, `text-muted`, `border-line`, `bg-pill`, `text-accent`…). Componentes estilo shadcn em `src/components/ui`.
- `scripts/publicar-arquivos.mjs` copia fotos/arquivos de cada produto para `public/catalogo/` (gerado, fora do git) antes de `dev`/`build`.
- Geradores (`scripts/placa-pix.mjs`, `scripts/chaveiro.mjs`) usam OpenSCAD 2021 e gravam em `pedidos/` (fora do git: dados de cliente).
- Antes de commitar: `npm run validar`, `npm test`, `npx tsc --noEmit`, `npx eslint .`, `npm run build`.
- Repositório público: nunca commitar chaves Pix, nomes ou endereços de clientes reais.
