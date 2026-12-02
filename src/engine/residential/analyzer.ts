import {
  defaultLoadPowerW,
  isResLoadType,
  isResSwitchControlType,
  RES_CATALOG,
} from './catalog';
import { resGeomLinks, resKeyOf, resMapOf, validatePhase1Topology } from './geometry';
import type { ConductorRole, ResComp, ResEnd, ResTopologySummary, ResWire } from './types';

export const MAINS_VOLTAGE_V = 230;

export type TripReason = 'none' | 'manual' | 'short' | 'earth_fault' | 'overload';

export interface ResCompSimResult {
  energized: boolean;
  active: boolean;
  hasPhase: boolean;
  hasNeutral: boolean;
  hasEarth: boolean;
  voltageV: number;
  currentA: number;
  powerW: number;
  trippedBy: TripReason;
  /** هل الطور واصل إلى الحمل عبر القاطعة أم مباشرة (مؤشر لقطع الحيادي بدل الطور) */
  liveDirectlyOnLoad?: boolean;
}

export interface ResWireSimResult {
  wireIndex: number;
  wireId: string;
  energized: boolean;
  currentA: number;
  fault: 'none' | 'short_ln' | 'short_lpe' | 'role_mismatch';
}

export interface JunctionMixFault {
  compId: string;
  compLabel: string;
  roles: ConductorRole[];
  wireIndices: number[];
}

export interface ResAnalysisResult {
  topology: ResTopologySummary;
  status: 'empty' | 'no-supply' | 'fault' | 'open' | 'energized';
  totalPowerW: number;
  totalCurrentA: number;
  shortLN: boolean;
  shortLPE: boolean;
  faultNPE: boolean;
  junctionMixFaults: JunctionMixFault[];
  switchOnNeutralIds: string[];
  compResults: Record<string, ResCompSimResult>;
  wireResults: Record<string, ResWireSimResult>;
  /** مصفوفة أدلة الأسلاك أو معرفات العناصر المتأثرة بالأعطال الكهربائية الحرجة */
  faultCompIds: string[];
  faultWireIndices: number[];
}

type NetGraph = {
  parent: Record<string, string>;
  root: (k: string) => string;
  uni: (a: string, b: string) => void;
};

function createUnionFind(): NetGraph {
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
  return { parent, root, uni };
}

function isConduitEnd(e: ResEnd, m: ReturnType<typeof resMapOf>): string | null {
  if (Array.isArray(e)) return null;
  const dot = e.indexOf('.');
  if (dot === -1) return null;
  const c = m.get(e.slice(0, dot));
  if (!c || c.t !== 'conduit') return null;
  return `${c.id}.${e.slice(dot + 1)}`;
}

