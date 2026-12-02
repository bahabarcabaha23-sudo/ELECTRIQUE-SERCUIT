import { CONDUCTOR_META, RES_CATALOG } from './catalog';
import type { ConductorRole, Pt, ResComp, ResEnd, ResTopologySummary, ResWire, TerminalDef } from './types';

export const RES_JT = 6;
export type ResCompMap = Map<string, ResComp>;

export const resMapOf = (cs: ResComp[]): ResCompMap => new Map(cs.map((c) => [c.id, c]));

export const resKeyOf = (e: ResEnd): string =>
  Array.isArray(e) ? `p:${Math.round(e[0])},${Math.round(e[1])}` : e;

export const resSnapX = (v: number): number => Math.max(50, Math.min(1050, Math.round(v / 25) * 25));
export const resSnapY = (v: number): number => Math.max(50, Math.min(610, Math.round(v / 25) * 25));

const rotPt = (x: number, y: number, r: number): Pt => {
  const a = ((((r % 360) + 360) % 360) * Math.PI) / 180;
  const c = Math.round(Math.cos(a));
  const s = Math.round(Math.sin(a));
  return [x * c - y * s, x * s + y * c];
};

export function resRotatePtAround(p: Pt, center: Pt, deg: number): Pt {
  const [rx, ry] = rotPt(p[0] - center[0], p[1] - center[1], deg);
  return [center[0] + rx, center[1] + ry];
}

export function resTerminalsOf(c: ResComp): readonly TerminalDef[] {
  return RES_CATALOG[c.t].terminals;
}

export function resTermPos(m: ResCompMap, k: ResEnd): Pt {
  if (Array.isArray(k)) return k;
  const dot = k.indexOf('.');
  if (dot === -1) return [0, 0];
  const id = k.slice(0, dot);
  const tid = k.slice(dot + 1);
  const c = m.get(id);
  if (!c) return [0, 0];
  const term = RES_CATALOG[c.t].terminals.find((t) => t.id === tid);
  if (!term) return [c.x, c.y];
  const l = rotPt(term.pos[0], term.pos[1], c.r);
  return [c.x + l[0], c.y + l[1]];
}

export function resWirePts(m: ResCompMap, w: ResWire): Pt[] {
  const p = resTermPos(m, w.a);
  const q = resTermPos(m, w.b);
  if (p[0] === q[0] || p[1] === q[1]) return [p, q];
  if (w.corner === 'hv') return [p, [q[0], p[1]], q];
  if (w.corner === 'vh') return [p, [p[0], q[1]], q];
  return [p, q];
}

function segProj(p: Pt, a: Pt, b: Pt): Pt {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0;
  return [a[0] + t * dx, a[1] + t * dy];
}

export function resPolyDist(p: Pt, pts: Pt[]): number {
  let d = 1e9;
  for (let i = 0; i < pts.length - 1; i++) {
    const q = segProj(p, pts[i], pts[i + 1]);
    d = Math.min(d, Math.hypot(q[0] - p[0], q[1] - p[1]));
  }
  return d;
}

export function resNearestTerminal(comps: ResComp[], m: ResCompMap, p: Pt, max = 28): string | null {
  let best: string | null = null;
  let dm = max;
  for (const c of comps) {
    for (const term of RES_CATALOG[c.t].terminals) {
      const k = `${c.id}.${term.id}`;
      const q = resTermPos(m, k);
      const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (d < dm) {
        dm = d;
        best = k;
      }
    }
  }
  return best;
}

export function resSnapTarget(
  comps: ResComp[],
  wires: ResWire[],
  m: ResCompMap,
  p: Pt,
  max: number,
  ex = -1,
): ResEnd | null {
  const t = resNearestTerminal(comps, m, p, max);
  if (t) return t;

  let best: Pt | null = null;
  let dm = max;
  wires.forEach((w, j) => {
    if (j === ex) return;
    (['a', 'b'] as const).forEach((s) => {
      const q = w[s];
      if (Array.isArray(q)) {
        const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (d < dm) {
          dm = d;
          best = [q[0], q[1]];
        }
      }
    });
  });
  if (best) return best;

  dm = Math.min(max, 16);
  wires.forEach((w, j) => {
    if (j === ex) return;
    const pts = resWirePts(m, w);
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      let q = segProj(p, a, b);
      const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (d >= dm) continue;
      dm = d;
      if (a[1] === b[1]) {
        q = [Math.max(Math.min(a[0], b[0]), Math.min(Math.max(a[0], b[0]), Math.round(q[0] / 25) * 25)), a[1]];
      } else if (a[0] === b[0]) {
        q = [a[0], Math.max(Math.min(a[1], b[1]), Math.min(Math.max(a[1], b[1]), Math.round(q[1] / 25) * 25))];
      }
      best = [Math.round(q[0] * 2) / 2, Math.round(q[1] * 2) / 2];
    }
  });
  return best;
}

