/** Tiny signed-distance toolkit: soft vinyl shapes are blended as SDFs, then meshed once with surface nets. */
import { BufferAttribute, BufferGeometry, Color, MeshStandardMaterial } from 'three';

export type Sdf = (x: number, y: number, z: number) => number;
export type Paint = (x: number, y: number, z: number, out: Color) => void;

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** Smooth union. */
export const smin = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
/** Smooth intersection / subtraction helper. */
export const smax = (a: number, b: number, k: number) => -smin(-a, -b, k);

export function ell(x: number, y: number, z: number, cx: number, cy: number, cz: number, rx: number, ry: number, rz: number): number {
  const px = (x - cx) / rx, py = (y - cy) / ry, pz = (z - cz) / rz;
  const k0 = Math.sqrt(px * px + py * py + pz * pz);
  const qx = px / rx, qy = py / ry, qz = pz / rz;
  const k1 = Math.sqrt(qx * qx + qy * qy + qz * qz);
  return k1 < 1e-6 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
}

/** Capsule from a to b whose radius runs from ra to rb. */
export function cap(x: number, y: number, z: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, ra: number, rb: number): number {
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const t = clamp(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz), 0, 1);
  return Math.hypot(x - ax - dx * t, y - ay - dy * t, z - az - dz * t) - (ra + (rb - ra) * t);
}

export function box(x: number, y: number, z: number, hx: number, hy: number, hz: number, r: number): number {
  const qx = Math.abs(x) - hx + r, qy = Math.abs(y) - hy + r, qz = Math.abs(z) - hz + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r;
}

export function gradient(f: Sdf, x: number, y: number, z: number, out: number[], e = 0.0012): number {
  const gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e);
  const l = Math.hypot(gx, gy, gz) || 1;
  out[0] = gx / l; out[1] = gy / l; out[2] = gz / l;
  return l / (2 * e);
}

/** March from (x,y,z) along (dx,dy,dz) until the surface; returns the travelled distance. */
export function march(f: Sdf, x: number, y: number, z: number, dx: number, dy: number, dz: number, max = 1): number {
  let t = 0;
  for (let i = 0; i < 90 && t < max; i++) {
    const d = f(x + dx * t, y + dy * t, z + dz * t);
    if (d < 0.0004) break;
    t += d * 0.8;
  }
  return t;
}

type V3 = [number, number, number];

/** Global coarseness: normals come from the field itself, so shading stays smooth on a light mesh. */
const COARSE = 1.44;

export function mesh(f: Sdf, min: V3, max: V3, size: number, paint?: Paint): BufferGeometry {
  const cell = size * COARSE;
  const nx = Math.ceil((max[0] - min[0]) / cell) + 1, ny = Math.ceil((max[1] - min[1]) / cell) + 1, nz = Math.ceil((max[2] - min[2]) / cell) + 1;
  const val = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1);
  const at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    val[at(i, j, k)] = f(min[0] + i * cell, min[1] + j * cell, min[2] + k * cell);
  }
  const pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = [], g = [0, 0, 0], c = new Color();
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let inside = 0, n = 0, sx = 0, sy = 0, sz = 0;
    for (let b = 0; b < 8; b++) if (val[at(i + (b & 1), j + ((b >> 1) & 1), k + (b >> 2))] < 0) inside++;
    if (inside === 0 || inside === 8) continue;
    for (let b = 0; b < 8; b++) for (let a = 0; a < 3; a++) {
      if (b & (1 << a)) continue;
      const b2 = b | (1 << a);
      const v0 = val[at(i + (b & 1), j + ((b >> 1) & 1), k + (b >> 2))], v1 = val[at(i + (b2 & 1), j + ((b2 >> 1) & 1), k + (b2 >> 2))];
      if (v0 < 0 === v1 < 0) continue;
      const t = v0 / (v0 - v1);
      sx += (b & 1) + (a === 0 ? t : 0); sy += ((b >> 1) & 1) + (a === 1 ? t : 0); sz += (b >> 2) + (a === 2 ? t : 0); n++;
    }
    let x = min[0] + (i + sx / n) * cell, y = min[1] + (j + sy / n) * cell, z = min[2] + (k + sz / n) * cell;
    for (let s = 0; s < 2; s++) {
      const m = gradient(f, x, y, z, g), d = clamp(f(x, y, z) / Math.max(m, 0.3), -cell * 0.5, cell * 0.5);
      x -= g[0] * d; y -= g[1] * d; z -= g[2] * d;
    }
    gradient(f, x, y, z, g, cell * 0.35);
    id[at(i, j, k)] = pos.length / 3;
    pos.push(x, y, z); nor.push(g[0], g[1], g[2]);
    if (paint) { c.setRGB(1, 1, 1); paint(x, y, z, c); col.push(c.r, c.g, c.b); }
  }
  const quad = (a: number, b: number, c2: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c2 < 0 || d < 0) return;
    if (flip) idx.push(a, c2, b, a, d, c2); else idx.push(a, b, c2, a, c2, d);
  };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const v = val[at(i, j, k)] < 0;
    if (v !== val[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !v);
    if (v !== val[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !v);
    if (v !== val[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !v);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  if (paint) geo.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  geo.setIndex(idx);
  return geo;
}

/** Mirror across x = 0, keeping the faces outward. */
export function mirrorX(src: BufferGeometry): BufferGeometry {
  const g = src.clone(), p = g.getAttribute('position'), n = g.getAttribute('normal'), ix = g.getIndex()!;
  for (let i = 0; i < p.count; i++) { p.setX(i, -p.getX(i)); n.setX(i, -n.getX(i)); }
  for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i + 1); ix.setX(i + 1, ix.getX(i + 2)); ix.setX(i + 2, a); }
  return g;
}

/** Gown cotton: crisp round dots worked out per pixel around the limb or trunk, so they never smear on a coarse mesh. around = dots' waves per turn. */
export function dotted(around: number): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.86 }); m.customProgramCacheKey = () => `dots${around}`;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <color_fragment>', `#include <color_fragment>
      { float d = sin(atan(vRest.x, vRest.z) * ${around.toFixed(1)}) * sin(vRest.y * 95.0), w = 0.12; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.9, 0.84), 0.62 * smoothstep(0.66 - w, 0.66 + w, d)); }`);
  };
  return m;
}
