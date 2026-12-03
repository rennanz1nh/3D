"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Pause, Play, RotateCcw } from "lucide-react";
import type { Material, Mesh, Object3D } from "three";

type Estado = "carregando" | "pronto" | "erro";

/** CSS colour name/hex → usable colour for the model, or the brand yellow. */
function corDoModelo(nome?: string) {
  if (nome && typeof CSS !== "undefined" && CSS.supports("color", nome.trim().toLowerCase().replace(/\s+/g, ""))) return nome.trim().toLowerCase().replace(/\s+/g, "");
  return "#ffc400";
}

/** Interactive preview of model_url (.stl / .3mf / .glb / .gltf). three.js is only downloaded when
    this component mounts, and it is only mounted when the shopper opens the 3D tab. */
export function Visualizador3DLoja({ url, cor, nome }: { url: string; cor?: string; nome: string }) {
  const caixa = useRef<HTMLDivElement>(null);
  const [estado, setEstado] = useState<Estado>("carregando");
  const [girando, setGirando] = useState(true);
  const ctl = useRef<{ girar: (v: boolean) => void; centralizar: () => void; cor: (c: string) => void } | null>(null);

  useEffect(() => {
    let vivo = true;
    let limpar = () => {};
    (async () => {
      try {
        const THREE = await import("three");
        const { OrbitControls } = await import("three/examples/jsm/controls/OrbitControls.js");
        const el = caixa.current;
        if (!el || !vivo) return;

        const cena = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(35, el.clientWidth / el.clientHeight, 0.1, 100000);
        const render = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        render.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        render.setSize(el.clientWidth, el.clientHeight);
        render.outputColorSpace = THREE.SRGBColorSpace;
        el.appendChild(render.domElement);

        cena.add(new THREE.HemisphereLight(0xffffff, 0x222222, 1.6));
        const luz = new THREE.DirectionalLight(0xffffff, 2.2);
        luz.position.set(1, 2, 1.5);
        cena.add(luz);
        const contra = new THREE.DirectionalLight(0xffc400, 0.8);
        contra.position.set(-2, 1, -1.5);
        cena.add(contra);

        const material = new THREE.MeshStandardMaterial({ color: corDoModelo(cor), roughness: 0.55, metalness: 0.05 });
        const ext = new URL(url, window.location.href).pathname.split(".").pop()?.toLowerCase();
        let objeto: Object3D;
        if (ext === "stl") {
          const { STLLoader } = await import("three/examples/jsm/loaders/STLLoader.js");
          const geo = await new STLLoader().loadAsync(url);
          geo.computeVertexNormals();
          objeto = new THREE.Mesh(geo, material);
          objeto.rotation.x = -Math.PI / 2; // printers are Z-up, three.js is Y-up
        } else if (ext === "3mf") {
          const { ThreeMFLoader } = await import("three/examples/jsm/loaders/3MFLoader.js");
          objeto = await new ThreeMFLoader().loadAsync(url);
          objeto.rotation.x = -Math.PI / 2;
        } else {
          const { GLTFLoader } = await import("three/examples/jsm/loaders/GLTFLoader.js");
          objeto = (await new GLTFLoader().loadAsync(url)).scene;
        }
        if (!vivo) return;

        // Center on the origin, sitting on the "bed".
        const grupo = new THREE.Group();
        grupo.add(objeto);
        grupo.updateMatrixWorld(true);
        const caixaObj = new THREE.Box3().setFromObject(grupo);
        const centro = caixaObj.getCenter(new THREE.Vector3());
        const tam = caixaObj.getSize(new THREE.Vector3());
        objeto.position.sub(new THREE.Vector3(centro.x, caixaObj.min.y, centro.z));
        cena.add(grupo);
        const raio = Math.max(tam.x, tam.y, tam.z) || 1;

        const mesa = new THREE.GridHelper(raio * 2.4, 24, 0xffc400, 0x333333);
        (mesa.material as Material).transparent = true;
        (mesa.material as Material).opacity = 0.35;
        cena.add(mesa);

        const controles = new OrbitControls(camera, render.domElement);
        controles.enableDamping = true;
        controles.autoRotate = true;
        controles.autoRotateSpeed = 1.6;
        const centralizar = () => {
          camera.position.set(raio * 1.5, raio * 1.1, raio * 1.9);
          controles.target.set(0, tam.y / 2, 0);
          camera.near = raio / 100;
          camera.far = raio * 100;
          camera.updateProjectionMatrix();
          controles.update();
        };
        centralizar();
        ctl.current = {
          girar: (v) => (controles.autoRotate = v),
          centralizar,
          cor: (c) => material.color.set(corDoModelo(c)),
        };

        let quadro = 0;
        const animar = () => {
          quadro = requestAnimationFrame(animar);
          controles.update();
          render.render(cena, camera);
        };
        animar();
        const obs = new ResizeObserver(() => {
          if (!el.clientWidth) return;
          camera.aspect = el.clientWidth / el.clientHeight;
          camera.updateProjectionMatrix();
          render.setSize(el.clientWidth, el.clientHeight);
        });
        obs.observe(el);
        setEstado("pronto");

        limpar = () => {
          cancelAnimationFrame(quadro);
          obs.disconnect();
          controles.dispose();
          cena.traverse((o) => {
            const m = o as Mesh;
            m.geometry?.dispose?.();
          });
          material.dispose();
          render.dispose();
          render.domElement.remove();
        };
      } catch {
        if (vivo) setEstado("erro");
      }
    })();
    return () => {
      vivo = false;
      limpar();
      ctl.current = null;
    };
    // Rebuild only for another model; colour changes go through ctl.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);

  useEffect(() => {
    ctl.current?.cor(cor ?? "");
  }, [cor]);

  return (
    <div className="grade-mesa relative h-full w-full overflow-hidden rounded-3xl bg-loja-card">
      <div ref={caixa} className="absolute inset-0 touch-none" role="img" aria-label={`Interactive 3D preview of ${nome}`} />
      {estado === "carregando" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-loja-muted">
          <Loader2 className="animate-spin text-loja-yellow" size={30} />
          <p className="text-xs font-bold uppercase tracking-widest">Loading 3D model…</p>
        </div>
      )}
      {estado === "erro" && (
        <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-loja-muted">The 3D preview could not load on this device. The photos show the real print.</div>
      )}
      {estado === "pronto" && (
        <>
          <p className="pointer-events-none absolute top-3 left-3 rounded-full bg-black/60 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-loja-ink">Drag to rotate · pinch to zoom</p>
          <div className="absolute right-3 bottom-3 flex gap-2">
            <button
              type="button"
              onClick={() => {
                ctl.current?.girar(!girando);
                setGirando(!girando);
              }}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-black/70 text-loja-ink hover:bg-loja-yellow hover:text-loja-black"
              aria-label={girando ? "Stop rotation" : "Rotate"}
            >
              {girando ? <Pause size={16} /> : <Play size={16} />}
            </button>
            <button type="button" onClick={() => ctl.current?.centralizar()} className="flex h-10 w-10 items-center justify-center rounded-full bg-black/70 text-loja-ink hover:bg-loja-yellow hover:text-loja-black" aria-label="Reset view">
              <RotateCcw size={16} />
            </button>
          </div>
        </>
      )}
    </div>
  );
}