export interface ResSnapHit {
  end: ResEnd;
  pos: Pt;
  kind: 'term' | 'node' | 'wire' | 'grid';
}

export function resResolveWireSnap(
  comps: ResComp[],
  wires: ResWire[],
  m: ResCompMap,
  p: Pt,
  max = 26,
  ex = -1,
): ResSnapHit {
  const t = resNearestTerminal(comps, m, p, max);
  if (t) return { end: t, pos: resTermPos(m, t), kind: 'term' };

  let bestNode: Pt | null = null;
  let dm = max;
  wires.forEach((w, j) => {
    if (j === ex) return;
    (['a', 'b'] as const).forEach((s) => {
      const q = w[s];
      if (Array.isArray(q)) {
        const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (d < dm) {
          dm = d;
          bestNode = [q[0], q[1]];
        }
      }
    });
  });
  if (bestNode) return { end: bestNode, pos: bestNode, kind: 'node' };

  let bestWirePt: Pt | null = null;
  dm = Math.min(max, 16);
  wires.forEach((w, j) => {
    if (j === ex) return;
    const pts = resWirePts(m, w);
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      let q = segProj(p, a, b);
      const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (d >= dm) continue;
      dm = d;
      if (a[1] === b[1]) {
        q = [Math.max(Math.min(a[0], b[0]), Math.min(Math.max(a[0], b[0]), Math.round(q[0] / 25) * 25)), a[1]];
      } else if (a[0] === b[0]) {
        q = [a[0], Math.max(Math.min(a[1], b[1]), Math.min(Math.max(a[1], b[1]), Math.round(q[1] / 25) * 25))];
      }
      bestWirePt = [Math.round(q[0] * 2) / 2, Math.round(q[1] * 2) / 2];
    }
  });
  if (bestWirePt) return { end: bestWirePt, pos: bestWirePt, kind: 'wire' };

  const gp: Pt = [resSnapX(p[0]), resSnapY(p[1])];
  return { end: gp, pos: gp, kind: 'grid' };
}

export function resGeomLinks(comps: ResComp[], wires: ResWire[], m: ResCompMap) {
  const pairs: [string, string][] = [];
  const joined: Record<string, boolean> = {};
  const terms = comps.flatMap((c) => RES_CATALOG[c.t].terminals.map((t) => `${c.id}.${t.id}`));
  const pts = wires.map((w) => resWirePts(m, w));

  wires.forEach((w, i) => {
    (['a', 'b'] as const).forEach((side) => {
      const e = w[side];
      if (!Array.isArray(e)) return;
      const k = resKeyOf(e);
      let ok = false;
      for (const t of terms) {
        const q = resTermPos(m, t);
        if (Math.hypot(q[0] - e[0], q[1] - e[1]) <= RES_JT) {
          pairs.push([k, t]);
          ok = true;
        }
      }
      wires.forEach((w2, j) => {
        if (j !== i && resPolyDist(e, pts[j]) <= RES_JT) {
          pairs.push([k, resKeyOf(w2.a)]);
          ok = true;
        }
      });
      joined[`${i}:${side}`] = ok;
    });
  });

  return { pairs, joined };
}