function buildGraph(
  comps: ResComp[],
  wires: ResWire[],
  opts: {
    respectBreakers: boolean;
    respectSwitches: boolean;
    trippedIds: Set<string>;
    activeRelays?: Set<string>;
    skipWireIndex?: number;
  },
): NetGraph {
  const uf = createUnionFind();
  const m = resMapOf(comps);

  wires.forEach((w, idx) => {
    if (idx === opts.skipWireIndex) return;
    const ca = isConduitEnd(w.a, m);
    const cb = isConduitEnd(w.b, m);
    const ka = ca ? `${ca}:${w.role}` : resKeyOf(w.a);
    const kb = cb ? `${cb}:${w.role}` : resKeyOf(w.b);
    uf.uni(ka, kb);
  });

  const gl = resGeomLinks(comps, wires, m);
  for (const [a, b] of gl.pairs) {
    uf.uni(a, b);
  }

  for (const c of comps) {
    const isTripped = opts.trippedIds.has(c.id);
    if (c.t === 'main_breaker' || c.t === 'rcd' || c.t === 'mcb') {
      const closed = opts.respectBreakers ? (c.on !== false && !isTripped) : true;
      if (closed) {
        uf.uni(`${c.id}.L_IN`, `${c.id}.L_OUT`);
        uf.uni(`${c.id}.N_IN`, `${c.id}.N_OUT`);
      }
    } else if (c.t === 'switch_1way' || c.t === 'push_button') {
      const closed = opts.respectSwitches ? !!c.on : true;
      const outTerm = c.t === 'push_button' ? 'BP' : 'L1';
      if (closed) {
        uf.uni(`${c.id}.COM`, `${c.id}.${outTerm}`);
      }
    } else if (c.t === 'switch_2way') {
      if (!opts.respectSwitches) {
        uf.uni(`${c.id}.COM`, `${c.id}.L1`);
        uf.uni(`${c.id}.COM`, `${c.id}.L2`);
      } else if (c.way === 'B') {
        uf.uni(`${c.id}.COM`, `${c.id}.L2`);
      } else {
        uf.uni(`${c.id}.COM`, `${c.id}.L1`);
      }
    } else if (c.t === 'switch_intermediate') {
      if (!opts.respectSwitches) {
        uf.uni(`${c.id}.L1`, `${c.id}.R1`);
        uf.uni(`${c.id}.L1`, `${c.id}.R2`);
        uf.uni(`${c.id}.L2`, `${c.id}.R1`);
        uf.uni(`${c.id}.L2`, `${c.id}.R2`);
      } else if (c.on) {
        uf.uni(`${c.id}.L1`, `${c.id}.R2`);
        uf.uni(`${c.id}.L2`, `${c.id}.R1`);
      } else {
        uf.uni(`${c.id}.L1`, `${c.id}.R1`);
        uf.uni(`${c.id}.L2`, `${c.id}.R2`);
      }
    } else if (c.t === 'teleruptor') {
      if (!opts.respectSwitches || opts.activeRelays?.has(c.id)) {
        uf.uni(`${c.id}.C_IN`, `${c.id}.C_OUT`);
      }
    } else if (c.t === 'timer_stair') {
      if (!opts.respectSwitches || opts.activeRelays?.has(c.id)) {
        uf.uni(`${c.id}.L_IN`, `${c.id}.L_OUT`);
      }
    } else if (c.t === 'n_bar') {
      uf.uni(`${c.id}.N1`, `${c.id}.N2`);
      uf.uni(`${c.id}.N1`, `${c.id}.N3`);
      uf.uni(`${c.id}.N1`, `${c.id}.N4`);
    } else if (c.t === 'pe_bar') {
      uf.uni(`${c.id}.PE1`, `${c.id}.PE2`);
      uf.uni(`${c.id}.PE1`, `${c.id}.PE3`);
      uf.uni(`${c.id}.PE1`, `${c.id}.PE4`);
    } else if (c.t === 'junction_box') {
      // علبة التفرع تجمع أطرافها الأربعة كعقدة توصيل واحدة؛ خلط L وN داخلها يظهر فوراً كقِصر/تعارض
      uf.uni(`${c.id}.T1`, `${c.id}.T2`);
      uf.uni(`${c.id}.T1`, `${c.id}.T3`);
      uf.uni(`${c.id}.T1`, `${c.id}.T4`);
    } else if (c.t === 'conduit') {
      // الأنبوب يمرّر كل موصل معزولاً حسب دوره (L/N/PE/SW) بين A وB دون قصر بينها
      for (const role of ['L', 'N', 'PE', 'SW'] as const) {
        uf.uni(`${c.id}.A:${role}`, `${c.id}.B:${role}`);
      }
    }
  }

  return uf;
}

