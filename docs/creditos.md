# Créditos

## text-to-cad

As regras de impressão da análise do arquivo (`src/lib/regras-impressao.ts`) foram adaptadas do
[text-to-cad](https://github.com/earthtojake/text-to-cad), de Thompson Labs LLC, licença MIT:

- `skills/cad/references/manufacturing-printing.md`: parede mínima de duas linhas do bico, piso
  com pelo menos duas camadas, ponte de até 5 mm, quinas com menos de 45°, folga de encaixe e o
  volume de suporte como coluna até a mesa (os números vêm dos guias de projeto da Protolabs
  Network/Hubs, Protolabs e Xometry).
- `cad stl dfm --candidates`: comparar as 6 posições da peça por suporte, altura e área na mesa
  (botão **Melhor posição** do editor).
- `skills/print3d/SKILL.md`: o que conferir antes de apertar Imprimir numa Bambu Lab.

O código foi escrito do zero em TypeScript para rodar no navegador; nenhum arquivo foi copiado.
Mesmo assim, segue a licença original:

```
MIT License

Copyright (c) 2026 Thompson Labs LLC

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## OpenSCAD (WebAssembly)

O criador de produtos compila os modelos no navegador com o [OpenSCAD](https://github.com/openscad/openscad)
compilado para WebAssembly (pacote npm `openscad-wasm`, licença GPL-2.0, sem modificações). O arquivo é
copiado de `node_modules` para `public/openscad/` no build. Código-fonte: https://github.com/openscad/openscad
e https://github.com/openscad/openscad-wasm.

## Fontes Liberation

`public/fonts/LiberationSans-*.ttf` (Red Hat / Google), licença SIL Open Font License 1.1, texto completo em
`public/fonts/LICENSE-Liberation.txt`.
