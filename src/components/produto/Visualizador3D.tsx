"use client";

import { useEffect, useRef, useState } from "react";
import { Box, Eye, EyeOff, Grid3x3, Loader2, Pause, Play, RotateCcw, ScanLine } from "lucide-react";
import { analisarMalha, juntarAnalises, niveisDeTopo, type AnaliseMalha } from "@/lib/analise-malha";
import { cn } from "@/lib/utils";

export type Peca = { url: string; nome: string; cor: string };
export type ResultadoAnalise = { total: AnaliseMalha; partes: { nome: string; zMin: number; zMax: number }[] };

type Controles = {
  resetar: () => void;
  deCima: () => void;
  girar: (sim: boolean) => void;
  mesa: (sim: boolean) => void;
  visivel: (i: number, sim: boolean) => void;
};

const corDoTema = (v: string, padrao: string) => {
  if (typeof window === "undefined") return padrao;
  return getComputedStyle(document.documentElement).getPropertyValue(v).trim() || padrao;
};

/** Interactive 3D view of the product's STL parts (each in its AMS colour) on the P2S bed. */
export function Visualizador3D({ pecas, onAnalise, className }: { pecas: Peca[]; onAnalise?: (r: ResultadoAnalise) => void; className?: string }) {
  const caixa = useRef<HTMLDivElement>(null);
  const ctl = useRef<Controles | null>(null);
  const [estado, setEstado] = useState<"carregando" | "pronto" | "erro">("carregando");
  const [tamanho, setTamanho] = useState<[number, number, number] | null>(null);
  const [girando, setGirando] = useState(false);
  const [mesa, setMesa] = useState(true);
  const [visiveis, setVisiveis] = useState(() => pecas.map(() => true));
  const chave = pecas.map((p) => p.url + p.cor).join("|");
  const analiseRef = useRef(onAnalise);
  useEffect(() => {
    analiseRef.current = onAnalise;
  }, [onAnalise]);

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
        const loader = new STLLoader();
        const geos = await Promise.all(pecas.map((p) => loader.loadAsync(p.url)));
        if (!vivo) return geos.forEach((g) => g.dispose());

        // ── printability analysis (bed = lowest point of the whole object) ──
        const arrays = geos.map((g) => g.getAttribute("position").array as Float32Array);
        const zMins = arrays.map((a) => {
          let m = Infinity;
          for (let i = 2; i < a.length; i += 3) if (a[i] < m) m = a[i];
          return m;
        });
        const zMaxs = arrays.map((a) => {
          let m = -Infinity;
          for (let i = 2; i < a.length; i += 3) if (a[i] > m) m = a[i];
          return m;
        });
        const zMesa = Math.min(...zMins);
        const topos = arrays.map((a) => niveisDeTopo(a));
        const partes = arrays.map((a, i) => {
          const apoios = new Set<number>();
          topos.forEach((t, j) => j !== i && t.forEach((z) => apoios.add(z)));
          return analisarMalha(a, { zMesa, apoios });
        });
        const total = juntarAnalises(partes);
        analiseRef.current?.({ total, partes: pecas.map((p, i) => ({ nome: p.nome, zMin: zMins[i], zMax: zMaxs[i] })) });
        setTamanho(total.tamanho);

        // ── scene ──
        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        el.appendChild(renderer.domElement);
        renderer.domElement.style.display = "block";
        renderer.domElement.style.touchAction = "none";

        const cena = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 10000);
        camera.up.set(0, 0, 1);
        cena.add(new THREE.HemisphereLight(0xffffff, 0x555555, 1.6));
        const sol = new THREE.DirectionalLight(0xffffff, 2.2);
        cena.add(sol);
        const contraLuz = new THREE.DirectionalLight(0xffffff, 0.7);
        cena.add(contraLuz);

        const grupo = new THREE.Group();
        const malhas = geos.map((g, i) => {
          g.computeVertexNormals();
          const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: new THREE.Color(pecas[i].cor), roughness: 0.55, metalness: 0.05 }));
          grupo.add(m);
          return m;
        });
        // Centre on the bed: XY middle at the origin, bottom at Z = 0
        const bb = new THREE.Box3().setFromObject(grupo);
        const centro = bb.getCenter(new THREE.Vector3());
        grupo.position.set(-centro.x, -centro.y, -bb.min.z);
        cena.add(grupo);
        const [sx, sy, sz] = [bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z];
        const maior = Math.max(sx, sy, sz, 10);

        // P2S bed: 256 × 256 mm with a 10 mm grid
        const placa = new THREE.Group();
        const plano = new THREE.Mesh(new THREE.PlaneGeometry(256, 256), new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.9 }));
        plano.position.z = -0.05;
        placa.add(plano);
        const grade = new THREE.GridHelper(256, 25, 0x666666, 0x666666);
        grade.rotation.x = Math.PI / 2;
        grade.position.z = -0.02;
        (grade.material as InstanceType<typeof THREE.LineBasicMaterial>).transparent = true;
        (grade.material as InstanceType<typeof THREE.LineBasicMaterial>).opacity = 0.35;
        placa.add(grade);
        cena.add(placa);

        const aplicarTema = () => {
          cena.background = new THREE.Color(corDoTema("--v2-surface-2", "#F3F1EC"));
          const escuro = document.documentElement.dataset.theme === "dark";
          (plano.material as InstanceType<typeof THREE.MeshStandardMaterial>).color.set(escuro ? 0x2a2a2a : 0xd8d4cb);
        };
        aplicarTema();
        const tema = new MutationObserver(aplicarTema);
        tema.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

        const controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.dampingFactor = 0.08;
        controls.autoRotateSpeed = 1.6;
        controls.maxPolarAngle = Math.PI * 0.95;

        const posicionar = (dir: [number, number, number]) => {
          const alvo = new THREE.Vector3(0, 0, sz / 2);
          const d = new THREE.Vector3(...dir).normalize().multiplyScalar(maior * 2.1);
          camera.position.copy(alvo.clone().add(d));
          controls.target.copy(alvo);
          camera.near = maior / 100;
          camera.far = maior * 100;
          camera.updateProjectionMatrix();
          sol.position.set(maior, -maior, maior * 2);
          contraLuz.position.set(-maior, maior, maior);
          controls.update();
        };
        posicionar([1, -1.4, 1.15]);

        const ajustar = () => {
          const w = el.clientWidth;
          const h = el.clientHeight;
          if (!w || !h) return;
          renderer.setSize(w, h, false);
          renderer.domElement.style.width = "100%";
          renderer.domElement.style.height = "100%";
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
        };
        ajustar();
        const ro = new ResizeObserver(ajustar);
        ro.observe(el);

        const loop = () => {
          quadro = requestAnimationFrame(loop);
          controls.update();
          renderer.render(cena, camera);
        };
        loop();

        ctl.current = {
          resetar: () => posicionar([1, -1.4, 1.15]),
          deCima: () => posicionar([0, -0.001, 1]),
          girar: (sim) => (controls.autoRotate = sim),
          mesa: (sim) => (placa.visible = sim),
          visivel: (i, sim) => malhas[i] && (malhas[i].visible = sim),
        };
        setEstado("pronto");

        limpar = () => {
          cancelAnimationFrame(quadro);
          ro.disconnect();
          tema.disconnect();
          controls.dispose();
          geos.forEach((g) => g.dispose());
          malhas.forEach((m) => (m.material as InstanceType<typeof THREE.Material>).dispose());
          renderer.dispose();
          renderer.domElement.remove();
        };
      } catch (e) {
        console.error("Visualizador 3D:", e);
        if (vivo) setEstado("erro");
      }
    })();

    return () => {
      vivo = false;
      ctl.current = null;
      limpar();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload only when the files/colours change
  }, [chave]);

  const botao = "flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface/90 text-muted backdrop-blur hover:text-ink";

  return (
    <div className={cn("relative overflow-hidden rounded-xl border border-line bg-surface-2", className)}>
      <div ref={caixa} className="absolute inset-0" />

      {estado === "carregando" && (
        <div className="absolute inset-0 flex items-center justify-center gap-2 text-[13px] text-muted">
          <Loader2 className="h-4 w-4 animate-spin" /> Carregando modelo 3D…
        </div>
      )}
      {estado === "erro" && (
        <div className="absolute inset-0 flex items-center justify-center px-6 text-center text-[13px] text-bad">Não consegui abrir o arquivo 3D. Confira se o .stl está na pasta do produto.</div>
      )}

      {estado === "pronto" && (
        <>
          <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-1.5 rounded-lg bg-surface/90 px-2.5 py-1.5 text-[11.5px] backdrop-blur">
            <Box className="h-3.5 w-3.5 text-accent" />
            <span className="v2-mono font-semibold">{tamanho?.map((n) => (Math.round(n * 10) / 10).toLocaleString("en-US")).join(" × ")} mm</span>
          </div>
          <div className="absolute right-3 top-3 flex flex-col gap-1.5">
            <button type="button" className={botao} title="Vista inicial" aria-label="Vista inicial" onClick={() => ctl.current?.resetar()}>
              <RotateCcw className="h-4 w-4" />
            </button>
            <button type="button" className={botao} title="Ver de cima" aria-label="Ver de cima" onClick={() => ctl.current?.deCima()}>
              <ScanLine className="h-4 w-4" />
            </button>
            <button
              type="button"
              className={cn(botao, girando && "text-accent")}
              title={girando ? "Parar de girar" : "Girar sozinho"}
              aria-label={girando ? "Parar de girar" : "Girar sozinho"}
              onClick={() => {
                ctl.current?.girar(!girando);
                setGirando(!girando);
              }}
            >
              {girando ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>
            <button
              type="button"
              className={cn(botao, mesa && "text-accent")}
              title={mesa ? "Esconder a mesa" : "Mostrar a mesa"}
              aria-label={mesa ? "Esconder a mesa" : "Mostrar a mesa"}
              onClick={() => {
                ctl.current?.mesa(!mesa);
                setMesa(!mesa);
              }}
            >
              <Grid3x3 className="h-4 w-4" />
            </button>
          </div>
          {pecas.length > 1 && (
            <div className="absolute bottom-3 left-3 flex flex-wrap gap-1.5">
              {pecas.map((p, i) => (
                <button
                  key={p.url}
                  type="button"
                  onClick={() => {
                    const v = !visiveis[i];
                    ctl.current?.visivel(i, v);
                    setVisiveis((s) => s.map((x, k) => (k === i ? v : x)));
                  }}
                  className={cn("flex items-center gap-1.5 rounded-lg border border-line bg-surface/90 px-2 py-1 text-[11.5px] font-semibold backdrop-blur", !visiveis[i] && "opacity-50")}
                  title={visiveis[i] ? `Esconder ${p.nome}` : `Mostrar ${p.nome}`}
                >
                  <span className="h-3 w-3 rounded-full border border-[rgba(128,128,128,.5)]" style={{ background: p.cor }} />
                  {p.nome}
                  {visiveis[i] ? <Eye className="h-3.5 w-3.5 text-muted" /> : <EyeOff className="h-3.5 w-3.5 text-muted" />}
                </button>
              ))}
            </div>
          )}
          <p className="pointer-events-none absolute bottom-3 right-3 hidden rounded-md bg-surface/80 px-2 py-1 text-[10.5px] text-muted sm:block">Arraste para girar · role para zoom · botão direito para mover</p>
        </>
      )}
    </div>
  );
}
