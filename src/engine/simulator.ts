import type { Comp, CompResult, SimResult, Wire } from './types';
import { geomLinks, keyOf, mapOf, termIndices } from './geometry';

export const conductance = (c: Comp): number => {
  switch (c.t) {
    case 'battery': return 100;
    case 'lamp': { const v = c.V ?? 6; return 3 / (v * v); }
    case 'motor': { const v = c.V ?? 6; return 3 / (v * v); }
    case 'bell': { const v = c.V ?? 6; return 2.4 / (v * v); }
    case 'buzzer': { const v = c.V ?? 6; return 1.2 / (v * v); }
    case 'inductor': return 1 / Math.max(1, c.R ?? 22);
    case 'relay': { const v = c.V ?? 6; return 1 / Math.max(20, (v * v) / 0.6); }
    case 'switch': return c.on ? 1e3 : 1e-9;
    case 'resistor': return 1 / (c.R ?? 100);
    case 'ammeter': return 1e3;
    default: return 1e-7;
  }
};

function solveLinear(A: number[][], n: number): number[] {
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
  const v = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    if (Math.abs(A[i][i]) < 1e-18) continue;
    let s = A[i][n];
    for (let j = i + 1; j < n; j++) s -= A[i][j] * v[j];
    v[i] = s / A[i][i];
  }
  return v;
}

