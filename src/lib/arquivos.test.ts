import { describe, expect, it } from "vitest";
import { caminhoParaEnvio, mesclarArquivos, nomeSeguro, tipoPorExtensao, urlArquivo } from "./arquivos";

describe("arquivos no Supabase", () => {
  it("monta a URL pública do bucket", () => {
    expect(urlArquivo("placa-qr", "arquivos/exemplo/base.stl")).toMatch(/\/storage\/v1\/object\/public\/prophecy-3d\/produtos\/placa-qr\/arquivos\/exemplo\/base\.stl$/);
    expect(urlArquivo("x", "fotos/minha foto.png")).toMatch(/fotos\/minha%20foto\.png$/);
  });

  it("limpa nomes e escolhe a pasta pelo tipo", () => {
    expect(nomeSeguro("Pingente (coração) #2.STL")).toBe("Pingente-coracao-2.STL");
    expect(caminhoParaEnvio("Foto Mesa.JPG")).toBe("fotos/Foto Mesa.JPG");
    expect(caminhoParaEnvio("peça.3mf")).toBe("arquivos/peca.3mf");
    expect(tipoPorExtensao("a.STP")).toBe("step");
    expect(tipoPorExtensao("a.gcode")).toBe("outro");
  });

  it("junta o produto.json com o que está no bucket", () => {
    const { fotos, arquivos } = mesclarArquivos(
      "p",
      [
        { caminho: "arquivos/base.stl", tipo: "stl", slot: 1 },
        { caminho: "arquivos/sumiu.stl", tipo: "stl", slot: 2 },
      ],
      [
        { produto: "p", caminho: "arquivos/base.stl", bytes: 100 },
        { produto: "p", caminho: "arquivos/novo.3mf", bytes: 50 },
        { produto: "p", caminho: "fotos/b.png", bytes: 1 },
        { produto: "p", caminho: "fotos/a.jpg", bytes: 1 },
        { produto: "outro", caminho: "arquivos/x.stl", bytes: 9 },
      ]
    );
    expect(fotos.map((f) => f.split("/").pop())).toEqual(["a.jpg", "b.png"]);
    expect(arquivos.map((a) => [a.caminho, a.existe, a.bytes, a.extra ?? false])).toEqual([
      ["arquivos/base.stl", true, 100, false],
      ["arquivos/sumiu.stl", false, 0, false],
      ["arquivos/novo.3mf", true, 50, true],
    ]);
    expect(arquivos[0].slot).toBe(1);
    expect(arquivos[2].tipo).toBe("3mf");
  });
});
