import type { Comp, CompType, SimResult } from './types';

export interface SeriesBranch {
  groupId: number;
  comps: Comp[];
  endpoints: [string, string] | null;
}

export interface TopologyInfo {
  comps: Comp[];
  sim: SimResult;
  nodeOf: (id: string, term: 0 | 1) => string;
  pairOf: (id: string) => [string, string];
  degreeOf: (node: string) => number;
  seriesGroupOf: (id: string) => number;
  seriesGroups: Comp[][];
  branches: SeriesBranch[];
  mainGroupIds: number[];
  inSeries: (aId: string, bId: string) => boolean;
  inMainBranch: (id: string) => boolean;
  inParallel: (aId: string, bId: string) => boolean;
  boundaryOf: (compIds: string[]) => [string, string] | null;
  voltmeterAcrossComp: (vmId: string, targetId: string) => boolean;
  voltmeterAcrossGroup: (vmId: string, targetIds: string[]) => boolean;
  voltmeterInSeries: (vmId: string) => boolean;
  ammeterInParallel: (amId: string) => boolean;
  parallelBranchesOfType: (t: CompType) => SeriesBranch[];
}

const sortedPair = (a: string, b: string): [string, string] => (a <= b ? [a, b] : [b, a]);

const samePair = (p: [string, string], q: [string, string]) => p[0] === q[0] && p[1] === q[1];