export function resBbox(comps: ResComp[], wires: ResWire[], m: ResCompMap) {
  let x1 = 1e9;
  let y1 = 1e9;
  let x2 = -1e9;
  let y2 = -1e9;
  let any = false;

  const add = (x: number, y: number) => {
    any = true;
    x1 = Math.min(x1, x);
    y1 = Math.min(y1, y);
    x2 = Math.max(x2, x);
    y2 = Math.max(y2, y);
  };

  for (const c of comps) {
    const spec = RES_CATALOG[c.t];
    const hw = spec.width / 2 + 8;
    const hh = spec.height / 2 + 8;
    add(c.x - hw, c.y - hh);
    add(c.x + hw, c.y + hh);
    for (const term of spec.terminals) {
      const q = resTermPos(m, `${c.id}.${term.id}`);
      add(q[0] - 12, q[1] - 12);
      add(q[0] + 12, q[1] + 12);
    }
  }

  for (const w of wires) {
    for (const q of resWirePts(m, w)) add(q[0], q[1]);
  }

  return any ? { x1: x1 - 16, y1: y1 - 16, x2: x2 + 16, y2: y2 + 16 } : null;
}

/** فحص الاتصال الطوبولوجي الأساسي للمرحلة الأولى (تمهيداً لمحرك التحليل وقواعد السلامة في المرحلة الثانية) */
export function validatePhase1Topology(comps: ResComp[], wires: ResWire[]): ResTopologySummary {
  const m = resMapOf(comps);
  const parent: Record<string, string> = {};
  const root = (k: string): string => {
    if (parent[k] === undefined) parent[k] = k;
    return parent[k] === k ? k : (parent[k] = root(parent[k]));
  };
  const uni = (a: string, b: string) => {
    const ra = root(a);
    const rb = root(b);
    if (ra !== rb) parent[ra] = rb;
  };

  for (const w of wires) uni(resKeyOf(w.a), resKeyOf(w.b));
  const gl = resGeomLinks(comps, wires, m);
  for (const [a, b] of gl.pairs) uni(a, b);

  const wiredRoots = new Set<string>();
  for (const w of wires) {
    wiredRoots.add(root(resKeyOf(w.a)));
    wiredRoots.add(root(resKeyOf(w.b)));
  }

  const looseTerminals: string[] = [];
  for (const c of comps) {
    // القنوات وعلب التفرع وبعض الأقطاب قد تبقى جزئية أثناء التركيب، لكننا نسجل أقطاب الأحمال/الحماية غير الموصولة
    if (c.t === 'conduit' || c.t === 'junction_box' || c.t === 'n_bar' || c.t === 'pe_bar') continue;
    for (const term of RES_CATALOG[c.t].terminals) {
      const k = `${c.id}.${term.id}`;
      if (!wiredRoots.has(root(k))) looseTerminals.push(k);
    }
  }

  const danglingWires = Object.values(gl.joined).filter((ok) => !ok).length;

  const countsByRole: Record<ConductorRole, number> = { L: 0, N: 0, PE: 0, SW: 0 };
  const roleWarnings: ResTopologySummary['roleWarnings'] = [];

  const checkEnd = (end: ResEnd, wireRole: ConductorRole): string | null => {
    if (Array.isArray(end)) return null;
    const dot = end.indexOf('.');
    if (dot === -1) return null;
    const c = m.get(end.slice(0, dot));
    if (!c) return null;
    const term = RES_CATALOG[c.t].terminals.find((t) => t.id === end.slice(dot + 1));
    if (!term || !term.accepted || term.accepted.includes(wireRole)) return null;
    return `تم توصيل ${CONDUCTOR_META[wireRole].label} إلى القطب «${term.label}» في ${RES_CATALOG[c.t].name}.`;
  };

  wires.forEach((w, idx) => {
    countsByRole[w.role]++;
    const errA = checkEnd(w.a, w.role);
    const errB = checkEnd(w.b, w.role);
    if (errA) roleWarnings.push({ wireIndex: idx, wireId: w.id, message: errA });
    else if (errB) roleWarnings.push({ wireIndex: idx, wireId: w.id, message: errB });
  });

  const hasSupply = comps.some((c) => c.t === 'supply');

  return {
    totalComps: comps.length,
    totalWires: wires.length,
    hasSupply,
    looseTerminals,
    danglingWires,
    countsByRole,
    roleWarnings,
    readyForPhase2:
      hasSupply &&
      comps.length >= 2 &&
      wires.length > 0 &&
      looseTerminals.length === 0 &&
      danglingWires === 0 &&
      roleWarnings.length === 0,
  };
}
