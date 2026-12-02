import type { Comp, Pt, SimResult, Wire } from './types';
import { JT, keyOf, mapOf, polyDist, segProj, termIndices, termPos, wirePts } from './geometry';

function distAlong(pts: Pt[], target: Pt): number {
  let acc = 0, bestD = 1e9, bestS = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const segL = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const q = segProj(target, a, b);
    const d = Math.hypot(q[0] - target[0], q[1] - target[1]);
    if (d < bestD) {
      bestD = d;
      bestS = acc + Math.hypot(q[0] - a[0], q[1] - a[1]);
    }
    acc += segL;
  }
  return bestS;
}

/**
 * حساب شدة واتجاه التيار (+ يعني من a إلى b) على كل سلك باستخدام حل قانون كيرشوف للتيارات (KCL)
 * على شبكة الأسلاك الفعلية، مع دعم العناصر ثنائية وثلاثية ورباعية الأقطاب.
 */
export function wireFlows(comps: Comp[], wires: Wire[], sim: SimResult): number[] {
  if (!wires.length) return [];
  const m = mapOf(comps);
  const vertIdx: Record<string, number> = {};
  let n = 0;
  const vid = (k: string) => {
    if (vertIdx[k] === undefined) vertIdx[k] = n++;
    return vertIdx[k];
  };

  interface Edge { u: number; v: number; g: number }
  const wirePolys = wires.map((w) => wirePts(m, w));

  // جمع نقاط التفرّع التي تقع على جسم كل سلك دون أن تكون أحد طرفيه
  const taps: { key: string; s: number }[][] = wires.map(() => []);
  const linkEdges: Edge[] = [];
  const terms = comps.flatMap((c) => termIndices(c.t).map((j) => `${c.id}.${j}`));

  wires.forEach((w, i) => {
    (['a', 'b'] as const).forEach((side) => {
      const e = w[side];
      if (!Array.isArray(e)) return;
      const ke = keyOf(e);
      terms.forEach((t) => {
        const q = termPos(m, t);
        if (Math.hypot(q[0] - e[0], q[1] - e[1]) <= JT) {
          linkEdges.push({ u: vid(ke), v: vid(t), g: 1e4 });
        }
      });
      wires.forEach((w2, j) => {
        if (j === i) return;
        const ka = keyOf(w2.a), kb = keyOf(w2.b);
        if (ke === ka || ke === kb) return;
        if (polyDist(e, wirePolys[j]) <= JT) {
          taps[j].push({ key: ke, s: distAlong(wirePolys[j], e) });
        }
      });
    });
  });

  // بناء حواف كل سلك (مقسّمة عند أي تفرّع وسطي إن وُجد)
  const wireSegEdges: Edge[][] = wires.map((w, i) => {
    const pts = wirePolys[i];
    let totalLen = 0;
    for (let k = 0; k < pts.length - 1; k++) {
      totalLen += Math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1]);
    }
    const ka = keyOf(w.a), kb = keyOf(w.b);
    if (!taps[i].length) {
      return [{ u: vid(ka), v: vid(kb), g: 1 / Math.max(10, totalLen) }];
    }
    const sorted = [...taps[i]].sort((x, y) => x.s - y.s);
    const chain: { key: string; s: number }[] = [{ key: ka, s: 0 }];
    sorted.forEach((tp) => {
      if (tp.key !== chain[chain.length - 1].key && tp.key !== kb) {
        chain.push(tp);
      }
    });
    chain.push({ key: kb, s: Math.max(totalLen, sorted[sorted.length - 1]?.s ?? 0) });

    const segs: Edge[] = [];
    for (let k = 0; k < chain.length - 1; k++) {
      const segLen = Math.max(5, chain[k + 1].s - chain[k].s);
      segs.push({ u: vid(chain[k].key), v: vid(chain[k + 1].key), g: 1 / segLen });
    }
    return segs;
  });

  const inj = new Array<number>(n).fill(0);
  comps.forEach((c) => {
    const r = sim.results[c.id];
    if (!r) return;
    const ti = r.termI ?? [-r.i, r.i];
    for (let j = 0; j < ti.length; j++) {
      if (Math.abs(ti[j]) < 1e-7) continue;
      const kj = `${c.id}.${j}`;
      if (vertIdx[kj] !== undefined) inj[vertIdx[kj]] += ti[j];
    }
  });

  if (n === 0) return wires.map(() => 0);

  const A = Array.from({ length: n }, (_, i) => {
    const row = new Array<number>(n + 1).fill(0);
    row[i] = 1e-12;
    row[n] = inj[i];
    return row;
  });

  const addEdge = ({ u, v, g }: Edge) => {
    if (u === v) return;
    A[u][u] += g;
    A[v][v] += g;
    A[u][v] -= g;
    A[v][u] -= g;
  };
  wireSegEdges.forEach((segs) => segs.forEach(addEdge));
  linkEdges.forEach(addEdge);

  for (let i = 0; i < n; i++) {
    let p = i;
    for (let j = i + 1; j < n; j++) if (Math.abs(A[j][i]) > Math.abs(A[p][i])) p = j;
    [A[i], A[p]] = [A[p], A[i]];
    if (Math.abs(A[i][i]) < 1e-18) continue;
    for (let j = i + 1; j < n; j++) {
      const f = A[j][i] / A[i][i];
      for (let l = i; l <= n; l++) A[j][l] -= f * A[i][l];
    }
  }

  const phi = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    if (Math.abs(A[i][i]) < 1e-18) continue;
    let s = A[i][n];
    for (let j = i + 1; j < n; j++) s -= A[i][j] * phi[j];
    phi[i] = s / A[i][i];
  }

  return wireSegEdges.map((segs) => {
    let best = 0;
    for (let k = 0; k < segs.length; k++) {
      const f = (phi[segs[k].u] - phi[segs[k].v]) * segs[k].g;
      if (Math.abs(f) > Math.abs(best)) best = f;
    }
    return Math.abs(best) < 1e-5 ? 0 : best;
  });
}