/** محلل طوبولوجيا الدارة (بناءً على الاتصال الكهربائي فقط دون التأثر بوضع القاطعة) */
export function analyzeTopology(comps: Comp[], sim: SimResult): TopologyInfo {
  const byId = new Map(comps.map((c) => [c.id, c]));
  const looseSet = new Set(sim.loose);

  const terms = new Map<string, [string, string]>();
  const degree = new Map<string, number>();
  const nodeTerms = new Map<string, string[]>();

  for (const c of comps) {
    const n0 = sim.rootOf(`${c.id}.0`);
    const n1 = sim.rootOf(`${c.id}.1`);
    terms.set(c.id, [n0, n1]);
    // الفولطمتر مقاومته عالية جداً ولا يحمل تياراً فلا يُحتسب في درجة العقدة
    if (c.t !== 'voltmeter') {
      degree.set(n0, (degree.get(n0) ?? 0) + 1);
      degree.set(n1, (degree.get(n1) ?? 0) + 1);
      const list0 = nodeTerms.get(n0) ?? [];
      list0.push(c.id);
      nodeTerms.set(n0, list0);
      const list1 = nodeTerms.get(n1) ?? [];
      list1.push(c.id);
      nodeTerms.set(n1, list1);
    }
  }

  // توحيد العناصر (غير الفولطمتر) عبر العقد ذات الدرجة 2 لتكوين مجموعات التسلسل
  const nonVm = comps.filter((c) => c.t !== 'voltmeter');
  const ufParent = new Map<string, string>();
  const find = (id: string): string => {
    const p = ufParent.get(id) ?? id;
    if (p === id) return id;
    const r = find(p);
    ufParent.set(id, r);
    return r;
  };
  const union = (a: string, b: string) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) ufParent.set(ra, rb);
  };

  for (const c of nonVm) ufParent.set(c.id, c.id);

  for (const [node, ids] of nodeTerms.entries()) {
    if ((degree.get(node) ?? 0) === 2 && ids.length === 2 && ids[0] !== ids[1]) {
      union(ids[0], ids[1]);
    }
  }

  const groupBuckets = new Map<string, Comp[]>();
  for (const c of nonVm) {
    const root = find(c.id);
    const list = groupBuckets.get(root) ?? [];
    list.push(c);
    groupBuckets.set(root, list);
  }

  const seriesGroups: Comp[][] = [];
  const groupOf = new Map<string, number>();
  for (const list of groupBuckets.values()) {
    const gid = seriesGroups.length;
    seriesGroups.push(list);
    for (const c of list) groupOf.set(c.id, gid);
  }

  const boundaryOf = (compIds: string[]): [string, string] | null => {
    const counts = new Map<string, number>();
    for (const id of compIds) {
      const pair = terms.get(id);
      if (!pair) continue;
      counts.set(pair[0], (counts.get(pair[0]) ?? 0) + 1);
      counts.set(pair[1], (counts.get(pair[1]) ?? 0) + 1);
    }
    const oddNodes: string[] = [];
    for (const [node, count] of counts.entries()) {
      if (count % 2 === 1) oddNodes.push(node);
    }
    if (oddNodes.length !== 2) return null;
    return sortedPair(oddNodes[0], oddNodes[1]);
  };

  const branches: SeriesBranch[] = seriesGroups.map((groupComps, gid) => ({
    groupId: gid,
    comps: groupComps,
    endpoints: boundaryOf(groupComps.map((c) => c.id)),
  }));

  const mainGroupIds = Array.from(
    new Set(
      comps
        .filter((c) => c.t === 'battery')
        .map((b) => groupOf.get(b.id) ?? -1)
        .filter((g) => g >= 0),
    ),
  );

  const nodeOf = (id: string, term: 0 | 1): string => terms.get(id)?.[term] ?? sim.rootOf(`${id}.${term}`);
  const pairOf = (id: string): [string, string] => {
    const t = terms.get(id);
    return t ? sortedPair(t[0], t[1]) : sortedPair(sim.rootOf(`${id}.0`), sim.rootOf(`${id}.1`));
  };
  const degreeOf = (node: string): number => degree.get(node) ?? 0;
  const seriesGroupOf = (id: string): number => groupOf.get(id) ?? -1;

  const inSeries = (aId: string, bId: string): boolean => {
    const ga = seriesGroupOf(aId);
    return ga >= 0 && ga === seriesGroupOf(bId);
  };

  const inMainBranch = (id: string): boolean => mainGroupIds.includes(seriesGroupOf(id));

  const inParallel = (aId: string, bId: string): boolean => {
    if (aId === bId) return false;
    const ta = terms.get(aId);
    const tb = terms.get(bId);
    if (!ta || !tb || ta[0] === ta[1] || tb[0] === tb[1]) return false;
    return samePair(sortedPair(ta[0], ta[1]), sortedPair(tb[0], tb[1]));
  };

  const voltmeterAcrossComp = (vmId: string, targetId: string): boolean => {
    const vm = byId.get(vmId);
    if (!vm || vm.t !== 'voltmeter' || looseSet.has(vmId)) return false;
    const tv = terms.get(vmId);
    const tt = terms.get(targetId);
    if (!tv || !tt || tv[0] === tv[1] || tt[0] === tt[1]) return false;
    return samePair(sortedPair(tv[0], tv[1]), sortedPair(tt[0], tt[1]));
  };

  const voltmeterAcrossGroup = (vmId: string, targetIds: string[]): boolean => {
    const vm = byId.get(vmId);
    if (!vm || vm.t !== 'voltmeter' || looseSet.has(vmId) || !targetIds.length) return false;
    const tv = terms.get(vmId);
    if (!tv || tv[0] === tv[1]) return false;
    const b = boundaryOf(targetIds);
    return b ? samePair(sortedPair(tv[0], tv[1]), b) : false;
  };

  const voltmeterInSeries = (vmId: string): boolean => {
    const vm = byId.get(vmId);
    if (!vm || vm.t !== 'voltmeter' || looseSet.has(vmId)) return false;
    const tv = terms.get(vmId);
    if (!tv) return false;
    if (tv[0] === tv[1]) return false;
    // في التوصيل الصحيح على التفرع يتصل قطبا الفولطمتر بعقدتين لكل منهما درجتان (>= 2) من العناصر الحاملة للتيار
    return degreeOf(tv[0]) <= 1 || degreeOf(tv[1]) <= 1;
  };

  const ammeterInParallel = (amId: string): boolean => {
    const am = byId.get(amId);
    if (!am || am.t !== 'ammeter' || looseSet.has(amId)) return false;
    const ta = terms.get(amId);
    if (!ta) return false;
    if (ta[0] === ta[1]) return true;
    return comps.some(
      (other) =>
        other.id !== amId &&
        other.t !== 'voltmeter' &&
        !looseSet.has(other.id) &&
        inParallel(amId, other.id),
    );
  };

  const parallelBranchesOfType = (t: CompType): SeriesBranch[] =>
    branches.filter((b) => !mainGroupIds.includes(b.groupId) && b.comps.some((c) => c.t === t));

  return {
    comps,
    sim,
    nodeOf,
    pairOf,
    degreeOf,
    seriesGroupOf,
    seriesGroups,
    branches,
    mainGroupIds,
    inSeries,
    inMainBranch,
    inParallel,
    boundaryOf,
    voltmeterAcrossComp,
    voltmeterAcrossGroup,
    voltmeterInSeries,
    ammeterInParallel,
    parallelBranchesOfType,
  };
}