/** محاكاة تحليل العقد (Nodal analysis) مع دعم العناصر غير الخطية ومتعددة الأقطاب */
export function simulate(comps: Comp[], wires: Wire[]): SimResult {
  const m = mapOf(comps), parent: Record<string, string> = {};
  const root = (k: string): string => { if (parent[k] === undefined) parent[k] = k; return parent[k] === k ? k : (parent[k] = root(parent[k])); };
  const uni = (a: string, b: string) => { const ra = root(a), rb = root(b); if (ra !== rb) parent[ra] = rb; };
  wires.forEach((w) => uni(keyOf(w.a), keyOf(w.b)));
  const gl = geomLinks(comps, wires, m);
  gl.pairs.forEach(([a, b]) => uni(a, b));
  const out: SimResult = {
    status: 'empty', mainI: 0, results: {}, joined: gl.joined, rootOf: root,
    openSwitch: false, hasVoltmeter: false, shortAmmeter: false,
    overvolt: [], reversed: [], loose: [],
    dangling: Object.values(gl.joined).filter((v) => !v).length,
  };
  if (!comps.length) return out;

  const idx: Record<string, number> = {}; let n = 0;
  const node = (k: string) => { const r = root(k); if (idx[r] === undefined) idx[r] = n++; return idx[r]; };
  const termNodes: Record<string, number[]> = {};
  comps.forEach((c) => {
    termNodes[c.id] = termIndices(c.t).map((j) => node(`${c.id}.${j}`));
  });

  // حالات العناصر غير الخطية (ثنائي، ترانزستور، مرحل)
  const diodeOn: Record<string, boolean> = {};
  const relayClosed: Record<string, boolean> = {};
  const transState: Record<string, { beOn: boolean; gCe: number }> = {};
  let hasNonlinear = false;
  comps.forEach((c) => {
    if (c.t === 'diode') { diodeOn[c.id] = false; hasNonlinear = true; }
    else if (c.t === 'relay') { relayClosed[c.id] = false; hasNonlinear = true; }
    else if (c.t === 'transistor') { transState[c.id] = { beOn: false, gCe: 1e-8 }; hasNonlinear = true; }
  });

  const maxIter = hasNonlinear ? 30 : 1;
  let v = new Array<number>(n).fill(0);

  for (let iter = 0; iter < maxIter; iter++) {
    const A = Array.from({ length: n }, (_, i) => {
      const r = new Array<number>(n + 1).fill(0);
      r[i] = 1e-11;
      return r;
    });

    const stamp = (a: number, b: number, g: number) => {
      if (a === b) return;
      A[a][a] += g;
      A[b][b] += g;
      A[a][b] -= g;
      A[b][a] -= g;
    };

    comps.forEach((c) => {
      const nodes = termNodes[c.id];
      const a = nodes[0], b = nodes[1];
      if (c.t === 'diode') {
        if (diodeOn[c.id]) {
          const g = 5; // Ron = 0.2 Ω
          const vf = 0.7;
          stamp(a, b, g);
          if (a !== b) {
            A[a][n] += g * vf;
            A[b][n] -= g * vf;
          }
        } else {
          stamp(a, b, 1e-8);
        }
        return;
      }

      if (c.t === 'transistor') {
        const nB = nodes[0], nC = nodes[1], nE = nodes[2];
        const ts = transState[c.id];
        if (ts.beOn) {
          const gBe = 0.01; // Rbe = 100 Ω
          const vBe = 0.7;
          stamp(nB, nE, gBe);
          if (nB !== nE) {
            A[nB][n] += gBe * vBe;
            A[nE][n] -= gBe * vBe;
          }
        } else {
          stamp(nB, nE, 1e-8);
        }
        stamp(nC, nE, ts.gCe);
        return;
      }

      if (c.t === 'relay') {
        const gCoil = conductance(c);
        stamp(a, b, gCoil);
        const nSwA = nodes[2], nSwB = nodes[3];
        const gSw = relayClosed[c.id] ? 1e3 : 1e-9;
        stamp(nSwA, nSwB, gSw);
        return;
      }

      const g = conductance(c);
      stamp(a, b, g);
      if (c.t === 'battery' && a !== b) {
        A[b][n] += g * (c.V ?? 4.5);
        A[a][n] -= g * (c.V ?? 4.5);
      }
    });

    const nextV = solveLinear(A, n);
    let stateChanged = false;
    let maxDiff = 0;
    for (let i = 0; i < n; i++) maxDiff = Math.max(maxDiff, Math.abs(nextV[i] - v[i]));
    v = nextV;

    if (!hasNonlinear) break;

    comps.forEach((c) => {
      const nodes = termNodes[c.id];
      if (c.t === 'diode') {
        const dv = v[nodes[0]] - v[nodes[1]];
        const wasOn = diodeOn[c.id];
        const i = wasOn ? 5 * (dv - 0.7) : 1e-8 * dv;
        const nextOn = wasOn ? (dv >= 0.68 && i >= -1e-4) : dv >= 0.7;
        if (nextOn !== wasOn) { diodeOn[c.id] = nextOn; stateChanged = true; }
      } else if (c.t === 'relay') {
        const dvCoil = v[nodes[0]] - v[nodes[1]];
        const vNom = c.V ?? 6;
        const nextClosed = Math.abs(dvCoil) >= 0.55 * vNom;
        if (nextClosed !== relayClosed[c.id]) { relayClosed[c.id] = nextClosed; stateChanged = true; }
      } else if (c.t === 'transistor') {
        const ts = transState[c.id];
        const dvBe = v[nodes[0]] - v[nodes[2]];
        const dvCe = v[nodes[1]] - v[nodes[2]];
        const iB = ts.beOn ? 0.01 * (dvBe - 0.7) : 1e-8 * dvBe;
        const nextBeOn = ts.beOn ? (dvBe >= 0.68 && iB >= -1e-6) : dvBe >= 0.7;
        if (nextBeOn !== ts.beOn) { ts.beOn = nextBeOn; stateChanged = true; }

        let targetGce = 1e-8;
        if (nextBeOn && iB > 2e-5 && dvCe > 0.02) {
          const iMax = 100 * iB;
          targetGce = Math.min(2, Math.max(1e-8, iMax / Math.max(0.05, dvCe)));
        }
        const nextGce = !nextBeOn ? 1e-8 : 0.5 * ts.gCe + 0.5 * targetGce;
        if (Math.abs(nextGce - ts.gCe) > 1e-4 * Math.max(1, ts.gCe)) {
          ts.gCe = nextGce;
          stateChanged = true;
        } else {
          ts.gCe = nextGce;
        }
      }
    });

    if (!stateChanged && maxDiff < 1e-4) break;
  }

  comps.forEach((c) => {
    const nodes = termNodes[c.id];
    if (c.t === 'diode') {
      const dv = v[nodes[0]] - v[nodes[1]];
      const on = diodeOn[c.id];
      const i = on ? 5 * (dv - 0.7) : 1e-8 * dv;
      const active = on && i > 1e-4;
      const o = active ? Math.min(1, Math.max(0.35, i / 0.4)) : 0;
      out.results[c.id] = { i, dv, o, active, termI: [-i, i] };
      return;
    }

    if (c.t === 'transistor') {
      const ts = transState[c.id];
      const dvBe = v[nodes[0]] - v[nodes[2]];
      const dvCe = v[nodes[1]] - v[nodes[2]];
      const iB = ts.beOn ? 0.01 * (dvBe - 0.7) : 1e-8 * dvBe;
      const iC = ts.gCe * dvCe;
      const iE = iB + iC;
      const active = ts.beOn && iB > 2e-5 && (iC > 1e-4 || dvBe >= 0.7);
      const o = active ? Math.min(1, Math.max(0.3, Math.abs(iC) / 0.35)) : 0;
      out.results[c.id] = {
        i: iC,
        dv: dvCe,
        o,
        active,
        i2: iB,
        dv2: dvBe,
        termI: [-iB, -iC, iE],
      };
      return;
    }

    if (c.t === 'relay') {
      const dvCoil = v[nodes[0]] - v[nodes[1]];
      const gCoil = conductance(c);
      const iCoil = gCoil * dvCoil;
      const dvSw = v[nodes[2]] - v[nodes[3]];
      const closed = relayClosed[c.id];
      const gSw = closed ? 1e3 : 1e-9;
      const iSw = gSw * dvSw;
      out.results[c.id] = {
        i: iCoil,
        dv: dvCoil,
        o: closed ? 1 : 0,
        active: closed,
        i2: iSw,
        dv2: dvSw,
        termI: [-iCoil, iCoil, -iSw, iSw],
      };
      return;
    }

    const dv = v[nodes[0]] - v[nodes[1]], g = conductance(c);
    const i = c.t === 'battery' ? g * ((c.V ?? 4.5) + dv) : g * dv;
    let o = 0;
    let active: boolean | undefined;
    if (c.t === 'lamp') {
      const pw = (i * i) / g;
      o = pw > 1e-6 ? Math.min(1, Math.max(0.25, Math.sqrt(pw / 3))) : 0;
      active = o > 0;
      if (pw > 4.5) out.overvolt.push(c.id);
    } else if (c.t === 'motor' || c.t === 'bell' || c.t === 'buzzer') {
      const vNom = c.V ?? 6;
      active = Math.abs(dv) >= 0.18 * vNom && Math.abs(i) >= 0.01;
      o = active ? Math.min(1, Math.max(0.25, Math.abs(dv) / vNom)) : 0;
      if (Math.abs(dv) > 1.35 * vNom) out.overvolt.push(c.id);
    } else if (c.t === 'inductor') {
      active = Math.abs(i) > 1e-3;
      o = active ? Math.min(1, Math.abs(i) / 0.5) : 0;
    }

    if ((c.t === 'voltmeter' && dv < -0.01) || (c.t === 'ammeter' && i < -0.001)) out.reversed.push(c.id);
    const res: CompResult = { i, dv, o };
    if (active !== undefined) res.active = active;
    out.results[c.id] = res;
  });

  const bats = comps.filter((c) => c.t === 'battery');
  out.openSwitch = comps.some((c) => c.t === 'switch' && !c.on);
  out.hasVoltmeter = comps.some((c) => c.t === 'voltmeter');
  out.shortAmmeter = comps.some((c) => c.t === 'ammeter' && Math.abs(out.results[c.id].i) > 5);
  if (!bats.length) out.status = 'no-source';
  else {
    out.mainI = Math.max(...bats.map((b) => Math.abs(out.results[b.id].i)));
    out.status = out.mainI > 5 ? 'short' : out.mainI < 1e-6 ? 'open' : 'closed';
  }
  const wired = new Set(wires.map((w) => root(keyOf(w.a))));
  out.loose = comps.filter((c) => termIndices(c.t).some((j) => !wired.has(root(`${c.id}.${j}`)))).map((c) => c.id);
  return out;
}
