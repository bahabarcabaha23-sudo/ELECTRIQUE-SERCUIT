import type { Comp, SimResult, Wire } from './types';
import { keyOf, mapOf, termPos } from './geometry';
/** شدة واتجاه (+ من a إلى b) حركة الشحنات على كل سلك */
export function wireFlows(comps: Comp[], wires: Wire[], sim: SimResult): number[] {
  const m = mapOf(comps);
  const lead = (k: string) => { const [id, j] = k.split('.'), r = sim.results[id]; return r ? (j === '1' ? r.i : -r.i) : 0; };
  return wires.map((w) => {
    const r = sim.rootOf(keyOf(w.a)), pa = termPos(m, w.a), pb = termPos(m, w.b), mid = [(pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2];
    let tot = 0, src: [number, number] | null = null, dm = 1e9;
    comps.forEach((c) => [0, 1].forEach((j) => {
      const k = `${c.id}.${j}`;
      if (sim.rootOf(k) !== r) return;
      const l = lead(k);
      if (l > 1e-4) { tot += l; const q = termPos(m, k), d = Math.hypot(q[0] - mid[0], q[1] - mid[1]); if (d < dm) { dm = d; src = q; } }
    }));
    if (!src) return 0;
    const s = src as [number, number];
    return Math.hypot(pb[0] - s[0], pb[1] - s[1]) >= Math.hypot(pa[0] - s[0], pa[1] - s[1]) ? tot : -tot;
  });
}