function resolveActiveRelays(
  comps: ResComp[],
  wires: ResWire[],
  supplies: ResComp[],
  trippedIds: Set<string>,
): Set<string> {
  const active = new Set<string>();
  const relays = comps.filter((c) => c.t === 'teleruptor' || c.t === 'timer_stair');
  if (relays.length === 0) return active;

  for (let pass = 0; pass < 2; pass++) {
    const uf = buildGraph(comps, wires, {
      respectBreakers: true,
      respectSwitches: true,
      trippedIds,
      activeRelays: active,
    });
    const phaseRoots = new Set(supplies.map((s) => uf.root(`${s.id}.L`)));
    const neutralRoots = new Set(supplies.map((s) => uf.root(`${s.id}.N`)));

    for (const r of relays) {
      if (r.t === 'teleruptor') {
        const hasA1 = phaseRoots.has(uf.root(`${r.id}.A1`));
        const hasA2 = neutralRoots.has(uf.root(`${r.id}.A2`));
        if (hasA2 && (hasA1 || Boolean(r.on))) {
          active.add(r.id);
        }
      } else if (r.t === 'timer_stair') {
        const hasBp = phaseRoots.has(uf.root(`${r.id}.BP`));
        const hasN = neutralRoots.has(uf.root(`${r.id}.N`));
        const hasLIn = phaseRoots.has(uf.root(`${r.id}.L_IN`));
        if (hasN && hasLIn && (hasBp || Boolean(r.on))) {
          active.add(r.id);
        }
      }
    }
  }
  return active;
}

function endCompId(e: ResEnd): string | null {
  if (Array.isArray(e)) return null;
  const dot = e.indexOf('.');
  return dot === -1 ? null : e.slice(0, dot);
}

