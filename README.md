# Prophecy Studio — estúdio de impressão 3D

Catálogo dos nossos produtos impressos na **Bambu Lab P1S Combo (AMS)**. Para cada produto ficam guardados os arquivos, o perfil de impressão exato, as cores de cada slot do AMS, o custo real e o preço em cada canal de venda. O objetivo é que tudo que deu certo uma vez possa ser repetido igual.

O site tem o mesmo visual do painel Cosmetic Marketplace: tema claro/escuro, menu lateral e barra de abas no celular.

| Página | O que tem |
|---|---|
| `/` Dashboard | Resumo, produtos, primeiros passos, filamentos do AMS |
| `/produtos` | Catálogo agrupado por status (ideia → protótipo → testado → à venda) |
| `/produtos/<slug>` | Fotos, cores no AMS, perfil, custos, preço por canal, arquivos para baixar, histórico |
| `/impressoes` | Histórico de todas as impressões |
| `/filamentos` | Rolos, preço/kg, estoque, temperaturas, preset do Bambu Studio |
| `/perfis` | Nossos perfis de processo e quais produtos usam cada um |
| `/calculadora` | Calculadora de custo e preço (Pix, cartão, Shopee, Mercado Livre) |
| `/canais` | Taxas de cada canal e custos fixos do estúdio |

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
| `npm test` | Todos os testes (calculadora, Pix, leitor de 3MF, catálogo) |
| `npm run build` | Gera o site estático (o mesmo que a Vercel faz) |
| `npm run placa-pix -- …` | Gera uma placa Pix para um cliente (veja abaixo) |
| `npm run chaveiro -- "Ana" "Bruno"` | Gera chaveiros com nome |
| `npm run importar-3mf -- arquivo.3mf --produto slug` | Puxa tempo e gramas reais do Bambu Studio |

Os geradores de modelo usam o [OpenSCAD](https://openscad.org/) (instale e deixe no PATH).

## Onde fica cada coisa

```
catalogo/
  config.json            custos do estúdio: impressora, energia, mão de obra, falhas, margem alvo
  canais.json            taxas por canal (faixas de preço: % + valor fixo)
  filamentos/<id>.json   um arquivo por rolo/cor (preço por kg!)
  perfis/<id>.json       nossos perfis de processo (camada, paredes, preenchimento…)
  produtos/<slug>/
    produto.json         ficha do produto (veja o modelo abaixo)
    arquivos/            .3mf, .stl, .scad …
    fotos/               imagens (aparecem no site em ordem alfabética)
scripts/                 geradores e ferramentas (placa Pix, chaveiro, importar 3MF)
pedidos/                 saída dos geradores com dados de cliente (fora do git)
src/                     o site (Next.js 16 + Tailwind 4)
```

O site lê tudo de `catalogo/` na hora do build. Para atualizar, basta editar o JSON e fazer o push. Se um campo estiver errado, `npm run validar` (e o build) avisa qual arquivo e qual campo.

## Fluxo de um produto novo

1. **Crie a pasta** `catalogo/produtos/<slug>/` (slug com letras minúsculas e hífen) e copie um `produto.json` existente como base.
2. **Coloque os arquivos** em `arquivos/` e liste-os em `arquivos` no JSON.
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
| `impressao.ams[]` | `{ "slot": 1, "filamento": "pla-basic-preto", "parte": "Base", "gramas": 40 }` | uma linha por cor |
| `impressao.purgaG` | `3` | desperdício da troca de cor (fica 0 quando vem do 3MF, porque já está somado) |
| `impressao.origem` | `"estimado"` | `estimado`, `fatiado` (Bambu Studio), `medido` (pesado depois de impresso) |
| `venda.maoDeObraMin` | `3` | minutos de trabalho por unidade (tirar da mesa, acabamento, embalar) |
| `venda.precos` | `{ "shopee": 24.9 }` | preço praticado por canal; o site mostra o lucro |

## Geradores

### Placa Pix

Gera o **QR Code oficial do Pix** (BR Code estático, padrão do Banco Central, com CRC) e o modelo em duas cores:

```bash
npm run placa-pix -- --chave "loja@exemplo.com" --nome "Maria Silva" --cidade "Sao Paulo" --loja "Doceria da Maria"
```

Opções: `--valor 10` (QR com valor fixo) e `--titulo "PAGUE COM PIX"`. A saída fica em `pedidos/<data>-<loja>/`:
- `base.stl` (branco) e `detalhes.stl` (preto)
- `preview.png`
- `pix.txt` (o "copia e cola")

Para imprimir, importe os dois STLs juntos no Bambu Studio, responda **Sim** para virar um objeto só e pinte cada parte com um slot do AMS.

> Sempre teste o QR com o app do banco no `preview.png` antes de imprimir.

### Chaveiro com nome

```bash
npm run chaveiro -- "Ana" "Bruno" "Carla"
```

Gera `<nome>-base.stl` e `<nome>-texto.stl` para cada nome. O contorno se ajusta ao tamanho do texto. Encha a mesa com vários nomes: é uma troca de cor só por mesa.

## Calculadora: como o custo é calculado

Por unidade (tempo e gramas da mesa ÷ unidades na mesa):

- **Filamento:** gramas × preço/kg de cada cor.
- **Purga:** gramas de purga × preço médio dos filamentos.
- **Energia:** horas × consumo médio (W) × tarifa (R$/kWh).
- **Máquina:** horas × (valor da impressora ÷ vida útil + manutenção por hora).
- **Falhas:** % sobre filamento + energia + máquina.
- **Mão de obra, embalagem e extras.**

O **preço sugerido** é o menor preço em que sobra a margem alvo depois das taxas do canal: `preço = (custo + taxa fixa) ÷ (1 − comissão − imposto − margem)`. A conta respeita as faixas de preço da Shopee e do ML e arredonda para cima em ,90.

> ⚠️ As taxas da Shopee e do Mercado Livre em `canais.json` vieram de fontes de terceiros (conferidas em 29/11/2026), e elas divergem entre si. Confira na Central do Vendedor e no simulador do ML antes de anunciar, e corrija o arquivo.

## Ajustes que você precisa fazer

- [ ] `catalogo/filamentos/*.json`: preço que você pagou em cada rolo e o estoque.
- [ ] `catalogo/config.json`:
  - valor pago na P1S;
  - tarifa de energia da sua conta de luz;
  - quanto vale sua hora;
  - imposto: MEI = 0, Simples Nacional ≈ 4–6%.
- [ ] Depois da primeira impressão de cada produto: `importar-3mf` + uma linha em `impressoes`.
