"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { AlertTriangle, Bot, Check, Sparkles, Download, FileArchive, Loader2, Lock, Plus, RotateCcw, RotateCw, Save, Send, Unlock, X } from "lucide-react";
import type * as THREE_NS from "three";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { pedirIA, salvarEdicao, type ContextoIA, type RespostaIA } from "@/app/admin/modelos/acoes";
import { MESA_P2S } from "@/lib/analise-malha";
import { angulo90, arranjarCopias, edicaoInicial, estimar, slotsDasCores, type Edicao } from "@/lib/edicao";
import { melhoresPosicoes, type Posicao } from "@/lib/regras-impressao";
import { gerar3MF, gerarZipSTL, type ObjetoExport } from "@/lib/exportar3mf";
import { cn, formatDuracao, formatGramas } from "@/lib/utils";
import { criarMesaP2S, criarRegua, descartarRegua } from "./cena-p2s";

export type PecaEditor = { url: string; nome: string; filamento: string };
export type FilamentoEditor = { id: string; nome: string; hex: string };

const CHAVE_SENHA = "prophecy-senha-estudio";
const fmt = (n: number) => (Math.round(n * 10) / 10).toLocaleString("en-US");

type Cena = {
  THREE: typeof THREE_NS;
  geos: THREE_NS.BufferGeometry[];
  caixaOriginal: THREE_NS.Box3;
  copias: THREE_NS.Group;
  regua: THREE_NS.Object3D | null;
  materiais: THREE_NS.MeshStandardMaterial[];
  CSS2DObject: typeof import("three/addons/renderers/CSS2DRenderer.js").CSS2DObject;
  verPeca: (tamanho: number, alturaZ: number) => void;
};

/** Model axis (0 = X, 1 = Y, 2 = Z) that ends up on a world axis after the rotation. */
function eixoDoModelo(THREE: typeof THREE_NS, rot: THREE_NS.Matrix4, mundo: 0 | 1 | 2) {
  const alvo = new THREE.Vector3().setComponent(mundo, 1);
  let melhor = 0;
  let max = -1;
  for (let i = 0; i < 3; i++) {
    const v = new THREE.Vector3().setComponent(i, 1).applyMatrix4(rot);
    const d = Math.abs(v.dot(alvo));
    if (d > max) {
      max = d;
      melhor = i;
    }
  }
  return melhor;
}

