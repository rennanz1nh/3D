# Prophecy Studios — estúdio de impressão 3D

Catálogo dos nossos produtos impressos na **Bambu Lab P2S Combo (AMS 2 Pro)**. Para cada produto ficam guardados os arquivos, o perfil de impressão exato, as cores de cada slot do AMS, o custo real e o preço em cada canal de venda. O objetivo é que tudo que deu certo uma vez possa ser repetido igual.

O estúdio vende **nos EUA**: todos os valores estão em **dólar (US$)**, as taxas são das plataformas americanas e a energia usa a tarifa média da Flórida. A interface do site continua em português.

O site tem o mesmo visual do painel Cosmetic Marketplace: tema claro/escuro, menu lateral e barra de abas no celular.

| Página | O que tem |
|---|---|
| `/` Dashboard | Resumo, produtos, primeiros passos, filamentos do AMS |
| `/produtos` | Catálogo agrupado por status (ideia → protótipo → testado → à venda) e a barra **Criar produto com IA**: descreva o produto, a IA desenha em OpenSCAD, o navegador gera os STLs, você confere na mesa da P2S, pede ajustes e salva |
| `/produtos/<slug>` | **AMS 2 Pro simulado** (qual cor em qual slot), **modelo 3D** sobre a mesa real da P2S (256 × 256 mm) com **régua em mm**, botão **Editar para imprimir** (tamanho, giro, cópias, cores, baixar 3MF/STL, salvar versão e barra de IA), **análise do arquivo** (malha fechada, cabe na mesa, apoio, balanços) e **dicas de impressão**; números do produto, cores no AMS, perfil, custos, preço por canal, downloads e histórico |
| `/filamentos` | Rolos com a cor, preço/kg, estoque, temperaturas e preset do Bambu Studio; botões **Cadastrar filamento** e **Editar** salvam direto no banco (pedem a senha do estúdio) |
| `/perfis` | Nossos perfis de processo e quais produtos usam cada um |
| `/calculadora` | Calculadora de custo e preço (direto/Zelle, cartão, Etsy, eBay, TikTok Shop, Amazon Handmade) |

## Como rodar

```bash
npm install
```

```bash
npm run dev
```

Abra http://localhost:3000. Outros comandos:

| Comando | Para quê |
|---|---|
| `npm run validar` | Confere todos os JSON do catálogo (rode depois de editar) |
| `npm test` | Todos os testes (calculadora, placa QR, leitor de 3MF, catálogo) |
| `npm run build` | Gera o site estático (o mesmo que a Vercel faz) |
| `npm run placa-qr -- …` | Gera uma placa QR “Scan to Pay” para um cliente (veja abaixo) |
| `npm run chaveiro -- "Ana" "Bruno"` | Gera chaveiros com nome |
| `npm run importar-3mf -- arquivo.3mf --produto slug` | Puxa tempo e gramas reais do Bambu Studio |
| `P3D_SENHA='…' npm run enviar-arquivos` | Envia fotos e arquivos dos produtos para o Supabase |

