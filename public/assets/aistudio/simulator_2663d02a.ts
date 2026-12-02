import type { Comp, SimResult, Wire } from './types';
import { geomLinks, keyOf, mapOf } from './geometry';

export const conductance = (c: Comp): number => {
  switch (c.t) {
    case 'battery': return 100;
    case 'lamp': { const v = c.V ?? 6; return 3 / (v * v); }
    case 'switch': return c.on ? 1e3 : 1e-9;
    case 'resistor': return 1 / (c.R ?? 100);
    case 'ammeter': return 1e3;
    default: return 1e-7;
  }
};

/** محاكاة تحليل العقد (Nodal analysis) — دالة نقية لا تعتمد على أي واجهة */
export function simulate(comps: Comp[], wires: Wire[]): SimResult {
  const m = mapOf(comps), parent: Record<string, string> = {};
  const root = (k: string): string => { if (parent[k] === undefined) parent[k] = k; return parent[k] === k ? k : (parent[k] = root(parent[k])); };
  const uni = (a: string, b: string) => { const ra = root(a), rb = root(b); if (ra !== rb) parent[ra] = rb; };
  wires.forEach((w) => uni(keyOf(w.a), keyOf(w.b)));
  const gl = geomLinks(comps, wires, m);
  gl.pairs.forEach(([a, b]) => uni(a, b));
  const out: SimResult = { status: 'empty', mainI: 0, results: {}, joined: gl.joined, rootOf: root, openSwitch: false, hasVoltmeter: false,
    shortAmmeter: false, overvolt: [], reversed: [], loose: [], dangling: Object.values(gl.joined).filter((v) => !v).length };
  if (!comps.length) return out;

  const idx: Record<string, number> = {}; let n = 0;
  const node = (k: string) => { const r = root(k); if (idx[r] === undefined) idx[r] = n++; return idx[r]; };
  const na: Record<string, number> = {}, nb: Record<string, number> = {};
  comps.forEach((c) => { na[c.id] = node(`${c.id}.0`); nb[c.id] = node(`${c.id}.1`); });

  const A = Array.from({ length: n }, (_, i) => { const r = new Array<number>(n + 1).fill(0); r[i] = 1e-11; return r; });
  comps.forEach((c) => {
    const g = conductance(c), a = na[c.id], b = nb[c.id];
    A[a][a] += g; A[b][b] += g; A[a][b] -= g; A[b][a] -= g;
    if (c.t === 'battery') { A[b][n] += g * (c.V ?? 4.5); A[a][n] -= g * (c.V ?? 4.5); }
  });
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let j = i + 1; j < n; j++) if (Math.abs(A[j][i]) > Math.abs(A[p][i])) p = j;
    [A[i], A[p]] = [A[p], A[i]];
    if (Math.abs(A[i][i]) < 1e-18) continue;
    for (let j = i + 1; j < n; j++) { const f = A[j][i] / A[i][i]; for (let l = i; l <= n; l++) A[j][l] -= f * A[i][l]; }
  }
  const v = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    if (Math.abs(A[i][i]) < 1e-18) continue;
    let s = A[i][n];
    for (let j = i + 1; j < n; j++) s -= A[i][j] * v[j];
    v[i] = s / A[i][i];
  }
  comps.forEach((c) => {
    const dv = v[na[c.id]] - v[nb[c.id]], g = conductance(c);
    const i = c.t === 'battery' ? g * ((c.V ?? 4.5) + dv) : g * dv;
    let o = 0;
    if (c.t === 'lamp') { const pw = (i * i) / g; o = pw > 1e-6 ? Math.min(1, Math.max(0.25, Math.sqrt(pw / 3))) : 0; if (pw > 4.5) out.overvolt.push(c.id); }
    if ((c.t === 'voltmeter' && dv < -0.01) || (c.t === 'ammeter' && i < -0.001)) out.reversed.push(c.id);
    out.results[c.id] = { i, dv, o };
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
  out.loose = comps.filter((c) => [0, 1].some((j) => !wired.has(root(`${c.id}.${j}`)))).map((c) => c.id);
  return out;
}
