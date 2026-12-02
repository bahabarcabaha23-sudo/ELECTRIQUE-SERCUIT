import type { Comp, End, Pt, Wire } from './types';
export const JT = 6;
export type CompMap = Map<string, Comp>;
export const mapOf = (cs: Comp[]): CompMap => new Map(cs.map((c) => [c.id, c] as [string, Comp]));
export const keyOf = (e: End): string => (Array.isArray(e) ? `p:${Math.round(e[0])},${Math.round(e[1])}` : e);
export const snapX = (v: number) => Math.max(50, Math.min(1050, Math.round(v / 25) * 25));
export const snapY = (v: number) => Math.max(50, Math.min(610, Math.round(v / 25) * 25));

const rot = (x: number, y: number, r: number): Pt => {
  const a = (((r % 360) + 360) % 360) * Math.PI / 180, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a));
  return [x * c - y * s, x * s + y * c];
};
export function termPos(m: CompMap, k: End): Pt {
  if (Array.isArray(k)) return k;
  const [id, j] = k.split('.'), c = m.get(id);
  if (!c) return [0, 0];
  const l = rot(j === '1' ? 50 : -50, 0, c.r);
  return [c.x + l[0], c.y + l[1]];
}
function termDir(m: CompMap, k: End): Pt | null {
  if (Array.isArray(k)) return null;
  const [id, j] = k.split('.'), c = m.get(id);
  return c ? rot(j === '1' ? 1 : -1, 0, c.r) : null;
}
/** مسار السلك (خطوط أفقية/عمودية) */
export function wirePts(m: CompMap, w: Wire): Pt[] {
  const p = termPos(m, w.a), q = termPos(m, w.b);
  if (p[0] === q[0] || p[1] === q[1]) return [p, q];
  if (w.corner === 'hv') return [p, [q[0], p[1]], q];
  if (w.corner === 'vh') return [p, [p[0], q[1]], q];
  const da = termDir(m, w.a), db = termDir(m, w.b);
  if (da && db) {
    if (da[0] !== 0 && db[1] !== 0) return [p, [q[0], p[1]], q];
    if (da[1] !== 0 && db[0] !== 0) return [p, [p[0], q[1]], q];
    if (da[1] !== 0 && db[1] !== 0) { const my = (p[1] + q[1]) / 2; return [p, [p[0], my], [q[0], my], q]; }
  } else if (da && da[1] !== 0) return [p, [p[0], q[1]], q];
  const mx = (p[0] + q[0]) / 2;
  return [p, [mx, p[1]], [mx, q[1]], q];
}
export function segProj(p: Pt, a: Pt, b: Pt): Pt {
  const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0;
  return [a[0] + t * dx, a[1] + t * dy];
}
export function polyDist(p: Pt, pts: Pt[]): number {
  let d = 1e9;
  for (let i = 0; i < pts.length - 1; i++) { const q = segProj(p, pts[i], pts[i + 1]); d = Math.min(d, Math.hypot(q[0] - p[0], q[1] - p[1])); }
  return d;
}
/** التصاق سلك بسلك/قطب/جسم سلك: يعيد أزواج العقد المتصلة وحالة كل طرف حر */
export function geomLinks(comps: Comp[], wires: Wire[], m: CompMap) {
  const pairs: [string, string][] = [], joined: Record<string, boolean> = {};
  const terms = comps.flatMap((c) => [`${c.id}.0`, `${c.id}.1`]);
  const pts = wires.map((w) => wirePts(m, w));
  wires.forEach((w, i) => (['a', 'b'] as const).forEach((side) => {
    const e = w[side];
    if (!Array.isArray(e)) return;
    const k = keyOf(e); let ok = false;
    terms.forEach((t) => { const q = termPos(m, t); if (Math.hypot(q[0] - e[0], q[1] - e[1]) <= JT) { pairs.push([k, t]); ok = true; } });
    wires.forEach((w2, j) => { if (j !== i && polyDist(e, pts[j]) <= JT) { pairs.push([k, keyOf(w2.a)]); ok = true; } });
    joined[`${i}:${side}`] = ok;
  }));
  return { pairs, joined };
}
export function nearestTerminal(comps: Comp[], m: CompMap, p: Pt, max = 28): string | null {
  let best: string | null = null, dm = max;
  comps.forEach((c) => [0, 1].forEach((j) => {
    const k = `${c.id}.${j}`, q = termPos(m, k), d = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (d < dm) { dm = d; best = k; }
  }));
  return best;
}
/** أقرب هدف التصاق: قطب ← طرف سلك حر ← جسم سلك */
export function snapTarget(comps: Comp[], wires: Wire[], m: CompMap, p: Pt, max: number, ex = -1): End | null {
  const t = nearestTerminal(comps, m, p, max);
  if (t) return t;
  let best: Pt | null = null, dm = max;
  wires.forEach((w, j) => { if (j !== ex) (['a', 'b'] as const).forEach((s) => {
    const q = w[s]; if (Array.isArray(q)) { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < dm) { dm = d; best = [q[0], q[1]]; } }
  }); });
  if (best) return best;
  dm = Math.min(max, 16);
  wires.forEach((w, j) => {
    if (j === ex) return;
    const pts = wirePts(m, w);
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1]; let q = segProj(p, a, b);
      const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (d >= dm) continue;
      dm = d;
      if (a[1] === b[1]) q = [Math.max(Math.min(a[0], b[0]), Math.min(Math.max(a[0], b[0]), Math.round(q[0] / 25) * 25)), a[1]];
      else if (a[0] === b[0]) q = [a[0], Math.max(Math.min(a[1], b[1]), Math.min(Math.max(a[1], b[1]), Math.round(q[1] / 25) * 25))];
      best = [Math.round(q[0] * 2) / 2, Math.round(q[1] * 2) / 2];
    }
  });
  return best;
}
export function bbox(comps: Comp[], wires: Wire[], m: CompMap) {
  let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9, any = false;
  const add = (x: number, y: number) => { any = true; x1 = Math.min(x1, x); y1 = Math.min(y1, y); x2 = Math.max(x2, x); y2 = Math.max(y2, y); };
  comps.forEach((c) => { add(c.x - 58, c.y - 42); add(c.x + 58, c.y + 42); });
  wires.forEach((w) => wirePts(m, w).forEach((q) => add(q[0], q[1])));
  return any ? { x1: x1 - 16, y1: y1 - 16, x2: x2 + 16, y2: y2 + 16 } : null;
}
