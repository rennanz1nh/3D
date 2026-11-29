/* Shared three.js pieces for the product viewer and the editor: the Bambu Lab P2S build
   plate at real size and dimension rulers (mm) around a part. Units are millimetres, Z up. */

import type * as THREE_NS from "three";
import type { CSS2DObject as CSS2DObjectT } from "three/addons/renderers/CSS2DRenderer.js";
import { MESA_P2S } from "@/lib/analise-malha";

type Three = typeof THREE_NS;
type CSS2DCtor = typeof CSS2DObjectT;

const PX_POR_MM = 4;

/** Textured PEI look (bronze speckle), 10 mm grid and the plate label at the front edge (−Y). */
function texturaPEI(THREE: Three) {
  const lado = MESA_P2S.x * PX_POR_MM;
  const c = document.createElement("canvas");
  c.width = c.height = lado;
  const g = c.getContext("2d")!;
  const grad = g.createLinearGradient(0, 0, lado, lado);
  grad.addColorStop(0, "#9a8150");
  grad.addColorStop(1, "#7d6640");
  g.fillStyle = grad;
  g.fillRect(0, 0, lado, lado);
  // speckle of the textured PEI coating
  for (let i = 0; i < 26000; i++) {
    const claro = Math.random() > 0.5;
    g.fillStyle = claro ? "rgba(255,240,200,0.10)" : "rgba(40,28,10,0.12)";
    g.fillRect(Math.random() * lado, Math.random() * lado, 1.4, 1.4);
  }
  // 10 mm grid (every 50 mm a bit stronger)
  for (let mm = 0; mm <= MESA_P2S.x; mm += 10) {
    const p = mm * PX_POR_MM;
    g.strokeStyle = mm % 50 === 0 ? "rgba(255,245,215,0.28)" : "rgba(255,245,215,0.12)";
    g.lineWidth = mm % 50 === 0 ? 2 : 1;
    g.beginPath();
    g.moveTo(p, 0);
    g.lineTo(p, lado);
    g.moveTo(0, p);
    g.lineTo(lado, p);
    g.stroke();
  }
  g.strokeStyle = "rgba(20,14,4,0.55)";
  g.lineWidth = 6;
  g.strokeRect(3, 3, lado - 6, lado - 6);
  g.fillStyle = "rgba(255,245,220,0.75)";
  g.font = `600 ${7 * PX_POR_MM}px Arial`;
  g.textAlign = "center";
  g.fillText("Bambu Lab P2S · Textured PEI · 256 × 256 mm", lado / 2, lado - 6 * PX_POR_MM);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** The P2S plate centred on the origin, top surface at Z = 0. */
export function criarMesaP2S(THREE: Three) {
  const grupo = new THREE.Group();
  const espessura = 1.5;
  const topo = new THREE.MeshStandardMaterial({ map: texturaPEI(THREE), roughness: 0.85, metalness: 0.15 });
  const lado = new THREE.MeshStandardMaterial({ color: 0x2b2b2b, roughness: 0.6 });
  // BoxGeometry face order: +x, −x, +y, −y, +z, −z
  const placa = new THREE.Mesh(new THREE.BoxGeometry(MESA_P2S.x, MESA_P2S.y, espessura), [lado, lado, lado, lado, topo, lado]);
  placa.position.z = -espessura / 2;
  grupo.add(placa);
  // Heated bed frame under the plate, a little larger, so the plate reads as a separate sheet
  const base = new THREE.Mesh(new THREE.BoxGeometry(MESA_P2S.x + 14, MESA_P2S.y + 14, 6), new THREE.MeshStandardMaterial({ color: 0x1b1b1b, roughness: 0.8 }));
  base.position.z = -espessura - 3;
  grupo.add(base);
  return grupo;
}

const fmt = (n: number) => (Math.round(n * 10) / 10).toLocaleString("en-US");

function etiqueta(CSS2DObject: CSS2DCtor, texto: string) {
  const el = document.createElement("div");
  el.textContent = texto;
  el.style.cssText =
    "padding:2px 7px;border-radius:6px;background:#FFC400;color:#141414;font:700 11px ui-monospace,Menlo,Consolas,monospace;white-space:nowrap;box-shadow:0 1px 3px rgba(0,0,0,.35);pointer-events:none";
  return new CSS2DObject(el);
}

/** Dimension lines for a world-space box: width (X) in front, depth (Y) on the right, height (Z) at the front-right corner. */
export function criarRegua(THREE: Three, CSS2DObject: CSS2DCtor, caixa: THREE_NS.Box3) {
  const grupo = new THREE.Group();
  const { min, max } = caixa;
  const tam = new THREE.Vector3().subVectors(max, min);
  const off = Math.max(4, Math.max(tam.x, tam.y, tam.z) * 0.08);
  const tick = off * 0.45;
  const z0 = 0.05;
  const pts: number[] = [];
  const seg = (a: [number, number, number], b: [number, number, number]) => pts.push(...a, ...b);

  // X — along the front edge
  const yX = min.y - off;
  seg([min.x, yX, z0], [max.x, yX, z0]);
  seg([min.x, yX - tick, z0], [min.x, yX + tick, z0]);
  seg([max.x, yX - tick, z0], [max.x, yX + tick, z0]);
  seg([min.x, min.y, z0], [min.x, yX, z0]);
  seg([max.x, min.y, z0], [max.x, yX, z0]);
  // Y — along the right edge
  const xY = max.x + off;
  seg([xY, min.y, z0], [xY, max.y, z0]);
  seg([xY - tick, min.y, z0], [xY + tick, min.y, z0]);
  seg([xY - tick, max.y, z0], [xY + tick, max.y, z0]);
  seg([max.x, min.y, z0], [xY, min.y, z0]);
  seg([max.x, max.y, z0], [xY, max.y, z0]);
  // Z — vertical at the front-right corner
  const cz: [number, number] = [max.x + off, min.y - off];
  seg([cz[0], cz[1], min.z], [cz[0], cz[1], max.z]);
  seg([cz[0] - tick, cz[1], max.z], [cz[0] + tick, cz[1], max.z]);
  seg([max.x, min.y, max.z], [cz[0], cz[1], max.z]);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  const linhas = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xffc400, depthTest: false, transparent: true, opacity: 0.95 }));
  linhas.renderOrder = 10;
  grupo.add(linhas);

  const lx = etiqueta(CSS2DObject, `${fmt(tam.x)} mm`);
  lx.position.set((min.x + max.x) / 2, yX - tick * 1.6, z0);
  const ly = etiqueta(CSS2DObject, `${fmt(tam.y)} mm`);
  ly.position.set(xY + tick * 1.6, (min.y + max.y) / 2, z0);
  const lz = etiqueta(CSS2DObject, `${fmt(tam.z)} mm`);
  lz.position.set(cz[0] + tick * 1.4, cz[1], (min.z + max.z) / 2);
  grupo.add(lx, ly, lz);

  grupo.userData.descartar = () => {
    geo.dispose();
    (linhas.material as THREE_NS.Material).dispose();
    [lx, ly, lz].forEach((l) => l.element.remove());
  };
  return grupo;
}

export function descartarRegua(r: THREE_NS.Object3D | null) {
  if (r) (r.userData.descartar as (() => void) | undefined)?.();
}
