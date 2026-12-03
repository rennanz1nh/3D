import { describe, expect, it } from "vitest";
import { horaLocalNoFuso, payloadZernio, postDoProduto, problemasParaPublicar, tipoPelaMidia } from "./posts";

describe("posts do Instagram", () => {
  it("tipo pela mídia", () => {
    expect(tipoPelaMidia(["a.png", "b.png"])).toBe("carousel");
    expect(tipoPelaMidia(["a.mp4"])).toBe("reel");
    expect(tipoPelaMidia(["a.png"], "carousel")).toBe("post");
    expect(tipoPelaMidia(["a.png", "b.png"], "story")).toBe("story");
  });
  it("post a partir do produto", () => {
    const p = postDoProduto({ id: "p1", name: "Dragon", subtitle: "Desk buddy", description: null, highlights: ["Moves"], hashtags: ["#3dprinting"], images: ["1", "2"], price: 30, sale_price: 25, made_to_order: true });
    expect(p.kind).toBe("carousel");
    expect(p.caption).toContain("$25.00");
    expect(p.hashtags).toEqual(["3dprinting"]);
    expect(p.product_id).toBe("p1");
  });
  it("problemas antes de publicar", () => {
    expect(problemasParaPublicar({ kind: "post", caption: "", hashtags: [], media: [] })[0]).toContain("imagem");
    expect(problemasParaPublicar({ kind: "post", caption: "ok", hashtags: Array.from({ length: 31 }, (_, i) => `t${i}`), media: ["a.png"] }).join()).toContain("hashtags");
    expect(problemasParaPublicar({ kind: "carousel", caption: "", hashtags: [], media: ["a.png", "b.png"] })).toEqual([]);
  });
  it("corpo do Zernio", () => {
    const b = payloadZernio({ kind: "carousel", caption: "Hi", hashtags: ["a"], media: ["x.png", "y.mp4"] }, "acc1");
    expect(b).toEqual({ content: "Hi\n\n#a", mediaItems: [{ type: "image", url: "x.png" }, { type: "video", url: "y.mp4" }], platforms: [{ platform: "instagram", accountId: "acc1" }], publishNow: true });
    const s = payloadZernio({ kind: "story", caption: "Hi", hashtags: [], media: ["s.png", "t.png"] }, "acc1", { quando: "2026-12-24T09:00:00", fuso: "America/New_York" });
    expect(s.platforms[0].platformSpecificData).toEqual({ contentType: "story" });
    expect(s.mediaItems).toHaveLength(1);
    expect(s.scheduledFor).toBe("2026-12-24T09:00:00");
    expect(s.publishNow).toBeUndefined();
  });
  it("hora local no fuso", () => {
    expect(horaLocalNoFuso("2026-12-03T18:30:00Z", "America/New_York")).toBe("2026-12-03T13:30:00");
  });
});