function baixar(dados: Uint8Array, nome: string, tipo: string) {
  const url = URL.createObjectURL(new Blob([dados as BlobPart], { type: tipo }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** Full-screen editor: size, rotation, copies and colour per part on the P2S plate; exports a
 *  3MF/STL ready for Bambu Studio, saves the edit as a version and has an AI helper. */
export function EditorModelo({
  produto,
  pecas,
  filamentos,
  base,
  inicial,
  onFechar,
  onSalvo,
}: {
  produto: { slug: string; nome: string };
  pecas: PecaEditor[];
  filamentos: FilamentoEditor[];
  base: { gramas: number; tempoMin: number; unidadesPorMesa: number };
  inicial?: { nome: string; edicao: Edicao } | null;
  onFechar: () => void;
  onSalvo?: () => void;
}) {
  const caixa = useRef<HTMLDivElement>(null);
  const cena = useRef<Cena | null>(null);
  const [pronto, setPronto] = useState(false);
  const [erroCena, setErroCena] = useState(false);
  const [e, setE] = useState<Edicao>(() => inicial?.edicao ?? edicaoInicial(pecas.map((p) => p.filamento)));
  const [travado, setTravado] = useState(true);
  const [tamanho, setTamanho] = useState<[number, number, number]>([0, 0, 0]);
  const [nomeVersao, setNomeVersao] = useState(inicial?.nome ?? "");
  const [senha, setSenha] = useState(() => {
    try {
      return window.localStorage.getItem(CHAVE_SENHA) ?? "";
    } catch {
      return "";
    }
  });
  const [salvando, iniciarSalvar] = useTransition();
  const [aviso, setAviso] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);
  const [pergunta, setPergunta] = useState("");
  const [pensando, iniciarIA] = useTransition();
  const [conversa, setConversa] = useState<{ pergunta: string; resposta: string; erro?: boolean }[]>([]);

  const porId = useMemo(() => new Map(filamentos.map((f) => [f.id, f])), [filamentos]);
  const slots = useMemo(() => slotsDasCores(e.cores), [e.cores]);
  const slotDe = useCallback((fil: string) => slots.find((s) => s.filamento === fil)?.slot ?? 1, [slots]);
  const arranjo = useMemo(() => arranjarCopias(tamanho[0], tamanho[1], e.copias, e.espacamento), [tamanho, e.copias, e.espacamento]);
  const est = estimar(base, e);
  const altaDemais = tamanho[2] > MESA_P2S.z;
  const coresDemais = slots.length > 4;

  // Rotation · scale matrix (model space, before grounding)
  const matrizRS = useCallback(
    (THREE: typeof THREE_NS, ed: Edicao) => {
      const m = new THREE.Matrix4().makeRotationZ((ed.rotacao.z * Math.PI) / 180);
      m.multiply(new THREE.Matrix4().makeRotationX((ed.rotacao.x * Math.PI) / 180));
      m.multiply(new THREE.Matrix4().makeRotationY((ed.rotacao.y * Math.PI) / 180));
      m.multiply(new THREE.Matrix4().makeScale(...ed.escala));
      return m;
    },
    []
  );

  /** Matrix that takes the original STL coordinates to one copy centred on the plate, bottom at Z = 0. */
  const matrizCopia = useCallback(
    (c: Cena, ed: Edicao) => {
      const { THREE } = c;
      const centro = c.caixaOriginal.getCenter(new THREE.Vector3());
      const m = matrizRS(THREE, ed).multiply(new THREE.Matrix4().makeTranslation(-centro.x, -centro.y, -centro.z));
      const bb = c.caixaOriginal.clone().applyMatrix4(m);
      const meio = bb.getCenter(new THREE.Vector3());
      return { m: new THREE.Matrix4().makeTranslation(-meio.x, -meio.y, -bb.min.z).multiply(m), tam: bb.getSize(new THREE.Vector3()) };
    },
    [matrizRS]
  );

  // ── scene setup (once) ──
  useEffect(() => {
    const el = caixa.current;
    if (!el) return;
    let vivo = true;
    let quadro = 0;
    let limpar = () => {};
    (async () => {
      try {
        const THREE = await import("three");
        const { OrbitControls } = await import("three/addons/controls/OrbitControls.js");
        const { STLLoader } = await import("three/addons/loaders/STLLoader.js");
        const { CSS2DRenderer, CSS2DObject } = await import("three/addons/renderers/CSS2DRenderer.js");
        const geos = await Promise.all(pecas.map((p) => new STLLoader().loadAsync(p.url)));
        if (!vivo) return geos.forEach((g) => g.dispose());
        geos.forEach((g) => g.computeVertexNormals());
        const caixaOriginal = new THREE.Box3();
        geos.forEach((g) => {
          g.computeBoundingBox();
          caixaOriginal.union(g.boundingBox!);
        });

        const renderer = new THREE.WebGLRenderer({ antialias: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.domElement.style.cssText = "display:block;width:100%;height:100%;touch-action:none";
        el.appendChild(renderer.domElement);
        const rotulos = new CSS2DRenderer();
        rotulos.domElement.style.cssText = "position:absolute;inset:0;pointer-events:none;overflow:hidden";
        el.appendChild(rotulos.domElement);

        const scene = new THREE.Scene();
        scene.background = new THREE.Color(getComputedStyle(document.documentElement).getPropertyValue("--v2-surface-2").trim() || "#F3F1EC");
        scene.add(new THREE.HemisphereLight(0xffffff, 0x555555, 1.6));
        const sol = new THREE.DirectionalLight(0xffffff, 2.2);
        sol.position.set(300, -300, 600);
        scene.add(sol);
        const contra = new THREE.DirectionalLight(0xffffff, 0.7);
        contra.position.set(-300, 300, 300);
        scene.add(contra);
        scene.add(criarMesaP2S(THREE));
        const copias = new THREE.Group();
        scene.add(copias);

        const camera = new THREE.PerspectiveCamera(35, 1, 0.5, 6000);
        camera.up.set(0, 0, 1);
        const controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        const posicionar = (tamanho: number, alvoZ: number) => {
          const alvo = new THREE.Vector3(0, 0, alvoZ);
          camera.position.copy(alvo.clone().add(new THREE.Vector3(1, -1.5, 1.25).normalize().multiplyScalar(tamanho * 2)));
          controls.target.copy(alvo);
          controls.update();
        };
        posicionar(235, -10);

        const ajustar = () => {
          const w = el.clientWidth;
          const h = el.clientHeight;
          if (!w || !h) return;
          renderer.setSize(w, h, false);
          rotulos.setSize(w, h);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
        };
        ajustar();
        const ro = new ResizeObserver(ajustar);
        ro.observe(el);
        const loop = () => {
          quadro = requestAnimationFrame(loop);
          controls.update();
          renderer.render(scene, camera);
          rotulos.render(scene, camera);
        };
        loop();

        cena.current = {
          THREE,
          geos,
          caixaOriginal,
          copias,
          regua: null,
          materiais: pecas.map(() => new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.05 })),
          CSS2DObject,
          verPeca: posicionar,
        };
        setPronto(true);
        limpar = () => {
          cancelAnimationFrame(quadro);
          ro.disconnect();
          controls.dispose();
          descartarRegua(cena.current?.regua ?? null);
          cena.current?.materiais.forEach((m) => m.dispose());
          geos.forEach((g) => g.dispose());
          renderer.dispose();
          renderer.domElement.remove();
          rotulos.domElement.remove();
        };
      } catch (err) {
        console.error("Editor 3D:", err);
        if (vivo) setErroCena(true);
      }
    })();
    return () => {
      vivo = false;
      limpar();
      cena.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the scene is built once per opening
  }, []);

  // ── rebuild the copies whenever the edit changes ──
  useEffect(() => {
    const c = cena.current;
    if (!pronto || !c) return;
    const { THREE } = c;
    const { m, tam } = matrizCopia(c, e);
    setTamanho([tam.x, tam.y, tam.z]);
    e.cores.forEach((fil, i) => c.materiais[i]?.color.set(porId.get(fil)?.hex ?? "#9CA3AF"));
    c.copias.clear();
    const arr = arranjarCopias(tam.x, tam.y, e.copias, e.espacamento);
    arr.posicoes.forEach(([x, y]) => {
      const g = new THREE.Group();
      g.matrixAutoUpdate = false;
      g.matrix.copy(new THREE.Matrix4().makeTranslation(x, y, 0).multiply(m));
      c.geos.forEach((geo, i) => g.add(new THREE.Mesh(geo, c.materiais[i])));
      c.copias.add(g);
    });
    // Rulers on one copy (precision of the item): the front-right one, so the lines point away from the others
    descartarRegua(c.regua);
    if (c.regua) c.copias.parent?.remove(c.regua);
    const [x0, y0] = arr.posicoes.reduce((m, p) => (p[1] < m[1] - 0.01 || (Math.abs(p[1] - m[1]) < 0.01 && p[0] > m[0]) ? p : m), arr.posicoes[0]);
    const caixaPrimeira = new THREE.Box3(new THREE.Vector3(x0 - tam.x / 2, y0 - tam.y / 2, 0), new THREE.Vector3(x0 + tam.x / 2, y0 + tam.y / 2, tam.z));
    c.regua = criarRegua(THREE, c.CSS2DObject, caixaPrimeira);
    c.copias.parent?.add(c.regua);
  }, [pronto, e, porId, matrizCopia]);

  // ── edits ──
  const mudarTamanho = (mundo: 0 | 1 | 2, mm: number) => {
    const c = cena.current;
    if (!c || !(mm > 0) || !(tamanho[mundo] > 0)) return;
    const f = mm / tamanho[mundo];
    setE((s) => {
      if (travado) return { ...s, escala: s.escala.map((v) => +(v * f).toFixed(4)) as Edicao["escala"] };
      const i = eixoDoModelo(c.THREE, matrizRS(c.THREE, { ...s, escala: [1, 1, 1] }), mundo);
      const nova = [...s.escala] as Edicao["escala"];
      nova[i] = +(nova[i] * f).toFixed(4);
      return { ...s, escala: nova };
    });
  };
  const escalaUniforme = (pct: number) => setE((s) => ({ ...s, escala: [pct / 100, pct / 100, pct / 100] }));
  const girar = (eixo: "x" | "z", graus: number) => setE((s) => ({ ...s, rotacao: { ...s.rotacao, [eixo]: angulo90(s.rotacao[eixo] + graus) } }));

  // Best way to lie on the plate (least support, most area on the bed), from text-to-cad's candidates.
  const [posicao, setPosicao] = useState<Posicao | null>(null);
  const melhorPosicao = () => {
    const c = cena.current;
    if (!c) return;
    const [melhor] = melhoresPosicoes(c.geos.map((g) => g.getAttribute("position").array as ArrayLike<number>));
    setPosicao(melhor);
    setE((s) => ({ ...s, rotacao: { x: melhor.rot.x, y: melhor.rot.y, z: s.rotacao.z } }));
  };

  const aplicarIA = (r: Extract<RespostaIA, { ok: true }>) => {
    const a = r.acoes;
    const c = cena.current;
    setE((s) => {
      let n: Edicao = { ...s, rotacao: { ...s.rotacao }, escala: [...s.escala] as Edicao["escala"], cores: [...s.cores] };
      if (a.escalaPct) n.escala = [a.escalaPct / 100, a.escalaPct / 100, a.escalaPct / 100];
      if (a.girarZGraus) n.rotacao.z = angulo90(n.rotacao.z + a.girarZGraus);
      if (a.girarXGraus) n.rotacao.x = angulo90(n.rotacao.x + a.girarXGraus);
      if (c) {
        // sizes are relative to the copy as it will be after the rotation above
        const atual = matrizCopia(c, n).tam;
        const alvo: [number | null, number][] = [
          [a.larguraMm, 0],
          [a.profundidadeMm, 1],
          [a.alturaMm, 2],
        ];
        for (const [mm, eixo] of alvo) {
          if (!mm) continue;
          const dim = eixo === 0 ? atual.x : eixo === 1 ? atual.y : atual.z;
          const f = mm / dim;
          if (a.manterProporcao !== false) n = { ...n, escala: n.escala.map((v) => v * f) as Edicao["escala"] };
          else {
            const i = eixoDoModelo(c.THREE, matrizRS(c.THREE, { ...n, escala: [1, 1, 1] }), eixo as 0 | 1 | 2);
            n.escala[i] *= f;
          }
          break; // one size target is enough to define a proportional scale
        }
      }
      if (a.copias) n.copias = a.copias;
      for (const t of a.cores ?? []) if (porId.has(t.filamento) && t.parte >= 0 && t.parte < n.cores.length) n.cores[t.parte] = t.filamento;
      n.escala = n.escala.map((v) => Math.min(10, Math.max(0.05, +v.toFixed(4)))) as Edicao["escala"];
      return n;
    });
  };

  const enviarIA = () => {
    const texto = pergunta.trim();
    if (!texto) return;
    setPergunta("");
    const ctx: ContextoIA = {
      produto: produto.nome,
      partes: pecas.map((p, i) => ({ indice: i, nome: p.nome, filamento: e.cores[i] })),
      filamentos: filamentos.map((f) => ({ id: f.id, nome: f.nome })),
      edicao: e,
      tamanhoMm: tamanho.map((v) => +v.toFixed(1)) as [number, number, number],
      maxCopias: arranjo.maxCopias,
    };
    iniciarIA(async () => {
      const r = await pedirIA(texto, ctx);
      if (r.ok) {
        aplicarIA(r);
        setConversa((h) => [...h.slice(-3), { pergunta: texto, resposta: r.resposta }]);
      } else setConversa((h) => [...h.slice(-3), { pergunta: texto, resposta: r.erro, erro: true }]);
    });
  };

  // ── export ──
  const montarObjetos = (): ObjetoExport[] | null => {
    const c = cena.current;
    if (!c) return null;
    const { THREE } = c;
    const { m, tam } = matrizCopia(c, e);
    const arr = arranjarCopias(tam.x, tam.y, e.copias, e.espacamento);
    return arr.posicoes.map(([x, y], k) => {
      const mc = new THREE.Matrix4().makeTranslation(x, y, 0).multiply(m);
      const espelhado = mc.determinant() < 0;
      return {
        nome: `${produto.nome} ${k + 1}`,
        partes: c.geos.map((geo, i) => {
          const g = geo.clone().applyMatrix4(mc);
          const v = new Float32Array(g.getAttribute("position").array as Float32Array);
          g.dispose();
          if (espelhado) for (let t = 0; t + 8 < v.length; t += 9) for (let j = 0; j < 3; j++) [v[t + 3 + j], v[t + 6 + j]] = [v[t + 6 + j], v[t + 3 + j]];
          return { nome: pecas[i].nome, slot: slotDe(e.cores[i]), vertices: v };
        }),
      };
    });
  };
  const baixar3MF = () => {
    const objs = montarObjetos();
    if (objs) baixar(gerar3MF(objs, produto.nome), `${produto.slug}-editado.3mf`, "model/3mf");
  };
  const baixarSTL = () => {
    const objs = montarObjetos();
    if (!objs) return;
    const porSlot = new Map<number, Float32Array[]>();
    objs.forEach((o) => o.partes.forEach((p) => porSlot.set(p.slot, [...(porSlot.get(p.slot) ?? []), p.vertices])));
    const arquivos = [...porSlot.entries()].map(([slot, lista]) => {
      const total = new Float32Array(lista.reduce((s, v) => s + v.length, 0));
      let o = 0;
      lista.forEach((v) => (total.set(v, o), (o += v.length)));
      const fil = porId.get(slots.find((s) => s.slot === slot)?.filamento ?? "");
      const nome = (fil?.nome ?? `cor-${slot}`).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9]+/g, "-");
      return { arquivo: `A${slot}-${nome}.stl`, vertices: total };
    });
    baixar(gerarZipSTL(arquivos), `${produto.slug}-stl-por-cor.zip`, "application/zip");
  };

  const salvar = () => {
    setAviso(null);
    iniciarSalvar(async () => {
      const r = await salvarEdicao(senha, produto.slug, nomeVersao || `${produto.nome} (${e.copias}×, ${fmt(tamanho[0])} mm)`, e);
      if (!r.ok) return setAviso({ tipo: "erro", texto: r.erro });
      try {
        window.localStorage.setItem(CHAVE_SENHA, senha.trim());
      } catch {
        // storage blocked
      }
      setAviso({ tipo: "ok", texto: "Versão salva no produto." });
      onSalvo?.();
    });
  };

  // Esc closes
  useEffect(() => {
    const k = (ev: KeyboardEvent) => ev.key === "Escape" && onFechar();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onFechar]);

  const secao = "rounded-xl border border-line bg-surface p-3.5";
  const titulo = "v2-mono mb-2.5 text-[10.5px] uppercase tracking-[0.16em] text-accent";
  const problemas = [
    !arranjo.cabe && `As ${e.copias} cópias não cabem na mesa (${fmt(arranjo.largura)} × ${fmt(arranjo.profundidade)} mm; máx. ${MESA_P2S.x - 10} mm).`,
    altaDemais && `Altura de ${fmt(tamanho[2])} mm passa dos 256 mm da P2S.`,
    coresDemais && `São ${slots.length} cores: o AMS 2 Pro tem 4 slots.`,
  ].filter(Boolean) as string[];

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-bg" role="dialog" aria-modal="true" aria-label={`Editar ${produto.nome} para imprimir`}>
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-line bg-bar px-4">
        <div className="min-w-0 flex-1">
          <p className="v2-mono text-[10px] uppercase tracking-[0.18em] text-accent">Editar para imprimir · P2S</p>
          <p className="truncate text-[14px] font-bold">{produto.nome}</p>
        </div>
        <Button variant="ghost" size="icon" aria-label="Fechar editor" onClick={onFechar}>
          <X />
        </Button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* 3D + AI */}
        <div className="flex min-h-[55vh] min-w-0 flex-1 flex-col lg:min-h-0">
          <div className="relative min-h-0 flex-1">
            <div ref={caixa} className="absolute inset-0" />
            {!pronto && !erroCena && (
              <div className="absolute inset-0 flex items-center justify-center gap-2 text-[13px] text-muted">
                <Loader2 className="h-4 w-4 animate-spin" /> Carregando modelo…
              </div>
            )}
            {erroCena && <div className="absolute inset-0 flex items-center justify-center text-[13px] text-bad">Não consegui abrir o modelo 3D.</div>}
            {pronto && (
              <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                <button type="button" onClick={() => cena.current?.verPeca(235, -10)} className="rounded-lg border border-line bg-surface/90 px-2.5 py-1 text-[12px] font-semibold backdrop-blur">
                  Mesa inteira
                </button>
                <button
                  type="button"
                  onClick={() => cena.current?.verPeca(Math.max(arranjo.largura, arranjo.profundidade, tamanho[2], 20) * 1.05, tamanho[2] / 2)}
                  className="rounded-lg border border-line bg-surface/90 px-2.5 py-1 text-[12px] font-semibold backdrop-blur"
                >
                  Aproximar
                </button>
              </div>
            )}
            {problemas.length > 0 && (
              <div className="absolute inset-x-3 bottom-3 flex flex-col gap-1.5">
                {problemas.map((p) => (
                  <p key={p} className="flex items-center gap-2 rounded-lg bg-bad-bg px-3 py-2 text-[12.5px] font-semibold text-bad">
                    <AlertTriangle className="h-4 w-4 shrink-0" /> {p}
                  </p>
                ))}
              </div>
            )}
          </div>

          <div className="shrink-0 border-t border-line bg-surface p-3">
            {conversa.length > 0 && (
              <div className="mb-2.5 flex max-h-40 flex-col gap-2 overflow-y-auto">
                {conversa.map((m, i) => (
                  <div key={i} className="text-[12.5px]">
                    <p className="font-semibold text-muted">Você: {m.pergunta}</p>
                    <p className={cn("mt-0.5 flex gap-1.5", m.erro ? "text-bad" : "text-ink")}>
                      <Bot className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" /> {m.resposta}
                    </p>
                  </div>
                ))}
              </div>
            )}
            <form
              className="flex gap-2"
              onSubmit={(ev) => {
                ev.preventDefault();
                enviarIA();
              }}
            >
              <span className="relative min-w-0 flex-1">
                <Bot className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-accent" />
                <Input
                  value={pergunta}
                  onChange={(ev) => setPergunta(ev.target.value)}
                  placeholder="Peça à IA: “deixa com 8 cm de largura e faz 10 cópias”, “base em vermelho”, “por que precisa de brim?”"
                  className="pl-9"
                  disabled={pensando}
                />
              </span>
              <Button type="submit" disabled={pensando || !pergunta.trim()}>
                {pensando ? <Loader2 className="animate-spin" /> : <Send />} <span className="hidden sm:inline">Enviar</span>
              </Button>
            </form>
          </div>
        </div>

        {/* Panel */}
        <aside className="flex w-full shrink-0 flex-col gap-3 overflow-y-auto border-t border-line bg-bg p-3 lg:w-[360px] lg:border-l lg:border-t-0">
          <section className={secao}>
            <div className="flex items-center justify-between">
              <p className={titulo}>Tamanho (1 peça)</p>
              <button type="button" onClick={() => setTravado((v) => !v)} className="mb-2.5 inline-flex items-center gap-1 text-[11.5px] font-semibold text-muted hover:text-ink" title="Manter proporção">
                {travado ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />} {travado ? "Proporcional" : "Livre"}
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(["Largura X", "Profund. Y", "Altura Z"] as const).map((rot, i) => (
                <CampoMm key={`${rot}-${tamanho[i].toFixed(2)}`} label={rot} valor={tamanho[i]} onConfirmar={(mm) => mudarTamanho(i as 0 | 1 | 2, mm)} />
              ))}
            </div>
            <div className="mt-3 flex items-center gap-2">
              <input
                type="range"
                min={10}
                max={300}
                step={5}
                value={Math.round(e.escala[0] * 100)}
                onChange={(ev) => escalaUniforme(+ev.target.value)}
                className="min-w-0 flex-1 accent-[var(--v2-flag)]"
                aria-label="Escala"
              />
              <span className="v2-mono w-24 text-right text-[12px] text-muted">
                {e.escala.every((v) => v === e.escala[0]) ? `${Math.round(e.escala[0] * 100)}%` : e.escala.map((v) => Math.round(v * 100)).join("/") + "%"}
              </span>
            </div>
          </section>

          <section className={secao}>
            <p className={titulo}>Girar</p>
            <div className="grid grid-cols-3 gap-2">
              <Button variant="outline" size="sm" onClick={() => girar("z", -90)}>
                <RotateCcw /> 90°
              </Button>
              <Button variant="outline" size="sm" onClick={() => girar("z", 90)}>
                <RotateCw /> 90°
              </Button>
              <Button variant="outline" size="sm" onClick={() => girar("x", 90)} title="Tombar (deitar ou pôr de pé)">
                Tombar
              </Button>
            </div>
            <Button variant="outline" size="sm" className="mt-2 w-full" onClick={melhorPosicao} disabled={!pronto} title="Testa as 6 posições e escolhe a de menos suporte e mais área na mesa">
              <Sparkles /> Melhor posição
            </Button>
            {posicao && (
              <p className="mt-1.5 text-[11.5px] leading-snug text-muted">
                {posicao.nome}: {posicao.suporteG < 0.5 ? "sem suporte" : `≈ ${formatGramas(posicao.suporteG)} de suporte`}, {Math.round(posicao.contatoMm2).toLocaleString("en-US")} mm² na mesa, {fmt(posicao.alturaMm)} mm de altura.
              </p>
            )}
          </section>

          <section className={secao}>
            <p className={titulo}>Cópias na mesa</p>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="icon" aria-label="Menos uma cópia" onClick={() => setE((s) => ({ ...s, copias: Math.max(1, s.copias - 1) }))}>
                −
              </Button>
              <Input
                inputMode="numeric"
                value={e.copias}
                onChange={(ev) => setE((s) => ({ ...s, copias: Math.min(100, Math.max(1, parseInt(ev.target.value) || 1)) }))}
                className="v2-mono w-16 text-center"
                aria-label="Cópias"
              />
              <Button variant="outline" size="icon" aria-label="Mais uma cópia" onClick={() => setE((s) => ({ ...s, copias: Math.min(100, s.copias + 1) }))}>
                <Plus />
              </Button>
              <span className="text-[12px] text-muted">cabem até {arranjo.maxCopias}</span>
            </div>
            <div className="mt-2.5 flex items-center gap-2 text-[12px] text-muted">
              Espaço entre peças
              <Input
                inputMode="decimal"
                value={e.espacamento}
                onChange={(ev) => setE((s) => ({ ...s, espacamento: Math.min(50, Math.max(1, parseFloat(ev.target.value) || 5)) }))}
                className="v2-mono h-8 w-16"
                aria-label="Espaço entre peças em mm"
              />
              mm
            </div>
          </section>

          <section className={secao}>
            <p className={titulo}>Cores (fatiamento)</p>
            <div className="flex flex-col gap-2">
              {pecas.map((p, i) => {
                const fil = porId.get(e.cores[i]);
                return (
                  <label key={p.url} className="flex items-center gap-2.5">
                    <span className="h-5 w-5 shrink-0 rounded-full border border-[rgba(128,128,128,.5)]" style={{ background: fil?.hex ?? "#9CA3AF" }} />
                    <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">{p.nome}</span>
                    <span className="v2-mono rounded bg-pill px-1.5 text-[10.5px] font-bold">A{slotDe(e.cores[i])}</span>
                    <select
                      value={e.cores[i]}
                      onChange={(ev) => setE((s) => ({ ...s, cores: s.cores.map((c, k) => (k === i ? ev.target.value : c)) }))}
                      className="h-8 max-w-[140px] rounded-md border border-line bg-surface px-2 text-[12.5px]"
                    >
                      {filamentos.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.nome}
                        </option>
                      ))}
                    </select>
                  </label>
                );
              })}
            </div>
          </section>

          <section className={secao}>
            <p className={titulo}>Resumo</p>
            <div className="grid grid-cols-2 gap-y-1.5 text-[12.5px]">
              <span className="text-muted">1 peça</span>
              <span className="v2-mono text-right">{tamanho.map(fmt).join(" × ")} mm</span>
              <span className="text-muted">Na mesa</span>
              <span className="v2-mono text-right">
                {e.copias}× · {fmt(arranjo.largura)} × {fmt(arranjo.profundidade)} mm
              </span>
              <span className="text-muted">Filamento (estim.)</span>
              <span className="v2-mono text-right">{formatGramas(est.gramas)}</span>
              <span className="text-muted">Tempo (estim.)</span>
              <span className="v2-mono text-right">{formatDuracao(est.tempoMin)}</span>
              <span className="text-muted">Cores / AMS</span>
              <span className={cn("v2-mono text-right", coresDemais && "text-bad")}>{slots.length} de 4</span>
            </div>
            <Button variant="ghost" size="sm" className="mt-2" onClick={() => setE(edicaoInicial(pecas.map((p) => p.filamento)))}>
              <RotateCcw /> Voltar ao original
            </Button>
          </section>

          <section className={cn(secao, "border-flag/60")}>
            <p className={titulo}>Imprimir</p>
            <div className="flex flex-col gap-2">
              <Button onClick={baixar3MF} disabled={!pronto || problemas.length > 0}>
                <Download /> Baixar 3MF (Bambu Studio)
              </Button>
              <Button variant="outline" onClick={baixarSTL} disabled={!pronto}>
                <FileArchive /> Baixar STLs por cor (.zip)
              </Button>
              <p className="text-[11.5px] leading-snug text-muted">O 3MF já vem com as cópias na mesa e cada parte no slot do AMS. Confira as cores no Bambu Studio antes de fatiar.</p>
            </div>
            <div className="mt-3 flex flex-col gap-2 border-t border-line pt-3">
              <Label htmlFor="nome-versao">Salvar esta versão no produto</Label>
              <Input id="nome-versao" value={nomeVersao} onChange={(ev) => setNomeVersao(ev.target.value)} placeholder={`ex.: ${e.copias} cópias, ${fmt(tamanho[0])} mm`} />
              <span className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                <Input type="password" value={senha} onChange={(ev) => setSenha(ev.target.value)} placeholder="Senha do estúdio" className="pl-8" autoComplete="current-password" />
              </span>
              <Button variant="outline" onClick={salvar} disabled={salvando}>
                {salvando ? <Loader2 className="animate-spin" /> : aviso?.tipo === "ok" ? <Check /> : <Save />} Salvar versão
              </Button>
              {aviso && <p className={cn("text-[12.5px] font-semibold", aviso.tipo === "ok" ? "text-good" : "text-bad")}>{aviso.texto}</p>}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

/** mm input that only applies on Enter/blur (so typing "1" on the way to "120" does not rescale). */
function CampoMm({ label, valor, onConfirmar }: { label: string; valor: number; onConfirmar: (mm: number) => void }) {
  const [texto, setTexto] = useState(valor ? fmt(valor).replace(/,/g, "") : "");
  const confirmar = () => {
    const mm = parseFloat(texto.replace(",", "."));
    if (mm > 0 && Math.abs(mm - valor) > 0.05) onConfirmar(mm);
  };
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="truncate text-[11px] font-semibold text-muted">{label}</span>
      <span className="relative">
        <Input inputMode="decimal" value={texto} onChange={(ev) => setTexto(ev.target.value)} onBlur={confirmar} onKeyDown={(ev) => ev.key === "Enter" && confirmar()} className="v2-mono h-8 pr-8 text-[12.5px]" />
        <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[10.5px] text-muted">mm</span>
      </span>
    </label>
  );
}