Os geradores de modelo usam o [OpenSCAD](https://openscad.org/) (instale e deixe no PATH).

## Onde fica cada coisa

```
catalogo/
  config.json            custos do estúdio (US$): impressora, energia, mão de obra, falhas, margem alvo
  canais.json            taxas por canal (faixas de preço: % + valor fixo em US$)
  filamentos/<id>.json   ponto de partida dos rolos (os valores atuais ficam no Supabase, área prophecy_3d)
  perfis/<id>.json       nossos perfis de processo (camada, paredes, preenchimento…)
  produtos/<slug>/
    produto.json         ficha do produto (veja o modelo abaixo)
    arquivos/            .3mf, .stl, .scad …
    fotos/               imagens (aparecem no site em ordem alfabética)
docs/impressora-p2s.md   ficha técnica da P2S e como usamos (com fontes)
marca/                   logo oficial recortada em várias versões (veja marca/README.md)
scripts/                 geradores e ferramentas (placa QR, chaveiro, importar 3MF)
pedidos/                 saída dos geradores com dados de cliente (fora do git)
src/                     o site (Next.js 16 + Tailwind 4)
```

O site lê os JSON de `catalogo/` na hora do build. Produtos criados com a IA ficam no Supabase (tabela `prophecy_3d.produtos`) e aparecem junto. Para atualizar, basta editar o JSON e fazer o push.

**Arquivos e fotos ficam no Supabase** (bucket `prophecy-3d`, pasta `produtos/<slug>/`). Dá para enviar, apagar e baixar tudo direto no card **Arquivos** da página do produto (pede a senha do estúdio). Se colocar arquivos na pasta do repositório, mande para o Supabase com:

```bash
P3D_SENHA='senha do estúdio' npm run enviar-arquivos
```

O comando só envia o que mudou. A cópia do repositório fica de reserva caso o Supabase esteja fora do ar.

Se um campo estiver errado, `npm run validar` (e o build) avisa qual arquivo e qual campo.

## Fluxo de um produto novo

1. **Crie a pasta** `catalogo/produtos/<slug>/` (slug com letras minúsculas e hífen) e copie um `produto.json` existente como base.
2. **Coloque os arquivos** em `arquivos/`, liste-os em `arquivos` no JSON e rode `npm run enviar-arquivos` (ou envie pelo site).
3. **Fatie no Bambu Studio** usando o perfil do catálogo. Depois use *Arquivo → Exportar → Exportar arquivo fatiado da placa*.
4. **Importe os números reais:**
   ```bash
   npm run importar-3mf -- ~/Downloads/produto.gcode.3mf --produto <slug> --aplicar
   ```
   Isso grava o tempo, as gramas por slot e a origem `"fatiado"`, e copia o .3mf para `arquivos/`. O .3mf guarda a configuração exata (perfil, filamentos e posição das peças) para reimprimir igual.
5. **Imprima e registre** em `impressoes` no produto.json:
   ```json
   { "data": "2026-12-05", "resultado": "ok", "tempoRealMin": 82, "gramasReais": 37.5, "notas": "QR leu de primeira" }
   ```
6. **Fotos** em `fotos/`, defina os preços praticados em `venda.precos` e mude o `status` para `"a-venda"`.

### Campos do produto.json

| Campo | Exemplo | Observação |
|---|---|---|
| `status` | `"prototipo"` | `ideia`, `prototipo`, `testado`, `a-venda`, `pausado` |
| `licenca.tipo` | `"propria"` | `propria`, `comercial`, `nao-comercial` (não vender!), `verificar` |
| `impressao.perfil` | `"pla-020-multicor"` | id de um arquivo em `catalogo/perfis/` |
| `impressao.unidadesPorMesa` | `12` | tempo e gramas são da mesa inteira; o custo é dividido |
| `arquivos[].slot` | `2` | slot do AMS (cor) daquela parte, usado no visualizador 3D |
| `impressao.ams[]` | `{ "slot": 1, "filamento": "pla-basic-preto", "parte": "Base", "gramas": 40 }` | uma linha por cor |
| `impressao.purgaG` | `3` | desperdício da troca de cor (fica 0 quando vem do 3MF, porque já está somado) |
| `impressao.origem` | `"estimado"` | `estimado`, `fatiado` (Bambu Studio), `medido` (pesado depois de impresso) |
| `venda.maoDeObraMin` | `3` | minutos de trabalho por unidade (tirar da mesa, acabamento, embalar) |
| `venda.precos` | `{ "etsy": 24.99 }` | preço praticado por canal (US$); o site mostra o lucro |

## Geradores

### Placa QR “Scan to Pay”

Placa de balcão em duas cores com QR Code: pagamento, avaliação no Google, Instagram, cardápio ou qualquer link.

```bash
npm run placa-qr -- --venmo sweet-treats --nome "Sweet Treats Bakery"
```

```bash
npm run placa-qr -- --link "https://g.page/r/SEU-ID/review" --titulo "LEAVE US A REVIEW" --nome "Joe's Pizza"
```

Atalhos para o link: `--venmo`, `--cashapp`, `--paypal` ou `--link`. Também dá pra mudar `--titulo` (padrão "SCAN TO PAY") e `--rodape`. A saída fica em `pedidos/<data>-<nome>/`:
- `base.stl` (cor clara) e `detalhes.stl` (cor escura)
- `preview.png`
- `link.txt`

Para imprimir, importe os dois STLs juntos no Bambu Studio, responda **Sim** para virar um objeto só e pinte cada parte com um slot do AMS.

> Aponte a câmera do celular para o `preview.png` na tela antes de imprimir. Não coloque logos do Venmo, Cash App ou PayPal na placa: são marcas registradas. Use só texto.

### Chaveiro com nome

```bash
npm run chaveiro -- "Ana" "Bruno" "Carla"
```

Gera `<nome>-base.stl` e `<nome>-texto.stl` para cada nome. O contorno se ajusta ao tamanho do texto. Encha a mesa com vários nomes: é uma troca de cor só por mesa.

## Calculadora: como o custo é calculado

Por unidade (tempo e gramas da mesa ÷ unidades na mesa), em US$:

- **Filamento:** gramas × preço/kg de cada cor.
- **Purga:** gramas de purga × preço médio dos filamentos.
- **Energia:** horas × consumo médio (W) × tarifa (US$/kWh; padrão $0.16, média da Flórida).
- **Máquina:** horas × (valor da impressora ÷ vida útil + manutenção por hora).
- **Falhas:** % sobre filamento + energia + máquina.
- **Mão de obra, embalagem e extras.**

O **preço sugerido** é o menor preço em que sobra a margem alvo depois das taxas do canal: `preço = (custo + taxa fixa) ÷ (1 − comissão − custo extra − margem)`. A conta respeita as faixas de preço (por exemplo, a taxa por pedido do eBay e o mínimo de $1 da Amazon Handmade) e arredonda para cima em .99.

**Sales tax:** é pago pelo cliente. Etsy, eBay, Amazon e TikTok Shop recolhem e repassam ao estado sozinhos. Em venda direta, se você tiver sales tax permit na Flórida, cobre por fora do preço. Por isso o "custo extra por venda" fica em 0.

> ⚠️ As taxas em `canais.json` foram conferidas em 11/29/2026 em fontes públicas, que nem sempre concordam (o TikTok Shop publica 6%, mas vendedores relatam 8%; usamos 8%). Confira no painel de vendedor de cada plataforma antes de anunciar e corrija o arquivo.

## Ajustes que você precisa fazer

- [ ] `catalogo/filamentos/*.json`: preço que você pagou em cada rolo (padrão $20/kg) e o estoque.
- [ ] `catalogo/config.json`:
  - valor pago na P2S (padrão $649, preço do Combo na loja da Bambu em 11/2026);
  - tarifa da sua conta de luz (FPL, Duke, OUC…; padrão $0.16/kWh);
  - quanto vale sua hora (padrão $20).
- [ ] Depois da primeira impressão de cada produto: `importar-3mf` + uma linha em `impressoes`.

## Créditos

As regras de impressão da análise do arquivo (paredes, pontes, quinas, suporte e a melhor posição na mesa) foram adaptadas do [text-to-cad](https://github.com/earthtojake/text-to-cad) (MIT, © 2026 Thompson Labs LLC). Detalhes e licença em [docs/creditos.md](docs/creditos.md).

## IA do site (Claude)

A barra de IA do editor e o **Criar produto com IA** usam o Claude direto quando o projeto da Vercel tem a variável `ANTHROPIC_API_KEY` (chave criada em console.anthropic.com, cobrada lá). Sem ela, usam o AI Gateway da Vercel, que no plano grátis cai para o Gemini Flash.

| Variável (Vercel → Settings → Environment Variables) | Para quê |
|---|---|
| `ANTHROPIC_API_KEY` | Liga o Claude |
| `CLAUDE_MODELO` (opcional) | `claude-opus-5-5` (padrão, melhor), `claude-sonnet-5-5` (metade do preço) ou `claude-haiku-5-5` (bem mais barato) |

Depois de salvar as variáveis, faça um Redeploy na Vercel.
