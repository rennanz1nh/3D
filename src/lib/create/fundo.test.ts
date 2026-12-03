import { describe, expect, it } from "vitest";
import { caixaVisivel, corDaBorda, fracaoRemovida, mascaraFundo } from "./fundo";

// 10×10 white image with a red 4×4 square in the middle.
function imagem() {
  const w = 10, h = 10;
  const px = new Uint8ClampedArray(w * h * 4).fill(255);
  for (let y = 3; y < 7; y++)
    for (let x = 3; x < 7; x++) {
      const o = (y * w + x) * 4;
      px[o + 1] = 0;
      px[o + 2] = 0;
    }
  return { px, w, h };
}

describe("remover fundo", () => {
  it("acha a cor da borda e apaga o fundo", () => {
    const { px, w, h } = imagem();
    expect(corDaBorda(px, w, h)).toEqual([255, 255, 255]);
    const a = mascaraFundo(px, w, h, 30);
    expect(a[0]).toBe(0);
    expect(a[5 * w + 5]).toBe(255);
    expect(a[3 * w + 3]).toBe(128); // edge softened
    expect(fracaoRemovida(a)).toBeCloseTo(0.84, 2);
    expect(caixaVisivel(a, w, h)).toEqual({ x: 3, y: 3, w: 4, h: 4 });
  });
  it("imagem vazia", () => {
    expect(caixaVisivel(new Uint8Array(4), 2, 2)).toBeNull();
  });
});