/** تحليل المسارات الكهربائية السكنية (230V AC 50Hz)، تتبع الأعطال، وحساب التيارات والحماية */
export function analyzeResidential(comps: ResComp[], wires: ResWire[]): ResAnalysisResult {
  const topology = validatePhase1Topology(comps, wires);
  const supplies = comps.filter((c) => c.t === 'supply');
  const compResults: Record<string, ResCompSimResult> = {};
  const wireResults: Record<string, ResWireSimResult> = {};

  for (const c of comps) {
    compResults[c.id] = {
      energized: false,
      active: false,
      hasPhase: false,
      hasNeutral: false,
      hasEarth: false,
      voltageV: 0,
      currentA: 0,
      powerW: 0,
      trippedBy: c.on === false && (c.t === 'main_breaker' || c.t === 'rcd' || c.t === 'mcb') ? 'manual' : 'none',
    };
  }

  wires.forEach((w, idx) => {
    wireResults[w.id] = {
      wireIndex: idx,
      wireId: w.id,
      energized: false,
      currentA: 0,
      fault: 'none',
    };
  });

  // كشف خلط الأدوار داخل نفس علبة التفرع (مثلاً جمع L و N أو L و PE داخل علبة تفرع واحدة)
  const junctionMixFaults: JunctionMixFault[] = [];
  for (const jb of comps.filter((c) => c.t === 'junction_box')) {
    const attached = wires
      .map((w, idx) => ({ w, idx }))
      .filter(({ w }) => endCompId(w.a) === jb.id || endCompId(w.b) === jb.id);
    const roles = Array.from(new Set(attached.map((x) => x.w.role)));
    const hasPhaseFamily = roles.includes('L') || roles.includes('SW');
    const hasNeutral = roles.includes('N');
    const hasEarth = roles.includes('PE');
    if (
      (hasPhaseFamily && hasNeutral) ||
      (hasPhaseFamily && hasEarth) ||
      (hasNeutral && hasEarth) ||
      (roles.includes('L') && roles.includes('SW'))
    ) {
      junctionMixFaults.push({
        compId: jb.id,
        compLabel: jb.label || RES_CATALOG[jb.t].name,
        roles,
        wireIndices: attached.map((x) => x.idx),
      });
    }
  }

  if (comps.length === 0) {
    return {
      topology,
      status: 'empty',
      totalPowerW: 0,
      totalCurrentA: 0,
      shortLN: false,
      shortLPE: false,
      faultNPE: false,
      junctionMixFaults,
      switchOnNeutralIds: [],
      compResults,
      wireResults,
      faultCompIds: [],
      faultWireIndices: [],
    };
  }

  if (supplies.length === 0) {
    return {
      topology,
      status: 'no-supply',
      totalPowerW: 0,
      totalCurrentA: 0,
      shortLN: false,
      shortLPE: false,
      faultNPE: false,
      junctionMixFaults,
      switchOnNeutralIds: [],
      compResults,
      wireResults,
      faultCompIds: junctionMixFaults.map((j) => j.compId),
      faultWireIndices: junctionMixFaults.flatMap((j) => j.wireIndices),
    };
  }

  // جولة 1: فحص الأعطال المباشرة (قِصر L-N، تسرب L-PE، ربط N-PE) لتفعيل فصل القواطع/التفاضلي
  const trippedIds = new Set<string>();
  const activeRelaysPre = resolveActiveRelays(comps, wires, supplies, trippedIds);
  const ufPre = buildGraph(comps, wires, {
    respectBreakers: true,
    respectSwitches: true,
    trippedIds,
    activeRelays: activeRelaysPre,
  });

  const phaseRootsPre = new Set(supplies.map((s) => ufPre.root(`${s.id}.L`)));
  const neutralRootsPre = new Set(supplies.map((s) => ufPre.root(`${s.id}.N`)));
  const earthRootsPre = new Set(supplies.map((s) => ufPre.root(`${s.id}.PE`)));

  const shortLN = [...phaseRootsPre].some((r) => neutralRootsPre.has(r));
  const shortLPE = [...phaseRootsPre].some((r) => earthRootsPre.has(r));
  const faultNPE = [...neutralRootsPre].some((r) => earthRootsPre.has(r));

  // تحديد الأسلاك المسببة مباشرة لقصر L-N أو L-PE (حذف السلك يزيل القصر)
  const directShortLNWires = new Set<number>();
  const directShortLPEWires = new Set<number>();
  if (shortLN || shortLPE) {
    wires.forEach((_, idx) => {
      const ufTest = buildGraph(comps, wires, {
        respectBreakers: true,
        respectSwitches: true,
        trippedIds,
        activeRelays: activeRelaysPre,
        skipWireIndex: idx,
      });
      const pR = new Set(supplies.map((s) => ufTest.root(`${s.id}.L`)));
      const nR = new Set(supplies.map((s) => ufTest.root(`${s.id}.N`)));
      const eR = new Set(supplies.map((s) => ufTest.root(`${s.id}.PE`)));
      if (shortLN && ![...pR].some((r) => nR.has(r))) directShortLNWires.add(idx);
      if (shortLPE && ![...pR].some((r) => eR.has(r))) directShortLPEWires.add(idx);
    });
  }

  // تحديد أجهزة الحماية المغذاة أثناء العطل لفصلها أوتوماتيكياً
  if (shortLN || shortLPE || faultNPE) {
    for (const c of comps) {
      if (c.on === false) continue;
      if (c.t === 'rcd' && (shortLPE || faultNPE)) {
        const lIn = ufPre.root(`${c.id}.L_IN`);
        const nIn = ufPre.root(`${c.id}.N_IN`);
        if (phaseRootsPre.has(lIn) || neutralRootsPre.has(nIn)) {
          trippedIds.add(c.id);
          compResults[c.id].trippedBy = 'earth_fault';
        }
      } else if ((c.t === 'mcb' || c.t === 'main_breaker') && (shortLN || shortLPE)) {
        const lIn = ufPre.root(`${c.id}.L_IN`);
        if (phaseRootsPre.has(lIn)) {
          trippedIds.add(c.id);
          compResults[c.id].trippedBy = shortLPE ? 'earth_fault' : 'short';
        }
      }
    }
  }

  // جولة 2: تتبع التغذية بعد فصل الحماية (باحترام الانتقائية: MCB ثم RCD ثم MAIN)
  const protRank: Record<string, number> = { mcb: 0, rcd: 1, main_breaker: 2 };
  const protComps = comps
    .filter((c) => c.t === 'mcb' || c.t === 'rcd' || c.t === 'main_breaker')
    .sort((a, b) => protRank[a.t] - protRank[b.t]);

  for (let pass = 0; pass < 3; pass++) {
    const activeRelays = resolveActiveRelays(comps, wires, supplies, trippedIds);
    const ufLive = buildGraph(comps, wires, {
      respectBreakers: true,
      respectSwitches: true,
      trippedIds,
      activeRelays,
    });

    const phaseRoots = new Set(supplies.map((s) => ufLive.root(`${s.id}.L`)));
    const neutralRoots = new Set(supplies.map((s) => ufLive.root(`${s.id}.N`)));
    const earthRoots = new Set(supplies.map((s) => ufLive.root(`${s.id}.PE`)));

    // تحديث حالة التغذية على الأحمال وحساب استطاعتها
    for (const c of comps) {
      const res = compResults[c.id];
      if (c.t === 'supply') {
        res.hasPhase = true;
        res.hasNeutral = true;
        res.hasEarth = true;
        res.energized = true;
        res.active = true;
        res.voltageV = MAINS_VOLTAGE_V;
        continue;
      }

      if (isResLoadType(c.t)) {
        const hasP = phaseRoots.has(ufLive.root(`${c.id}.L`));
        const hasN = neutralRoots.has(ufLive.root(`${c.id}.N`));
        const hasE = earthRoots.has(ufLive.root(`${c.id}.PE`));
        const active = hasP && hasN && !shortLN && !shortLPE && !faultNPE;
        const pW = c.powerW ?? defaultLoadPowerW(c.t);
        const iA = active ? pW / MAINS_VOLTAGE_V : 0;

        res.hasPhase = hasP;
        res.hasNeutral = hasN;
        res.hasEarth = hasE;
        res.energized = hasP;
        res.active = active;
        res.voltageV = hasP ? MAINS_VOLTAGE_V : 0;
        res.powerW = active ? pW : 0;
        res.currentA = iA;
      } else if (c.t === 'main_breaker' || c.t === 'rcd' || c.t === 'mcb') {
        const hasP = phaseRoots.has(ufLive.root(`${c.id}.L_IN`));
        const hasN = neutralRoots.has(ufLive.root(`${c.id}.N_IN`));
        res.hasPhase = hasP;
        res.hasNeutral = hasN;
        res.energized = hasP && c.on !== false && !trippedIds.has(c.id);
        res.voltageV = hasP ? MAINS_VOLTAGE_V : 0;
      } else if (c.t === 'teleruptor') {
        const hasA1 = phaseRoots.has(ufLive.root(`${c.id}.A1`));
        const hasA2 = neutralRoots.has(ufLive.root(`${c.id}.A2`));
        const hasCIn = phaseRoots.has(ufLive.root(`${c.id}.C_IN`));
        res.hasPhase = hasA1 || hasCIn;
        res.hasNeutral = hasA2;
        res.active = activeRelays.has(c.id);
        res.energized = res.active || hasCIn;
        res.voltageV = res.hasPhase ? MAINS_VOLTAGE_V : 0;
      } else if (c.t === 'timer_stair') {
        const hasLIn = phaseRoots.has(ufLive.root(`${c.id}.L_IN`));
        const hasBp = phaseRoots.has(ufLive.root(`${c.id}.BP`));
        const hasN = neutralRoots.has(ufLive.root(`${c.id}.N`));
        res.hasPhase = hasLIn || hasBp;
        res.hasNeutral = hasN;
        res.active = activeRelays.has(c.id);
        res.energized = res.active || hasLIn;
        res.voltageV = hasLIn ? MAINS_VOLTAGE_V : 0;
      } else if (c.t === 'switch_intermediate') {
        res.hasPhase = phaseRoots.has(ufLive.root(`${c.id}.L1`)) || phaseRoots.has(ufLive.root(`${c.id}.L2`));
        res.hasNeutral = neutralRoots.has(ufLive.root(`${c.id}.L1`)) || neutralRoots.has(ufLive.root(`${c.id}.L2`));
        res.energized = res.hasPhase;
      } else if (isResSwitchControlType(c.t)) {
        res.hasPhase = phaseRoots.has(ufLive.root(`${c.id}.COM`));
        res.hasNeutral = neutralRoots.has(ufLive.root(`${c.id}.COM`));
        res.energized = res.hasPhase;
      } else {
        const terms = RES_CATALOG[c.t].terminals;
        const suffix = c.t === 'conduit' ? ':L' : '';
        res.hasPhase = terms.some((t) => phaseRoots.has(ufLive.root(`${c.id}.${t.id}${suffix}`)));
        res.hasNeutral = terms.some((t) => neutralRoots.has(ufLive.root(`${c.id}.${t.id}${c.t === 'conduit' ? ':N' : ''}`)));
        res.hasEarth = terms.some((t) => earthRoots.has(ufLive.root(`${c.id}.${t.id}${c.t === 'conduit' ? ':PE' : ''}`)));
        res.energized = res.hasPhase;
      }
    }

    const activeLoads = comps.filter((c) => isResLoadType(c.t) && compResults[c.id].active);

    // حساب التيار الفعلي المار عبر كل جهاز حماية بعزل الجهاز مؤقتاً
    let overloadTripped = false;
    for (const c of protComps) {
      if (c.on === false || trippedIds.has(c.id)) {
        compResults[c.id].currentA = 0;
        compResults[c.id].powerW = 0;
        compResults[c.id].active = false;
        continue;
      }
      const withoutThis = buildGraph(
        comps.filter((x) => x.id !== c.id),
        wires,
        { respectBreakers: true, respectSwitches: true, trippedIds, activeRelays },
      );
      const outRootSupply = new Set(supplies.map((s) => withoutThis.root(`${s.id}.L`)));

      let branchPower = 0;
      for (const load of activeLoads) {
        const stillFedWithout = outRootSupply.has(withoutThis.root(`${load.id}.L`));
        if (!stillFedWithout) {
          branchPower += compResults[load.id].powerW;
        }
      }

      const branchI = branchPower / MAINS_VOLTAGE_V;
      compResults[c.id].powerW = branchPower;
      compResults[c.id].currentA = branchI;
      compResults[c.id].active = branchI > 0;

      const limit = c.ratingA ?? (c.t === 'mcb' ? 16 : c.t === 'main_breaker' ? 32 : 40);
      if (branchI > limit * 1.05) {
        trippedIds.add(c.id);
        compResults[c.id].trippedBy = 'overload';
        compResults[c.id].powerW = 0;
        compResults[c.id].currentA = 0;
        compResults[c.id].active = false;
        overloadTripped = true;
      }
    }

    if (!overloadTripped) {
      const m = resMapOf(comps);
      const totalLoadsPower = activeLoads.reduce((acc, l) => acc + compResults[l.id].powerW, 0);

      // حساب تيارات وحالات الأسلاك بدقة في الحالة المستقرة
      wires.forEach((w, idx) => {
        const wr = wireResults[w.id];
        const ca = isConduitEnd(w.a, m);
        const cb = isConduitEnd(w.b, m);
        const ra = ufLive.root(ca ? `${ca}:${w.role}` : resKeyOf(w.a));
        const rb = ufLive.root(cb ? `${cb}:${w.role}` : resKeyOf(w.b));
        const onPhase = phaseRoots.has(ra) || phaseRoots.has(rb);
        const onNeutral = neutralRoots.has(ra) || neutralRoots.has(rb);
        const onEarth = earthRoots.has(ra) || earthRoots.has(rb);

        wr.energized = onPhase;
        if (directShortLNWires.has(idx)) wr.fault = 'short_ln';
        else if (directShortLPEWires.has(idx)) wr.fault = 'short_lpe';
        else if (shortLN && (w.role === 'L' || w.role === 'N') && onPhase && onNeutral && directShortLNWires.size === 0) {
          wr.fault = 'short_ln';
        } else if (shortLPE && (w.role === 'L' || w.role === 'PE') && onPhase && onEarth && directShortLPEWires.size === 0) {
          wr.fault = 'short_lpe';
        } else if (topology.roleWarnings.some((rw) => rw.wireIndex === idx)) {
          wr.fault = 'role_mismatch';
        }

        if (!shortLN && !shortLPE && !faultNPE && activeLoads.length > 0 && (onPhase || onNeutral)) {
          const ufWithoutWire = buildGraph(comps, wires, {
            respectBreakers: true,
            respectSwitches: true,
            trippedIds,
            activeRelays,
            skipWireIndex: idx,
          });
          const pSans = new Set(supplies.map((s) => ufWithoutWire.root(`${s.id}.L`)));
          const nSans = new Set(supplies.map((s) => ufWithoutWire.root(`${s.id}.N`)));

          let carriedCurrent = 0;
          for (const load of activeLoads) {
            const lostP = !pSans.has(ufWithoutWire.root(`${load.id}.L`));
            const lostN = !nSans.has(ufWithoutWire.root(`${load.id}.N`));
            if ((w.role === 'N' && lostN) || ((w.role === 'L' || w.role === 'SW') && lostP)) {
              carriedCurrent += compResults[load.id].currentA;
            }
          }
          wr.currentA = carriedCurrent;
        }
      });

      for (const s of supplies) {
        compResults[s.id].powerW = totalLoadsPower;
        compResults[s.id].currentA = totalLoadsPower / MAINS_VOLTAGE_V;
      }
      break;
    }
  }

  // كشف وضع القاطعة على الحيادي (N) بدل الطور (L)
  const switchOnNeutralIds: string[] = [];
  const ufNoSwitch = buildGraph(comps, wires, {
    respectBreakers: true,
    respectSwitches: false,
    trippedIds,
  });
  const potNeutralRoots = new Set(supplies.map((s) => ufNoSwitch.root(`${s.id}.N`)));
  const potPhaseRoots = new Set(supplies.map((s) => ufNoSwitch.root(`${s.id}.L`)));

  for (const sw of comps.filter((c) => isResSwitchControlType(c.t))) {
    const termsToCheck =
      sw.t === 'switch_intermediate'
        ? ['L1', 'L2', 'R1', 'R2']
        : sw.t === 'switch_2way'
          ? ['COM', 'L1', 'L2']
          : sw.t === 'push_button'
            ? ['COM', 'BP']
            : ['COM', 'L1'];
    const roots = termsToCheck.map((tid) => ufNoSwitch.root(`${sw.id}.${tid}`));
    const onNeutral = roots.some((r) => potNeutralRoots.has(r));
    const onPhase = roots.some((r) => potPhaseRoots.has(r));
    if (onNeutral && !onPhase) {
      switchOnNeutralIds.push(sw.id);
    }
  }

  for (const l of comps.filter((c) => isResLoadType(c.t))) {
    if (compResults[l.id].hasPhase && !compResults[l.id].hasNeutral && switchOnNeutralIds.length > 0) {
      compResults[l.id].liveDirectlyOnLoad = true;
    }
  }

  const loadsPowerW = comps
    .filter((c) => isResLoadType(c.t))
    .reduce((acc, c) => acc + compResults[c.id].powerW, 0);
  const totalCurrentA = loadsPowerW / MAINS_VOLTAGE_V;

  const anyTripped = trippedIds.size > 0;
  const faultCompIds = Array.from(
    new Set([
      ...Array.from(trippedIds),
      ...switchOnNeutralIds,
      ...junctionMixFaults.map((j) => j.compId),
    ]),
  );
  const faultWireIndices = Array.from(
    new Set([
      ...Object.values(wireResults)
        .filter((wr) => wr.fault !== 'none')
        .map((wr) => wr.wireIndex),
      ...junctionMixFaults.flatMap((j) => j.wireIndices),
    ]),
  );

  const status: ResAnalysisResult['status'] =
    shortLN || shortLPE || faultNPE || anyTripped || junctionMixFaults.length > 0
      ? 'fault'
      : loadsPowerW > 0
        ? 'energized'
        : 'open';

  return {
    topology,
    status,
    totalPowerW: loadsPowerW,
    totalCurrentA,
    shortLN,
    shortLPE,
    faultNPE,
    junctionMixFaults,
    switchOnNeutralIds,
    compResults,
    wireResults,
    faultCompIds,
    faultWireIndices,
  };
}
